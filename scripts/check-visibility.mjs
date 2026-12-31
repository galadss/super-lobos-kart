import * as T from 'three';
import assert from 'node:assert/strict';
import {tileSurface,viewDistance,reach} from '../src/visibility.js';
import {decorationBank} from '../src/track-assets.js';
import {racingDetail} from '../src/race-lod.js';

const camera=new T.PerspectiveCamera(54,16/9,.1,650);
const scene=new T.Group(),bank=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),4);
bank.userData.coarse=new T.OctahedronGeometry(.6);
for(const [id,z] of [-10,-400,350,-530].entries()){
  bank.setMatrixAt(id,new T.Matrix4().makeTranslation(0,0,z));
  bank.setColorAt(id,new T.Color(id/4,0,0));
}
scene.add(bank);
const view=viewDistance(scene),proxy=scene.children.find(o=>o.userData.lod);
const color=new T.Color();
view(camera,false,false);
assert.equal(bank.count,1);assert.equal(proxy.count,2);
proxy.getColorAt(0,color);assert.equal(color.r,.25);
const version=proxy.instanceMatrix.version;
view(camera,false,false);
assert.equal(proxy.instanceMatrix.version,version);
camera.rotation.y=Math.PI;
view(camera,false,true);
assert.equal(bank.count,0);assert.equal(proxy.count,1);
proxy.getColorAt(0,color);assert.equal(color.r,.5);
camera.rotation.y=0;
view(camera,false,true);assert.equal(proxy.count,1);
camera.position.z=41;
view(camera,false,true);assert.equal(bank.count,1);
camera.position.z=46;
view(camera,false,true);assert.equal(bank.count,0);
camera.position.z=39;
view(camera,false,true);assert.equal(bank.count,0);
camera.position.z=28;
view(camera,false,true);assert.equal(bank.count,1);
assert(reach.race>380&&reach.economy>206);
const terrain=new T.PlaneGeometry(12,12,6,6).rotateX(-Math.PI/2);
terrain.userData.terrainStride=7;
const root=new T.Group(),original=terrain.index.array,copy=original.slice();
tileSurface(root,terrain,new T.MeshBasicMaterial());
const update=viewDistance(root);
camera.position.set(0,1,300);update(camera,false,false);
assert.equal(terrain.drawRange.count,72);
const focus=new T.Vector3(0,1,0);
update(camera,false,true,1,focus);
assert.equal(terrain.drawRange.count,216);
update(camera,false,true,1,camera.position);
assert.equal(terrain.drawRange.count,72);
const perimeter=new Set(terrain.index.array.slice(0,72));
for(let i=0;i<49;i++)if(i<7||i>=42||i%7===0||i%7===6)assert(perimeter.has(i));
camera.position.z=12;update(camera,false,false);
assert.equal(terrain.drawRange.count,216);assert.deepEqual(original,copy);
for(let i=0;i<80;i++){
  const d=decorationBank(i,1);
  const low=d.userData.coarse;
  if(low)assert(low.attributes.position.count<d.geometry.attributes.position.count);
}
// A moving kart changes LOD even when the camera has not moved at all.
camera.position.set(0,0,0);
focus.set(0,0,-365);
view(camera,false,true,1,focus);
assert.equal(bank.count,2);
view(camera,false,true,1,camera.position);
assert.equal(bank.count,1);
const racer={group:new T.Group()},player={group:new T.Group()};
racer.group.userData.distant=new T.Group();
const detail=racingDetail(new T.Scene(),racer.group,0xff0000);
for(const low of [true,false]){
  racer.group.position.z=-100;
  detail(racer,camera,low,racer);
  assert(racer.group.visible);
  player.group.position.z=0;
  detail(racer,camera,low,player);
  assert(!racer.group.visible);
  player.group.position.z=-60;
  detail(racer,camera,low,player);
  assert(racer.group.visible);
  player.group.position.z=-100;
  racer.group.position.z=-40;
  detail(racer,camera,low,player);
  assert(racer.group.visible);
}
console.log('Detalhe local, alcance, câmera traseira, cores, histerese, colisão e emendas do terreno OK.');
