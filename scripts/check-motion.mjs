import {buildCircuitWorld} from '../src/track-world.js';
import {Scene} from 'three';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createCircuit,TAU} from '../src/circuits.js';
import {drivers} from '../src/drivers.js';
import {edgeAt,inTunnel} from '../src/environment.js';
import {manualSteer,chargeDrift,advanceHuman,angleDelta,driftTier,applyEngine,updateDrift,gearFor} from '../src/handling.js';
import {netInput} from '../src/network.js';
import {tune} from '../src/parts.js';
import {LANE_LIMIT} from '../src/road.js';

const bank=new Set(),light=new Set();
let tunnels=0,drops=0;
for(let i=0;i<32;i++){
  const track=createCircuit(i);
  light.add(track.light.name);
  if(track.tunnel){
    const [a,b]=track.tunnel;
    for(let j=1;j<40;j++){
      const d=TAU*(a+(b-a)*j/40);
      assert(inTunnel(track,d));
      assert(!track.sample(d).loop);
      assert.equal(edgeAt(track,d,1),1);
      assert.equal(edgeAt(track,d+TAU,-1),1);
    }
    tunnels++;
  }
  if(track.drop){
    const open=track.edges.filter(v=>v<0).length;
    assert(open>0&&open<track.edges.length/2);
    drops++;
  }
  const data=readFileSync('public/audio/'+String(i).padStart(2,'0')+'.ogg');
  assert.equal(data.toString('ascii',0,4),'OggS');
  bank.add(createHash('sha256').update(data).digest('hex'));
}
assert.equal(bank.size,32);
assert.equal(tunnels,14);
assert.equal(drops,17);
for(const key of ['Dia','Entardecer','Noite'])assert(light.has(key));
for(const clip of ['engine','skid','crash','jet','crowd','trick']){
  assert.equal(readFileSync('public/audio/'+clip+'.ogg').toString('ascii',0,4),'OggS');
}
const make=()=>({...drivers[4],index:4,drifting:true,driftTime:0,speed:7,recovery:0,shield:0,
  turnRate:0,knockTime:0,pushSpeed:0,spinTime:0,slideYaw:0,scrape:0});
function turn(r,input,steps,hz=144){
  for(let k=0;k<steps;k++){
    manualSteer(r,input,1/hz,{yaw:0});
    chargeDrift(r,1/hz);
  }
  return r;
}
for(const sign of [-1,1]){
  const kart=turn(make(),sign,90);
  assert(angleDelta(kart.bearing,kart.travel)*sign>.55);
  const straight=turn({...kart},0,72),open=turn({...kart},-sign,72),tight=turn({...kart},sign,72);
  assert(open.turnRate*sign>0&&Math.abs(open.turnRate)<Math.abs(straight.turnRate));
  assert(Math.abs(straight.turnRate)<Math.abs(tight.turnRate));
  assert.equal(driftTier(kart.driftTime),1);
  assert.equal(driftTier(tight.driftTime),2);
  turn(tight,sign,170);
  assert.equal(driftTier(tight.driftTime),3);
  tight.drifting=false;
  turn(tight,0,65);
  assert(Math.abs(tight.slip)<.003);
  assert.equal(tight.driftSide,0);
}
assert.equal(turn(make(),0,200).driftTime,0);
assert.equal(turn({...make(),speed:1},1,200).driftTime,0);
assert.equal(turn({...make(),scrape:.22},1,200).driftTime,0);
assert(Math.abs(angleDelta(turn(make(),1,60,60).travel,turn(make(),1,144).travel))<.02);

// Run each driver through the same controlled straight, slide and exit.
const oldBase=[148,128,142,114,134,124,150,160,120];
for(const [index,driver] of drivers.entries()){
  assert(driver.max*20<oldBase[index]);
  for(const kit of [[0,0,0,0],[1,4,2,1],[9,9,9,2]]){
    const setup=tune(driver,index,kit);
    const r={...make(),...setup,index,grounded:true,drifting:false,speed:setup.max,nitro:32,boostTime:0};
    assert.equal(gearFor(r),5);
    function run(input,seconds,nitro=false){
      for(let k=0;k<seconds*144;k++){
        updateDrift(r,true,false);
        turn(r,input,1);
        applyEngine(r,1/144,1,0,nitro);
      }
    }
    run(.06,1);
    assert(r.drifting&&r.driftSide===0&&r.turnRate===0&&r.slip===0);
    assert(Math.abs(r.speed-.94*r.max)<.001);
    run(1,1);
    assert(Math.abs(r.speed-.82*r.max)<.001);
    const cornerSpeed=r.speed;
    run(1,.5,true);
    assert(r.speed>cornerSpeed);
    for(const axis of [.5,0,-.5,-1]){
      const before=r.slip;
      run(axis,.4);
      assert(r.slip<before&&r.slip>.15&&r.turnRate>0&&r.driftSide===1);
    }
    run(1,5);
    const {speed,nitro,boostTime}=r;
    assert.equal(updateDrift(r,false,false),3);
    assert.deepEqual([r.speed,r.nitro,r.boostTime],[speed,nitro,boostTime]);
    turn(r,0,50);
    assert(Math.abs(r.slip)<.002&&Math.abs(r.turnRate)<.002);
    updateDrift(r,true,false);
    turn(r,-1,35);
    assert(r.driftSide===-1&&r.turnRate<0&&r.slip<0);
    r.grounded=false;
    updateDrift(r,true,false);
    assert(!r.drifting&&!r.driftSide);
    r.grounded=true;
    updateDrift(r,false,false);
    assert(!r.drifting);
  }
}
assert(netInput({drift:true}).drift&&!netInput({jump:true}).drift);
assert(netInput({jump:true}).jump&&!netInput({drift:true}).jump);
console.log('9 pilotos × 3 kits, limites de velocidade, drift independente, nitro manual e saída sem impulso OK.');

const track=createCircuit(30),road=r=>track.sample(r.distance,r.lane);
globalThis.document={createElement:()=>({getContext:()=>({createLinearGradient:()=>({addColorStop(){}}),fillRect(){},strokeRect(){},fillText(){}})})};
const world=buildCircuitWorld(track,new Scene());
delete globalThis.document;
for(const d of [.12,.34,.54,.75,.81]){
  const phase=d*TAU,p=track.sample(phase);
  const start={...p,y:p.y+14},end={...p,y:p.y-14};
  const hit=world.sweep(start,end);
  assert(hit&&Math.abs(hit.y-p.y)<.35);
  assert.equal(world.sweep(end,start)?.kind,'shell');
  // Both endpoints are outside the ribbon, but the segment crosses it.
  const left=track.sample(phase,14),right=track.sample(phase,-14);
  const r={...make(),distance:phase,lane:0,grounded:false,free:{...left,y:p.y+14},
    speed:28,verticalVelocity:-280,jumpY:14,travel:p.yaw-Math.PI/2,bearing:p.yaw-Math.PI/2};
  assert.equal(advanceHuman(r,track,road,.1,10,{...world,collision:()=>null}),0);
  assert(r.grounded&&!r.free&&Math.abs(r.lane)<.5);
}
for(const kind of [1,-1]){
  const j=track.edges.findIndex((v,i)=>i%2&&i>10&&v===kind&&track.edges[i-2]===kind&&track.edges[i+2]===kind);
  const r={...make(),lane:LANE_LIMIT,distance:TAU*j/track.edges.length};
  r.travel=r.bearing=road(r).yaw+1.1;
  r.heading=1.1;r.grounded=true;
  for(let k=0;k<9&&!r.free;k++)assert.equal(advanceHuman(r,track,road,1/144,10,world),0);
  if(kind===1){
    assert(r.scrape>0&&!r.free);
    const p=track.sample(r.distance,8.5);
    assert(world.collision(p,false));
    assert(!world.collision({...p,y:p.y+2},false));
  }else{
    assert(r.free&&!r.grounded);
    r.free.y=world.ground(r.free.x,r.free.z)+.001;
    r.verticalVelocity=-2;r.jumpY=.01;
    assert.equal(advanceHuman(r,track,road,1/144,10,world),1);
  }
}
console.log('Drift, contraesterço, três níveis de faíscas, '+tunnels+' túneis, '+drops+' pistas com queda e 38 arquivos de áudio OK.');
import {createProgress,feat} from '../src/achievements.js';
let saved;
const store={getItem:()=>saved,setItem:(k,v)=>{saved=v}};
const profile=createProgress(store);
const p={finished:true,feats:Object.values(feat).reduce((a,b)=>a|b,0)};
assert.equal(profile.watch(p).length,7);
assert.equal(profile.watch(p).length,0);
for(let i=0;i<32;i++)profile.finish(p,i,true,true,true);
assert.equal((createProgress(store).markup().match(/class="earned"/g)||[]).length,12);
console.log('12 conquistas persistentes e sem repetição OK.');
