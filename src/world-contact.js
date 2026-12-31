import {inGap} from './air-crossing.js';
import * as T from 'three';
import {TAU} from './circuits.js';
import {ROAD_HALF} from './road.js';

// Capture transforms before view-distance culling repacks the instance buffers.
// Use a broad phase grid, then test the actual triangles against the kart.
const cell=18;
const key=(x,z)=>Math.floor(x/cell)*65536+Math.floor(z/cell);
function insert(grid,obj,minX,minZ,maxX,maxZ){
  for(let i=Math.floor(minX/cell);i<=Math.floor(maxX/cell);i++)
    for(let j=Math.floor(minZ/cell);j<=Math.floor(maxZ/cell);j++){
      const k=i*65536+j;
      if(!grid.has(k))grid.set(k,[]);
      grid.get(k).push(obj);
    }
}
export function solids(root){
  const cells=new Map(),matrix=new T.Matrix4();
  root.updateMatrixWorld(true);
  root.traverse(mesh=>{
    const type=mesh.userData.solid;
    if(!type)return;
    const g=mesh.geometry,pos=g.attributes.position,ix=g.index;
    const vertex=(i,v)=>v.fromBufferAttribute(pos,ix?ix.getX(i):i);
    const n=ix?ix.count:pos.count;
    if(mesh.isInstancedMesh){
      if(!g.boundingBox)g.computeBoundingBox();
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);matrix.premultiply(mesh.matrixWorld);
        const box=g.boundingBox.clone().applyMatrix4(matrix);
        const {min,max}=box;
        insert(cells,{type,box,vertex,n,transform:matrix.clone()},min.x-2,min.z-2,max.x+2,max.z+2);
      }
    }else{
      for(let i=0;i<n;i+=3){
        const tri=new T.Triangle();
        [tri.a,tri.b,tri.c].forEach((v,j)=>vertex(i+j,v).applyMatrix4(mesh.matrixWorld));
        const box=new T.Box3().setFromPoints([tri.a,tri.b,tri.c]);
        insert(cells,{type,box,tri},box.min.x-2,box.min.z-2,box.max.x+2,box.max.z+2);
      }
    }
  });
  const hull=new T.Box3(),tri=new T.Triangle(),normal=new T.Vector3(),center=new T.Vector3();
  return (p,offRoad)=>{
    const list=cells.get(key(p.x,p.z));
    if(!list)return null;
    hull.min.set(p.x-1.12,p.y+.08,p.z-1.12);
    hull.max.set(p.x+1.12,p.y+1.49,p.z+1.12);
    hull.getCenter(center);
    for(const o of list){
      if(!hull.intersectsBox(o.box)||(!offRoad&&o.type==='land'))continue;
      for(let i=0;i<(o.tri?3:o.n);i+=3){
        if(o.tri)tri.copy(o.tri);
        else{
          o.vertex(i,tri.a).applyMatrix4(o.transform);
          o.vertex(i+1,tri.b).applyMatrix4(o.transform);
          o.vertex(i+2,tri.c).applyMatrix4(o.transform);
        }
        if(!hull.intersectsTriangle(tri))continue;
        tri.getNormal(normal);
        if(normal.dot(center)-normal.dot(tri.a)<0)normal.negate();
        return {type:o.type,x:normal.x,y:normal.y,z:normal.z};
      }
    }
    return null;
  };
}

// Continuous tyre contact. Use the very same triangles and longitudinal
// coordinates as the renderer, even where the two branches meet.
export function roadSweep(track,fork,geometry,shell=[]){
  const {position,laneUV}=geometry.attributes,indices=geometry.index.array;
  const grid=new Map(),tri=new T.Triangle(),box=new T.Box3();
  function read(i){
    tri.a.fromBufferAttribute(position,indices[i]);
    tri.b.fromBufferAttribute(position,indices[i+1]);
    tri.c.fromBufferAttribute(position,indices[i+2]);
  }
  for(let i=0;i<indices.length;i+=3){
    read(i);box.setFromPoints([tri.a,tri.b,tri.c]);
    insert(grid,i,box.min.x-.01,box.min.z-.01,box.max.x+.01,box.max.z+.01);
  }
  const ray=new T.Ray(),contact=new T.Vector3(),weights=new T.Vector3();
  const walls=new Map(),wall=new T.Triangle(),normal=new T.Vector3();
  for(let i=0;i<shell.length;i+=9){
    wall.a.fromArray(shell,i);wall.b.fromArray(shell,i+3);wall.c.fromArray(shell,i+6);
    box.setFromPoints([wall.a,wall.b,wall.c]);
    insert(walls,i,box.min.x-1.3,box.min.z-1.3,box.max.x+1.3,box.max.z+1.3);
  }
  // Sweep the chassis against the actual shoulders and underside. Intersect
  // time intervals along the 13 separating axes of a moving box and triangle.
  const origin=new T.Vector3(),delta=new T.Vector3(),axis=new T.Vector3(),edge=new T.Vector3();
  const axes=[new T.Vector3(1,0,0),new T.Vector3(0,1,0),new T.Vector3(0,0,1)];
  function block(from,to){
    origin.set(from.x,from.y+1.07,from.z);
    delta.subVectors(to,from);
    let result=null,first=1;
    const points=[wall.a,wall.b,wall.c];
    let enter,exit;
    function overlap(v){
      const radius=1.16*(Math.abs(v.x)+Math.abs(v.z))+.99*Math.abs(v.y);
      const a=v.dot(wall.a),b=v.dot(wall.b),c=v.dot(wall.c),o=v.dot(origin);
      const lo=Math.min(a,b,c)-o-radius,hi=Math.max(a,b,c)-o+radius,d=v.dot(delta);
      if(Math.abs(d)<1e-10)return lo<=0&&hi>=0;
      const t=(d>0?lo:hi)/d;
      if(t>enter){enter=t;normal.copy(v).normalize().multiplyScalar(d>0?-1:1)}
      exit=Math.min(exit,(d>0?hi:lo)/d);
      return enter<=exit;
    }
    for(let x=Math.floor(Math.min(from.x,to.x)/cell);x<=Math.floor(Math.max(from.x,to.x)/cell);x++)
    for(let z=Math.floor(Math.min(from.z,to.z)/cell);z<=Math.floor(Math.max(from.z,to.z)/cell);z++){
      next:for(const i of walls.get(x*65536+z)||[]){
        wall.a.fromArray(shell,i);wall.b.fromArray(shell,i+3);wall.c.fromArray(shell,i+6);
        enter=-Infinity;exit=first;
        for(const v of axes)if(!overlap(v))continue next;
        if(!overlap(wall.getNormal(axis)))continue;
        for(let j=0;j<3;j++){
          edge.subVectors(points[j],points[(j+1)%3]);
          for(const v of axes)if(!overlap(axis.crossVectors(edge,v)))continue next;
        }
        if(enter<0||enter>first)continue;
        first=enter;
        result={kind:'shell',t:enter,normal:normal.clone()};
      }
    }
    return result;
  }
  return (from,to,body=true)=>{
    // Reject broken sweeps before either grid walk. At very large coordinates
    // x++ can equal x, and a corrupted endpoint could span billions of cells.
    if(!(Math.abs(from.x)<1e5&&Math.abs(from.z)<1e5&&Math.abs(from.y)<1e5&&
         Math.abs(to.x-from.x)<256&&Math.abs(to.z-from.z)<256&&Math.abs(to.y-from.y)<1e5))return null;
    ray.origin.set(from.x,from.y+.025,from.z);
    ray.direction.set(to.x-from.x,to.y-from.y,to.z-from.z);
    const length=ray.direction.length();
    if(length<1e-8)return null;
    ray.direction.divideScalar(length);
    let result=body?block(from,to):null,first=result?result.t*length:length+.00001;
    for(let x=Math.floor(Math.min(from.x,to.x)/cell);x<=Math.floor(Math.max(from.x,to.x)/cell);x++)
    for(let z=Math.floor(Math.min(from.z,to.z)/cell);z<=Math.floor(Math.max(from.z,to.z)/cell);z++){
      const list=grid.get(x*65536+z);
      if(!list)continue;
      for(const i of list){
        read(i);
        // The upper face supports tyres. A hit from below blocks motion.
        if(!ray.intersectTriangle(tri.a,tri.b,tri.c,false,contact))continue;
        const d=contact.distanceTo(ray.origin);
        if(d>first||d<1e-6)continue;
        tri.getNormal(normal);
        if(normal.dot(ray.direction)>0){
          if(!result||d<first-1e-5){
            first=d;result={kind:'shell',t:d/length,normal:normal.clone().negate()};
          }
          continue;
        }
        tri.getBarycoord(contact,weights);
        const interpolate=axis=>weights.x*laneUV.getComponent(indices[i],axis)+
          weights.y*laneUV.getComponent(indices[i+1],axis)+weights.z*laneUV.getComponent(indices[i+2],axis);
        const phase=track.phaseForUnits(interpolate(1)),u=interpolate(0);
        const shift=fork.offset((phase-fork.entry)/(fork.exit-fork.entry));
        const shortcut=shift<0&&u<shift/2;
        first=d;
        result={kind:'road',t:d/length,normal:normal.clone(),phase,shortcut,lane:shortcut?u-shift:u,y:contact.y-.025};
      }
    }
    return result;
  };
}

// Index both ribbons separately. A flying kart has no prescribed section;
// landing is resolved against the road below its actual world position.
export function roadIndex(track,fork){
  const grid=new Map(),n=Math.ceil(track.length/3);
  for(let j=0;j<n;j++){
    const phase=TAU*j/n,p=track.sample(phase);
    if(p.loop)continue;
    const shift=fork.offset((phase-fork.entry)/(fork.exit-fork.entry));
    const second=track.sample(phase,shift);
    insert(grid,{phase,p},Math.min(p.x,second.x)-13,Math.min(p.z,second.z)-13,
      Math.max(p.x,second.x)+13,Math.max(p.z,second.z)+13);
  }
  return (x,z,y)=>{
    let best,score=Infinity;
    for(const section of grid.get(key(x,z))||[]){
      const {p}=section,dx=x-p.x,dz=z-p.z;
      const along=dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw);
      const cost=along*along+.002*(dx*dx+dz*dz)+.01*(y-p.y)**2;
      if(Math.abs(along)>5||cost>=score)continue;
      let phase=section.phase,mid=p,lane;
      for(let i=0;i<4;i++){
        const s=Math.sin(mid.yaw),c=Math.cos(mid.yaw);
        lane=(x-mid.x)*c-(z-mid.z)*s;
        const correction=(x-mid.x)*s+(z-mid.z)*c;
        if(Math.abs(correction)<.006)break;
        phase+=track.phaseForUnits(correction);
        mid=track.sample(phase);
      }
      if(mid.loop||inGap(track,phase/TAU*track.length))continue;
      const shift=fork.offset((phase-fork.entry)/(fork.exit-fork.entry));
      const shortcut=shift<0&&lane<shift/2;
      const offset=shortcut?lane-shift:lane;
      const width=shift<0&&shift>=-2*ROAD_HALF-1.4&&lane<0&&lane>shift?ROAD_HALF+.71:ROAD_HALF+.62;
      if(Math.abs(offset)>width)continue;
      const point=track.sample(phase,lane);
      if(Math.hypot(x-point.x,z-point.z)>.25)continue;
      best={...point,phase,lane:offset,shortcut};score=cost;
    }
    return best;
  };
}
