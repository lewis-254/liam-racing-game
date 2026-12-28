// The soundtrack, live. Every piece is synthesised in the background into loopable stems, which play in step and are mixed to follow the race.
//
//   const music = createMusic(ctx, destination)
//   music.play('pwani', { fade: 1, intensity: .3 })                               starts as soon as the layers you would hear are ready
//   music.set({ intensity: 0..1, boost, finalLap, drift: 0..1, sunbird })          cheap, call it every frame; changes land on the beat
//   music.stinger('start' | 'finalLap' | 'win' | 'lose' | 'egg' | 'feather' | 'unlock' | 'sunbird')      'start' also puts the loop back on bar one
//   await music.prepare('hatch')   music.stop(1)   music.beat -> { bar, beat, phase, bpm }   music.key -> 'g major' now, music.onkey = key => {}
//   music.moments('hatch') -> { fifth, swell, open, amen, last } in seconds   music.onend = id => {} when a piece that plays once is over
// Pieces: menu garage story, pwani nyika jiji ziwa moto kilele nyota, win lose, summit hatch (which hands over to glow), credits, retro (the old flat game, playing the tune of pwani)
import { pcOf, nameOf } from './notation.js';
import { addUp2 } from './space.js';

const KEYS = {
  menu: 'c major',
  retro: 'g major',
  garage: 'd major',
  story: 'c major',
  pwani: 'g major',
  nyika: 'c major',
  jiji: 'd minor',
  ziwa: 'g major',
  moto: 'e minor',
  kilele: 'c major',
  nyota: 'c major',
  win: 'c major',
  lose: 'c major',
  summit: 'c major',
  hatch: 'c major',
  glow: 'c major',
  credits: 'c major',
};
const FLAIRS = ['start', 'finalLap', 'swell', 'egg', 'sunbird', 'win', 'lose', 'feather', 'unlock'];
const LAYERS = { harm: 0, bass: 0.12, low: 0.32, lead: 0.48, high: 0.57 }; // how hard you must be racing before each layer joins: shakers and cymbals last, when you fly
const ORDER = ['bed', 'main', 'harm', 'bass', 'low', 'high', 'lead', 'tune', 'choir', 'lift', 'sunbird', 'drift'];
const HITS = new Set(['low', 'high', 'bass', 'lift']); // layers that begin with a bang come in dead on the beat, the rest swell in
const DRUMS = new Set(['low', 'high']),
  TONED = new Set(['bed', 'harm', 'lead', 'choir']);
const DUCK = { finalLap: 0.5, win: 0.25, lose: 0.28, egg: 0.85, feather: 0.45, unlock: 0.5, sunbird: 0.6 };
// In a race the band shares the room with engines, wind and coins; on a menu it is alone, and at the same setting the whole game would drop by 8 LU. These pieces play up to meet the race.
const ALONE = { menu: 1.45, garage: 1.45, credits: 1.4, story: 1.3, win: 1.4, lose: 1.3 };
const HUM = 0.13; // the level of the held chord that stands in until the first piece is ready: about 8 LU under the menu music
const NEXT = { menu: ['retro', 'pwani'], retro: ['pwani'], kilele: ['summit', 'hatch'], summit: ['hatch', 'glow'], hatch: ['glow'] };
const FIRST = 7.5,
  HELLO = 0.74; // after GO the whole band plays, tune and all, for this long, however slowly the cars get away
const EAGER = new Set(['summit', 'retro']); // what follows these must never be late
const UP = Math.pow(2, 1 / 12); // the last lap goes up a semitone, and that much faster
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t,
  dB = d => Math.pow(10, d / 20),
  num = v => (v === true ? 1 : clamp(+v || 0));
const major = key => (pcOf(key) + (/minor|harmonic|dorian/.test(key) ? 3 : 0)) % 12;

/** A gain that knows its own plan, so a new move can start from the middle of the last one in every browser. */
class Fader {
  constructor(ctx, param, v = 0) {
    this.ctx = ctx;
    this.p = param;
    this.pts = [[0, v]];
    param.value = v;
  }
  at(t) {
    const q = this.pts;
    if (t <= q[0][0]) return q[0][1];
    for (let i = 1; i < q.length; i++)
      if (t < q[i][0]) {
        const [a, x] = q[i - 1],
          [b, y] = q[i];
        return x + ((y - x) * (t - a)) / (b - a);
      }
    return q[q.length - 1][1];
  }
  /** Drop the old plan and follow these points from here: [[time, value], ...]. */
  plan(list) {
    const n = this.ctx.currentTime,
      cur = this.at(n);
    this.p.cancelScheduledValues(n);
    this.p.setValueAtTime(cur, n);
    this.pts = [[n, cur]];
    for (const [t, v] of list) {
      const s = Math.max(t, n);
      this.p.linearRampToValueAtTime(v, s);
      this.pts.push([s, v]);
    }
  }
  to(v, when, secs) {
    const n = this.ctx.currentTime,
      s = Math.max(when, n);
    this.plan([
      [s, this.at(n)],
      [s + secs, v],
    ]);
  }
}

/** Straight to 80%, then rounds off below full scale. Covers -2..2, so what goes in is halved first. */
function ceiling() {
  const c = new Float32Array(4097);
  for (let i = 0; i < 4097; i++) {
    const x = (i - 2048) / 1024,
      a = Math.abs(x);
    c[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.17 * Math.tanh((a - 0.8) / 0.17));
  }
  return c;
}

/** The kitchen: a few workers that render stems, most wanted first. Without module workers the page does it in small slices. */
export class Kitchen {
  constructor() {
    this.queue = [];
    this.hands = [];
    this.jobs = new Map();
    this.n = 0;
    this.max = (navigator.hardwareConcurrency || 4) >= 8 ? 3 : 2;
    this.local = false;
    this.nap = 0;
  }
  cook(id, stem, base, lite, rank) {
    return new Promise((ok, no) => {
      this.queue.push({ job: ++this.n, id, stem, base, lite, rank, ok, no });
      this.go();
    });
  }
  hurry(id, rank) {
    for (const j of this.queue) if (j.id === id) j.rank = Math.min(j.rank, rank + (j.rank % 1));
  }
  go() {
    clearTimeout(this.nap);
    this.queue.sort((a, b) => a.rank - b.rank || a.job - b.job);
    if (this.local) {
      this.slice();
      return;
    }
    while (this.queue.length) {
      let h = this.hands.find(x => !x.job);
      if (!h) {
        if (this.hands.length >= this.max) return;
        try {
          h = this.hire();
        } catch {
          this.strike();
          return;
        }
      }
      const j = (h.job = this.queue.shift());
      h.t = setTimeout(() => this.lost(h), Kitchen.LIMIT * 1000);
      h.w.postMessage({ job: j.job, id: j.id, stem: j.stem, base: j.base, lite: j.lite });
    }
    if (!this.hands.some(h => h.job))
      this.nap = setTimeout(() => {
        for (const h of this.hands) h.w.terminate();
        this.hands = [];
      }, 15000);
  }
  hire() {
    const h = { w: new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), job: null };
    h.w.onmessage = ({ data }) => {
      clearTimeout(h.t);
      const j = h.job;
      h.job = null;
      h.good = true;
      if (j) data.error ? j.no(new Error(data.error)) : j.ok(data);
      this.go();
    };
    h.w.onerror = e => {
      e.preventDefault?.();
      clearTimeout(h.t);
      if (h.good && h.job) {
        h.job.no(new Error(e.message));
        h.job = null;
        this.go();
      } else this.strike();
    };
    this.hands.push(h);
    return h;
  }
  /** Workers will not start here: take the jobs back and do them on the page. */
  strike() {
    if (this.local) return;
    this.local = true;
    for (const h of this.hands) {
      clearTimeout(h.t);
      if (h.job) this.queue.unshift(h.job);
      h.w.terminate();
    }
    this.hands = [];
    this.go();
  }
  /** A worker that has said nothing for LIMIT seconds is taken for dead: it is let go and its stem is cooked again by another, once. Without this its piece would never begin. */
  lost(h) {
    const i = this.hands.indexOf(h);
    if (i < 0) return;
    this.hands.splice(i, 1);
    try {
      h.w.terminate();
    } catch {
      /* gone already */
    }
    const j = h.job;
    h.job = null;
    if (j) {
      if (j.again) j.no(new Error('music worker silent'));
      else {
        j.again = true;
        this.queue.push(j);
      }
    }
    this.go();
  }
  async slice() {
    if (this.busy) return;
    this.busy = true;
    const { Renderer } = await import('./render.js');
    while (this.queue.length) {
      const j = this.queue.shift();
      try {
        const R = new Renderer({ base: j.base, lite: j.lite }),
          t = await loadTrack(j.id),
          a = performance.now(),
          s = await R.stemAsync(t, j.stem);
        j.ok({ ...s, ms: performance.now() - a });
      } catch (e) {
        j.no(e);
      }
    }
    this.busy = false;
  }
}
/** Seconds a worker may spend on one stem. The slowest took 5 s on a laptop; a slow phone can need eight times that, and a mistake here costs the whole stem again. */
Kitchen.LIMIT = 180;
const loadTrack = id =>
  id.startsWith('st_') ? import('./stingers.js').then(m => m.default[id.slice(3)]) : import(`./tracks/${id}.js`).then(m => m.default);

export function createMusic(ctx, destination) {
  const now = () => ctx.currentTime,
    G = (to, v = 1) => {
      const g = ctx.createGain();
      g.gain.value = v;
      if (to) g.connect(to);
      return g;
    },
    lp = to => {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = 0.5;
      f.frequency.value = 20000;
      f.connect(to);
      return f;
    };
  const base = ctx.sampleRate % 11025 === 0 ? 44100 : 48000,
    phone = matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent),
    lite = (navigator.deviceMemory || 8) <= 2 ? 2 : phone ? 1 : 0,
    room = phone || (navigator.deviceMemory || 8) <= 4 ? 96e6 : 240e6; // lite: lower sample rates; room: bytes of music kept
  const kitchen = new Kitchen(),
    songs = new Map(),
    flair = new Map(),
    shaper = ctx.createWaveShaper(),
    out = G(shaper, 0.5),
    bed = G(out),
    ducker = new Fader(ctx, bed.gain, 1),
    flairs = G(out);
  shaper.curve = ceiling();
  shaper.connect(destination); // flourishes on top of a full mix can go over: lean, never clip
  const S = { intensity: 0.5, boost: 0, finalLap: false, drift: 0, sunbird: false },
    beat = { bar: 0, beat: 0, phase: 0, bpm: 120 };
  let deck = null,
    wanted = null,
    applied = -1,
    appliedAt = -1,
    flairAsked = false;

  // ------------------------------------------------------------ cooking and storing
  function toBuffer({ l, r, sr }) {
    const fill = (a, b, rate) => {
      const buf = ctx.createBuffer(b ? 2 : 1, a.length, rate);
      buf.copyToChannel(a, 0);
      if (b) buf.copyToChannel(b, 1);
      return buf;
    };
    try {
      return fill(l, r, sr);
    } catch {
      const up = x => {
        const o = new Float32Array(x.length * 2);
        addUp2(x, o, 1, true);
        return o;
      };
      return fill(up(l), r && up(r), sr * 2);
    } // some old browsers refuse low rates
  }
  /** Start (or hurry) the rendering of a piece. rank: 0 now, 100 soon, 200 some time. */
  function fetchSong(id, rank) {
    let s = songs.get(id);
    if (s) {
      s.used = now();
      kitchen.hurry(id, rank);
      return s;
    }
    s = { id, track: null, buf: new Map(), bytes: 0, ms: {}, used: now(), waiting: new Set(), done: false };
    songs.set(id, s);
    const wait = new Map();
    s.head = loadTrack(id).then(t => {
      s.track = t;
      const ids = Object.keys(t.stems).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
      ids.forEach((k, i) => {
        const p = kitchen.cook(id, k, base, lite, rank + i / 100).then(r => {
          const b = toBuffer(r);
          s.buf.set(k, b);
          s.ms[k] = r.ms;
          s.bytes += b.length * b.numberOfChannels * 4;
          if (deck?.song === s) join(deck, k);
        });
        wait.set(k, p);
        p.catch(e => console.warn('[music]', id, k, e));
      });
      return t;
    });
    s.need = list => s.head.then(() => Promise.all(list(s.track).map(k => wait.get(k))));
    s.all = s.head
      .then(() => Promise.allSettled([...wait.values()]))
      .then(() => {
        s.done = true;
        tidy();
      });
    s.head.catch(e => {
      console.warn('[music] cannot load', id, e);
      songs.delete(id);
    });
    return s;
  }
  function tidy() {
    let sum = 0;
    for (const s of songs.values()) sum += s.bytes;
    if (sum <= room) return;
    for (const s of [...songs.values()].sort((a, b) => a.used - b.used)) {
      if (sum <= room) return;
      if (!s.done || s === deck?.song || s.id === wanted || s.live) continue;
      songs.delete(s.id);
      sum -= s.bytes;
    }
  }
  function fetchFlairs() {
    if (flairAsked) return;
    flairAsked = true;
    FLAIRS.forEach((n, i) =>
      kitchen
        .cook('st_' + n, 'main', base, lite, 60 + i / 100)
        .then(r => flair.set(n, toBuffer(r)))
        .catch(e => console.warn('[music]', n, e)),
    );
  }
  const layersOf = t => t.layers || LAYERS,
    isRace = t => !!t.stems.lift;
  // a piece that is not a race may name the stems it can open with (`first`): the rest join on a beat when they are made, so a slow phone is not left waiting for the slowest one
  const audible = (t, I) => (isRace(t) ? Object.keys(t.stems).filter(k => layersOf(t)[k] <= I + 0.03) : t.first || t.core || Object.keys(t.stems));

  // ------------------------------------------------------------ time: seconds of music since the first beat, across changes of speed
  const segAt = (d, t) => {
    let s = d.segs[0];
    for (const x of d.segs) if (x.t <= t) s = x;
    return s;
  };
  const posAt = (d, t) => {
    const s = segAt(d, t);
    return s.p + (t - s.t) * s.r;
  };
  const timeOf = (d, p) => {
    let s = d.segs[0];
    for (const x of d.segs) if (x.p <= p + 1e-9) s = x;
    return s.t + (p - s.p) / s.r;
  };
  /** The next multiple of `steps` that is at least `lead` seconds away. */
  const grid = (d, steps, lead = 0.03) => {
    const g = steps * d.step,
      p = Math.ceil(posAt(d, now() + lead) / g - 1e-6) * g;
    return { p, t: timeOf(d, p) };
  };

  // ------------------------------------------------------------ a deck: one piece, playing
  function source(d, k, at, offset) {
    const b = d.song.buf.get(k),
      s = ctx.createBufferSource();
    s.buffer = b;
    s.loop = d.loop;
    s.connect(d.nodes.get(k).g);
    for (const x of d.segs)
      if (x.t <= at) s.playbackRate.value = x.r;
      else s.playbackRate.setValueAtTime(x.r, x.t);
    if (!d.loop && offset >= b.duration) return null;
    s.start(at, d.loop ? ((offset % b.duration) + b.duration) % b.duration : offset);
    d.song.live = (d.song.live || 0) + 1;
    s.onended = () => {
      d.song.live--;
      s.disconnect();
      if (!d.loop && d === deck && !d.t.then && ![...d.nodes.values()].some(n => n.src && n.src !== s && !n.over)) {
        deck = null;
        music.onend?.(d.id);
      }
      const n = d.nodes.get(k);
      if (n?.src === s) n.over = true;
    };
    return s;
  }
  function join(d, k) {
    if (d.nodes.has(k) || !d.song.buf.has(k)) return;
    const g = G(k === 'drift' ? d.air : TONED.has(k) && d.race ? d.tone : d.out, 0),
      n = { id: k, g, f: new Fader(ctx, g.gain, 0), level: 0, src: null };
    d.nodes.set(k, n);
    if (k === 'sunbird') {
      if (S.sunbird && d.race) sunOn(d);
      return;
    }
    const at = Math.max(now() + 0.03, d.segs[0].t);
    n.src = source(d, k, at, posAt(d, at));
    if (!n.src) return;
    const w = want(d, n);
    if (at === d.segs[0].t) {
      n.level = w;
      n.f.to(w, at - 0.004, 0.004);
    } else if (w) {
      n.level = w;
      const b = grid(d, d.beat);
      n.f.to(w, b.t - (HITS.has(k) ? 0.012 : 0.1), HITS.has(k) ? 0.012 : 0.5);
    }
  }
  function start(song, { fade = 1, I = null, keep = null, hello = 0 } = {}) {
    humOff(Math.max(0.4, Math.min(1.5, fade)));
    const t = song.track,
      d = {
        id: song.id,
        song,
        t,
        race: isRace(t),
        loop: t.loop !== false,
        step: t.bar / t.steps,
        beat: t.steps / t.beats,
        I: I ?? 1,
        layers: layersOf(t),
        nodes: new Map(),
        segs: [{ t: now() + 0.06, p: 0, r: 1 }],
        last: false,
        sun: null,
        hello: hello ? now() + hello : 0,
        full: ALONE[song.id] || 1,
      },
      old = deck;
    d.out = G(bed, 1);
    d.tone = lp(d.out);
    d.air = lp(d.out);
    d.air.frequency.value = 600;
    d.fade = new Fader(ctx, d.out.gain, old && fade > 0.1 ? 0 : d.full);
    if (old && fade > 0.1) d.fade.to(d.full, d.segs[0].t - 0.02, Math.min(0.35, fade * 0.3));
    song.used = now();
    deck = d;
    if (old) end(old, fade);
    if (keep) {
      d.last = keep.last;
      if (keep.last) d.segs[0].r = segAt(keep, now()).r;
    } else {
      S.boost = S.drift = 0;
      S.finalLap = S.sunbird = false;
    }
    if (d.race) d.tone.frequency.value = cutoff(d);
    for (const k of ORDER) if (song.buf.has(k)) join(d, k);
    for (const k of song.buf.keys()) join(d, k);
    tellKey();
    if (t.then) follow(d);
    fetchFlairs();
    const next = [...(d.race ? ['win', 'lose'] : []), ...(NEXT[d.id] || [])],
      soon = () => {
        for (const n of next) fetchSong(n, 200);
      };
    if (EAGER.has(d.id)) soon();
    else
      setTimeout(() => {
        if (deck?.id === d.id) soon();
      }, 5000);
    return d;
  }
  /** A piece that is played once can hand over to another, which stays for as long as it is needed. Timed by the audio clock, which stops when the tab sleeps. */
  function follow(d) {
    const { id, at, fade } = d.t.then,
      look = () => {
        if (deck !== d || d.gone) return;
        const left = d.segs[0].t + at - now();
        if (left > 0.1) {
          setTimeout(look, Math.min(left * 1000, 3000));
          return;
        }
        const s = fetchSong(id, 0);
        s.need(t => audible(t, 1))
          .then(() => {
            if (deck !== d || wanted !== d.id) return;
            wanted = id;
            music.onend?.(d.id);
            start(s, { fade });
          })
          .catch(() => {});
      };
    look();
  }
  // Before the first piece is cooked there is nothing to play, and a slow phone can take a quarter of a minute over it. Until then a held chord of plain tones
  // (root, fifth and ninth of the key that is coming: no third, so it suits major and minor) keeps the room from being empty. Nothing is rendered for it.
  // Most of it sits between 250 and 800 Hz, where a phone's loudspeaker can still carry it; the second tone on the octave is a hair sharp, for a slow shimmer and not a throb.
  let hum = null;
  const ROOT = { c: 130.81, d: 146.83, e: 164.81, f: 87.31, g: 98, a: 110, b: 123.47 };
  function humOn(id) {
    if (hum || deck || wanted !== id) return;
    const k = KEYS[id] || 'c',
      root = (ROOT[k[0]] || 130.81) * (k[1] === '#' ? 1.0595 : k[1] === 'b' ? 0.9439 : 1),
      t = now() + 0.02,
      g = G(bed, 0),
      f = lp(g);
    f.frequency.value = 1200;
    const os = [
      [1, 0.3, 'triangle', 0],
      [2, 0.36, 'sine', 0],
      [2, 0.1, 'sine', 5],
      [3, 0.3, 'sine', -3],
      [4.5, 0.16, 'sine', 4],
      [6, 0.06, 'sine', -5],
    ].map(([m, a, type, cents]) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = root * m;
      o.detune.value = cents;
      o.connect(G(f, a));
      o.start(t);
      return o;
    });
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(HUM, t + 2.5);
    hum = { g, os, end: setTimeout(() => humOff(3), 60000) };
  }
  function humOff(fade = 1.2) {
    if (!hum) return;
    const h = hum,
      t = now();
    hum = null;
    clearTimeout(h.end);
    try {
      h.g.gain.cancelScheduledValues(t);
      h.g.gain.setValueAtTime(h.g.gain.value, t);
      h.g.gain.linearRampToValueAtTime(0, t + fade);
      for (const o of h.os) o.stop(t + fade + 0.05);
    } catch {
      /* already over */
    }
    setTimeout(() => h.g.disconnect(), (fade + 0.3) * 1000);
  }
  function end(d, fade) {
    const t = now();
    d.gone = true;
    d.fade.to(0, t, Math.max(0.03, fade));
    for (const n of d.nodes.values())
      if (n.src)
        try {
          n.src.stop(t + fade + 0.08);
        } catch {
          /* already over */
        }
    if (typeof setTimeout === 'function')
      setTimeout(
        () => {
          d.out.disconnect();
        },
        (fade + 0.6) * 1000 + 200,
      );
  }

  // ------------------------------------------------------------ the live mix
  const drive = d => (d.hello ? Math.max(S.intensity, HELLO) : S.intensity);
  const cutoff = d => (S.boost || d.sun ? 20000 : 850 * Math.pow(2, 4.55 * Math.pow(clamp(drive(d) / 0.92), 0.75)));
  function want(d, n) {
    const k = n.id;
    if (!d.race) return I1(d, k);
    if (k === 'drift') return S.drift ? 0.5 + 0.6 * S.drift : 0;
    const I = drive(d);
    if (k === 'lift') return d.sun ? 0 : Math.max(S.boost * 1.22, d.last ? 0.8 * clamp((I - 0.3) / 0.2) : 0);
    if (d.sun) return DRUMS.has(k) ? 1 : 0;
    const th = d.layers[k] ?? 0;
    if (I < th - (n.level ? 0.05 : 0)) return 0;
    return dB(lerp(k === 'high' ? -6 : k === 'lead' ? 0.5 : -3.5, k === 'lead' ? 2 : 0, clamp((I - th) / Math.max(0.2, 0.78 - th))));
  }
  const I1 = (d, k) => (d.I >= (d.layers[k] ?? 0) ? 1 : 0);
  /** Move every layer towards where the race says it should be. */
  function apply(d) {
    for (const n of d.nodes.values()) {
      if (!n.src || n.id === 'sunbird') continue;
      const w = want(d, n),
        was = n.level;
      if (w === was || (w && was && Math.abs(w - was) < 0.02)) continue;
      n.level = w;
      const hit = HITS.has(n.id);
      if (n.id === 'drift') {
        n.f.to(w, now(), w > was ? 0.3 : 0.35);
        if (!was) {
          const f = d.air.frequency,
            t = now();
          f.cancelScheduledValues(t);
          f.setValueAtTime(600, t);
          f.exponentialRampToValueAtTime(9000, t + 2.6);
        }
      } else if (!was) {
        const b = grid(d, n.id === 'lift' ? d.beat / 2 : d.beat);
        n.f.to(w, b.t - (hit ? 0.012 : 0.06), hit ? 0.012 : 0.4);
      } else if (!w) {
        const b = grid(d, d.beat);
        n.f.to(0, b.t - 0.01, hit ? 0.14 : 0.7);
      } else n.f.to(w, now(), 0.3);
    }
    if (d.race) d.tone.frequency.setTargetAtTime(cutoff(d), now(), S.boost ? 0.05 : 0.16);
  }
  /** The wings open: drums keep running, everything else makes way, and the theme lands on the next half bar with its two pick-up notes before it. */
  function sunOn(d) {
    const n = d.nodes.get('sunbird');
    if (!n || d.sun) return;
    const b = grid(d, d.t.steps / 2, 0.05),
      pick = 2 * d.step,
      at = Math.max(now() + 0.015, timeOf(d, b.p - pick)),
      len = d.song.buf.get('sunbird').duration;
    d.sun = n;
    if (n.src)
      try {
        n.src.stop(now() + 0.02);
      } catch {
        /* over */
      }
    n.src = source(d, 'sunbird', at, len - (b.p - posAt(d, at)));
    n.f.to(1, at, 0.015);
    for (const x of d.nodes.values()) {
      if (x === n || x.id === 'drift' || !x.src) continue;
      const w = want(d, x);
      x.level = w;
      if (w) x.f.to(w, b.t - 0.012, 0.012);
      else x.f.to(0, now(), Math.max(0.05, b.t - now()));
    }
    swell(b.t);
    d.tone.frequency.setTargetAtTime(20000, now(), 0.05);
    tellKey(b.t);
  }
  function sunOff(d) {
    const n = d.sun;
    if (!n) return;
    d.sun = null;
    const b = grid(d, d.t.steps / 2, 0.05);
    n.f.to(0, b.t - 0.015, 0.3);
    try {
      n.src.stop(b.t + 0.5);
    } catch {
      /* over */
    }
    n.src = null;
    for (const x of d.nodes.values()) {
      if (x === n || x.id === 'drift' || !x.src) continue;
      const w = want(d, x);
      x.level = w;
      x.f.to(w, b.t - 0.012, w && !DRUMS.has(x.id) ? 0.05 : 0.2);
    }
    d.tone.frequency.setTargetAtTime(cutoff(d), b.t, 0.1);
    tellKey(b.t);
  }
  /** Last lap: the extra players join on the next bar line, and a little later, on an even bar, the whole band steps up a key. */
  function lastLap(d) {
    d.last = true;
    const b = grid(d, d.t.steps, 0.12),
      n = d.nodes.get('lift');
    swell(b.t);
    if (n?.src && !d.sun) {
      n.level = want(d, n);
      n.f.to(n.level, b.t - 0.012, 0.012);
    }
    const two = 2 * d.t.bar,
      p = Math.ceil(posAt(d, now() + 3.2) / two) * two,
      t = timeOf(d, p);
    d.segs.push({ t, p, r: UP });
    for (const x of d.nodes.values()) x.src?.playbackRate.setValueAtTime(UP, t);
    swell(t);
    tellKey(t);
  }

  // ------------------------------------------------------------ flourishes
  function swell(t) {
    const b = flair.get('swell'),
      n = now(),
      room = t - n;
    if (!b || room < 0.18) return;
    const s = ctx.createBufferSource(),
      g = G(flairs, 0);
    s.buffer = b;
    const len = 2,
      off = Math.max(0, len - room),
      at = Math.max(n + 0.005, t - len);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.8, at + 0.06);
    g.gain.setValueAtTime(0.8, t);
    g.gain.linearRampToValueAtTime(0, t + 0.12);
    s.connect(g);
    s.start(at, off);
    s.stop(t + 0.15);
    s.onended = () => g.disconnect();
  }
  function stinger(name, { gain = 1 } = {}) {
    const b = flair.get(name);
    if (!FLAIRS.includes(name)) return;
    if (!b) {
      fetchFlairs();
      kitchen.hurry('st_' + name, 0);
      const t = performance.now();
      setTimeout(function again() {
        if (flair.has(name)) stinger(name, { gain });
        else if (performance.now() - t < 350) setTimeout(again, 40);
      }, 40);
      return;
    }
    let at = now() + 0.008;
    if (name === 'start' && deck?.race) {
      const d = start(deck.song, { fade: 0.05, keep: deck, hello: FIRST });
      at = d.segs[0].t;
      apply(d);
    } else if (name === 'finalLap' && deck) at = grid(deck, deck.beat, 0.02).t;
    const k = major(keyNow()),
      s = ctx.createBufferSource(),
      g = G(flairs, gain),
      r = Math.pow(2, ((k > 6 ? k - 12 : k) + (rateNow() > 1 ? 1 : 0)) / 12);
    s.buffer = b;
    s.playbackRate.value = r;
    s.connect(g);
    s.start(at);
    s.onended = () => g.disconnect();
    if (DUCK[name]) {
      const len = b.duration / r,
        v = DUCK[name],
        d0 = Math.max(now(), at - 0.02);
      ducker.plan([
        [d0, ducker.at(now())],
        [d0 + 0.05, v],
        [at + len * 0.55, v],
        [at + len * 0.55 + 0.6, 1],
      ]);
    }
  }

  // ------------------------------------------------------------ key and clock
  const rateNow = (t = now()) => (deck ? segAt(deck, t).r : 1),
    keyNow = () => (deck ? (deck.sun && /minor/.test(deck.t.key) ? deck.t.key.replace('minor', 'major') : deck.t.key) : KEYS[wanted] || 'c major');
  const keyName = () => {
    const k = keyNow(),
      m = k.split(' ')[1] || 'major';
    return (
      nameOf(60 + pcOf(k) + (rateNow() > 1 ? 1 : 0))
        .replace(/\d/, '')
        .toLowerCase() +
      ' ' +
      m
    );
  };
  let told = '';
  function tellKey(at = 0) {
    const say = () => {
      const k = keyName();
      if (k === told) return;
      told = k;
      if (music.onkey) music.onkey(k);
      else import('../audio.js').then(m => m.audio?.key?.(k)).catch(() => {});
    };
    const w = at - now();
    if (w > 0.02) setTimeout(say, w * 1000 + 60);
    else say();
  }

  const music = {
    keyOf: id => KEYS[id],
    onkey: null,
    onend: null,
    stinger,
    get key() {
      return keyName();
    },
    moments: id => songs.get(id)?.track?.moments || null,
    play(id, { fade = 1, intensity, restart } = {}) {
      if (!KEYS[id]) {
        console.warn('[music] no such track', id);
        return;
      }
      if (deck?.id === id && !deck.gone && wanted === id && !restart && !deck.last) {
        if (intensity !== undefined) {
          if (deck.race) S.intensity = clamp(intensity);
          else deck.I = clamp(intensity);
          apply(deck);
        }
        return;
      }
      wanted = id;
      const s = fetchSong(id, 0),
        I = intensity === undefined ? null : clamp(intensity);
      s.need(t => audible(t, I ?? 0.5))
        .then(() => {
          if (wanted !== id || (deck?.song === s && !restart && !deck.last)) return;
          if (isRace(s.track)) S.intensity = I ?? 0.5;
          start(s, { fade, I });
        })
        .catch(() => {
          if (wanted === id) humOff();
        });
      if (!deck) {
        fetchFlairs();
        setTimeout(() => humOn(id), 700);
      }
    },
    set(o) {
      if (!o) return;
      if (o.intensity !== undefined) S.intensity = clamp(+o.intensity || 0);
      let snap = false;
      const d = deck;
      if (o.boost !== undefined) {
        const v = num(o.boost);
        if (!!v !== !!S.boost || Math.abs(v - S.boost) > 0.1) {
          S.boost = v;
          snap = true;
        }
      }
      if (o.drift !== undefined) {
        const v = num(o.drift);
        if (!!v !== !!S.drift || Math.abs(v - S.drift) > 0.08) {
          S.drift = v;
          snap = true;
        }
      }
      if (o.finalLap !== undefined && !!o.finalLap !== S.finalLap) {
        S.finalLap = !!o.finalLap;
        if (S.finalLap && d?.race && !d.last) lastLap(d);
      }
      if (o.sunbird !== undefined && !!o.sunbird !== S.sunbird) {
        S.sunbird = !!o.sunbird;
        if (d?.race) {
          if (S.sunbird) sunOn(d);
          else sunOff(d);
        }
      }
      if (!d?.race) return;
      const t = now();
      if (d.hello && t > d.hello) {
        d.hello = 0;
        snap = true;
      }
      if (!snap && (Math.abs(S.intensity - applied) < 0.02 || Math.abs(t - appliedAt) < 0.09)) return;
      applied = S.intensity;
      appliedAt = t;
      apply(d);
    },
    stop(fade = 0.8) {
      wanted = null;
      humOff(fade);
      if (deck) {
        end(deck, fade);
        deck = null;
      }
    },
    /** Render a piece ahead of time. Resolves when it can start at once. */
    prepare(id) {
      if (!KEYS[id]) return Promise.resolve(false);
      const s = fetchSong(id, 100);
      return s
        .need(t => (isRace(t) ? Object.keys(t.stems).filter(k => k in layersOf(t)) : Object.keys(t.stems)))
        .then(
          () => true,
          () => false,
        );
    },
    get beat() {
      const d = deck;
      if (!d) {
        beat.bar = beat.beat = beat.phase = 0;
        return beat;
      }
      const t = now() - (ctx.outputLatency || ctx.baseLatency || 0),
        s = segAt(d, t),
        p = Math.max(0, s.p + (t - s.t) * s.r),
        b = p / (d.t.bar / d.t.beats);
      beat.bar = Math.floor(p / d.t.bar);
      beat.beat = Math.floor(b) % d.t.beats;
      beat.phase = b % 1;
      beat.bpm = (60 * s.r) / (d.t.bar / d.t.beats);
      return beat;
    },
    /** For the test page. */
    peek: () => ({
      id: deck?.id || null,
      wanted,
      pos: deck ? posAt(deck, now()) : 0,
      rate: rateNow(),
      key: keyName(),
      state: { ...S },
      last: !!deck?.last,
      sun: !!deck?.sun,
      layers: deck ? [...deck.nodes.values()].map(n => ({ id: n.id, level: n.level, gain: n.f.at(now()), playing: !!n.src })) : [],
      songs: [...songs.values()].map(s => ({ id: s.id, done: s.done, mb: s.bytes / 1e6, ms: s.ms })),
      flair: [...flair.keys()],
      queue: kitchen.queue.length,
      workers: kitchen.hands.length,
      local: kitchen.local,
      lite,
      base,
    }),
    songs,
  };
  return music;
}
