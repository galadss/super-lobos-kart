import {Vector3,MathUtils} from 'three';

const {clamp,lerp,smoothstep}=MathUtils;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const damp=(rate,dt)=>-Math.expm1(-rate*dt);

// Track travel rather than the chassis. Keep the forward distance exact:
// interpolating the whole camera in world space causes zoom-out at speed.
export function createChaseCamera(){
  const anchor=new Vector3(),origin=new Vector3(),delta=new Vector3();
  const up=new Vector3(),forward=new Vector3(),side=new Vector3(),target=new Vector3();
  let driver,heading,pitch,wasEjected,wasLoop,shake=0;

  return function follow(camera,p,road,state,dt){
    const intro=smoothstep(state.countdown,.9,2.7);
    const back=state.lookBack?-1:1;
    const loop=!!road.loop;
    const time=state.paused?0:dt;
    const yaw=road.yaw;
    // In free flight racerPoint already returns the direction of travel.
    const course=p.ejected||p.free?yaw:yaw+p.heading-p.slip;
    const grade=road.pitch??Math.atan(road.grade);
    origin.set(road.x,road.y,road.z);
    if(p.ejected)origin.copy(p.ejectionKartPosition);
    else if(p.free)origin.y=p.free.y;
    else origin.y+=p.jumpY;
    const reset=driver!==p||(wasEjected&&!p.ejected)||anchor.distanceToSquared(origin)>26*26;
    driver=p;
    wasEjected=p.ejected;
    if(reset||loop||wasLoop){
      anchor.copy(origin);
      heading=course;
      pitch=grade;
      shake=0;
    }else{
      const error=wrap(course-heading);
      // Dampen taps strongly; follow a sustained turn as soon as the gap grows.
      const rate=5+17*smoothstep(Math.abs(error),.027,.145);
      if(!p.ejected)heading=wrap(heading+error*damp(rate,time));
      const slope=p.flying?clamp(p.verticalVelocity/110,-.21,.15)
        :p.free&&p.airTime<.55?pitch:grade;
      pitch+=wrap(slope-pitch)*damp(8,time);

      delta.subVectors(origin,anchor);
      side.set(Math.cos(course),0,-Math.sin(course));
      const lateral=clamp(delta.dot(side)*Math.exp(-9*time),-.78,.78);
      const vertical=clamp(delta.y*Math.exp(-(p.flying?13:5.6)*time),-1.25,1.25);
      anchor.copy(origin).addScaledVector(side,-lateral);
      anchor.y-=vertical;
    }
    wasLoop=loop;
    const angle=loop?yaw:heading;
    up.set(-Math.sin(angle)*Math.sin(pitch),Math.cos(pitch),-Math.cos(angle)*Math.sin(pitch));
    forward.set(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch));
    if(loop)forward.applyAxisAngle(up,wrap(heading-yaw));
    side.crossVectors(up,forward);
    camera.up.copy(up);

    const fit=clamp(.95/camera.aspect,1,1.35);
    const distance=lerp(back<0?6.9:7.1,12.8,intro)*fit;
    if(time>0)shake=state.settings.shake?Math.sin(state.time*31)*state.bump*.12:0;
    camera.position.copy(anchor).addScaledVector(forward,-back*distance)
      .addScaledVector(side,-p.lane*.9*intro+shake)
      .addScaledVector(up,lerp(3.95,6.9,intro)*fit);
    target.copy(anchor).addScaledVector(forward,back*lerp(4.6,-.5,intro))
      .addScaledVector(side,-p.lane*intro+shake).addScaledVector(up,.86);
    camera.lookAt(target);
    const fov=(state.settings.fov||55)+Math.min(4.5,p.speed*.38)+(p.nitroActive?1.2:0);
    camera.fov=lerp(camera.fov,fov,damp(3.4,time));
  };
}
