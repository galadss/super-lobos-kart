import {startCue,gridSeconds,raceLead} from './start-clock.js';
import {booth} from './booth.js';
import {lines} from './voice-lines.js';

const pool=new Map();
lines.forEach(([key,rider],i)=>{
  if(!pool.has(key))pool.set(key,[]);
  pool.get(key).push({rider,id:i+1});
});

export function createCommentary(play,stop){
  const voices=booth();
  let nextDuel=8,asked=false,opening=true;
  let last,ready=0,done=false,recent=[],lastPass=-99,lastWall=-99,lastSteal=-99;
  let startedFirst=false,led=false,divedSecond=false,previousTurn=0,lastBanana=-99;
  function reset(){
    nextDuel=8;asked=false;opening=true;stop();last=null;ready=0;done=false;lastPass=lastWall=lastSteal=-99;
    startedFirst=led=divedSecond=false;previousTurn=0;lastBanana=-99;
  }
  function step(S,track){
    const p=S.racers[S.selected];
    if(!p||!['race','results'].includes(S.view)||S.paused){stop();return}
    const now=S.time;
    if(last&&S.view==='race'&&!p.finished&&!p.voiceEvent&&S.countdown===0&&last.count===0&&
       now>=last.time&&now-last.time<.06&&last.ko===p.ejected&&last.lap===p.laps)return;
    const rank=S.finalOrder?.indexOf(p.index)+1||S.rank(p);
    const prev=last;
    const keys=[];
    const add=(condition,...events)=>{if(condition)keys.push(...events)};
    const wet=p.group.userData.immersion>.8;
    const phase=(p.distance/(2*Math.PI)%1+1)%1;
    const tunnel=track.tunnel&&phase>=track.tunnel[0]&&phase<=track.tunnel[1];
    const pos=p.group.position;
    const near=S.racers.filter(r=>r!==p&&!r.ejected&&pos.distanceToSquared(r.group.position)<225);
    const ahead=near.find(r=>r.distance>p.distance);
    const behind=near.find(r=>r.distance<p.distance);
    const turn=Math.abs(p.wheelInput||0);
    const shot=S.missiles.find(m=>m.owner===p);
    const target=S.missiles.find(m=>m.target===p);
    const signal=p.voiceEvent;
    p.voiceEvent=null;
    last={rank,wet,tunnel,lap:p.laps,ko:p.ejected,fly:p.flying,ring:p.ring,air:p.jumpY>.1,
      drift:p.driftTime,jet:p.nitroActive,boost:p.boostTime>0,spin:p.spinTime>0,bolt:p.bolt>0,
      trick:p.trickTimer>0,wall:p.scrape>0,bump:p.knockTime>0,shield:p.shield>0,brake:p.braking,
      missed:p.missed,off:!!p.free,shortcut:p.shortcut,items:[...p.items],shot,target,signal,
      count:S.countdown,time:now,behind:behind?.rider,ahead:ahead?.rider,turn,look:S.lookBack};
    function call(events,priority=false){
      const options=events.flatMap(k=>pool.get(k)||[]).filter(x=>!x.rider||x.rider===p.rider);
      if(!options.length)return;
      let choices=options.filter(x=>!recent.includes(x.id));
      if(!choices.length){
        if(!priority)return;
        choices=options;
      }
      const named=choices.filter(x=>x.rider);
      if(named.length&&Math.random()<.72)choices=named;
      const {id}=choices[Math.floor(Math.random()*choices.length)];
      const reply=voices.reply(id);
      if(play(id,priority,reply)){
        if(reply)voices.remember(reply);
        recent.push(id);if(recent.length>12)recent.shift();
        ready=now+6+Math.random()*3;
      }
    }
    function exchange([first,second]){
      if(!play(first,false,second))return false;
      voices.remember(first,second);
      ready=now+9+Math.random()*3;
      return true;
    }
    if(done)return;
    if(S.view==='results'||p.finished){
      done=true;
      if(S.championship&&S.round===3)call(['cup'],true);
      else if(rank===1)call(led?['win','sweep']:['win'],true);
      else call([rank===2?'second':'finish',rank<=3?'podiumFinish':'defeat',prev?.rank===1?'finishLoss':'finish','winner'],true);
      return;
    }
    if(S.countdown>gridSeconds){
      if(!Number.isInteger(track.index))return;
      if(!prev)exchange(voices.location(track.index));
      if(!asked&&S.countdown<=raceLead-8&&S.countdown>gridSeconds+6){
        asked=exchange(voices.strategy(track.index));
      }
      return;
    }
    const cue=startCue(S.countdown);
    if(S.countdown>0||prev?.count>0){
      if(!prev||cue!==startCue(prev.count))play(cue,true);
      ready=2.25;
      if(S.countdown===0)startedFirst=led=rank===1;
      return;
    }
    if(!prev){startedFirst=led=rank===1;return}
    if(rank!==1)led=false;
    if(p.laps>prev.lap&&p.laps===2){call(['lap3'],true);return}
    if(last.ko&&!prev.ko){
      opening=false;add(prev.off,'fall');add(prev.air&&prev.trick,'trickKO');add(true,'ko');
      call(keys,true);ready=now+2.8;return;
    }
    if(last.ko)return;
    if(opening&&now>=2.25&&now<4.5){
      if(exchange(voices.launch(rank,p.speed)))opening=false;
      return;
    }
    if(prev.items.includes('Banana')&&!p.items.includes('Banana'))lastBanana=now;
    if(signal){
      add(true,signal);
      if(signal==='steal')lastSteal=now;
      add(signal==='banana'&&now-lastSteal<4,'stealBanana');
      add(signal==='banana'&&now-lastBanana<2,'ownBanana');
    }
    add(prev.ko,'respawn');
    add(p.laps>prev.lap&&p.laps===1,'lap2');
    add(now>=4&&prev.time<4&&track.theme==='lava','lava');
    if(wet!==prev.wet){
      if(wet)divedSecond=rank===2;
      add(true,wet?'wet':'dry');add(!wet&&divedSecond&&rank>2,'wetLoss');
    }
    add(wet&&near.length&&Math.floor(now/15)>Math.floor(prev.time/15),'wetRace');
    add(tunnel&&!prev.tunnel,'tunnel');
    add(p.missed&&!prev.missed,'missed');
    add(last.off&&!prev.off&&!p.flying,'off');
    add(prev.off&&!last.off&&!prev.ko,'save');
    add(p.shortcut&&!prev.shortcut,'shortcut',track.biome==='forest'?'forest':'shortcut');
    add(last.fly&&!prev.fly,'fly');
    add(last.air&&!prev.air&&!last.fly,'jump');
    add(!last.air&&prev.air&&!last.off,'land');
    add(last.trick&&!prev.trick,'trick');
    add(p.ring>(prev.ring||0),'ring');
    add(p.missed&&!prev.missed&&prev.fly,'ringMiss','missRing');
    add(prev.ring>0&&!p.ring&&p.flying,!p.missed?'ringLast':'ringMiss');
    add(p.flying&&p.stamina<.8&&p.stamina>0,'low');
    add(last.jet&&!prev.jet,'nitro');
    add(prev.jet&&!last.jet&&p.nitro<1,'empty');
    add(last.boost&&!prev.boost,'boost',now<5?'launch':'boost');
    add(last.drift>=.9&&prev.drift<.9,'drift');
    add(last.drift>=2&&prev.drift<2,'driftLong');
    add(prev.drift>.65&&!last.drift&&!last.wall,'driftEnd');
    add(last.brake&&!prev.brake&&p.speed>2,'brake');
    add(last.spin&&!prev.spin,'spin');
    add(last.shield&&!prev.shield,'shield');
    add(last.bolt&&!prev.bolt,prev.jet?'boltTurbo':'lightning');
    add(target&&target.owner!==prev.target?.owner||target&&!prev.target,target?.big?'torpedo':'missile');
    add(shot&&shot.target!==prev.shot?.target,shot?.rear?'rear':'shot');
    add(prev.shot&&!shot&&!prev.shot.target?.ejected&&prev.shot.target?.shield>0,'missShot');
    add(last.items.some((v,i)=>v&&v!==prev.items[i]),'box');
    add(last.items.every(v=>!v)&&prev.items.some(Boolean),'used');
    add(last.items.every(Boolean)&&!prev.items.every(Boolean),'full');
    if(last.wall&&!prev.wall){
      add(true,'wall');add(now-lastWall<10,'wallAgain');lastWall=now;
      add(prev.jet,'nitroWall');add(prev.drift>.3,'driftWall');add(p.shortcut,'shortcutWall');
      add(near.some(r=>r.rider==='rod'&&r.scrape>0),'rodCrash');
    }
    if(last.bump&&!prev.bump){
      add(true,'bump');add(near.some(r=>r.rider==='rod'),'rodHit');
      add(near.some(r=>r.rider==='galinha_allen'),'allenHit');
      add(!last.shield&&last.items.includes('Lobinho'),'lateShield');
    }
    if(now>2){
      const delta=prev.rank-rank;
      add(delta>0,'pass');add(delta>1,'double');add(delta<0,'lose');add(delta<-1,'lose2');
      add(delta<0&&prev.look,'rearLose');add(prev.rank===3&&rank===9,'drop');
      add(delta>0&&rank===1,'lead');add(delta<0&&prev.rank===1,'lostLead');
      add(delta>0&&rank<=3&&prev.rank>3&&!startedFirst,'podium');
      add(delta>0&&now-lastPass<6,'retake');if(delta<0)lastPass=now;
      add(delta>0&&prev.ahead==='rod','rodPass');add(delta>0&&prev.ahead==='micas','micasPass');
      add(delta<0&&last.ahead==='vodka','vodkaPass');
      add(rank===9&&prev.rank!==9,'last');add(rank===9&&p.items.includes('Turbo'),'holdTurbo');
      add(last.behind&&last.behind!==prev.behind,'chase');
      add(last.ahead&&last.ahead!==prev.ahead,'draft');
      add(last.behind==='galinha_allen','allenNear');add(prev.behind==='galinha_allen'&&!last.behind&&delta>=0,'allenEscape');
      add(last.behind==='rod','rodNear');add(last.ahead==='rod','rodAhead');
      add(last.ahead==='micas','micasAhead');add(last.ahead==='jeff','jeffAhead');
      add(prev.ahead==='jeff'&&!last.ahead&&delta<=0,'jeffAway');
      add(p.rider==='zane'&&S.racers.some(r=>r.rider==='micas'&&S.rank(r)===1),'micasLead');
      add(near.length>=2&&turn>.45,'pack');add(p.laps===2&&phase>.94&&near.length,'finalClose');
      add(ahead&&p.speed>3&&pos.distanceToSquared(ahead.group.position)<9,'close');
      add(turn>.7&&prev.turn<=.7,'curve',turn>.94?'sharp':'curve');
      if(turn>.65){add(previousTurn*p.wheelInput<0,'weave');previousTurn=p.wheelInput}
      add(turn<.08&&prev.turn>.3&&p.speed>3,'straight');
      add(p.speed<.5&&now>5,'slow','idle');
    }
    if(now<ready)return;
    if(now>=nextDuel&&!last.ko&&p.speed>1){
      const rivals=near.filter(r=>!r.finished&&r.speed>1)
        .sort((a,b)=>pos.distanceToSquared(a.group.position)-pos.distanceToSquared(b.group.position));
      for(const rival of rivals){
        const pair=voices.duel(p.rider,rival.rider);
        if(pair&&exchange(pair)){nextDuel=now+22;return}
      }
    }
    if(keys.length)call(keys);
  }
  return {step,reset};
}
