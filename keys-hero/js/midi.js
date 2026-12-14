// Dependency-free Standard MIDI File reader. Notes and map timestamps use
// quarter-note beats, so tempo changes do not alter their positions. Notes
// with channel controls also carry note-relative audio automation in seconds.
(function () {
  const KH = (window.KH = window.KH || {});
  const MAX_BYTES = 4 * 1024 * 1024;
  const MAX_TRACKS = 256;
  const MAX_EVENTS = 500_000;
  const MAX_NOTES = 65_000;
  // A single controller message may affect many simultaneous notes.
  const MAX_AUTOMATION_STEPS = 600_000;
  const MAX_TICK = 1e12;

  function fail(message) { throw new Error('MIDI: ' + message); }
  function asBytes(input) {
    if (input instanceof Uint8Array) return input;
    if (input instanceof ArrayBuffer) return new Uint8Array(input);
    if (ArrayBuffer.isView(input) && input.buffer instanceof ArrayBuffer) {
      return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    }
    fail('expected Uint8Array or ArrayBuffer');
  }
  function u32(b, p) {
    if (p + 4 > b.length) fail('truncated chunk header');
    return b[p] * 0x1000000 + (b[p + 1] << 16) + (b[p + 2] << 8) + b[p + 3];
  }
  function text(b, start, end) {
    try {
      if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(b.subarray(start, end));
    } catch (_) { /* fall back to byte text */ }
    let out = '';
    for (let i = start; i < end; i++) out += String.fromCharCode(b[i]);
    return out;
  }

  KH.Midi = KH.Midi || {};
  KH.Midi.read = function (input) {
    const b = asBytes(input);
    if (b.length < 14 || b.length > MAX_BYTES) fail('file size is invalid');
    if (String.fromCharCode(...b.subarray(0, 4)) !== 'MThd') fail('missing MThd header');
    const headerLength = u32(b, 4);
    if (headerLength < 6 || 8 + headerLength > b.length) fail('invalid header length');
    const format = (b[8] << 8) | b[9];
    const declaredTracks = (b[10] << 8) | b[11];
    const division = (b[12] << 8) | b[13];
    if (format !== 0 && format !== 1) fail('only SMF format 0 and 1 are supported');
    if (!declaredTracks || declaredTracks > MAX_TRACKS) fail('track count is invalid');
    if (division & 0x8000) fail('SMPTE time division is not supported');
    const ppq = division;
    if (!ppq) fail('ticks per quarter note is zero');

    const tracks = [];
    const rawTempos = [];
    const rawMeters = [];
    const rawControls = [];
    const drumMaps = [];
    const programs = Array.from({ length: 16 }, () => []);
    let globalOrder = 0;
    let eventCount = 0;
    let noteCount = 0;
    let maxTick = 0;
    let filePos = 8 + headerLength;

    function readVar(trackEnd, state) {
      let value = 0;
      for (let n = 0; n < 4; n++) {
        if (state.p >= trackEnd) fail('truncated variable-length value');
        const x = b[state.p++];
        value = value * 128 + (x & 0x7f);
        if (!(x & 0x80)) return value;
      }
      fail('variable-length value exceeds four bytes');
    }

    while (tracks.length < declaredTracks) {
      if (filePos + 8 > b.length) fail('missing track chunk');
      const id = String.fromCharCode(b[filePos], b[filePos + 1], b[filePos + 2], b[filePos + 3]);
      const chunkLength = u32(b, filePos + 4);
      const start = filePos + 8;
      const end = start + chunkLength;
      if (!Number.isSafeInteger(end) || end > b.length) fail('truncated chunk data');
      filePos = end;
      if (id !== 'MTrk') continue;
      if (chunkLength > MAX_BYTES) fail('track is too large');

      const trackIndex = tracks.length;
      const track = { name: '', index: trackIndex, notes: [] };
      tracks.push(track);
      const state = { p: start };
      let tick = 0;
      let running = 0;
      let eventOrder = 0;
      const pedal = new Uint8Array(16);
      const held = new Map();
      const deferred = Array.from({ length: 16 }, () => []);
      const keyOf = (channel, m) => channel * 128 + m;
      const removeNote = (list, note) => {
        const at = list.indexOf(note);
        if (at >= 0) list.splice(at, 1);
      };
      const finishNote = (note, at) => {
        note.dur = Math.max(0, (at - note._start) / ppq);
        note._endTick = at;
        note._endOrder = eventOrder;
        delete note._start;
        if (note.dur > 0) track.notes.push(note);
      };
      const closeKey = (channel, m, at) => {
        const key = keyOf(channel, m);
        const list = held.get(key);
        if (list) {
          for (const note of list) finishNote(note, at);
          held.delete(key);
        }
        const waiting = deferred[channel];
        for (let i = waiting.length - 1; i >= 0; i--) {
          if (waiting[i].m === m) {
            finishNote(waiting[i], at);
            waiting.splice(i, 1);
          }
        }
      };
      const releaseSustain = (channel, at) => {
        for (const note of deferred[channel]) finishNote(note, at);
        deferred[channel].length = 0;
      };
      const startNote = (channel, m, vel, at) => {
        closeKey(channel, m, at); // a reattack ends the prior same-pitch voice
        const note = { t: at / ppq, m, vel, channel, program: 0, _start: at,
          _startTick: at, _startOrder: eventOrder };
        const key = keyOf(channel, m);
        if (!held.has(key)) held.set(key, []);
        held.get(key).push(note);
        noteCount++;
        if (noteCount > MAX_NOTES) fail('too many notes');
      };
      const noteOff = (channel, m, at) => {
        const key = keyOf(channel, m);
        const list = held.get(key);
        if (!list || !list.length) return;
        const note = list.shift();
        if (!list.length) held.delete(key);
        if (pedal[channel]) deferred[channel].push(note);
        else finishNote(note, at);
      };

      while (state.p < end) {
        if (++eventCount > MAX_EVENTS) fail('too many events');
        tick += readVar(end, state);
        if (!Number.isSafeInteger(tick) || tick > MAX_TICK) fail('event time is too large');
        if (tick > maxTick) maxTick = tick;
        if (state.p >= end) fail('missing event after delta time');
        let status = b[state.p++];
        eventOrder = globalOrder++;
        let firstData = null;
        if (status < 0x80) {
          if (!running) fail('data byte without running status');
          firstData = status;
          status = running;
        }

        if (status === 0xff) {
          running = 0;
          if (state.p >= end) fail('truncated meta event');
          const type = b[state.p++];
          const length = readVar(end, state);
          const metaEnd = state.p + length;
          if (metaEnd > end) fail('truncated meta data');
          if (type === 0x03 && !track.name) track.name = text(b, state.p, Math.min(metaEnd, state.p + 256));
          else if (type === 0x51 && length === 3) {
            const micros = b[state.p] * 65536 + b[state.p + 1] * 256 + b[state.p + 2];
            if (micros > 0) rawTempos.push({ t: tick / ppq, bpm: 60_000_000 / micros, _order: eventOrder });
          } else if (type === 0x58 && length >= 2) {
            const numerator = b[state.p];
            const exponent = b[state.p + 1];
            if (numerator > 0 && exponent <= 10) rawMeters.push({ t: tick / ppq, numerator, denominator: 2 ** exponent, _order: eventOrder });
          }
          // Lyrics and all other metadata are skipped without being retained.
          state.p = metaEnd;
          if (type === 0x2f) break;
          continue;
        }
        if (status === 0xf0 || status === 0xf7) {
          running = 0;
          const length = readVar(end, state);
          if (state.p + length > end) fail('truncated system-exclusive data');
          // Recognise Yamaha XG System On. Never send SysEx to a device.
          if (status === 0xf0 && length === 8 && b[state.p] === 0x43 && (b[state.p + 1] & 0xf0) === 0x10 &&
            b[state.p + 2] === 0x4c && !b[state.p + 3] && !b[state.p + 4] &&
            b[state.p + 5] === 0x7e && !b[state.p + 6] && b[state.p + 7] === 0xf7) {
            drumMaps.push({ tick, order: eventOrder, system: true });
          }
          state.p += length;
          continue;
        }
        if (status >= 0xf0) {
          running = 0;
          const n = status === 0xf2 ? 2 : (status === 0xf1 || status === 0xf3 ? 1 : 0);
          state.p += firstData == null ? n : Math.max(0, n - 1);
          if (state.p > end) fail('truncated system event');
          continue;
        }

        running = status;
        const kind = status & 0xf0;
        const channel = status & 0x0f;
        const dataCount = kind === 0xc0 || kind === 0xd0 ? 1 : 2;
        let d1 = firstData;
        if (d1 == null) {
          if (state.p >= end) fail('truncated channel event');
          d1 = b[state.p++];
        }
        let d2 = 0;
        if (dataCount === 2) {
          if (state.p >= end) fail('truncated channel event');
          d2 = b[state.p++];
        }
        if (d1 > 127 || d2 > 127) fail('invalid MIDI data byte');
        if (kind === 0x80 || kind === 0x90) {
          if (kind === 0x90 && d2 > 0) startNote(channel, d1, d2, tick);
          else noteOff(channel, d1, tick);
        } else if (kind === 0xb0) {
          if (channel === 9 && d1 === 0 && (d2 === 127 || d2 === 0)) {
            drumMaps.push({ tick, order: eventOrder, bank: d2 });
          }
          if (d1 === 64) {
            const down = d2 >= 64;
            if (pedal[channel] && !down) releaseSustain(channel, tick);
            pedal[channel] = down ? 1 : 0;
          }
          if (d1 === 7 || d1 === 10 || d1 === 11 || d1 === 6 || d1 === 38 || d1 === 100 || d1 === 101) {
            rawControls.push({ tick, order: eventOrder, channel, kind: 'cc', number: d1, value: d2 });
          }
        } else if (kind === 0xc0) {
          programs[channel].push({ tick, order: eventOrder, value: d1 });
        } else if (kind === 0xe0) {
          rawControls.push({ tick, order: eventOrder, channel, kind: 'bend', value: d1 | (d2 << 7) });
        }
      }
      // Unclosed notes are bounded by the track's final event time.
      for (const [key, list] of held) {
        for (const note of list) finishNote(note, tick);
        held.delete(key);
      }
      for (let ch = 0; ch < 16; ch++) releaseSustain(ch, tick);
      track.notes.sort((a, b) => a.t - b.t || a.channel - b.channel || a.m - b.m);
    }

    const collapseMap = (events, fallback, fields) => {
      events.sort((a, b) => a.t - b.t || a._order - b._order);
      const out = [fallback];
      for (const e of events) {
        const clean = { t: e.t };
        for (const field of fields) clean[field] = e[field];
        if (out[out.length - 1].t === clean.t) out[out.length - 1] = clean;
        else out.push(clean);
      }
      return out;
    };
    const tempos = collapseMap(rawTempos, { t: 0, bpm: 120 }, ['bpm']);
    const meters = collapseMap(rawMeters, { t: 0, numerator: 4, denominator: 4 }, ['numerator', 'denominator']);
    // Convert controller changes to note-relative seconds once. This keeps
    // the audio player independent of PPQ and preserves tempo changes.
    const tempoPoints = [{ t: 0, sec: 0, spb: 0.5 }];
    for (const tempo of tempos) {
      const prev = tempoPoints[tempoPoints.length - 1];
      if (tempo.t === 0) prev.spb = 60 / tempo.bpm;
      else if (tempo.t > prev.t) tempoPoints.push({ t: tempo.t, sec: prev.sec + (tempo.t - prev.t) * prev.spb, spb: 60 / tempo.bpm });
    }
    const secondsAt = (beat) => {
      let lo = 0, hi = tempoPoints.length - 1;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (tempoPoints[mid].t <= beat) lo = mid; else hi = mid - 1; }
      const p = tempoPoints[lo];
      return p.sec + (beat - p.t) * p.spb;
    };
    const byChannel = Array.from({ length: 16 }, () => []);
    for (const c of rawControls) byChannel[c.channel].push(c);
    for (const channelControls of byChannel) channelControls.sort((a, b) => a.tick - b.tick || a.order - b.order);
    const defaultControl = () => ({ volume: 100, expression: 127, pan: 64, bend: 0, bendValue: 8192, bendRange: 2, bendCents: 0, rpnMsb: 127, rpnLsb: 127 });
    function applyControl(s, c) {
      if (c.kind === 'bend') s.bendValue = c.value;
      else if (c.number === 7) s.volume = c.value;
      else if (c.number === 11) s.expression = c.value;
      else if (c.number === 10) s.pan = c.value;
      else if (c.number === 101) s.rpnMsb = c.value;
      else if (c.number === 100) s.rpnLsb = c.value;
      else if ((c.number === 6 || c.number === 38) && s.rpnMsb === 0 && s.rpnLsb === 0) {
        if (c.number === 6) s.bendRange = c.value;
        else s.bendCents = c.value;
      }
      s.bend = ((s.bendValue - 8192) / 8192) * (s.bendRange + s.bendCents / 100);
    }
    function controlView(s) {
      return { volume: (s.volume / 127) * (s.expression / 127), pan: (s.pan - 64) / (s.pan < 64 ? 64 : 63), bend: s.bend };
    }
    function afterOnset(changes, note) {
      let lo = 0, hi = changes.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1, c = changes[mid];
        if (c.tick < note._startTick || (c.tick === note._startTick && c.order <= note._startOrder)) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    }
    let steps = 0;
    const notesByChannel = Array.from({ length: 16 }, () => []);
    for (const track of tracks) for (const note of track.notes) notesByChannel[note.channel].push(note);
    if (drumMaps.length) {
      drumMaps.sort((a, b) => a.tick - b.tick || a.order - b.order);
      // Bank zero selects the default kit for the active system. It does
      // not cancel an XG System On in a separate setup track.
      let system = false;
      for (const change of drumMaps) {
        if (change.system) system = true;
        change.xg = system || change.bank === 127;
      }
      for (const n of notesByChannel[9]) {
        if (drumMaps[afterOnset(drumMaps, n) - 1]?.xg) n.xgDrums = true;
      }
    }
    for (let channel = 0; channel < 16; channel++) {
      // A format-1 file can set the instrument in a separate setup track.
      // Program changes, like controllers, apply to the entire MIDI channel.
      const patches = programs[channel];
      patches.sort((a, b) => a.tick - b.tick || a.order - b.order);
      if (patches.length) for (const note of notesByChannel[channel]) {
        const index = afterOnset(patches, note) - 1;
        if (index >= 0) note.program = patches[index].value;
      }
      const cs = byChannel[channel];
      if (!cs.length) continue;
      const snapshots = [];
      let state = defaultControl();
      for (const c of cs) { state = { ...state }; applyControl(state, c); snapshots.push(state); }
      for (const note of notesByChannel[channel]) {
        const lo = afterOnset(cs, note);
        const before = lo ? snapshots[lo - 1] : defaultControl();
        const initial = controlView(before);
        const t0 = secondsAt(note.t);
        const automation = [];
        let prior = initial;
        for (let j = lo; j < cs.length; j++) {
          const c = cs[j];
          if (c.tick > note._endTick || (c.tick === note._endTick && c.order >= note._endOrder)) break;
          if (++steps > MAX_AUTOMATION_STEPS) fail('too many controller changes');
          const next = controlView(snapshots[j]);
          if (next.volume !== prior.volume || next.pan !== prior.pan || next.bend !== prior.bend) {
            automation.push({ t: Math.max(0, secondsAt(c.tick / ppq) - t0), ...next });
            prior = next;
          }
        }
        // GM.play consumes this compact snapshot plus changes in source seconds.
        // Keep raw MIDI velocity separate so controller volume remains independent.
        note.midiControl = initial;
        note.midiAutomation = automation;
        note.midiSeconds = Math.max(0, secondsAt(note.t + note.dur) - t0);
      }
    }
    for (const track of tracks) for (const note of track.notes) {
      delete note._startTick; delete note._endTick; delete note._startOrder; delete note._endOrder;
    }
    let length = maxTick / ppq;
    for (const track of tracks) for (const note of track.notes) length = Math.max(length, note.t + note.dur);
    // Include trailing rests and metadata event times. Those are useful for a
    // chart whose final bars contain no sounding notes.
    for (const e of rawTempos) length = Math.max(length, e.t);
    for (const e of rawMeters) length = Math.max(length, e.t);
    return { ppq, format, tracks, tempos, meters, length };
  };
})();
