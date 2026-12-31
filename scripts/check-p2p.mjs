import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';

// Real RTCDataChannels, isolated directory and no external STUN dependencies.
const server=await createServer({server:{host:'127.0.0.1',port:0},define:{
  'import.meta.env.VITE_LOBBY_URL':JSON.stringify('local'),
  'import.meta.env.VITE_RTC_ICE_SERVERS':JSON.stringify('[]')
}});
await server.listen();
const url=server.resolvedUrls.local[0];
let browser,expired=false,blocked=0;
const requests=[];
async function session(){
 const page=await browser.newPage();
 page.setDefaultTimeout(15000);
 await page.route(url,route=>route.fulfill({contentType:'text/html',body:'<body></body>'}));
 await page.route('**/api/lobby**',route=>{
   const body=route.request().postDataJSON()||{action:'list'};
   requests.push(body);
   if(expired&&body.action==='sync'){
     blocked++;
     return route.fulfill({status:404,json:{error:'Sala expirada'}});
   }
   return route.continue();
 });
 await page.goto(url);
 await page.evaluate(async()=>{
   const {createLobby}=await import('/src/lobby.js');
   const {drivers}=await import('/src/drivers.js');
   window.net=createLobby({ui:document.body,drivers,unlocked:e=>e.edition===2,
    onPick:(used,fn)=>{window.pick=fn;window.used=used},
    onGarage:(slot,confirm,edition)=>{window.confirmKit=()=>confirm([0,0,0,0,edition])},
    onStart:info=>{window.playing=info},
    onEnd:()=>{window.ended=true},
    onInput:(slot,input)=>{window.received={slot,input}},
    onSnapshot:s=>{window.snapshot=s}
   });
   net.open();
 });
 return page;
}
try{
 browser=await chromium.launch();
 const host=await session();
 await host.click('[data-net=create]');
 await host.click('[data-net=track-2]');
 await host.click('[data-net=host]');
 await host.waitForSelector('[data-net=start]');
 assert.equal(await host.locator('h1').textContent(),'Geleira do Norte');
 await host.click('[data-net=back]');
 await host.click('[data-net=create]');
 await host.click('[data-net=cup]');
 await host.selectOption('#net-gp','7');
 await host.click('[data-net=host]');
 await host.waitForSelector('[data-net=start]');
 const guest=await session();
 await guest.click('[data-net^=join-]');
 await guest.waitForFunction(()=>net.players.length===2);
 const spectator=await session();
 await spectator.click('[data-net^=watch-]');
 await spectator.waitForFunction(()=>net.players.length===2);
 expired=true;
 await host.click('[data-net=start]');
 for(const page of [host,guest])await page.waitForFunction(()=>window.pick);
 await host.evaluate(()=>pick(4,0));
 await guest.waitForFunction(()=>used.includes(4));
 await guest.evaluate(()=>pick(4,0));
 assert(!await host.evaluate(()=>!!window.confirmKit));
 await guest.evaluate(()=>pick(1,2));
 for(const page of [host,guest]){
   await page.waitForFunction(()=>!!window.confirmKit);
   await page.evaluate(()=>confirmKit());
 }
 for(const page of [host,guest,spectator])await page.waitForFunction(()=>window.playing);
 for(const page of [host,guest,spectator]){
   assert.equal(await page.evaluate(()=>net.players.find(p=>p.slot===1).kit[4]),2);
 }
 // Real room roles and preview markup, with the same host clock as the game.
 for(const page of [host,guest,spectator]){
   const access=await page.evaluate(async()=>{
     const {mountPreview}=await import('/src/cinematic.js');
     const {skipTour,raceLead}=await import('/src/start-clock.js');
     const {packRace,playback}=await import('/src/network.js');
     const timeline=window.clock=playback();
     const state=window.race={online:true,countdown:raceLead,time:0,circuitIndex:28,
       racers:Array.from({length:9},()=>({items:[]})),crates:[],hazards:[],missiles:[]};
     timeline.push(packRace(state,false));
     const skip=()=>{if(skipTour(state,net.host))net.broadcast(packRace(state,false),true)};
     mountPreview(document.body,state,{index:28,name:'Teste',crossings:[]},net.host,skip);
     if(!net.host)skip();
     return [!!document.querySelector('.track-preview button'),state.countdown];
   });
   assert.deepEqual(access,[page===host,23]);
 }
 await host.click('.track-preview button');
 for(const page of [guest,spectator]){
   await page.waitForFunction(()=>window.snapshot?.count===7);
   assert.equal(await page.evaluate(()=>{clock.push(snapshot);return clock.sample(.016).count}),7);
 }
 await host.waitForTimeout(2300);
 assert(blocked>0);
 assert(await guest.evaluate(()=>net.slot===1));
 await guest.evaluate(()=>net.sendInput({steer:0.7,drift:true}));
 await host.waitForFunction(()=>window.received?.input.drift);
 assert.equal(await host.evaluate(()=>received.slot),1);
 await host.evaluate(()=>net.broadcast({frame:93}));
 for(const page of [guest,spectator])await page.waitForFunction(()=>window.snapshot?.frame===93);
 assert(requests.every(r=>['list','create','join','answer','reply','sync','leave'].includes(r.action)));
 assert(!requests.some(r=>'input' in r||'state' in r||'frame' in r));
 for(let i=1;i<=3;i++){
   await host.evaluate(i=>net.next(Array.from({length:i},()=>[0,1,2,3,4,5,6,7,8])),i);
   for(const page of [host,guest,spectator])await page.waitForFunction(i=>playing.cup&&playing.trackIndex===28+i&&playing.stages.length===i,i);
 }
 await host.evaluate(()=>net.leave());
 for(const page of [guest,spectator])await page.waitForFunction(()=>window.ended);
 const directory=host.request;
 assert.equal((await (await directory.get(url+'api/lobby?protocol=4')).json()).rooms.length,0);

 console.log('P2P OK: piloto e espectador, largada sem central, comandos e estado diretos, encerramento pelo host.');
}finally{
 await browser?.close();
 await server.close();
}
