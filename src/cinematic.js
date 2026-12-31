import {district} from './districts.js';
import './cinematic.css';
import {gridSeconds,shotSeconds,shots,raceLead,canSkipTour} from './start-clock.js';
export function mountPreview(ui,S,track,host,onSkip){
  if(S.countdown<=gridSeconds)return;
  const local=district(track.index);
  ui.insertAdjacentHTML('afterbegin',`<section class="track-preview">
    <header>SUPER LOBOS KART　 /　 CIRCUITO ${String(S.circuitIndex+1).padStart(2,'0')}</header>
    <div><small>${S.championship?'GRAND PRIX　 •　 ETAPA '+(S.round+1)+'/4':'CORRIDA'}　 •　 3 VOLTAS${track.crossings.length?'　 •　 VOO OBRIGATÓRIO':''}</small>
    <strong>${track.name}</strong><small style="color:#ffd775">${local.title} • Aros dourados favorecem ${local.items.join(" e ")}</small></div>
    ${canSkipTour(S,host)?'<button type="button">Pular prévia　»</button>':''}<i></i></section>`);
  const skip=ui.querySelector('.track-preview button');
  if(skip)skip.onclick=onSkip;
}
export function previewCamera(cam,track,left,overlay){
  const t=Math.max(0,raceLead-left),shot=Math.min(shots-1,Math.floor(t/shotSeconds));
  const f=Math.min(1,t/shotSeconds-shot);
  const phase=track.phaseForUnits;
  const [start,travel,height,side,lead]=[
    [1.24,120,56-31*f,26-24*f,54],
    [2.38,109,9+10*f,4-8*f,34],
    track.crossings.length?[phase(track.crossings[0].start-35),120,5,0,36]:[3.68,86,6+6*f,-4+8*f,27],
    [0,55,24-15*f,13*(1-f),27-11*f]
  ][shot];
  const d=start+phase(travel*f-(shot===shots-1?90:0));
  const p=track.sample(d,side), q=track.sample(d+phase(lead));
  cam.up.set(0,1,0);
  cam.position.set(p.x,p.y+height,p.z);
  cam.lookAt(q.x,q.y+1,q.z);cam.fov=56;
  if(overlay)overlay.lastElementChild.style.transform='scaleX('+t/(shots*shotSeconds)+')';
}

export function victoryLap(camera,track,parade,dt){
  const t=parade.time+=dt, kart=parade.kart;
  const p=track.sample(track.phaseForUnits(23*t+24*(1-Math.exp(-t))),parade.lane*Math.exp(-t));
  kart.visible=true;
  kart.position.set(p.x,p.y+.08,p.z);
  kart.rotation.set(-(p.pitch??Math.atan(p.grade)),p.yaw,Math.atan(p.bank||0),'YXZ');
  kart.userData.driver.visible=true;
  const u=t%12,angle=p.yaw+(u<4?.28+.24*u:u<8?-1.22-.22*(u-4):3.7-.28*(u-8));
  const portrait=camera.aspect<1, radius=portrait?Math.max(10,6/camera.aspect):Math.max(7.8,13/camera.aspect);
  camera.up.set(0,1,0);
  camera.position.set(p.x+Math.sin(angle)*radius,p.y+(u<4?1.7+.25*u:u<8?2.6:4),p.z+Math.cos(angle)*radius);
  camera.lookAt(p.x,p.y+1,p.z);
  const slide=Math.min(1,t/1.2);
  camera.fov=46;
  if(portrait)camera.rotateX(-.29*slide);
  else camera.rotateY(-Math.atan(.215*camera.aspect)*slide);
}
