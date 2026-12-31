import assert from 'node:assert/strict';
import {packRace,playback} from '../src/network.js';
const timeline=playback();
let seed=23;
function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const state={racers:Array.from({length:9},(_,i)=>({ai:i>1,items:[]})),countdown:0,hazards:[],missiles:[],crates:[]};
const messages=[];
let bytes=0;
for(let i=0;i<900;i++){
  state.time=i/30;
  state.racers.forEach((r,j)=>{r.distance=state.time*.1;r.ack=i;r.heading=i%2?3.13:-3.13;r.lane=j});
  const data=packRace(state,false);
  bytes+=JSON.stringify(data).length;
  if(noise()<.05)continue;
  messages.push({arrival:state.time+.045+noise()*.05+(i%47===0?.07:0),data});
}
messages.sort((a,b)=>a.arrival-b.arrival);
let prev=-1,stalled=0,rawStalled=0,old=0,discarded=0,max=0,samples=0;
for(let frame=0;frame<1800;frame++){
  const now=frame/60,was=old;
  while(messages[0]?.arrival<=now){
    const {arrival,data}=messages.shift();
    if(timeline.push(data,arrival))old=data.clock;else discarded++;
  }
  const s=timeline.sample(1/60,0);
  if(!s||now<1)continue;
  assert.equal(s.k[0][0][0],Math.round(old*.1*1e6)/1e6);
  const value=s.k[1][0][0];
  assert(Math.abs(s.k[1][0][3])>3);
  assert(value>=prev);
  if(prev===value)stalled++;
  if(old===was)rawStalled++;
  prev=value;samples++;max=Math.max(max,now-s.clock);
}
console.log({stalled,rawStalled,samples,discarded,max,bytesPerState:Math.round(bytes/900)});
assert(stalled<samples*.06&&discarded>0&&max<.36);
