import {tileSurface} from './visibility.js';
import {swim} from './water.js';
import * as T from 'three';
const tau=Math.PI*2;
const vec=(...v)=>new T.Vector3(...v);
function temporary(m){m.userData.transient=true;return m}
function mesh(group,g,m){
  const o=new T.Mesh(g,temporary(m));group.add(o);return o;
}
// Build luminous markings with the local track frame, including inverted normals.
function surface(track,d,x,h){
  const p=track.sample(track.phaseForUnits(d),x),a=p.pitch||0;
  return [p.x-Math.sin(p.yaw)*Math.sin(a)*h,p.y+Math.cos(a)*h,p.z-Math.cos(p.yaw)*Math.sin(a)*h];
}
function ribbons(root,track,water){
  const batches=new Map(),H=8.4;
  function quad(color,a,b,c,d){
    if(!batches.has(color))batches.set(color,[]);
    batches.get(color).push(...a,...b,...c,...c,...b,...d);
  }
  for(const phase of track.pads){
    const center=phase/tau*track.length;
    const p=(d,x,h=.115)=>surface(track,center+d,x,h);
    for(let i=-6;i<6;i++){
      quad('#04223d',p(i,-H,.08),p(i,H,.08),p(i+1,-H,.08),p(i+1,H,.08));
    }
    for(const side of [-1,1]){
      for(const x of [0,5.3,-5.3])for(let j=0;j<4;j++){
        const d=j*2.8-5.65;
        quad(j%2?'#fdff91':'#00ffee',p(d,x+side*2.4),p(d+1.45,x),p(d+1.27,x+side*2.4),p(d+2.72,x));
      }
    }
  }
  for(const loop of track.loops){
    const begin=loop.start-65,end=loop.end+24;
    for(let d=begin;d<end;d+=1.25){
      for(const side of [-1,1]){
        const p=(s,x,y)=>surface(track,d+s,side*x,y);
        quad('#153160',p(0,8.7,.04),p(0,9,1.1),p(1.25,8.7,.04),p(1.25,9,1.1));
        quad((d-begin)%8<5?'#4afbff':'#ab66ff',p(0,8.94,.96),p(0,8.98,1.19),p(1.25,8.94,.96),p(1.25,8.98,1.19));
        if((d-begin)%10<2.5)quad('#62eaff',p(0,6.9,.082),p(1,7.8,.082),p(1,6.9,.082),p(2,7.8,.082));
      }
    }
  }
  // The lake portals are closed cylinders. Thin panes share fewer draw
  // calls than individual transparent rings and retain sight of the fish.
  for(const [start,end] of track.tubes){
    const sections=Math.ceil((end-start)*track.length/2.5);
    const arc=(i,j)=>surface(track,(start+i/sections*(end-start))*track.length,
      12.2*Math.cos(j*tau/32),1.3+12.2*Math.sin(j*tau/32));
    for(let i=0;i<sections;i++){
      const support=i%8===0||i===sections-1;
      for(let j=0;j<32;j++){
        const color=support?(j%4===0?'#54fff7':'#164364'):j===1||j===14?'#3bfff6':j===6||j===9?'#427d9a':'glass';
        const a=arc(i,j),b=arc(i,j+1),c=arc(i+1,j),d=arc(i+1,j+1);
        quad(color,a,b,c,d);
      }
    }
    // Top of the lake over the transparent tunnel. Keep the road clear
    // where the tube emerges above the surface.
    for(let i=0;i<sections;i++){
      const roof=(k,x)=>{
        const p=arc(k,8),a=track.sample((start+k/sections*(end-start))*tau);
        return [p[0]+Math.cos(a.yaw)*x,Math.max(p[1]+2,1.2),p[2]-Math.sin(a.yaw)*x];
      };
      for(let x=-55;x<55;x+=5)quad('roof',roof(i,x),roof(i,x+5),roof(i+1,x),roof(i+1,x+5));
    }
  }
  for(const [from,to,level] of track.dives){
    const n=Math.ceil((to-from)*track.length/3);
    const bank=(i,x)=>{
      const p=track.sample((from+(to-from)*i/n)*tau,x);
      return [p.x,level+.09*Math.sin(i*1.7),p.z];
    };
    for(let i=0;i<n;i++)for(let x=-48;x<48;x+=3)quad('lake',bank(i,x),bank(i,x+3),bank(i+1,x),bank(i+1,x+3));
  }
  for(const [name,vertices] of batches){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    const mat=name==='roof'||name==='lake'?water.material(name):new T.MeshBasicMaterial({color:name==='glass'?'#03bdf9':name,side:T.DoubleSide,toneMapped:false,transparent:name==='glass',opacity:name==='glass'?.19:1,depthWrite:name!=='glass'});
    if(vertices.length>9000){
      geo.setIndex(Array.from({length:vertices.length/3},(_,i)=>i));
      tileSurface(root,geo,temporary(mat),['glass','#54fff7','#164364','#3bfff6','#427d9a'].includes(name)?'roof':name==='#153160'?'rail':undefined);
      continue;
    }
    const panel=mesh(root,geo,mat);
    if(['glass','#54fff7','#164364','#3bfff6','#427d9a'].includes(name))panel.userData.solid='roof';
    if(name==='#153160')panel.userData.solid='rail';
  }
}
// Instanced low-poly scenery. One draw call per shape regardless of circuit size.
function scatter(root,clock){
  const sets=new Map(),dummy=new T.Object3D();
  const add=(kind,p,scale,color,yaw=0,roll=0,pitch=0)=>{
    if(!sets.has(kind))sets.set(kind,[]);
    dummy.position.copy(p);dummy.rotation.set(pitch,yaw,roll,'YXZ');dummy.scale.set(...scale);dummy.updateMatrix();
    sets.get(kind).push([dummy.matrix.clone(),new T.Color(color)]);
  };
  const finish=()=>{
    for(const [kind,rows] of sets){
      const geometry=kind==='stone'?new T.IcosahedronGeometry(1,0):(kind==='cone'||kind==='tail')?new T.ConeGeometry(1,1,7):kind==='block'?new T.BoxGeometry():new T.SphereGeometry(1,9,6);
      const material=temporary(new T.MeshStandardMaterial({flatShading:true,roughness:.68,
        emissive:kind==='bubble'?0x18aac7:0,transparent:kind==='bubble',opacity:kind==='bubble'?.68:1}));
      if(kind==='tail')geometry.rotateX(Math.PI/2).translate(0,0,-1.7);
      if(kind==='eye')geometry.translate(0,1,5.5);
      if(['bubble','fish','tail','eye'].includes(kind))swim(material,kind,clock);
      const group=new T.InstancedMesh(geometry,material,rows.length);
      if(kind==='fish'||kind==='eye'||kind==='bubble'){
        group.userData.coarse=new T.IcosahedronGeometry(1,0);
        if(kind==='eye')group.userData.coarse.translate(0,1,5.5);
      }
      if(['bubble','fish','eye','tail'].includes(kind))group.userData.excursion=6;
      rows.forEach(([matrix,color],i)=>{group.setMatrixAt(i,matrix);group.setColorAt(i,color)});
      if(kind==='stone'||kind==='cone'||kind==='block')group.userData.solid='land';
      root.add(group);
    }
  };
  return {add,finish};
}
function aquatic(track,random,add){
  const deep=track.biome==='deep';
  const ranges=deep?[[0,1]]:[...track.tubes,...track.dives];
  for(const [start,end,level] of ranges){
    const count=Math.floor((end-start)*track.length/16);
    for(let j=0;j<count;j++){
      const u=start+(end-start)*(j+random())/count;
      const side=j%2?1:-1;
      const p=track.sample(u*tau,side*(16+random()*12));
      if(p.loop)continue;
      const {x,y,z,yaw}=p;
      if(level!=null&&y>level-10)continue;
      if(side<0&&u>.29&&u<.4)continue;
      const base=deep?Math.min(y-9,-9):y-3;
      const high=5+random()*10;
      add('stone',vec(x,base,z),[5,high,5],'#146b85',yaw);
      const coral=['#ff506f','#ffb245','#be7dff','#34ecc9'][j%4];
      for(let k=-2;k<=2;k++){
        const size=2+random()*3.7;
        add('cone',vec(x+k,base+high*.83,z),[.76,size,.85],coral,yaw,k*.41);
      }
      for(let k=0;k<7;k++){
        const size=.09+random()*.3;
        add('bubble',vec(x+random()*3,y+random()*17,z),[size,size,size],'#bfffff');
      }
      if(j%3)continue;
      for(let k=0;k<6;k++){
        const v=vec(x+random()*5,y+3+random()*6,z+random()*7);
        const a=yaw+side*1.3;
        add('fish',v,[.53,.74,1.65],k%3?'#fed346':'#fb714f',a);
        add('tail',v,[.32,1.05,1.05],'#ff7336',a);
        add('eye',v,[.44,.19,.2],'#06293b',a);
      }
      if(deep&&j%6===0){
        for(const s of [-1,1]){
          const a=track.sample(u*tau,s*13);
          add('block',vec(a.x,y+3,a.z),[3.2,26,3.2],'#347d8a',yaw);
          add('block',vec(a.x,y+15,a.z),[4.5,1.5,4.5],'#63ccbd',yaw);
        }
        const top=track.sample(u*tau);
        add('block',vec(top.x,y+16,top.z),[31,1.8,3.6],'#83e3d3',yaw);
      }
    }
  }
}
function cosmos(root,track,random,add,horizon){
  const dots=[];
  for(let i=0;i<4000;i++){
    const angle=random()*tau,y=random()*2-1,r=Math.sqrt(1-y*y);
    dots.push(350*Math.sin(angle)*r,350*y,350*Math.cos(angle)*r);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(dots,3));
  horizon.add(new T.Points(geo,temporary(new T.PointsMaterial({size:1.55,color:0xf1f6ff,fog:false,toneMapped:false,sizeAttenuation:false}))));
  for(let j=0;j<4;j++){
    const yaw=track.sample(0).yaw+.46+j*1.58;
    const radius=[54,34,41,22][j];
    const planet=mesh(horizon,new T.SphereGeometry(radius,44,26),
      new T.ShaderMaterial({uniforms:{tint:{value:new T.Color(['#eb8e45','#7253d7','#1585c3','#fa7894'][j])}},
        vertexShader:'varying vec3 n;void main(){n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`varying vec3 n;uniform vec3 tint;
          void main(){float k=n.y+.017*sin(n.z*16.+n.y*28.);
          float band=.35+.42*pow(sin(19.*k),2.)+.24*sin(k*85.);
          float sun=clamp(dot(n,normalize(vec3(-.35,.8,.31)))+.29,.1,1.);
          gl_FragColor=vec4((tint*(.43+band)+vec3(.15*band))*sun,1.);
          #include <colorspace_fragment>
          }`}));
    planet.position.set(Math.sin(yaw)*232,64+j*8,Math.cos(yaw)*232);
    planet.rotation.z=.43;
    if(j%2===0)for(const [a,b] of [[1.24,1.53],[1.58,1.68],[1.75,1.78]]){
      const ring=mesh(planet,new T.RingGeometry(radius*a,radius*b,100),
        new T.MeshBasicMaterial({color:j?'#53cfff':'#ffd395',transparent:true,opacity:.73,side:T.DoubleSide,fog:false}));
      ring.rotation.x=1.47;
    }
  }
  for(let i=0;i<410;i++){
    const p=track.sample(random()*tau,(i%2?-1:1)*(36+random()*60));
    const r=.6+random()**3*10;
    add('stone',vec(p.x,p.y-35+random()*64,p.z),[r,r*.7,r],i%5?'#655789':'#956a78',random()*tau,random()*tau);
  }
}
export function buildEffects(root,track,land,random,water){
  ribbons(root,track,water);
  const {add,finish}=scatter(root,water.time);
  const horizon=new T.Group();
  if(track.biome==='space'){
    root.add(horizon);cosmos(root,track,random,add,horizon);
  }
  if(track.biome==='deep'||track.tubes.length||track.dives.length)aquatic(track,random,add);
  if(track.theme==='mountain'||track.index===2){
    for(let i=0;i<280;i++){
      const p=track.sample(random()*tau,(i%2?1:-1)*(55+random()*70));
      if(!land.clear(p,27))continue;
      const base=land.height(p.x,p.z)-12;
      const h=65+random()*100,r=17+random()*10;
      add('cone',vec(p.x,base+h/2,p.z),[r,h,r],'#53627e',p.yaw);
      add('cone',vec(p.x,base+h*.876,p.z),[r*.27,h*.258,r*.27],'#e3f4ff',p.yaw);
    }
  }
  finish();
  return (camera,time)=>{
    if(horizon.parent)horizon.position.copy(camera.position);
    if(horizon.parent)horizon.rotation.y=time*.009;
  };
}
