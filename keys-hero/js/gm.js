// Small offline General MIDI player for the prepacked FluidR3Mono bank.
// Ogg/Vorbis samples are sliced from the untouched SF3 binary and decoded on demand.
(function () {
  const KH = (window.KH = window.KH || {});
  const DATA = KH.GM_DATA;
  const contexts = new WeakMap();
  const BASE_LEVEL = 0.105; // Leave headroom for the live piano.
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const tcSeconds = (tc) => Math.max(0.001, Math.pow(2, clamp(tc, -12000, 8000) / 1200));
  const centibelGain = (cb) => Math.pow(10, -clamp(cb, 0, 1440) / 200);

  function contextState(ctx) {
    let state = contexts.get(ctx);
    if (!state) {
      state = { bank: null, buffers: new Map(), pending: new Map() };
      contexts.set(ctx, state);
    }
    return state;
  }

  function bankBytes(state) {
    if (state.bank) return state.bank;
    const encoded = DATA && DATA.bank;
    if (!encoded) throw new Error('GM sound bank data is missing');
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    state.bank = bytes;
    return bytes;
  }

  // Chromium sometimes discards the shortest Vorbis files as encoder delay.
  // These eight zones in FluidR3Mono are periodic oscillator waveforms. Rebuild
  // their short cycles locally so a silent layer never mutes the whole preset.
  function oscillator(ctx, meta) {
    const length = meta.le - meta.ls;
    if (length <= 0 || length > 100 || !/^(?:Smooth Saw|Sawtooth Wave|Square Wave|Sine Wave|saw-880)/i.test(meta.n)) return null;
    const buffer = ctx.createBuffer(1, meta.le + length, meta.r);
    const data = buffer.getChannelData(0);
    const square = /^Square/.test(meta.n);
    const sine = /^Sine/.test(meta.n);
    const cycles = /A5$/.test(meta.n) ? 2 : 1;
    const harmonics = Math.floor(length / (cycles * (/^Smooth/.test(meta.n) ? 5 : 2)));
    for (let i = 0; i < data.length; i++) {
      const phase = (i - meta.ls) * cycles * 2 * Math.PI / length;
      let v = 0;
      for (let h = 1; h <= (sine ? 1 : harmonics); h += square ? 2 : 1) v += Math.sin(h * phase) / h;
      data[i] = v * (sine ? .72 : square ? .71 : .42);
    }
    return buffer;
  }

  function decodeSample(ctx, state, sampleId) {
    if (state.buffers.has(sampleId)) return Promise.resolve(state.buffers.get(sampleId));
    if (state.pending.has(sampleId)) return state.pending.get(sampleId);
    const meta = DATA.sampleMeta[sampleId];
    if (!meta) return Promise.reject(new Error(`Missing GM sample ${sampleId}`));
    let sampleBytes;
    try {
      const bank = bankBytes(state);
      sampleBytes = bank.slice(meta.o, meta.o + meta.l);
      if (sampleBytes.length !== meta.l || String.fromCharCode(...sampleBytes.subarray(0, 4)) !== 'OggS') {
        throw new Error(`Invalid Ogg sample ${sampleId}`);
      }
    } catch (error) {
      return Promise.reject(error);
    }
    const promise = ctx.decodeAudioData(sampleBytes.buffer).catch(error => {
      const cycle = oscillator(ctx, meta);
      if (!cycle) throw error;
      return cycle;
    }).then((buffer) => {
      state.pending.delete(sampleId);
      state.buffers.set(sampleId, buffer);
      return buffer;
    }, (error) => {
      state.pending.delete(sampleId);
      throw error;
    });
    state.pending.set(sampleId, promise);
    return promise;
  }

  function presetKey(event) {
    const bank = event.channel === 9 ? 128 : 0;
    const key = `${bank}:${event.program ?? 0}`;
    return DATA.presets[key] ? key : `${bank}:0`;
  }

  // Yamaha PLG100-XG drum map (manual p. 18). Its keys below 35 differ
  // from the GS layout in FluidR3. A soft kick on 33 would click otherwise.
  // Tap and swirl have dedicated samples in the brush kit. Keep the original
  // MIDI key in the score and make this substitution only for the sampler.
  const xgDrums = [86, 87, 27, 28, 29, 30, 39, 32, 33, 34, 33, 34, 38, 40, 39, 40, 38, 85, 38, 31, 35, 37];
  function instrument(event) {
    if (event.channel !== 9) return event;
    if (event.m > 87 && Number.isInteger(event.drumKey) && event.drumKey >= 35 && event.drumKey <= 87) {
      return { ...event, m: event.drumKey };
    }
    if (event.m >= 35 || event.m < 13) return event;
    // The bank has no conflicting GS sounds for the two low brush keys.
    const brush = event.m === 25 || event.m === 26;
    if (!brush && !event.xgDrums) return event;
    const kit = brush || event.m === 27 || event.m === 28 ? 40 : event.program;
    return { ...event, program: kit, m: xgDrums[event.m - 13] };
  }

  function matchingZones(event) {
    if (!DATA || !Number.isInteger(event.m)) return [];
    const zones = DATA.presets[presetKey(event)] || [];
    const velocity = clamp(Math.round(event.vel ?? 100), 1, 127);
    const exact = zones.filter(z => event.m >= z[0] && event.m <= z[1] && velocity >= z[2] && velocity <= z[3]);
    if (exact.length) return exact;
    if (event.channel === 9) {
      // Special kits can omit common keys, e.g. the orchestral kit.
      return DATA.presets['128:0'].filter(z => event.m >= z[0] && event.m <= z[1] && velocity >= z[2] && velocity <= z[3]);
    }
    // Some pitched instruments have a narrower key range than the SMF.
    // Pitch the closest sample in the same preset to the requested note.
    const active = zones.filter(z => velocity >= z[2] && velocity <= z[3]);
    const distance = z => Math.max(z[0] - event.m, event.m - z[1], 0);
    const nearest = Math.min(...active.map(distance));
    return active.filter(z => distance(z) === nearest);
  }

  function prepare(ctx, events) {
    if (!ctx || !DATA || !Array.isArray(events)) return Promise.resolve(false);
    const state = contextState(ctx);
    const ids = new Set();
    for (const event of events) for (const zone of matchingZones(instrument(event))) ids.add(zone[4]);
    if (!ids.size) return Promise.resolve(false);
    return Promise.all([...ids].map((id) => decodeSample(ctx, state, id).then(() => true, () => false)))
      .then((results) => results.every(Boolean));
  }

  function envelope(gain, peak, zone, pitch, start, releaseAt, releaseS) {
    const delay = tcSeconds(zone[15]);
    const attack = tcSeconds(zone[16]);
    const hold = tcSeconds(zone[17] + (60 - pitch) * zone[32]);
    const sustainCb = clamp(zone[19], 0, 1000);
    const decay = tcSeconds(zone[18] + (60 - pitch) * zone[33]) * sustainCb / 1000;
    const sustain = peak * centibelGain(sustainCb);
    const attackAt = start + delay + attack;
    const decayAt = attackAt + hold + decay;
    const floor = Math.min(.00001, peak * .001);
    const held = Math.max(floor, sustain);
    gain.gain.setValueAtTime(floor, start);
    if (start + delay < releaseAt) gain.gain.setValueAtTime(floor, start + delay);
    if (attackAt < releaseAt) gain.gain.linearRampToValueAtTime(peak, attackAt);
    if (attackAt + hold < releaseAt) gain.gain.setValueAtTime(peak, attackAt + hold);
    if (decayAt < releaseAt) gain.gain.exponentialRampToValueAtTime(held, decayAt);

    let atRelease = held;
    if (releaseAt <= start + delay) atRelease = floor;
    else if (releaseAt <= attackAt) {
      atRelease = Math.max(floor, peak * (releaseAt - start - delay) / attack);
      gain.gain.linearRampToValueAtTime(atRelease, releaseAt);
    } else if (releaseAt <= attackAt + hold) atRelease = peak;
    else if (releaseAt <= decayAt) {
      const p = (releaseAt - attackAt - hold) / decay;
      atRelease = peak * Math.pow(held / peak, p);
      gain.gain.exponentialRampToValueAtTime(atRelease, releaseAt);
    }
    const end = releaseAt + releaseS;
    gain.gain.setValueAtTime(atRelease, releaseAt);
    gain.gain.exponentialRampToValueAtTime(floor, end);
    return end;
  }

  function play(ctx, dest, event, when, durS) {
    if (!ctx || !dest || !DATA || !event) return false;
    event = instrument(event);
    const zones = matchingZones(event);
    if (!zones.length) return false;
    const state = contexts.get(ctx);
    if (!state) return false;
    const prepared = zones.map((z) => ({ z, buffer: state.buffers.get(z[4]) }));
    if (prepared.some((x) => !x.buffer)) return false;

    const start = Math.max(ctx.currentTime, Number.isFinite(when) ? when : ctx.currentTime);
    const velocity = clamp(Math.round(event.vel ?? 100), 1, 127);
    const playDuration = Math.max(0.025, Number.isFinite(durS) ? durS : 0.5);
    const releaseAt = start + playDuration;
    try {
      for (const { z, buffer } of prepared) {
        const src = ctx.createBufferSource();
        const amp = ctx.createGain();
        src.buffer = buffer;
        const sampleRate = z[12] || DATA.sampleMeta[z[4]].r || buffer.sampleRate;
        const pitch = z[30] >= 0 ? z[30] : event.m;
        const noteVelocity = z[31] >= 0 ? z[31] : velocity;
        const velocityGain = Math.pow(noteVelocity / 127, 1.45);
        const tuneCents = (pitch - z[5]) * z[9] + z[6] * 100 + z[7] + z[8];
        const control = event.midiControl;
        const automation = Array.isArray(event.midiAutomation) ? event.midiAutomation : [];
        const sourceDuration = Number(event.midiSeconds);
        // midiOffset is source-time seconds skipped at a seek; durS then scales
        // the remaining source-time automation for tempo/speed changes.
        const controlOffset = clamp(Number(event.midiOffset) || 0, 0, Number.isFinite(sourceDuration) ? sourceDuration : 0);
        const remainingSource = Number.isFinite(sourceDuration) ? Math.max(0.001, sourceDuration - controlOffset) : 0;
        const controlScale = remainingSource > 0 ? Math.max(0.001, playDuration / remainingSource) : 1;
        let controlState = control ? { ...control } : { volume: 1, pan: 0, bend: 0 };
        for (const change of automation) if (change.t <= controlOffset) controlState = change;
        const baseRate = Math.pow(2, tuneCents / 1200);
        src.playbackRate.value = baseRate * Math.pow(2, (controlState.bend || 0) / 12);

        const startOffset = z[22] + z[26] * 32768;
        const endOffset = z[23] + z[27] * 32768;
        const offset = clamp(startOffset / sampleRate, 0, Math.max(0, buffer.duration - 0.001));
        let loopStart = (DATA.sampleMeta[z[4]].ls + z[24] + z[28] * 32768) / sampleRate;
        let loopEnd = (DATA.sampleMeta[z[4]].le + z[25] + z[29] * 32768) / sampleRate;
        loopStart = clamp(loopStart, 0, buffer.duration);
        loopEnd = clamp(loopEnd, 0, buffer.duration);
        const loopMode = z[11] & 3;
        if ((loopMode === 1 || loopMode === 3) && loopEnd - loopStart >= 8 / sampleRate) {
          src.loop = true;
          src.loopStart = loopStart;
          src.loopEnd = loopEnd;
        }

        // The SoundFont was balanced for the EMU attenuation response used
        // by FluidSynth. Envelope sustain still uses unscaled centibels.
        const attenuation = centibelGain(z[10] * .4);
        const peak = BASE_LEVEL * velocityGain * attenuation;
        const releaseS = tcSeconds(z[20]);
        const stopAt = envelope(amp, peak, z, pitch, start, releaseAt, releaseS);
        const hasControl = !!control;
        const pan = clamp(z[21], -500, 500) / 500 + (controlState.pan || 0);
        const ctrlGain = hasControl ? ctx.createGain() : null;
        if (ctrlGain) {
          ctrlGain.gain.setValueAtTime(clamp(controlState.volume ?? 1, 0, 1), start);
          for (const change of automation) {
            if (change.t <= controlOffset) continue;
            const at = start + (change.t - controlOffset) * controlScale;
            if (at < releaseAt) ctrlGain.gain.setValueAtTime(clamp(change.volume, 0, 1), at);
          }
        }
        for (const change of automation) {
          if (change.t <= controlOffset || change.t >= (sourceDuration || Infinity)) continue;
          const at = start + (change.t - controlOffset) * controlScale;
          if (at >= releaseAt) continue;
          src.playbackRate.setValueAtTime(baseRate * Math.pow(2, (change.bend || 0) / 12), at);
        }
        if ((pan || hasControl) && ctx.createStereoPanner) {
          const panner = ctx.createStereoPanner();
          panner.pan.setValueAtTime(clamp(pan, -1, 1), start);
          for (const change of automation) {
            if (change.t <= controlOffset) continue;
            const at = start + (change.t - controlOffset) * controlScale;
            if (at < releaseAt) panner.pan.setValueAtTime(clamp(z[21] / 500 + change.pan, -1, 1), at);
          }
          if (ctrlGain) src.connect(amp).connect(ctrlGain).connect(panner).connect(dest);
          else src.connect(amp).connect(panner).connect(dest);
        } else if (ctrlGain) src.connect(amp).connect(ctrlGain).connect(dest);
        else src.connect(amp).connect(dest);

        if (src.loop && loopMode === 3 && !ctx.startRendering) {
          const loopDelay = Math.max(0, (releaseAt - ctx.currentTime) * 1000);
          setTimeout(() => { try { src.loop = false; } catch (_) {} }, loopDelay);
        }
        // A looping sample can outlive the encoded buffer by design. Only cap
        // one-shot samples at their decoded end; otherwise held instruments
        // (notably piano) would be cut off after a single sample traversal.
        const playableEnd = src.loop
          ? stopAt
          : Math.min(stopAt, start + Math.max(0, buffer.duration - offset - endOffset / sampleRate) / src.playbackRate.value);
        src.start(start, offset);
        src.stop(Math.max(start + 0.01, playableEnd + 0.025));
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  KH.GM = { prepare, play };
})();
