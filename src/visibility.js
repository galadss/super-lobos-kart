import * as T from 'three';

// Each distant patch reuses every vertex around its perimeter. Both
// neighbours can switch independently without opening cracks on hills.
function terrainFan(first,stride,step){
  const center=first+(step/2)*(stride+1),indices=[];
  let a=first;
  for(const delta of [stride,1,-stride,-1]){
    for(let i=0;i<step;i++){indices.push(center,a,a+delta);a+=delta}
  }
  return indices;
}

export function tileSurface(root,geometry,material,solid){
  const {position}=geometry.attributes,src=geometry.index.array;
  const cells=new Map(),stride=geometry.userData.terrainStride,step=6;
  const point=new T.Vector3();
  for(let i=0;i<src.length;i+=3){
    const v=src[i];
    // PlaneGeometry is indexed as two consecutive triangles for each cell.
    const cell=Math.floor(i/6);
    const key=stride?Math.floor(cell%(stride-1)/step)+','+Math.floor(cell/(stride-1)/step):
      Math.floor(position.getX(v)/76)+','+Math.floor(position.getZ(v)/76);
    if(!cells.has(key))cells.set(key,{indices:[],bounds:new T.Box3()});
    const patch=cells.get(key);
    for(let j=i;j<i+3;j++){
      patch.indices.push(src[j]);
      patch.bounds.expandByPoint(point.fromBufferAttribute(position,src[j]));
    }
  }
  const patches=[];
  for(const {indices,bounds} of cells.values()){
    // Preserve cliff faces even in the distance.
    const fan=stride&&indices.length===step*step*6&&bounds.max.y-bounds.min.y<23?
      terrainFan(indices[0],stride,step):null;
    patches.push({bounds,indices:new Uint32Array(indices),far:fan});
  }
  const mesh=new T.Mesh(geometry,material);
  mesh.userData.solid=solid;mesh.userData.tile=true;mesh.userData.patches=patches;
  mesh.receiveShadow=true;root.add(mesh);
}

// Pack the visible indices into one submission per material. This runs
// after collision construction, which always sees the original triangles.
function tileBatch(mesh){
  const geo=mesh.geometry,patches=mesh.userData.patches;
  // roadSweep retains the original array for all later contact tests.
  const index=geo.index.clone();geo.setIndex(index);
  index.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;
  for(const patch of patches)patch.bounds.expandByScalar(patch.motion?14:1);
  return (planes,eye,range,low,focus)=>{
    let changed=false;
    for(const patch of patches){
      const {bounds}=patch,d=bounds.distanceToPoint(eye);
      let visible=d<range+12;
      // Test the positive vertex of each box. Pad for both steering and
      // translation between refreshes, even when looking up from a loop.
      const slack=7+.055*(d+100);
      for(let j=0;visible&&j<6;j++){
        const {normal:n,constant:c}=planes[j];
        visible=n.x*(n.x>0?bounds.max.x:bounds.min.x)+n.y*(n.y>0?bounds.max.y:bounds.min.y)
          +n.z*(n.z>0?bounds.max.z:bounds.min.z)+c>=-slack;
      }
      const simplify=visible&&patch.far&&d>(low?125:210)*(patch.state===2?.87:1)
        &&bounds.distanceToPoint(focus)>fullDetail+refresh;
      const next=!visible?0:simplify?2:1;
      if(next!==patch.state){changed=true;patch.state=next}
    }
    if(!changed)return;
    let n=0;
    for(const patch of patches)if(patch.state){
      const values=patch.state===2?patch.far:patch.indices;
      index.array.set(values,n);n+=values.length;
    }
    mesh.visible=n>0;
    geo.setDrawRange(0,n);
    if(n){
      index.clearUpdateRanges();index.addUpdateRange(0,n);index.needsUpdate=true;
    }
  };
}

// Draw distances are in world units (three metres each). Camera far = 650.
// Keep the terrain beyond the last props and the exp² haze at their cutoff.
export const reach={race:550,economy:440,menu:275};
// 120 m at game scale. Include the full movement budget between refreshes.
export const fullDetail=40;
const refresh=4;
// One active track per renderer. Cached materials must not retain a
// reference to a disposed circuit. Fade radially, including screen corners.
const horizon={value:reach.race},patched=new WeakSet();
function distanceFog(material){
  if(patched.has(material)||!material.fog)return;
  patched.add(material);
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-distance-v1';
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    shader.uniforms.drawLimit=horizon;
    shader.vertexShader='uniform float drawLimit;\n'+shader.vertexShader.replace('#include <fog_vertex>',`
      #ifdef USE_FOG
        float radial=length(mvPosition.xyz);
        vFogDepth=radial+620.*smoothstep(drawLimit*.74,drawLimit-5.,radial);
      #endif`);
  };
  material.needsUpdate=true;
}
const matrix=new T.Matrix4();
function createBank(root,mesh){
  const source=mesh.instanceMatrix.array.slice(),colors=mesh.instanceColor?.array.slice();
  const count=mesh.count,parts=[],lod=new Uint8Array(count);
  const coarse=mesh.userData.coarse;
  const low=coarse?new T.InstancedMesh(coarse,mesh.material,count):null;
  if(low){
    low.userData.lod=true;
    low.userData.sharedTrackGeometry=mesh.userData.sharedTrackGeometry;
    if(colors)low.instanceColor=mesh.instanceColor.clone();
    root.add(low);
  }
  const streams=[mesh,low].filter(Boolean).map(o=>{
    o.frustumCulled=false;
    o.instanceMatrix.setUsage(T.DynamicDrawUsage);
    o.instanceColor?.setUsage(T.DynamicDrawUsage);
    return {o,n:0,ids:new Int32Array(count).fill(-1),dirty:false};
  });
  const geom=mesh.geometry;
  if(!geom.boundingSphere)geom.computeBoundingSphere();
  for(let i=0;i<count;i++){
    const sphere=geom.boundingSphere.clone().applyMatrix4(matrix.fromArray(source,i*16));
    sphere.radius+=mesh.userData.excursion||0;
    if(mesh.userData.paint){
      // Fade out of consideration below a pixel in width, but keep
      // broad brake-zone warnings and the finish line visible.
      const width=Math.hypot(source[i*16],source[i*16+1],source[i*16+2]);
      sphere.paintWidth=width;
    }
    parts.push(sphere);
  }
  function upload(attribute,n){
    if(!attribute)return;
    attribute.clearUpdateRanges();attribute.addUpdateRange(0,n*attribute.itemSize);attribute.needsUpdate=true;
  }
  return (planes,eye,range,focal,focus)=>{
    for(const out of streams)out.n=0;
    outer:for(let i=0;i<count;i++){
      const {center,radius}=parts[i],d2=center.distanceToSquared(eye);
      if(d2>(range+radius)**2)continue;
      const distance=Math.sqrt(d2);
      const protectedRadius=fullDetail+refresh+radius;
      const close=distance<=protectedRadius||center.distanceToSquared(focus)<=protectedRadius**2;
      if(!close&&parts[i].paintWidth&&distance>Math.max(118,parts[i].paintWidth*focal*38))continue;
      // Conservative padding covers motion before the next CPU refresh.
      const slack=radius+7+distance*.055;
      for(let k=0;k<6;k++)if(planes[k].distanceToPoint(center)<-slack)continue outer;
      if(low){
        const threshold=mesh.userData.paint?53:T.MathUtils.clamp(radius*focal,48,175);
        const boundary=Math.max(protectedRadius+(lod[i]?0:8),threshold*(lod[i]?.89:1.09));
        lod[i]=+(!close&&distance>boundary&&center.distanceToSquared(focus)>boundary**2);
      }
      const out=streams[lod[i]],j=out.n++;
      if(out.ids[j]===i)continue;
      out.ids[j]=i;out.dirty=true;
      const dst=out.o.instanceMatrix.array;
      for(let k=0;k<16;k++)dst[j*16+k]=source[i*16+k];
      if(colors)for(let k=0;k<3;k++)out.o.instanceColor.array[j*3+k]=colors[i*3+k];
    }
    for(const out of streams){
      const {o,n}=out;
      o.visible=n>0;o.count=n;
      if(n&&out.dirty){
        upload(o.instanceMatrix,n);upload(o.instanceColor,n);out.dirty=false;
      }
    }
  };
}

export function viewDistance(root){
  const banks=[],tiles=[];
  root.traverse(o=>{
    if(o.userData.tile||o.isInstancedMesh)distanceFog(o.material);
    if(o.userData.tile)tiles.push(tileBatch(o));
    if(o.isInstancedMesh&&o.parent===root&&o.count>=1)banks.push(o);
  });
  // Snapshot the full instances only after the collision index has been built.
  const update=banks.map(mesh=>createBank(root,mesh));
  const last=new T.Vector3(Infinity,0,0),rotation=new T.Quaternion(),frustum=new T.Frustum();
  let previous=0,aspect=0,fov=0;
  const lastFocus=new T.Vector3();
  return (cam,menu,low,dt=1,focus=cam.position)=>{
    const target=menu?reach.menu:low?reach.economy:reach.race,p=cam.position;
    const d=previous>target&&!menu?Math.max(target,previous-150*dt):target;
    horizon.value=d;
    if(previous===d&&aspect===cam.aspect&&Math.abs(fov-cam.fov)<.6&&p.distanceToSquared(last)<refresh**2&&
        focus.distanceToSquared(lastFocus)<refresh**2&&
        Math.abs(cam.quaternion.dot(rotation))>.99992)return;
    lastFocus.copy(focus);
    previous=d;last.copy(p);rotation.copy(cam.quaternion);aspect=cam.aspect;fov=cam.fov;
    cam.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    const focal=(low||menu?21:32)*cam.projectionMatrix.elements[5];
    for(const draw of tiles)draw(frustum.planes,p,d,low,focus);
    for(const repack of update)repack(frustum.planes,p,d,focal,focus);
  };
}
