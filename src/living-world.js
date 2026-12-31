import * as T from 'three';
import {district} from './districts.js';
const pi=Math.PI,full=pi*2;
const air=new Set('aurora bird eagle kite drone butterfly beetle fish satellite planet rocket cloud balloon airship jelly sub cable island'.split(' '));
const shapes={
 box:new T.BoxGeometry(),gem:new T.IcosahedronGeometry(.62,0),
 cone:new T.ConeGeometry(.5,1,7),pole:new T.CylinderGeometry(.5,.5,1,7),
 rim:new T.TorusGeometry(.45,.055,4,14),roof:new T.ConeGeometry(.71,1,4,1,false,pi/4)
};
// Local coordinates in metres. Modes: sway, float, free travel, rotor,
// wings, plume, waterfall, pulsing lights, airborne orbit.
export function design({kind:k,index,colors,variant:v,family}){
 const [a,b]=colors,d=['#274263','#523823','#382038','#77391e','#291b58','#123962','#6b3028','#283859'][index>>2];
 const w='#f4f5de',g='#66868b',leaf=['#35886b','#309457','#207669','#65b44a'][index%4];
 const n=v+3,h=7+v*1.1+(index%4)*.52,R=2.8+v*.33;
 const parts=[];
 function part(type,c,x,y,z,sx,sy,sz,roll=0,mode=0,pivot=0,pitch=0){
   parts.push({type,c,x,y,z,sx,sy,sz,roll,mode,pivot,pitch});
 }
 const box=(...p)=>part('box',...p),rock=(...p)=>part('gem',...p),cone=(...p)=>part('cone',...p);
 const pole=(x,y,z,width,height,c=d,roll=0)=>part('pole',c,x,y,z,width,height,width,roll);
 const ring=(x,y,z,r,c=a,mode=0,angle=0)=>part('rim',c,x,y,z,r,r,r,0,mode,y,angle);
 function circle(num,fn){for(let i=0;i<num;i++){let t=i*full/num;fn(Math.sin(t),Math.cos(t),i,t)}}
 function plume(y,c){for(let j=0;j<n;j++)rock(j%2?c:b,Math.sin(j*4)*1.8,y+j*1.7,Math.cos(j)*1.5,1+j*.16,1.6,1,0,6,y)}
 function rotor(y,z,r,count=n){
   ring(0,y,z,r*1.85,g);
   circle(count,(x,u,i,t)=>box(i%2?w:a,x*r*.54,y+u*r*.54,z,r*.21,r,.46,-t,4,y));
   rock(b,0,y,z+.27,1.6,1.6,1.6);
 }
 function tower(y,width=2.8){
   pole(0,y/2,0,width,y);
   for(let j=0;j<n;j++)pole(0,(j+1)*y/n,0,width*1.15,.52,j%2?a:w);
 }
 function arch(){
   for(const side of [-1,1])for(let j=0;j<n;j++){
     let t=j*pi/2/n;
     box(j%2?d:a,side*5*Math.cos(t),h*Math.sin(t),0,2.2,h*1.85/n,2.7,side*t);
   }
   rock(b,0,h,0,3.6,3.6,3.6,0,8);
 }
 switch(k){
 case 'arch':case 'roots':case 'gate':
   arch();
   for(let j=0;j<n;j++){
     const x=(j-(n-1)*.5)*1.25;
     if(k==='roots')pole(x,h-1-j%3,0,.32,2+j%3,leaf);
     if(k==='gate')box(b,x,h+.4,0,.6,3,1,x*.18,8);
   }break;
 case 'fall':case 'aurora':
   if(k==='fall')box(d,0,h*.64,-2,11,h*1.35,4);
   for(let j=0;j<n+3;j++){
     const x=(j-(n+2)/2)*1.2;
     box(k==='fall'?(j%2?'#60d6ed':w):j%2?a:b,x,h*.61+Math.sin(j)*1.2,Math.sin(x)*.6,1.35,h*1.4,1,0,k==='fall'?7:1);
     if(k==='fall')rock(w,x,.8,1.5,2.7,1.5,2,0,2);
   }break;
 case 'pine':case 'cedar':case 'palm':case 'cactus':
   pole(0,h*.47,0,1.15,h,k==='cactus'?leaf:d);
   circle(n,(x,z,j)=>{
     if(k==='pine'||k==='cedar'){
       let r=(n-j)*.89+2;
       cone(j%2?leaf:'#145654',0,h*.32+j*1.65,0,r,4.6,r,0,1);
       if(k==='pine')cone(w,0,h*.32+j*1.65+.8,0,r*.69,3.28,r*.69,0,1);
     }else if(k==='cactus'){
       pole(x*1.6,2+j,z,1,3,leaf,-x*.54);rock(b,x*2.3,3.5+j,z,1,1,1);
     }else rock(leaf,x*2.6,h+.4,z*2.6,5,1.8,5,x*.42,1);
   });break;
 case 'flower':case 'lily':case 'sun':case 'coral':
   if(k!=='lily')pole(0,h/2,0,k==='sun'?2:.7,h,k==='sun'?d:leaf);
   circle(n+2,(x,z,j,t)=>{
     if(k==='coral'){pole(3*x,h*.42,z,1,h*(.4+j*.07),j%2?a:b,-x*.64);rock(w,4*x,h*.72+j*.29,z,1.3,1.3,1.3,0,2)}
     else if(k==='lily')rock(j%2?b:a,x*2,1,z*2,3,2,3,0,2);
     else rock(j%2?a:b,x*R,h+z*R,0,2.3,4,.9,-t,k==='sun'?4:1,h);
   });rock(w,0,k==='lily'?2:h,.5,3,3,2,0,8);break;
 case 'mushroom':case 'hive':case 'moss':case 'oasis':
   if(k==='oasis')part('pole','#37cddd',0,.28,0,11,.5,11);
   circle(n,(x,z,j)=>{
     const y=2+j*.91;
     if(k==='mushroom'||k==='hive')pole(x*3,y*.5,z*3,.84,y,w);
     rock(k==='moss'?leaf:j%2?a:b,x*3,k==='oasis'?1:y,z*3,3.6,k==='hive'?5:k==='moss'?y*2:2,3.6,0,1);
     if(k==='hive')rock(d,x*3,y,z*3+1.5,1.2,1.2,.6);
   });break;
 case 'bird':case 'eagle':case 'beetle':case 'butterfly':case 'fish':
   rock(d,0,0,0,1.7,2,5,0,3);rock(k==='eagle'?w:a,0,.6,2,1.7,1.7,1.8,0,3);
   for(const side of [-1,1])for(let j=0;j<n;j++){
     const size=k==='butterfly'?4:1;
     rock(j%2?b:a,side*(1+j*.76),.35,-j*.36,2,size,k==='beetle'?1.3:k==='fish'?1:3.6-j*.29,side*.2,5);
   }break;
 case 'wolf':case 'totem':
   for(let j=0;j<n;j++)box(j%2?d:b,0,.8+j*1.5,0,5-j*.3,1.5,4);
   rock(k==='wolf'?w:a,0,n*1.5+2,0,7,6,6);
   for(const s of [-1,1]){
     cone(d,s*2,n*1.5+5,0,2.6,4,2,s*-.25);
     box(a,s*1.35,n*1.5+2,2.6,1.4,.56,.6,s*.35,8);
   }
   rock(d,0,n*1.5+.55,3,2.5,1.4,2.6);break;
 case 'flag':case 'flags':case 'flags2':case 'fence':case 'pier':case 'bridge':
   for(let j=0;j<n;j++){
     const x=(j-n*.5)*2;
     const y=k==='fence'?2:k==='pier'?4:k==='bridge'?5+Math.sin(j*pi/(n-1))*2:h+(j%2)*2;
     pole(x,y*.5,0,.47,y);
     if(k.startsWith('flag'))box(j%2?a:b,x+1,y-1,0,k==='flags2'?2:1.7,k==='flag'?3:5,.26,0,1);
     else box(j%2?d:b,x,y,0,2.2,.6,4);
   }break;
 case 'lodge':case 'barn':case 'temple':case 'tent':case 'station':
   if(k!=='tent')box(k==='temple'?g:d,0,3,0,10,6,6);
   part('roof',a,0,k==='tent'?4:8,0,12,k==='tent'?8:5,8);
   for(let j=0;j<n;j++){
     let x=(j/(n-1)-.5)*8;
     if(k==='temple')pole(x,3,3.5,.9,6,w);
     else box(b,x,k==='tent'?1:3,3.2,.83,k==='barn'?4:1.8,.4,0,8);
   }
   if(k==='lodge'||k==='station'){pole(3,8,0,1.1,5);plume(11,g)}
   break;
 case 'wheel':case 'windmill':case 'mill':case 'vane':case 'pump':
   tower(h,k==='mill'?5:1.55);
   if(k==='mill')cone(b,0,h+1,0,7,4,7);
   rotor(k==='wheel'?h*.56:h,3,k==='windmill'?6:4.3);
   if(k==='pump')box(g,0,3,0,8,3,3);
   if(k==='vane')box(b,0,h,-3,5,3,.3);break;
 case 'prism':case 'shard':case 'crystal':case 'iceberg':case 'rock':case 'spire':
   circle(n,(x,z,j)=>{
let y=(j+1)*1.9;
     if(k==='iceberg'||k==='rock')rock(j%2?a:w,3*x,.26,3*z,5,y,5);
     else part(k==='prism'?'gem':k==='spire'?'roof':'cone',j%2?a:b,2*x,y*.48,2*z,2.8,y,2.8,-x*.35,k==='crystal'?8:0);
   });break;
 case 'volcano':case 'fire':case 'smoke':case 'forge':
   if(k==='volcano')cone(d,0,h*.5,0,14,h,14);
   else tower(h*.58,k==='forge'?6:2);
   plume(k==='volcano'?h*.78:h*.6,k==='smoke'?g:a);break;
 case 'cable':case 'tractor':case 'cart':case 'rover':case 'sub':case 'ship':case 'sail':case 'airship':
   {const m=air.has(k)?3:(k==='ship'||k==='sail')?2:0;
    part(k==='sub'||k==='airship'?'gem':'box',a,0,2,0,9,3.6,4,0,m);
    box(d,1,4.2,0,4,2.5,3,0,m);
    for(let j=0;j<n;j++){
      const x=(j/(n-1)-.5)*7;
      if(!m)ring(x,1,2,2.3,d);
      else rock(w,x,2,1.9,.82,.82,.82,0,m);
    }
    if(k==='sail'||k==='ship')part('roof',w,-1,8,0,6,10,1,0,2);
    if(k==='airship'||k==='cable')rock(b,0,8,0,13,6,6,0,m);
    if(k==='tractor')pole(-3,5,0,.5,4);
   }break;
 case 'observatory':case 'dish':case 'beacon':case 'buoy':case 'lighthouse':case 'tower':case 'lantern':case 'laser':case 'column':case 'silo':
   tower(h,k==='silo'?6:k==='lantern'?1:2.7);
   if(k==='dish'||k==='observatory'){
     rock(g,0,h,0,7,4,7);
     ring(0,h+1,1,8,b,8,1.14);
     pole(0,h+2,0,.53,6,a);
   }else if(k==='column'||k==='silo')cone(b,0,h+1,0,6,3,6);
   else{
     box(a,0,h+1.5,0,3,3,3,0,8);
     cone(b,0,h+4,0,5,2.5,5);
     if(k==='laser'||k==='lighthouse')box(a,0,h+6,0,.32,16,.32,.47,8);
   }break;
 case 'crane':case 'pipe':case 'hammer':case 'chain':
   tower(h);
   box(a,1,h,0,12,1,1);
   for(let j=0;j<n;j++)ring(5,h-1.2*j,0,1.6,b,1,j%2?.68:0);
   if(k==='hammer'||k==='crane')box(g,5,h-n*1.2,0,4,2,3,0,2);
   if(k==='pipe')tower(h+4,.87);break;
 case 'pyramid':
   for(let j=0;j<n;j++)box(j%2?a:d,0,j*1.65+.82,0,(n-j)*2,1.7,(n-j)*2);
   part('roof',b,0,n*1.65+1,0,3,2,3,0,8);break;
 case 'planet':case 'orbit':case 'satellite':case 'drone':
   rock(a,0,4,0,6,6,6,0,2);
   for(let j=0;j<n;j++){
     if(k==='planet'||k==='orbit')ring(0,4,0,7+j*.94,j%2?w:b,2,1.22+j*.042);
     else for(const s of [-1,1])box(j%2?d:b,s*(3+j*.86),4,0,.81,3,.5,0,2);
   }
   rock(w,4,4,0,1.4,1.4,1.4,0,9,4);break;
 case 'balloon':case 'kite':case 'rocket':
   part(k==='rocket'?'pole':'gem',a,0,4,0,6,9,k==='kite'?.53:6,0,3);
   cone(w,0,9,0,5,3,5,0,3);box(d,0,-1,0,2,2,2,0,3);
   for(let j=0;j<n;j++)rock(j%2?a:b,Math.sin(j),-2-j,0,1.3,1.5,1.3,0,3);
   break;
 case 'island':case 'cloud':case 'jelly':
   if(k==='island')cone(d,0,-2,0,13,9,13,pi,2);
   rock(k==='island'?leaf:k==='cloud'?w:a,0,3,0,11,4,9,0,2);
   circle(n,(x,z,j)=>{
     if(k==='island')cone(leaf,x*3,6,z*3,2.5,5+j,2.5,0,2);
     if(k==='cloud')rock(j%2?w:g,x*3,4,z*3,5,5,5,0,2);
     if(k==='jelly')box(j%2?a:b,x*3,-1,z*3,.47,6+j*.64,.42,x*.32,1);
   });break;
 default:throw Error(k);
 }
 if(k==='totem')box(b,0,n*1.5+1,-1,13,1.3,1.2);
 if(k==='hammer')box(d,5,h-n*1.2-1,0,2,2,2);
 if(k==='smoke')pole(0,h*.48,0,1.3,h*.92,g);
 if(k==='eagle')cone(b,0,.36,3,1.3,2,1,0,3,0,pi/2);
 if(k==='planet')rock(g,0,4,0,8,8,8,0,2);
 if(k==='drone')for(const s of [-1,1])ring(s*5,6,0,4,b,2,pi/2);
 if(k==='ship')box(d,2,6,0,1.5,5,1.5,0,2);
 // Region profile: monument height, transverse proportions, and trim follow
 // the local route. Decorations sharing a family still get distinct silhouettes.
 const width=.86+(index%8)*.048,stretch=.9+(index>>3)*.053;
 for(const p of parts){
   p.sx*=width;p.x*=width;p.sy*=stretch;p.y*=stretch;p.pivot*=stretch;
 }
 return parts;
}

function animatedMaterial(clock){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.76,flatShading:true});
 m.userData.transient=true;
 m.onBeforeCompile=s=>{
   s.uniforms.life=clock;
   s.vertexShader='attribute vec4 motion;attribute vec3 anchor;uniform float life;varying float glow;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     int mode=int(motion.x);
     float t=life+motion.y;
     glow=.12;
     vec3 v=position-anchor;
     vec3 across=vec3(motion.z,0.,motion.w);
     if(mode==1)transformed+=across*(.07*v.y*sin(t*1.94+v.y*.3));
     if(mode==2)transformed.y+=sin(t*1.35)*.85;
     if(mode==3||mode==5){
       transformed+=vec3(7.*sin(t*.41),2.*sin(t*.91),5.*cos(t*.41));
       if(mode==5)transformed.y+=abs(dot(v,across))*sin(t*4.2)*.54;
     }
     if(mode==4){
       float x=dot(v,across),c=cos(t*1.74),b=sin(t*1.74);
       transformed+=across*(x*(c-1.)-b*v.y);
       transformed.y+=x*b+v.y*(c-1.);
     }
     if(mode==6){
       float u=mod(v.y+t*4.,12.);
       transformed.y=anchor.y+u;
       transformed.x+=sin(u*.6+t)*.88;
       glow=1.-u/14.;
     }
     if(mode==7){glow=.48+.37*sin(v.y*1.6+t*8.);transformed.z+=.24*sin(t*3.+v.y);}
     if(mode==8)glow=.6+.4*sin(3.*t);
     if(mode==9)transformed+=vec3(6.*cos(t)-4.,sin(t)*2.,6.*sin(t));
   `);
   s.fragmentShader='varying float glow;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',
     '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*glow;');
 };
 return m;
}

export function populate(root,track,land,clock){
 const profile=district(track.index),material=animatedMaterial(clock);
 const transform=new T.Object3D(),part=new T.Object3D(),v=new T.Vector3(),ink=new T.Color();
 const groups=new Map(),sites=[];
 const recipe=profile.models.map(design);
 for(let j=0;j<120;j++){
   const distant=j>=80;
   const id=distant?j%5:(j*17)%40,model=profile.models[id],sky=air.has(model.kind)||track.theme==='sky';
   const side=(j+Math.floor(j/40))%2===0?1:-1;
   const scale=distant?2.8:model.family===0?1.47:1.03;
   let p;
   for(let attempt=0;attempt<40;attempt++){
     const u=((distant?(j-80)*2:j)+.37+attempt*.41)/80*full;
     p=track.sample(u,side*((distant?60:22)+(attempt%7)*4));
     if(land.clear(p,10*scale)&&sites.every(q=>(q.x-p.x)**2+(q.z-p.z)**2>325))break;
     p=null;
   }
   if(!p)continue;
   sites.push({x:p.x,z:p.z,id});
   const ground=land.height(p.x,p.z);
   const height=sky?p.y+(distant?26:11)+(id%4)*3:Math.max(ground,p.y-3);
   const yaw=p.yaw+pi+side*.57;
   transform.position.set(p.x,height,p.z);transform.rotation.y=yaw;
   transform.scale.setScalar(scale);transform.updateMatrix();
   const x=Math.cos(yaw),z=-Math.sin(yaw);
   function append(piece){
     const {type,c,sx,sy,sz,pitch,roll,mode,pivot}=piece;
     const solid=!mode&&!sky;
     const key=solid;
     if(!groups.has(key))groups.set(key,{positions:[],colors:[],motion:[],anchors:[],indices:[],patches:[],solid});
     const {positions,colors,motion,anchors,indices,patches}=groups.get(key);
     if(patches.at(-1)?.site!==j)patches.push({site:j,offset:indices.length,bounds:new T.Box3(),motion:!solid});
     const shape=shapes[type],start=positions.length/3;
     part.position.set(piece.x,piece.y,piece.z);
     part.rotation.set(pitch,0,roll);part.scale.set(sx,sy,sz);part.updateMatrix();
     part.matrix.premultiply(transform.matrix);ink.set(c);
     for(let i=0;i<shape.attributes.position.count;i++){
       v.fromBufferAttribute(shape.attributes.position,i).applyMatrix4(part.matrix);
       patches.at(-1).bounds.expandByPoint(v);
       positions.push(v.x,v.y,v.z);colors.push(ink.r,ink.g,ink.b);
       motion.push(mode,j*2.37,x,z);anchors.push(p.x,height+pivot*scale,p.z);
     }
     if(shape.index)for(const i of shape.index.array)indices.push(start+i);
     else for(let i=0;i<shape.attributes.position.count;i++)indices.push(start+i);
   }
   if(!sky&&height>ground+.1){
     const depth=(height-ground)/scale;
     append({type:'pole',c:'#455362',sx:12,sy:depth+1,sz:12,x:0,y:-depth*.5-.48,z:0,roll:0,pitch:0,mode:0,pivot:0});
   }
   for(const piece of recipe[id])append(piece);
 }
 for(const row of groups.values()){
   const geo=new T.BufferGeometry();
   for(const [key,arr,size] of [['position',row.positions,3],['color',row.colors,3],['motion',row.motion,4],['anchor',row.anchors,3]])
     geo.setAttribute(key,new T.Float32BufferAttribute(arr,size));
   geo.setIndex(row.indices);geo.computeVertexNormals();geo.computeBoundingSphere();geo.boundingSphere.radius+=14;
   const mesh=new T.Mesh(geo,material);mesh.userData.tile=true;
   mesh.userData.patches=row.patches;
   row.patches.forEach((patch,i)=>{patch.indices=geo.index.array.subarray(patch.offset,row.patches[i+1]?.offset)});
   if(row.solid)mesh.userData.solid='land';
   root.add(mesh);
 }
 return {...profile,sites};
}
