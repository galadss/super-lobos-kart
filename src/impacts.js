// Weight is a handling rating. Include the common chassis in the effective mass.
export const mass=r=>(.55+.08*(r.weight??5.5))*(r.ballast>0?2:1);
export function impulse(a,b,closing){
  const ia=a.shield>0?0:1/mass(a),ib=b.shield>0?0:1/mass(b);
  const share=ia+ib?ia/(ia+ib):.5;
  // Low-speed rubbing absorbs the normal velocity. Shields reflect it.
  const e=a.shield>0||b.shield>0?1:Math.min(.68,Math.max(0,(closing-2)*.045));
  const delta=ia+ib?(1+e)*Math.max(0,closing):0;
  return {share,loss:delta*share,gain:delta*(1-share)};
}

export function jump(r){
  r.grounded=false;r.verticalVelocity=7;r.jumpY=.025;r.airTime=0;
  r.jumpCharge=0;r.bounces=0;r.rebound=0;
}
export function gravity(r,dt,held){
  if(r.grounded)return;
  r.airTime+=dt;
  const charge=held&&!r.bounces&&!r.flightSpent?Math.min(dt,Math.max(0,.16-r.jumpCharge)):0;
  r.jumpCharge+=charge;
  r.verticalVelocity+=10*charge-34*dt;
}

// Store the impulse until the next simulation tick. This leaves one real
// tyre contact, so drift or a deliberate jump can absorb the suspension.
export function touchDown(r,closing){
  const count=r.bounces||0;
  const speed=count===0&&closing>4.5?Math.min(5.3,closing*.32/Math.sqrt(mass(r)))
    :count===1&&closing>4?1.65:0;
  r.rebound=speed;
  r.bounces=speed?count+1:0;
  r.jumpY=0;r.verticalVelocity=0;r.grounded=true;r.flying=false;
  r.trickTimer=0;r.jumpCharge=.48;
}
export function releaseSuspension(r,absorb){
  if(!r.grounded||!r.rebound)return;
  if(absorb)r.bounces=0;
  else{
    r.grounded=false;r.verticalVelocity=r.rebound;r.jumpY=.012;r.airTime=0;
  }
  r.rebound=0;
}
