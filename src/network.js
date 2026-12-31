import {gridSeconds} from './start-clock.js';
import {Vector3} from 'three';
import {angleDelta} from './handling.js';
const values=['distance','lane','jumpY','heading','speed','trickTimer','boostTime','shield','recovery','driftTime','slideYaw','spin','spinTime','score','nitro','finishTime','ejectionSpin','stamina','slip','throttle','reserve','steals','collected','feats'];
const flags=['finished','drifting','shortcut','nitroActive','ejected','ai','flying','falling','braking','flightSpent','ghost','heavyKO'];
import {items,timers,traps} from './powers.js';
const clamp=(n,lo,hi)=>Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):0;
const round=n=>Math.round(n*1e6)/1e6;
export function netInput(i){
  return {pitch:clamp(i.pitch,-1,1),steer:clamp(i.steer,-1,1),accelerate:clamp(i.accelerate,0,1),brake:clamp(i.brake,0,1),
    look:!!i.look,turbo:!!i.turbo,jump:!!i.jump,drift:!!i.drift,trick:!!i.trick};
}
const dynamics=['bearing','travel','turnRate','verticalVelocity','surfaceV','grounded','jumpCharge','jumpHeldLast','trickHeldLast','airTime','pushSpeed','knockTime','driftSide','scrape','bounces','rebound','airRest','hitTimer','bend'];
export function packRace(S,done){
  return {seq:S.netFrame=(S.netFrame||0)+1,ack:S.racers.map(r=>r.ack||0),physics:S.racers.map(r=>r.ai?null:dynamics.map(k=>r[k]??null)),rings:S.racers.map(r=>r.ring||0),effects:S.racers.map(r=>timers.map(k=>round(r[k]||0))),motion:S.racers.map(r=>[r.laps,r.nextGate,!!r.missed,r.free?[r.free.x,r.free.y,r.free.z,r.travel,r.verticalVelocity].map(round):null]),wheels:S.racers.map(r=>Math.round((r.wheelInput||0)*100)),clock:S.time,count:S.countdown,done,message:S.racers.map(r=>r.noticeEnd>S.time?r.notice:''),
    k:S.racers.map(r=>[values.map(v=>round(r[v]||0)),flags.map(f=>!!r[f]),r.items.map(item=>items.indexOf(item)),
      r.ejected?[r.ejectionKartPosition.toArray(),r.ejectionDriverPosition.toArray()]:null]),
    c:S.crates.map(c=>round(c.respawn)),
    h:S.hazards.map(h=>[h.distance,h.lane,h.life,traps.indexOf(h.kind)]),
    m:S.missiles.map(m=>[m.position.toArray(),m.direction.toArray(),!!m.big,m.target.index,m.owner?.index,!!m.rear])};
}

export function readRace(S,data,pointAt,fx){
  if(!Array.isArray(data?.k)||data.k.length!==9||!Number.isFinite(data.clock)||!Number.isFinite(data.count))return false;
  if(!data.k.every(row=>Array.isArray(row)&&Array.isArray(row[0])&&row[0].length===values.length&&row[0].every(Number.isFinite)&&Array.isArray(row[1])&&Array.isArray(row[2])))return false;

  S.time=data.clock;S.countdown=data.count;
  const message=data.message?.[S.selected];
  if(message&&typeof message==='string'){S.message=message.slice(0,96);S.messageTime=.18}
  S.racers.forEach((r,i)=>{
    const [v,f,inventory,flight]=data.k[i];
    r.ring=clamp(data.rings?.[i],0,8)|0;
    r.wheelInput=clamp(data.wheels?.[i]/100,-1,1);
    const [laps,next,missed,xyz]=data.motion?.[i]||[0,0,false,null];
    r.laps=clamp(laps|0,0,3);r.nextGate=clamp(next|0,0,6);r.missed=!!missed;
    if(data.physics?.[i])dynamics.forEach((key,j)=>r[key]=data.physics[i][j]);
    r.free=Array.isArray(xyz)&&xyz.length===5&&xyz.every(Number.isFinite)?{x:xyz[0],y:xyz[1],z:xyz[2]}:null;
    if(r.free){r.travel=xyz[3];r.verticalVelocity=xyz[4]}
    timers.forEach((k,j)=>r[k]=clamp(data.effects?.[i]?.[j],0,10));
    const oldEject=r.ejected, oldShield=r.shield,oldSpin=r.spinTime;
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
    r.group.visible=!r.finished&&!(r.ejected&&r.heavyKO);

  });
  S.crates.forEach((c,i)=>{c.respawn=clamp(data.c?.[i],0,6.5);c.active=!c.respawn});
  S.hazards=(data.h||[]).slice(0,64).map(([d,l,life,k])=>({position:pointAt(d,l),life,kind:traps[k]}));
  S.missiles=(data.m||[]).slice(0,24).map(([p,d,big,index,owner,rear])=>({big:!!big,target:S.racers[index],owner:S.racers[owner],rear:!!rear,position:new Vector3().fromArray(p),direction:new Vector3().fromArray(d)}));
  return true;
}

// Play remote karts on a monotonic host timeline. Bursty arrivals change
// the target cushion gradually, never the start of an in-progress blend.
export function playback(){
  const queue=[];
  let time,lastArrival,lastStamp,jitter=0,lastSeq=-1;
  const stamp=s=>s.clock-s.count;
  const axes=['distance','lane','jumpY','heading','speed','slip','slideYaw','spin','trickTimer'].map(k=>values.indexOf(k));
  return {
    push(packet,arrival=performance.now()/1000){
      if(!Number.isFinite(packet?.seq)||packet.seq<=lastSeq||!Number.isFinite(stamp(packet))||!Array.isArray(packet.k)||packet.k.length!==9)return false;
      const t=stamp(packet);
      if(t<lastStamp)return false;
      // A host skip is a clock cut. Do not replay the discarded camera frames,
      // even if the next fast snapshot beats the reliable one to the client.
      if(lastStamp < -gridSeconds && t>=-gridSeconds && t-lastStamp>.2){
        queue.length=0;time=t;jitter=0;
      }else if(lastStamp!=null)jitter+=.12*(Math.min(.25,Math.abs(arrival-lastArrival-(t-lastStamp)))-jitter);
      lastSeq=packet.seq;lastStamp=t;lastArrival=arrival;
      queue.push(packet);
      if(queue.length>20)queue.shift();
      time??=t;
      return true;
    },
    sample(dt,local=-1){
      if(!queue.length)return;
      const last=queue.at(-1),lag=clamp(.068+2*jitter,.068,.17);
      const error=lastStamp-time-lag;
      time=Math.min(lastStamp,Math.max(lastStamp-.25,time+dt*clamp(1+error*3,.88,1.12)));
      while(queue.length>1&&stamp(queue[1])<=time)queue.shift();
      const a=queue[0],b=queue[1]||a;
      const f=clamp((time-stamp(a))/(stamp(b)-stamp(a)||1),0,1);
      const mix=(v,w)=>v+(w-v)*f;
      const out={...a,count:Math.max(0,-time),clock:Math.max(0,time),ack:last.ack};
      for(const key of ['k','motion','wheels','effects','physics','rings','message']){
        out[key]=a[key].slice();
        if(local>=0)out[key][local]=last[key][local];
      }
      if(a===b)return out;
      a.k.forEach(([v,flags,inv,ko],i)=>{
        const [w,next,,ko2]=b.k[i],xyz=a.motion[i][3],end=b.motion[i][3];
        if(i===local||!!xyz!==!!end||flags[4]!==next[4]||flags[2]!==next[2]||Math.abs(w[0]-v[0])>.1)return;
        const row=v.slice();
        for(const j of axes)row[j]=j===3?v[j]+angleDelta(w[j],v[j])*f:mix(v[j],w[j]);
        out.k[i]=[row,flags,inv,ko&&ko2?ko.map((p,k)=>p.map((x,j)=>mix(x,ko2[k][j]))):ko];
        if(xyz)out.motion[i]=[...a.motion[i].slice(0,3),xyz.map((x,j)=>j===3?x+angleDelta(end[j],x)*f:mix(x,end[j]))];
      });
      out.m=a.m.map((m,i)=>{
        const end=b.m[i];
        if(!end||end[3]!==m[3]||end[2]!==m[2])return m;
        return [m[0].map((x,j)=>mix(x,end[0][j])),...m.slice(1)];
      });
      return out;
    }
  };
}
