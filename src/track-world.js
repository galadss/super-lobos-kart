import {populate} from './living-world.js';
import {hazardLane} from './districts.js';
import {createWater} from './water.js';
import {inGap,airTarget} from './air-crossing.js';
import {solids,roadIndex,roadSweep} from './world-contact.js';
import {makeGates} from './checkpoints.js';
import {asphalt,roadside} from './lighting.js';
import {inTunnel} from './environment.js';
import {tileSurface,viewDistance} from './visibility.js';
import {safePhases} from './coaster.js';
import {buildEffects} from './world-effects.js';
import * as THREE from 'three';
import {TAU,seededRandom} from './circuits.js';
import {ROAD_HALF,LANE_CENTERS,KART_WIDTH,KART_LENGTH,gridSlot} from './road.js';
import {makeShortcut} from './shortcut.js';
import {OBSTACLES,getTrackModel,decorationBank} from './track-assets.js';

const themes = {
  sky:{ground:'#deccfd',high:'#fffaff',road:'#674798',edge:'#ffce4a',dark:'#322750'},
  sea:{ground:'#0d94ba',high:'#69ffff',road:'#22778b',edge:'#fefefe',dark:'#163f58'},
  earth:{ground:'#74a342',high:'#ffb762',road:'#b85e32',edge:'#fff1bb',dark:'#692e1b'},
  mountain:{ground:'#60747b',high:'#afbeca',road:'#424454',edge:'#ff5522',dark:'#263242'},
  ice:{ground:'#a8c9d8',high:'#e4f5ff',road:'#33475c',edge:'#72dafa',dark:'#18364e'},
  forest:{ground:'#537d52',high:'#92b877',road:'#414b4c',edge:'#80df9b',dark:'#274635'},
  lava:{ground:'#53434a',high:'#82616a',road:'#39343d',edge:'#ff7143',dark:'#34212b'},
  desert:{ground:'#bc884c',high:'#e3b96d',road:'#51453e',edge:'#ffd36b',dark:'#70462d'}
};
const materialCache=new Map();
function material(color,emissive=0) {
  const key=color+':'+emissive;
  if(!materialCache.has(key))materialCache.set(key,new THREE.MeshStandardMaterial({
    color,roughness:.78,side:THREE.DoubleSide,emissive:color,emissiveIntensity:emissive
  }));
  return materialCache.get(key);
}

// The fork shares the main road's banked cross sections. Only the exposed
// part of the second strip is paved, so the merge has no coplanar faces.
function pavement(parent,track,shortcut,{road,edge,light,dark}) {
  const H=ROAD_HALF, shoulder=2, layers=new Map(), shell=[];
  const count=Math.ceil(track.length/3)*2,uv=[];
  function section(i) {
    const phase=i/count*TAU,p=track.sample(phase);
    const shift=shortcut.offset((phase-shortcut.entry)/(shortcut.exit-shortcut.entry));
    return {...p,shift,d:i/count*track.length,t:+inTunnel(track,phase),dx:Math.cos(p.yaw),dz:-Math.sin(p.yaw)};
  }
  function vertex(out,p,x,y) {
    const angle=p.pitch||0,shift=y*Math.sin(angle);
    out.push(p.x+p.dx*x+p.dz*shift,p.y+p.bank*x+y*Math.cos(angle),p.z+p.dz*x-p.dx*shift);
  }
  let a=section(0);
  for(let i=1;i<=count;i++){
    const b=section(i),curb=i%2?edge:light;
    function strip(mat,left,right,y0=.025,y1=y0,nextLeft=left,nextRight=right){
      if(!layers.has(mat))layers.set(mat,{positions:[],indices:[]});
      const {positions,indices}=layers.get(mat),n=positions.length/3;
      vertex(positions,a,left,y0);
      vertex(positions,b,nextLeft,y0);
      vertex(positions,a,right,y1);
      vertex(positions,b,nextRight,y1);
      if(mat===road)uv.push(left,a.d,a.t,nextLeft,b.d,b.t,right,a.d,a.t,nextRight,b.d,b.t);
      indices.push(n,n+1,n+2,n+2,n+1,n+3);
      if(mat===dark){
        for(const j of [0,1,2,2,1,3]){
          const k=(n+j)*3;
          shell.push(positions[k],positions[k+1],positions[k+2]);
        }
      }
    }
    function border(side,offsetA,offsetB,width=shoulder){
      const band=(l,r,y0,y1=y0,mat=dark)=>strip(mat,
        offsetA+side*(H+l),offsetA+side*(H+r),y0,y1,
        offsetB+side*(H+l),offsetB+side*(H+r));
      band(0,.62,.025,-.015);
      band(.62,width,-.015,-3.5);
      band(width,0,-3.5,-3.5);
      band(-.22,-.09,.045,.045,light);
      band(.02,.43,.055,.055,curb);
    }
    if(inGap(track,(a.d+b.d)/2)){a=b;continue}
    // Cap the exposed cut faces at both ends of an aerial traversal.
    for(const [p,offset] of [[a,-.5],[b,.5]]){
      if(!inGap(track,p.d+offset*track.length/count))continue;
      const corners=[[-H,.025],[H,.025],[-H,-3.5],[H,-3.5]];
      if(!layers.has(dark))layers.set(dark,{positions:[],indices:[]});
      const {positions,indices}=layers.get(dark);
      for(const j of [0,1,2,2,1,3]){
        indices.push(positions.length/3);
        vertex(positions,p,...corners[j]);vertex(shell,p,...corners[j]);
      }
    }
    strip(road,-H,H);
    strip(dark,-H,H,-3.5);
    border(1,0,0);
    border(-1,a.shift,b.shift);
    if(a.shift<0||b.shift<0){
      // Trim the inside edge against the main road until the fork opens.
      const rightA=Math.min(-H,a.shift+H),rightB=Math.min(-H,b.shift+H);
      strip(road,a.shift-H,rightA,.025,.025,b.shift-H,rightB);
      strip(dark,a.shift-H,rightA,-3.5,-3.5,b.shift-H,rightB);
      const gap=Math.min(-a.shift,-b.shift)-2*H;
      if(gap>1.4){
        const width=Math.min(shoulder,gap/2);
        border(-1,0,0,width);
        border(1,a.shift,b.shift,width);
      }else if(rightA<-H||rightB<-H){
        strip(dark,rightA,-H,.025,.025,rightB,-H);
      }
    }
    a=b;
  }
  let sweep;
  for(const [mat,{positions,indices}] of layers){
    const geometry=new THREE.BufferGeometry();
    geometry.setIndex(indices);
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.computeVertexNormals();
    if(mat===road)geometry.setAttribute('laneUV',new THREE.Float32BufferAttribute(uv,3));
    if(mat===road)sweep=roadSweep(track,shortcut,geometry,shell);
    tileSurface(parent,geometry,mat);
  }
  return sweep;
}

function instanceBoxes(parent,items,mat,solid) {
  if(!items.length)return;
  // Keep the original raised paint nearby. In the distance only its top
  // face is needed, aligned at the same height even on inverted loops.
  if(!solid){
    const flat=items.filter(o=>o.size[1]<=.08);
    if(flat.length&&flat.length<items.length){
      instanceBoxes(parent,flat,mat);
      instanceBoxes(parent,items.filter(o=>o.size[1]>.08),mat);
      return;
    }
  }
  const painted=!solid&&items[0].size[1]<=.08;
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),mat,items.length);
  if(painted)mesh.userData.coarse=new THREE.PlaneGeometry().rotateX(-Math.PI/2).translate(0,.5,0);
  mesh.userData.paint=painted;
  mesh.userData.solid=solid;
  const dummy=new THREE.Object3D();
  items.forEach(({p,size},i)=>{
    dummy.position.set(p.x,p.y,p.z);
    dummy.rotation.set(-(p.pitch??Math.atan(p.grade||0)),p.yaw||0,Math.atan(p.bank||0),'YXZ');
    dummy.scale.set(...size);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  });
  mesh.receiveShadow=true;parent.add(mesh);
}

function markings(parent,track,shortcut,{light,dark,edge}){
  const white=[],black=[],accent=[];
  const dividers=LANE_CENTERS.slice(1).map((lane,i)=>(LANE_CENTERS[i]+lane)/2);
  function add(list,p,y,size){
    const h=y*Math.sin(p.pitch||0);
    list.push({p:{...p,y:p.y+y*Math.cos(p.pitch||0),x:p.x-h*Math.sin(p.yaw),z:p.z-h*Math.cos(p.yaw)},size});
  }
  for(let d=7;d<track.length-18;d+=9){
    if(inGap(track,d,2))continue;
    const phase=track.phaseForUnits(d);
    for(const x of dividers)add(white,track.sample(phase,x),.046,[.075,.018,2.6]);
    const t=(phase-shortcut.entry)/(shortcut.exit-shortcut.entry);
    if(-shortcut.offset(t)>2*ROAD_HALF+1.5){
      for(const x of dividers)add(accent,shortcut.sample(t,x),.046,[.075,.018,2.6]);
    }
  }

  // Each box matches a real kart slot, including the lone fifth-row entry.
  for(let slot=0;slot<9;slot++){
    const {lane,offset}=gridSlot(slot),front=offset+KART_LENGTH/2+.17;
    add(white,track.sample(track.phaseForUnits(front),lane),.05,[KART_WIDTH+.16,.018,.115]);
    for(const sign of [-1,1]){
      const x=lane+sign*(KART_WIDTH/2+.03);
      add(white,track.sample(track.phaseForUnits(front-.48),x),.05,[.10,.018,1]);
    }
  }
  const cols=28,tile=ROAD_HALF*2/cols;
  for(let col=0;col<cols;col++){
    const x=-ROAD_HALF+(col+.5)*tile;
    for(let row=0;row<3;row++){
      add((row+col)%2?white:black,track.sample(track.phaseForUnits((row-1)*tile),x),.052,[tile,.02,tile]);
    }
  }

  // A high horizontal span clears the chase camera. Both feet are beyond
  // the curbs; stretching the decorative arch would also widen its feet.
  const post=ROAD_HALF+1.12,span=2*post+1;
  for(const side of [-1,1]){
    const p=track.sample(0,side*post);
    add(black,p,3.35,[.72,10.5,.9]);
    add(accent,p,4.25,[.82,7.7,.6]);
    for(const y of [.38,1.12,7.75])add(white,p,y,[.96,.24,1.02]);
  }
  const mid=track.sample(0);
  add(black,mid,8.25,[span,1.2,1]);
  for(const y of [7.71,8.82])add(accent,mid,y,[span+.08,.12,1.06]);
  for(let col=0;col<42;col++)for(let row=0;row<2;row++){
    if((col+row)%2)add(white,track.sample(0,(col-20.5)*.4),8.25+(row-.5)*.4,[.4,.4,1.04]);
  }
  instanceBoxes(parent,white,light);
  instanceBoxes(parent,black.filter(o=>o.size[1]<1),dark);
  instanceBoxes(parent,black.filter(o=>o.size[1]>=1),dark,'arch');
  instanceBoxes(parent,accent,edge);
}

function terrain(parent,track,shortcut,theme,water) {
  const points=track.samples.slice();
  const steps=Math.ceil(track.samples.length*(shortcut.exit-shortcut.entry));
  for(let i=0;i<=steps;i++)points.push(shortcut.sample(i/steps));

  const xs=points.map(p=>p.x),zs=points.map(p=>p.z);
  const minX=Math.min(...xs)-220,maxX=Math.max(...xs)+220,minZ=Math.min(...zs)-220,maxZ=Math.max(...zs)+220;
  const n=180,stride=n+1,dx=(maxX-minX)/n,dz=(maxZ-minZ)/n;
  const geo=new THREE.PlaneGeometry(maxX-minX,maxZ-minZ,n,n);
  geo.rotateX(-Math.PI/2);geo.translate((minX+maxX)/2,0,(minZ+maxZ)/2);
  const pos=geo.attributes.position,colors=[],low=new THREE.Color(theme.ground),high=new THREE.Color(theme.high),color=new THREE.Color();

  // Keep *all* corners of terrain triangles under the road, even on a
  // cambered outside lane or at the split. Only visit nearby grid vertices.
  const near=new Float32Array(pos.count).fill(Infinity),floor=new Float32Array(pos.count).fill(Infinity);
  const envelope=ROAD_HALF+Math.hypot(dx,dz)+track.length/track.samples.length;
  const radius=55;
  for(const p of points){
    const x0=Math.ceil((p.x-minX-radius)/dx),x1=Math.floor((p.x-minX+radius)/dx);
    const z0=Math.ceil((p.z-minZ-radius)/dz),z1=Math.floor((p.z-minZ+radius)/dz);
    for(let iz=z0;iz<=z1;iz++)for(let ix=x0;ix<=x1;ix++){
      const i=iz*stride+ix,d2=(pos.getX(i)-p.x)**2+(pos.getZ(i)-p.z)**2;
      if(d2<near[i]){
        near[i]=d2;
        pos.setY(i,p.y-1.15);
      }
      if(d2<envelope*envelope)floor[i]=Math.min(floor[i],p.y-.95);
    }
  }
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),blend=THREE.MathUtils.smoothstep(Math.sqrt(near[i]),envelope,radius);
    const hills=5+8*Math.sin(x*.023+track.seed)+7*Math.cos(z*.027)+5*Math.sin((x+z)*.041)+5*Math.cos((x-z)*.012);
    const surface=track.theme==='sea'||track.theme==='lava';
    const y=track.theme==='sky'?-72+hills*.45:surface
      ?Math.min(floor[i],pos.getY(i)-1.2+.5*Math.sin(x*.35+z*.15))
      :Math.min(floor[i],THREE.MathUtils.lerp(pos.getY(i),hills*(track.theme==='mountain'?2.3:1),blend));
    const recess=track.theme==='sky'?0:(track.drop?16:5)*(1-blend);
    pos.setY(i,track.biome==='deep'?Math.min(-9,y-10):y-recess);
    const ripple=Math.sin(x*.18+z*.67+Math.sin(z*.13));
    if(track.theme==='lava')color.set(ripple>.55?'#ffbb24':'#f02a04');
    else color.copy(low).lerp(high,surface?.45+.4*ripple:THREE.MathUtils.clamp((y+2)/22,0,.8));colors.push(color.r,color.g,color.b);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide,emissive:track.theme==='lava'?0xc42002:0}));
  mesh.material.userData.transient=true;
  if(track.biome==='space'){
    mesh.material.color.set('#241554');mesh.material.emissive.set('#160b38');
  }
  if(track.theme==='sea'){mesh.material.dispose();mesh.material=water.material(track.biome==='deep'?'floor':'sea')}
  geo.userData.terrainStride=stride;
  tileSurface(parent,geo,mesh.material);
  // A long flight can go beyond the detail tiles. Extend the visible valley
  // floor beyond maximum flight range, without enclosing the play area.
  const basinY=-125;
  const basin=new THREE.Mesh(new THREE.PlaneGeometry(12000,12000),
    material(track.biome==='space'?'#321655':theme.ground));
  basin.rotation.x=-Math.PI/2;basin.position.y=basinY;parent.add(basin);

  // Use the actual terrain triangles to ground scenery, and reserve room
  // on both routes for the largest model footprint at this scale.
  function height(x,z){

    const u=(x-minX)/dx,v=(z-minZ)/dz,ix=Math.floor(u),iz=Math.floor(v),i=iz*stride+ix;
    if(ix<0||iz<0||ix>=n||iz>=n)return basinY;
    const fx=u-ix,fz=v-iz;
    return fx+fz<=1
      ?pos.getY(i)*(1-fx-fz)+pos.getY(i+1)*fx+pos.getY(i+stride)*fz
      :pos.getY(i+stride+1)*(fx+fz-1)+pos.getY(i+1)*(1-fz)+pos.getY(i+stride)*(1-fx);
  }
  function clear(p,radius){
    const threshold=(ROAD_HALF+2+radius)**2;
    return !points.some(q=>(q.x-p.x)**2+(q.z-p.z)**2<threshold);
  }
  // Physics only: one horizontal plane below the lowest route, including
  // the fork. Do not move scenery or create side walls around flying karts.
  const rescueY=points.reduce((low,p)=>Math.min(low,p.y),Infinity)-20;
  function ground(x,z){
    const terrainY=height(x,z);
    return Number.isFinite(terrainY)?Math.max(rescueY,terrainY):rescueY;
  }
  return {height,clear,ground,rescueY};
}

function placeObstacle(parent,spec,p) {
  const model=getTrackModel('obstacle',spec.id);
  const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());
  // Several props use scenery geometry (e.g. tire walls). Fit the visible
  // obstacle to its hitbox instead of letting it occupy the next lane.
  model.scale.x=spec.width/size.x;
  model.scale.y=spec.height/size.y;
  model.position.set(p.x,p.y+.04,p.z);
  model.rotation.set(-Math.atan(p.grade),p.yaw,Math.atan(p.bank),'YXZ');
  model.translateX(-(bounds.min.x+bounds.max.x)*.5*model.scale.x);
  model.translateY(-bounds.min.y*model.scale.y);
  parent.add(model);
  return model;
}
function decorate(parent,track,{height,clear},random) {
  const aquatic=[...track.tubes,...track.dives];
  // Reuse the same mesh buffers through instancing, including for repeated scenery.
  const groups=new Map(),themeIndex=track.gpIndex;
  const add=(id,x,y,z,yaw,scale)=>{
    if(!groups.has(id))groups.set(id,[]);
    const obj=new THREE.Object3D();obj.position.set(x,y,z);obj.rotation.y=yaw;obj.scale.setScalar(scale);obj.updateMatrix();
    groups.get(id).push(obj.matrix.clone());
  };
  const count=Math.floor(track.length/13);
  for(let i=0;i<count;i++){
    const phase=(i+.35+random()*.3)/count*TAU,side=i%2?1:-1;
    const distance=side*(ROAD_HALF+6+random()*28),p=track.sample(phase,distance);
    if(aquatic.some(([a,b])=>phase>=a*TAU&&phase<=b*TAU))continue;
    const id=themeIndex*10+(i%10),scale=.75+random()*.7;
    const yaw=random()*TAU;
    if(clear(p,3.8*scale))add(id,p.x,height(p.x,p.z)-.08,p.z,yaw,scale);
  }
  const natural=[1,11,21,31,41,51,67,71][themeIndex];
  for(let i=0;i<Math.floor(track.length/9);i++){
    const phase=random()*TAU,p=track.sample(phase,(random()<.5?-1:1)*(25+random()*40));
    if(aquatic.some(([a,b])=>phase>=a*TAU&&phase<=b*TAU))continue;
    const yaw=random()*TAU,scale=.8+random()*1.15;
    if(clear(p,3.8*scale))add(natural,p.x,height(p.x,p.z)-.15,p.z,yaw,scale);
  }
  for(const [id,matrices] of groups){
    const mesh=decorationBank(id,matrices.length);
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
    mesh.receiveShadow=true;parent.add(mesh);
  }
}
function mountainRanges(parent,track,{height,clear},random) {
  const theme=track.gpIndex,colors=[['#496b85','#c4e4f2'],['#42664b','#7c9b64'],['#543a43','#d46b4b'],['#a46c42','#e5b875'],['#afa3fc','#ffffff'],['#238c74','#7ace70'],['#824920','#cad95f'],['#314259','#f8fdff']][theme];
  const placements=[];
  for(let i=0;i<85;i++){
    const p=track.sample(random()*TAU,(random()<.5?-1:1)*(85+random()*105)),radius=16+random()*24;
    if(!clear(p,radius*1.45))continue;
    placements.push({x:p.x,z:p.z,y:height(p.x,p.z)-5,r:radius,h:20+random()*34,angle:random()*TAU});
  }
  const mountainMat=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1,side:THREE.DoubleSide});
  mountainMat.userData.transient=true;
  for(let variant=0;variant<3;variant++){
    const vertices=[],tints=[],indices=[],sides=9;
    const ridge=Array.from({length:sides},()=>.72+random()*.48);
    const low=new THREE.Color(colors[0]),high=new THREE.Color(colors[1]),color=new THREE.Color();
    const rings=[[0,1],[.23,.83],[.5,.61],[.76,.37],[1,theme===3?.38:theme===2?.12:.025]];
    rings.forEach(([y,r],level)=>{
      for(let j=0;j<sides;j++){
        const angle=j/sides*TAU,rad=r*ridge[j]*(.93+random()*.14);
        vertices.push(Math.cos(angle)*rad+y*.19,y+(level>0&&level<4?(random()-.5)*.06:0),Math.sin(angle)*rad-y*.12);
        color.copy(low).lerp(high,THREE.MathUtils.clamp((y-.48)*2.2,0,1));tints.push(color.r,color.g,color.b);
        if(level<4){const a=level*sides+j,b=level*sides+(j+1)%sides;indices.push(a,b,a+sides,b,b+sides,a+sides)}
      }
    });
    for(let j=1;j<sides-1;j++)indices.push(4*sides,4*sides+j,4*sides+j+1);
    const geometry=new THREE.BufferGeometry();geometry.setIndex(indices);
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));geometry.computeVertexNormals();
    const instances=placements.filter((_,i)=>i%3===variant),mesh=new THREE.InstancedMesh(geometry,mountainMat,instances.length),obj=new THREE.Object3D();
    mesh.userData.solid='land';
    instances.forEach((p,i)=>{
      obj.position.set(p.x,p.y,p.z);obj.rotation.y=p.angle;obj.scale.set(p.r,p.h,p.r);
      obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
    });
    mesh.receiveShadow=true;parent.add(mesh);
  }
}

// A single shared, self-lit frost pattern stays legible at race speed.
let pickupMaterial;
function pickupPanel() {
  if(pickupMaterial)return pickupMaterial;
  const tile=document.createElement('canvas');
  tile.width=tile.height=128;
  const ctx=tile.getContext('2d');
  const grad=ctx.createLinearGradient(18,0,100,128);
  grad.addColorStop(0,'#31ddff');
  grad.addColorStop(.35,'#085dd4');
  grad.addColorStop(1,'#5017a6');
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  ctx.lineWidth=7;ctx.strokeStyle='#8dffff';ctx.strokeRect(4,4,120,120);
  ctx.font='italic 1000 106px Arial';ctx.textAlign='center';
  ctx.fillStyle='#ffffff';ctx.shadowColor='#00ebff';ctx.shadowBlur=12;
  ctx.fillText('?',61,102);
  const map=new THREE.CanvasTexture(tile);
  map.colorSpace=THREE.SRGBColorSpace;
  pickupMaterial=new THREE.MeshBasicMaterial({map,toneMapped:false});
  return pickupMaterial;
}

export function buildCircuitWorld(track,scene) {
  const root=new THREE.Group(),random=seededRandom(track.seed+10000),theme=themes[track.theme];
  root.name=track.name;scene.add(root);
  const shortcut=makeShortcut(track),water=createWater(track),landscape=terrain(root,track,shortcut,theme,water);
  const district=populate(root,track,landscape,water.time);
  const paint={
    road:asphalt(material(theme.road,track.theme==='sea'?.21:track.loops.length?.27:.025),track,district.colors,water.time),edge:material(district.colors[0],.48),
    light:material(district.colors[1],.35),dark:material(theme.dark)
  };
  const sweep=pavement(root,track,shortcut,paint);
  markings(root,track,shortcut,paint);
  roadside(root,track,instanceBoxes,material);

  const ramps=[],obstacles=[],crates=[];
  const order=OBSTACLES.slice();
  for(let i=order.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [order[i],order[j]]=[order[j],order[i]];
  }
  // Keep the split and the merge clear. Each of the four lanes receives
  // one ramp and five obstacles, independently of their seeded order.
  const phases=safePhases(track,order.map((_,i)=>{
    const u=(i+1+(random()-.5)*.3)/26*.85;
    return TAU*(u>.28?u+.13:u);
  }));
  for(const g of track.crossings){
    for(let j=0;j<phases.length;j++){
      const d=phases[j]/TAU*track.length;
      if(d>g.start-85&&d<g.end+68)phases[j]=track.phaseForUnits(d<g.mid?g.start-92-(g.mid-d)*.3:g.end+75+(d-g.mid)*.3);
    }
  }
  const dangerPaint=[],rampPaint=[],movingPaint=[];
  order.forEach((spec,i)=>{
    const group=spec.effect==='ramp'?ramps:obstacles;
    const lane=LANE_CENTERS[(track.index+group.length)%LANE_CENTERS.length],phase=phases[i];
    const model=placeObstacle(root,spec,track.sample(phase,lane));
    const moving=group===obstacles&&group.length%5===track.round;
    const drift=moving?{base:lane,model,origin:model.position.clone(),speed:1.05+track.round*.21,offset:track.seed%50+i}:null;
    const marks=group===ramps?rampPaint:dangerPaint;
    for(let j=0;j<5;j++){
      const at=phase-track.phaseForUnits(3+j*2.8);
      if(moving){
        // Mark the entire lateral travel, with three columns of caution stripes.
        for(const offset of [0,1.7,3.4]){
          const p=track.sample(at,lane-Math.sign(lane)*offset);
          movingPaint.push({p:{...p,y:p.y+.075},size:[1.48,.034,.57]});
        }
        continue;
      }
      const p=track.sample(at,lane);
      marks.push({p:{...p,y:p.y+.065},size:[2.58-j*.24,.026,.8-j*.1]});
    }
    group.push({phase,lane,width:spec.width/2,height:spec.height,effect:spec.effect,id:spec.id,drift});
  });
  instanceBoxes(root,dangerPaint,material('#ff6522',.85));
  instanceBoxes(root,movingPaint,material('#ff345f',1.1));
  instanceBoxes(root,rampPaint,material('#2affac',.85));
  // Stagger pairs across the width, halfway between successive obstacles.
  for(let i=0;i<8;i++){
    const left=phases[i*3],right=phases[i*3+1];
    let phase=Math.min((left+right)/2,left+track.phaseForUnits(38));
    for(const g of track.crossings)if(Math.abs(phase-g.phase)<track.phaseForUnits((g.end-g.start)/2+22))phase=track.phaseForUnits(g.start-75);
    for(let j=i%2;j<LANE_CENTERS.length;j+=2){
      const lane=LANE_CENTERS[j],p=track.sample(phase,lane);
      const group=new THREE.Group(),cube=new THREE.Mesh(new THREE.BoxGeometry(1.38,1.38,1.38),pickupPanel());
      cube.rotation.set(.14,Math.PI/4,.16);group.add(cube);
      const local=i%2===0&&j<2;
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.94,local?.12:.052,6,24),material(local?'#ffbe24':'#55eeff',1.25));
      ring.rotation.x=Math.PI/2;ring.position.y=-1.14;group.add(ring);
      group.position.set(p.x,p.y+1.45,p.z);
      root.add(group);
      crates.push({group,phase,lane,district:local?district:null,baseY:p.y+1.45,active:true,respawn:0});
    }
  }
  if(!['space','deep'].includes(track.biome)){
    decorate(root,track,landscape,random);
    if(track.theme!=='sky')mountainRanges(root,track,landscape,random);
  }
  const effects=buildEffects(root,track,landscape,random,water),hoops=[];
  function update(camera,time,racers,intro=0){
    for(const o of obstacles)if(o.drift){
      const {model,base,origin}=o.drift;
      o.lane=hazardLane(o,time);
      model.position.copy(origin);
      model.translateX(o.lane-base);
    }
    water.update(time+intro,racers);
    effects(camera,time+intro);
    for(const {holder,ring} of hoops){
      const p=airTarget(ring,time);
      holder.position.set(p.x,p.y,p.z);
    }
  }
  const gates=makeGates(track);
  const beams=[],lines=[];
  for(const g of gates.slice(0,-1)){
    if(g.air){
      for(const ring of g.air.rings){
        const holder=new THREE.Group();
        holder.rotation.y=ring.yaw;
        holder.position.set(ring.x,ring.y+3.4,ring.z);
        root.add(holder);hoops.push({holder,ring});
        const glow=ring.moving?'#ffb822':'#14eaff';
        const lit=new THREE.MeshBasicMaterial({color:glow,toneMapped:false});
        lit.userData.transient=true;
        for(const [radius,color] of [[1,glow],[1.06,'#17244a'],[1.09,glow]]){
          const hoop=new THREE.Mesh(new THREE.TorusGeometry(1,radius===1?.034:.016,6,64),radius===1.06?material(color,.2):lit);
          hoop.scale.set(10.1*radius,7*radius,8);holder.add(hoop);
        }
        for(const sign of [-1,1]){
          const wing=new THREE.Mesh(new THREE.OctahedronGeometry(1),lit);
          wing.position.x=sign*11.8;wing.scale.set(1.65,.54,.48);holder.add(wing);
        }
      }
      for(const end of [g.air.start-1,g.air.end+1]){
        const p=track.sample(track.phaseForUnits(end));
        lines.push({p:{...p,y:p.y+.09},size:[16.6,.05,1.55]});
      }
      for(const side of [-1,1]){
        for(let i=0;i<6;i++){
          const p=track.sample(track.phaseForUnits(g.air.end+5+i*5),side*6.9);
          lines.push({p:{...p,y:p.y+.1},size:[1.3,.06,2.7]});
        }
        for(let d=g.air.start+5;d<g.air.end;d+=8){
          const p=track.sample(track.phaseForUnits(d),side*8.65);
          beams.push({p:{...p,y:p.y+1.65},size:[.28,.28,3.8]});
        }
        for(let j=0;j<10;j++){
          const p=track.sample(track.phaseForUnits(g.air.start-62+j*6),side*3.8);
          lines.push({p:{...p,y:p.y+.08,yaw:p.yaw+side*.28},size:[7.8,.04,.92]});
        }
      }
      continue;
    }
    const tile=document.createElement('canvas');
    tile.width=tile.height=128;
    const ctx=tile.getContext('2d');
    ctx.fillStyle='#081d39';ctx.fillRect(0,0,128,128);
    ctx.lineWidth=9;ctx.strokeStyle='#53faff';ctx.strokeRect(5,5,118,118);
    ctx.font='italic 900 86px Arial';ctx.textAlign='center';ctx.fillStyle='#edffff';
    ctx.fillText('0'+(g.index+1),62,94);
    const map=new THREE.CanvasTexture(tile);map.colorSpace=THREE.SRGBColorSpace;
    const label=new THREE.Sprite(new THREE.SpriteMaterial({map,toneMapped:false}));
    label.position.set(g.x,g.y+5.8,g.z);label.scale.setScalar(2.6);
    label.userData.gate=true;root.add(label);
    for(const sign of [-1,1]){
      const p=track.sample(g.phase,sign*8.15);
      beams.push({p:{...p,y:p.y+3.5},size:[.16,7,.18]});
    }
    for(let j=-8;j<=8;j++){
      const p=track.sample(g.phase,j);
      lines.push({p:{...p,y:p.y+.09},size:[.83,.025,.55]});
    }
  }
  instanceBoxes(root,beams,material('#16efff',2));
  instanceBoxes(root,lines,material('#60fcff',1.5));
  return {root,district,ramps,obstacles,crates,shortcut,update,gates,sweep,ground:landscape.ground,rescueY:landscape.rescueY,
    collision:solids(root),surface:roadIndex(track,shortcut),view:viewDistance(root)};
}
export function disposeCircuitWorld(root,scene) {
  if(!root)return;
  scene.remove(root);
  // Shared model buffers and materials remain cached for subsequent races.
  root.traverse(o=>{
    if(o.userData.gate){o.material.map.dispose();o.material.dispose()}
    if(o.isInstancedMesh)o.dispose();
    if((o.isMesh||o.isPoints)&&!o.userData.sharedTrackGeometry){
      o.geometry.dispose();
      if(o.material.userData.transient)o.material.dispose();
    }
  });
}
