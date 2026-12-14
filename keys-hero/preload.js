const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('keysHeroMidi', {
  catalog: () => ipcRenderer.sendSync('midi:catalog'),
  read: id => ipcRenderer.sendSync('midi:read', id),
});

contextBridge.exposeInMainWorld('keysHeroMenu', {
  listen(callback) {
    ipcRenderer.on('menu-action', (_event, action) => callback(action));
  },
});
