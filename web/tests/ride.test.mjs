import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as THREE from 'three';
import {City,decodeTile,sights,rides,dist,bridges,arch,elevation} from '../src/cityData.js';
import {Bike,Trip} from '../src/ride.js';
import {streetLife} from '../src/street.js';

const json=path=>JSON.parse(readFileSync('public/world/'+path+'.json'));
const decoder=runInNewContext(readFileSync('public/draco/draco_decoder.js','utf8')+'\nDracoDecoderModule',{console, setTimeout, clearTimeout});
const draco=await decoder();
const tiles=json('manifest').chunks.map(({file})=>decodeTile(new Uint8Array(readFileSync('public/world/'+file)).buffer,draco));
const city=new City(json('graph'),tiles.flat());
const scene=new THREE.Scene();
streetLife(scene,city,{});
city.connect();
const fresh=()=>({stamps:[],best:{}});
test('all city tiles decode with finite coordinates and valid indices',()=>{
  assert.equal(tiles.length,30);
  for(const {pos,idx} of tiles.flat()){
    assert.equal(idx.length%3,0);assert.ok(pos.every(Number.isFinite));
    assert.ok(idx.every(i=>i>=0&&i<pos.length/3));
  }
  assert.ok(city.walls.length>9000);
});
test('all destination approaches are clear of buildings and street furniture',()=>{
  for(const p of sights){
    assert.ok(!city.wall(p.x,p.z,.5),p.name);
    assert.ok(city.nearest(p.x,p.z,true).d<1,p.name);
  }
});
test('bridge decks start and end flush and peak at the specified height',()=>{
  for(const s of bridges){
    assert.ok(arch(s,0)<1e-6&&arch(s,s.length)<1e-6);
    assert.equal(elevation((s.ax+s.bx)/2,(s.az+s.bz)/2),s.rise);
  }
});
test('pedal, coast, brake and steer from rest',()=>{
  const b=new Bike();
  const run=(n,input)=>{for(let i=0;i<n;i++)b.step(.01,input,city,assert.fail)};
  run(1200,{pedal:true});
  assert.ok(dist(b,sights[0])<6&&b.v>6&&b.v<8);
  const v=b.v;
  run(110,{});assert.ok(b.v<v&&b.v>0);
  run(180,{brake:true});assert.equal(b.v,0);
  const heading=b.yaw;run(38,{left:true});assert.ok(b.yaw<heading);
  run(100,{right:true});assert.ok(b.yaw>heading);
});
test('sprinting consumes limited effort, releasing the pedals restores it',()=>{
  const b=new Bike();
  for(let i=0;i<800;i++)b.step(.01,{pedal:true,sprint:true},city,assert.fail);
  assert.ok(b.v>8&&b.effort<.5);
  const effort=b.effort;
  for(let i=0;i<200;i++)b.step(.01,{brake:true},city,assert.fail);
  assert.ok(b.effort>effort);
});
test('walls and river banks stop a moving bike',()=>{
  const b=new Bike();
  for(const start of [[45.5,143,Math.PI/2],[-216,90,Math.PI/2]]){
    b.set(...start);let hit='';
    for(let i=0;i<900&&!hit;i++)b.step(.01,{pedal:true},city,msg=>hit=msg);
    assert.ok(hit);assert.equal(b.v,0);assert.ok(!city.wall(b.x,b.z,.436));assert.ok(!city.wet(b.x,b.z));
  }
});
for(const [i,ride] of rides.entries())test(ride.name+' has a clear course and records exactly one finish',()=>{
  const b=new Bike(),save=fresh(),trip=new Trip(city,b,save);
  let wins=0;
  trip.start(i);
  const finish=name=>{assert.equal(name,ride.name);wins++};
  trip.tick(3,()=>{},finish);assert.equal(trip.elapsed,0);
  for(const id of ride.stops){
    const target=sights[id];assert.equal(trip.target,target);
    const path=city.route(b,target);
    for(let j=1;j<path.length;j++){
      const p=path[j-1],q=path[j],size=dist(p,q);
      for(let t=0;t<size;t+=.25){
        const x=p.x+(q.x-p.x)*t/size,z=p.z+(q.z-p.z)*t/size;
        assert.ok(!city.wall(x,z,.44),target.name+' near '+x+', '+z);
        if(city.wet(x,z)&&!elevation(x,z)){
          const road=city.nearest(x,z);
          assert.ok(road.d<=road.s.width/2);
        }
      }
    }
    b.set(target.x,target.z,target.yaw);b.v=5;
    trip.tick(.1,()=>{},finish);
  }
  trip.tick(.1,()=>{},finish);
  assert.equal(wins,1);assert.ok(save.best[ride.name]>0);assert.equal(trip.target,null);
  assert.ok(ride.stops.every(id=>save.stamps.includes(id)));
  assert.equal(new Set(save.stamps).size,save.stamps.length);
});

test('all 182 directed landmark routes stay clear of walls and rails',()=>{
  for(const a of sights)for(const b of sights){
    if(a===b)continue;
    const path=city.route(a,b);
    for(let i=1;i<path.length;i++){
      const p=path[i-1],q=path[i],length=dist(p,q);
      for(let t=0;t<length;t+=.25){
        const x=p.x+(q.x-p.x)*t/length,z=p.z+(q.z-p.z)*t/length;
        assert.ok(!city.wall(x,z,.44),a.name+' to '+b.name+' at '+x+', '+z);
      }
    }
  }
});
