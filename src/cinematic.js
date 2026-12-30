import './cinematic.css';
export const previewSeconds=6;
export function mountPreview(ui,S,track){
  if(S.countdown<=3)return;
  ui.insertAdjacentHTML('afterbegin',`<section class="track-preview">
    <header>SUPER LOBOS KART　 /　 CIRCUITO ${String(S.circuitIndex+1).padStart(2,'0')}</header>
    <div><small>${S.championship?'GRAND PRIX　 •　 ETAPA '+(S.round+1)+'/4':'CORRIDA'}　 •　 3 VOLTAS</small>
    <strong>${track.name}</strong></div>
    ${S.online?'':'<button type="button">Pular prévia　»</button>'}<i></i></section>`);
  const skip=ui.querySelector('.track-preview button');
  if(skip)skip.onclick=()=>{if(!S.paused)S.countdown=3};
}
export function previewCamera(cam,track,left,overlay){
  const t=previewSeconds+3-left, shot=Math.min(2,Math.floor(t/2)), f=(t-shot*2)/2;
  const phase=track.phaseForUnits;
  const [start,travel,height,side,lead]=[
    [1.24,96,53-23*f,26-24*f,54],
    [3.68,86,6+6*f,-4+8*f,27],
    [0,55,24-15*f,13*(1-f),27-11*f]
  ][shot];
  const d=start+phase(travel*f-(shot===2?90:0));
  const p=track.sample(d,side), q=track.sample(d+phase(lead));
  cam.up.set(0,1,0);
  cam.position.set(p.x,p.y+height,p.z);
  cam.lookAt(q.x,q.y+1,q.z);cam.fov=56;
  if(overlay)overlay.lastElementChild.style.transform='scaleX('+t/previewSeconds+')';
}
