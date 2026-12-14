// Validate the song library: node tools/validate-library.js [file ...]
// Checks ids, fields, every chord symbol, section/form, bar lengths and, for
// songs with a melody, the melody range (MPK: C3..C5) and that it lasts as long as the chords.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
global.window = global;
for (const f of ['js/music.js', 'js/chords.js']) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
const KH = global.KH;
const files = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(path.join(root, 'js/library')).filter((f) => f.endsWith('.js')).map((f) => path.join(root, 'js/library', f));
const GENRES = ['pop', 'rock', 'mpb', 'sertanejo', 'pagode', 'bossa', 'gospel', 'infantil', 'natal', 'classica', 'folclore', 'jazz', 'reggae', 'soul', 'forro', 'country', 'latina', 'trilha', 'indie', 'eletronica', 'hino'];
const STYLES = ['pop', 'rock', 'ballad', 'bossa', 'samba', 'swing', 'waltz', 'reggae', 'country', 'forro', 'funk', 'shuffle', 'march'];
let total = 0;
let bad = 0;
const ids = new Map();
for (const file of files) {
  const before = KH.LIBRARY.length;
  try {
    vm.runInThisContext(fs.readFileSync(file, 'utf8'), { filename: file });
  } catch (e) {
    console.log(`✗ ${path.basename(file)}: erro de sintaxe: ${e.message}`);
    bad++;
    continue;
  }
  const songs = KH.LIBRARY.slice(before);
  for (const s of songs) {
    total++;
    const errs = [];
    if (!s.id || !/^[a-z0-9-]+$/.test(s.id)) errs.push('id inválido');
    if (ids.has(s.id)) errs.push(`id repetido (também em ${ids.get(s.id)})`);
    ids.set(s.id, path.basename(file));
    for (const k of ['title', 'genre', 'style', 'bpm', 'key']) if (s[k] == null) errs.push(`falta "${k}"`);
    if (s.genre && !GENRES.includes(s.genre)) errs.push(`genre "${s.genre}" fora da lista`);
    if (s.style && !STYLES.includes(s.style)) errs.push(`style "${s.style}" fora da lista`);
    if (s.bpm && (s.bpm < 40 || s.bpm > 200)) errs.push('bpm estranho');
    if (s.meter && ![2, 3, 4, 6].includes(s.meter)) errs.push('meter deve ser 2, 3, 4 ou 6');
    if (s.key && KH.notePc(s.key.replace(/m$/, '')) == null) errs.push('key inválida');
    const ch = KH.expandChart(s);
    errs.push(...ch.errors);
    if (!ch.segs.length) errs.push('sem acordes');
    if (ch.length > 600) errs.push(`muito longa (${ch.length} tempos)`);
    if (s.melody) {
      let t = 0;
      let lo = 999;
      let hi = 0;
      for (const tok of s.melody.trim().split(/\s+/)) {
        const [n, b = '1'] = tok.split(':');
        const beats = parseFloat(b);
        if (!(beats > 0)) errs.push(`duração inválida "${tok}"`);
        if (n !== '-') {
          const m = KH.n(n);
          if (m == null || isNaN(m)) errs.push(`nota inválida "${tok}"`);
          else {
            lo = Math.min(lo, m);
            hi = Math.max(hi, m);
          }
        }
        t += beats;
      }
      if (lo < 48 || hi > 72) errs.push(`melodia fora do teclado C3..C5 (${lo}..${hi})`);
      if (Math.abs(t - ch.length) > 1e-6) errs.push(`melodia tem ${t} tempos, acordes têm ${ch.length}`);
    }
    if (errs.length) {
      bad++;
      console.log(`✗ ${path.basename(file)} · ${s.id}: ${[...new Set(errs)].join('; ')}`);
    }
  }
}
console.log(`\n${total} músicas, ${bad} com problemas.`);
process.exit(bad ? 1 : 0);
