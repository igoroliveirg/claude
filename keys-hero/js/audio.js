// Small built-in synth, so the MPK Mini (which has no speaker) makes sound.
(function () {
  const KH = (window.KH = window.KH || {});

  const A = {
    ctx: null,
    master: null,
    voices: new Map(),
    roomSends: new WeakMap(),
    volume: 0.7,
    enabled: true,

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
      // small room reverb, fed by the piano
      this.verb = this.ctx.createConvolver();
      this.verb.buffer = this.impulse(1.8);
      this.verbIn = this.ctx.createGain();
      this.verbIn.gain.value = 0.22;
      this.verbIn.connect(this.verb).connect(this.master);
      this.loadPiano();
    },

    impulse(sec) {
      const ctx = this.ctx;
      const len = Math.floor(ctx.sampleRate * sec);
      const b = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
      }
      return b;
    },

    // Decode the embedded Salamander grand piano samples.
    piano: null,
    loadPiano() {
      const S = KH.PIANO_SAMPLES;
      if (!S || this.piano) return;
      this.piano = new Map();
      for (const [m, b64] of Object.entries(S)) {
        const bin = atob(b64);
        const buf = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
        this.ctx.decodeAudioData(buf.buffer).then((ab) => this.piano.set(+m, ab), () => {});
      }
    },
    pianoReady() {
      return this.piano && this.piano.size >= 15;
    },

    at(when) {
      return when == null ? this.ctx.currentTime : Math.max(this.ctx.currentTime, when);
    },

    routeRoom(gain, dest) {
      gain.connect(dest);
      if (dest === this.master) gain.connect(this.verbIn);
      else {
        const send = this.roomSends.get(dest);
        if (send) gain.connect(send);
      }
    },

    // One piano note (sample nearest in pitch, re-pitched). Returns a voice.
    pianoNote(m, vel, dest = this.master, when) {
      const ctx = this.ctx;
      let best = null;
      for (const k of this.piano.keys()) if (best == null || Math.abs(k - m) < Math.abs(best - m)) best = k;
      const src = ctx.createBufferSource();
      src.buffer = this.piano.get(best);
      src.playbackRate.value = Math.pow(2, (m - best) / 12);
      const g = ctx.createGain();
      const t = this.at(when);
      const v = Math.pow(vel / 127, 1.4);
      g.gain.setValueAtTime(0.9 * (0.15 + 0.85 * v), t);
      const tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 1800 + 9000 * v;
      src.connect(tone).connect(g);
      this.routeRoom(g, dest);
      src.start(t);
      return { g, oscs: [src], piano: true };
    },

    setVolume(v) {
      this.volume = v;
      if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
    },

    freq: (m) => 440 * Math.pow(2, (m - 69) / 12),

    noteOn(m, vel = 100) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;
      this.noteOff(m, true);
      if (this.pianoReady()) {
        this.voices.set(m, this.pianoNote(m, vel));
        return;
      }
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const f = this.freq(m);
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(Math.min(9000, 900 + vel * 40 + f * 2), t);
      lp.frequency.exponentialRampToValueAtTime(Math.max(500, f * 1.5), t + 1.5);
      const o1 = ctx.createOscillator();
      o1.type = 'triangle';
      o1.frequency.value = f;
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = f * 2;
      const o3 = ctx.createOscillator();
      o3.type = 'sawtooth';
      o3.frequency.value = f;
      o3.detune.value = 6;
      const g2 = ctx.createGain();
      g2.gain.value = 0.22;
      const g3 = ctx.createGain();
      g3.gain.value = 0.05;
      o1.connect(lp);
      o2.connect(g2).connect(lp);
      o3.connect(g3).connect(lp);
      lp.connect(g).connect(this.master);
      const peak = 0.2 * (0.35 + (0.65 * vel) / 127);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.006);
      g.gain.exponentialRampToValueAtTime(peak * 0.4, t + 0.5);
      g.gain.exponentialRampToValueAtTime(peak * 0.06, t + 5);
      [o1, o2, o3].forEach((o) => o.start(t));
      this.voices.set(m, { g, oscs: [o1, o2, o3] });
    },

    noteOff(m, fast) {
      const v = this.voices.get(m);
      if (!v || !this.ctx) return;
      const t = this.ctx.currentTime;
      const rel = fast ? 0.03 : v.piano ? 0.5 : 0.35;
      v.g.gain.cancelScheduledValues(t);
      v.g.gain.setValueAtTime(Math.max(0.0001, v.g.gain.value), t);
      v.g.gain.exponentialRampToValueAtTime(0.0001, t + rel);
      v.oscs.forEach((o) => o.stop(t + rel + 0.05));
      this.voices.delete(m);
    },

    // Play notes for demo purposes. arp = seconds between notes (0 = together).
    play(notes, dur = 1.2, arp = 0) {
      notes.forEach((m, i) => {
        setTimeout(() => {
          this.noteOn(m, 90);
          setTimeout(() => this.noteOff(m), dur * 1000);
        }, i * arp * 1000);
      });
    },

    click(accent, when, output = null) {
      this.init();
      if (!this.ctx) return;
      const t = this.at(when);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'square';
      o.frequency.value = accent ? 1760 : 1180;
      g.gain.setValueAtTime(accent ? 0.06 : 0.035, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      o.connect(g).connect(output || this.master);
      o.start(t);
      o.stop(t + 0.06);
    },

    // A transport owns a gain node, so leaving a song/preview can fade just
    // its voices without releasing the live keyboard or the next song.
    bus(midiGain = 1) {
      this.init();
      if (!this.ctx) return null;
      const output = this.ctx.createGain();
      output.connect(this.master);
      // Playback and the count-in have independent levels. The master volume
      // and the immediate stop still control the whole transport.
      const mix = this.ctx.createGain();
      mix.gain.value = midiGain;
      mix.connect(output);
      if (this.verb?.buffer) {
        const send = this.ctx.createGain();
        send.gain.value = 0.14;
        const room = this.ctx.createConvolver();
        room.buffer = this.verb.buffer;
        send.connect(room).connect(output);
        this.roomSends.set(output, send);
      }
      return {
        output, mix,
        stop: () => {
          output.gain.setTargetAtTime(0,this.ctx.currentTime,.012);
          setTimeout(() => output.disconnect(),80);
        },
      };
    },

    // Backing-band voices for songs. Independent one-shot voices, so they never
    // cut off the notes the player is holding.
    // kind: 'lead' (the melody the app sings), 'pad' (soft chords), 'bass'
    tone(m, dur = 0.5, kind = 'lead', vel = 90, output = null, when) {
      this.init();
      if (!this.ctx || !this.enabled) return;
      const ctx = this.ctx;
      const dest = output || this.master;
      const t = this.at(when);
      if ((kind === 'pad' || kind === 'keys' || kind === 'lead') && this.pianoReady()) {
        const v = this.pianoNote(m, kind === 'pad' ? 52 : vel, dest, t);
        const end = t + Math.max(0.1, dur);
        v.g.gain.setTargetAtTime(0.0001, end, 0.15);
        v.oscs[0].stop(end + 1);
        return;
      }
      const f = this.freq(m);
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      const oscs = [];
      const add = (type, mult, gain, detune = 0) => {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = f * mult;
        o.detune.value = detune;
        const og = ctx.createGain();
        og.gain.value = gain;
        o.connect(og).connect(lp);
        oscs.push(o);
      };
      let peak;
      let rel;
      if (kind === 'bass') {
        add('triangle', 1, 1);
        add('sine', 2, 0.12);
        lp.frequency.value = 700;
        peak = 0.32;
        rel = 0.12;
      } else if (kind === 'electric' || kind === 'pluck') {
        // A soft electric keyboard and short, picked strings. The attack
        // is brighter than the sustain and follows the chart's dynamics.
        const picked = kind === 'pluck';
        add('sine',1,1);
        add('triangle',2,picked ? .33 : .19);
        add('sine',picked ? 3 : 4,picked ? .13 : .09,4);
        lp.frequency.setValueAtTime(picked ? 5400 : 3500,t);
        lp.frequency.exponentialRampToValueAtTime(Math.max(650, f*1.3),t+(picked ? .09 : .31));
        const end = t + Math.max(.08,dur);
        const peak = (picked ? .21 : .18) * vel/127;
        g.gain.setValueAtTime(.0001,t);
        g.gain.linearRampToValueAtTime(peak,t+(picked ? .004 : .012));
        g.gain.exponentialRampToValueAtTime(peak*(picked ? .18 : .52),end);
        g.gain.exponentialRampToValueAtTime(.0001,end+(picked ? .09 : .18));
        lp.connect(g);
        this.routeRoom(g, dest);
        for (const o of oscs) { o.start(t); o.stop(end+.22); }
        return;
      } else if (kind === 'pad') {
        add('triangle', 1, 0.7);
        add('sawtooth', 1, 0.08, -7);
        add('sawtooth', 1, 0.08, 7);
        lp.frequency.value = 1400;
        peak = 0.06;
        rel = 0.4;
      } else {
        // Gentle synth fallback until the piano samples finish decoding.
        add('sine', 1, 1);
        add('triangle', 2, 0.18);
        lp.frequency.value = 3200;
        peak = 0.13;
        rel = 0.12;
      }
      peak *= 0.4 + (0.6 * vel) / 127;
      lp.connect(g);
      this.routeRoom(g, dest);
      const end = t + Math.max(0.08, dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + (kind === 'pad' ? 0.06 : 0.012));
      g.gain.setValueAtTime(peak * (kind === 'bass' ? 0.6 : 0.85), Math.max(t + 0.02, end - rel));
      g.gain.exponentialRampToValueAtTime(0.0001, end + rel);
      oscs.forEach((o) => {
        o.start(t);
        o.stop(end + rel + 0.05);
      });
    },

    // Tiny drum kit: 'kick', 'snare', 'hat'.
    drum(kind, vel = 1, output = null, when) {
      this.init();
      if (!this.ctx || !this.enabled) return;
      const ctx = this.ctx;
      const t = this.at(when);
      if (kind === 'kick') {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.setValueAtTime(150, t);
        o.frequency.exponentialRampToValueAtTime(48, t + 0.1);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.6 * vel, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
        o.connect(g).connect(output || this.master);
        o.start(t);
        o.stop(t + 0.34);
        return;
      }
      if (kind === 'snare') {
        // tonal body under the noise
        const o = ctx.createOscillator();
        const og = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(220, t);
        o.frequency.exponentialRampToValueAtTime(160, t + 0.08);
        og.gain.setValueAtTime(0.12 * vel, t);
        og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
        o.connect(og).connect(output || this.master);
        o.start(t);
        o.stop(t + 0.12);
      }
      if (!this.noise) {
        const len = ctx.sampleRate;
        this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      const dur = kind === 'snare' ? 0.18 : kind === 'rim' ? 0.03 : kind === 'shaker' ? 0.06 : 0.04;
      f.type = kind === 'snare' ? 'bandpass' : 'highpass';
      f.frequency.value = kind === 'snare' ? 1900 : kind === 'rim' ? 3000 : kind === 'shaker' ? 6000 : 8000;
      g.gain.setValueAtTime((kind === 'snare' ? 0.24 : kind === 'rim' ? 0.12 : kind === 'shaker' ? 0.035 : 0.055) * vel, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(output || this.master);
      src.start(t);
      src.stop(t + dur + 0.02);
    },

    // Little "ding" arpeggio for successes.
    sparkle() {
      this.init();
      if (!this.ctx) return;
      [84, 88, 91, 96].forEach((m, i) => {
        const t = this.ctx.currentTime + i * 0.06;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.value = this.freq(m);
        g.gain.setValueAtTime(0.05, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        o.connect(g).connect(this.master);
        o.start(t);
        o.stop(t + 0.32);
      });
    },
  };

  KH.Audio = A;
})();
