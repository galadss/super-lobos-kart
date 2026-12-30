'use strict';
const releases='https://github.com/galadss/super-lobos-kart/releases/';
async function latestVersion(request=fetch){
  // The redirect points to the stable release even before its update
  // metadata is available. A missing manifest must never unlock Play.
  const response=await request(releases+'latest',{
    method:'HEAD',redirect:'manual',headers:{'Cache-Control':'no-cache'},
    signal:AbortSignal.timeout(10000)
  });
  const target=response.headers.get('location');
  if(response.status!==302||!target?.startsWith(releases+'tag/v'))throw Error('Release indisponível');
  const version=target.slice((releases+'tag/v').length);
  if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Versão inválida');
  return version;
}
function gate({current,updater,report,play,latest=latestVersion}){
  let busy=false,state={stage:'idle',current};
  const show=(stage,detail={})=>{
    state={current,stage,...detail};report(state);
  };
  updater.autoDownload=false;
  updater.allowDowngrade=false;
  updater.autoInstallOnAppQuit=false;
  updater.autoRunAppAfterInstall=true;
  updater.disableWebInstaller=true;
  updater.disableDifferentialDownload=false;
  updater.on('error',err=>console.warn('Falha na atualização:',err.message));
  updater.on('download-progress',p=>{
    if(state.stage==='downloading')show('downloading',{version:state.version,percent:Math.min(100,Math.round(p.percent))});
  });
  async function run(action='check'){
    if(busy||state.stage==='game'||state.stage==='installing')return;
    if(!['check','play','update'].includes(action))return;
    if(action==='play'&&!['idle','ready','offline','pending','launchError'].includes(state.stage))return;
    if(action==='update'&&!['outdated','failed'].includes(state.stage))return;
    busy=true;
    let version;
    try{
      show('checking');
      version=await latest();
      if(version===current){
        if(action==='play'){
          show('game');await play();
        }else show('ready',{version});
        return;
      }
      const published=version.split('.').map(Number),installed=current.split('.').map(Number);
      const diff=published.findIndex((value,i)=>value!==installed[i]);
      if(diff===-1||published[diff]<installed[diff]){show('pending',{version});return}
      if(action!=='update'){
        show('outdated',{version});
        return;
      }
      show('downloading',{version,percent:0});
      updater.setFeedURL({provider:'generic',useMultipleRangeRequest:false,url:releases+'download/v'+version+'/'});
      const result=await updater.checkForUpdates();
      const info=result?.updateInfo;
      if(!result?.isUpdateAvailable||info.version!==version||
          info.files?.length!==1||info.files[0].url!=='Super-Lobos-Kart-Setup.exe'||!info.files[0].sha512){
        throw Error('O instalador da versão publicada ainda não está disponível.');
      }
      await updater.downloadUpdate();
      show('installing',{version});
      updater.quitAndInstall(true,true);
    }catch(err){
      console.warn(err.message);
      if(version&&action==='update')show('failed',{version});
      else show(action==='play'&&version?'launchError':'offline');
    }finally{busy=false}
  }
  return {run,get state(){return state}};
}
module.exports={gate,latestVersion};
