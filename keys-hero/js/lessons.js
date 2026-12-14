// The curriculum, built around songs: every lesson teaches one small thing
// and immediately pays off with real songs you can play with it.
//   melodies with five fingers -> C (one chord = a whole song) -> G (two
//   chords = more songs) -> F (three chords = hundreds of songs) -> Am (the
//   pop progression) -> Dm/Em -> left-hand bass -> key of G -> sevenths.
(function () {
  const KH = (window.KH = window.KH || {});
  const { n } = KH;
  const V = KH.VOICINGS;
  const F5 = { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 };
  const withBass = (bass, notes) => [n(bass)].concat(notes);

  const L = [];

  // ---------------- WORLD 1: melodies ----------------
  L.push({
    id: 'find-c',
    world: 1,
    title: 'Encontre o Dó (C)',
    emoji: '🧭',
    goal: 'Achar o Dó em qualquer lugar do teclado',
    teaches: [],
    slides: [
      {
        title: 'Seu mapa: as teclas pretas',
        text: 'Não tente decorar as 25 teclas. Olhe para as <b>teclas pretas</b>: elas vêm em <b>grupos de 2</b> e <b>grupos de 3</b>. Esse padrão é o seu mapa.',
        hands: false,
        keys: [49, 51, 61, 63],
        keys2: [54, 56, 58, 66, 68, 70],
      },
      {
        title: 'O Dó (C) é a sua casa',
        text: 'O <b>Dó (C)</b> é a tecla branca logo <b>à esquerda do grupo de 2 pretas</b>. Seu MPK tem três Dós, e <b>qualquer um vale</b>.<br><br>Nas cifras: <b>C</b> = Dó · <b>D</b> = Ré · <b>E</b> = Mi · <b>F</b> = Fá · <b>G</b> = Sol · <b>A</b> = Lá · <b>B</b> = Si.',
        hands: false,
        keys: [48, 60, 72],
        play: [48, 60, 72],
        arp: 0.35,
      },
      {
        title: 'Sua vez: aperte um Dó',
        text: 'Ache as duas pretas e aperte a branca logo à esquerda. A <b>mão fantasma</b> mostra o dedo.',
        tryIt: [{ notes: [60] }],
      },
    ],
    songs: ['drill-c:melody'],
  });

  L.push({
    id: 'five-fingers',
    world: 1,
    title: 'Cinco Dedos, Primeiras Músicas',
    emoji: '🖐️',
    goal: 'Tocar melodias famosas sem mexer a mão',
    teaches: [],
    slides: [
      {
        title: 'Um dedo em cada tecla',
        text: 'Dedos numerados: polegar = <b>1</b> … mínimo = <b>5</b>. Polegar direito no <b>Dó central</b> e um dedo em cada branca: <b>C D E F G</b>. Com só isso você já toca músicas de verdade, e a banda toca junto.',
        keys: [60, 62, 64, 65, 67],
        fingers: F5,
        play: [60, 62, 64, 65, 67],
        arp: 0.3,
      },
      {
        title: 'Aqueça: 1 2 3 4 5',
        text: 'Toque cada dedo em ordem.',
        tryIt: [{ notes: [60] }, { notes: [62] }, { notes: [64] }, { notes: [65] }, { notes: [67] }],
        fingers: F5,
      },
    ],
    songs: ['mary:melody', 'ode:melody'],
  });

  L.push({
    id: 'melodies',
    world: 1,
    title: 'Saindo da Posição',
    emoji: '⭐',
    goal: 'Esticar um dedo para fora dos cinco e tocar mais músicas',
    teaches: [],
    slides: [
      {
        title: 'Uma tecla a mais',
        text: 'Muitas melodias pedem <b>só uma nota fora</b> da posição. Em <b>Brilha, Brilha Estrelinha</b> o mínimo estica até o <b>Lá (A)</b>. Em <b>Frère Jacques</b> o polegar desce até o <b>Sol grave (G)</b>. A mão fantasma mostra quando esticar.',
        keys: [55, 60, 62, 64, 65, 67, 69],
        keys2: [55, 69],
        legend2: 'notas fora',
        play: [60, 60, 67, 67, 69, 69, 67],
        arp: 0.32,
      },
    ],
    songs: ['twinkle:melody', 'jacques:melody', 'jingle:melody'],
  });

  // ---------------- WORLD 2: chords that play songs ----------------
  L.push({
    id: 'c-major',
    world: 2,
    title: 'Um Acorde, Uma Música Inteira',
    emoji: '🎹',
    goal: 'Aprender Dó maior (C) e acompanhar uma música só com ele',
    teaches: ['C'],
    slides: [
      {
        title: 'Acorde = notas juntas',
        text: 'Um <b>acorde</b> é 3 notas tocadas <b>ao mesmo tempo</b>. A receita: <b>toca uma, pula uma, toca uma, pula uma, toca uma</b>.<br><br><b>C (Dó maior) = C · E · G</b>, dedos <b>1 · 3 · 5</b>.',
        keys: V.C,
        keys2: [62, 65],
        legend2: 'puladas',
        fingers: { 60: 1, 64: 3, 67: 5 },
        play: V.C,
      },
      {
        title: 'Toque C!',
        text: 'As três teclas <b>juntas</b>.',
        tryIt: [{ notes: V.C }],
        fingers: { 60: 1, 64: 3, 67: 5 },
      },
      {
        title: 'Agora você é a banda',
        text: '<b>Frère Jacques</b> usa <b>um acorde só</b> do começo ao fim. Você toca o C e o app canta a melodia por cima.',
        keys: V.C,
        hands: false,
      },
    ],
    songs: ['jacques:chords'],
  });

  L.push({
    id: 'chord-g',
    world: 2,
    title: 'Dois Acordes: C e G',
    emoji: '🐑',
    goal: 'Trocar entre C e G e tocar Maria e Ode à Alegria',
    teaches: ['G'],
    slides: [
      {
        title: 'G sem pular com a mão',
        text: 'O Sol maior <b>(G)</b> são as notas <b>G · B · D</b>. O truque: tocar como <b>B · D · G</b>, bem pertinho do C. Do C para o G, <b>o mínimo fica no Sol</b> e os outros dois dedos descem um pouquinho.',
        keys: V.G,
        demo: [V.C, V.G, V.C, V.G],
      },
      {
        title: 'Troque: C → G → C',
        text: 'Sinta que a mão quase não sai do lugar.',
        tryIt: [{ notes: V.C }, { notes: V.G }, { notes: V.C }],
      },
    ],
    songs: ['mary:chords', 'ode:chords'],
  });

  L.push({
    id: 'chord-f',
    world: 2,
    title: 'Três Acordes: Centenas de Músicas',
    emoji: '🎂',
    goal: 'Somar o F e tocar Parabéns, Brilha Brilha, Jingle Bells e blues',
    teaches: ['F'],
    slides: [
      {
        title: 'F: o polegar nem se mexe',
        text: 'O Fá maior <b>(F)</b> são as notas <b>F · A · C</b>. Tocamos como <b>C · F · A</b>: o <b>polegar fica no Dó</b>, os outros dois sobem.<br><br>C, F e G são os acordes <b>I, IV e V</b>. Rock, blues, sertanejo, música infantil: milhares de músicas usam <b>só esses três</b>.',
        keys: V.F,
        demo: [V.C, V.F, V.C, V.G, V.C],
      },
      {
        title: 'Os três: C → F → G → C',
        text: 'Repare: cada troca move no máximo dois dedos.',
        tryIt: [{ notes: V.C }, { notes: V.F }, { notes: V.G }, { notes: V.C }],
      },
    ],
    songs: ['parabens:chords', 'twinkle:chords', 'jingle:chords', 'blues:chords'],
  });

  // ---------------- WORLD 3: major and minor ----------------
  L.push({
    id: 'minor-chords',
    world: 3,
    title: 'O Acorde Triste: Am',
    emoji: '✨',
    goal: 'Somar o Lá menor e tocar a progressão dos sucessos pop',
    teaches: ['Am'],
    slides: [
      {
        title: 'Maior = alegre · menor = triste',
        text: '<b>Am (Lá menor) = A · C · E</b>. Tocamos como <b>C · E · A</b>: a partir do C, <b>só o mínimo sobe</b> do Sol para o Lá. Escute como o clima muda:',
        keys: V.Am,
        demo: [V.C, V.Am, V.C, V.Am],
      },
      {
        title: 'Os Quatro Mágicos: C G Am F',
        text: 'Com os seus quatro acordes você toca a progressão <b>I–V–vi–IV</b>, que está por trás de uma enorme quantidade de músicas pop. Mude a ordem e muda o clima.',
        tryIt: [{ notes: V.C }, { notes: V.G }, { notes: V.Am }, { notes: V.F }],
      },
    ],
    songs: ['pop4:chords', 'fifties:chords', 'sadpop:chords'],
  });

  L.push({
    id: 'chord-dm-em',
    world: 3,
    title: 'Dm e Em: a Família Completa',
    emoji: '🎻',
    goal: 'Somar Ré menor e Mi menor e tocar o Cânone de Pachelbel',
    teaches: ['Dm', 'Em'],
    slides: [
      {
        title: 'Mais dois menores, de graça',
        text: 'A receita "toca uma, pula uma" só nas brancas dá menores automaticamente a partir de <b>D</b> e <b>E</b>:<br><b>Dm (Ré menor) = D · F · A</b> · <b>Em (Mi menor) = B · E · G</b> (tocado perto do C).<br><br>Agora você tem <b>todos</b> os acordes do tom de Dó.',
        keys: V.Dm,
        demo: [V.C, V.Dm, V.Em, V.F, V.G, V.Am],
      },
      {
        title: 'Experimente',
        text: 'Dm, depois Em.',
        tryIt: [{ notes: V.Dm }, { notes: V.Em }],
      },
    ],
    songs: ['escada:chords', 'canon:chords'],
  });

  // ---------------- WORLD 4: level up ----------------
  L.push({
    id: 'left-hand-bass',
    world: 4,
    title: 'Duas Mãos: o Baixo',
    emoji: '🙌',
    goal: 'Mão esquerda no baixo, mão direita no acorde',
    teaches: [],
    slides: [
      {
        title: 'Você vira a banda inteira',
        text: 'A <b>mão esquerda</b> toca a nota que dá nome ao acorde, no grave. A <b>direita</b> continua nos acordes. Nesta música a banda tira o baixo dela, e <b>você</b> toca ele.<br><br>Baixos dos Quatro Mágicos: <b>C → G → A → F</b>.',
        bass: true,
        keys: withBass('C3', V.C),
        play: withBass('C3', V.C),
      },
      {
        title: 'Tente C com baixo',
        text: 'Mínimo esquerdo no Dó grave, mão direita em C E G.',
        tryIt: [{ notes: withBass('C3', V.C), bassPc: 0 }],
        bass: true,
      },
    ],
    songs: ['pop4:bass'],
  });

  L.push({
    id: 'key-of-g',
    world: 4,
    title: 'Nova Tonalidade: Sol',
    emoji: '🔑',
    goal: 'Os Quatro Mágicos em Sol, com a primeira tecla preta',
    teaches: ['D'],
    slides: [
      {
        title: 'Ré maior (D): sua primeira tecla preta',
        text: 'Em <b>Sol</b> os Quatro Mágicos viram <b>G → D → Em → C</b>. Só falta o <b>D = D · F♯ · A</b>, tocado como <b>A · D · F♯</b>. O F♯ (Fá sustenido) é a tecla preta.',
        keys: V.D,
        demo: [V.G, V.D, V.Em, V.C],
      },
      {
        title: 'Tente G → D → Em → C',
        text: 'Uma ou duas teclas mudam por vez.',
        tryIt: [{ notes: V.G }, { notes: V.D }, { notes: V.Em }, { notes: V.C }],
      },
    ],
    songs: ['pop4g:chords'],
  });

  L.push({
    id: 'sevenths',
    world: 4,
    title: 'Sétimas: o Som do Jazz',
    emoji: '🎷',
    goal: 'Tocar o ii–V–I: Dm7 → G7 → Cmaj7',
    teaches: ['Dm7', 'G7', 'Cmaj7'],
    slides: [
      {
        title: 'Mais um "pula" = mais cor',
        text: 'Empilhe mais uma nota: <b>1-3-5-7</b>. <b>Cmaj7</b> soa sonhador (lo-fi, neo-soul), <b>G7</b> pede movimento, <b>Dm7</b> é aveludado.<br><br><b>Dm7 → G7 → Cmaj7</b> é a espinha dorsal do jazz e da bossa nova.',
        keys: V.Dm7,
        demo: [V.Dm7, V.G7, V.Cmaj7],
      },
      {
        title: 'Tente o ii–V–I',
        text: 'Quatro dedos de cada vez.',
        tryIt: [{ notes: V.Dm7 }, { notes: V.G7 }, { notes: V.Cmaj7 }],
      },
    ],
    songs: ['jazz:chords'],
  });

  L.push({
    id: 'final-jam',
    world: 4,
    title: 'Jam Final',
    emoji: '🏆',
    goal: 'Tudo junto, mais rápido',
    teaches: [],
    slides: [
      {
        title: 'Fase do chefão',
        text: 'Anos 50 (<b>C Am F G</b>) e depois Pop Triste (<b>Am F C G</b>). Mesmos acordes, ordem diferente. Pronto?',
        keys: V.C,
        demo: [V.C, V.Am, V.F, V.G],
      },
    ],
    songs: ['final:chords'],
  });

  // Progress saved by older versions used other lesson ids.
  KH.LESSON_ALIASES = {
    'ode-to-joy': 'melodies',
    'major-formula': 'chord-g',
    'three-chord-trick': 'chord-f',
    'magic-four': 'minor-chords',
    inversions: 'chord-dm-em',
  };

  KH.WORLDS = {
    1: { name: 'Suas Primeiras Melodias', color: '#ffffff' },
    2: { name: 'Acordes que Tocam Músicas', color: '#ffc999' },
    3: { name: 'Maior e Menor', color: '#ff8c2e' },
    4: { name: 'Subindo de Nível', color: '#ff5a00' },
  };
  KH.LESSONS = L;
})();
