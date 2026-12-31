import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// A single rigid pivot for the rim, spokes and the two grip points.
const radius=.29, tilt=-.53;
const axle=new T.Vector3(0,1.085,.37);
const axis=new T.Vector3(1,0,0);
function makeWheel(){
  const parts=[];
  function part(geo,color){
    const g=geo.index?geo.toNonIndexed():geo;
    g.deleteAttribute('uv');
    const rgb=new T.Color(color),colors=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
    for(let i=0;i<colors.count;i++)colors.setXYZ(i,rgb.r,rgb.g,rgb.b);
    g.setAttribute('color',colors);
    parts.push(g);
  }
  part(new T.TorusGeometry(radius,.043,8,32),'#101423');
  part(new T.TorusGeometry(radius,.046,8,4,.23).rotateZ(Math.PI/2-.115),'#ffbc29');
  for(const a of [0,Math.PI,-Math.PI/2])
    part(new T.BoxGeometry(.30,.05,.038).translate(.145,0,0).rotateZ(a),'#73879b');
  part(new T.CylinderGeometry(.09,.09,.087,12).rotateX(Math.PI/2),'#202539');
  part(new T.CylinderGeometry(.046,.046,.095,8).rotateX(Math.PI/2),'#ffc330');
  return mergeGeometries(parts);
}
const wheelGeometry=makeWheel(),metal=new T.MeshStandardMaterial({vertexColors:true});

// Original pixel layers for a sleeve, cuff and closed glove. Nearest sampling
// keeps the edges crisp when the forearm shortens in side and rear views.
const sleeve=[
 '  111111  ',' 12233331 ','1222333341','1222333341','1222333341',
 '1222333341','1222333341','1222222231','1222222231',' 11111111 '
];
const glove=[
 '  111111  ',' 15555551 ','1544444431','1433333311','1544444431',
 '1433333111','1533331441',' 12222131 ','  133331  ','  111111  '
];
const outfits={
 steve_mc:['#8d4f39','#bc7456','#e59a74','#ffc29a'],
 luke_jesus:['#791733','#c79677','#ffeece','#fffaf3'],
 ale_natalina:['#a8112c','#ed2340','#ff7371','#fff6da'],
 galinha_allen:['#773724','#bb551b','#ff9427','#ffcd3a'],
 gio_negro:['#25103e','#6730a3','#c376fa','#e7bfff'],
 mari_feiticeira:['#132376','#2365dc','#ff49ac','#ffdf65'],
 micas_buu:['#ad4e69','#ff9aa8','#ffb926','#fff099'],
 rod_pinga:['#191926','#db916d','#ffbf8a','#ffe6cb'],
 zane_sabao:['#101629','#293656','#a6b7d3','#ffffff']
};
const fabrics=new Map();
function fabric(id,color){
  if(fabrics.has(id))return fabrics.get(id);
  const palette=['#000000','#110f1c',...(outfits[id]||['#1b2130',color,'#d3def0','#ffffff'])];
  const pixels=new Uint8Array(20*10*4);
  for(let y=0;y<10;y++)for(let x=0;x<20;x++){
    const n=Number((sleeve[y]+glove[y])[x]);
    if(n)pixels.set([...new T.Color(palette[n]).convertLinearToSRGB().toArray().map(v=>Math.round(v*255)),255],4*(y*20+x));
  }
  const map=new T.DataTexture(pixels,20,10);
  map.magFilter=map.minFilter=T.NearestFilter;
  map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
  const material=new T.MeshBasicMaterial({map,alphaTest:.5,side:T.DoubleSide,toneMapped:false});
  fabrics.set(id,material);
  return material;
}

export function cockpit(color){
  const group=new T.Group(),wheel=new T.Mesh(wheelGeometry,metal);
  wheel.position.copy(axle);
  group.add(wheel);
  const geo=new T.BufferGeometry(),uv=[],indices=[];
  const pos=new T.BufferAttribute(new Float32Array(6*4*3),3).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<6;i++){
    const u=i%3===2?.5:0,k=i*4;
    uv.push(u,0,u+.5,0,u+.5,1,u,1);
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  geo.setAttribute('position',pos);
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  const arms=new T.Mesh(geo,metal);
  arms.frustumCulled=false;
  group.add(arms);
  const normal=new T.Vector3(),across=new T.Vector3(),delta=new T.Vector3();
  const shoulder=new T.Vector3(),elbow=new T.Vector3(),hand=new T.Vector3();
  const start=new T.Vector3(),end=new T.Vector3();
  let angle=0;
  function ribbon(index,a,b,width,overlap){
    delta.subVectors(b,a).normalize();
    across.crossVectors(delta,normal).normalize().multiplyScalar(width/2);
    start.copy(a).addScaledVector(delta,-overlap);
    end.copy(b).addScaledVector(delta,overlap);
    for(let j=0;j<4;j++){
      const p=j<2?start:end,s=j===0||j===3?-1:1;
      pos.setXYZ(index*4+j,p.x+s*across.x,p.y+s*across.y,p.z+s*across.z);
    }
  }
  function pose(driver,input,dt){
    angle=T.MathUtils.damp(angle,-.79*T.MathUtils.clamp(input,-1,1),15,dt);
    wheel.rotation.set(tilt,0,angle);
    arms.visible=driver.visible;
    if(!arms.visible)return;
    normal.set(0,0,1).applyQuaternion(driver.quaternion);
    for(let i=0;i<2;i++){
      const side=i?1:-1;
      shoulder.set(0,.38,0).applyQuaternion(driver.quaternion).add(driver.position);
      shoulder.x+=side*.27;
      hand.set(side*radius,0,0).applyQuaternion(wheel.quaternion).add(axle);
      elbow.lerpVectors(shoulder,hand,.47);
      elbow.x+=side*.198;
      elbow.y=Math.max(.947,elbow.y-.087);
      ribbon(i*3,shoulder,elbow,.195,.09);
      ribbon(i*3+1,elbow,hand,.183,.081);
      // Keep the glove centered on the rim, turned with its tangent.
      delta.set(-Math.sin(angle),Math.cos(angle),0).applyAxisAngle(axis,tilt);
      delta.addScaledVector(normal,-delta.dot(normal)).normalize();
      hand.addScaledVector(normal,.056);
      start.copy(hand).addScaledVector(delta,.104);
      end.copy(hand).addScaledVector(delta,-.104);
      ribbon(i*3+2,start,end,.21,0);
    }
    pos.needsUpdate=true;
  }
  return {group,pose,get angle(){return angle},dress(id){arms.material=fabric(id,color);angle=0}};
}
