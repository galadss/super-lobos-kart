import assert from 'node:assert/strict';
import {Group} from 'three';
import {district,hazardLane} from '../src/districts.js';
import {createCircuit} from '../src/circuits.js';
import {design} from '../src/living-world.js';
import {createWater} from '../src/water.js';
import {districtRoll} from '../src/pickups.js';
import {items,rare} from '../src/powers.js';

const unique=new Set(),names=new Set();
for(let i=0;i<32;i++){
  const profile=district(i);
  names.add(profile.title);
  assert.equal(profile.models.length,40);
  for(const model of profile.models){
    const parts=design(model);
    assert(parts.length>=2);
    for(const p of parts)assert([p.x,p.y,p.z,p.sx,p.sy,p.sz,p.roll,p.pitch,p.mode,p.pivot].every(Number.isFinite));
    // Ignore paint and motion so palette swaps can't count as new models.
    unique.add(JSON.stringify(parts.map(({c,mode,pivot,...geometry})=>geometry)));
  }
  for(const item of profile.items)assert(items.includes(item)&&!rare.includes(item));
  assert(profile.items.includes(districtRoll(1,profile,()=>.1)));
  assert(rare.includes(districtRoll(9,profile,()=>.1)));
  const obstacle={drift:{base:5.7,offset:i,speed:1.2}};
  for(let t=0;t<15;t+=.1){
    const x=hazardLane(obstacle,t);
    assert(x>=2.29&&x<=5.7);
    assert.equal(x,hazardLane(obstacle,t));
  }
}
assert.equal(names.size,32);
assert.equal(unique.size,1280);
const water=createWater(createCircuit(6)),kart={group:new Group()};
water.update(1,[kart]);kart.group.userData.immersion=1;
water.update(2,[kart]);
const lake=water.material('lake'),shader={vertexShader:'',fragmentShader:'',uniforms:{}};
lake.onBeforeCompile(shader);
assert.equal(shader.uniforms.wake.value[0].z,2);
water.update(0);
assert.equal(shader.uniforms.wake.value[0].z,-50);
console.log('32 circuitos, 1280 geometrias, ondas, sorteios e deslocamento de obstáculos OK.');