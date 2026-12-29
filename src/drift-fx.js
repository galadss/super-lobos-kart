import * as T from 'three';
import {driftTier} from './handling.js';

const colors=[0xffac45,0x16ceff,0xe3f5ff,0xffb31e].map(c=>new T.Color(c));
const count=560,capacity=320;

export function driftFX(scene){
  // One batch for tyre prints and one for all the glowing particles.
  const marks=new T.InstancedMesh(new T.BoxGeometry(1,1,1),
    new T.MeshBasicMaterial({color:0x09101a,transparent:true,opacity:.58,depthWrite:false}),capacity);
  marks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  marks.frustumCulled=false;marks.count=0;scene.add(marks);
  const geometry=new T.BufferGeometry();
  const positions=new T.BufferAttribute(new Float32Array(count*3),3);
  const colorsAttr=new T.BufferAttribute(new Float32Array(count*3),3);
  const shapes=new T.BufferAttribute(new Float32Array(count*3),3);
  geometry.setAttribute('position',positions);geometry.setAttribute('tint',colorsAttr);
  geometry.setAttribute('shape',shapes);
  const sparks=new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 tint;attribute vec3 shape;
      varying vec4 glow;varying float axis;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(shape.x*385./max(.2,-p.z),1.,108.);
        glow=vec4(tint,shape.y);axis=shape.z;
      }`,
    fragmentShader:`
      varying vec4 glow;varying float axis;
      void main(){
        vec2 v=gl_PointCoord*2.-1.;
        float q=max(0.,1.-dot(v,v));
        float streak=abs(v.x-axis*v.y);
        float core=1.-smoothstep(.0,.125,streak);
        float spark=(core+q*.15)*q;
        float smoke=q*q;
        gl_FragColor=vec4(glow.rgb+vec3(core*.47),glow.a*(axis==0.?smoke:spark));
        #include <colorspace_fragment>
      }`
  }));
  sparks.frustumCulled=false;sparks.visible=false;scene.add(sparks);
  const pool=Array.from({length:count},()=>({at:new T.Vector3(),v:new T.Vector3(),life:0}));
  const prev=new Map(),dummy=new T.Object3D(),wheel=new T.Vector3(),up=new T.Vector3();
  let next=0,mark=0,until=0;
  function particle(s,level,r,smoke,flash){
    const p=pool[next++%count];
    p.at.copy(wheel);p.at.y+=.11+Math.random()*.27;
    p.v.set(s*(2+Math.random()*6),1+Math.random()*4,-1-Math.random()*3);
    p.v.applyQuaternion(r.group.quaternion);
    p.smoke=smoke;
    p.axis=smoke?0:s*(Math.random()*.94-.37);
    p.life=p.initial=smoke?.46:flash?.36:.2+Math.random()*.14;
    p.size=smoke?1.45:flash?1.68:.29+Math.random()*.43;
    p.c=smoke?colors[2]:colors[level];
  }
  function clear(){
    prev.clear();sparks.visible=false;marks.count=mark=0;until=0;
    for(const p of pool)p.life=0;
  }
  function update(dt,racers,camera){
    until-=dt;
    for(const r of racers){
      const last=prev.get(r);
      const active=!r.ejected&&!r.finished&&r.drifting&&Math.abs(r.slip)>.09;
      const released=!active&&last?.level>0&&r.boostTime>0;
      if((!active&&!released)||camera.position.distanceToSquared(r.group.position)>10000){
        prev.delete(r);continue;
      }
      const level=released?last.level:driftTier(r.driftTime);
      const state=last||{level:0,wheels:[new T.Vector3(),new T.Vector3()]};
      up.set(0,1,0).applyQuaternion(r.group.quaternion);
      for(let i=0;i<2;i++){
        const s=i*2-1;
        wheel.set(s*1.03,.04,-1.06).applyQuaternion(r.group.quaternion).add(r.group.position);
        const from=state.wheels[i],gap=wheel.distanceTo(from);
        if(last&&gap<11&&gap>.03){
          dummy.position.lerpVectors(wheel,from,.5);dummy.up.copy(up);dummy.lookAt(wheel);
          dummy.scale.set(.29,.014,gap+.035);dummy.updateMatrix();
          marks.setMatrixAt(mark++%capacity,dummy.matrix);marks.count=Math.min(mark,capacity);
          marks.instanceMatrix.needsUpdate=true;until=2.2;
        }
        from.copy(wheel);
        const burst=released||state.level!==level;
        const stream=dt*(78+57*level);
        const amount=burst?15:Math.floor(stream+Math.random());
        for(let j=0;j<amount;j++)particle(s,level,r,false,burst&&j<2);
        if(Math.random()<dt*25)particle(s,level,r,true,false);
      }
      state.level=level;
      if(released)prev.delete(r);else prev.set(r,state);
    }
    if(until<0)marks.count=mark=0;
    let n=0;
    for(const p of pool){
      if(p.life<=0)continue;
      const t=p.life/p.initial;
      p.at.addScaledVector(p.v,dt);p.life-=dt;
      if(!p.smoke)p.v.y-=13*dt;
      positions.setXYZ(n,p.at.x,p.at.y,p.at.z);
      colorsAttr.setXYZ(n,p.c.r,p.c.g,p.c.b);
      shapes.setXYZ(n++,p.size*(p.smoke?2.2-t*1.8:t+.28),p.smoke?.32*t:2.3*t,p.axis);
    }
    sparks.visible=n>0;
    if(n){
      geometry.setDrawRange(0,n);
      positions.needsUpdate=colorsAttr.needsUpdate=shapes.needsUpdate=true;
    }
  }
  return {clear,update};
}
