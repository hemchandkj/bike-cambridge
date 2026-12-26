// Produce one portable HTML. Every module is mapped by name to a local blob URL,
// so opening the build from disk never needs a server or an external CDN.
import {readFileSync,mkdirSync,writeFileSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const read=path=>readFileSync(path,'utf8');
const modules={};
for(const name of readdirSync('src').filter(f=>f.endsWith('.js'))){
  modules['bike/'+name]=read('src/'+name).replaceAll("from './","from 'bike/");
}
modules.three=read('node_modules/three/build/three.module.js').replaceAll('./three.core.js','three/core');
modules['three/core']=read('node_modules/three/build/three.core.js');
const assets={};
for(const key of ['manifest','graph']){
  assets['world/'+key+'.json']=JSON.parse(read('public/world/'+key+'.json'));
}
for(const {file} of assets['world/manifest.json'].chunks){
  assets['world/'+file]=readFileSync('public/world/'+file).toString('base64');
}
for(const [dir,mime] of [['art','image/webp'],['sfx','audio/mpeg']]){
  for(const file of readdirSync('public/'+dir).sort()){
    if(!/\.(mp3|webp)$/.test(file))continue;
    const key=dir+'/'+file;
    assets[key]='data:'+mime+';base64,'+readFileSync('public/'+key).toString('base64');
  }
}
const payload=gzipSync(JSON.stringify({modules,assets}),{level:9}).toString('base64');
const loader=`<script>
(async()=>{
  const raw=atob('${payload}');
  const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const {modules,assets}=await new Response(stream).json();
  window.cambridgeAssets=assets;
  const imports={};
  for(const [name,text] of Object.entries(modules)){
    imports[name]=URL.createObjectURL(new Blob([text],{type:'text/javascript'}));
  }
  const map=document.createElement('script');
  map.type='importmap';
  map.textContent=JSON.stringify({imports});
  document.head.appendChild(map);
  const entry=document.createElement('script');
  entry.type='module';
  entry.textContent="import 'bike/main.js';";
  document.body.appendChild(entry);
})().catch(e=>document.getElementById('status').textContent='Use a current browser to play. '+e.message);
</script>`;
const html=read('index.html')
 .replace('<link rel="stylesheet" href="./src/style.css">',()=>'<style>'+read('src/style.css')+'</style>')
 .replace('<script src="./public/draco/draco_decoder.js"></script>',()=>'<script>'+read('public/draco/draco_decoder.js')+'</script>')
 .replace('<script type="module" src="./src/main.js"></script>',()=>loader)
 .replace('</head>',()=>'<!--\n'+read('node_modules/three/LICENSE')+'\nDraco decoder © The Draco Authors (Apache-2.0)\nMap data © OpenStreetMap contributors and Overture Maps Foundation\n-->\n</head>');
mkdirSync('dist',{recursive:true});
writeFileSync('dist/index.html',html);
console.log('Bike Cambridge: '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB, '+Object.keys(modules).length+' modules');
