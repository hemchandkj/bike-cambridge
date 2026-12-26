// Cambridge street traffic. Build each articulated figure as one indexed
// mesh so a busy pavement doesn't require a separate draw call per limb.
import * as T from 'three';
import {clamp,seed,TAU,elevation,turn} from './cityData.js';

const ink=0x20212b, wool=0x312f32,cream=0xe6dacf;
const coats=[0x293544,0x643e35,0x446353,0x9a723b,0x583643,0x2f484c,0x21262e,0x255781,0xa94d2f,0x978171];
const scarves=[0x6b1633,0x124d5b,0x213268,0x5a292f,0xb5854d];
const skin=[0xe7b18d,0xd19871,0xbb7f58,0x7b4c37,0xf1bf9e];
const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,side:T.DoubleSide});
const shadowShape=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);

function design(id,cycle,near){
  const random=seed(81+id*127),pick=a=>a[Math.floor(random()*a.length)];
  const coat=coats[id%coats.length],scarf=pick(scarves),face=pick(skin);
  const pants=pick([0x31343d,0x364861,0x25282c,0x473b33]);
  const hair=pick([0x443125,0x986841,0x241919,0x362417,0x585156]);
  const leather=pick([0x593825,0x32231b,ink]);
  const vertices=[],colours=[],indices=[],bones=[];
  const colour=new T.Color();
  const sides=near?11:6;
  function band(x,y,z,w,d,c){
    colour.set(c);
    for(let i=0;i<sides;i++){
      const t=i*TAU/sides;
      vertices.push(x+w*Math.cos(t),y,z+d*Math.sin(t));
      colours.push(colour.r,colour.g,colour.b);
    }
  }
  // Sections run upwards. Small changes in radius imply cuffs, hems and lapels.
  function form(x,y,z,c,rows){
    for(let i=0;i<rows.length;i++){
      const [dy,w,d,dz=0,t=c,dx=0]=rows[i],start=vertices.length/3;
      band(x+dx,y+dy,z+dz,w,d,t);
      if(i)for(let j=0;j<sides;j++){
        const a=start+j,b=start+(j+1)%sides;
        indices.push(a-sides,a,b,b,b-sides,a-sides);
      }
    }
  }
  function oval(x,y,z,w,h,d,c){
    form(x,y,z,c,near?[[-h,0,0],[-h*.56,w*.87,d*.87],[h*.27,w,d],[h*.76,w*.7,d*.7],[h,0,0]]:
      [[-h,0,0],[-h*.41,w,d],[h*.47,w,d],[h,0,0]]);
  }
  const hip=cycle?.99:.91,rear=cycle?.21:0,front=cycle?-.044:-.025;
  const length=cycle?.004:id%3===0?.156:.077;
  form(0,hip,rear,coat,[[-length,.201,.157],[-length+.03,.197,.153],[.155,.154,.113,cycle?-.064:0],
     [.34,.194,.14,cycle?-.149:-.009],[.47,.205,.12,front-rear],[.518,.137,.102,front-rear],[.54,0,0,front-rear]]);
  if(near){
    // Zip and rain-flap fastening on the front seam.
    form(.006,hip,rear,ink,[[.012,.004,.005,-.146],[.155,.004,.004,cycle?-.178:-.116],
      [.34,.004,.004,cycle?-.292:-.151],[.448,.005,.004,cycle?-.36:-.147]]);
    for(const i of [0,1,2])oval(.008,hip+.079+i*.119,rear-(cycle?.163+.052*i:.138),.009,.01,.009,0x736051);
  }
  const neck=hip+.51;
  form(0,neck,front,face,[[-.043,.063,.068],[.155,.065,.07,cycle?-.047:-.021]]);
  const hz=front-(cycle?.08:.032);
  form(0,neck,hz,face,[[.06,0,0,-.065],[.08,.059,.072,-.04],[.145,.087,.11],[.226,.088,.109],[.276,0,0]]);
  form(0,neck,hz,hair,[[.094,.071,.049,.053],[.165,.094,.083,.039],[.217,.097,.12],[.277,.064,.09],[.291,0,0]]);
  if(!cycle&&id%4===1)oval(0,neck+.077,hz+.119,.074,.136,.063,hair);
  if(cycle||id%5===0){
    const cap=cycle?pick([0x343b4f,cream,0x23495b]):scarf;
    form(0,neck,hz,cap,[[.186,.112,.129],[.205,.116,.141,0,cycle?ink:cap],[.26,.104,.133],[.31,.068,.082],[.321,0,0]]);
    if(!cycle)oval(0,neck+.334,hz,.038,.037,.038,cap);
  }
  if(near){
    for(const s of [-1,1]){
      oval(s*.084,neck+.15,hz+.012,.013,.027,.018,face);
      oval(s*.034,neck+.161,hz-.107,.014,.005,.007,wool);
      oval(s*.034,neck+.178,hz-.102,.019,.005,.005,hair);
    }
    oval(0,neck+.142,hz-.107,.015,.026,.023,face);
    oval(0,neck+.107,hz-.113,.022,.005,.005,0x904d43);
  }
  if(id%3!==1){
    form(0,neck,front,scarf,[[-.063,.119,.13,-.031],[-.019,.141,.147,-.029],[.032,.116,.118,-.019],[.043,.072,.079,-.01]]);
    if(near)form(-.043,neck,front,scarf,[[-.336,.047,.017,cycle?.017:-.114],[-.319,.046,.018,cycle?.004:-.116,cream],
      [-.305,.046,.018,cycle?0:-.118,cream],[-.291,.046,.018,cycle?-.01:-.12],[-.16,.05,.024,cycle?-.084:-.153],[-.037,.061,.033,-.144]]);
  }
  if(id%3!==0||cycle){
    const fabric=pick([0x7b4b31,0x2b3d43,0x392d34,0x5d603e]);
    form(0,hip,rear,fabric,[[.05,.13,.064,.153],[.091,.151,.092,.157],[.368,.149,.102,cycle?.041:.133],[.445,.126,.068,cycle?-.003:.096],[.46,0,0,cycle?-.032:.09]]);
    if(near){
      form(0,hip,rear,leather,[[.109,.118,.022,.237],[.19,.117,.033,cycle?.2:.232],[.207,.107,.01,cycle?.191:.212,cream]]);
      for(const s of [-1,1])form(s*.126,neck,front,leather,[[-.295,.027,.029,cycle?.016:-.108],[-.149,.024,.033,cycle?-.056:-.125],[-.011,.026,.03,-.081],[.013,.026,.035,.018],[-.052,.024,.037,.122]]);
    }
  }
  for(const sign of [-1,1]){
    const x=sign*.221;
    const start=vertices.length;
    form(x,neck,front,coat,[[-.608,.042,.05,cycle?-.286:-.056],[-.554,.052,.054,cycle?-.239:-.048],
      [-.315,.061,.066,cycle?-.054:.034],[-.127,.072,.079,.004],[-.061,.069,.074,0,coat,-sign*.031],[-.02,.058,.05,0,coat,-sign*.054],[-.01,0,0,0,coat,-sign*.061]].map(
      ([y,w,d,z,c,dx])=>[cycle?y*.7-.033:y,w,d,z,c,dx]));
    oval(x,neck-(cycle?.45:.641),front-(cycle?.29:.062),.044,.066,.045,cycle?ink:face);
    const arm=vertices.length;
    form(sign*.092,0,0,pants,[[-.452,.06,.064],[-.366,.072,.074],[-.145,.089,.09],[-.031,.083,.085],[.027,.076,.069],[.047,0,0]]);
    const shin=vertices.length;
    form(sign*.092,0,0,pants,[[-.397,.049,.063],[-.19,.062,.076,.016],[-.023,.058,.067],[.044,.06,.07]]);
    const shoe=vertices.length;
    form(sign*.092,0,0,leather,[[-.072,.056,.134,-.056,cream],[-.053,.061,.137,-.055,cream],[-.039,.06,.135,-.055],[-.012,.057,.128,-.051],[.067,.051,.066],[.073,0,0]]);
    bones.push({sign,start,arm,shin,shoe,end:vertices.length});
  }
  if(cycle){
    // Lightweight commuter frame. Cross sections follow the tube axis.
    function tube(a,b,r,c){
      const u=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
      const n=u.clone().cross(Math.abs(u.x)>.8?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize();
      const v=u.clone().cross(n),k=vertices.length/3;
      colour.set(c);
      for(const p of [a,b])for(let i=0;i<4;i++){
        const offset=[n,v,n,v][i].clone().multiplyScalar(i<2?r:-r);
        vertices.push(p[0]+offset.x,p[1]+offset.y,p[2]+offset.z);
        colours.push(colour.r,colour.g,colour.b);
      }
      for(let i=0;i<4;i++){
        const j=k+i,h=k+(i+1)%4;
        indices.push(j,h,h+4,h+4,j+4,j);
      }
    }
    const paint=pick([0xa23c26,0x426974,0x2d3541,0x384c47]),chrome=0xb5b4a9;
    const hub=[0,.312,.08],saddle=[0,.937,.214],fork=[0,.766,-.362];
    const n=near?28:14;
    for(const z of [-.52,.534]){
      const wheel=i=>[0,.35+.328*Math.sin(TAU*i/n),z+.328*Math.cos(TAU*i/n)];
      for(let j=0;j<n;j++){
        tube(wheel(j),wheel(j+1),.025,ink);
        if(near&&j%2===0)tube(wheel(j),[0,.35,z],.0026,chrome);
      }
      tube([0,.35,z],z<0?fork:hub,.02,paint);
      if(near){
        tube([-.052,.35,z],[.052,.35,z],.026,chrome);
        const tip=z>0?1:-1;
        oval(0,.736,z+tip*.105,.027,.029,.018,z>0?0xd73714:cream);
        for(let k=0;k<10;k++){
          const f=j=>[0,.35+.378*Math.sin(2.57*j/10+.285),z+.378*Math.cos(2.57*j/10+.285)];
          tube(f(k),f(k+1),.014,paint);
        }
      }
    }
    if(near){
      for(const s of [-1,1]){
        tube([s*.154,1.055,-.31],[s*.294,1.055,-.31],.024,leather);
        tube([s*.168,1.055,-.315],[s*.272,1.037,-.38],.009,chrome);
        tube([s*.1,1.055,-.315],[s*.079,.83,-.543],.005,ink);
        tube([s*.079,.83,-.543],[0,.71,-.378],.005,ink);
      }
      tube([.05,.395,.08],[.05,.378,.534],.009,ink);
      tube([.05,.23,.08],[.05,.326,.534],.009,ink);
    }
    tube(hub,saddle,.024,paint);tube(hub,fork,.025,paint);
    tube(fork,[0,.764,.175],.02,paint);tube([0,.35,.534],saddle,.016,paint);
    tube(fork,[0,1.055,-.31],.023,chrome);
    tube([-.287,1.055,-.31],[.287,1.055,-.31],.018,chrome);
    oval(0,.933,.203,.094,.042,.133,leather);
    oval(0,.884,.283,.036,.029,.026,0xf24633);
  }
  const geo=new T.BufferGeometry();
  const attr=new T.Float32BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',attr);
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(vertices.length*2/3),2));
  geo.setIndex(indices);geo.computeVertexNormals();
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,.93,0),1.46);
  const original=attr.array.slice(),normal=geo.attributes.normal,ns=normal.array.slice();
  function pose(start,end,angle,y,z,py=0,pz=0){
    const u=Math.sin(angle),v=Math.cos(angle);
    for(let i=start+1;i<end;i+=3){
      attr.array[i]=y+v*(original[i]-py)-u*(original[i+1]-pz);
      attr.array[i+1]=z+u*(original[i]-py)+v*(original[i+1]-pz);
      normal.array[i]=v*ns[i]-u*ns[i+1];
      normal.array[i+1]=u*ns[i]+v*ns[i+1];
    }
  }
  return {geo,animate(phase){
    const bob=cycle?0:.024*Math.cos(phase*2);
    pose(0,bones[0].start,0,bob,0);
    for(const {sign,start,arm,shin,shoe,end} of bones){
      const s=sign*Math.sin(phase),c=sign*Math.cos(phase);
      const y=cycle?.376+.164*c:.073+Math.max(0,c)*.115;
      const z=cycle?.094-.164*s:-.288*s;
      const h=hip+bob,dy=h-y,dz=rear-z,d=Math.hypot(dy,dz);
      const bend=Math.sqrt(Math.max(0,.425**2-(d*.5)**2));
      const ky=y+dy/2+bend*dz/d,kz=z+dz/2-bend*dy/d;
      pose(start,arm,cycle?0:-s*.34,neck+bob,front,neck,front);
      pose(arm,shin,Math.atan2(rear-kz,h-ky),h,rear);
      pose(shin,shoe,Math.atan2(kz-z,ky-y),ky,kz);
      pose(shoe,end,cycle?s*.1:Math.max(0,c)*.18,y,z);
    }
    attr.needsUpdate=normal.needsUpdate=true;
  }};
}

export function neighbours(scene,city,mats){
  const locals=[],rand=seed(332),empty=new T.BufferGeometry();
  function traffic(nodes,walk,cycle,margin,lane=1.09){
    const path=new T.CurvePath();
    for(let i=1;i<nodes.length;i++)path.add(new T.LineCurve(new T.Vector2(...nodes[i-1]),new T.Vector2(...nodes[i])));
    const span=path.getLength();
    for(let i=0;i<walk+cycle;i++){
      const rider=i>=walk,j=rider?i-walk:i,n=rider?cycle:walk,id=locals.length;
      const delta=(j+.12+rand()*.74)*span/n;
      const root=new T.Group(),model=new T.Mesh(empty,material),shade=new T.Mesh(shadowShape,mats.dark);
      const size=rider?1:.91+rand()*.16;
      model.scale.set(size*(.94+.12*rand()),size,size);model.receiveShadow=true;
      shade.scale.set(.86,1,rider?2.1:.87);
      shade.position.y=.009;root.add(model,shade);root.visible=false;scene.add(root);
      locals.push({id,model,root,span,path,rider,offset:(j%2?2*span-delta:delta),
        pace:rider?4.1+rand()*1.6:1.11+rand()*.39,
        side:rider?lane:margin+(rand()-.5)*.44,shift:0,clock:id});
    }
  }
  traffic([[44.2,167],[44.6,130],[46.1,103],[47.7,80],[55.1,21],[56.8,8],[56,-18],[58.2,-27.7]],22,4,3.47);
  traffic([[58.2,-27.7],[64.7,-40],[68.8,-68],[76.3,-113],[79.9,-131],[81.5,-142],[81.8,-158],[79.8,-169.5],[66.3,-211],[62.3,-227],[58.5,-249],[58.5,-267],[65,-295],[70.16,-310.04],[84,-335],[93,-349]],28,6,3.24);
  traffic([[-359.4,-37.81],[-230.21,-42.98],[-222.11,-46.94],[-190,-68.7],[-167,-84],[-152,-94],[-48,-83]],12,6,1.08,.68);
  traffic([[-177,470],[-159,456],[-123,403],[-116,395],[-75,360],[-26,345],[65,321]],13,4,3.62);
  traffic([[44,168],[44,195],[46,228],[54,268],[65,321],[83,373],[117,428]],14,5,2.92);
  traffic([[115,-30],[119,12],[126,20],[165,16],[160,-34]],16,0,1.18);
  traffic([[79,27],[110,23],[124,25],[170,22]],8,0,1.16);
  for(let j=0;j<6;j++)traffic([[122-j*.93,11.3-j*6.8],[164-j*.93,11.3-j*6.8]],3,0,.21);
  traffic([[93,-350],[67,-384],[25,-435],[-18,-477]],12,3,2.63);
  traffic([[152,-278],[201,-193],[244,-106],[276,-43],[326,-10]],19,5,2.63);
  traffic([[-48,-83],[-47,-120],[-11,-122],[26,-119],[75,-108]],8,2,1.22,.71);
  let then=0;
  return (bike,time,bell=0)=>{
    const dt=clamp(time-then,0,.17);then=time;
    for(const a of locals){
      const {span,path,model,root,rider}=a;
      const pos=((time*a.pace+a.offset)%(2*span)),dir=pos<span?1:-1;
      const u=1-Math.abs(pos-span)/span,p=path.getPoint(u);
      const gap=Math.hypot(p.x-bike.x,p.y-bike.z);
      if(gap>(rider?78:57)){root.visible=false;continue}
      const d=path.getTangent(u),nx=dir*d.y,nz=-dir*d.x;
      const left=(bike.x-p.x)*nx+(bike.z-p.y)*nz;
      const attention=clamp(1-gap/(bell?12:7),0,1);
      const target=attention*clamp(1.6-Math.abs(left-a.side),0,.95)*(left>a.side?-1:1)*(1+.43*bell);
      a.shift+=(target-a.shift)*(1-Math.exp(-dt*6));
      root.visible=false;
      for(const adjust of [0,-.43,.38,-.84,-1.29,-1.85]){
        const k=a.side+adjust+a.shift,x=p.x+nx*k,z=p.y+nz*k;
        if(city.wall(x,z,.27))continue;
        const ground=elevation(x,z);
        if(!ground&&city.wet(x,z)&&city.nearest(x,z).d>1.65)continue;
        if(Math.hypot(x-bike.x,z-bike.z)<(rider?.89:.68))continue;
        const road=city.nearest(x,z);
        const raised=!rider&&road.s.paved&&road.d>road.s.width/2&&road.d<road.s.width/2+1.45;
        root.position.set(x,ground+(raised?.163:.105),z);
        root.visible=true;break;
      }
      if(!root.visible)continue;
      const heading=Math.atan2(-dir*d.x,-dir*d.y);
      const reaction=bell*attention*(left>a.side?1:-1)*(rider?.095:.73);
      if(a.last===undefined||time-a.last>.25)root.rotation.y=heading;
      root.rotation.y+=turn(heading+reaction-root.rotation.y)*(1-Math.exp(-dt*9));
      const resolution=gap<16?'close':'far';
      const asset=a[resolution]??=design(a.id%31,rider,resolution==='close');
      if(time-a.last>(gap<16?0:gap<32?.05:.115)||model.geometry!==asset.geo){
        const phase=(time*a.pace+a.clock)*(rider?1.32:4.91);
        asset.animate(phase);model.geometry=asset.geo;
        model.rotation.z=rider?-.02*Math.sin(phase):-.013*Math.sin(phase);
        a.last=time;
      }
    }
  };
}
