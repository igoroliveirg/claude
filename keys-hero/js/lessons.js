// The curriculum. Order follows the fastest beginner path recommended by
// piano teachers: find C -> five-finger position -> triads (skip-a-key) ->
// the major/minor formulas -> I-IV-V -> the "4 magic chords" I-V-vi-IV ->
// inversions (so the hand barely moves) -> left-hand bass -> new key -> 7ths.
(function () {
  const KH = (window.KH = window.KH || {});
  const { n, chord } = KH;

  // "E4:1 D4:1 C4:2 -:1"  ('-' is a rest, number = beats)
  function melody(spec) {
    const events = [];
    let t = 0;
    for (const tok of spec.trim().split(/\s+/)) {
      const [note, beats = '1'] = tok.split(':');
      const b = parseFloat(beats);
      if (note !== '-') events.push({ t, notes: [n(note)], dur: b });
      t += b;
    }
    return events;
  }

  // [[chordObj, beats, hits], ...] -> events. Hits are spread evenly across the beats.
  function prog(items, opts = {}) {
    const events = [];
    let t = opts.start || 0;
    for (const [c, beats = 4, hits = 1, extra = {}] of items) {
      const step = beats / hits;
      for (let h = 0; h < hits; h++) {
        events.push({ t: t + h * step, notes: c.notes.slice(), label: c.label, dur: step, chord: true, ...extra });
      }
      t += beats;
    }
    return events;
  }

  const cat = (...lists) => {
    const out = [];
    let offset = 0;
    for (const l of lists) {
      if (typeof l === 'number') { offset += l; continue; }
      let end = 0;
      for (const e of l) {
        out.push({ ...e, t: e.t + offset });
        end = Math.max(end, e.t + e.dur);
      }
      offset += end;
    }
    return out;
  };

  const repeat = (list, times) => cat(...Array(times).fill(list));

  // Handy chords (voiced around middle C so they fit the MPK's 25 keys).
  const C = chord('C4'), F = chord('F4'), G = chord('G3');
  const Am = chord('A3', 'm'), Dm = chord('D4', 'm'), Em = chord('E4', 'm');
  const Cm = chord('C4', 'm');
  // Inversions that keep the hand still around C
  const G_B = { notes: [n('B3'), n('D4'), n('G4')], label: 'G' };
  const Am_low = { notes: [n('A3'), n('C4'), n('E4')], label: 'Am' };
  const F_A = { notes: [n('A3'), n('C4'), n('F4')], label: 'F' };
  const C_root = { notes: [n('C4'), n('E4'), n('G4')], label: 'C' };
  // Key of G, smooth voicings
  const Gk = { notes: [n('B3'), n('D4'), n('G4')], label: 'G' };
  const Dk = { notes: [n('A3'), n('D4'), n('F#4')], label: 'D' };
  const Emk = { notes: [n('B3'), n('E4'), n('G4')], label: 'Em' };
  const Ck = { notes: [n('C4'), n('E4'), n('G4')], label: 'C' };
  // Sevenths (ii-V-I)
  const Dm7 = { notes: [n('D4'), n('F4'), n('A4'), n('C5')], label: 'Dm7' };
  const G7 = { notes: [n('B3'), n('D4'), n('F4'), n('G4')], label: 'G7' };
  const Cmaj7 = { notes: [n('C4'), n('E4'), n('G4'), n('B4')], label: 'Cmaj7' };

  // Left hand bass + right hand chord
  const withBass = (bass, c) => ({ notes: [n(bass)].concat(c.notes), label: c.label + ' + bass', bassPc: KH.mod12(n(bass)) });

  const L = [];

  // ---------------- WORLD 1 ----------------
  L.push({
    id: 'find-c',
    world: 1,
    title: 'Find C',
    emoji: '🧭',
    goal: 'Find the note C anywhere on your MPK Mini',
    slides: [
      {
        title: 'Welcome to the keyboard!',
        text: 'Your <b>MPK Mini</b> has <b>25 keys</b>: two full octaves plus one. Don\'t try to memorise every key. Look at the <b>black keys</b> instead: they come in <b>groups of 2</b> and <b>groups of 3</b>. That pattern is your map.',
        keys: [49, 51, 61, 63],
        keys2: [54, 56, 58, 66, 68, 70],
      },
      {
        title: 'Meet C — your home base',
        text: '<b>C</b> is always the white key just to the <b>left of the group of 2 black keys</b>. Your MPK Mini has three of them. The one in the middle is <b>Middle C</b>.',
        keys: [48, 60, 72],
        play: [60],
      },
      {
        title: 'Your turn: press any C',
        text: 'Find the two black keys and press the white key just left of them.',
        tryIt: [{ notes: [60] }],
      },
      {
        title: 'Octaves',
        text: 'Every <b>12 keys</b> the pattern repeats. Notes with the same name sound "the same", only higher or lower. That\'s an <b>octave</b>. In this game <b>any C counts as C</b>, so you can play in whatever octave feels comfortable.<br><br>💡 If notes look shifted, press <b>both Octave buttons</b> on the MPK together to reset them.',
        keys: [48, 60, 72],
        play: [48, 60, 72],
        arp: 0.35,
      },
    ],
    song: { bpm: 70, events: melody('C4:2 C4:2 C3:2 C3:2 C5:2 C5:2 C4:2 C4:2 C3:2 C4:2 C5:2 C4:2') },
  });

  L.push({
    id: 'five-fingers',
    world: 1,
    title: 'Five-Finger Position',
    emoji: '🖐️',
    goal: 'Play C D E F G with one finger per key',
    slides: [
      {
        title: 'Number your fingers',
        text: 'Pianists number fingers <b>1 to 5</b>: thumb = 1, index = 2, middle = 3, ring = 4, pinky = 5.<br><br>Put your <b>right thumb on Middle C</b> and rest one finger on each white key: <b>C D E F G</b>. This is the <b>C position</b>. Your hand won\'t need to move for a long time!',
        keys: [60, 62, 64, 65, 67],
        fingers: { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 },
        play: [60, 62, 64, 65, 67],
        arp: 0.3,
      },
      {
        title: 'Walk up the keys',
        text: 'Play each finger in order: <b>1 2 3 4 5</b>.',
        tryIt: [{ notes: [60] }, { notes: [62] }, { notes: [64] }, { notes: [65] }, { notes: [67] }],
        fingers: { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 },
      },
      {
        title: 'Now: your first song',
        text: 'Up next is <b>Mary Had a Little Lamb</b>, which only uses C, D, E and G.<br><br>Start in <b>Practice</b> mode: the notes wait for you. Then try <b>Play</b> mode for stars ⭐.',
        keys: [60, 62, 64, 67],
      },
    ],
    song: {
      bpm: 88,
      events: melody(
        'C4 D4 E4 F4 G4:2 -:2 G4 F4 E4 D4 C4:2 -:2 ' +
          'E4 D4 C4 D4 E4 E4 E4:2 D4 D4 D4:2 E4 G4 G4:2 ' +
          'E4 D4 C4 D4 E4 E4 E4 E4 D4 D4 E4 D4 C4:4'
      ),
    },
  });

  L.push({
    id: 'ode-to-joy',
    world: 1,
    title: 'Ode to Joy',
    emoji: '🎼',
    goal: 'Play a famous melody using only the five-finger position',
    slides: [
      {
        title: 'Beethoven, five fingers',
        text: 'Beethoven\'s <b>Ode to Joy</b> fits under your hand without moving it: thumb on C, pinky on G. Listen first, then play along.',
        keys: [60, 62, 64, 65, 67],
        fingers: { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 },
        play: [64, 64, 65, 67, 67, 65, 64, 62],
        arp: 0.35,
      },
    ],
    song: {
      bpm: 92,
      events: melody(
        'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:0.5 D4:2 ' +
          'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2'
      ),
    },
  });

  // ---------------- WORLD 2 ----------------
  L.push({
    id: 'c-major',
    world: 2,
    title: 'Your First Chord: C',
    emoji: '🎹',
    goal: 'Play C major: C + E + G together',
    slides: [
      {
        title: 'What is a chord?',
        text: 'A <b>chord</b> is 3 or more notes played <b>at the same time</b>. The basic one is a <b>triad</b>, which has 3 notes.<br><br>The trick: <b>play one, skip one, play one, skip one, play one</b>.',
        keys: [60, 64, 67],
        keys2: [62, 65],
        legend2: 'skipped',
      },
      {
        title: 'C major = C · E · G',
        text: 'Start on C, skip D, play E, skip F, play G. Use fingers <b>1 · 3 · 5</b> (thumb, middle, pinky). Hear how bright and happy it sounds:',
        keys: [60, 64, 67],
        fingers: { 60: 1, 64: 3, 67: 5 },
        play: [60, 64, 67],
      },
      {
        title: 'Play C major!',
        text: 'Press all three keys <b>together</b>: C, E and G.',
        tryIt: [{ notes: [60, 64, 67] }],
        fingers: { 60: 1, 64: 3, 67: 5 },
      },
      {
        title: 'Broken chords',
        text: 'Playing the chord notes one at a time is called an <b>arpeggio</b> (a "broken chord"). The song mixes both: broken, then block chords.',
        keys: [60, 64, 67],
        play: [60, 64, 67, 72],
        arp: 0.25,
      },
    ],
    song: {
      bpm: 80,
      events: cat(
        melody('C4 E4 G4 E4'),
        prog([[C, 2, 1], [C, 2, 1], [C, 4, 1]]),
        melody('C4 E4 G4 E4 C4 E4 G4:2'),
        prog([[C, 2, 1], [C, 2, 1], [C, 2, 1], [C, 2, 1]])
      ),
    },
  });

  L.push({
    id: 'major-formula',
    world: 2,
    title: 'The Major Formula: F & G',
    emoji: '🧪',
    goal: 'Build any major chord with "4 + 3"',
    slides: [
      {
        title: 'Half steps',
        text: 'A <b>half step</b> is the very next key, black <i>or</i> white. Count from C up to E: C♯, D, E♭, E. That\'s <b>4 half steps</b>. From E to G is <b>3 half steps</b>.',
        keys: [60, 64, 67],
        keys2: [61, 62, 63, 65, 66],
        legend2: 'counted half steps',
      },
      {
        title: 'Major chord = Root + 4 + 3',
        text: 'This recipe works from <b>any</b> key. Start on <b>F</b>: count 4 up to A, then 3 up to C. That gives <b>F major = F · A · C</b>.',
        keys: F.notes,
        play: F.notes,
      },
      {
        title: 'Play F major',
        text: 'Thumb on F, middle finger on A, pinky on C.',
        tryIt: [{ notes: F.notes }],
      },
      {
        title: 'G major = G · B · D',
        text: 'Same recipe from <b>G</b>: G, then 4 up to B, then 3 up to D.',
        keys: G.notes,
        play: G.notes,
      },
      {
        title: 'Play G major',
        text: 'Now you know 3 chords: <b>C, F and G</b>!',
        tryIt: [{ notes: G.notes }],
      },
    ],
    song: { bpm: 72, events: repeat(prog([[C, 4, 2], [F, 4, 2], [C, 4, 2], [G, 4, 2]]), 2) },
  });

  L.push({
    id: 'three-chord-trick',
    world: 2,
    title: 'The 3-Chord Trick (12-Bar Blues)',
    emoji: '🎸',
    goal: 'Use I–IV–V to play a whole 12-bar blues',
    slides: [
      {
        title: 'Chord numbers: I, IV, V',
        text: 'Number the notes of the C scale: C=1, D=2, E=3, <b>F=4</b>, <b>G=5</b>... Musicians call the chords on 1, 4 and 5 the <b>I, IV and V</b> chords. In C they are <b>C, F, G</b>, the 3 you just learned.<br><br>Thousands of rock\'n\'roll, blues, folk and country songs use <b>only these three</b>.',
        keys: [60, 65, 67],
      },
      {
        title: 'The 12-bar blues',
        text: 'The classic pattern, one chord per bar:<br><b>C C C C · F F C C · G F C G</b><br><br>Count "1-2-3-4" and play the chord on <b>1</b> and <b>3</b>.',
        keys: C.notes,
        play: C.notes,
      },
    ],
    song: {
      bpm: 90,
      events: prog([C, C, C, C, F, F, C, C, G, F, C, G].map((c) => [c, 4, 2]).concat([[C, 4, 1]])),
    },
  });

  // ---------------- WORLD 3 ----------------
  L.push({
    id: 'minor-chords',
    world: 3,
    title: 'Minor Chords: the Sad Sound',
    emoji: '🌧️',
    goal: 'Turn major into minor, then play Am, Dm, Em',
    slides: [
      {
        title: 'Major → Minor',
        text: 'Take <b>C major</b> (C · E · G) and move the <b>middle note down one half step</b>: C · <b>E♭</b> · G. That\'s <b>C minor</b>. Hear the difference: major then minor.',
        keys: Cm.notes,
        play: [60, 64, 67],
        play2: Cm.notes,
      },
      {
        title: 'Minor formula = Root + 3 + 4',
        text: 'Major is <b>4 + 3</b>. Minor is the reverse: <b>3 + 4</b>. One half step changes happy into sad!',
        tryIt: [{ notes: [60, 64, 67] }, { notes: Cm.notes }],
      },
      {
        title: 'Free minor chords: Am, Dm, Em',
        text: 'Use the skip-one trick on <b>A, D or E</b> with only white keys, and you get <b>minor</b> chords automatically:<br><b>Am = A C E · Dm = D F A · Em = E G B</b>',
        keys: Am.notes,
        play: Am.notes,
      },
      {
        title: 'Play Am, Dm, Em',
        text: 'One after another.',
        tryIt: [{ notes: Am.notes }, { notes: Dm.notes }, { notes: Em.notes }],
      },
    ],
    song: { bpm: 70, events: prog([[Am, 4, 2], [Dm, 4, 2], [Am, 4, 2], [Em, 4, 2], [Am, 4, 2], [Dm, 4, 2], [Em, 4, 2], [Am, 4, 1]]) },
  });

  L.push({
    id: 'magic-four',
    world: 3,
    title: 'The Magic Four: C G Am F',
    emoji: '✨',
    goal: 'Play the I–V–vi–IV progression behind hundreds of pop hits',
    slides: [
      {
        title: 'The most famous progression in pop',
        text: '<b>C → G → Am → F</b> (the <b>I–V–vi–IV</b>) is behind songs like <i>Let It Be</i>, <i>Don\'t Stop Believin\'</i>, <i>With or Without You</i> and <i>Someone Like You</i>. Learn these 4 chords and you can play along with a huge pile of songs.',
        keys: [60, 67, 69, 65],
        play: [60, 64, 67],
      },
      {
        title: 'Listen to the loop',
        text: 'Each chord lasts 4 beats. Listen to how it loops back to C.',
        keys: C.notes,
        demo: [C.notes, G.notes, Am.notes, F.notes],
      },
      {
        title: 'Try the loop',
        text: 'Play <b>C, G, Am, F</b>. Take your time.',
        tryIt: [{ notes: C.notes }, { notes: G.notes }, { notes: Am.notes }, { notes: F.notes }],
      },
    ],
    song: { bpm: 76, events: repeat(prog([[C, 4, 2], [G, 4, 2], [Am, 4, 2], [F, 4, 2]]), 3) },
  });

  L.push({
    id: 'inversions',
    world: 3,
    title: 'Inversions: Lazy Hands',
    emoji: '😎',
    goal: 'Play the Magic Four without jumping your hand',
    slides: [
      {
        title: 'Same notes, new order',
        text: 'A chord is still the same chord if you <b>shuffle the order of its notes</b>. That\'s called an <b>inversion</b>. G major can be played <b>B · D · G</b> instead of G · B · D. Same chord, but much closer to C!',
        keys: G_B.notes,
        play: G_B.notes,
      },
      {
        title: 'The lazy-hand Magic Four',
        text: 'Keep your hand around Middle C:<br><b>C</b> = C E G &nbsp;→&nbsp; <b>G</b> = B D G &nbsp;→&nbsp; <b>Am</b> = A C E &nbsp;→&nbsp; <b>F</b> = A C F<br>Only 1 or 2 fingers move each time. Pros call this <b>voice leading</b>.',
        keys: C_root.notes,
        demo: [C_root.notes, G_B.notes, Am_low.notes, F_A.notes],
      },
      {
        title: 'Try it',
        text: 'Watch how little your hand moves.',
        tryIt: [{ notes: C_root.notes }, { notes: G_B.notes }, { notes: Am_low.notes }, { notes: F_A.notes }],
      },
    ],
    song: { bpm: 88, events: repeat(prog([[C_root, 4, 2], [G_B, 4, 2], [Am_low, 4, 2], [F_A, 4, 2]]), 3) },
  });

  // ---------------- WORLD 4 ----------------
  L.push({
    id: 'left-hand-bass',
    world: 4,
    title: 'Two Hands: Add the Bass',
    emoji: '🙌',
    goal: 'Left hand plays the root low, right hand plays the chord',
    slides: [
      {
        title: 'Bass makes it big',
        text: 'Your <b>left hand</b> plays the <b>root note</b> (the chord\'s name) low on the left side of the MPK. Your <b>right hand</b> plays the chord. Suddenly you sound like a band!',
        keys: withBass('C3', C_root).notes,
        play: withBass('C3', C_root).notes,
      },
      {
        title: 'Bass notes for the Magic Four',
        text: 'Left hand: <b>C → G → A → F</b>. In this lesson the game checks that your <b>lowest</b> note is the right bass note.',
        keys: [n('C3'), n('G3'), n('A3'), n('F3')],
        play: [n('C3'), n('G3'), n('A3'), n('F3')],
        arp: 0.5,
      },
      {
        title: 'Try C with bass',
        text: 'Left hand on the low C, right hand on C E G.',
        tryIt: [{ notes: withBass('C3', C_root).notes, bassPc: 0 }],
      },
    ],
    song: {
      bpm: 68,
      events: repeat(
        prog([
          [withBass('C3', C_root), 4, 1],
          [withBass('G3', { notes: [n('B3'), n('D4'), n('G4')], label: 'G' }), 4, 1],
          [withBass('A3', { notes: [n('C4'), n('E4'), n('A4')], label: 'Am' }), 4, 1],
          [withBass('F3', { notes: [n('A3'), n('C4'), n('F4')], label: 'F' }), 4, 1],
        ]).map((e) => ({ ...e, bassPc: KH.mod12(e.notes[0]) })),
        3
      ),
    },
  });

  L.push({
    id: 'key-of-g',
    world: 4,
    title: 'New Key: G Major',
    emoji: '🔑',
    goal: 'Play the Magic Four in G: G D Em C (with a black key!)',
    slides: [
      {
        title: 'Move the whole family',
        text: 'The I–V–vi–IV pattern works in <b>every key</b>. In <b>G</b> the Magic Four are <b>G → D → Em → C</b>.',
        keys: Gk.notes,
        demo: [Gk.notes, Dk.notes, Emk.notes, Ck.notes],
      },
      {
        title: 'Your first black key: D major',
        text: 'Use the formula <b>4 + 3</b> from D: D → <b>F♯</b> → A. The F♯ is a black key. Here we play it as <b>A · D · F♯</b> (an inversion) so your hand stays put.',
        keys: Dk.notes,
        play: Dk.notes,
      },
      {
        title: 'Try G → D → Em → C',
        text: 'Smooth voicings: only one or two fingers move.',
        tryIt: [{ notes: Gk.notes }, { notes: Dk.notes }, { notes: Emk.notes }, { notes: Ck.notes }],
      },
    ],
    song: { bpm: 84, events: repeat(prog([[Gk, 4, 2], [Dk, 4, 2], [Emk, 4, 2], [Ck, 4, 2]]), 3) },
  });

  L.push({
    id: 'sevenths',
    world: 4,
    title: 'Seventh Chords: Add Colour',
    emoji: '🎷',
    goal: 'Play the jazzy ii–V–I: Dm7 → G7 → Cmaj7',
    slides: [
      {
        title: 'One more skip = a 7th chord',
        text: 'Keep stacking: play one, skip one... with <b>4 notes</b>: 1-3-5-<b>7</b>. <b>Cmaj7 = C E G B</b> sounds dreamy, like lo-fi and neo-soul.',
        keys: Cmaj7.notes,
        play: Cmaj7.notes,
      },
      {
        title: 'Three flavours',
        text: '<b>maj7</b> = dreamy · <b>7</b> (dominant) = bluesy, wants to move · <b>m7</b> = smooth and mellow.<br><br>The <b>ii–V–I</b> (<b>Dm7 → G7 → Cmaj7</b>) is the backbone of jazz.',
        keys: Dm7.notes,
        demo: [Dm7.notes, G7.notes, Cmaj7.notes],
      },
      {
        title: 'Try the ii–V–I',
        text: 'Four fingers each time.',
        tryIt: [{ notes: Dm7.notes }, { notes: G7.notes }, { notes: Cmaj7.notes }],
      },
    ],
    song: { bpm: 72, events: repeat(prog([[Dm7, 4, 2], [G7, 4, 2], [Cmaj7, 8, 2]]), 2) },
  });

  L.push({
    id: 'final-jam',
    world: 4,
    title: 'Final Jam',
    emoji: '🏆',
    goal: 'Mix everything: major, minor, inversions, faster!',
    slides: [
      {
        title: 'Boss level',
        text: 'Two classic loops back to back:<br>• the <b>50s progression</b> C → Am → F → G<br>• the <b>sad pop</b> loop Am → F → C → G<br><br>Same 4 chords, different order, different mood. Ready?',
        keys: C_root.notes,
        demo: [C_root.notes, Am_low.notes, F_A.notes, G_B.notes],
      },
    ],
    song: {
      bpm: 96,
      events: cat(
        repeat(prog([[C_root, 4, 2], [Am_low, 4, 2], [F_A, 4, 2], [G_B, 4, 2]]), 2),
        repeat(prog([[Am_low, 4, 2], [F_A, 4, 2], [C_root, 4, 2], [G_B, 4, 2]]), 2),
        prog([[C_root, 4, 1]])
      ),
    },
  });

  KH.WORLDS = {
    1: { name: 'Meet the Keys', color: '#4fd1c5' },
    2: { name: 'First Chords', color: '#f6ad55' },
    3: { name: 'Major vs Minor', color: '#b794f4' },
    4: { name: 'Level Up', color: '#fc8181' },
  };
  KH.LESSONS = L;
})();
