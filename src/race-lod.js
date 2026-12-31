import {blinkOff} from './knockout.js';
import {reach,fullDetail} from './visibility.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Far opponents share a low-complexity body. Retain their own textures
// on both sides of the head so looking back still identifies the driver.
const shellMaterial=new T.MeshLambertMaterial({vertexColors:true});
const shadowMaterial=new T.MeshBasicMaterial({color:0x061022,transparent:true,opacity:.38,depthWrite:false});
const disc=new T.CircleGeometry(1,14).rotateX(-Math.PI/2);
export function racingDetail(scene,group,tint){
  const parts=[];
  function add(geo,x,y,z,color){
    const c=new T.Color(color),attr=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<attr.length;i+=3)c.toArray(attr,i);
    geo.setAttribute('color',new T.BufferAttribute(attr,3));
    geo.translate(x,y,z);
    parts.push(geo);
  }
  for(const x of [-1,1])for(const z of [-1.03,1.03])
    add(new T.CylinderGeometry(.39,.39,.44,8).rotateZ(Math.PI/2),x,.39,z,0x141522);
  add(new T.BoxGeometry(1.58,.43,2.65),0,.44,0,tint);
  add(new T.BoxGeometry(1.96,.15,.37),0,.89,-1.22,tint);
  add(new T.BoxGeometry(1,.5,.76),0,.91,-.15,0x1b2134);
  add(new T.BoxGeometry(1.14,.19,.65),0,1.11,-.15,tint);
  const proxy=new T.Mesh(mergeGeometries(parts),shellMaterial);
  proxy.add(group.userData.distant);
  const shadow=new T.Mesh(disc,shadowMaterial);
  shadow.scale.set(1.34,1,1.77);
  proxy.visible=shadow.visible=false;
  scene.add(proxy,shadow);
  let distant=false;
  return function update(r,camera,low,player){
    if(r&&(blinkOff(r)||(r.ejected&&r.heavyKO))){
      group.visible=proxy.visible=shadow.visible=false;
      return;
    }
    const d=r?group.position.distanceToSquared(camera.position):Infinity;
    const limit=r?.edition?85:group.userData.immersion?48:fullDetail;
    const boundary=Math.max(fullDetail+(distant?0:6),limit*(distant?.88:1.06));
    const simple=r&&r!==player&&!r.flying&&!r.ejected&&d>boundary**2&&
      (!player||group.position.distanceToSquared(player.group.position)>boundary**2);
    distant=!!simple;
    proxy.visible=!!(simple&&d<(low?reach.economy:reach.race)**2);
    if(r)group.visible=!simple;
    if(proxy.visible){
      proxy.position.copy(group.position);proxy.quaternion.copy(group.quaternion);
    }
    shadow.visible=!!(r&&low&&!r.ejected&&r.jumpY<.1&&d<115**2);
    if(shadow.visible){
      shadow.position.copy(group.position);shadow.quaternion.copy(group.quaternion);
      shadow.translateY(.018);
    }
  };
}
