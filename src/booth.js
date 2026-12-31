import {baseIds} from './editions.js';
import {lines} from './voice-lines.js';

// Ordered like the triangular recording sheet: Rod/Clydes ... Zane/Vodka.
export function duelId(a,b){
  const i=baseIds.indexOf(a),j=baseIds.indexOf(b);
  if(i<0||j<0||i===j)return -1;
  const lo=Math.min(i,j);
  return lo*(17-lo)/2+Math.max(i,j)-lo-1;
}
const closing=new Set('win sweep second cup finish winner podiumFinish finishLoss defeat'.split(' '));
const praise=new Set('launch pass retake lead podium drift driftEnd driftLong trick ring ringLast block steal save double micasPass rodPass allenEscape'.split(' '));
const joke=new Set('idle lose2 empty missRing ringMiss banana ko shortcutWall missed wall spin driftWall ownBanana lose missShot drop wallAgain nitroWall bump rearLose holdTurbo stealBanana fall trickKO wetLoss boltTurbo lateShield slow allenHit last stolen lostLead rodHit rodCrash falseStart'.split(' '));
export function replies(id){
  const event=lines[id-1][0];
  if(event==='count')return []; // The grid cue precedes the timed countdown.
  const group=event==='grid'?'grid':closing.has(event)?'finish':praise.has(event)?'good':joke.has(event)?'bad':'mid';
  return Array.from({length:30},(_,i)=>group+i);
}

export function booth(){
  const recent=[];
  // Hold the memory across restarts so the same opener doesn't always play.
  function pick(options){
    const unused=options.filter(x=>!recent.includes(x));
    if(!unused.length)return options.reduce((a,b)=>recent.indexOf(a)<recent.indexOf(b)?a:b);
    return unused[Math.floor(Math.random()*unused.length)];
  }
  function remember(...ids){
    recent.push(...ids);
    if(recent.length>48)recent.splice(0,recent.length-48);
  }
  function location(index){
    const start=(index%16>>2)*10;
    const local='specific'+index;
    const regional=Array.from({length:10},(_,i)=>(index<16?'zone':'zoneB')+(start+i));
    return ['track'+index,!recent.includes(local)&&Math.random()<.55?local:pick([local,...regional])];
  }
  function duel(a,b){
    const n=duelId(a,b);
    if(n<0||recent.includes('duel'+n))return null;
    return ['duel'+n,pick(Array.from({length:30},(_,i)=>'retort'+i))];
  }
  function strategy(index){
    return [pick(Array.from({length:8},(_,i)=>'ask'+i)),'tips'+index];
  }
  const starts=[];
  function launch(rank,speed){
    // Keep a separate history: ordinary commentary must not evict the last starts.
    const range=(a,b)=>Array.from({length:b-a},(_,i)=>a+i);
    const special=speed<.3?range(0,3):rank===1?range(3,8):rank>=7?range(8,12):[];
    const fresh=special.filter(i=>!starts.includes(i));
    const common=range(12,30).filter(i=>!starts.includes(i));
    const pool=fresh.length&&(speed<.3||Math.random()<.55)?fresh:common;
    const i=pool[Math.floor(Math.random()*pool.length)];
    starts.push(i);if(starts.length>14)starts.shift();
    return ['launchD'+i,'launchH'+i];
  }
  return {remember,location,duel,strategy,launch,reply:id=>id===1?null:pick(replies(id))};
}