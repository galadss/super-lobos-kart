import {edgeAt} from './environment.js';
import {clampLane,LANE_LIMIT} from './road.js';

const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const approach=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));

// Keep the tachometer and engine sound in step for every motor/driver kit.
export function gearFor(r){
  const ratio=r.speed/r.max;
  return ratio<.28?1:ratio<.49?2:ratio<.7?3:ratio<.91?4:5;
}

// Shared by all nine karts. The torque at launch only matters below 40 km/h.
// One speed unit corresponds to 20 km/h in the HUD.
export function applyEngine(r,dt,throttle,brake,nitro,pace=1) {
  const launch=clamp((2-r.speed)/.8,0,1);
  const torque=(.44+.17*r.accel)*(1-launch)+(.28+.028*r.launch**2)*launch;
  const boost=r.boostTime>0;
  // Tyre scrub costs 6% on entry and up to 18% at full lock.
  // Apply propulsion bonuses separately so nitro still works mid-slide.
  const loss=r.drifting ? .06+.12*clamp(Math.abs(r.slip||0)/.66,0,1)
                        : r.bend*(10.5-r.handling)*.017;
  const limit=r.max*pace*(1-loss)+(boost?2.8*(r.index===2?1.35:1):0)+(nitro?2.7:0);
  const stunned=r.knockTime>0 || r.spinTime>0;
  if(brake>0)r.speed=Math.max(0,r.speed-dt*(1.6+3*brake));
  else if(r.speed>limit)r.speed=Math.max(limit,r.speed-4.8*dt);
  else {
    const power=throttle*torque+(nitro?3.75:0)+(boost?2.6:0);
    const drag=power>0 ? 0 : 1.12;
    const penalty=(r.hitTimer>0?1.1:0)+(stunned?1.4:0);
    r.speed=clamp(r.speed+((stunned?0:power)-drag-penalty)*dt,0,limit);
  }
}

// AI chooses a line in track coordinates. Humans steer in world coordinates.
export function driveAI(r,track,input,dt) {
  const next=track.sample(r.distance+track.phaseForUnits(12)).yaw;
  const previous=track.sample(r.distance-track.phaseForUnits(12)).yaw;
  const curve=clamp(Math.sin(next-previous)/.116,-1,1);
  r.bend=Math.abs(curve);
  r.roadSteer=curve;
  const grip=r.handling/10;
  const speed=Math.min(1.3,r.speed/8);
  const effective=r.spinTime>0 ? 0 : r.knockTime>0 ? .12 : 1;
  const rate=(4.3+6.5*grip)*(r.drifting?1.3:1)*Math.min(1,r.speed*.82);
  r.turnRate=approach(r.turnRate,input*rate*effective,6+grip*14,dt);
  const slide=-curve*(1-grip)*speed*speed*(r.drifting ? .7 : 3.5);
  const before=r.lane;
  const after=before+(r.turnRate+slide+r.pushSpeed)*dt;
  r.lane=clampLane(after);
  r.steerSpeed=(r.lane-before)/dt;
  r.heading=approach(r.heading,r.turnRate*(r.drifting?.025:.012),12,dt);
  r.slideYaw=approach(r.slideYaw,r.knockTime>0?clamp(r.pushSpeed*.065,-.78,.78):0,13,dt);
  r.spinTime=Math.max(0,r.spinTime-dt);
  r.spin=r.spinTime>0 ? Math.PI*2*(1-r.spinTime/.68) : 0;
  r.pushSpeed*=Math.exp(-(r.knockTime>0?1.85:6.5)*dt);
  const knockedOut=r.knockTime>0 && Math.abs(after)>LANE_LIMIT && r.pushSpeed*after>0;
  r.knockTime=Math.max(0,r.knockTime-dt);
  return knockedOut?Math.sign(after):0;
}


export function angleDelta(a,b){
  return Math.atan2(Math.sin(a-b),Math.cos(a-b));
}

// Drift is a held action. Only a deliberate release counts for the badge.
export function updateDrift(r,held,disabled){
  const ready=r.grounded&&!disabled&&r.speed>=(r.drifting?1:1.6);
  const released=r.drifting&&ready&&!held;
  const tier=released?driftTier(r.driftTime):0;
  if(!r.drifting||!ready||!held){
    r.driftSide=0;
    r.driftTime=0;
  }
  r.drifting=ready&&!!held;
  return tier;
}

// The velocity vector only turns through steering and tyre slip. The curve
// is a coordinate system for progress, surface sampling and road boundaries.
export function manualSteer(r,input,dt,road){
  if(r.bearing==null)r.travel=r.bearing=road.yaw;
  const grip=r.handling/10;
  const speed=Math.min(1.35,r.speed/8);
  const canSteer=r.knockTime>0?.12:r.spinTime>0?0:1;
  const maxRate=(1.53+.62*grip)/(1+.94*speed*speed);
  // In a slide the rear tyres lose lateral grip. The front axle steers
  // the path, the body rotates into the bend faster than the velocity.
  // Positive input is left in the game's XZ coordinate system.
  if(r.drifting&&!r.driftSide&&Math.abs(input)>.12){
    r.driftSide=Math.sign(input);
    // Do not carry an opposite yaw rate into a newly locked slide.
    if(r.turnRate*r.driftSide<0)r.turnRate=0;
  }
  if(!r.drifting)r.driftSide=0;
  const side=r.driftSide||0;
  let target=input*maxRate*(r.index===3?1.18:1)*Math.min(1,r.speed*.86);
  if(r.drifting&&!side)target=0;
  let slipTarget=0;
  if(side){
    // Countersteering unloads the front axle without swapping the tail.
    const into=clamp(input*side,-1,1);
    // The stick adjusts curvature, never the sign. Even at full counter-
    // steer the nose stays turned in. Scale yaw rate by speed (omega = v/R).
    const skill=.90+.016*r.drift;
    const curvature=into>0?1+.9*into:1+.75*into;
    // A short gear and a slower kart must still be able to take a hairpin.
    const arcRate=Math.max(r.speed*.18,Math.min(r.speed*.24,.94));
    target=side*Math.min(2.2+.45*grip,arcRate*skill*curvature);
    slipTarget=side*(.41+.25*into);
  }
  r.turnRate=approach(r.turnRate,target*canSteer,side?9+grip*5:target===0?25:10+grip*5,dt);
  r.travel=angleDelta(r.travel+r.turnRate*dt,0);
  r.slip=approach(r.slip||0,slipTarget,side?10+r.drift*.55:19,dt);
  r.bearing=angleDelta(r.travel+r.slip,0);
  r.heading=angleDelta(r.bearing,road.yaw);
  r.bend=Math.min(1,Math.abs(r.turnRate));
  r.steerSpeed=r.speed*10*Math.sin(angleDelta(r.travel,road.yaw))+r.pushSpeed;
  r.slideYaw=approach(r.slideYaw,r.knockTime>0?clamp(r.pushSpeed*.065,-.78,.78):0,14,dt);
  r.spinTime=Math.max(0,r.spinTime-dt);
  r.spin=r.spinTime>0?Math.PI*2*(1-r.spinTime/.68):0;
}

export const driftTier=t=>t>=1.75?3:t>=1.05?2:t>=.42?1:0;

export function chargeDrift(r,dt){
  if(!r.drifting||!r.driftSide||r.scrape>0)return;
  const slide=clamp((Math.abs(r.slip)-.125)/.29,0,1);
  const load=clamp(Math.abs(r.turnRate)*1.35,0,1)*clamp((r.speed-2.5)/2,0,1);
  r.driftTime=Math.min(4,r.driftTime+dt*slide*load*(.55+r.drift*.08)*(r.index===0?1.35:1));
}

export function advanceHuman(r,track,pointAt,dt,scale){
  const here=pointAt(r),step=r.speed*dt*scale;
  if(here.loop){
    // A vertical tangent cannot be projected onto the XZ plane.
    const turn=angleDelta(r.travel,here.yaw);
    r.distance+=track.phaseForUnits(step*Math.cos(turn));
    r.lane=clampLane(r.lane+step*Math.sin(turn)+dt*r.pushSpeed);
    r.pushSpeed*=Math.exp(-5*dt);
    r.knockTime=Math.max(0,r.knockTime-dt);
    return 0;
  }
  const x=here.x+step*Math.sin(r.travel)+r.pushSpeed*dt*Math.cos(here.yaw);
  const z=here.z+step*Math.cos(r.travel)-r.pushSpeed*dt*Math.sin(here.yaw);
  const probe={distance:r.distance,lane:r.lane,shortcut:r.shortcut};
  // Solve for the closest point on the same piece of asphalt. Projecting
  // a world displacement prevents bends from dragging the kart around.
  let end=here;
  for(let i=0;i<3&&!end.loop;i++){
    const dx=x-end.x,dz=z-end.z;
    const cos=Math.cos(end.yaw),sin=Math.sin(end.yaw);
    probe.distance+=track.phaseForUnits(dx*sin+dz*cos);
    probe.lane+=dx*cos-dz*sin;
    end=pointAt(probe);
  }
  r.distance=probe.distance;
  r.heading=angleDelta(r.bearing,end.yaw);
  r.pushSpeed*=Math.exp(-(r.knockTime>0?1.85:6.5)*dt);
  const side=Math.sign(probe.lane);
  const outside=Math.abs(probe.lane)>LANE_LIMIT;
  const launch=outside&&r.knockTime>0&&r.pushSpeed*side>0;
  r.knockTime=Math.max(0,r.knockTime-dt);
  r.lane=clampLane(probe.lane);
  if(!outside)return 0;
  const edge=edgeAt(track,r.distance,side);
  if(edge<0&&!r.flying&&r.recovery<=0&&r.shield<=0)return side;
  if(!edge&&launch)return side;
  if(edge>0&&launch)r.pushSpeed*=-.24;
  // A barrier touch costs speed. Never point the kart along the track
  // automatically. A severe impact can throw it off the circuit.
  const normal=side*Math.sin(angleDelta(r.travel,end.yaw));
  if(!edge&&r.speed*normal>4.5 && r.recovery<=0 && r.shield<=0)return side;
  if(normal>0){
    r.speed=Math.max(0,r.speed-dt*Math.min(1,r.speed/3)*(2.6+12*normal));
    r.scrape=.22;
  }
  return 0;
}
