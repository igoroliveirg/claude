// Offline arrangements installed for this Mac. Expose only catalogued MIDI
// bytes to the local window, never arbitrary paths or the rest of userData.
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');

module.exports = function midiFiles(app, ipcMain) {
  const root = path.join(app.getPath('userData'), 'MIDI');
  const catalog = new Map();
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'sources.json'), 'utf8'));
    for (const [id, info] of Object.entries(manifest)) {
      if (!/^[a-z0-9-]{1,100}$/.test(id) || !/^[a-f0-9]{64}$/.test(info?.sha256)) continue;
      const stat = fs.lstatSync(path.join(root, id + '.mid'), { throwIfNoEntry: false });
      if (!stat?.isFile() || stat.size > 4 * 1024 * 1024) continue;
      const drumMap = {};
      for (let key = 88; key <= 127; key++) {
        const sample = info.drumMap?.[key];
        if (Number.isInteger(sample) && sample >= 35 && sample <= 87) drumMap[key] = sample;
      }
      catalog.set(id, { sha256: info.sha256, trimHolds: info.trimHolds === true, gain: info.gain, drumMap,
        study: info.study === true, excerpt: info.excerpt === true, playbackBpm: info.playbackBpm,
        omitTracks: Array.isArray(info.omitTracks) ? info.omitTracks.filter(Number.isInteger).slice(0, 256) : [],
        solo: info.solo === true, leadSheet: info.leadSheet === true, fromScore: info.fromScore === true,
        source: String(info.source || 'MIDI').slice(0, 80) });
    }
  } catch { /* A fresh install has no optional arrangements. */ }
  const local = pathToFileURL(path.join(__dirname, 'index.html')).href;
  ipcMain.on('midi:catalog', event => {
    event.returnValue = event.senderFrame?.url === local ? Object.fromEntries(catalog) : {};
  });
  ipcMain.on('midi:read', (event, id) => {
    let data = null;
    const record = catalog.get(id);
    if (event.senderFrame?.url === local && record) {
      try {
        const name = path.join(root, id + '.mid');
        const stat = fs.lstatSync(name);
        if (stat.isFile() && stat.size <= 4 * 1024 * 1024) {
          const bytes = fs.readFileSync(name);
          if (crypto.createHash('sha256').update(bytes).digest('hex') === record.sha256) {
            data = new Uint8Array(bytes);
          }
        }
      } catch { /* The user can move or remove a file while the app is open. */ }
    }
    event.returnValue = data;
  });
};
