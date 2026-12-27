import * as T from 'three';
import {seed,TAU} from './cityData.js';

export function canvasMap(size,fn,h=size){
  const canvas=document.createElement('canvas');
  canvas.width=size;canvas.height=h;
  fn(canvas.getContext('2d'),size,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;map.wrapS=map.wrapT=T.RepeatWrapping;
  return map;
}
function surface(kind){
  const random=seed(7781);
  return canvasMap(512,(c,n)=>{
    const base={setts:'#756f69',path:'#93887a',stone:'#ab9b82',roof:'#504f4d',road:'#8b8985',grass:'#799546',water:'#52888a'}[kind];
    c.fillStyle=base;c.fillRect(0,0,n,n);
    if(['path','stone','roof','setts'].includes(kind)){
      const [col,row,color]=({path:[8,12,'#c6bba7'],stone:[9,18,'#dbc6a2'],roof:[21,30,'#696869'],setts:[20,32,'#aaa399']})[kind];
      for(let y=0;y<row;y++)for(let x=-1;x<=col;x++){
        const w=n/col,h=n/row,l=(x+y%2*.5)*w,t=y*h;
        c.fillStyle=color;c.globalAlpha=.62+random()*.38;
        c.beginPath();c.roundRect(l+.8,t+.8,w-1.4,h-1.45,kind==='setts'?2.8:1);c.fill();
        c.globalAlpha=.32;c.fillStyle='#fff8e7';c.fillRect(l+2,t+1,w-3,1.3);
      }
    }
    c.globalAlpha=1;
    if(kind==='water')for(let i=0;i<2200;i++){
      c.fillStyle=random()>.5?'#9bceca6b':'#10465470';c.fillRect(random()*n,random()*n,3+random()*30,random()*1.8);
    }
    // Multi-scale weathering. Periodic wrap prevents hard seams on the road.
    const pixels=c.getImageData(0,0,n,n),d=pixels.data;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const a=x/n*TAU,b=y/n*TAU;
      const grain=(random()-.5)*(kind==='grass'?49:kind==='road'?29:17);
      const noise=grain+(Math.sin(a+Math.sin(b*4))+Math.sin(b*2+a))*4+Math.cos(a*9+b*5)*2;
      for(let k=0;k<3;k++)d[4*(x+y*n)+k]+=noise;
    }
    c.putImageData(pixels,0,0);
  });
}
// Derive small-scale surface relief from the linear brightness gradient.
// These are bump maps only, leaving window recesses and kerbs to real meshes.
function relief(source){
  const c=source.image.getContext('2d'),w=c.canvas.width,h=c.canvas.height;
  const pixels=c.getImageData(0,0,w,h).data, bytes=new Uint8Array(w*h);
  for(let i=0;i<bytes.length;i++)bytes[i]=(pixels[i*4]+2*pixels[i*4+1]+pixels[i*4+2])/4;
  const t=new T.DataTexture(bytes,w,h,T.RedFormat);
  t.flipY=true;t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true;
  return t;
}
export async function palette(url,soft=false){
  const load=new T.TextureLoader();
  const [atlas,elm,ground,landmark,shops,sky,gloves,classical,chapel,front]=await Promise.all(['colleges','elm','ground','landmark','shops','sky','gloves','classical','chapel','shopsfront'].map(id=>load.loadAsync(url('art/'+id+'.webp'))));
  const textures={};
  for(const [i,kind] of ['college','brick','shop','gothic'].entries()){
    const w=atlas.image.width/2;
    textures[kind]=canvasMap(640,c=>c.drawImage(atlas.image,(i%2)*w+3,Math.floor(i/2)*w+3,w-6,w-6,0,0,640,640));
  }
  atlas.dispose();
  elm.colorSpace=T.SRGBColorSpace;
  for(const id of ['setts','roof','water'])textures[id]=surface(id);
  for(const [img,names,size] of [[ground,['road','path','stone','grass'],640],[landmark,['wilkins','trinity','johns','east'],896],
    [classical,['gibbs','senate','passage','senateDoor'],768],
    [chapel,['rose','chapelSides','rib','screen'],768]]){
    for(const [j,k] of names.entries()){
      const w=img.image.width/2,h=img.image.height/2;
      textures[k]=canvasMap(size,c=>c.drawImage(img.image,(j%2)*w+4,~~(j/2)*h+4,w-8,h-8,0,0,size,size));
    }
    img.dispose();
  }
  for(let j=0;j<6;j++){
    const w=front.image.width/3,h=front.image.height/2;
    textures['house'+j]=canvasMap(576,c=>c.drawImage(front.image,(j%3)*w+6,~~(j/3)*h+5,w-12,h-10,0,0,576,576));
  }
  front.dispose();
  // Neutral, lightly jointed Portland limestone, in four-metre sheets.
  textures.portland=canvasMap(512,c=>{
    const rng=seed(299);c.fillStyle='#bebcb5';c.fillRect(0,0,512,512);
    for(let j=0;j<10;j++)for(let i=-1;i<6;i++){
      const v=213+rng()*19;
      c.fillStyle='rgb('+v+','+(v-1)+','+(v-7)+')';
      c.fillRect((i+(j%2)*.5)*102.4,j*51.2,101.6,50.6);
    }
    for(let i=0;i<30000;i++){
      c.fillStyle=rng()>.5?'#655f520d':'#fffefa36';
      c.fillRect(rng()*512,rng()*512,rng()*3,rng()*3);
    }
  });
  for(const m of [sky,gloves,shops]){
    m.colorSpace=T.SRGBColorSpace;m.anisotropy=8;
  }
  sky.wrapS=T.RepeatWrapping; textures.parade=shops;
  // Fine fescue for the mown courts, distinct from rough grass by the Cam.
  textures.turf=canvasMap(512,c=>{
    const rng=seed(709),data=c.createImageData(512,512);
    for(let i=0;i<512*512;i++){
      const x=i%512,y=i>>9;
      const n=(rng()+rng()-.97)*35+Math.sin(x*.08+y*.02)*2+Math.sin(y*.37)*2;
      data.data.set([114+n,149+n,74+n,255],i*4);
    }
    c.putImageData(data,0,0);
    for(let i=0;i<26000;i++){
      c.fillStyle=rng()>.47?'#e3dd8425':'#20341323';
      c.fillRect(rng()*512,rng()*512,rng()+.36,rng()*3+.81);
    }
  });
  const result={};
  const mat=opts=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,...opts});
  for(const [k,map] of Object.entries(textures))result[k]=mat({map});
  if(!soft)for(const name of ['stone','path','road','grass','parade','college','brick','wilkins','trinity','johns','east','gibbs','senate','passage','senateDoor','rose','chapelSides','rib','screen','portland']){
    const map=textures[name];
    const roughness=name==='road'?.83:name==='east'?.36:.92;
    result[name]=new T.MeshStandardMaterial({map,roughness,vertexColors:true,side:T.DoubleSide,
      ...(map.isCanvasTexture&&name!=='grass'?{bumpMap:relief(map),bumpScale:name==='road'?.024:.048}:{})});
  }
  for(const k of ['grass','turf','path','road','setts'])textures[k].userData.floor=k;
  result.sky=sky;result.gloves=gloves;
  result.plain=mat({});
  // Painted signs on each side of the hanging shop brackets.
  for(const [id,name,background] of [[0,'BOOKS','#511f28'],[2,'TEA ROOM','#193c39'],[4,'GALLERY','#384432']]){
    const map=canvasMap(320,c=>{
      c.fillStyle=background;c.fillRect(0,0,320,192);
      c.strokeStyle='#ccad74';c.lineWidth=4;c.strokeRect(8,8,304,176);
      c.lineWidth=1;c.strokeRect(14,14,292,164);
      c.fillStyle='#ffdfa0';c.font='bold 41px Georgia,serif';c.textAlign='center';
      c.fillText(name,160,117,263);
      for(const y of [55,146]){
        c.fillRect(58,y,204,2);c.beginPath();
        c.moveTo(145,y);c.lineTo(160,y-9);c.lineTo(175,y);c.lineTo(160,y+9);c.fill();
      }
    },192);
    result['sign'+id]=mat({map});
  }
  result.elm=mat({map:elm,alphaTest:.48});
  result.bulb=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  result.water.emissive.setHex(0x133938);
  result.dark=new T.MeshBasicMaterial({map:canvasMap(128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgba(30,19,9,.58)');g.addColorStop(.56,'rgba(27,18,6,.31)');g.addColorStop(1,'rgba(36,22,12,0)');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  }),transparent:true,depthWrite:false,side:T.DoubleSide});
  return result;
}

// All static surfaces are batched per material and neighbourhood. No individual
// scene object or draw call per window, bollard, bridge rail or roof.
export class Batch {
  bins=new Map();
  constructor(size=105){this.size=size}
  tri(key,a,b,c,col=0xffffff,u=[0,0],v=[1,0],w=[1,1]){
    const tag=key+':'+Math.floor(a[0]/this.size)+':'+Math.floor(a[2]/this.size);
    let bin=this.bins.get(tag);
    if(!bin){bin={key,p:[],uv:[],cols:[]};this.bins.set(tag,bin)}
    bin.p.push(...a,...b,...c);
    bin.uv.push(...u,...v,...w);
    const {r,g,b:blue}=color.set(col);
    bin.cols.push(r,g,blue,r,g,blue,r,g,blue);
  }
  quad(key,a,b,c,d,col=0xffffff,U=1,V=1,x=0,y=0){
    this.tri(key,a,b,d,col,[x,y],[x+U,y],[x,y+V]);
    this.tri(key,b,c,d,col,[x+U,y],[x+U,y+V],[x,y+V]);
  }
  // Positive angle rotates the long edge of the box towards +z.
  box(x,y,z,w,h,d,col,angle=0,key='plain'){
    const c=Math.cos(angle),s=Math.sin(angle);
    const p=(a,b,t)=>[x+(c*a*w-s*t*d)*.5,y+b*h*.5,z+(s*a*w+c*t*d)*.5];
    const a=p(-1,-1,1),b=p(1,-1,1),e=p(1,-1,-1),f=p(-1,-1,-1);
    const A=p(-1,1,1),B=p(1,1,1),E=p(1,1,-1),F=p(-1,1,-1);
    const repeat=(key==='stone'||key==='portland')?[w/5,h/5]:[],side=(key==='stone'||key==='portland')?[d/5,h/5]:[];
    this.quad(key,a,b,B,A,col,...repeat);this.quad(key,b,e,E,B,col,...side);this.quad(key,e,f,F,E,col,...repeat);
    this.quad(key,f,a,A,F,col,...side);this.quad(key,A,B,E,F,col);this.quad(key,a,f,e,b,col);
  }
  post(x,y,z,r,h,col,top=r,n=8,key='plain'){
    const pt=(i,t)=>[x+Math.cos(i*TAU/n)*(t?top:r),y+h*t,z+Math.sin(i*TAU/n)*(t?top:r)];
    for(let i=0;i<n;i++){
      this.quad(key,pt(i+1,0),pt(i,0),pt(i,1),pt(i+1,1),col);
      if(top)this.tri(key,pt(i+1,1),pt(i,1),[x,y+h,z],col);
    }
  }
  shadow(x,y,z,w,d=w){
    this.quad('dark',[x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d],[x-w,y,z-d]);
  }
  emit(group,mats){
    for(const {key,p,cols,uv} of this.bins.values()){
      const geo=new T.BufferGeometry();
      for(const [id,a,l] of [['position',p,3],['uv',uv,2],['color',cols,3]])
        geo.setAttribute(id,new T.Float32BufferAttribute(a,l));
      geo.computeVertexNormals();geo.computeBoundingSphere();
      const o=new T.Mesh(geo,mats[key]);
      // Keep the skyline beyond the detail cutoff on software renderers,
      // especially when looking up the open fields from King's Bridge.
      o.userData.landmark=this.landmark||['elm','college','brick','shop','willow'].includes(key);
      o.castShadow=!['path','road','grass','turf','setts','water','dark','bulb'].includes(key);
      o.receiveShadow=true;
      group.add(o);
    }
    this.bins.clear();
  }
}
const color=new T.Color();

export const lighting=[
  ['Afternoon',0x709bc0,0xe7eff6,0xd4dfe8,0xfff8ea,2.16,2.14,[62,75,43]],
  ['Sunset',0x526c9f,0xffcd95,0xf6cfa8,0xffb56d,3,1.55,[-50,34,82]],
  ['Twilight',0x162854,0xed9d8b,0x747a9c,0xc3cbea,.81,1.18,[35,59,-44]],
  ['Christmas',0x172b51,0xa5bccc,0x96afc9,0xddeeff,1.08,1.51,[65,89,64]],
  ['Rain',0x586578,0xcbd1cf,0xb3bec4,0xe2eaf3,.84,2.06,[-25,89,49]],
];

export function atmosphere(scene,renderer,mats){
  const sky=new T.Mesh(new T.SphereGeometry(380,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{hi:{value:new T.Color()},lo:{value:new T.Color()},dir:{value:new T.Vector3()},night:{value:0},skyPhoto:{value:mats.sky},rain:{value:0}},
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec3 v;
      uniform vec3 hi, lo, dir;
      uniform float night;
      uniform sampler2D skyPhoto;
      uniform float rain;
      void main(){
        vec3 ray=normalize(v); float h=max(0.,ray.y);
        vec2 uv=vec2(atan(ray.x,-ray.z)*.31831+.45,asin(h)*.795);
        vec3 clouds=texture2D(skyPhoto,uv).rgb;
        vec3 gradient=mix(lo,hi,1.-exp(-h*4.));
        vec3 col=mix(clouds*mix(vec3(1.),vec3(.22,.26,.44),night),gradient,mix(.13,.77,max(night,rain)));
        float s=max(dot(ray,dir),0.);
        col+=vec3(1.,.82,.61)*(pow(s,16.)*.58+pow(s,710.)*2.)*(1.-night)*(1.-rain);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder=-5;
  scene.fog=new T.FogExp2(0xdfeaf3,.0063);
  const hemi=new T.HemisphereLight(),sun=new T.DirectionalLight();
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-63,right:63,top:63,bottom:-63,near:1,far:270});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.setScalar(innerWidth<680?1024:2048);
  sun.shadow.bias=-.00016;sun.shadow.normalBias=.045;
  sun.shadow.autoUpdate=false;
  scene.add(hemi,sun,sun.target,sky);
  const rand=seed(75),snow=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:0xffffff,size:.068,transparent:true,opacity:.78}));
  snow.geometry.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:4400*3},()=>rand()*58-29),3));
  scene.add(snow);
  scene.userData.skyPhoto=mats.sky.image;
  let last=-1;
  return (bike,camera,mode,time,dt)=>{
    const [,hi,lo,fog,light,power,ambient,pos]=lighting[mode];
    if(mode!==last){
      scene.fog.color.set(fog);scene.fog.density=mode===3?.0105:mode===4?.007:.00248;
      hemi.color.set((mode===2||mode===3)?0xb9ceff:0xf3f7ff);hemi.groundColor.set((mode===2||mode===3)?0xb0958a:0xebe4dc);hemi.intensity=ambient;
      sun.color.set(light);sun.intensity=power;
      const u=sky.material.uniforms;
      u.hi.value.set(hi);u.lo.value.set(lo);u.dir.value.set(...pos).normalize();u.night.value=+(mode===2||mode===3);
      u.rain.value=+(mode===4);
      if(!renderer.software){
        mats.road.roughness=mode===4?.26:.83;
        mats.path.roughness=mode===4?.4:.91;
      }
      mats.road.color.setHex(mode===4?0x79818b:0xffffff);
      mats.path.color.setHex(mode===4?0xbac1c8:0xffffff);
      for(const id of ['shop','college','gothic','brick','parade','east','trinity','johns','wilkins']){
        mats[id].emissive.set((mode===2||mode===3)?0x492d1c:0);mats[id].emissiveMap=mats[id].map;
        mats[id].needsUpdate=true;
      }
      mats.turf.emissive.set(mode===3?0xafbcc7:0);
      mats.grass.color.set(mode===3?0xf1f7ff:0xffffff);
      mats.grass.emissive.set(mode===3?0xafbcc7:0);
      snow.visible=mode===3;
    }
    if(last!==mode||Math.hypot(sun.target.position.x-bike.x,sun.target.position.z-bike.z)>15){
      sun.target.position.set(bike.x,0,bike.z);
      sun.position.set(...pos).normalize().multiplyScalar(135).add(sun.target.position);
      sun.shadow.needsUpdate=true;
    }
    last=mode;
    sky.position.copy(camera.position);
    mats.water.map.offset.y=time*.038;
    if(snow.visible){
      snow.position.set(bike.x,8,bike.z);
      const a=snow.geometry.attributes.position;
      for(let i=1;i<a.array.length;i+=3){
        a.array[i]-=dt*(1.9+i%7*.13);
        if(a.array[i]<-28)a.array[i]+=56;
      }
      a.needsUpdate=true;
    }
  };
}
