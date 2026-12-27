import {sights,rides,views,approaches,pilot,fromMap,dist,clamp} from './cityData.js';
import {formatTime,writeSave} from './ride.js';
import {Scenic,tours} from './scenic.js';
import {lighting} from './materials.js';
import {icon,fillIcons} from './icons.js';
import {cartography,pin} from './cartography.js';

export const $=id=>document.getElementById(id);
const labels=['Chase','Handlebars','High chase'];
const times=['sun','sunset','moon','snow','rain'];
export function interfaceFor(state,sound,resetCamera){
  const {city,bike,trip,save}=state,panel=$('panel'),paint=cartography(city),key={};
  let timeout,down,drag=0,initial=true;
  const notify=msg=>{
    const el=$('toast');el.textContent=msg;el.classList.add('on');clearTimeout(timeout);
    timeout=setTimeout(()=>el.classList.remove('on'),2400);
  };
  fillIcons(document);
  function updateActions(){
    $('rain').hidden=state.mode!==4;
    $('light').innerHTML=icon(times[state.mode]);$('sound').innerHTML=icon(save.muted?'silent':'volume');
    $('sound').title=save.muted?'Turn sound on (F)':'Mute (F)';
  }
  function release(){
    for(const k in key)key[k]=false;
    down=null;state.rear=false;document.querySelectorAll('.held').forEach(el=>el.classList.remove('held'));
  }
  function close(){
    if(panel.open)panel.close();
    state.paused=false;release();sound.wake();state.snap=true;document.activeElement?.blur();
  }
  function open(content,map=false){
    state.paused=true;release();sound.update(bike,true,false);
    panel.className=map?'explore':'';
    panel.innerHTML='<button class="close" aria-label="Close">'+icon('close')+'</button><div class="sheet">'+content+'</div>';
    panel.querySelector('.close').onclick=close;
    if(!panel.open)panel.showModal();
    panel.scrollTop=0;
  }
  panel.oncancel=e=>{e.preventDefault();close()};
  panel.onclick=e=>{if(e.target===panel)close()};
  function shift(n=bike.gear%8+1){
    bike.gear=clamp(n,1,8);
    notify('Ridgeback   ·   '+bike.gear+' / 8   ·   '+(bike.gear<4?'Climb':bike.gear<7?'City':'Fast'));
  }
  function cleanView(){
    const off=document.body.classList.toggle('clean');
    notify(off?'H to show controls':'Controls visible');
  }
  function full(){
    if(document.fullscreenElement)document.exitFullscreen?.();
    else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>notify('Full screen unavailable'));
    else notify('Full screen unavailable');
  }
  function scenic(id){
    trip.cancel();resetCamera();initial=false;drag=0;
    state.scenic=new Scenic(bike,id);
    close();notify(tours[id].name+' · Steer or pedal to take over');
  }
  function stopTrail(){trip.cancel();state.scenic=null;close();notify('Free ride')}
  function ride(id){
    state.scenic=null;trip.start(id);
    if(rides[id].winter)state.mode=3;
    initial=false;resetCamera();updateActions();close();notify('Pedal to start · Follow the gold markers');
  }
  function changeTime(){
    state.mode=(state.mode+1)%lighting.length;updateActions();
    notify(lighting[state.mode][0]);
  }
  function toggleSound(){
    save.muted=!save.muted;writeSave(save);updateActions();
    if(!save.muted)sound.wake();
    notify(save.muted?'Sound off':'Sound on');
  }
  function pause(){
    const info=state.renderer.info();
    open(`<div class="eyebrow">Bike Cambridge</div><h2 id="panelTitle">Ride paused</h2>
    <p>${(bike.metres/1000).toFixed(2)} km &nbsp;·&nbsp; ${formatTime(bike.movingTime)} moving &nbsp;·&nbsp; ${save.stamps.length}/${sights.length} places</p>
    <div class="controls">
    <div>Pedal &amp; brake<b>W / S &nbsp; or &nbsp; ↑ / ↓</b></div>
    <div>Steer<b>A / D &nbsp; or &nbsp; ← / →</b></div>
    <div>Sprint while pedalling<b>Shift</b></div>
    <div>Ring the bell<b>Space / B</b></div>
    <div>Look around<b>Drag the view</b></div>
    <div>Check behind<b>Hold Q</b></div>
    <div>Camera &amp; time of day<b>C / T</b></div>
    <div>Map &amp; rides<b>M</b></div>
    <div>Gears<b>1–8 or [ / ]</b></div>
    <div>Through King’s<b>V</b></div>
    <div>Hide controls / full screen<b>H / X</b></div>
    <div>Return to the road<b>R</b></div>
    </div>
    <p class="note">Coast by releasing the pedals. Brake before a sharp turn. On touchscreens, hold the pedal button to sprint. Tap the speedometer to shift gears.</p>
    <small class="note">${info.backend} · ${info.width} × ${info.height}</small>
    <div class="buttons"><button class="soft" id="mute">${save.muted?'Sound on':'Mute'}</button><button class="soft" id="reset">Reset bike</button></div>
    <div class="buttons"><button class="soft" id="explore">Rides &amp; map</button><button class="primary" id="resume">Resume</button></div>
    ${trip.target||state.scenic?'<button id="end">End '+(state.scenic?'scenic ride':'navigation')+'</button>':''}`);
    $('resume').onclick=close;$('explore').onclick=map;
    $('mute').onclick=()=>{toggleSound();$('mute').textContent=save.muted?'Sound on':'Mute'};
    $('reset').onclick=()=>{reset();close()};
    if($('end'))$('end').onclick=stopTrail;
  }
  function finish(name,elapsed,old){
    const record=!old||elapsed<old;
    open(`<div class="eyebrow">${record?'Personal best':'Ride complete'}</div>
    <h2 id="panelTitle">${name}</h2><p>All stops reached in <b>${formatTime(elapsed)}.${Math.floor(elapsed*10)%10}</b>.</p>
    <p class="note">${name==='Christmas post'?'Merry Christmas, Cambridge. All the cards made it home.':'You’ve visited '+save.stamps.length+' of '+sights.length+' places in Cambridge.'}</p>
    <div class="buttons"><button id="again" class="soft">Ride again</button><button id="resume" class="primary">Free ride</button></div>`);
    $('resume').onclick=close;$('again').onclick=()=>ride(rides.findIndex(t=>t.name===name));
  }
  function map(){
    open(`<div class="atlas"><canvas id="atlas" width="1120" height="1120" aria-label="Cambridge destinations"></canvas></div>
    <aside><div class="eyebrow">${save.stamps.length} of ${sights.length} places visited</div>
    <h2 id="panelTitle">King’s College &amp; the Backs</h2><small class="note">Cambridge · 1 km × 1 km</small>
    <label><select id="place" aria-label="Destination">${sights.map(s=>'<option value="'+s.id+'">'+(s.id+1)+'. '+s.name+(save.stamps.includes(s.id)?' ✓':'')+'</option>').join('')}</select></label>
    <p id="detail" class="note"></p>
    <div class="buttons"><button id="jump" class="soft">Start here</button><button id="go" class="primary">Navigate</button></div>
    ${trip.target||state.scenic?'<button id="end">End '+(state.scenic?'scenic ride':'navigation')+'</button>':''}
    <h3>Scenic rides</h3>
    <p class="note">The bike pedals and steers for you. Drag to look around or take over with the riding controls.</p>
    ${[tours[2],tours[0],tours[1]].map(r=>'<button class="tour" data-scenic="'+tours.indexOf(r)+'"><i>'+icon('camera')+'</i><span>'+r.name+'<small>'+r.caption+'</small></span><em>Ride</em></button>').join('')}
    <h3>Timed rides</h3>
    ${rides.map((r,j)=>{
      const places=[{x:r.start[0],z:r.start[1]},...r.stops.map(i=>sights[i])];
      let length=0;
      for(let i=1;i<places.length;i++){
        const route=city.route(places[i-1],places[i]);
        for(let k=1;k<route.length;k++)length+=dist(route[k-1],route[k]);
      }
      return '<button class="tour" data-tour="'+j+'"><i>'+icon(['bolt','route','snow'][j])+'</i><span>'+r.name+'<small>'+(length/1000).toFixed(2)+' km · '+r.stops.length+' stops'+(save.best[r.name]?' · Best '+formatTime(save.best[r.name]):'')+'</small></span><em>Start</em></button>'
    }).join('')}
    <p class="note">Game routes include college grounds and footpaths. Access and cycling rules vary in real life.</p></aside>`,true);
    const choose=$('place'),atlas=$('atlas');
    const draw=()=>{
      const p=sights[+choose.value],path=city.route(bike,p);
      $('detail').textContent=p.note;
      paint(atlas,bike,trip,save,true,p.id,path);
    };
    choose.value=trip.target?.id??0;choose.onchange=draw;draw();
    atlas.onclick=e=>{
      const box=atlas.getBoundingClientRect(),x=(e.clientX-box.left)/box.width-.5,z=(e.clientY-box.top)/box.height-.5;
      const pt=fromMap(x*2*pilot.half,z*2*pilot.half);
      const s=sights.slice().sort((a,b)=>dist(pin(a),pt)-dist(pin(b),pt))[0];
      if(dist(pt,pin(s))<42){choose.value=s.id;draw()}
    };
    $('jump').onclick=()=>{
      const p=sights[+choose.value];state.scenic=null;trip.cancel();bike.set(p.x,p.z,p.yaw);resetCamera();initial=true;
      // Give the narrow lanes a longer sight line than the navigation pin.
      if(approaches[p.id])bike.set(...approaches[p.id]);
      const [heading,pitch]=views[p.id];
      state.orbit=heading-bike.yaw;state.orbit=Math.atan2(Math.sin(state.orbit),Math.cos(state.orbit));
      state.pitch=pitch;state.sight=true;close();notify(p.name);
    };
    $('go').onclick=()=>{state.scenic=null;trip.cancel();trip.setTarget(+choose.value);close();notify('Follow the gold markers')};
    if($('end'))$('end').onclick=stopTrail;
    for(const el of panel.querySelectorAll('[data-scenic]'))el.onclick=()=>scenic(+el.dataset.scenic);
    for(const el of panel.querySelectorAll('[data-tour]'))el.onclick=()=>ride(+el.dataset.tour);
  }
  function reset(){state.scenic=null;bike.reset(city);initial=false;resetCamera();trip.reroute();notify('Back on the road')}
  function camera(){initial=false;state.view=(state.view+1)%3;resetCamera();notify(labels[state.view])}
  function bell(){sound.ring();state.bell=1;notify('Ring ring!')}
  const actions={intro:()=>scenic(2),gears:shift,sound:toggleSound,light:changeTime,camera,pause,map,minibtn:map,navigation:map,hints:pause,brand:pause,bell};
  for(const [id,act] of Object.entries(actions))$(id).onclick=()=>{$(id).blur();act()};
  const held={KeyW:'pedal',KeyS:'brake',KeyA:'left',KeyD:'right',ArrowUp:'pedal',ArrowDown:'brake',ArrowLeft:'left',ArrowRight:'right',ShiftLeft:'sprint',ShiftRight:'sprint',KeyQ:'rear'};
  const presses={KeyG:shift,Digit1:()=>shift(1),Digit2:()=>shift(2),Digit3:()=>shift(3),Digit4:()=>shift(4),Digit5:()=>shift(5),Digit6:()=>shift(6),Digit7:()=>shift(7),Digit8:()=>shift(8),
    BracketLeft:()=>shift(bike.gear-1),BracketRight:()=>shift(bike.gear+1),
    KeyH:cleanView,KeyX:full,KeyV:()=>state.scenic?stopTrail():scenic(2),KeyB:bell,Space:bell,KeyC:camera,KeyT:changeTime,KeyM:map,Escape:pause,KeyP:pause,Slash:pause,KeyR:reset,KeyF:toggleSound};
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(state.paused){
      if(['KeyM','KeyP'].includes(e.code)&&!e.repeat){e.preventDefault();close()}
      return;
    }
    if(e.code==='Space'&&e.target instanceof HTMLButtonElement)return;
    if(!held[e.code]&&!presses[e.code])return;
    e.preventDefault();if(e.repeat)return;
    sound.wake();
    if(held[e.code])key[held[e.code]]=true;
    else presses[e.code]();
  });
  addEventListener('keyup',e=>{if(held[e.code])key[held[e.code]]=false});
  addEventListener('blur',()=>{release();if(!panel.open&&bike.v>.1)pause()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&!panel.open)pause()});
  const canvas=$('street');
  canvas.onpointerdown=e=>{
    if(state.paused)return;
    sound.wake();canvas.setPointerCapture(e.pointerId);
    down={x:e.clientX,y:e.clientY,a:state.orbit,b:state.pitch};initial=false;
  };
  canvas.onpointermove=e=>{
    if(!down)return;
    state.orbit=down.a-(e.clientX-down.x)*.0055;state.pitch=clamp(down.b+(e.clientY-down.y)*.004,-.52,.77);drag=.95;
  };
  canvas.onlostpointercapture=()=>{down=null};
  let pedalStart=0;
  for(const el of document.querySelectorAll('[data-key]')){
    const k=el.dataset.key;
    el.onpointerdown=e=>{
      e.preventDefault();el.setPointerCapture(e.pointerId);sound.wake();key[k]=true;
      if(k==='pedal')pedalStart=state.time;
      el.classList.add('held');
    };
    el.onlostpointercapture=el.onpointercancel=el.onpointerup=()=>{
      key[k]=false;el.classList.remove('held');if(k==='pedal'){pedalStart=0;key.sprint=false}
    };
  }
  function input(dt){
    if(pedalStart&&state.time-pedalStart>1.65)key.sprint=true;
    if(key.pedal||key.left||key.right||key.brake){
      if(state.scenic)notify('You’re riding');
      state.scenic=null;initial=false;state.sight=false;
    }
    if(state.scenic?.done){
      notify('Scenic ride complete');state.scenic=null;
    }
    drag-=dt;
    if(!initial&&!down&&(drag<0||bike.v>1&&drag<.4)){
      const [a,p]=state.scenic&&state.view===1?state.scenic.look(bike):[0,0];
      const f=1-Math.exp(-dt*(state.scenic?2.9:3.6));
      state.orbit+=(a-state.orbit)*f;state.pitch+=(p-state.pitch)*f;
    }
    state.bell=Math.max(0,state.bell-dt*.58);state.rear=key.rear;
    return key;
  }
  function draw(){
    const p=city.nearest(bike.x,bike.z);
    const inCourt=bike.x> -65&&bike.x<16&&bike.z>68&&bike.z<153;
    $('location').textContent=inCourt?'King’s Front Court':p.d>12?'College grounds':p.s.name||({cycleway:'Cycle path',path:'College path',setts:'College lane',tarmac:'Cambridge'})[p.s.type]||'Cambridge';
    $('gear').textContent=bike.gear+' / 8';
    $('speed').textContent=Math.round(bike.v*3.6);
    $('speedarc').style.strokeDasharray=Math.max(1,bike.v*8)+' 100';
    $('trip').textContent=(bike.metres/1000).toFixed(2)+' km';
    $('time').textContent=formatTime(bike.movingTime);
    $('effort').style.width=(bike.effort*100)+'%';
    $('navigation').hidden=!trip.target;
    if(trip.target){
      const guide=trip.guidance();
      $('target').textContent=trip.target.name;
      $('distance').textContent=Math.round(guide.distance)+' m'+(trip.trail?'  ·  '+(trip.index+1)+'/'+trip.trail.stops.length+'  ·  '+formatTime(trip.elapsed):'');
      $('direction').style.transform='rotate('+guide.bearing+'rad)';
    }
    paint($('mini'),bike,trip,save);
    $('launch').hidden=!!state.scenic||!!trip.target||bike.metres>2||state.sight||!initial;
    sound.update(bike,state.paused,p.s.type==='setts',state.mode,state.time);
  }
  const rain=$('rain'),brush=rain.getContext('2d');
  function weather(){
    if(rain.hidden)return;
    if(rain.width!==innerWidth||rain.height!==innerHeight){rain.width=innerWidth;rain.height=innerHeight}
    const t=state.time,v=bike.v,w=rain.width,h=rain.height;
    brush.clearRect(0,0,w,h);brush.strokeStyle='rgba(231,247,255,.24)';
    for(let layer=1;layer<=3;layer++){
      brush.lineWidth=layer*.46;brush.beginPath();
      for(let j=1;j<=w*h/3600;j++){
        const y=(j*143.6*layer+t*(dropSpeed(j,layer)))%(h+40)-20;
        const x=(j*93.81+layer*213.41-t*45+w*900)%w;
        brush.moveTo(x,y);brush.lineTo(x-1.6*layer+v*(x/w-.5)*layer,y+layer*6.8);
      }
      brush.stroke();
    }
  }
  function dropSpeed(j,layer){return 275+layer*223+j%43*4}
  updateActions();
  return {draw,input,notify,finish,weather};
}
