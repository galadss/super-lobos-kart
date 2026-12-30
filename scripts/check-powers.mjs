import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {items,rare,rollItem,nearest,activate,trapHit,timers,tickPowers} from '../src/powers.js';
import {packRace,readRace,netInput} from '../src/network.js';
import {mass} from '../src/impacts.js';
assert.equal(new Set(items).size,24);
for(let rank=1;rank<=9;rank++){
  for(const x of [0,.07,.4,.85,.999]){
    const rolls=[.01,x,x];
    assert.equal(rare.includes(rollItem(rank,()=>rolls.shift())),rank>=7);
  }
}
const kart=(index,z)=>({index,name:'Pilot',lane:index,group:{position:new Vector3(0,0,z)},distance:z/500,
  speed:6,max:7,grounded:true,shield:0,nitro:index?70:10,air:3,items:[null,null],boostTime:0,stamina:1});
const pack=()=>[kart(0,0),kart(1,8),kart(2,-7),kart(3,20),kart(4,-40),kart(5,21),kart(6,30),kart(7,40),kart(8,90)];
const all=pack(),p=all[0];
assert.equal(nearest(all,p,145,true).index,2);
assert.equal(nearest(all,p,145).index,1);
all[2].ghost=true;assert.equal(nearest(all,p,145,true).index,4);
all[4].ejected=true;assert.equal(nearest(all,p,145,true),null);
assert(netInput({look:true}).look);
const noop=()=>{};
all[1].shield=3;
activate('Raio',p,all,noop,noop);
for(const q of all)assert.equal(q.slow>0&&q.spinTime>0,![0,1,2,4].includes(q.index));
for(const item of items.slice(4)){
  const a=pack(),r=a[0];
  if(['Pregos','Mina','Óleo'].includes(item)){
    trapHit(r,item,1);assert(r.oil||r.knockTime||r.slow);continue;
  }
  if(item==='Torpedo')continue;
  assert(activate(item,r,a,noop,noop),item);
  if(item==='Dreno')assert.equal(r.nitro,45);
  if(item==='Lastro')assert(mass(r)>mass(a[1]));
  for(const c of a){tickPowers(c,8);for(const k of timers)assert(!c[k])}
}
const game=()=>({time:3,countdown:0,racers:pack(),hazards:[],missiles:[],crates:[]});
const host=game(),client=game();
host.hazards.push({kind:'Mina',life:2,distance:.01,lane:0});
host.missiles.push({target:host.racers[3],direction:new Vector3(),position:new Vector3(),big:true});
for(const item of items){
  Object.assign(host.racers[6],{items:[item,null],mirror:4,slow:1});
  assert(readRace(client,JSON.parse(JSON.stringify(packRace(host,false))),noop,{burst:noop}));
  assert.equal(client.racers[6].items[0],item);
  assert.equal(client.racers[6].mirror,4);
  assert.equal(client.hazards[0].kind,'Mina');
  assert(client.missiles[0].big&&client.missiles[0].target===client.racers[3]);
}
console.log('24 poderes, sorteio por posição, alvos traseiros, proteções e sincronização OK.');
