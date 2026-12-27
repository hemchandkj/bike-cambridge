// Each local has a single indexed mesh. Bones update slices of that mesh
// together to keep both draw calls and the CPU renderer's setup cost low.
import * as T from 'three';
import {clamp,seed,TAU,elevation,turn} from './cityData.js';

const ink=0x20212b,cream=0xe6dacf;
const coats=[0x344254,0x8c614c,0x526454,0xb2925a,0x683843,0x365965,0x23282d,0x4a6580,0x993c31,0x9f9485,0x383539,0x637366];
const scarves=[0x7a283e,0x2c5a56,0x344663,0x992e2f,0xb5854d,0xcfc1a7];
const skin=[0xe7b18d,0xc38461,0xa87256,0x794d37,0xf1bca0,0xdca087];
const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.83,side:T.DoubleSide});
const shadowShape=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
const {sin,cos}=Math;
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const V=(...p)=>new T.Vector3(...p), down=V(0,-1,0);

function design(id,cycle,level){
  const rand=seed(81+id*127),pick=a=>a[Math.floor(rand()*a.length)];
  const fine=level===2,near=level>0;
  const coat=coats[id%coats.length],scarf=pick(scarves),face=pick(skin);
  const pants=pick([0x31343d,0x374b62,0x25282c,0x473b33,0x495567]);
  const hair=pick([0x443125,0x986841,0x241919,0x362417,0x585156,0x281f1a]);
  const leather=pick([0x593825,0x32231b,ink]);
  const bag=pick([0x73452e,0x2b3d43,0x392d34,0x48543d,0x424344]);
  const female=(id*19%7)<3,cap=id%7===3||cycle,beard=!female&&id%5===2;
  const tied=female&&id%2===0,rucksack=cycle||id%3!==0;
  const padded=id%4===1,hasScarf=id%3===0&&!cycle;
  const blazer=!cycle&&!hasScarf&&!padded&&id%2===0;
  const breadth=female?.94:1,shoulder=.182*breadth;
  const vertices=[],colours=[],indices=[];
  const tone=new T.Color(),temp=new T.Color();
  const mix=(a,b,t)=>temp.set(a).lerp(tone.set(b),t).getHex();
  const dark=(a,f)=>temp.set(a).multiplyScalar(f).getHex();
  const sides=fine?16:near?10:6;
  // Rings define a garment or anatomical contour. Per-vertex shading bakes
  // in the occlusion under the jaw, lapels, sleeve folds and bag seams.
  function form(x,y,z,c,rows,n=sides,shape){
    const first=vertices.length/3;
    for(let r=0;r<rows.length;r++){
      const [dy,w,d,dz=0,col=c,dx=0,ao=1]=rows[r];
      tone.set(col);
      for(let j=0;j<n;j++){
        const a=j*TAU/n,cs=cos(a),sn=sin(a);
        const p=[x+dx+w*sn,y+dy,z+dz-d*cs,ao];
        if(shape)shape(p,a,cs,sn,r);
        vertices.push(p[0],p[1],p[2]);
        colours.push(tone.r*p[3],tone.g*p[3],tone.b*p[3]);
        if(r){
          const u=first+r*n+j,v=first+r*n+(j+1)%n;
          indices.push(u-n,u,v,v,v-n,u-n);
        }
      }
    }
  }
  function oval(x,y,z,w,h,d,c,n=fine?8:6){
    form(x,y,z,c,near?[[-h,0,0],[-h*.69,w*.75,d*.75],[0,w,d],[h*.69,w*.75,d*.75],[h,0,0]]:
      [[-h,0,0],[-h*.45,w,d],[h*.45,w,d],[h,0,0]],n);
  }
  function tube(a,b,r,c,n=4){
    const axis=V(...b).sub(V(...a)).normalize();
    const left=axis.clone().cross(Math.abs(axis.x)>.8?V(0,1,0):V(1,0,0)).normalize();
    const up=axis.clone().cross(left),k=vertices.length/3;
    tone.set(c);
    for(const p of [a,b])for(let i=0;i<n;i++){
      const u=r*cos(i*TAU/n),v=r*sin(i*TAU/n);
      vertices.push(p[0]+u*left.x+v*up.x,p[1]+u*left.y+v*up.y,p[2]+u*left.z+v*up.z);
      colours.push(tone.r,tone.g,tone.b);
    }
    for(let i=0;i<n;i++){
      const j=k+i,h=k+(i+1)%n;
      indices.push(j,h,h+n,h+n,j+n,j);
    }
  }
  function part(fn){
    const first=vertices.length;fn();return [first,vertices.length];
  }
  function cloth(p,a,c,s,r){
    const crease=.004*sin(3*a+.5*r)+.002*sin(7*a+2*r);
    p[1]+=.006*sin(2*a+.9*r);
    p[0]+=s*crease;p[2]-=c*crease;
    p[3]*=1+crease*20;
  }
  const head=part(()=>{
    const cheek=mix(face,0xa14338,.12),lip=mix(face,0x8f3330,.45);
    const shadow=dark(face,.56),brow=dark(hair,.7);
    // The muzzle projects forward from the cheek plane, the eye sockets
    // recede and the chin narrows. The eyes sit below a sloping brow.
    const profile=fine?[
      [.041,0,0,-.068,shadow],[.047,.028,.032,-.061,face,0,.81],
      [.056,.046,.058,-.041],[.074,.06,.072,-.028,beard?mix(face,hair,.66):face],
      [.091,.065,.084,-.016,beard?mix(face,hair,.5):face],[.109,.068,.094,-.005],
      [.126,.074,.096,-.002,cheek],[.139,.075,.096,-.001,cheek],
      [.15,.074,.093,.001,face,0,.92],[.158,.073,.093,.002,face,0,.89],
      [.169,.074,.097,.001],[.18,.075,.098,.003],
      [.198,.077,.097,.005],[.225,.073,.088,.006],[.243,.063,.076,.007],[.264,.034,.046,.009],[.27,0,0]
    ]:[[.045,0,0,-.06],[.062,.05,.065,-.036],[.114,.073,.097,-.001],[.162,.075,.096],[.212,.076,.093],[.26,.05,.06],[.269,0,0]];
    form(0,0,0,face,profile,fine?28:sides,(p,a,c,s,r)=>{
      p[0]*=(female?.963:1)+.039*sin(id*1.7);
      p[1]+=.004*cos(id*3.1)*Math.max(0,1-r*.17);
      if(fine&&c>0){
        p[2]-=.012*c*s*s+.006*c*(r===7||r===10?1:0)*Math.abs(s);
        p[3]*=1-.23*Math.exp(-(((p[1]-.155)/.016)**2+((Math.abs(p[0])-.033)/.019)**2));
      }
    });
    if(near){
      for(const s of [-1,1]){
        oval(s*.075,.131,.006,.012,.027,.017,cheek);
        if(fine){
          oval(s*.081,.135,.005,.006,.015,.012,shadow);
          // Sculpt the lids and eyebrows along the curve of the cheek.
          const eye=(x,y,z)=>[s*x,.154+y,-.093+z];
          for(let j=0;j<6;j++){
            const pt=(k,h)=>eye(.016+k*.0052,h*sin(k*Math.PI/6),k*k*.000358-.0016);
            tube(pt(j,.0047),pt(j+1,.0047),.0016,brow);
            tube(pt(j,-.0035),pt(j+1,-.0035),.00135,shadow);
            const arch=k=>eye(.012+k*.0066,.014+.006*sin(k*Math.PI/6)-.002*k/6,-.0048+k*k*.000557);
            tube(arch(j),arch(j+1),.003-j*.00022,brow);
          }
          oval(s*.031,.154,-.09,.012,.0042,.003,0xc6b7a5);
          oval(s*.031,.154,-.092,.0046,.0043,.0027,brow);
          oval(s*.030,.155,-.0945,.0012,.0012,.001,cream,5);
          oval(s*.01,.119,-.104,.008,.006,.007,cheek);
          oval(s*.009,.118,-.108,.004,.002,.003,shadow);
          const bridge=k=>[s*k*.006,.092-.002*cos(k*1.8)+.002*k/4,-.1015+.000365*k*k];
          for(let k=0;k<4;k++)tube(bridge(k),bridge(k+1),.0024,lip);
          tube([0,.087,-.102],[s*.019,.091,-.098],.0033,lip);
        }else{
          oval(s*.03,.155,-.095,.014,.005,.005,brow);
          tube([s*.015,.17,-.096],[s*.047,.17,-.081],.004,hair);
        }
      }
      form(0,0,0,face,[[.114,.006,.007,-.104,shadow],[.122,.013,.014,-.109,cheek],
        [.13,.011,.012,-.108],[.154,.008,.009,-.097],[.17,.01,.008,-.092]],fine?12:6);
      if(!fine)oval(0,.09,-.099,.019,.003,.005,lip);
    }
    if(fine&&!cycle&&id%5===1){
      // Thin acetate frames and ear pieces, curved to sit on the face.
      for(const s of [-1,1]){
        const lens=t=>[s*(.034+.024*cos(t)),.153+.018*sin(t),-.099+.007*cos(t)];
        for(let k=0;k<12;k++)tube(lens(k*TAU/12),lens((k+1)*TAU/12),.00175,ink);
        tube([s*.057,.155,-.092],[s*.074,.145,.001],.0016,ink);
      }
      tube([-.011,.156,-.105],[.011,.156,-.105],.0018,ink);
    }
    const bob=female&&!tied&&!cycle;
    const crown=cap?.267:.288;
    form(0,0,.008,hair,[[.103,.076,.095],[.19,.087,.105],[.235,.083,.104],
      [crown-.016,.058,.079],[crown,.019,.029],[crown+.004,0,0]],fine?28:sides,(p,a,c,s,r)=>{
      if(r<2){
        const hairline=.103+.107*smooth((c+.1)/.96)+.007*sin(3*a+id);
        p[1]=r===0?hairline:hairline*.45+.128;
        if(bob&&c<.57){
          p[1]-=(r===0?.122:.055)*smooth((.57-c)*4);
          p[0]*=1.18;p[2]+=.032;
        }
      }
      p[0]+=.004*s*sin(5*a+id)+.004*sin(id);
      p[1]+=.004*sin(a*3+id);
      p[3]=.87+.16*sin(a*7+id)+.14*sin(a*9+r*.41);
    });
    if(!cap&&fine){
      // Tapered locks run from the parting to the temples. Their ends
      // occupy different heights so the hairline is not a rigid cap.
      for(const side of [-1,1])for(let k=0;k<6;k++){
        const z=-.044+.017*k,x=side*(.079+.007*sin(.62*k));
        const len=(bob?.109:.054)+.018*sin(k+id);
        const tint=dark(hair,.83+.29*cos(2*k));
        form(x,.207,z,tint,[[-len,0,0],[-.63*len,.009,.009],[.012,.01,.017],[.039,.009,.013,0,tint,-.018*side],[.057,0,0,0,tint,-.031*side]],5);
      }
      for(let i=0;i<9;i++){
        const x=(i-4)*.016;
        const z=-.079+.042*(x/.065)**2;
        const tint=dark(hair,.92+.15*sin(i*3)),h=.213+.014*sin(i*.52+id);
        form(x,h,z,tint,[[-.026,0,0,0,tint,-.016],[-.012,.015,.015,0,tint,-.009],[.013,.019,.018],[.046,.011,.02,.033,tint,.004],[.052,0,0,.061]],6);
      }
    }
    if(tied&&!cycle){
      oval(0,.217,.099,.059,.067,.053,hair);
      if(near)oval(-.004,.194,.109,.043,.013,.049,scarf);
    }
    if(cap){
      const capCol=cycle?[0x343b4f,cream,0x23495b][id%3]:scarf;
      form(0,0,0,capCol,[[.185,.093,.115,0,cycle?ink:capCol],[.196,.105,.137],
        [.222,.106,.136],[.239,.101,.128],[.275,.087,.105],[.302,.057,.079],[.314,0,0]],sides,
        (p,a,c,s,r)=>{p[1]+=.015*c;p[3]=r===2?.73:1});
      if(cycle&&near)for(const sign of [-1,1]){
        for(const t of [-.059,.041])tube([sign*.09,.205,t],[sign*.056,.052,-.032],.005,ink);
        oval(sign*.047,.29,0,.014,.012,.075,ink);
      }
      if(!cycle&&id%2)oval(0,.328,0,.034,.034,.034,capCol);
    }
  });
  const hem=cycle?.003:id%5===1?-.158:id%3===0?-.117:-.079;
  let jacketEnd;
  const seam=dark(coat,.56),trim=dark(coat,1.23),waist=female?.137:.159;
  const chest=part(()=>{
    const rows=[
      [hem,.199,.168,0,seam],[hem+.024,.2,.168],[.045,.18,.137],[.12,waist,.117],
      [.18,waist,.114],[.282,.171,.13,-.006],[.334,.179,.132,-.013],
      [.416,shoulder+.012,.119,-.006],[.457,shoulder+.022,.102],[.489,.141,.084],[.516,.073,.062]
    ];
    if(padded&&near){
      for(let h=.07;h<.397;h+=.073){
        const w=.15+.05*h,d=.121-.013*cos(h*20);
        rows.push([h,w,d,0,seam],[h+.024,w+.011,d+.011],[h+.054,w+.012,d+.008]);
      }
      rows.sort((a,b)=>a[0]-b[0]);
    }
    form(0,0,0,coat,rows,sides,(p,a,c,s,r)=>{
      if(near)cloth(p,a,c,s,r);
      if(r<=2){
        const frontOrBack=1+.18*Math.abs(s);
        p[0]*=1+.11*Math.abs(c);
        p[2]*=frontOrBack;
      }else p[0]*=breadth;
      p[3]*=(.69+.31*Math.abs(c))*(r===0?.75:1);
      if(rucksack&&c<-.4)p[3]*=.74;

    });
    jacketEnd=vertices.length;
    form(0,0,-.021,face,[[.448,.062,.071],[.51,.059,.065],[.631,.05,.055,-.009,face,0,.58]]);
    if(blazer){
      form(0,0,-.015,cream,[[.434,.082,.079],[.478,.091,.099],[.5,.094,.096],[.521,.066,.078]]);
      if(near){
        form(0,0,0,cream,[[.299,0,0,-.145],[.382,.046,.014,-.131],[.471,.064,.017,-.104],[.49,.052,.014,-.098]],8);
        for(const s of [-1,1]){
          tube([s*.089,.474,-.092],[s*.007,.297,-.147],.016,trim);
          tube([s*.121,.454,-.074],[s*.07,.421,-.115],.015,coat);
        }
      }
    }else form(0,0,-.012,hasScarf?scarf:coat,[[.449,.101,.107],[.474,.12,.122],
      [.492,.119,.124],[.506,.109,.107,0,hasScarf?dark(scarf,.64):seam],[.527,.112,.108],[.54,.107,.099],[.541,.068,.07]]);
    if(near){
      for(let j=3;j<rows.length;j++){
        if(blazer&&rows[j][0]>.31)break;
        const point=([y,w,d,z=0])=>[.004,y,z-d-.008];
        tube(point(rows[j-1]),point(rows[j]),.004,seam);
      }
      for(const sign of [-1,1]){
        tube([sign*.122,.197,-.076],[sign*.092,.073,-.132],.008,seam);
        if(fine)tube([sign*.119,.202,-.066],[sign*.087,.079,-.112],.006,trim);
      }
      if(!padded)for(let y=.06;y<(blazer?.3:.44);y+=.097)oval(.016,y,-.134+.015*cos((y-.136)*12),.007,.007,.005,leather,5);
      if(hasScarf){
        form(-.046,0,0,scarf,[[.118,.041,.012,-.152],[.13,.044,.012,-.154,cream],
          [.141,.044,.011,-.155],[.153,.043,.011,-.156,cream],[.168,.041,.011,-.153],
          [.321,.046,.017,-.154],[.422,.045,.018,-.135],[.478,.057,.021,-.122]],8,cloth);
      }
    }
    if(rucksack){
      form(0,0,.148,bag,[[.051,.119,.053,0,leather],[.084,.148,.089],[.125,.147,.097],
        [.336,.146,.096],[.413,.129,.081],[.447,.105,.056],[.461,.041,.019],[.462,0,0]],near?12:6);
      if(near){
        form(0,.109,.231,bag,[[0,.109,.019,0,leather],[.022,.112,.039],[.103,.109,.039],[.114,.111,.034,0,ink],[.121,.103,.028]],10);
        form(0,.261,.239,leather,[[0,.034,.007],[.026,.036,.007],[.044,0,0]],8);
        for(const s of [-1,1]){
          const strap=[[s*.118,.089,.152],[s*.164,.183,.039],[s*.141,.293,-.093],
            [s*.13,.432,-.107],[s*.126,.502,-.034],[s*.123,.482,.057],[s*.116,.401,.167]];
          for(let i=0;i<strap.length-1;i++)tube(strap[i],strap[i+1],.022,leather,6);
          if(fine){
            tube([s*.125,.414,.147],[s*.148,.11,.161],.004,ink);
            tube([s*.128,.387,-.106],[s*.137,.31,-.101],.018,ink);
          }
        }
      }
    }
  });
  const pelvis=part(()=>oval(0,.009,.003,.145,.105,.114,pants));
  const limbs=[];
  for(const sign of [-1,1]){
    const upper=part(()=>{
      form(0,0,0,coat,[[-.337,.056,.061],[-.302,.065,.062],[-.26,.063,.064],
        [-.16,.069,.072],[-.049,.077,.083],[.005,.069,.072],[.029,.06,.061,0,coat,-sign*.009],[.047,.038,.049,0,coat,-sign*.023],[.061,0,0,0,coat,-sign*.05]],near?10:6,near?cloth:null);
    });
    const sleeve=part(()=>{
      form(0,0,0,coat,[[-.285,.033,.036,0,seam],[-.257,.044,.046,0,seam],
        [-.253,.054,.056],[-.227,.053,.053],[-.199,.049,.054,0,seam],
        [-.166,.059,.06],[-.082,.06,.061],[-.031,.063,.061],[.015,.061,.064],[.041,.045,.051],[.055,0,0]],near?10:6,near?cloth:null);
    });
    const hand=part(()=>{
      const colour=cycle?ink:face;
      form(0,0,0,colour,[[-.124,.014,.018,-.012],[-.104,.023,.034,-.006],
        [-.067,.027,.044],[-.039,.023,.038],[.013,.028,.035]],near?8:5);
      if(near){
        oval(-sign*.017,-.049,-.031,.017,.033,.022,colour);
        if(fine)for(let j=0;j<4;j++)oval(-sign*.008,-.106+.005*j,-.027+j*.017,.014,.023,.009,colour,5);
      }
    });
    const thigh=part(()=>{
      form(0,0,0,pants,[[-.466,.055,.054],[-.429,.064,.066],[-.398,.062,.068],[-.353,.065,.072],
        [-.211,.078,.09],[-.136,.085,.092],[-.066,.089,.094],[.013,.087,.096],[.061,.065,.075],[.078,0,0]],near?10:6,near?cloth:null);
    });
    const shin=part(()=>{
      const crease=dark(pants,.66);
      form(0,0,0,pants,[[-.435,.052,.06,0,crease],[-.416,.056,.063],[-.396,.048,.059,0,crease],
        [-.367,.056,.062],[-.306,.049,.059],[-.16,.063,.079,.014],[-.11,.063,.07,.016],
        [-.068,.059,.064,.005],[-.036,.062,.068],[.012,.063,.065],[.045,.044,.053],[.063,0,0]],near?10:6,near?cloth:null);
    });
    const shoe=part(()=>{
      const trainer=cycle||id%3!==2,base=trainer?cream:0x2b2323;
      const colour=trainer?(id%4?ink:0xc7c3ba):leather;
      form(0,0,0,colour,[[-.084,.041,.117,-.053,base],[-.079,.052,.134,-.063,base],
        [-.063,.054,.134,-.062,base],[-.054,.054,.132,-.063],[-.037,.051,.126,-.064],
        [-.026,.049,.093,-.036],[.001,.044,.063,-.003],[.025,.045,.054],[.027,0,0]],fine?12:near?8:6);
      if(fine)for(let j=0;j<4;j++){
        const z=-.054-j*.014,y=-.004-j*.006;
        tube([-.023,y,z],[.023,y,z-.009],.0027,base);
      }
      if(cycle&&near)tube([-.044,-.092,-.073],[.044,-.092,-.073],.018,ink);
    });
    limbs.push({sign,upper,sleeve,hand,thigh,shin,shoe});
  }
  const wheels=[];let crank;
  if(cycle){
    const paint=pick([0xa23c26,0x426974,0x2d3541,0x384c47]),chrome=0xb5b4a9;
    const hub=[0,.312,.08],saddle=[0,.937,.214],fork=[0,.766,-.362];
    const n=near?28:14;
    for(const z of [-.52,.534]){
      const wheel=i=>[0,.35+.328*Math.sin(TAU*i/n),z+.328*Math.cos(TAU*i/n)];
      for(let j=0;j<n;j++){
        tube(wheel(j),wheel(j+1),.025,ink);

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
      if(near)wheels.push({z,range:part(()=>{
        for(let j=0;j<n;j+=2)tube([0,.35,z],wheel(j),.002,chrome);
        oval(0,.35,z+.293,.005,.012,.031,0xe09c3d);
      })});
    }
    crank=part(()=>{
      for(const s of [-1,1])tube([s*.074,.312,.08],[s*.091,.312+s*.166,.08],.012,chrome);
    });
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
  const matrix=new T.Matrix4(),axis=new T.Quaternion(),euler=new T.Euler();
  const orient=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(euler.set(x,y,z,'YXZ'));
  // Rotate normals as well as positions so lighting follows the moving joints.
  function pose(range,point,q,origin){
    const m=matrix.makeRotationFromQuaternion(q).elements;
    const x0=origin?.x||0,y0=origin?.y||0,z0=origin?.z||0;
    const p=attr.array,n=normal.array;
    for(let i=range[0];i<range[1];i+=3){
      const x=original[i]-x0,y=original[i+1]-y0,z=original[i+2]-z0;
      const a=ns[i],b=ns[i+1],c=ns[i+2];
      p[i]=point.x+x*m[0]+y*m[4]+z*m[8];
      p[i+1]=point.y+x*m[1]+y*m[5]+z*m[9];
      p[i+2]=point.z+x*m[2]+y*m[6]+z*m[10];
      n[i]=a*m[0]+b*m[4]+c*m[8];n[i+1]=a*m[1]+b*m[5]+c*m[9];n[i+2]=a*m[2]+b*m[6]+c*m[10];
    }
  }
  function link(range,a,b){
    pose(range,a,axis.setFromUnitVectors(down,b.clone().sub(a).normalize()));
  }
  return {geo,animate(phase,time,look,stride,travel){
    const swing=sin(phase),weight=cos(phase),double=cos(2*phase);
    const lateral=(cycle?.008:.024)*swing;
    const hips=V(lateral,cycle?1.026+.003*double:.91-.016*double,cycle?.208:0);
    const yaw=(cycle?.027:.105)*weight;
    const pelvic=orient(0,yaw,-.029*swing);
    const lean=cycle?-.466:-.067+.018*sin(2*phase+.6)+.013*sin(id*5);
    const chestAxis=orient(lean,-.78*yaw,(cycle?.029:.023)*swing);
    pose(pelvis,hips,pelvic);pose(chest,hips,chestAxis);
    // Let the lower coat follow the leg advancing beneath it.
    if(!cycle)for(let i=chest[0];i<jacketEnd;i+=3){
      const low=clamp((.106-original[i+1])/.23,0,1);
      const side=clamp(original[i]/.107,-1,1);
      attr.array[i+2]-=low*(.018*weight*side+.035*cos(phase-.49)*side);
    }
    const crown=V(0,.508,-.033).applyQuaternion(chestAxis).add(hips);
    const glance=.13*sin(.8*time+id)+.06*sin(2.54*time+id*.81);
    pose(head,crown,orient((cycle?-.14:-.04)+.028*sin(1.1*time+id)+.01*double,glance+look-.24*yaw,-.018*swing));
    if(cycle){
      const hub=V(0,.312,.08);
      pose(crank,hub,orient(-phase),hub);
      for(const w of wheels){
        const axle=V(0,.35,w.z);pose(w.range,axle,orient(-travel/.35),axle);
      }
    }
    for(const limb of limbs){
      const {sign,upper,sleeve,hand,thigh,shin,shoe}=limb;
      const u=phase+(sign<0?Math.PI:0),step=(u/TAU)%1;
      const hip=V(.088*sign,0,0).applyQuaternion(pelvic).add(hips);
      const joint=V(sign*shoulder,.437,0).applyQuaternion(chestAxis).add(hips);
      let foot,ankle,elbow,wrist,wristPitch;
      if(cycle){
        // The ball of the foot remains on a circular pedal trajectory.
        const pedal=V(sign*.116,.312+.166*cos(u),.08-.166*sin(u));
        foot=orient(-.115+.139*sin(u));
        ankle=V(0,.092,.073).applyQuaternion(foot).add(pedal);
        elbow=V(.264*sign,1.213,-.09);
        wrist=V(.233*sign,1.094,-.277);wristPitch=.97;
      }else{
        // Ground contact uses a constant velocity return relative to the pelvis
        // to hold the planted shoe still. Heel rise leads the toe into swing.
        const t=clamp((step-.6)/.4,0,1);
        const footZ=step<=.6?stride*(step-.3):stride*(.3-.6*smooth(t));
        const angle=.214*(1-smooth(step/.118))-.49*smooth((step-.457)/.161)
          +.72*smooth((step-.651)/.31);
        const sole=.084*cos(angle)+(angle>0?.067:.18)*Math.abs(sin(angle));
        ankle=V(sign*(.075+.012*sin(t*Math.PI)),sole+.047*sin(t*Math.PI),footZ);
        foot=orient(angle,-sign*.076);
        // Swing the free arms opposite to the legs. The forearm lags the
        // shoulder and bends slightly more on the forward swing.
        const arm=-(.265+.052*sin(id*11))*cos(u-.39)+.033+.029*sin(id+time);
        wristPitch=arm+.116+.215*(1-cos(u-.51))*.5;
        elbow=V(sign*.052,-.304*cos(arm),-.304*sin(arm)).add(joint);
        wrist=V(sign*(.018-.04*Math.abs(sin(wristPitch))),-.271*cos(wristPitch),-.271*sin(wristPitch)).add(elbow);
      }
      const dy=hip.y-ankle.y,dz=hip.z-ankle.z,d=Math.hypot(dy,dz);
      const bend=Math.sqrt(Math.max(.001,.436**2-d*d*.25));
      const knee=V((hip.x+ankle.x)/2+(cycle?.018:0)*sign,ankle.y+dy*.5+bend*dz/d,ankle.z+dz*.5-bend*dy/d);
      link(thigh,hip,knee);link(shin,knee,ankle);pose(shoe,ankle,foot);
      link(upper,joint,elbow);link(sleeve,elbow,wrist);pose(hand,wrist,orient(wristPitch,0,-sign*.1));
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
      const size=rider?1:.921+rand()*.157;
      model.scale.set(size*(.94+.12*rand()),size,size);model.receiveShadow=true;
      shade.scale.set(.88,1,rider?2.1:1.03);
      shade.position.y=.009;root.add(model,shade);root.visible=false;scene.add(root);
      locals.push({id,model,root,span,path,rider,offset:(j%2?2*span-delta:delta),
        pace:rider?4.1+rand()*1.6:1.11+rand()*.39,
        side:rider?lane:margin+(rand()-.5)*.44,shift:0,clock:id,look:0,stride:1.23+.101*Math.sin(5.74*id)});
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
  // Groups follow the paths around the perimeter, leaving the grass open.
  traffic([[8.34,107],[3.19,70.19],[-62.73,78.03],[-76,80.09]],6,0,.56);
  traffic([[9.2,112],[13.84,144.35],[-52.68,154.11],[-75.15,158.16],[-156,169]],7,0,.64);
  traffic([[-60.1,87],[-52.68,154.11]],3,0,.64);
  let then=0;
  return (bike,time,bell=0)=>{
    const dt=clamp(time-then,0,.17);then=time;
    for(const a of locals){
      const {span,path,model,root,rider}=a;
      const pos=(time*a.pace+a.offset)%(2*span),dir=pos<span?1:-1;
      const u=1-Math.abs(pos-span)/span,p=path.getPoint(u);
      const gap=Math.hypot(p.x-bike.x,p.y-bike.z);
      if(gap>(rider?78:57)){root.visible=false;continue}
      const d=path.getTangent(u),nx=dir*d.y,nz=-dir*d.x;
      const left=(bike.x-p.x)*nx+(bike.z-p.y)*nz;
      // The two sides meet gradually at the ends, so reversing never
      // teleports a walker from one pavement to the other.
      const lane=a.side*smooth(Math.min(u,1-u)*span/(rider?5.8:4.7));
      const drift=(rider?.105:.13)*sin(.52*time+a.clock);
      const attention=clamp(1-gap/(bell?12:7),0,1);
      // Commit to one side while yielding. Allow space for a handlebar
      // and the rider's shoulder even if the player passes at speed.
      if(gap>7||a.yieldSide===undefined)a.yieldSide=left>lane?-1:1;
      const clearance=rider?1.98:1.76;
      const target=attention*clamp(clearance-Math.abs(left-lane),0,1.48)*a.yieldSide*(1+.3*bell);
      a.shift+=(target-a.shift)*(1-Math.exp(-dt*6));
      root.visible=false;
      for(const adjust of [0,-.43,.38,-.84,-1.29,-1.85]){
        const k=lane+drift+adjust+a.shift,x=p.x+nx*k,z=p.y+nz*k;
        if(city.wall(x,z,.27))continue;
        const ground=elevation(x,z);
        if(!ground&&city.wet(x,z)&&city.nearest(x,z).d>1.65)continue;
        if(Math.hypot(x-bike.x,z-bike.z)<(rider?1.25:1.06))continue;
        const road=city.nearest(x,z);
        const raised=!ground&&!rider&&road.s.paved&&road.d>road.s.width/2&&road.d<road.s.width/2+1.45;
        const surface=ground?.11:raised?.163:road.s.paved&&road.d>road.s.width/2+1.45?.059:.099;
        root.position.set(x,ground+surface,z);
        root.visible=true;break;
      }
      if(!root.visible)continue;
      const heading=Math.atan2(-dir*d.x,-dir*d.y);
      const reaction=bell*attention*(left>lane?1:-1)*(rider?.39:.85);
      a.look+=(reaction-a.look)*(1-Math.exp(-dt*7));
      if(a.last===undefined||time-a.last>.25)root.rotation.y=heading;
      root.rotation.y+=turn(heading-root.rotation.y)*(1-Math.exp(-dt*9));
      const resolution=gap<6.5?2:gap<16?1:0;
      const asset=a[resolution]??=design(a.id,rider,resolution);
      if(time-a.last>(gap<16?0:gap<32?.045:.088)||model.geometry!==asset.geo){
        const travel=time*a.pace+a.clock;
        const phase=travel*(rider?1.32:TAU/a.stride);
        asset.animate(phase,time,a.look,a.stride,travel);model.geometry=asset.geo;
        model.rotation.z=rider?-.012*Math.sin(phase):0;
        a.last=time;
      }
    }
  };
}
