import assert from 'node:assert/strict';
import {CIRCUITS,createCircuit,TAU} from '../src/circuits.js';
import {makeShortcut} from '../src/shortcut.js';
import {mapView,nearbyRacers} from '../src/minimap.js';

const kart=(index,position,distance=0)=>({index,group:{position},distance,speed:0});
let loops=0;
for(const index of CIRCUITS.keys()){
  const track=createCircuit(index),fork=makeShortcut(track);
  const start=track.sample(0),p=kart(0,start),v=mapView(track,start,p);
  const center=v.project(start);
  assert(center.x===0&&center.y===14&&center.visible);
  assert(v.project(track.sample(0,4)).x<0);
  assert(v.project(track.sample(0,-4)).x>0);
  // Both sides of the timing line, including a lapped kart, stay local.
  const behind=kart(1,track.sample(-track.phaseForUnits(10)));
  const ahead=kart(2,track.sample(TAU+track.phaseForUnits(12)));
  const far=kart(3,{x:start.x+300,z:start.z});
  const done={...behind,index:4,finished:true};
  const visible=nearbyRacers(v,p,[p,behind,ahead,far,done]);
  assert.deepEqual(visible.map(m=>m.index),[1,2]);
  assert(visible[0].y>14&&visible[1].y<14);
  far.group.position=track.sample(TAU);
  assert.equal(nearbyRacers(v,p,[far]).length,1);
  const forkPoint=fork.sample(.5);
  const view=mapView(track,forkPoint,kart(0,forkPoint,(fork.entry+fork.exit)/2));
  assert(view.project(track.sample((fork.entry+fork.exit)/2)).x<0);
  assert(view.project(fork.sample(.51)).y<14);
  const fast=mapView(track,start,{...p,speed:9});
  assert(fast.scale<v.scale);
  for(const loop of track.loops){
    loops++;
    for(const part of [.1,.25,.5,.75,.9]){
      const d=loop.entry+(loop.exit-loop.entry)*part;
      const a=track.sample(d),b=track.sample(d+track.phaseForUnits(.2));
      assert(mapView(track,a,kart(0,a,d)).project(b).y<14);
    }
  }
}
console.log('Minimapa OK em '+CIRCUITS.length+' circuitos, '+loops+' loops, atalhos, mudança de volta e recorte de pilotos.');
