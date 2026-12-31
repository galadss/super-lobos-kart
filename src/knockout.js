export const KO_TIME=1.65;
export const PROTECTION=3;

// Only change the effect of an existing collision KO. A hard ram can
// throw a slow victim over the edge, so retain the initiating impact.
export function heavyCollision(r,missile,time){
  return !missile && (r.speed>=6 || r.verticalVelocity<=-22 ||
    (!!r.knockSource && r.hardRamUntil>time));
}

export function returnToRace(r,road,speedScale){
  r.falling=r.ejected=false;
  r.heavyKO=false;r.hardRamUntil=0;
  r.speed=r.max*.43;
  r.recovery=PROTECTION;
  r.ghost=true;
  r.trackHitCooldown=.85;
  r.bounces=r.rebound=r.airTime=0;
  r.flightSpent=true;
  r.jumpCharge=.48;
  r.jumpY=.82;
  r.grounded=false;
  r.verticalVelocity=-.8;
  r.travel=r.bearing=road.yaw;
  r.surfaceV=r.ai?0:r.speed*(road.grade||0)*speedScale;
  r.group.userData.ejectedSprite.visible=false;
}
export function tickProtection(r,dt){
  r.recovery=Math.max(0,r.recovery-dt);
  if(r.recovery<1e-8){r.recovery=0;r.ghost=false}
}
export const blinkOff=r=>r.ghost&&r.recovery>0&&((PROTECTION-r.recovery)*3)%1>.72;
export const canTarget=r=>!r.finished&&!r.ejected&&!r.ghost;
