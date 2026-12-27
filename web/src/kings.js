// Rectified elevations sit on the existing map footprints. Axes below are
// local metres along each facade, height, and offset from its centre line.
import {Batch} from './materials.js';
import {TAU} from './cityData.js';
const white=0xf4f3ec,grey=0xbebdb3,shadow=0x746f67,ivory=0xebe4d3;
function axes(B,x,z,a){
  const c=Math.cos(a),s=Math.sin(a);
  const at=(u,y,d=0)=>[x+c*u-s*d,y,z+s*u+c*d];
  const box=(u,y,d,w,h,t,col=white,key='plain')=>B.box(...at(u,y,d),w,h,t,col,a,key);
  function post(u,y,d,r,h,col=white,t=r,n=10,key='plain'){
    B.post(...at(u,y,d),r,h,col,t,n,key);
  }
  function panel(key,l,r,low,high,d,col=0xffffff,U=1,V=1,offset=0,v=0){
    B.quad(key,at(l,low,d),at(r,low,d),at(r,high,d),at(l,high,d),col,U,V,offset,v);
  }
  function beam(x,y,u,v,d,t,w,col=white){
    const L=Math.hypot(u-x,v-y),dx=(v-y)*t/L/2,dy=-(u-x)*t/L/2;
    const p=(q,k)=>[at(x+q*dx,y+q*dy,d+k*w),at(u+q*dx,v+q*dy,d+k*w)];
    const [A,C]=p(1,1),[D,E]=p(-1,1),[F,G]=p(-1,0),[H,I]=p(1,0);
    B.quad('plain',A,C,E,D,col);B.quad('plain',D,E,G,F,col);B.quad('plain',A,C,I,H,col);
  }
  return {at,box,post,panel,beam};
}

function pediment(B,f,d,y,w,h){
  const {at,box,beam}=f;
  B.tri('portland',at(-w/2,y,d),at(w/2,y,d),at(0,y+h,d),0xffffff,[0,0],[w/4,0],[w/8,h/4]);
  for(const i of [-1,1]){
    beam(i*(w/2+.2),y,0,y+h+.08,d-.05,.32,.6);
    beam(i*(w/2+.17),y-.25,0,y+h-.2,d-.03,.1,.42,grey);
    for(let j=1;j<21;j++)box(i*w/2*j/21,y+h*(1-j/21)-.44,d+.18,.1,.11,.24);
  }
  box(0,y-.02,d+.03,w+.5,.27,.94);
  box(0,y-.32,d,w+.28,.12,.83,grey);
}

function balustrade(f,half,base,d,count){
  const {post,box}=f;
  box(0,base,d,2*half+.4,.26,.83);
  box(0,base+.94,d,2*half+.32,.18,.45);
  for(let j=0;j<=count;j++){
    const x=half*(2*j/count-1);
    if(!(j%8))box(x,base+.52,d,.39,.97,.46,0xe5e4dd);
    else post(x,base+.12,d,.084,.79,0xe6e4de,.049,5);
  }
}

function gibbs(B){
  const angle=-1.706,centre=[-68.75,117.94],half=36.15;
  const f=axes(B,...centre,angle);
  f.box(0,8.64,0,half*2,17.26,14,0xf5f5f1,'portland');
  for(const side of [0,1]){
    const g=axes(B,...centre,angle+side*Math.PI),{at,box,panel,post}=g;
    for(const dir of [-1,1]){
      const l=dir<0?-half:5.38;
      panel('gibbs',l,l+half-5.38,.23,16.51,7.07,0xffffff,3);
      // The projecting blocks at the ends break up the long range.
      for(const u of [5.28,half-.22]){
        box(dir*u,8.2,7.09,.41,16.25,.38,white,'portland');
        for(let y=.62;y<16;y+=.59)box(dir*u,y,7.29,.44,.042,.058,grey);
      }
      for(let j=0;j<9;j++){
        const x=dir*(7.16+j*3.419);
        for(const y of [1.3,6.86,12.57])box(x,y,7.18,1.64,.12,.34,white);
        box(x,11.5,7.23,1.95,.14,.36,white);
      }
      post(dir*4.36,.32,7.72,.43,11.9,0xe3dfd3,.375,12);
      for(const y of [.27,.55,11.68,12.16])box(dir*4.36,y,7.72,1.14,.23,1.21,white);
    }
    // Place the engraved central arch and the Diocletian light in relief.
    box(0,8.16,7.19,10.86,16.26,.74,0xffffff,'portland');
    panel('passage',-5.39,5.39,.14,16.59,7.59,0xffffff,1,.77);
    for(const [y,h,w,d,c] of [[.22,.44,.48,7.18,grey],[5.99,.18,.49,7.22,grey],
      [6.17,.18,.58,7.23,white],[15.74,.09,.69,7.27,shadow],[16.12,.35,.89,7.25,white]]){
      box(0,y,d,72.5,h,w,c);
    }
    balustrade(g,half,16.42,7.13,168);
    pediment(B,g,7.61,16.45,11.46,2.67);
    for(let j=-3;j<=3;j++)box(j*.44,17.1+.25*Math.cos(j*.7),7.67,.42,.32,.18,grey);
    for(const u of [-32,-25,-18,-11,11,18,25,32]){
      box(u,17.95,3.8,1.26,1.8,1.01,0xe2dfd7,'portland');
      box(u,18.91,3.8,1.48,.21,1.25,grey);
    }
    const x=at(side?-half:half,0,0);
    const end=axes(B,x[0],x[2],angle+(side?1:-1)*Math.PI/2);
    end.panel('gibbs',-7,7,.18,16.2,.04,0xffffff,1);
    balustrade(end,7,16.42,0,32);
  }
}
function senate(B){
  const centre=[26.26,-26.89],a=-.0985;
  const base=axes(B,...centre,a);
  base.box(0,5.85,0,34.82,11.62,13.8,0xfdfdfa,'portland');
  for(let i=0;i<4;i++){
    const f=axes(B,...centre,a-Math.PI*.5*i);
    const {panel,post,box}=f;
    const side=i%2,half=side?6.9:17.41,d=side?17.41:6.9;
    const k=side?1:3,p=half/k;
    for(let j=0;j<k;j++){
      const mid=(2*j+1-k)*p;
      const main=Math.abs(mid)<1&&i<=1;
      const D=d+(main?.57:.06);
      if(main)box(mid,5.87,d,2*p,11.55,1,0xffffff,'portland');
      panel(main?'senateDoor':'senate',mid-p,mid+p,.59,11.76,D,0xffffff);
      const gap=p*2/3;
      for(const n of [-1.5,-.5,.5,1.5]){
        const x=mid+n*gap*(side?.91:.977);
        if(!main&&i<2&&Math.abs(x)<p+.4)continue;
        if(main){
          post(x,.77,D+.24,.346,9.81,0xf6f5ed,.288,12);
          for(const y of [.79,1.04,10.2,10.37,10.59])post(x,y,D+.24,.394,.138,white,.42);
          box(x,10.82,D+.24,.93,.31,.95,white);
        }else box(x,5.93,D,.39,10.25,.32,0xeeeae0);
      }
      if(main){
        for(let j=0;j<5;j++)box(0,.116+j*.121,D+1.1-j*.21,5.75-j*.14,.125,2.21-j*.41,0xd4d1c8);
        pediment(B,f,D+.25,11.93,2*p+.4,2.56);
        for(const q of [-1,0,1]){
          const u=q*p,y=12.23+(q?0:2.41);
          box(u,y,D,.53,.29,.51);
          post(u,y+.09,D,.11,.66,white,.31);
          post(u,y+.75,D,.31,.27,white,.037);
        }
      }
    }
    box(0,.3,d,half*2+.3,.56,.78,0xd2cfc9);
    box(0,11.49,d,2*half+.72,.22,.91);
    box(0,11.23,d,2*half+.39,.085,.78,grey);
    balustrade(f,half,11.9,d,side?32:80);
  }
  const lawn=axes(B,27,1,-.094);
  lawn.box(0,.365,-1.58,1.64,.72,1.64,0xf6f4ef,'portland');
  for(const [y,r,t,h] of [[.72,.68,.37,.35],[1.07,.37,.96,.52],[1.59,.96,1.1,.15]])lawn.post(0,y,-1.58,r,h,0x407168,t,16);
}
function fountain(B){
  // Henry VI fountain, on the axis of the Front Court. Bronze figures on
  // pale stone, with an octagonal plinth above the water and radial steps.
  const f=axes(B,-22.36,111.43,-1.706),{post,box,at}=f;
  for(const [y,r,t,h,col] of [[.058,5.75,5.75,.08,0xc7c3b4],[.14,4.21,4.21,.13,0xa79f8f],[.27,3.94,3.94,.18,0xdfdcd3],
    [.45,3.68,3.84,.23,0xf3efe4],[.68,3.55,3.55,.02,0x577979],[.695,1.97,1.93,.29,grey],[.99,1.7,1.67,.19,white],
    [1.18,1.19,1.07,1.28,0xe4e1d9],[2.46,1.33,1.32,.23,white],[2.69,.86,.73,1.13,0xedeae3],
    [3.82,.97,1.01,.19,white],[4.01,.71,.62,.29,0x45675f]])post(0,y,0,r,h,col,t,r>3?36:8);
  function figure(u,y,d,s){
    const patina=0x456a60;
    for(const [a,b,h,r,t] of [[0,0,.75,.36,.235],[.75,0,.47,.235,.32],[1.22,0,.12,.32,.109],
      [1.34,0,.075,.102,.109],[1.415,0,.194,.146,.126],[1.609,0,.097,.144,.156]]){
      post(u,y+a*s,d+b,r*s,h*s,patina,t*s,10);
    }
    for(const sign of [-1,1])post(u+sign*.27*s,y+.74*s,d+.06*s,.066*s,.51*s,patina,.11*s);
  }
  figure(0,4.29,0,1.41);
  for(const q of [-1,1]){
    figure(q*1.24,1.09,.06,.92);
    post(q*.48,5.24,.31,.025,1.3,0x576b56);
    box(q*1.48,.99,.17,.67,.36,.85,white);
  }
  B.shadow(...at(0,.073,0),6.42);
}

function grounds(B){
  const quad=(key,a,b,c,d,col,h=.074,size=5)=>{
    const p=q=>[q[0],h,q[1]],uv=([x,z])=>[x/size,-z/size];
    B.tri(key,p(a),p(b),p(c),col,uv(a),uv(b),uv(c));B.tri(key,p(a),p(c),p(d),col,uv(a),uv(c),uv(d));
  };
  // Continuous lawns with parallel bands of grass rolled in alternate
  // directions. Keep all existing paths clear for navigation.
  function stripes(a,b,c,d,n,y){
    const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
    for(let i=0;i<n;i++)quad('turf',lerp(a,b,i/n),lerp(a,b,(i+1)/n),lerp(d,c,(i+1)/n),lerp(d,c,i/n),
      i%2?0xd3ddc4:0xf3f8eb,y,9.5);
  }
  stripes([-57,80.7],[1.7,72.35],[11.91,142.5],[-48.3,151.44],16,.063);
  stripes([-184,70],[-88.4,57.4],[-77.4,156.75],[-174,170.6],20,.033);
  stripes([5.17,-11.1],[46.13,-15.25],[48.45,8.25],[7.61,12.38],10,.068);
  quad('path',[39.1,101.7],[39.67,107.6],[6.76,111.25],[6.2,104.8],0xe7e5df,.083,3.2);
  quad('path',[9.33,70.68],[16.35,69.65],[23.92,143.21],[16.41,144.27],0xe6e3dc,.072,4.2);
  quad('grass',[16.9,115.9],[24,115],[29,147.7],[21.5,149],0xafd29f,.084,8);
  quad('path',[2,68],[-62.5,76.6],[-61.91,80.45],[3.11,71.86],0xe3ded6,.081,3.1);
}
export function college(scene,mats){
  const B=new Batch(54);B.landmark=true;
  gibbs(B);senate(B);fountain(B);B.emit(scene,mats);
  grounds(B);B.emit(scene,mats);
}

export function screen(B){
  // A separate depth for the masonry reveals. Cut the pointed arch in UV
  // space so its centre is physically open from either side.
  const c=[19.57,105.74],a=-1.712;
  const g=axes(B,...c,a);
  const portal=(f)=>{
    const {at,box,panel,post,beam}=f;
    const A=4.7,rx=2.11,w=6.52,h=13.26;
    for(const dir of [-1,1]){
      const left=dir<0?-w:rx;
      panel('wilkins',left,left+w-rx,.085,h,A,0xffffff,(w-rx)/2/w,1,(left+w)/2/w);
      box(dir*(w+rx)*.5,h/2,A-.17,w-rx,h,.23,0xe1dad0,'stone');
      for(const x of [2.42,2.64]){
        post(x*dir,.11,A+.08,.097,4.6,ivory);
        post(x*dir,.11,A+.08,.16,.48,grey);
      }
      for(const y of [4.28,4.57,8.83,12.96,13.35])box(4.85*dir,y,A,.89,.16,.68,ivory);
      box(dir*5.8,6.4,A-.39,1.34,12.9,1.04,0xfdfbf8,'rib');
      for(const x of [3.7,5.94]){
        post(dir*x,13.27,A,.19,1.16,ivory,.15);
        post(dir*x,14.42,A,.19,.91,ivory,.012);
      }
    }
    for(let j=0;j<36;j++){
      const arc=i=>{
        const t=(i-18)/18;
        return [rx*t,4.39+1.49*Math.sqrt(Math.max(0,1-t*t))+.3*(1-Math.abs(t))];
      };
      const [x,y]=arc(j),[u,v]=arc(j+1);
      const L=at(x,y,A),R=at(u,v,A),P=at(x,h,A),Q=at(u,h,A);
      const uv=(x,y)=>[.5+x/(2*w),y/h];
      B.tri('wilkins',L,R,Q,0xffffff,uv(x,y),uv(u,v),uv(u,h));
      B.tri('wilkins',L,Q,P,0xffffff,uv(x,y),uv(u,h),uv(x,h));
      B.quad('stone',L,R,at(u,v,0),at(x,y,0),0x82796d,.059,1.6,j*.059,0);
      beam(x,y,u,v,A,.22,.26,0xcbbd9f);
      beam(x*1.12,y*1.056,u*1.12,v*1.056,A,.122,.18,ivory);
    }
    box(0,13.29,4.49,13.46,.31,.88,ivory);
    for(let i=-8;i<=8;i++)box(i*.76,13.82,4.51,.43,.94,.46,0xe5dcc8);
    for(const side of [-1,1]){
      const x=side*6.48;
      post(x,.09,4.21,1.28,14.72,0xf4eee3,1.17,8,'rib');
      for(let j=0;j<8;j++){
        const u=x+1.18*Math.cos(j*TAU/8),d=4.21+1.18*Math.sin(j*TAU/8);
        post(u,.23,d,.085,15.28,0xe2d9c4,.072,5);
        post(u,15.51,d,.095,1.79,ivory,.011,5);
      }
      for(const y of [.24,1.71,4.32,8.95,13.17,14.54,15.17])post(x,y,4.21,1.32,.18,0xbeb398,1.39,8);
      post(x,14.75,4.21,1.12,1.27,0xaea794,.98,8,'rib');
      post(x,15.8,4.21,1.08,4.74,0xcbbda4,.105,8);
      for(let j=0;j<8;j++)post(x,16.2+j*.48,4.21,1.07-j*.098,.082,ivory,1.02-j*.098);
      post(x,20.37,4.21,.19,.84,ivory,.04);
    }
  };
  portal(g);portal(axes(B,...c,a+Math.PI));
  for(const sign of [-1,1]){
    g.box(sign*4.34,6.57,0,4.52,13.15,8.91,0xb0a799,'stone');
    g.box(sign*2.116,2.21,0,.08,4.44,9.4,0xaca598,'stone');
    g.box(sign*2.033,2.2,2.58,.087,4.38,3.4,0x493729);
    for(let j=0;j<9;j++)g.box(sign*1.972,2.16,.98+j*.39,.05,4.29,.33,0x563e2e);
    for(const y of [.55,1.32,3.42])g.box(sign*1.93,y,2.58,.041,.116,3.51,0x201e1d);
    for(const d of [1,-1]){
      g.panel('rib',sign*6.49,sign*6.49+.12,.1,12.82,d*3.47);
    }
  }
  g.box(0,13.04,0,13.31,.38,9.36,0x887d6a);
  for(const d of [-3.65,0,3.65])g.post(0,5.52,d,.117,.56,0xeac586,.192,6,'bulb');
  // Recessed openings in the screen use two rows of mullions. They are
  // open to the court, so the view behind shifts as the bicycle moves.
  const arch=y=>5.09+1.49*Math.sqrt(Math.max(0,1-y*y))+.38*(1-Math.abs(y));
  const col=0xe0d4b9;
  const seed=i=>Math.sin(i*12.311)*.5+.5;
  for(const dir of [-1,1]){
    const start=10,end=dir>0?44.5:43.25,bay=(end-start)/5;
    g.box(8.15*dir,4.75,0,3.81,9.52,6.31,0xf9efdd,'stone');
    for(const d of [-1,1]){
      g.panel('rib',8.15*dir-.86,8.15*dir+.86,1.85,6.6,3.18*d);
      g.beam(6.28*dir,9.53,8.2*dir,11,3.12*d,.18,.28);
      g.beam(8.2*dir,11,10*dir,9.53,3.12*d,.18,.28);
      B.tri('stone',g.at(6.28*dir,9.53,3.16*d),g.at(8.2*dir,11,3.16*d),g.at(10*dir,9.53,3.16*d),0xe8dcc6);
    }
    for(let j=0;j<5;j++){
      const u=(start+(j+.5)*bay)*dir,r=bay*.299;
      for(const side of [-1,1]){
        const w=bay/2-r;
        g.box(u+side*(r+w/2),4.48,0,w,8.79,1.05,0xfff7e7,'portland');
      }
      for(const d of [-.54,.54]){
        for(let k=0;k<20;k++){
          const t=k/10-1,x=u+t*r,y=arch(t),v=arch(t+.1);
          B.quad('portland',g.at(x,y,d),g.at(x+r/10,v,d),g.at(x+r/10,8.87,d),g.at(x,8.87,d),0xfff9ec,.07,.57,k*.07,0);
          g.beam(x,y,x+r/10,v,d,.127,.16,0xd8c9b2);
          g.beam(x,y+.23,x+r/10,v+.23,d,.078,.16,ivory);
          if(d>0)B.quad('portland',g.at(x,y,d),g.at(x+r/10,v,d),g.at(x+r/10,v,-d),g.at(x,y,-d),0xb2a58b,.1,.2);
        }
      }
      for(let k=-3;k<=3;k++){
        const t=k/3,x=u+r*t,h=arch(t);
        g.box(x,(h+1.32)/2,0,.115,h-1.32,.33,col);
        if(k===3)continue;
        const w=r/3;
        g.box(x+w/2,3.24,0,.042,3.74,.071,0x242725);
        for(const tier of [3.63,Math.min(h,arch(t+1/3))-.11]){
          for(const side of [-1,1])g.beam(x+w*.5,tier,x+w*(side+1)*.5,tier-.34,-.1,.086,.21,ivory);
        }
      }
      for(const y of [1.58,3.67])g.box(u,y,0,2*r,.135,.41,col);
      g.box(u,.7,0,bay,1.37,1.09,0xf4f1dc,'portland');
      for(const y of [.35,1.39,7.79,8.03,8.87])g.box(u,y,0,bay,.166,1.29,ivory);
      for(let k=-4;k<=4;k++){
        const x=u+k*bay/9;
        g.box(x,7.64,.53,.28,.24,.4,0xc3b59b);
        for(const n of [-1,1])g.beam(x-bay/18,8.46-.38*n,x+bay/18,8.46+.38*n,.51,.07,.08,col);
      }
      for(let m=0;m<17;m++){
        const x=u+bay*(m/17-.48),h=.22+seed(x)*.32;
        g.post(x,.074,.82,.264,h,seed(u*m)<.5?0x526d37:0x324f32,.152,6);
        if(seed(x*21)<.48)g.post(x,h+.06,.93,.058,.08,seed(x)<.6?0xe7b7a5:0xbe2837,.033,6);
      }
    }
    for(let j=0;j<=5;j++){
      const u=dir*(start+j*bay);
      g.box(u,4.54,0,.8,9.02,1.61,0xf7f1df,'portland');
      for(const y of [.49,1.52,7.86,8.4,9.02])g.box(u,y,0,.97,.179,1.78,ivory);
      g.post(u,8.97,0,.476,2.09,ivory,.38,8,'rib');
      for(const y of [10.9,11.23])g.post(u,y,0,.54,.14,0xe5dbc3,.59,8);
      for(let k=0;k<6;k++){
        const r=.405-.064*k;
        g.post(u,11.32+k*.37,0,r,.37,0xb7ab91,r-.068,8);
        g.post(u,11.47+k*.37,0,r+.039,.078,ivory,r+.063,6);
      }
    }
  }
  // Taller central clock turret and lead-covered ogee cap.
  g.box(0,15.92,0,4.22,5.16,4.34,0xd9cdb8,'portland');
  for(const d of [-2.185,2.185]){
    g.panel('rib',-1.88,1.88,13.47,18.53,d,0xcabca2);
    const disk=(r,d,c)=>{
      const v=i=>g.at(Math.sin(i*TAU/40)*r,16.6+Math.cos(i*TAU/40)*r,d);
      for(let i=0;i<40;i++)B.tri('plain',v(i),v(i+1),g.at(0,16.6,d),c);
    };
    disk(.939,d*1.006,0xd6b364);disk(.817,d*1.015,0x3a3932);
    for(let i=0;i<12;i++)g.box(.709*Math.sin(i*TAU/12),16.6+.709*Math.cos(i*TAU/12),d*1.024,.088,.14,.04,0xe5c485);
    g.beam(0,16.63,.2,17.28,d*1.025,.06,.06,0xeac979);
    g.beam(0,16.63,-.37,16.44,d*1.025,.088,.05,0xf2d687);
  }
  for(const [y,r,t,h] of [[18.43,3.03,2.4,.76],[19.19,2.4,1.44,.87],[20.06,1.44,.99,.78],[20.84,.99,.63,1.29]])g.post(0,y,0,r,h,0x595853,t,8);
  g.post(0,22.13,0,.68,2.37,ivory,.45,8,'rib');g.post(0,24.48,0,.49,2.36,ivory,.02);
  for(const x of [-2.02,2.02])for(const d of [-2.07,2.07])g.post(x,13.28,d,.296,6.65,col,.13,6);
}
