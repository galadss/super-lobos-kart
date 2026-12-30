import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {createChaseCamera} from '../src/chase-camera.js';

for(const hz of [30,60,144]){
  const follow=createChaseCamera(),camera=new PerspectiveCamera(55,16/9);
  const p={heading:0,slip:0,lane:0,jumpY:0,speed:8};
  const state={countdown:0,time:0,bump:0,settings:{shake:true}};
  const road={x:0,y:0,z:0,yaw:0,grade:0};
  const step=()=>{state.time+=1/hz;follow(camera,p,road,state,1/hz)};
  const direction=()=>camera.getWorldDirection(new Vector3());
  const yaw=()=>Math.atan2(direction().x,direction().z);
  step();
  const base=camera.position.clone();
  for(let i=0;i<hz;i++){
    road.z+=80/hz;
    p.slip=p.heading=.5*Math.sin(i*.5);
    step();
    assert(Math.abs(camera.position.z-road.z-base.z)<1e-6);
    assert(Math.abs(camera.position.x)<1e-6);
  }
  p.slip=0;
  let rotation=0,height=0;
  for(let i=0;i<hz*2;i++){
    const pulse=Math.sin(i/hz*2*Math.PI*5);
    p.heading=.035*pulse;
    road.y=.1*pulse;
    step();
    if(i>=hz){
      rotation=Math.max(rotation,Math.abs(yaw()));
      height=Math.max(height,Math.abs(camera.position.y-base.y));
    }
  }
  assert(rotation<.009&&height<.025);
  console.log(hz+' Hz: 5 Hz steering and suspension, peak ratios', (rotation/.035).toFixed(2),(height/.1).toFixed(2));
  // Sustained corner crossing the angle seam, without a camera spin.
  road.y=0;
  for(let i=0;i<hz*2;i++){
    p.heading+=2/hz;
    step();
    assert(Math.cos(yaw()-p.heading)>Math.cos(.15));
  }
  const front=direction();
  state.lookBack=true;step();
  assert(front.dot(direction())<-.84);
  state.lookBack=false;step();
  assert(front.dot(direction())>.99);
  // A driver change or respawn never interpolates across the circuit.
  p.ejected=true;p.ejectionKartPosition=new Vector3(0,0,90);step();
  p.ejected=false;road.x=12;p.heading=0;step();
  assert(Math.abs(camera.position.x-12)<1e-7);
  road.loop=true;
  for(let i=0;i<=hz;i++){
    road.pitch=i*2*Math.PI/hz;
    step();
    assert(Math.abs(camera.up.y-Math.cos(road.pitch))<1e-6);
    assert(Number.isFinite(yaw()));
  }
}
