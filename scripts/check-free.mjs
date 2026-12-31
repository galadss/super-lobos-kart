import {inGap,airTarget,ringOffset,flyAI} from '../src/air-crossing.js';
import assert from 'node:assert/strict';
import {createCircuit,TAU} from '../src/circuits.js';
import {makeShortcut} from '../src/shortcut.js';
import {makeGates,checkPass,crossesGate} from '../src/checkpoints.js';
import {roadIndex} from '../src/world-contact.js';
import {advanceHuman} from '../src/handling.js';
import {updateFlight} from '../src/flight.js';

for(let i=0;i<32;i++){
  const t=createCircuit(i),fork=makeShortcut(t),surface=roadIndex(t,fork);
  const gates=makeGates(t);
  assert.equal(gates.length,7);
  for(let j=0;j<200;j++){
    for(const x of [-7,0,7]){
      const p=fork.sample(j/200,x);
      assert(surface(p.x,p.z,p.y),'ramal '+i+' '+j+' '+x);
    }
  }
  const r={laps:0,nextGate:0};
  for(let k=1;k<=2000;k++){
    const d=k*TAU/2000,p=t.sample(d);
    r.distance=d;r.flying=!!gates[r.nextGate]?.air;
    function point(phase){
      const ring=gates[r.nextGate]?.air?.rings[r.ring||0];
      if(!ring)return t.sample(phase);
      const pt=t.sample(phase,ringOffset(ring,0));pt.y+=3.4;return pt;
    }
    checkPass(r,gates,point(d-TAU/2000),point(d));
    assert(!r.missed,'alerta inválido '+i+' '+k);
    if(p.loop)continue;
    for(const lane of [-7,0,7]){
      const q=t.sample(d,lane);
      assert.equal(!!surface(q.x,q.z,q.y),!inGap(t,d/TAU*t.length),'pista '+i+' '+k+' '+lane);
    }
  }
  assert.equal(r.laps,1);
  const test={nextGate:0,laps:0,distance:0};
  function pass(g,x=0){
    for(const portal of g.air?.rings??[null]){
      const q=portal?airTarget(portal,0):g;
      const p=z=>({x:q.x+z*q.sin+x*q.cos,z:q.z+z*q.cos-x*q.sin,y:q.y+2});
      if(portal){
        const before=test.nextGate;
        test.flying=false;
        checkPass(test,gates,p(-1),p(1));
        assert.equal(test.nextGate,before);
      }
      test.flying=!!portal;
      checkPass(test,gates,p(-1),p(1));
    }
  }
  pass(gates[0]);pass(gates[1],16);pass(gates.at(-1));
  assert(test.missed&&test.laps===0&&test.nextGate===1);
  for(const g of gates.slice(1))pass(g);
  assert(test.laps===1&&!test.missed);
}
const t=createCircuit(0),fork=makeShortcut(t),surface=roadIndex(t,fork);
const target=fork.sample(.5),world={surface,ground:()=>-50,collision:()=>null};
const r={distance:0,speed:0,free:{x:target.x,y:target.y+10,z:target.z},travel:0,bearing:0,
  jumpY:10,verticalVelocity:0,grounded:false,flying:true,stamina:4,airTime:0,pushSpeed:0,knockTime:0};
const step=()=>advanceHuman(r,t,()=>({...r.free,yaw:0}),1/144,10,world);
for(const pitch of [1,0,-1]){
  const y=r.free.y;
  r.pitchInput=pitch;
  for(let i=0;i<72;i++){updateFlight(r,1/144,false,false);step()}
  if(pitch)assert((r.free.y-y)*pitch>4);
}
r.flying=false;
for(let i=0;i<300&&r.free;i++){r.verticalVelocity-=21/144;step()}
assert(r.grounded&&r.shortcut&&Math.abs(r.distance-(fork.entry+fork.exit)/2)<.0001);
console.log('32 circuitos, ramais e checkpoints, volta inválida, voo em XYZ e pouso em outro trecho OK.');
