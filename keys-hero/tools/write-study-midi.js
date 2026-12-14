// Export a chart accompaniment as a real multitrack Standard MIDI File.
// No recording, scraped motif, fake lead or lyrics. The catalog marks these
// files as studies so the player can use the written harmony without guessing.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const plans = require('./study-parts');
global.window = global;
for (const file of ['music', 'chords', 'arrange', 'library']) require('../js/' + file);
const ppq = 480;
const tick = beat => Math.round(beat * ppq);
const bound = (value, low, high) => Math.max(low, Math.min(high, Math.round(value)));
const pitch = (pc, low) => low + ((pc - low) % 12 + 12) % 12;
const int16 = x => [x >> 8, x & 255];
function vlq(x) {
  const bytes = [x & 127];
  while ((x >>= 7) > 0) bytes.unshift(128 | (x & 127));
  return bytes;
}
function chunk(id, data) {
  const n = data.length;
  return Buffer.concat([Buffer.from(id), Buffer.from([...int16(n >>> 16), ...int16(n)]), Buffer.from(data)]);
}
function track(name, channel, program, pan = 64, volume = 100) {
  const events = [];
  function add(t, ...data) { events.push({ at: tick(t), data }); }
  function meta(t, type, value) { add(t, 255, type, ...vlq(value.length), ...value); }
  meta(0, 3, Buffer.from(name));
  if (channel != null) {
    add(0, 0xc0 + channel, program);
    add(0, 0xb0 + channel, 10, pan);
    add(0, 0xb0 + channel, 7, volume);
  }
  let notes = 0;
  function note(t, duration, m, velocity) {
    if (!(duration > .015 && t >= 0) || m == null) return;
    add(t, 0x90 + channel, m, bound(velocity, 1, 127));
    add(t + duration, 0x80 + channel, m, 0);
    notes++;
  }
  function serialize(end) {
    if (!notes && channel != null) return null;
    meta(end, 47, []);
    events.sort((a, b) => a.at - b.at);
    let last = 0;
    const bytes = [];
    for (const { at, data } of events) {
      bytes.push(...vlq(at - last), ...data);
      last = at;
    }
    return chunk('MTrk', bytes);
  }
  return { note, meta, serialize };
}

// Beat positions for short chords in a 4/4 bar. Picked patterns are handled
// separately so notes can keep ringing as the next string is struck.
const strokes = {
  reggae: [.5, 1.5, 2.5, 3.5],
  ska: [.5, 1.5, 2.5, 3.5],
  funk: [0, .75, 1.5, 2.25, 2.75, 3.5],
  sway: [0, .75, 1.5, 2, 3.5],
  pagode: [0, .75, 1.5, 2.5, 3, 3.75],
  samba: [0, .5, 1.25, 1.75, 2.5, 3.25, 3.75],
  axe: [0, .75, 1.5, 2, 2.75, 3.5],
  baiao: [0, .75, 1, 2, 2.75, 3.5],
  latin: [0, .75, 1.5, 2.5, 3],
  soul: [0, 1.75, 2.5, 3.75],
  swing: [2/3, 2, 3 + 2/3],
  rock: [0, .5, 1.5, 2, 2.5, 3, 3.5],
  country: [.5, 1, 1.5, 2.5, 3, 3.5],
  strum: [0, 1, 1.5, 2.5, 3, 3.5],
  hymn: [0, 2],
  pulse: [0, .5, 1, 1.5, 2, 2.5, 3, 3.5],
};
const acoustic = new Set(['pick', 'guarania', 'country', 'samba', 'pagode', 'baiao', 'strum', 'swing']);
const bassLines = {
  swing: [[0, 0], [1, 1], [2, 2], [3, 3]],
  samba: [[0, 0], [.75, 2], [1, 2], [1.75, 0], [2, 0], [3, 2]],
  pagode: [[0, 0], [1, 2], [1.75, 0], [2.75, 2], [3, 2]],
  reggae: [[0, 0], [.75, 0], [1.5, 2], [2.5, 0], [3.25, 1]],
  baiao: [[0, 0], [.75, 2], [2, 0], [2.75, 2]],
  latin: [[0, 0], [1.5, 2], [2.5, 0], [3.5, 2]],
  funk: [[0, 0], [.75, 0], [1.5, 4], [2, 2], [3.5, 1]],
  pulse: [[0, 0], [.5, 0], [1, 0], [1.5, 4], [2, 0], [2.5, 0], [3, 2], [3.5, 2]],
  country: [[0, 0], [2, 2]],
  guarania: [[0, 0], [2, 2]],
  rock: [[0, 0], [1, 0], [1.5, 0], [2, 0], [3, 2], [3.5, 2]],
};

function rhythm(drums, pattern, t, beats, strength, fill, ending) {
  const hit = (m, positions, vel) => {
    for (const p of positions) if (p < beats && (!ending || !p))
      drums.note(t + p, Math.min(.16, beats - p), m, vel + strength - (p % 1 ? 9 : 0));
  };
  if (ending) { hit(36, [0], 75); hit(49, [0], 45); return; }
  switch (pattern) {
    case 'guarania':
      hit(36, [0, 2.5], 74); hit(38, [1.5], 73); hit(42, [0, .5, 1, 1.5, 2, 2.5], 50); break;
    case 'pagode': case 'samba': case 'axe':
      hit(43, [0, 2], 54); hit(41, [1, 3], 86); hit(64, [.5, 1.25, 2, 2.75, 3.5], 59);
      hit(54, [0, .5, 1, 1.5, 2, 2.5, 3, 3.5], 48); hit(37, [.75, 1.75, 2.5, 3.25], 56); break;
    case 'baiao':
      hit(36, [0, .75, 2, 2.75], 80); hit(37, [1, 3], 76);
      hit(80, [0, .5, 1, 1.5, 2, 2.5, 3, 3.5], 48); hit(81, [1.75, 3.75], 47); break;
    case 'ska': case 'reggae':
      hit(36, [2], 86); hit(37, [2, 3.5], 76); hit(42, [.5, 1, 1.5, 2, 2.5, 3, 3.5], 50); break;
    case 'latin':
      hit(36, [0, 2], 79); hit(38, [.75, 1.5, 2.75, 3.5], 67); hit(70, [0, .5, 1, 1.5, 2, 2.5, 3, 3.5], 50); break;
    case 'swing':
      hit(51, [0, 1, 1 + 2/3, 2, 3, 3 + 2/3], 60); hit(44, [1, 3], 61); hit(36, [0, 2], 46); break;
    default:
      hit(36, pattern === 'rock' ? [0, 1.5, 2, 2.5] : [0, 2, 2.5], 76);
      hit(['sway', 'soul', 'pick'].includes(pattern) ? 37 : 38, [1, 3], 72);
      hit(42, [0, .5, 1, 1.5, 2, 2.5, 3, 3.5], 49);
  }
  if (fill) {
    hit(47, [beats - .75], 62);
    hit(45, [beats - .5], 68);
    hit(43, [beats - .25], 73);
  }
}

function writeStudy(entry) {
  const plan = plans.get(entry.id);
  if (!plan) throw Error('Missing part plan for ' + entry.id);
  const { pattern, program, bassBar, drumBar, layer } = plan;
  const { segs, length, errors } = KH.expandChart(entry);
  if (errors.length) throw Error(entry.id + ' ' + errors.join(', '));
  const meter = entry.meter || 4;
  const conductor = track('Keys Hero - ' + entry.title + ' (estudo)');
  const micros = Math.round(60_000_000 / entry.bpm);
  conductor.meta(0, 0x51, [micros >> 16, ...int16(micros)]);
  conductor.meta(0, 0x58, [meter, 2, 24, 8]);
  const guitar = (program >= 24 && program < 32) || program === 105;
  const main = track('Harmonia', 0, program, 54, 108);
  const low = track('Baixo', 1, acoustic.has(pattern) ? 32 : 33, 64, 88);
  const answer = track('Apoio', 2, layer, 82, 76);
  const drums = track('Ritmo', 9, 0, 64, 82);
  let previous = null;
  for (const [index, s] of segs.entries()) {
    const c = KH.parseChord(s.sym);
    const bar = Math.floor((s.t + 1e-6) / meter);
    const start = bar * meter, end = s.t + s.beats;
    const last = index === segs.length - 1;
    const finalBar = start + meter >= length - 1e-6;
    const chorus = /^(R|S|B|D)/.test(s.section);
    const changed = s.section !== segs[index - 1]?.section;
    const lift = (chorus ? 9 : 0) + (bar >= drumBar ? 5 : 0) - (s.section === 'I' ? 6 : 0);
    const vel = 77 + lift;
    if (changed) conductor.meta(s.t, 6, Buffer.from(s.section));
    const bass = c.bass ?? c.root;
    const root = pitch(bass, 30);
    const fifth = pitch(c.root + c.fifth, 31);
    const thumb = pitch(bass, guitar ? 40 : 36);
    const notes = KH.voice(KH.chordPcs(c, 4), previous, guitar ? 53 : 55, guitar ? 73 : 76);
    previous = notes;
    const next = KH.parseChord(segs[index + 1]?.sym || s.sym);
    const approach = pitch((next.bass ?? next.root) - 1, 31);
    const line = [root, pitch(c.root + (c.third ?? 0), 34), fifth, approach, root + 12];
    const inside = t => t >= s.t - 1e-6 && t < end - 1e-6;
    const strike = (dest, t, duration, keys, velocity, spread = 0) => {
      for (const [j, m] of keys.entries()) {
        const on = t + spread * j;
        dest.note(on, Math.min(duration, end - on), m, velocity - 2 * j);
      }
    };
    if (last) {
      strike(main, s.t, s.beats, [thumb, ...notes], vel - 7, guitar ? .05 : .018);
    } else if (pattern === 'pick' || pattern === 'broken' || (pattern === 'guarania' && bar < drumBar)) {
      // Alternating thumb, inner strings, top note and a descending answer.
      // Ring the open notes of the add9 voicing across each three-beat bar.
      const keys = [thumb, notes[0], notes[1], notes.at(-1), notes.at(-2), pitch(c.root + c.fifth, 43)];
      const order = pattern === 'guarania' ? (bar % 2 ? [5, 1, 3, 2, 4, 1] : [0, 1, 2, 3, 4, 2])
        : pattern === 'pick' ? (bar % 2 ? [0, 2, 1, 3, 5, 1, 2, 1] : [0, 1, 2, 3, 5, 3, 2, 1])
        : [0, 1, 2, 3, 2, 1, 3, 2];
      for (let j = 0; j * .5 < s.beats - 1e-6; j++) {
        const on = s.t + j * .5;
        main.note(on, Math.min(end - on, j === 0 ? 2.2 : 1.1),
          keys[order[j % order.length]], vel + (j === 0 ? 5 : j % 2 ? -12 : -6));
      }
    } else {
      const positions = pattern === 'guarania' ? [0, 1, 1.5, 2.5] : strokes[pattern];
      const hits = positions.map(p => start + p).filter(inside);
      if (!hits.length || (hits[0] > s.t + .6 && pattern !== 'swing')) hits.unshift(s.t);
      const clipped = ['reggae', 'ska', 'funk', 'pagode', 'samba', 'axe'].includes(pattern);
      if (bar < bassBar && !clipped) main.note(s.t, Math.min(s.beats, 1.5), thumb, vel - 7);
      for (const [j, t] of hits.entries()) {
        const off = (t - start) % 1 > .01;
        const block = (pattern === 'rock' && !off) ? [pitch(c.root, 42), pitch(c.root, 42) + c.fifth] :
          (pattern === 'pulse' && !chorus) ? [notes[(bar + j) % notes.length]] :
          off && guitar ? notes.slice(-2).reverse() : notes;
        const duration = Math.min((hits[j + 1] ?? end) - t, clipped ? .2 : pattern === 'hymn' ? 1.93 : .76);
        strike(main, t, duration * .94, block, vel - (off ? 8 : 0), guitar ? .016 : .004);
      }
    }
    if (bar >= bassBar) {
      const base = bassLines[pattern] || (chorus ? [[0, 0], [1.5, 2], [2, 0], [3.5, 2]] : [[0, 0], [2, 2]]);
      const hits = last ? [] : base.map(([p, k]) => [start + p, k]).filter(([t]) => inside(t));
      if (!hits.length || hits[0][0] > s.t + .05) hits.unshift([s.t, 0]);
      for (const [j, [t, key]] of hits.entries()) {
        const until = hits[j + 1]?.[0] ?? end;
        low.note(t, (until - t) * .88, line[key], vel + (key ? -6 : 0));
      }
    }
    if (bar >= bassBar && (chorus || bar % 8 > 5 || last || (pattern === 'guarania' && bar >= drumBar))) {
      const sustained = layer === 48 || layer === 49 || layer === 52 || layer === 89;
      const at = sustained || last ? s.t : s.t + Math.min(s.beats / 2, 1.5);
      strike(answer, at, sustained || last ? s.beats * .96 : .48, notes.slice(-2), vel - (sustained ? 29 : 18), .018);
    }
    if (bar >= drumBar && Math.abs(s.t - start) < 1e-6)
      rhythm(drums, pattern, start, meter, lift, bar % 8 === 7, finalBar);
  }
  const tracks = [conductor, main, low, answer, drums].map(t => t.serialize(length)).filter(Boolean);
  return Buffer.concat([chunk('MThd', [0, 1, ...int16(tracks.length), ...int16(ppq)]), ...tracks]);
}

function exportStudies(ids, dest) {
  fs.mkdirSync(dest, { recursive: true });
  const lib = new Map(KH.LIBRARY.map(e => [e.id, e]));
  const records = {};
  for (const id of ids) {
    const entry = lib.get(id);
    if (!entry) throw Error('Unknown song ' + id);
    const bytes = writeStudy(entry);
    const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
    fs.writeFileSync(path.join(dest, id + '.mid'), bytes);
    records[id] = { title: entry.title, artist: entry.artist, source: 'Keys Hero', study: true, sha256 };
  }
  fs.writeFileSync(path.join(dest, 'manifest.json'), JSON.stringify(records, null, 2) + '\n');
}
module.exports = { writeStudy, exportStudies };
if (require.main === module) {
  const [selection, dest] = process.argv.slice(2);
  if (!dest) throw Error('Usage: node tools/write-study-midi.js <selection.json> <output-directory>');
  const data = JSON.parse(fs.readFileSync(selection, 'utf8'));
  exportStudies(Array.isArray(data) ? data : Object.keys(data), dest);
}
