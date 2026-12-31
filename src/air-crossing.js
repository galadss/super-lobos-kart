// Distances are measured along the final road, after loops are inserted.
// Each opening replaces an existing checkpoint with a flight route.
const sections={
  9:[[3,3003,372,5]],
  14:[[2,2436,174,3]],
  16:[[5,3445,252,4]],
  19:[[1,1197,288,5],[5,4498,306,5]],
  28:[[0,638,150,3]]
};
const tau=Math.PI*2;
export function buildCrossings(track){
  const step=track.length/(Math.ceil(track.length/3)*2);
  track.crossings=(sections[track.index]||[]).map(([gate,center,width,count])=>{
    // Quantize both ends to pavement triangles for matching visual and collision edges.
    const start=Math.round((center-width/2)/step)*step;
    const end=Math.round((center+width/2)/step)*step;
    const mid=(start+end)/2,phase=track.phaseForUnits(mid),point=track.sample(phase);
    const rings=Array.from({length:count},(_,i)=>{
      const d=start+(end-start)*(i+.5)/count;
      const angle=track.phaseForUnits(d),p=track.sample(angle);
      const wave=track.index===9?[0,15,0,-15,0][i]:0;
      const moving=i>0&&i<count-1&&(i%2===1||track.index===19);
      return {...p,d,phase:angle,wave,moving,sin:Math.sin(p.yaw),cos:Math.cos(p.yaw),index:gate};
    });
    return {gate,start,end,mid,phase,point,rings,exit:track.sample(track.phaseForUnits(end))};
  });
}
export function inGap(track,d,pad=0){
  return track.crossings?.some(g=>d>g.start-pad&&d<g.end+pad);
}
export function laneDistance(track,r){
  return (r.distance%tau+tau)%tau/tau*track.length;
}
export function approachGap(track,r){
  if(!track.crossings?.length)return;
  const d=laneDistance(track,r);
  return track.crossings.find(g=>d>=g.start-170&&d<=g.end+35);
}
export function ringOffset(ring,time){
  return ring.wave+(ring.moving?4.2*Math.sin(time*1.35+ring.d):0);
}
export function airTarget(ring,time){
  const offset=ringOffset(ring,time);
  return {...ring,x:ring.x+ring.cos*offset,z:ring.z-ring.sin*offset,y:ring.y+3.4,air:true};
}
export function targetGate(gates,r,time){
  const gate=gates[r.nextGate];
  return gate.air?airTarget(gate.air.rings[r.ring||0]||gate.air.rings[0],time):gate;
}
export function airCue(track,r,time){
  if(!track.crossings?.length||r.ejected)return '';
  const g=approachGap(track,r);
  if(!g)return '';
  if(r.nextGate===g.gate+1&&r.flying&&r.free){
    const e=g.exit;
    const dx=e.x-r.free.x,dz=e.z-r.free.z;
    const turn=Math.atan2(dx,dz)-r.travel;
    return dx*Math.sin(e.yaw)+dz*Math.cos(e.yaw)<=0?'POUSE AGORA • PULO':
      (Math.sin(turn)>.14?'↖ ':Math.sin(turn)<-.14?'↗ ':'↑ ')+'PISTA • '+Math.round(Math.hypot(dx,dz)*3)+' m';
  }
  if(r.nextGate!==g.gate)return '';
  const left=g.start-laneDistance(track,r);
  if(r.free){
    const goal=airTarget(g.rings[r.ring||0],time);
    const dx=goal.x-r.free.x,dz=goal.z-r.free.z;
    const yaw=Math.atan2(dx,dz)-r.travel;
    const arrow=['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(yaw*4/Math.PI)+8)%8];
    const alt=goal.y-r.free.y;
    if(!r.flying&&r.stamina>.55&&!r.flightSpent)return 'ATIVE O VOO • PULO';
    return arrow+(r.missed?' VOLTE • ANEL ':' ANEL ')+((r.ring||0)+1)+'/'+g.rings.length+' • '+Math.round(Math.hypot(dx,dz)*3)+' m'+(Math.abs(alt)>4?(alt>0?' • SUBA':' • DESÇA'):'');
  }
  if(left>26)return 'VOO OBRIGATÓRIO • '+Math.round(left*3)+' m';
  return 'PULO DUPLO AGORA';
}
// AI drives in track coordinates. Spend real flight energy while spanning the
// missing road and let the usual gravity and suspension take over at the exit.
export function flyAI(r,g,d,dt,time){
  if(r.nextGate===g.gate&&d>=g.start-14&&!r.flying){
    r.flying=true;r.grounded=false;r.drifting=false;r.bounces=r.rebound=0;
    r.verticalVelocity=10;r.airTime=0;r.jumpCharge=.48;
  }
  if(!r.flying)return false;
  if(d>g.end+2||r.stamina<=0){
    r.flying=false;r.verticalVelocity=-2;return false;
  }
  // Aim at the next opening, including its lateral oscillation.
  const ring=g.rings.find(o=>o.d>d);
  const aim=ring?ringOffset(ring,time):0;
  const limit=dt*30;
  r.lane+=Math.max(-limit,Math.min(limit,aim-r.lane));
  r.airTime+=dt;r.stamina=Math.max(0,r.stamina-dt);
  r.verticalVelocity=10*Math.exp(-r.airTime*3.2);
  r.jumpY+=r.verticalVelocity*dt;
  return true;
}
export function chargeApproach(track,r){
  const g=approachGap(track,r);
  if(!g||r.free||r.nextGate!==g.gate)return g;
  const d=laneDistance(track,r);
  if(d>=g.start-65&&d<g.start-15&&r.grounded){
    r.stamina=r.air;
    if(!r.braking&&r.speed>1)r.speed=Math.max(r.speed,5);
  }
  return g;
}
export function resetAirRun(r,g,track){
  r.ring=0;r.free=null;r.rebound=0;r.bounces=0;r.jumpY=0;
  r.flying=false;r.verticalVelocity=0;r.grounded=true;
  r.distance=r.laps*tau+track.phaseForUnits(g.start-92);
  r.previousDistance=r.distance;r.shortcut=false;r.missed=false;
  r.lane=r.targetLane=0;r.travel=r.bearing=track.sample(r.distance).yaw;
  r.heading=r.slip=r.turnRate=r.pushSpeed=0;r.surfaceV=null;
  r.speed=r.max*.55;r.stamina=r.air;r.flightSpent=false;
}
