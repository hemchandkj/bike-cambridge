// The notebook exports non-interleaved, Draco-only triangle meshes in local metres.
// Decode just positions and indices. Keep the same coordinates for art, routes and collisions.
export function decodeTile(buffer, D) {
  const view = new DataView(buffer);
  const n = view.getUint32(12, true);
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)));
  return doc.meshes.map(({name,primitives}) => {
    const ext = primitives[0].extensions.KHR_draco_mesh_compression;
    const part = doc.bufferViews[ext.bufferView];
    const bytes = new Int8Array(buffer,28+n+(part.byteOffset||0),part.byteLength);
    const decoder = new D.Decoder(), mesh = new D.Mesh(), src = new D.DecoderBuffer();
    const points = new D.DracoFloat32Array(), face = new D.DracoInt32Array();
    try {
      src.Init(bytes, bytes.length);
      const status = decoder.DecodeBufferToMesh(src,mesh);
      if (!status.ok()) throw Error(status.error_msg());
      decoder.GetAttributeFloatForAllPoints(mesh,decoder.GetAttributeByUniqueId(mesh,ext.attributes.POSITION),points);
      const pos = Array.from({length:points.size()},(_,i)=>points.GetValue(i));
      const idx = [];
      for(let i=0; i<mesh.num_faces(); i++){
        decoder.GetFaceFromMesh(mesh,i,face);
        idx.push(face.GetValue(0),face.GetValue(1),face.GetValue(2));
      }
      return {name,pos,idx};
    } finally {
      for (const v of [face, points, src, mesh, decoder]) D.destroy(v);
    }
  });
}

// Local British National Grid metres. At Cambridge the grid is rotated
// 1.67 degrees relative to true north. Align the square with the source
// latitude/longitude box so the four corners are inside the surveyed map.
export const pilot=Object.freeze({x:28,z:65,half:500,angle:-.0292});
const cs=Math.cos(pilot.angle),sn=Math.sin(pilot.angle);
export function inPilot(x,z){
  const dx=x-pilot.x,dz=z-pilot.z;
  return Math.max(Math.abs(cs*dx+sn*dz),Math.abs(cs*dz-sn*dx))<=pilot.half+1e-8;
}
export function fromMap(x,z){
  return {x:pilot.x+cs*x-sn*z,z:pilot.z+sn*x+cs*z};
}
export const TAU = Math.PI * 2;
export const clamp = (n, a, b) => Math.max(a, Math.min(n,b));
export const turn = a => Math.atan2(Math.sin(a), Math.cos(a));
export const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export function seed(s) {
  return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
}

// Pins indicate the approach a rider can reach (often on the other side of a wall).
// yaw 0 = north, positive to the east. All dimensions are metres.
export const sights = [
  ["King’s College Chapel",51,54,.125,"Look west for the great east window and four slender corner towers."],
  ["Great St Mary’s",57,-4,-.08,"The university church faces the Senate House across the street."],
  ["Trinity Great Gate",74,-187,-.3,"Find the red-brick gateway on the west side of Trinity Street."],
  ["St John’s College",58,-266,-.04,"The route bends north here towards the Round Church."],
  ["The Round Church",94,-350,-.68,"Look for the circular nave at the meeting of the two streets."],
  ["Market Square",137,19,1.5,"Weave past the market stalls, then head west for the university church."],
  ["Corpus Clock",45,167,-.01,"Find the golden dial on the corner of Bene’t Street and Trumpington Street."],
  ["Mathematical Bridge",-95,377,-2.29,"Look north from Silver Street towards the timber crossing at Queens’."],
  ["King’s College Bridge",-193,175,1.76,"A view along the Cam and back towards the chapel."],
  ["Clare Bridge",-203,39,1.69,"Stone balustrades frame the crossing between the gardens."],
  ["Garret Hostel Bridge",-210,-55,.982,"Climb the little hump in the middle of the Backs."],
  ["The Backs",-356,-38,1.59,"Follow the avenue east, over the Cam towards Trinity Lane."],
  ["Bridge of Sighs",-101,-303.2,1.8,"Look north from Wren Bridge for the covered crossing at St John’s."],
  ["Senate House",56.35,6,.023,"Look northwest over the iron railings for the pale stone columns of Senate House. Great St Mary’s is across the road."],
  ["Gibbs Building",8.42,107.18,-1.705,"Look across the fountain and striped lawn to the white stone of Gibbs. The chapel is on your right."],
  ["King’s Front Court",-59.45,107.1,.126,"Look north to the chapel, or follow the west path towards the river."],
].map(([name,x,z,yaw,note],id)=>({name,x,z,yaw,note,id}));

// Absolute camera yaw and upward tilt on arrival. The bike itself stays
// aligned to the street so it is safe to pedal out of the view.
export const approaches={0:[50.3,62,.123],2:[79.25,-183,-.29],3:[61.7,-254,-.16]};
export const views=[
  [-1.76,.385],[1.31,.19],[-1.15,.64],[-1.02,.665],[.97,.24],[-.03,.04],
  [2.11,.128],[-.82,.055],[.54,.04],[1.01,.075],[1.22,.025],[1.58,.07],[.19,.035],[-.72,.218],[-1.705,.131],[.55,.288],
];

export const rides=[
  {name:'College sprint',start:[44.6,145,.031],stops:[0,1,2,3,4]},
  {name:'Over the Cam',start:[-355,-38,1.59],stops:[10,2,1,6,7]},
  {name:'Christmas post',start:[44.6,145,.031],stops:[0,5,4,2,10,11],winter:true},
];

export function line(ax,az,bx,bz) {
  const length=Math.hypot(bx-ax,bz-az)||1e-6;
  return {ax,az,bx,bz,length,ux:(bx-ax)/length,uz:(bz-az)/length};
}
export function project(s,x,z) {
  const t=clamp((x-s.ax)*s.ux+(z-s.az)*s.uz,0,s.length);
  const px=s.ax+s.ux*t,pz=s.az+s.uz*t;
  return {x:px,z:pz,t,d:Math.hypot(x-px,z-pz),s};
}

export const bridges=[
  [-224,-45.8,-190,-68.7,3.6,1.65,'steel'],
  [-221,41.4,-184,36.9,4,.65,'stone'],
  [-209,177.74,-177,171.48,4.6,.83,'stone'],
  [-139,357.2,-110,338.5,2.7,1.1,'wood'],
  [-116,-348.8,-84,-341,3.5,.7,'covered'],
  [-76,360,-116,395,8,.32,'stone'],
  [-11,-470,-44,-504,8,.38,'stone'],
  [-112,-305.82,-86,-299.62,4,.62,'stone'],
  [-231,-146.14,-200,-144.04,4.5,.7,'stone']
].map(([x,z,a,b,width,rise,kind])=>({...line(x,z,a,b),width,rise,kind}));
export const arch=(s,t)=>s.rise*Math.sin(Math.PI*clamp(t/s.length,0,1))**2;
export function elevation(x,z) {
  for(const b of bridges){
    if(Math.abs(x-b.ax)>60||Math.abs(z-b.az)>60)continue;
    const p=project(b,x,z);
    if(p.d<=b.width*.5+.15)return arch(b,p.t);
  }
  return 0;
}

class Grid {
  cells=new Map();
  add(s,margin=0) {
    const x1=Math.floor((Math.min(s.ax,s.bx)-margin)/24),x2=Math.floor((Math.max(s.ax,s.bx)+margin)/24);
    const z1=Math.floor((Math.min(s.az,s.bz)-margin)/24),z2=Math.floor((Math.max(s.az,s.bz)+margin)/24);
    for(let x=x1;x<=x2;x++) for(let z=z1;z<=z2;z++){
      const k=x*1000+z;
      if(!this.cells.has(k))this.cells.set(k,[]);
      this.cells.get(k).push(s);
    }
  }
  near(x,z){return this.cells.get(Math.floor(x/24)*1000+Math.floor(z/24))||[]}
}

function inside(t,x,z){
  const u=(x-t.ax)*(t.bz-t.az)-(z-t.az)*(t.bx-t.ax);
  const v=(x-t.bx)*(t.cz-t.bz)-(z-t.bz)*(t.cx-t.bx);
  const w=(x-t.cx)*(t.az-t.cz)-(z-t.cz)*(t.ax-t.cx);
  return (u>=0&&v>=0&&w>=0)||(u<=0&&v<=0&&w<=0);
}

// The gate, screen and classical blocks have hand-built replacements.
// Keep the real building outlines for collision and cartography.
export function customBlock(x,z,h){
  if(h>17.3&&h<17.5&&z>80&&z<156&&x>-82&&x< -55)return 'gibbs';
  if(h>10.45&&h<10.55&&x>7&&x<45&&z> -36&&z< -17)return 'senate';
  if(h>9.8&&h<9.96&&x>12&&x<29&&z>60&&z<149)return 'screen';
  if(h>3.89&&h<4.03&&x> -262&&x< -239&&z> -73&&z< -56)return 'paddock';
}
// Market canopies were classified as blocks of flats by the pilot bake.
function market(x,z,h){return x>122&&x<165&&z>-46&&z<15.5&&Math.abs(h-9.5)<.1}

export class City {
  walls=[]; floors={}; roads=[]; nodes=new Map();
  solid=new Grid(); water=new Grid(); lawn=new Grid(); network=new Grid();
  constructor(graph,tiles){
    const seen=new Set();
    for(const edge of graph.edges){
      const pts=edge.points;
      for(let j=1;j<pts.length;j++){
        const a=pts[j-1], b=pts[j], key=[a.join(),b.join()].sort().join('|');
        if(seen.has(key)||a.join()===b.join())continue;
        seen.add(key);
        const path=edge.surface==='footway';
        const main=/^(King's Parade|Trinity Street|St John's Street|Senate House Hill|Market Hill|Bridge Street)$/.test(edge.name)&&edge.width>=4;
        const paved=main||edge.surface==='road_asphalt';
        const width=main?Math.max(edge.width,5.35):edge.width;
        const s={...line(...a,...b),name:edge.name.replaceAll("'","’"),width,paved,
          type:main&&!edge.name.includes("Parade")&&!edge.name.includes("Bridge")?'setts':path?'path':edge.surface==='cycleway'?'cycleway':'tarmac'};
        this.roads.push(s);this.network.add(s,20);
        const node=([x,z])=>{
          const k=x+','+z;
          if(!this.nodes.has(k))this.nodes.set(k,{x,z,links:[]});
          return this.nodes.get(k);
        };
        s.a=node(a);s.b=node(b);
        const cost=s.length*(paved||s.type==='cycleway'?1:edge.name?1.18:1.9);
        s.cost=cost;
      }
    }
    for(const {name,pos,idx} of tiles){
      const building=name.startsWith('building');
      const floor=building?'roof':name;
      const tris=this.floors[floor]??=[];
      for(let i=0;i<idx.length;i+=3){
        const p=[idx[i]*3,idx[i+1]*3,idx[i+2]*3];
        const ys=p.map(j=>pos[j+1]),low=Math.min(...ys),h=Math.max(...ys);
        if(h-low<.009){
          if(h<.007)continue;
          const [a,b,c]=p;
          const t={ax:pos[a],az:pos[a+2],bx:pos[b],bz:pos[b+2],cx:pos[c],cz:pos[c+2],h};
          // Remove the small extrusions in the chapel forecourt. These
          // survey objects are not rooms with full-height brick walls.
          if(building && ((h>40 && t.ax<25 && t.az>38 && t.az<83)||market(t.ax,t.az,h)))continue;
          if(building && t.ax>26 && t.ax<42 && t.az>48 && t.az<82 && h<10)continue;
          if(building&&customBlock((t.ax+t.bx+t.cx)/3,(t.az+t.bz+t.cz)/3,h)==='paddock')continue;
          tris.push(t);
          if(floor==='water_cam'||floor==='park_grass'){
            (floor==='water_cam'?this.water:this.lawn).add({ax:Math.min(t.ax,t.bx,t.cx),az:Math.min(t.az,t.bz,t.cz),
              bx:Math.max(t.ax,t.bx,t.cx),bz:Math.max(t.az,t.bz,t.cz),t});
          }
        } else if(building&&h>1.2){
          // Only the bottom edge of each vertical quad defines a facade.
          const k=ys.indexOf(h);
          if(ys[(k+1)%3]!==low||ys[(k+2)%3]!==low)continue;
          const a=p[(k+1)%3],b=p[(k+2)%3];
          const s={...line(pos[a],pos[a+2],pos[b],pos[b+2]),h,low,kind:name.slice(9)};
          if(market(s.ax,s.az,h))continue;
          if(s.length<.05 || (s.ax>26 && s.ax<42 && s.az>48 && s.az<82 && h<10))continue;
          s.model=customBlock((s.ax+s.bx)/2,(s.az+s.bz)/2,h);
          if(s.model==='paddock')continue;
          this.walls.push(s);
          if(s.model==='screen'&&s.az>90&&s.bz>90&&s.az<120&&s.bz<120)continue;
          if(low<1.7)this.solid.add(s,6);
        }
      }
    }
    // Two solid halves of the gatehouse flank a 4 m vaulted passage.
    const pt=(u,d)=>[19.57-.141*u+.99*d,105.74-.99*u-.141*d];
    for(const side of [-1,1]){
      for(const u of [2.02*side,11.8*side])this.solid.add(line(...pt(u,-4.68),...pt(u,4.68)),2);
      for(const d of [-4.68,4.68])this.solid.add(line(...pt(2.02*side,d),...pt(11.8*side,d)),2);
    }
    this.block(-22.36,111.43,4.25);
    for(const b of bridges)for(const sign of [-1,1]){
      const x=b.uz*sign*b.width*.49,z=-b.ux*sign*b.width*.49;
      this.solid.add(line(b.ax+x,b.az+z,b.bx+x,b.bz+z),1);
    }
  }
  // Finalise navigation after placing street furniture. Some paths in the
  // source data cross solid archways or fences. Exclude those edges from A*.
  connect(){
    for(const n of this.nodes.values()){n.links.length=0;n.connected=false}
    for(const s of this.roads){
      s.closed=!inPilot(s.ax,s.az)||!inPilot(s.bx,s.bz);
      const steps=Math.ceil(s.length/.34);
      for(let i=0;i<=steps;i++){
        const t=s.length*i/steps;
        if(this.wall(s.ax+t*s.ux,s.az+t*s.uz,.49)){s.closed=true;break}
      }
      if(!s.closed){
        s.a.links.push([s.b,s.cost]);s.b.links.push([s.a,s.cost]);
      }
    }
    const queue=[this.nearest(45,120).s.a];queue[0].connected=true;
    for(const n of queue)for(const [m] of n.links)if(!m.connected){m.connected=true;queue.push(m)}
  }
  nearest(x,z,connected=false){
    let best;
    const test=s=>{
      if(connected&&(s.closed||!s.a.connected))return;
      const p=project(s,x,z);
      p.score=p.d-(s.paved&&p.d<s.width*.5?1.35:0)-(s.name && p.d<1 ? .25 : 0);
      if(!best||p.score<best.score)best=p;
    };
    for(const s of this.network.near(x,z))test(s);
    if(!best||best.d>20)for(const s of this.roads)test(s);
    return best;
  }
  wet(x,z){return this.water.near(x,z).some(o=>inside(o.t,x,z))}
  grass(x,z){return this.lawn.near(x,z).some(o=>inside(o.t,x,z))}
  block(x,z,r=.18){
    const s={...line(x,z,x,z),r};this.solid.add(s,r+1);
  }
  wall(x,z,r=.48) {
    for(const s of this.solid.near(x,z)){
      const dx=x-s.ax,dz=z-s.az,t=clamp(dx*s.ux+dz*s.uz,0,s.length);
      if((dx-t*s.ux)**2+(dz-t*s.uz)**2<(r+(s.r||0))**2)return true;
    }
    return false;
  }
  // Parameterise the route from projections on edges, including destinations mid-edge.
  route(from,to){
    const p=this.nearest(from.x,from.z,true),q=this.nearest(to.x,to.z,true);
    if(p.s===q.s)return [from,p,q,to].map(({x,z})=>({x,z}));
    const open=new Set([p.s.a,p.s.b]),via=new Map(),cost=new Map([[p.s.a,p.t],[p.s.b,p.s.length-p.t]]);
    let end=null,limit=Infinity;
    while(open.size){
      let n,score=Infinity;
      for(const a of open){const d=cost.get(a)+dist(a,q); if(d<score){n=a;score=d}}
      if(score>=limit)break;
      open.delete(n);
      if(n===q.s.a||n===q.s.b){end=n;limit=score;continue}
      for(const [m,d] of n.links){
        const v=cost.get(n)+d;
        if(v<(cost.get(m)??Infinity)){via.set(m,n);cost.set(m,v);open.add(m)}
      }
    }
    const path=[to,q];
    for(let n=end;n;n=via.get(n))path.push(n);
    return path.concat([p,from]).reverse().map(({x,z})=>({x,z}));
  }
}
