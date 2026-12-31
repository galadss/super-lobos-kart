import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {specialBody} from './special-karts.js';
import {editions} from './editions.js';
import {validKit} from './parts.js';
import {submerge} from './submarine.js';

const pi=Math.PI;
const metal=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.25,side:THREE.DoubleSide});
const primitives={
  box:new THREE.BoxGeometry(),tube:new THREE.CylinderGeometry(.5,.5,1,16),
  lens:new THREE.SphereGeometry(.5,12,8),rim:new THREE.TorusGeometry(.44,.055,6,24),
  turbine:new THREE.CylinderGeometry(.5,.36,1,12)
};
function builder(base){
  const dark='#111827',steel='#9aafc1',white='#f0f8ff';
  const shadow=new THREE.Color(base).multiplyScalar(.37);
  const parts=[];
  function add(shape,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const geo=typeof shape==='string'?primitives[shape].toNonIndexed():shape;
    geo.deleteAttribute('uv');
    geo.scale(w,h,d);geo.rotateX(rx);geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z);
    const tint=new THREE.Color(color),attr=new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*3),3);
    for(let j=0;j<attr.count;j++)attr.setXYZ(j,tint.r,tint.g,tint.b);
    geo.setAttribute('color',attr);
    parts.push(geo);
  }
  const slab=(color,x,y,z,outline,h)=>{
    const shape=new THREE.Shape();
    outline.forEach(([a,b],i)=>i?shape.lineTo(a,b):shape.moveTo(a,b));
    shape.closePath();
    const geo=new THREE.ExtrudeGeometry(shape,{depth:h,bevelSize:.02,bevelThickness:.02,bevelSegments:1});
    add(geo,color,x,y,z,1,1,1,pi/2);
  };
  const bake=(start=0)=>{
    const batch=parts.splice(start);
    const mesh=new THREE.Mesh(mergeGeometries(batch),metal);
    batch.forEach(g=>g.dispose());
    mesh.castShadow=true;mesh.receiveShadow=true;
    return mesh;
  };
  const tyres=[];
  let start;
  function beginWheel(){start=parts.length}
  function endWheel(x,r,z,halfWidth){
    // A raised seam and asymmetric tread make rotation visible from behind,
    // including on solid disc rims with no spokes.
    const side=Math.sign(x);
    for(let j=0;j<7;j++){
      const a=j*2*pi/7;
      add('box',j===0?'#626e80':'#283246',x,r+r*Math.cos(a),z+r*Math.sin(a),halfWidth*1.48,.012,.043,a);
    }
    add('box','#c0ccd6',x+side*(halfWidth+.005),1.82*r,z,.017,.055,.105);
    const tyre=bake(start);
    tyre.geometry.translate(-x,-r,-z);
    tyre.position.set(x,r,z);
    tyre.rotation.order='YZX';
    tyre.userData.radius=r;
    tyre.userData.axleX=x;
    tyres.push(tyre);
  }
  return {add,slab,bake,dark,steel,white,shadow,beginWheel,endWheel,tyres};
}
function wheels(b,id,c){
  const {add,dark,white,steel,shadow}=b;
  const radius=[.39,.445,.405,.41,.438,.39,.42,.45,.415,.405][id];
  const spokes=[3,5,0,5,4,0,6,8,3,0][id];
  const hub=[.5,.38,.71,.62,.46,.54,.64,.41,.58,.68][id];
  for(const s of [-1,1])for(const z of [-1.02,1.02]){
    const x=s*.99,H=radius;
    b.beginWheel();
    add('tube',dark,x,H,z,2*H,.42,2*H,0,0,pi/2);
    add('tube',id===2?c:shadow,s*1.19,H,z,hub,.055,hub,0,0,pi/2);
    add('rim',id===9?white:c,s*1.218,H,z,hub,hub,hub,0,pi/2);
    for(let i=0;i<spokes;i++){
      const theta=2*pi*i/spokes;
      add('box',id%2?steel:c,s*1.225,H+Math.cos(theta)*hub*.21,z+Math.sin(theta)*hub*.21,.035,hub*.44,id===8?.108:.048,theta+(id===6?.37:0));
    }
    if([1,4,7].includes(id)){
      const n=id===4?10:16;
      for(let i=0;i<n;i++){
        const t=i*2*pi/n;
        add('box',id===4&&i%2===0?steel:'#263346',x,H+H*Math.cos(t),z+H*Math.sin(t),.44,.045,.092,t);
      }
    }
    if([5,9].includes(id))for(const size of [.32,.44])add('rim',id===9?dark:white,s*1.225,H,z,size,size,size,0,pi/2);
    add('tube',id===5?c:white,s*1.24,H,z,.145,.035,.145,0,0,pi/2);
    b.endWheel(x,H,z,.21);
  }
}
function fairing(b,id,c){
  const {add,slab,dark,white,shadow,steel}=b;
  const [tip,base,length,height]=[[.11,.46,1.56,.71],[.45,.53,1.33,.81],[.29,.6,1.57,.65],[.08,.57,1.5,.86],[.55,.61,1.36,.82],[.16,.42,1.49,.72],[.08,.28,1.65,.78],[.21,.36,1.52,.68],[.38,.45,1.36,.74],[.19,.58,1.57,.7]][id];
  const nose=[[-base,.18],[-base,.69],[-tip,length],[tip,length],[base,.69],[base,.18]];
  slab(c,0,height,0,nose,.24);
  if(id===8)add('lens',c,0,.68,.98,1.14,.51,1.19);
  if([2,7,9].includes(id))add('box',shadow,0,.39,1.38,1.86,.12,.28);
  for(const s of [-1,1]){
    const y=height+((id%3)-1)*.065;
    slab(c,0,y,0,[[s*.54,-.93],[s*1.02,-.92],[s*1.13,.24],[s*(.85+.07*(id%4)),.63],[s*.56,.52]],.29);
    add('box',white,s*.94,y+.035,-.22,.075,.045,.69,0,.06*s);
    if(id===1||id===4)for(const z of [-1.03,1.03])add('box',c,s*.98,.94,z,.52,.09,.86);
    if(id===3||id===5||id===9)add('box',id===3?shadow:c,s*.83,y+.13,-.42,.11,.35,.62,-.36,.1*s);
    if(id===6||id===7)add('box',c,s*.89,.5,1.39,.065,.35,.45);
    for(let j=0;j<1+id%4;j++)add('box',dark,s*1.13,y-.11,-.64+j*.145,.045,.135,.055,-.29);
    add('box',id===4?steel:white,s*tip*.66,height+.031,length-.27,.06,.03,.38,0,-.13*s);
  }
}
function engine(b,id,c){
  const {add,dark,white,shadow,steel}=b;
  const count=[2,4,1,6,3,8,2,7,1,4][id];
  add('box',shadow,0,.65,-1.07,1.06,.43,.56);
  for(let j=0;j<count;j++){
    const a=j*2*pi/count;
    const radial=[4,7,8].includes(id),flat=[2,9].includes(id);
    const x=radial?.34*Math.cos(a):flat?0:(j%2?1:-1)*.34;
    const y=radial?.79+.31*Math.sin(a):flat?.72+j*.1:.87;
    const z=radial||flat?-1.32:-1.42+Math.floor(j/2)*.166;
    if(flat)add('box',j%2?white:c,x,y,z,.94,id===2?.36:.074,.24);
    else{
      const w=id===8?.49:id===6?.37:count>4?.14:.22;
      const tilt=radial?pi*.5:0;
      add('tube',steel,x,y,z,w,id===6?.55:.37,w,tilt,0,radial?0:-x);
      add('tube',c,x*(radial?1:1.16),y+(radial?0:id===6?.28:.18),z-(radial?.19:0),w*.89,.08,w*.89,tilt);
    }
  }
  if(id===2||id===9)for(const x of [-.34,0,.34])add('box',white,x,.73,-1.46,.07,.23,.05);
  if(id===4||id===7||id===8)add('rim',c,0,.79,-1.53,.84,.84,.84);
}
function wings(b,id,c){
  const {add,slab,dark,steel,white}=b;
  const [span,sweep,depth]=[[1.12,.32,.4],[1.72,.05,.55],[1.44,.84,.77],[1.49,.39,.64],[1,.02,.25],[1.55,1,.45],[1.27,-.12,.43],[1.58,-.54,.6],[1.43,.64,.46],[1.68,.14,.81]][id];
  for(const s of [-1,1]){
    const r=.32+.045*(id%4);
    add('turbine',dark,s*.65,.55,-1.28,r,.52,r,pi/2);
    add('rim',steel,s*.65,.55,-1.56,r,r,r);
    add('tube',c,s*.65,.55,-1.56,r*.68,.065,r*.68,pi/2);
    add('box',steel,s*.72,.76,-1.22,.08,.62,.1);
  }
  const turbines=b.bake();
  const sides=[-1,1].map(s=>{
    const edge=-sweep;
    const points=[[0,depth/2],[s*span,edge+.12],[s*span,edge-.14]];
    if(id===3||id===8)for(let i=3;i>0;i--)points.push([s*span*i/4,edge*i/4-depth*(i%2?.84:.34)]);
    points.push([0,-depth/2]);
    slab(c,0,0,0,points,.075);
    add('box',white,s*span*.86,.055,edge*.86,.105,.045,.31,0,0,.11*s);
    if([0,1,2,5,6].includes(id))add('box',c,s*span,0,edge,.068,.31,.4,.18);
    if([4,6,8].includes(id))slab(id===8?white:c,0,id===6?.25:.06,id===6?0:.39,points,.06);
    if(id===9)for(let i=1;i<7;i++)add('box',dark,s*span*i/8,.03,-sweep*i/8,.04,.04,.38);
    const mesh=b.bake();mesh.position.set(.6*s,1.05,-1.04);
    return mesh;
  });
  return {turbines,sides};
}

// Rebuild only changed parts. Each section is merged into a single draw call.
export function fitKit(group,color,choices){
  submerge(group,0);
  const kit=validKit(choices);
  const data=group.userData;
  if(!data.sections)data.sections=[];
  if(!data.stock){
    data.stock=group.children.filter(m=>m!==data.driver&&m!==data.controls?.group);
    data.stockBody=data.body;
  }
  const special=editions[kit[4]-1];
  if(data.signature)data.signature.visible=!!special;
  data.stock.forEach(m=>m.visible=!special);
  data.sections.forEach(part=>part.meshes.forEach(m=>m.visible=!special));
  if(special){
    if(!data.signature){
      const b=builder(special.color);
      data.signature=specialBody(b,special);
      data.signature.add(...b.tyres);
      group.add(data.signature);
    }
    data.body=data.signature;
    data.tyres=data.signature.children;
    resetTyres(data.tyres);
    return;
  }
  data.body=data.stockBody;
  kit.forEach((id,cat)=>{
    const old=data.sections[cat];
    if(old?.id===id)return;
    old?.meshes.forEach(m=>{group.remove(m);m.geometry.dispose()});
    const b=builder(color);
    let meshes;
    if(cat===3){
      const {turbines,sides}=wings(b,id,color);
      meshes=[turbines,...sides];data.wings=sides;
    }else{
      [wheels,fairing,engine][cat](b,id,color);
      meshes=cat===0?b.tyres:[b.bake()];
    }
    group.add(...meshes);data.sections[cat]={id,meshes};
  });
  data.tyres=data.sections[0].meshes;
  resetTyres(data.tyres);
  deployWings(group,0);
}
function resetTyres(tyres){
  for(const tyre of tyres)tyre.rotation.set(0,0,0);
}
// Distance in visual scene units; +Z motion rolls about the positive X axle.
export function rollTyres(group,distance,steer,dt){
  if(!dt)return;
  for(const tyre of group.userData.tyres||[]){
    const turn=tyre.position.z>0?steer*.37:0;
    tyre.rotation.y=THREE.MathUtils.damp(tyre.rotation.y,turn,14,dt);
    tyre.rotation.x=(tyre.rotation.x+distance/tyre.userData.radius)%(2*pi);
  }
}
export function deployWings(group,t){
  group.userData.wings?.forEach((m,i)=>{
    m.scale.x=.45+.64*t;
    m.rotation.z=(i?1:-1)*(.18+t*.09);
    m.rotation.x=-.11*t;
  });
}
