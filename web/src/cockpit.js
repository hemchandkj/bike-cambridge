import * as T from 'three';
import {clamp} from './cityData.js';

// The leather, cuffs, bell and bar share an albedo projection. Reconstruct the
// near-field depth from the sweep of the bar and the angle of the forearms.
// Steering happens about the stem, independently from head pitch and roll.
export function cockpit(scene,mats){
  const rig=new T.Group();scene.add(rig);
  const bar=new T.Group();rig.add(bar);
  const surface=new T.PlaneGeometry(1,1,72,36);
  const {position,uv}=surface.attributes;
  function at(x,y){
    const d=(x-.5)*2;
    const wrist=clamp((y-.43)*2,0,1)*Math.pow(Math.abs(d),1.9);
    const z=.60-.09*d*d-.19*wrist;
    return [d*.464*z/.6,(-.128-y*.465-.105*wrist)*z/.60,-z+.58];
  }
  for(let i=0;i<position.count;i++)position.setXYZ(i,...at(uv.getX(i),1-uv.getY(i)));
  surface.computeVertexNormals();
  const skin=new T.MeshBasicMaterial({map:mats.gloves,alphaTest:.46,side:T.DoubleSide,fog:false});
  const hands=new T.Mesh(surface,skin);bar.add(hands);
  const screen=document.createElement('canvas');screen.width=144;screen.height=147;
  const paint=screen.getContext('2d'),display=new T.CanvasTexture(screen);
  display.colorSpace=T.SRGBColorSpace;display.generateMipmaps=false;display.minFilter=T.LinearFilter;
  const displayMat=new T.MeshBasicMaterial({map:display,fog:false});
  const gauge=new T.Mesh(new T.PlaneGeometry(.050,.053),displayMat);
  gauge.position.set(...at(.5,.33));gauge.position.z+=.006;gauge.position.y+=.002;bar.add(gauge);
  const tint=[0xfffdf6,0xffc28d,0x94a1c1,0xaabedb,0xc5d0d6];
  let last='',yaw=0,recoil=0;
  // The near model is specific to the player's eye. Keep it out of mirror passes.
  return (state,camera,dt,first)=>{
    const b=state.bike;
    rig.visible=first&&!state.rear&&!state.sight;
    if(!rig.visible)return;
    const spin=clamp(b.cadence/9,0,1),sway=Math.sin(b.crank)*spin;
    yaw+=(b.steering-yaw)*(1-Math.exp(-dt*12));
    recoil+=((b.braking?.018:0)-recoil)*(1-Math.exp(-dt*11));
    rig.position.copy(camera.position);
    rig.rotation.set(.058+b.grade*.38,-b.yaw,-b.roll*.78+.011*sway,'YXZ');
    const s=clamp(camera.aspect/1.5,.76,1);
    bar.position.set(sway*.005,-.016-recoil-(1-s)*.13,-.58/s);
    bar.rotation.set(.012*Math.sin(b.crank*2)*spin,-yaw*.47,-yaw*.105+.008*sway,'YXZ');
    skin.color.set(tint[state.mode]);
    const speed=Math.round(b.v*3.6),key=[speed,b.gear,Math.round(b.effort*10)].join();
    if(key!==last){
      paint.fillStyle='#0b1419';paint.fillRect(0,0,144,147);paint.textAlign='center';
      paint.font='bold 82px sans-serif';paint.fillStyle='#f4f7ea';paint.fillText(speed,72,85);
      paint.font='bold 23px sans-serif';paint.fillStyle='#aedcd3';paint.fillText('KM/H   '+(b.gear||2),72,117);
      paint.fillStyle='#fcc86f';paint.fillRect(14,130,116*b.effort,6);
      display.needsUpdate=true;last=key;
    }
  };
}
