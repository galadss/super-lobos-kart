import * as T from 'three';

// Cull terrain and road by tile, keeping a single set of vertex buffers.
export function tileSurface(root,geometry,material,solid){
  const {position}=geometry.attributes,src=geometry.index.array;
  const cells=new Map();
  for(let i=0;i<src.length;i+=3){
    const v=src[i],key=Math.floor(position.getX(v)/156)+','+Math.floor(position.getZ(v)/156);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(v,src[i+1],src[i+2]);
  }
  const point=new T.Vector3();
  for(const indices of cells.values()){
    const part=new T.BufferGeometry(),bounds=new T.Box3();
    for(const [name,array] of Object.entries(geometry.attributes))part.setAttribute(name,array);
    part.setIndex(indices);
    for(const i of indices)bounds.expandByPoint(point.fromBufferAttribute(position,i));
    part.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
    const mesh=new T.Mesh(part,material);
    mesh.userData.solid=solid;mesh.userData.tile=true;mesh.receiveShadow=true;root.add(mesh);
  }
}

// Repack only nearby static instances when the camera travels 18 units.
export function viewDistance(root){
  const banks=[],tiles=[];
  root.traverse(o=>{
    if(o.userData.tile)tiles.push(o);
    if(!o.isInstancedMesh||o.parent!==root||o.count<8)return;
    o.computeBoundingSphere();
    banks.push({mesh:o,source:o.instanceMatrix.array.slice()});
    o.instanceMatrix.setUsage(T.DynamicDrawUsage);
  });
  const last=new T.Vector3(Infinity,0,0);
  let previous=0;
  return (cam,menu,low)=>{
    const d=menu?142:low?206:380,p=cam.position;
    if(previous===d&&p.distanceToSquared(last)<18*18)return;
    previous=d;last.copy(p);
    for(const o of tiles)o.visible=o.geometry.boundingSphere.distanceToPoint(p)<d;
    for(const {mesh,source} of banks){
      const matrix=mesh.instanceMatrix,dest=matrix.array;
      let n=0;
      for(let i=0;i<source.length;i+=16){
        const dx=source[i+12]-p.x,dz=source[i+14]-p.z;
        if(dx*dx+dz*dz>d*d)continue;
        for(let k=0;k<16;k++)dest[n++]=source[i+k];
      }
      mesh.count=n/16;mesh.visible=n>0;
      if(n){
        matrix.clearUpdateRanges();matrix.addUpdateRange(0,n);
        matrix.needsUpdate=true;
      }
    }
  };
}
