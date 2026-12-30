import {roadIndex} from '../src/world-contact.js';
import assert from 'node:assert/strict';
import {CIRCUITS, GRAND_PRIX, createCircuit, TAU} from '../src/circuits.js';
import {DECORATIONS, OBSTACLES} from '../src/track-assets.js';
import {drivers} from '../src/drivers.js';
import {manualSteer,advanceHuman,angleDelta} from '../src/handling.js';
import {LANE_CENTERS,KART_WIDTH,ROAD_HALF} from '../src/road.js';
import {makeShortcut} from '../src/shortcut.js';
import {resolveKartContacts} from '../src/kart-contacts.js';
assert.equal(GRAND_PRIX.length,8);
assert.equal(CIRCUITS.length,32);
assert.equal(DECORATIONS.length,80);
assert.equal(OBSTACLES.length,24);
const unique=new Set(),angles=new Set();
let technical=0;
for(let i=0;i<CIRCUITS.length;i++){
  const t=createCircuit(i),fork=makeShortcut(t);
  unique.add(JSON.stringify(t.polygon));
  assert(t.polygon.length>=27&&t.polygon.length<=38);
  t.polygon.forEach(([x,z],index)=>{
    const [u,v]=t.polygon[(index+1)%t.polygon.length],len=Math.hypot(u-x,v-z);
    assert(len>=5-1e-6&&len<=10+1e-6);
  });
  if(t.technical){
    technical++;
    assert(t.obtuse>=0&&t.obtuse<=8&&t.minRadius>35);
    angles.add(t.obtuse);
  }
  for(const point of [r=>t.sample(r.distance,r.lane),r=>fork.sample(r.distance/TAU,r.lane)]){
    for(let j=0;j<256;j++){
      const cars=LANE_CENTERS.map((lane,index)=>({index,lane,heading:0,distance:j*TAU/256,jumpY:0,contactUntil:[]}));
      resolveKartContacts(cars,t,point,0,()=>assert.fail('Contato entre faixas livres'));
      cars.forEach((r,k)=>assert.equal(r.lane,LANE_CENTERS[k]));
    }
  }
}
assert.equal(unique.size,32);assert.equal(technical,24);assert.equal(angles.size,9);
assert(ROAD_HALF*2>4*KART_WIDTH);
const track=createCircuit(2);
const road=r=>track.sample(r.distance,r.lane);
function kart(drifting){
 return {...drivers[4],speed:8,lane:0,distance:0,heading:0,turnRate:0,pushSpeed:0,slideYaw:0,spinTime:0,knockTime:0,recovery:0,drifting};
}
const physics={surface:roadIndex(track,makeShortcut(track)),collision:()=>null,ground:()=>-99};
const r=kart(false);
const bend=track.samples.findIndex((s,j)=>Math.abs(angleDelta(road({distance:j*TAU/track.samples.length+track.phaseForUnits(10)}).yaw,Math.atan2(s.dx,s.dz)))>.14);
assert(bend>=0);
r.distance=bend*TAU/track.samples.length;
const start=road(r);
for(let i=0;i<36;i++){
  manualSteer(r,0,1/144,road(r));
  advanceHuman(r,track,road,1/144,10,physics);
}
assert(Math.abs(angleDelta(start.yaw,r.bearing))<1e-8);
assert(Math.abs(r.lane)>1);
const a=kart(false),b=kart(true);
for(const k of [a,b])for(let i=0;i<65;i++)manualSteer(k,1,1/144,road(k));
assert(Math.abs(angleDelta(b.bearing,road(b).yaw))>1.8*Math.abs(angleDelta(a.bearing,road(a).yaw)));
console.log('32 pistas, 24 técnicas, 80 decorações, 24 obstáculos, quatro faixas, rumo manual e drift OK.');
