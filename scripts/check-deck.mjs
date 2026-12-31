import assert from 'node:assert/strict';
import {Scene} from 'three';
import {createCircuit,TAU} from '../src/circuits.js';
import {buildCircuitWorld} from '../src/track-world.js';
import {advanceHuman} from '../src/handling.js';
globalThis.document={createElement:()=>({getContext:()=>({createLinearGradient:()=>({addColorStop(){}}),fillRect(){},strokeRect(){},fillText(){}})})};
let count=0;
for(const index of [29,28,30,2,15]){
 const t=createCircuit(index),w=buildCircuitWorld(t,new Scene());
 for(const x of [Infinity,-Infinity,NaN,1e28,1e9]){
   const p=t.sample(0),bad={x,y:0,z:x};
   assert.equal(w.sweep(p,bad),null);
   assert.equal(w.sweep(bad,bad),null);
   const r={distance:0,lane:0,free:bad,speed:x,pushSpeed:x,verticalVelocity:x,travel:p.yaw,bearing:p.yaw,knockTime:0,heading:0};
   advanceHuman(r,t,r=>t.sample(r.distance,r.lane),1/144,10,w);
   assert(r.speed>=0&&r.speed<=15&&Number.isFinite(r.distance)&&Number.isFinite(r.verticalVelocity));
 }
 const p=t.sample(0);
 const kart={distance:0,lane:0,speed:10,travel:0,bearing:0,knockTime:0,grounded:false,free:{...p}};
 for(let j=0;j<100;j++){
   advanceHuman(kart,t,()=>p,1/144,10,{surface:()=>null,collision:()=>null,sweep:()=>({kind:'shell',normal:{x:0,y:0,z:-1},t:.5})});
   assert.equal(kart.speed,0);
 }
 for(let j=0;j<1000;j++){
   const phase=TAU*j/1000,p=t.sample(phase);
   if(Math.abs(p.grade)<.35||!w.surface(p.x,p.z,p.y))continue;
   for(const lane of [-6,0,6]){
     const q=t.sample(phase,lane);
     const high={...q,y:q.y+10},low={...q,y:q.y-10};
     assert.equal(w.sweep(high,low)?.kind,'road',index+' topo '+j);
     assert.equal(w.sweep(low,high)?.kind,'shell');
     const r={distance:phase,lane,free:high,speed:0,verticalVelocity:-200,grounded:false,travel:p.yaw,bearing:p.yaw,knockTime:0,pushSpeed:0};
     advanceHuman(r,t,r=>t.sample(r.distance,r.lane),.1,10,{...w,collision:()=>null});
     assert(r.grounded&&!r.free);
     count++;
   }
   for(const side of [-1,1]){
     const q=t.sample(phase,side*14);
     if(phase>TAU*.29&&phase<TAU*.4)continue;
     assert.equal(w.sweep({...q,y:q.y-2},{...p,y:p.y-2})?.kind,'shell',index+' lateral '+j);
   }
 }
}
assert(count>300);
console.log(count,'pousos em encostas, impactos inferiores e laterais OK');
