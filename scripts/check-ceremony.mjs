import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
const dir='packaging/.cache/podium';
mkdirSync(dir,{recursive:true});
const br=await chromium.launch({args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
try{
 const p=await br.newPage({viewport:{width:960,height:540}});
 const errors=[],sounds=new Set();
 p.on('pageerror',e=>errors.push(e.message));
 p.on('response',r=>{if(r.url().includes('.ogg')&&r.ok())sounds.add(r.url().split('/').pop())});
 await p.route('**/src/main.js*',async route=>{
   const response=await route.fetch();
   await route.fulfill({response,body:await response.text()+'\nwindow.cup={S,act,mixer,finishAward,renderResults};'});
 });
 await p.goto(process.argv[2]||'http://127.0.0.1:5173/');
 await p.click('.skip-intro');
 async function start(gp){
   await p.evaluate(gp=>{
     const {S,act,renderResults,finishAward}=cup;finishAward();act('quick');
     // Rod wins the last race, Jeff takes the overall trophy.
     Object.assign(S,{time:88,championship:true,gpIndex:gp,round:3,
       stages:[[4,5,0,1,2,3,6,7,8],[4,0,5,1,2,3,6,7,8],[4,5,0,1,2,3,6,7,8]],countdown:0});
     S.racers.forEach((r,i)=>Object.assign(r,{distance:19-i*.2,laps:3,finished:true,finishTime:88+i}));
     renderResults();
   },gp);
   assert.equal(await p.evaluate(()=>cup.S.award.champion),'jeff');
 }
 async function capture(t,name,driver){
   await p.evaluate(t=>{cup.S.award.time=t},t);
   await p.waitForTimeout(520);
   assert.equal(await p.locator('.cup-film strong').textContent(),driver);
   await p.screenshot({path:dir+'/'+name+'.jpg',quality:90});
 }
 for(let i=0;i<8;i++){
   await start(i);
   if(i===0){
     await capture(2,'bronze','Ale');await capture(6,'silver','Rod');
   }
   await capture(12,'winner-'+i,'Jeff');
   if(i===0)await p.waitForFunction(()=>cup.mixer.speaking==='goldH4',undefined,{timeout:12000});
   await capture(21,'wide-'+i,'Jeff');
   await p.keyboard.press('Enter');
   await p.waitForSelector('.result-panel',{state:'visible'});
   assert(!await p.locator('.cup-film').count());
 }
 await p.setViewportSize({width:390,height:844});
 await start(4);await capture(13,'portrait','Jeff');await capture(21,'portrait-all','Jeff');
 await p.waitForSelector('.result-panel',{state:'visible'});
 await p.evaluate(()=>cup.act('quick'));
 assert(await p.evaluate(()=>cup.S.racers.every(r=>r.group.visible)));
 assert.deepEqual(errors,[]);
 for(const clip of ['goldD4','goldH4','champions','finish-line'])assert(sounds.has(clip+'.ogg'),clip);
 console.log('8 cerimônias, 3 colocações, campeão por pontos, áudio, retrato, pulo, fim e retorno à corrida OK.');
}finally{await br.close()}