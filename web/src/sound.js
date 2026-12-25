// Original mechanical sound effects. Start only after interaction.
export class Sound {
  constructor(save){this.save=save;this.tick=0}
  wake(){
    if(this.save.muted||!window.AudioContext)return;
    if(!this.ctx){
      const c=this.ctx=new AudioContext();
      this.master=c.createGain();this.master.gain.value=.63;this.master.connect(c.destination);
      const buf=c.createBuffer(1,c.sampleRate*2,c.sampleRate);
      const data=buf.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      const source=c.createBufferSource();source.buffer=buf;source.loop=true;
      this.filter=c.createBiquadFilter();this.filter.type='lowpass';
      this.wind=c.createGain();this.wind.gain.value=0;
      source.connect(this.filter).connect(this.wind).connect(this.master);source.start();
    }
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
  }
  tone(frequency,amp,duration,delay=0){
    const c=this.ctx;
    if(!c||this.save.muted)return;
    const start=c.currentTime+delay;
    const tone=c.createOscillator(),gain=c.createGain();
    tone.frequency.value=frequency;tone.connect(gain).connect(this.master);
    gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(amp,start+.003);
    gain.gain.exponentialRampToValueAtTime(.00001,start+duration);tone.start(start);tone.stop(start+duration);
  }
  ring(){
    this.wake();
    for(const d of [0,.138]){
      this.tone(1470,.155,1.24,d);this.tone(1492,.07,.75,d);
      this.tone(3092,.056,.48,d);this.tone(4138,.028,.19,d);
    }
  }
  update(b,paused,rough){
    if(!this.ctx)return;
    const t=this.ctx.currentTime,v=paused?0:b.v;
    this.master.gain.setTargetAtTime(this.save.muted||paused?0:.6,t,.032);
    this.wind.gain.setTargetAtTime((v/10)**1.3*(rough?.245:.165),t,.055);
    this.filter.frequency.setTargetAtTime(155+v*(rough?91:40),t,.08);
    if(v>.45&&b.cadence<.5&&b.metres-this.tick>.22){
      this.tone(670+Math.random()*60,.019,.026);this.tick=b.metres;
    }
  }
}
