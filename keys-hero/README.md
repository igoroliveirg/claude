# 🎹 Keys Hero

A playful, Guitar-Hero-style keyboard teacher built for the **AKAI MPK Mini** (mk1/mk2/mk3/IV), running on your Mac.
Notes fall onto an on-screen copy of your 25 keys. You play them on the MPK and learn the chords step by step.

## Start it on your Mac

1. Plug the **MPK Mini** into your Mac with USB (no driver needed).
2. Install **Google Chrome** if you don't have it. *Safari can't read MIDI keyboards.*
3. Double-click **`Start Keys Hero.command`** in this folder.
   - The first time, macOS may block it. In that case right-click the file, choose **Open**, then click **Open** again.
   - Or run this in Terminal from this folder:
     ```bash
     python3 -m http.server 8765
     ```
     Then open <http://localhost:8765> in Chrome.
4. When Chrome asks **"Use your MIDI devices?"**, click **Allow**. The top-right pill turns green with your MPK's name.

The MPK Mini has no speaker, so Keys Hero plays the sound itself. Turn your Mac's volume up.

No MPK handy? Use the computer keys `A W S E D F T G Y H U J K` (white and black keys from C), and `Z`/`X` to shift the octave.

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

- `index.html`, `style.css`: the app (no install, no build step)
- `js/music.js`: note names, chord formulas, chord detector
- `js/lessons.js`: the curriculum (easy to add songs/lessons)
- `js/game.js`: falling-notes engine (practice and rhythm modes)
- `js/input.js`: Web MIDI and computer-keyboard input (MPK pads on channel 10)
- `js/audio.js`: built-in synth
- `js/app.js`: screens, progress (saved in the browser), settings
