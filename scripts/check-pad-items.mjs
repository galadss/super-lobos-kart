// Run against the local Vite dev server. Use the real input path, with virtual pads.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:800,height:450}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+'\nwindow.testRace={S,readPad,lobby};'});
  });
  await page.goto(process.argv[2]||'http://127.0.0.1:5173/');
  await page.click('.skip-intro');
  await page.click('[data-action=quick]');
  const result=await page.evaluate(()=>{
    const {S,readPad,lobby}=testRace;
    const p=S.racers[S.selected],out=[];
    S.countdown=0;
    const pad={index:0,axes:[0,0],connected:true,buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    navigator.getGamepads=()=>[pad];
    function poll(...indices){
      pad.buttons.forEach((b,i)=>b.pressed=indices.includes(i));
      readPad(1/60);
    }
    for(const id of ['Xbox','DualSense','Nintendo Switch Pro Controller']){
      pad.id=id;
      poll();p.items=['Turbo','Turbo'];p.reserve=0;
      poll(10);
      out.push([S.padFamily,...p.items]);
      p.items[0]='Turbo';poll(10);
      poll();poll(11);
      out.push([S.padFamily,...p.items]);
      poll();
    }
    Object.defineProperties(lobby,{active:{value:true},host:{value:false}});
    lobby.sendInput=({action,look})=>out.push([action,look]);
    poll(3,10);poll(3,10);poll();poll(11);
    return out;
  });
  assert.deepEqual(result,[...['xbox','dualsense','pro'].flatMap(id=>[[id,null,'Turbo'],[id,'Turbo',null]]),[0,true],[1,false]]);
  assert.deepEqual(errors,[]);
  console.log('L3/R3, botão mantido e ações enviadas ao host OK');
}finally{await browser.close()}