import {art,glyph} from './race-art.js';
const nameKey='slk.player-name';
export function cleanName(name){
  return Array.from(String(name||'').normalize('NFKC').replace(/[^\p{L}\p{M}\p{N} _.-]/gu,'').trim().replace(/\s+/g,' ')).slice(0,20).join('');
}
export function playerName(){
  try{return cleanName(localStorage.getItem(nameKey))||'Piloto'}catch{return 'Piloto'}
}
export function bindProfile(ui){
  const badge=ui.querySelector('.profile-badge');
  const label=badge.querySelector('b');
  label.textContent=playerName();
  badge.onclick=()=>{
    const editor=document.createElement('dialog');
    editor.className='slk-editor';
    editor.innerHTML=`<form>
      <div class="eyebrow">PERFIL DO JOGADOR</div>
      <h2>Seu nome na pista</h2>
      <label>Nome público<input type="text" maxlength="20" required autocomplete="nickname" enterkeyhint="done"></label>
      <small>Até 20 caracteres. Visível nas salas online e salvo neste aparelho.</small>
      <div><button type="button">Cancelar</button><button type="submit">Salvar</button></div>
    </form>`;
    document.body.appendChild(editor);
    const input=editor.querySelector('input');
    input.value=label.textContent;
    editor.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      const name=cleanName(input.value);
      if(!name){input.setCustomValidity('Digite um nome com letras ou números.');input.reportValidity();return}
      try{localStorage.setItem(nameKey,name)}catch{input.setCustomValidity('Ative o armazenamento local para salvar.');input.reportValidity();return}
      label.textContent=name;editor.close();
    };
    editor.querySelector('button').onclick=()=>editor.close();
    input.oninput=()=>input.setCustomValidity('');
    editor.onclose=()=>editor.remove();
    editor.showModal();input.select();
  };
}

export const touch={};
const pointers=new Map();
let stickPointer=null;
export function resetTouch(){
  pointers.clear();stickPointer=null;
  for(const code of Object.keys(touch))delete touch[code];
  document.querySelectorAll('.touch-drive .held').forEach(el=>el.classList.remove('held'));
  document.querySelector('.stick-thumb')?.style.removeProperty('transform');
}
window.addEventListener('blur',resetTouch);
export function mountControls(ui,useItem,tapped){
  resetTouch();
  const panel=document.createElement('div');
  panel.className='touch-drive';
  const key=(code,label,desc=label)=>`<button type="button" data-touch="${code}" class="medallion" aria-label="${desc}">${art('rim')}${glyph(code)}${code==='Space'?glyph('Wings'):''}<span>${label}</span></button>`;
  panel.innerHTML=`<div class="steering-stick" role="slider" aria-label="Direção" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0">
    ${art('stick')}<div class="stick-thumb"></div>
  </div>
  ${key('KeyC','Olhar','Olhar para trás')}
  ${key('KeyF','Manobra')}${key('ShiftLeft','Nitro')}
  ${key('Space','Pulo','Pular ou voar no ar')}
  ${key('KeyX','Drift','Segure para derrapar')}
  ${key('KeyS','Freio')}${key('KeyW','Gás','Acelerar')}`;
  ui.querySelector('.race-interface').appendChild(panel);
  const stick=panel.querySelector('.steering-stick'),thumb=stick.querySelector('.stick-thumb');
  const buttons=[...panel.querySelectorAll('button')];
  ui.querySelectorAll('.item-slot').forEach((el,i)=>{
    // A second finger can use an item without releasing the accelerator.
    el.onpointerdown=e=>{if(e.button===0){e.preventDefault();useItem(i)}};
    el.onclick=e=>{if(!e.detail)useItem(i)};
  });
  // Capture only the steering finger. A second finger can hold the throttle
  // while a third holds a drift. Dragging off the pad still steers.
  function steer(e){
    if(e.pointerId!==stickPointer)return;
    const rect=stick.getBoundingClientRect(),radius=rect.width*.32;
    const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;
    const limit=Math.max(1,Math.hypot(x,y)/radius);
    const axis=Math.min(1,Math.max(0,(Math.abs(x)/radius-.085)/.915));
    touch.steer=-Math.sign(x)*axis;
    touch.pitch=-Math.sign(y)*Math.min(1,Math.max(0,(Math.abs(y)/radius-.14)/.86));
    thumb.style.transform='translate('+x/limit+'px,'+y/limit+'px)';
    stick.setAttribute('aria-valuenow',Math.round(-touch.steer*100));
  }
  stick.onpointerdown=e=>{
    if(stickPointer!==null)return;
    e.preventDefault();stickPointer=e.pointerId;
    stick.setPointerCapture(e.pointerId);stick.classList.add('held');steer(e);
  };
  stick.onpointermove=steer;
  stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
    if(e.pointerId!==stickPointer)return;
    touch.steer=touch.pitch=0;stickPointer=null;
    stick.classList.remove('held');thumb.style.removeProperty('transform');
    stick.setAttribute('aria-valuenow','0');
  };
  panel.oncontextmenu=e=>e.preventDefault();
  function apply(){
    const held=new Set(pointers.values());
    for(const button of buttons){
      const code=button.dataset.touch;
      const on=held.has(button);
      if(on&&!touch[code]&&['Space','KeyF'].includes(code))tapped.add(code);
      touch[code]=on;
      button.classList.toggle('held',on);
    }
  }
  for(const button of buttons){
    button.onpointerdown=e=>{
      e.preventDefault();button.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,button);apply();
    };
    button.onpointermove=e=>{
      if(!pointers.has(e.pointerId))return;
      const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-touch]');
      // Sliding between the two actions must not turn a drift into a jump.
      const from=pointers.get(e.pointerId);
      if(!target||from===target)return;
      if([from,target].some(el=>['Space','KeyX'].includes(el.dataset.touch)))return;
      pointers.set(e.pointerId,target);apply();
    };
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
      if(pointers.delete(e.pointerId))apply();
    };
  }
}
