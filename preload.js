const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('sdvx', {
  getConfig: () => ipcRenderer.invoke('get-config'),
  onLaser: cb => ipcRenderer.on('laser', (_e, m) => cb(m)),
  onKey: cb => ipcRenderer.on('key', (_e, m) => cb(m))
});
