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
    title: 'Encontre o Dó',
    goal: 'Use as teclas pretas para localizar a nota C',
    teaches: [],
    slides: [
      {
        title: 'Observe as teclas pretas',
        text: 'As teclas pretas se repetem em grupos de <b>duas</b> e de <b>três</b>. No teclado abaixo, procure os pares destacados.',
        hands: false,
        keys: [49, 51, 61, 63],
        keys2: [54, 56, 58, 66, 68, 70],
      },
      {
        title: 'Onde fica o Dó?',
        text: 'O <b>Dó (C)</b> fica logo à esquerda de cada par de teclas pretas. Neste teclado, qualquer um dos três Dós vale.<br><br><b>C</b> Dó · <b>D</b> Ré · <b>E</b> Mi · <b>F</b> Fá · <b>G</b> Sol · <b>A</b> Lá · <b>B</b> Si',
        hands: false,
        keys: [48, 60, 72],
        play: [48, 60, 72],
        arp: 0.35,
      },
      {
        title: 'Toque um Dó',
        text: 'Toque a tecla branca à esquerda de duas pretas. Você também pode usar a tecla <kbd>A</kbd> do Mac.',
        tryIt: [{ notes: [60] }],
      },
    ],
    songs: ['drill-c:melody'],
  });

  L.push({
    id: 'five-fingers',
    world: 1,
    title: 'Os cinco dedos',
    goal: 'Toque duas melodias sem mudar a mão de lugar',
    teaches: [],
    slides: [
      {
        title: 'Um dedo em cada tecla',
        text: 'Apoie o <b>polegar direito</b> no Dó central. Coloque os outros dedos nas quatro teclas brancas seguintes. Os números vão de <b>1</b> (polegar) a <b>5</b> (mínimo).',
        keys: [60, 62, 64, 65, 67],
        fingers: F5,
        play: [60, 62, 64, 65, 67],
        arp: 0.3,
      },
      {
        title: 'Do polegar ao mínimo',
        text: 'Toque <b>C · D · E · F · G</b> em sequência, um dedo por nota.',
        tryIt: [{ notes: [60] }, { notes: [62] }, { notes: [64] }, { notes: [65] }, { notes: [67] }],
        fingers: F5,
      },
    ],
    songs: ['mary:melody', 'ode:melody'],
  });

  L.push({
    id: 'melodies',
    world: 1,
    title: 'Mais uma tecla',
    goal: 'Alcance o Lá e o Sol sem deslocar a mão',
    teaches: [],
    slides: [
      {
        title: 'Uma tecla a mais',
        text: 'Em <b>Brilha, Brilha Estrelinha</b>, estenda o mínimo até o <b>Lá (A)</b>. Em <b>Frère Jacques</b>, use o polegar para alcançar o <b>Sol grave (G)</b>.',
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
    title: 'Seu primeiro acorde',
    goal: 'Acompanhe uma música inteira com Dó maior',
    teaches: ['C'],
    slides: [
      {
        title: 'Três notas, um acorde',
        text: 'Comece no Dó e pule uma tecla branca entre cada nota. Toque <b>C · E · G</b> ao mesmo tempo com os dedos <b>1 · 3 · 5</b>. Esse é o acorde de <b>Dó maior (C)</b>.',
        keys: V.C,
        keys2: [62, 65],
        legend2: 'puladas',
        fingers: { 60: 1, 64: 3, 67: 5 },
        play: V.C,
      },
      {
        title: 'Toque Dó maior',
        text: 'Pressione <b>Dó, Mi e Sol</b> juntos.',
        tryIt: [{ notes: V.C }],
        fingers: { 60: 1, 64: 3, 67: 5 },
      },
      {
        title: 'Acompanhe a melodia',
        text: 'Nesta versão de <b>Frère Jacques</b>, toque <b>Dó maior</b> do começo ao fim. Ouça como o mesmo acorde acompanha diferentes notas da melodia.',
        keys: V.C,
        hands: false,
      },
    ],
    songs: ['jacques:chords'],
  });

  L.push({
    id: 'chord-g',
    world: 2,
    title: 'De Dó a Sol',
    goal: 'Alterne entre C e G em duas melodias conhecidas',
    teaches: ['G'],
    slides: [
      {
        title: 'Mantenha o mínimo no Sol',
        text: 'O acorde de <b>Sol maior (G)</b> reúne Sol, Si e Ré. Para chegar a ele a partir de Dó maior, mantenha o mínimo no Sol e toque <b>B · D · G</b>.',
        keys: V.G,
        demo: [V.C, V.G, V.C, V.G],
      },
      {
        title: 'De Dó a Sol e de volta',
        text: 'Mova apenas o polegar e o dedo médio a cada troca.',
        tryIt: [{ notes: V.C }, { notes: V.G }, { notes: V.C }],
      },
    ],
    songs: ['mary:chords', 'ode:chords'],
  });

  L.push({
    id: 'chord-f',
    world: 2,
    title: 'Três acordes',
    goal: 'Acrescente o Fá maior para tocar quatro músicas',
    teaches: ['F'],
    slides: [
      {
        title: 'Mantenha o polegar no Dó',
        text: 'O acorde de <b>Fá maior (F)</b> reúne Fá, Lá e Dó. Para passar de C para F, mantenha o polegar no Dó e toque <b>C · F · A</b>. Em Dó maior, C, F e G são os graus <b>I, IV e V</b>.',
        keys: V.F,
        demo: [V.C, V.F, V.C, V.G, V.C],
      },
      {
        title: 'Combine os três acordes',
        text: 'Passe de C para F, depois para G e volte ao C. Observe quais notas mudam em cada troca.',
        tryIt: [{ notes: V.C }, { notes: V.F }, { notes: V.G }, { notes: V.C }],
      },
    ],
    songs: ['parabens:chords', 'twinkle:chords', 'jingle:chords', 'blues:chords'],
  });

  // ---------------- WORLD 3: major and minor ----------------
  L.push({
    id: 'minor-chords',
    world: 3,
    title: 'Lá menor',
    goal: 'Combine Am, C, G e F em progressões de pop',
    teaches: ['Am'],
    slides: [
      {
        title: 'De Dó maior a Lá menor',
        text: 'Toque <b>C · E · G</b>. Agora desloque apenas o mínimo do Sol para o Lá. As notas <b>C · E · A</b> formam o acorde de <b>Lá menor (Am)</b>. Ouça a diferença.',
        keys: V.Am,
        demo: [V.C, V.Am, V.C, V.Am],
      },
      {
        title: 'Quatro acordes do pop',
        text: 'Toque os acordes na ordem indicada. Essa sequência, conhecida como <b>I–V–vi–IV</b>, aparece em muitas músicas pop.',
        tryIt: [{ notes: V.C }, { notes: V.G }, { notes: V.Am }, { notes: V.F }],
      },
    ],
    songs: ['pop4:chords', 'fifties:chords', 'sadpop:chords'],
  });

  L.push({
    id: 'chord-dm-em',
    world: 3,
    title: 'Ré menor e Mi menor',
    goal: 'Use Dm e Em para tocar o Cânone de Pachelbel',
    teaches: ['Dm', 'Em'],
    slides: [
      {
        title: 'Dois acordes menores',
        text: 'Para tocar <b>Ré menor (Dm)</b>, comece no Ré e pule uma tecla branca entre cada nota. Toque <b>D · F · A</b>. Para <b>Mi menor (Em)</b>, use <b>B · E · G</b> e mantenha a mão perto do Dó.',
        keys: V.Dm,
        demo: [V.C, V.Dm, V.Em, V.F, V.G, V.Am],
      },
      {
        title: 'De Ré menor a Mi menor',
        text: 'Toque Dm e, em seguida, Em.',
        tryIt: [{ notes: V.Dm }, { notes: V.Em }],
      },
    ],
    songs: ['escada:chords', 'canon:chords'],
  });

  // ---------------- WORLD 4: level up ----------------
  L.push({
    id: 'left-hand-bass',
    world: 4,
    title: 'As duas mãos',
    goal: 'Toque o baixo com a esquerda e o acorde com a direita',
    teaches: [],
    slides: [
      {
        title: 'O baixo na mão esquerda',
        text: 'Com a <b>mão esquerda</b>, toque a nota grave que dá nome ao acorde. Com a <b>direita</b>, mantenha os acordes que você já conhece. O baixo segue a sequência <b>C → G → A → F</b>.',
        bass: true,
        keys: withBass('C3', V.C),
        play: withBass('C3', V.C),
      },
      {
        title: 'Dó maior com baixo',
        text: 'Toque o Dó grave com o mínimo esquerdo e <b>C · E · G</b> com a mão direita.',
        tryIt: [{ notes: withBass('C3', V.C), bassPc: 0 }],
        bass: true,
      },
    ],
    songs: ['pop4:bass'],
  });

  L.push({
    id: 'key-of-g',
    world: 4,
    title: 'No tom de Sol',
    goal: 'Inclua o Fá sustenido na progressão em Sol maior',
    teaches: ['D'],
    slides: [
      {
        title: 'Sua primeira tecla preta',
        text: 'Em Sol maior, a sequência do pop passa a ser <b>G → D → Em → C</b>. Para tocar <b>Ré maior (D)</b>, use <b>A · D · F♯</b>. O Fá sustenido é a tecla preta à direita do Fá.',
        keys: V.D,
        demo: [V.G, V.D, V.Em, V.C],
      },
      {
        title: 'Toque a sequência em Sol',
        text: 'Comece em Sol maior. Observe os dedos que ficam na mesma tecla a cada troca.',
        tryIt: [{ notes: V.G }, { notes: V.D }, { notes: V.Em }, { notes: V.C }],
      },
    ],
    songs: ['pop4g:chords'],
  });

  L.push({
    id: 'sevenths',
    world: 4,
    title: 'O som do jazz',
    goal: 'Experimente acordes com sétima na sequência II–V–I',
    teaches: ['Dm7', 'G7', 'Cmaj7'],
    slides: [
      {
        title: 'Acordes com sétima',
        text: 'Ao acrescentar uma quarta nota à tríade, você pode formar um acorde com sétima. Ouça <b>Dm7 → G7 → Cmaj7</b>, uma sequência comum no jazz e na bossa nova.',
        keys: V.Dm7,
        demo: [V.Dm7, V.G7, V.Cmaj7],
      },
      {
        title: 'Toque o ii–V–I',
        text: 'Pressione as quatro notas de cada acorde ao mesmo tempo.',
        tryIt: [{ notes: V.Dm7 }, { notes: V.G7 }, { notes: V.Cmaj7 }],
      },
    ],
    songs: ['jazz:chords'],
  });

  L.push({
    id: 'final-jam',
    world: 4,
    title: 'Jam final',
    goal: 'Reúna tudo o que aprendeu em um ritmo mais rápido',
    teaches: [],
    slides: [
      {
        title: 'Mesmos acordes, outra ordem',
        text: 'Comece com <b>C → Am → F → G</b> e depois toque <b>Am → F → C → G</b>. Repare como a ordem dos acordes muda o clima da música.',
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
    1: { name: 'Primeiras melodias' },
    2: { name: 'Primeiros acordes' },
    3: { name: 'Maior e menor' },
    4: { name: 'Novas tonalidades e ritmos' },
  };
  KH.LESSONS = L;
})();
