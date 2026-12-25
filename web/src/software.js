// A z-buffer for browsers without WebGL2. It consumes the same Three scene,
// including skinned poses, textured facades, road markings and destination dots.
// The fallback trades resolution, shadow maps and specular highlights for reach.
import * as T from 'three';
import {clamp,seed} from './cityData.js';
import {lighting} from './materials.js';
const pixels=new WeakMap(), shade=new T.Color(), sun=new T.Vector3();
function texture(map){
  if(!map)return null;
  if(!pixels.has(map)){
    const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
    c.width=map.image.width;c.height=map.image.height;
    ctx.drawImage(map.image,0,0);
    pixels.set(map,{data:ctx.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height});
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
  const normal=new T.Matrix3(),toward=new T.Vector3(),n=new T.Vector3(),frustum=new T.Frustum();
  const scratch=Array.from({length:3},vertex),c1=vertex(),c2=vertex(),cache=[];
  let width,height,motion=false,W,H,frame,depth,buffer,weather=-1,fog=0,sunPower,ambient;
  const sky=document.createElement('canvas'),skyCtx=sky.getContext('2d');
  function resize(w,h){
    width=w;height=h;
    const k=Math.min(1,Math.sqrt((motion?206000:535000)/(w*h)));
    W=canvas.width=sky.width=Math.ceil(w*k);H=canvas.height=sky.height=Math.ceil(h*k);
    depth=new Float32Array(W*H);weather=-1;
  }
  function skyColor(mode){
    const [,hi,lo,, ,power,amb,pos]=lighting[mode];
    sun.set(...pos).normalize();sunPower=power*.36;ambient=amb*.29;
    const g=skyCtx.createLinearGradient(0,0,0,H*.52);
    g.addColorStop(0,'#'+hi.toString(16).padStart(6,'0'));g.addColorStop(1,'#'+lo.toString(16).padStart(6,'0'));
    skyCtx.fillStyle=g;skyCtx.fillRect(0,0,W,H);
    const rand=seed(790);
    for(let i=0;i<42;i++){
      const x=rand()*W,y=rand()*H*.48;
      for(let j=0;j<32;j++){
        skyCtx.fillStyle=mode>=2?'#e6f2ff06':'#fffef814';skyCtx.beginPath();
        skyCtx.ellipse(x+(rand()-.5)*128,y+rand()*13,8+rand()*42,2+rand()*8,0,0,Math.PI*2);skyCtx.fill();
      }
    }
    buffer=skyCtx.getImageData(0,0,W,H).data;frame=ctx.createImageData(W,H);weather=mode;
  }
  let tex,r,g,b,mist,transparent;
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
          const j=4*((((u-Math.floor(u))*tex.w)|0)+(((v-Math.floor(v))*tex.h)|0)*tex.w);
          if(transparent){
            const opacity=1-tex.data[j+3]*.003;
            data[offset4]*=opacity;data[offset4+1]*=opacity;data[offset4+2]*=opacity;continue;
          }
          if(tex.data[j+3]<107)continue;
          red=tex.data[j];green=tex.data[j+1];blue=tex.data[j+2];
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
  function draw(o){
    const material=o.material;
    const geo=o.geometry,{position,normal:norm,uv,color}=geo.attributes,idx=geo.index?.array;
    if(!uv||!norm)return;
    m.multiplyMatrices(vp,o.matrixWorld);normal.getNormalMatrix(o.matrixWorld);
    tex=texture(material.map);transparent=material.transparent&&!!tex;
    const matrix=m.elements,P=position.array,U=uv.array,rep=material.map?.repeat,off=material.map?.offset;
    const count=idx?.length??position.count;
    const fine=motion&&o.parent?.isScene&&!idx&&!tex;

    for(let i=0;i<count;i+=3){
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
      if(color)shade.fromBufferAttribute(color,j);else shade.copy(material.color);
      mist=clamp(Math.min(a.z,e.z,c.z)/(motion?133:156)-.066,0,.91);
      r=Math.sqrt(shade.r*v)*(1-mist);g=Math.sqrt(shade.g*v)*(1-mist)*(weather===1?.82:.98);
      b=Math.sqrt(shade.b*v)*(1-mist)*(weather===1?.67:weather===0?.89:1.12);
      if(a.z>=near&&e.z>=near&&c.z>=near)triangle(a,e,c);else clipped(a,e,c);
    }
  }
  return {shadowMap:{},setSize:resize,setPixelRatio(){},software:true,
  moving(on){if(on!==motion){motion=on;resize(width,height)}},
  render(scene,camera){
    const mode=lighting.findIndex(t=>t[3]===scene.fog.color.getHex());
    if(weather!==mode)skyColor(Math.max(0,mode));
    fog=scene.fog.color.getHex();depth.fill(0);frame.data.set(buffer);
    scene.updateMatrixWorld();camera.updateMatrixWorld();camera.getWorldDirection(toward);
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp);cache.length=0;
    scene.traverseVisible(o=>{
      if(!o.isMesh||o.material.uniforms||!frustum.intersectsObject(o))return;
      const s=o.geometry.boundingSphere;
      if(!o.geometry.index&&s&&s.center.distanceTo(camera.position)>(motion?110:158)+s.radius&&o.parent===scene)return;
      if(o.material.transparent)cache.push(o);else draw(o);
    });
    for(const o of cache)draw(o);
    ctx.putImageData(frame,0,0);
    if(weather===3){
      ctx.fillStyle='#ffffffcc';
      for(let i=0;i<256;i++)ctx.fillRect((i*197.2)%W,(i*359.2+performance.now()*.069)%H,2,2);
    }
  }};
}
