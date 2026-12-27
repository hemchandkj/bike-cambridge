import {City,decodeTile,elevation} from './cityData.js';
import {Bike,Trip,readSave} from './ride.js';
import {Sound} from './sound.js';
import {world3D} from './world.js';
import {$,interfaceFor} from './ui.js';

async function data(path){
  const packed=window.cambridgeAssets?.['world/'+path];
  if(packed){
    if(typeof packed!=='string')return packed;
    const s=atob(packed),bytes=new Uint8Array(s.length);
    for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);
    return bytes.buffer;
  }
  const result=await fetch('./public/world/'+path);
  if(!result.ok)throw Error('Map file unavailable: '+path);
  return path.endsWith('.json')?result.json():result.arrayBuffer();
}
function progress(n,label){
  $('load').value=n;$('status').textContent=label;
}
async function start(){
  progress(9,'Unfolding the map…');
  const [D,manifest,graph]=await Promise.all([window.DracoDecoderModule(),data('manifest.json'),data('graph.json')]);
  let count=0;
  const tiles=await Promise.all(manifest.chunks.map(async item=>{
    const tile=decodeTile(await data(item.file),D);
    progress(12+45*(++count/manifest.chunks.length),'Building the streets…');
    return tile;
  }));
  const city=new City(graph,tiles.flat()),bike=new Bike(),save=readSave();
  bike.set(44.4,144,.027);
  const state={city,bike,save,trip:new Trip(city,bike,save),elevation,time:0,view:1,mode:0,orbit:-Math.min(.185,.06+.23*Math.max(0,innerWidth/innerHeight-1.42)),pitch:.095,bell:0,paused:false,snap:true};
  const sound=new Sound(save);
  progress(65,'Opening the college gates…');
  await new Promise(r=>setTimeout(r,20));
  const canvas=$('street');
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();state.paused=true;
    $('curtain').hidden=false;$('curtain').style.opacity=1;
    $('status').textContent='Graphics interrupted. Reload to ride again.';
  });
  const render=await world3D(canvas,city,path=>window.cambridgeAssets?.[path]||'./public/'+path);
  state.renderer=render;
  const ui=interfaceFor(state,sound,()=>{state.snap=true;state.orbit=0;state.pitch=0;state.sight=false});
  progress(96,'Unlocking your bike…');
  render(state,0,true);ui.draw();
  progress(100,'Ready');
  $('hud').hidden=false;
  $('curtain').style.opacity=0;
  setTimeout(()=>$('curtain').hidden=true,370);
  let previous=performance.now(),elapsed=0;
  function frame(now){
    const dt=Math.max(0,Math.min(.2,(now-previous)*.001));previous=now;
    if(!state.paused){
      state.time+=dt;const key=ui.input(dt);
      const steps=Math.max(1,Math.ceil(dt*100));
      for(let i=0;i<steps;i++)bike.step(dt/steps,state.scenic?.input(bike)??key,city,message=>{state.scenic=null;ui.notify(message)});
      state.trip.tick(dt,ui.notify,ui.finish);
      elapsed+=dt;
      if(elapsed>=.085||state.snap){elapsed=0;ui.draw()}
      render(state,dt,state.snap);ui.weather();state.snap=false;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
start().catch(error=>{
  console.error(error);
  $('status').textContent='Unable to start the ride. '+error.message;
});
