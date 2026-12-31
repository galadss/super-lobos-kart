import {baseIds,editions} from './editions.js';
import {calls} from './start-clock.js';
import {driftTier,gearFor} from './handling.js';
import {createCommentary} from './commentary.js';

const levels=[0,.25,.5,.75,1];
function read(key,fallback){
  try{
    const raw=localStorage.getItem('slk-'+key);
    if(raw!=null&&levels.includes(+raw))return +raw;
  }catch{}
  return fallback;
}
const clips=['engine','skid','crash','jet','trick','crowd'];
const slew=(param,v,ctx,delay=.048)=>param.setTargetAtTime(v,ctx.currentTime,delay);

export function createAudio(){
  const volume={music:read('music',.5),effects:read('effects',.75),voice:read('voice',1)};
  let voice,playing,queued,serial=0;
  const comments=createCommentary(speak,silence);
  function silence(){
    if(!playing&&!queued)return;
    serial++;queued=null;
    if(playing){
      slew(playing.amp.gain,0,ctx,.008);
      playing.source.stop(ctx.currentTime+.04);
      playing=null;
    }
  }
  const awardVoices=new Map();
  function preloadWinner(index){
    if(index<0||awardVoices.has('goldD'+index))return;
    awardVoices.clear();
    for(const id of ['goldD'+index,'goldH'+index]){
      const pending=decode(id,true);
      awardVoices.set(id,pending);
      pending.catch(()=>awardVoices.delete(id));
    }
  }
  function speak(id,priority,reply){
    if(!volume.voice||muted||ctx.state!=='running'||(!priority&&(queued||playing)))return false;
    silence();
    const token=++serial;
    queued=id;
    const start=ctx.currentTime;
    const second=reply?(awardVoices.get(reply)??decode(reply,true)).catch(()=>null):null;
    (starter.get(id)??awardVoices.get(id)??decode(id,true)).then(data=>{
      if(serial!==token)return;
      queued=null;
      const delay=ctx.currentTime-start;
      if(delay>(priority?2:1))return;
      playing=sound(data,voice,1,false,1,calls.includes(id)?delay:0);
      playing.id=id;
      playing.source.addEventListener('ended',async()=>{
        if(serial!==token)return;
        playing=null;
        if(!second)return;
        queued=reply;
        const [answer]=await Promise.all([second,new Promise(resolve=>setTimeout(resolve,145))]);
        if(serial!==token)return;
        queued=null;
        if(!answer||muted||!volume.voice||document.hidden||ctx.state!=='running')return;
        playing=sound(answer,voice,1);
        playing.id=reply;
        playing.source.addEventListener('ended',()=>{if(serial===token)playing=null});
      });
    }).catch(()=>{if(serial===token)queued=null});
    return true;
  }
  let master,muted=false;
  let ctx,fx,songs,engine,skid,track,requested=-1,loaded=-1,buffer;
  let previous={},active=false,ended=false,lastCrash=-1;
  const bank=new Map(),starter=new Map();
  async function decode(id,speech=false){
    const res=await fetch((speech?'./voice/':'./audio/')+id+'.ogg');
    if(!res.ok)throw Error('Áudio '+id+' indisponível');
    return ctx.decodeAudioData(await res.arrayBuffer());
  }
  function gain(parent,value){
    const g=ctx.createGain();g.gain.value=value;g.connect(parent);return g;
  }
  function sound(data,parent,value,loop=false,rate=1,offset=0){
    const source=ctx.createBufferSource(),amp=gain(parent,value);
    source.buffer=data;source.loop=loop;source.playbackRate.value=rate;
    source.connect(amp);
    source.onended=()=>{amp.disconnect();source.disconnect()};
    source.start(0,offset%data.duration);
    return {source,amp};
  }
  function unlock(){
    if(!ctx){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      ctx=new Audio({latencyHint:'interactive'});
      const limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-7;limiter.ratio.value=8;master=gain(ctx.destination,muted?0:1);limiter.connect(master);
      fx=gain(limiter,volume.effects);songs=gain(limiter,volume.music);
      voice=gain(limiter,volume.voice);
      for(const id of calls){
        starter.set(id,decode(id,true));
        starter.get(id).catch(()=>starter.delete(id));
      }
      for(const id of clips)decode(id).then(data=>{
        bank.set(id,data);
        if(id==='engine')engine=sound(data,fx,0,true);
        if(id==='skid')skid=sound(data,fx,0,true);
      }).catch(console.warn);
    }
    if(!document.hidden&&ctx.state!=='running')ctx.resume().catch(()=>{});
  }
  // Browsers may require an actual gesture before starting Web Audio.
  for(const event of ['pointerdown','keydown','touchend','gamepadconnected'])
    addEventListener(event,unlock,{capture:true,passive:true});
  document.addEventListener('visibilitychange',()=>{
    if(!ctx)return;
    if(document.hidden)ctx.suspend().catch(()=>{});
    else unlock();
  });
  function pulse(f,end,seconds,level=.085){
    if(!ctx||ctx.state!=='running'||!volume.effects)return;
    const t=ctx.currentTime,osc=ctx.createOscillator(),amp=gain(fx,0);
    osc.type='triangle';osc.frequency.value=f;
    osc.frequency.exponentialRampToValueAtTime(end,t+seconds);
    amp.gain.linearRampToValueAtTime(level,t+.006);
    amp.gain.exponentialRampToValueAtTime(.0001,t+seconds);
    osc.connect(amp);osc.start(t);osc.stop(t+seconds);
    osc.onended=()=>amp.disconnect();
  }
  function play(name,value=1,rate=1){
    if(!ctx||ctx.state!=='running'||!volume.effects)return;
    if(name==='crash'){
      if(ctx.currentTime-lastCrash<.19)return;
      lastCrash=ctx.currentTime;
    }
    if(bank.has(name))sound(bank.get(name),fx,value,false,rate);
  }
  function cycle(name){
    volume[name]=levels[(levels.indexOf(volume[name])+1)%levels.length];
    try{localStorage.setItem('slk-'+name,volume[name])}catch{}
    if(ctx)slew(({music:songs,effects:fx,voice})[name].gain,volume[name],ctx);
    pulse(520,980,.13);
  }
  const roster=[...baseIds,...editions.map(e=>e.id)];
  let announced=false,ceremonyStarted=false;
  let menu=null,menuId=null;
  const themes=new Map();
  function menuMusic(id,loop=true){
    if(id===menuId)return;
    menuId=id;
    if(menu){
      slew(menu.amp.gain,0,ctx,.065);
      menu.source.stop(ctx.currentTime+.4);
      menu=null;
    }
    if(!id)return;
    if(!themes.has(id))themes.set(id,decode(id));
    const pending=themes.get(id);
    pending.then(data=>{
      if(menuId!==id||menu)return;
      menu=sound(data,songs,0,loop);
      slew(menu.amp.gain,.77,ctx,.1);
    }).catch(()=>{themes.delete(id);if(menuId===id)menuId=null});
  }
  function reset(){
    comments.reset();announced=ceremonyStarted=false;
    if(track){track.source.stop();track=null}
    previous={};ended=false;active=false;
  }
  function step(S,circuit){
    if(!ctx||document.hidden)return;
    comments.step(S,circuit);
    const inRace=S.view==='race'||S.view==='results'||(S.view==='options'&&S.optionReturn==='pause');
    if(S.view==='results'){
      if(S.award)preloadWinner(roster.indexOf(S.award.champion));
      if(S.award?.time>=0){
        ceremonyStarted=true;
        menuMusic('champions',false);
        if(!announced&&S.award.time>=S.award.announceAt){
          announced=true;
          const i=roster.indexOf(S.award.champion);
          if(i>=0)speak('goldD'+i,true,'goldH'+i);
        }
      }else if(!ceremonyStarted)menuMusic('finish-line',false);
      else menuMusic(null);
      if(menu)slew(menu.amp.gain,playing&&volume.voice?.34:.83,ctx,.13);
    }else menuMusic(inRace?null:['characters','garage'].includes(S.view)?'select':'home');
    const racing=S.view==='race'&&!S.paused,p=S.racers[S.selected];
    if(!racing||!p){
      if(active){
        if(engine)slew(engine.amp.gain,0,ctx);
        if(skid)slew(skid.amp.gain,0,ctx);
        if(track)slew(track.amp.gain,0,ctx,.07);
      }
      if(S.view==='results'&&!ended){play('crowd',.92);ended=true}
      active=false;return;
    }
    active=true;
    if(requested!==S.circuitIndex){
      requested=S.circuitIndex;
      const id=requested;
      loaded=-1;buffer=null;
      decode(String(id).padStart(2,'0')).then(data=>{
        if(requested===id){buffer=data;loaded=id}
      }).catch(console.warn);
    }
    if(S.countdown>3)return;
    const countdown=Math.ceil(S.countdown);
    if(countdown!==previous.countdown){
      if(countdown)pulse(740,740,.24,.38);
      else if(previous.countdown>0){
        pulse(1480,1480,.58,.36);
        pulse(1110,1480,.34,.17);
      }
    }
    if(!countdown&&S.time>0&&buffer&&!track)track=sound(buffer,songs,.88,true,1,S.time);
    if(track)slew(track.amp.gain,playing&&volume.voice?.31:p.ejected?.45:.88,ctx,.13);
    const v=p.speed,throttle=p.throttle||0,skidding=(p.drifting&&Math.abs(p.slip)>.09)||p.spinTime>0;
    if(engine){
      const gear=gearFor(p)-1;
      const rpm=Math.min(2,.62+v*.166-gear*.166+throttle*.22+(p.flying?.2:0));
      slew(engine.source.playbackRate,rpm,ctx,.082);
      slew(engine.amp.gain,p.ejected?0:countdown?.16:.18+.16*throttle+.011*v,ctx);
    }
    if(skid){
      const level=skidding?.36+.4*Math.abs(p.slip):p.braking?.42:p.scrape>0?.31:0;
      slew(skid.amp.gain,p.ejected?0:level*Math.min(1,v/2.6),ctx);
      slew(skid.source.playbackRate,(skidding?.78:.63)+v*.04,ctx);
    }
    const tier=driftTier(p.driftTime),jet=p.nitroActive||p.boostTime>0;
    const hit=p.ejected||p.hitTimer>0||p.spinTime>0||p.knockTime>0;
    if(tier>(previous.tier||0))pulse(600+tier*180,1480+tier*250,.24,.23);
    if(jet&&!previous.jet)play('jet',.58,1.13);
    if(p.bolt>0&&!previous.bolt)pulse(1150,55,.52,.28);
    if(hit&&!previous.hit)play('crash',.94);
    if(p.trickTimer>0&&!previous.trick)play('trick',.37,1.16);
    if(p.flying&&!previous.flying)pulse(180,830,.42,.17);
    if(p.jumpY>.02&&!(previous.jump>0))pulse(155,438,.14,.16);
    if(!p.jumpY&&previous.jump>.02)pulse(90,43,.2,.22);
    if(previous.inventory){
      p.items.forEach((item,i)=>{
        const old=previous.inventory[i];
        if(item===old)return;
        if(item)pulse(735,1550,.22,.18);
        if(old==='Míssil'||old==='Torpedo')play('jet',.43,1.77);
        if(old==='Banana')pulse(461,95,.26,.16);
        if(old==='Lobinho')pulse(235,1190,.54,.22);
      });
    }
    const lap=Math.floor(p.distance/(Math.PI*2));
    if(lap>0&&lap>previous.lap)play('crowd',.44);
    previous={tier,jet,hit,bolt:p.bolt>0,jump:p.jumpY,countdown,lap,flying:p.flying,trick:p.trickTimer>0,inventory:p.items.slice()};
  }
  document.addEventListener('click',e=>{
    if(e.target.closest('button')&&!e.target.closest('.touch-drive'))pulse(470,850,.07,.075);
  },true);
  function toggleMute(){
    muted=!muted;
    if(muted)silence();
    if(master)slew(master.gain,muted?0:1,ctx,.012);
  }
  let cue=null;
  function opening(time){
    if(!ctx)return;
    menuMusic(null);
    const id=time<0||document.hidden||ctx.state!=='running'?null:time<5?'studio':'overture';
    const offset=time-(id==='studio'?0:5);
    if(cue&&(cue.id!==id||Math.abs(ctx.currentTime-cue.start-offset)>.35)){
      cue.source?.stop();cue=null;
    }
    if(!id)return;
    if(id==='studio'&&time>1&&!themes.has('overture'))themes.set('overture',decode('overture').catch(()=>null));
    if(!themes.has(id))themes.set(id,decode(id).catch(()=>null));
    if(cue)return;
    const pending=cue={id,start:ctx.currentTime-offset};
    themes.get(id).then(data=>{
      if(pending!==cue||!data)return;
      const at=ctx.currentTime-pending.start;
      if(at<data.duration)pending.source=sound(data,id==='studio'?fx:songs,.93,false,1,at).source;
    });
  }
  return {opening,get muted(){return muted},get speaking(){return playing?.id},toggleMute,volume,cycle,play,reset,step,unlock,
    status:()=>({state:ctx?.state,clips:bank.size,loaded,menu:menu&&menuId,playing:!!track&&active,engine:engine?.amp.gain.value,skid:skid?.amp.gain.value,music:track?.amp.gain.value})};
}
