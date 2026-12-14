// Original record sleeves. Small geometric prints stay sharp at every size,
// and a stable palette + motif lets you recognize a song even when offline.
(function () {
  const palettes = [
    ['#162868', '#f34628', '#ffba41', '#ffe7c0'],
    ['#15272d', '#138e85', '#ffa577', '#fff1d5'],
    ['#322238', '#ed717c', '#f8ae60', '#fbe8c5'],
    ['#152521', '#609f70', '#e8ce6e', '#fbf2d1'],
    ['#21203f', '#5650a6', '#ffa1c9', '#f9e7ce'],
    ['#231a1b', '#db3a16', '#f6950b', '#fbdb9b'],
    ['#0b2242', '#0872b3', '#70c6cf', '#f3ebd6'],
    ['#351423', '#c2243f', '#ffa483', '#ffe6be'],
    ['#281f55', '#cc4d35', '#faa826', '#ffefc5'],
  ];
  const repeat = (length, draw) => Array.from({length}, (_, i) => draw(i)).join('');
  const square = fill => `<rect width="200" height="200" fill="${fill}"/>`;
  const disc = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const path = (fill, d) => `<path d="${d}" fill="${fill}"/>`;
  const wash = (a, b) => `<linearGradient id="g" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>${square('url(#g)')}`;

  // The first six covers on Hoje are individually art-directed.
  const editions = {
    'garota-de-ipanema': () =>
      wash('#ffd589','#ffc487') + disc(132,60,38,'#ff5524') +
      path('#3c9091','M0 63 23 78 71 60Q84 61 102 85L111 89Q129 66 136 79L161 96 200 87V166H0Z') +
      path('#105355','M0 77C30 92 35 85 55 79S83 109 129 101Q153 97 171 107L200 93V147H0Z') +
      path('#f8e9b5','M0 109H200V200H0Z') +
      path('#16ada4','M0 111H200V118Q15 141 175 169L200 173V200H0Z') +
      path('#09767a','M0 132Q84 136 90 156T200 187V200H0Z') +
      `<g transform="translate(43 36)" fill="#102c31">
        <path d="M-1-4C1 34-11 116-46 174H-27C-1 116 6 41 3-4Z"/>
        ${repeat(8,i => `<path transform="rotate(${i*36-55}) scale(${1-i%3*.16})" d="M0 0Q33-39 83 3L58-4 62 0 45-5 48-2 32-4 34-1 15-3Z"/>`)}
      </g>` +
      path('#fff6d3','M121 129h23l-5 4h-15zM132 114v14h-9z') +
      path('#122c2b','M0 183Q27 157 56 166T124 200H0Z'),
    'let-it-be-beatles': () =>
      square('#f5ead2') + `<g transform="rotate(-32 100 100)">
        ${['#17222c','#4d91be','#e75334','#f5a61f'].map((c,i) => `
          <path fill="none" stroke="${c}" stroke-width="16" d="M${50+i*18} 246V87A${65-i*18} ${65-i*18} 0 0 1 ${180-i*18} 87V235"/>`).join('')}
      </g>` + disc(51,35,16,'#db3d23'),
    'tempo-perdido': () =>
      square('#d93322') + `<g transform="translate(100 100) rotate(-38)">
        ${repeat(12, i => path(i%2 ? '#ed4834' : '#ed3927', `M-160 ${-156+26*i}h320v14h-320Z`))}
        ${disc(0,0,79,'#191a1b') + disc(0,0,69,'#fae8c5')}
        ${repeat(60,i => `<path transform="rotate(${6*i})" d="M0 58v${i%5 ? 3 : 8}" stroke="#321c21" stroke-width="${i%5 ? 1.3 : 3}"/>`)}
        ${path('#171519','M-4-3 31-49 4 1 154 8 154 16-4 4Z') + disc(0,0,6,'#da321c')}
        ${repeat(12,i=>path(i%2 ? '#191a1b' : '#df3724', `M-160 ${9+6*i}h${198-i*6}v3h-198Z`))}
      </g>`,
    'the-scientist-coldplay': () =>
      wash('#040d23','#253878') +
      `<g transform="rotate(-39 100 100)" fill="none">
        ${repeat(25,i=>`<ellipse cx="100" cy="100" rx="${79-i*1.4}" ry="${26+i*.8}" transform="rotate(${i*2.7} 100 100)" stroke="hsl(${166+i*3},92%,78%)" stroke-width="1"/>`)}
      </g>` + disc(100,100,19,'#fc9841') + disc(147,38,6,'#ffdcac') +
      repeat(45,i=>disc((i*57)%199,(i*i*26)%193, i%3 ? .55 : 1, '#d0f8ff')),
    'velha-infancia': () => square('#f49c9e') + repeat(4,i =>
      `<g transform="translate(${i%2*103+43} ${Math.floor(i/2)*108+45}) rotate(${i*23})">
      ${repeat(8,j=>`<ellipse rx="16" ry="36" cy="-26" fill="${['#cf311a','#ffe3a3','#055654','#ea5026'][i]}" transform="rotate(${j*45})"/>`)}
      ${disc(0,0,18, i===1 ? '#2f2420' : '#ffbc22')}</g>`),
    'stand-by-me-ben-e-king': () => square('#20231f') +
      repeat(7,i=>disc(38+i*19,130-i*11,59,['#c83f26','#e26421','#ef9c2c','#fcc650','#ffde87','#fff1c8','#242721'][i])) +
      disc(152,64,22,'#e35924') + disc(152,64,4,'#282622'),
  };
  const motifs = [
    ([a,b,c,d]) => square(d) + repeat(4, i => disc((i%2)*100+50, Math.floor(i/2)*100+50, 49, [a,c,b,a][i])) + disc(100,100,45,b) + disc(100,100,24,d),
    ([a,b,c,d]) => wash(b,c) + disc(94,79,56,d) + repeat(6,i => path(i%2 ? a : b, `M0 ${100+19*i}q50 -32 100 0t100 0v22q-50 32-100 0t-100 0Z`)),
    ([a,b,c,d]) => square(a) + repeat(8,i => `<ellipse cx="100" cy="100" rx="90" ry="${12+i*5}" transform="rotate(${i*19} 100 100)" fill="none" stroke="${i%2 ? c : d}" stroke-width="4"/>`) + disc(100,100,16,b),
    ([a,b,c,d]) => square(c) + repeat(9,i => path([a,b,d][i%3], `M${-85+i*31} 200l116-200h22L${-63+i*31} 200Z`)) + disc(96,96,43,a) + disc(96,96,21,c),
    ([a,b,c,d]) => square(a) + repeat(12,i => disc(146-i*8,130-i*4,77-i*3,[c,b,a,d][i%4])),
    ([a,b,c,d]) => square(d) + repeat(4,i => path([b,a,c,a][i], `M${i*50} 0q100 50 0 100 100 50 0 100Z`)),
    ([a,b,c,d]) => square(b) + disc(92,107,87,a) + repeat(9,i=>disc(92,107,66-i*5,[a,b,c][i%3])) + disc(92,107,10,d),
  ];
  const cache = new Map();
  function cover(entry) {
    const id = entry.id;
    if (!cache.has(id)) {
      let hash = 17;
      for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
      const print = editions[id] || motifs[hash % motifs.length];
      const art = print(palettes[(hash >>> 8) % palettes.length]);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${art}</svg>`;
      cache.set(id, 'data:image/svg+xml,' + encodeURIComponent(svg));
    }
    return `<span class="cover"><img src="${cache.get(id)}" alt="" loading="lazy" draggable="false"></span>`;
  }
  window.KH.cover = cover;
})();
