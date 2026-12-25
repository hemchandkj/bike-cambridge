import {sights,rides,views,dist,clamp} from './cityData.js';
import {formatTime,writeSave} from './ride.js';
import {lighting} from './materials.js';
import {icon,fillIcons} from './icons.js';
import {cartography} from './cartography.js';

export const $=id=>document.getElementById(id);
const labels=['Chase','Handlebars','High chase'];
const times=['sun','sunset','moon','snow'];
export function interfaceFor(state,sound,resetCamera){
  const {city,bike,trip,save}=state,panel=$('panel'),paint=cartography(city),key={};
  let timeout,down,drag=0,initial=true;
  const notify=msg=>{
    const el=$('toast');el.textContent=msg;el.classList.add('on');clearTimeout(timeout);
    timeout=setTimeout(()=>el.classList.remove('on'),2400);
  };
  fillIcons(document);
  function updateActions(){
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
  function stopTrail(){trip.cancel();close();notify('Free ride')}
  function ride(id){
    trip.start(id);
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
    <div>Return to the road<b>R</b></div>
    </div>
    <p class="note">Coast by releasing the pedals. Brake before a sharp turn. On touchscreens, hold the pedal button to sprint.</p>
    <div class="buttons"><button class="soft" id="mute">${save.muted?'Sound on':'Mute'}</button><button class="soft" id="reset">Reset bike</button></div>
    <div class="buttons"><button class="soft" id="explore">Rides &amp; map</button><button class="primary" id="resume">Resume</button></div>
    ${trip.target?'<button id="end">End navigation</button>':''}`);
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
    <h2 id="panelTitle">Ride Cambridge</h2>
    <label><select id="place" aria-label="Destination">${sights.map(s=>'<option value="'+s.id+'">'+(s.id+1)+'. '+s.name+(save.stamps.includes(s.id)?' ✓':'')+'</option>').join('')}</select></label>
    <p id="detail" class="note"></p>
    <div class="buttons"><button id="jump" class="soft">Start here</button><button id="go" class="primary">Navigate</button></div>
    ${trip.target?'<button id="end">End navigation</button>':''}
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
      const pt={x:x*1040+12,z:z*1040+25};
      const s=sights.slice().sort((a,b)=>dist(a,pt)-dist(b,pt))[0];
      if(dist(pt,s)<42){choose.value=s.id;draw()}
    };
    $('jump').onclick=()=>{
      const p=sights[+choose.value];trip.cancel();bike.set(p.x,p.z,p.yaw);resetCamera();initial=true;
      const [heading,pitch]=views[p.id];
      state.orbit=heading-p.yaw;state.orbit=Math.atan2(Math.sin(state.orbit),Math.cos(state.orbit));
      state.pitch=pitch;state.sight=true;close();notify(p.name);
    };
    $('go').onclick=()=>{trip.cancel();trip.setTarget(+choose.value);close();notify('Follow the gold markers')};
    if($('end'))$('end').onclick=stopTrail;
    for(const el of panel.querySelectorAll('.tour'))el.onclick=()=>ride(+el.dataset.tour);
  }
  function reset(){bike.reset(city);initial=false;resetCamera();trip.reroute();notify('Back on the road')}
  function camera(){initial=false;state.view=(state.view+1)%3;resetCamera();notify(labels[state.view])}
  function bell(){sound.ring();state.bell=1;notify('Ring ring!')}
  const actions={sound:toggleSound,light:changeTime,camera,pause,map,minibtn:map,navigation:map,hints:pause,brand:pause,bell};
  for(const [id,act] of Object.entries(actions))$(id).onclick=()=>{$(id).blur();act()};
  const held={KeyW:'pedal',KeyS:'brake',KeyA:'left',KeyD:'right',ArrowUp:'pedal',ArrowDown:'brake',ArrowLeft:'left',ArrowRight:'right',ShiftLeft:'sprint',ShiftRight:'sprint',KeyQ:'rear'};
  const presses={KeyB:bell,Space:bell,KeyC:camera,KeyT:changeTime,KeyM:map,Escape:pause,KeyP:pause,Slash:pause,KeyR:reset,KeyF:toggleSound};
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
    if(key.pedal||key.left||key.right||key.brake){initial=false;state.sight=false}
    drag-=dt;
    if(!initial&&!down&&(drag<0||bike.v>1&&drag<.4)){
      state.orbit*=Math.exp(-dt*3.6);state.pitch*=Math.exp(-dt*3.6);
    }
    state.bell=Math.max(0,state.bell-dt*.58);state.rear=key.rear;
    return key;
  }
  function draw(){
    const p=city.nearest(bike.x,bike.z);
    $('location').textContent=p.d>12?'College grounds':p.s.name||({cycleway:'Cycle path',path:'College path',setts:'College lane',tarmac:'Cambridge'});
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
    $('hints').classList.toggle('dim',bike.metres>5&&bike.v>.4);
    sound.update(bike,state.paused,p.s.type==='setts');
  }
  updateActions();
  return {draw,input,notify,finish};
}
