import {strict as assert} from 'node:assert';
import {EventEmitter} from 'node:events';
import {gate,latestVersion} from '../packaging/electron/gate.cjs';
import {drawGrid,validGrid,gridSlot} from '../src/road.js';
import {seededRandom} from '../src/circuits.js';

const rand=seededRandom(29),positions=new Set();
for(let i=0;i<200;i++){
  const slots=drawGrid(9,rand);
  assert(validGrid(slots,9));
  assert.equal(new Set(slots.map(id=>gridSlot(id).lane)).size,2);
  positions.add(slots[4]);
  for(const slot of slots.slice().sort((a,b)=>a-b).slice(2))
    assert(Math.abs(gridSlot(slot-2).offset-gridSlot(slot).offset-9)<1e-9);
}
assert.equal(positions.size,9);
assert(!validGrid(Array(9).fill(0),9));
const redirect=t=>async()=>({status:302,headers:{get:()=>t}});
const release='https://github.com/galadss/super-lobos-kart/releases/';
assert.equal(await latestVersion(redirect(release+'tag/v2.7.3')),'2.7.3');
await assert.rejects(latestVersion(redirect(release+'tag/v2.7.3/xyz')));
await assert.rejects(latestVersion(redirect('https://example.com/tag/v2.7.3')));
let current='1.1.0',remote=current,opened=0,installed=0,downloaded=0,metadataOK=false;
const updater=Object.assign(new EventEmitter(),{
 setFeedURL(feed){assert.equal(feed.url,release+'download/v'+remote+'/');assert.equal(feed.useMultipleRangeRequest,false)},
 async checkForUpdates(){return {isUpdateAvailable:true,updateInfo:{
  version:remote,files:[{url:'Super-Lobos-Kart-Setup.exe',sha512:metadataOK?'mock':null}]}}},
 async downloadUpdate(){downloaded++;this.emit('download-progress',{percent:43})},
 quitAndInstall(silent,reopen){assert(silent&&reopen);installed++}
});
const states=[];
let checks=0;
const make=()=>gate({current,updater,play:async()=>opened++,report:s=>states.push(s.stage),
  latest:async()=>{checks++;if(!remote)throw Error('Conexão indisponível simulada');return remote}});
const initial=make();
assert.equal(updater.disableDifferentialDownload,false);
assert.equal(initial.state.stage,'idle');
assert.equal(checks,0);
await Promise.all([initial.run('play'),initial.run('play')]);
assert.equal(opened,1);assert.equal(checks,1);
opened=0;
const client=make();
await client.run('check');assert.equal(client.state.stage,'ready');
// A release published after an explicit check is detected on Play.
remote='1.2.0';
await client.run('play');assert.equal(client.state.stage,'outdated');assert.equal(opened,0);
await client.run('update');assert.equal(client.state.stage,'failed');assert.equal(downloaded,0);
metadataOK=true;await client.run('update');
assert.equal(client.state.stage,'installing');assert.equal(installed,1);
remote=null;
const offline=make();
await offline.run();await offline.run('play');assert.equal(opened,0);
assert.equal(offline.state.stage,'offline');
remote='1.0.0';await offline.run();assert.equal(offline.state.stage,'pending');
remote=current;await offline.run('play');assert.equal(opened,1);
console.log('Sorteio em duas colunas, bloqueio offline e por versão, atualização e abertura OK.');
