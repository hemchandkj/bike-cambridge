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
export async function palette(url){
  const load=new T.TextureLoader();
  const [atlas,elm]=await Promise.all(['colleges','elm'].map(id=>load.loadAsync(url('art/'+id+'.webp'))));
  const textures={};
  for(const [i,kind] of ['college','brick','shop','gothic'].entries()){
    const w=atlas.image.width/2;
    textures[kind]=canvasMap(640,c=>c.drawImage(atlas.image,(i%2)*w+3,Math.floor(i/2)*w+3,w-6,w-6,0,0,640,640));
  }
  atlas.dispose();
  elm.colorSpace=T.SRGBColorSpace;
  for(const id of ['setts','path','stone','roof','road','grass','water'])textures[id]=surface(id);
  const result={};
  const mat=opts=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,...opts});
  for(const [k,map] of Object.entries(textures))result[k]=mat({map});
  result.plain=mat({});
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
    this.quad(key,a,b,B,A,col);this.quad(key,b,e,E,B,col);this.quad(key,e,f,F,E,col);
    this.quad(key,f,a,A,F,col);this.quad(key,A,B,E,F,col);this.quad(key,a,f,e,b,col);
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
      o.castShadow=!['path','road','grass','setts','water','dark','bulb'].includes(key);
      o.receiveShadow=true;
      group.add(o);
    }
    this.bins.clear();
  }
}
const color=new T.Color();

export const lighting=[
  ['Afternoon',0x3d92ce,0xfff5d9,0xe3e5d9,0xffe5bb,2.55,1.91,[48,69,78]],
  ['Sunset',0x526c9f,0xffcd95,0xf6cfa8,0xffb56d,3,1.55,[-50,34,82]],
  ['Twilight',0x162854,0xed9d8b,0x747a9c,0xc3cbea,.81,1.18,[35,59,-44]],
  ['Christmas',0x172b51,0xa5bccc,0x96afc9,0xddeeff,1.08,1.51,[65,89,64]],
];

export function atmosphere(scene,renderer,mats){
  const sky=new T.Mesh(new T.SphereGeometry(380,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{hi:{value:new T.Color()},lo:{value:new T.Color()},dir:{value:new T.Vector3()},night:{value:0}},
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec3 v;
      uniform vec3 hi, lo, dir;
      uniform float night;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){
        vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1)),f.x),f.y);
      }
      void main(){
        vec3 ray=normalize(v); float h=max(0.,ray.y);
        vec3 col=mix(lo,hi,1.-exp(-h*4.9));
        vec2 p=ray.xz/(h+.06)*1.55;
        float n=noise(p)*.52+noise(p*2.2)*.24+noise(p*4.4)*.15+noise(p*9.)*.09;
        col=mix(col,mix(vec3(1.),lo,.45),smoothstep(.52,.79,n)*smoothstep(.01,.15,h)*(.83-night*.71));
        float s=max(dot(ray,dir),0.);
        col+=vec3(1.,.8,.5)*(pow(s,18.)*.48+pow(s,580.)*.8+smoothstep(.9995,.9998,s))*(1.-night);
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
  let last=-1;
  return (bike,camera,mode,time,dt)=>{
    const [,hi,lo,fog,light,power,ambient,pos]=lighting[mode];
    if(mode!==last){
      scene.fog.color.set(fog);scene.fog.density=mode===3?.012:.0062;
      hemi.color.set(mode>=2?0xb9ceff:0xe6f1ff);hemi.groundColor.set(mode>=2?0xb0958a:0xe2c8ac);hemi.intensity=ambient;
      sun.color.set(light);sun.intensity=power;
      const u=sky.material.uniforms;
      u.hi.value.set(hi);u.lo.value.set(lo);u.dir.value.set(...pos).normalize();u.night.value=+(mode>=2);
      for(const id of ['shop','college','gothic','brick']){
        mats[id].emissive.set(mode>=2?0x492d1c:0);mats[id].emissiveMap=mats[id].map;
        mats[id].needsUpdate=true;
      }
      mats.grass.color.set(mode===3?0xf1f7ff:0xffffff);
      mats.grass.emissive.set(mode===3?0x828999:0);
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
