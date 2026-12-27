import {clamp, turn, dist, elevation, sights, rides, inPilot} from './cityData.js';

// Steering is expressed at the front axle. Integrate the rear wheel path in small
// increments so the wheel cannot tunnel through a wall on a slow frame.
export class Bike {
  gear=5; braking=false; metres=0; movingTime=0; cadence=0; crank=0; steering=0; roll=0; effort=1;
  set(x,z,yaw){
    Object.assign(this,{x,z,yaw,v:0,braking:false,steering:0,roll:0,cadence:0,bump:0,grade:0,ground:elevation(x,z)});
  }
  constructor(){this.set(45.6,116,.061)}
  reset(city){
    const p=city.nearest(this.x,this.z,true);
    let yaw=Math.atan2(p.s.ux,-p.s.uz);
    if(Math.abs(turn(this.yaw-yaw))>Math.PI/2)yaw+=Math.PI;
    const candidates=[p,...sights.slice().sort((a,b)=>dist(this,a)-dist(this,b))];
    for(const q of candidates)if(!city.wall(q.x,q.z,.6)){this.set(q.x,q.z,q.yaw??yaw);return}
  }
  step(h,key,city,feedback) {
    const {x,z,v,yaw}=this, near=city.nearest(x,z), road=near.s;
    const dir=(key.right?1:0)-(key.left?1:0);
    const grass=near.d>road.width/2&&city.grass(x,z);
    const rough=grass||road.type==='setts'||road.type==='path';
    const effort=key.sprint&&key.pedal&&this.effort>.015&&!this.spent;
    this.effort=clamp(this.effort+h*(effort?-.08:.042),0,1);
    if(!effort&&this.effort<.02)this.spent=true;
    if(this.effort>.25||!key.sprint)this.spent=false;
    // ~85 kg combined mass. Wind drag, rolling resistance and slope all
    // continue to act while coasting. Power falls away at high cadence.
    this.braking=!!key.brake&&v>.04;
    const drive=key.pedal&&!key.brake;
    // 40-tooth chainring, 11–45 cassette and a nominal 700×45 tyre.
    const ratio=[45,35,27,22,18,15,13,11][this.gear-1]/40;
    const gearing=.45+ratio*1.22;
    const thrust=drive?Math.min((effort?3.25:2.05)*gearing,(effort?6.2:3.4)/Math.max(v,1))*
      clamp(((effort?14.2:10.42)-v*ratio/.356)*.72,0,1):0;
    const dx=Math.sin(yaw),dz=-Math.cos(yaw);
    this.grade=elevation(x+dx*.5,z+dz*.5)-elevation(x-dx*.5,z-dz*.5);
    const resistance=(grass?.75:rough?.21:.115)+.0043*v*v+9.81*this.grade;
    this.v=clamp(v+h*(thrust-resistance-(key.brake?5.3:0)),0,14);
    const maxSteer=Math.min(.68,Math.atan(5.6/Math.max(v*v,1)),1.62/Math.max(v,1));
    const steer=clamp(key.angle??maxSteer*dir,-maxSteer,maxSteer);
    this.steering+=(steer-this.steering)*(1-Math.exp(-h*(dir?8:14)));
    let omega=Math.tan(this.steering)*Math.max(2.05,v)/1.07;
    if(key.angle==null&&!dir&&near.d<road.width*.46&&v>1){
      // Small heading assist, which releases immediately when turning.
      const delta=turn(Math.atan2(road.ux,-road.uz)-yaw);
      const correction=Math.asin(Math.sin(delta)*Math.sign(Math.cos(delta)));
      if(Math.abs(correction)<.17)omega+=correction*2.8;
    }
    this.yaw=turn(yaw+omega*h);
    this.roll+=(Math.atan(omega*v/9.81)*.77-this.roll)*(1-Math.exp(-h*7));
    const travel=this.v*h;
    this.cadence+=((drive?Math.min(14.5,this.v*ratio/.356):0)-this.cadence)*(1-Math.exp(-h*8));
    this.crank+=this.cadence*h;
    this.bump=rough?Math.sin(this.metres*32)*Math.min(.009,v*.002):0;
    if(!travel)return;
    const nx=x+travel*Math.sin(this.yaw),nz=z-travel*Math.cos(this.yaw);
    const edge=!inPilot(nx,nz);
    const wall=city.wall(nx,nz,.44);
    let water=false;
    if(city.wet(nx,nz)&&elevation(nx,nz)===0){
      const q=city.nearest(nx,nz);
      water=q.d>q.s.width*.5;
    }
    if(edge||wall||water){
      this.v=0;
      if(v>.6)feedback(edge?'Edge of the map · turn around':water?'River Cam · find a bridge':'Turn to move away · R to reset');
      return;
    }
    this.x=nx;this.z=nz;this.metres+=travel;this.ground=elevation(nx,nz);
    if(this.v>.15)this.movingTime+=h;
  }
}

export const formatTime=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
export function readSave(){
  try{const data=JSON.parse(localStorage.getItem('cambridge.ride.1'));if(Array.isArray(data?.stamps)&&data?.best)return data}catch{}
  return {stamps:[],best:{},muted:false};
}
export function writeSave(data){
  try{localStorage.setItem('cambridge.ride.1',JSON.stringify(data))}catch{}
}
export class Trip {
  target=null; trail=null; path=[]; elapsed=0; index=0; ready=false;
  constructor(city,bike,save){
    Object.assign(this,{city,bike,save});
  }
  cancel(){this.target=this.trail=null;this.path=[];this.ready=false}
  setTarget(id){
    this.target=sights[id];this.reroute();
  }
  reroute(){
    if(!this.target)return;
    this.path=this.city.route(this.bike,this.target);
    this.last={x:this.bike.x,z:this.bike.z};
  }
  start(id){
    const trail=rides[id];
    this.bike.set(...trail.start);
    this.trail=trail;this.index=0;this.elapsed=0;this.ready=true;
    this.setTarget(trail.stops[0]);
  }
  tick(dt,notify,finish){
    if(this.ready&&this.bike.v>.05)this.ready=false;
    if(this.trail&&!this.ready)this.elapsed+=dt;
    for(const s of sights){
      if(dist(this.bike,s)>10)continue;
      if(!this.save.stamps.includes(s.id)){
        this.save.stamps.push(s.id);writeSave(this.save);
        if(this.target!==s)notify(s.name+'  ·  '+this.save.stamps.length+' / '+sights.length);
      }
      if(this.target!==s)continue;
      if(!this.trail){notify('Arrived at '+s.name);this.cancel();continue}
      this.index++;
      if(this.index===this.trail.stops.length){
        const name=this.trail.name,old=this.save.best[name];
        if(!old||old>this.elapsed)this.save.best[name]=this.elapsed;
        writeSave(this.save);this.cancel();finish(name,this.elapsed,old);return;
      }
      this.setTarget(this.trail.stops[this.index]);notify(s.name+'  ✓');
    }
    if(this.target&&dist(this.bike,this.last)>4)this.reroute();
  }
  guidance(){
    let distance=0, aim=this.target,found=false;
    for(let i=1;i<this.path.length;i++){
      const a=i===1?this.bike:this.path[i-1], b=this.path[i];
      const len=dist(a,b);
      if(!found&&distance+len>=12){
        const k=(12-distance)/len;
        aim={x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k};found=true;
      }
      distance+=len;
    }
    return {distance,bearing:turn(Math.atan2(aim.x-this.bike.x,this.bike.z-aim.z)-this.bike.yaw)};
  }
}
