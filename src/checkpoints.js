import {targetGate} from './air-crossing.js';
import {TAU} from './circuits.js';
import {ROAD_HALF} from './road.js';
import {safePhases} from './coaster.js';

export function makeGates(track){
  // Gate positions never split the optional branch or sit on a vertical loop.
  const phases=safePhases(track,[.125,.25,.42,.56,.70,.84].map(t=>t*TAU));
  for(const gap of track.crossings)phases[gap.gate]=gap.phase;
  return [...phases,TAU].map((phase,i)=>{
    const p=track.sample(phase);
    return {...p,air:track.crossings.find(g=>g.gate===i),phase,index:i,sin:Math.sin(p.yaw),cos:Math.cos(p.yaw)};
  });
}
export function crossesGate(a,b,g){
  const d=(a.x-g.x)*g.sin+(a.z-g.z)*g.cos;
  const travel=(b.x-a.x)*g.sin+(b.z-a.z)*g.cos;
  if(d>=0||d+travel<0)return false;
  const t=-d/travel;
  const lane=(a.x-g.x+t*(b.x-a.x))*g.cos-(a.z-g.z+t*(b.z-a.z))*g.sin;
  const height=a.y+(b.y-a.y)*t-g.y;
  if(g.air===true)return (lane/10.1)**2+(height/7)**2<=1;
  return Math.abs(lane)<=ROAD_HALF+.65&&height>=g.bank*lane-.65;
}
export function checkPass(r,gates,a,b,time=0){
  const route=gates[r.nextGate].air;
  const gate=targetGate(gates,r,time);
  const finish=crossesGate(a,b,gates.at(-1));
  const crossedStart=finish&&r.started&&r.distance-r.laps*TAU>TAU*.5;
  if(finish)r.started=true;
  if(crossesGate(a,b,gate)){
    if(route){
      if(!r.flying){r.missed=true;return false}
      r.stamina=r.air;r.missed=false;
      r.ring=(r.ring||0)+1;
      if(r.free)r.distance=r.laps*TAU+gate.phase;
      if(r.ring<route.rings.length)return false;
      r.ring=0;
    }
    r.nextGate++;
    r.missed=false;
    if(r.nextGate===gates.length){
      r.nextGate=0;
      r.laps++;
      return true;
    }
  }else if(!r.missed){
    const dx=b.x-gate.x,dz=b.z-gate.z;
    const nearby=dx*dx+dz*dz<120**2;
    const passed=dx*gate.sin+dz*gate.cos;
    const phase=(r.distance%TAU+TAU)%TAU;
    // A shortcut may skip a whole sector without ever approaching its gate.
    const skipped=phase>gate.phase+.004&&phase<5.99&&r.distance>0;
    const skippedFinish=r.nextGate===gates.length-1&&phase<.3&&r.distance>(r.laps+.8)*TAU;
    if((r.free&&nearby&&passed>3&&passed<90&&Math.abs(dx*gate.cos-dz*gate.sin)<54)||
      (!r.free&&(skipped||skippedFinish))||(r.nextGate<gates.length-1&&(r.nextGate>0||crossedStart)&&finish))r.missed=true;
  }
  return false;
}
export function scoredDistance(r,gates){
  const floor=r.nextGate?gates[r.nextGate-1].phase:0;
  const phase=(r.distance%TAU+TAU)%TAU;
  if(!r.nextGate&&phase>5.99)return r.laps*TAU+phase-TAU;
  return r.laps*TAU+Math.max(floor,Math.min(phase,gates[r.nextGate].air?.rings[r.ring||0]?.phase??gates[r.nextGate].phase));
}
export function gateCue(p,gate,position){
  const dx=gate.x-position.x,dz=gate.z-position.z;
  const angle=Math.atan2(dx,dz)-(position.yaw+p.heading);
  const arrow=['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(angle*4/Math.PI)+8)%8];
  return arrow+' '+(gate.phase===TAU?'CHEGADA':gate.air?'PORTAL AÉREO':'CHECKPOINT '+(gate.index+1))+' · '+Math.round(Math.hypot(dx,dz)*3)+' m';
}
