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
    perfect: { pts: 100, text: 'PERFECT!', color: '#ffe066' },
    great: { pts: 80, text: 'GREAT!', color: '#63e6be' },
    good: { pts: 60, text: 'GOOD', color: '#74c0fc' },
  };

  class Game {
    constructor(canvas, lesson, mode, settings, hooks) {
      this.c = canvas;
      this.g = canvas.getContext('2d');
      this.lesson = lesson;
      this.mode = mode;
      this.settings = settings;
      this.hooks = hooks || {};
      const speed = mode === 'play' ? settings.speed || 1 : 1;
      this.bpm = lesson.song.bpm * speed;
      this.spb = 60 / this.bpm;
      this.events = lesson.song.events
        .map((e, i) => ({
          ...e,
          i,
          time: e.t * this.spb,
          durS: (e.dur || 1) * this.spb,
          pcs: [...new Set(e.notes.map(mod12))],
          state: 'pending',
          hitAt: 0,
          grade: null,
        }))
        .sort((a, b) => a.time - b.time);
      const last = this.events[this.events.length - 1];
      this.endTime = last.time + last.durS + 1.0;
      this.leadIn = 4 * this.spb;
      this.t = -this.leadIn;
      this.window = 0.3;
      this.lookahead = mode === 'wait' ? 3.4 : 3.0;
      this.score = 0;
      this.combo = 0;
      this.maxCombo = 0;
      this.counts = { perfect: 0, great: 0, good: 0, miss: 0, wrong: 0 };
      this.flash = new Map();
      this.particles = [];
      this.popups = [];
      this.running = false;
      this.paused = false;
      this.waiting = null;
      this.lastBeat = Math.floor(this.t / this.spb) - 1;
      this.onResize = () => this.resize();
      window.addEventListener('resize', this.onResize);
      this.unsub = KH.Input.on((ev) => {
        if (ev.type === 'noteon') this.noteOn(ev.note);
      });
      this.resize();
    }

    start() {
      this.running = true;
      this.lastTs = performance.now();
      const loop = (ts) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
        this.lastTs = ts;
        if (!this.paused) this.update(dt);
        this.draw(dt);
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }

    destroy() {
      this.running = false;
      cancelAnimationFrame(this.raf);
      window.removeEventListener('resize', this.onResize);
      this.unsub && this.unsub();
    }

    togglePause() {
      this.paused = !this.paused;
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
      const beat = Math.floor(nt / this.spb + 1e-6);
      if (beat > this.lastBeat) {
        this.lastBeat = beat;
        const counting = nt < 0;
        if (counting || this.settings.metronome) KH.Audio.click(((beat % 4) + 4) % 4 === 0);
      }
      this.t = nt;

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
      this.hooks.onHud &&
        this.hooks.onHud({
          score: this.score,
          combo: this.combo,
          mult: this.mult(),
          progress: done / this.events.length,
          next: this.nextPending(),
          waiting: !!this.waiting,
        });

      if (this.t >= this.endTime || (this.mode === 'wait' && !this.nextPending() && this.t > this.events[this.events.length - 1].time + 1)) {
        this.finish();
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

    noteOn(m) {
      if (!this.running || this.paused || this.t < -this.spb * 0.5) return;
      const pc = mod12(m);
      if (this.mode === 'wait') {
        const e = this.nextPending();
        if (!e) return;
        if (e.pcs.includes(pc)) {
          if (e.time - this.t < 0.9 && this.satisfied(e)) this.hit(e, 'perfect');
          else this.flashKey(m, 'part');
        } else this.wrong(m);
        return;
      }
      const now = this.t - (this.settings.offsetMs || 0) / 1000;
      const cands = this.events.filter((e) => e.state === 'pending' && Math.abs(e.time - now) <= this.window);
      for (const e of cands) {
        if (this.satisfied(e)) {
          const d = Math.abs(e.time - now);
          this.hit(e, d < 0.07 ? 'perfect' : d < 0.15 ? 'great' : 'good');
          return;
        }
      }
      if (cands.some((e) => e.pcs.includes(pc))) this.flashKey(m, 'part');
      else this.wrong(m);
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
        for (let k = 0; k < 14; k++) {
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
      const label = this.mode === 'wait' ? (e.label ? e.label + '!' : 'NICE!') : GRADES[grade].text;
      this.popup(label, color);
      if (this.combo > 0 && this.combo % 10 === 0) this.popup(this.combo + ' COMBO! 🔥', '#ff8787', 0.35);
    }

    miss(e) {
      e.state = 'miss';
      this.counts.miss++;
      this.combo = 0;
      this.popup('MISS', '#868e96');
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
      setTimeout(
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
      this.kbTop = this.H - this.kbH;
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

    draw() {
      const g = this.g;
      const { W, H, kbTop } = this;
      const now = this.t;
      const pps = kbTop / this.lookahead;
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 160);

      // background
      const bg = g.createLinearGradient(0, 0, 0, kbTop);
      bg.addColorStop(0, '#0b0a1f');
      bg.addColorStop(1, '#1a1440');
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
      const firstBeat = Math.ceil(now / this.spb);
      for (let b = firstBeat; b * this.spb < now + this.lookahead; b++) {
        const y = kbTop - (b * this.spb - now) * pps;
        g.fillStyle = b % 4 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)';
        g.fillRect(0, y, W, b % 4 === 0 ? 2 : 1);
      }

      // notes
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
          const pad = r.black ? 1 : 3;
          g.save();
          g.globalAlpha = alpha;
          if (e.state === 'miss') {
            g.fillStyle = 'rgba(120,120,140,0.5)';
          } else {
            const grd = g.createLinearGradient(0, yTop, 0, yBottom);
            grd.addColorStop(0, KH.pcColor(pc, 72));
            grd.addColorStop(1, KH.pcColor(pc, 52));
            g.fillStyle = grd;
            g.shadowColor = KH.pcColor(pc, 60);
            g.shadowBlur = e === this.waiting ? 18 + 14 * pulse : 12;
          }
          const sc = e.state === 'hit' ? 1 + (1 - alpha) * 0.4 : 1;
          const cx = r.x + r.w / 2;
          const w = (r.w - pad * 2) * sc;
          this.rr(cx - w / 2, yTop, w, h, 7);
          g.fill();
          g.shadowBlur = 0;
          g.fillStyle = 'rgba(255,255,255,0.35)';
          this.rr(cx - w / 2 + 3, yTop + 3, Math.max(2, w - 6), 4, 2);
          g.fill();
          if (this.settings.labels !== false && r.w > 16) {
            g.fillStyle = '#0b0a1f';
            g.font = `700 ${Math.min(15, r.w * 0.42)}px Fredoka, system-ui, sans-serif`;
            g.fillText(KH.noteName(m), cx, yBottom - 12);
          }
          g.restore();
        }
        if (e.label && e.state !== 'miss') {
          g.save();
          g.globalAlpha = alpha;
          g.font = '700 18px Fredoka, system-ui, sans-serif';
          const tw = g.measureText(e.label).width + 18;
          let x = minX - tw - 8;
          if (x < 4) x = maxX + 8;
          const y = yBottom - 30;
          g.fillStyle = 'rgba(255,255,255,0.92)';
          this.rr(x, y, tw, 26, 13);
          g.fill();
          g.fillStyle = '#1a1440';
          g.textAlign = 'center';
          g.fillText(e.label, x + tw / 2, y + 13.5);
          g.restore();
        }
      }

      // hit line
      g.save();
      g.shadowColor = this.waiting ? '#ffe066' : '#7950f2';
      g.shadowBlur = 16;
      g.fillStyle = this.waiting ? `rgba(255,224,102,${0.6 + 0.4 * pulse})` : '#b197fc';
      g.fillRect(0, kbTop - 3, W, 4);
      g.restore();

      this.drawKeyboard(targetSet, pulse);

      // particles
      for (const p of this.particles) {
        g.globalAlpha = Math.max(0, p.life / 0.9);
        g.fillStyle = p.color;
        g.fillRect(p.x, p.y, p.size, p.size);
      }
      g.globalAlpha = 1;

      // popups
      for (const p of this.popups) {
        const k = 1 - p.life / p.max;
        g.save();
        g.globalAlpha = Math.min(1, p.life * 3);
        g.fillStyle = p.color;
        g.font = `800 ${34 + 10 * (1 - k)}px Fredoka, system-ui, sans-serif`;
        g.textAlign = 'center';
        g.shadowColor = 'rgba(0,0,0,0.6)';
        g.shadowBlur = 8;
        g.fillText(p.text, W / 2, kbTop * (0.55 + p.yOff) - k * 50);
        g.restore();
      }

      // countdown
      if (now < 0) {
        const nleft = Math.ceil(-now / this.spb);
        const frac = (-now / this.spb) % 1;
        g.save();
        g.fillStyle = '#fff';
        g.globalAlpha = 0.4 + 0.6 * frac;
        g.font = `800 ${90 + 40 * frac}px Fredoka, system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(nleft > 4 ? '' : String(nleft), W / 2, kbTop * 0.4);
        g.font = '600 20px Fredoka, system-ui, sans-serif';
        g.globalAlpha = 0.85;
        g.fillText(this.mode === 'wait' ? 'Practice: the notes will wait for you' : 'Get ready — play when the notes hit the line!', W / 2, kbTop * 0.4 + 90);
        g.restore();
      }

      if (this.paused) {
        g.fillStyle = 'rgba(0,0,0,0.55)';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#fff';
        g.font = '800 56px Fredoka, system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText('PAUSED', W / 2, H * 0.4);
        g.font = '500 18px Fredoka, system-ui, sans-serif';
        g.fillText('Space / Pad 3 to resume', W / 2, H * 0.4 + 46);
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

      const fillFor = (m, black) => {
        const f = this.flash.get(m);
        if (f && f.until > nowMs) {
          if (f.kind === 'bad') return '#ff6b6b';
          if (f.kind === 'good') return '#69db7c';
        }
        if (held.has(m)) return targetPcs.has(mod12(m)) ? '#69db7c' : black ? '#5c7cfa' : '#91a7ff';
        if (targetSet.has(m)) return KH.pcColor(mod12(m), black ? 45 : 70 + 8 * pulse);
        return black ? '#1c1b2e' : '#f8f9fa';
      };

      g.fillStyle = '#000';
      g.fillRect(0, top, this.W, h);
      for (const m of WHITES) {
        const r = this.keyRect(m);
        g.fillStyle = fillFor(m, false);
        this.rr(r.x + 1, top + 2, r.w - 2, h - 4, 6);
        g.fill();
        if (this.settings.labels !== false && (m % 12 === 0 || targetSet.has(m))) {
          g.fillStyle = targetSet.has(m) ? '#1a1440' : '#868e96';
          g.font = `700 ${Math.min(16, r.w * 0.38)}px Fredoka, system-ui, sans-serif`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(KH.noteName(m), r.x + r.w / 2, top + h - 18);
        }
      }
      for (let m = LOW; m <= HIGH; m++) {
        if (!KH.isBlack(m)) continue;
        const r = this.keyRect(m);
        g.fillStyle = fillFor(m, true);
        this.rr(r.x, top, r.w, h * 0.6, 4);
        g.fill();
        if (targetSet.has(m) && this.settings.labels !== false) {
          g.fillStyle = '#fff';
          g.font = `700 ${Math.min(12, r.w * 0.4)}px Fredoka, system-ui, sans-serif`;
          g.textAlign = 'center';
          g.fillText(KH.noteName(m), r.x + r.w / 2, top + h * 0.6 - 12);
        }
      }
    }
  }

  KH.Game = Game;
})();
