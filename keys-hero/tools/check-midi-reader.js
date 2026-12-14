// Run with node --test tools/check-midi-reader.js. Builds SMF bytes inline.
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
require('../js/midi.js');

const be16 = n => [(n >>> 8) & 255, n & 255];
const be32 = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const txt = s => [...Buffer.from(s, 'ascii')];
function vlq(n) {
  let out = [n & 0x7f];
  while ((n = Math.floor(n / 128))) out.unshift((n & 0x7f) | 0x80);
  return out;
}
const meta = (type, data) => [0xff, type, ...vlq(data.length), ...data];
const event = (delta, ...bytes) => [...vlq(delta), ...bytes];
function smf(format, tracks, division = 480) {
  const head = [...txt('MThd'), ...be32(6), ...be16(format), ...be16(tracks.length), ...be16(division)];
  for (const tr of tracks) head.push(...txt('MTrk'), ...be32(tr.length), ...tr);
  return Uint8Array.from(head);
}

test('format 0 reads running status, programs, tempo, meter, and ignores lyric metadata', () => {
  const tr = [
    ...event(0, ...meta(0x03, txt('Piano'))),
    ...event(0, ...meta(0x51, [0x07, 0xa1, 0x20])), // 500000 us/qn = 120 bpm
    ...event(0, ...meta(0x58, [4, 2, 24, 8])),
    ...event(0, ...meta(0x05, txt('never retain this'))),
    ...event(0, 0xc0, 5),
    ...event(0, 0x90, 60, 100),
    ...event(240, 62, 90), // running note-on status
    ...event(240, 60, 0), // velocity-zero note-off under running status
    ...event(240, 0x80, 62, 45),
    ...event(0, ...meta(0x2f, [])),
  ];
  const result = KH.Midi.read(smf(0, [tr]));
  assert.equal(result.format, 0);
  assert.equal(result.ppq, 480);
  assert.deepEqual(result.tempos, [{ t: 0, bpm: 120 }]);
  assert.deepEqual(result.meters, [{ t: 0, numerator: 4, denominator: 4 }]);
  assert.equal(result.tracks[0].name, 'Piano');
  assert.deepEqual(result.tracks[0].notes, [
    { t: 0, m: 60, vel: 100, channel: 0, program: 5, dur: 1 },
    { t: 0.5, m: 62, vel: 90, channel: 0, program: 5, dur: 1 },
  ]);
  assert.equal(result.length, 1.5);
  assert.equal(Object.hasOwn(result.tracks[0], 'lyrics'), false);
});

test('sustain pedal extends released notes until pedal-up', () => {
  const tr = [
    ...event(0, 0xb0, 64, 127),
    ...event(0, 0x90, 64, 80),
    ...event(120, 0x80, 64, 0),
    ...event(360, 0xb0, 64, 0),
    ...event(0, ...meta(0x2f, [])),
  ];
  const note = KH.Midi.read(smf(0, [tr])).tracks[0].notes[0];
  assert.deepEqual(note, { t: 0, m: 64, vel: 80, channel: 0, program: 0, dur: 1 });
});

test('same-pitch rearticulation closes the prior note without pedal overlap', () => {
  const tr = [
    ...event(0, 0x90, 60, 100),
    ...event(240, 0x90, 60, 80),
    ...event(240, 0x80, 60, 0),
    ...event(0, ...meta(0x2f, [])),
  ];
  assert.deepEqual(KH.Midi.read(smf(0, [tr])).tracks[0].notes, [
    { t: 0, m: 60, vel: 100, channel: 0, program: 0, dur: 0.5 },
    { t: 0.5, m: 60, vel: 80, channel: 0, program: 0, dur: 0.5 },
  ]);
});

test('records per-note volume, expression, pan, pitch bend range, and tempo-scaled automation', () => {
  const tr = [
    ...event(0, 0xb0, 7, 100), ...event(0, 0xb0, 11, 64), ...event(0, 0xb0, 10, 0),
    ...event(0, 0xb0, 101, 0), ...event(0, 0xb0, 100, 0),
    ...event(0, 0xb0, 6, 12), ...event(0, 0xb0, 38, 50),
    ...event(0, 0xe0, 0, 96), // +6.25 semitones with a 12.5-semitone range
    ...event(0, 0x90, 60, 90),
    ...event(120, 0xb0, 11, 127), // beat .25 at 120 BPM => .125 sec
    ...event(120, ...meta(0x51, [0x0f, 0x42, 0x40])), // 60 BPM from beat .5
    ...event(120, 0xe0, 0, 64), // beat .75 => .5 sec
    ...event(120, 0x80, 60, 0),
    ...event(0, ...meta(0x2f, [])),
  ];
  const note = KH.Midi.read(smf(0, [tr])).tracks[0].notes[0];
  assert.equal(note.vel, 90, 'raw note velocity remains unchanged');
  assert.equal(note.midiControl.volume, 100 / 127 * 64 / 127);
  assert.equal(note.midiControl.pan, -1);
  assert.equal(note.midiControl.bend, 6.25);
  assert.equal(note.midiSeconds, 0.75);
  assert.deepEqual(note.midiAutomation.map(x => [x.t, x.volume, x.bend]), [
    [0.125, 100 / 127, 6.25],
    [0.5, 100 / 127, 0],
  ]);
});

test('format 1 merges tempo and meter changes from tracks and keeps long-rest length', () => {
  const notes = [
    ...event(0, ...meta(0x03, txt('Keys'))),
    ...event(0, 0xc2, 10),
    ...event(0, 0x92, 48, 90),
    ...event(240, 0x82, 48, 0),
    ...event(720, ...meta(0x2f, [])), // EOT at beat 2, despite notes ending at beat .5
  ];
  const maps = [
    ...event(0, ...meta(0x51, [0x09, 0x27, 0xc0])), // 100 bpm
    ...event(480, ...meta(0x51, [0x07, 0xa1, 0x20])), // 120 bpm at beat 1
    ...event(0, ...meta(0x58, [3, 3, 24, 8])), // 3/8 at beat 1
    ...event(480, ...meta(0x2f, [])),
  ];
  const result = KH.Midi.read(smf(1, [notes, maps]));
  assert.equal(result.tracks.length, 2);
  assert.equal(result.tracks[0].notes[0].channel, 2);
  assert.equal(result.tracks[0].notes[0].program, 10);
  assert.deepEqual(result.tempos, [{ t: 0, bpm: 100 }, { t: 1, bpm: 120 }]);
  assert.deepEqual(result.meters, [
    { t: 0, numerator: 4, denominator: 4 },
    { t: 1, numerator: 3, denominator: 8 },
  ]);
  assert.equal(result.length, 2);
});

test('simultaneous notes and percussion channel retain zero-based channel/program data', () => {
  const tr = [
    ...event(0, 0xc9, 40),
    ...event(0, 0x99, 36, 110),
    ...event(0, 0x99, 38, 90),
    ...event(480, 0x89, 36, 0),
    ...event(0, 0x89, 38, 0),
    ...event(0, ...meta(0x2f, [])),
  ];
  const notes = KH.Midi.read(smf(0, [tr])).tracks[0].notes;
  assert.deepEqual(notes, [
    { t: 0, m: 36, vel: 110, channel: 9, program: 40, dur: 1 },
    { t: 0, m: 38, vel: 90, channel: 9, program: 40, dur: 1 },
  ]);
});

test('ArrayBuffer and typed-array views are accepted', () => {
  const bytes = smf(0, [[...event(0, ...meta(0x2f, []))]]);
  assert.equal(KH.Midi.read(bytes.buffer).format, 0);
  const padded = new Uint8Array(bytes.length + 4);
  padded.set(bytes, 2);
  assert.equal(KH.Midi.read(padded.subarray(2, 2 + bytes.length)).format, 0);
});

test('malformed and unsupported files fail with a clear MIDI error', () => {
  assert.throws(() => KH.Midi.read(new Uint8Array([1, 2, 3])), /MIDI:/);
  assert.throws(() => KH.Midi.read(smf(2, [[...event(0, ...meta(0x2f, []))]])), /format 0 and 1/);
  assert.throws(() => KH.Midi.read(smf(0, [[0x81]])), /truncated variable-length/);
  assert.throws(() => KH.Midi.read(smf(0, [[...event(0, 60, 100)]])), /running status/);
  assert.throws(() => KH.Midi.read(smf(0, [[...event(0, ...meta(0x2f, []))]], 0x8001)), /SMPTE/);
});

test('format 1 applies channel programs from a setup track in time order', () => {
  const control = [
    ...event(0, 0xc1, 24),
    ...event(480, 0xc1, 48),
    ...event(0, 0xff, 0x2f, 0),
  ];
  const notes = [
    ...event(0, 0x91, 64, 92), ...event(240, 0x81, 64, 0),
    ...event(240, 0x91, 67, 92), ...event(480, 0x81, 67, 0),
    ...event(0, 0xff, 0x2f, 0),
  ];
  const { tracks } = KH.Midi.read(smf(1, [control, notes]));
  assert.deepEqual(tracks[1].notes.map(n => n.program), [24, 48]);
});

test('XG system and drum bank selection apply to percussion across tracks only', () => {
  const setup = event(0, 0xf0, 8, 0x43, 0x10, 0x4c, 0, 0, 0x7e, 0, 0xf7);
  const keys = [
    ...event(0, 0xb9, 0, 0),
    ...event(0, 0x99, 33, 119), ...event(0, 0x90, 33, 112),
    ...event(240, 0x89, 33, 0), ...event(0, 0x80, 33, 0),
    ...event(0, 0xb9, 0, 127), ...event(0, 0x99, 31, 82), ...event(240, 0x89, 31, 0),
  ];
  const plain = KH.Midi.read(smf(0, [keys])).tracks[0];
  const xg = KH.Midi.read(smf(1, [setup, keys])).tracks[1];
  assert.deepEqual(plain.notes.filter(n => n.xgDrums).map(n => n.m), [31]);
  assert.deepEqual(xg.notes.filter(n => n.xgDrums).map(n => n.m), [33, 31]);
  assert(!xg.notes.find(n => n.channel === 0).xgDrums);
});

test('refuses excessive file size and note count before constructing a score', () => {
  assert.throws(() => KH.Midi.read(new Uint8Array(4 * 1024 * 1024 + 1)), /size/);
  const head = smf(0, [[]]);
  const notes = Buffer.alloc(4 * 65001, Buffer.from([1, 0x90, 60, 100]));
  head.set(be32(notes.length), 18);
  assert.throws(() => KH.Midi.read(Buffer.concat([head, notes])), /too many notes/);
});
