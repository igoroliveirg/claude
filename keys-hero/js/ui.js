// Small, shared interface primitives. All artwork and typography work offline.
(function () {
  const paths = {
    sidebar: 'M6 4h12q4 0 4 4v8q0 4-4 4H6q-4 0-4-4V8q0-4 4-4ZM9 4v16M5 8h1M5 11h1M5 14h1',
    today: 'M8 21v-7q0-1 1-1h6q1 0 1 1v7h3q1 0 1-1V10l-8-7-8 7v10q0 1 1 1h3ZM2 11l10-9 10 9',
    book: 'M12 6C9 3 5 3.5 2 4.5v15c3-1 7-1.5 10 1.5 3-3 7-2.5 10-1.5v-15C19 3.5 15 3 12 6v15',
    notes: 'M9 17V6l12-3v11M9 9l12-3M9 17a3.3 2.7-18 1 1-6.4 1.7A3.3 2.7-18 1 1 9 17Zm12-3a3.3 2.7-18 1 1-6.4 1.7A3.3 2.7-18 1 1 21 14Z',
    library: 'M3 6v12M7 4v16M12 3v18M16 5l5 14',
    heart: 'M12 21S2 15 2 8.4C2 3 8 1 12 6c4-5 10-3 10 2.4C22 15 12 21 12 21Z',
    phones: 'M3 16v-4a9 9 0 0 1 18 0v4M3 15a3 3 0 0 1 3-3h.8c.8 0 1.2.5 1.2 1.2v6.6c0 .7-.4 1.2-1.2 1.2H6a3 3 0 0 1-3-3Zm18 0a3 3 0 0 0-3-3h-.8c-.8 0-1.2.5-1.2 1.2v6.6c0 .7.4 1.2 1.2 1.2h.8a3 3 0 0 0 3-3Z',
    cards: 'M6.5 18H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1M11 8h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Zm1.5 6.5 1.7 1.8 3.35-3.8',
    info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6M12 7.1v.2M10.5 11H12m-1.5 6h3',
    light: 'M9.5 21h5M9 18c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9Zm.1-9.4A3 3 0 0 1 12 6',
    sliders: 'M3 6h4m5 0h9M3 18h8m5 0h5M3 12h11m5 0h2M12 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm7 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm-3 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
    wave: 'M2 10v4M6 6v12M10 2v20M14 8v8M18 5v14M22 10v4',
    keys: 'M5 4h14q3 0 3 3v10q0 3-3 3H5q-3 0-3-3V7q0-3 3-3ZM7 4v9h3V4m4 0v9h3V4M8.5 13v7m7-7v7',
    keyboard: 'M5 5h14q3 0 3 3v8q0 3-3 3H5q-3 0-3-3V8q0-3 3-3ZM6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15h8',
    settings: 'M10.1 2h3.8l.6 2.8 2 .9 2.5-1.5 2.6 2.9-1.7 2.4.6 1.8 2.1.7-.4 3.5-2.7.4-1.1 1.8.8 2.5-3.2 1.6-2-2-2 .2-1.6 2.3-3.4-1.4.4-2.8-1.5-1.5-2.7.4L2 13.5 4.2 12l.4-2L2.9 8l2-3.1 2.5 1 1.9-1ZM15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 0 1 6.8 0Z',
    volume: 'M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
    mute: 'M3 9h4l5-5v16l-5-5H3zM16.5 9l5 6m0-6-5 6',
    play: 'M6 4.5q0-2 2-1L21 11q1.5 1 0 2L8 20.5q-2 1-2-1Z',
    pause: 'M6 4h4v16H6zM15 4h4v16h-4z',
    stop: 'M6 4h12q2 0 2 2v12q0 2-2 2H6q-2 0-2-2V6q0-2 2-2Z',
    record: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0Z',
    right: 'm9 5 7 7-7 7',
    left: 'm15 5-7 7 7 7',
    down: 'm5 9 7 7 7-7',
    arrow: 'M4 12h16m-7-7 7 7-7 7',
    close: 'M6 6l12 12M18 6 6 18',
    check: 'm4 12 5 5L20 6',
    plus: 'M12 4v16M4 12h16',
    minus: 'M4 12h16',
    repeat: 'M4 10a8.5 8.5 0 1 1 .5 6M4 4v6h6',
    lock: 'M7 10V7a5 5 0 0 1 10 0v3M7 10h10q3 0 3 3v5q0 3-3 3H7q-3 0-3-3v-5q0-3 3-3Z',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
    star: 'm12 2 3 6.5 7 .9-5 5 .9 7-5.9-3.5-5.9 3.5.9-7-5-5 7-.9Z',
    flame: 'M12 22c-5 0-8-3.8-8-8 0-3 1.3-5 3.2-7-.2 2.3.4 3.8 1.9 4.3 2-2.6 3.1-5.6 1.6-10C17 4 20 9.4 20 14c0 4.2-3.2 8-8 8Z',
    metronome: 'M7 15 10 3h4l4 12M5 16h14l1 4q0 1-1 1H5q-1 0-1-1ZM11 16l9-12M16 6l4 3',
    hand: 'M6 12V6a1.6 1.6 0 1 1 3.2 0v5-7a1.6 1.6 0 1 1 3.2 0v7-6a1.6 1.6 0 1 1 3.2 0v7-4a1.6 1.6 0 1 1 3.2 0v7q0 7-6.7 7-3.8 0-6.4-4L2.4 13Q1.5 10 4 11L6 13Z',
    trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
    target: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 12h.01',
  };
  const solid = new Set(['play', 'pause', 'stop', 'record']);
  function icon(name, size = 18, filled = solid.has(name)) {
    return `<svg class="icon icon-${name}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${solid.has(name) ? 0 : 1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
  }

  // Chart titles, lyrics and connected device names can contain HTML characters.
  const escape = (text) => String(text ?? '').replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const labelRange = (input) => {
    const fraction = (input.valueAsNumber - Number(input.min)) / (Number(input.max) - Number(input.min));
    input.style.setProperty('--fill', fraction * 100 + '%');
  };
  const levelBars = (level) => `<span class="level-bars" role="img" aria-label="Nível ${level} de 4" title="${window.KH.LEVELS[level].name}">${[1,2,3,4].map(n => `<i class="${n <= level ? 'on' : ''}"></i>`).join('')}</span>`;

  window.KH.ui = { icon, escape, labelRange, levelBars };
})();
