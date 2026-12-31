import {touchDown} from './impacts.js';
import {LANE_LIMIT} from './road.js';

const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const approach=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));

// HUD units are 20 km/h. This ceiling also applies to stacked power-ups.
export const SPEED_CAP=15;
const finite=(x,limit)=>Number.isFinite(x)?clamp(x,-limit,limit):0;
export function limitMotion(r){
  r.speed=Math.max(0,finite(r.speed,SPEED_CAP));
  r.pushSpeed=finite(r.pushSpeed,38);
  r.verticalVelocity=finite(r.verticalVelocity,150);
  if(r.surfaceV!=null)r.surfaceV=finite(r.surfaceV,100);
  if(r.free&&!(Math.abs(r.free.x)<1e5&&Math.abs(r.free.y)<1e5&&Math.abs(r.free.z)<1e5)){
    r.free=null;r.grounded=true;r.flying=false;r.jumpY=r.verticalVelocity=r.speed=0;
  }
  if(!(Math.abs(r.distance)<1e5))r.distance=Math.abs(r.previousDistance)<1e5?r.previousDistance:0;
  if(!(Math.abs(r.lane)<1e3))r.lane=0;
  if(!Number.isFinite(r.travel)&&r.travel!=null)r.travel=r.bearing=null;
}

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
  const limit=r.max*pace*(r.slow>0?.62:1)*(1-loss)+(boost?2.8*(r.index===2?1.35:1):0)+(nitro?2.7:0);
  const stunned=r.knockTime>0 || r.spinTime>0;
  if(brake>0)r.speed=Math.max(0,r.speed-dt*(1.6+3*brake));
  else if(r.speed>limit)r.speed=Math.max(limit,r.speed-4.8*dt);
  else {
    const power=throttle*torque+(nitro?3.75:0)+(boost?2.6:0);
    const drag=power>0 ? 0 : 1.12;
    const penalty=(r.hitTimer>0?1.1:0)+(stunned?1.4:0);
    r.speed=clamp(r.speed+((stunned?0:power)-drag-penalty)*dt,0,limit);
  }
  limitMotion(r);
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
  const effective=r.spinTime>0 ? 0 : r.knockTime>0 ? .12 : r.oil>0?.42:1;
  const rate=(4.3+6.5*grip)*(r.drifting?1.3:1)*Math.min(1,r.speed*.82);
  r.turnRate=approach(r.turnRate,input*rate*effective,6+grip*14,dt);
  const slide=-curve*(1-grip)*speed*speed*(r.drifting ? .7 : 3.5);
  const before=r.lane;
  const after=before+(r.turnRate+slide+r.pushSpeed)*dt;
  r.lane=after;
  r.steerSpeed=(r.lane-before)/dt;
  r.heading=approach(r.heading,r.turnRate*(r.drifting?.025:.012),12,dt);
  r.slideYaw=approach(r.slideYaw,r.knockTime>0?clamp(r.pushSpeed*.065,-.78,.78):0,13,dt);
  r.spinTime=Math.max(0,r.spinTime-dt);
  r.spin=r.spinTime>0 ? Math.PI*2*(1-r.spinTime/.68) : 0;
  r.pushSpeed*=Math.exp(-(r.knockTime>0?1.85:6.5)*dt);
  const atEdge=Math.abs(after)>LANE_LIMIT;
  r.knockTime=Math.max(0,r.knockTime-dt);
  return atEdge?Math.sign(after):0;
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
  const canSteer=r.knockTime>0?.12:r.spinTime>0?0:r.oil>0?.42:1;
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
  if(r.flying)target=input*2.65;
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

// A road coordinate is only valid while tyres have a supporting surface.
// In the air, XYZ is authoritative and progress is reacquired on touchdown.
export function advanceHuman(r,track,pointAt,dt,scale,world){
  limitMotion(r);
  if(!(dt>0&&dt<=.25))return 0;
  if(r.travel==null)r.travel=r.bearing=pointAt(r).yaw;
  const here=pointAt(r),step=r.speed*dt*scale;
  const sideSpeed=r.pushSpeed;
  r.pushSpeed*=Math.exp(-(r.knockTime>0?1.85:6.5)*dt);
  r.knockTime=Math.max(0,r.knockTime-dt);
  if(here.loop&&!r.free&&r.grounded){
    const turn=angleDelta(r.travel,here.yaw);
    r.distance+=track.phaseForUnits(step*Math.cos(turn));
    // The loop has a continuous raised ribbon on either side.
    r.lane=clamp(r.lane+step*Math.sin(turn)+dt*sideSpeed,-7.54,7.54);
    return 0;
  }
  const prev=r.free||here;
  const dx=step*Math.sin(r.travel)+sideSpeed*dt*Math.cos(here.yaw);
  const dz=step*Math.cos(r.travel)-sideSpeed*dt*Math.sin(here.yaw);
  const next={x:prev.x+dx,z:prev.z+dz,y:prev.y};
  const airborne=!r.grounded&&r.grounded!==undefined;
  if(airborne){
    if(!r.free){
      r.verticalVelocity=finite(r.verticalVelocity+(r.surfaceV||0),150);
      if(here.loop){
        const along=r.speed*scale;
        r.verticalVelocity=along*Math.sin(here.pitch)+r.verticalVelocity*Math.cos(here.pitch);
        if(Math.cos(here.pitch)<0)r.travel=r.bearing=angleDelta(r.travel,Math.PI);
        r.speed*=Math.abs(Math.cos(here.pitch));
      }
    }
    next.y+=(r.free?0:r.jumpY)+r.verticalVelocity*dt;
  }
  if(!airborne){
    const ahead=track.sample(r.distance+track.phaseForUnits(step*Math.cos(r.heading)));
    if(ahead.loop){
      r.distance+=track.phaseForUnits(step*Math.cos(r.heading));
      return 0;
    }
  }
  let surface=world.surface(next.x,next.z,next.y);
  const hit=world.collision(next,airborne||!surface);
  if(hit){
    if(!surface&&hit.type!=='rail'&&hit.type!=='roof'){
      r.free=next;
      return Math.sign(r.lane)||1;
    }
    // Slide along the face rather than clamping to a notional lane width.
    if(Math.abs(hit.y)>.7){
      next.y=prev.y;
      r.verticalVelocity=0;
    }else{
      const into=Math.min(0,dx*hit.x+dz*hit.z);
      next.x+=hit.x*(.04-into);
      next.z+=hit.z*(.04-into);
      // Subtract the inward component. A falling kart cannot turn a wall into a booster.
      r.speed=Math.max(0,r.speed+into*.33);
      r.pushSpeed=0;
      r.scrape=.18;
      surface=world.surface(next.x,next.z,next.y);
    }
  }
  // Don't transfer to an unrelated deck when two roads overlap vertically.
  if(!airborne&&surface&&Math.abs(surface.y-prev.y)>.28+Math.hypot(dx,dz)*(1.8+Math.abs(here.grade||0)))surface=null;
  const slope=surface?(surface.y-prev.y)/dt:0;
  const crest=!hit&&r.scrape<=0&&!airborne&&surface&&r.surfaceV!=null&&r.surfaceV-slope>Math.max(.55,34*dt);
  if(crest||(!surface&&!airborne)){
    r.verticalVelocity=r.surfaceV||0;
    next.y+=r.verticalVelocity*dt;
    r.airTime=0;r.jumpCharge=.48;r.flightSpent=false;
  }
  // Sweep the entire displacement before accepting the end point. The
  // fallback handles sub-pixel seams between analytical and rendered heights.
  const origin=r.free?prev:{...prev,y:prev.y+Math.max(.035,r.jumpY||0)};
  const crossing=(airborne||crest||!surface)&&world.sweep?.(origin,next);
  if(crossing?.kind==='shell'){
    const {normal:n,t}=crossing;
    // Move only up to the first impact, keep the tangential velocity.
    for(const k of ['x','y','z'])next[k]=origin[k]+(next[k]-origin[k])*t+n[k]*.003;
    const into=Math.min(0,(dx*n.x+dz*n.z)/dt+r.verticalVelocity*n.y);
    r.verticalVelocity-=1.12*into*n.y;
    // Remove the inward component without converting a fall into thrust.
    r.speed=clamp(r.speed-into*(Math.sin(r.travel)*n.x+Math.cos(r.travel)*n.z)/scale,0,r.speed);
    limitMotion(r);
    r.pushSpeed=0;r.scrape=.12;
    if(n.y<-.25)r.flying=false;
    r.free=next;r.grounded=false;r.jumpY=.01;
    return 0;
  }
  if(crossing)surface=crossing;
  const before=airborne&&!crossing&&surface?world.surface(prev.x,prev.z,prev.y):null;
  const landed=crossing||(surface&&next.y<=surface.y+.008&&
    prev.y>=(before?.y??surface.y)-.035&&next.y-surface.y<=prev.y-(before?.y??surface.y));
  if(surface&&(!crest||crossing)&&(!airborne||landed)){
    const delta=angleDelta(surface.phase,r.distance);
    r.distance+=delta;
    if(r.free)r.previousDistance=r.distance;
    r.lane=surface.lane;r.shortcut=surface.shortcut;
    r.free=null;
    const road=pointAt(r);
    r.surfaceV=hit?null:finite(slope,100);
    if(airborne){
      const along=r.travel-road.yaw;
      const grade=road.grade||0,bank=road.bank||0;
      const n=crossing?.normal;
      const rise=n&&n.y>.18?-(dx*n.x+dz*n.z)/(dt*n.y):r.speed*scale*(grade*Math.cos(along)+bank*Math.sin(along));
      r.surfaceV=finite(rise,100);
      touchDown(r,road.loop?0:(rise-r.verticalVelocity)/Math.hypot(1,grade,bank));
    }else r.grounded=true;
    r.heading=angleDelta(r.bearing,road.yaw);
    return 0;
  }
  r.free=next;
  r.grounded=false;
  r.drifting=false;r.driftSide=0;
  r.heading=angleDelta(r.bearing,r.travel);
  r.jumpY=surface?Math.max(.01,next.y-surface.y):.01;
  const floor=world.ground(next.x,next.z);
  if(next.y<=floor){
    next.y=floor;
    return Math.sign(r.lane)||1;
  }
  return 0;
}
