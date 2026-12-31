import * as T from 'three';
import {GRAND_PRIX} from './circuits.js';
import {faceCamera} from './rider.js';
import './ceremony.css';

const palettes=[
  ['#061346','#00e8df','#89baff'],['#02242c','#98ec8e','#146654'],
  ['#260c29','#ff612f','#862b43'],['#632159','#ffbe5d','#c55641'],
  ['#090b37','#9960fa','#493ba8'],['#001047','#008fbd','#115ea0'],
  ['#153c7a','#ffdb7e','#957241'],['#0e0c36','#896fe7','#363571']
];
const podiumX=[0,-5.7,5.7],levels=[7.5,4.95,2.7],medals=['#ffcb47','#c1e5ff','#ff9252'];
export const announceAt=10.7,ceremonyLength=24;
const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
const mix=T.MathUtils.lerp;

export function buildStage(gp,top){
  const stage=new T.Scene(),cam=new T.PerspectiveCamera(44,1,.08,360);
  const accent=GRAND_PRIX[gp].color,[night,light,land]=palettes[gp];
  const stageProps=[],podiums=[],beams=[],mats=new Map();
  let seed=501+gp;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function put(geo,color,x,y,z,parent=stage,lit=true){
    const key=color+lit;
    if(!mats.has(key))mats.set(key,lit?new T.MeshStandardMaterial({color,roughness:.43,metalness:.18}):new T.MeshBasicMaterial({color}));
    const obj=new T.Mesh(geo,mats.get(key));
    obj.position.set(x,y,z);parent.add(obj);
    return obj;
  }
  const box=(x,y,z,w,h,d,c,parent,lit)=>put(new T.BoxGeometry(w,h,d),c,x,y,z,parent,lit);
  const cone=(x,y,z,r,h,c,n=7)=>put(new T.ConeGeometry(r,h,n),c,x,y,z);
  const sky=new T.Mesh(new T.SphereGeometry(130,36,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{zenith:{value:new T.Color(night)},rim:{value:new T.Color(light)}},
    vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 dir;uniform vec3 zenith,rim;
    void main(){vec3 n=normalize(dir);float g=smoothstep(-.12,.55,n.y);
      gl_FragColor=vec4(mix(rim,zenith,g),1.);
      #include <colorspace_fragment>
    }`
  }));
  stage.add(sky,new T.HemisphereLight(0xfffaff,0xa0cbff,1.95));
  const sun=new T.DirectionalLight(0xffedc6,3.3);sun.position.set(4,9,6);stage.add(sun);
  const back=new T.DirectionalLight(accent,3.2);back.position.set(-6,4,-7);stage.add(back);
  stage.fog=new T.Fog(land,26,95);
  const stars=new T.BufferGeometry(),dots=[];
  for(let i=0;i<750;i++)dots.push(rand()*112-56,rand()*37-4,-15-rand()*20);
  stars.setAttribute('position',new T.Float32BufferAttribute(dots,3));
  stage.add(new T.Points(stars,new T.PointsMaterial({color:'#ffffee',size:.115,transparent:true,opacity:.8})));
  const planet=put(new T.SphereGeometry(gp===4?8:4,32,18),gp===4?'#ffc9f1':'#fff5c3',-15,14,-34,stage,false);
  if(gp===4)put(new T.TorusGeometry(12,.6,8,64),'#e49dff',-15,14,-34,stage,false).rotation.set(1.26,-.4,0);
  if(gp===5)planet.visible=false;
  for(let j=0;j<26;j++){
    const x=j*4-50,z=-18-rand()*25,h=7+rand()*16;
    if(gp===0){
      const ice=put(new T.OctahedronGeometry(1),j%2?accent:land,x,1,z);ice.scale.set(4,h,3);ice.rotation.z=rand()-.5;
    }else if(gp===1){
      box(x,4,z,1,12,1,'#513e32');
      for(let n=0;n<3;n++)cone(x,h*.45+n*3,z,6-n,12-n,n===2?'#57a749':land);
    }else if(gp===2){
      put(new T.CylinderGeometry(1.6,9,h,7),land,x,h/2-5,z);
      put(new T.CylinderGeometry(1.7,1.85,.5,7),'#ff800e',x,h-5,z,stage,false);
      box(x,h/2-5,z+3.9,.5,h,.3,'#ff4900',stage,false).rotation.x=-.33;
    }else if(gp===3){
      for(let n=0;n<4;n++)put(new T.CylinderGeometry(3,3.6,h/4,6),n%2?land:'#ff884d',x,(n+.5)*h/4-5,z);
    }else if(gp===4){
      const rock=put(new T.IcosahedronGeometry(1+rand()*1.8),land,x,h,z);stageProps.push(rock);
    }else if(gp===5){
      for(let n=-1;n<=1;n++)put(new T.CapsuleGeometry(.65,h*.48,3,6),j%2?'#ed6298':'#36cfba',x+n*1.5,h*.24,z).rotation.z=-n*.4;
      const bubble=put(new T.SphereGeometry(.33,10,8),accent,x,h,z,stage,false);stageProps.push(bubble);
    }else if(gp===6){
      cone(x,0,z,10,h,land);
      if(j%3===0){
        put(new T.CylinderGeometry(.85,1.9,13,10),'#fff3bd',x,6,z+6);
        const mill=new T.Group();mill.position.set(x,12,z+7);stage.add(mill);stageProps.push(mill);
        for(let n=0;n<2;n++)box(0,0,0,.8,10,.22,'#fffdc2',mill).rotation.z=n*Math.PI/2;
      }
    }else{
      cone(x,1,z,10,h*1.6,land,5);
      cone(x,1+h*.61,z,2.6,h*.41,'#e2ecff',5);
      if(j%4===0)box(x,h+7,z,.14,11,.14,'#c3eaff',stage,false).rotation.z=.48;
    }
  }
  put(new T.CylinderGeometry(28,30,1,52),'#071327',0,-.55,0);
  for(const side of [-1,1]){
    for(let i=0;i<5;i++)box(side*(9.3+i*1.45),4,-6,.3,18-i*1.2,.5,accent,stage,false).rotation.z=-side*.26;
    for(let j=0;j<3;j++){
      const beam=new T.Mesh(new T.ConeGeometry(2.3,40,12,1,true).translate(0,-20,0).rotateZ(Math.PI),
        new T.MeshBasicMaterial({color:accent,transparent:true,opacity:.13,depthWrite:false,blending:T.AdditiveBlending}));
      beam.position.set(side*(9+j*2),0,-5-j);stage.add(beam);beams.push(beam);
    }
  }  for(const radius of [10,10.2,13,13.35,15]){
    const ring=put(new T.RingGeometry(radius,radius+.07,100),accent,0,-.02,0,stage,false);
    ring.rotation.x=-Math.PI/2;
  }
  const trophy=new T.Group();stage.add(trophy);
  const glint=new T.PointLight('#ffcf65',33,7);
  glint.position.set(1.6,1.15,2);trophy.add(glint);
  const gold='#ffb424';
  put(new T.CylinderGeometry(1.02,.39,1.3,24),gold,0,.35,0,trophy);
  put(new T.CylinderGeometry(.15,.26,.65,12),gold,0,-.55,0,trophy);
  put(new T.CylinderGeometry(.53,.68,.26,12),gold,0,-.9,0,trophy);
  for(const sign of [-1,1])put(new T.TorusGeometry(.42,.095,8,24),gold,sign*.9,.51,0,trophy);
  const confetti=new T.InstancedMesh(new T.BoxGeometry(.105,.24,.03),new T.MeshBasicMaterial(),440);
  const pose=new T.Object3D(),bits=[];
  for(let i=0;i<confetti.count;i++){
    bits.push([rand()*27-13.5,rand()*24,rand()*11-6,4+rand()*4]);
    confetti.setColorAt(i,new T.Color([accent,'#ffee92','#fff','#ff5687'][i%4]));
  }
  confetti.frustumCulled=false;stage.add(confetti);
  const mounts=top.map((r,i)=>{
    const platform=new T.Group();stage.add(platform);podiums.push(platform);
    const c=medals[i],kart=r.group;
    box(0,-6,0,5.55,12,5.4,'#07132b',platform);
    box(0,-1.38,2.72,5.32,2.28,.04,'#102446',platform);
    for(const y of [-.09,-2.57])box(0,y,0,5.58,.12,5.57,c,platform,false);
    for(const side of [-1,1])box(side*2.55,-5,2.76,.05,10,.04,c,platform,false);
    const bars=[[0,.7,1.02,.18],[.42,.35,.18,.82],[.42,-.35,.18,.82],[0,-.7,1.02,.18],[-.42,-.35,.18,.82],[0,0,1.02,.18]];
    for(const n of [[1,2],[0,1,5,4,3],[0,1,5,2,3]][i]){
      const [x,y,w,h]=bars[n];box(x-(i?0:.42),y-1.36,2.81,w,h,.04,c,platform,false);
    }
    const shadow=put(new T.CircleGeometry(1.76,24),'#020611',0,.014,0,platform,false);shadow.rotation.x=-Math.PI/2;
    const original={parent:kart.parent,p:kart.position.clone(),q:kart.quaternion.clone()};
    stage.add(kart);kart.visible=true;kart.userData.driver.visible=true;
    return original;
  });
  function draw(t,renderer){
    const aspect=innerWidth/innerHeight;
    cam.aspect=aspect;cam.updateProjectionMatrix();
    const toSilver=ease(t,3.3,5.65),toGold=ease(t,8.2,10.95),wide=ease(t,15.3,21);
    const focusX=mix(mix(5.7,-5.7,toSilver),0,toGold);
    const y=mix(mix(levels[2],levels[1],toSilver),levels[0],toGold);
    const dist=mix(Math.max(10.5+1.9*toGold,7.3/aspect),Math.max(21,25/aspect),wide);
    stage.fog.near=dist+7;stage.fog.far=dist+80;
    cam.position.set(focusX+2.6*Math.cos(t*.5),y+.55+ease(t,0,3)*1.15+wide*1.5,dist);
    sky.position.copy(cam.position);
    cam.lookAt(focusX,mix(y+.05+1.25*toGold,6.35,wide),0);
    for(let i=0;i<3;i++){
      const {group:kart}=top[i],rise=ease(t,[8.3,3.35,0][i],[10.95,5.6,1.58][i]);
      const height=mix(-3.5,levels[i],rise);
      podiums[i].position.set(podiumX[i],height,0);
      kart.position.set(podiumX[i],height+.06,0);
      kart.rotation.set(0,.21*Math.sin(t*.76+i)-podiumX[i]*.042,0);
      faceCamera(kart.userData.driver,cam);
      kart.userData.controls.pose(kart.userData.driver,0,1/60);
    }
    trophy.visible=t>=announceAt;
    trophy.position.set(0,11.63+.12*Math.sin(t*2),0);
    trophy.scale.setScalar(.91*ease(t,announceAt,11.55));trophy.rotation.y=.46*Math.sin(t*1.9);
    beams.forEach((b,i)=>{b.rotation.z=Math.sin(t*.71+i*1.7)*.56});
    stageProps.forEach((o,j)=>{
      if(gp===6)o.rotation.z=.54*t+j;
      if(gp===4)o.rotation.y=.32*t+j;
      if(gp===5)o.position.y=(j*3+t*2)%21;
    });
    confetti.visible=t>=announceAt;
    if(confetti.visible){
      bits.forEach(([x,y,z,v],i)=>{
        const a=t-announceAt;
        pose.position.set(x+Math.sin(i+a*2),17-((v*a-y+24)%24)+(1-ease(a,0,3))*18,z);
        pose.rotation.set(i+t*v,t*v,i+t);pose.updateMatrix();confetti.setMatrixAt(i,pose.matrix);
      });
      confetti.instanceMatrix.needsUpdate=true;
    }
    renderer.render(stage,cam);
  }
  function dispose(){
    mounts.forEach(({parent,p,q},i)=>{
      const kart=top[i].group;parent.add(kart);kart.position.copy(p);kart.quaternion.copy(q);kart.visible=false;
    });
    const materials=new Set();
    stage.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose();if(o.material)materials.add(o.material)});
    materials.forEach(m=>m.dispose());
    stage.clear();
  }
  return {draw,dispose};
}


export function awardShow(ui,gp,top,scores,skip){
  const film=document.createElement('section');
  film.className='cup-film';
  film.innerHTML='<header></header><article><span></span><strong></strong></article><button type="button">Pular　»</button><i></i>';
  film.querySelector('button').onclick=skip;
  film.querySelector('header').textContent='Grand Prix　 /　 '+GRAND_PRIX[gp].name;
  ui.classList.add('awarding');ui.append(film);
  const caption=film.querySelector('article');
  let stage,last;
  return {
    time:-6,announceAt,champion:top[0].rider,
    frame(dt,renderer){
      this.time+=dt;
      const t=this.time;
      if(t>=ceremonyLength){skip();return false}
      film.lastChild.style.transform='scaleX('+((t+6)/(ceremonyLength+6))+')';
      const place=t<0?-1:t<4.7?2:t<announceAt?1:0;
      if(place!==last){
        last=place;caption.style.setProperty('--medal',medals[place]||'#fff');
        caption.querySelector('span').textContent=place<0?'Quarta etapa concluída':(place===0?'1º lugar geral':(place+1)+'º lugar')+'　 /　 '+scores[top[place].index]+' pts';
        caption.querySelector('strong').textContent=place<0?'Bandeirada final':top[place].name;
        caption.animate([{opacity:0,transform:'translateY(30px)'},{opacity:1,transform:'none'}],{duration:400});
      }
      if(t<0)return false;
      stage??=buildStage(gp,top);
      stage.draw(t,renderer);
      return true;
    },
    dispose(){stage?.dispose();film.remove();ui.classList.remove('awarding')}
  };
}
