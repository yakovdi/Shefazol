const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('station', {
  printers: () => ipcRenderer.invoke('printers'),
  get: () => ipcRenderer.invoke('get'),
  set: (s) => ipcRenderer.invoke('set', s),
  printIP: (job) => ipcRenderer.invoke('printIP', job),
  print: (heightMm) => ipcRenderer.invoke('print', heightMm)
});
