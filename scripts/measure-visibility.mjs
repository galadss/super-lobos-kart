import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
import {createServer} from 'vite';
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false}});
await server.listen();
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
const page=await browser.newPage();
page.on('pageerror',e=>console.error(e.message));
page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(-350))});
const url=server.resolvedUrls.local[0];
await page.route(url,route=>route.fulfill({contentType:'text/html',body:'<body></body>'}));
await page.goto(url);
const data=await page.evaluate(async()=>{
 const {createCircuit,METERS_PER_UNIT:m}=await import('/src/circuits.js');
 const {buildCircuitWorld,disposeCircuitWorld}=await import('/src/track-world.js');
 const T=await import('/node_modules/three/build/three.module.js');
 const scene=new T.Scene(),renderer=new T.WebGLRenderer(),camera=new T.PerspectiveCamera(54,16/9,.1,650);
 renderer.setSize(320,180);scene.add(new T.AmbientLight(0xffffff,1));
 scene.fog=new T.FogExp2(0x759abc,.0051);
 const results=[];
 for(let i=0;i<32;i++){
   const track=createCircuit(i),w=buildCircuitWorld(track,scene);
   const points=Array.from({length:4096},(_,j)=>track.sample(j*Math.PI/2048));
   const extent=k=>Math.round((Math.max(...points.map(p=>p[k]))-Math.min(...points.map(p=>p[k])))*m);
   const frames=[];
   let bins;
   w.root.traverse(o=>{
     if(!o.isMesh)return;
     o.onBeforeRender=()=>{
       const g=o.geometry;
       const key=o.userData.lod?'proxy':o.isInstancedMesh?'instances':g.attributes.motion?'living':o.userData.tile?'tiles':'other';
       bins[key]=(bins[key]||0)+Math.min(g.drawRange.count,g.index?.count??g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);
     };
   });
   for(const low of [false,true])for(const f of [.024,.223,.462,.712]){
     const p=track.sample(f*2*Math.PI),q=track.sample(f*2*Math.PI+track.phaseForUnits(26));
     camera.position.set(p.x,p.y+4,p.z);camera.lookAt(q.x,q.y+1,q.z);
     w.view(camera,false,low);w.update(camera,10);
     bins={};renderer.render(scene,camera);
     const {triangles,calls}=renderer.info.render;
     frames.push({low,triangles,calls,bins});
   }
   results.push({name:track.name,length:track.lengthMeters,width:extent('x'),depth:extent('z'),relief:extent('y'),frames});
   disposeCircuitWorld(w.root,scene);
 }
 renderer.dispose();return results;
});
writeFileSync(process.argv[2]||'visibility.json',JSON.stringify(data));
for(const low of [false,true]){
 const f=data.flatMap(x=>x.frames.filter(y=>y.low===low));
 const avg=fn=>Math.round(f.reduce((s,x)=>s+fn(x),0)/f.length);
 console.log({low,triangles:avg(x=>x.triangles),calls:avg(x=>x.calls),...Object.fromEntries(['instances','tiles','living','other','proxy'].map(k=>[k,avg(x=>x.bins[k]||0)]))});
}
}finally{await browser.close();await server.close()}