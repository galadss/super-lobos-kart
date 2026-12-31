import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group} from 'three';
import {createCommentary} from '../src/commentary.js';
import {booth,duelId,replies} from '../src/booth.js';
import {baseIds} from '../src/editions.js';
import {lines} from '../src/voice-lines.js';
const ids=new Set();
function verify(name){
  if(ids.has(name))return;
  const data=readFileSync('public/voice/'+name+'.ogg');
  assert(data.length>3500&&data.toString('ascii',0,4)==='OggS',name);
  ids.add(name);
}
const radio=booth();
for(let i=0;i<32;i++){
  const variants=new Set();
  const local=booth();
  for(let j=0;j<11;j++){
    const pair=local.location(i);
    pair.forEach(verify);local.remember(...pair);
    variants.add(pair[1]);
    assert.equal(pair[0],'track'+i);
  }
  assert.equal(variants.size,11);
}
const duels=new Set();
for(const [i,a] of baseIds.entries())for(const b of baseIds.slice(i+1)){
  assert.equal(duelId(a,b),duelId(b,a));
  const pair=radio.duel(a,b);pair.forEach(verify);
  radio.remember(...pair);assert(!radio.duel(b,a));
  duels.add(pair[0]);
}
assert.equal(duels.size,36);
assert.equal(radio.duel('ale','ale_natalina'),null);
for(let i=2;i<=lines.length;i++){
  const options=replies(i);options.forEach(verify);
  assert.equal(new Set(options).size,30);
}
for(let n=0;n<30;n++)verify('retort'+n);
const pilot=(rider,index)=>({index,rider,group:new Group(),speed:3,distance:index,items:[null,null],laps:0});
const S={view:'race',selected:0,rank:()=>3,racers:[pilot('rod',0),pilot('clydes',1)],countdown:9,time:0,missiles:[]};
const log=[],c=createCommentary((...args)=>{log.push(args);return true},()=>{});
const tick=()=>c.step(S,{index:1});
tick();S.countdown=3;tick();assert.equal(log.at(-1)[0],1);
S.countdown=0;tick();
for(let t=1;t<42;t++){S.time=t;tick()}
assert(log.some(([id])=>id==='track1'));
assert.equal(log.filter(([id])=>id==='duel0').length,1);
assert.equal(ids.size,360);
console.log(ids.size,'novas gravações, 32 pistas, 36 duplas, 30 réplicas por fala, contagem prioritária OK.');