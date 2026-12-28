// The player's saved game (this browser only). Reads the first game's nickname and paint so returning players feel at home.
import { EVENTS } from '../story/campaign.js';
import { SPECS } from '../car/specs.js';
const KEY = 'sunbird.save.v1';
const fresh = () => ({
  v: 1,
  name: '',
  difficulty: 'haraka',
  coins: 0,
  car: 'farasi',
  cars: { farasi: { paint: '#E0221B', paint2: '#17153B', number: 7, up: { engine: 0, grip: 0, boost: 0 } } },
  events: {},
  trials: {},
  dash: { best: 0 },
  parcels: {},
  seen: {},
  stats: { races: 0, wins: 0, metres: 0, drifts: 0, sunbirds: 0 },
  settings: {
    master: 0.9,
    music: 0.7,
    sfx: 0.9,
    voice: 0.8,
    quality: 'auto',
    autoGas: true,
    assist: 'auto',
    steering: 1,
    shake: 1,
    units: 'kmh',
    online: true,
    subtitles: true,
    tilt: false,
    reducedFlashes: false,
  },
});
const plain = v => !!v && typeof v === 'object' && !Array.isArray(v),
  same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** b over a. A value of another kind than the one it replaces is damage, and is left out. */
const merge = (a, b) => {
  for (const k in b) {
    if (plain(a[k])) {
      if (plain(b[k])) merge(a[k], b[k]);
    } else if (a[k] == null || typeof a[k] === typeof b[k]) a[k] = b[k];
  }
  return a;
};
/** The game may be open in another tab as well. Take over what that one has written since this one last looked (was): what only it has changed, as it is;
 *  of what both have changed, shilingi and counts from both and feathers from either, and for the rest this tab knows best. */
const SUMS = new Set(['coins', ...Object.keys(fresh().stats)]);
const join = (mine, was, theirs) => {
  for (const k in theirs) {
    const a = mine[k],
      b = was?.[k],
      c = theirs[k];
    if (same(b, c)) continue;
    if (plain(a) || plain(c)) {
      if (plain(a) && plain(c)) join(a, b, c);
      else if (a == null) mine[k] = c;
    } else if (same(a, b)) mine[k] = c;
    else if (Array.isArray(a) && Array.isArray(c)) mine[k] = a.map((v, i) => v || c[i]);
    else if (SUMS.has(k)) mine[k] = a + c - (b || 0);
    else if (b == null) mine[k] = a || c;
  }
  for (const k in was) if (!(k in theirs) && same(mine[k], was[k])) delete mine[k];
};
const read = k => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  write = (k, v) => {
    try {
      localStorage.setItem(k, v);
      return true;
    } catch {
      return false;
    }
  };
const laps = new Map(); // ghosts that could not be stored: kept for as long as the game is open
let last = null; // the save as this tab last read or wrote it
export const save = {
  data: fresh(),
  isNew: true,
  load() {
    save.data = fresh();
    save.isNew = true;
    const raw = read(KEY);
    if (raw) {
      try {
        save.data = merge(fresh(), JSON.parse(raw));
        save.isNew = false;
      } catch {
        save.data = fresh();
      }
    } else {
      const n = read('turboNickname'),
        c = read('turboCarColor');
      if (n && n !== 'Racer') save.data.name = n.slice(0, 12);
      if (/^#[0-9a-f]{6}$/i.test(c || '')) save.data.cars.farasi.paint = c.toLowerCase() === '#e30000' ? '#E0221B' : c;
    }
    last = raw || JSON.stringify(save.data);
    return save.data;
  },
  /** Has another tab written since? Then that counts here as well. */
  sync() {
    const raw = read(KEY);
    if (!raw || raw === last) return;
    try {
      join(save.data, JSON.parse(last), JSON.parse(raw));
    } catch {
      /* not a save */
    }
    last = raw;
  },
  commit() {
    save.sync();
    const text = JSON.stringify(save.data),
      ok = write(KEY, text);
    if (ok) last = text;
    return ok;
  },
  reset() {
    save.sync();
    const s = save.data.settings;
    save.data = fresh();
    save.data.settings = s;
    save.isNew = true;
    save.commit();
    for (const w of new Set(EVENTS.map(e => e.world))) for (const k of ['best', 'line']) save.ghost.drop(`${w}.${k}`);
  },
  get driver() {
    return save.data.name.trim() || 'Liam';
  },
  car(id = save.data.car) {
    return save.data.cars[id] || (save.data.cars[id] = { paint: null, paint2: null, number: null, up: { engine: 0, grip: 0, boost: 0 } });
  },
  event(id) {
    return save.data.events[id] || { done: false, best: null, place: null, feathers: [false, false, false] };
  },
  feathers() {
    let n = 0;
    for (const e of EVENTS) n += save.event(e.id).feathers.filter(Boolean).length;
    return n;
  },
  /** Is this event open? The first always is; each opens when the one before it is done. The road into the stars opens when the egg has hatched, above the summit. */
  open(id) {
    const i = EVENTS.findIndex(e => e.id === id),
      before = i > 0 && save.event(EVENTS[i - 1].id);
    return i <= 0 || (before.done && (id !== 'nyota-1' || !!before.feathers[2]));
  },
  current() {
    return EVENTS.find(e => !save.event(e.id).done) || EVENTS[EVENTS.length - 1];
  },
  hasCar(id) {
    const u = SPECS[id]?.unlock;
    if (!u) return true;
    if (u.event) return save.event(u.event).done;
    return save.feathers() >= u.feathers;
  },
  hasWorld(w) {
    const e = EVENTS.find(x => x.world === w);
    return !!e && save.open(e.id);
  },
  ghost: {
    get: k => {
      try {
        return laps.get(k) || JSON.parse(read('sunbird.ghost.' + k));
      } catch {
        return null;
      }
    },
    set: (k, v) => {
      const ok = write('sunbird.ghost.' + k, JSON.stringify(v));
      ok ? laps.delete(k) : laps.set(k, v);
      return ok;
    },
    drop: k => {
      laps.delete(k);
      try {
        localStorage.removeItem('sunbird.ghost.' + k);
      } catch {
        /* nothing was kept */
      }
    },
  },
};
globalThis.addEventListener?.('storage', e => {
  if (e.key === KEY) save.sync();
});
