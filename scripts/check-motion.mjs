import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createCircuit,TAU} from '../src/circuits.js';
import {drivers} from '../src/drivers.js';
import {edgeAt,inTunnel} from '../src/environment.js';
import {manualSteer,chargeDrift,advanceHuman,angleDelta,driftTier} from '../src/handling.js';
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

const track=createCircuit(30),road=r=>track.sample(r.distance,r.lane);
for(const kind of [1,-1]){
  const j=track.edges.findIndex((v,i)=>i%2&&i>10&&v===kind);
  const r={...make(),lane:LANE_LIMIT,distance:TAU*j/track.edges.length};
  r.travel=r.bearing=road(r).yaw+1.1;
  const out=advanceHuman(r,track,road,1/144,10);
  assert.equal(out,kind===1?0:1);
  if(kind===1)assert(r.scrape>0);
}
console.log('Drift, contraesterço, três cargas, '+tunnels+' túneis, '+drops+' pistas com queda e 38 arquivos de áudio OK.');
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
