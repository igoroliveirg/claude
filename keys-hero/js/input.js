// Input: Web MIDI (AKAI MPK Mini) plus a computer-keyboard fallback.
// MPK Mini defaults: keys on MIDI channel 1, pads on channel 10 (notes 36-43, Bank A).
(function () {
  const KH = (window.KH = window.KH || {});

  const KEYMAP = {
    a: 60, w: 61, s: 62, e: 63, d: 64, f: 65, t: 66, g: 67, y: 68, h: 69, u: 70, j: 71,
    k: 72, o: 73, l: 74, p: 75, ';': 76, "'": 77,
  };

  const keyNames = new Map(Object.entries(KEYMAP).map(([key,n]) => [n, key.toUpperCase()]));

  const I = {
    listeners: new Set(),
    held: new Map(),
    access: null,
    status: 'idle', // idle | unsupported | denied | nodevice | connected
    devices: [],
    selectedId: 'all',
    pcOctave: 0, // computer keyboard octave shift
    sound: true,

    on(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    },
    emit(ev) {
      for (const fn of [...this.listeners]) {
        try {
          fn(ev);
        } catch (e) {
          console.error(e);
        }
      }
    },

    async initMIDI() {
      if (this.access) return;
      if (!navigator.requestMIDIAccess) {
        this.status = 'unsupported';
        this.emit({ type: 'devices' });
        return;
      }
      try {
        this.access = await navigator.requestMIDIAccess({ sysex: false });
        this.access.onstatechange = () => this.refresh();
        this.refresh();
      } catch (e) {
        console.warn('MIDI access failed', e);
        this.status = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'denied' : 'error';
        this.emit({ type: 'devices' });
      }
    },

    refresh() {
      if (!this.access) return;
      const connected = [...this.access.inputs.values()].filter(d => d.state !== 'disconnected');
      if (this.devices.some(d => !connected.includes(d)) && this.held.size) this.interrupt();
      this.devices = connected;
      this.devices.forEach((inp) => {
        inp.onmidimessage = (e) => this.onMessage(inp, e);
      });
      this.status = this.devices.length ? 'connected' : 'nodevice';
      this.emit({ type: 'devices' });
    },

    deviceLabel() {
      if (this.status === 'connected') {
        const d = this.devices.find((x) => x.id === this.selectedId) || this.devices[0];
        const akai = this.devices.find((x) => /mpk/i.test(x.name));
        return (this.selectedId === 'all' && akai ? akai : d).name;
      }
      return null;
    },

    onMessage(inp, e) {
      // Only filter by the chosen device while it is actually connected: device
      // IDs can change after a replug or sleep, which would otherwise mute all keys.
      if (this.selectedId !== 'all' && inp.id !== this.selectedId && this.devices.some((d) => d.id === this.selectedId)) return;
      const [st, d1, d2] = e.data;
      const cmd = st & 0xf0;
      const ch = st & 0x0f;
      if (cmd === 0x90 && d2 > 0) {
        if (ch === 9) this.emit({ type: 'pad', pad: d1 - 36, note: d1, vel: d2 });
        else this.noteOn(d1, d2);
      } else if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) {
        if (ch !== 9) this.noteOff(d1);
      } else if (cmd === 0xb0) {
        this.emit({ type: 'cc', cc: d1, value: d2 });
      }
    },

    noteOn(m, vel = 100) {
      this.held.set(m, vel);
      if (this.sound) KH.Audio.noteOn(m, vel);
      this.emit({ type: 'noteon', note: m, vel });
    },

    noteOff(m) {
      if (!this.held.has(m)) return;
      this.held.delete(m);
      KH.Audio.noteOff(m);
      this.emit({ type: 'noteoff', note: m });
    },

    heldNotes() {
      return [...this.held.keys()];
    },

    // Notify exercises before releasing keys. A partial chord on loss of
    // keyboard focus or MIDI connection is not a graded attempt.
    interrupt() {
      this.emit({ type: 'interrupt' });
      this.releaseAll();
    },

    releaseAll() {
      for (const m of this.heldNotes()) this.noteOff(m);
    },

    // The same mapping drives real keystrokes and labels on the piano.
    computerKeyFor(m, anyOctave = false) {
      if (this.status === 'connected') return '';
      return keyNames.get(m - this.pcOctave * 12) || (anyOctave ? keyNames.get(60 + KH.mod12(m)) : '');
    },

    bindComputerKeyboard() {
      const playing = new Map();
      const typing = (e) => e.target.matches('textarea, select, input:not([type="range"]):not([type="checkbox"])') ||
        e.target.isContentEditable || !!document.querySelector('dialog[open]');
      window.addEventListener('keydown', (e) => {
        if (typing(e) || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
        const k = e.key.toLowerCase();
        if (k === 'z') { this.releaseAll(); this.pcOctave = Math.max(-2, this.pcOctave - 1); this.emit({ type: 'pcoctave' }); return; }
        if (k === 'x') { this.releaseAll(); this.pcOctave = Math.min(1, this.pcOctave + 1); this.emit({ type: 'pcoctave' }); return; }
        if (k in KEYMAP) {
          e.preventDefault();
          KH.Audio.init();
          const m = KEYMAP[k] + this.pcOctave * 12;
          playing.set(e.code, m);
          this.noteOn(m, 100);
        }
      });
      window.addEventListener('keyup', (e) => {
        // A key typed in search must not release a note held on a MIDI keyboard.
        if (!playing.has(e.code)) return;
        this.noteOff(playing.get(e.code));
        playing.delete(e.code);
      });
      window.addEventListener('blur', () => {
        playing.clear();
        this.interrupt();
      });
    },
  };

  KH.Input = I;
})();
