// Self-contained report for the installed folder. No remote assets or
// automatic downloads. External links only open when the reader clicks.
const escape = value => String(value || '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function link(url, label) {
  if (!/^https?:\/\//i.test(url)) return escape(label);
  return `<a href="${escape(url)}" target="_blank" rel="noreferrer">${escape(label)} ↗</a>`;
}
const group = r => r.study ? 'study' : r.fromScore ? 'score' : 'file';
const partial = r => r.excerpt || r.leadSheet || r.solo;
function version(r) {
  if (r.study) return 'MIDI de estudo';
  const origin = r.fromScore ? 'da partitura' : 'em MIDI';
  if (r.excerpt) return 'Trecho ' + origin;
  if (r.solo) return 'Solo ' + origin;
  if (r.leadSheet) return 'Tema ' + origin;
  return r.fromScore ? 'MIDI da partitura' : 'MIDI da música';
}
const time = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

module.exports = function midiReport(entries) {
  const rows = entries.slice().sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
  const counts = { all: rows.length, file: 0, score: 0, study: 0, partial: 0, suggestion: 0 };
  for (const r of rows) {
    counts[group(r)]++;
    if (partial(r)) counts.partial++;
    if (r.suggestion) counts.suggestion++;
  }
  const filters = { all: 'Todas', file: 'MIDIs externos', score: 'Partituras convertidas',
    study: 'Estudos', partial: 'Trechos, temas e solos', suggestion: 'Com sugestão' };
  const buttons = Object.entries(filters).filter(([id]) => counts[id]).map(([id, label]) =>
    `<button type="button" data-filter="${id}" aria-pressed="${id === 'all'}">${label} <b>${counts[id]}</b></button>`);
  const contents = rows.map(r => {
    const flags = [group(r), partial(r) && 'partial', r.suggestion && 'suggestion'].filter(Boolean);
    const source = r.study && r.url ? 'Referência do estudo' : r.source;
    return `<tr data-kind="${flags.join(' ')}">
      <td><a class="title" href="./${encodeURIComponent(r.id)}.mid" download>${escape(r.title)}</a><small>${escape(r.artist)}</small></td>
      <td>${version(r)}${r.adaptedDrums ? '<small>Percussão adaptada</small>' : ''}${r.suggestion ? '<small>' + link(r.suggestion, 'Ver sugestão') + '</small>' : ''}</td>
      <td class="num">${time(r.seconds)}</td>
      <td class="num">${r.bpm}</td>
      <td class="num">${r.parts}</td>
      <td>${link(r.url, source)}</td>
    </tr>`;
  });
  return `<!doctype html>
<html lang="pt-BR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'">
<title>Arranjos da biblioteca · Keys Hero</title>
<style>
:root{color-scheme:light dark;--paper:light-dark(#fff,#1c1c1e);--ink:light-dark(#19191b,#f7f7f8);--soft:light-dark(#626269,#bcbcc2);--line:light-dark(#e4e4e7,#38383a);--fill:light-dark(#f3f3f5,#303034);--accent:light-dark(#b52f0b,#ff967d)}
*{box-sizing:border-box}body{margin:0 auto;max-width:1150px;padding:48px 32px 80px;background:var(--paper);color:var(--ink);font:15px/1.45 -apple-system,BlinkMacSystemFont,system-ui,sans-serif}
header{display:flex;align-items:center;gap:10px;font-weight:650;font-size:18px;letter-spacing:-.6px}
svg{width:32px;height:32px}h1{font-size:clamp(28px,4vw,42px);line-height:1.12;letter-spacing:-.045em;margin:28px 0 10px}
p{color:var(--soft);margin:8px 0;max-width:78ch}strong{color:var(--ink)} a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
input,button{font:inherit;color:inherit;border:0;background:var(--fill)}input{display:block;border-radius:12px;padding:12px 15px;width:100%;margin:28px 0 14px;font-size:16px}
nav{display:flex;flex-wrap:wrap;gap:7px}button{cursor:pointer;padding:7px 12px;border-radius:20px;font-size:13px;font-weight:550}
button[aria-pressed=true]{background:var(--ink);color:var(--paper)}button b{font-weight:500;font-variant-numeric:tabular-nums;margin-left:3px;opacity:.76}
#count{display:block;margin:23px 0 8px;color:var(--soft);font-size:13px}
table{border-collapse:collapse;width:100%;text-align:left}th,td{border-bottom:1px solid var(--line);padding:13px 12px;vertical-align:middle}
td:first-child,th:first-child{padding-left:0;width:34%}td:last-child{width:23%;font-size:13px;overflow-wrap:anywhere}
th{position:sticky;top:0;background:var(--paper);font-size:12px;font-weight:550;color:var(--soft)}
.num{font-variant-numeric:tabular-nums;text-align:right}.title{font-weight:600;color:var(--ink)}small{font-size:13px;display:block;color:var(--soft);margin-top:3px}
tr[data-kind~="study"] td:nth-child(2){color:var(--accent)}footer{margin-top:36px;font-size:13px}
@media(max-width:760px){body{padding:28px 18px}td,th{padding:12px 5px}td:nth-child(4),th:nth-child(4),td:nth-child(5),th:nth-child(5){display:none}td{font-size:13px}td:first-child{overflow-wrap:anywhere}}
@media(max-width:500px){th,td{display:block;border:none;padding:3px 0!important}thead{display:none}tr:not([hidden]){display:grid;grid-template-columns:1fr auto;gap:2px 14px;padding:12px 0;border-bottom:1px solid var(--line)}td:first-child,td:last-child{width:auto}td:first-child{font-size:15px}td:nth-child(3){grid-row:1;grid-column:2}td:last-child{grid-column:1/-1}td:nth-child(2){grid-column:1/-1}}
</style>
<header><svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#db3813"/><path fill="#fff" d="M5 8h5v10h1v6H5zm8 0h5v10h1v6h-7v-6h1zm8 0h6v16h-7v-6h1z"/></svg>Keys Hero</header>
<h1>Arranjos da biblioteca</h1>
<p>Ouça cada versão em <strong>Biblioteca → Ouvir MIDI</strong>. Clique no título abaixo para guardar uma cópia do arquivo instalado.</p>
<p>Os estudos acompanham a cifra sem a melodia original. As partituras convertidas podem trazer apenas os instrumentos. Trechos, temas e solos também entram na contagem da fonte correspondente.</p>
${counts.suggestion ? '<p>As sugestões são páginas externas ainda sem arquivo verificado. Para usar outra versão, abra a música e escolha <strong>Trocar MIDI</strong>.</p>' : ''}
<input id="query" type="search" aria-label="Buscar por música, artista ou fonte" placeholder="Buscar por música, artista ou fonte">
<nav aria-label="Filtrar arranjos">${buttons.join('')}</nav>
<span id="count" role="status"></span>
<table><thead><tr><th>Música</th><th>Versão</th><th class="num">Duração</th><th class="num">BPM</th><th class="num">Partes</th><th>Fonte</th></tr></thead>
<tbody>${contents.join('\n')}</tbody></table>
<footer><p>O andamento indica a média da versão instalada. A coluna Partes conta as faixas melódicas disponíveis para estudo. O relatório não inclui substituições pessoais feitas no app.</p><a href="./CREDITS.txt">Créditos e fontes</a></footer>
<script>
const q=document.querySelector('#query'), count=document.querySelector('#count');
const fold=s=>s.normalize('NFD').replace(/\\p{M}/gu,'').toLowerCase();
const rows=Array.from(document.querySelectorAll('tbody tr'),tr=>({tr,text:fold(tr.textContent)}));
const buttons=document.querySelectorAll('button');let selected='all';
function refresh(){
 const terms=fold(q.value.trim()).split(/\\s+/);let total=0;
 for(const {tr,text} of rows) {
  const match=selected==='all'||tr.dataset.kind.split(' ').includes(selected);
  tr.hidden=!match||!terms.every(term=>text.includes(term));
  if(!tr.hidden)total++;
 }
 count.textContent=total===1?'1 música':total+' músicas';
}
for(const button of buttons)button.onclick=()=>{
 selected=button.dataset.filter;
 for(const other of buttons)other.setAttribute('aria-pressed',String(other===button));
 refresh();
};
q.oninput=refresh;refresh();
</script></html>\n`;
};
