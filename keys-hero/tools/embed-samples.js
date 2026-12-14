// Packs samples/piano/*.mp3 into js/piano-samples.js (base64), so the app
// works offline from file:// without fetch. Run after changing the samples.
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'samples', 'piano');
const PC = { C: 0, Ds: 3, Fs: 6, A: 9 };
const out = {};
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.mp3'))) {
  const m = /^(C|Ds|Fs|A)(\d)\.mp3$/.exec(f);
  if (!m) continue;
  out[(+m[2] + 1) * 12 + PC[m[1]]] = fs.readFileSync(path.join(dir, f)).toString('base64');
}
fs.writeFileSync(
  path.join(__dirname, '..', 'js', 'piano-samples.js'),
  '// Salamander Grand Piano V3 by Alexander Holm, CC-BY 3.0 (see samples/LICENSE-piano.md)\n(window.KH = window.KH || {}).PIANO_SAMPLES = ' + JSON.stringify(out) + ';\n'
);
console.log('samples:', Object.keys(out).join(' '));
