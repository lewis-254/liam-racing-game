// Sound: the front door to everything you hear. Silent until the first tap, never throws at the game, and listens to the bus by itself.
//
//   audio.unlock(), volumes({master, music, sfx, voice}), engine(carId, {player}), play(name, {gain, pan, rate, delay, pos}), loop(name, {gain}),
//   voice(who, text, {onChar, rate, mood, radio}), ambience(place, fade), weather(kind, amount), duck(amount, seconds), pause(on), music.*
import { bus } from '../core/bus.js';
import { Engines } from './engine.js';
import { BOOK, ORDER, REVS, WITH, Bank } from './sfx.js';
import { Ambience, PLACES, SOUNDS, placeOf } from './ambience.js';
import { Along } from './along.js';
import { Mixer, DUCKS } from './mixer.js';
import { plan } from './voice.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  sat = v => clamp(v, 0, 1),
  lerp = (a, b, t) => a + (b - a) * t,
  now = () => performance.now() / 1000,
  hidden = () => typeof document !== 'undefined' && document.hidden;
const NONE = {},
  IDLE_BEAT = { bar: 0, beat: 0, phase: 0, bpm: 120 },
  UI = new Set([
    'move',
    'select',
    'back',
    'type',
    'wipe',
    'unwipe',
    'denied',
    'tick',
    'tally',
    'shutter',
    'feather',
    'unlock',
    'goal',
    'retro-coin',
    'retro-near',
    'retro-egg',
    'retro-crash',
    'retro-engine',
  ]);
/** Shortest time between two of the same, so a crowd of events never becomes a machine gun. */
const GAP = {
  move: 0.035,
  type: 0.03,
  coin: 0.045,
  wall1: 0.09,
  wall2: 0.14,
  bump: 0.1,
  land1: 0.16,
  land2: 0.2,
  placeUp: 0.5,
  placeDown: 0.5,
  tick: 0.028,
  nearmiss: 0.18,
  kick1: 0.1,
  jump: 0.4,
  drip: 0.05,
  light: 0.3,
  lap: 0.3,
  alert: 0.4,
  barrel: 0.15,
  bolt: 0.12,
  boltWarn: 0.1,
  geyser: 0.12,
  geyserWarn: 0.12,
  bassRing: 0.25,
  bassWarn: 0.25,
  matatu: 0.3,
  drain: 0.5,
  cold: 1,
  draft: 2.2,
  sling: 2.2,
  under: 0.25,
  joint: 0.12,
  glow: 0.05,
  greatlamp: 2.6,
  lantern: 0.1,
  walker: 1,
  flamingos: 7,
  elephant: 5,
  train: 12,
  trainhorn: 9,
  cheer: 1.2,
}; // hazards often arrive twice: once on the bus with a place, once by name
const DROP = new Set(['move', 'type', 'tick', 'land1', 'wall1', 'coin', 'jump', 'draft', 'joint', 'glow']); // the first to go when it gets crowded
const plain = s =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
const ALIAS = {
  click: 'select',
  tap: 'select',
  confirm: 'select',
  ok: 'select',
  hover: 'move',
  focus: 'move',
  cancel: 'back',
  close: 'back',
  error: 'denied',
  locked: 'denied',
  no: 'denied',
  count: 'tick',
  countup: 'tick',
  total: 'tally',
  cloth: 'wipe',
  photo: 'shutter',
  snap: 'shutter',
  near: 'nearmiss',
  closecall: 'nearmiss',
  swish: 'nearmiss',
  boost: 'boostOn',
  ignite: 'boostOn',
  sunbird: 'sunbirdOn',
  kick: 'kick2',
  drift: 'driftStart',
  tier: 'tier1',
  hit: 'wall2',
  wall: 'wall2',
  crash: 'wall2',
  thump: 'land2',
  land: 'land2',
  bell: 'lap',
  lapbell: 'lap',
  win: 'finishWin',
  finish: 'finishWin',
  lose: 'finishLow',
  place: 'placeUp',
  gained: 'placeUp',
  lost: 'placeDown',
  lightning: 'bolt',
  strike: 'bolt',
  bass: 'bassRing',
  ring: 'bassRing',
  flock: 'flamingos',
  flamingo: 'flamingos',
  birds: 'flamingos',
  trumpet: 'elephant',
  horn: 'matatu',
  hoot: 'matatu',
  water: 'splash',
  eggcatch: 'egg',
  eggpickup: 'egg',
  glass: 'shatter',
  eggcrack: 'eggCrack',
  gift: 'feather',
  goldenfeather: 'feather',
  tow: 'rope',
  campfire: 'fire',
  bonfire: 'fire',
  warm: 'fire',
  freeze: 'cold',
  steal: 'drain',
  hatched: 'hatch',
  dustwall: 'storm',
  sandstorm: 'storm',
  warn: 'alert',
  warning: 'alert',
  rev: 'rev:farasi',
  perfect: 'startPerfect',
  out: 'out',
  eliminated: 'out',
  objective: 'goal',
  cheering: 'cheer',
};
const INDEX = new Map([...Object.keys(BOOK), ...REVS, ...Object.keys(SOUNDS)].map(n => [plain(n), n]));
let lastHorn = 'matatu'; // plain 'horn' is an echo of the last one heard
const named = name =>
  name === 'horn'
    ? lastHorn
    : BOOK[name] || SOUNDS[name]
      ? name
      : INDEX.get(plain(name)) || ALIAS[plain(name)] || (String(name).startsWith('rev') ? 'rev:farasi' : null);
const WARN = { bass: 'bassWarn', geyser: 'geyserWarn', lightning: 'boltWarn', bolt: 'boltWarn', barrel: 'barrel' },
  STRIKE = { bass: 'bassRing', geyser: 'geyser', lightning: 'bolt', bolt: 'bolt', barrel: 'barrel', dust: 'dust', water: 'splash' };
const CROWD = { pwani: 1, nyika: 0.8, jiji: 1, ziwa: 0.5, moto: 0.5, kilele: 0, nyota: 0.7 },
  STREAK = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
/** Semitones from D to the key of the music, for everything tuned. 'g major', 'F#', 67 and { key } all work. */
export const fromD = key => {
  if (key == null) return 0;
  if (typeof key === 'object') key = key.key;
  let n = key;
  if (typeof key === 'string') {
    const m = /^\s*([a-g])\s*([#b♯♭]?)/i.exec(key);
    if (!m) return 0;
    n = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1].toLowerCase()] + (/[#♯]/.test(m[2]) ? 1 : m[2] ? -1 : 0);
    if (/min|harm|dor|phr|aeol/i.test(key) && !/maj/i.test(key)) n += 3;
  }
  const k = (((Math.round(n) - 2) % 12) + 12) % 12;
  return k > 6 ? k - 12 : k;
};
const KEYS = { pwani: 'g major', garage: 'd major', jiji: 'd minor', ziwa: 'g major', moto: 'e minor' }; // everything else is in C. Only used until the band has introduced itself

const bank = new Bank(),
  engines = new Engines();
bank.more = SOUNDS;
let mix = null,
  places = null,
  timer = 0,
  pausedWorld = false,
  away = false,
  key = 0,
  last = new Map(),
  loops = new Map(),
  swells = new Map(),
  talk = null,
  counting = 0,
  countT = 0,
  streak = 0,
  streakAt = -9,
  lapT = 0,
  place = null,
  room = 0,
  garageFrom = null,
  revved = null,
  playerAt = -9,
  rain = 0,
  moods = null,
  started = false;

/* ------------------------------------------------------------ playing things */
const mixGain = n => (BOOK[n] || SOUNDS[n])?.[2] ?? 1,
  isKeyed = n => !!(BOOK[n] || SOUNDS[n])?.[3]?.key,
  keyRate = n => (key && isKeyed(n) ? Math.pow(2, key / 12) : 1);
/** Where something in the world is, as heard from the player's seat. Null when it is too far away to matter. */
function heard(pos, reach = 24, limit = 220) {
  const e = engines.near(pos);
  if (!e) return { g: 1, pan: 0, cut: 0, d: 0 };
  const dx = pos.x - e.pos.x,
    dy = pos.y - e.pos.y,
    dz = pos.z - e.pos.z,
    d = Math.hypot(dx, dy, dz);
  if (d > limit) return null;
  const f = e.fwd,
    u = e.up,
    r = dx * (f.y * u.z - f.z * u.y) + dy * (f.z * u.x - f.x * u.z) + dz * (f.x * u.y - f.y * u.x);
  return {
    g: 1 / (1 + Math.pow(d / reach, 1.6)),
    pan: clamp((d > 1 ? ((0.85 * r) / d) * Math.min(1, d / 6) : 0) * (engines.two ? 0.5 : 1) + engines.side(e), -1, 1),
    cut: d < 14 ? 0 : 15000 / (1 + d / 42),
    d,
  };
}
/** The same for a car: the player's own is centred, rivals are quieter and further off. */
function ofCar(c, k = 0.6) {
  if (!c) return null;
  if (c.isPlayer) return { g: 1, pan: engines.side(c), cut: 0, d: 0 };
  const h = heard(c.pos, 11, 75);
  if (h) {
    h.g *= k;
    if (!h.d) return null;
  }
  return h;
}
function play(name, { gain = 1, pan = 0, rate = 1, delay = 0, pos = null, cutoff = 0, send, fade = 0 } = NONE) {
  const n = named(name);
  if (n && BOOK[n]?.[3]?.loop) return swell(n, gain);
  if (n === 'tick') rate *= count();
  if (!n || !mix || mix.ctx.state !== 'running' || away) return null;
  const t = now(),
    gap = GAP[n] || 0.012;
  if (delay === 0 && t - (last.get(n) ?? -9) < gap) return null;
  if (mix.live > 34 || (mix.live > 22 && DROP.has(n))) return null;
  let g = gain * mixGain(n);
  if (pos) {
    const h = heard(pos, 30, 900);
    if (!h) return null;
    g *= h.g;
    pan = h.pan;
    cutoff = h.cut;
  }
  if (g < 0.004) return null;
  const o = { bus: UI.has(n) ? 'ui' : 'shots', gain: g, pan, rate: rate * keyRate(n), cutoff, fade, send: send ?? (BOOK[n] ? 1 : 0.6) };
  last.set(n, t);
  const buf = bank.ready(n),
    at = mix.ctx.currentTime + delay;
  if (buf) return mix.shot(buf, { ...o, at });
  // not rendered yet: jump the queue, and still play it if it arrives in time to make sense
  let h = null,
    gone = false;
  const long = n.startsWith('rev:') || SOUNDS[n] || delay ? 1.2 : 0.22;
  bank
    .get(n, 0, -10)
    .then(b => {
      if (!gone && mix && mix.ctx.currentTime < at + long) h = mix.shot(b, { ...o, at });
    })
    .catch(() => {});
  return {
    stop: f => {
      gone = true;
      h?.stop(f);
    },
  };
}
/** Is the band playing, or just picking up its instruments? Then it carries the tune of a big moment and I keep to its weight. */
const band = () => {
  if (!music.real || VOL.music < 0.05 || pausedWorld) return false;
  try {
    const p = music.real.peek?.();
    return !p || !!(p.id || p.wanted);
  } catch {
    return true;
  }
};
/** A big moment, in whichever form fits: with a flourish from the band, or carrying its own chord. */
function moment(n, o) {
  const w = WITH[n];
  if (!w || !band()) return play(n, o);
  if (w[1]) music.stinger(w[1]);
  return play(w[0], o);
}
/** What the rest of the game calls. Knows what a name means in the place we are. */
let stamps = 0,
  stampAt = -9;
function say(name, o) {
  o = o || NONE;
  const n = named(name);
  if (n === 'feather' && plain(name) === n) {
    if (o?.gain === 0) return null;
    const t = now();
    stamps = t - stampAt < 1.5 ? stamps + 1 : 1;
    stampAt = t;
    return play('stamp' + Math.min(3, stamps), o);
  } // three in a row on the results: each answers the last
  if (n === 'eggCrack' && music.asked?.[0] === 'hatch') {
    say('hatch', { ...o, delay: 4.55 });
    return play('hatching', o);
  } // on the mountain it takes its time
  if (n === 'unwipe' || n?.startsWith('retro')) {
    if (inOld()) firstGame(true);
  } else if (n === 'eggCrack' && old) {
    play('retro-egg');
    firstGame(false);
  } else if (n === 'shatter') mix?.duck('old', null, 0, 0.1);
  if (n === 'nitro' && place === 'kilele') return play('fire', o.gain < 1 ? { ...o, gain: 1 } : o); // up there it is a campfire that fills you up. A real nitro can comes over the bus
  if (n === 'train' && along.part?.beds.rails) return play('trainhorn', o); // it is already running beside the road
  if (n === 'eggCrack' || n === 'shatter') tuned('pwani');
  return n === 'unlock' && place === 'garage' ? play(n, o) : moment(n || name, o);
}
/** The prologue starts as the first Turbo Dash did: one thin note for an engine, the blips of a small page, and nothing else in the world until the egg breaks it open. */
let old = null;
const inOld = () => typeof document !== 'undefined' && !!document.querySelector('.prologue');
function firstGame(on) {
  if (on && !old && mix) {
    old = loop('retro-engine', { gain: 1.25, fade: 0.5 });
    mix.duck('old', DUCKS.old, Infinity, 0.2);
    music.prepare('pwani');
  } else if (!on && old) {
    old.stop(0.07);
    old = null;
  }
}
/** A loop you hold: { level(gain), set({ gain, rate }), stop(fade) }. */
function loop(name, { gain = 1, fade = 0.15, rate = 1, pan = 0 } = NONE) {
  const n = named(name) || name;
  let h = null,
    over = false,
    G = gain,
    R = rate;
  bank
    .get(n, 0, 0)
    .then(b => {
      if (!over && mix)
        h = mix.shot(b, {
          bus: UI.has(n) ? 'ui' : 'shots',
          gain: G * mixGain(n),
          rate: R * keyRate(n),
          loop: true,
          fade,
          pan,
          offset: Math.random() * b.duration,
        });
    })
    .catch(() => {});
  return {
    level(v, tc = 0.07) {
      if (Math.abs(v - G) > 0.015 || (v === 0 && G)) {
        G = v;
        if (h) mix.to(h.g.gain, G * mixGain(n), tc);
      }
    },
    set({ gain = G, rate = R } = NONE) {
      this.level(gain);
      if (Math.abs(rate - R) > 0.004) {
        R = rate;
        if (h) mix.to(h.src.playbackRate, R * keyRate(n), 0.1);
      }
    },
    stop(f = 0.25) {
      over = true;
      h?.stop(f);
    },
  };
}
/** Loops that belong to a state of the player's car. Call it every frame while the state lasts; it lets go by itself. */
function hold(name, gain, tail = 0.3, seat = 0, pan = 0) {
  const k = seat ? name + seat : name;
  let l = loops.get(k);
  if (!l) {
    if (gain < 0.02 || !mix) return;
    loops.set(k, (l = { h: loop(name, { gain, fade: 0.1, pan }), at: 0, tail }));
  }
  l.h.level(gain);
  l.at = now();
  if (gain < 0.015) {
    l.h.stop(tail);
    loops.delete(k);
  }
} // one for each of two players: with one between them, whoever is not boosting would stop the other's
/** A loop played as if it were a one-shot: it breathes in, stays while somebody keeps asking for it, and breathes out. */
function swell(n, gain, secs = 6) {
  if (!mix) return null;
  let l = swells.get(n);
  if (l) l.h.level(gain, 0.8);
  else swells.set(n, (l = { h: loop(n, { gain, fade: 1.3 }) }));
  l.until = now() + secs;
  return {
    stop: () => {
      l.until = 0;
    },
  };
}
const calm = f => {
  for (const l of swells.values()) l.h.stop(f);
  swells.clear();
};
/** Numbers counting up climb a little as they go, and land on a chord. */
function count() {
  clearTimeout(countT);
  countT = setTimeout(() => {
    if (counting > 5) play('tally', { gain: 0.8 });
    counting = 0;
  }, 190);
  return 1 + 0.5 * (1 - Math.exp(-counting++ / 14));
}
const setKey = k => {
  if (k !== key) {
    key = k;
    engines.setKey(k);
  }
};

/* ------------------------------------------------------------ the player's car, every frame */
let ring = 0;
const along = new Along({
  play: (n, o) => play(n, o),
  pan: sim => engines.side(sim),
  scene(part) {
    ring = part?.ring || 0;
    engines.reverb = room + ring;
    places?.scene(part);
  },
});
const P = [
  { ready: false, air: false, boost: 0 },
  { ready: false, air: false, boost: 0 },
];
engines.onPlayer = (sim, dt, seat) => {
  if (!mix) return;
  const s = P[engines.slotOf(sim)] || P[0],
    t = now(),
    sun = sim.sunbird > 0 && !sim.frozen;
  playerAt = t;
  if (!seat || pausedWorld) return;
  const n = Math.max(0, engines.slotOf(sim)),
    side = engines.side(sim);
  hold('boostLoop', sim.boosting && !sun && !sim.frozen ? 0.25 + 0.75 * (sim.boostAmt || 0) : 0, 0.25, n, side);
  hold('sunbirdLoop', sun ? 1 : 0, 0.9, n, side);
  const full = sim.warmth >= 0.995 && !sun;
  if (full && !s.ready && !sim.frozen) play('ready', { pan: engines.side(sim) });
  s.ready = full;
  const up = sim.grounded === false;
  if (!up) s.air = false;
  else if (!s.air && sim.airTime > 0.2 && !sim.falling) {
    s.air = true;
    play('jump', { gain: 0.5 + 0.5 * sat(sim.speed / 60) });
  }
  if (engines.slotOf(sim) > 0) return;
  if (scene()) along.leave();
  else along.update(sim, place);
  const d = along.track ? along.people(sim.s) : 1e9,
    k = CROWD[place] ?? 0;
  hold('crowd', k && d < 160 ? 0.75 * k * Math.exp(-Math.pow(d / 72, 2)) : 0, 1.2);
  mix.trim(2, 1 - 0.36 * sat(sim.speed / 55));
  const r = room + ring + (sim.track?.tagged?.('tunnel', sim.f?.i ?? 0) ? 0.55 : 0);
  if (Math.abs(r - mix.roomNow) > 0.02) {
    mix.roomNow = r;
    mix.to(mix.shotSend.gain, 0.05 + r, 0.25);
  }
  const slow = engines.slow < 0.8 ? 1400 + 9000 * engines.slow * engines.slow : 20000;
  if (Math.abs(slow - (mix.lpNow || 20000)) > 400) {
    mix.lpNow = slow;
    mix.to(mix.worldLP.frequency, slow, 0.06);
  }
};

/* ------------------------------------------------------------ the bus */
function listen() {
  if (started) return;
  started = true;
  const on = (n, f) =>
      bus.on(n, e => {
        if (mix) f(e || NONE);
      }),
    mine = e => e.car?.isPlayer;
  const car = (n, c, o = NONE, k) => {
    const h = ofCar(c, k);
    if (h) return play(n, { ...o, gain: (o.gain ?? 1) * h.g, pan: clamp(h.pan + (o.pan || 0), -1, 1), cutoff: h.cut });
    return null;
  };
  on('race:light', e => {
    mix.duck('light', DUCKS.light, 1.1);
    play('light', { gain: 0.8 + 0.1 * (3 - e.n) });
  });
  on('race:go', () => {
    mix.duck('light', null);
    moment('go');
    if (CROWD[place]) play('cheer', { gain: 0.5 * CROWD[place], delay: 0.12 });
  });
  on('race:start-grade', e => {
    const n = { perfect: 'startPerfect', good: 'startGood', late: 'startLate', spin: 'startSpin' }[e.grade];
    if (n && mine(e)) car(n, e.car, { delay: 0.05 });
  });
  on('race:lap', e => {
    if (mine(e)) {
      clearTimeout(lapT);
      lapT = setTimeout(() => car('lap', e.car), 25);
    }
  });
  on('race:final-lap', () => {
    clearTimeout(lapT);
    moment('finalLap');
  });
  on('race:place', e => {
    if (mine(e)) car(e.to < e.from ? 'placeUp' : 'placeDown', e.car, { gain: e.to === 1 ? 1.2 : 1, rate: e.to === 1 ? Math.pow(2, 5 / 12) : 1 });
  });
  on('race:finish', e => {
    if (!mine(e)) return;
    clearTimeout(lapT);
    mix.duck('finish', DUCKS.finish, 3.2, 0.9);
    if (e.place === 1) moment('finishWin');
    else play('finishLow');
    if (CROWD[place]) play('cheer', { gain: (e.place < 4 ? 0.9 : 0.5) * CROWD[place], delay: 0.15 });
  });
  on('race:out', e => {
    if (mine(e)) play('out');
    else play('out', { gain: 0.55 });
  });
  on('race:end', e => {
    if (e.failed) {
      mix.duck('finish', DUCKS.finish, 2.4, 0.9);
      play('fail');
      if (band()) music.stinger('lose');
    }
  });
  on('car:drift-start', e => {
    if (mine(e)) car('driftStart', e.car);
  });
  on('car:drift-tier', e => {
    if (mine(e)) car('tier' + clamp(e.tier | 0, 1, 3), e.car);
  });
  on('car:kick', e => car('kick' + clamp(e.tier | 0, 1, 3), e.car, NONE, 0.45));
  on('car:boost', e => {
    const s = P[engines.slotOf(e.car)];
    if (!mine(e)) {
      if (e.on) car('kick2', e.car, { gain: 0.8 }, 0.4);
      return;
    }
    if (e.on) {
      s && (s.boost = now());
      car('boostOn', e.car);
      mix.duck('boost', [-1.5, 0, -4, 0], 0.5);
    } else if (!(e.car.sunbird > 0) && (!s || now() - s.boost > 0.18)) car('boostOff', e.car);
  });
  on('car:sunbird', e => {
    if (!mine(e)) {
      if (e.on) car(band() ? 'sunWith' : 'sunbirdOn', e.car, { gain: 0.7 });
      return;
    }
    if (e.on) {
      const o = { pan: engines.side(e.car) };
      if (e.car.finished) play('sunWith', o);
      else moment('sunbirdOn', o);
      mix.duck('ignite', DUCKS.ignite, 0.7, 0.5);
      mix.duck('sunbird', DUCKS.sunbird, 12, 0.8);
    } else {
      mix.duck('sunbird', null, 0, 0.8);
      car('sunbirdOff', e.car);
    }
  });
  on('car:draft', e => {
    if (!mine(e)) return;
    const s = P[engines.slotOf(e.car)] || P[0];
    if (e.on) {
      s.draft = now();
      car('draft', e.car);
    } else if (now() - (s.draft || 0) > 0.9 && e.car.speed > 25) car('sling', e.car);
  });
  on('car:nearmiss', e => {
    const o = heard(e.other?.pos, 40);
    car('nearmiss', e.car, { pan: clamp((o?.pan || 0) * 1.6, -0.8, 0.8) });
  });
  on('car:land', e => {
    const i = e.impact || 0;
    if (i < 1.6) return;
    const n = i > 10 ? 'land3' : i > 4.5 ? 'land2' : 'land1';
    car(n, e.car, { gain: n === 'land1' ? 0.35 + 0.16 * i : n === 'land2' ? 0.6 + 0.07 * (i - 4.5) : 0.9 }, 0.5);
    if (mine(e) && e.clean && e.air > 0.7) car('landClean', e.car, { delay: 0.05, gain: 0.8 });
  });
  on('car:trick', e => car('trick', e.car, NONE, 0.3));
  on('car:fall', e => {
    if (mine(e)) car('fall', e.car);
  });
  on('car:reset', e => {
    if (mine(e)) car('reset', e.car);
  });
  on('car:splash', e => car('splash', e.car, { gain: 0.4 + 0.6 * sat((e.force ?? 1) / (e.force > 1 ? 12 : 1)) }, 0.4));
  on('car:wall', e => {
    const f = e.force || 0;
    car(
      f > 6.5 ? 'wall2' : 'wall1',
      e.car,
      { gain: 0.4 + 0.6 * sat(f / (f > 6.5 ? 14 : 7)), pan: 0.45 * (e.side || 0), rate: 0.95 + 0.1 * Math.random() },
      0.5,
    );
  });
  on('car:bump', e => {
    const p = e.a?.isPlayer ? e.a : e.b?.isPlayer ? e.b : null,
      f = e.force || 0;
    if (p) {
      const o = heard((p === e.a ? e.b : e.a)?.pos, 60);
      car('bump', p, { gain: 0.45 + 0.55 * sat(f / 12), pan: clamp((o?.pan || 0) * 1.5, -0.7, 0.7) });
    } else car('bump', e.a, { gain: 0.5 * sat(f / 10) }, 0.5);
  });
  on('car:pickup', e => {
    if (!mine(e)) {
      if (e.kind !== 'coin') car(e.kind === 'egg' ? (band() ? 'eggWith' : 'egg') : 'nitro', e.car, NONE, 0.25);
      return;
    }
    if (e.kind !== 'coin') {
      const o = { pan: engines.side(e.car) };
      if (e.kind === 'egg') {
        moment('egg', o);
        mix.duck('ignite', DUCKS.ignite, 0.9, 0.5);
      } else play('nitro', o);
      return;
    }
    const t = now();
    streak = t - streakAt < 1.15 ? streak + 1 : 0;
    streakAt = t;
    const i = streak < STREAK.length ? streak : STREAK.length - 3 + (streak % 3);
    car('coin', e.car, { rate: Math.pow(2, STREAK[i] / 12), gain: 1 - 0.035 * Math.min(i, 8) });
  });
  on('hazard:warn', e => {
    const n = WARN[e.kind] || (STRIKE[e.kind] ? null : 'alert');
    if (n) play(n, { pos: e.pos, gain: 1.3 });
  });
  on('hazard:strike', e => {
    const n = STRIKE[e.kind];
    if (!n) return;
    const h = heard(e.pos, 45, 1200);
    if (!h) return;
    play(n, { gain: 1.1 * h.g, pan: h.pan, cutoff: h.cut });
    if (n === 'bolt') {
      play('thunder', { gain: 0.5 + 0.5 * h.g, pan: h.pan * 0.5, delay: 0.12 + h.d / 343 });
      if (h.d < 120) mix.duck('bolt', DUCKS.bolt, 0.5, 0.7);
    }
  });
  on('car:horn', e => {
    const n = 'horn:' + e.car?.carId;
    if (BOOK[n]) {
      lastHorn = n;
      car(n, e.car, { gain: mine(e) ? 0.85 : 1 }, 0.75);
      if (mine(e)) along.horn(e.car.s);
    }
  });
  on('ui:move', () => play('move'));
  on('ui:select', () => play('select'));
  on('ui:back', () => play('back'));
  on('ui:type', () => {
    if (!talk) play('type');
  });
  on('garage:show', e => {
    if (e.car && e.car !== revved) {
      if (garageFrom !== null) play('rev:' + e.car, { gain: revved ? 0.85 : 0.5 });
      revved = e.car;
    }
  });
}

/* ------------------------------------------------------------ people */
/** What the script says about how a line is spoken, for callers that only pass the text. */
async function readMoods() {
  if (moods) return;
  moods = new Map();
  try {
    const s = await import('../story/script.js');
    for (const l of [...Object.values(s.SCENES || {}).flatMap(x => x.lines || []), ...Object.values(s.RADIO || {}).flat()])
      if (l?.text) moods.set(l.text, l.mood);
  } catch {
    /* neutral, then */
  }
}
/** Dialogue scenes hold the world down with duck(): there people stand beside you. In a race they are on the radio. Kasi FM is always on air. */
const scene = () => !!mix?.ducks.has('asked');
const driving = () => {
  const e = engines.ear;
  return !!e && now() - engines.earAt < 0.7 && engines.inSeat;
};
class Line {
  constructor(who, text, { onChar, rate = 1, mood, radio } = NONE) {
    this.p = plan(who, text, { rate, mood: mood || moods?.get(text) || 'neutral', radio: radio ?? (who === 'achieng' || (driving() && !scene())) });
    this.duration = this.p.duration;
    this.n = text.length;
    this.i = 0;
    this.onChar = onChar;
    this.at = now() + 0.06;
    this.over = false;
    this.h = null;
    this.buf = null;
    this.held = 0;
    this.id = setInterval(() => this.tick(), 28);
    if (mix && mix.ctx.state === 'running')
      bank
        .live({ plan: this.p }, -20)
        .then(b => {
          this.buf = b;
          this.sound();
        })
        .catch(() => {});
    this.quiet(this.duration + 0.3);
  }
  /** make room, but never take the big tune away */
  quiet(secs) {
    if (VOL.voice * VOL.master >= 0.01) mix?.duck('voice', mix.ducks.has('sunbird') ? DUCKS.aside : DUCKS.voice, secs, 0.4);
  } // nobody hears a voice that is turned off: nothing has to make room for it
  sound() {
    if (this.over || this.held || !mix) return;
    const late = now() - this.at,
      c = mix.ctx.currentTime;
    if (late < this.duration - 0.05)
      this.h = mix.shot(this.buf, {
        bus: 'voice',
        send: this.p.rad ? 0 : 0.5,
        at: c + Math.max(0, -late),
        offset: Math.max(0, late),
        fade: late > 0 ? 0.012 : 0,
      });
  }
  tick() {
    if (this.held) return;
    const t = now() - this.at,
      T = this.p.times;
    while (this.i < this.n && T[this.i] <= t) {
      const k = this.i++;
      try {
        this.onChar?.(k);
      } catch (e) {
        console.error('[voice]', e);
        this.onChar = null;
      }
    }
    if (t >= this.duration && this.i >= this.n) this.end();
  }
  /** held while the game is paused, then picked up where it stopped */
  hold(on) {
    if (this.over || on === !!this.held) return;
    if (on) {
      this.held = now();
      this.h?.stop(0.04);
      this.h = null;
      mix?.duck('voice', null);
    } else {
      this.at += now() - this.held;
      this.held = 0;
      if (this.buf) this.sound();
      this.quiet(Math.max(0.1, this.duration - (now() - this.at)));
    }
  }
  end() {
    if (this.over) return;
    this.over = true;
    clearInterval(this.id);
    if (talk === this) {
      talk = null;
      mix?.duck('voice', null, 0, 0.4);
    }
    this.done?.();
  }
  stop(fade = 0.07) {
    if (this.over) return;
    this.h?.stop(fade);
    this.end();
  }
}

/* ------------------------------------------------------------ music: real once unlocked, remembered until then */
const music = {
  real: null,
  asked: null,
  state: {},
  make: null,
  play(id, o) {
    this.asked = [id, o];
    tuned(id);
    garage(id);
    if (pausedWorld && !hidden()) api.pause(false);
    try {
      this.real?.play(id, o);
    } catch (e) {
      console.warn('[music]', e);
    }
  },
  set(o) {
    if (o) Object.assign(this.state, o);
    try {
      this.real?.set(o);
    } catch (e) {
      console.warn('[music]', e);
    }
  },
  stinger(n, o) {
    try {
      return this.real?.stinger(n, o);
    } catch (e) {
      console.warn('[music]', e);
    }
  },
  stop(fade) {
    this.asked = null;
    try {
      this.real?.stop(fade);
    } catch (e) {
      console.warn('[music]', e);
    }
  },
  prepare(...a) {
    return Promise.resolve(this.real?.prepare?.(...a)).catch(() => {});
  },
  moments(id) {
    return this.real?.moments?.(id) ?? null;
  },
  get beat() {
    return this.real?.beat || IDLE_BEAT;
  },
  get key() {
    return this.real?.key ?? null;
  },
};
/** Bells, coins and choirs follow the tune that is playing. */
function tuned(id) {
  setKey(fromD(music.real?.keyOf?.(id) ?? KEYS[id] ?? 'c major'));
}
/** The garage has its own room tone. Nobody has to ask for it: it comes and goes with the garage music. */
function garage(id) {
  if (id === 'garage') {
    if (garageFrom === null) {
      garageFrom = place || '';
      api.ambience('garage', 1);
      bank.want(REVS, 70);
    }
  } else if (garageFrom !== null && !['win', 'lose', 'hatch'].includes(id)) {
    const back = garageFrom;
    garageFrom = null;
    revved = null;
    if (place === 'garage') api.ambience(back || null, 1);
  }
}
const loadMusic = import('./music/index.js').catch(e => {
  console.warn('[music] not available', e);
  return null;
});

/* ------------------------------------------------------------ waking up, going to sleep */
function build() {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return false;
  const ctx = new AC({ latencyHint: 'interactive' });
  bank.ctx = ctx;
  api.ctx = ctx;
  mix = api.mixer = new Mixer(ctx);
  mix.roomNow = 0;
  volumes();
  engines.start(ctx, mix);
  listen();
  readMoods();
  places = new Ambience({
    ctx,
    out: mix.place,
    close: mix.shots,
    get: (n, v) => bank.get(n, v, SOUNDS[n][3]?.loop ? 0 : 30 + v * 10, 1),
    gain: mixGain,
    rate: keyRate,
  });
  along.leave();
  if (place) {
    places.go(place, 2);
    settle();
  }
  if (rain) places.weather('rain', rain, 1);
  loadMusic.then(m => {
    if (!m?.createMusic) return;
    try {
      music.real = m.createMusic(ctx, mix.musicIn);
      music.real.onkey = k => setKey(fromD(k));
      if (music.asked) {
        tuned(music.asked[0]);
        music.real.play(...music.asked);
      }
      if (Object.keys(music.state).length) music.real.set(music.state);
    } catch (e) {
      console.warn('[music]', e);
    }
  });
  ctx.addEventListener?.('statechange', () => {
    if (ctx.state === 'interrupted') away = true;
    else if (ctx.state === 'running' && !hidden()) away = false;
  });
  timer = setInterval(tick, 125);
  return true;
}
/** Resume inside a gesture, with a scrap of silence for iOS, which only believes in sound once it has heard some. */
function wake() {
  const { ctx } = mix;
  if (ctx.state === 'running' || hidden()) return;
  away = false;
  try {
    const s = ctx.createBufferSource();
    s.buffer = ctx.createBuffer(1, 1, 22050);
    s.connect(ctx.destination);
    s.start(0);
  } catch {
    /* fine */
  }
  ctx.resume?.()?.catch?.(() => {});
}
let napT = 0;
function nap() {
  if (!mix) return;
  clearTimeout(napT);
  if (hidden()) {
    away = true;
    talk?.hold(true);
    napT = setTimeout(() => {
      if (hidden()) mix.ctx.suspend?.()?.catch?.(() => {});
    }, 160);
  } else {
    away = false;
    if (!pausedWorld) talk?.hold(false);
    if (mix.ctx.state !== 'running') mix.ctx.resume?.()?.catch?.(() => {});
  }
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', nap);
  addEventListener('pageshow', nap);
  for (const e of ['pointerup', 'touchend', 'keydown', 'click'])
    addEventListener(
      e,
      () => {
        if (mix && mix.ctx.state !== 'running') wake();
      },
      { capture: true, passive: true },
    );
}
function tick() {
  if (!mix || mix.ctx.state !== 'running') return;
  mix.settle();
  lookUp();
  if (!pausedWorld) places.tick();
  const t = now();
  if (mix.ducks.has('old') && !inOld()) {
    firstGame(false);
    mix.duck('old', null);
  }
  for (const [n, l] of loops)
    if (t - l.at > 0.35) {
      l.h.stop(l.tail);
      loops.delete(n);
    }
  for (const [n, l] of swells)
    if (pausedWorld) l.until += 0.125;
    else if (t > l.until) {
      l.h.stop(1.6);
      swells.delete(n);
    }
  if (t - playerAt > 0.5) {
    along.leave();
    mix.trim(2, 1);
    if (mix.lpNow && mix.lpNow < 20000) {
      mix.lpNow = 20000;
      mix.to(mix.worldLP.frequency, 20000, 0.1);
    }
  }
}
const VOL = { master: 0.9, music: 0.7, sfx: 0.9, voice: 0.8 };
function volumes(v) {
  if (v && typeof window !== 'undefined' && (Number.isFinite(v.music) ? v.music : VOL.music) < 0.05)
    bank.want(
      Object.keys(WITH).filter(n => n !== 'hatch' && n !== 'feather'),
      90,
    );
  if (v) for (const k in VOL) if (Number.isFinite(v[k])) VOL[k] = sat(v[k]);
  if (mix) {
    const q = x => x * x;
    mix.to(mix.master.gain, q(VOL.master), 0.03);
    for (const k of ['music', 'sfx', 'voice']) mix.to(mix.vol[k].gain, q(VOL[k]), 0.03);
  }
  return { ...VOL };
}
/** Forget what belongs to other places: memory is short on phones. */
function tidy(p) {
  const keep = new Set(Ambience.needs(p));
  for (const n of new Set([...bank.store.keys()].map(k => k.split('#')[0])))
    if ((SOUNDS[n] && n !== 'rain' && !keep.has(n)) || (BOOK[n]?.[3]?.world && BOOK[n][3].world !== p) || n.startsWith('rev:')) bank.drop(n);
}
/** Everything that follows from being somewhere: how it rings, how wet it is, which sounds to have ready. */
function settle() {
  const q = PLACES[place];
  room = q?.reverb || 0;
  engines.reverb = room + ring;
  engines.wet = Math.max(q?.wet || 0, rain * 0.9);
  if (mix) {
    mix.roomNow = room;
    mix.to(mix.shotSend.gain, 0.05 + room, 0.3);
  }
}

/** It rains where the world's own description says so, until somebody calls weather(). Never indoors. */
let told = false;
function sky(kind, amount, fade = 2) {
  rain = kind === 'rain' ? sat(amount) : 0;
  places?.weather('rain', rain, fade);
  settle();
}
function lookUp() {
  if (told) return;
  const w = globalThis.game?.world?.v?.weather,
    a = w?.[0] === 'rain' && place && place !== 'garage' ? sat(w[1]) : 0;
  if (a !== rain) sky('rain', a);
}

const api = {
  ctx: null,
  mixer: null,
  get place() {
    return place;
  },
  get ready() {
    return !!mix && mix.ctx.state === 'running';
  },
  bank,
  engines,
  music,
  /** Safe to call from every tap: does its work once, and again only if the phone has put the sound to sleep. */
  unlock() {
    try {
      if (!mix && !build()) return;
      if (mix.ctx.state !== 'running') wake();
    } catch (e) {
      console.warn('[audio]', e);
    }
  },
  volumes,
  play: say,
  loop,
  key: k => setKey(fromD(k)),
  engine: (id, o) => engines.engine(id, o),
  /** One person speaks at a time: a new line cuts off the last. */
  voice(who, text = '', o = NONE) {
    talk?.stop();
    const l = (talk = new Line(who, String(text), o || NONE));
    return l;
  },
  ambience(id, fade = 1.5) {
    const p = placeOf(id);
    if (p !== place) calm(1);
    if (p !== 'garage') garageFrom = garageFrom === null ? null : p || '';
    place = p;
    const only = Object.keys(BOOK).filter(n => BOOK[n][3]?.world === p);
    bank.want([...only, ...(PLACES[p]?.also || [])], 40);
    if (p !== 'garage') tidy(p);
    places?.go(p, fade);
    settle();
    if (p && p !== 'garage' && music.real?.keyOf?.(p)) music.prepare(p);
  }, // the band gets its instruments out as soon as the world is there: it is asked to play a few seconds later
  /** More things to hear on one road: along(track, [{ at: controlPoint, play: 'under', side: -1..1, gain }]). See along.js for what is there already. */
  along: (track, marks) => along.add(track, marks),
  get stretch() {
    return along.part?.name || null;
  },
  weather(kind, amount = 0, fade = 2) {
    told = true;
    sky(kind, amount, fade);
  },
  /** Hold the music and the world down by amount until duck(0). */
  duck(amount = 0, seconds = 0.4) {
    mix?.duck('asked', amount > 0 ? [-16 * amount, -14 * amount, -10 * amount, -10 * amount] : null, Infinity, Math.max(0.03, seconds / 3));
  },
  /** The world stops; the music steps into the next room; the interface still clicks. */
  pause(on) {
    on = !!on;
    if (on === pausedWorld) return;
    pausedWorld = on;
    talk?.hold(on);
    if (!mix) return;
    mix.to(mix.world.gain, on ? 0 : 1, on ? 0.05 : 0.12);
    mix.to(mix.musicLP.frequency, on ? 620 : 20000, on ? 0.08 : 0.25);
    mix.duck('pause', on ? [-5, 0, 0, 0] : null, Infinity, 0.2);
  },
};
if (typeof window !== 'undefined') bank.want(ORDER, 100); // start at once, so that the first tap already has a voice
export const audio = api;
