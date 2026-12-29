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
export function resetTouch(){
  pointers.clear();
  for(const code of Object.keys(touch))delete touch[code];
}
window.addEventListener('blur',resetTouch);
export function mountControls(ui,useItem,tapped){
  resetTouch();
  const panel=document.createElement('div');
  panel.className='touch-drive';
  const key=(code,label,desc=label)=>'<button type="button" data-touch="'+code+'" aria-label="'+desc+'">'+label+'</button>';
  panel.innerHTML='<section>'+key('KeyA','◀','Esquerda')+key('KeyD','▶','Direita')+key('KeyC','OLHAR')+'</section>'+
   '<section>'+key('KeyF','MANOBRA')+key('ShiftLeft','NITRO')+key('Space','PULO<br>DRIFT')+key('KeyS','FREIO')+key('KeyW','GÁS')+'</section>';
  ui.querySelector('.race-interface').appendChild(panel);
  const buttons=[...panel.querySelectorAll('button')];
  ui.querySelectorAll('.item-slot').forEach((el,i)=>{
    el.onpointerdown=e=>{e.preventDefault();useItem(i)};
  });
  function apply(){
    for(const button of buttons){
      const code=button.dataset.touch;
      const on=[...pointers.values()].includes(button);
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
      if(target&&target!==pointers.get(e.pointerId)){pointers.set(e.pointerId,target);apply()}
    };
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{pointers.delete(e.pointerId);apply()};
    button.oncontextmenu=e=>e.preventDefault();
  }
}