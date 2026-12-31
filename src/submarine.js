import * as T from 'three';

// The dry tunnels and the open water share the same track descent.
// Use altitude as well as progress so a flight above the lake stays dry.
export function immersion(track,phase,y){
  if(track.biome==='deep')return 1;
  if(!track.dives?.length)return 0;
  const u=(phase/(2*Math.PI)%1+1)%1;
  for(const [from,to,level] of track.dives)
    if(u>=from&&u<=to)return T.MathUtils.smoothstep(level-y,-3,2);
  return 0;
}

const glass=new T.MeshPhongMaterial({
  color:0x72eaff,transparent:true,opacity:.19,specular:0xe9ffff,
  shininess:61,depthWrite:false
});
const frame=new T.MeshStandardMaterial({color:0x244964,metalness:.6,roughness:.25});
const light=new T.MeshBasicMaterial({color:0x74ffff});
const seal=new T.TorusGeometry(.98,.056,6,32);
const strip=new T.TorusGeometry(.977,.018,6,32);
const dome=new T.LatheGeometry([[.98,0],[1,.44],[.973,1.04],[.889,1.31],[.74,1.55],
  [.51,1.735],[.26,1.81],[0,1.84]].map(p=>new T.Vector2(...p)),32);
function capsule(){
  const shell=new T.Group();
  shell.position.set(0,.74,-.09);
  const window=new T.Mesh(dome,glass);
  window.renderOrder=3;
  shell.add(window);
  for(const [geo,mat,y] of [[seal,frame,0],[strip,light,.069]]){
    const band=new T.Mesh(geo,mat);
    band.rotation.x=Math.PI/2;band.position.y=y;shell.add(band);
  }
  return shell;
}
export function submerge(group,t){
  const d=group.userData;
  if(t===d.immersion)return;
  d.immersion=t;
  if(t&&!d.capsule){d.capsule=capsule();group.add(d.capsule)}
  if(d.capsule){
    d.capsule.visible=t>0;
    d.capsule.scale.set(.96,Math.max(.01,t),1.12);
  }
  for(const wheel of d.tyres||[]){
    const {axleX}=wheel.userData;
    const side=Math.sign(axleX);
    wheel.rotation.z=side*Math.PI*.5*t;
    wheel.position.x=axleX+side*.16*t;
  }
}
