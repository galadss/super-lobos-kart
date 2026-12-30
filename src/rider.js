import * as T from 'three';
const loader=new T.TextureLoader(),textures=new Map();
const local=new T.Vector3(),rotation=new T.Quaternion();
function atlas(id){
 if(!textures.has(id)){
   const tex=loader.load('/riders/'+id+'.webp');
   tex.colorSpace=T.SRGBColorSpace;
   tex.magFilter=T.NearestFilter;
   tex.minFilter=T.LinearMipmapLinearFilter;
   textures.set(id,tex);
 }
 return textures.get(id);
}
export function riderPlane(full=false){
 // End the seated cut above the resting hands. Keep the scale and head
 // height of the original sprite, including on the distant proxy.
 const crop=full?1:.607;
 const height=full?2.55:1.78*crop/.67;
 const geometry=new T.PlaneGeometry(height*.75/crop,height).translate(0,height/2,0);
 const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({alphaTest:.48,side:T.DoubleSide,toneMapped:false}));
 mesh.position.set(0,full?-1.1:2.33-height,full?0:-.18);
 mesh.userData.crop=crop;
 return mesh;
}
export function dress(group,id){
 const data=group.userData;
 data.controls.dress(id);
 for(const mesh of [data.driver,data.distant,data.ejectedSprite.children[0]]){
   mesh.material.map=atlas(id);
   mesh.userData.direction=-1;
 }
}
export function faceCamera(mesh,camera,lean=0){
 const root=mesh.parent;
 root.updateWorldMatrix(true,false);
 local.copy(camera.position).sub(root.position).applyQuaternion(rotation.copy(root.quaternion).invert());
 const yaw=Math.atan2(local.x,local.z);
 const frame=(Math.round(-yaw*4/Math.PI)+8)%8;
 if(frame!==mesh.userData.direction){
   const uv=mesh.geometry.attributes.uv;
   for(let i=0;i<4;i++)uv.setXY(i,(frame+(i%2))/8,i<2?1:1-mesh.userData.crop);
   uv.needsUpdate=true;mesh.userData.direction=frame;
 }
 mesh.rotation.set(-Math.atan2(local.y-mesh.position.y,Math.hypot(local.x,local.z))*.6,yaw,-lean*.24,'YXZ');
 mesh.position.x=lean*.1;
}
