// The Backs are a sequence of meadows framed by planted walks. The planting
// scheme follows Historic England entries 1000624, 1000617, 1000630, 1000632
// and 1000633, the King's College map and the Cambridge Historic Core Appraisal
// maps for Garret Hostel Lane and Silver Street. Tree heights, intervals and
// individual locations within the planted borders are approximations.
import {project} from './cityData.js';

// Local metres, north is negative z. These are not general scattering areas.
// Each row runs along a particular walk or boundary, including the two curves
// of the lime avenue from the back gate towards King's Bridge.
const avenues=[
  // St John's High Walk and the edges of the Wilderness.
  [-381,-364,-303,-348,8,16],[-382,-375,-300,-357,8,17],
  [-408,-320,-414,-249,7,17],[-403,-307,-401,-250,5,12],
  [-374,-305,-336,-314,4,18],[-336,-248,-313,-322,7,15],
  [-392,-244,-354,-228,4,14],[-397,-391,-371,-410,4,16],
  // Trinity Avenue through the paddocks, interrupted at the river.
  [-340,-161,-235,-153,11,18],[-339,-149,-235,-141,11,17],
  [-195,-150,-161,-148,4,15],[-194,-137,-155,-135,4,15],
  [-368,-58,-346,-139,7,15],[-386,-55,-398,-138,7,14],
  [-342,-177,-318,-251,6,14],
  // Northern edge of Garret Hostel Lane. Leave a clear view across the
  // paddock, with an evergreen boundary to the Fellows' Garden opposite.
  [-350,-46,-239,-51,11,16],[-340,-29,-233,-33,9,14],
  // Clare College's gardens, Clare Hall Piece and the walk to Clare Bridge.
  [-365,-23,-357,32,5,16],[-353,-18,-339,38,5,13],
  [-327,45,-230,33,9,14],[-317,61,-231,50,9,14],
  [-375,54,-349,171,7,14],
  // King's Fellows' Garden. Leave the view over Scholars' Piece open.
  [-397,58,-348,242,13,17],[-370,247,-457,257,7,13],
  [-452,222,-451,95,10,16],[-409,70,-435,72,3,12],
  // The lime walk south of Scholars' Piece. No trees within the meadow.
  [-325,210,-287,201,4,16],[-280,199,-247,182,4,17],
  [-238,179,-220,175,3,15],[-323,224,-282,214,5,16],
  [-277,212,-242,194,4,16],[-231,191,-219,187,2,13],
  // Queens' Grove, the ditches of Queens' Green and Silver Street.
  [-198,210,-169,294,7,14],[-211,222,-186,296,6,13],
  [-319,251,-292,347,8,17],[-283,377,-246,503,10,15],
  [-237,502,-190,468,5,17],[-268,392,-238,445,5,14],
  [-415,345,-442,455,8,16],[-348,373,-310,517,10,13],
  [-154,530,-214,572,5,12],[-15,527,58,562,6,15],
  // Trees on garden edges in the eastern part of the pilot.
  [230,-268,293,-304,5,13],[226,-332,281,-361,5,14],
  [450,-200,487,-202,4,14],[421,-113,442,-169,5,12],
  [407,-72,469,-47,5,13],[426,-390,487,-379,5,14],
  [244,389,266,421,4,11],[120,520,170,553,4,12]
];

// A small number of individual specimens at the water's edge or inside
// enclosed gardens. Ancient lawns and courts are deliberately left open.
const individuals=[
  [-392,-269,19],[-378,-277,14],[-369,-255,16],[-352,-289,17],
  [-344,-265,12],[-360,-329,17],[-302,-399,14],[-346,-389,16],
  [-214,-370,16],[-184,-343,18],[-106,-392,17],[-112,-372,13],
  [-92,-266,15],[-173,-253,17],[-291,-250,13],[-246,-251,14],
  [-354,-66,17],[-355,-119,15],[-230,-60,17],[-243,-65,14],
  [-310,-9,12],[-279,18,16],[-282,-8,9],[-249,12,14],[-226,-8,13],
  [-193,-30,13],[-185,18,12],[-435,191,17],[-421,208,14],
  [-415,106,17],[-421,162,14],[-403,195,16],[-346,180,10],
  [-264,267,16],[-234,279,18],[-238,255,16],[-208,310,14],
  [-150,267,11],[-140,277,10],[-128,307,13],[-115,289,11],
  [-151,368,15],[-173,385,12],[-160,450,13],[-192,452,12],
  [-243,462,16],[-257,456,11],[-87,474,13],[-99,487,16],
  [-390,406,15],[-419,391,16],[-404,484,12],[-370,515,15],
  [170,406,11],[195,391,13],[257,372,12],[216,473,11],[353,313,10],
  [373,-57,12],[426,-140,16],[460,-172,17],[455,-95,13],[290,-353,13],
  [202,-248,13],[295,-391,13],[83,-246,9],[358,-294,11]
];
const willows=[
  [-224,-27,12],[-221,21,11],[-233,-102,14],[-217,184,12],
  [-160,295,11],[-117,-322,10]
];

function inRoof(t,x,z){
  if(x<Math.min(t.ax,t.bx,t.cx)||x>Math.max(t.ax,t.bx,t.cx)||
     z<Math.min(t.az,t.bz,t.cz)||z>Math.max(t.az,t.bz,t.cz))return false;
  const a=(x-t.ax)*(t.bz-t.az)-(z-t.az)*(t.bx-t.ax);
  const b=(x-t.bx)*(t.cz-t.bz)-(z-t.bz)*(t.cx-t.bx);
  const c=(x-t.cx)*(t.az-t.cz)-(z-t.cz)*(t.ax-t.cx);
  return (a<=0&&b<=0&&c<=0)||(a>=0&&b>=0&&c>=0);
}

// The scheme is shared by the river renderer, the streets and collision grid.
export function specimens(city){
  const out=[];
  const heights=[1,.93,1.07,.97,1.12,.89,.99,1.04];
  function add(x,z,h,willow=false){
    // Fail closed on remapped lawns, new roads or overlapping ground layers.
    if(x>=-202&&x<=61&&z>=-66&&z<210)return;
    if(!city.grass(x,z)||city.wet(x,z)||city.wall(x,z,2))return;
    if(city.network.near(x,z).some(s=>project(s,x,z).d<s.width/2+1.15))return;
    if(out.some(t=>(x-t.x)**2+(z-t.z)**2<35))return;
    if(city.floors.roof.some(t=>inRoof(t,x,z)))return;
    out.push({x,z,h,willow});
  }
  for(const [x,z,h] of willows)add(x,z,h,true);
  for(const [x,z,u,v,count,h] of avenues){
    for(let i=0;i<count;i++){
      const t=i/(count-1);
      add(x+(u-x)*t,z+(v-z)*t,h*heights[(i+Math.abs(z))%heights.length]);
    }
  }
  for(const [x,z,h] of individuals)add(x,z,h);
  return out;
}
