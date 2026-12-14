// One tempo map for the full mix, the keys to practise, loops and replays.
// MIDI positions are quarter notes. Convert at the edges of the player only.
(function () {
  const KH = window.KH;
  const M = KH.Midi;
  const byTime = (a, b) => a.t - b.t;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
  const role = [
    'Piano', 'Percussão melódica', 'Órgão', 'Violão e guitarra', 'Baixo', 'Cordas',
    'Cordas e coro', 'Metais', 'Sax e sopros', 'Flauta', 'Sintetizador', 'Textura',
    'Efeitos', 'Instrumento acústico', 'Percussão', 'Efeitos',
  ];
  const family = program => role[Math.floor(program / 8)];
  const isPart = part => /^midi(?:-chords|-\d+-\d+)?$/.test(part || '');
  const isChords = part => part === 'chords' || part === 'midi-chords';

  function clock(tempos) {
    const points = [];
    let seconds = 0;
    for (const { t, bpm } of tempos) {
      if (!(bpm >= 8 && bpm <= 1000)) continue;
      const prev = points.at(-1);
      if (!prev && t > 0) points.push({ t: 0, sec: 0, spb: .5 });
      if (t) seconds += (t - points.at(-1).t) * points.at(-1).spb;
      points.push({ t, sec: seconds, spb: 60 / bpm });
    }
    if (!points.length) points.push({ t: 0, sec: 0, spb: .5 });
    function find(key, n) {
      let a = 0, b = points.length;
      while (a + 1 < b) {
        const mid = (a + b) >> 1;
        if (points[mid][key] > n) b = mid;
        else a = mid;
      }
      return points[a];
    }
    const at = t => {
      const p = find('t', t);
      return p.sec + (t - p.t) * p.spb;
    };
    const beat = seconds => {
      const p = find('sec', seconds);
      return p.t + (seconds - p.sec) / p.spb;
    };
    return {
      at, beat,
      shift(start) {
        const s = at(start);
        return { at: t => at(t + start) - s, beat: sec => beat(sec + s) - start,
          shift: offset => this.shift(start + offset) };
      },
    };
  }

  function analyse(bytes, entry, options = {}) {
    const raw = M.read(bytes);
    // Some teaching exports have a faster rehearsal tempo. Only explicitly
    // annotated catalog files get this adjustment. Preserve relative tempo
    // changes, controller timing, and the bytes supplied by the arranger.
    if (Number.isFinite(options.playbackBpm) && options.playbackBpm >= 30 && options.playbackBpm <= 250) {
      const scale = raw.tempos[0].bpm / options.playbackBpm;
      for (const change of raw.tempos) change.bpm /= scale;
      for (const track of raw.tracks) for (const note of track.notes) {
        if (note.midiControl) {
          note.midiSeconds *= scale;
          for (const point of note.midiAutomation) point.t *= scale;
        }
      }
    }
    const map = clock(raw.tempos);
    const groups = new Map();
    const notes = [];
    let first = Infinity, last = 0;
    // The manifest identifies duplicate layers and non-musical setup tracks
    // in a few reviewed files by index. Personal imports have no exclusions.
    const omit = new Set(Array.isArray(options.omitTracks) ? options.omitTracks : []);
    for (const track of raw.tracks) {
      if (omit.has(track.index)) continue;
      for (const note of track.notes) {
        // Karaoke files can put silent lyric markers on their own channel.
        // Never teach those as notes or wait through rows of muted markers.
        if (note.midiControl?.volume === 0 && !note.midiAutomation?.some(c => c.volume > 0)) continue;
        if (note.channel === 9 && note.vel === 1 && note.m < 16) continue;
        // A few catalog files have missing note-offs and encode holds of
        // several minutes. Only flagged downloads get this repair. Personal
        // imports and the original files on disk are never edited.
        if (options.trimHolds && map.at(note.t + note.dur) - map.at(note.t) > 20) {
          note.dur = Math.min(note.dur, 8);
          if (note.midiControl) {
            note.midiSeconds = map.at(note.t + note.dur) - map.at(note.t);
            note.midiAutomation = note.midiAutomation.filter(p => p.t < note.midiSeconds);
          }
        }
        const id = `midi-${track.index}-${note.channel}`;
        if (!groups.has(id)) groups.set(id, {
          id, name: track.name.replace(/[\0-\x1f]/g, ' ').trim().slice(0, 55),
          program: note.program, channel: note.channel, notes: [],
        });
        first = Math.min(first, note.t);
        last = Math.max(last, note.t + note.dur);
        groups.get(id).notes.push(note);
        const event = { ...note, line: id, kind: 'midi' };
        // Only a reviewed file can assign a substitute sample to a note
        // above the drum bank. Keep the source pitch and dynamics intact.
        if (note.channel === 9 && note.m > 87 && options.drumMap?.[note.m] != null) {
          event.drumKey = options.drumMap[note.m];
        }
        notes.push(event);
      }
    }
    // Reverse cymbals, telephone rings, applause and similar GM sound
    // effects belong to the mix. Never turn them into piano prompts. Some
    // sequencers also write inaudible setup notes with velocity 1–6.
    const playable = [];
    for (const group of groups.values()) {
      if (group.channel === 9) continue;
      const pitched = group.notes.filter(n => n.program < 119);
      const audible = pitched.filter(n => n.vel >= 7 && n.m >= 12);
      if (audible.length) playable.push({ ...group, program: audible[0].program, notes: audible });
    }
    // A genuinely pianissimo personal recording can be uniformly quiet.
    // Retain it if there would otherwise be no pitched exercise at all.
    if (!playable.length) for (const group of groups.values()) {
      const quiet = group.notes.filter(n => n.channel !== 9 && n.program < 119);
      if (quiet.length) playable.push({ ...group, program: quiet[0].program, notes: quiet });
    }
    if (!playable.length) throw Error('O MIDI não contém uma parte com notas para tocar.');
    if (notes.length > 65000 || map.at(last) - map.at(first) > 1800) {
      throw Error('Escolha uma música com até 30 minutos e 65 mil notas.');
    }
    const signature = raw.meters.filter(p => p.t <= first).at(-1);
    const meter = clamp(signature.numerator * 4 / signature.denominator, 1, 16);
    const study = options.study === true;
    const origin = study ? 0 : Math.floor(first / meter) * meter;
    const time = map.shift(origin);
    const length = study ? Math.max(KH.expandChart(entry).length, last) : last - origin;
    const total = time.at(length);
    const bpm = Math.round(60 * length / total);
    const ordered = notes.sort(byTime);
    const intro = time.at(first - origin);
    for (const n of ordered) n.t -= origin;
    // Keep the original pitch and dynamics in the audio, even for a small keyboard.
    for (const part of playable) {
      let separate = 0, previous = -1, mid = 0;
      for (const n of part.notes) {
        if (n.t - previous > .075) separate++;
        previous = n.t;
        mid += n.m;
        n.t -= origin;
      }
      mid /= part.notes.length;
      const monophony = separate / part.notes.length;
      const span = (part.notes.at(-1).t - part.notes[0].t) / length;
      const density = separate / total;
      const coverage = Math.min(1, density * 1.8);
      const tagged = /\b(mel[oó]d\w*|vocals?|voice|lead vocal|voz|canto|singer|chant|chanteur|mel)\b/i.test(part.name);
      const instrument = family(part.program);
      const isPiano = part.program <= 7;
      const early = Math.min(1, part.notes[0].t / 24);
      part.rank = 6 * monophony + 5 * span + Math.min(4, Math.log2(separate + 1) / 2)
        + (tagged ? 9 : 0) + (isPiano ? 3 : 0) - (mid < 48 ? 9 : 0)
        - (part.program >= 32 && part.program <= 39 ? 7 : 0) - early * 2
        - (separate < 8 ? 12 : 0) + (part.channel === 3 && monophony > .9 ? 2 : 0)
        - (1 - coverage) * 10 - (part.program >= 96 && part.program !== 104 ? 3 : 0);
      part.label = `${tagged ? 'Melodia' : instrument} · canal ${part.channel + 1}`;
    }
    playable.sort((a, b) => b.rank - a.rank);
    const names = new Set();
    for (const p of playable) {
      if (names.has(p.label)) p.label += ' · faixa ' + (Number(p.id.split('-')[1]) + 1);
      names.add(p.label);
    }
    // Keep extremely quiet or out-of-range individual tracks available even
    // when there is too little musical information to estimate harmony.
    const width = meter <= 3 ? meter : meter / 2;
    // Bound the work for files with many simultaneous, extremely long notes.
    const overlaps = ordered.reduce((sum, n) =>
      sum + (harmonicNote(n) ? Math.ceil(n.dur / width) + 1 : 0), 0);
    const canEstimate = overlaps > 0 && overlaps <= 1_000_000;
    // Taiko, melodic toms and synth drums are still available to practise
    // individually, but the automatic guide prefers the pitched ensemble.
    const melodic = playable.filter(p => p.program < 116);
    const guide = pianoGuide(melodic.length ? melodic : playable, meter);
    const meterName = signature.numerator + '/' + signature.denominator;
    return { id: entry.id, ordered, playable, guide, meter, meterName, time, length, bpm, total, intro, origin,
      study, canEstimate, excerpt: options.excerpt === true,
      gain: Number.isFinite(options.gain) ? clamp(options.gain, .25, 32) : 4,
      drums: ordered.some(n => n.channel === 9), meters: raw.meters, tempos: raw.tempos };
  }

  // A singer or soloist often rests for many bars. For the default exercise,
  // follow one real part per bar, preferring the principal voice when present
  // and playing a keyboard or another active line during instrumental breaks.
  // This never inserts MIDI events into the mix.
  function pianoGuide(parts, meter) {
    if (parts.length === 1) return parts[0];
    const bars = new Map();
    for (const part of parts) {
      for (const n of part.notes) {
        const bar = Math.floor(n.t / meter);
        if (!bars.has(bar)) bars.set(bar, new Map());
        const lines = bars.get(bar);
        if (!lines.has(part)) lines.set(part, []);
        lines.get(part).push(n);
      }
    }
    const notes = [];
    let previous;
    for (const bar of [...bars.keys()].sort((a, b) => a - b)) {
      const lines = bars.get(bar);
      let chosen, highest = -Infinity;
      for (const [part, events] of lines) {
        const weight = part.rank + (part === previous ? 1.3 : 0)
          + Math.min(1.5, events.length / 4) - (events.length === 1 ? 2 : 0);
        if (weight > highest) { chosen = part; highest = weight; }
      }
      for (const n of lines.get(chosen)) notes.push(n);
      previous = chosen;
    }
    return notes.length ? { id: 'midi', notes, label: 'Guia de piano' } : parts[0];
  }

  // Compress the *exercise* to C3–C5. Sounding tracks keep every original octave.
  function targets(part, level, transpose, time) {
    const blocks = [];
    for (const note of part.notes) {
      const prev = blocks.at(-1);
      if (!prev || time.at(note.t) - time.at(prev.t) > .045) {
        blocks.push({ t: note.t, notes: [note.m], end: note.t + note.dur });
      } else {
        prev.notes.push(note.m);
        prev.end = Math.max(prev.end, note.t + note.dur);
      }
    }
    // A piano reduction may alternate the melody with a bass octave on every
    // offbeat. Keep the upper line for beginners. Larger chords and bass
    // answers remain available at the other levels.
    const highest = blocks.map(b => Math.max(...b.notes));
    const sorted = highest.map(n => n + transpose).sort((a, b) => a - b);
    const shift = 12 * Math.round((60 - sorted[sorted.length >> 1]) / 12);
    const limit = [0, 1, 2, 3, 5][level];
    const events = [];
    for (const [i, block] of blocks.entries()) {
      if (level === 1 && i && i + 1 < blocks.length &&
        highest[i] <= Math.min(highest[i - 1], highest[i + 1]) - 11 &&
        blocks[i + 1].t - blocks[i - 1].t < 1.6) continue;
      const notes = [];
      for (let m of block.notes.sort((a, b) => b - a)) {
        m += transpose + shift;
        while (m < 48) m += 12;
        while (m > 72) m -= 12;
        if (!notes.some(p => p % 12 === m % 12)) notes.push(m);
        if (notes.length >= limit) break;
      }
      // Collapse ornaments that would require faster-than-playable repeated hits.
      if (events.length && time.at(block.t) - time.at(events.at(-1).t) < [0, .165, .135, .095, .06][level]) continue;
      events.push({ t: block.t, notes: notes.sort((a, b) => a - b), dur: block.end - block.t });
    }
    for (let i = 1; i < events.length; i++) {
      const prev = events[i - 1];
      prev.dur = Math.min(prev.dur, events[i].t - prev.t);
    }
    return events;
  }

  // Infer the changing harmony from the actual accompanying instruments.
  // Sustained notes count in each window. Percussion never votes for a chord.
  const harmonicNote = n => n.channel !== 9 && n.program < 116 && n.m >= 21 && n.m <= 108 && n.vel >= 12;
  function harmony(score, entry) {
    if (score.harmony) return score.harmony;
    if (score.canEstimate === false) return [];
    const width = score.meter <= 3 ? score.meter : score.meter / 2;
    const windows = Array.from({ length: Math.ceil(score.length / width) }, () =>
      ({ energy: new Float64Array(12), bass: new Float64Array(12), sustained: new Set(), start: Infinity }));
    for (const n of score.ordered) {
      if (!harmonicNote(n)) continue;
      const end = n.t + n.dur;
      for (let i = Math.floor(n.t / width); i < windows.length && i * width < end; i++) {
        const frame = windows[i];
        const a = Math.max(n.t, i * width);
        const duration = Math.min(end, (i + 1) * width) - a;
        if (duration <= 0) continue;
        const energy = Math.sqrt(duration) * n.vel / 100;
        if (duration >= Math.min(.7, width * .6)) frame.sustained.add(n.m % 12);
        const isBass = n.program >= 32 && n.program <= 39;
        frame.energy[n.m % 12] += energy * (n.m > 74 ? .65 : 1);
        if (isBass || n.m < 52) {
          const weight = energy * (isBass ? 1.8 : 1);
          frame.bass[n.m % 12] += weight;
          // A bass pickup can state the new root an eighth note early,
          // then release just before the downbeat. Give it some weight in
          // the next chord without advancing the exercise's actual onset.
          const boundary = (i + 1) * width;
          if (windows[i + 1] && n.t >= boundary - .55 && end <= boundary && end >= boundary - .12) {
            frame.energy[n.m % 12] -= energy * .55;
            frame.bass[n.m % 12] -= weight * .55;
            windows[i + 1].energy[n.m % 12] += energy * .85;
            windows[i + 1].bass[n.m % 12] += weight;
          }
        }
        frame.start = Math.min(frame.start, a);
      }
    }
    const chart = KH.expandChart(entry);
    const vocabulary = new Set(chart.segs.map(s => KH.triadId(s.sym)));
    const key = KH.notePc(entry.key.replace(/m$/, ''));
    const useFlats = KH.FLAT_KEYS.has((key + (entry.key.endsWith('m') ? 3 : 0)) % 12);
    const shapes = [['', 4, 7], ['m', 3, 7], ['dim', 3, 6], ['sus4', 5, 7], ['aug', 4, 8]];
    const segments = [];
    for (const [i, frame] of windows.entries()) {
      let total = frame.energy.reduce((s, v) => s + v, 0);
      if (!total || !Number.isFinite(frame.start)) continue;
      // An arpeggio may not state its root until the second half of a bar.
      // Use the neighbour as context, without moving any notes or bass hits.
      const other = score.meter > 3 && windows[i ^ 1];
      const partnerTotal = other && other.energy.reduce((s, v) => s + v, 0);
      const blend = partnerTotal ? Math.min(.3, .22 * total / partnerTotal) : 0;
      const weights = frame.energy.map((v, pc) => v + (blend ? blend * other.energy[pc] : 0));
      total += blend ? blend * partnerTotal : 0;
      const bass = frame.bass.reduce((s, v) => s + v, 0);
      const prev = segments.at(-1);
      const previous = prev && KH.parseChord(prev.sym);
      const bar = Math.floor(i * width / score.meter);
      let best, value = -Infinity;
      for (let r = 0; r < 12; r++) {
        const weight = d => weights[(r + d) % 12] / total;
        for (const [suffix, third, fifth] of shapes) {
          const seventh = suffix === '' || suffix === 'm'
            ? weight(10) >= weight(11) ? 10 : 11 : null;
          const continuation = previous?.root === r && previous.seventh === seventh;
          const extended = seventh && weight(seventh) > .12 && weight(third) > .07 &&
            (frame.sustained.has((r + seventh) % 12) || continuation) &&
            (weight(0) > .09 || (bass && frame.bass[r] / bass > .19) ||
             continuation);
          const symbol = KH.spellPc(r, useFlats) + suffix + (extended ? seventh === 10 ? '7' : '7M' : '');
          const prior = vocabulary.has(r + suffix) ? .08 : 0;
          const fit = weight(0) + weight(third) + weight(fifth) * .94 +
            (bass ? frame.bass[r] / bass * .27 : weight(0) * .16) + prior +
            (extended ? weight(seventh) * .88 - .075 : 0) +
            (prev?.sym === symbol ? prev.bar === bar ? .08 : .035 : 0) - (suffix.length > 1 ? .09 : 0);
          if (fit > value) {
            value = fit;
            best = symbol;
          }
        }
      }
      const t = frame.start;
      const end = Math.min((i + 1) * width, score.length);
      if (prev && prev.sym === best && prev.bar === bar && t - prev.end < .15) prev.end = end;
      else segments.push({ sym: best, t, end, bar });
    }
    score.harmony = segments;
    return segments;
  }

  function makeChords(score, entry, level, transpose) {
    const key = KH.notePc(entry.key.replace(/m$/, ''));
    let previous = null;
    const events = [];
    for (const s of harmony(score, entry)) {
      const label = KH.transposeSym(s.sym, transpose, key);
      const c = KH.parseChord(label);
      const notes = KH.voice(KH.chordPcs(c, level), previous, level === 4 ? 60 : 55, 72);
      previous = notes;
      const step = level === 1 ? s.end - s.t : level === 2 ? 2 : 1;
      if (!(step > 0)) continue;
      for (let t = s.t; t < s.end - 1e-6; t += step) {
        const addBass = level === 4 && t === s.t;
        events.push({ t, dur: Math.min(s.end - t, step), label, chord: true,
          notes: addBass ? [48 + c.root, ...notes] : notes, ...(addBass ? { bassPc: c.root } : {}) });
      }
    }
    return events;
  }

  function play(entry, source, part, level, tr) {
    const line = part === 'midi' ? source.guide : source.playable.find(p => p.id === part) || source.playable[0];
    const chords = part === 'midi-chords';
    // Study files follow the written bar grid exactly, so use its chord names,
    // inversions and section boundaries instead of guessing them from the mix.
    const chart = source.study && chords
      ? KH.arrangeSong(entry, { part: 'chords', level, transpose: tr, band: false }) : null;
    const events = chart ? chart.song.events
      : chords ? makeChords(source, entry, level, tr) : targets(line, level, tr, source.time);
    if (!events.length) throw Error('Não foi possível extrair notas desta faixa.');
    const backing = source.ordered.map(n => {
      if (!tr || n.channel === 9) return n;
      return { ...n, m: clamp(n.m + tr, 0, 127) };
    });
    return {
      id: entry.id, part, level, transpose: tr, title: entry.title, artist: entry.artist,
      emoji: entry.emoji || '🎵', keyName: tr ? (tr > 0 ? '+' : '') + tr + ' st' : 'do MIDI',
      partName: (chart ? 'Acordes da cifra' : chords ? 'Acordes estimados' : line.label) + ' · ' + KH.LEVELS[level].name,
      chords: chart ? chart.chords : chords ? [...new Set(events.map(e => e.label))] : [],
      song: { bpm: source.bpm, meter: source.meter, meterName: source.meterName, time: source.time,
        length: source.length, intro: source.intro, midiGain: source.gain, events, backing, midi: true, hasDrums: source.drums,
        line: chords ? null : line.id },
    };
  }

  Object.assign(M, { isPart, isChords, clock, analyse, play, harmony, targets });
})();
