const { contextBridge, ipcRenderer } = require('electron');

// Pont minimal et sûr entre l'appli et Windows (rien d'autre n'est exposé)
contextBridge.exposeInMainWorld('sap', {
  version: () => ipcRenderer.invoke('app:version'),
  onUpdate: (cb) => ipcRenderer.on('update:ready', (_e, info) => cb(info)),
  installUpdate: () => ipcRenderer.send('update:install'),
  newWindow: (accountId) => ipcRenderer.send('window:new', accountId || null),
});
