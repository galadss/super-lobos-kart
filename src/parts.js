import {editions,special} from './editions.js';
export const abilities=[
  ['Faísca roxa','Evolui as faíscas do drift 35% mais rápido.'],
  ['Largada relâmpago','Começa com um Turbo no primeiro espaço.'],
  ['Pós-combustão','Recebe 35% mais velocidade extra de turbo.'],
  ['Traçado preciso','Gira 18% mais rápido sem drift.'],
  ['Acrobata','Recebe o dobro de nitro por manobra.'],
  ['Asa livre','Ganha 1,2 s de voo por carga.'],
  ['Blindagem','Reduz o empurrão de batidas em 45%.'],
  ['Reserva azul','Consome 30% menos nitro.'],
  ['Caça-caixas','Recebe 10 de nitro por caixa.']
];
export const attributes=['max','accel','launch','handling','drift','air'];
export const labels=['Velocidade','Aceleração','Arranque','Agilidade','Drift','Voo'];
export const categories=['Rodas','Carroceria','Motor','Turbina + asas'];
export const partNames=[
 ['Sprint','Rali','Disco','Estrela','Cravos','Órbita','Lâmina','Trilha','Vórtice','Slick'],
 ['Flecha','Buggy','Protótipo','Tubarão','Blindado','Falcão','Arpão','Formula','Cápsula','Relâmpago'],
 ['Boxer','V4','Elétrico','V6','Rotativo','V8','Biturbo','Radial','Reator','Plasma'],
 ['Andorinha','Condor','Delta','Morcego','Libélula','Caça','Biplano','Raia','Fênix','Solar']
];
// Corrections in tenths, indexed by attribute. The last column is flight time.
const gains=[
 [[0,2,2,2,0,0],[-2,1,0,8,1,0],[5,-2,1,1,0,0],[0,2,0,0,6,0],[-2,1,7,2,0,0],[1,-2,0,4,5,0],[2,3,2,-1,2,0],[-1,0,4,6,0,0],[0,1,-2,3,8,0],[6,-2,0,-2,3,0]],
 [[2,2,0,2,0,0],[-1,4,1,3,0,0],[5,0,0,0,-2,1],[0,1,0,4,4,0],[-2,0,6,4,0,0],[2,-1,0,2,1,3],[4,3,0,-2,0,0],[3,0,-2,5,1,0],[1,2,1,-1,0,4],[5,-1,0,-2,4,0]],
 [[2,3,2,0,0,0],[1,6,1,0,0,0],[-1,8,3,0,0,0],[3,3,1,0,-1,0],[2,4,0,1,1,0],[5,1,4,-3,0,0],[4,6,-2,0,0,0],[-1,2,8,0,0,1],[6,-3,0,-1,1,2],[7,-2,-2,0,2,0]],
 [[1,1,0,0,1,2],[-2,0,0,2,0,8],[4,0,0,0,0,1],[0,0,1,2,4,2],[-1,2,0,4,0,4],[3,3,0,0,-2,2],[0,-2,1,0,3,7],[0,0,0,4,2,3],[2,0,-2,1,3,4],[-1,0,1,-2,0,11]]
];
export function validKit(k){
  const fixed=editions.find(e=>e.edition===k?.[4]);
  if(fixed)return fixed.kit.slice();
  return [0,1,2,3].map(i=>Number.isInteger(k?.[i])&&k[i]>=0&&k[i]<10?k[i]:0);
}
export function preset(i){
  try{return validKit(JSON.parse(localStorage.getItem('slk.kit.'+i))?.slice(0,4))}catch{return validKit()}
}
export function saveKit(i,kit){
  try{localStorage.setItem('slk.kit.'+i,JSON.stringify(validKit(kit)))}catch{}
}
export function tune(driver,index,kit){
  const edition=special(index,kit?.[4]);
  const d={...driver,...edition,air:3+(index===5?1.2:0),kit:edition?edition.kit.slice():validKit(Array.isArray(kit)?kit.slice(0,4):null)};
  for(const [a,key] of attributes.entries()){
    const total=d.kit.slice(0,4).reduce((sum,id,category)=>sum+gains[category][id][a],0);
    d[key]=Math.min(key==='air'?6:10,Math.round(d[key]*10+total)/10);
  }
  return d;
}
export function summary(category,id){
  const v=gains[category][id],peak=Math.max(...v);
  const i=v.indexOf(peak);
  return labels[i]+' +'+(i===0?peak*2+' km/h':(peak/10).toFixed(1).replace('.',',')+(i===5?' s':''));
}
