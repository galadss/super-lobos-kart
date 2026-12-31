import {book,rare} from './powers.js';
import {editions} from './editions.js';
export const trophies=[
  ['Chegada','Complete três voltas.'],
  ['Líder da matilha','Vença uma corrida.'],
  ['Lobo dourado','Solte um drift de nível 3.'],
  ['Asas abertas','Ative o voo com o pulo duplo.'],
  ['Acrobata','Faça uma manobra no ar.'],
  ['Fora do radar','Encontre um atalho.'],
  ['Carga extra','Guarde uma caixa na traseira.'],
  ['Oportunista','Roube uma caixa de outro kart.'],
  ['Ombro a ombro','Arremesse um rival em uma batida.'],
  ['Em bando','Corra online com a matilha.'],
  ['Campeão','Vença a classificação de um GP.'],
  ['Explorador','Dispute os 32 circuitos.']
];
export const feat={drift:4,flight:8,trick:16,fork:32,cargo:64,steal:128,impact:256};
const key='slk.progress.v1';
const count=n=>trophies.filter((_,i)=>n&(1<<i)).length;
export function createProgress(storage){
  let bits=0,tracks=new Set(),latest='';
  try{
    const data=JSON.parse(storage.getItem(key));
    if(data){
      bits=data.bits|0;
      tracks=new Set(data.tracks.filter(i=>Number.isInteger(i)&&i>=0&&i<32));
      latest=trophies[data.last]?.[0]||'';
    }
  }catch{}
  function mark(mask,track){
    const added=mask&~bits;
    const visited=track!=null&&!tracks.has(track);
    if(!added&&!visited)return [];
    if(visited)tracks.add(track);
    bits|=mask;
    let last=trophies.findIndex(([title])=>title===latest);
    const names=[];
    trophies.forEach(([title],i)=>{
      if(added&1<<i){last=i;latest=title;names.push(title)}
    });
    try{storage.setItem(key,JSON.stringify({bits,tracks:[...tracks],last}))}catch{}
    return names;
  }
  function watch(r){
    return mark(r.feats|(r.steals?feat.steal:0)|(r.reserve?feat.cargo:0));
  }
  function finish(r,index,online,first,champion){
    const visited=tracks.size+Number(!tracks.has(index));
    return mark((r.finished?1:0)|(first?2:0)|(online?512:0)|(champion?1024:0)|
      (visited===32?2048:0)|r.feats,index);
  }
  function markup(){
    const total=count(bits);
    return '<section class="trophy-board"><div class="eyebrow">LOBOS BRANCOS　 /　 '+total+' DE '+trophies.length+' DESBLOQUEADAS</div>'+
      '<h1>Conquistas</h1><div class="trophy-meter"><i style="width:'+100*total/trophies.length+'%"></i></div>'+
      '<div class="trophies">'+trophies.map(([name,rule],i)=>{
        const earned=!!(bits&1<<i),reward=editions.find(e=>e.trophy===i);
        return '<article class="'+(earned?'earned':'')+'"><i aria-label="'+(earned?'Conquistada':'Bloqueada')+'">'+
          (earned?'✓':String(i+1).padStart(2,'0'))+'</i><div><b>'+name+'</b><small>'+rule+(reward?' · '+reward.name:'')+(i===11?' '+tracks.size+'/32':'')+'</small></div></article>';
      }).join('')+'</div><button class="back-link" data-action="home">← VOLTAR AO MENU</button></section>';
  }
  return {watch,finish,markup,unlocked:e=>!!(bits&(1<<e.trophy)),notification:()=>latest?'ÚLTIMA CONQUISTA   •   '+latest.toUpperCase():'COMPLETE UMA CORRIDA PARA COMEÇAR SEU MURAL'};
}

export const guide=`<section class="trophy-board field-guide">
  <div class="eyebrow">LOBOS BRANCOS　 /　 SUPER LOBOS KART</div>
  <h1>Guia da matilha</h1>
  <p><b>Corrida</b> Escolha uma etapa ou dispute quatro em sequência para ganhar o Grand Prix. A corrida tem três voltas.</p>
  <p><b>Drift</b> Segure o botão de drift na reta ou na curva. A primeira virada fixa o lado. Vire para dentro para fechar o arco ou para fora para abrir. Solte para alinhar o kart. Use o nitro manualmente, inclusive na derrapagem.</p>
  <p><b>Voo</b> Pule duas vezes. Use a manobra no ar para carregar nitro. Nos vãos, recarregue nas faixas azuis e use pulo duplo antes da borda. Voe por todos os anéis em ordem para recarregar. Os azuis ficam parados e os dourados se movem. Pressione pulo sobre a pista para pousar. Passe sobre as setas nos loops.</p>
  <p><b>Caixas</b> Com dois poderes, as próximas caixas seguem o kart. Use um poder para abrir a próxima. Com espaço livre, encoste na caixa de um rival para roubá-la. O Lobinho protege sua carga.</p>
  <details><summary>Ver os 24 poderes</summary><p>Raio, Torpedo e Cometa saem apenas do 7º ao 9º lugar. Se você subir antes de usar, viram Turbo ao disparar.</p>
  ${Object.entries(book).map(([name,[icon,text]])=>'<p>'+icon+' <b>'+name+(rare.includes(name)?' · 7º–9º':'')+'</b> '+text+'</p>').join('')}</details>
  <p><b>Perigo</b> Faixas laranjas na borda indicam quedas. As barreiras luminosas seguram o kart.</p>
  <p><b>Multiplayer</b> Crie uma sala, escolha seu piloto e aguarde a matilha. Quem chegar durante a corrida pode assistir.</p>
  <button class="back-link" data-action="home">← VOLTAR AO MENU</button>
</section>`;
