import {Vector3} from 'three';
import {heavyCollision,returnToRace,tickProtection,canTarget,blinkOff} from '../src/knockout.js';
import {resolveKartContacts} from '../src/kart-contacts.js';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {drivers} from '../src/drivers.js';
import {fitKit,deployWings,rollTyres} from '../src/kart-kit.js';
import {tune,validKit,abilities,attributes,partNames} from '../src/parts.js';
import {updateFlight} from '../src/flight.js';
import {resolveCrates,refill,stealBoxes} from '../src/pickups.js';
import {createCircuit,TAU} from '../src/circuits.js';
import {immersion,submerge} from '../src/submarine.js';
import {safePhases} from '../src/coaster.js';
import {packRace,readRace} from '../src/network.js';

assert.equal(new Set(abilities.map(a=>a[0])).size,9);
assert.deepEqual(validKit([15,'5',4,-2]),[0,0,4,0]);
const kart=new Group();
for(let k=0;k<4;k++){
  const geometries=new Set(), stats=new Set();
  assert.equal(partNames[k].length,10);
  for(let i=0;i<10;i++){
    const kit=validKit();kit[k]=i;
    fitKit(kart,drivers[0].color,kit);
    assert.equal(kart.userData.tyres.length,4);
    rollTyres(kart,.2,1,.1);
    for(const t of kart.userData.tyres){
      assert(Math.abs(t.rotation.x*t.userData.radius-.2)<1e-6);
      assert.equal(t.rotation.y>0,t.position.z>0);
      const old=t.rotation.x;
      rollTyres(kart,.5,1,0);
      assert.equal(t.rotation.x,old);
    }
    const geometry=kart.userData.sections[k].meshes.map(m=>m.geometry.attributes.position.array);
    for(const vertices of geometry)assert(vertices.every(Number.isFinite));
    geometries.add(geometry.map(g=>g.join(',')).join('|'));
    const d=tune(drivers[0],0,kit);
    stats.add(attributes.map(a=>d[a]).join(','));
  }
  assert.equal(geometries.size,10);assert.equal(stats.size,10);
}
assert.equal(kart.children.length,9);
const dive=createCircuit(23);
assert.equal(immersion(dive,.68*TAU,-30),1);
assert.equal(immersion(dive,.68*TAU,10),0);
assert.equal(immersion(dive,.15*TAU,-30),0);
assert.equal(immersion(createCircuit(20),0,0),1);
submerge(kart,1);
assert(kart.userData.capsule.visible);
for(const tyre of kart.userData.tyres)assert(Math.abs(tyre.rotation.z)===Math.PI/2);
submerge(kart,0);
assert(!kart.userData.capsule.visible&&kart.userData.tyres.every(t=>t.rotation.z===0&&t.position.x===t.userData.axleX));
deployWings(kart,1);
assert(kart.userData.wings.every(m=>m.scale.x>=1));

const ale=tune(drivers[5],5,[0,0,0,9]);
assert.equal(ale.air,5.3);
const pilot={...ale,grounded:true,stamina:ale.air,airRest:0,airTime:0,jumpY:0};
updateFlight(pilot,.01,true,false);
assert(!pilot.flying);
// A ramp can leave the kart airborne beyond the old double-tap window.
pilot.grounded=false;pilot.airTime=1.6;
updateFlight(pilot,.01,false,false);
assert(!pilot.flying);
updateFlight(pilot,.01,true,false);
assert(pilot.flying);
for(let j=0;j<531;j++)updateFlight(pilot,.01,false,false);
assert.equal(pilot.stamina,0);assert(!pilot.flying);
updateFlight(pilot,.01,true,false);assert(!pilot.flying);
pilot.grounded=true;
for(let j=0;j<95;j++)updateFlight(pilot,.01,false,false);
assert.equal(pilot.stamina,0);
for(let j=0;j<1110;j++)updateFlight(pilot,.01,false,false);
assert.equal(pilot.stamina,ale.air);

// Both cross on one frame. The later racer is considered first.
const racer=(index,previousDistance)=>({index,ai:index===8,previousDistance,distance:1.02,
  lane:0,items:[null,null],jumpY:0,nitro:20});
const crate={phase:1,lane:0,active:true,respawn:0};
const state={racers:[racer(0,.97),racer(8,.99)],crates:[crate]};
const wins=[];
const tick=dt=>resolveCrates(state,dt,r=>wins.push(r.index));
tick(.03);assert.deepEqual(wins,[8]);assert.equal(state.racers[1].nitro,30);
assert.equal(crate.active,false);
state.racers[1].distance=.99;
for(let j=0;j<64;j++)tick(.1);
assert.equal(wins.length,1);
tick(.1); // The crossing precedes respawn within this step.
assert.equal(wins.length,1);assert(crate.active);
tick(.1);assert.deepEqual(wins,[8,0]);
state.racers[0].items=['Turbo','Banana'];
tick(7);tick(.2);assert.equal(wins.length,3);
const carrier=state.racers[0],thief=state.racers[1];
assert.equal(carrier.reserve,1);assert(!crate.active);
assert.deepEqual(carrier.items,['Turbo','Banana']);
const track0=createCircuit(0);
thief.distance=carrier.distance-track0.phaseForUnits(3.25);
let stolen=0;
const steal=dt=>stealBoxes(state,track0,dt,()=>{},()=>stolen++);
steal(.1);assert.equal(stolen,0);
steal(.4);assert.equal(stolen,1);assert.equal(carrier.reserve,0);
assert.equal(thief.steals,1);assert(!thief.items.includes(null));
carrier.reserve=2;carrier.items[1]=null;
refill(carrier,()=>{});
assert.equal(carrier.reserve,1);assert(carrier.items[1]);
refill(carrier,()=>{});assert.equal(carrier.reserve,1);
carrier.reserve=0;tick(7);
state.racers[0].items=[null,null];
state.racers[0].distance+=TAU;state.racers[0].previousDistance+=TAU;
tick(.05);assert.equal(wins.length,4);

const machine=()=>({crates:[{active:false,respawn:4.5}],racers:drivers.map((_,i)=>({
  ...racer(i,.25),stamina:1.42,group:{},flying:i===4})),time:1,countdown:0,missiles:[],hazards:[]});
const host=machine(),client=machine();
Object.assign(host.racers[3],{reserve:2,steals:1,slip:.32,drifting:true});
client.crates[0].respawn=0;client.racers[4].flying=false;
assert(readRace(client,JSON.parse(JSON.stringify(packRace(host,false)))));
assert.equal(client.racers[3].reserve,2);
assert.equal(client.racers[3].slip,.32);
assert(client.racers[4].flying);assert.equal(client.racers[4].stamina,1.42);
assert(!client.crates[0].active);assert.equal(client.crates[0].respawn,4.5);
// A remote KO should play only on the edge, even across repeated packets.
const victim=host.racers[3],remote=client.racers[3],events=[];
for(const r of [victim,remote]){
  r.ejectionKartPosition=new Vector3(3,1,5);
  r.ejectionDriverPosition=new Vector3();
}
victim.ejected=true;
const sync=()=>readRace(client,packRace(host,false),null,{burst:(p,t)=>events.push(t)});
sync();sync();assert.deepEqual(events,['ko']);
victim.group.userData={ejectedSprite:{}};
returnToRace(victim,{yaw:0},10);
sync();
assert(!remote.ejected&&remote.ghost&&remote.recovery===3&&remote.jumpY>0);
assert(!canTarget(victim));
const other=host.racers[2];
resolveKartContacts([other,victim],{},r=>{
  assert.notEqual(r,victim);return {x:0,y:0,z:0,yaw:0};
},0,()=>assert.fail('Contato durante proteção'));
tickProtection(victim,.3);assert(blinkOff(victim));
tickProtection(victim,2.699);assert(!canTarget(victim));
tickProtection(victim,.001);sync();
assert(canTarget(victim)&&canTarget(remote)&&!blinkOff(remote));
assert(!heavyCollision({speed:5.99,verticalVelocity:-10},false,0));
assert(!heavyCollision({speed:10,verticalVelocity:-40},true,0));
assert(heavyCollision({speed:6},false,0));
assert(heavyCollision({speed:1,verticalVelocity:-23},false,0));
assert(heavyCollision({speed:1,knockSource:other,hardRamUntil:5},false,4));
assert(!heavyCollision({speed:1,knockSource:other,hardRamUntil:5},false,6));
victim.heavyKO=victim.ejected=true;
sync();sync();
assert(remote.heavyKO&&!remote.group.visible);
assert.deepEqual(events,['ko','ko']);
returnToRace(victim,{yaw:0},10);sync();
assert(!remote.heavyKO&&remote.group.visible&&remote.ghost);
let loops=0;
for(let i=0;i<32;i++){
  const track=createCircuit(i);
  for(const l of track.loops){
    const top=track.sample((l.entry+l.exit)/2);
    assert(Math.cos(top.pitch)<-.999);
    assert(Math.abs(top.y-l.center.y-2*l.radius)<.001);
    assert.equal(track.pads.filter(p=>p<l.entry&&l.entry-p<track.phaseForUnits(60)).length,2);
    for(const t of [l.entry,l.exit]){
      const a=track.sample(t-1e-6),b=track.sample(t+1e-6);
      assert(Math.hypot(a.x-b.x,a.z-b.z,a.y-b.y)<.01);
    }
    for(const p of safePhases(track,Array(24).fill(0)))assert(!track.sample(p).loop);
    loops++;
  }
}
assert.equal(loops,18);
console.log('40 geometrias e atributos, 9 habilidades, coleta exclusiva, voo, sincronização e 18 loops OK.');
