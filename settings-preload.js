const {contextBridge, ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('preferences',{
  read:()=>ipcRenderer.invoke('settings-read'),
  save:values=>ipcRenderer.invoke('settings-save',values)
});
