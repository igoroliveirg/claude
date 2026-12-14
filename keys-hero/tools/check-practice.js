// No Electron profile or physical MIDI device is required.
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
for (const f of ['music','chords','arrange','songs','library','lessons','game','hands','recall','practice']) require('../js/' + f);

const P = KH.Practice;
const profile = () => ({ songs: {}, streak: { last: null, count: 0 } });
const example = { kind: 'echo', title: 'Dó e Ré', tune: [[60],[62]] };
const first = new Date(2025,11,31,23,59);
const second = new Date(2026,0,1,0,1);
const phrase = (round,state,assisted=false) => {
  round.assisted = assisted;
  return P.finishPhrase(round,state);
};
const complete = (round,state,misses=[]) => {
  let report;
  while (round.index < round.calls.length) report = phrase(round,state,misses.includes(round.index));
  return report;
};

test('one daily record follows local midnight, independently of the daily plan', () => {
  const state = profile();
  assert.equal(P.date(first),'2025-12-31');
  assert.equal(P.date(second,-1),P.date(first));
  assert.deepEqual(P.award(state,example,first),{ fresh:true, count:1, day:'2025-12-31' });
  assert.equal(P.award(state,{ ...example, title:'Another exercise' },first).fresh,false);
  assert.equal(P.streak(state.streak,second),1);
  assert.deepEqual(P.award(state,example,second),{ fresh:true, count:2, day:'2026-01-01' });
  const week = P.week(state,second);
  assert.equal(week.length,7);
  assert.deepEqual(week.slice(-2).map(x => x.entry),[example,example]);
  assert.equal(week[6].today,true);
  assert.equal(P.streak(state.streak,new Date(2026,0,3)),0);
  assert.equal(P.award(state,example,new Date(2026,0,3)).count,1);
  assert.equal(P.week(state,new Date(2026,0,3)).filter(d => d.earned).length,3);
});

test('history is bounded and upgraded streaks never invent audio', () => {
  const state = profile();
  state.streak = { count:27,last:P.date(first) };
  const history = P.week(state,second);
  assert.equal(history.filter(x => x.earned).length,6);
  assert.ok(history.every(x => !x.entry));
  const many = { ...example, tune: Array(10).fill([60,62,63,65,67,69,71,72]) };
  assert.equal(P.award(state,many,second).count,28);
  for (let day=2;day<=10;day++) P.award(state,many,new Date(2026,0,day));
  assert.equal(Object.keys(state.practice.days).length,7);
  for (const entry of Object.values(state.practice.days)) {
    assert.equal(entry.tune.length,6);
    assert.ok(entry.tune.every(ch => ch.length === 6));
  }
});

test('error feedback compares pitches, allows inversions and rejects extra keys', () => {
  const target = P.shape([60,64,67]);
  assert.equal(P.match(target,[52,67,72,84]).exact,true);
  assert.equal(P.match(target,[60,64,67,68]).exact,false);
  assert.equal(P.explain(P.match(target,[60,63,67])),'Troque E♭ por E. Suba meio tom.');
  assert.equal(P.explain(P.match(target,[60,65,67])),'Troque F por E. Desça meio tom.');
  assert.equal(P.explain(P.match(target,[60,67])),'Falta E.');
  assert.equal(P.shape([61]).name,'Dó♯');
  assert.equal(P.shape([58]).name,'Si♭');
  assert.equal(P.shape([64,67,72]).name,'C');
  assert.equal(P.match(P.shape([60]),[72]).exact,true);
});

test('new players get a reference, one second chance and honest recovery feedback', () => {
  const state = profile();
  const round = P.create(state,KH.buildSong,0);
  assert.deepEqual(round.calls[0].phrase.map(c => c.name),['Dó','Ré']);
  assert.equal(round.calls.length,3);
  const hands = KH.fingerSong(structuredClone(round.calls[0].phrase),KH.KEY_LOW,KH.KEY_HIGH);
  assert.deepEqual(hands.map(c => c.hands[0].fingers),[{1:60},{2:62}]);
  phrase(round,state,true);
  assert.equal(round.calls[3].retry,true);
  assert.equal(round.step,0);
  assert.equal(round.assisted,false);
  assert.equal(state.practice.revisit.length,1);
  // Simulate the loss of object identity when restoring localStorage.
  const resumed = JSON.parse(JSON.stringify(round));
  assert.deepEqual(complete(resumed,state),{ first:2,fixed:true });
  assert.equal(state.practice.revisit.length,0);
  assert.equal(state.practice.echoes,1);
  assert.equal(state.practice.level,0);
  assert.equal(state.streak.count,0); // The UI grants credit only once the round ends.
});

test('level moves both ways, retries stay short, and unresolved phrases return', () => {
  const state = profile();
  const a = P.create(state,KH.buildSong,12);
  assert.equal(state.practice.level,3);
  const b = a.calls[1].phrase;
  assert.deepEqual(complete(a,state,[0,1,2]),{ first:0,fixed:true });
  assert.equal(a.calls.length,4);
  assert.equal(state.practice.level,2);
  const next = P.create(state,KH.buildSong,12);
  assert.equal(state.practice.level,2);
  assert.deepEqual(next.calls[1].phrase,b);
  for (let i=0;i<10;i++) complete(P.create(state,KH.buildSong,12),state);
  assert.equal(state.practice.level,5);
  assert.equal(state.practice.revisit.length,0);
  for (let i=0;i<10;i++) complete(P.create(state,KH.buildSong,12),state,[0,1,2,3]);
  assert.equal(state.practice.level,0);
  assert.ok(state.practice.revisit.length <= 4);
});

test('non-targeted music comes from finished songs and chords actually learned', () => {
  const state = profile();
  state.songs['mary:melody'] = { stars:1 };
  state.songs['ode:melody'] = { stars:0 };
  state.memory = { progress:{ C:{ stage:1 }, Am:{ stage:2 }, G:{ stage:0 } } };
  const round = P.create(state,KH.buildSong,2);
  assert.deepEqual(round.calls[1].phrase.map(c => c.name),['C','Am']);
  assert.equal(round.calls[2].key,'mary:melody');
  assert.equal(round.calls[2].id,undefined);
  assert.deepEqual(round.calls[2].phrase.map(c => c.name),['Mi','Ré','Dó']);
});

test('song mistakes retain context, survive a restart and retire on clean replay', () => {
  const state = profile();
  const key = 'mary:melody';
  const log = KH.buildSong(key).song.events.map(() => ({ state:'hit',wrongs:0 }));
  log[3].wrongs = 2;
  log[4].state = 'miss';
  const focus = P.remember(state,key,log);
  assert.deepEqual(focus,[{ key,index:4,weight:3 }]);
  assert.equal(P.create(state,KH.buildSong,0).calls[2].id,key+'@4');
  const restored = JSON.parse(JSON.stringify(P.create(state,KH.buildSong,0,focus)));
  assert.equal(restored.calls[0].bar,2);
  phrase(restored,state,true);
  assert.equal(restored.calls.length,3);
  assert.equal(state.practice.spots.length,1);
  assert.deepEqual(complete(restored,state),{ first:2, fixed:true });
  assert.deepEqual(state.practice.spots,[]);
  P.remember(state,key,log);
  P.remember(state,key,log.map(() => ({ state:'miss',wrongs:0 })));
  assert.equal(state.practice.spots.length,1, 'Idle playback should not change practice');
  P.remember(state,key,log.map(() => ({ state:'hit',wrongs:0 })));
  assert.equal(state.practice.spots.length,0);
  assert.equal(P.create(state,()=>null,0,focus).calls[0].key,undefined);
});

test('recent mistakes stay bounded and separate across keys and transpositions', () => {
  const state = profile();
  const log = Array.from({length:40},(_,i) => ({state:'hit',wrongs:i%5}));
  for (let tr=-5;tr<7;tr++) {
    const selected = P.remember(state,'lib:exercise:chords:4:'+tr,log);
    assert.equal(selected.length,3);
    assert.ok(selected.every((a,i) => selected.slice(i+1).every(b => Math.abs(a.index-b.index) > 1)));
  }
  assert.equal(state.practice.spots.length,8);
  assert.equal(state.practice.spots[0].key,'lib:exercise:chords:4:6');
  assert.ok(state.practice.spots.some(s => s.key==='lib:exercise:chords:4:5'));
});

test('all library charts yield playable review excerpts, including bass and transposition', () => {
  for (const song of KH.LIBRARY) {
    if (song.id.startsWith('exemplo-')) continue;
    for (const part of song.melody ? ['melody','chords'] : ['chords']) {
      const key = 'lib:'+song.id+':'+part+':4:-3';
      const it = KH.arrangeSong(song,{ part, level:4, transpose:-3, key, band:false });
      const events = it.song.events;
      const spots = [0,Math.floor(events.length/2),events.length-1].map(index => ({ key,index }));
      const round = P.create(profile(),k => k === key ? it : null,0,spots);
      for (const call of round.calls) {
        assert.equal(call.key,key);
        assert.ok(call.bar >= 1 && call.phrase.length > 0 && call.phrase.length <= 3,key);
        for (const c of call.phrase) {
          assert.ok(c.name && !c.name.includes('undefined'),key);
          assert.ok(c.notes.length && c.notes.every(n => n >= 48 && n <= 72),key);
          assert.ok(P.match(c,c.notes).exact,key);
        }
      }
    }
  }
});

test('confirmation needs a clean full-song passage in the same arrangement', () => {
  const state = profile();
  const key = 'mary:melody';
  const log = KH.buildSong(key).song.events.map(() => ({ state:'hit',wrongs:0 }));
  const focus = [{ key, index:4 }];
  const repeat = () => complete(P.create(state,KH.buildSong,0,focus),state);
  repeat();
  assert.equal(state.practice.pending.length,1);
  assert.deepEqual(P.confirmInSong(state,'mary:chords',log),[]);
  assert.deepEqual(P.confirmInSong(state,key,log.map(() => ({ state:'miss' }))),[]);
  assert.deepEqual(P.confirmInSong(state,key,log),[2]);
  assert.deepEqual(P.confirmInSong(state,key,log),[], 'Do not repeat the same celebration');
  repeat();
  log[3].wrongs = 1;
  assert.deepEqual(P.confirmInSong(state,key,log),[],'Notes leading into the mistake count too');
  assert.equal(state.practice.pending.length,0);
});

test('repeated rounds change contour without exceeding the Mac keyboard', () => {
  for (const level of [0,1,2,3,4,5]) {
    const state = profile();
    const variations = new Set();
    for (let echoes=0;echoes<16;echoes++) {
      state.practice = { days:{}, spots:[], level, echoes };
      const { calls } = P.create(state,KH.buildSong,0);
      const notes = calls.flatMap(c => c.phrase.flatMap(p => p.notes));
      assert.ok(notes.every(m => m>=60 && m<=72 && !KH.isBlack(m)));
      variations.add(notes.join(','));
    }
    assert.ok(variations.size >= 6, 'Insufficient variety at level ' + level);
  }
});

test('familiar library songs retain key, chord spelling and deletion privacy', () => {
  const state = profile();
  const key = 'lib:custom:chords:4:2';
  const it = { part:'chords', title:'Ensaio', song:{meter:4, events:[
    { t:0, notes:[45,60,64,67,69], bassPc:9, label:'Am7' },
    { t:4, notes:[49,56,61,65], bassPc:1, label:'Db' },
  ]} };
  const item = k => k===key ? it : null;
  P.award(state,{key,title:it.title,kind:'song',tune:[[60,64,67,69]]},first);
  const round = P.create(state,item,0);
  assert.equal(round.calls[2].key,key);
  assert.deepEqual(round.calls[2].phrase.map(c=>c.name),['Am7','D♭']);
  const focus = P.remember(state,key,[{ state:'hit' },{ state:'miss' }]);
  complete(P.create(state,item,0,focus),state);
  P.remember(state,key,[{ state:'hit' },{ state:'miss' }]);
  state.practice.active = P.create(state,item,0);
  P.forgetSong(state,'custom');
  assert.equal(JSON.stringify(state.practice).includes('Ensaio'),false);
  assert.equal(JSON.stringify(state.practice).includes('lib:custom'),false);
  assert.equal(P.week(state,first).at(-1).earned,true);
  assert.deepEqual(P.week(state,first).at(-1).entry.tune,[]);
});
