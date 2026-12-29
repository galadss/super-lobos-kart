import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {DECORATIONS,OBSTACLES,getTrackModel} from '../src/track-assets.js';
import {CIRCUITS,createCircuit,METERS_PER_CM,METERS_PER_UNIT} from '../src/circuits.js';

// The Three.js exporter uses the browser FileReader API for binary output.
globalThis.FileReader=class {
  readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.()})}
};
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..','public','models');
const exporter=new GLTFExporter(),manifest={decoracoes:[],obstaculos:[]};
for(const [category,folder,specs] of [['decor','decoracoes',DECORATIONS],['obstacle','obstaculos',OBSTACLES]]){
  await fs.mkdir(path.join(root,folder),{recursive:true});
  for(const spec of specs){
    const filename=String(spec.id+1).padStart(2,'0')+'.glb';
    const binary=await exporter.parseAsync(getTrackModel(category,spec.id),{binary:true});
    await fs.writeFile(path.join(root,folder,filename),Buffer.from(binary));
    manifest[folder].push({...spec,file:folder+'/'+filename});
  }
}
await fs.writeFile(path.join(root,'manifest.json'),JSON.stringify(manifest,null,2));
const circuits=CIRCUITS.map((_,i)=>{
  const track=createCircuit(i);
  return {name:track.name,grandPrix:track.gpIndex+1,round:track.round+1,seed:track.seed,
    metersPerCentimeter:METERS_PER_CM,metersPerWorldUnit:METERS_PER_UNIT,
    biome:track.biome,loops:track.loops.length,glassTunnels:track.tubes.length,
    technical:track.technical,obtuse:track.obtuse,lengthMeters:track.lengthMeters,polygonCentimeters:track.polygon,
    edgesCentimeters:track.polygon.map((p,j)=>Math.hypot(p[0]-track.polygon[(j+1)%track.polygon.length][0],p[1]-track.polygon[(j+1)%track.polygon.length][1]))};
});
await fs.writeFile(path.join(root,'circuits.json'),JSON.stringify(circuits,null,2));
console.log('Exportados 80 modelos de decoração, 24 obstáculos e 32 polígonos.');
