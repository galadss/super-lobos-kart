'use strict';
const {app,protocol,net,BrowserWindow,ipcMain,Menu,session}=require('electron');
const {autoUpdater}=require('electron-updater');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {gate}=require('./gate.cjs');
const gameRoot=app.isPackaged?path.join(__dirname,'game'):path.resolve(__dirname,'../../dist');
const launcherURL=pathToFileURL(path.join(__dirname,'launcher/index.html')).href;
const webPreferences={nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true};
let launcher,game,control,timer;
protocol.registerSchemesAsPrivileged([{scheme:'slk',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
function protect(win){
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',event=>event.preventDefault());
}
function assets(request){
  const url=new URL(request.url);
  if(url.host!=='app'||request.method!=='GET')return new Response(null,{status:403});
  const name=decodeURIComponent(url.pathname.slice(1))||'index.html';
  if(!/^[\w./-]+$/.test(name)||name.split('/').includes('..')||name.startsWith('/'))return new Response(null,{status:400});
  return net.fetch(pathToFileURL(path.join(gameRoot,name)).href);
}
async function openGame(){
  const win=new BrowserWindow({show:false,width:1366,height:800,minWidth:680,minHeight:410,
    title:'Super Lobos Kart',backgroundColor:'#021022',webPreferences});
  protect(win);
  try{await win.loadURL('slk://app/index.html')}
  catch(err){win.destroy();throw err}
  clearInterval(timer);
  game=win;
  win.on('closed',()=>{game=null;app.quit()});
  win.maximize();win.show();launcher.close();
}
async function main(){
  app.setAppUserModelId('com.lobosbrancos.superloboskart');
  Menu.setApplicationMenu(null);
  protocol.handle('slk',assets);
  session.defaultSession.setPermissionRequestHandler((wc,key,reply)=>reply(key==='fullscreen'&&wc===game?.webContents));
  launcher=new BrowserWindow({width:930,height:544,minWidth:650,minHeight:410,frame:false,
    title:'Super Lobos Kart',show:false,backgroundColor:'#041322',
    webPreferences:{...webPreferences,preload:path.join(__dirname,'preload.cjs')}});
  protect(launcher);
  const report=state=>{if(!launcher.isDestroyed())launcher.webContents.send('status',state)};
  control=gate({current:app.getVersion(),updater:autoUpdater,report,play:openGame});
  ipcMain.on('launcher',(event,action)=>{
    if(launcher.isDestroyed()||event.sender!==launcher.webContents||event.senderFrame?.url!==launcherURL)return;
    if(action==='close')launcher.close();
    if(action==='minimize')launcher.minimize();
    if(['check','update','play'].includes(action))control.run(action);
  });
  launcher.on('closed',()=>clearInterval(timer));
  launcher.webContents.on('did-finish-load',()=>report(control.state));
  await launcher.loadURL(launcherURL);
  launcher.show();
  control.run();
  timer=setInterval(()=>control.run('poll'),20000);
  launcher.on('focus',()=>control.run('poll'));
}
if(!app.requestSingleInstanceLock())app.quit();
else{
  app.on('second-instance',()=>{
    const win=game||launcher;
    if(!win||win.isDestroyed())return;
    if(win.isMinimized())win.restore();win.focus();
  });
  app.on('window-all-closed',()=>app.quit());
  app.whenReady().then(main).catch(err=>{console.error(err);app.quit()});
}
