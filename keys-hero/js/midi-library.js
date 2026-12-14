// Local files stay in this profile. A user-supplied file overrides the Mac's
// catalog entry, and removing it reveals that entry again.
(function () {
  const KH = window.KH;
  const M = KH.Midi;
  const base = new Map(Object.entries(window.keysHeroMidi?.catalog() || {}));
  const custom = new Map();
  const decoded = new Map();
  const failures = new Map();
  let db;
  const ready = new Promise(resolve => {
    let req;
    try {
      req = indexedDB.open('keyshero-midi', 1);
    } catch { resolve(); return; }
    req.onupgradeneeded = () => req.result.createObjectStore('files', { keyPath: 'id' });
    req.onerror = req.onblocked = () => resolve();
    req.onsuccess = () => {
      db = req.result;
      const query = db.transaction('files').objectStore('files').openCursor();
      query.onsuccess = () => {
        const row = query.result;
        if (!row) { resolve(); return; }
        custom.set(row.key, row.value);
        row.continue();
      };
      query.onerror = () => resolve();
    };
  });

  function cached(id, data) {
    decoded.set(id, data);
    if (decoded.size > 8) decoded.delete(decoded.keys().next().value);
    return data;
  }

  function read(entry) {
    const id = entry.id;
    if (decoded.has(id)) return decoded.get(id);
    if (failures.has(id) || !(custom.has(id) || base.has(id))) return null;
    try {
      const bytes = custom.get(id)?.bytes || window.keysHeroMidi?.read(id);
      if (!bytes?.length) throw Error('O arquivo foi movido ou alterado.');
      return cached(id, M.analyse(bytes, entry, custom.has(id) ? {} : base.get(id)));
    } catch (error) {
      failures.set(id, error.message);
      return null;
    }
  }

  async function update(entry, file) {
    const id = entry.id;
    if (file && file.size > 4 * 1024 * 1024) throw Error('Selecione um MIDI de até 4 MB.');
    const bytes = file && new Uint8Array(await file.arrayBuffer());
    let parsed;
    try {
      if (bytes) parsed = M.analyse(bytes, entry);
    } catch (e) {
      if (e.message.startsWith('MIDI:')) throw Error('Arquivo MIDI inválido ou incompatível. Escolha um MIDI de formato 0 ou 1.');
      throw e;
    }
    const record = file && { id, bytes, source: file.name };
    if (!db) throw Error('O armazenamento local de MIDI não está disponível.');
    await new Promise((resolve, reject) => {
      const tx = db.transaction('files', 'readwrite');
      tx.oncomplete = resolve;
      tx.onabort = tx.onerror = () => reject(Error('Não foi possível salvar o MIDI neste Mac.'));
      const store = tx.objectStore('files');
      if (record) store.put(record);
      else store.delete(id);
    });
    failures.delete(id);
    decoded.delete(id);
    if (record) {
      custom.set(id, record);
      cached(id, parsed);
    } else custom.delete(id);
  }

  KH.MidiLibrary = {
    ready, read, update,
    has: id => !failures.has(id) && (custom.has(id) || base.has(id)),
    study: id => !custom.has(id) && !failures.has(id) && !!base.get(id)?.study,
    label(id) {
      if (!this.has(id)) return '';
      if (custom.has(id)) return 'Meu MIDI';
      const source = base.get(id);
      if (source.study) return 'MIDI de estudo';
      if (source.fromScore) {
        if (source.excerpt) return 'Trecho da partitura';
        return source.solo ? 'Solo da partitura' : 'MIDI da partitura';
      }
      if (source.solo) return 'Solo em MIDI';
      if (source.leadSheet) return 'Tema em MIDI';
      if (source.excerpt) return 'Trecho em MIDI';
      return 'MIDI';
    },
    custom: id => custom.has(id),
    source: id => (custom.get(id) || base.get(id))?.source,
    failure: id => failures.get(id),
  };
})();
