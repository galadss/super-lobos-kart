import {showreel} from './showcase.js';
import './presentation.css';
import './console.css';

export const defaults={shake:false,snow:true,fov:55,deadzone:16,sensitivity:100,autoIntro:true,reduced:false,large:false,graphics:'Auto'};
const choices={graphics:['Auto','Desempenho','Qualidade'],fov:[50,55,60,65,70],deadzone:[8,12,16,20,25],sensitivity:[70,85,100,115,130]};
export function restore(){
  const settings={...defaults};
  try{
    const saved=JSON.parse(localStorage.getItem('slk.preferences'));
    for(const k in defaults)if((choices[k]||[true,false]).includes(saved?.[k]))settings[k]=saved[k];
  }catch{}
  document.body.classList.toggle('slk-large',settings.large);
  document.body.classList.toggle('slk-calm',settings.reduced);
  return settings;
}
const logo='<div class="racebrand"><span>SUPER</span><strong>LOBOS</strong><em>KART</em></div>';
const studio=`<div class="studio">
<svg viewBox="0 0 252 144" aria-hidden="true"><defs><linearGradient id="metal" x2="0" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="#91b9e3"/></linearGradient></defs>
<path fill="url(#metal)" d="M7 90L46 40H127L108 62H59L37 91L46 103H80L90 91H59L74 74H127L89 123H34Z"/>
<path fill="#19dcff" d="M99 123L163 21L166 69L231 17L201 123H174L191 75L144 112L141 84L126 123Z"/>
<path fill="#fff" d="M32 27L157 5L132 30ZM217 118L246 57L234 115Z"/>
</svg><strong>gio<span>marrins</span>dev</strong><small>APRESENTA</small></div>`;
export function presentation(env){
  const {S,ui,mixer,drivers,setView,bindProfile,bind,refreshController,controlRows,focusStyle}=env;
  const film=showreel(env);
  let clock=0,carry=0,prior=0,tab=0;
  function home(){
    if(S.view==='opening'){mixer.opening(-1);env.setCircuit(prior)}
    film.reset();S.focus=0;clock=carry=0;
    setView('home');
    ui.innerHTML=`<main class="pit">
      <header><span class="team">◢◢◢　LOBOS BRANCOS</span><button class="profile-badge" title="Editar nome"><b></b>　✎</button></header>
      <section>${logo}<nav>${[['solo','Singleplayer'],['online','Multiplayer'],['achievements','Conquistas'],['options','Opções']].map(([action,name],i)=>'<button class="pit-link" data-action="'+action+'"><small>0'+(i+1)+'</small>'+name+'<i>›</i></button>').join('')}</nav></section>
      <aside><small>PILOTO　/　0${S.selected+1}</small><strong>${drivers[S.selected].name}</strong><button class="pit-link" data-action="quick">▶　Corrida rápida</button></aside>
      <footer><button class="pit-link" data-action="replay">↻　Abertura</button><button class="pit-link" data-action="guide">Guia de corrida</button><span class="controller-status"></span></footer>
    </main>`;
    bindProfile(ui);bind();refreshController();
    film.draw(0,0,true);
  }
  function playIntro(){
    prior=S.circuitIndex;film.reset();setView('opening');S.introTime=0;
    mixer.unlock();mixer.opening(0);
    ui.innerHTML='<main class="opening">'+studio+'<div class="debut"><small></small><b></b><em>Joins the Race!</em></div><div class="final-title">'+logo+'</div><button class="listen">Ativar som</button><button class="skip-intro">Pular　»</button></main>';
    ui.querySelector('.skip-intro').onclick=home;
    ui.querySelector('.listen').onclick=mixer.unlock;
  }
  function tick(elapsed,dt){
    if(S.view==='opening'){
      if(document.hidden){mixer.opening(-1);return}
      S.introTime+=elapsed;
      const t=S.introTime;
      if(t>=91)return home();
      mixer.opening(t);
      ui.querySelector('.listen').hidden=mixer.status().state==='running';
      if(t>=5){
        ui.querySelector('.studio')?.remove();
        film.draw(t-5,dt);
      }
    }else if(!document.hidden){
      clock+=dt;carry+=dt;
      if(carry>=(S.settings.reduced?1:1/30)){film.draw(S.settings.reduced?0:clock,carry,true);carry=0}
    }
  }
  function refreshDisplay(){
    const label=ui.querySelector('[data-fullscreen] b');
    if(label)label.textContent=document.fullscreenElement?'Sim　›':'Não　›';
  }
  document.addEventListener('fullscreenchange',refreshDisplay);
  function options(section=0){
    tab=section;S.focus=tab+1;setView('options');
    ui.innerHTML='<main class="tuning"><header>LOBOS BRANCOS　 /　 OPÇÕES <button class="pit-link" data-action="back-options">← Voltar</button></header><nav>'+['Áudio','Vídeo','Controle','Acesso'].map((v,i)=>'<button class="pit-link '+(i===tab?'active':'')+'" data-tab="'+i+'">'+v+'</button>').join('')+'</nav><section></section></main>';
    ui.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>options(+b.dataset.tab));
    const rows=[
      {music:'Música',effects:'Motor e efeitos',voice:'Narração'},
      {graphics:'Qualidade gráfica',fov:'Campo de visão',snow:'Partículas e rastros',shake:'Vibração da câmera'},
      {deadzone:'Zona morta do analógico',sensitivity:'Sensibilidade da direção'},
      {large:'Texto maior',reduced:'Reduzir movimento do menu',autoIntro:'Abertura ao iniciar'}
    ][tab];
    if(tab===1&&location.hostname!=='appassets.androidplatform.net'&&document.fullscreenEnabled){
      const b=document.createElement('button');
      b.className='pit-link';b.dataset.fullscreen='';
      b.innerHTML='Tela cheia<b></b>';
      b.onclick=async()=>{
        try{
          if(document.fullscreenElement)await document.exitFullscreen();
          else await document.documentElement.requestFullscreen();
        }catch{b.querySelector('b').textContent='Indisponível'}
      };
      ui.querySelector('section').append(b);refreshDisplay();
    }
    for(const [key,label] of Object.entries(rows)){
      const b=document.createElement('button');
      b.className='pit-link';
      function paint(){
        const v=S.settings[key];
        const value=tab===0?Math.round(mixer.volume[key]*100)+'%':typeof v==='boolean'?v?'Sim':'Não':typeof v==='number'?v+(key==='fov'?'°':'%'):v;
        b.innerHTML=label+'<b>'+value+'　›</b>';
      }
      paint();
      b.onclick=()=>{
        if(!tab)mixer.cycle(key);
        else{
          const list=choices[key]||[true,false];
          S.settings[key]=list[(list.indexOf(S.settings[key])+1)%list.length];
          document.body.classList.toggle('slk-large',S.settings.large);
          document.body.classList.toggle('slk-calm',S.settings.reduced);
          if(key==='graphics')S.economy=S.settings.graphics==='Desempenho';
          try{localStorage.setItem('slk.preferences',JSON.stringify(S.settings))}catch{}
        }
        paint();
      };
      ui.querySelector('section').append(b);
    }
    if(tab===2)ui.querySelector('section').insertAdjacentHTML('beforeend','<div class="key-list">'+controlRows().map(([a,b])=>'<div>'+a+'<b>'+b+'</b></div>').join('')+'</div>');
    bind();refreshController();focusStyle();
  }
  return {home,playIntro,tick,options,reset:film.reset};
}