import {editions,riderId,special} from './editions.js';
import {drawGrid,validGrid} from './road.js';
import {validKit} from './parts.js';
import {CIRCUITS,GRAND_PRIX,circuitMapSvg} from './circuits.js';
import {playerName,cleanName} from './player-ui.js';
import './lobby.css';

// Use the same signaling directory from the desktop shortcut and installed clients.
const directory=import.meta.env.VITE_LOBBY_URL??'https://super-lobos-kart.vercel.app';
const endpoint=(directory==='local'?'':directory).replace(/\/$/,'')+'/api/lobby?protocol=4';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const esc=s=>cleanName(s)||'Piloto';
const iceServers=import.meta.env.VITE_RTC_ICE_SERVERS?JSON.parse(import.meta.env.VITE_RTC_ICE_SERVERS):[{urls:'stun:stun.l.google.com:19302'}];

async function exchange(body,keepalive=false){
  const response=await fetch(endpoint,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive,signal:keepalive?undefined:AbortSignal.timeout(9000)}:{cache:'no-store',signal:AbortSignal.timeout(9000)});
  const data=await response.json();
  if(!response.ok)throw Object.assign(new Error(data.error||'Falha na central.'),{code:response.status});
  return data;
}
async function localSDP(pc,description){
  await pc.setLocalDescription(description);
  if(pc.iceGatheringState!=='complete'){
    await Promise.race([sleep(2800),new Promise(resolve=>pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')resolve()})]);
  }
  return pc.localDescription.sdp;
}
export function createLobby({ui,drivers,unlocked=()=>false,onWait=()=>{},onBack,onPick,onGarage,onStart,onInput,onSnapshot,onEnd}){
  let mode='',room=null,host=false,slot=null,token='',started=false,players=[],ping=null;
  let rooms=[],centralMs=null,timer=0,epoch=0,focusing=0;
  const picks=new Map();
  let stages=[],cup=false,gp=0,capacity=4,track=0;
  let finalState;
  const own=()=>players.find(p=>p.seat===slot);
  const packet=()=>({players,grid,stages});
  function choose(seat,value){
    const {pilot,edition}=value||{};
    if(!preparing||started||seat===null||picks.has(seat)||!Number.isInteger(pilot)||!drivers[pilot]||edition&&!special(pilot,edition))return;
    if(![...picks.values()].some(x=>x.pilot===pilot))picks.set(seat,{pilot,edition});
    activePlayers();
  }
  let joiningPc=null,preparing=false,grid=null;
  let directoryLost=false,pendingSync=null;
  const builds=new Map();
  const peers=new Map(),drop=new Set();
  const btn=(id,title,primary=false)=>'<button data-net="'+id+'" class="'+(primary?'accent':'')+'">'+title+'</button>';
  function panel(title,html){
    ui.innerHTML='<main class="net-panel"><div class="net-head"><span>SUPER LOBOS KART　 /　 MULTIPLAYER</span>'+btn('back','← Voltar')+'</div><h1>'+title+'</h1>'+html+'<div id="net-status" role="status"></div></main>';
    focusing=0;
    ui.querySelector('.net-panel').onclick=e=>{const key=e.target.closest('[data-net]')?.dataset.net;if(key)act(key)};
  }
  function notice(value){const el=ui.querySelector('#net-status');if(el)el.textContent=value}
  function send(peer,type,body){
    const fast=type==='input'&&!body.pressed&&body.action==null;
    const c=fast&&peer?.fast?.readyState==='open'?peer.fast:peer?.channel;
    if(c?.readyState==='open'&&(!fast||c.bufferedAmount<16000))c.send(JSON.stringify([type,body]));
  }
  function sendAll(type,body){peers.forEach(p=>send(p,type,body))}
  function activePlayers(){
    const seats=[{slot,name:playerName()},...[...peers.values()].filter(p=>p.ready&&p.slot!==null)];
    players=seats.map(({slot:seat,name})=>({seat,name,slot:picks.get(seat)?.pilot??null,edition:picks.get(seat)?.edition||0,kit:builds.get(seat)}));
    sendAll('roster',players);
    if(preparing&&!started){
      if(players.every(p=>p.kit)){
        grid=drawGrid(drivers.length);
        sendAll('go',packet());enter();
      }else advance();
    }
    status();
  }
  function advance(){
    if(started||mode==='garage')return;
    if(slot===null||own()?.kit){if(mode!=='wait')waitScreen();return}
    if(own()?.slot==null){
      mode='pick';
      onPick(players.filter(p=>p.slot!=null).map(p=>p.slot),(pilot,edition)=>{
        if(host)choose(slot,{pilot,edition});
        else send(peers.get('host'),'pick',{pilot,edition});
      });
      return;
    }
    if(players.some(p=>p.slot==null)){waitScreen();return}
    mode='garage';
    onGarage(own().slot,kit=>{
      waitScreen();
      if(host){builds.set(slot,validKit(kit));activePlayers()}
      else send(peers.get('host'),'kit',validKit(kit));
    },own().edition);
  }
  function status(){
    if(mode!=='wait'||!room)return;
    const list=ui.querySelector('#roster');
    if(!list)return;
    list.innerHTML=players.map(p=>{
      const picked=p.slot!=null;
      const photo=picked?'<img alt="" src="/riders/'+riderId(p.slot,p.edition)+'-card.webp">':'<strong>'+esc(p.name).slice(0,1).toUpperCase()+'</strong>';
      return '<div class="net-player">'+photo+'<div><b>'+esc(p.name)+'</b><small>'+(p.seat===room.hostSlot?'HOST • ':'')+(picked?(special(p.slot,p.edition)||drivers[p.slot]).name+(p.kit?' • PRONTO':''):preparing?'ESCOLHENDO':'NA SALA')+'</small></div></div>';
    }).join('')+(preparing?'':'<div class="net-player empty">＋　Vaga livre</div>'.repeat(Math.max(0,room.capacity-players.length)));
    if(preparing)notice(players.some(p=>p.slot==null)?'Aguardando a escolha dos pilotos…':players.filter(p=>p.kit).length+' / '+players.length+' prontos na oficina.');
    const connection=host?'Você hospeda • P2P':ping==null?'Medindo ping P2P':Math.round(ping)+' ms P2P até o anfitrião';
    ui.querySelector('#vacancy').textContent=players.length+' / '+room.capacity+' pilotos • '+connection+(directoryLost?' • Fora da lista pública':'');
  }
  function waitScreen(){
    mode='wait';onWait();
    panel(room.cup?'GP • '+GRAND_PRIX[room.trackIndex/4].name:CIRCUITS[room.trackIndex].name,'<p id="vacancy"></p><div id="roster"></div>'+(host&&!preparing?btn('start','Iniciar partida →',true):'<p>'+(slot===null?'Espectador':'Piloto')+' • Aguardando a largada.</p>'));
    status();
  }
  const info=()=>({trackIndex:room.trackIndex+stages.length,players,slot:own()?.slot??null,host,cup:room.cup,stages:stages.slice()});
  function enter(){
    if(started)return;
    started=true;mode='race';onStart(info());
  }
  function lost(message){
    const wasPlaying=started||preparing;
    leave();
    if(wasPlaying)onEnd(message);
    else {open();notice(message)}
  }
  function wire(p,channel){
    const version=epoch;
    if(channel.label==='motion'){
      p.fast=channel;
      channel.onmessage=e=>{if(p.ready&&version===epoch)p.channel.onmessage(e)};
      return;
    }
    p.channel=channel;
    channel.onopen=()=>{
      if(version!==epoch)return;
      if(host&&p.slot!==null&&(preparing||started||players.some(x=>x.seat===p.slot))){
        send(p,'close',null);channel.close();return;
      }
      p.ready=true;
      if(host){
        activePlayers();status();
        if(started){send(p,'go',packet());if(finalState)send(p,'state',finalState)}
        else if(preparing)send(p,'select',players);
      }else{
        waitScreen();send(p,'ping',performance.now());
      }
    };
    channel.onmessage=({data})=>{
      if(version!==epoch||typeof data!=='string'||data.length>(host?1500:60000))return;
      try{
        const [type,value]=JSON.parse(data);
        if(host){
          if(type==='ping')send(p,'pong',value);
          if(type==='pick')choose(p.slot,value);
          if(type==='kit'&&picks.has(p.slot)&&(value?.[4]||0)===(picks.get(p.slot).edition||0)&&preparing&&!started&&p.slot!==null&&!builds.has(p.slot)){
            builds.set(p.slot,validKit(value));activePlayers();status();
          }
          if(started&&type==='input'&&picks.has(p.slot)&&value&&value.round===stages.length)onInput(picks.get(p.slot).pilot,value);
          return;
        }
        if(type==='pong'){ping=performance.now()-value;status()}
        if(['go','roster','select'].includes(type)){
          if(type==='go'){
            if(!validGrid(value.grid,drivers.length))return lost('Grid inválido. Atualize o jogo.');
            grid=value.grid;stages=value.stages;started=false;
          }
          players=(type==='go'?value.players:value).filter(v=>v.slot===null||Number.isInteger(v.slot)&&drivers[v.slot]).map(v=>({...v,name:esc(v.name),kit:v.kit?validKit(v.kit):undefined}));
          if(type==='select')preparing=true;
          if(type==='go')enter();
          else if(preparing)advance();
          status();
        }
        if(type==='state'&&started&&value.round===stages.length)onSnapshot(value);
        if(type==='close')lost('O anfitrião encerrou a sala.');
      }catch(err){console.warn('Pacote da sala ignorado.',err.message)}
    };
    const close=()=>{
      if(version!==epoch || !peers.has(p.id))return;
      peers.delete(p.id);p.pc.close();
      if(host){drop.add(p.id);if(p.ready){builds.delete(p.slot);if(!started)picks.delete(p.slot);activePlayers();status()}}
      else lost('Conexão P2P perdida. Tente novamente.');
    };
    channel.onclose=close;
    p.pc.onconnectionstatechange=()=>{if(['failed','closed'].includes(p.pc.connectionState))close()};
  }
  const auth=()=>({id:room.id,token});
  async function reply(p,version){
    if(peers.has(p.id)||drop.has(p.id))return;
    if(p.slot!==null&&(preparing||started||players.some(x=>x.seat===p.slot))){drop.add(p.id);return}
    p.pc=new RTCPeerConnection({iceServers});
    peers.set(p.id,p);
    p.pc.ondatachannel=e=>wire(p,e.channel);
    try{
      await p.pc.setRemoteDescription({type:'offer',sdp:p.offer});
      const answer=await localSDP(p.pc,await p.pc.createAnswer());
      if(version===epoch)await exchange({...auth(),action:'reply',peer:p.id,answer});
    }catch{
      if(version!==epoch||p.ready)return;
      p.pc.close();peers.delete(p.id);drop.add(p.id);
    }
  }
  // Only publish presence and look for incoming SDP. The host owns the
  // roster once WebRTC opens, including when the directory expires.
  function advertise(){
    if(directoryLost)return;
    if(pendingSync)return pendingSync;
    const version=epoch;
    const wasOpen=!preparing&&!started;
    pendingSync=sync().catch(err=>{
      if(version!==epoch)return;
      if([403,404].includes(err.code))directoryLost=true;
      status();
      notice('Central indisponível. Os canais P2P continuam ativos.');
    }).finally(()=>{
      if(version!==epoch)return;
      pendingSync=null;
      if(wasOpen&&(preparing||started))advertise();
    });
    return pendingSync;
  }
  async function sync(){
    const ver=epoch;
    const before=performance.now();
    const connected=[...peers.values()].filter(p=>p.ready).map(p=>p.id);
    const data=await exchange({...auth(),action:'sync',connected,drop:[...drop],start:preparing||started,pingMs:centralMs});
    if(ver!==epoch)return;
    centralMs=performance.now()-before;
    for(const id of drop)if(!data.peers.some(p=>p.id===id))drop.delete(id);
    for(const p of data.peers)if(p.offer)reply(p,ver);
    for(const [id,p] of peers){
      if(!p.ready&&!data.peers.some(x=>x.id===id)){peers.delete(id);p.pc.close()}
    }
    status();
  }
  function refreshList(){
    const list=ui.querySelector('#net-list');
    if(!list)return;
    list.innerHTML=rooms.map(r=>'<article><div><small>'+esc(r.hostName)+' • '+(r.started?'EM CORRIDA':'AGUARDANDO')+'</small><b>'+(r.cup?'Grand Prix · '+GRAND_PRIX[r.trackIndex/4].name:'Corrida · '+CIRCUITS[r.trackIndex].name)+'</b><p>'+r.slots.length+' / '+r.capacity+' vagas ocupadas　 '+(r.pingMs?r.pingMs+' ms até a central':'—')+'　 '+r.watchers+' assistindo</p></div><div class="net-actions">'+
      (!r.started&&r.slots.length<r.capacity?btn('join-'+r.id,'Entrar',true):'')+btn('watch-'+r.id,'Assistir')+'</div></article>').join('')||'<section class="net-empty"><b>Nenhuma sala aberta</b><p>Crie a primeira disputa e reúna a matilha.</p></section>';
  }
  async function tick(){
    clearTimeout(timer);
    const ver=epoch;
    try{
      if(mode==='list'){
        const before=performance.now();
        const data=await exchange();
        if(ver!==epoch||mode!=='list')return;
        centralMs=performance.now()-before;rooms=data.rooms;
        refreshList();notice('Ping da lista medido entre o anfitrião e a central.');
      }else if(room&&host)await advertise();
      else if(room&&!host)send(peers.get('host'),'ping',performance.now());
    }catch(err){
      if(ver!==epoch)return;
      notice('Central indisponível. Nova tentativa em alguns segundos.');
    }
    if(ver===epoch&&mode)timer=setTimeout(tick,mode==='list'?4900:started?5500:1800);
  }
  async function connect(target,watch){
    const ver=epoch;
    slot=watch?null:drivers.findIndex((_,i)=>!target.slots.includes(i));
    host=false;mode='connecting';panel('Conectando…','<p>Negociando o canal direto com o anfitrião.</p>');
    const pc=joiningPc=new RTCPeerConnection({iceServers});
    const p={pc,id:'host'};peers.set('host',p);wire(p,pc.createDataChannel('slk'));
    wire(p,pc.createDataChannel('motion',{ordered:false,maxRetransmits:0}));
    const offer=await localSDP(pc,await pc.createOffer());
    if(ver!==epoch)return;
    // Another client may have claimed the same seat during ICE gathering.
    let data;
    for(let attempt=0;!data;attempt++){
      try{data=await exchange({action:'join',id:target.id,slot,offer,name:playerName()})}
      catch(err){
        if(watch||attempt>=3||err.code!==409||ver!==epoch)throw err;
        const latest=(await exchange()).rooms.find(r=>r.id===target.id);
        if(!latest||latest.started||latest.slots.length>=latest.capacity||ver!==epoch)throw err;
        slot=drivers.findIndex((_,i)=>!latest.slots.includes(i));
      }
    }
    if(ver!==epoch){exchange({action:'leave',id:target.id,token:data.token}).catch(()=>{});return}
    room=data.room;token=data.token;
    const limit=performance.now()+34500;
    while(ver===epoch&&performance.now()<limit&&!p.ready){
      await sleep(1100);
      if(ver!==epoch)return;
      if(pc.remoteDescription)continue;
      const data=await exchange({...auth(),action:'answer'});
      if(ver!==epoch)return;
      if(data.answer)await pc.setRemoteDescription({type:'answer',sdp:data.answer});
    }
    if(ver!==epoch)return;
    if(!p.ready)throw Error('A rede impediu a conexão direta. Tente outra rede ou configure TURN.');
    tick();
  }
  function setup(){
    const region=GRAND_PRIX[gp];
    panel('Criar sala','<div class="net-setup"><section><div class="net-tabs">'+btn('solo','Corrida única',!cup)+btn('cup','Grand Prix',cup)+'</div>'+
      '<div class="net-fields"><label>Grand Prix<select id="net-gp">'+GRAND_PRIX.map((g,i)=>'<option value="'+i+'" '+(gp===i?'selected':'')+'>'+g.name+'</option>').join('')+'</select></label>'+
      '<label>Vagas<select id="net-size">'+drivers.slice(1).map((_,i)=>'<option '+(capacity===i+2?'selected':'')+'>'+(i+2)+'</option>').join('')+'</select></label></div>'+
      '<small>'+(cup?'4 ETAPAS • PONTOS ACUMULADOS':'ESCOLHA O CIRCUITO')+'</small><div class="net-steps">'+region.circuits.map((name,i)=>cup?'<span>0'+(i+1)+'　'+name+'</span>':btn('track-'+i,'0'+(i+1)+'　'+name,i===track)).join('')+'</div></section>'+
      '<aside style="--glow:'+region.color+'"><small>'+region.region+'</small><b>'+(cup?region.name:region.circuits[track])+'</b><div class="routes">'+(cup?region.circuits.map((_,i)=>circuitMapSvg(gp*4+i)).join(''):circuitMapSvg(gp*4+track))+'</div>'+
      '<p>'+(cup?'4 circuitos • 3 voltas por etapa':'1 circuito • 3 voltas')+'</p>'+btn('host','Abrir sala　→',true)+'</aside></div>');
    ui.querySelector('#net-gp').onchange=e=>{gp=Number(e.target.value);track=0;setup()};
    ui.querySelector('#net-size').onchange=e=>capacity=Number(e.target.value);
  }
  async function act(key){
    const ver=epoch;
    try{
      if(key==='back')return back();
      if(key==='refresh')return tick();
      if(key==='create'||key==='cup'||key==='solo'||key.startsWith('track-')){
        mode='choose';clearTimeout(timer);
        if(key==='cup'||key==='solo')cup=key==='cup';
        if(key.startsWith('track-'))track=Number(key.slice(6));
        setup();return;
      }
      if(key==='host'){
        const trackIndex=gp*4+(cup?0:track);
        slot=0;
        for(const el of ui.querySelectorAll('.net-setup button,.net-setup select'))el.disabled=true;
        const data=await exchange({action:'create',cup,capacity,slot,trackIndex,pingMs:centralMs,name:playerName()});
        if(ver!==epoch){exchange({action:'leave',id:data.room.id,token:data.token}).catch(()=>{});return}
        room=data.room;token=data.token;host=true;activePlayers();waitScreen();tick();return;
      }
      if(key==='start'){
        ui.querySelector('[data-net=start]').disabled=true;
        // Never gate the garage or race on an HTTP response.
        preparing=true;sendAll('select',players);advance();
        advertise();
        return;
      }
      const [action,id]=key.split('-');
      const target=rooms.find(r=>r.id===id);
      if(!target){notice('Escolha uma sala aberta na lista para assistir.');return}
      await connect(target,action==='watch');
    }catch(err){
      if(ver!==epoch)return;
      if(mode==='connecting')return lost(err.message);
      ui.querySelectorAll('button,select').forEach(b=>b.disabled=false);notice(err.message);
    }
  }
  function open(){
    leave();mode='list';
    panel('Salas online','<div class="net-actions">'+btn('create','Criar sala',true)+btn('watch','Assistir partida')+btn('refresh','Atualizar')+'</div><div id="net-list"><p>Buscando salas…</p></div>');
    const watch=ui.querySelector('[data-net=watch]');
    watch.onclick=e=>{e.stopPropagation();if(rooms.length)act('watch-'+(rooms.find(r=>r.started)||rooms[0]).id);else notice('Nenhuma partida disponível para assistir.')};
    tick();
  }
  function leave(){
    finalState=null;picks.clear();stages=[];epoch++;clearTimeout(timer);pendingSync=null;directoryLost=false;builds.clear();preparing=false;grid=null;
    if(room&&token)exchange({...auth(),action:'leave'},true).catch(()=>{});
    if(host)sendAll('close',null);
    for(const p of peers.values())p.pc.close();
    joiningPc?.close();joiningPc=null;peers.clear();drop.clear();rooms=[];
    room=null;token='';started=false;host=false;slot=null;players=[];mode='';ping=null;
  }
  function back(){
    if(mode==='list'){leave();onBack()}else {onWait();open()}
  }
  window.addEventListener('pagehide',leave);
  const controls=()=>[...ui.querySelectorAll('.net-panel button:not(:disabled),.net-panel select')];
  return {open,leave,back,get grid(){return grid},get active(){return started},get host(){return host},get slot(){return own()?.slot??null},get players(){return players},get ping(){return ping},
    navigate(dx,dy){
      const a=controls(),cur=a[focusing];
      if(dx&&cur?.tagName==='SELECT'){cur.selectedIndex=(cur.selectedIndex+dx+cur.length)%cur.length;cur.dispatchEvent(new Event("change"));return}
      focusing=(focusing+(dy||dx)+a.length)%a.length;a[focusing]?.focus();
    },
    activate(){controls()[focusing]?.click()},
    sendInput:input=>send(peers.get('host'),'input',{...input,round:stages.length}),
    next(results){
      if(!host||!started||!room.cup||stages.length>=3||results.length!==stages.length+1)return;
      finalState=null;stages=results.slice();grid=drawGrid(drivers.length);started=false;
      sendAll('go',packet());enter();
    },
    broadcast(state,reliable=false){
      if(!host||!started)return;
      reliable=reliable||state.done;
      state.round=stages.length;
      if(state.done)finalState=state;
      const payload=JSON.stringify(['state',state]);
      for(const peer of peers.values()){
        if(!peer.ready)continue;
        const c=!reliable&&peer.fast?.readyState==='open'?peer.fast:peer.channel;
        if(c?.readyState==='open'&&(reliable||c.bufferedAmount<12000))c.send(payload);
      }
    }
  };
}
