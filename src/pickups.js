import * as THREE from 'three';
import {TAU} from './circuits.js';
import {KART_WIDTH} from './road.js';
import {roadOffset} from './shortcut.js';
const respawn=6.5;
const digits=new Map();
import {rollItem,rare} from './powers.js';
function numberMaterial(n){
  if(!digits.has(n)){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=96;
    const g=canvas.getContext('2d');
    g.fillStyle='#05162ee0';g.beginPath();g.arc(48,48,43,0,TAU);g.fill();
    g.strokeStyle='#84ebff';g.lineWidth=5;g.beginPath();g.arc(48,48,42,-Math.PI/2,TAU*n/7-Math.PI/2);g.stroke();
    g.fillStyle='#fff';g.font='bold 56px sans-serif';g.textAlign='center';g.fillText(n,48,67);
    digits.set(n,new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false,toneMapped:false}));
  }
  return digits.get(n);
}
export function animateCrate(c,time){
  const [box,ring]=c.group.children;
  if(!c.clock){
    c.clock=new THREE.Sprite(numberMaterial(7));c.clock.scale.set(1.18,1.18,1);
    c.group.add(c.clock);
  }
  const t=c.respawn||0;
  const shrink=Math.max(0,1-(respawn-t)/.32);
  const grow=Math.max(0,1-t/.36);
  const size=c.active?1:Math.max(shrink,grow);
  c.group.visible=true;
  c.group.position.y=c.baseY+Math.sin(time*2.2+c.phase)*.1;
  box.visible=size>.01;
  box.scale.setScalar(size);
  box.rotation.y=time*1.9+shrink*5+grow*4;
  box.position.y=shrink*(1-shrink)*3.6;
  ring.scale.setScalar(c.active?1:.45+shrink*.96+grow*.53);
  ring.visible=c.active||shrink>0||grow>0;
  c.clock.visible=!c.active&&t>.36&&shrink<.35;
  if(c.clock.visible)c.clock.material=numberMaterial(Math.ceil(t));
}
// One authoritative timeline for every crate. Resolve ties by the actual
// fraction of the physics step in which the driver's centre crossed it.
export function resolveCrates(S,dt,onCollect){
  for(const c of S.crates){
    const earliest=c.active?0:c.respawn/dt;
    c.respawn=Math.max(0,c.respawn-dt);
    c.active=c.respawn===0;
    if(!c.active)continue;
    let winner=null,first=Infinity;
    for(const r of S.racers){
      if(r.free||r.ejected||r.finished||r.jumpY>2.4)continue;
      const travel=r.distance-r.previousDistance;
      if(!(travel>0))continue;
      const crossing=c.phase+(1+Math.floor((r.previousDistance-c.phase)/TAU))*TAU;
      const f=(crossing-r.previousDistance)/travel;
      if(f>1||f<earliest||f>=first)continue;
      if(Math.abs(r.lane+roadOffset(r,S.secret)-c.lane)>(r.magnet>0?7:KART_WIDTH/2+.64))continue;
      first=f;winner=r;
    }
    if(!winner)continue;
    c.active=false;c.respawn=respawn-(1-first)*dt;
    winner.collected=(winner.collected||0)+1;
    if(winner.index===8)winner.nitro=Math.min(100,winner.nitro+10);
    if(winner.items.includes(null))openBox(winner,onCollect,c,S.rank);
    else{
      winner.reserve=(winner.reserve||0)+1;
      winner.protectCargo=.45;
      onCollect(winner,null,c);
    }
  }
}

// The host only rolls an item when a box opens. While sealed it is a
// physical target behind its owner, never a third usable inventory slot.
function openBox(r,onCollect,crate,rank){
  const slot=r.items.indexOf(null);
  if(slot<0)return;
  const item=districtRoll(rank?.(r)??1,crate?.district);
  r.items[slot]=item;
  onCollect(r,item,crate);
}
export function refill(r,onCollect,rank){
  if(!r.reserve||!r.items.includes(null))return;
  r.reserve--;
  openBox(r,onCollect,null,rank);
}
const spacing=i=>3.25+i*1.75;
function boxPose(owner,i,track,fork){
  const d=owner.distance-track.phaseForUnits(spacing(i));
  const lane=owner.lane+(owner.shortcut?roadOffset({distance:d,shortcut:true},fork):0);
  return {distance:d,lane,height:owner.jumpY+.86};
}
export function stealBoxes(S,track,dt,onCollect,onSteal){
  for(const r of S.racers){
    if(!r.reserve||r.ejected||r.finished)continue;
    r.protectCargo=Math.max(0,(r.protectCargo||0)-dt);
    if(r.ghost||r.free||r.protectCargo||r.shield>0)continue;
    let nearest=Infinity,thief;
    for(const q of S.racers){
      if(q.ghost||q.free||q===r||q.ejected||q.finished||!q.items.includes(null)||q.spinTime>0)continue;
      const gap=(r.distance-q.distance)/TAU;
      const behind=(gap-Math.round(gap))*track.length;
      const index=Math.max(0,Math.min(r.reserve-1,Math.round((behind-spacing(0))/1.75)));
      const dx=behind-spacing(index);
      if(Math.abs(dx)>2.04)continue;
      const cargo=boxPose(r,index,track,S.secret);
      const dz=q.lane+roadOffset(q,S.secret)-cargo.lane;
      const dist=dx*dx+dz*dz;
      if(Math.abs(dz)>1.65||Math.abs(q.jumpY+.8-cargo.height)>1.16||dist>=nearest)continue;
      nearest=dist;thief=q;
    }
    if(!thief)continue;
    r.reserve--;r.protectCargo=.9;
    thief.steals=(thief.steals||0)+1;
    openBox(thief,onCollect,null,S.rank);
    onSteal(thief,r);
  }
}

export function cargoRenderer(scene,box){
  // At most two pickups per gate, eight gates, three laps per kart.
  const train=new THREE.InstancedMesh(box.geometry.clone(),box.material,9*48);
  train.frustumCulled=false;train.visible=false;
  train.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(train);
  const pose=new THREE.Object3D();
  function draw(S,track){
    let count=0;
    if(S.view==='race')for(const r of S.racers){
      if(r.ejected||r.finished)continue;
      for(let i=0;i<Math.min(48,r.reserve);i++){
        const c=boxPose(r,i,track,S.secret),p=track.sample(c.distance,c.lane);
        const h=c.height+.1*Math.sin(4*S.time+i);
        const a=p.pitch||0;
        pose.position.set(p.x-h*Math.sin(a)*Math.sin(p.yaw),p.y+h*Math.cos(a),p.z-h*Math.sin(a)*Math.cos(p.yaw));
        if(r.free)pose.position.set(r.free.x-spacing(i)*Math.sin(r.travel),r.free.y+.86,r.free.z-spacing(i)*Math.cos(r.travel));
        pose.rotation.set(-a,p.yaw,0,'YXZ');
        pose.rotateY(S.time*2+i);
        pose.scale.setScalar(.67);
        pose.updateMatrix();
        train.setMatrixAt(count++,pose.matrix);
      }
    }
    train.count=count;train.visible=count>0;
    if(count)train.instanceMatrix.needsUpdate=true;
  }
  return draw;
}

export function districtRoll(rank,profile,random=Math.random){
  const original=rollItem(rank,random);
  if(!profile||rare.includes(original)||random()>=.65)return original;
  return profile.items[random()<.5?0:1];
}
