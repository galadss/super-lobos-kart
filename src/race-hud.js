import {book,rare} from './powers.js';
import {art,atlas,glyph} from './race-art.js';
import {createMinimap} from './minimap.js';

export function mountHUD(ui,player,track,fork,mixer,togglePause){
  const slot=i=>`<button class="item-slot medallion" id="item${i}">${art('rim')}<b></b><span></span></button>`;
  ui.innerHTML=`<div class="race-interface">
    ${atlas()}
    <div class="item-cluster">
      ${slot(0)}${slot(1)}
      <div class="hud-avatar medallion"><div><img src="/riders/${player.rider}-face.webp" alt=""></div>${art('rim')}</div>
      <div class="race-title"><b></b><small></small></div>
      <div class="effect-time" id="effect-time"></div>
    </div>
    <header class="race-readouts">
      ${art('panel','0 0 400 90')}
      <div><small>Volta</small><b id="lap"></b></div>
      <div><small>Posição</small><b id="place"></b></div>
      <div><small>Tempo</small><b id="time"></b></div>
    </header>
    <div class="race-tools">
      <button class="race-sound"></button>
      <button class="race-pause" data-action="pause" aria-label="Pausar" title="Pausar">${glyph('pause')}</button>
    </div>
    <div class="hud-map">
      <canvas id="minimap" width="400" height="400" aria-label="Minimapa da corrida. A seta vermelha é o seu kart. Os pontos são os adversários próximos."></canvas>
      ${art('compass')}
    </div>
    <div class="race-prompts">
      <div hidden class="turn-guide"><b></b><i hidden></i></div>
      <div class="race-toast" id="toast"></div>
    </div>
    <div class="speed-cluster">
      ${art('dial','0 0 400 126','<path d="M93 44Q200 -4 307 44" id="speed-arc" fill="none" pathLength="100" stroke-dasharray="0 100" stroke="url(#hud-gold)" stroke-width="7"/>')}
      <div class="speed-number"><b id="speed"></b><small>km/h</small><span class="gear" title="Marcha automática">A<b id="gear"></b></span></div>
      <div class="energy">
        <div class="flight-meter"><span>Voo</span><i></i></div>
        <div class="nitro-meter-hud"><span>Nitro <b id="nitro"></b></span><i><em id="nitro-fill"></em></i></div>
      </div>
      <b id="score"></b>
    </div>
    <div class="start-count" id="count"></div>
  </div>`;
  ui.querySelector('.race-title b').textContent=player.name;
  ui.querySelector('.race-title small').textContent=track.name;
  ui.querySelector('.race-pause').onclick=togglePause;
  const sound=ui.querySelector('.race-sound');
  function paintSound(){
    sound.innerHTML=glyph(mixer.muted?'muted':'sound')+'<span>Som</span>';
    sound.title=mixer.muted?'Ativar som':'Silenciar jogo';
    sound.setAttribute('aria-label',sound.title);
    sound.setAttribute('aria-pressed',String(!mixer.muted));
  }
  sound.onclick=()=>{mixer.toggleMute();paintSound()};
  paintSound();
  return createMinimap(ui.querySelector('#minimap'),track,fork);
}

export function paintItem(el,item,button){
  if(el.dataset.item===(item||'')&&el.dataset.key===button)return;
  el.dataset.item=item||'';el.dataset.key=button;
  el.classList.toggle('has-item',!!item);
  el.setAttribute('aria-label',button+' · '+(item||'Espaço livre'));
  el.title=book[item]?.[1]||'Espaço livre';
  el.classList.toggle('rare',rare.includes(item));
  const icon=el.querySelector('b');
  if(item&&book[item]&&!['Turbo','Míssil','Banana','Lobinho'].includes(item))icon.textContent=book[item][0];
  else icon.innerHTML=item?glyph(item):'+';
  el.querySelector('span').textContent=item||'Espaço livre';
}
