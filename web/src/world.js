import {software} from './software.js';
import * as T from 'three';
import {palette,atmosphere} from './materials.js';
import {buildCity} from './architecture.js';
import {streetLife} from './street.js';
import {cockpit} from './cockpit.js';
import {neighbours} from './locals.js';
import {river} from './river.js';
import {cyclist} from './cyclist.js';
import {clamp,turn,project} from './cityData.js';

export async function world3D(canvas,city,url){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(59,innerWidth/innerHeight,.044,465);
  const gl=canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'});
  const renderer=gl?new T.WebGLRenderer({canvas,context:gl}):software(canvas);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  let ratio=Math.min(devicePixelRatio,1.6,Math.sqrt(2750000/(innerWidth*innerHeight)));
  function resize(){
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);
  }
  resize();addEventListener('resize',resize);
  const mats=await palette(url,renderer.software);
  const sky=atmosphere(scene,renderer,mats);
  const clock=buildCity(city,scene,mats);
  const boats=streetLife(scene,city,mats);
  city.connect();
  const water=river(scene,city,mats,renderer),bars=cockpit(scene,mats);
  if(renderer.software)renderer.prepare?.(city,scene);

  const player=cyclist(scene,mats),traffic=neighbours(scene,city,mats);
  const lamp=new T.SpotLight(0xffecc3,0,16,.48,.62,1.55);scene.add(lamp,lamp.target);
  const marker=new T.Group(),markMat=new T.MeshBasicMaterial({color:0xffca57,transparent:true,opacity:.89,side:T.DoubleSide});
  for(let i=0;i<2;i++){
    const o=new T.Mesh(new T.RingGeometry(2.25+i*.24,2.38+i*.24,56),markMat);
    o.rotation.x=-Math.PI/2;marker.add(o);
  }
  scene.add(marker);
  const arrow=new T.Mesh(new T.ConeGeometry(.35,.7,5),markMat);arrow.rotation.z=Math.PI;marker.add(arrow);
  const guidance=[];
  for(let i=0;i<24;i++){
    const g=new T.Mesh(new T.CircleGeometry(.105,8),markMat);
    g.rotation.x=-Math.PI/2;scene.add(g);guidance.push(g);
  }
  let yaw,frames=0,frameTime=0,previous;
  const render=function(state,dt,force=false){
    const {bike:b,mode,view,time,orbit,pitch,trip}=state;
    const first=view===1;
    if(force||yaw===undefined||previous!==view)yaw=b.yaw;
    previous=view;
    yaw+=turn(b.yaw-yaw)*(1-Math.exp(-dt*11));
    const angle=(first?b.yaw:yaw)+orbit+(state.rear?Math.PI:0);
    const fx=Math.sin(angle),fz=-Math.cos(angle);
    const height=b.ground+.107+b.bump;
    const fov=state.sight?75:(first?(camera.aspect<1?76:64):view===2?57:camera.aspect<.9?69:59)+b.v*.32;
    const cadence=Math.min(1,b.cadence/9);
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
    if(first){
      camera.position.set(b.x-Math.sin(b.yaw)*.226,height+1.588,b.z+Math.cos(b.yaw)*.226);
      const rock=Math.sin(b.crank)*.024*cadence;
      camera.position.x+=Math.cos(b.yaw)*rock;
      camera.position.z+=Math.sin(b.yaw)*rock;
      camera.position.y+=.009*Math.cos(2*b.crank)*cadence;
      camera.rotation.set((state.sight?-.05:-.102)+b.grade*.4+pitch-.012*(b.braking?1:0),-angle,-b.roll*.235-.003*rock,'YXZ');
    }else{
      let back=state.sight?5.15:view===2?7.35:4.42;
      const high=state.sight?(b.ground>.01?3.6:2.45):view===2?5.64:2.02;
      for(let r=.68;r<back+.21;r+=.22)if(city.solid.near(b.x-fx*r,b.z-fz*r).some(s=>s.h>2&&project(s,b.x-fx*r,b.z-fz*r).d<.2)){back=Math.max(.64,r-.24);break}
      camera.position.set(b.x-fx*back,height+high+Math.max(0,2.6-back)*.45,b.z-fz*back);
      camera.rotation.set((state.sight?(b.ground>.01?-.27:-.071):view===2?-.405:-.117)+pitch-Math.max(0,2.6-back)*.225+b.grade*.32,-angle,-b.roll*.073,'YXZ');
    }
    player.base.visible=!first;
    if(!first){player.update(b,false);player.base.rotateX(Math.atan(b.grade))}
    sky(b,camera,mode,time,dt);traffic(b,time,state.bell);boats(time,mode);
    clock?.(time,b);
    bars(state,camera,dt,false);
    water(b,camera,mode,time,dt);
    bars(state,camera,dt,first);
    lamp.position.set(b.x,height+1.2,b.z);lamp.target.position.set(b.x+Math.sin(b.yaw)*5,height,b.z-Math.cos(b.yaw)*5);
    lamp.intensity=mode===2||mode===3?27:mode===4?10:0;
    marker.visible=!!trip.target;
    if(trip.target){
      marker.position.set(trip.target.x,state.elevation(trip.target.x,trip.target.z)+.158,trip.target.z);
      arrow.position.y=2.46+.19*Math.sin(time*3);arrow.rotation.y=time;
    }
    let k=0,d=2;
    for(let i=1;i<trip.path.length&&k<guidance.length;i++){
      const a=i===1?b:trip.path[i-1],v=trip.path[i],l=Math.hypot(v.x-a.x,v.z-a.z);
      while(d<l&&k<guidance.length){
        const x=a.x+(v.x-a.x)*d/l,z=a.z+(v.z-a.z)*d/l,m=guidance[k++];
        m.position.set(x,.139+state.elevation(x,z),z);m.visible=true;d+=2.28;
      }
      d-=l;
    }
    for(;k<guidance.length;k++)guidance[k].visible=false;
    if(renderer.software)renderer.moving(b.v>.05||Math.abs(b.steering)>.02);
    renderer.render(scene,camera);
    if(!renderer.software&&dt>0&&dt<.18){
      frames++;frameTime+=dt;
      if(frames===90){
        const next=clamp(ratio*(frameTime>3.6?.83:frameTime<1.62?1.07:1),.72,Math.min(1.65,devicePixelRatio));
        if(Math.abs(next-ratio)>.04){ratio=next;resize()}
        frames=frameTime=0;
      }
    }
  };
  render.info=()=>({backend:gl?'WebGL 2':'Software',width:canvas.width,height:canvas.height});
  return render;
}
