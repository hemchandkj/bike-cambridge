// These rides use the same steering limits, brakes, hills, gears and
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
  ]},
  {name:'Through King’s',caption:'Wilkins Gate, Front Court and the Cam',speed:3.85,points:[
    [44.4,144],[44.63,130],[45.68,110],[45.31,106.25],[43.45,103.63],[40.82,103.3],
    [24.14,105.11],[15.01,106.37],[10.98,106.84],[8.83,108.51],
    [8.97,112.17],[13.12,139.19],[13.29,142.56],[11.16,144.59],
    [-6.09,147.04],[-45.58,152.35],[-52.68,154.11],[-75.15,158.16],
    [-111.47,162.88],[-128.14,165.1],[-165.27,169.96],[-175.19,171.13],
    [-208.92,177.73],[-221.9,181.32]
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
    if(this.route===tours[2]){
      const i=this.index;
      if(i<=3)return [-.21-.34*glance(115,11),.106];
      if(i<6)return [0,.073];
      if(i<13){
        // Aim at the far side of the court while rounding both bends.
        // Compensating for the bike heading avoids a double pan.
        const aim=Math.atan2(-49-b.x,b.z-111);
        return [turn(aim-b.yaw),.074+.07*clamp((19-b.x)/9,0,1)];
      }
      const chapel=Math.exp(-(((b.x+21)/36)**2));
      const bridge=Math.exp(-(((b.x+195)/11)**2));
      return [chapel*1.33+bridge*1.44,.068+.117*chapel-.094*bridge];
    }
    const gate=glance(120,18),chapel=glance(71,26),senate=glance(14,15),mary=glance(-7,9),trinity=glance(-177,10),johns=glance(-249,10);
    return [-.56*gate-.71*chapel-.69*senate+.62*mary-.78*trinity-.72*johns,.055+.083*gate+.162*chapel+.141*senate+.19*mary+.145*(trinity+johns)];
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
    const tight=this.route===tours[2]&&i<14;
    let t=p.t+(tight?3.12:4.75);
    while(t>s.length&&i+1<legs.length){t-=s.length;s=legs[++i]}
    t=Math.min(s.length,t);
    const x=s.ax+t*s.ux-b.x,z=s.az+t*s.uz-b.z;
    const angle=turn(Math.atan2(x,-z)-b.yaw);
    const limit=tight&&((i>=2&&i<=5)||(i>=7&&i<=12))?2.82:this.route.speed;
    if(b.v>limit+.21)this.pedal=false;
    else if(b.v<limit-.22)this.pedal=true;
    return {pedal:this.pedal,brake:b.v>limit+1.05,angle:clamp(Math.atan2(2*1.07*Math.sin(angle),Math.hypot(x,z)),-.62,.62)};
  }
}
