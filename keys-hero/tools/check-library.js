// Compare musical content independently of song IDs, titles and cover art.
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
for (const file of ['music', 'chords', 'arrange', 'library', 'cifra']) require('../js/' + file);

const entries = KH.LIBRARY.filter(e => !e.id.startsWith('exemplo-'));
const byId = id => entries.find(e => e.id === id);
function open(entry, saved, familiar) {
  const { part, level, tr } = KH.librarySetup(entry, saved, KH.easyTranspose(entry), familiar);
  return KH.arrangeSong(entry, { part, level, transpose: tr });
}
const pitches = score => score.filter(b => b.notes).map(b => [b.t, b.dur, b.kind, b.notes]);
const keys = item => item.song.events.map(e => [e.t, e.notes]);

test('default piano sequences and pitched previews distinguish the entire library', () => {
  const parts = new Map(), cues = new Map(), previews = new Map();
  function unique(seen, data, id) {
    const key = JSON.stringify(data);
    assert.ok(!seen.has(key), `${id} duplicates ${seen.get(key)}`);
    seen.set(key, id);
  }
  assert.ok(entries.length >= 559);
  for (const entry of entries) {
    const item = open(entry);
    const { bpm, meter, events } = item.song;
    assert.equal(item.transpose, 0);
    assert.equal(item.part, entry.melody ? 'melody' : 'chords');
    assert.equal(item.keyName, KH.keyName(entry, 0));
    unique(parts, keys(item), entry.id);
    const cue = KH.songDemo(item, meter);
    assert.ok(cue.score.some(e => e.index === 0));
    unique(cues, [bpm, pitches(cue.score)], entry.id);
    const preview = KH.songDemo(item, meter * 4);
    unique(previews, pitches(preview.score), entry.id);
    const solo = KH.songDemo(item, meter * 4, false);
    assert.deepEqual(solo.score, preview.score.filter(e => e.index != null));
    assert.deepEqual(solo.score.map(e => e.notes), events.slice(0, solo.score.length).map(e => e.notes));
  }
});

test('former automatic keys are upgraded once and explicit choices survive', () => {
  const song = byId('the-scientist-coldplay');
  const legacy = { part: 'chords', level: 1, tr: -5 };
  const original = open(song, legacy);
  assert.equal(original.keyName, 'F');
  assert.deepEqual(original.song.events.slice(0, 4).map(e => e.label), ['Dm7', 'Bb', 'F', 'F']);
  assert.equal(open(song, { ...legacy, chosen: true }).keyName, 'C');
  assert.equal(open(song, { ...legacy, level: 2 }).transpose, -5);
  assert.equal(open(song, { ...legacy, tr: 2 }).transpose, 2);
  assert.equal(open(song, { ...legacy, tr: 2 }, { k: 2, missing: [] }).transpose, 0);
  assert.equal(legacy.tr, -5);
  const known = { k: -5, missing: [] };
  assert.equal(KH.librarySetup(song, null, -5, known).tr, 0);
  assert.equal(KH.librarySetup(song, null, -5, known, true).tr, -5);
  assert.equal(KH.librarySetup(song, { ...legacy, tr: 2, chosen: true }, -5, known, true).tr, 2);
  const a = open(byId('no-one-alicia-keys'), { ...legacy, tr: -4 });
  const b = open(byId('demons-imagine-dragons'), { ...legacy, tr: -3 });
  assert.deepEqual([a.keyName, b.keyName], ['E', 'Eb']);
  assert.notDeepEqual(keys(a), keys(b));
  assert.notDeepEqual(pitches(a.song.backing), pitches(b.song.backing));
});

test('even when two melodies share chords, the player or band plays the chosen tune', () => {
  const london = open(byId('london-bridge'));
  const mary = open(byId('mary-had-a-little-lamb'));
  assert.deepEqual(london.song.events.slice(0, 4).map(e => e.notes[0]), [67, 69, 67, 65]);
  assert.deepEqual(mary.song.events.slice(0, 4).map(e => e.notes[0]), [64, 62, 60, 62]);
  for (const entry of entries.filter(e => e.melody)) {
    const melody = open(entry);
    const chords = open(entry, { part: 'chords', level: 1, tr: 2, chosen: true });
    assert.ok(!melody.song.backing.some(b => b.kind === 'lead'));
    assert.deepEqual(chords.song.backing.filter(e => e.kind === 'lead').map(e => [e.t, e.dur, e.notes[0]]),
      melody.song.events.map(e => [e.t, e.dur, e.notes[0] + 2]));
  }
  const satie = open(byId('satie-gymnopedie-1'));
  assert.equal(satie.song.events[0].t, 13);
  assert.equal(KH.songDemo(satie, 3).score.find(e => e.index === 0).t, 1);
});

test('all parts and levels have playable notes and bounded, ordered previews', () => {
  for (const entry of entries) {
    for (const part of entry.melody ? ['chords', 'melody'] : ['chords']) {
      for (const level of [1, 2, 3, 4]) {
        const item = KH.arrangeSong(entry, { part, level });
        const { events, backing, meter, length } = item.song;
        const where = `${entry.id} ${part} ${level}`;
        assert.ok(events.length && events.every((e, i) =>
          e.notes.length && e.notes.every(n => Number.isInteger(n) && n >= 48 && n <= 72) &&
          e.dur > 0 && e.t + e.dur <= length + 1e-6 && (!i || e.t >= events[i - 1].t)), where);
        assert.ok(backing.every(e => !e.notes || (e.dur > 0 && e.notes.length && e.notes.every(Number.isInteger))), where);
        const demo = KH.songDemo(item, meter * 4);
        assert.ok(demo.score.every((e, i) => e.t >= 0 && e.dur > 0 && e.t + e.dur <= demo.length + 1e-6 &&
          (!i || e.t >= demo.score[i - 1].t)), where);
      }
    }
  }
});

test('a custom chart keeps repeated changes and time, with optional accompaniment', () => {
  const { entry } = KH.parseCifra('| C G | Am F | C G | F C |', { bpm: 86, meter: 4 });
  const item = open(entry);
  assert.equal(item.song.bpm, 86);
  assert.deepEqual(item.song.events.map(e => e.label), ['C','G','Am','F','C','G','F','C']);
  assert.deepEqual(item.song.events.map(e => e.t), [0,2,4,6,8,10,12,14]);
  assert.deepEqual(KH.arrangeSong(entry, { band: false }).song.backing, []);
  assert.ok(KH.arrangeSong(entry, { accompaniment: false }).song.backing.every(b => !b.notes || b.kind === 'bass'));
  assert.deepEqual(open(entry).song, item.song);
});
