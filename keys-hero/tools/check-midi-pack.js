// Validate the actual files installed on a Mac. The ordinary test suite also
// runs on a clean checkout, where no third-party MIDI files are available.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const catalog = require('./midi-catalog.json');
global.window = global;
for (const name of ['music', 'chords', 'arrange', 'library', 'midi', 'midi-score', 'game']) require('../js/' + name);

const args = process.argv.slice(2).filter(arg => arg !== '--html');
const root = path.resolve(args[0] || path.join(os.homedir(), 'Library/Application Support/Keys Hero/MIDI'));
const local = JSON.parse(fs.readFileSync(path.join(root, 'sources.json'), 'utf8'));
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const matches = new Map();
const rows = [];
let runs = 0;
function distinct(group, id, data) {
  const key = group + hash(JSON.stringify(data));
  assert(!matches.has(key), group + ' em comum entre ' + matches.get(key) + ' e ' + id);
  matches.set(key, id);
}

for (const entry of KH.LIBRARY) {
  const { id, title, artist } = entry;
  const source = local[id];
  if (!catalog[id] || !source) continue;
  const file = path.join(root, id + '.mid');
  const stat = fs.lstatSync(file);
  assert(stat.isFile() && stat.size <= 4 * 1024 * 1024, id);
  const bytes = fs.readFileSync(file);
  assert.equal(hash(bytes), source.sha256, id);
  assert.equal(source.sha256, catalog[id].sha256, id);
  assert.deepEqual(source.drumMap, catalog[id].drumMap, id);
  const s = KH.Midi.analyse(bytes, entry, source);
  for (const [key, sample] of Object.entries(source.drumMap || {})) {
    assert(s.ordered.some(n => n.channel === 9 && n.m === Number(key) && n.drumKey === sample), id);
  }
  const time = KH.songTimeline(s);
  assert(s.guide.notes.length && s.guide.notes.every(n =>
    n.channel !== 9 && n.program < 116 && n.vel >= 7 && n.m >= 21 && n.m <= 108), 'Guia de piano · ' + id);
  for (const note of s.ordered) {
    assert(note.dur > 0 && Math.abs(time.beat(time.at(note.t)) - note.t) < 1e-5, id);
  }
  const music = s.ordered.filter(n => n.channel !== 9);
  distinct('Abertura', id, music.slice(0, 80).map(n => [n.m, n.program, Math.round(n.t * 48)]));
  distinct('Arranjo', id, s.ordered.map(n => [n.m, n.t, n.dur, n.channel, n.program]));
  for (const part of ['midi', 'midi-chords', ...s.playable.map(p => p.id)]) {
    for (const level of [1, 2, 3, 4]) {
      const { song } = KH.Midi.play(entry, s, part, level, [0, 0, -2, 2, 6][level]);
      assert.equal(song.backing.length, s.ordered.length, id);
      assert(song.events.length > 0 && song.events.every((e, j) => e.t >= 0 && e.dur > 0 &&
        (!j || e.t > song.events[j - 1].t) && e.notes.length &&
        e.notes.every(m => Number.isInteger(m) && m >= 48 && m <= 72)), id + ' ' + part);
      if (level === 1 && part === (s.study ? 'midi-chords' : 'midi')) {
        distinct('Exercício', id, song.events.map(e => [e.t, e.notes, e.dur]));
      }
      runs++;
    }
  }
  rows.push({ id, title, artist, seconds: Math.round(s.total - s.intro), bpm: s.bpm, parts: s.playable.length,
    study: s.study, fromScore: !!source.fromScore, excerpt: !!source.excerpt, solo: !!source.solo,
    leadSheet: !!source.leadSheet, source: source.source, url: source.page || source.url,
    adaptedDrums: !!source.drumMap, suggestion: source.suggestion });
}
assert(rows.length, 'Nenhum MIDI do catálogo instalado');
const studies = rows.filter(s => s.study).length;
const scores = rows.filter(s => s.fromScore).length;
console.log(`${rows.length}/${Object.keys(catalog).length} músicas · ${runs} exercícios · aberturas e arranjos distintos`);
console.log(`${rows.length - studies - scores} MIDIs externos · ${scores} partituras convertidas · ${studies} estudos`);
if (process.argv.includes('--html')) {
  const dest = path.join(root, 'Arranjos.html');
  assert(!fs.lstatSync(dest, { throwIfNoEntry: false })?.isSymbolicLink(), dest);
  fs.writeFileSync(dest, require('./midi-report')(rows));
  console.log(dest);
}
