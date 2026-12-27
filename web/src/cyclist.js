import * as T from 'three';
import {TAU,clamp} from './cityData.js';

// Ridgeback Velocity inspired commuter. World units are metres. Positive X is
// the rider's right, -Z the direction of motion. Each moving section is one
// indexed mesh, so the 64 crossed spokes do not cost 64 draw calls.
const tyre=.356, rearZ=.526, steerZ=-.396, frontZ=-.145;
const crankY=.293,crankZ=.072,arm=.17;
const teeth=[45,35,27,22,18,15,13,11],pitch=.0127/TAU;
const black=0x151a1e,alloy=0x444c51,ash=0x767e84,bright=0xc7cece,teal=0x44d8be;
const ivory=0xe4e7df,midnight=0x18212b;
const yAxis=new T.Vector3(0,1,0),forward=new T.Vector3(0,0,1),axis=new T.Vector3();
const metal=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.18,roughness:.42});
const cloth=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.84});
const colour=new T.Color();

function group(parent,x=0,y=0,z=0){
  const part=new T.Group();parent.add(part);part.position.set(x,y,z);return part;
}
class Part {
  positions=[];colors=[];indices=[];
  vertex(x,y,z,c){
    colour.setHex(c);
    this.positions.push(x,y,z);this.colors.push(colour.r,colour.g,colour.b);
  }
  // Join adjacent cross sections. The wrapping edge closes a tubular surface.
  sweep(rows,n,point,closed=true){
    const first=this.positions.length/3;
    for(let i=0;i<rows.length;i++)for(let j=0;j<n;j++){
      point(rows[i],j*TAU/n,j);
      if(i&&(closed||j<n-1)){
        const a=first+i*n+j,b=a+(j===n-1?1-n:1);
        // The software renderer takes flat colour from the first index.
        // Lead both triangles with the same band to keep piping continuous.
        this.indices.push(a-n,a,b,b-n,a-n,b);
      }
    }
  }
  form(x,y,z,c,rows,n=12,wrinkles=0){
    this.sweep(rows,n,([dy,w,d,dz=0,t=c,dx=0],a)=>{
      const gather=Math.sin(3*a+dy*21)+.43*Math.sin(5*a-dy*34);
      const warp=1+wrinkles*gather;
      this.vertex(x+dx+w*Math.cos(a)*warp,y+dy+wrinkles*.19*Math.sin(2*a+dy*11),
        z+dz+d*Math.sin(a)*warp,t);
    });
  }
  oval(x,y,z,w,h,d,c,n=10){
    const rows=[];
    for(let i=0;i<=6;i++){
      const a=(i/6-.5)*Math.PI;
      rows.push([h*Math.sin(a),w*Math.cos(a),d*Math.cos(a)]);
    }
    this.form(x,y,z,c,rows,n);
  }
  rod(a,b,r,c,r2=r,n=7){
    const dir=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize();
    const u=new T.Vector3().crossVectors(dir,Math.abs(dir.z)<.97?forward:yAxis).normalize();
    const v=new T.Vector3().crossVectors(u,dir);
    this.sweep([[a,r],[b,r2]],n,([p,d],t)=>{
      const k=d*Math.cos(t),l=d*Math.sin(t);
      this.vertex(p[0]+k*u.x+l*v.x,p[1]+k*u.y+l*v.y,p[2]+k*u.z+l*v.z,c);
    });
  }
  line(points,r,c,n=5){
    for(let i=1;i<points.length;i++)this.rod(points[i-1],points[i],r,c,r,n);
  }
  cable(points,r,c){
    this.line(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))).getPoints(12).map(p=>p.toArray()),r,c);
  }
  rim(x,y,z,r,thickness,c,n=40){
    this.sweep([[r-thickness],[r+thickness]],n,([d],a)=>this.vertex(x,y+d*Math.sin(a),z+d*Math.cos(a),c));
  }
  build(parent,material=metal){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(this.positions.length*2/3),2));
    geo.setIndex(this.indices);geo.computeVertexNormals();geo.computeBoundingSphere();
    const result=new T.Mesh(geo,material);
    // The sun caches static shadows over 15 m. Use the moving contact
    // patches below the wheels to avoid leaving a rider shadow behind.
    result.receiveShadow=true;parent.add(result);return result;
  }
}

function wheel(parent,frame,z,front){
  const w=new Part(),brake=front?.09:.08;
  // A rounded 45 mm tyre, reflective sidewalls, and an alloy double-wall rim.
  w.sweep([[-.011,.294,ash],[-.014,.312,black],[-.02,.321,0x2c3235],[-.0225,.325,bright],
    [-.0225,.328,bright],[-.022,.338,0x27282d],[-.016,.35,0x202126],[0,tyre,0x15171c],
    [.016,.35,0x202126],[.022,.338,0x27282d],[.0225,.328,bright],[.0225,.325,bright],
    [.02,.321,0x2c3235],[.014,.312,black],[.011,.294,ash],[-.011,.294,ash]],52,
    ([x,r,c],a)=>w.vertex(x,r*Math.sin(a),r*Math.cos(a),c));
  w.rod([-.051,0,0],[.049,0,0],.014,black);
  for(const side of [-1,1])w.rod([side*.023,0,0],[side*.027,0,0],.025,alloy);
  for(let i=0;i<32;i++){
    const a=i*TAU/32,b=a+(i%4<2?1:-1)*1.17;
    w.rod([i%2?.025:-.025,.022*Math.sin(a),.022*Math.cos(a)],
      [0,.298*Math.sin(b),.298*Math.cos(b)],.0013,ash,.00125,3);
  }
  w.rod([0,0,.266],[0,0,.308],.004,black);
  w.rim(-.044,0,0,brake-.007,.007,bright,32);
  for(let i=0;i<6;i++){
    const a=TAU*i/6,b=a+.42;
    w.rod([-.044,.013*Math.sin(a),.013*Math.cos(a)],
      [-.044,(brake-.009)*Math.sin(b),(brake-.009)*Math.cos(b)],.006,ash,.004,4);
  }
  frame.oval(-.046,tyre+.058,z+.054,.017,.035,.028,black);
  // A shallow, curved mudguard with two stainless braces.
  const start=front?-.34:-.23,end=front?2.19:2.77;
  frame.sweep(Array.from({length:29},(_,i)=>start+(end-start)*i/28),5,(a,t,j)=>{
    const x=(j-2)*.014,r=.38-x*x*12;
    frame.vertex(x,tyre+r*Math.sin(a),z+r*Math.cos(a),j===2?0x333b41:0x232a31);
  },false);
  for(const s of [-1,1]){
    const a=front?.11:.28;
    frame.rod([s*.054,tyre,z],[s*.024,tyre+.375*Math.sin(a),z+.375*Math.cos(a)],.0026,ash);
  }
  const o=w.build(parent);o.position.set(0,tyre,z);
  return o;
}

// The drive side has a single 40T ring. The cassette is on a freehub: it
// stops turning while the wheels are coasting. Move the jockey wheels and
// both chain runs to the selected sprocket as the rider changes gear.
function transmission(bike){
  const hub=new Part(),spider=new Part();
  teeth.forEach((n,i)=>{
    const x=.032+.0048*i,r=n*pitch;
    hub.rim(x,0,0,r*.93,r*.08,i%2?bright:ash);
    for(let j=0;j<5;j++){
      const a=j*TAU/5;
      hub.rod([x,.009*Math.sin(a),.009*Math.cos(a)],[x,r*.93*Math.sin(a),r*.93*Math.cos(a)],.006,alloy,.004,4);
    }
  });
  const cogs=hub.build(bike);cogs.position.set(0,tyre,rearZ);
  spider.rim(.05,0,0,.077,.007,black);
  for(let j=0;j<5;j++){
    const a=j*TAU/5;
    spider.rod([.05,0,0],[.05,.077*Math.sin(a),.077*Math.cos(a)],.013,alloy,.007,5);
  }
  for(const s of [-1,1]){
    spider.rod([s*.06,0,0],[s*.086,s*arm,0],.018,alloy,.013);
    spider.rod([s*.079,s*arm,0],[s*.145,s*arm,0],.008,ash);
  }
  const crank=spider.build(bike);crank.position.set(0,crankY,crankZ);
  let index=-1,chain,last=0;
  return (phase,gear)=>{
    crank.rotation.x=-phase;
    cogs.rotation.x-=(phase-last)*40/teeth[index<0?gear:index];
    last=phase;
    if(gear===index)return;
    index=gear;
    if(chain){bike.remove(chain);chain.geometry.dispose()}
    const p=new Part(),x=.032+.0048*gear,r=teeth[gear]*pitch;
    const y=tyre-r-.034,z=rearZ+.029,z2=z-.064+.013*gear;
    p.line([[.05,crankY+.081,crankZ],[x,tyre+r,rearZ],[x,tyre+r*.72,rearZ+r*.72],
      [x,tyre,rearZ+r],[x,tyre-r*.72,rearZ+r*.72],[x,y+.015,z-.02],[x,y-.075,z2+.021],
      [x,y-.096,z2],[.05,crankY-.081,crankZ]],.004,ash,4);
    p.rod([.072,tyre,rearZ],[x+.011,y,z],.018,black,.013);
    p.rod([x+.011,y,z],[x+.011,y-.075,z2],.009,alloy);
    p.rim(x,y,z,.016,.006,black,16);p.rim(x,y-.075,z2,.016,.006,black,16);
    chain=p.build(bike);
  };
}

function chassis(g){
  // Steer around the inclined head tube. Stem, brakes, hands and the front
  // wheel all share this transform.
  const pivot=group(g,0,.78,steerZ),front=group(pivot,0,-.78,0);
  const rearFrame=new Part(),fork=new Part();
  const rear=wheel(g,rearFrame,rearZ,false),fw=wheel(front,fork,frontZ,true);
  const bb=[0,crankY,crankZ],seat=[0,.752,.211],lower=[0,.717,steerZ-.019],upper=[0,.875,steerZ+.03];
  const tube=(a,b,r,c=alloy,r2=r)=>rearFrame.rod(a,b,r,c,r2,12);
  tube(bb,seat,.021,alloy,.018);tube(bb,lower,.029,alloy,.026);
  tube(seat,upper,.017,alloy,.021);tube(lower,upper,.03);
  tube([0,.75,.211],[0,.935,.267],.0155,0x292f35);
  tube([0,.749,.211],[0,.769,.217],.021,teal);
  tube([-.06,crankY,crankZ],[.06,crankY,crankZ],.021,black);
  tube([0,.62,-.303],[0,.639,-.326],.028,teal);
  tube([0,.644,-.331],[0,.65,-.338],.027,ivory);
  // Top and underside of the saddle, flared at the back.
  rearFrame.sweep([[.098,.011,.011],[.109,.028,.014],[.179,.036,.017],
    [.237,.061,.02],[.295,.09,.023],[.337,.081,.019],[.366,.042,.011],[.367,0,0]],12,
    ([z,w,d],a)=>rearFrame.vertex(w*Math.cos(a),.954-d*Math.sin(a),z,black));
  fork.rod([0,.863,.027],[0,.988,.064],.017,black);
  fork.rod([0,.979,.063],[0,1.007,.004],.018,alloy);
  fork.rod([-.348,1.007,.004],[.348,1.007,.004],.0135,black);
  fork.oval(0,1.024,-.035,.038,.017,.056,black);
  fork.oval(0,1.039,-.035,.031,.004,.045,0x566e74);
  fork.oval(0,.96,-.009,.037,.029,.041,black);
  fork.oval(0,.96,-.047,.03,.021,.008,0xfff6cc);
  for(const s of [-1,1]){
    const x=s*.069,b=[x,tyre,rearZ];
    tube(b,[s*.039,crankY,crankZ],.012,alloy,.016);
    tube(b,[s*.018,.718,.198],.009,alloy,.013);
    tube([x-.005,tyre,rearZ],[x+.005,tyre,rearZ],.018,ash);
    // Thin welded carrier stays. Leave the gap above the rear guard open.
    for(const z of [.385,.688])tube(b,[s*.061,.77,z],.005,black);
    tube([s*.061,.77,.334],[s*.061,.77,.723],.008,black);
    tube([s*.061,.77,.334],[s*.018,.725,.202],.005,alloy);
    tube([s*.081,.77,.694],[s*.081,.77,.386],.005,alloy);
    fork.rod([s*.052,tyre,frontZ],[s*.029,.703,-.025],.014,alloy,.022,10);
    fork.rod([s*.052,tyre,frontZ],[s*.048,.416,-.124],.015,teal,.015,8);
    fork.rod([s*.029,.703,-.025],[0,.73,-.015],.021,alloy);
    fork.rod([s*.213,1.007,.004],[s*.35,1.007,.004],.019,0x242a2f);
    fork.rod([s*.213,1.007,.004],[s*.224,1.007,.004],.021,teal);
    fork.rod([s*.185,1.007,.004],[s*.206,1.003,-.049],.013,black,.009);
    fork.rod([s*.206,1.003,-.049],[s*.306,.984,-.047],.008,ash,.006);
    if(s<0)fork.cable([[-.19,1,-.024],[-.125,.951,-.129],[-.018,.798,-.15],
      [-.041,.58,-.062],[-.048,.413,-.086]],.0038,black);
    else fork.cable([[.19,1,-.024],[.158,.944,-.115],[.044,.807,-.143],
      [-.031,.789,-.056],[-.026,.835,.095]],.0038,black);
  }
  rearFrame.cable([[-.026,.835,-.301],[-.024,.711,.159],[-.046,.624,.284],[-.048,.414,.58]],.0037,black);
  for(const z of [.345,.386,.553,.694,.722])tube([-.082,.77,z],[.082,.77,z],.006,black);
  rearFrame.oval(0,.75,.729,.057,.025,.012,black);
  const light=new Part();light.oval(0,.751,.741,.049,.017,.008,0xff321b);
  const tail=light.build(g,new T.MeshBasicMaterial({vertexColors:true}));
  rearFrame.build(g);fork.build(front);
  // A small original typeset name plate on the two sides of the down tube.
  if(typeof document!=='undefined'){
    const label=document.createElement('canvas');label.width=512;label.height=56;
    const c=label.getContext('2d');
    c.fillStyle='#e4f5ed';c.textAlign='center';c.font='bold 46px sans-serif';
    c.fillText('R I D G E B A C K',256,46,508);
    const map=new T.CanvasTexture(label);map.colorSpace=T.SRGBColorSpace;
    const decal=new T.MeshBasicMaterial({map,alphaTest:.5});
    for(const s of [-1,1]){
      const o=new T.Mesh(new T.PlaneGeometry(.31,.033),decal);
      o.rotation.set(.716,s*Math.PI/2,0,'XYZ');
      o.position.set(.0285*s,.495,-.161);g.add(o);
    }
  }
  const steerAxis=new T.Vector3(0,1,.307).normalize(),change=transmission(g);
  return {pivot,update(b){
    pivot.quaternion.setFromAxisAngle(steerAxis,-b.steering);
    fw.rotation.x=rear.rotation.x=-b.metres/tyre;
    tail.material.color.setHex(b.braking?0xffffff:0xae9696);
    change(b.crank,clamp((b.gear??4)-1,0,7));
  }};
}

const dark=0x1f2a36,fold=0x293847,trim=0xb9c5c4,skin=0xb77d59;
function jacket(parent,coat){
  const p=new Part(),accent=0xe87536;
  // Pelvis anchored over the back of the saddle. Jacket rises at an
  // angle from the waist towards the cervical spine.
  p.form(0,0,0,dark,[[-.057,.075,.054,.03],[-.033,.145,.105,.028],
    [.014,.165,.131,.008],[.085,.161,.118,-.031],[.118,.147,.101,-.051]],16);
  p.form(0,0,0,coat,[[.038,.165,.135,.008,midnight],[.066,.173,.142,-.009],
    [.106,.18,.141,-.031],[.129,.169,.132,-.044,midnight],[.138,.175,.146,-.048],
    [.156,.167,.135,-.068],[.221,.165,.144,-.119],[.302,.19,.147,-.169],
    [.365,.204,.145,-.204],[.41,.21,.127,-.242],[.446,.185,.105,-.259,accent],
    [.454,.172,.094,-.261,accent],[.476,.108,.076,-.273,coat],[.478,.06,.057,-.283]],18,.028);
  for(const s of [-1,1]){
    p.line([[s*.148,.086,.069],[s*.155,.156,-.007],[s*.18,.33,-.107],[s*.19,.381,-.145]],.005,fold);
    p.line([[s*.097,.114,.069],[s*.157,.389,-.137],[s*.15,.445,-.231],
      [s*.13,.46,-.303],[s*.11,.421,-.348],[s*.09,.334,-.303]],.021,black,7);
    p.line([[s*.109,.414,-.364],[s*.092,.347,-.322]],.005,trim);
  }
  p.line([[0,.106,-.17],[0,.138,-.193],[0,.224,-.263],[0,.354,-.35],[0,.474,-.348]],.004,ash);
  p.form(0,.433,-.258,midnight,[[0,.104,.091],[.058,.101,.084,-.023],[.063,.098,.08,-.025]],14);
  p.oval(0,.51,-.298,.065,.09,.065,skin);
  // Compact commuter pack with curved panel seams and reflective tabs.
  p.form(0,0,0,0x171f27,[[.087,.107,.041,.132],[.107,.143,.079,.122],
    [.153,.15,.093,.093],[.29,.151,.093,.003],[.39,.148,.086,-.061],
    [.426,.114,.067,-.095],[.438,.052,.035,-.119]],18);
  p.form(0,0,0,0x2b353b,[[.122,.108,.031,.163],[.156,.124,.043,.152],
    [.237,.127,.045,.099],[.284,.119,.034,.072],[.293,.107,.022,.055,black]],18);
  for(const s of [-1,1]){
    p.line([[s*.103,.105,.174],[s*.128,.161,.139],[s*.137,.288,.046],
      [s*.12,.393,-.009],[s*.066,.427,-.045],[0,.429,-.04]],.005,0x3d494e);
    p.rod([s*.116,.18,.152],[s*.115,.216,.13],.008,trim);
  }
  p.rod([-.093,.267,.125],[.093,.267,.125],.004,black);
  p.line([[-.055,.263,.13],[0,.252,.138],[.055,.263,.13]],.005,teal);
  p.rod([.075,.259,.139],[.075,.227,.156],.004,accent);
  p.line([[-.042,.427,-.085],[-.038,.451,-.096],[.038,.451,-.096],[.042,.427,-.085]],.007,black);
  for(const s of [-1,1]){
    p.line([[s*.136,.144,.111],[s*.114,.149,.165],[s*.056,.152,.192],[0,.15,.197]],.004,0x3b484f);
    p.rod([s*.116,.182,.142],[s*.151,.171,.053],.012,black);
    p.rod([s*.11,.314,.057],[s*.146,.308,-.027],.01,black);
    p.rod([s*.067,.397,.016],[s*.091,.308,.063],.004,0x34434b);
  }
  return p.build(parent,cloth);
}

function helmet(parent){
  const p=new Part();
  p.form(0,0,0,skin,[[-.111,.036,.042,-.043],[-.094,.054,.064,-.033],
    [-.049,.081,.091,-.016],[.004,.085,.102,-.007],[.066,.079,.092],[.095,.05,.06]],16);
  p.form(0,0,0,0x302620,[[-.073,.061,.029,.067],[-.041,.083,.05,.053],
    [.014,.093,.068,.038],[.063,.091,.095,.002]],14);
  p.form(0,-.03,-.11,skin,[[-.014,.013,.008],[-.006,.017,.016,-.004],[.024,.009,.01,.004]],8);
  p.line([[-.021,-.061,-.099],[0,-.065,-.106],[.021,-.061,-.099]],.0026,0x743e33);
  for(const s of [-1,1]){
    p.oval(s*.084,-.024,.002,.011,.028,.018,skin);
    p.line([[s*.093,.041,.064],[s*.095,-.063,.001],
      [s*.086,-.084,-.03],[s*.045,-.113,-.049],[0,-.113,-.06]],.005,black);
    p.rod([s*.097,.052,-.067],[s*.088,-.077,-.02],.005,black);
    p.oval(s*.041,-.006,-.103,.042,.025,.013,0x202b34,12);
    p.rod([s*.074,.003,-.098],[s*.093,.008,.014],.005,black);
    p.rod([s*.022,.005,-.114],[s*.073,.005,-.107],.003,0x526976);
  }
  p.rod([-.023,-.003,-.114],[.023,-.003,-.114],.004,black);
  p.form(0,0,0,black,[[.015,.089,.097,.01],[.03,.104,.122,.01],[.066,.102,.122,.014],
    [.119,.076,.086,.012],[.134,.035,.049,.013],[.137,0,0]],16);
  // Longitudinal shell ribs leave dark vent channels over the liner.
  for(let band=-3;band<=3;band++){
    const q=band*.249;
    p.sweep(Array.from({length:14},(_,i)=>-.09+Math.PI*1.045*i/13),5,(a,t,j)=>{
      const x=q+.044*(j-2),r=Math.sqrt(1-x*x);
      p.vertex(x*.12,.041+r*.108*Math.sin(a),.012+r*.141*Math.cos(a),j===0||j===4?trim:ivory);
    },false);
  }
  p.oval(0,.033,-.106,.094,.009,.054,black,14);
  p.oval(0,.01,.114,.074,.018,.015,black);
  p.rod([-.026,.005,.129],[.026,.005,.129],.004,trim);
  return p.build(parent,cloth);
}

function limb(parent,shade,rows){
  const p=new Part();p.form(0,0,0,shade,rows,12,.035);return p.build(parent,cloth);
}
function fit(part,a,b){
  axis.subVectors(b,a);
  part.position.copy(a);part.scale.y=axis.length();
  part.quaternion.setFromUnitVectors(yAxis,axis.normalize());
}
function footwear(parent,s){
  const f=new Part();
  f.form(0,0,.035,black,[[-.013,.061,.049],[.011,.061,.049],[.012,.05,.044]],8);
  f.form(0,0,.034,0x35414a,[[.011,.049,.126,0,trim],[.024,.056,.135,0,ivory],
    [.034,.057,.134],[.057,.057,.127,.005],[.078,.05,.097,.032],
    [.098,.045,.068,.058],[.104,.039,.052,.064]],14);
  f.rod([s*.051,.046,.021],[s*.043,.074,.1],.005,ivory);
  f.rod([-.028,.052,.167],[.028,.052,.167],.005,teal);
  for(let j=0;j<4;j++)f.rod([-.027,.06+j*.007,-.026+j*.018],[.026,.063+j*.007,-.016+j*.018],.002,ash,.002,4);
  return f.build(parent,cloth);
}
function limbs(parent,s,coat){
  const thigh=limb(parent,dark,[[-.14,0,0],[-.087,.081,.083],[0,.093,.094],[.24,.096,.093],
    [.45,.088,.086],[.79,.069,.068],[.9,.071,.064,0,fold],[.954,.066,.062],
    [1.02,.063,.061],[1.1,.045,.048],[1.14,0,0]]);
  const calf=limb(parent,dark,[[-.11,.026,.026],[-.036,.061,.058],[0,.066,.065],
    [.13,.061,.059],[.243,.069,.062],[.44,.057,.058],[.73,.042,.042],[.81,.046,.044,0,fold],
    [.859,.044,.044,0,trim],[.874,.043,.043,0,trim],[.887,.041,.04],[1.02,.038,.038]]);
  const upper=limb(parent,coat,[[-.21,0,0],[-.157,.059,.053],[-.064,.078,.074],[.093,.079,.078],
    [.36,.071,.072],[.4,.071,.073,0,0xe87536],[.438,.071,.073,0,0xe87536],[.49,.069,.07],
    [.82,.059,.058],[.88,.055,.055,0,midnight],[.94,.06,.059],[1.082,.043,.043],[1.13,0,0]]);
  const lower=limb(parent,coat,[[-.13,.024,.025],[-.035,.057,.057],[.074,.06,.059],[.16,.055,.055],
    [.2,.061,.057],[.267,.057,.052],[.61,.048,.047],[.73,.045,.043],
    [.79,.045,.044,0,trim],[.807,.045,.042,0,trim],[.85,.046,.043],[.906,.046,.044,0,midnight],[1,.038,.038]]);
  const glove=new Part();glove.oval(0,.014,.015,.048,.042,.058,black);
  for(let i=0;i<4;i++)glove.oval(s*(i-1.5)*.021,.007,-.027,.012,.024,.03,0x303740,6);
  glove.oval(-s*.04,0,.021,.017,.023,.036,black,8);
  const hand=glove.build(parent,cloth),foot=footwear(parent,s);
  const hip=new T.Vector3(),ankle=hip.clone(),knee=hip.clone(),shoulder=hip.clone(),elbow=hip.clone(),wrist=hip.clone();
  return (b,body,pivot)=>{
    const y=crankY+s*arm*Math.cos(b.crank),z=crankZ-s*arm*Math.sin(b.crank),x=s*.122;
    const flex=.083+.118*s*Math.sin(b.crank-.64);
    foot.position.set(x,y,z);foot.rotation.x=flex;
    ankle.set(0,.09,.098).applyQuaternion(foot.quaternion).add(foot.position);
    hip.set(s*.091,0,0).applyQuaternion(body.quaternion).add(body.position);
    // Two-link inverse kinematics in the sagittal plane. Ankle flex lets
    // the heel rise on the return and the knee extend through the downstroke.
    const dy=hip.y-ankle.y,dz=hip.z-ankle.z,d=Math.hypot(dy,dz);
    const h=Math.sqrt(Math.max(.001,.45**2-(d*d)/4));
    knee.lerpVectors(hip,ankle,.5);knee.x=s*.125;
    knee.y+=h*dz/d;knee.z-=h*dy/d;
    fit(thigh,hip,knee);fit(calf,knee,ankle);
    shoulder.set(s*.185,.385,-.229).applyQuaternion(body.quaternion).add(body.position);
    hand.position.set(s*.281,.227,.004).applyQuaternion(pivot.quaternion).add(pivot.position);
    hand.quaternion.copy(pivot.quaternion);
    wrist.set(-s*.009,.012,.046).applyQuaternion(pivot.quaternion).add(hand.position);
    const reach=shoulder.distanceTo(wrist);
    axis.subVectors(wrist,shoulder).normalize();
    elbow.set(s*.56,-1,.35);
    elbow.addScaledVector(axis,-elbow.dot(axis)).normalize().multiplyScalar(Math.sqrt(Math.max(.0005,.313**2-reach*reach/4)));
    elbow.add(shoulder).addScaledVector(axis,reach*.5);
    fit(upper,shoulder,elbow);fit(lower,elbow,wrist);
  };
}

export function cyclist(scene,mats,coat=0x30506d){
  const base=group(scene),frame=group(base),bike=chassis(frame);
  const person=group(frame),body=jacket(person,coat),head=helmet(body);
  const pose=[limbs(person,-1,coat),limbs(person,1,coat)];
  const shade=new T.Mesh(new T.PlaneGeometry(.91,2.27),mats.dark);
  shade.rotation.x=-Math.PI/2;shade.position.y=.012;base.add(shade);
  for(const z of [rearZ,steerZ+frontZ]){
    const patch=new T.Mesh(new T.PlaneGeometry(.19,.52),mats.dark);
    patch.rotation.x=-Math.PI/2;patch.position.set(0,.014,z);base.add(patch);
  }
  return {base,update(b,first=false){
    base.position.set(b.x,b.ground+.104,b.z);base.rotation.set(0,-b.yaw,0);
    frame.rotation.z=-b.roll;frame.position.y=b.bump;
    bike.update(b);person.visible=!first;
    const effort=clamp(b.cadence/9,0,1),shift=Math.sin(b.crank)*effort;
    const lean=.01+.057*effort+(b.braking?.033:0);
    body.position.set(.009*shift,1.029+.006*effort*Math.cos(2*b.crank),.235);
    body.rotation.set(-lean,-.031*shift,.021*shift);
    head.position.set(0,.589,-.307);head.rotation.set(lean-.082,-.43*b.steering,-.55*body.rotation.z+.4*b.roll);
    for(const move of pose)move(b,body,bike.pivot);
  }};
}
