import * as THREE from 'three';
import {TAU} from './circuits.js';
import {KART_WIDTH} from './road.js';
import {roadOffset} from './shortcut.js';
const respawn=6.5;
const digits=new Map();
const powers=['Turbo','Míssil','Banana','Lobinho'];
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
      if(r.ejected||r.finished||r.jumpY>2.4||!r.items.includes(null))continue;
      const travel=r.distance-r.previousDistance;
      if(!(travel>0))continue;
      const crossing=c.phase+(1+Math.floor((r.previousDistance-c.phase)/TAU))*TAU;
      const f=(crossing-r.previousDistance)/travel;
      if(f>1||f<earliest||f>=first)continue;
      if(Math.abs(r.lane+roadOffset(r,S.secret)-c.lane)>KART_WIDTH/2+.64)continue;
      first=f;winner=r;
    }
    if(!winner)continue;
    c.active=false;c.respawn=respawn-(1-first)*dt;
    const item=powers[Math.floor(Math.random()*powers.length)];
    winner.items[winner.items.indexOf(null)]=item;
    if(winner.index===8)winner.nitro=Math.min(100,winner.nitro+10);
    onCollect(winner,item,c);
  }
}
