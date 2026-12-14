const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('keysHeroMenu', {
  listen(callback) {
    ipcRenderer.on('menu-action', (_event, action) => callback(action));
  },
});
