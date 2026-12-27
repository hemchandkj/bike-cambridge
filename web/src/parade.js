import * as T from 'three';
import {Batch} from './materials.js';
import {clamp,TAU,seed,project} from './cityData.js';

// Build a joined pavement edge. Only draw kerbs on an exposed side of a road,
// cutting them away at junctions. All the asphalt uses one world UV grid.
export function streets(city,B){
  const rand=seed(3670);
  const plane=(key,pts,color,scale)=>{
    const uv=p=>[p[0]/scale,-p[2]/scale];
    const [a,b,c,d]=pts;
    B.tri(key,a,b,d,color,uv(a),uv(b),uv(d));
    B.tri(key,b,c,d,color,uv(b),uv(c),uv(d));
  };
  for(const s of city.roads){
    if(!s.paved)continue;
    const {ax,az,width,ux,uz,length:L}=s,w=width/2;
    const pos=(u,k,h)=>[ax+k*uz+ux*u,h,az-k*ux+uz*u];
    const strip=(m,l,r,start,end,y,col,scale)=>plane(m,[pos(start,l,y),pos(end,l,y),pos(end,r,y),pos(start,r,y)],col,scale);
    const lev=.091+rand()*.002;
    strip('path',-w-1.8,w+1.8,-.1,L+.1,.045,0xede6dc,3);
    const isStone=s.type==='setts';
    strip(isStone?'setts':'road',-w,w,-.19,L+.19,lev,isStone?0xd7d4ce:0xffffff,isStone?4.2:3.95);
    if(L<.18)continue;
    const neighbours=new Set();
    for(let z=0;z<L+9;z+=9)for(const q of city.network.near(ax+Math.min(L,z)*ux,az+Math.min(z,L)*uz))
      if(q!==s&&q.paved)neighbours.add(q);
    for(const side of [-1,1]){
      const k=side*w,n=Math.ceil(L/.48);
      let start=null;
      const draw=(m,e)=>{
        if(e-m<.08)return;
        const curb=(v,t,h)=>pos(v,k+t*side,h);
        B.quad('plain',curb(m,0,lev),curb(e,0,lev),curb(e,0,.176),curb(m,0,.176),0x686360,L,1);
        strip('path',k,k+.28*side,m,e,.176,0xbeb8b0,3.1);
        strip('path',k+.28*side,k+1.45*side,m,e,.158,0xebe6e1,3.1);
        strip('plain',k-.155*side,k,m,e,.099,0x5e5952,4);
        strip('plain',k-.045*side,k,m,e,.101,0x3e3937,4);
        if(!isStone&&L>=6&&!/Parade|Trumpington|Bene’t|Senate House/.test(s.name)){
          for(const t of [.19,.32])strip('plain',k-t*side,k-(t+.063)*side,m,e,.1,0xc6ab63,5);
        }
        if(Math.abs(ax)>230||Math.abs(az)>380)return;
        for(let u=m+.09;u<e-.2;u+=1.16)strip('plain',k,k+.26*side,u,u+.012,.178,0x51493d,5);
        for(let u=m+2.6;u<e-.62;u+=17.65){
          strip('plain',k-.41*side,k-.02*side,u,u+.56,.105,0x282824,4);
          for(let i=0;i<11;i++)strip('plain',k-.398*side,k-.04*side,u+.022+i*.048,u+.045+i*.048,.107,0x554f46,5);
        }
      };
      for(let i=0;i<=n;i++){
        const t=L*i/n,[x,,z]=pos(t,k,.12);
        let clear=i<n;
        if(clear)for(const q of neighbours)if(project(q,x,z).d<q.width/2+.14){clear=false;break}
        if(clear&&start===null)start=t;
        if(!clear&&start!==null){draw(start,t);start=null}
      }
    }
  }
}

// Shop elevations are cut along the six party walls. Give each building its
// own fascia, stone thresholds, rain pipes, hanging sign and canopy.
const bounds=[0,.170,.314,.486,.658,.831,1];
export function paradeShop(B,s){
  const {ax,az,bx,bz,length:L,h,ux,uz}=s;
  if(uz<.6||az<24||az>159||ax<46||ax>60||h<7||L<3)return false;
  const count=L>8.9?2:1;
  const pick=[1,0,4,5,3,2,0,4,3,5,1,2,0,5,4,2,1,5,4,0];
  const index=[30,36,41,46,51,57,63,69,74,80,86,93,102,109,117,128,137,144,151,161].findIndex(a=>az<a);
  const num=pick[index<0?0:index];
  const frame=(u,y,d)=>[ax+ux*u-uz*d,y,az+uz*u+ux*d];
  const angle=Math.atan2(uz,ux),x=L/count;
  const beam=(u,y,d,l,t,v,col)=>B.box(...frame(u,y,d),l,t,v,col,angle);
  for(let i=0;i<count;i++){
    const indexZ=az+uz*(i+.5)*x;
    const variety=indexZ<31?0:indexZ<36?1:indexZ<41?2:indexZ<47?3:indexZ<53?4:indexZ<59?5:indexZ<69?3:indexZ<75?2:indexZ<80?5:-1;
    const id=(num+i*2)%6,left=i*x,right=(i+1)*x,mid=left+x/2;
    const shade=[0x4e1e22,0xc4ac8c,0x183939,0x241d17,0x3b4736,0x62191c][id];
    const u=bounds[id]+.002;
    const peak=Math.min(12.75,h),fascia=peak*.396;
    if(variety>=0)B.quad('house'+variety,frame(left,.133,.024),frame(right,.133,.024),frame(right,peak,.024),frame(left,peak,.024));
    else B.quad('parade',frame(left,.133,.024),frame(right,.133,.024),frame(right,peak,.024),frame(left,peak,.024),0xffffff,bounds[id+1]-.003-u,1,u);
    if(peak<h)B.quad('brick',frame(left,peak,0),frame(right,peak,0),frame(right,h,0),frame(left,h,0),0xffffff,.5,.335,0,.655);
    beam(mid,.135,.08,x,.17,.29,0xa6a191);
    for(const t of [left+.063,right-.063])beam(t,fascia*.51,.07,.116,fascia,.137,shade);
    beam(mid,fascia,.092,x,.092,.24,shade);
    beam(mid,fascia*.82,.06,x,.049,.13,shade);
    beam(mid,h-.1,.072,x,.2,.31,0xe0dccd);
    beam(mid,h-.34,.083,x,.075,.21,0x797568);
    for(const t of [.17,.49,.825])for(const b of [.444,.721]){
      if(id===3)continue;
      beam(left+x*t,peak*b,.065,x*.205,.089,.142,0xc6beb0);
    }
    const [px,,pz]=frame(left+.057,0,.14);
    B.post(px,.15,pz,.048,h-.12,0x302e2a);
    for(const y of [.5,fascia,h-.3])B.post(px,y,pz,.062,.1,0x504b47);
    if(variety<0&&(id===2||id===0||id===4)){
      const edge=left+x*.25;
      beam(edge,fascia+.15,.68,.048,.057,1.38,0x30261e);
      for(const d of [.44,1.17])beam(edge,fascia-.08,d,.024,.47,.026,0x201d1c);
      beam(edge,fascia-.49,.805,.119,.66,.925,shade);
      for(const y of [fascia-.78,fascia-.19])beam(edge,y,.805,.124,.033,.874,0xc5a16c);
      for(const side of [-1,1]){
        const point=(n,y)=>frame(edge+.064*side,fascia-.49+y,.805-n*side);
        B.quad('sign'+id,point(-.447,-.29),point(.447,-.29),point(.447,.29),point(-.447,.29));
      }
      if(id===4){
        for(let q=0;q<11;q++){
          const a=left+q*x/11;
          B.quad('plain',frame(a,2.42,1.15),frame(a+x/11,2.42,1.15),frame(a+x/11,3.03,.08),frame(a,3.03,.08),q%2?0xcaa592:0x8a3327);
        }
      }
    }
  }
  return true;
}

export function corpusClock(scene,mats){
  const B=new Batch(),gold=0xc6923a;
  const face=new T.Group();
  face.position.set(51.27,0,170.82);
  face.rotation.y=-2.08;
  // Set the glass and the metalwork into a deep, pointed stone surround.
  B.box(0,2.3,-.012,2.37,4.52,.17,0xcab597,0,'stone');
  B.box(0,1.99,.096,1.97,3.61,.12,0x364d51);
  B.box(0,1.83,.166,1.89,3.24,.045,0x83b2ae);
  for(const d of [-1,1]){
    for(let i=0;i<3;i++){
      const x=d*(1.01+.091*i);B.post(x,.13,.203,.087,3.37,0xcab998,.079);
      B.post(x,3.42,.203,.108,.18,0xe6d6b8,.151);
      B.post(x,.14,.207,.12,.31,0xad9477,.1);
    }
    for(let j=0;j<14;j++){
      const v=(k,r,y)=>[d*(r-Math.pow(k/14,1.5)*r),3.48+k/14*(.8+r*.14),y];
      B.quad('plain',v(j,.942,.28),v(j,1.25,.28),v(j+1,1.25,.28),v(j+1,.942,.28),0xd5bc9c);
      B.tri('plain',v(j,.942,.142),v(j+1,.942,.142),[0,3.24,.142],0x83b2ae);
    }
  }
  B.box(0,.23,.22,2.49,.23,.55,0xaa9a81);
  B.emit(face,mats);scene.add(face);
  const bronze=new T.MeshPhongMaterial({color:0x402e1c,shininess:55,specular:0xdfb669});
  const gilt=new T.MeshPhongMaterial({color:0xeabc46,specular:0xffefb4,shininess:41});
  const part=(g,geometry,mat,x,y,z)=>{
    const mesh=new T.Mesh(geometry,mat);mesh.position.set(x,y,z);g.add(mesh);return mesh;
  };
  const axle=new T.Group();axle.position.set(0,2.06,.274);face.add(axle);
  const dial=part(axle,new T.SphereGeometry(.833,56,18),gilt,0,0,0);dial.scale.z=.07;
  const marks=new Batch(10);
  for(let i=0;i<60;i++){
    const a=i*Math.PI/30,sa=Math.sin(a),ca=Math.cos(a);
    for(const r of [.405,.545,.709]){
      const v=(q,h)=>[q*Math.sin(h),q*Math.cos(h),.089];
      marks.quad('plain',v(r,a-.016),v(r+.068,a-.016),v(r+.068,a+.016),v(r,a+.016),0x3d311d);
    }
    if(i%2===0)marks.box(.842*sa,.842*ca,0,.062,.061,.031,gold);
  }
  marks.emit(axle,mats);
  for(const r of [.17,.22,.26,.32,.38,.5,.63,.81])part(axle,new T.TorusGeometry(r,.017,8,72),gilt,0,0,.072);
  const points=[.429,.569,.738].map(r=>{
    const m=part(axle,new T.SphereGeometry(.027,8,6),new T.MeshBasicMaterial({color:0x44eeff}),0,0,.11);return {r,m}
  });
  const pendulum=new T.Group();pendulum.position.set(0,1.31,.28);face.add(pendulum);
  part(pendulum,new T.CylinderGeometry(.014,.014,.49,8),gilt,0,-.22,0);
  part(pendulum,new T.SphereGeometry(.18,20,12),gilt,0,-.45,0);
  const hopper=new T.Group();hopper.position.set(0,2.91,.27);face.add(hopper);
  part(hopper,new T.SphereGeometry(.18,18,10),bronze,0,.18,0).scale.set(2.03,.62,.73);
  part(hopper,new T.SphereGeometry(.128,12,8),bronze,.31,.118,0);
  for(const d of [-1,1]){
    for(const [a,b,u,v] of [[-.27,.171,-.1,.49],[-.1,.49,-.35,-.12],[.18,.16,.48,-.13],[.3,.16,.54,.42]]){
      const piece=part(hopper,new T.CylinderGeometry(.014,.026,Math.hypot(a-u,b-v),7),bronze,(a+u)*.5,(b+v)*.5,d*.09);
      piece.rotation.z=-Math.atan2(u-a,v-b);
    }
  }
  return (time,bike)=>{
    const close=Math.hypot(bike.x-51,bike.z-171)<55;
    face.visible=close;if(!close)return;
    pendulum.rotation.z=Math.sin(time*Math.PI)*.45;hopper.rotation.z=.125*Math.sin(time*6.28);
    const t=Date.now()/1000;
    points.forEach(({r,m},i)=>{const a=t*TAU/[43200,3600,60][i];m.position.set(r*Math.sin(a),r*Math.cos(a),.12)});
  };
}
