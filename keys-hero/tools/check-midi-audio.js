// Optional, run by check-interface.js --midi-audio in its isolated renderer.
// Use the mix selected by the preview button, including the source tempo,
// instruments and gain. Replace wall-clock scheduling with an offline render.
module.exports = async function checkMidiAudio() {
  const { KH } = window;
  await KH.MidiLibrary.ready;
  const catalog = window.keysHeroMidi.catalog();
  const entries = KH.LIBRARY.filter(e => catalog[e.id]);
  if (!entries.length) throw Error('Nenhum MIDI instalado para testar.');
  const rate = 22050, seconds = 10, frames = rate * seconds;
  const signatures = new Map();
  const listen = KH.Midi.listen;
  let mix, skipped = 0;
  KH.Midi.listen = (song, { from }) => {
    mix = { song, from };
    return () => {};
  };

  async function render(entry) {
    const { id } = entry;
    mix = null;
    KH.app.show('song', { id });
    document.querySelector('#sg-preview')?.click();
    if (!mix?.song.midi) throw Error('Prévia MIDI indisponível · ' + id);
    const { song, from } = mix;
    document.querySelector('#sg-preview').click();
    const source = KH.MidiLibrary.read(entry);
    if (from !== source.intro || song.backing.length !== source.ordered.length ||
      song.backing.some((n, i) => {
        const b = source.ordered[i];
        return n.m !== b.m || n.t !== b.t || n.channel !== b.channel || n.program !== b.program;
      })) throw Error('A prévia não corresponde ao arquivo selecionado · ' + id);

    // One context per song keeps the previous song's reverb, tails and
    // sample cache completely out of the comparison.
    const ctx = new OfflineAudioContext(2, frames, rate);
    const bus = ctx.createGain();
    bus.gain.value = .7 * song.midiGain;
    bus.connect(ctx.destination);
    const clock = KH.songTimeline(song);
    const clip = song.backing.filter(n => clock.at(n.t) < from + seconds);
    if (!await KH.GM.prepare(ctx, clip)) throw Error('Falha ao preparar timbres · ' + id);
    for (const n of clip) {
      const at = clock.at(n.t);
      if (KH.GM.play(ctx, bus, n, at - from, clock.at(n.t + n.dur) - at)) continue;
      if (n.channel !== 9 || (n.m >= 27 && n.m <= 87) || n.drumKey != null) {
        throw Error('Nota sem timbre · ' + id + ' · ' + n.m);
      }
      skipped++;
    }
    const audio = await ctx.startRendering();
    const left = audio.getChannelData(0), right = audio.getChannelData(1);
    let peak = 0;
    for (let i = 0; i < frames; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
    if (!(peak > .00001 && peak < 1)) throw Error('Pico de áudio inválido · ' + id + ' · ' + peak);
    // A second offline render can change the least significant bits when
    // voices are summed in a different order. Compare peak-normalized stereo
    // samples with a tolerance of 0.01% of peak instead of hashing the bytes.
    const stride = 53;
    const samples = new Float32Array(2 * Math.ceil(frames / stride));
    for (let i = 0, j = 0; i < frames; i += stride) {
      samples[j++] = left[i] / peak;
      samples[j++] = right[i] / peak;
    }
    for (const [other, previous] of signatures) {
      if (!samples.some((v, i) => Math.abs(v - previous[i]) > .0001)) {
        throw Error('Áudio repetido · ' + other + ' e ' + id);
      }
    }
    signatures.set(id, samples);
  }

  try {
    for (const entry of entries) await render(entry);
  } finally {
    KH.Midi.listen = listen;
    KH.app.show('home');
  }
  return `${signatures.size} prévias distintas de ${seconds} s · ${skipped} ${skipped === 1 ? 'evento' : 'eventos'} de percussão fora do banco nas prévias`;
};
