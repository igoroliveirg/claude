# 🎹 Keys Hero

A playful, Guitar-Hero-style keyboard teacher built for the **AKAI MPK Mini** (mk1/mk2/mk3/IV), running on your Mac.
Notes fall onto an on-screen copy of your 25 keys. You play them on the MPK and learn the chords step by step.

## Install the Mac app

1. Download the zip for your Mac (Apple menu  → **About This Mac** → *Chip*):
   - **Apple M1/M2/M3/M4** → `KeysHero-Mac-Apple-Silicon-M1-M2-M3-M4.zip`
   - **Intel** → `KeysHero-Mac-Intel.zip`
2. Double-click the zip to unpack it.
3. **Right-click `Install Keys Hero.command` → Open → Open.** It copies **Keys Hero** into *Applications*, signs it for your Mac and launches it. You only do this once. After that, open Keys Hero from Launchpad, Spotlight or the Dock like any other app.
   - If macOS still says it can't be opened, go to System Settings → Privacy & Security, scroll down, and click **Open Anyway**.
4. Plug the **MPK Mini** in with USB. The top-right pill turns green with its name. No driver, browser or permission prompt is needed.

The MPK Mini has no speaker, so Keys Hero plays the sound itself. Turn your Mac's volume up.

No MPK handy? Use the computer keys `A W S E D F T G Y H U J K` (white and black keys from C), and `Z`/`X` to shift the octave.

### Build the app yourself

```bash
npm install
npm run build:mac   # writes dist/Keys Hero-darwin-arm64 and -x64
npm start           # run it without packaging
```

## MPK Mini controls

| Control | Action |
|---|---|
| Keys | Play |
| **Pad 1** | Start / Next |
| **Pad 2** | Listen (hear the chord) / Play mode |
| **Pad 3** | Pause |
| **Pad 4** | Back |
| **Knob 1** | Volume |
| Octave −/+ buttons | Any octave counts. Press both together to reset |

## How the learning works

Each lesson has 3 steps:

1. **Learn**: a short explanation with an animated keyboard, a 🔊 *Listen* button, and a "**try it**" check that waits until you play the right notes.
2. **Practice** 🐢 (wait mode): the falling notes **stop at the line until you play them**. No pressure.
3. **Play** 🔥: real time with the beat, judged *Perfect / Great / Good / Miss*, with combos and ⭐ stars. You can slow it down in Settings.

Finishing either Practice or Play unlocks the next lesson.

### The path (fastest route to playing real songs)

| World | Lessons |
|---|---|
| 1 · Meet the Keys | Find C (black-key groups) · Five-finger position · Ode to Joy |
| 2 · First Chords | C major (play-skip-play) · The major formula **4+3** (F, G) · The 3-chord trick / 12-bar blues (I–IV–V) |
| 3 · Major vs Minor | Minor = **3+4** (Am, Dm, Em) · **The Magic Four C–G–Am–F** (I–V–vi–IV) · Inversions (lazy hands / voice leading) |
| 4 · Level Up | Left-hand bass + right-hand chord · New key: G–D–Em–C · 7th chords (ii–V–I) · Final jam |

This follows what piano teachers most often recommend for adults who want to play chords fast:
learn the **I–V–vi–IV** chords in C first, since they cover a huge number of pop songs, and practise them slowly.
Learn the *formulas* (major 4+3, minor 3+4) instead of memorising shapes.
Then use **inversions** so your hand barely moves, and only after that move to other keys (G, F) and 7th chords.

### 🧪 Chord Lab

Play anything and it names the chord (with inversion), shows each note's distance from the root in half steps, and explains the feel.
You can also pick any root and type to see and hear how it's built. A cheat sheet sums up how chords work.

## Files

- `main.js`, `package.json`: the Electron wrapper that makes it a native Mac app with MIDI access
- `index.html`, `style.css`, `fonts/`: the app's interface
- `js/music.js`: note names, chord formulas, chord detector
- `js/lessons.js`: the curriculum (easy to add songs/lessons)
- `js/game.js`: falling-notes engine (practice and rhythm modes)
- `js/input.js`: Web MIDI and computer-keyboard input (MPK pads on channel 10)
- `js/audio.js`: built-in synth
- `js/app.js`: screens, progress (saved in the browser), settings

## Mãos 3D (3D ghost hands)

The ghost hands are rigged 3D models rendered with three.js and posed in real time with inverse kinematics so each fingertip lands on its key.

- Models: `models/right-hand.glb` and `models/left-hand.glb`, adapted in Blender from the WebXR Input Profiles "generic-hand" assets (MIT License, © 2019 Amazon; see `models/LICENSE-hands.md`). The adaptation chains the finger joints into proper bone hierarchies, reorients the hands to a palm-down frame, subdivides and smooths the mesh, and adds a skin material.
- Source: `src/hands3d.js`. After changing it or the models, run `npm run build:hands` to regenerate `js/hands3d.js` (`npm run build:mac` does this automatically).
- If WebGL is unavailable the app falls back to the 2D outline hands in `js/hands.js`.

## Biblioteca, níveis e prática adaptativa

- **Biblioteca** (`js/library/*.js`, empacotada em `js/library.js` por `npm run build:library`):
  progressões de acordes de músicas famosas (sem letra nem melodia) e músicas de
  domínio público com melodia. Valide com `node tools/validate-library.js`.
- **Arranjador** (`js/arrange.js`): cada música vira 4 níveis (Iniciante → Difícil),
  em qualquer tom, com banda (bateria + baixo) no estilo da música.
- **Colar cifra** (`js/cifra.js`): cole uma cifra com acordes sobre a letra; a letra vira karaokê e fica só no seu computador.
- **Piano**: Salamander Grand Piano (CC-BY 3.0, ver `samples/LICENSE-piano.md`), embutido em `js/piano-samples.js` por `tools/embed-samples.js`.
- **Prática adaptativa**: dicas do que melhorar, loop do trecho difícil (70% → 100%), tempo que sobe sozinho, ouvir sua versão.
- **Jam**, **Treino do dia** com sequência de dias 🔥.
