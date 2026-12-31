import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCommentary} from '../src/commentary.js';
import {lines} from '../src/voice-lines.js';
import {editions,baseIds} from '../src/editions.js';
import {Group} from 'three';

assert.equal(lines.length,302);
for(const id of [...baseIds,...editions.map(e=>e.id)])
  assert(lines.slice(92,286).filter(([,rider])=>rider===id).length>=10,id);
lines.forEach(([, ,text],i)=>{
  assert(text.length);
  const file=readFileSync('public/voice/'+(i+1)+'.ogg');
  assert(file.length>3500&&file.toString('ascii',0,4)==='OggS');
});
const p={group:new Group(),index:0,rider:'jeff',items:[null,null],distance:0,speed:4,laps:0,ejected:false};
const S={view:'race',countdown:3,time:0,rank:()=>4,racers:[p],selected:0,missiles:[]};
const calls=[];
const c=createCommentary((id,priority)=>{calls.push([id,priority]);return true},()=>{});
const tick=()=>c.step(S,{});
tick();tick();assert.deepEqual(calls,[['start-three',true]]);
S.countdown=0;tick();assert.equal(calls.at(-1)[0],'start-go');
S.time=1.6;tick();assert.equal(calls.at(-1)[0],'start-go');
S.time=12;p.flying=true;tick();assert([21,65].includes(calls.at(-1)[0]));
S.time=13;p.ring=1;tick();assert.equal(calls.length,3);
S.time=22;p.group.userData.immersion=1;tick();assert([26,302].includes(calls.at(-1)[0]));
S.time=23;p.laps=2;tick();assert.deepEqual(calls.at(-1),[44,true]);
p.ejected=true;tick();assert([36,55,98].includes(calls.at(-1)[0]));
const n=calls.length;S.time=30;tick();assert.equal(calls.length,n);
S.view='results';tick();tick();assert.equal(calls.length,n+1);
c.reset();S.view='race';S.countdown=3;tick();assert.deepEqual(calls.at(-1),['start-three',true]);
console.log('302 falas, 18 pilotos, eventos, prioridade e reinício OK.');
