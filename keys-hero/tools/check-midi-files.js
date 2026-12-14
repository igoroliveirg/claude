const { test } = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const midiFiles = require('../midi-files');
const catalog = require('./midi-catalog.json');
const { writeStudy } = require('./write-study-midi');
const page = pathToFileURL(path.resolve(__dirname, '../index.html')).href;
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function ipc(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'keys-hero-ipc-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const folder = path.join(root, 'MIDI');
  const handlers = {};
  const load = () => midiFiles({ getPath: key => {
    assert.equal(key, 'userData');
    return root;
  } }, { on: (event, cb) => { handlers[event] = cb; } });
  function request(name, id, url = page) {
    const event = { senderFrame: { url } };
    handlers['midi:' + name](event, id);
    return event.returnValue;
  }
  return { folder, load, request };
}

test('fresh and malformed catalogs still allow the regular chart library to start', t => {
  const { folder, load, request } = ipc(t);
  load();
  assert.deepEqual(request('catalog'), {});
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder, 'sources.json'), '[');
  load();
  assert.deepEqual(request('catalog'), {});
  assert.equal(request('read', 'anything'), null);
});

test('only the app can read listed, regular, unchanged MIDI files', t => {
  const { folder, load, request } = ipc(t);
  fs.mkdirSync(folder);
  const name = id => path.join(folder, id + '.mid');
  const data = Buffer.from('MThd-test');
  const info = { source: 'Keys Hero', study: true, gain: 2.5, omitTracks: [3, 4, '5', null],
    drumMap: { 38: 35, 92: 38, 93: -2, 94: '38', 95: 108, 290: 69 }, sha256: hash(data) };
  fs.writeFileSync(name('verified'), data);
  fs.writeFileSync(name('other'), data);
  fs.symlinkSync(name('verified'), name('link'));
  fs.writeFileSync(path.join(folder, 'sources.json'), JSON.stringify({
    verified: info, missing: info, link: info, '../other': info, bad: { sha256: 'invalid' },
  }));
  load();
  assert.deepEqual(request('catalog', null, 'https://example.org/'), {});
  assert.deepEqual(Object.keys(request('catalog')).sort(), ['verified']);
  assert.equal(request('catalog').verified.study, true);
  assert.equal(request('catalog').verified.gain, 2.5);
  assert.deepEqual(request('catalog').verified.omitTracks, [3, 4]);
  assert.deepEqual(request('catalog').verified.drumMap, { 92: 38 });
  assert.deepEqual(Buffer.from(request('read', 'verified')), data);
  assert.equal(request('read', 'verified', page + '?other'), null);
  for (const id of ['link', '../other', 'other', 'missing', 'bad']) assert.equal(request('read', id), null);
  fs.writeFileSync(name('verified'), 'MThd-edited');
  assert.equal(request('read', 'verified'), null);
  fs.unlinkSync(name('verified'));
  assert.equal(request('read', 'verified'), null);
});

test('the local report labels partial scores, escapes file data and allows only web source links', () => {
  const report = require('./midi-report')([
    { id: 'a', title: '<script>x</script>', artist: "D'Água", seconds: 91, bpm: 120, parts: 3,
      fromScore: true, excerpt: true, adaptedDrums: true, source: 'Fonte', url: 'javascript:alert(0)' },
    { id: 'b', title: 'Exercício', seconds: 32, bpm: 90, parts: 1, study: true,
      source: 'Keys Hero', suggestion: 'https://example.org/page' },
  ]);
  assert(report.includes('Trecho da partitura'));
  assert(report.includes('Percussão adaptada'));
  assert(report.includes('MIDI de estudo'));
  assert(report.includes('1:31'));
  assert(report.includes('https://example.org/page'));
  assert(!report.includes('javascript:'));
  assert(!report.includes('<script>x</script>'));
  assert(report.includes('&lt;script&gt;x&lt;/script&gt;'));
});

test('every shipped title has one catalog entry and studies reproduce the reviewed files', () => {
  const titles = KH.LIBRARY.filter(e => !e.id.startsWith('exemplo-'));
  assert.deepEqual(Object.keys(catalog).sort(), titles.map(e => e.id).sort());
  const seen = new Set();
  for (const entry of titles) {
    const r = catalog[entry.id];
    assert.match(r.sha256, /^[a-f0-9]{64}$/);
    assert(!seen.has(r.sha256), entry.id);
    seen.add(r.sha256);
    assert(r.gain >= .25 && r.gain <= 32);
    for (const [key, sample] of Object.entries(r.drumMap || {})) {
      assert(Number.isInteger(+key) && +key >= 88 && +key <= 127, entry.id);
      assert(Number.isInteger(sample) && sample >= 35 && sample <= 87, entry.id);
    }
    if (r.study) assert.equal(hash(writeStudy(entry)), r.sha256, entry.id);
    else if (r.md5) assert.match(r.md5, /^[0-9a-f]{32}$/);
    else assert(r.source && /^https?:\/\//.test(r.url), entry.id);
  }
});
