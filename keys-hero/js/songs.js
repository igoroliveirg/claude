// Song library. Every song can be played as one or more "parts":
//   melody  - you play the tune, the app accompanies you (chords, bass, drums)
//   chords  - you play the chords, the app sings the melody (plus bass, drums)
//   bass    - chords with the left hand adding the bass note
// Melodies are only included for public-domain songs. The pop pieces are chord
// progressions (which belong to nobody), played over a groove.
(function () {
  const KH = (window.KH = window.KH || {});
  const { n } = KH;

  // Right-hand voicings, all within reach of the C position so beginners move
  // only one or two fingers per chord change.
  KH.VOICINGS = {
    C: [60, 64, 67], // C E G
    G: [59, 62, 67], // B D G  (thumb slides down from C to B)
    F: [60, 65, 69], // C F A  (thumb stays on C)
    Am: [60, 64, 69], // C E A  (only the pinky moves)
    Em: [59, 64, 67], // B E G
    Dm: [62, 65, 69], // D F A
    D: [57, 62, 66], // A D F#
    Dm7: [62, 65, 69, 72],
    G7: [59, 62, 65, 67],
    Cmaj7: [60, 64, 67, 71],
  };
  const ROOT_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const rootPc = (sym) => ROOT_PC[sym[0]];
  // Low bass note for a chord symbol (octave 2, so it sits under the hands).
  const bassNote = (sym, oct = 2) => (oct + 1) * 12 + rootPc(sym);

  // "E4:1 D4 C4:2 -:1"  ('-' = rest, number = beats, default 1)
  function parseMelody(spec) {
    const out = [];
    let t = 0;
    for (const tok of spec.trim().split(/\s+/)) {
      const [note, b = '1'] = tok.split(':');
      const beats = parseFloat(b);
      if (note !== '-') out.push({ t, notes: [n(note)], dur: beats });
      t += beats;
    }
    return { events: out, length: t };
  }

  // "C:4 G:2 C:2 -:3"  -> chord segments
  function parseChords(spec) {
    const out = [];
    let t = 0;
    for (const tok of spec.trim().split(/\s+/)) {
      const [sym, b = '4'] = tok.split(':');
      const beats = parseFloat(b);
      if (sym !== '-') out.push({ t, sym, beats });
      t += beats;
    }
    return { segs: out, length: t };
  }
  const rep = (s, k) => Array(k).fill(s).join(' ');

  const S = [];
  const song = (o) => S.push(o);

  // ---------- warm-up drill ----------
  song({
    id: 'drill-c',
    hidden: true,
    title: 'Caça ao Dó',
    emoji: '🧭',
    origin: 'Exercício: encontre todos os Dós',
    bpm: 70,
    meter: 4,
    melody: 'C4:2 C4:2 C3:2 C3:2 C5:2 C5:2 C4:2 C4:2 C3:2 C4:2 C5:2 C4:2',
    parts: { melody: { drums: false } },
  });

  // ---------- public-domain songs (melody + chords) ----------
  song({
    id: 'mary',
    title: 'Maria Tinha um Carneirinho',
    emoji: '🐑',
    origin: 'Canção tradicional (Mary Had a Little Lamb)',
    bpm: 100,
    meter: 4,
    melody: 'E4 D4 C4 D4 E4 E4 E4:2 D4 D4 D4:2 E4 G4 G4:2 E4 D4 C4 D4 E4 E4 E4 E4 D4 D4 E4 D4 C4:4',
    chords: 'C:4 C:4 G:4 C:4 C:4 C:4 G:4 C:4',
    parts: { melody: {}, chords: { bpm: 84 } },
  });
  song({
    id: 'ode',
    title: 'Ode à Alegria',
    emoji: '🎼',
    origin: 'Beethoven, 9ª Sinfonia',
    bpm: 96,
    meter: 4,
    melody:
      'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:0.5 D4:2 ' +
      'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2',
    chords: 'C:4 G:4 C:4 G:4 C:4 G:4 C:4 G:2 C:2',
    parts: { melody: {}, chords: { bpm: 84 } },
  });
  song({
    id: 'jacques',
    title: 'Frère Jacques',
    emoji: '🔔',
    origin: 'Canção tradicional francesa (Irmão Jacó)',
    bpm: 100,
    meter: 4,
    melody:
      'C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4:2 E4 F4 G4:2 ' +
      'G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 C4 G3 C4:2 C4 G3 C4:2',
    chords: rep('C:4', 8),
    parts: { melody: {}, chords: { bpm: 88 } },
  });
  song({
    id: 'twinkle',
    title: 'Brilha, Brilha Estrelinha',
    emoji: '⭐',
    origin: 'Canção tradicional',
    bpm: 96,
    meter: 4,
    melody:
      'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 ' +
      'G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 ' +
      'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2',
    chords:
      'C:4 F:2 C:2 F:2 C:2 G:2 C:2 ' +
      'C:2 F:2 C:2 G:2 C:2 F:2 C:2 G:2 ' +
      'C:4 F:2 C:2 F:2 C:2 G:2 C:2',
    parts: { melody: {}, chords: { bpm: 80 } },
  });
  song({
    id: 'parabens',
    title: 'Parabéns pra Você',
    emoji: '🎂',
    origin: 'Melodia tradicional (Happy Birthday)',
    bpm: 100,
    meter: 3,
    melody:
      '-:2 G4:0.75 G4:0.25 A4 G4 C5 B4:2 G4:0.75 G4:0.25 A4 G4 D5 C5:2 G4:0.75 G4:0.25 ' +
      'G5 E5 C5 B4 A4 F5:0.75 F5:0.25 E5 C5 D5 C5:3',
    chords: '-:3 C:3 G:3 G:3 C:3 C:3 F:3 C:2 G:1 C:3',
    parts: { chords: { bpm: 92 } }, // melody goes above the MPK's 25 keys
  });
  song({
    id: 'jingle',
    title: 'Jingle Bells',
    emoji: '🔔',
    origin: 'James Lord Pierpont, 1857 (Bate o Sino)',
    bpm: 120,
    meter: 4,
    melody:
      'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4 D4 E4:4 F4 F4 F4 F4 F4 E4 E4 E4:0.5 E4:0.5 E4 D4 D4 E4 D4:2 G4:2 ' +
      'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4 D4 E4:4 F4 F4 F4 F4 F4 E4 E4 E4:0.5 E4:0.5 G4 G4 F4 D4 C4:4',
    chords: 'C:4 C:4 C:4 C:4 F:4 C:4 G:4 G:4 C:4 C:4 C:4 C:4 F:4 C:4 G:4 C:4',
    parts: { melody: { bpm: 108 }, chords: { bpm: 104 } },
  });

  // ---------- grooves: famous progressions (no melody) ----------
  song({
    id: 'blues',
    title: 'Blues de 12 Compassos',
    emoji: '🎸',
    origin: 'A base do blues e do rock’n’roll (I–IV–V)',
    bpm: 92,
    meter: 4,
    swing: true,
    chords: 'C:4 C:4 C:4 C:4 F:4 F:4 C:4 C:4 G:4 F:4 C:4 G:4 C:4',
    parts: { chords: { every: 2 } },
  });
  song({
    id: 'pop4',
    title: 'Os Quatro Mágicos',
    emoji: '✨',
    origin: 'I–V–vi–IV: a progressão de centenas de sucessos pop',
    bpm: 80,
    meter: 4,
    chords: rep('C:4 G:4 Am:4 F:4', 4),
    parts: { chords: { every: 4 }, bass: { every: 4, bpm: 70 } },
  });
  song({
    id: 'fifties',
    title: 'Progressão Anos 50',
    emoji: '🕺',
    origin: 'I–vi–IV–V: o som do doo-wop e das baladas clássicas',
    bpm: 84,
    meter: 4,
    chords: rep('C:4 Am:4 F:4 G:4', 3) + ' C:4',
    parts: { chords: { every: 2 } },
  });
  song({
    id: 'sadpop',
    title: 'Pop Triste',
    emoji: '🌧️',
    origin: 'vi–IV–I–V: os mesmos quatro acordes, começando no menor',
    bpm: 88,
    meter: 4,
    chords: rep('Am:4 F:4 C:4 G:4', 3) + ' Am:4',
    parts: { chords: { every: 2 } },
  });
  song({
    id: 'escada',
    title: 'Escada de Dó',
    emoji: '🪜',
    origin: 'Os acordes do tom de Dó, um degrau de cada vez',
    bpm: 76,
    meter: 4,
    chords: 'C:4 Dm:4 Em:4 F:4 G:4 Am:4 G:4 C:4 F:4 Em:4 Dm:4 C:4',
    parts: { chords: { every: 4 } },
  });
  song({
    id: 'canon',
    title: 'Cânone de Pachelbel',
    emoji: '🎻',
    origin: 'Johann Pachelbel, c. 1700: a progressão mais copiada da história',
    bpm: 72,
    meter: 4,
    chords: rep('C:4 G:4 Am:4 Em:4 F:4 C:4 F:4 G:4', 2) + ' C:4',
    parts: { chords: { every: 4 } },
  });
  song({
    id: 'pop4g',
    title: 'Quatro Mágicos em Sol',
    emoji: '🔑',
    origin: 'I–V–vi–IV no tom de Sol: G D Em C',
    bpm: 84,
    meter: 4,
    chords: rep('G:4 D:4 Em:4 C:4', 3) + ' G:4',
    parts: { chords: { every: 2 } },
  });
  song({
    id: 'jazz',
    title: 'ii–V–I: Jazz e Bossa',
    emoji: '🎷',
    origin: 'Dm7 → G7 → Cmaj7: a espinha dorsal do jazz e da bossa nova',
    bpm: 72,
    meter: 4,
    swing: true,
    chords: rep('Dm7:4 G7:4 Cmaj7:8', 3),
    parts: { chords: { every: 2 } },
  });
  song({
    id: 'final',
    title: 'Jam Final',
    emoji: '🏆',
    origin: 'Anos 50 + Pop Triste, mais rápido',
    bpm: 96,
    meter: 4,
    chords: rep('C:4 Am:4 F:4 G:4', 2) + ' ' + rep('Am:4 F:4 C:4 G:4', 2) + ' C:4',
    parts: { chords: { every: 2 } },
  });

  KH.SONGS = S;
  KH.songById = (id) => S.find((s) => s.id === id);

  const PART_NAMES = { melody: 'Melodia', chords: 'Acordes', bass: 'Acordes + baixo' };
  KH.PART_NAMES = PART_NAMES;

  // Build a playable item for "songId:part".
  KH.buildSong = function (key) {
    const [id, part] = key.split(':');
    const s = KH.songById(id);
    if (!s || !s.parts[part]) return null;
    const opt = s.parts[part];
    const bpm = opt.bpm || s.bpm;
    const meter = s.meter || 4;
    const mel = s.melody ? parseMelody(s.melody) : null;
    const ch = s.chords ? parseChords(s.chords) : null;
    const length = Math.max(mel ? mel.length : 0, ch ? ch.length : 0);
    const events = [];
    const backing = [];
    const chordSyms = ch ? [...new Set(ch.segs.map((x) => x.sym))] : [];

    if (part === 'melody') {
      events.push(...mel.events.map((e) => ({ ...e })));
      // accompaniment: soft pad chords (or nothing for drills)
      if (ch) for (const sg of ch.segs) backing.push({ t: sg.t, kind: 'pad', notes: KH.VOICINGS[sg.sym].map((m) => m - 12), dur: sg.beats });
    } else {
      const every = opt.every || meter;
      for (const sg of ch.segs) {
        const v = KH.VOICINGS[sg.sym];
        const hits = Math.max(1, Math.round(sg.beats / every));
        const step = sg.beats / hits;
        for (let h = 0; h < hits; h++) {
          const ev = { t: sg.t + h * step, notes: v.slice(), label: sg.sym, dur: step, chord: true };
          if (part === 'bass') {
            // left hand: the root in the low octave, below the right-hand chord
            ev.notes = [bassNote(sg.sym, 3)].concat(v);
            ev.bassPc = rootPc(sg.sym);
            ev.label = sg.sym + ' + baixo';
          }
          events.push(ev);
        }
      }
      // the app sings the melody while you play the chords
      if (mel) for (const e of mel.events) backing.push({ t: e.t, kind: 'lead', notes: e.notes, dur: e.dur });
    }

    // bass line + drums (skipped for the drill and for melody-only practice without chords)
    const drums = opt.drums !== false && !!ch;
    if (ch && part !== 'bass') {
      for (const sg of ch.segs) {
        const root = bassNote(sg.sym);
        for (let b = 0; b < sg.beats; b += 2) {
          const note = b % 4 === 0 ? root : root + 7;
          backing.push({ t: sg.t + b, kind: 'bass', notes: [note], dur: Math.min(2, sg.beats - b) * 0.9 });
        }
      }
    }
    if (drums) {
      const first = ch.segs.length ? ch.segs[0].t : 0;
      for (let b = Math.ceil(first); b < length; b++) {
        const inBar = b % meter;
        if (inBar === 0) backing.push({ t: b, kind: 'kick' });
        if (meter === 4 && inBar === 2) backing.push({ t: b, kind: 'kick', vel: 0.7 });
        if ((meter === 4 && (inBar === 1 || inBar === 3)) || (meter === 3 && inBar !== 0)) backing.push({ t: b, kind: 'snare', vel: meter === 3 ? 0.5 : 0.8 });
        backing.push({ t: b, kind: 'hat' });
        backing.push({ t: b + (s.swing ? 0.66 : 0.5), kind: 'hat', vel: 0.6 });
      }
    }
    backing.sort((a, b) => a.t - b.t);

    return {
      key,
      id,
      part,
      title: s.title,
      emoji: s.emoji,
      origin: s.origin,
      hidden: !!s.hidden,
      chords: chordSyms,
      partName: PART_NAMES[part],
      song: { bpm, meter, events, backing, hasDrums: drums },
    };
  };
})();
