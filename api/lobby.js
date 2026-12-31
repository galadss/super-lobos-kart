import {createHash, randomBytes} from 'node:crypto';

// One small, private directory. No game frames, player inputs or spectator
// streams reach this endpoint. SDP is visible only to the joining pair.
const PATH = 'super-lobos-kart/rooms-v1.json';
const ROOM_MS = 90_000;
const HANDSHAKE_MS = 40_000;
const MAX_BODY = 20_000;
const secret = () => randomBytes(24).toString('hex');
const digest = value => createHash('sha256').update(String(value)).digest('hex');
const validSlot = slot => Number.isInteger(slot) && slot >= 0 && slot < 9;
const ping = ms => Number.isFinite(ms) ? Math.round(Math.max(1,Math.min(ms,9999))) : null;
function fail(status,message) { throw Object.assign(new Error(message),{http:status}); }
const displayName=name=>String(name||'Piloto').replace(/[^\p{L}\p{M}\p{N}._ -]/gu,'').slice(0,20)||'Piloto';
function description(sdp) {
  if (typeof sdp !== 'string' || sdp.length > 16000 || !sdp.startsWith('v=0') ||
      !/^m=application /m.test(sdp) || /^m=(audio|video) /m.test(sdp)) fail(400,'Sinal WebRTC inválido.');
  return sdp;
}

function summary(room) {
  const {id,trackIndex,capacity,hostSlot,started,pingMs} = room;
  const slots = [hostSlot,...room.peers.filter(p=>p.slot !== null).map(p=>p.slot)];
  return {id,cup:!!room.cup,hostName:room.hostName,trackIndex,capacity,hostSlot,started,pingMs,slots,
    watchers:room.peers.length + 1 - slots.length};
}

function transact(directory, request) {
  const now = Date.now();
  const rooms = directory.rooms = directory.rooms.filter(r => r.expires > now);
  for (const r of rooms) r.peers = r.peers.filter(p=>p.connected || p.expires > now);
  const result = (body,write=true) => ({body,write});
  const {action,id,token,slot} = request;

  const protocol=[2,3,4].includes(request.protocol)?request.protocol:1;
  if (action === 'list') return result({rooms:rooms.filter(r=>(r.protocol||1)===protocol).map(summary)},false);
  if (action === 'create') {
    const {capacity,trackIndex} = request;
    if (rooms.length >= 64) fail(429,'Central lotada. Tente novamente em instantes.');
    if (!validSlot(slot) || !Number.isInteger(trackIndex) || trackIndex<0 || trackIndex>=32 ||
        !Number.isInteger(capacity) || capacity<2 || capacity>9) fail(400,'Configuração de sala inválida.');
    const token = secret();
    const room = {protocol,cup:protocol===4&&request.cup===true&&trackIndex%4===0,
      id:randomBytes(8).toString('hex'), owner:digest(token), hostSlot:slot,
      capacity, trackIndex, hostName:displayName(request.name), pingMs:ping(request.pingMs), started:false, peers:[],
      expires:now + ROOM_MS
    };
    rooms.unshift(room);
    return result({room:summary(room),token});
  }

  const room = rooms.find(r=>r.id === id);
  if (!room) fail(404,'A sala foi encerrada ou expirou.');
  if (action === 'join') {
    if ((room.protocol||1)!==protocol) fail(409,'A versão da sala é diferente. Atualize o jogo.');
    const {slots,watchers} = summary(room);
    if (slot === null) {
      if (watchers >= 8) fail(409,'Todas as vagas de espectador foram ocupadas.');
    } else {
      if (!validSlot(slot)) fail(400,'Piloto inválido.');
      if (room.started) fail(409,'A corrida já começou. Você pode assistir.');
      if (slots.length >= room.capacity) fail(409,'Não há vagas para pilotos.');
      if (slots.includes(slot)) fail(409,'Este piloto foi reservado. Escolha outro.');
    }
    if (rooms.reduce((n,r)=>n+r.peers.filter(p=>!p.connected).length,0) >= 64)
      fail(429,'Muitas conexões simultâneas. Tente novamente.');
    const token = secret();
    const peer = {
      id:randomBytes(10).toString('hex'), owner:digest(token), name:displayName(request.name),slot,
      offer:description(request.offer), expires:now + HANDSHAKE_MS
    };
    room.peers.push(peer);
    return result({room:summary(room),token});
  }

  if (typeof token !== 'string' || token.length !== 48) fail(403,'Acesso negado.');
  const key = digest(token);
  const host = room.owner === key;
  const peer = room.peers.find(p=>p.owner === key);
  if (action === 'leave') {
    if (host) rooms.splice(rooms.indexOf(room),1);
    else if (peer) room.peers.splice(room.peers.indexOf(peer),1);
    else fail(403,'Acesso negado.');
    return result({ok:true});
  }
  if (action === 'answer') {
    if (!peer) fail(403,'Esta reserva expirou. Entre novamente na sala.');
    return result({answer:peer.answer || null},false);
  }
  if (!host) fail(403,'Somente o anfitrião pode gerenciar a sala.');
  const target = room.peers.find(p=>p.id === request.peer);
  if (action === 'reply') {
    if (!target) fail(410,'A reserva expirou.');
    if (target.connected || target.answer) return result({ok:true},false);
    target.answer = description(request.answer);
    delete target.offer;
    return result({ok:true});
  }
  if (action !== 'sync') fail(400,'Operação inválida.');
  const connected = new Set(Array.isArray(request.connected) ? request.connected : []);
  const drop = new Set(Array.isArray(request.drop) ? request.drop : []);
  let dirty = room.expires - now <= ROOM_MS - 30_000;
  if (request.start && !room.started) {
    room.started = true;
    dirty = true;
  }
  room.peers = room.peers.filter(p=>{
    if (drop.has(p.id) || (room.started && p.slot !== null && !connected.has(p.id))) {
      dirty = true;
      return false;
    }
    if (!p.connected && connected.has(p.id) && p.answer) {
      p.connected = true;
      delete p.answer;
      dirty = true;
    }
    return true;
  });
  if (dirty) {
    room.expires = now + ROOM_MS;
    room.pingMs = ping(request.pingMs) ?? room.pingMs;
  }
  return result({
    room:summary(room),
    peers:room.peers.map(({id,slot,offer,name})=>({id,slot,offer,name}))
  },dirty);
}

async function persist(request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID)
    fail(503,'A central precisa de um Vercel Blob privado.');
  const blob = await import('@vercel/blob');
  // Compare-and-swap also serializes two requests for the same driver.
  for (let attempt=0;attempt<6;attempt++) {
    const current = await blob.get(PATH,{access:'private',useCache:false});
    const data = current ? await new Response(current.stream).json() : {rooms:[]};
    const {body,write} = transact(data,request);
    if (!write) return body;
    // A compressed GET may expose a weak ETag. If-Match needs the strong
    // storage revision. Retry the whole transaction if HEAD saw a newer one.
    let revision=current?.blob.etag;
    if(revision?.startsWith('W/')){
      const metadata=await blob.head(PATH);
      if(metadata.etag!==revision.slice(2))continue;
      revision=metadata.etag;
    }
    try {
      await blob.put(PATH,JSON.stringify(data),{
        access:'private', addRandomSuffix:false, contentType:'application/json',
        allowOverwrite:!!current, ifMatch:revision
      });
      return body;
    } catch (error) {
      if (!(error instanceof blob.BlobPreconditionFailedError) &&
          (current || !/already exists/i.test(error.message))) throw error;
      await new Promise(resolve=>setTimeout(resolve,30+Math.random()*100*(attempt+1)));
    }
  }
  fail(409,'Central ocupada. Tente novamente.');
}

async function payload(req) {
  if (Number(req.headers['content-length']) > MAX_BODY) fail(413,'Sinal grande demais.');
  let raw = req.body;
  if (raw === undefined) {
    raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > MAX_BODY) fail(413,'Sinal grande demais.');
    }
  }
  try {
    const parsed = typeof raw === 'string' || Buffer.isBuffer(raw) ? JSON.parse(raw) : raw;
    if (parsed && typeof parsed.action === 'string' && parsed.action !== 'list') return parsed;
  } catch { /* Return a safe error without echoing tokens or network candidates. */ }
  fail(400,'Pedido inválido.');
}

export function lobbyHandler({local=false}={}) {
  const memory = {rooms:[]};
  const limits = new Map();
  return async (req,res) => {
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Vary','Origin');
    const send = (status,data) => {
      res.statusCode = status;
      res.end(data ? JSON.stringify(data) : undefined);
    };
    const origin = req.headers.origin;
    if (origin) {
      const extra = (process.env.LOBBY_ORIGINS || '').split(',').map(s=>s.trim());
      const native = origin==='slk://app' || /^(capacitor|ionic|tauri|https?):\/\/(localhost|127\.0\.0\.1|lobos-kart\.invalid|tauri\.localhost|appassets\.androidplatform\.net)(:\d+)?$/.test(origin);
      if (!native && !extra.includes(origin) && origin !== 'https://' + req.headers.host &&
          !(local && origin === 'http://' + req.headers.host)) return send(403,{error:'Origem não permitida.'});
      res.setHeader('Access-Control-Allow-Origin',origin);
      res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers','Content-Type');
    }
    if (req.method === 'OPTIONS') return send(204);
    if (!['GET','POST'].includes(req.method)) return send(405,{error:'Método inválido.'});
    try {
      const request = req.method === 'GET' ? {action:'list'} : await payload(req);
      request.protocol=Number(new URL(req.url,'http://localhost').searchParams.get('protocol'));
      // Per-process burst guard for anonymous sessions. Room and vacancy
      // limits are enforced separately inside the shared transaction.
      if (request.action === 'create' || request.action === 'join') {
        const key = digest(req.headers['x-real-ip'] || req.socket?.remoteAddress);
        const now = Date.now();
        for (const [id,rate] of limits) if (rate.until < now) limits.delete(id);
        const rate = limits.get(key) || {create:0,join:0,until:now+60000};
        limits.set(key,rate);
        if (++rate[request.action] > (request.action === 'create' ? 8 : 32))
          fail(429,'Muitas tentativas. Aguarde um minuto.');
      }
      const data = local ? transact(memory,request).body : await persist(request);
      send(200,data);
    } catch (error) {
      send(error.http || 503,{error:error.http ? error.message : 'Central indisponível. Tente novamente.'});
    }
  };
}

export default lobbyHandler();
