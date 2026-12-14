// Schedule into an isolated audio bus. The audio device, not the display frame
// rate, owns the preview clock. A scrub/stop silences even queued notes.
(function () {
  const KH = window.KH;
  const M = KH.Midi;
  M.prepare = (song) => {
    const audio = KH.Audio;
    if (!song.midi || !audio.enabled) return Promise.resolve();
    audio.init();
    return KH.GM?.prepare(audio.ctx, song.backing).catch(() => false) || Promise.resolve();
  };

  // Audition an individual channel at its first entrance. Retain the full
  // tempo map and the original positions so switching back stays in sync.
  M.isolate = song => {
    const backing = song.backing.filter(n => n.line === song.line);
    if (!backing.length) return song;
    const intro = song.time.at(backing[0].t);
    const length = backing.reduce((end, n) => Math.max(end, n.t + n.dur), 0);
    return { ...song, backing, intro, length };
  };

  // Keep chords already ringing over the start of a practice loop. Trim
  // their envelopes and controller timeline to the same beat boundaries.
  M.region = (song, start, end) => {
    const backing = [];
    for (const note of song.backing) {
      if (note.t >= end) break;
      const until = Math.min(end, note.t + note.dur);
      const t = Math.max(start, note.t);
      if (until <= t || (note.channel === 9 && note.t < start)) continue;
      const offset = song.time.at(t) - song.time.at(note.t);
      const seconds = song.time.at(until) - song.time.at(note.t);
      backing.push({ ...note, t: t - start, dur: until - t,
        midiOffset: (note.midiOffset || 0) + offset,
        midiSeconds: (note.midiOffset || 0) + seconds });
    }
    return backing;
  };

  // Replay the mix in source order without adding the simplified practice notes.
  M.listen = function (song, { from = 0, speed = 1, frame, done } = {}) {
    const clock = KH.songTimeline(song, speed);
    const notes = song.backing;
    const end = clock.at(song.length);
    const audio = KH.Audio;
    const bus = audio.bus(song.midiGain);
    const now = () => audio.ctx?.currentTime ?? performance.now() / 1000;
    let cancelled = false, timer, index = 0;
    let origin;
    const stop = () => {
      if (cancelled) return;
      cancelled = true;
      clearTimeout(timer);
      bus?.stop();
    };
    const tick = () => {
      if (cancelled) return;
      const current = now();
      const pos = current - origin;
      while (index < notes.length) {
        const note = notes[index];
        const onset = clock.at(note.t);
        if (onset > pos + .15) break;
        index++;
        const endTime = clock.at(note.t + (note.dur || .5));
        if (endTime < pos || (onset < from && (note.channel === 9 || endTime - from < .08))) continue;
        const start = Math.max(pos, onset, from);
        const sounding = start > onset && note.midiControl
          ? { ...note, midiOffset: (start - onset) * speed } : note;
        KH.fireBacking(sounding, endTime - start, bus, origin + start);
      }
      frame?.(Math.max(from, Math.min(pos, end)), clock);
      if (pos < end + .35) timer = setTimeout(tick, 32);
      else { stop(); done?.(); }
    };
    M.prepare(song).then(() => {
      if (cancelled) return;
      origin = now() + .035 - from;
      tick();
    });
    return stop;
  };
})();
