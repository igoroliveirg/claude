// Small built-in synth, so the MPK Mini (which has no speaker) makes sound.
(function () {
  const KH = (window.KH = window.KH || {});

  const A = {
    ctx: null,
    master: null,
    voices: new Map(),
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
      const rel = fast ? 0.03 : 0.35;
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

    click(accent) {
      this.init();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'square';
      o.frequency.value = accent ? 1760 : 1180;
      g.gain.setValueAtTime(accent ? 0.06 : 0.035, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + 0.06);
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
