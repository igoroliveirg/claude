// Synthetic files and our own exercises only. No downloaded music in the tests.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const plans = require('./study-parts');
const { writeStudy } = require('./write-study-midi');
require('../js/midi');
require('../js/midi-score');
require('../js/game');
require('../js/midi-player');
const lib = new Map(KH.LIBRARY.map(e => [e.id, e]));
const flor = lib.get('a-flor-e-o-beija-flor');

test('tempo map, repeating a section and changing speed preserve every onset and duration', () => {
  const clock = KH.Midi.clock([{ t: 0, bpm: 120 }, { t: 4, bpm: 60 }, { t: 8, bpm: 150 }]);
  assert.equal(clock.at(8), 6);
  assert.equal(clock.shift(3).at(2), 1.5);
  assert.equal(clock.shift(3).shift(2).at(3), 3);
  for (const speed of [.5, 1, 1.4]) {
    const player = KH.songTimeline({ time: clock, bpm: 100 }, speed);
    for (const t of [-2, 0, 3.99, 4, 4.001, 7, 8, 20])
      assert(Math.abs(t - player.beat(player.at(t))) < 1e-9);
    assert(Math.abs(player.duration(3, 2) - 1.5 / speed) < 1e-9);
  }
});

test('transposition keeps percussion, octaves, durations and timing in the mix', () => {
  const source = KH.Midi.analyse(writeStudy(flor), flor, { gain: 8 });
  const original = KH.Midi.play(flor, source, 'midi', 1, 0).song;
  assert.equal(original.midiGain, 8);
  assert.equal(original.meterName, '3/4');
  assert.equal(original.bpm, 102);
  assert(original.backing.some(n => n.m < 48 && n.channel !== 9));
  assert.equal(original.backing.find(n => n.channel === 9).t, 56 * 3);
  assert(original.backing.filter(n => n.t < 24).every(n => n.program === 24));
  assert.equal(original.backing.filter(n => n.t < 3).length, 6);
  const shifted = KH.Midi.play(flor, source, 'midi', 4, 3).song;
  assert.equal(shifted.backing.length, original.backing.length);
  original.backing.forEach((n, i) => {
    const b = shifted.backing[i];
    assert.equal(b.m, n.m + (n.channel === 9 ? 0 : 3));
    for (const field of ['t', 'dur', 'program', 'vel', 'channel']) assert.equal(b[field], n[field]);
  });
  assert(original.events.every(e => e.notes.length === 1));
  assert(shifted.events.every(e => e.notes.every(m => m >= 48 && m <= 72)));
  assert.equal(original.backing[0].m, source.ordered[0].m);
});

test('exercise selection uses one real track or estimates harmony from the sounding MIDI', () => {
  const source = KH.Midi.analyse(writeStudy(flor), flor);
  const line = source.playable.find(p => p.channel === 1);
  const part = KH.Midi.play(flor, source, line.id, 2, 0);
  assert.equal(part.song.events[0].t, line.notes[0].t);
  assert.equal(part.song.events[0].notes[0] % 12, line.notes[0].m % 12);
  assert.equal(part.song.backing.length, source.ordered.length);
  const score = KH.Midi.play(flor, source, 'midi-chords', 1, 0);
  assert(score.partName.includes('estimados'));
  assert(score.chords.length >= 3);
  assert.equal(score.song.events[0].label, 'C');
});

test('known study harmony follows the chart and slash bass at every level', () => {
  const source = KH.Midi.analyse(writeStudy(flor), flor, { study: true });
  assert.equal(KH.expandChart(flor).length, 111 * 3);
  for (const level of [1, 2, 3, 4]) {
    const item = KH.Midi.play(flor, source, 'midi-chords', level, -2);
    const expected = KH.arrangeSong(flor, { part: 'chords', level, transpose: -2, band: false });
    assert.deepEqual(item.song.events, expected.song.events);
    assert.deepEqual(item.chords, expected.chords);
    assert(!item.partName.includes('estimados'));
  }
  assert.equal(KH.Midi.play(flor, source, 'midi-chords', 1, 0).chords[0], 'Cadd9');
});

test('each study exports a distinct, bounded mix and a playable beginner part', () => {
  const seen = new Set();
  for (const id of plans.keys()) {
    const entry = lib.get(id);
    const bytes = writeStudy(entry);
    const score = KH.Midi.analyse(bytes, entry, { study: true });
    const song = KH.Midi.play(entry, score, 'midi-chords', 1, 0).song;
    assert.equal(score.bpm, entry.bpm, id);
    assert.equal(song.meter, entry.meter || 4);
    assert(song.events.length && song.events.every(e => e.notes.length && e.notes.every(n => n >= 48 && n <= 72)), id);
    assert(song.backing.every(n => n.t >= 0 && n.dur > 0 && n.t + n.dur <= song.length + 1e-6), id);
    const opening = song.backing.slice(0, 80).map(n => [n.t, n.m, n.program, n.channel]);
    const hash = crypto.createHash('sha256').update(JSON.stringify(opening)).digest('hex');
    assert(!seen.has(hash), 'Repeated opening at ' + id);
    seen.add(hash);
  }
});

test('an extended drum key keeps its timing and velocity without touching a matching piano key', () => {
  const bytes = Uint8Array.from([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96,
    77, 84, 114, 107, 0, 0, 0, 20,
    0, 0x90, 92, 85, 24, 0x99, 92, 97, 48, 0x89, 92, 0, 24, 0x80, 92, 0, 0, 255, 47, 0]);
  const personal = KH.Midi.analyse(bytes, flor);
  assert(personal.ordered.every(n => n.drumKey == null));
  for (const sample of [38, 70]) {
    const s = KH.Midi.analyse(bytes, flor, { drumMap: { 92: sample } });
    const { song } = KH.Midi.play(flor, s, 'midi', 1, 2);
    assert.equal(song.backing[0].drumKey, undefined);
    const hit = song.backing[1];
    assert.deepEqual([hit.m, hit.vel, hit.t, hit.dur, hit.drumKey], [92, 97, .25, .5, sample]);
  }
});

test('the guide ignores setup markers and effects while retaining the sound in the mix', () => {
  const header = [77, 84, 104, 100, 0, 0, 0, 6, 0, 1, 0, 3, 0, 96];
  const track = data => [77, 84, 114, 107, 0, 0, 0, data.length + 4, ...data, 0, 255, 47, 0];
  const bytes = Uint8Array.from([...header,
    ...track([0, 0x9f, 9, 3, 96, 0x8f, 9, 0]),
    ...track([0, 0xc3, 126, 0, 0x93, 42, 120, 96, 0x83, 42, 0]),
    ...track([96, 0x90, 60, 96, 96, 0x80, 60, 0])]);
  const personal = KH.Midi.analyse(bytes, flor);
  assert.equal(personal.ordered.length, 3);
  assert.deepEqual(personal.playable.map(p => p.channel), [0]);
  assert.deepEqual(personal.guide.notes.map(n => n.m), [60]);
  const reviewed = KH.Midi.analyse(bytes, flor, { omitTracks: [0, 1] });
  assert.deepEqual(reviewed.ordered.map(n => n.m), [60]);
  assert.equal(reviewed.intro, .5);
  const soft = bytes.slice();
  // Very quiet performances still have a usable part.
  soft[soft.length - 9] = 5;
  const quiet = KH.Midi.analyse(soft, flor, { omitTracks: [0, 1] }).guide;
  assert.deepEqual(quiet.notes.map(n => [n.m, n.vel]), [[60, 5]]);
});

test('the harmonic estimate distinguishes a short bass pickup from a held seventh', () => {
  const entry = { ...flor, key: 'Gm', sections: { A: 'Gm | Eb | D7' }, form: 'A' };
  const ordered = [];
  const add = (t, dur, pitches, program = 0) => pitches.forEach(m =>
    ordered.push({ t, dur, m, channel: 0, vel: 90, program }));
  add(0, 1.5, [43, 55, 58, 62]);
  add(2, 1.5, [39, 51, 55, 58]);
  add(3.5, .45, [38], 33);
  add(4, 2, [54, 57, 60]);
  add(4, 2, [64], 0);
  ordered.at(-1).channel = 9;
  const chords = KH.Midi.harmony({ ordered, length: 6, meter: 4 }, entry);
  assert.deepEqual(chords.map(c => c.sym), ['Gm', 'Eb', 'D7']);
  assert.deepEqual(chords.map(c => c.t), [0, 2, 4]);
});

test('a practice loop keeps sustained harmony, respects tempo changes and skips earlier drum hits', () => {
  const time = KH.Midi.clock([{ t: 0, bpm: 120 }, { t: 4, bpm: 60 }]);
  const backing = [
    { channel: 9, m: 49, t: 1, dur: 8 },
    { channel: 1, m: 40, t: 2, dur: 7 },
    { channel: 9, m: 38, t: 5, dur: .5 },
    { channel: 2, m: 60, t: 6, dur: 1 },
  ];
  const notes = KH.Midi.region({ backing, time }, 3, 6);
  assert.deepEqual(notes.map(n => [n.m, n.t, n.dur]), [[40, 0, 3], [38, 2, .5]]);
  assert.equal(notes[0].midiOffset, .5);
  assert.equal(notes[0].midiSeconds, 3);
  assert.equal(backing[1].dur, 7);
});

test('catalog tempo adjustment preserves the performance and leaves personal imports alone', () => {
  const bytes = writeStudy(flor);
  const source = KH.Midi.analyse(bytes, flor);
  const slow = KH.Midi.analyse(bytes, flor, { playbackBpm: 51 });
  assert.equal(source.bpm, 102);
  assert.equal(slow.bpm, 51);
  assert(Math.abs(slow.total - source.total * source.tempos[0].bpm / 51) < 1e-8);
  assert.deepEqual(slow.ordered.map(n => [n.m, n.t, n.dur]), source.ordered.map(n => [n.m, n.t, n.dur]));
});

test('solo preview begins at the chosen track entrance without altering the full performance', () => {
  const source = KH.Midi.analyse(writeStudy(flor), flor, { study: true });
  const bass = source.playable.find(p => p.channel === 1);
  const full = KH.Midi.play(flor, source, bass.id, 1, 0).song;
  const solo = KH.Midi.isolate(full);
  assert.equal(solo.backing.length, bass.notes.length);
  assert(solo.backing.every(note => note.channel === 1));
  assert.equal(solo.intro, source.time.at(3 * 56));
  assert.equal(full.intro, 0);
  assert(full.backing.length > solo.backing.length);
  assert.equal(solo.time, full.time);
});
