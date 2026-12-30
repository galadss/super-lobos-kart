import assert from 'node:assert/strict';
import {jump,gravity,impulse,mass,touchDown,releaseSuspension} from '../src/impacts.js';
import {resolveKartContacts} from '../src/kart-contacts.js';
import {advanceHuman} from '../src/handling.js';
import {drivers} from '../src/drivers.js';
import {editions} from '../src/editions.js';

for(const d of [...drivers,...editions])assert(d.weight>0&&d.weight<=10);
const light={weight:2},heavy={weight:10};
for(const speed of [1,12,30]){
  const {gain,loss}=impulse(light,heavy,speed);
  assert(Math.abs(mass(light)*loss-mass(heavy)*gain)<1e-8);
  const relative=gain+loss-speed;
  if(speed===1)assert(Math.abs(relative)<1e-8);
  else assert(relative>0&&relative<speed);
}
assert.equal(impulse(light,{...heavy,shield:1},8).loss,16);
const track={phaseForUnits:x=>x,sample:()=>({yaw:0})};
function collide(a,b,lateral,opposed=false){
  const pair=[a,b].map((d,index)=>({...d,index,heading:index&&opposed?Math.PI:0,jumpY:0,contactUntil:[0,0],
    distance:lateral?0:index*3.3,lane:lateral?index*2.4:0,speed:index?5:7,max:9,
    pushSpeed:0,steerSpeed:index?0:5}));
  let hits=0;
  resolveKartContacts(pair,track,r=>({x:r.lane,y:0,z:r.distance,yaw:0}),1,()=>hits++);
  assert.equal(hits,1);
  return lateral?pair[1].pushSpeed:pair[1].speed;
}
assert(collide(light,light,false,true)<1);
for(const side of [true,false])assert(collide(heavy,light,side)>collide(light,heavy,side));
function simulate(hold,fall,dt){
  const r={weight:5.5,grounded:true,speed:0,travel:0,bearing:0,distance:0,pushSpeed:0,knockTime:0,scrape:0};
  jump(r);
  if(fall){r.verticalVelocity=-21;r.jumpY=.2}
  const world={collision:()=>null,ground:()=>-8,surface:()=>({phase:0,lane:0,y:0})};
  let first=0,peak=0,count=0;
  for(let k=1;k<2/dt;k++){
    releaseSuspension(r,false);gravity(r,dt,hold);
    advanceHuman(r,track,()=>({x:0,y:0,z:0,yaw:0}),dt,10,world);
    peak=Math.max(peak,r.jumpY);
    if(r.grounded&&!first)first=k*dt;
    if(r.rebound)count++;
    if(r.grounded&&!r.rebound)return {first,count,peak,end:k*dt};
  }
  assert.fail('Suspensão não estabilizou');
}
for(const hz of [144,180,240]){
  const tap=simulate(false,false,1/hz),hold=simulate(true,false,1/hz),drop=simulate(false,true,1/hz);
  assert(tap.first>.37&&tap.first<.44&&tap.end<.6&&tap.count===1);
  assert(hold.first>tap.first&&hold.first<.54&&hold.peak>tap.peak);
  assert(drop.count===2&&drop.end<.5);
}
const r={...heavy};touchDown(r,2);assert(!r.rebound);
touchDown(r,12);releaseSuspension(r,true);assert(r.grounded&&!r.rebound);
console.log('Impactos OK',simulate(false,false,1/144),simulate(true,false,1/144));
