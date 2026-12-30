export function updateFlight(p,dt,pressed,disabled){
  if(disabled)p.flying=false;
  if(pressed&&!disabled&&!p.grounded&&!p.flying&&!p.flightSpent&&p.stamina>=.55){
    p.bounces=p.rebound=0;p.flying=true;p.flightSpent=true;
    p.verticalVelocity=Math.max(9,p.verticalVelocity||0);p.drifting=false;p.driftTime=0;
  }else if(pressed&&p.flying)p.flying=false;
  if(p.flying){
    p.airTime+=dt;
    p.stamina=Math.max(0,p.stamina-dt);
    p.airRest=1;
    // Neutral pitch damps climb rate, never altitude relative to the track.
    p.verticalVelocity+=((p.pitchInput||0)*25-p.verticalVelocity)*(1-Math.exp(-4*dt));
    if(p.stamina<=0)p.flying=false;
  }else if(p.grounded){
    p.flightSpent=false;
    p.airRest=Math.max(0,p.airRest-dt);
    if(!p.airRest)p.stamina=Math.min(p.air,p.stamina+p.air*dt/11);
  }
}
