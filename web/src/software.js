// A z-buffer for browsers without WebGL2. It consumes the same Three scene,
// including skinned poses, textured facades, road markings and destination dots.
// The fallback trades resolution, shadow maps and specular highlights for reach.
import * as T from 'three';
import {clamp} from './cityData.js';
import {lighting} from './materials.js';
const pixels=new WeakMap(), shade=new T.Color(), sun=new T.Vector3();
function texture(map){
  if(!map)return null;
  if(pixels.get(map)?.version!==map.version){
    const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
    c.width=map.image.width;c.height=map.image.height;
    ctx.drawImage(map.image,0,0);
    let t={version:map.version,data:ctx.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height};
    pixels.set(map,t);
    if(map.userData.floor)for(let i=0;i<3;i++){
      c.width>>=1;c.height>>=1;
      ctx.drawImage(map.image,0,0,c.width,c.height);
      t=t.small={data:ctx.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height};
    }
  }
  return pixels.get(map);
}
const vertex=()=>({x:0,y:0,z:0,u:0,v:0});
function cut(p,q,o,near){
  const a=(near-p.z)/(q.z-p.z);
  o.x=p.x+(q.x-p.x)*a;o.y=p.y+(q.y-p.y)*a;o.z=near;
  o.u=p.u+(q.u-p.u)*a;o.v=p.v+(q.v-p.v)*a;return o;
}

export function software(canvas){
  const ctx=canvas.getContext('2d',{alpha:false}),vp=new T.Matrix4(),m=new T.Matrix4();
  const identity=new T.Matrix4(),surface=[],water=[];
  const normal=new T.Matrix3(),toward=new T.Vector3(),n=new T.Vector3(),frustum=new T.Frustum();
  const scratch=Array.from({length:3},vertex),c1=vertex(),c2=vertex(),cache=[];
  let width,height,motion=false,W,H,frame,depth,buffer,weather=-1,fog=0,sunPower,ambient;
  const sky=document.createElement('canvas'),skyCtx=sky.getContext('2d');
  let town,clouds,shadeGrid,lightKey=-1,rx,rz,sx,sz,cx0,cz0;
  // Project the eaves onto a shared ground plane. Keep the baked mask across
  // frames and project it back via the pixel ray and reciprocal camera depth.
  function bake(mode){
    if(!town||lightKey===mode)return;
    const tile=document.createElement('canvas');tile.width=tile.height=2048;
    const c=tile.getContext('2d'),u=-sun.x/sun.y,v=-sun.z/sun.y;
    c.setTransform(2,0,0,2,974,960);c.fillStyle='#000';c.lineWidth=1.5;
    for(const {ax,az,bx,bz,h} of town.walls){
      const dx=u*h,dz=v*h;c.beginPath();c.moveTo(ax,az);c.lineTo(bx,bz);
      c.lineTo(bx+dx,bz+dz);c.lineTo(ax+dx,az+dz);c.closePath();c.fill();
    }
    c.strokeStyle='#0008';
    for(const {ax,az,bx,bz} of town.walls){
      c.beginPath();c.moveTo(ax,az);c.lineTo(bx,bz);c.stroke();
    }
    const a=c.getImageData(0,0,2048,2048).data;
    shadeGrid=new Float32Array(2048*2048);
    const strength=[.32,.41,.13,.15,.12][mode]/255;
    for(let i=0;i<shadeGrid.length;i++)shadeGrid[i]=a[i*4+3]*strength;
    lightKey=mode;
  }
  function resize(w,h){
    width=w;height=h;
    const k=Math.min(1,Math.sqrt((motion?330000:954000)/(w*h)));
    W=canvas.width=sky.width=Math.ceil(w*k);H=canvas.height=sky.height=Math.ceil(h*k);
    depth=new Float32Array(W*H);weather=-1;
    rx=new Float32Array(W);rz=new Float32Array(W);
    sx=new Float32Array(H);sz=new Float32Array(H);
  }
  let horizon,skyLine;
  function skyColor(mode){
    skyLine=horizon;
    const [,hi,lo,, ,power,amb,pos]=lighting[mode];
    sun.set(...pos).normalize();sunPower=power*.36;ambient=amb*.29;
    const g=skyCtx.createLinearGradient(0,0,0,H*.52);
    g.addColorStop(0,'#'+hi.toString(16).padStart(6,'0'));g.addColorStop(1,'#'+lo.toString(16).padStart(6,'0'));
    skyCtx.fillStyle=g;skyCtx.fillRect(0,0,W,H);
    bake(mode);
    if(clouds){
      skyCtx.globalAlpha=[.97,.32,.12,.15,.16][mode];
      skyCtx.drawImage(clouds,0,0,clouds.width,clouds.height,W*-.38,Math.max(.47*H,horizon)-H*1.28,W*1.76,H*1.33);
      skyCtx.globalAlpha=1;
    }
    buffer=skyCtx.getImageData(0,0,W,H).data;frame=ctx.createImageData(W,H);weather=mode;
  }
  let tex,r,g,b,mist,transparent,ground,snowy,river;
  function triangle(a,bv,c){
    const iz=1/a.z,jz=1/bv.z,kz=1/c.z;
    const ax=(1+a.x*iz)*W*.5,ay=(1-a.y*iz)*H*.5;
    const bx=(1+bv.x*jz)*W*.5,by=(1-bv.y*jz)*H*.5;
    const cx=(1+c.x*kz)*W*.5,cy=(1-c.y*kz)*H*.5;
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(W-1,Math.floor(Math.max(ax,bx,cx)));
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(H-1,Math.floor(Math.max(ay,by,cy)));
    if(x0>x1||y0>y1)return;
    const q=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
    if(Math.abs(q)<.07)return;
    const A=(by-cy)/q,B=(cx-bx)/q,C=(cy-ay)/q,D=(ax-cx)/q;
    const data=frame.data;
    for(let y=y0;y<=y1;y++){
      let f=(x0-cx)*A+(y-cy)*B,s=(x0-cx)*C+(y-cy)*D;
      for(let x=x0;x<=x1;x++,f+=A,s+=C){
        if(f<-.000001||s<-.000001||s+f>1.000001)continue;
        const offset=x+y*W,offset4=offset*4;
        const l=f*iz,h=s*jz,k=(1-f-s)*kz,z=l+h+k;
        if(z<=depth[offset])continue;
        let red=255,green=255,blue=255;
        if(tex){
          const u=(l*a.u+h*bv.u+k*c.u)/z,v=-(l*a.v+h*bv.v+k*c.v)/z;
          let map=tex;
          if(ground&&tex.small){
            if(z<.044)map=tex.small.small.small;else if(z<.11)map=tex.small.small;else if(z<.28)map=tex.small;
          }
          const j=4*((((u-Math.floor(u))*map.w)|0)+(((v-Math.floor(v))*map.h)|0)*map.w);
          if(transparent){
            const opacity=1-map.data[j+3]*.003;
            data[offset4]*=opacity;data[offset4+1]*=opacity;data[offset4+2]*=opacity;continue;
          }
          if(map.data[j+3]<107)continue;
          red=map.data[j];green=map.data[j+1];blue=map.data[j+2];
        }
        if(river&&y>horizon){
          // Approximate sky and tree reflections on the low-power renderer.
          // The GPU renderer instead uses an actual mirrored camera.
          const sy=Math.max(0,Math.min(H-1,2*horizon-y+(red-68)*.21))|0;
          const j=4*(x+sy*W),mix=.48-.3*(y-horizon)/H;
          red=red*.68+data[j]*mix;green=green*.64+data[j+1]*mix;blue=blue*.69+data[j+2]*mix;
        }
        if(ground&&shadeGrid){
          const column=(cx0+(rx[x]+sx[y])/z)|0,row=(cz0+(rz[x]+sz[y])/z)|0;
          const shadow=shadeGrid[column+(row<<11)]||0;
          if(snowy){red=174+red*.47;green=180+green*.41;blue=188+blue*.57}
          red*=1-shadow;green*=1-shadow*.90;blue*=1-shadow*.63;
        }
        depth[offset]=z;
        data[offset4]=red*r+mist*((fog>>16)&255);
        data[offset4+1]=green*g+mist*((fog>>8)&255);
        data[offset4+2]=blue*b+mist*(fog&255);
      }
    }
  }
  const near=.07;
  function clipped(a,b,c){
    const v=[a,b,c],j=v.findIndex(p=>p.z<near&&v[(v.indexOf(p)+1)%3].z>=near);
    if(j<0)return;
    const p=v[j],q=v[(j+1)%3],s=v[(j+2)%3];
    cut(p,q,c1,near);
    if(s.z<near)triangle(c1,q,cut(s,q,c2,near));
    else{triangle(c1,q,s);triangle(c1,s,cut(p,s,c2,near))}
  }
  // Cull small contiguous pieces of a large district batch before projecting
  // its triangles. Moving armatures and indexed shapes are handled separately.
  const bounds=new WeakMap(),step=96,centre=new T.Vector3();
  function ranges(geo,P){
    if(bounds.has(geo))return bounds.get(geo);
    const parts=[];
    for(let i=0;i<P.length;i+=step*3){
      const box=new T.Box3();
      for(let j=i;j<Math.min(i+step*3,P.length);j+=3)box.expandByPoint(centre.fromArray(P,j));
      parts.push(box);
    }
    bounds.set(geo,parts);return parts;
  }
  function draw(o){
    const material=o.material;
    const geo=o.geometry,{position,normal:norm,uv,color}=geo.attributes,idx=geo.index?.array;
    if(!uv||!norm)return;
    m.multiplyMatrices(vp,o.matrixWorld);normal.getNormalMatrix(o.matrixWorld);
    tex=texture(material.map);ground=!!material.map?.userData.floor;
    river=!!material.map?.userData.water;
    snowy=weather===3&&material.map?.userData.floor==='grass';transparent=material.transparent&&!!tex;
    const matrix=m.elements,P=position.array,U=uv.array,rep=material.map?.repeat,off=material.map?.offset;
    const count=idx?.length??position.count;
    const fine=motion&&o.parent?.isScene&&!idx&&!tex;

    const parts=(!idx&&count>step*2&&o.parent?.isScene&&o.matrixWorld.equals(identity))?ranges(geo,P):null;
    for(let i=0;i<count;i+=3){
      if(parts&&i%step===0&&!frustum.intersectsBox(parts[i/step])){i+=step-3;continue}
      for(let j=0;j<3;j++){
        const k=idx?idx[i+j]:i+j,d=scratch[j],x=P[k*3],y=P[k*3+1],z=P[k*3+2];
        d.x=matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12];
        d.y=matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13];
        d.z=matrix[3]*x+matrix[7]*y+matrix[11]*z+matrix[15];
        if(tex){d.u=U[k*2]*rep.x+off.x;d.v=U[k*2+1]*rep.y+off.y}
      }
      const a=scratch[0],e=scratch[1],c=scratch[2];
      if((a.z<near&&e.z<near&&c.z<near)||(a.z>155&&e.z>155&&c.z>155)||
        (a.x< -a.z&&e.x< -e.z&&c.x< -c.z)||(a.x>a.z&&e.x>e.z&&c.x>c.z)||
        (a.y< -a.z&&e.y< -e.z&&c.y< -c.z)||(a.y>a.z&&e.y>e.z&&c.y>c.z))continue;
      if(fine&&a.z>55&&Math.max(Math.abs(a.x-e.x),Math.abs(a.x-c.x),Math.abs(a.y-e.y),Math.abs(a.y-c.y))<.86)continue;
      const j=idx?idx[i]:i;
      n.fromBufferAttribute(norm,j).applyNormalMatrix(normal);
      if(n.dot(toward)>0)n.negate();
      const v=material.isMeshBasicMaterial?1:ambient+sunPower*Math.max(0,n.dot(sun));
      if(color)shade.fromBufferAttribute(color,j).multiply(material.color);else shade.copy(material.color);
      if(material.emissiveMap)shade.add(material.emissive);
      mist=clamp(Math.min(a.z,e.z,c.z)/(weather===3?136:weather===4?163:206)-.048,0,.91);
      r=Math.sqrt(shade.r*v)*(1-mist);g=Math.sqrt(shade.g*v)*(1-mist)*(weather===1?.82:.98);
      b=Math.sqrt(shade.b*v)*(1-mist)*(weather===1?.67:weather===0?.89:1.12);
      if(a.z>=near&&e.z>=near&&c.z>=near)triangle(a,e,c);else clipped(a,e,c);
    }
  }
  return {shadowMap:{},setSize:resize,setPixelRatio(){},software:true,
  prepare(city,scene){town=city;clouds=scene.userData.skyPhoto},
  moving(on){if(on!==motion){motion=on;resize(width,height)}},
  render(scene,camera){
    const mode=lighting.findIndex(t=>t[3]===scene.fog.color.getHex());

    scene.updateMatrixWorld();camera.updateMatrixWorld();camera.getWorldDirection(toward);
    const world=camera.matrixWorld.elements,proj=camera.projectionMatrix.elements;
    horizon=H*(1-proj[5]*world[9]/world[5])*.5;
    if(weather!==mode||Math.abs(horizon-skyLine)>H*.025)skyColor(Math.max(0,mode));
    fog=scene.fog.color.getHex();depth.fill(0);frame.data.set(buffer);
    cx0=974+2*world[12];cz0=960+2*world[14];
    for(let x=0;x<W;x++){const u=2*(2*x/W-1)/proj[0];rx[x]=u*world[0];rz[x]=u*world[2]}
    for(let y=0;y<H;y++){const v=2*(1-2*y/H)/proj[5];sx[y]=v*world[4]-2*world[8];sz[y]=v*world[6]-2*world[10]}
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp);cache.length=surface.length=water.length=0;
    scene.traverseVisible(o=>{
      if(!o.isMesh||o.material.uniforms||!frustum.intersectsObject(o))return;
      const s=o.geometry.boundingSphere;
      if(!o.geometry.index&&s&&s.center.distanceTo(camera.position)>(motion?110:158)+s.radius&&o.parent===scene)return;
      if(o.material.transparent)cache.push(o);
      else if(o.material.map?.userData.water)water.push(o);
      else if(o.material.map?.userData.floor)surface.push(o);
      else draw(o);
    });
    for(const o of water)draw(o);
    // Topmost layers first to avoid sampling buried pavement and terrain.
    for(let j=surface.length-1;j>=0;j--)draw(surface[j]);
    for(const o of cache)draw(o);
    ctx.putImageData(frame,0,0);
    if(weather===3){
      ctx.fillStyle='#ffffffcc';
      for(let i=0;i<256;i++)ctx.fillRect((i*197.2)%W,(i*359.2+performance.now()*.069)%H,2,2);
    }
  }};
}
