export function updateFlight(p,dt,pressed,disabled){
  if(disabled){p.flying=false;p.flightSpent=true}
  if(pressed&&!disabled&&!p.grounded&&!p.flying&&!p.flightSpent&&p.stamina>=.55&&p.airTime<1.25){
    p.flying=true;p.flightSpent=true;
    p.verticalVelocity=6.2;p.drifting=false;p.driftTime=0;
  }else if(pressed&&p.flying)p.flying=false;
  if(p.flying){
    p.airTime+=dt;
    p.stamina=Math.max(0,p.stamina-dt);
    p.airRest=1;
    p.verticalVelocity+=(22*(4.3-p.jumpY)-8*p.verticalVelocity)*dt;
    p.jumpY+=p.verticalVelocity*dt;
    if(p.stamina<=0)p.flying=false;
  }else if(p.grounded){
    p.flightSpent=false;
    p.airRest=Math.max(0,p.airRest-dt);
    if(!p.airRest)p.stamina=Math.min(p.air,p.stamina+p.air*dt/11);
  }
}
