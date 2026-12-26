// These two rides use the same steering limits, brakes, hills, gears and
// collision checks as manual play. Look a few metres ahead on the centreline.
import {line,turn,project,clamp,dist} from './cityData.js';

export const tours=[
  {name:'The college gates',caption:'Corpus Clock to the Round Church',speed:5.1,points:[
    [44.2,166],[44.5,130],[46.1,103],[47.7,80],[55.1,21],[56.8,8],[56,-18],
    [58.2,-27.7],[64.7,-40],[68.8,-68],[76.3,-113],[79.9,-131],[81.5,-142],[81.8,-158],
    [79.8,-169.5],[66.3,-211],[62.3,-227],[58.5,-249],[58.5,-267],[65,-295],[70.16,-310.04],[84,-335],[93,-349]
  ]},
  {name:'Across the Backs',caption:'Garret Hostel Bridge to Trinity Lane',speed:4.6,points:[
    [-356,-38],[-230.21,-42.98],[-222.11,-46.94],[-190,-68.7],[-167,-84],[-152,-94],[-48,-83]
  ]}
];

export class Scenic {
  index=0;done=false;pedal=true;
  constructor(bike,id){
    this.route=tours[id];
    const pts=this.route.points;
    this.legs=pts.slice(1).map((p,i)=>line(...pts[i],...p));
    const s=this.legs[0];
    bike.set(s.ax,s.az,Math.atan2(s.ux,-s.uz));
    this.end={x:pts.at(-1)[0],z:pts.at(-1)[1]};
  }
  // The player can look at the buildings without changing the line of travel.
  look(b){
    const glance=(z,k)=>Math.exp(-(((b.z-z)/k)**2));
    if(this.route===tours[1])return [1.64*glance(-56,6.5),.042-.108*glance(-56,7)];
    const gate=glance(120,18),chapel=glance(71,26),mary=glance(4,12),trinity=glance(-177,10),johns=glance(-249,10);
    return [-.56*gate-.71*chapel+.62*mary-.78*trinity-.72*johns,.055+.083*gate+.162*chapel+.19*mary+.145*(trinity+johns)];
  }
  input(b){
    const legs=this.legs;
    let i=this.index,s=legs[i],p=project(s,b.x,b.z);
    if(i+1<legs.length&&p.t>s.length-1){
      const q=project(legs[i+1],b.x,b.z);
      if(q.d<p.d||p.t===s.length){this.index=++i;s=legs[i];p=q}
    }
    const gap=dist(b,this.end);
    if(gap<.85+b.v*b.v/9.5||this.stopping){
      this.stopping=true;if(b.v<.01)this.done=true;
      return {brake:true,angle:0};
    }
    let t=p.t+4.75;
    while(t>s.length&&i+1<legs.length){t-=s.length;s=legs[++i]}
    t=Math.min(s.length,t);
    const x=s.ax+t*s.ux-b.x,z=s.az+t*s.uz-b.z;
    const angle=turn(Math.atan2(x,-z)-b.yaw);
    const limit=this.route.speed;
    if(b.v>limit+.21)this.pedal=false;
    else if(b.v<limit-.22)this.pedal=true;
    return {pedal:this.pedal,brake:b.v>limit+1.05,angle:clamp(Math.atan2(2*1.07*Math.sin(angle),Math.hypot(x,z)),-.62,.62)};
  }
}
