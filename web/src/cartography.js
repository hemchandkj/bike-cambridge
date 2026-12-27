import {sights,TAU,pilot} from './cityData.js';

function dot(c,x,z,r,color){
  c.beginPath();c.arc(x,z,r,0,TAU);c.fillStyle=color;c.fill();
}

// Offset the callouts for two facing landmarks on the same stretch of road.
// Draw a leader to the approach and use the callout position for hit-testing.
export const pin=p=>p.id===13?{x:19,z:1}:p.id===1?{x:84,z:-14}:p;

// Bake a north-up paper map once. The HUD clips and translates that image.
export function cartography(city){
  const map=document.createElement('canvas');map.width=map.height=2400;
  const g=map.getContext('2d');
  g.translate(1200,1200);g.scale(2,2);g.fillStyle='#efe9d7';g.fillRect(-600,-600,1200,1200);
  for(const [key,color] of [['park_grass','#b6ce9e'],['water_cam','#77b7c6'],['roof','#c5b9a3']]){
    g.beginPath();
    for(const {ax,az,bx,bz,cx,cz} of city.floors[key]||[]){
      g.moveTo(ax,az);g.lineTo(bx,bz);g.lineTo(cx,cz);g.closePath();
    }
    g.fillStyle=g.strokeStyle=color;g.lineWidth=.45;g.fill();g.stroke();
  }
  g.lineCap=g.lineJoin='round';
  for(const layer of [0,1,2]){
    g.beginPath();
    for(const s of city.roads){
      if(!s.paved&&layer!==0||s.paved&&layer===0)continue;
      g.moveTo(s.ax,s.az);g.lineTo(s.bx,s.bz);
    }
    g.lineWidth=[1.45,7.9,5.7][layer];g.strokeStyle=['#fffbee','#c0b299','#fffcf4'][layer];g.stroke();
  }
  function paint(canvas,bike,trip,save,large=false,selected,preview){
    const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    const s=large?w/(pilot.half*2):w/268,px=large?pilot.x:bike.x,pz=large?pilot.z:bike.z;
    const X=x=>w/2+(x-px)*s,Y=z=>h/2+(z-pz)*s;
    c.fillStyle='#e6e4d5';c.fillRect(0,0,w,h);
    if(large){
      c.save();c.translate(w/2,h/2);c.rotate(-pilot.angle);c.translate(-w/2,-h/2);
    }
    c.drawImage(map,X(-600),Y(-600),1200*s,1200*s);
    c.lineCap=c.lineJoin='round';
    const path=preview||trip.path;
    if(path.length){
      c.beginPath();for(const p of path)c.lineTo(X(p.x),Y(p.z));
      c.strokeStyle='#fff9e8';c.lineWidth=large?13:11;c.stroke();
      c.strokeStyle='#d16032';c.lineWidth=large?7:6;c.stroke();
    }
    if(large){
      c.textAlign='center';c.textBaseline='middle';
      c.fillStyle='#577460';c.font='italic 35px Georgia';
      c.fillText('The Backs',X(-317),Y(97));
      c.save();c.translate(X(-201),Y(97));c.rotate(1.5);c.fillStyle='#2a6472';c.font='italic 22px Georgia';c.fillText('River Cam',0,0);c.restore();
      c.fillStyle='#7a7468';c.font='bold 22px sans-serif';c.fillText('CITY CENTRE',X(287),Y(-85));
      c.fillStyle='#35505c';c.font='bold 16px sans-serif';c.fillText('100 m',108,h-66);
      c.fillRect(52,h-50,w/10,4);c.fillRect(52,h-56,3,10);c.fillRect(49+w/10,h-56,3,10);
      c.fillText('N',w-42,70);c.beginPath();c.moveTo(w-42,15);c.lineTo(w-51,46);c.lineTo(w-33,46);c.fill();
    }
    for(const p of sights){
      const label=large?pin(p):p;
      const x=X(label.x),z=Y(label.z),active=selected===p.id||!large&&trip.target===p;
      if(label!==p){
        c.beginPath();c.moveTo(x,z);c.lineTo(X(p.x),Y(p.z));
        c.lineWidth=3;c.strokeStyle=active?'#dc5127':'#15353a';c.stroke();
      }
      const r=large?active?25:19:active?12:7;
      dot(c,x,z,r+3,'#fff9ec');dot(c,x,z,r,active?'#dc5127':save.stamps.includes(p.id)?'#138572':'#15353a');
      if(large){c.fillStyle='white';c.font='bold 21px sans-serif';c.fillText(p.id+1,x,z+1)}
    }
    c.save();c.translate(X(bike.x),Y(bike.z));c.rotate(bike.yaw);
    if(!large)dot(c,0,0,34,'#e4552333');
    c.beginPath();c.moveTo(0,-23);c.lineTo(15,16);c.lineTo(0,10);c.lineTo(-15,16);c.closePath();
    c.strokeStyle='white';c.lineWidth=7;c.stroke();c.fillStyle='#ed5525';c.fill();c.restore();
  }
  return paint;
}
