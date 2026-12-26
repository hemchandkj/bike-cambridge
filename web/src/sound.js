// All sources go through one bus, including sounds still decoding when paused.
// Local coordinates are metres, x east, z south. The rider faces north at yaw 0.
const sat = x => Math.max(0, Math.min(1,x));
const near = (distance, radius) => 1 / (1 + (distance/radius)**2);
const approach = (param, value, t, seconds=.08) => param.setTargetAtTime(value,t,seconds);
const cam = [[-4,-480],[-99,-340],[-123,-264],[-218,-152],[-208,-48],
  [-194,178],[-166,291],[-98,383],[-125,520]];

function riverPosition(b) {
  let nearest;
  for(let i=1;i<cam.length;i++){
    const [x,z]=cam[i-1],dx=cam[i][0]-x,dz=cam[i][1]-z;
    const u=sat(((b.x-x)*dx+(b.z-z)*dz)/(dx*dx+dz*dz));
    const rx=x+u*dx-b.x,rz=z+u*dz-b.z,d=Math.hypot(rx,rz);
    if(!nearest||d<nearest.d) nearest={rx,rz,d};
  }
  return nearest;
}

// Short impulses baked into a loop tick at wheel/cassette speed even when
// graphics frames are far apart. Vary timbre slightly from tooth to tooth.
function mechanism(c,count,hz,pitch,decay) {
  const sr=c.sampleRate,buf=c.createBuffer(1,Math.round(sr*count/hz),sr);
  const out=buf.getChannelData(0);
  for(let i=0;i<count;i++){
    const offset=Math.floor((i+.02*Math.random())*sr/hz),f=pitch*(.9+Math.random()*.2);
    const amplitude=.35+.3*Math.random()+(i%4===0?.23:0);
    for(let j=0;j<sr*decay*6;j++){
      const t=j/sr,s=t*f*2*Math.PI;
      out[(j+offset)%out.length]+=amplitude*(.46*Math.sin(s)+.21*Math.sin(1.92*s)
        +(Math.random()-.5)*.78)*Math.exp(-t/decay);
    }
  }
  return buf;
}

export class Sound {
  constructor(save){this.save=save;this.layers={};this.nextBell=11}
  wake(){
    if(this.save.muted)return;
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context||this.unavailable)return;
    if(!this.ctx){
      try{this.setup(new Context())}
      catch{
        this.ctx?.close().catch(()=>{});
        this.ctx=null;this.unavailable=true;return;
      }
    }
    if(this.ctx.state==='suspended'||this.ctx.state==='interrupted')this.ctx.resume().catch(()=>{});
  }
  setup(c){
    this.ctx=c;
    const limiter=c.createDynamicsCompressor();
    limiter.threshold.value=-9;limiter.ratio.value=8;limiter.knee.value=5;
    this.master=c.createGain();this.master.gain.value=0;
    this.master.connect(limiter).connect(c.destination);
    for(const id of ['river','market','rain']){
      const layer=this.channel();
      this.layers[id]=layer;
      this.environment(id,layer).catch(()=>{}); // The bike remains usable if a device can't decode MP3.
    }
    const noise=c.createBuffer(1,c.sampleRate*3,c.sampleRate);
    const pcm=noise.getChannelData(0);
    for(let i=0;i<pcm.length;i++)pcm[i]=Math.random()*2-1;
    this.wind=this.loop(noise,'lowpass',230,.48);
    this.tyres=this.loop(noise,'bandpass',740,.74);
    this.brakes=this.loop(noise,'bandpass',2190,6);
    this.chain=this.loop(mechanism(c,41,35,1640,.0022));
    this.coast=this.loop(mechanism(c,26,50,3040,.0012));
    this.stones=this.loop(mechanism(c,18,20,116,.006));
    this.tower=this.channel();
    this.clock=this.channel();
  }
  channel(){
    const c=this.ctx,gain=c.createGain(),pan=c.createStereoPanner?.();
    gain.gain.value=0;
    if(pan) gain.connect(pan).connect(this.master);
    else gain.connect(this.master);
    return {gain,pan};
  }
  loop(buffer,type,hz,q,layer=this.channel()){
    const c=this.ctx,player=c.createBufferSource();
    player.buffer=buffer;player.loop=true;
    if(type){
      const filter=layer.filter=c.createBiquadFilter();
      filter.type=type;filter.frequency.value=hz;filter.Q.value=q;
      player.connect(filter).connect(layer.gain);
    }else player.connect(layer.gain);
    layer.player=player;player.start(0,Math.random()*buffer.duration);
    return layer;
  }
  async environment(id,layer){
    const key='sfx/'+id+'.mp3';
    const embedded=window.cambridgeAssets?.[key];
    let bytes;
    if(embedded){
      const raw=atob(embedded.slice(embedded.indexOf(',')+1));
      bytes=Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer;
    }else{
      const res=await fetch('./public/'+key);
      if(!res.ok)return;
      bytes=await res.arrayBuffer();
    }
    const clip=await this.ctx.decodeAudioData(bytes);
    // Each loop has an equal-power crossfade. Avoid encoder padding in browsers
    // which retain the MPEG delay by overlapping a further 150 ms in memory.
    const n=Math.floor(clip.sampleRate*.15),end=clip.length-n;
    for(let j=0;j<clip.numberOfChannels;j++){
      const a=clip.getChannelData(j);
      for(let i=0;i<n;i++){
        const u=i*Math.PI/(2*n);
        a[end+i]=Math.cos(u)*a[end+i]+Math.sin(u)*a[i];
      }
    }
    this.loop(clip,null,null,null,layer);
    layer.player.loopStart=n/clip.sampleRate;
    if(id==='river')layer.player.playbackRate.value=.961;
  }
  tone(frequency,amp,duration,delay=0,bus=this.master,attack=.002){
    const c=this.ctx;
    if(!c||this.save.muted)return;
    const start=c.currentTime+delay;
    const tone=c.createOscillator(),gain=c.createGain();
    tone.frequency.value=frequency;tone.connect(gain).connect(bus);
    gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(amp,start+attack);
    gain.gain.exponentialRampToValueAtTime(.00001,start+duration);
    tone.start(start);tone.stop(start+duration);
  }
  ring(){
    this.wake();
    if(!this.ctx||this.save.muted)return;
    const t=this.ctx.currentTime;
    if(this.lastRing!==undefined&&t-this.lastRing<.21)return;
    this.lastRing=t;
    approach(this.master.gain,.75,t,.004);
    for(const d of [0,.133]){
      for(const [hz,gain,tail] of [[1470,.12,1.24],[1492,.052,.75],[3092,.04,.48],[4138,.022,.19],[715,.05,.024]])
        this.tone(hz,gain,tail,d);
    }
  }
  update(b,paused,rough,mode=0,time=0){
    if(!this.ctx)return;
    const t=this.ctx.currentTime,quiet=this.save.muted||paused;
    approach(this.master.gain,quiet?0:.75,t,.025);
    if(quiet){this.previous=null;return}
    const v=b.v,speed=sat(v/10),wet=mode===4;
    const mix=(layer,volume,rate)=>{
      approach(layer.gain.gain,volume,t);
      if(rate!==undefined)approach(layer.player.playbackRate,Math.max(.18,rate),t,.05);
    };
    const spatial=(layer,volume,dx,dz)=>{
      mix(layer,volume);
      const lateral=dx*Math.cos(b.yaw)+dz*Math.sin(b.yaw);
      if(layer.pan)approach(layer.pan.pan,.78*lateral/Math.max(14,Math.hypot(dx,dz)),t,.12);
    };
    const braking=this.previous&&time>this.previous.time&&this.previous.v-v>2.9*(time-this.previous.time)&&v>.1;
    this.previous={time,v};
    const cadence=sat(b.cadence/10);
    mix(this.wind,.45*speed**1.44*(1+.08*Math.cos(time*2)));
    approach(this.wind.filter.frequency,140+speed*330,t);
    mix(this.tyres,(wet?.111:rough?.084:.058)*speed**.86);
    approach(this.tyres.filter.frequency,(wet?1390:rough?480:910)+speed*290,t);
    mix(this.brakes,braking?.098:0);
    approach(this.brakes.filter.frequency,1490+speed*610,t);
    mix(this.chain,.096*cadence*(.83+.17*Math.cos(2*b.crank)),b.cadence/6);
    mix(this.coast,.124*sat(v*.63)*(1-sat(b.cadence*1.5)),v/4.4);
    mix(this.stones,rough?.18*speed:0,v/4.2);
    const {rx,rz,d}=riverPosition(b);
    const park=near(Math.hypot(b.x+346,b.z+38),80);
    spatial(this.layers.river,(.053+.49*near(d,39)+.19*park)*((mode===3||wet) ? .44 : 1),rx,rz);
    const dx=139-b.x,dz=3-b.z;
    const parade=near(Math.hypot(b.x-51,(b.z-36)*.35),35);
    const town=near(Math.hypot(b.x-73,(b.z+229)*.31),45);
    spatial(this.layers.market,(.62*near(Math.hypot(dx,dz),38)+.17*parade+.13*town)*(mode===2?.51:wet?.67:1),dx,dz);
    mix(this.layers.rain,wet?.52:0);
    // Independently placed bell tower and clock escapement. Their levels and
    // left/right position keep following the listener as each strike fades.
    const towerDist=Math.hypot(72-b.x,-5-b.z);
    spatial(this.tower,near(towerDist,86),72-b.x,-5-b.z);
    if(time>=this.nextBell){
      this.nextBell=time+61;
      if(towerDist<330){
        for(const [hz,amp,duration] of [[156,.064,6],[310,.085,5.7],[312,.042,5.1],[371,.052,4.7],[465,.035,3],[626,.022,2.8],[834,.015,1.2],[1204,.011,.74]])
          this.tone(hz,amp,duration,0,this.tower.gain,.016);
      }
    }
    const clockDist=Math.hypot(48-b.x,169-b.z);
    spatial(this.clock,near(clockDist,5),48-b.x,169-b.z);
    if(clockDist<16&&Math.floor(time)!==this.second){
      this.second=Math.floor(time);
      this.tone(1105,.071,.065,0,this.clock.gain);
      this.tone(689,.049,.048,.073,this.clock.gain);
    }
  }
}
