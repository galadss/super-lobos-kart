import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calls,skipTour,raceLead,gridSeconds} from '../src/start-clock.js';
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
const S={view:'race',selected:0,rank:()=>3,racers:[pilot('rod',0),pilot('clydes',1)],countdown:23,time:0,missiles:[]};
const log=[],c=createCommentary((...args)=>{log.push(args);return true},()=>{});
const tick=()=>c.step(S,{index:1});
tick();S.countdown=15;tick();assert.equal(log.at(-1)[2],'tips1');
S.countdown=3;tick();assert.equal(log.at(-1)[0],'start-three');
S.countdown=0;tick();
for(let t=1;t<42;t++){S.time=t;tick()}
assert(log.some(([id])=>id==='track1'));
assert.equal(log.filter(([id])=>id==='duel0').length,1);
assert.equal(ids.size,360);
calls.forEach(verify);
for(let i=0;i<8;i++)verify('ask'+i);
for(let i=0;i<32;i++){
  c.reset();log.length=0;
  const step=()=>c.step(S,{index:i});
  S.time=0;
  for(const left of [raceLead,19,15,12,7,5,3,2.95,2,1,0]){
    S.countdown=left;step();
  }
  assert.equal(log[0][0],'track'+i);
  assert.equal(log[1][2],'tips'+i);verify(log[1][2]);
  assert.deepEqual(log.slice(2).map(([id])=>id),[...calls].reverse());
}
for(const online of [true,false]){
  const state={countdown:raceLead,online};
  skipTour(state);
  assert.equal(state.countdown,online?raceLead:gridSeconds);
  state.countdown=1;skipTour(state);assert.equal(state.countdown,1);
}
assert.equal(ids.size,405);
for(let i=0;i<30;i++){verify('launchD'+i);verify('launchH'+i)}
const launches=new Set();
for(let j=0;j<15;j++){
  c.reset();log.length=0;
  S.countdown=3;S.time=0;tick();S.countdown=0;tick();
  S.time=2.3;tick();S.time=2.7;tick();
  const [d,,h]=log.at(-1);
  assert(d.startsWith('launchD')&&h===d.replace('D','H')&&Number(d.slice(7))>=12);
  launches.add(d);
}
assert.equal(launches.size,15);
for(let i=0;i<18;i++){verify('goldD'+i);verify('goldH'+i)}
assert.equal(ids.size,501);
console.log(ids.size,'novas gravações, 32 pistas, 36 duplas, 30 réplicas por fala, contagem prioritária OK.');