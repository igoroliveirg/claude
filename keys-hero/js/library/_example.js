// Example entries (format reference). Public-domain songs may include a melody.
KH.addSongs([
  {
    id: 'exemplo-progressao',
    title: 'Exemplo de Progressão',
    artist: 'Tradicional',
    genre: 'pop',
    style: 'ballad',
    bpm: 76,
    meter: 4,
    key: 'C',
    level: 1,
    sections: { V: 'C | G | Am | F', R: 'F G | C Am | F G | C' },
    form: 'V*2 R V R',
  },
  {
    id: 'exemplo-melodia',
    title: 'Exemplo com Melodia',
    artist: 'Domínio público',
    genre: 'folclore',
    style: 'pop',
    bpm: 100,
    meter: 4,
    key: 'C',
    level: 1,
    sections: { A: 'C | G | C | G C' },
    melody: 'E4 D4 C4 D4 E4 E4 E4:2 D4 D4 D4:2 E4 D4 C4:2',
  },
]);
