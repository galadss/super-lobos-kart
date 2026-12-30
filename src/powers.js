import {canTarget} from './knockout.js';
import {jump} from './impacts.js';

// Order is part of the multiplayer inventory format. Keep the original four IDs.
export const book={
  Turbo:['🚀','Acelera por 2,8 s.'],
  Míssil:['🎯','Nocauteia o rival à frente. Segure Olhar para mirar atrás. Sem alvo, fica guardado.'],
  Banana:['🍌','Faz o rival rodopiar.'],
  Lobinho:['🐺','Escudo por 4,8 s contra ataques e armadilhas.'],
  Bateria:['🔋','Recupera 65 de nitro.'],
  Asas:['🪶','Recarrega o voo e mantém a energia por 4 s.'],
  Reparo:['🔧','Cancela rodopio, lentidão, interferência e empurrões. Protege por 1,2 s.'],
  Ímã:['🧲','Coleta caixas em faixas vizinhas por 7 s.'],
  Espelho:['🪞','Por 6 s, devolve um míssil comum ao autor.'],
  Pulso:['💥','Empurra para os lados os rivais nas proximidades.'],
  Dreno:['🧛','Rouba até 35 de nitro de um rival próximo.'],
  EMP:['📡','Bloqueia nitro e itens dos rivais próximos por 2,5 s. Reparo continua disponível.'],
  Gelo:['❄️','Reduz a velocidade do rival à frente por 3 s.'],
  Gancho:['🪝','Usa o kart à frente para ganhar velocidade instantânea e uma arrancada.'],
  Onda:['🌊','Freia e faz rodopiar o perseguidor mais próximo.'],
  Mina:['💣','Deixa uma carga que arremessa o rival para o lado.'],
  Óleo:['🛢️','Cria uma poça que reduz a resposta da direção por 2,4 s.'],
  Pregos:['📌','Deixa uma faixa que corta o turbo e reduz a velocidade por 3,5 s.'],
  Mola:['🌀','Salto alto imediato para evitar obstáculos. Use no chão.'],
  Vácuo:['🌪️','Por 7 s, acelera ao seguir perto de outro kart.'],
  Lastro:['⚓','Dobra a massa nas batidas por 6 s.'],
  Raio:['⚡','Faz todos os adversários desprotegidos rodopiarem e perderem velocidade por 2,8 s.'],
  Torpedo:['🚀','Projétil gigante que muda de alvo se a liderança trocar. O Lobinho bloqueia.'],
  Cometa:['☄️','Combina turbo e escudo por 4 s.']
};
export const items=Object.keys(book);
export const rare=items.slice(-3);
export const timers=['slow','jam','oil','mirror','magnet','wings','draft','ballast','bolt'];
export const traps=['Banana','Mina','Óleo','Pregos'];
export function rollItem(rank,random=Math.random){
  if(rank>=7&&rank<=9&&random()<.18)return rare[Math.floor(random()*rare.length)];
  // Keep reliable classics in regular rotation.
  const pool=random()<.28?4:items.length-rare.length;
  return items[Math.floor(random()*pool)];
}
export function tickPowers(p,dt){
  for(const key of timers)if(p[key]>0)p[key]=Math.max(0,p[key]-dt);
  if(p.wings>0)p.stamina=p.air;
}
export function nearest(pack,p,range,behind=false){
  const origin=p.group.position;
  const yaw=p.travel??p.aimYaw??p.bearing??0;
  let best=null;
  for(const r of pack){
    if(r===p||!canTarget(r)||r.shortcut!==p.shortcut)continue;
    const q=r.group.position,d=q.distanceTo(origin);
    if(d>range||d<.01)continue;
    const pitch=p.aimPitch||0;
    const dot=(((q.x-origin.x)*Math.sin(yaw)+(q.z-origin.z)*Math.cos(yaw))*Math.cos(pitch)+(q.y-origin.y)*Math.sin(pitch))/d;
    if(behind&&dot>-(d<22?.03:.54))continue;
    if(!behind&&dot<.15)continue;
    best=r;range=d;
  }
  return best;
}
export function spin(r){
  r.spinTime=.68;r.turnRate=0;r.drifting=false;r.driftTime=0;
}
export function trapHit(r,item,side){
  if(item==='Mina'){r.pushSpeed=side*15;r.knockTime=.5;r.speed*=.78}
  else if(item==='Óleo'){r.oil=2.4;r.pushSpeed=side*5}
  else if(item==='Pregos'){r.slow=3.5;r.boostTime=0;r.speed*=.65}
  else{r.speed*=.63;r.pushSpeed=side*8;spin(r)}
}
export function activate(item,p,pack,tell,burst){
  const ahead=range=>nearest(pack,p,range);
  const around=radius=>pack.filter(r=>r!==p&&canTarget(r)&&r.group.position.distanceTo(p.group.position)<radius);
  const hit=(r,work)=>{
    if(r.shield>0){burst(r.group.position,'shield',r);return}
    work(r);
    burst(r.group.position,'impact',r);
    tell(r,item.toUpperCase()+'  •  '+p.name,1);
  };
  switch(item){
    case 'Bateria':p.nitro=Math.min(100,p.nitro+65);break;
    case 'Asas':p.wings=4;p.stamina=p.air;break;
    case 'Reparo':
      p.slow=p.jam=p.oil=p.spinTime=p.spin=p.knockTime=p.pushSpeed=p.hitTimer=0;
      p.shield=Math.max(p.shield,1.2);break;
    case 'Ímã':p.magnet=7;break;
    case 'Espelho':p.mirror=6;break;
    case 'Vácuo':p.draft=7;break;
    case 'Lastro':p.ballast=6;break;
    case 'Mola':
      if(!p.grounded)return false;
      jump(p);p.jumpCharge=.48;p.verticalVelocity=13;break;
    case 'Gancho':{
      const q=ahead(100);if(!q)return false;
      p.speed=Math.max(p.speed,Math.min(p.max+3,Math.max(p.max,q.speed)+1.5));
      p.boostTime=Math.max(p.boostTime,1.3);break;
    }
    case 'Dreno':{
      const q=around(65).filter(r=>r.nitro>0).sort((a,b)=>b.nitro-a.nitro)[0];
      if(!q||p.nitro>=100)return false;
      hit(q,r=>{const n=Math.min(35,100-p.nitro,r.nitro);p.nitro+=n;r.nitro-=n});break;
    }
    case 'Onda':case 'Gelo':{
      const q=item==='Onda'?nearest(pack,p,70,true):ahead(110);
      if(!q)return false;
      hit(q,r=>{r.speed*=.72;if(item==='Gelo')r.slow=3;else spin(r)});break;
    }
    case 'EMP':case 'Pulso':{
      const targets=around(item==='EMP'?40:16);if(!targets.length)return false;
      for(const q of targets)hit(q,r=>{
        if(item==='EMP'){r.jam=2.5;r.boostTime=0}
        else{r.pushSpeed=(Math.sign(r.lane-p.lane)||1)*13;r.knockTime=.36;r.knockSource=p}
      });break;
    }
    case 'Raio':
      for(const q of pack)if(q!==p&&canTarget(q))hit(q,r=>{
        r.bolt=.65;r.slow=Math.max(r.slow||0,2.8);r.speed*=.56;r.boostTime=0;spin(r);
      });
      break;
    case 'Cometa':p.shield=Math.max(p.shield,4);p.boostTime=4;p.speed=Math.max(p.speed,p.max+2);break;
    default:return false;
  }
  burst(p.group.position,p.shield>0||p.mirror>0?'shield':'turbo',p);
  tell(p,item.toUpperCase()+' ATIVADO',.85);
  return true;
}
