import {Vector3} from 'three';
import {angleDelta} from './handling.js';
const values=['distance','lane','jumpY','heading','speed','trickTimer','boostTime','shield','recovery','driftTime','slideYaw','spin','spinTime','score','nitro','finishTime','ejectionSpin','stamina','slip','throttle','reserve','steals','collected','feats'];
const flags=['finished','drifting','shortcut','nitroActive','ejected','ai','flying','falling','braking','flightSpent','ghost'];
import {items,timers,traps} from './powers.js';
const clamp=(n,lo,hi)=>Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):0;
const round=n=>Math.round(n*1e6)/1e6;
export function netInput(i){
  return {pitch:clamp(i.pitch,-1,1),steer:clamp(i.steer,-1,1),accelerate:clamp(i.accelerate,0,1),brake:clamp(i.brake,0,1),
    look:!!i.look,turbo:!!i.turbo,jump:!!i.jump,drift:!!i.drift,trick:!!i.trick};
}
export function packRace(S,done){
  return {rings:S.racers.map(r=>r.ring||0),effects:S.racers.map(r=>timers.map(k=>round(r[k]||0))),motion:S.racers.map(r=>[r.laps,r.nextGate,!!r.missed,r.free?[r.free.x,r.free.y,r.free.z,r.travel,r.verticalVelocity].map(round):null]),wheels:S.racers.map(r=>Math.round((r.wheelInput||0)*100)),clock:S.time,count:S.countdown,done,message:S.racers.map(r=>r.noticeEnd>S.time?r.notice:''),
    k:S.racers.map(r=>[values.map(v=>round(r[v]||0)),flags.map(f=>!!r[f]),r.items.map(item=>items.indexOf(item)),
      r.ejected?[r.ejectionKartPosition.toArray(),r.ejectionDriverPosition.toArray()]:null]),
    c:S.crates.map(c=>round(c.respawn)),
    h:S.hazards.map(h=>[h.distance,h.lane,h.life,traps.indexOf(h.kind)]),
    m:S.missiles.map(m=>[m.position.toArray(),m.direction.toArray(),!!m.big,m.target.index])};
}

export function readRace(S,data,pointAt,fx){
  if(!Array.isArray(data?.k)||data.k.length!==9||!Number.isFinite(data.clock)||!Number.isFinite(data.count))return false;
  if(!data.k.every(row=>Array.isArray(row)&&Array.isArray(row[0])&&row[0].length===values.length&&row[0].every(Number.isFinite)&&Array.isArray(row[1])&&Array.isArray(row[2])))return false;
  const previous=S.time;
  S.time=data.clock;S.countdown=data.count;
  const message=data.message?.[S.selected];
  if(message&&typeof message==='string'){S.message=message.slice(0,96);S.messageTime=.18}
  S.racers.forEach((r,i)=>{
    const [v,f,inventory,flight]=data.k[i];
    r.ring=clamp(data.rings?.[i],0,4)|0;
    r.wheelInput=clamp(data.wheels?.[i]/100,-1,1);
    const [laps,next,missed,xyz]=data.motion?.[i]||[0,0,false,null];
    r.laps=clamp(laps|0,0,3);r.nextGate=clamp(next|0,0,6);r.missed=!!missed;
    const wasFree=r.free,oldTravel=r.travel;
    r.free=Array.isArray(xyz)&&xyz.length===5&&xyz.every(Number.isFinite)?{x:xyz[0],y:xyz[1],z:xyz[2]}:null;
    if(r.free){r.travel=xyz[3];r.verticalVelocity=xyz[4]}
    timers.forEach((k,j)=>r[k]=clamp(data.effects?.[i]?.[j],0,10));
    const oldEject=r.ejected, oldShield=r.shield,oldSpin=r.spinTime;
    const from={distance:r.distance,lane:r.lane,heading:r.heading,slip:r.slip,jumpY:r.jumpY};
    values.forEach((key,j)=>r[key]=v[j]);
    flags.forEach((key,j)=>r[key]=!!f[j]);
    r.items=[items[inventory[0]]||null,items[inventory[1]]||null];
    if(flight&&r.ejected){
      r.ejectionKartPosition.fromArray(flight[0]);
      r.ejectionDriverPosition.fromArray(flight[1]);
    }
    if(r.ejected&&!oldEject)fx.burst(r.ejectionKartPosition,'ko',r);
    if(r.shield>0&&!oldShield)fx.burst(r.group.position,'shield',r);
    if(r.spinTime>0&&!oldSpin)fx.burst(r.group.position,'banana',r);
    r.group.visible=!r.finished;
    if(!r.free&&!wasFree&&!data.done&&previous>0&&!r.ejected&&!oldEject&&Math.abs(r.distance-from.distance)<.1)
      r.smooth={from,to:{distance:r.distance,lane:r.lane,heading:r.heading,slip:r.slip,jumpY:r.jumpY},t:0,duration:clamp(data.clock-previous,.025,.085)};
    else if(r.free&&wasFree&&!data.done&&!r.ejected&&!oldEject){
      r.smooth={start:wasFree,end:{...r.free},yaw:oldTravel,targetYaw:r.travel,t:0,duration:clamp(data.clock-previous,.025,.085)};
    }else r.smooth=null;
  });
  S.crates.forEach((c,i)=>{c.respawn=clamp(data.c?.[i],0,6.5);c.active=!c.respawn});
  S.hazards=(data.h||[]).slice(0,64).map(([d,l,life,k])=>({position:pointAt(d,l),life,kind:traps[k]}));
  S.missiles=(data.m||[]).slice(0,24).map(([p,d,big,index])=>({big:!!big,target:S.racers[index],position:new Vector3().fromArray(p),direction:new Vector3().fromArray(d)}));
  return true;
}
export function interpolatePack(S,dt){
  for(const r of S.racers){
    if(!r.smooth)continue;
    const s=r.smooth;
    s.t=Math.min(1,s.t+dt/s.duration);
    if(s.start){
      for(const k of ['x','y','z'])r.free[k]=s.start[k]+(s.end[k]-s.start[k])*s.t;
      r.travel=s.yaw+angleDelta(s.targetYaw,s.yaw)*s.t;
      if(s.t===1)r.smooth=null;
      continue;
    }
    for(const key of ['lane','jumpY','distance'])r[key]=s.from[key]+(s.to[key]-s.from[key])*s.t;
    r.slip=s.from.slip+(s.to.slip-s.from.slip)*s.t;
    r.heading=s.from.heading+angleDelta(s.to.heading,s.from.heading)*s.t;
    if(s.t===1)r.smooth=null;
  }
}
