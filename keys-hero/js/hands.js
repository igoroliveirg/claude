// Ghost hands: works out which hand and finger should play each note, and draws
// translucent hands over the keyboard so you can see where to put them.
// Fingers are numbered like piano teachers do: 1 = thumb ... 5 = pinky.
(function () {
  const KH = (window.KH = window.KH || {});
  const mod12 = KH.mod12;

  // White-key index of a MIDI note (black keys sit half way between whites).
  const WHITE_PC = { 0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 9: 5, 11: 6 };
  const wIndex = (m) => {
    const pc = mod12(m);
    const oct = Math.floor(m / 12);
    if (pc in WHITE_PC) return oct * 7 + WHITE_PC[pc];
    return oct * 7 + WHITE_PC[pc - 1] + 0.5;
  };

  // Split a set of notes into left / right hand. A big gap with a low note
  // (or an explicit bass) goes to the left hand.
  function splitHands(notes, opts = {}) {
    const s = [...notes].sort((a, b) => a - b);
    if (s.length < 2) return { left: [], right: s };
    if (opts.bass) return { left: [s[0]], right: s.slice(1) };
    let best = -1;
    let bestGap = 0;
    for (let i = 0; i < s.length - 1; i++) {
      const gap = s[i + 1] - s[i];
      if (gap > bestGap) {
        bestGap = gap;
        best = i;
      }
    }
    if (s[s.length - 1] - s[0] > 14 && bestGap >= 7) return { left: s.slice(0, best + 1), right: s.slice(best + 1) };
    return { left: [], right: s };
  }

  // Fingers for a block of notes played by one hand. Returns {note: finger}.
  function blockFingers(notes, hand) {
    const s = [...notes].sort((a, b) => a - b);
    const out = {};
    if (!s.length) return out;
    // Left hand mirrors the right: pinky (5) is the lowest note.
    const seq = (fs) => {
      const list = hand === 'left' ? fs.slice().reverse().map((f) => f) : fs;
      s.forEach((m, i) => (out[m] = list[i]));
    };
    if (s.length === 1) {
      out[s[0]] = hand === 'left' ? 5 : 1;
      return out;
    }
    if (s.length === 2) {
      const iv = s[1] - s[0];
      const other = iv <= 2 ? 2 : iv <= 4 ? 3 : iv <= 6 ? 4 : 5;
      if (hand === 'left') {
        out[s[0]] = 5;
        out[s[1]] = 6 - other;
      } else {
        out[s[0]] = 1;
        out[s[1]] = other;
      }
      return out;
    }
    if (s.length === 3) {
      // Root position / 2nd inversion: 1-3-5. 1st inversion (big top gap): 1-2-5.
      if (hand === 'left') {
        const mid = s[1] - s[0] >= 5 ? 2 : 3;
        out[s[0]] = 5;
        out[s[1]] = mid;
        out[s[2]] = 1;
      } else {
        const mid = s[2] - s[1] >= 5 ? 2 : 3;
        out[s[0]] = 1;
        out[s[1]] = mid;
        out[s[2]] = 5;
      }
      return out;
    }
    if (s.length === 4) {
      // Top two notes next to each other (e.g. G7 = B D F G): 1-2-4-5.
      seq(s[3] - s[2] <= 2 ? [1, 2, 4, 5] : [1, 2, 3, 5]);
      return out;
    }
    seq([1, 2, 3, 4, 5].slice(0, s.length));
    return out;
  }

  // A hand shape: which hand, and finger -> note (only the pressed fingers).
  function shape(hand, fingers) {
    const map = {};
    for (const [m, f] of Object.entries(fingers)) map[f] = +m;
    return { hand, fingers: map };
  }

  // Fingering for a single chord / note with no melodic context.
  KH.fingerChord = function (notes, opts = {}) {
    const { left, right } = splitHands(notes, opts);
    const hands = [];
    if (left.length === 1 && right.length) {
      // A lone bass note: pinky when it is far below the right hand, otherwise
      // the thumb, so the two hands don't bump into each other.
      const f = right[0] - left[0] >= 9 ? 5 : 1;
      hands.push(shape('left', { [left[0]]: f }));
    } else if (left.length) hands.push(shape('left', blockFingers(left, 'left')));
    if (right.length) hands.push(shape('right', blockFingers(right, 'right')));
    return hands;
  };

  // Build hands from an explicit {note: finger} map (lesson slides).
  KH.fingerFromMap = function (fingers) {
    const entries = Object.entries(fingers || {});
    if (!entries.length) return [];
    return [shape('right', fingers)];
  };

  // Fingering for a whole song. Single notes use a five-finger position that
  // only moves when a note falls outside it; chords put the thumb on the
  // lowest note. Writes e.hands = [{hand, fingers:{finger: note}}] on each event.
  KH.fingerSong = function (events, low, high) {
    const minW = Math.ceil(wIndex(low));
    const maxW = Math.floor(wIndex(high));
    let anchor = null; // white index under the right thumb
    const fits = (a, m) => {
      const w = wIndex(m);
      return w >= a - 0.01 && w <= a + 4.01;
    };
    const fingerAt = (a, m) => Math.min(5, Math.max(1, Math.round(wIndex(m) - a) + 1));
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      const bass = e.bassPc != null;
      if (e.notes.length > 1 || bass) {
        e.hands = KH.fingerChord(e.notes, { bass });
        const r = e.hands.find((h) => h.hand === 'right');
        if (r && r.fingers[1] != null) anchor = Math.floor(wIndex(r.fingers[1]));
        continue;
      }
      const m = e.notes[0];
      if (anchor == null || !fits(anchor, m)) {
        // Choose the position that covers the most upcoming single notes,
        // preferring the one closest to where the hand already is.
        const w = Math.floor(wIndex(m));
        let bestA = w;
        let bestScore = -1;
        for (let a = w - 4; a <= w; a++) {
          if (a < minW || a + 4 > maxW + 0.01) continue;
          let score = 0;
          for (let j = i; j < events.length && events[j].notes.length === 1; j++) {
            if (!fits(a, events[j].notes[0])) break;
            score++;
          }
          const dist = anchor == null ? Math.abs(a - w) : Math.abs(a - anchor);
          const total = score * 100 - dist;
          if (total > bestScore) {
            bestScore = total;
            bestA = a;
          }
        }
        anchor = bestA;
      }
      e.hands = [shape('right', { [m]: fingerAt(anchor, m) })];
    }
    return events;
  };

  // ---------- drawing ----------
  const FINGER_NAMES = { 1: 'polegar', 2: 'indicador', 3: 'médio', 4: 'anelar', 5: 'mínimo' };
  KH.FINGER_NAMES = FINGER_NAMES;
  // How long each finger is, relative to the middle finger.
  const LEN = { 1: 0.56, 2: 0.9, 3: 1, 4: 0.93, 5: 0.74 };

  // Turn a hand shape into x positions for all 5 fingers, using the key geometry.
  // geo.center(m) -> x of key centre, geo.ww -> white key width.
  function layout(h, geo) {
    const known = {};
    for (let f = 1; f <= 5; f++) {
      if (h.fingers[f] != null) known[f] = geo.center(h.fingers[f]);
    }
    const fs = Object.keys(known).map(Number).sort((a, b) => a - b);
    if (!fs.length) return null;
    // Right hand: finger numbers grow to the right. Left hand: to the left.
    const dir = h.hand === 'right' ? 1 : -1;
    const step = geo.ww * dir;
    const xs = {};
    for (let f = 1; f <= 5; f++) {
      if (known[f] != null) {
        xs[f] = known[f];
        continue;
      }
      const lo = fs.filter((k) => k < f).pop();
      const hi = fs.find((k) => k > f);
      if (lo != null && hi != null) xs[f] = known[lo] + ((known[hi] - known[lo]) * (f - lo)) / (hi - lo);
      else if (lo != null) xs[f] = known[lo] + step * (f - lo);
      else xs[f] = known[hi] - step * (hi - f);
    }
    return xs;
  }

  // Smoothly animated hands. Keep one instance per keyboard.
  class GhostHands {
    constructor() {
      this.cur = {}; // hand -> {xs, alpha}
    }

    // targets: hand shapes from fingerChord/fingerSong. geo: {center, isBlack, ww, top, h, bottom}
    draw(g, targets, geo, dt = 0.016, opts = {}) {
      const want = {};
      for (const h of targets || []) {
        const xs = layout(h, geo);
        if (xs) want[h.hand] = { xs, pressed: h.fingers };
      }
      const k = Math.min(1, dt * 12);
      for (const hand of ['left', 'right']) {
        const w = want[hand];
        let c = this.cur[hand];
        if (w) {
          if (!c || c.alpha < 0.05) c = this.cur[hand] = { xs: { ...w.xs }, alpha: 0 };
          for (let f = 1; f <= 5; f++) c.xs[f] += (w.xs[f] - c.xs[f]) * k;
          c.alpha += (1 - c.alpha) * k;
          c.pressed = w.pressed;
        } else if (c) {
          c.alpha += (0 - c.alpha) * k;
          if (c.alpha < 0.02) delete this.cur[hand];
        }
      }
      // Realistic 3D hands when available, 2D outline hands otherwise.
      if (KH.Hands3D && KH.Hands3D.ok && opts.flat !== true) {
        this.view3d = this.view3d || new KH.Hands3D.View();
        const badges = this.view3d.render(g, this.cur, geo, dt);
        if (badges) {
          this.drawBadges(g, badges, geo);
          return;
        }
      }
      for (const hand of ['left', 'right']) {
        const c = this.cur[hand];
        if (c) this.drawHand(g, hand, c, geo, opts);
      }
    }

    drawBadges(g, badges, geo) {
      const r = Math.max(9, Math.min(13, geo.ww * 0.3));
      for (const b of badges) {
        g.save();
        g.globalAlpha = b.alpha;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const color = b.side === 'right' ? '#c83d1c' : '#ffffff';
        const ink = b.side === 'right' ? '#ffffff' : '#0a0a0a';
        const ring = b.side === 'right' ? '#ffffff' : '#c83d1c';
        if (b.label) {
          const label = b.side === 'right' ? 'mão direita' : 'mão esquerda';
          g.font = '600 13px -apple-system, system-ui, sans-serif';
          const tw = g.measureText(label).width + 16;
          g.globalAlpha = b.alpha * 0.92;
          g.fillStyle = color;
          this.round(g, b.x - tw / 2, b.y - 11, tw, 22, 11);
          g.fill();
          g.fillStyle = ink;
          g.fillText(label, b.x, b.y + 0.5);
        } else {
          const cy = Math.min(b.y + r * 0.9, geo.bottom - 2 * r - 20);
          g.shadowColor = 'rgba(0,0,0,0.45)';
          g.shadowBlur = 6;
          g.fillStyle = color;
          g.beginPath();
          g.arc(b.x, cy, r, 0, Math.PI * 2);
          g.fill();
          g.shadowBlur = 0;
          g.strokeStyle = ring;
          g.lineWidth = 2;
          g.stroke();
          g.fillStyle = ink;
          g.font = `700 ${Math.round(r * 1.25)}px -apple-system, system-ui, sans-serif`;
          g.fillText(String(b.f), b.x, cy + 0.5);
        }
        g.restore();
      }
    }

    drawHand(g, hand, c, geo, opts) {
      // top/h = the keys; kbBottom = front edge of the keys; bottom = canvas
      // bottom. The palm sits in the space in front of the keys (like your
      // real hand) and the fingers reach up onto the keys.
      const { top, h } = geo;
      const kbBottom = geo.kbBottom != null ? geo.kbBottom : top + h;
      const bottom = geo.bottom != null ? geo.bottom : kbBottom;
      const zone = Math.max(0, bottom - kbBottom);
      const ww = geo.ww;
      const fw = Math.max(12, Math.min(ww * 0.66, 34)); // finger width
      const pressed = c.pressed || {};
      const tips = {};
      const knuckleY = zone > 20 ? kbBottom + zone * 0.3 : bottom - h * 0.1;
      for (let f = 1; f <= 5; f++) {
        const note = pressed[f];
        const isP = note != null;
        const black = isP && geo.isBlack(note);
        // Pressed fingers reach their key (black keys sit further back);
        // resting fingers lie on the front of the white keys.
        let ty;
        if (isP) ty = black ? top + h * 0.4 : top + h * (f === 1 ? 0.8 : 0.72);
        else ty = top + h * (f === 1 ? 0.92 : f === 5 ? 0.9 : 0.84);
        tips[f] = { x: c.xs[f], y: Math.min(ty, knuckleY - fw * 0.8), pressed: isP };
      }

      g.save();
      g.globalAlpha = c.alpha;
      const xsAll = [1, 2, 3, 4, 5].map((f) => c.xs[f]);
      const minX = Math.min(...xsAll) - fw * 0.75;
      const maxX = Math.max(...xsAll) + fw * 0.75;
      const tint = hand === 'right' ? '255, 105, 67' : '235, 235, 235';
      const skin = `rgba(${tint}, 0.28)`;
      const skinOn = `rgba(${tint}, 0.55)`;
      const edge = `rgba(${tint}, 0.95)`;
      g.shadowColor = `rgba(${tint}, 0.8)`;

      // palm
      g.fillStyle = skin;
      g.strokeStyle = edge;
      g.lineWidth = 2;
      const palmTop = knuckleY - fw * 0.45;
      this.round(g, minX, palmTop, maxX - minX, bottom - palmTop + fw * 2, fw * 0.95);
      g.shadowBlur = 12;
      g.fill();
      g.shadowBlur = 0;
      g.stroke();

      // fingers
      for (let f = 1; f <= 5; f++) {
        const t = tips[f];
        const side = hand === 'right' ? -1 : 1;
        const baseX = f === 1 ? t.x + side * fw * 0.35 : t.x;
        const baseY = f === 1 ? knuckleY + fw * 0.9 : knuckleY;
        const w = f === 1 ? fw * 1.08 : f === 5 ? fw * 0.9 : fw;
        g.fillStyle = t.pressed ? skinOn : skin;
        g.strokeStyle = t.pressed ? '#fff' : edge;
        g.lineWidth = t.pressed ? 2.5 : 1.6;
        if (t.pressed) g.shadowBlur = 14;
        this.capsule(g, baseX, baseY, t.x, t.y, w / 2);
        g.fill();
        g.shadowBlur = 0;
        g.stroke();
        if (!t.pressed) {
          // nail hint so resting fingers still read as fingers
          g.fillStyle = `rgba(255,255,255,0.35)`;
          this.round(g, t.x - w * 0.22, t.y - w * 0.32, w * 0.44, w * 0.42, w * 0.2);
          g.fill();
        }
      }

      // finger numbers on the pressed fingertips
      for (let f = 1; f <= 5; f++) {
        const t = tips[f];
        if (!t.pressed) continue;
        const r = Math.max(9, Math.min(13, fw * 0.48));
        const cy = t.y + r * 0.2;
        g.fillStyle = hand === 'right' ? '#c83d1c' : '#ffffff';
        g.beginPath();
        g.arc(t.x, cy, r, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = hand === 'right' ? '#fff' : '#c83d1c';
        g.lineWidth = 2;
        g.stroke();
        g.fillStyle = hand === 'right' ? '#fff' : '#0a0a0a';
        g.font = `700 ${Math.round(r * 1.25)}px -apple-system, system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(String(f), t.x, cy + 0.5);
      }

      // hand label
      if (opts.label !== false) {
        const label = hand === 'right' ? 'mão direita' : 'mão esquerda';
        g.font = `600 ${Math.max(11, Math.min(14, fw * 0.6))}px -apple-system, system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const lx = (minX + maxX) / 2;
        const ly = zone > 20 ? Math.min(bottom - 12, knuckleY + (bottom - knuckleY) * 0.55) : Math.min(bottom - 10, knuckleY + fw * 0.9);
        const tw = g.measureText(label).width + 14;
        g.fillStyle = hand === 'right' ? 'rgba(190, 56, 26, 0.9)' : 'rgba(245, 245, 245, 0.92)';
        this.round(g, lx - tw / 2, ly - 10, tw, 20, 10);
        g.fill();
        g.fillStyle = hand === 'right' ? '#fff' : '#0a0a0a';
        g.fillText(label, lx, ly + 0.5);
      }
      g.restore();
    }

    capsule(g, x1, y1, x2, y2, r) {
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const nx = Math.cos(ang + Math.PI / 2) * r;
      const ny = Math.sin(ang + Math.PI / 2) * r;
      g.beginPath();
      g.moveTo(x1 + nx, y1 + ny);
      g.lineTo(x2 + nx, y2 + ny);
      g.arc(x2, y2, r, ang + Math.PI / 2, ang - Math.PI / 2, true);
      g.lineTo(x1 - nx, y1 - ny);
      g.closePath();
    }

    round(g, x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
    }
  }

  KH.GhostHands = GhostHands;
})();
