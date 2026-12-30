const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('station', {
  printers: () => ipcRenderer.invoke('printers'),
  get: () => ipcRenderer.invoke('get'),
  set: (s) => ipcRenderer.invoke('set', s),
  print: (heightMm) => ipcRenderer.invoke('print', heightMm)
});
