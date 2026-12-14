// The falling-notes game ("Guitar Hero for keys").
// mode 'wait'  = Practice: the notes stop at the line until you play them.
// mode 'play'  = Play: real time, judged Perfect / Great / Good / Miss.
(function () {
  const KH = (window.KH = window.KH || {});
  const LOW = 48;
  const HIGH = 72;
  const mod12 = KH.mod12;

  const WHITES = [];
  for (let m = LOW; m <= HIGH; m++) if (!KH.isBlack(m)) WHITES.push(m);

  const fold = (m) => {
    while (m < LOW) m += 12;
    while (m > HIGH) m -= 12;
    return m;
  };
  KH.foldNote = fold;
  KH.KEY_LOW = LOW;
  KH.KEY_HIGH = HIGH;

  const GRADES = {
    perfect: { pts: 100, text: 'Perfeito', color: '#87ecbd' },
    great: { pts: 80, text: 'Ótimo', color: '#ffffff' },
    good: { pts: 60, text: 'Bom', color: '#ffcf93' },
  };

  const DRUMS = new Set(['kick', 'snare', 'hat', 'rim', 'shaker']);
  KH.fireBacking = (b, durS, bus, when) => {
    const audio = KH.Audio;
    if (b.kind === 'midi') {
      if (!audio.enabled) return;
      audio.init();
      if (!audio.ctx) return;
      if (KH.GM?.play(audio.ctx, bus?.mix || bus?.output || audio.master, b, when ?? audio.ctx.currentTime, durS)) return;
      // Decoding may still be underway on the first render of a new instrument.
      if (b.channel === 9) {
        // Extension keys outside this drum bank have no standard equivalent.
        if (b.m < 27 || b.m > 87) return;
        const kind = b.m <= 36 ? 'kick' : [38, 40].includes(b.m) ? 'snare' : b.m === 37 ? 'rim' : 'hat';
        return audio.drum(kind, b.vel / 140, bus?.output, when);
      }
      const family = b.program >> 3;
      const kind = family === 4 ? 'bass' : family === 3 ? 'pluck' : family === 6 ? 'pad' : 'keys';
      return audio.tone(b.m, durS, kind, b.vel * .78, bus?.output, when);
    }
    if (DRUMS.has(b.kind)) audio.drum(b.kind, b.vel || 1, bus?.output, when);
    else for (const m of b.notes) audio.tone(m, durS, b.kind, b.vel ?? (b.kind === 'lead' ? 100 : 85), bus?.output, when);
  };

  KH.songTimeline = (song, speed = 1) => {
    const spb = 60 / (song.bpm * speed);
    const at = t => song.time && t >= 0 ? song.time.at(t) / speed : t * spb;
    const beat = s => song.time && s >= 0 ? song.time.beat(s * speed) : s / spb;
    return { at, beat, duration: (t, d) => at(t + d) - at(t) };
  };

  class Game {
    constructor(canvas, lesson, mode, settings, hooks, opts = {}) {
      this.opts = opts;
      this.c = canvas;
      this.g = canvas.getContext('2d');
      this.lesson = lesson;
      this.mode = mode;
      this.settings = settings;
      this.hooks = hooks || {};
      const speed = opts.tempo != null ? opts.tempo : mode === 'play' ? settings.speed || 1 : 1;
      this.speed = speed;
      this.bpm = lesson.song.bpm * speed;
      this.spb = 60 / this.bpm;
      this.clock = KH.songTimeline(lesson.song, speed);
      this.events = lesson.song.events
        .map((e, i) => ({
          ...e,
          i,
          time: this.clock.at(e.t),
          durS: this.clock.duration(e.t, e.dur || 1),
          pcs: [...new Set(e.notes.map(mod12))],
          state: 'pending',
          hitAt: 0,
          grade: null,
          dev: null,
          wrongs: 0,
          missing: null,
        }))
        .sort((a, b) => a.time - b.time);
      KH.fingerSong(this.events, LOW, HIGH);
      this.hands = new KH.GhostHands();
      const last = this.events[this.events.length - 1];
      this.endTime = last.time + last.durS + 1.0;
      // the backing band (drums, bass, chords or the sung melody)
      this.band = settings.band !== false;
      this.hasDrums = this.band && !!lesson.song.hasDrums;
      this.backing = this.band
        ? (lesson.song.backing || []).map((b) => ({ ...b, time: this.clock.at(b.t), durS: this.clock.duration(b.t, b.dur || 0.5) }))
        : [];
      this.bIdx = 0;
      // karaoke lines (imported cifras)
      this.lyrics = (lesson.lyrics || []).map((l) => ({ ...l, time: this.clock.at(l.t) })).sort((a, b) => a.time - b.time);
      // everything you play, in song time, so you can listen back
      this.rec = [];
      for (const b of this.backing) this.endTime = Math.max(this.endTime, b.time + Math.min(b.durS, 2) + 0.5);
      const count = lesson.lib ? Math.round(lesson.song.meter || 4) : 4;
      if (lesson.song.midi && this.band) {
        this.endTime = Math.max(this.endTime, this.clock.at(lesson.song.length) + .35);
      }
      this.leadIn = count * this.spb;
      // Wait mode stops at the very first target. Let the player hear the
      // opening bar during the count-in in both modes, before scoring starts.
      this.demonstrate = !!lesson.lib && this.band && !opts.loop && !lesson.song.midi;
      if (this.demonstrate) {
        const { score } = KH.songDemo(lesson, count);
        const cue = score.filter(b => b.notes).map(b => ({
          ...b, t: b.t - count, time: (b.t - count) * this.spb, durS: b.dur * this.spb, cue: true,
        }));
        this.backing = cue.concat(this.backing);
      }
      this.bus = this.band ? KH.Audio.bus(lesson.song.midiGain) : null;
      if (lesson.song.midi && this.band) KH.Midi.prepare(lesson.song);
      this.t = -this.leadIn;
      this.window = 0.3;
      this.lookahead = mode === 'wait' ? 3.4 : 3.0;
      this.score = 0;
      this.combo = 0;
      this.maxCombo = 0;
      this.counts = { perfect: 0, great: 0, good: 0, miss: 0, wrong: 0 };
      this.flash = new Map();
      this.particles = [];
      this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
      this.popups = [];
      this.running = false;
      this.paused = false;
      this.waiting = null;
      this.lastBeat = Math.floor(this.t / this.spb) - 1;
      this.onResize = () => this.resize();
      window.addEventListener('resize', this.onResize);
      this.unsub = KH.Input.on((ev) => {
        if (ev.type === 'noteon') this.noteOn(ev.note, ev.vel);
        if (ev.type === 'noteoff' && this.running && this.t >= -this.spb) this.rec.push({ t: this.t, off: true, note: ev.note });
      });
      this.resize();
      this.bindPiano();
    }

    // Pointer input shares the MIDI path. Test the raised black keys first.
    bindPiano() {
      const held = new Map();
      const play = (e) => {
        if (this.paused || !this.running || (!held.has(e.pointerId) && e.type !== 'pointerdown')) return;
        const x = e.offsetX, y = e.offsetY - this.kbTop;
        let note;
        if (x >= 0 && x < this.W && y >= 0 && y <= this.kbH) {
          note = WHITES[Math.floor(x / this.ww)];
          if (y < this.kbH * .6) {
            for (const n of [note - 1, note + 1]) {
              if (n <= LOW || n >= HIGH || !KH.isBlack(n)) continue;
              const r = this.keyRect(n);
              if (r.x <= x && x <= r.x + r.w) note = n;
            }
          }
        }
        const previous = held.get(e.pointerId);
        if (previous === note) return;
        if (previous != null) KH.Input.noteOff(previous);
        held.set(e.pointerId, note);
        if (note != null) {
          this.c.setPointerCapture(e.pointerId);
          KH.Input.noteOn(note, 100);
        }
      };
      this.c.onpointerdown = this.c.onpointermove = play;
      this.c.onlostpointercapture = e => {
        const m = held.get(e.pointerId);
        held.delete(e.pointerId);
        if (m != null) KH.Input.noteOff(m);
      };
    }

    start() {
      this.running = true;
      this.lastTs = performance.now();
      const loop = (ts) => {
        if (!this.running) return;
        const dt = Math.max(0, Math.min(.25, (ts - this.lastTs) / 1000));
        this.lastTs = ts;
        if (!this.paused) this.update(dt);
        if (!this.paused) this.draw(dt);
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }

    destroy() {
      this.running = false;
      cancelAnimationFrame(this.raf);
      window.removeEventListener('resize', this.onResize);
      clearTimeout(this.endTimer);
      this.unsub && this.unsub();
      this.bus?.stop();
      this.bus = null;
    }

    togglePause() {
      this.paused = !this.paused;
      if (this.paused) {
        this.bus?.stop();
        this.bus = null;
        // A pause cancels already scheduled notes in the lookahead window.
        while (this.bIdx && this.backing[this.bIdx - 1].time > this.t) this.bIdx--;
      } else if (this.band) this.bus = KH.Audio.bus(this.lesson.song.midiGain);
      this.lastTs = performance.now();
      return this.paused;
    }

    nextPending() {
      return this.events.find((e) => e.state === 'pending');
    }

    // ----- logic -----
    update(dt) {
      let nt = this.t + dt;
      if (this.mode === 'wait') {
        const next = this.nextPending();
        if (next && nt >= next.time) {
          nt = next.time;
          this.waiting = next;
        } else this.waiting = null;
      }
      const beat = Math.floor(this.clock.beat(nt) + 1e-6);
      if (beat > this.lastBeat) {
        this.lastBeat = beat;
        const counting = nt < 0;
        const meter = this.lesson.song.meter || 4;
        if (counting || (this.settings.metronome && !this.hasDrums)) KH.Audio.click(((beat % meter) + meter) % meter === 0, undefined, this.bus?.output);
      }
      this.t = nt;
      this.playBacking();

      if (this.mode === 'play') {
        const judgeNow = this.t - (this.settings.offsetMs || 0) / 1000;
        for (const e of this.events) {
          if (e.state !== 'pending') continue;
          if (e.time + this.window < judgeNow) this.miss(e);
          else if (e.time > judgeNow) break;
        }
      }

      for (const p of this.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 900 * dt;
        p.life -= dt;
      }
      this.particles = this.particles.filter((p) => p.life > 0);
      for (const p of this.popups) p.life -= dt;
      this.popups = this.popups.filter((p) => p.life > 0);

      const done = this.events.filter((e) => e.state !== 'pending').length;
      let li = -1;
      for (let i = 0; i < this.lyrics.length; i++) if (this.lyrics[i].time <= this.t + 0.4) li = i;
      this.hooks.onHud &&
        this.hooks.onHud({
          score: this.score,
          combo: this.combo,
          mult: this.mult(),
          progress: done / this.events.length,
          next: this.nextPending(),
          waiting: !!this.waiting,
          lyric: li >= 0 ? this.lyrics[li].text : '',
          lyricNext: this.lyrics[li + 1] ? this.lyrics[li + 1].text : '',
          section: li >= 0 ? this.lyrics[li].section : '',
        });

      if (this.t >= this.endTime || (this.mode === 'wait' && !this.nextPending() && this.t > this.events[this.events.length - 1].time + 1)) {
        this.finish();
      }
    }

    // Fire the band's notes as the clock passes them. In Practice the band
    // pauses with the clock and joins in again once you play the waiting note.
    playBacking() {
      const B = this.backing;
      const target = this.mode === 'wait' && this.nextPending();
      // In a MIDI performance the target itself can be the whole melody.
      // Sound its onset once, then wait without scheduling the next one.
      const hold = target ? target.time + (this.lesson.song.midi ? .0001 : -.0001) : Infinity;
      const now = KH.Audio.ctx?.currentTime || 0;
      while (this.bIdx < B.length) {
        const b = B[this.bIdx];
        if (b.time > this.t + .09 || b.time >= hold) break;
        this.bIdx++;
        if (this.t - b.time > 0.25) continue; // skipped while paused, don't burst
        KH.fireBacking(b, b.durS, this.bus, now + Math.max(0, b.time - this.t));
      }
    }

    mult() {
      return Math.min(4, 1 + Math.floor(this.combo / 8));
    }

    satisfied(e) {
      const held = KH.Input.heldNotes();
      const pcs = new Set(held.map(mod12));
      if (!e.pcs.every((p) => pcs.has(p))) return false;
      if (e.bassPc != null && mod12(Math.min(...held)) !== e.bassPc) return false;
      return true;
    }

    noteOn(m, vel = 100) {
      if (!this.running || this.paused || this.t < -this.spb * 0.5) return;
      this.rec.push({ t: this.t, note: m, vel: vel || 100 });
      const pc = mod12(m);
      if (this.mode === 'wait') {
        const e = this.nextPending();
        if (!e) return;
        if (!e.pcs.includes(pc)) e.wrongs++;
        if (e.pcs.includes(pc)) {
          if (e.time - this.t < 0.9 && this.satisfied(e)) {
            this.hit(e, 'perfect');
            this.waiting = null;
            this.playBacking();
          }
          else this.flashKey(m, 'part');
        } else this.wrong(m);
        return;
      }
      const now = this.t - (this.settings.offsetMs || 0) / 1000;
      const cands = this.events.filter((e) => e.state === 'pending' && Math.abs(e.time - now) <= this.window);
      for (const e of cands) {
        if (this.satisfied(e)) {
          const d = Math.abs(e.time - now);
          e.dev = now - e.time;
          this.hit(e, d < 0.07 ? 'perfect' : d < 0.15 ? 'great' : 'good');
          return;
        }
      }
      if (cands.some((e) => e.pcs.includes(pc))) this.flashKey(m, 'part');
      else {
        this.wrong(m);
        const near = this.nextPending();
        if (near && near.time - now < 1) near.wrongs++;
      }
    }

    hit(e, grade) {
      e.state = 'hit';
      e.grade = grade;
      e.hitAt = this.t;
      this.counts[grade]++;
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.score += GRADES[grade].pts * this.mult();
      const color = GRADES[grade].color;
      for (const m of e.notes) {
        const r = this.keyRect(fold(m));
        this.flashKey(m, 'good');
        for (let k = 0; !this.reducedMotion.matches && k < 7; k++) {
          this.particles.push({
            x: r.x + r.w / 2,
            y: this.kbTop,
            vx: (Math.random() - 0.5) * 420,
            vy: -200 - Math.random() * 420,
            life: 0.5 + Math.random() * 0.4,
            color: KH.pcColor(mod12(m), 65),
            size: 2 + Math.random() * 3,
          });
        }
      }
      const label = this.mode === 'wait' ? (e.label ? e.label.replace(/\s*\+\s*baixo$/, '') + '!' : 'Boa!') : GRADES[grade].text;
      this.popup(label, color);
      if (this.combo > 0 && this.combo % 10 === 0) this.popup(this.combo + ' em sequência', '#ffa94d', 0.35);
    }

    miss(e) {
      e.state = 'miss';
      const held = new Set(KH.Input.heldNotes().map(mod12));
      e.missing = e.pcs.filter((p) => !held.has(p));
      this.counts.miss++;
      this.combo = 0;
      this.popup('Errou', '#ff978c');
    }

    wrong(m) {
      this.counts.wrong++;
      this.flashKey(m, 'bad');
    }

    flashKey(m, kind) {
      this.flash.set(fold(m), { kind, until: performance.now() + 260 });
    }

    popup(text, color, yOff = 0) {
      this.popups.push({ text, color, life: 0.8, max: 0.8, yOff });
    }

    finish() {
      if (!this.running) return;
      this.running = false;
      cancelAnimationFrame(this.raf);
      const total = this.events.length;
      const pts = this.counts.perfect * 100 + this.counts.great * 80 + this.counts.good * 60;
      let accuracy = Math.round((pts / (total * 100)) * 100);
      if (this.mode === 'wait') {
        const attempts = total + this.counts.wrong;
        accuracy = Math.round((total / attempts) * 100);
      }
      const stars = this.mode === 'play' ? (accuracy >= 92 ? 3 : accuracy >= 75 ? 2 : accuracy >= 50 ? 1 : 0) : 0;
      this.endTimer = setTimeout(
        () =>
          this.hooks.onEnd &&
          this.hooks.onEnd({
            mode: this.mode,
            score: this.score,
            accuracy,
            stars,
            maxCombo: this.maxCombo,
            counts: { ...this.counts },
            total,
            speed: this.speed,
            spb: this.spb,
            rec: this.rec,
            log: this.events.map((e) => ({ t: e.t, label: e.label, notes: e.notes, state: e.state, dev: e.dev, wrongs: e.wrongs, missing: e.missing })),
          }),
        300
      );
    }

    // ----- drawing -----
    resize() {
      const r = this.c.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      this.W = Math.max(300, r.width);
      this.H = Math.max(300, r.height);
      this.c.width = this.W * dpr;
      this.c.height = this.H * dpr;
      this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.kbH = Math.max(90, Math.min(170, this.H * 0.22));
      // space in front of the keys where the ghost hands' palms sit
      this.handZone = this.settings.hands !== false ? Math.max(50, Math.min(96, this.H * 0.11)) : 0;
      this.kbTop = this.H - this.kbH - this.handZone;
      this.ww = this.W / WHITES.length;
    }

    keyRect(m) {
      if (!KH.isBlack(m)) {
        const i = WHITES.indexOf(m);
        return { x: i * this.ww, w: this.ww, black: false };
      }
      const i = WHITES.indexOf(m - 1);
      const bw = this.ww * 0.62;
      return { x: (i + 1) * this.ww - bw / 2, w: bw, black: true };
    }

    rr(x, y, w, h, r) {
      const g = this.g;
      r = Math.min(r, w / 2, h / 2);
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
    }

    draw(dt) {
      const g = this.g;
      const { W, H, kbTop } = this;
      const now = this.t;
      const pps = kbTop / this.lookahead;
      const pulse = this.reducedMotion.matches ? 0.5 : 0.5 + 0.5 * Math.sin(performance.now() / 270);

      // background
      const bg = g.createLinearGradient(0, 0, 0, kbTop);
      bg.addColorStop(0, '#141419');
      bg.addColorStop(1, '#242429');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      // lanes
      const next = this.nextPending();
      const targetSet = new Set(next ? next.notes.map(fold) : []);
      for (let i = 0; i <= WHITES.length; i++) {
        g.fillStyle = WHITES[i] % 12 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.04)';
        g.fillRect(i * this.ww, 0, 1, kbTop);
      }
      for (const m of targetSet) {
        const r = this.keyRect(m);
        const lg = g.createLinearGradient(0, 0, 0, kbTop);
        lg.addColorStop(0, 'rgba(0,0,0,0)');
        lg.addColorStop(1, KH.pcColor(mod12(m), 60, 0.18 + 0.1 * pulse));
        g.fillStyle = lg;
        g.fillRect(r.x, 0, r.w, kbTop);
      }

      // beat lines
      const firstBeat = Math.ceil(this.clock.beat(now));
      for (let b = firstBeat; this.clock.at(b) < now + this.lookahead; b++) {
        const y = kbTop - (this.clock.at(b) - now) * pps;
        const first = b % (this.lesson.song.meter || 4) === 0;
        g.fillStyle = first ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.05)';
        g.fillRect(0, y, W, first ? 1.5 : 1);
      }

      // Crop fading notes to the lanes, keeping the playing surface clear.
      g.save();
      g.beginPath();
      g.rect(0, 0, W, kbTop);
      g.clip();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const e of this.events) {
        if (e.time - now > this.lookahead + 0.3) break;
        let alpha = 1;
        if (e.state === 'hit') {
          alpha = 1 - (now - e.hitAt) / 0.35;
          if (alpha <= 0) continue;
        }
        if (e.state === 'miss' && e.time + e.durS < now - 0.8) continue;
        const yBottom = kbTop - (e.time - now) * pps;
        const h = Math.max(22, Math.min(e.durS * pps - 6, pps * 1.4));
        const yTop = yBottom - h;
        let minX = Infinity;
        let maxX = -Infinity;
        for (const m0 of e.notes) {
          const m = fold(m0);
          const r = this.keyRect(m);
          const pc = mod12(m);
          minX = Math.min(minX, r.x);
          maxX = Math.max(maxX, r.x + r.w);
          const pad = Math.max(2, r.w * .11);
          g.save();
          g.globalAlpha = alpha;
          if (e.state === 'miss') {
            g.fillStyle = 'rgba(120,120,140,0.5)';
          } else {
            const grd = g.createLinearGradient(0, yTop, 0, yBottom);
            grd.addColorStop(0, KH.pcColor(pc, 76));
            grd.addColorStop(1, KH.pcColor(pc, 64));
            g.fillStyle = grd;
            g.shadowColor = KH.pcColor(pc, 60);
            g.shadowBlur = e === this.waiting ? 8 + 6 * pulse : 0;
          }
          const sc = !this.reducedMotion.matches && e.state === 'hit' ? 1 + (1 - alpha) * 0.4 : 1;
          const cx = r.x + r.w / 2;
          const w = (r.w - pad * 2) * sc;
          this.rr(cx - w / 2, yTop, w, h, 7);
          g.fill();
          g.shadowBlur = 0;
          g.strokeStyle = 'rgba(255,255,255,0.25)';
          g.lineWidth = 1;
          g.stroke();
          if (this.settings.labels !== false && r.w > 16) {
            g.fillStyle = '#15151a';
            g.font = `600 ${Math.min(16, r.w * 0.4)}px -apple-system, system-ui, sans-serif`;
            g.fillText(KH.noteName(m), cx, yBottom - Math.min(17, h / 2));
          }
          g.restore();
        }
        if (e.label && e.state !== 'miss') {
          g.save();
          g.globalAlpha = alpha;
          const sym = e.label.replace(/\s*\+\s*baixo$/, '');
          const full = KH.chordName(e.label);
          g.font = '700 19px -apple-system, system-ui, sans-serif';
          const sw = g.measureText(sym).width;
          g.font = '500 14px -apple-system, system-ui, sans-serif';
          const fw = full ? g.measureText(full).width : 0;
          const tw = sw + (full ? fw + 12 : 0) + 22;
          let x = minX - tw - 8;
          if (x < 4) x = maxX + 8;
          if (x + tw > W - 4) x = Math.max(4, W - tw - 4);
          const y = yBottom - 32;
          g.fillStyle = 'rgba(255,255,255,0.94)';
          this.rr(x, y, tw, 28, 14);
          g.fill();
          g.textAlign = 'left';
          g.fillStyle = '#201f23';
          g.font = '700 19px -apple-system, system-ui, sans-serif';
          g.fillText(sym, x + 11, y + 14.5);
          if (full) {
            g.fillStyle = '#5c5960';
            g.font = '500 14px -apple-system, system-ui, sans-serif';
            g.fillText(full, x + 11 + sw + 12, y + 15);
          }
          g.restore();
        }
      }

      g.restore();
      g.save();
      g.shadowColor = '#ff7547';
      g.shadowBlur = 7;
      g.fillStyle = this.waiting ? `rgba(255,225,202,${0.8 + 0.2 * pulse})` : '#ff7846';
      g.fillRect(0, kbTop - 2, W, 3);
      g.restore();

      this.drawKeyboard(targetSet, pulse);

      // ghost hands showing where to put your fingers for the next notes
      if (this.settings.hands !== false) {
        const done = !next;
        this.hands.draw(
          g,
          done ? [] : next.hands,
          {
            center: (m) => {
              const r = this.keyRect(fold(m));
              return r.x + r.w / 2;
            },
            isBlack: (m) => KH.isBlack(m),
            ww: this.ww,
            top: kbTop,
            h: this.kbH,
            kbBottom: kbTop + this.kbH,
            bottom: H,
          },
          dt || 0.016
        );
      }

      // particles
      for (const p of this.particles) {
        g.globalAlpha = Math.max(0, p.life / 0.9);
        g.fillStyle = p.color;
        g.fillRect(p.x, p.y, p.size, p.size);
      }
      g.globalAlpha = 1;

      // popups
      for (const p of this.popups) {
        const k = this.reducedMotion.matches ? .35 : 1 - p.life / p.max;
        g.save();
        g.globalAlpha = Math.min(1, p.life * 3);
        g.fillStyle = p.color;
        g.font = `650 ${24 + 5 * (1 - k)}px -apple-system, system-ui, sans-serif`;
        g.textAlign = 'center';
        g.shadowColor = 'rgba(0,0,0,0.6)';
        g.shadowBlur = 8;
        g.fillText(p.text, W / 2, kbTop * (0.55 + p.yOff) - k * 50);
        g.restore();
      }

      // countdown
      if (now < 0) {
        const nleft = Math.ceil(-now / this.spb);
        const frac = this.reducedMotion.matches ? 1 : (-now / this.spb) % 1;
        g.save();
        g.fillStyle = 'rgba(17,17,22,.84)';
        const msg = this.demonstrate ? 'Ouça o início e toque após a contagem' :
          this.mode === 'wait' ? 'A música espera você acertar' : 'Toque quando a nota chegar à linha';
        g.font = '500 16px -apple-system, system-ui, sans-serif';
        const width = Math.min(W - 24, g.measureText(msg).width + 52);
        const y = Math.round(kbTop * .46);
        this.rr((W - width) / 2, y - 68, width, 132, 24);
        g.fill();
        g.fillStyle = '#fff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(msg, W / 2, y + 33, width - 22);
        g.globalAlpha = 0.65 + 0.35 * frac;
        g.font = '680 58px -apple-system, system-ui, sans-serif';
        g.fillText(String(nleft), W / 2, y - 15);
        g.restore();
      }
    }

    drawKeyboard(targetSet, pulse) {
      const g = this.g;
      const top = this.kbTop;
      const h = this.kbH;
      const held = new Set(KH.Input.heldNotes().map(fold));
      const nowMs = performance.now();
      const next = this.nextPending();
      const targetPcs = new Set(next ? next.pcs : []);

      const gradient = (black, topColor, bottomColor) => {
        const fill = g.createLinearGradient(0, top, 0, top + h * (black ? .6 : 1));
        fill.addColorStop(0, topColor);
        fill.addColorStop(black ? .95 : .65, bottomColor);
        return fill;
      };
      const ebony = gradient(true, '#18181c', '#303036');
      const ivory = gradient(false, '#dedee2', '#ffffff');
      const fillFor = (m, black) => {
        const f = this.flash.get(m);
        if (f && f.until > nowMs) {
          if (f.kind === 'bad') return '#ff7869';
          if (f.kind === 'good') return '#82ebb4';
        }
        if (held.has(m)) return targetPcs.has(mod12(m)) ? '#82ebb4' : black ? '#686871' : '#d4d4d8';
        if (targetSet.has(m)) return KH.pcColor(mod12(m), (black ? 59 : 70) + 5 * pulse);
        return black ? ebony : ivory;
      };
      const legend = (m, r, bottom) => {
        if (!this.settings.labels) return;
        const x = r.x + r.w / 2;
        const key = !this.settings.hands && KH.Input.computerKeyFor(m);
        const target = targetSet.has(m);
        const light = r.black && !target;
        const label = m % 12 === 0 || target;
        g.fillStyle = light ? '#d1d1d9' : target ? '#171719' : '#595961';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        if (label) {
          g.font = `650 ${Math.min(16, r.w * .36)}px -apple-system, system-ui, sans-serif`;
          g.fillText(KH.noteName(m), x, bottom - (key ? 38 : 18));
        }
        if (key) {
          const width = Math.min(22, r.w - 6);
          g.fillStyle = light ? '#ffffff24' : '#16161a14';
          this.rr(x - width / 2, bottom - 27, width, 18, 4);
          g.fill();
          g.fillStyle = light ? '#fff' : '#3a353c';
          g.font = '550 11px -apple-system, system-ui, sans-serif';
          g.fillText(key, x, bottom - 17, width);
        }
      };

      g.fillStyle = '#111114';
      g.fillRect(0, top, this.W, this.H - top);
      for (const m of WHITES) {
        const r = this.keyRect(m);
        g.fillStyle = fillFor(m, false);
        this.rr(r.x + .85, top + 2, r.w - 1.7, h - 4, 6);
        g.fill();
        g.fillStyle = '#16161b24';
        this.rr(r.x + .85, top + h - 7, r.w - 1.7, 5, 2);
        g.fill();
        legend(m, r, top + h);
      }
      for (let m = LOW; m <= HIGH; m++) {
        if (!KH.isBlack(m)) continue;
        const r = this.keyRect(m);
        g.save();
        g.shadowColor = '#0006';
        g.shadowOffsetY = 3;
        g.shadowBlur = 4;
        g.fillStyle = fillFor(m, true);
        this.rr(r.x, top, r.w, h * .6, 5);
        g.fill();
        g.restore();
        g.fillStyle = '#0007';
        this.rr(r.x, top + h * .6 - 5, r.w, 5, 2);
        g.fill();
        legend(m, r, top + h * .6);
      }
    }
  }

  KH.Game = Game;
})();
