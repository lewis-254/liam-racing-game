// Turns campaign events and quick-race choices into a race setup, and judges the result.
import { SPECS } from '../car/specs.js';
import { rng } from '../core/math.js';
import { CAST } from '../story/script.js';

export const CHAMPIONS = {
  zawadi: { carId: 'swala', style: 'zawadi', name: 'Zawadi', number: 21 },
  baraka: { carId: 'tembo', style: 'baraka', name: 'Baraka', number: 4 },
  achieng: { carId: 'nganya', style: 'achieng', name: 'Achieng', number: 58 },
  naserian: { carId: 'heroe', style: 'naserian', name: 'Naserian', number: 12 },
  radi: { carId: 'duma', style: 'radi', name: 'Radi', number: 99 },
  kivuli: { carId: 'kivuli', style: 'kivuli', name: 'Kivuli', number: 0 },
};
const NAMES = ['Otieno', 'Wanjiku', 'Halima', 'Mutua', 'Akinyi', 'Kibet', 'Fatuma', 'Njeri', 'Omondi', 'Leshan', 'Chebet', 'Juma'];
const PAINTS = [
  ['#1E6FD0', '#FFFDF6'],
  ['#FFB21A', '#17153B'],
  ['#12B5AE', '#FFFDF6'],
  ['#F3EFE4', '#C2451E'],
  ['#5B3FD0', '#FFB21A'],
  ['#2E9B4F', '#FFFDF6'],
  ['#FF7E3A', '#17153B'],
  ['#D9577A', '#FFFDF6'],
];
const POOL = ['farasi', 'swala', 'kifaru', 'tembo', 'nganya', 'heroe', 'duma'];
export function grid(champions, count, seed = 1, exclude = []) {
  const r = rng(seed * 131 + 7),
    out = champions.map(id => ({ ...CHAMPIONS[id], driver: id, champion: true })),
    names = r.shuffle(NAMES),
    paints = r.shuffle(PAINTS),
    pool = r.shuffle(POOL.filter(c => !exclude.includes(c)));
  let i = 0;
  while (out.length < count) {
    const p = paints[i % paints.length];
    out.push({
      carId: pool[i % pool.length],
      style: 'filler',
      driver: 'filler',
      name: names[i % names.length],
      number: 10 + Math.floor(r() * 85),
      paint: p[0],
      paint2: p[1],
    });
    i++;
  }
  return out;
}
const HELP = { on: 0.85, off: 0 }; // the setting "Steering help"; on automatic the difficulty decides
export const playerEntry = (save, carId = save.data.car) => {
  const c = save.hasCar && !save.hasCar(carId) ? { up: {} } : save.car(carId);
  return { carId, up: c.up, name: save.driver, paint: c.paint, paint2: c.paint2, number: c.number, assist: HELP[save.data.settings?.assist] };
};
export function eventConfig(ev, save, carId) {
  const you = playerEntry(save, carId),
    i = +ev.id.slice(-1);
  const rivals = grid(ev.rivals, ev.field - 1, ev.id.length * 7 + i + ev.world.charCodeAt(0));
  if (ev.golden) for (const q of rivals) if (q.driver === 'kivuli') q.gold = 1;
  if (ev.tune) for (const q of rivals) if (q.champion) q.up = ev.tune; // a champion at home has a car built for the place
  if (ev.trick === 'shadow') {
    const rec = save.ghost.get('kilele.line');
    if (rec?.d?.length > 60) rivals[0].mimic = { ...rec, pace: 1.0 };
  }
  // a little easier after each loss, and nobody says so: the others drive a touch slower, and the dust, the cold and the clock of the event give a little more room (ease)
  const ease = Math.min(6, save.data.events?.[ev.id]?.losses || 0);
  return {
    id: ev.id,
    event: ev,
    kind: ev.kind,
    world: ev.world,
    variant: ev.variant,
    laps: ev.laps,
    players: [you],
    rivals,
    skill: ev.skill - 0.05 * ease,
    floor: ev.fierce,
    ease,
    difficulty: save.data.difficulty,
    traffic: ev.traffic || 0,
    every: ev.every,
    trick: ev.trick,
    sunrise: ev.sunrise,
    solo: ev.field === 1,
    seed: i + 3,
  };
}
/** kind: quick | trial | versus | dash | stroll (just drive: no rivals, no clock, no end) */
export function freeConfig(kind, o, save) {
  const base = {
    id: kind + ':' + o.world,
    kind,
    world: o.world,
    variant: o.variant,
    laps: o.laps || 3,
    difficulty: o.difficulty || save.data.difficulty,
    skill: o.skill ?? 0.9,
    seed: o.seed || 11,
  };
  if (kind === 'trial') {
    // against a lap somebody sent: the same car with the same parts, in your own paint if you have one
    const you = o.lap ? { ...playerEntry(save, o.lap.car), up: o.lap.up } : playerEntry(save, o.car);
    return { ...base, laps: 99, players: [you], rivals: [], solo: true, lap: o.lap || null };
  }
  if (kind === 'stroll') return { ...base, laps: 999, players: [playerEntry(save, o.car)], rivals: [], solo: true };
  if (kind === 'dash') return { ...base, laps: 999, players: [playerEntry(save, o.car)], rivals: [], solo: true, traffic: 30 };
  if (kind === 'versus') {
    const a = playerEntry(save, o.car),
      b = {
        carId: o.car2 || 'swala',
        name: o.name2 || 'Player 2',
        up: {},
        paint: o.paint2 || null,
        paint2: o.trim2 || null,
        number: o.number2,
        assist: a.assist,
      };
    return { ...base, players: [a, b], rivals: grid([], Math.max(0, (o.field || 6) - 2), base.seed, [a.carId, b.carId]) };
  }
  const champs = o.champions || [];
  return { ...base, players: [playerEntry(save, o.car)], rivals: grid(champs, (o.field || 8) - 1, base.seed), traffic: o.traffic || 0 };
}
const TEST = {
  place: (f, c) => c.finished && c.place <= f.n,
  drift: (f, c) => c.stats.drifts.slice(f.tier).reduce((a, b) => a + b, 0) >= f.n,
  coins: (f, c) => c.stats.coins >= f.n,
  draft: (f, c) => c.stats.draft >= f.s,
  clean: (f, c) => c.finished && c.stats.hits <= f.n,
  air: (f, c) => c.stats.air >= f.s,
  survive: (f, c, x) => c.finished && !x.failed,
  gap: (f, c, x) => c.finished && (x.gap || 0) >= f.m,
  sunbird: (f, c) => c.stats.sunbirds >= f.n,
  nearmiss: (f, c) => c.stats.near >= f.n,
  dodge: (f, c) => c.stats.dodges >= f.n,
  lead: (f, c) => c.stats.lead >= f.s,
  geyser: (f, c) => c.stats.geysers >= f.n,
  warmth: (f, c, x) => c.finished && !x.failed && c.stats.minWarm >= f.min,
  stop: (f, c, x) => !!x.stopped,
  finish: (f, c) => c.finished,
};
/** live progress for the display: { value, of, done } */
export function track(f, c) {
  const s = counted(c),
    v = {
      drift: () => s.drifts.slice(f.tier).reduce((a, b) => a + b, 0),
      coins: () => s.coins,
      draft: () => Math.floor(s.draft),
      air: () => Math.floor(s.air),
      sunbird: () => s.sunbirds,
      nearmiss: () => s.near,
      dodge: () => s.dodges,
      lead: () => Math.floor(s.lead),
      geyser: () => s.geysers,
    }[f.type];
  if (!v) return null;
  const of = f.n ?? f.s;
  const value = Math.min(of, v());
  return { value, of, done: value >= of };
}
/** a car's sheet as it was at the flag. What happens while it rolls on is nobody's business */
export const counted = car => car.sheet || car.stats;
export function judge(ev, car, extra = {}) {
  const need = ev.need || {},
    won = car.finished && !extra.failed && (need.place ? car.place <= need.place : true),
    at = { finished: car.finished, place: car.place, stats: counted(car) };
  const reached = ev.feathers.map(f => !!TEST[f.type](f, at, extra));
  return { won, reached, feathers: reached.map(f => won && f) }; // reached: done on the road, but only the winner's count
}
export const rewards = (ev, car, won, fresh) =>
  Math.round((won ? 120 : 30) + (car.finished && car.place <= 3 ? [160, 90, 50][car.place - 1] : 0) + counted(car).coins * 5 + fresh * 100);
export const driverName = id => CAST[id]?.name || id;
export const specOf = id => SPECS[id];
