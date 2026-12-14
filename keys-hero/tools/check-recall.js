// Run with node --test tools/check-recall.js. No browser, MIDI input, or profile.
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
for (const name of ['music','chords','arrange','library','recall']) require('../js/' + name);

const R = KH.Recall;
const now = new Date(2026, 2, 7, 23, 58).getTime();
const clean = ms => ({ kind: 'clean', ms });
const zero = () => 0;

test('all chord lab shapes fit the piano and recognize every inversion', () => {
  assert.equal(R.catalog.size, 144);
  assert.deepEqual(new Set(R.types), new Set(Object.keys(KH.CHORD_TYPES)));
  for (const { id, notes, pcs, name } of R.catalog.values()) {
    assert.ok(name && !name.includes('undefined'), id);
    assert.ok(notes.every(n => n >= 48 && n <= 72), id);
    assert.equal(notes.length, pcs.length, id);
    for (let i = 0; i < notes.length; i++) {
      const inversion = [...notes.slice(i), ...notes.slice(0,i).map(n => n + 12)];
      assert.ok(R.compare(id, [...inversion, inversion[0] - 24]).exact, id);
      assert.equal(R.compare(id, inversion.slice(1)).exact, false, id);
    }
    for (let pc = 0; pc < 12; pc++) {
      const check = R.compare(id, [...notes, pc+60]);
      assert.equal(check.exact, pcs.includes(pc), id);
    }
  }
  assert.deepEqual(R.compare('C', [60,63,67]), { missing: [4], extra: [3], exact: false });
  assert.equal(R.compare('G7', [55,59,62,65,67,71,74]).exact, true);
});

test('spell tones by chord degree while accepting the equivalent physical keys', () => {
  for (const { tones } of R.catalog.values()) {
    for (const { pc, symbol } of tones) assert.equal(KH.notePc(symbol),pc,symbol);
  }
  const spelling = id => R.catalog.get(id).tones.map(t => t.symbol);
  assert.deepEqual(spelling('E'),['E','G♯','B']);
  assert.deepEqual(spelling('Fm'),['F','A♭','C']);
  assert.deepEqual(spelling('F♯maj7'),['F♯','A♯','C♯','E♯']);
  assert.deepEqual(spelling('B♭m7'),['B♭','D♭','F','A♭']);
  assert.deepEqual(spelling('Gadd9'),['G','A','B','D']);
  const song = R.songDeck(['Db','Ab','Bbm','Gb'],1,'Let It Be');
  const chord = R.chordFor('C♯',song);
  assert.equal(chord.id,'C♯');
  assert.equal(chord.name,'Ré bemol maior');
  assert.deepEqual(chord.tones.map(t => t.symbol),['D♭','F','A♭']);
  assert.equal(KH.chordName('Gb/Bb'), 'Sol bemol maior com baixo em Si bemol');
  assert.equal(R.songDeck(['C/D'],4,'Song').simplified,true);
});

test('only unassisted recalls advance the schedule, at most once per local day', () => {
  let p = R.record(null, clean(2100), now);
  assert.ok(R.due(p, now));
  p = R.record(p, clean(1100), now);
  assert.equal(p.due, new Date(2026,2,8).getTime());
  assert.equal(p.stage, 1);
  assert.equal(R.median(p.times), 1600);
  for (const interval of [3,7,14,30,60,60]) {
    const due = p.due;
    assert.equal(R.due(p, due-1), false);
    const before = R.record(p, clean(100), due-1);
    assert.equal(before.due, due);
    assert.ok(R.due(before,due));
    p = R.record(before, clean(900), due);
    assert.equal(p.due, R.day(due, interval));
  }
  assert.equal(p.times.length,5);
  assert.equal(R.median(p.times),900);
  assert.equal(R.median([]),null);
  for (const kind of ['guided','skip']) {
    const visit = p.due - 1;
    const after = R.record(p, { kind, ms: 500 }, visit);
    assert.equal(after.hits,p.hits);
    assert.equal(after.attempts,p.attempts+1);
    assert.deepEqual(after.times,p.times);
    assert.deepEqual([after.stage,after.run],[0,0]);
    assert.ok(R.due(after, visit));
    assert.equal(R.record(after,clean(900),visit).stage,0);
  }
});

test('the automatic plan starts small, prioritizes overdue cards and uses library frequency', () => {
  const deck = { kind: 'auto' };
  assert.deepEqual(R.plan(deck, {}, {D: 100}, now), R.essentials);
  const advanced = { stage: 1, due: R.day(now,1), last: now };
  const p = Object.fromEntries(R.essentials.map(id => [id,advanced]));
  assert.deepEqual(R.plan(deck,p,{Em:12,D:18},now),['D','Em','C','G']);
  p['B♭m6'] = { stage: 0, due: now-1, last: now-1 };
  assert.equal(R.plan(deck,p,{},now)[0],'B♭m6');
  assert.ok(R.plan({kind:'triads'},p).every(id => ['', 'm'].includes(R.catalog.get(id).type)));
  assert.ok(R.plan({kind:'sevenths'},p).every(id => ['7', 'm7', 'maj7'].includes(R.catalog.get(id).type)));
  assert.deepEqual(R.plan({kind:'picked',ids:['Am','G','G','missing']},p),['Am','G']);
  assert.throws(() => R.createRound([]));
});

test('mixed rounds cover each chord, avoid immediate repeats and favor assisted recalls', () => {
  for (let n=1; n<=8; n++) {
    const cards = [...R.catalog.keys()].slice(0,n);
    const round = R.createRound(cards,zero);
    const progress = {};
    while (round.current) {
      if (n>1) assert.notEqual(round.current,round.done.at(-1)?.id);
      R.finishCard(round,progress,'played',700,now,zero);
    }
    assert.equal(round.done.length, [0,3,6,8,8,10,12,14,16][n]);
    assert.equal(new Set(round.done.slice(0,n).map(r => r.id)).size,n);
    assert.ok(cards.every(id => progress[id].hits >= 2));
    assert.equal(R.finishCard(round,progress,'played',1),undefined);
  }
  const r = R.createRound(R.essentials, zero);
  const p = {};
  r.guide = r.assisted = true;
  R.finishCard(r,p,'played',2600,now,zero);
  assert.equal(r.done[0].kind,'guided');
  assert.equal(r.guide || r.assisted, false);
  assert.equal(p.C.hits,0);
  for (let i=0; i<3; i++) R.finishCard(r,p,'played',650,now,zero);
  assert.equal(r.current,'C');
  R.finishCard(r,p,'skip',600,now,zero);
  assert.equal(r.done.at(-1).kind,'skip');
  assert.notEqual(r.current, 'C');
  assert.equal(p.C.hits,0);
});

test('speed work is offered only after a clean round and uses median times', () => {
  const round = R.createRound(R.essentials,zero);
  const scores = { C: [5000, 7000], G: [3000, 3100], Am: [1400,1000], F: [2100,1700] };
  const progress = {};
  while (round.current) R.finishCard(round,progress,'played',scores[round.current].shift(),now,zero);
  assert.deepEqual(R.slowPair(round), ['C','G']);
  round.done[0].kind = 'guided';
  assert.deepEqual(R.slowPair(round),[]);
  round.done.forEach(a => Object.assign(a, { kind:'clean',ms:800 }));
  assert.deepEqual(R.slowPair(round),[]);
});

test('practice follows chart quality and level, including simplified extensions', () => {
  assert.deepEqual(R.songDeck(['Cmaj7','C/E','Am7','G7'],1,'Song').ids,['C','Am','G']);
  assert.deepEqual(R.songDeck(['Cmaj7','C/E','Am7','G7'],3,'Song').ids,['Cmaj7','C','Am7','G7']);
  assert.equal(R.songDeck(['C13'],4,'Song').simplified,true);
  let available = 0;
  for (const e of KH.LIBRARY.filter(e => !e.id.startsWith('exemplo-'))) {
    const symbols = [...new Set(KH.expandChart(e).segs.map(s=>s.sym))];
    for (const level of [1,2,3,4]) {
      const deck = R.songDeck(symbols,level,e.title);
      assert.ok(deck.ids.length && deck.ids.every(id => R.catalog.has(id)),e.id);
      const cards = R.plan(deck,{});
      assert.ok(cards.length <= R.maxCards && cards.every(id => deck.ids.includes(id)),e.id);
      if (level === 1 && !deck.simplified && deck.ids.every(id => R.essentials.includes(id))) available++;
    }
  }
  assert.ok(available >= 59, 'starter set should still cover existing beginner charts');
});
