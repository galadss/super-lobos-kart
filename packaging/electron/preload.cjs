const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('launcher',{
  send:action=>ipcRenderer.send('launcher',action),
  listen:fn=>ipcRenderer.on('status',(_event,state)=>fn(state))
});
