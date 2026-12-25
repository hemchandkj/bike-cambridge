import {Batch} from './materials.js';
import {line,seed,bridges,arch,TAU,dist} from './cityData.js';
import * as T from 'three';

const iron=0x203030,stone=0xd1bb96;
function bridge(B,s){
  const w=s.width/2,n=32,wood=s.kind==='wood',metal=s.kind==='steel',covered=s.kind==='covered';
  const p=(i,y,b)=>{
    const t=s.length*i/n;
    return [s.ax+s.ux*t-s.uz*b,.105+y+arch(s,t),s.az+s.uz*t+s.ux*b];
  };
  const rail=wood?0x916343:metal?0x435252:stone;
  const beam=(i,j,y,u,k,width=.11)=>{
    const a=p(i,y,k),b=p(j,u,k);
    B.quad('plain',a,b,p(j,u+width,k),p(i,y+width,k),rail);
  };
  for(let i=0;i<n;i++){
    B.quad(wood?'plain':'setts',p(i,0,-w),p(i+1,0,-w),p(i+1,0,w),p(i,0,w),
      wood?(i%2?0xb9875d:0xb07c57):0xffffff,s.length/(5*n),w*.4,i*s.length/(5*n));
    for(const k of [-w,w]){
      const [x,y,z]=p(i,0,k);
      for(const h of [.16,1.09])beam(i,i+1,h,h,k,.13);
      beam(i,i+1,-.31,0-.31,k,.35);
      B.box(x,y+.55,z,metal?.06:.16,1.18,metal?.06:.16,rail);
      if(wood||metal){
        beam(i,i+1,.16,1.13,k,.09);beam(i,i+1,1.13,.16,k,.09);
        if(wood)beam(i,i+4,-.2,.9,k,.13);
      }else if(i%4===0)B.box(x,y+.67,z,.48,1.4,.48,0xc2ab8d);
      if(covered){
        if(i%3===0){
          B.box(x,y+2.1,z,.39,4.2,.39,stone);
          B.post(x,y+4,z,.36,1.24,stone,.045,5);
          beam(i,i+1,2.56,3.35,k,.31);beam(i+1,i+2,3.35,3.35,k,.31);beam(i+2,i+3,3.35,2.56,k,.31);
        }
        beam(i,i+1,3.57,3.57,k,.67);
      }
    }
    if(covered)B.quad('roof',p(i,4,-w),p(i+1,4,-w),p(i+1,4,w),p(i,4,w));
  }
}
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
    for(let i=0;i<20;i++){
      const p=k=>[v+Math.cos(k*TAU/20)*.34,.432+Math.sin(k*TAU/20)*.34];
      tube(...p(i),...p(i+1),.026,0x292927);
      if(i%2===0)tube(v,.432,...p(i),.004,0xb5b5b1);
    }
    tube(v,.432,-.14,1,.023,color);tube(v,.432,-.07,.38,.024,color);
  }
  tube(-.14,1,-.07,.38,.026,color);tube(-.13,.9,.38,.9,.027,color);
  tube(.55,.43,.33,1.18,.022,color);tube(-.07,.38,.38,.9,.023,color);
  B.box(...pt(-.16,1.03),.3,.09,.17,0x513521,a);
  B.box(...pt(.33,1.18),.04,.04,.53,iron,a);
  B.shadow(x,.108,z,.68);
}
export function streetLife(scene,city,mats){
  const B=new Batch(66),rand=seed(3551);
  for(const s of bridges)bridge(B,s);
  city.block(105,-356,7.8);
  const trees=[];
  function tree(x,z,h,force=false){
    if(!force&&(city.nearest(x,z).d<4||city.wall(x,z,2)||city.wet(x,z)||!city.grass(x,z)))return;
    if(trees.some(p=>dist(p,{x,z})<7))return;
    trees.push({x,z});city.block(x,z,.25);
    const color=rand()>.5?0xc4d7aa:0xe1e6cf;
    for(let j=0;j<3;j++){
      const a=j*Math.PI/3+z,k=h*(.43+rand()*.09),u=k*Math.cos(a),v=k*Math.sin(a);
      B.quad('elm',[x-u,-.21,z-v],[x+u,-.21,z+v],[x+u,h,z+v],[x-u,h,z-v],color);
    }
    B.shadow(x,.103,z,h*.45);
  }
  for(let i=0;i<2450;i++)tree(rand()*950-450,rand()*1000-460,9+rand()*11);
  for(const [x,z,h] of [[33,134,13],[31,84,7],[29,36,11],[46,7,14],[13,10,12],[58,-64,11],[59,-88,10],[-5,134,12],[-234,67,16],[-215,91,14],[-215,124,14],[-162,113,15],[-159,158,12],[-233,6,15]])tree(x,z,h,true);
  for(let j=0;j<21;j++){
    const z=-148+15*j;
    tree(-236+(z+148)*.10,z+rand()*5,13+rand()*7);
    tree(-259+rand()*13,z+rand()*3,10+rand()*9);
  }
  for(let i=0;i<8;i++)for(const j of [-1,1])tree(-343+i*14,-39+j*5.6,14+rand()*6,true);
  for(const s of city.roads){
    if(!s.paved||s.length<13||s.name==='King’s Parade')continue;
    for(let t=7;t<s.length-4;t+=29){
      const k=(rand()>.5?1:-1)*(s.width/2+.66),x=s.ax+t*s.ux+k*s.uz,z=s.az+t*s.uz-k*s.ux;
      if(city.wall(x,z,1)||city.nearest(x,z).d<s.width/2+.19||city.wet(x,z))continue;
      lamp(B,x,z);city.block(x,z);
    }
  }
  for(const [x,z] of [[40.7,141],[41.8,117],[43.9,88],[47,56],[50.6,28],[51.22,3],[51,-20],[52.48,95],[55,67],[51.5,121]]){
    lamp(B,x,z);city.block(x,z);
  }
  function fence(ax,az,bx,bz){
    const s=line(ax,az,bx,bz),a=Math.atan2(s.uz,s.ux);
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
    B.post(x,.05,z,.12,.83,0xa79b87,.102);
    B.post(x,.88,z,.136,.12,0xd2c8aa,.052);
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
  // Festive evergreen near the railings and garlands across the market.
  for(const [x,z,h] of [[34,120,7.7],[136,-20,10],[30,-2,8]]){
    for(let i=0;i<5;i++)B.post(x,.42+h*i*.139,z,h*(.3-i*.039),h*.42,0x19483a,0,11);
    for(let i=0;i<106;i++){
      const t=rand()*.84,r=h*(.31-t*.26),a=i*2.4;
      B.post(x+Math.cos(a)*r,.64+h*t,z+Math.sin(a)*r,.078,.14,i%4?0xffda75:0xf24732,.065,5,'bulb');
    }
    B.post(x,h,z,.34,.59,0xffd065,.02,5,'bulb');
  }
  B.emit(scene,mats);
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
  const boats=[];
  for(const [x,z,a] of [[-210,-34,.07],[-202,11,.08],[-196,96,.09],[-189,153,.12],[-214,-91,.07],[-132,336,.46],[-99,-318,-.14]]){
    const boat=new T.Group(),C=new Batch(50);
    C.box(0,0,0,1.28,.31,6.7,0x572e1a);
    for(const side of [-1,1])C.box(side*.63,.26,0,.1,.33,6.7,0x8f5a37);
    for(let i=0;i<4;i++)C.box(0,.29,-2+i*1.2,1.22,.11,.34,0xbf956b);
    C.box(0,.31,2.71,1.24,.21,1.24,0x9f744a);
    C.post(0,.36,2.7,.205,.79,0x283033);C.post(0,1.13,2.7,.24,.62,0xe6ddcf);
    C.post(0,1.71,2.68,.143,.26,0xc6956f);C.post(0,1.93,2.68,.246,.044,0xd9b976);
    C.post(.45,-.55,2.72,.03,4.75,0x937057);
    C.emit(boat,mats);boat.rotation.y=a;scene.add(boat);
    boats.push({x,z,a,boat});
  }
  return (time,mode)=>{festoon.visible=mode===3;boats.forEach(({boat,x,z,a},i)=>{
    const p=6*Math.sin(time*.16+i);
    boat.position.set(x+p*Math.sin(a),.089+.027*Math.sin(time+i),z+p*Math.cos(a));
    boat.rotation.z=.025*Math.cos(time*1.3+i);
  })};
}
