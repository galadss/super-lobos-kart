import {dress,faceCamera} from './rider.js';
import {riderId} from './editions.js';
import * as THREE from 'three';
import {abilities,categories,partNames,attributes,labels,tune,preset,saveKit,summary} from './parts.js';
import {fitKit,deployWings} from './kart-kit.js';
import './garage.css';

const icons=[
 '<circle cx="16" cy="16" r="12"/><circle cx="16" cy="16" r="6"/><path d="M16 4v6m0 12v6M4 16h6m12 0h6"/>',
 '<path d="M3 23v-6l4-2 4-6h10l5 6 3 2v6h-4m-6 0h-6M9 15h14"/><circle cx="9" cy="23" r="3"/><circle cx="23" cy="23" r="3"/>',
 '<path d="M5 12h5V8h11v4h4v4l4-2v11l-4-2v3H12l-4-5H5zM13 5h6m-3 0v3M2 13v9m1-4h2m12-6-3 6h4l-2 5"/>',
 '<path d="M16 15 2 7l3 8 11 10 11-10 3-8zM6 15l10 5 10-5M16 9v6"/>'
];
const icon=i=>'<svg viewBox="0 0 32 32" aria-hidden="true">'+icons[i]+'</svg>';
const metric=(key,v)=>key==='max'?Math.round(v*20)+' km/h':v.toFixed(1).replace('.',',')+(key==='air'?' s':'');
const angles=[.48,-.56,2.63,-2.47];
export function makeGarage(ui,renderer,world,drivers,groups){
  const studio=new THREE.Scene(),cam=new THREE.PerspectiveCamera(34,1,.1,40);
  studio.background=new THREE.Color('#07172b');
  studio.add(new THREE.HemisphereLight('#dfedff','#a7bfff',2.05));
  for(const [color,intensity,x,y,z] of [['#c6ebff',3,5,6,4],['#52dfff',4,-3,3,-6],['#ffffff',1.5,0,0,5]]){
    const l=new THREE.DirectionalLight(color,intensity);l.position.set(x,y,z);studio.add(l);
  }
  const disc=new THREE.Mesh(new THREE.CylinderGeometry(3,3.25,.28,80),new THREE.MeshStandardMaterial({color:'#21384d',metalness:.62,roughness:.52}));
  disc.position.y=-.14;studio.add(disc);
  for(const radius of [2.5,2.89,3.05]){
    const rim=new THREE.Mesh(new THREE.TorusGeometry(radius,.018,5,88),new THREE.MeshBasicMaterial({color:radius===2.89?'#34e8ff':'#367395'}));
    rim.rotation.x=Math.PI/2;rim.position.y=.017;studio.add(rim);
  }
  let index,driver,group,kit,category,preview,confirm,cancel,angle,drag,goal,idle;
  function update(){
    fitKit(group,driver.color,kit);
    deployWings(group,category===3?1:.2);
    const d=tune(driver,index,kit);
    if(!driver.edition)ui.querySelector('.kit-list').innerHTML=partNames[category].map((name,i)=>
      '<button data-index="'+i+'" aria-pressed="'+(kit[category]===i)+'"><span>'+String(i+1).padStart(2,'0')+'</span><div><b>'+name+'</b><small>'+summary(category,i)+'</small></div></button>').join('');
    ui.querySelectorAll('[data-category]').forEach((e,c)=>{
      e.setAttribute('aria-pressed',c===category);e.querySelector('small').textContent=partNames[c][kit[c]];
    });
    ui.querySelector('.kit-metrics').innerHTML=attributes.map((key,i)=>{
      const base=key==='air'?3:driver[key];
      const percent=d[key]/(key==='air'?6:10)*100;
      return '<div><label>'+labels[i]+'</label><strong>'+metric(key,d[key])+'</strong><em style="--amount:'+percent+'%;--base:'+Math.min(percent,base/(key==='air'?6:10)*100)+'%"></em></div>';
    }).join('');
    ui.querySelector('.kit-title').textContent=driver.kart||partNames[category][kit[category]];
  }
  function change(i){
    category=(i+4)%4;
    goal=angles[category];idle=0;update();
  }
  function open(i,done,back,online=false,variant){
    close();
    index=i;driver={...drivers[i],...variant};kit=variant?variant.kit.slice():preset(i);group=groups[i];
    dress(group,riderId(index,variant?.edition));
    confirm=done;cancel=back;category=0;angle=goal=variant ? .69 : angles[0];idle=0;
    studio.add(group);group.visible=true;group.position.set(0,0,0);group.rotation.set(0,0,0);
    group.userData.body.material.emissiveIntensity=0;
    ui.innerHTML=`<main class="garage" style="--pilot:${driver.color}">
      <header><button data-shop="back">‹ ${online?'Sair':'Pilotos'}</button><div><small>OFICINA DA MATILHA</small><h1>${driver.name} <i>/ 0${i+1}</i></h1></div>
      <div class="kit-skill"><b>✦ ${abilities[i][0]}</b><small>${abilities[i][1]}</small></div></header>
      <section class="kit-preview"><span class="kit-title"></span><small>↔ Arraste para girar</small></section>
      <div class="kit-metrics"></div>
      <aside><nav>${categories.map((c,k)=>'<button data-category="'+k+'">'+icon(k)+'<b>'+c+'</b><small></small></button>').join('')}</nav>
      <section class="kit-list"></section>
      <footer><button data-shop="reset">Restaurar</button><button data-shop="go">${online?'Pronto':'Largar'}　 →</button></footer></aside>
    </main>`;
    if(variant){
      ui.querySelector('.garage nav').remove();
      ui.querySelector('[data-shop=reset]').remove();
      ui.querySelector('.garage aside').classList.add('exclusive');
      ui.querySelector('.kit-list').innerHTML=`<img src="/riders/${variant.id}-card.webp" alt=""><strong>${variant.kart}</strong><small>Kart exclusivo · Peças fixas</small>`;
    }
    preview=ui.querySelector('.kit-preview');
    preview.onpointerdown=e=>{drag=e.clientX;preview.setPointerCapture(e.pointerId)};
    preview.onpointermove=e=>{if(drag==null)return;angle=goal=angle+(e.clientX-drag)*.013;drag=e.clientX;idle=0};
    preview.onlostpointercapture=()=>drag=null;
    ui.querySelector('.garage').onclick=e=>{
      const target=e.target.closest('button');if(!target)return;
      const {shop,index,category}=target.dataset;
      if(index!=null){kit[Number(ui.querySelector('[data-category][aria-pressed=true]').dataset.category)]=Number(index);update()}
      if(category!=null)change(Number(category));
      if(shop==='back')cancel();
      if(shop==='reset'){kit=[0,0,0,0];update()}
      if(shop==='go')accept();
    };
    update();
  }
  function accept(){if(!group)return;if(!driver.edition)saveKit(index,kit);confirm(kit.slice())}
  function close(){
    if(!group)return;
    world.add(group);group.visible=false;group=null;preview=null;drag=null;
    renderer.setScissorTest(false);renderer.setViewport(0,0,innerWidth,innerHeight);
  }
  function draw(dt){
    if(!preview)return;
    const rect=preview.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    idle+=dt;
    if(idle>2.8&&drag==null)goal+=dt*.32;
    angle+=Math.atan2(Math.sin(goal-angle),Math.cos(goal-angle))*(1-Math.exp(-dt*8));
    cam.aspect=rect.width/rect.height;cam.updateProjectionMatrix();
    const radius=Math.max(category===3?6.8:6, (category===3?9:7)/cam.aspect);
    cam.position.set(radius*Math.sin(angle),.83+radius*.43,radius*Math.cos(angle));
    cam.lookAt(0,.85,0);
    group.userData.driver.visible=true;
    faceCamera(group.userData.driver,cam);
    group.userData.controls.pose(group.userData.driver,0,dt);
    const vp=[rect.left,innerHeight-rect.bottom,rect.width,rect.height];
    renderer.setScissor(...vp);renderer.setScissorTest(true);renderer.setViewport(...vp);
    renderer.render(studio,cam);
    renderer.setScissorTest(false);renderer.setViewport(0,0,innerWidth,innerHeight);
  }
  function move(x,y){if(driver.edition){goal+=x*.55;idle=0;return}if(x)change(category+x);if(y){kit[category]=(kit[category]+y+10)%10;update()}}
  return {open,close,draw,move,accept,back:()=>cancel()};
}
