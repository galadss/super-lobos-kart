import {GRAND_PRIX,CIRCUITS,createCircuit,circuitMapSvg,METERS_PER_CM} from './circuits.js';

const topline = '<div class="screen-topline"><div class="brand-mini"><span>🐺</span><b>LOBOS BRANCOS<small>CAMPEONATO</small></b></div><div class="controller-status">⌨ TECLADO</div></div>';
const back = (action,label) => '<button class="back-link" data-action="'+action+'">← '+label+'</button>';

export function modesMarkup(){
  return topline+`<main class="panel content-panel championship-panel mode-choice">
    <div class="eyebrow">SINGLEPLAYER　 /　 MODO DE JOGO</div><h1>Escolha a disputa.</h1>
    <div class="gp-grid">
    <button class="gp-card" data-action="single-track" style="--region:#44ecff"><span class="gp-number">01</span><span class="gp-copy"><b>Corrida solo</b><small>Um circuito · 3 voltas</small></span><span class="gp-arrow">→</span></button>
    <button class="gp-card" data-action="cup-mode" style="--region:#ffd075"><span class="gp-number">04</span><span class="gp-copy"><b>Grand Prix</b><small>Quatro etapas · Pontos acumulados</small></span><span class="gp-arrow">→</span></button>
    </div>`+back('home','VOLTAR AO MENU')+'</main>';
}
export function grandPrixMarkup(cup) {
  const cards=GRAND_PRIX.map((gp,i)=>
    '<button class="gp-card" data-gp="'+i+'" style="--region:'+gp.color+'"><span class="gp-number">0'+(i+1)+'</span><span class="gp-copy"><b>'+gp.name+'</b><small>'+gp.region+' · 4 circuitos</small></span><span class="gp-arrow">→</span></button>'
  ).join('');
  return topline+'<main class="panel content-panel championship-panel"><div class="eyebrow">SINGLEPLAYER　 /　 '+(cup?'GRAND PRIX':'CORRIDA SOLO')+'</div><h1>'+(cup?'Escolha o Grand Prix.':'Escolha a região.')+'</h1><p class="panel-lede">'+(cup?'10 pontos por vitória. Desempate por vitórias e depois pela última etapa.':'Escolha uma das oito regiões para ver os circuitos.')+'</p><div class="gp-grid">'+cards+'</div>'+back('solo','TROCAR MODO')+'</main>';
}

export function courseMarkup(gpIndex) {
  const gp=GRAND_PRIX[gpIndex];
  const cards=gp.circuits.map((name,round)=>{
    const index=gpIndex*4+round,track=createCircuit(index);
    return '<button class="circuit-card" data-circuit="'+index+'" style="--region:'+gp.color+'"><div class="circuit-map">'+circuitMapSvg(index)+'</div><div class="circuit-copy"><small>ETAPA 0'+(round+1)+'</small><b>'+name+'</b><span>'+ (track.lengthMeters/1000).toFixed(1).replace('.',',')+' km · '+track.light.name+(track.crossings.length?' · Voo obrigatório ×'+track.crossings.length:track.tunnel?' · Túnel':track.feature?' · '+track.feature:'')+' · 3 voltas</span></div></button>';
  }).join('');
  return topline+'<main class="panel content-panel championship-panel"><div class="eyebrow">CORRIDA SOLO　 /　 '+gp.region.toUpperCase()+'</div><h1>'+gp.name+'</h1><p class="panel-lede">Escolha um circuito para correr.</p><div class="circuit-grid">'+cards+'</div>'+back('return-gp','TROCAR REGIÃO')+'</main>';
}
