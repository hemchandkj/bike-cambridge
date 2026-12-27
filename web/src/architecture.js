import {college,screen} from './kings.js';
import {streets,paradeShop,corpusClock} from './parade.js';
import {seed,customBlock} from './cityData.js';
import {Batch} from './materials.js';
import * as T from 'three';

const trim=0xe1d9c8, dark=0x8a795f, ashlar=0xcec4b0, iron=0x263438;
function wall(batch,x,z,a,b,h,key='stone',repeat=1,bottom=.07,col=0xffffff,offset=0){
  batch.quad(key,[x,bottom,z],[a,bottom,b],[a,h,b],[x,h,z],col,repeat,1,offset);
}
function pinnacle(B,x,z,y,r,top){
  const h=top-y;
  B.post(x,y,z,r,h*.7,0xd3bf98,r*.93);
  for(const t of [.1,.34,.69])B.post(x,y+h*t,z,r*1.13,h*.023,trim,r*1.16);
  B.post(x,y+h*.71,z,r*.83,h*.29,trim,.04);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2+.35;
    B.post(x+r*.85*Math.cos(a),y+.67*h,z+r*.85*Math.sin(a),r*.21,.18*h,ashlar,.025,5);
  }
}
function gate(B,x,z,a,h,w){
  const p=(u,d)=>[x+u*Math.cos(a)-d*Math.sin(a),z+u*Math.sin(a)+d*Math.cos(a)];
  function box(u,y,d,l,t,b,col){
    const [X,Z]=p(u,d);B.box(X,y,Z,l,t,b,col,a);
  }
  // Deep arch and voussoirs. The opening is recessed into the front of the gate.
  for(const s of [-1,1]){
    box(s*w*.53,h*.33,0,.32,h*.66,.6,trim);
    box(s*w*.6,h*.31,0,.12,h*.62,.78,ashlar);
  }
  for(let i=0;i<20;i++){
    const arc=(k,r)=>{
      const t=Math.PI*k/20;
      const [X,Z]=p(w*.5*Math.cos(t)*r,.34);
      return [X,h*(.63+.33*Math.sin(t)*r),Z];
    };
    B.quad('plain',arc(i,1),arc(i,1.21),arc(i+1,1.21),arc(i+1,1),i%2?ashlar:trim);
    const [X,Z]=p(0,.34);
    B.tri('plain',[X,.63*h,Z],arc(i,1),arc(i+1,1),0x272122);
  }
  box(0,h*.315,.26,w,h*.63,.11,0x322626);
  for(let i=-6;i<=6;i++)box(i*w/14,h*.31,.33,w/15,h*.62,.05,0x523727);
  for(const v of [.14,.39,.57])box(0,h*v,.37,w,.12,.08,0x251d1b);
}
function pier(B,x,z,w,h){
  B.box(x,h/2,z,w*.88,h,w*.88,0xf3ece0,0,'stone');
  if(w>1)for(const a of [-1,1])for(const b of [-1,1]){
    const X=x+a*w*.426,Z=z+b*w*.426;
    B.post(X,.1,Z,w*.059,h-.2,0xcdbb9e,w*.054,6);
    for(const k of [.033,.331,.71,.98])B.post(X,h*k,Z,w*.071,.19,trim,w*.078,6);
  }
  for(const k of [.03,.33,.71,.98])B.box(x,h*k,z,w,.19,w,trim);
  pinnacle(B,x,z,h-.35,w*.35,h+2.4);
}
function chapel(B){
  // The long axis of King's Chapel is slightly skewed to the street grid.
  const p=(u,v)=>[14.5+.991*u+.136*v,52-.136*u+.991*v];
  for(const sign of [-1,1]){
    const v=sign*10.75;
    wall(B,...p(-89,v),...p(0,v),28.84,'chapelSides',6,6.46);
    wall(B,...p(-89,v),...p(0,v),6.48,'stone',14);
    for(let i=0;i<=12;i++){
      const [x,z]=p(-89*i/12,v);
      B.box(x,14.6,z,1.28,29,2.91,0xf2eadf,-.136,'rib');
      if(i<12){
        const q=t=>p((-i+t)*89/12,v+sign*.115);
        wall(B,...q(-.88),...q(-.12),5.85,'gothic',.333,.84);
      }
      for(const y of [2.3,6.22,10.6,20.3,27.8])B.box(x,y,z,1.44,.25,3.04,trim,-.136);
      pinnacle(B,x,z,28,.57,34);
    }
    const [x,z]=p(-44.5,v);
    for(const h of [2,27.6,29.4,30.6])B.box(x,h,z,89,.37,.55,trim,-.136);
    for(let i=0;i<84;i++){
      const [xx,zz]=p(-i*1.06,v);B.box(xx,29.95,zz,.16,1.5,.24,ashlar,-.136);
    }
  }
  for(const end of [-89.5,1.2]){
    const [x,z]=p(end,0);
    const point=v=>p(end,v);
    wall(B,...point(-10.8),...point(10.8),29.85,'stone',2);
    const offset=end>0?.25:-.25;
    wall(B,...p(end+offset,-7.2),...p(end+offset,7.2),28.1,'rose',1,4.56);
    for(const h of [1.1,3.2,27.7,29.5])B.box(x,h,z,1.12,.42,22.4,trim,-.136);
    for(let i=-9;i<=9;i++){
      const [xx,zz]=p(end,i*1.08);B.box(xx,30.45,zz,.52,1.5,.29,ashlar,-.136);
    }
    for(const v of [-9,9]){
      const [X,Z]=point(v);
      for(let k=0;k<8;k++){
        const pt=(i,h,r)=>[X+Math.cos(i*Math.PI/4)*r,h,Z+Math.sin(i*Math.PI/4)*r];
        for(let j=0;j<3;j++)B.quad('rib',pt(k+1,j*10,2.48),pt(k,j*10,2.48),pt(k,j*10+10,2.48),pt(k+1,j*10+10,2.48));
        B.quad('rib',pt(k+1,30,2.05),pt(k,30,2.05),pt(k,37,1.49),pt(k+1,37,1.49));
      }
      for(const h of [2.1,8.2,16.9,23.5,28.4,29.7])B.post(X,h,Z,2.5,.42,trim,2.5);
      for(let i=0;i<8;i++){
        const xx=X+Math.cos(i*Math.PI/4)*2.25,zz=Z+Math.sin(i*Math.PI/4)*2.25;
        B.post(xx,0,zz,.182,31,0xdbcdb3,.15,5);
        pinnacle(B,xx,zz,29,.34,36);
      }
      pinnacle(B,X,Z,35,1.75,45.5);
      for(let i=0;i<8;i++){
        const x=X+1.71*Math.cos(i*Math.PI/4),z=Z+1.71*Math.sin(i*Math.PI/4);
        B.post(x,30,z,.15,7.4,trim,.114,5);
        pinnacle(B,x,z,36.86,.26,40);
      }
    }
  }
  screen(B);
}
function church(B){
  B.box(86.1,6.7,-6,34,13.4,21.8,ashlar,-.1,'stone');
  B.box(72,16,-5,10.3,32,10.5,trim,-.1,'stone');
  for(let j=0;j<4;j++){
    const a=j*Math.PI/2-.1;
    const p=u=>[72+u*Math.cos(a)-5.23*Math.sin(a),-5+u*Math.sin(a)+5.23*Math.cos(a)];
    wall(B,...p(-4.6),...p(4.6),30.6,'gothic',.666,20.9);
    wall(B,...p(-3.75),...p(3.75),19.6,'gothic',1/3,7.6);
    for(let k=-4;k<=4;k+=2){const [x,z]=p(k);B.box(x,32.8,z,1.2,1.7,1.25,trim,a)}
    const [x,z]=p(5);pier(B,x,z,1.16,33);
  }
  for(const h of [7,20,30.6,32])B.box(72,h,-5,11.4,.44,11.4,ashlar,-.1);
  gate(B,66.14,-4.5,1.47,6,4);
  for(let i=0;i<2;i++){
    const z=-16.6+i*16.8;
    wall(B,67.25+.1*(z+5),z,67.83+.1*(z+5),z+5.8,11.6,'gothic',1/3,1.1);
    B.box(67.1+.1*(z+5),5.85,z,.86,11.7,1.18,trim,-.1);
  }
  for(let i=-2;i<=3;i++){
    B.box(91+i*4.2,6.4,4-i*.42,.84,13.5,1.61,trim,-.1);
  }
  wall(B,81,5,104,2.7,12.8,'gothic',2,1.22);
  // Trinity Great Gate and St John's
  for(const [x,z,a] of [[69.32,-186,-1.906],[54.2,-258,-1.56]]){
    B.box(x-3.2,8.4,z,16,16.8,7.8,0xae6b51,a,'stone');
    const p=u=>[x+u*Math.cos(a)-1.63*Math.sin(a),z+u*Math.sin(a)+1.63*Math.cos(a)];
    wall(B,...p(7),...p(-7),16.7,z< -210?'johns':'trinity',1,.12);
    for(const k of [-7,7]){const [X,Z]=p(k);pier(B,X,Z,2.2,18)}

    for(const k of [-3.32,3.32]){
      const [X,Z]=p(k);
      B.box(X,8.25,Z,.3,16.5,.42,0xb99572,a);
      for(const y of [1.24,6.9,11.5,16.24])B.box(X,y,Z,.47,.26,.59,trim,a);
    }
    for(let i=-5;i<=5;i++){const [X,Z]=p(i*1.15);B.box(X,17,Z,.83,1.21,.8,trim,a)}
  }
  for(let i=0;i<16;i++){
    const pt=(k,r)=>[105+r*Math.cos(k*Math.PI/8),-356+r*Math.sin(k*Math.PI/8)];
    wall(B,...pt(i,7.8),...pt(i+1,7.8),8.81,'stone',.55);
    wall(B,...pt(i+.11,7.94),...pt(i+.89,7.94),7.22,'gothic',1/3,2.1);
  }
  for(const y of [.4,1.8,7.7,8.59])B.post(105,y,-356,8.02,.23,trim,8.02,16);
  B.post(105,8.8,-356,8.4,3.2,0x504a42,4.3,16);
  B.post(105,11,-356,4.4,4.5,trim,4.4,16);
  B.post(105,15.5,-356,5.05,6.55,0x564a44,.08,16);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    B.box(105+7.61*Math.cos(a),4.9,-356+7.61*Math.sin(a),1.2,4,.26,0x352f27,a-Math.PI/2);
    B.box(105+4.38*Math.cos(a),13.63,-356+4.38*Math.sin(a),.8,2,.19,0x302f24,a-Math.PI/2);
  }
}
export function buildCity(city,scene,mats){
  const B=new Batch(66),rand=seed(436);
  for(const [layer,tris] of Object.entries(city.floors)){
    const [key,y,scale]=({park_grass:['grass',.018,8],water_cam:['water',.039,9],road_asphalt:['road',.085,5],
      footway:['path',.052,5],road_cobble:['setts',.076,5],cycleway:['road',.066,5],roof:['roof',null,7]})[layer];
    for(const t of tris){
      const {ax,az,bx,bz,cx,cz,h}=t;
      if(key==='roof'&&customBlock((ax+bx+cx)/3,(az+bz+cz)/3,h))continue;
      B.tri(key,[ax,y??h,az],[bx,y??h,bz],[cx,y??h,cz],0xffffff,[ax/scale,-az/scale],[bx/scale,-bz/scale],[cx/scale,-cz/scale]);
    }
  }
  streets(city,B);
  const facades=new Set();
  for(const s of city.walls){
    const {ax,az,bx,bz,ux,uz,length,h,low}=s,x=(ax+bx)*.5,z=(az+bz)*.5;
    if(s.model)continue;
    if((h>27&&x<22&&x>-84&&z>39&&z<83)||(h<3&&x>26&&x<41&&z>70&&z<85))continue;
    const signature=[ax,az,bx,bz].map(n=>Math.round(n*7)).join();
    if(facades.has(signature))continue;
    facades.add(signature);
    if(x>48&&x<59&&z>40&&z<74&&length>8&&uz>.75)continue;
    if(paradeShop(B,s))continue;
    const a=Math.atan2(uz,ux),shop=x>46&&x<64&&z>23&&z<161&&Math.abs(uz)>.7;
    const key=x< -144&&x> -213&&z> -90&&z< -51?'brick':length<1.85||h<4?'stone':shop||s.kind==='modern'&&rand()>.4?'shop':s.kind==='brick'?'brick':'college';
    const bits=key==='shop'?2:4;
    const U=Math.max(1,Math.round(length/(key==='shop'?5.9:3)))/bits;
    const rep=key==='stone'?length/6:U;
    const tone=[0xfff9ed,0xffffff,0xe2d9d4,0xf5ede5][Math.floor(rand()*4)];
    B.quad(key,[ax,low,az],[bx,low,bz],[bx,h,bz],[ax,h,az],tone,rep,key==='stone'?h/6:1,
      key==='stone'?0:Math.floor(rand()*bits)/bits);
    if(length<2.8||h<3)continue;
    const cornice=s.kind==='limestone'?trim:0x938373;
    B.box(x,h-.05,z,length+.16,.3,.4,cornice,a);
    if(length<5)continue;
    B.box(x,h-.4,z,length,.13,.24,dark,a);
    B.box(x,.27,z,length,.42,.23,0x867b6d,a);
    if(z>161&&z<180&&x>43&&x<77)continue;
    const pitch=Math.min(2.85,length*.31);
    const top=(X,Z)=>[X+uz*2.3,h+pitch,Z-ux*2.3];
    B.quad('roof',[ax,h,az],[bx,h,bz],top(bx,bz),top(ax,az),rand()>.78?0xffb08b:0xe1e4e7,length/5,.62);
    B.tri('roof',[ax,h,az],top(ax,az),[ax+uz*2.3,h,az-ux*2.3]);
    B.tri('roof',[bx,h,bz],top(bx,bz),[bx+uz*2.3,h,bz-ux*2.3]);
    if(rand()>.5){
      B.box(x+uz*1.8,h+1.55,z-ux*1.8,.94,3.4,.65,0x976454,a);
      for(const j of [-.24,.24])B.post(x+uz*1.8+ux*j,h+3.1,z-ux*1.8+uz*j,.17,.67,0x99634b);
    }
  }
  const landmarks=new Batch(55);landmarks.landmark=true;
  chapel(landmarks);church(landmarks);landmarks.emit(scene,mats);
  college(scene,mats);
  for(const [a,b,w,d] of [[16,38,40,51],[41,48,46,51]]){
    B.quad('turf',[14,.06,a],[50,.06,a],[47,.06,b],[14,.06,b],0xffffff,7,4);
  }
  B.quad('turf',[4,.065,24],[49.8,.065,24],[46.12,.065,51],[4,.065,51],0xd4dbcc,8,5);
  B.quad('turf',[19,.066,51],[46,.066,51],[40.1,.066,99.7],[24,.066,99.7],0xbae1bc,5,9);
  B.quad('turf',[24,.066,112],[39.65,.066,112],[38.14,.066,155],[23,.066,155],0xdce6ca,4,9);
  B.quad('turf',[20,.042,66],[41,.042,62],[37,.042,96],[25,.042,96],0xc4dbad,3,4);
  B.quad('turf',[26,.042,118],[37,.042,117],[36,.042,148],[29,.042,150],0xc8dfac,2,4);
  const ground=new T.Mesh(new T.PlaneGeometry(3000,3000),mats.path.clone());
  ground.material.vertexColors=false;ground.material.map=mats.path.map.clone();ground.material.map.repeat.set(510,510);
  ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
  B.emit(scene,mats);
  return corpusClock(scene,mats);
}
