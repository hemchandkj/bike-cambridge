import * as T from 'three';
import {TAU,dist,elevation} from './cityData.js';

const Y=new T.Vector3(0,1,0), ballGeo=new T.SphereGeometry(1,18,13);
const materials=new Map(),steel=0xbfc7c6,rubber=0x20242a,paint=0x078987,leather=0x8d4c2a;
function mesh(g,geo,color,x=0,y=0,z=0){
  if(!materials.has(color))materials.set(color,new T.MeshPhongMaterial({color,shininess:color===steel?84:19,specular:color===steel?0xbacbd1:0x232325}));
  const o=new T.Mesh(geo,materials.get(color));o.position.set(x,y,z);g.add(o);return o;
}
function group(g,x=0,y=0,z=0){
  const a=new T.Group();g.add(a);a.position.set(x,y,z);return a;
}
function oval(g,x,y,z,w,h,d,col){
  const o=mesh(g,ballGeo,col,x,y,z);o.scale.set(w,h,d);return o;
}
function box(g,x,y,z,w,h,d,col){
  return mesh(g,new T.BoxGeometry(w,h,d),col,x,y,z);
}
function fit(o,a,b){
  const v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
  o.scale.y=v.length();o.quaternion.setFromUnitVectors(Y,v.normalize());
  o.position.set((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);
}
function rod(g,a,b,r,c,r2=r,n=10){
  const o=mesh(g,new T.CylinderGeometry(r2,r,1,n),c);fit(o,a,b);return o;
}
function ring(g,x,y,z,r,t,c,arc=TAU){
  const o=mesh(g,new T.TorusGeometry(r,t,8,48,arc),c,x,y,z);
  o.rotation.y=Math.PI/2;return o;
}
// Elliptical cross sections for a shaped coat, helmet, and roll-top bag.
function form(g,rows,col){
  const pos=[],uv=[],idx=[],n=20;
  rows.forEach(([y,z,w,d],i)=>{
    for(let j=0;j<n;j++){
      const a=TAU*j/n;pos.push(w*Math.cos(a),y,z+d*Math.sin(a));uv.push(j/n,i/rows.length);
      if(i){const k=i*n+j,l=i*n+(j+1)%n;idx.push(k-n,k,l,l,l-n,k-n)}
    }
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();return mesh(g,geo,col);
}
function wheel(g,z,full){
  const w=group(g,0,.35,z);
  ring(w,0,0,0,.328,.023,rubber);
  ring(w,0,0,0,.313,.012,0xaf875f);
  ring(w,0,0,0,.301,.009,steel);
  if(full){
    for(let i=0;i<32;i++){
      const a=TAU*i/32;
      rod(w,[i%2?.028:-.028,0,0],[0,.304*Math.cos(a),.304*Math.sin(a)],.00155,steel,.00155,4);
    }
  }
  rod(w,[-.065,0,0],[.065,0,0],.027,steel);
  ring(g,0,.35,z,.371,.014,paint,Math.PI*.87).rotateZ(.25);
  return w;
}
export function cyclist(scene,mats,coat=0xc74022,full=true){
  const base=group(scene),g=group(base),front=group(g,0,0,-.41);
  const rear=wheel(g,.545,full),fw=wheel(front,-.114,full);
  const hub=[0,.307,.076],saddle=[0,.933,.205];
  rod(g,hub,saddle,.023,paint);
  rod(g,hub,[0,.78,-.374],.026,paint);
  rod(g,[0,.79,.179],[0,.78,-.374],.021,paint);
  rod(g,[0,.82,.19],saddle,.015,steel);
  oval(g,0,.947,.208,.105,.041,.151,leather);
  rod(front,[0,.58,-.046],[0,.81,.052],.03,paint);
  rod(front,[0,.793,.045],[0,1.058,.074],.017,steel);
  rod(front,[-.28,1.055,.074],[.28,1.055,.074],.016,steel);
  const crank=group(g,...hub);
  ring(crank,.077,0,0,.091,.009,steel);
  const person=group(g);
  const denim=0x27384a, shoe=0x492e24;
  const legs=[],arms=[];
  for(const sign of [-1,1]){
    const u=sign*.061;
    rod(g,[u,.35,.545],[u,.31,.075],.013,paint);
    rod(g,[u,.35,.545],[u*.45,.79,.179],.012,paint);
    rod(front,[u,.35,-.114],[u*.51,.615,-.04],.014,paint);
    rod(front,[sign*.225,1.055,.074],[sign*.324,1.075,.17],.022,leather);
    rod(front,[sign*.213,1.056,.069],[sign*.31,1.047,.046],.008,steel);
    rod(crank,[u,0,0],[sign*.116,sign*.167,0],.014,steel);
    if(full){
      rod(g,[u,.35,.545],[u,.762,.704],.006,steel);
      rod(g,[u,.35,.545],[u,.762,.344],.006,steel);
      rod(g,[u,.762,.704],[u,.762,.344],.008,steel);
      rod(g,[.074,.39,.076],[.074,.37,.545],.006,rubber);
      rod(g,[.074,.22,.076],[.074,.327,.545],.006,rubber);
    }
    const foot=group(person);
    oval(foot,0,.061,.038,.059,.061,.139,shoe);
    oval(foot,0,.025,.038,.059,.021,.142,0xbd9a71);
    box(foot,0,0,0,.1,.022,.11,rubber);
    const limb=(r,r2,c)=>rod(person,[0,0,0],[0,1,0],r,c,r2);
    legs.push({sign,foot,thigh:limb(.093,.069,denim),knee:oval(person,0,0,0,.071,.073,.072,denim),shin:limb(.066,.044,denim)});
    arms.push({sign,sleeve:limb(.078,.059,coat),elbow:oval(person,0,0,0,.061,.062,.061,coat),
      wrist:limb(.061,.04,coat),hand:oval(person,0,0,0,.047,.049,.066,rubber)});
  }
  if(full){
    box(g,0,.766,.532,.149,.018,.4,steel);
    box(g,0,.742,.727,.095,.053,.032,rubber);
    oval(g,0,.743,.747,.038,.023,.009,0xff2412);
    oval(front,-.19,1.097,.081,.038,.026,.038,0xd3a64a);
    oval(front,0,1.045,-.039,.059,.058,.064,rubber);
    oval(front,0,1.049,-.09,.05,.05,.02,0xfff1af);
    for(let i=0;i<2;i++){
      const curve=new T.CatmullRomCurve3([[.235,1.06,.066],[.15,1.03,-.045],[.004,.842,-.137],[-.05,.612,-.089]].map(([x,y,z])=>new T.Vector3(i?-x:x,y,z)));
      mesh(front,new T.TubeGeometry(curve,14,.004,5,false),rubber);
    }
  }
  oval(person,0,1.012,.21,.171,.125,.148,denim);
  const body=group(person);
  form(body,[[1,.186,.156,.119],[1.08,.17,.19,.135],[1.19,.123,.174,.131],[1.37,.028,.215,.149],[1.468,-.015,.218,.12],[1.505,-.034,.164,.093],[1.54,-.069,.072,.07]],coat);
  oval(body,0,1.532,-.062,.126,.065,.122,0x125f62);
  oval(body,0,1.559,-.065,.129,.019,.123,0x99dacc);
  const skin=0xad704d;
  oval(body,0,1.665,-.087,.109,.144,.118,skin);
  oval(body,0,1.691,-.053,.113,.113,.099,0x2b211e);
  const helmet=full?0xe6ddc4:0x22545e;
  form(body,[[1.681,-.062,.121,.14],[1.704,-.078,.136,.163],[1.763,-.085,.128,.149],[1.812,-.083,.082,.102],[1.825,-.08,0,0]],helmet);
  if(full){
    for(const k of [-1,1]){
      oval(body,k*.105,1.644,-.074,.019,.039,.025,skin);
      rod(body,[k*.108,1.712,-.074],[k*.088,1.57,-.126],.009,rubber);
      oval(body,k*.05,1.738,.067,.02,.011,.02,rubber);
      rod(body,[k*.105,1.1,.29],[k*.161,1.489,.018],.026,0x633727);
      rod(body,[k*.161,1.489,.018],[k*.147,1.34,-.073],.025,leather);
    }
    oval(body,0,1.685,.075,.073,.022,.017,rubber);
    const bag=group(body,0,1.282,.229);bag.rotation.x=-.385;
    form(bag,[[-.185,0,.113,.064],[-.163,0,.148,.08],[.11,0,.146,.075],[.155,0,.135,.07],[.17,0,.094,.01]],0x755034);
    box(bag,0,-.067,.066,.234,.124,.046,0x956340);
    box(bag,0,.081,.064,.27,.109,.038,0xa76c42);
    oval(bag,0,.149,.003,.149,.039,.078,0xa46b44);
    for(const k of [-1,1]){
      box(bag,k*.085,.034,.089,.022,.233,.012,0x54341e);
      box(bag,k*.085,.002,.099,.03,.028,.009,0xdab97c);
    }
    box(bag,0,.071,.088,.056,.032,.007,0xf2d598);
  }
  const shade=new T.Mesh(new T.PlaneGeometry(1.05,2.24),mats.dark);
  shade.rotation.x=-Math.PI/2;shade.position.y=.013;base.add(shade);
  return {base,update(b,first=false){
    base.position.set(b.x,b.ground+.104,b.z);base.rotation.set(0,-b.yaw,0);
    g.rotation.z=-b.roll;g.position.y=b.bump;
    front.rotation.y=-b.steering;
    fw.rotation.x=rear.rotation.x=-b.metres/.35;crank.rotation.x=-b.crank;
    body.visible=!first;
    body.rotation.z=.014*Math.sin(b.crank)*Math.min(1,b.v*.3);
    for(const {sign,thigh,shin,knee,foot} of legs){
      const x=sign*.121,y=.307+sign*.167*Math.cos(b.crank),z=.076-sign*.167*Math.sin(b.crank);
      foot.position.set(x,y,z);foot.rotation.x=.1*Math.sin(b.crank)*sign;
      const hip=[x*.8,1.008,.196],ankle=[x,y+.107,z+.078];
      const dy=hip[1]-ankle[1],dz=hip[2]-ankle[2],d=Math.hypot(dy,dz);
      const r=Math.sqrt(Math.max(.0001,.417**2-(d*.5)**2));
      const k=[x*1.075,ankle[1]+dy/2+r*dz/d,ankle[2]+dz/2-r*dy/d];
      fit(thigh,hip,k);fit(shin,k,ankle);knee.position.set(...k);
    }
    for(const {sign,sleeve,elbow,wrist,hand} of arms){
      const c=Math.cos(b.steering),s=Math.sin(b.steering);
      const a=[sign*.193,1.424,-.008],e=[sign*.297,1.208,-.073],p=[sign*.276*c-s*.13,1.079,-.41+sign*.276*s+.13*c];
      fit(sleeve,a,e);fit(wrist,e,p);elbow.position.set(...e);hand.position.set(...p);
      sleeve.visible=elbow.visible=!first;
    }
  }};
}

export function neighbours(scene,city,mats){
  const streams=[];
  const paths=[
    [[44.2,167],[44.6,130],[46,103],[47.65,80],[55.1,20.7],[57,8],[56,-18],[58,-28],[65,-38],[76,-113],[82,-158],[62,-227]],
    [[-355,-38],[-230,-43],[-222,-47],[-167,-84],[-152,-94],[-48,-83]],
    [[-158,456],[-116,395],[-75,360],[-26,345],[65,321]],
    [[62,-227],[58,-267],[70,-310],[94,-349],[25,-435]],
    [[44.2,167],[44,195],[52,230],[65,321]]
  ];
  const colors=[0x17485e,0xcc8d21,0x843432,0x465338,0x452939];
  for(const [j,points] of paths.entries()){
    const curve=new T.CurvePath();
    for(let k=1;k<points.length;k++)curve.add(new T.LineCurve(new T.Vector2(...points[k-1]),new T.Vector2(...points[k])));
    const length=curve.getLength();
    for(let i=0;i<(j?3:5);i++){
      const rider=cyclist(scene,mats,colors[(j+i)%5],false);
      const speed=3.55+i*.55;
      streams.push({curve,length,speed,rider,offset:j?length*i/3:[66,-90,178,-211,310][i]});
    }
  }
  const walkers=[];
  for(let i=0;i<18;i++){
    const g=group(scene),coat=colors[i%5];
    const feet=[-1,1].map(s=>{
      const leg=group(g,s*.091,.87,0);
      rod(leg,[0,0,0],[0,-.804,0],.083,rubber,.049);
      oval(leg,0,-.799,-.046,.061,.058,.13,leather);
      rod(g,[s*.177,1.385,0],[s*.236,.849,0],.076,coat,.052);return leg;
    });
    oval(g,0,1.58,0,.112,.139,.123,0xaf805e);
    oval(g,0,1.658,.02,.121,.081,.132,i%2?0x513731:0x1f2e32);
    rod(g,[0,.73,0],[0,1.463,0],.199,coat,.163);
    const sh=new T.Mesh(new T.PlaneGeometry(.88,.79),mats.dark);g.add(sh);sh.rotation.x=-Math.PI/2;sh.position.y=.012;
    walkers.push({g,feet});
  }
  return (bike,time,bell)=>{
    for(const {curve,length,speed,rider,offset} of streams){
      const t=((time*speed+offset)%(length*2)+length*2)%(length*2),dir=t<length?1:-1;
      const u=1-Math.abs(t-length)/length,p=curve.getPoint(u);
      rider.base.visible=Math.hypot(p.x-bike.x,p.y-bike.z)<70;
      if(!rider.base.visible)continue;
      const d=curve.getTangent(u);
      const gap=Math.hypot(p.x-bike.x,p.y-bike.z);
      const offsetSide=1.1+Math.max(bell*.48,Math.min(.59,Math.max(0,(7-gap)*.1)));
      const x=p.x+dir*d.y*offsetSide,z=p.y-dir*d.x*offsetSide;
      if(city.wall(x,z,.24) || (city.wet(x,z)&&elevation(x,z)===0&&city.nearest(x,z).d>1.8)){rider.base.visible=false;continue}
      rider.update({x,z,yaw:Math.atan2(d.x*dir,-d.y*dir),ground:elevation(x,z),metres:time*speed,v:speed,crank:time*speed*1.36,roll:0,bump:0,steering:0});
    }
    walkers.forEach(({g,feet},i)=>{
      const speed=.76+(i%4)*.16,t=(i*19+speed*time)%222,d=t<111?1:-1;
      const z=12+Math.abs(t-111),x=(z<80?57.7-z*.126:47.65-(z-80)*.065)+(i%2?3.96:-4.43);
      g.visible=dist(bike,{x,z})<65&&!city.wall(x,z,.24);
      if(!g.visible)return;
      g.position.set(x,.109,z);g.rotation.y=(d>0?.08:Math.PI+.08);
      feet.forEach((leg,j)=>leg.rotation.x=(j?1:-1)*.46*Math.sin(t*5));
    });
  };
}
