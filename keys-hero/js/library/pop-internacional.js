// Pop internacional (anos 60 a 2020): cifras simplificadas (só harmonia, sem letras nem melodias).
KH.addSongs([
  // ---------- Anos 60 ----------
  {
    id: 'venus-shocking-blue', accompaniment: 'soul', title: 'Venus', artist: 'Shocking Blue', year: 1969, genre: 'pop', style: 'rock', bpm: 128, meter: 4, key: 'Em', level: 1,
    sections: { I: 'Em | A | Em | A', V: 'Em | A | Em | A | Em | A | Em | A', R: 'Em | A | Em | A | Em | A | Em | A' },
    form: 'I V R V R R',
  },
  {
    id: 'what-a-wonderful-world-armstrong', title: 'What a Wonderful World', artist: 'Louis Armstrong', year: 1967, genre: 'pop', style: 'ballad', bpm: 72, meter: 4, key: 'F', level: 4,
    sections: {
      V: 'F Am | Bb Am | Gm7 F | A7 Dm | Db | Gm7 C7 | F Bb | F C7',
      B: 'Gm7 C7 | F | Gm7 C7 | F | Dm C | Dm C | Dm C#dim | Gm7 C7',
    },
    form: 'V V B V',
  },
  // ---------- Anos 70 ----------
  {
    id: 'in-the-summertime-mungo-jerry', title: 'In the Summertime', artist: 'Mungo Jerry', year: 1970, genre: 'pop', style: 'shuffle', bpm: 160, meter: 4, key: 'E', level: 1,
    sections: { V: 'E | % | % | % | A | % | E | % | B | A | E | %' },
    form: 'V*7',
  },
  {
    id: 'lets-get-it-on-marvin-gaye', title: "Let's Get It On", artist: 'Marvin Gaye', year: 1973, genre: 'soul', style: 'ballad', bpm: 82, meter: 4, key: 'Eb', level: 1,
    sections: { V: 'Eb | Gm | Ab | Bb | Eb | Gm | Ab | Bb' },
    form: 'V*7',
  },
  {
    id: 'i-will-survive-gloria-gaynor', title: 'I Will Survive', artist: 'Gloria Gaynor', year: 1978, genre: 'pop', style: 'funk', bpm: 117, meter: 4, key: 'Am', level: 3,
    sections: { V: 'Am7 | Dm7 | G7 | Cmaj7 | Fmaj7 | Bm7b5 | Esus4 | E' },
    form: 'V*8',
  },
  {
    id: 'just-the-two-of-us', title: 'Just the Two of Us', artist: 'Grover Washington Jr. & Bill Withers', year: 1980, genre: 'soul', style: 'funk', bpm: 96, meter: 4, key: 'Fm', level: 4,
    sections: { V: 'Dbmaj7 | C7 | Fm7 | Ebm7 Ab7', R: 'Dbmaj7 | C7 | Fm7 | Ebm7 Ab7 | Dbmaj7 | C7 | Fm7 | Fm7' },
    form: 'V*4 R V*4 R R',
  },
  // ---------- Anos 80 ----------
  {
    id: 'careless-whisper-george-michael', title: 'Careless Whisper', artist: 'George Michael', year: 1984, genre: 'pop', style: 'ballad', bpm: 77, meter: 4, key: 'Dm', level: 3,
    sections: { I: 'Dm7 | Gm7 | Bbmaj7 | Am7', V: 'Dm7 | Gm7 | Bbmaj7 | Am7 | Dm7 | Gm7 | Bbmaj7 | Am7', R: 'Dm7 | Gm7 | Bbmaj7 | Am7 | Dm7 | Gm7 | Bbmaj7 | Am7' },
    form: 'I V R V R I',
  },
  {
    id: 'last-christmas-wham', title: 'Last Christmas', artist: 'Wham!', year: 1984, genre: 'pop', style: 'pop', bpm: 108, meter: 4, key: 'D', level: 1,
    sections: { V: 'D | Bm | Em | A', R: 'D | Bm | Em | A | D | Bm | Em | A' },
    form: 'R V*2 R V*2 R R',
  },
  {
    id: 'billie-jean-michael-jackson', title: 'Billie Jean', artist: 'Michael Jackson', year: 1982, genre: 'pop', style: 'funk', bpm: 117, meter: 4, key: 'F#m', level: 2,
    sections: {
      V: 'F#m | G#m/F# | F#m7 | G#m/F# | F#m | G#m/F# | F#m7 | G#m/F#',
      P: 'D | F#m | D | F#m | D | F#m | Bm | C#7',
      R: 'F#m | G#m/F# | F#m7 | G#m/F# | F#m | G#m/F# | F#m7 | G#m/F#',
    },
    form: 'V*2 P R V*2 P R R',
  },
  {
    id: 'take-on-me-a-ha', title: 'Take On Me', artist: 'a-ha', year: 1985, genre: 'pop', style: 'pop', bpm: 169, meter: 4, key: 'A', level: 2,
    sections: {
      V: 'Bm | % | E | % | A | % | D | % | Bm | % | E | % | A | % | D | %',
      R: 'A | % | E | % | F#m | % | D | % | A | % | E | % | F#m | % | D | %',
    },
    form: 'V R V R R',
  },
  {
    id: 'sweet-dreams-eurythmics', title: 'Sweet Dreams (Are Made of This)', artist: 'Eurythmics', year: 1983, genre: 'pop', style: 'pop', bpm: 126, meter: 4, key: 'Cm', level: 1,
    sections: { V: 'Cm | Ab G | Cm | Ab G | Cm | Ab G | Cm | Ab G' },
    form: 'V*7',
  },
  {
    id: 'running-up-that-hill-kate-bush', title: 'Running Up That Hill', artist: 'Kate Bush', year: 1985, genre: 'pop', style: 'pop', bpm: 108, meter: 4, key: 'Cm', level: 1,
    sections: { V: 'Ab | Bb | Cm | %', R: 'Ab | Bb | Cm | % | Ab | Bb | Cm | %' },
    form: 'V*2 R V*2 R R',
  },
  {
    id: 'walking-on-sunshine', title: 'Walking on Sunshine', artist: 'Katrina and the Waves', year: 1985, genre: 'pop', style: 'rock', bpm: 110, meter: 4, key: 'Bb', level: 1,
    sections: { V: 'Bb Eb | F Eb | Bb Eb | F Eb', R: 'Bb Eb | F Eb | Bb Eb | F Eb | Bb Eb | F Eb | Bb Eb | F Eb' },
    form: 'V*2 R V*2 R R',
  },
  {
    id: 'down-under-men-at-work', title: 'Down Under', artist: 'Men at Work', year: 1981, genre: 'pop', style: 'reggae', bpm: 108, meter: 4, key: 'Bm', level: 2,
    sections: { V: 'Bm A | Bm G A | Bm A | Bm G A', R: 'D A | Bm G A | D A | Bm G A | D A | Bm G A | D A | Bm G A' },
    form: 'V*2 R V*2 R R',
  },
  // ---------- Anos 90 ----------
  {
    id: 'i-will-always-love-you-whitney', title: 'I Will Always Love You', artist: 'Whitney Houston', year: 1992, genre: 'pop', style: 'ballad', bpm: 67, meter: 4, key: 'A', level: 1,
    sections: { V: 'A | F#m | D | E | A | F#m | D | E', R: 'A | F#m | D | E | A | F#m | D | E' },
    form: 'V R V R R',
  },
  // ---------- Anos 2000 ----------
  {
    id: 'fallin-alicia-keys', title: "Fallin'", artist: 'Alicia Keys', year: 2001, genre: 'soul', style: 'ballad', bpm: 72, meter: 4, key: 'Em', level: 1,
    sections: { V: 'Em | Bm7 | Em | Bm7', R: 'Em | Bm7 | Em | Bm7 | Em | Bm7 | Em | Bm7' },
    form: 'V*2 R V*2 R R',
  },
  {
    id: 'no-one-alicia-keys', title: 'No One', artist: 'Alicia Keys', year: 2007, genre: 'soul', style: 'pop', bpm: 90, meter: 4, key: 'E', level: 1,
    sections: { V: 'E | B | C#m | A', R: 'E | B | C#m | A | E | B | C#m | A' },
    form: 'V*2 R V*2 R R',
  },
  {
    id: 'mad-world-gary-jules', title: 'Mad World', artist: 'Gary Jules', year: 2001, genre: 'pop', style: 'ballad', bpm: 88, meter: 4, key: 'Fm', level: 1,
    sections: { V: 'Fm | Ab | Eb | Bb | Fm | Ab | Eb | Bb', R: 'Fm | Bb | Fm | Bb | Fm | Bb | Fm | Bb' },
    form: 'V R V R R',
  },
  {
    id: 'chasing-cars-snow-patrol', title: 'Chasing Cars', artist: 'Snow Patrol', year: 2006, genre: 'pop', style: 'ballad', bpm: 104, meter: 4, key: 'A', level: 1,
    sections: { V: 'A | E | D | %', R: 'A | E | D | % | A | E | D | %' },
    form: 'V*2 R V*2 R R',
  },
  {
    id: 'hey-there-delilah', title: 'Hey There Delilah', artist: "Plain White T's", year: 2006, genre: 'pop', style: 'ballad', bpm: 104, meter: 4, key: 'D', level: 2,
    sections: { V: 'D | F#m | D | F#m | Bm | G | A | Bm', R: 'D | Bm | D | Bm | D | Bm | D | %' },
    form: 'V*2 R V*2 R R',
  },
  {
    id: 'i-gotta-feeling-black-eyed-peas', title: 'I Gotta Feeling', artist: 'The Black Eyed Peas', year: 2009, genre: 'pop', style: 'pop', bpm: 128, meter: 4, key: 'G', level: 1,
    sections: { V: 'G | % | C | % | Em | % | C | %' },
    form: 'V*8',
  },
  {
    id: 'love-story-taylor-swift', title: 'Love Story', artist: 'Taylor Swift', year: 2008, genre: 'pop', style: 'pop', bpm: 119, meter: 4, key: 'D', level: 1,
    sections: { V: 'D | A | Bm | G', R: 'D | A | Bm | G | D | A | Bm | G' },
    form: 'V*4 R V*4 R R',
  },
  {
    id: 'somewhere-over-the-rainbow-iz', title: 'Somewhere Over the Rainbow', artist: "Israel Kamakawiwo'ole", year: 1993, genre: 'pop', style: 'pop', bpm: 82, meter: 4, key: 'C', level: 2,
    sections: {
      I: 'C | Em | F | C',
      V: 'C | Em | F | C | F | C | G | Am F',
      B: 'C | G | Am | F | C | G | Am | F',
    },
    form: 'I V V B V I',
  },
  // ---------- Anos 2010 ----------
  {
    id: 'someone-like-you-adele', title: 'Someone Like You', artist: 'Adele', year: 2011, genre: 'pop', style: 'ballad', bpm: 67, meter: 4, key: 'A', level: 2,
    sections: {
      I: 'A C#m/G# | F#m D | A C#m/G# | F#m D',
      V: 'A C#m/G# | F#m D | A C#m/G# | F#m D | A C#m/G# | F#m D | A C#m/G# | F#m D',
      P: 'E F#m | D | E F#m | D | E F#m | D | E | %',
      R: 'A E | F#m D | A E | F#m D | A E | F#m D | A E | D',
    },
    form: 'I V P R V P R R',
  },
  {
    id: 'rolling-in-the-deep-adele', title: 'Rolling in the Deep', artist: 'Adele', year: 2010, genre: 'pop', style: 'pop', bpm: 105, meter: 4, key: 'Cm', level: 2,
    sections: {
      V: 'Cm | % | Gm | % | Bb | % | Gm | Bb',
      P: 'Ab | Bb | Gm | Ab Bb | Ab | Bb | Gm | Ab Bb',
      R: 'Cm | Bb | Ab | Bb | Cm | Bb | Ab | Bb',
    },
    form: 'V P R V P R R',
  },
  {
    id: 'hello-adele', title: 'Hello', artist: 'Adele', year: 2015, genre: 'pop', style: 'ballad', bpm: 79, meter: 4, key: 'Fm', level: 1,
    sections: { I: 'Fm | Ab | Eb | Db', V: 'Fm | Ab | Eb | Db | Fm | Ab | Eb | Db', R: 'Fm | Db | Ab | Eb | Fm | Db | Ab | Eb' },
    form: 'I V*2 R*2 V R*2',
  },
  {
    id: 'just-the-way-you-are-bruno-mars', title: 'Just the Way You Are', artist: 'Bruno Mars', year: 2010, genre: 'pop', style: 'pop', bpm: 109, meter: 4, key: 'F', level: 2,
    sections: { V: 'F | Dm7 | Bbmaj7 | F', R: 'F | Dm7 | Bbmaj7 | F | F | Dm7 | Bbmaj7 | F' },
    form: 'V*4 R V*4 R R',
  },
  {
    id: 'uptown-funk-mark-ronson', title: 'Uptown Funk', artist: 'Mark Ronson feat. Bruno Mars', year: 2014, genre: 'pop', style: 'funk', bpm: 115, meter: 4, key: 'Dm', level: 2,
    sections: { V: 'Dm7 G7 | Dm7 G7 | Dm7 G7 | Dm7 G7', R: 'Dm7 G7 | Dm7 G7 | Dm7 G7 | Dm7 G7' },
    form: 'V*4 R*2 V*4 R*2',
  },
  {
    id: 'memories-maroon-5', title: 'Memories', artist: 'Maroon 5', year: 2019, genre: 'pop', style: 'pop', bpm: 91, meter: 4, key: 'B', level: 2,
    sections: { V: 'B | F# | G#m | D#m | E | B | E | F#' },
    form: 'V*7',
  },
  {
    id: 'firework-katy-perry', title: 'Firework', artist: 'Katy Perry', year: 2010, genre: 'pop', style: 'pop', bpm: 124, meter: 4, key: 'Ab', level: 1,
    sections: { V: 'Ab | Bbm | Fm | Db', R: 'Ab | Bbm | Fm | Db | Ab | Bbm | Fm | Db' },
    form: 'V*4 R V*4 R R',
  },
  {
    id: 'roar-katy-perry', title: 'Roar', artist: 'Katy Perry', year: 2013, genre: 'pop', style: 'pop', bpm: 90, meter: 4, key: 'Bb', level: 1,
    sections: { V: 'Bb | Cm | Gm | Eb', R: 'Bb | Cm | Gm | Eb | Bb | Cm | Gm | Eb' },
    form: 'V*4 R V*4 R R',
  },
  {
    id: 'somebody-that-i-used-to-know', title: 'Somebody That I Used to Know', artist: 'Gotye', year: 2011, genre: 'indie', style: 'pop', bpm: 129, meter: 4, key: 'Dm', level: 1,
    sections: { V: 'Dm | C | Dm | C', R: 'Dm | C | Bb | C | Dm | C | Bb | C' },
    form: 'V*4 R V*4 R R',
  },
  {
    id: 'pumped-up-kicks-foster-the-people', title: 'Pumped Up Kicks', artist: 'Foster the People', year: 2011, genre: 'indie', style: 'pop', bpm: 128, meter: 4, key: 'F', level: 2,
    sections: { V: 'F | Ab | Eb | Bb', R: 'F | Ab | Eb | Bb | F | Ab | Eb | Bb' },
    form: 'V*4 R V*4 R R',
  },
  {
    id: 'demons-imagine-dragons', accompaniment: 'pulse', title: 'Demons', artist: 'Imagine Dragons', year: 2012, genre: 'pop', style: 'pop', bpm: 90, meter: 4, key: 'Eb', level: 1,
    sections: { V: 'Eb | Bb | Cm | Ab', R: 'Eb | Bb | Cm | Ab | Eb | Bb | Cm | Ab' },
    form: 'V*2 R V*2 R R',
  },
  {
    id: 'believer-imagine-dragons', title: 'Believer', artist: 'Imagine Dragons', year: 2017, genre: 'pop', style: 'rock', bpm: 125, meter: 4, key: 'Bbm', level: 1,
    sections: { V: 'Bbm | Gb | Db | Ab', R: 'Bbm | Gb | Db | Ab | Bbm | Gb | Db | Ab' },
    form: 'V*4 R V*4 R R',
  },
  {
    id: 'counting-stars-onerepublic', title: 'Counting Stars', artist: 'OneRepublic', year: 2013, genre: 'pop', style: 'pop', bpm: 122, meter: 4, key: 'C#m', level: 1,
    sections: { V: 'C#m | E | B | A', R: 'C#m | E | B | A | C#m | E | B | A' },
    form: 'V*4 R V*4 R R',
  },
  {
    id: 'wake-me-up-avicii', title: 'Wake Me Up', artist: 'Avicii', year: 2013, genre: 'eletronica', style: 'pop', bpm: 124, meter: 4, key: 'Bm', level: 1,
    sections: { V: 'Bm | G | D | A', R: 'Bm | G | D | A | Bm | G | D | A' },
    form: 'V*4 R V*4 R R',
  },
  {
    id: 'get-lucky-daft-punk', title: 'Get Lucky', artist: 'Daft Punk feat. Pharrell Williams', year: 2013, genre: 'eletronica', style: 'funk', bpm: 116, meter: 4, key: 'Bm', level: 1,
    sections: { V: 'Bm | D | F#m | E', R: 'Bm | D | F#m | E | Bm | D | F#m | E' },
    form: 'V*4 R V*4 R R',
  },
  {
    id: 'let-it-go-frozen', title: 'Let It Go', artist: 'Idina Menzel (Frozen)', year: 2013, genre: 'trilha', style: 'ballad', bpm: 137, meter: 4, key: 'Ab', level: 2,
    sections: { V: 'Fm | Db | Eb | Cm | Fm | Db | Eb | %', R: 'Ab | Eb | Fm | Db | Ab | Eb | Fm | Db' },
    form: 'V*2 R V*2 R R',
  },
  {
    id: 'all-of-me-john-legend', title: 'All of Me', artist: 'John Legend', year: 2013, genre: 'pop', style: 'ballad', bpm: 63, meter: 4, key: 'Ab', level: 1,
    sections: { V: 'Fm | Db | Ab | Eb | Fm | Db | Ab | Eb', R: 'Ab | Fm | Db | Eb | Ab | Fm | Db | Eb' },
    form: 'V R V R R',
  },
  {
    id: 'stay-with-me-sam-smith', title: 'Stay With Me', artist: 'Sam Smith', year: 2014, genre: 'pop', style: 'ballad', bpm: 84, meter: 4, key: 'C', level: 1,
    sections: { V: 'Am F | C | Am F | C', R: 'Am F | C | Am F | C | Am F | C | Am F | C' },
    form: 'V*2 R V*2 R R',
  },
  {
    id: 'thinking-out-loud-ed-sheeran', title: 'Thinking Out Loud', artist: 'Ed Sheeran', year: 2014, genre: 'pop', style: 'ballad', bpm: 79, meter: 4, key: 'D', level: 2,
    sections: { V: 'D D/F# | G A | D D/F# | G A', R: 'D D/F# | G A | D D/F# | G A | D D/F# | G A | D D/F# | G A' },
    form: 'V*4 R V*4 R R',
  },
  {
    id: 'shape-of-you-ed-sheeran', title: 'Shape of You', artist: 'Ed Sheeran', year: 2017, genre: 'pop', style: 'pop', bpm: 96, meter: 4, key: 'C#m', level: 1,
    sections: { V: 'C#m | F#m | A | B', R: 'C#m | F#m | A | B | C#m | F#m | A | B' },
    form: 'V*4 R V*4 R R',
  },
  {
    id: 'perfect-ed-sheeran', title: 'Perfect', artist: 'Ed Sheeran', year: 2017, genre: 'pop', style: 'ballad', bpm: 63, meter: 4, key: 'Ab', level: 1,
    sections: { I: 'Ab | Fm | Db | Eb', V: 'Ab | Fm | Db | Eb | Ab | Fm | Db | Eb', R: 'Fm | Db | Ab | Eb | Fm | Db | Ab | Eb' },
    form: 'I V R V R R',
  },
  {
    id: 'shake-it-off-taylor-swift', title: 'Shake It Off', artist: 'Taylor Swift', year: 2014, genre: 'pop', style: 'pop', bpm: 160, meter: 4, key: 'G', level: 1,
    sections: { V: 'Am7 | C | G | %', R: 'Am7 | C | G | % | Am7 | C | G | %' },
    form: 'V*4 R*2 V*4 R*2',
  },
  {
    id: 'havana-camila-cabello', title: 'Havana', artist: 'Camila Cabello', year: 2017, genre: 'pop', style: 'pop', bpm: 105, meter: 4, key: 'Gm', level: 2,
    sections: { V: 'Gm | Eb | D7 | %', R: 'Gm | Eb | D7 | % | Gm | Eb | D7 | %' },
    form: 'R V*4 R V*4 R R',
  },
  {
    id: 'a-thousand-years-christina-perri', title: 'A Thousand Years', artist: 'Christina Perri', year: 2011, genre: 'pop', style: 'waltz', bpm: 139, meter: 3, key: 'Bb', level: 1,
    sections: { V: 'Bb | % | Gm | % | F | % | Eb | %', R: 'Bb | % | Gm | % | F | % | Eb | % | Bb | % | Gm | % | F | % | Eb | %' },
    form: 'V*2 R V*2 R R',
  },
  {
    id: 'what-makes-you-beautiful-1d', title: 'What Makes You Beautiful', artist: 'One Direction', year: 2011, genre: 'pop', style: 'rock', bpm: 125, meter: 4, key: 'E', level: 1,
    sections: { V: 'E A | B | E A | B', R: 'E A | B | E A | B | E A | B | E A | B' },
    form: 'V*4 R V*4 R R',
  },
  {
    id: 'all-about-that-bass-meghan-trainor', title: 'All About That Bass', artist: 'Meghan Trainor', year: 2014, genre: 'pop', style: 'swing', bpm: 134, meter: 4, key: 'A', level: 1,
    sections: { V: 'A | Bm | E | A', R: 'A | Bm | E | A | A | Bm | E | A' },
    form: 'R V*4 R V*4 R',
  },
  {
    id: 'someone-you-loved-lewis-capaldi', title: 'Someone You Loved', artist: 'Lewis Capaldi', year: 2018, genre: 'pop', style: 'ballad', bpm: 110, meter: 4, key: 'Db', level: 1,
    sections: { V: 'Db | Ab | Bbm | Gb', R: 'Db | Ab | Bbm | Gb | Db | Ab | Bbm | Gb' },
    form: 'V*4 R V*2 R R',
  },
  {
    id: 'despacito-luis-fonsi', accompaniment: 'picked', title: 'Despacito', artist: 'Luis Fonsi feat. Daddy Yankee', year: 2017, genre: 'latina', style: 'pop', bpm: 89, meter: 4, key: 'Bm', level: 1,
    sections: { V: 'Bm | G | D | A', R: 'Bm | G | D | A | Bm | G | D | A' },
    form: 'V*4 R*2 V*4 R*2',
  },
  // ---------- Anos 2020 ----------
  {
    id: 'blinding-lights-the-weeknd', title: 'Blinding Lights', artist: 'The Weeknd', year: 2019, genre: 'pop', style: 'pop', bpm: 171, meter: 4, key: 'Fm', level: 1,
    sections: { V: 'Fm | Cm | Eb | Bb', R: 'Fm | Cm | Eb | Bb | Fm | Cm | Eb | Bb' },
    form: 'V*6 R*2 V*4 R*2',
  },
]);
