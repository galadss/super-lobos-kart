import {cockpit} from '../src/steering.js';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import * as T from 'three';
import {baseIds,editions} from '../src/editions.js';
import {drivers,driverSelection} from '../src/drivers.js';
import {tune,validKit} from '../src/parts.js';
import {createProgress,trophies} from '../src/achievements.js';
import {fitKit,rollTyres} from '../src/kart-kit.js';
import {riderPlane,faceCamera} from '../src/rider.js';

const ids=[...baseIds,...editions.map(e=>e.id)];
assert.equal(new Set(ids).size,18);
for(const id of ids)for(const file of ['','-card','-face'])assert(existsSync('public/riders/'+id+file+'.webp'));
const kart=new T.Group(),pilot=riderPlane(),camera=new T.PerspectiveCamera();
kart.add(pilot);
for(let i=0;i<8;i++){
 const yaw=-i*Math.PI/4;
 camera.position.set(6*Math.sin(yaw),3,6*Math.cos(yaw));
 faceCamera(pilot,camera);
 assert.equal(pilot.userData.direction,i);
}
// Project each glove center back onto its grip, for every rider and view.
const rig=cockpit('#da1531');
kart.add(rig.group);
const [wheel,arms]=rig.group.children;
for(const id of ids){
 rig.dress(id);
 for(let frame=0;frame<8;frame++){
   const yaw=-frame*Math.PI/4;
   camera.position.set(6*Math.sin(yaw),3,6*Math.cos(yaw));
   faceCamera(pilot,camera,.4);
   const normal=new T.Vector3(0,0,1).applyQuaternion(pilot.quaternion);
   for(const steer of [-1,0,1]){
     rig.pose(pilot,steer,1);
     assert(Math.abs(rig.angle+.79*steer)<1e-5);
     const positions=arms.geometry.attributes.position;
     assert(positions.array.every(Number.isFinite));
     for(let side=0;side<2;side++){
       const center=new T.Vector3();
       for(let j=0;j<4;j++)center.add(new T.Vector3().fromBufferAttribute(positions,side*12+8+j));
       center.multiplyScalar(.25).addScaledVector(normal,-.056);
       const grip=new T.Vector3(side?.29:-.29,0,0).applyQuaternion(wheel.quaternion).add(wheel.position);
       assert(center.distanceTo(grip)<1e-5,id);
     }
   }
 }
}
pilot.visible=false;
rig.pose(pilot,0,.1);
assert(!arms.visible&&wheel.visible);
pilot.visible=true;
const geometry=new Set();
for(const e of editions){
 let saved;
 const store={getItem:()=>saved,setItem:(_,value)=>saved=value};
 const progress=createProgress(store);
 const html=driverSelection(e.slot,'Teste',e.edition,progress.unlocked);
 assert(!html.includes('data-action="launch"'));
 assert(html.includes(trophies[e.trophy][1]));
 const racer={feats:e.trophy===10||e.trophy===0?0:1<<e.trophy,finished:e.trophy===0};
 progress.finish(racer,0,false,false,e.trophy===10);
 const reloaded=createProgress(store);
 assert.deepEqual(editions.filter(reloaded.unlocked),[e]);
 assert(driverSelection(e.slot,'Teste',e.edition,reloaded.unlocked).includes('data-action="launch"'));
 const locked=validKit([9,9,9,9,e.edition]);
 assert.deepEqual(locked,e.kit);
 const setup=tune(drivers[e.slot],e.slot,locked);
 assert(Number.isFinite(setup.max)&&setup.id===e.id);
 const group=new T.Group();
 fitKit(group,e.color,locked);
 const {signature}=group.userData;
 assert(signature.visible);
 const model=signature.geometry;
 for(const key of ['position','normal','color'])assert(model.attributes[key].array.every(Number.isFinite),e.id);
 const {min,max}=new T.Box3().setFromObject(signature,true);
 assert(min.y>=-.01&&min.y<.02&&max.y<1.5,e.id);
 assert(min.x>=-1.35&&max.x<=1.35&&min.z>=-1.8&&max.z<=1.8,e.id);
 const tyres=group.userData.tyres;
 assert.equal(tyres.length,4);
 const triangles=tyres.reduce((n,t)=>n+t.geometry.attributes.position.count,model.attributes.position.count)/3;
 assert(triangles<12000,e.id);
 rollTyres(group,.5,-1,1/30);
 assert(tyres.every(t=>t.rotation.x>0&&(t.position.z>0?t.rotation.y<0:t.rotation.y===0)));
 geometry.add(signature.geometry.attributes.position.count);
 fitKit(group,e.color,[0,0,0,0]);
 assert(!signature.visible);
 fitKit(group,e.color,locked);
 assert(signature.visible&&group.userData.sections.every(s=>s.meshes.every(m=>!m.visible)));
}
assert.equal(geometry.size,editions.length);
const profile=createProgress({getItem:()=>null,setItem:()=>{}});
const steve=editions.find(e=>e.id==='steve_mc');
assert(!profile.unlocked(steve));
profile.watch({steals:1});
assert(profile.unlocked(steve));
assert.equal(new Set(editions.map(e=>e.slot)).size,9);
console.log('18 pilotos, 8 direções, 9 conquistas persistentes e karts exclusivos OK.');
