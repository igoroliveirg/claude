#!/usr/bin/env node
// Pack a SoundFont 3 bank as browser-readable Ogg/Vorbis samples and zone data.
// Usage: node tools/pack-gm.js input.sf3 [output.js]
// No npm dependencies are required.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const inputPath = process.argv[2];
if (!inputPath) {
  console.error('Usage: node tools/pack-gm.js input.sf3 [output.js]');
  process.exit(2);
}
const outputPath = process.argv[3] || path.join(__dirname, '..', 'js', 'gm-data.js');
const bytes = fs.readFileSync(inputPath);
const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
const u16 = (o) => bytes.readUInt16LE(o);
const i16 = (o) => bytes.readInt16LE(o);
const u32 = (o) => bytes.readUInt32LE(o);

function chunks(start, end) {
  const out = [];
  for (let p = start; p + 8 <= end;) {
    const id = bytes.toString('ascii', p, p + 4);
    const size = u32(p + 4);
    const data = p + 8;
    if (data + size > end) throw new Error(`Invalid ${id} chunk bounds`);
    out.push({ id, data, size });
    p = data + size + (size & 1);
  }
  return out;
}

if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'sfbk') {
  throw new Error('Expected a RIFF SoundFont bank (.sf2/.sf3)');
}
const rootChunks = chunks(12, bytes.length);
const list = (name) => {
  const c = rootChunks.find((x) => x.id === 'LIST' && bytes.toString('ascii', x.data, x.data + 4) === name);
  if (!c) throw new Error(`Missing LIST ${name}`);
  return chunks(c.data + 4, c.data + c.size);
};
const get = (items, id) => {
  const c = items.find((x) => x.id === id);
  if (!c) throw new Error(`Missing ${id} chunk`);
  return c;
};
const sdta = list('sdta');
const pdta = list('pdta');
const smpl = get(sdta, 'smpl');

function records(chunk, stride, read) {
  if (chunk.size % stride) throw new Error(`${chunk.id} size is not a multiple of ${stride}`);
  const out = [];
  for (let p = chunk.data; p < chunk.data + chunk.size; p += stride) out.push(read(p));
  return out;
}
const phdr = records(get(pdta, 'phdr'), 38, (o) => ({
  name: bytes.toString('utf8', o, o + 20).replace(/\0.*$/, ''),
  program: u16(o + 20), bank: u16(o + 22), bag: u16(o + 24),
}));
const pbag = records(get(pdta, 'pbag'), 4, (o) => ({ gen: u16(o), mod: u16(o + 2) }));
const pgen = records(get(pdta, 'pgen'), 4, (o) => ({ op: u16(o), raw: u16(o + 2), signed: i16(o + 2) }));
const inst = records(get(pdta, 'inst'), 22, (o) => ({
  name: bytes.toString('utf8', o, o + 20).replace(/\0.*$/, ''), bag: u16(o + 20),
}));
const ibag = records(get(pdta, 'ibag'), 4, (o) => ({ gen: u16(o), mod: u16(o + 2) }));
const igen = records(get(pdta, 'igen'), 4, (o) => ({ op: u16(o), raw: u16(o + 2), signed: i16(o + 2) }));
const shdr = records(get(pdta, 'shdr'), 46, (o) => ({
  name: bytes.toString('utf8', o, o + 20).replace(/\0.*$/, ''),
  start: u32(o + 20), end: u32(o + 24), loopStart: u32(o + 28), loopEnd: u32(o + 32),
  rate: u32(o + 36), root: bytes[o + 40], correction: bytes.readInt8(o + 41), type: u16(o + 44),
}));

// SoundFont generator opcodes whose values are scalar, plus packed key/velocity ranges.
const ranges = new Set([43, 44]);
const unsigned = new Set([41, 43, 44, 46, 47, 53, 54, 57, 58]);
function genMap(start, end, gens) {
  const m = new Map();
  for (let i = start; i < end; i++) {
    const g = gens[i];
    if (!g) continue;
    if (ranges.has(g.op)) m.set(g.op, [g.raw & 255, g.raw >>> 8]);
    else m.set(g.op, unsigned.has(g.op) ? g.raw : g.signed);
  }
  return m;
}
function bagZones(headers, bags, gens) {
  const all = [];
  for (let h = 0; h < headers.length - 1; h++) {
    const zones = [];
    for (let b = headers[h].bag; b < headers[h + 1].bag; b++) {
      zones.push(genMap(bags[b].gen, bags[b + 1].gen, gens));
    }
    all.push(zones);
  }
  return all;
}
const presetZones = bagZones(phdr, pbag, pgen);
const instrumentZones = bagZones(inst, ibag, igen);

const samples = [];
const sampleIds = new Map();
const sampleMeta = [];
for (let i = 0; i < shdr.length - 1; i++) {
  const h = shdr[i];
  if (h.end < h.start || h.end > smpl.size || h.end === h.start) throw new Error(`Invalid sample range: ${h.name}`);
  const ogg = bytes.subarray(smpl.data + h.start, smpl.data + h.end);
  if (ogg.toString('ascii', 0, 4) !== 'OggS') throw new Error(`Sample ${i} (${h.name}) is not an Ogg stream`);
  sampleIds.set(i, samples.length);
  samples.push({ n: h.name, o: smpl.data + h.start, l: h.end - h.start, r: h.rate, k: h.root,
    c: h.correction, ls: h.loopStart, le: h.loopEnd });
  sampleMeta.push(samples[samples.length - 1]);
}

const zonesByPreset = {};
for (let p = 0; p < phdr.length - 1; p++) {
  const header = phdr[p];
  const pz = presetZones[p];
  const pGlobal = pz[0]?.has(41) ? new Map() : (pz[0] || new Map());
  const dest = [];
  for (let z = pGlobal.size ? 1 : 0; z < pz.length; z++) {
    const pLocal = pz[z];
    if (!pLocal.has(41)) continue;
    const instIndex = pLocal.get(41);
    const instHdr = inst[instIndex];
    if (!instHdr || !instrumentZones[instIndex]) continue;
    const iz = instrumentZones[instIndex];
    const iGlobal = iz[0]?.has(53) ? new Map() : (iz[0] || new Map());
    for (let j = iGlobal.size ? 1 : 0; j < iz.length; j++) {
      const iLocal = iz[j];
      if (!iLocal.has(53)) continue;
      const sampleIndex = iLocal.get(53);
      const sid = sampleIds.get(sampleIndex);
      const sample = sampleMeta[sid];
      if (sid == null || !sample) continue;
      // Instrument global/local values are absolute (local overrides global).
      // Preset global/local values are relative and add to the instrument layer.
      const instrument = new Map([...iGlobal, ...iLocal]);
      const preset = new Map([...pGlobal, ...pLocal]);
      const value = (op, fallback = 0) => (instrument.has(op) ? instrument.get(op) : fallback) +
        (preset.has(op) ? preset.get(op) : 0);
      const range = (op) => {
        const a = instrument.get(op) || [0, 127];
        const b = preset.get(op) || [0, 127];
        return [Math.max(a[0], b[0]), Math.min(a[1], b[1])];
      };
      const kr = range(43), vr = range(44);
      const keyLo = Math.max(0, kr[0]), keyHi = Math.min(127, kr[1]);
      const velLo = Math.max(1, vr[0]), velHi = Math.min(127, vr[1]);
      if (keyLo > keyHi || velLo > velHi) continue;
      const tc = (op) => value(op, -12000);
      dest.push([
        keyLo, keyHi, velLo, velHi, sid,
        value(58, sample.k) === 255 ? sample.k : value(58, sample.k),
        value(51), value(52), sample.c, value(56, 100), value(48), value(54),
        sample.r, sample.ls, sample.le,
        // SF2 generators 33–38 are delay, attack, hold, decay, sustain
        // (centibels) and release. Generator 32 belongs to the mod envelope.
        tc(33), tc(34), tc(35), tc(36), value(37), tc(38), value(17),
        value(0), value(1), value(2), value(3), value(4), value(12), value(45), value(50), value(46, -1), value(47, -1),
        value(39), value(40),
      ]);
    }
  }
  if (dest.length) zonesByPreset[`${header.bank}:${header.program}`] = dest;
}

const data = {
  meta: {
    name: 'FluidR3Mono GM v2.312',
    source: 'https://github.com/musescore/MuseScore/tree/2.1/share/sound',
    sha256,
    license: 'MIT; retain FluidR3Mono_License.md attribution and notice',
    programs: Object.keys(zonesByPreset).length,
  },
  // Keep the SoundFont binary byte-for-byte intact, including its INFO chunks.
  bank: bytes.toString('base64'),
  sampleMeta,
  presets: zonesByPreset,
};
const source = `// Generated by tools/pack-gm.js. Do not hand-edit.\n` +
  `// FluidR3Mono GM v2.312; whole bank preserved byte-for-byte; SHA-256 ${sha256}\n` +
  `(window.KH = window.KH || {}).GM_DATA = ${JSON.stringify(data)};\n`;
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, source);
console.log(`Packed ${samples.length} Ogg samples and ${Object.keys(zonesByPreset).length} presets to ${outputPath}`);
