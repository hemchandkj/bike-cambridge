import {Batch} from './materials.js';
import {line,seed,bridges,TAU} from './cityData.js';
import {specimens} from './trees.js';
import * as T from 'three';

const iron=0x203030,stone=0xd1bb96;
import {bridge} from './river.js';
function lamp(B,x,z){
  B.post(x,.05,z,.17,.5,iron,.14);
  B.post(x,.55,z,.099,3.37,iron,.055,7);
  for(const y of [.65,3.68,3.91])B.post(x,y,z,.14,.08,iron);
  B.post(x,3.92,z,.17,.57,0xffe1a0,.315,4,'bulb');
  B.post(x,4.5,z,.397,.27,iron,.075,4);
  B.post(x,4.77,z,.077,.21,iron,.009);
  for(const k of [-1,1])for(const j of [-1,1])B.box(x+k*.136,4.25,z+j*.136,.028,.56,.028,iron);
  B.shadow(x,.11,z,.66);
}
function parked(B,x,z,a,color){
  const pt=(u,y,d=0)=>[x+Math.cos(a)*u-Math.sin(a)*d,y,z+Math.sin(a)*u+Math.cos(a)*d];
  function tube(u,y,v,h,r,c,d=0){
    const q=Math.hypot(u-v,y-h),tx=(y-h)*r/q,ty=(v-u)*r/q;
    B.quad('plain',pt(u+tx,y+ty,d),pt(u-tx,y-ty,d),pt(v-tx,h-ty,d),pt(v+tx,h+ty,d),c);
  }
  for(const v of [-.55,.55]){
    for(let i=0;i<28;i++){
      const p=(k,r)=>[v+Math.cos(k*TAU/28)*r,.432+Math.sin(k*TAU/28)*r];
      tube(...p(i,.34),...p(i+1,.34),.02,0x222423);
      tube(...p(i,.311),...p(i+1,.311),.009,0x938f8d);
      if(i>0&&i<14&&color!==0x954332)tube(...p(i,.379),...p(i+1,.379),.012,0x383a39);
      if(i%2===0)tube(v,.432,...p(i,.31),.0027,0xb5b5b1);
    }
    B.box(...pt(v,.432),.055,.055,.132,0x858c8d,a);
  }
  // Rear triangle, fork, step-through or diamond frame, rack and drivetrain.
  const low=color===0x1e605d||color===0x6f7977;
  tube(-.55,.432,-.139,.878,.012,color);tube(-.55,.432,-.027,.382,.016,color);
  tube(-.157,1.01,-.027,.382,.019,color);tube(-.118,low?.548:.795,.343,.901,.018,color);
  tube(.55,.432,.385,.752,.019,iron);tube(.385,.752,.317,1.071,.019,color);
  tube(-.027,.382,.385,.752,.027,color);
  for(let j=0;j<14;j++){
    const ring=i=>[-.027+.094*Math.cos(i*TAU/14),.38+.094*Math.sin(i*TAU/14)];
    tube(...ring(j),...ring(j+1),.013,iron,.051);
  }
  tube(-.55,.474,-.027,.473,.005,iron,.05);
  tube(-.55,.389,-.027,.288,.005,iron,.05);
  for(const sign of [-1,1]){
    tube(-.027,.38,.071*sign-.027,.38+.12*sign,.011,0x8c8e8d,sign*.071);
    B.box(...pt(.071*sign-.027,.38+.12*sign,sign*.109),.082,.022,.089,iron,a);
    B.box(...pt(.31,1.076,sign*.22),.047,.042,.151,0x1f1e1c,a);
  }
  if(low){
    B.box(...pt(-.536,.847),.426,.024,.139,iron,a);
    tube(-.55,.432,-.71,.844,.009,iron);tube(-.55,.432,-.41,.844,.009,iron);
    B.box(...pt(-.745,.817),.047,.064,.071,0xb82116,a);
  }
  B.box(...pt(-.174,1.02),.247,.057,.145,low?0x513521:0x222325,a);
  B.box(...pt(.317,1.07),.027,.027,.51,0x777979,a);
  B.shadow(x,.108,z,.68);
}
// The lane between Trinity Paddocks and Clare runs on a narrow causeway.
// Fence, hedge and lights are offset from the sloping line of the mapped path.
function hostelLane(B,city){
  const s=line(-359.4,-37.81,-230.21,-42.98);
  const at=(t,d)=>[s.ax+t*s.ux-d*s.uz,s.az+t*s.uz+d*s.ux];
  const angle=Math.atan2(s.uz,s.ux),dark=0x232e2e;
  for(const side of [-1,1]){
    const d=side*1.69,from=3,to=s.length-1,w=to-from;
    const [a,b]=at(from,d),[u,v]=at(to,d);
    city.solid.add(line(a,b,u,v),1);
    const [x,z]=at(from+w/2,d);
    B.box(x,.186,z,w,.22,.32,0xb9b6a7,angle,'stone');
    for(const h of [.53,.91])B.box(x,h,z,w,.035,.038,dark,angle);
    for(let t=from;t<to;t+=2.39){
      const [i,j]=at(t,d);
      B.box(i,.636,j,.058,.78,.058,dark,angle);
      B.box(i,.99,j,.085,.07,.085,dark,angle);
    }
  }
  for(const t of [15,43,71,99,125]){
    const [x,z]=at(t,2.08);
    lamp(B,x,z);city.block(x,z);
  }
  // The evergreen hedge screens the garden south of the lane. Vary the
  // silhouette and use small parts of the leaf canopy as a surface atlas.
  const leaf=seed(873);
  for(let t=10;t<s.length-3;t+=3.85){
    const point=(u,h,d)=>{const [x,z]=at(t+u,d);return [x,h,z]};
    const height=3.37+.47*leaf(),u=.19+.21*leaf(),v=.35+.13*leaf();
    B.quad('grass',point(0,.012,3.82),point(3.85,.012,3.82),
      point(3.85,height-.45,3.84),point(0,height-.45,3.84),0x6d795b,.62,.66,u,v);
    for(let i=0;i<2;i++){
      const d=3.21+i*.27+.12*leaf();
      B.quad('elm',point(-.48,.012,d),point(4.37,.012,d),point(4.26,height,d+.18),
        point(-.42,height,d+.18),i?0x65744a:0x839772,.34,.23,u,v+.09*i);
    }
    // Ragged outer shoots over the clipped crown and at the ditch margin.
    for(let j=0;j<8;j++){
      const k=j*.5,d=2.08+leaf()*.6,h=.31+leaf()*.54;
      B.quad('elm',point(k-.27,.03,d-.09),point(k+.62,.03,d+.16),
        point(k+.62,h,d+.28),point(k-.27,h,d+.09),0x8da669,.46,.46,u,.54);
      const offset=3.32+leaf()*.17,peak=height+leaf()*.48;
      B.quad('elm',point(k-.25,height-.45,offset),point(k+.74,height-.45,offset+.02),
        point(k+.74,peak,offset-.1),point(k-.25,peak,offset),0x829465,.51,.39,u,.61);
    }
  }
}

export function streetLife(scene,city,mats){
  const B=new Batch(66),rand=seed(3551);
  const crossings=new Batch(60);crossings.landmark=true;
  for(const s of bridges)bridge(crossings,s);
  crossings.emit(scene,mats);
  city.block(105,-356,7.8);
  city.trees=specimens(city);
  const foliage=seed(420);
  for(const {x,z,h,willow} of city.trees){
    city.block(x,z,willow?.45:.28);
    if(willow)continue;
    const color=[0xc6d7be,0xe8ead1,0xb7cbb5,0xe1ead2][Math.floor(foliage()*4)];
    const phase=foliage()*TAU,k=h*(.36+foliage()*.1);
    for(let j=0;j<3;j++){
      const a=phase+j*Math.PI/3,u=k*Math.cos(a),v=k*Math.sin(a);
      B.quad('elm',[x-u,-.13,z-v],[x+u,-.13,z+v],[x+u,h,z+v],[x-u,h,z-v],color);
    }
    B.shadow(x,.102,z,h*.46);
  }
  hostelLane(B,city);
  for(const s of city.roads){
    if(!s.paved||s.length<13||s.name==='King’s Parade')continue;
    for(let t=7;t<s.length-4;t+=29){
      const k=(rand()>.5?1:-1)*(s.width/2+.66),x=s.ax+t*s.ux+k*s.uz,z=s.az+t*s.uz-k*s.ux;
      if(city.wall(x,z,1)||city.nearest(x,z).d<s.width/2+.19||city.wet(x,z))continue;
      lamp(B,x,z);city.block(x,z);
    }
  }
  for(const [x,z] of [[40.7,141],[41.8,117],[43.9,88],[47,56],[50.6,28],[51.22,7.4],[51,-20],[52.48,95],[55,67],[51.5,121]]){
    lamp(B,x,z);city.block(x,z);
  }
  function fence(ax,az,bx,bz){
    const s=line(ax,az,bx,bz),a=Math.atan2(s.uz,s.ux);
    if(az>14){
      const x=(ax+bx)*.5,z=(az+bz)*.5;
      B.box(x,.28,z,s.length,.55,.33,0xbdaa89,a,'stone');
      B.box(x,.57,z,s.length,.105,.45,0xd1c1a4,a);
      for(let i=.03;i<s.length;i+=1.48)B.box(ax+i*s.ux,.571,az+i*s.uz,.009,.11,.458,0x8a8271,a);
      city.solid.add(s,1);return;
    }
    for(let i=0;i<s.length;i+=.245){
      const x=ax+i*s.ux,z=az+i*s.uz,main=Math.round(i/.245)%14===0;
      B.box(x,.88,z,main?.11:.036,main?1.74:1.47,main?.11:.036,iron,a);
      if(main)B.post(x,1.76,z,.102,.19,iron,.009,6);
    }
    for(const h of [.34,1.4])B.box((ax+bx)/2,h,(az+bz)/2,s.length,.075,.083,iron,a);
    B.box((ax+bx)/2,.183,(az+bz)/2,s.length,.29,.31,stone,a);
    city.solid.add(s,1);
  }
  fence(38.15,155,39.6,112);fence(40,100,46.2,51);fence(48,38,51,20);fence(51,9,50,-28);
  for(let i=0;i<13;i++){
    const x=39.1+i*.052,z=151-i*2.98;
    B.post(x,.05,z,.077,.77,0x393832,.064);
    B.post(x,.82,z,.076,.07,0x4b4846,.052);
  }
  for(const [x,z,n] of [[39.9,136,6],[41.65,96,5],[45.5,60,6],[51.9,6,8],[60.79,38,3],[114,10,5],[70,-146,5]]){
    for(let j=0;j<n;j++){
      const xx=x+j*.13,zz=z-j*.91;
      parked(B,xx,zz,-.84+rand()*.33,[0x954332,0x1e605d,0x273946,0x6f7977,0x141d2b][j%5]);
      city.block(xx,zz,.33);
    }
  }
  // Market stalls occupy the mapped stall footprints.
  for(let i=0;i<5;i++)for(let j=0;j<6;j++){
    const x=128+i*7.79-j*.93,z=8-j*6.8;
    const c=[0xac4330,0x32634a,0xc09431,0x215268][(i+j*3)%4];
    B.box(x,.57,z,5,1.09,4,0x795a43);
    city.solid.add({...line(x-.52,z,x+.52,z),r:2},3);
    const fruit=[0xad2921,0x768e36,0xe69022,0xbead40];
    for(let n=0;n<5;n++){
      B.box(x-2+n,1.16,z+1.57,.95,.17,.74,0x92663d);
      B.box(x-2+n,1.32,z+1.57,.82,.23,.65,fruit[(n+i+j)%4]);
    }
    for(let n=0;n<9;n++)B.box(x-2.56+n*.64,2.78,z,.64,.47,5,n%2?0xffebcc:c);
    for(const u of [-2.49,2.49])for(const v of [-2,2])B.box(x+u,1.53,z+v,.08,3,.08,iron);
  }
  B.emit(scene,mats);
  const festive=new T.Group();scene.add(festive);
  // A single festive evergreen in the market. Keep the college lawns clear.
  for(const [x,z,h] of [[147,-37,9]]){
    for(let i=0;i<5;i++)B.post(x,.42+h*i*.139,z,h*(.3-i*.039),h*.42,0x19483a,0,11);
    for(let i=0;i<106;i++){
      const t=rand()*.84,r=h*(.31-t*.26),a=i*2.4;
      B.post(x+Math.cos(a)*r,.64+h*t,z+Math.sin(a)*r,.078,.14,i%4?0xffda75:0xf24732,.065,5,'bulb');
    }
    B.post(x,h,z,.34,.59,0xffd065,.02,5,'bulb');
  }
  B.emit(festive,mats);
  const festoon=new T.Group();
  const wire=new Batch();
  for(let j=0;j<6;j++){
    const z=28+j*24,x=city.nearest(49,z).x;
    for(let k=-16;k<=16;k++){
      const u=k*.325, y=5.3+.045*u*u;
      wire.post(x+u,y-.09,z,.055,.118,k%6===0?0xff8b45:0xffdd90,.06,5,'bulb');
      wire.box(x+u,y+.04,z,.34,.021,.026,iron);
    }
  }
  wire.emit(festoon,mats);scene.add(festoon);
  return (time,mode)=>{festoon.visible=mode===3;festive.visible=mode===3};
}
