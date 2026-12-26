import * as T from 'three';
import {Batch,canvasMap} from './materials.js';
import {arch,seed} from './cityData.js';

// All railings, reveals and the road follow the same centreline used by Bike.
export function bridge(B,s){
  const w=s.width/2,L=s.length,angle=Math.atan2(s.uz,s.ux);
  const metal=s.kind==='steel',wood=s.kind==='wood',covered=s.kind==='covered';
  const n=metal?48:wood?60:covered?40:32;
  const point=(i,y,b)=>{
    const t=i*L/n;
    return [s.ax+t*s.ux-s.uz*b,.105+arch(s,t)+y,s.az+t*s.uz+s.ux*b];
  };
  const bronze=0x354440,sand=s.az<0?0xbcb199:0xbdaf91;
  const beam=(i,j,a,b,d,t,width,col)=>{
    const p=(k,y,r)=>point(k,y,d+r*width/2);
    for(const side of [-1,1])
      B.quad('plain',p(i,a,side),p(j,b,side),p(j,b+t,side),p(i,a+t,side),col);
    B.quad('plain',p(i,a+t,-1),p(j,b+t,-1),p(j,b+t,1),p(i,a+t,1),col);
  };
  const pillar=(i,y,k,h,d,col,depth=d)=>B.box(...point(i,y+h/2,k),d,h,depth,col,angle);
  for(let i=0;i<n;i++){
    B.quad(wood?'plain':metal?'path':'setts',point(i,0,-w),point(i+1,0,-w),point(i+1,0,w),point(i,0,w),
      wood?(i%2?0x845635:0x986947):metal?0xbec5c8:0xc5bba9,L/n/6,w/3,i*L/n/6);
    if(wood||metal&&i%2===0)B.quad('plain',point(i,.002,-w),point(i+.022,.002,-w),point(i+.022,.002,w),point(i,.002,w),wood?0x513925:0x626c71);
    for(const sign of [-1,1]){
      const d=sign*w;
      const edge=(lo,hi,thick,color)=>beam(i,i+1,lo,lo,d,hi-lo,thick,color);
      if(metal){
        edge(-.27,.075,.19,0x999586);
        edge(-.25,-.14,.21,0x676356);
        edge(.08,.127,.052,bronze);edge(1.105,1.176,.081,bronze);
        edge(1.176,1.192,.067,0x918567);
        for(let j=0;j<5;j++)pillar(i+j*.2,.065,d,1.052,j?.026:.042,j?bronze:0x5b655f,j?.037:.066);
      }else if(wood){
        edge(-.185,.07,.18,0x563824);edge(1.035,1.135,.12,0x855738);
        if(i%5===0){
          pillar(i,-.68,d,1.74,.113,0x764828);
          if(i+10<=n)for(const y of [-.59,.56])beam(i,i+10,y,-y,d+sign*.078,.12,.114,0x8a5830);
          if(i+5<=n)beam(i,i+5,.06,.94,d,.093,.1,0x59351c);
          for(const y of [-.09,.51,.89])pillar(i,y,d+sign*.136,.058,.062,0x332d26,.028);
        }
      }else{
        edge(-.32,.22,.34,sand);edge(.19,.265,.395,0xd9cbb1);
        edge(.974,1.07,.29,sand);edge(1.067,1.177,.4,0xd5c6a8);
        if(i%5===0||i===n-1){
          pillar(i,.18,d,1.05,.48,sand);pillar(i,1.19,d,.105,.56,0xd6c7ad);
          if(!covered&&s.az>0&&s.az<100)B.post(...point(i,1.29,d),.19,.32,0xbeb39a,.13);
        }
        if(!covered&&w>3)edge(.24,1,.25,0x9d927b);
        else for(let j=0;j<3;j++){
          const k=i+(j+.45)/3;
          B.post(...point(k,.26,d),.103,.31,sand,.062,5);
          B.post(...point(k,.57,d),.062,.42,sand,.11,5);
        }
        if(covered){
          edge(3.64,4.29,.41,sand);edge(4.135,4.25,.55,0xe1d5be);
          if(i%4===0){
            pillar(i,.12,d,3.97,.35,sand);
            pillar(i,2.7,d,.14,.46,0xe1d4bc);
            B.post(...point(i,4.19,d),.21,.91,sand,.025,5);
            for(let a=0;a<2;a++){
              const k=i+2*a;
              pillar(k,1.12,d,1.91,.112,sand);
              beam(k,k+1,2.86,3.52,d,.29,.22,sand);
              beam(k+1,k+2,3.52,2.86,d,.29,.22,sand);
              pillar(k,3.23,d,.47,.99,sand,.13);
            }
          }
          B.quad('roof',point(i,4.18,d),point(i+1,4.18,d),point(i+1,4.82,0),point(i,4.82,0));
        }
      }
    }
    if(!wood)B.quad('plain',point(i,-.27,-w),point(i+1,-.27,-w),point(i+1,-.27,w),point(i,-.27,w),0x5c594e);
  }
  if(metal)for(const j of [-1,1]){
    const a=j<0?0:n;
    // Expansion strip and an inspection cover set into the asphalt approach.
    const strip=(i,w,l,k,h,col)=>B.box(...point(i,h,k),l,.009,w,col,angle);
    strip(a,2*w,.132,0,.004,0xb6bcb8);
    strip(a,2*w,.026,0,.009,0x485355);
    const d=a+j*4.85;
    strip(d,.65,.39,j*.42,-.008,0x555859);
    for(let g=-3;g<=3;g++)strip(d+.052*g,.58,.021,j*.42,-.004,0x7c8183);
  }
  if(metal)for(const k of [-w,w])for(const j of [-1,1]){
    const a=j<0?0:n;
    for(let i=0;i<4;i++){
      const v=a+2*i*j;
      pillar(v,0,k,1.15,.083,0x2a3233);
      pillar(v,1.07,k,.054,.116,0x625c4b);
      for(const h of [.48,1.015])beam(v,v+2*j,h,h,k,.04,.045,0x222e2a);
    }
    pillar(a+j*8,.01,k,1.1,.087,0x282c29);
  }
}

// Sample the boundary of the mapped channel, excluding internal triangle seams.
function margins(city,mats,scene){
  const B=new Batch(62),rand=seed(930);
  for(const {ax,az,bx,bz,cx,cz} of city.floors.water_cam){
    for(const [x,z,u,v] of [[ax,az,bx,bz],[bx,bz,cx,cz],[cx,cz,ax,az]]){
      const dx=u-x,dz=v-z,l=Math.hypot(dx,dz);
      if(l<.25)continue;
      const mid=(sign)=>city.wet((u+x)/2+sign*.16*dz/l,(v+z)/2-sign*.16*dx/l);
      const a=mid(1)?1:-1;
      if(mid(-a)||!mid(a))continue;
      const p=(t,y,off)=>[x+t*dx+a*off*dz/l,y,z+t*dz-a*off*dx/l];
      const hard=!city.grass(x-a*dz/l,z+a*dx/l);
      if(hard){
        B.quad('stone',p(0,.032,.11),p(1,.032,.11),p(1,.265,.11),p(0,.265,.11),0x887c66,l/3,.12);
        B.quad('stone',p(0,.265,.11),p(1,.265,.11),p(1,.19,-.22),p(0,.19,-.22),0xc2b9a4,l/3,.15);
      }else{
        B.quad('grass',p(0,.012,.3),p(1,.012,.3),p(1,.13,-.14),p(0,.13,-.14),0x6a7032,l/3,.3);
        for(let i=0;i<l*3;i++){
          const q=rand();
          B.tri('plain',p(q,.05,.09),p(q+.16/l,.055,.09),p(q+.15/l,.12+rand()*.33,rand()*.3),rand()>.4?0x67662b:0x797c38);
        }
      }
    }
  }
  // Drooping willow fronds around the open western riverbank.
  const leaf=canvasMap(512,c=>{
    for(let i=0;i<78;i++){
      const x=rand()*480+16,y=rand()*116,h=110+rand()*(390-y);
      const phase=rand()*6.28;
      const stem=t=>x+14*Math.sin(phase+t*.009)+4*Math.sin(t*.027);
      c.strokeStyle='#625c31';c.lineWidth=1.65;c.beginPath();c.moveTo(stem(0),y);
      for(let t=8;t<h;t+=8)c.lineTo(stem(t),t+y);
      c.stroke();
      for(let t=0;t<h;t+=3.6){
        c.fillStyle=['#4f601f','#79862a','#9ba544','#bdba62','#617336'][Math.floor(rand()*5)];
        c.beginPath();c.ellipse(stem(t)+rand()*5-3,y+t,1.7,6+rand()*9,rand()*1.25-.625,0,Math.PI*2);c.fill();
      }
    }
  });
  const willow=new T.MeshLambertMaterial({map:leaf,alphaTest:.45,vertexColors:true,side:T.DoubleSide});
  for(const [x,z,h] of [[-222,-23,11],[-219,1,13],[-217,19,11],[-233,-102,14],[-214,77,12],[-211,131,13],[-205,185,11],[-158,298,10],[-111,-326,8]]){
    if(city.wall(x,z,.6)||city.nearest(x,z).d<1.85)continue;
    B.post(x,.03,z,.51,h*.8,0x574537,.096);
    B.shadow(x,.095,z,6);
    for(let i=0;i<26;i++){
      const a=i*2.4,r=(.22+rand()*.33)*h,t=h-r*.65+rand()*2,dx=r*Math.cos(a),dz=r*Math.sin(a);
      const q=(offset,y,d)=>[x+d*dx+offset*Math.sin(a),y,z+d*dz-offset*Math.cos(a)];
      B.quad('plain',q(-.15,2,0),q(.15,2,0),q(.068,t,.92),q(-.052,t,.92),0x544734);
      for(const d of [.8,1]){
        const b=Math.max(.16,t-rand()*4-h*.54);
        B.quad('willow',q(-1.92,b,d+.28),q(1.92,b,d+.28),q(1.92,t,d),q(-1.92,t,d),i%3===0?0xe5c679:0xe4e19b);
      }
    }
  }
  B.emit(scene,{...mats,willow});
}

function punt(scene,mats,i){
  const boat=new T.Group(),C=new Batch(25);
  const plank=0x854f29,dark=0x36271e,buff=0xc79256;
  C.box(0,.022,0,1.18,.14,6.9,dark);
  for(const k of [-1,1]){
    C.box(k*.58,.192,0,.063,.33,6.9,plank);
    C.box(k*.58,.356,0,.098,.036,6.94,buff);
    C.box(0,.21,k*3.43,1.14,.29,.062,plank);
    for(const t of [-.24,.24])C.box(k*.58+t*.04,.147+t*.54,0,.081,.03,6.9,dark);
  }
  for(let j=-3;j<=3;j++)C.box(j*.15,.103,0,.143,.041,6.7,plank);
  C.box(0,.36,2.83,1.2,.07,1.21,buff);
  for(let j=0;j<3;j++){
    const z=j*1.42-2;
    C.box(0,.197,z,1.08,.123,.57,0x712b29);
    C.box(0,.42,z+.273,1.09,.54,.09,plank);
    C.box(0,.674,z+.273,1.12,.052,.112,buff);
    if(j!==1){
      const x=(j-1)*.235;
      C.post(x,.225,z,.176,.55,[0xb55326,0x40596b,0xc4b184][(i+j)%3],.191);
      C.post(x,.745,z,.102,.235,0xd49c75,.109);
      C.post(x,.86,z,.119,.14,0x47332a,.086);
    }
  }
  for(const k of [-1,1])C.post(.08+.138*k,.4,2.83+k*.15,.072,.81,0x2d383e,.1);
  C.post(.08,1.18,2.83,.173,.587,0xe7dfc4,.226);
  C.post(.08,1.768,2.83,.117,.282,0xc59169,.114);
  C.post(.08,1.982,2.83,.249,.031,0xdfbf7b);
  C.post(.08,2.01,2.83,.134,.107,0xe4c277);
  C.post(.08,2.013,2.83,.14,.042,0x24343b);
  C.emit(boat,mats);
  const pole=new T.Mesh(new T.CylinderGeometry(.021,.026,4.88,7),new T.MeshLambertMaterial({color:0x9d8561}));
  boat.add(pole);
  const arms=[-1,1].map(k=>{
    const arm=new T.Mesh(new T.CylinderGeometry(.058,.051,1,6),new T.MeshLambertMaterial({color:0xd1a37e}));
    boat.add(arm);return arm;
  });
  scene.add(boat);
  const up=new T.Vector3(0,1,0),a=new T.Vector3(),b=new T.Vector3(),axis=new T.Vector3();
  return (x,z,yaw,t)=>{
    boat.position.set(x,.045+.013*Math.sin(t*1.7),z);boat.rotation.set(0,yaw,.012*Math.sin(t),'YXZ');
    const phase=.92*t;
    pole.rotation.x=.51*Math.sin(phase);
    pole.position.set(.58,1.31+.35*Math.cos(phase),2.73);
    axis.copy(up).applyQuaternion(pole.quaternion);
    arms.forEach((arm,j)=>{
      a.set(j?.28:-.088,1.67,2.81);
      b.copy(pole.position).addScaledVector(axis,j?.08:.54);
      arm.position.lerpVectors(a,b,.5);arm.scale.y=a.distanceTo(b);
      arm.quaternion.setFromUnitVectors(up,b.sub(a).normalize());
    });
  };
}

// Low resolution planar reflection. Its previous view projection is retained
// between refreshes, so camera movement need not trigger another scene pass.
function mirror(scene,mats,renderer,wakes){
  if(renderer.software){
    mats.water.map=canvasMap(512,(c,n)=>{
      const rand=seed(135);
      c.fillStyle='#3b544b';c.fillRect(0,0,n,n);
      for(let i=0;i<48000;i++){
        const x=rand()*n,y=rand()*n;
        c.fillStyle=rand()>.6?'#c5daeb38':'#19210748';
        c.fillRect(x,y,1+rand()*12,rand()*2);
      }
    });
    mats.water.map.userData.water=true;
    return ()=>{};
  }
  const rt=new T.WebGLRenderTarget(448,280);
  const mirrorCam=new T.PerspectiveCamera(),pv=new T.Matrix4(),target=new T.Vector3();
  const u={reflection:{value:rt.texture},refVP:{value:pv},t:{value:0},fogTint:{value:scene.fog.color},gain:{value:1},boats:{value:wakes}};
  const water=new T.ShaderMaterial({
    uniforms:u,side:T.DoubleSide,
    vertexShader:`
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 world;
      uniform float t,gain;
      uniform vec3 fogTint;
      uniform vec4 boats[9];
      uniform mat4 refVP;
      uniform sampler2D reflection;
      void main(){
        vec4 ref=refVP*vec4(world,1.);
        vec2 uv=ref.xy/max(.01,ref.w)*.5+.5;
        vec3 ray=cameraPosition-world;
        float d=length(ray);
        vec2 p=world.xz;
        float f=sin(dot(p,vec2(1.2,11.))+2.4*t+sin(3.*p.x-.4*t));
        float g=sin(dot(p,vec2(-4.2,28.))+4.*t+1.5*f);
        float l=sin(55.*p.y+12.*p.x+g-2.*t);
        float wake=0.;
        for(int i=0;i<9;i++){
          vec4 boat=boats[i];
          vec2 delta=p-boat.xy;
          if(dot(delta,delta)>140.)continue;
          float x=dot(delta,vec2(boat.w,-boat.z)),z=dot(delta,boat.zw);
          float wide=.54+.20*(z+2.5);
          wake+=sin(28.*(abs(x)-wide)+t*1.2)*exp(-2.*abs(abs(x)-wide))*smoothstep(-3.5,-2.,z)*(1.-smoothstep(2.,10.,z));
        }
        vec2 jitter=vec2(g+.7*l,f+g+.42*l+1.2*wake)*vec2(.002,.009);
        vec3 reflected=texture2D(reflection,clamp(uv+jitter,.001,.999)).rgb;
        float fresnel=pow(1.-clamp(ray.y/d,0.,1.),4.);
        vec3 deep=vec3(.035,.068,.048)*gain*(1.+.13*g+.12*f);
        vec3 col=mix(deep,reflected*vec3(.75,.81,.76),.31+.55*fresnel);
        col+=gain*(.06*abs(wake)+.15*smoothstep(2.72,3.,f+g+l));
        gl_FragColor=vec4(mix(col,fogTint,smoothstep(70.,270.,d)),1.);
        #include <colorspace_fragment>
      }`
  });
  const hide=[],surface=[];
  scene.traverse(o=>{
    if(!o.isMesh)return;
    if(o.material===mats.water){o.material=water;surface.push(o);hide.push(o);return}
    const geo=o.geometry;
    if(!geo.boundingSphere)geo.computeBoundingSphere();
    if(geo.boundingSphere.radius>1000||[mats.path,mats.dark,mats.grass,mats.road,mats.setts].includes(o.material))hide.push(o);
  });
  let last=-1,previous=-1;
  const frustum=new T.Frustum(),matrix=new T.Matrix4();
  return (bike,camera,mode,time)=>{
    u.t.value=time;u.gain.value=mode===2||mode===3?.33:mode===4?.73:1;
    if(time-last<.13&&mode===previous)return;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    if(!surface.some(o=>o.geometry.boundingSphere.distanceToPoint(camera.position)<70&&frustum.intersectsObject(o)))return;
    last=time;previous=mode;
    mirrorCam.copy(camera,false);mirrorCam.fov=Math.min(140,camera.fov+13);
    mirrorCam.updateProjectionMatrix();
    mirrorCam.position.y=.078-camera.position.y;
    camera.getWorldDirection(target);target.y*=-1;
    mirrorCam.up.set(0,1,0).applyQuaternion(camera.quaternion);
    mirrorCam.up.y*=-1;
    mirrorCam.lookAt(target.add(mirrorCam.position));mirrorCam.updateMatrixWorld();
    pv.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
    const visible=hide.filter(o=>o.visible);
    for(const o of visible)o.visible=false;
    const old=renderer.getRenderTarget();
    try{renderer.setRenderTarget(rt);renderer.render(scene,mirrorCam)}
    finally{renderer.setRenderTarget(old);for(const o of visible)o.visible=true}
  };
}

export function river(scene,city,mats,renderer){
  margins(city,mats,scene);
  // Centre points and tangents of open reaches, away from the low arches.
  const reaches=[[-214,-101,.096,18],[-206,-22,.116,13],[-199,8,.105,13],[-203,76,.134,21],
    [-191,111,.095,18],[-195,143,.108,13],[-170,234,.34,26],[-143,304,.48,16],[-95,-323,-.16,6]];
  const wakes=reaches.map(()=>new T.Vector4());
  const craft=reaches.map((_,i)=>punt(scene,mats,i));
  const refresh=mirror(scene,mats,renderer,wakes);
  return (bike,camera,mode,time)=>{
    reaches.forEach(([x,z,a,r],i)=>{
      const phase=time*1.1/r+i*5.5,travel=r*Math.sin(phase);
      const yaw=a+Math.atan2(1.15*Math.sin(phase),-r*Math.cos(phase));
      const px=x+travel*Math.sin(a)+1.15*Math.cos(phase),pz=z+travel*Math.cos(a);
      wakes[i].set(px,pz,Math.sin(yaw),Math.cos(yaw));
      craft[i](px,pz,yaw,time+i*3);
    });
    refresh(bike,camera,mode,time);
  };
}
