// Electron wrapper: turns Keys Hero into a native macOS app with MIDI access.
const { app, BrowserWindow, session, Menu, shell, ipcMain } = require('electron');
const path = require('path');
const fs = require('node:fs');

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 620,
    title: 'Keys Hero',
    show: false,
    backgroundColor: '#00000000',
    vibrancy: 'sidebar',
    trafficLightPosition: { x: 24, y: 21 },
    titleBarStyle: 'hiddenInset',
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'preload.js') },
  });
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  require('./midi-files')(app, ipcMain);
  // Allow the MIDI keyboard (AKAI MPK Mini) without a prompt.
  const ok = new Set(['midi', 'midiSysex']);
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(ok.has(perm)));
  session.defaultSession.setPermissionCheckHandler((_wc, perm) => ok.has(perm));

  // Deliver menu actions to the renderer without exposing the Electron IPC API.
  const command = (label, accelerator, action) => ({
    label, accelerator,
    click: (_item, win) => win?.webContents.send('menu-action', action),
  });
  const midiFolder = path.join(app.getPath('userData'), 'MIDI');
  const report = path.join(midiFolder, 'Arranjos.html');
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { label: app.name, submenu: [
        { role: 'about' }, { type: 'separator' },
        command('Ajustes…', 'CmdOrCtrl+,', 'settings'), { type: 'separator' },
        { role: 'services' }, { type: 'separator' },
        { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' },
        { type: 'separator' }, { role: 'quit' },
      ] },
      { role: 'editMenu' },
      { label: 'Visualizar', submenu: [
        command('Mostrar ou ocultar barra lateral', 'Alt+CmdOrCtrl+S', 'sidebar'),
        { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' },
        { type: 'separator' }, { role: 'togglefullscreen' }, { role: 'reload' },
      ] },
      { label: 'Ir', submenu: [
        command('Voltar', 'CmdOrCtrl+[', 'back'),
        command('Buscar na biblioteca', 'CmdOrCtrl+F', 'search'),
        { label: 'Mostrar arranjos no Finder', enabled: fs.existsSync(midiFolder),
          click: () => shell.showItemInFolder(fs.existsSync(report) ? report : midiFolder) },
        { type: 'separator' },
        command('Hoje', 'CmdOrCtrl+1', 'home'),
        command('Lições', 'CmdOrCtrl+2', 'map'),
        command('Biblioteca', 'CmdOrCtrl+3', 'songs'),
        command('Favoritas', 'CmdOrCtrl+4', 'favorites'),
        command('Jam', 'CmdOrCtrl+5', 'jam'),
        command('Laboratório de acordes', 'CmdOrCtrl+6', 'lab'),
        command('Memorizar acordes', 'CmdOrCtrl+7', 'memory'),
        command('Eco musical', 'CmdOrCtrl+8', 'echo'),
      ] },
      { role: 'windowMenu' },
      { role: 'help', submenu: [command('Atalhos', 'CmdOrCtrl+/', 'shortcuts')] },
    ])
  );
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => app.quit());
