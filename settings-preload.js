const {contextBridge, ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('preferences',{
  capture:(kind,threshold)=>ipcRenderer.send('capture',kind,threshold),
  preview:cb=>ipcRenderer.on('preview',(_,m)=>cb(m)),
  apply:values=>ipcRenderer.invoke('settings-preview',values),
  read:()=>ipcRenderer.invoke('settings-read'),
  save:values=>ipcRenderer.invoke('settings-save',values)
});
