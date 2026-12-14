// Run with node --test tools/check-gm.js. Checks Web Audio scheduling without devices.
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
require('../js/gm-data.js');
require('../js/gm.js');

const scheduled = [];
class Param {
  constructor(value = 0) { this.value = value; }
  setValueAtTime(value, time) { assert(Number.isFinite(value)); scheduled.push([this, value, time]); }
  linearRampToValueAtTime(value, time) { assert(Number.isFinite(value)); scheduled.push([this, value, time]); }
  exponentialRampToValueAtTime(value, time) { assert(Number.isFinite(value)); scheduled.push([this, value, time]); }
}
class Node {
  constructor(type) { this.type = type; this.gain = new Param(1); this.pan = new Param(0); this.playbackRate = new Param(1); this.connections = []; }
  connect(node) { this.connections.push(node); return node; }
  start(when, offset) { this.started = { when, offset, rate: this.playbackRate.value, loop: this.loop }; }
  stop(when) { this.stopped = when; }
}
class Context {
  currentTime = 10;
  decoded = [];
  createBufferSource() { const n = new Node('source'); (this.sources ||= []).push(n); return n; }
  createGain() { return new Node('gain'); }
  createStereoPanner() { return new Node('panner'); }
  decodeAudioData(ab) {
    assert.equal(Buffer.from(new Uint8Array(ab).subarray(0, 4)).toString(), 'OggS');
    this.decoded.push(ab.byteLength);
    return Promise.resolve({ duration: 5, sampleRate: 44100 });
  }
}

test('prepares only used samples and schedules controller and bend automation', async () => {
  const ctx = new Context(), dest = new Node('destination');
  const event = { m: 69, program: 0, channel: 0, vel: 100,
    midiControl: { volume: .5, pan: -.25, bend: 2 }, midiSeconds: .8,
    midiAutomation: [{ t: .4, volume: 1, pan: .25, bend: 0 }] };
  assert.equal(KH.GM.play(ctx, dest, event, 10.25, .8), false, 'not ready until prepare');
  assert.equal(await KH.GM.prepare(ctx, [event]), true);
  assert.equal(ctx.decoded.length, 1);
  assert.equal(KH.GM.play(ctx, dest, event, 10.25, .8), true);
  assert(ctx.sources.length >= 1);
  assert(ctx.sources.every(s => s.started.when === 10.25));
  const zones = KH.GM_DATA.presets['0:0'].filter(z => event.m >= z[0] && event.m <= z[1] && event.vel >= z[2] && event.vel <= z[3]);
  for (let i = 0; i < ctx.sources.length; i++) {
    const source = ctx.sources[i], zone = zones[i];
    const pitch = zone[30] >= 0 ? zone[30] : event.m;
    const baseRate = Math.pow(2, (((pitch - zone[5]) * zone[9] + zone[6] * 100 + zone[7] + zone[8]) / 1200));
    assert(Math.abs(source.started.rate / baseRate - Math.pow(2, 2 / 12)) < 1e-6);
    const bendAt = scheduled.find(([p, v, t]) => p === source.playbackRate && Math.abs(t - 10.65) < 1e-6 && Math.abs(v - baseRate) < 1e-6);
    assert(bendAt, 'bend returns to center at the absolute scheduled time');
  }
  assert(scheduled.some(([, v, t]) => Math.abs(t - 10.25) < 1e-6 && Math.abs(v - .5) < 1e-6), 'initial channel expression is applied');
  assert(scheduled.some(([, v, t]) => Math.abs(t - 10.65) < 1e-6 && Math.abs(v - 1) < 1e-6), 'expression change is scheduled');
});

test('the same MIDI drum key uses the selected kit and falls back for an unknown kit', async () => {
  const ctx = new Context(), dest = new Node('destination');
  for (const program of [0, 40, 24, 16, 127]) {
    const event = { channel: 9, m: 38, vel: 100, program };
    assert.equal(await KH.GM.prepare(ctx, [event]), true);
    assert(KH.GM.play(ctx, dest, event, 10.25, .2));
  }
  assert.equal(ctx.decoded.length, 4, 'four different snares, then cached standard');
  assert.equal(ctx.sources.length, 5);
  assert.equal(ctx.sources[4].buffer, ctx.sources[0].buffer);
});

test('file-specific substitutes play through the selected kit without remapping other files', async () => {
  for (const [m, drumKey, program] of [[108, 40, 40], [92, 70, 0], [92, 38, 0]]) {
    const ctx = new Context(), dest = new Node('destination');
    const raw = { m, channel: 9, vel: 75, program };
    assert.equal(await KH.GM.prepare(ctx, [raw]), false);
    const mapped = { ...raw, drumKey };
    assert(await KH.GM.prepare(ctx, [mapped]));
    assert(KH.GM.play(ctx, dest, mapped, 2, .3));
    assert(KH.GM.play(ctx, dest, { ...raw, m: drumKey }, 2, .3));
    assert.equal(ctx.sources[0].buffer, ctx.sources[1].buffer);
    assert.equal(ctx.sources[0].started.rate, ctx.sources[1].started.rate);
    assert.equal(KH.GM.play(ctx, dest, raw, 2, .3), false);
    assert.equal(mapped.m, m);
  }
});

test('XG soft kick, soft snare and brush share the intended GM samples', async () => {
  const ctx = new Context(), dest = new Node('destination');
  for (const [key, kit, mapped] of [[33, 0, 35], [31, 0, 38], [26, 40, 40]]) {
    const event = { channel: 9, m: key, vel: 88, program: 0, xgDrums: true };
    const expected = { channel: 9, m: mapped, vel: 88, program: kit };
    assert(await KH.GM.prepare(ctx, [event]));
    assert(KH.GM.play(ctx, dest, event, 10.25, .2));
    assert(KH.GM.play(ctx, dest, expected, 10.25, .2));
    assert.equal(ctx.sources.at(-2).buffer, ctx.sources.at(-1).buffer);
    assert.equal(ctx.sources.at(-2).started.rate, ctx.sources.at(-1).started.rate);
    assert.equal(event.m, key);
  }
});

test('SoundFont uses the volume generators, keeping held flute notes audible', async () => {
  const ctx = new Context();
  const flute = { channel: 0, m: 64, vel: 100, program: 73 };
  const zone = KH.GM_DATA.presets['0:73'].find(z => z[0] <= 64 && z[1] >= 64 && z[2] <= 100 && z[3] >= 100);
  // FluidR3Mono E4 flute has a two-second decay and full sustain.
  assert.equal(zone[18], 1200);
  assert.equal(zone[19], 0);
  assert.equal(zone[20], -1382);
  assert(await KH.GM.prepare(ctx, [flute]));
  assert(KH.GM.play(ctx, new Node('destination'), flute, 11, 1));
  const gain = ctx.sources[0].connections[0].gain;
  const endValue = scheduled.find(([p, , t]) => p === gain && t === 12);
  assert(endValue && endValue[1] > .025, 'held note should not fade before key release');
});
