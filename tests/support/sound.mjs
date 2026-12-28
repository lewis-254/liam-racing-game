// A loudspeaker that nobody hears, for the real sound code in Node: an AudioContext that only keeps count of what plays and how loud it was last
// told to be, a page that can be hidden, and a clock that moves when it is told to. Nothing is rendered. Import it before the sound.

// ── the clock ──
const later = globalThis.setImmediate,
  timers = new Map();
let now = 1000,
  ids = 1;
performance.now = () => now;
const set = (run, ms = 0, every = 0) => {
  timers.set(++ids, { run, at: now + ms, every });
  return ids;
};
Object.assign(globalThis, {
  setTimeout: (run, ms) => set(run, ms),
  setInterval: (run, ms) => set(run, ms, Math.max(1, ms)),
  clearTimeout: i => {
    timers.delete(i);
  },
  clearInterval: i => {
    timers.delete(i);
  },
  requestIdleCallback: run => set(run, 0),
});
/** Let time pass: timers when they are due, sounds that are over fall silent, and everything that was promised in between. each(): once per frame. */
export async function pass(ms, each = () => {}) {
  for (const end = now + ms; now < end;) {
    const frame = Math.floor(now / 16);
    now += 4;
    for (const [i, t] of [...timers]) {
      if (t.at > now || !timers.has(i)) continue;
      if (t.every) t.at = now + t.every;
      else timers.delete(i);
      t.run();
    }
    for (const s of [...playing])
      if (now / 1000 >= (s.until ?? (s.loop ? Infinity : s.from + s.buffer.duration))) {
        playing.delete(s);
        s.onended?.();
      }
    if (Math.floor(now / 16) !== frame) each();
    await new Promise(r => later(r));
  }
}

// ── the loudspeaker ──
const KNOBS = ['gain', 'frequency', 'Q', 'threshold', 'knee', 'ratio', 'attack', 'release', 'pan', 'playbackRate', 'detune'];
/** A knob stands where it was last told to go. */
class Knob {
  constructor(v) {
    this.value = v;
  }
  cancelScheduledValues() {}
  setValueCurveAtTime() {}
}
for (const k of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime'])
  Knob.prototype[k] = function (v) {
    this.value = v;
  };
const node = kind => {
  const n = {
    kind,
    out: null,
    connect(to) {
      n.out ??= to;
      return to;
    },
    disconnect() {},
  };
  for (const k of KNOBS) n[k] = new Knob(1);
  return n;
};
/** Everything that is sounding now, and everything that was ever started. */
export const playing = new Set(),
  started = [];
/** How loud a sound was last told to be, at its own fader. */
export const level = s => {
  let n = s.out;
  while (n && n.kind !== 'Gain') n = n.out;
  return n ? n.gain.value : 0;
};
/** What is sounding under this name, loudest first. */
export const sounding = name => [...playing].filter(s => s.buffer?.name === name).sort((a, b) => level(b) - level(a));
/** A sound that is ready before anybody asks for it. */
export const tape = (name, seconds = 2) => ({ name, duration: seconds, length: seconds * 48000, numberOfChannels: 1, sampleRate: 48000 });

export class Speaker {
  constructor() {
    this.sampleRate = 48000;
    this.state = 'suspended';
    this.destination = node('out');
    this.heard = {};
    Speaker.last = this;
  }
  get currentTime() {
    return now / 1000;
  }
  createBuffer(channels, length, sampleRate) {
    return {
      duration: length / sampleRate,
      length,
      numberOfChannels: channels,
      sampleRate,
      getChannelData: () => new Float32Array(length),
      copyToChannel() {},
    };
  }
  createBufferSource() {
    const s = node('source');
    s.start = (at = 0) => {
      s.from = Math.max(at, this.currentTime);
      playing.add(s);
      started.push(s);
    };
    s.stop = (at = 0) => {
      s.until = Math.max(at, this.currentTime);
    };
    return s;
  }
  addEventListener(name, run) {
    (this.heard[name] ||= []).push(run);
  }
  /** What the browser or the phone does to it: 'running', 'suspended', 'interrupted' (a call on an iPhone). */
  turn(state) {
    if (state === this.state) return;
    this.state = state;
    for (const run of this.heard.statechange || []) run();
  }
  resume() {
    return Promise.resolve().then(() => this.turn('running'));
  }
  suspend() {
    return Promise.resolve().then(() => this.turn('suspended'));
  }
}
for (const k of [
  'Gain',
  'DynamicsCompressor',
  'WaveShaper',
  'BiquadFilter',
  'Convolver',
  'StereoPanner',
  'ScriptProcessor',
  'ChannelSplitter',
  'ChannelMerger',
])
  Speaker.prototype['create' + k] = () => node(k);

// ── the page ──
const heard = {};
export const page = {
  hidden: false,
  querySelector: () => null,
  addEventListener: (name, run) => {
    (heard[name] ||= []).push(run);
  },
};
/** Something happens to the page or the window: 'visibilitychange', 'pointerup', 'pageshow'... */
export const happen = name => {
  for (const run of heard[name] || []) run({ type: name });
};
/** The player looks at another tab, or comes back. */
export const hide = on => {
  page.hidden = on;
  happen('visibilitychange');
};
// there is no `window`: that is how the sound knows not to start making its samples. And there is no band: the music is asked for, and that is all
Object.assign(globalThis, { AudioContext: Speaker, document: page, addEventListener: page.addEventListener, removeEventListener() {} });
const warn = console.warn;
console.warn = (...a) => {
  if (a[0] !== '[music]') warn(...a);
};
