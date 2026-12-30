import {editions,riderId,special} from './editions.js';
import {drawGrid,validGrid} from './road.js';
import {validKit} from './parts.js';
import {CIRCUITS,GRAND_PRIX} from './circuits.js';
import {playerName,cleanName} from './player-ui.js';
import './lobby.css';

// Use the same signaling directory from the desktop shortcut and installed clients.
const directory=import.meta.env.VITE_LOBBY_URL??'https://super-lobos-kart.vercel.app';
const endpoint=(directory==='local'?'':directory).replace(/\/$/,'')+'/api/lobby?protocol=3';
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
export function createLobby({ui,drivers,unlocked=()=>false,onBack,onGarage,onStart,onInput,onSnapshot,onEnd}){
  let mode='',room=null,host=false,slot=null,token='',started=false,players=[],ping=null;
  let rooms=[],centralMs=null,timer=0,epoch=0,focusing=0,seedTrack=0;
  let edition=0;
  let joiningPc=null,preparing=false,grid=null;
  let directoryLost=false,pendingSync=null;
  const builds=new Map();
  const peers=new Map(),drop=new Set();
  const btn=(id,title,primary=false)=>'<button data-net="'+id+'" class="'+(primary?'accent':'')+'">'+title+'</button>';
  const pilotSelect=(used=[])=>'<label>Piloto<select id="net-pilot">'+
    drivers.map((d,i)=>used.includes(i)?'':'<option value="'+i+'">'+d.name+'</option>').join('')+
    editions.filter(e=>!used.includes(e.slot)&&unlocked(e)).map(e=>'<option value="'+e.slot+'" data-edition="'+e.edition+'">★ '+e.name+'</option>').join('')+'</select></label>';
  function choosePilot(){
    const option=ui.querySelector('#net-pilot').selectedOptions[0];
    edition=Number(option.dataset.edition||0);
    return Number(option.value);
  }
  function panel(title,html){
    ui.innerHTML='<main class="net-panel"><div class="net-head"><span>SUPER LOBOS KART　 /　 MULTIPLAYER</span>'+btn('back','← Voltar')+'</div><h1>'+title+'</h1>'+html+'<div id="net-status" role="status"></div></main>';
    focusing=0;
    ui.querySelector('.net-panel').onclick=e=>{const key=e.target.closest('[data-net]')?.dataset.net;if(key)act(key)};
  }
  function notice(value){const el=ui.querySelector('#net-status');if(el)el.textContent=value}
  function send(peer,type,body){
    const c=peer?.channel;
    if(c?.readyState==='open' && c.bufferedAmount<131072)c.send(JSON.stringify([type,body]));
  }
  function sendAll(type,body){peers.forEach(p=>send(p,type,body))}
  function activePlayers(){
    players=[{slot,name:playerName()},...[...peers.values()].filter(p=>p.ready&&p.slot!==null).map(p=>({slot:p.slot,name:p.name}))];
    for(const p of players)p.kit=builds.get(p.slot);
    sendAll('roster',players);
    if(preparing&&!started&&players.every(p=>p.kit)){
      grid=drawGrid(drivers.length);
      sendAll('go',{players,grid});
      enter();
    }
  }
  function prepare(){
    preparing=true;
    if(slot===null){waitScreen();return}
    mode='garage';
    onGarage(slot,kit=>{
      waitScreen();
      if(host){
        builds.set(slot,validKit(kit));activePlayers();status();
      }else send(peers.get('host'),'kit',validKit(kit));
    },edition);
  }
  function status(){
    if(mode!=='wait'||!room)return;
    const list=ui.querySelector('#roster');
    if(!list)return;
    list.innerHTML=players.map(p=>'<div class="net-player"><img alt="" src="/riders/'+riderId(p.slot,p.kit?.[4])+'-card.webp"><b>'+esc(p.name)+'</b><small>'+(special(p.slot,p.kit?.[4])||drivers[p.slot]).name+(p.slot===room.hostSlot?' • HOST':'')+(preparing?(p.kit?' • PRONTO':' • OFICINA'):'')+'</small></div>').join('');
    if(preparing)notice(players.filter(p=>p.kit).length+' / '+players.length+' prontos. A largada começa quando todos confirmarem.');
    const connection=host?'Você hospeda • P2P':ping==null?'Medindo ping P2P':Math.round(ping)+' ms P2P até o anfitrião';
    ui.querySelector('#vacancy').textContent=players.length+' / '+room.capacity+' pilotos • '+connection+(directoryLost?' • Fora da lista pública':'');
  }
  function waitScreen(){
    mode='wait';
    panel(CIRCUITS[room.trackIndex].name,'<p id="vacancy"></p><div id="roster"></div>'+(host&&!preparing?btn('start','Ir à oficina',true):'<p>'+(slot===null?'Espectador':'Piloto')+' • Aguardando a largada.</p>'));
    status();
  }
  const info=()=>({trackIndex:room.trackIndex,players,slot,host});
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
    p.channel=channel;
    channel.onopen=()=>{
      if(version!==epoch)return;
      if(host&&p.slot!==null&&(preparing||started||players.some(x=>x.slot===p.slot))){
        send(p,'close',null);channel.close();return;
      }
      p.ready=true;
      if(host){
        activePlayers();status();
        if(started)send(p,'go',{players,grid});
        else if(preparing)send(p,'garage',players);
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
          if(type==='kit'&&preparing&&!started&&p.slot!==null&&!builds.has(p.slot)){
            builds.set(p.slot,validKit(value));activePlayers();status();
          }
          if(started&&type==='input'&&p.slot!==null&&value)onInput(p.slot,value);
          return;
        }
        if(type==='pong'){ping=performance.now()-value;status()}
        if(type==='go'||type==='roster'||type==='garage'){
          if(type==='go'){
            if(!validGrid(value.grid,drivers.length))return lost('Grid inválido. Atualize o jogo.');
            grid=value.grid;
          }
          players=(type==='go'?value.players:value).filter(v=>Number.isInteger(v.slot)&&drivers[v.slot]).map(v=>({slot:v.slot,name:esc(v.name),kit:v.kit?validKit(v.kit):undefined}));
          status();
          if(type==='garage'&&!preparing&&!started)prepare();
          if(type==='go')enter();
        }
        if(type==='state'&&started)onSnapshot(value);
        if(type==='close')lost('O anfitrião encerrou a sala.');
      }catch(err){console.warn('Pacote da sala ignorado.',err.message)}
    };
    const close=()=>{
      if(version!==epoch || !peers.has(p.id))return;
      peers.delete(p.id);p.pc.close();
      if(host){drop.add(p.id);if(p.ready){builds.delete(p.slot);activePlayers();status()}}
      else lost('Conexão P2P perdida. Tente novamente.');
    };
    channel.onclose=close;
    p.pc.onconnectionstatechange=()=>{if(['failed','closed'].includes(p.pc.connectionState))close()};
  }
  const auth=()=>({id:room.id,token});
  async function reply(p,version){
    if(peers.has(p.id)||drop.has(p.id))return;
    if(p.slot!==null&&(preparing||started||players.some(x=>x.slot===p.slot))){drop.add(p.id);return}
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
    list.innerHTML=rooms.map(r=>'<article><div><small>'+esc(r.hostName)+' • '+(r.started?'EM CORRIDA':'AGUARDANDO')+'</small><b>'+CIRCUITS[r.trackIndex].name+'</b><p>'+r.slots.length+' / '+r.capacity+' vagas ocupadas　 '+(r.pingMs?r.pingMs+' ms até a central':'—')+'　 '+r.watchers+' assistindo</p></div><div class="net-actions">'+
      (!r.started&&r.slots.length<r.capacity?btn('join-'+r.id,'Entrar',true):'')+btn('watch-'+r.id,'Assistir')+'</div></article>').join('')||'<p>Nenhuma sala aberta. Crie uma sala para receber outros pilotos.</p>';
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
    slot=watch?null:choosePilot();
    host=false;mode='connecting';panel('Conectando…','<p>Negociando o canal direto com o anfitrião.</p>');
    const pc=joiningPc=new RTCPeerConnection({iceServers});
    const p={pc,id:'host'};peers.set('host',p);wire(p,pc.createDataChannel('slk'));
    const offer=await localSDP(pc,await pc.createOffer());
    if(ver!==epoch)return;
    const data=await exchange({action:'join',id:target.id,slot,offer,name:playerName()});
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
  async function act(key){
    const ver=epoch;
    try{
      if(key==='back')return back();
      if(key==='refresh')return tick();
      if(key==='create'){
        mode='choose';clearTimeout(timer);
        panel('Criar sala','<div class="net-fields">'+pilotSelect()+'<label>Vagas<select id="net-size">'+[2,3,4,5,6,7,8,9].map(n=>'<option '+(n===4?'selected':'')+'>'+n+'</option>').join('')+'</select></label><label>Circuito<select id="net-track">'+CIRCUITS.map((c,i)=>'<option value="'+i+'">'+GRAND_PRIX[c.gpIndex].name+' • '+c.name+'</option>').join('')+'</select></label></div>'+btn('host','Abrir sala',true));
        return;
      }
      if(key==='host'){
        const trackIndex=Number(ui.querySelector('#net-track').value);
        slot=choosePilot();
        const capacity=Number(ui.querySelector('#net-size').value);
        ui.querySelector('[data-net=host]').disabled=true;
        const data=await exchange({action:'create',capacity,slot,trackIndex,pingMs:centralMs,name:playerName()});
        if(ver!==epoch){exchange({action:'leave',id:data.room.id,token:data.token}).catch(()=>{});return}
        room=data.room;token=data.token;host=true;activePlayers();waitScreen();tick();return;
      }
      if(key==='start'){
        ui.querySelector('[data-net=start]').disabled=true;
        // Never gate the garage or race on an HTTP response.
        activePlayers();sendAll('garage',players);prepare();
        advertise();
        return;
      }
      const [action,id]=key.split('-');
      const target=rooms.find(r=>r.id===id);
      if(!target){notice('Escolha uma sala aberta na lista para assistir.');return}
      if(action==='join'){
        mode='choose';clearTimeout(timer);
        panel('Entrar na sala',pilotSelect(target.slots)+btn('connect-'+id,'Conectar',true));return;
      }
      await connect(target,action==='watch');
    }catch(err){
      if(ver!==epoch)return;
      if(mode==='connecting')return lost(err.message);
      ui.querySelectorAll('button').forEach(b=>b.disabled=false);notice(err.message);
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
    edition=0;epoch++;clearTimeout(timer);pendingSync=null;directoryLost=false;builds.clear();preparing=false;grid=null;
    if(room&&token)exchange({...auth(),action:'leave'},true).catch(()=>{});
    if(host)sendAll('close',null);
    for(const p of peers.values())p.pc.close();
    joiningPc?.close();joiningPc=null;peers.clear();drop.clear();
    room=null;token='';started=false;host=false;slot=null;players=[];mode='';ping=null;
  }
  function back(){
    if(mode==='list'){leave();onBack()}else open();
  }
  window.addEventListener('pagehide',leave);
  const controls=()=>[...ui.querySelectorAll('.net-panel button:not(:disabled),.net-panel select')];
  return {open,leave,back,get grid(){return grid},get active(){return started},get host(){return host},get slot(){return slot},get players(){return players},get ping(){return ping},
    navigate(dx,dy){
      const a=controls(),cur=a[focusing];
      if(dx&&cur?.tagName==='SELECT'){cur.selectedIndex=(cur.selectedIndex+dx+cur.length)%cur.length;return}
      focusing=(focusing+(dy||dx)+a.length)%a.length;a[focusing]?.focus();
    },
    activate(){controls()[focusing]?.click()},
    sendInput:input=>send(peers.get('host'),'input',input),
    broadcast:state=>sendAll('state',state)
  };
}
