import {GRAND_PRIX,CIRCUITS,createCircuit,circuitMapSvg,METERS_PER_CM} from './circuits.js';

const topline = '<div class="screen-topline"><div class="brand-mini"><span>🐺</span><b>LOBOS BRANCOS<small>CAMPEONATO</small></b></div><div class="controller-status">⌨ TECLADO</div></div>';
const back = (action,label) => '<button class="back-link" data-action="'+action+'">← '+label+'</button>';

export function grandPrixMarkup() {
  const cards=GRAND_PRIX.map((gp,i)=>
    '<button class="gp-card" data-gp="'+i+'" style="--region:'+gp.color+'"><span class="gp-number">0'+(i+1)+'</span><span class="gp-copy"><b>'+gp.name+'</b><small>'+gp.region+' · 4 circuitos</small></span><span class="gp-arrow">→</span></button>'
  ).join('');
  return topline+'<main class="panel content-panel championship-panel"><div class="eyebrow">SINGLEPLAYER　 /　 GRAND PRIX</div><h1>Escolha o Grand Prix.</h1><p class="panel-lede">Oito regiões, quatro circuitos em cada campeonato.</p><div class="gp-grid">'+cards+'</div>'+back('home','VOLTAR AO MENU')+'</main>';
}

export function courseMarkup(gpIndex) {
  const gp=GRAND_PRIX[gpIndex];
  const cards=gp.circuits.map((name,round)=>{
    const index=gpIndex*4+round,track=createCircuit(index);
    return '<button class="circuit-card" data-circuit="'+index+'" style="--region:'+gp.color+'"><div class="circuit-map">'+circuitMapSvg(index)+'</div><div class="circuit-copy"><small>ETAPA 0'+(round+1)+'</small><b>'+name+'</b><span>'+ (track.lengthMeters/1000).toFixed(1).replace('.',',')+' km · '+track.light.name+(track.tunnel?' · Túnel':track.feature?' · '+track.feature:'')+' · 3 voltas</span></div></button>';
  }).join('');
  return topline+'<main class="panel content-panel championship-panel"><div class="eyebrow">GRAND PRIX　 /　 '+gp.region.toUpperCase()+'</div><h1>'+gp.name+'</h1><p class="panel-lede">Escolha uma etapa para corrida avulsa ou dispute as quatro em sequência.</p><div class="circuit-grid">'+cards+'</div><button class="primary-cta cup-start" data-action="start-cup">INICIAR GRAND PRIX <span>→</span></button>'+back('return-gp','TROCAR GRAND PRIX')+'</main>';
}
