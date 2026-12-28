// Chooses the moments of a race that are worth showing. It reads what the scout wrote down and knows nothing about pictures.
//
// A moment is { kind, t, star, other, score, words, ... }
//   t       the instant it is about, in seconds of tape: the cars are level, the wheels are off the ground, the egg catches fire
//   star    whose moment it is, other: the car it happened with (both are numbers in report.cars), or null
//   words   what the caption says, or null
//   a, b    from when to when it lasts: a drift, a flight, a duel side by side
import { Track } from '../../track/track.js';
import { sat } from '../../core/math.js';
import { FLAG, STEP } from './paths.js';

const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const PLACE = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];
const many = n => NUMBER[n] || String(n);
const capital = words => words[0].toUpperCase() + words.slice(1);

/** Things that only one place has. at: where on the road, in control points, like everything else about a road. */
const SIGHTS = {
  nyika: [{ kind: 'train', at: 18.2, score: 64, words: 'Racing the train', side: -1 }],
};

/** Moments that feel alike. A film wants one of each before it wants two of any. */
const FAMILY = {
  lead: 'pass',
  pass: 'pass',
  battle: 'pass',
  jump: 'air',
  trick: 'air',
  geyser: 'air',
  bend: 'road',
  fast: 'road',
  pace: 'road',
};
const family = m => FAMILY[m.kind] || m.kind;

/** What a race is about. The best moment of that kind belongs in its film. */
const TRICKS = { lightning: 'bolt', geyser: 'geyser', bass: 'bass', shadow: 'battle' };
function speciality(cfg) {
  const own = [TRICKS[cfg.trick]];
  if (cfg.kind === 'storm') own.push('storm');
  if (cfg.kind === 'climb') own.push('fire');
  if (cfg.traffic > 0) own.push('nearmiss');
  if (cfg.world === 'nyota') own.push('loop');
  return own.filter(Boolean);
}
const PROUD = 24; // what being the speciality is worth

/** How much less a second moment of the same family is worth, and a third. */
const AGAIN = [0, 27, 55, 90];
/** How many moments a film has, the finish included. */
export const FEWEST = 4,
  MOST = 6;
const APART = 5.2; // seconds of race between two moments, at the least
const LONELY = 14; // what it is worth to be the only moment in a long stretch of the race

// ── what happened ─────────────────────────────────────────────────────────────
class Finder {
  constructor(report) {
    this.r = report;
    this.track = report.track;
    this.found = [];
    // the part of the tape a film may show: for a time trial only the best lap, otherwise everything from the lights to the end
    this.from = report.go;
    this.to = report.over ?? report.paths.to;
    if (report.kind === 'trial') this.lap = this.bestLap();
    if (this.lap) {
      this.from = this.lap.from;
      this.to = this.lap.to;
    }
  }

  /** Everything of one kind that this car did in the part of the tape the film may show. */
  events(name, star) {
    return this.r.events.filter(e => e.name === name && e.car === star && e.t >= this.from && e.t <= this.to);
  }
  add(kind, t, star, score, more = {}) {
    if (t < this.from || t > this.to) return;
    const s = this.r.paths.value(t, star, 'way');
    this.found.push({ kind, t, star, other: null, words: null, s, score, ...more });
  }
  name(car) {
    return this.r.cars[car]?.name || '';
  }

  /** The lap that counts in a time trial. */
  bestLap() {
    const star = this.r.players[0];
    const laps = this.r.events.filter(e => e.name === 'race:lap' && e.car === star);
    if (!laps.length) return null;
    const best = laps.reduce((a, b) => (b.time < a.time ? b : a));
    return { from: best.t - best.time, to: best.t, time: best.time };
  }

  look(star) {
    this.start(star);
    this.places(star);
    this.sunbirds(star);
    this.flights(star);
    this.drifts(star);
    this.closeCalls(star);
    this.crashes(star);
    this.hazards(star);
    this.storm(star);
    this.sights(star);
    this.company(star);
    this.roads(star);
  }

  start(star) {
    const e = this.r.events.find(x => x.name === 'race:start-grade' && x.car === star);
    if (!e || this.lap) return;
    const crowd = Math.min(16, (this.r.cars.length - 1) * 4);
    const score = { perfect: 74, spin: 52, good: 46, late: 36 }[e.grade] ?? 40;
    const words = { perfect: 'Perfect start', spin: 'Wheelspin' }[e.grade] || null;
    this.add('start', e.t, star, score + crowd, { words, grade: e.grade });
  }

  /** Places taken. Two within a few seconds are one moment, and a place given back at once hardly counts. */
  places(star) {
    const { paths, cars } = this.r,
      moves = this.events('race:place', star),
      taken = [];
    for (const e of moves) {
      if (e.to > e.from || e.other == null || e.other < 0) continue;
      // the other one went home, or fell off: nobody was passed
      if (paths.flag(e.t, e.other, FLAG.out) || this.apart(e.t, star, e.other) > 26) continue;
      const back = moves.find(x => x.t > e.t && x.to > x.from && x.t < e.t + 2.2);
      const last = taken.at(-1);
      if (!last || e.t - last.end >= 2.6) {
        taken.push({ t: e.t, end: e.t, to: e.to, other: e.other, n: 1, back });
        continue;
      }
      Object.assign(last, { end: e.t, to: Math.min(last.to, e.to), n: last.n + 1, back });
      // of several, the one to show is the champion, or whoever was leading
      if (cars[e.other].champion || e.to === 1) Object.assign(last, { t: e.t, other: e.other });
    }
    let led = 0;
    for (const p of taken) {
      const first = p.to === 1,
        champion = cars[p.other].champion;
      let score = first ? (led++ ? 74 : 96) : p.to === 2 ? 58 : p.to === 3 ? 53 : 45;
      score += (champion ? 12 : 0) + (p.n > 1 ? 10 : 0) - (p.back ? 26 : 0);
      let words = `Up to ${PLACE[p.to] || many(p.to)}`;
      if (champion || cars.length < 5) words = `Past ${this.name(p.other)}`;
      if (p.n > 1) words = `Past ${many(p.n)} at once`;
      if (first) words = 'Into the lead';
      const t = this.level(p.t, star, p.other);
      this.add(first ? 'lead' : 'pass', t, star, score, { other: p.other, words, n: p.n, to: p.to });
    }
  }
  /** Metres between two cars. */
  apart(t, a, b) {
    const { paths } = this.r;
    return Math.abs(paths.value(t, a, 'way') - paths.value(t, b, 'way'));
  }
  /** The instant at which star drew level with other, near t. Places are only worked out ten times a second. */
  level(t, star, other) {
    let best = t,
      near = 1e9;
    for (let q = t - 0.5; q <= t + 0.3; q += STEP) {
      const gap = this.apart(q, star, other);
      if (gap < near) {
        near = gap;
        best = q;
      }
    }
    return best;
  }

  sunbirds(star) {
    const places = this.events('race:place', star);
    this.events('car:sunbird', star)
      .filter(e => e.on)
      .forEach((e, i) => {
        const passes = places.filter(p => p.to < p.from && p.t > e.t && p.t < e.t + 4.5).length;
        const score = (i ? 60 - i * 6 : 90) + passes * 7;
        this.add('sunbird', e.t, star, score, { words: 'Sunbird', n: i });
      });
  }

  /** Everything that leaves the ground: jumps, tricks, and cars thrown up by the ground itself. */
  flights(star) {
    const { paths, cfg } = this.r;
    const geysers = this.events('geyser', star),
      tricks = this.events('car:trick', star);
    let rides = 0;
    for (const e of this.events('car:land', star)) {
      if (!(e.air >= 0.7)) continue;
      const a = e.t - e.air,
        b = e.t,
        air = e.air;
      const geyser = geysers.find(g => g.t > a - 0.3 && g.t < b);
      const trick = tricks.find(k => k.t >= a - 0.1 && k.t <= b + 0.1);
      if (geyser) {
        const words = cfg.world === 'moto' ? 'Steam lift' : 'Geyser ride';
        this.add('geyser', a + air * 0.45, star, 84 - rides++ * 16, { a, b, air, words });
      } else if (trick) {
        const words = trick.kind === 'roll' ? 'Barrel roll' : 'Full turn';
        this.add('trick', a + air / 2, star, 72 + air * 8, { a, b, air, words });
      } else {
        const over = this.track.has('gap', paths.value(a + air / 2, star, 'way'));
        const score = 26 + Math.min(air, 2.6) * 24 + (over ? 16 : 0) - (e.clean === false ? 6 : 0);
        const words = air >= 1 ? `${air.toFixed(1)} seconds in the air` : null;
        this.add('jump', a + air / 2, star, score, { a, b, air, words });
      }
    }
  }

  drifts(star) {
    const starts = this.events('car:drift-start', star);
    for (const e of this.events('car:drift-end', star)) {
      const a = starts.filter(s => s.t < e.t).at(-1)?.t ?? e.t - 1.5,
        long = e.t - a;
      if (e.tier < 2 || long > 9) continue;
      const score = (e.tier === 3 ? 48 : 32) + Math.min(12, long * 3);
      const words = e.tier === 3 ? 'Flame drift' : 'Golden drift';
      this.add('drift', e.t, star, score, { a, b: e.t, words, tier: e.tier });
    }
  }

  /** Near misses. Several in a row are one moment. */
  closeCalls(star) {
    const groups = [];
    for (const e of this.events('car:nearmiss', star)) {
      const g = groups.at(-1);
      if (g && e.t - g.at(-1).t < 2.6) g.push(e);
      else groups.push([e]);
    }
    for (const g of groups) {
      const e = g.length > 2 ? g[1] : g[0],
        n = Math.min(4, g.length);
      const score = 36 + (n - 1) * 13 + (e.traffic >= 0 ? 8 : 0);
      const words = n > 1 ? `${capital(many(n))} close ones` : 'Close one';
      const other = e.other >= 0 ? e.other : null;
      this.add('nearmiss', e.t, star, score, { a: g[0].t, b: g.at(-1).t, words, other, traffic: e.traffic, n });
    }
  }

  crashes(star) {
    const hard = force => Math.min(26, force * 1.4);
    for (const e of this.events('car:wall', star)) {
      if (e.force > 8) this.add('crash', e.t, star, 34 + hard(e.force), { words: 'Into the wall', force: e.force });
    }
    for (const e of this.events('car:bump', star)) {
      if (e.force < 8) continue;
      const other = e.other >= 0 ? e.other : null;
      const words = other === null ? 'Contact' : `Contact with ${this.name(other)}`;
      this.add('crash', e.t, star, 33 + hard(e.force), { other, words, force: e.force });
    }
    for (const e of this.events('car:fall', star)) {
      this.add('crash', e.t, star, 58, { words: 'Over the edge', fall: true });
    }
  }

  /** What the ground and the sky throw at you. */
  hazards(star) {
    const strikes = this.r.events.filter(e => e.name === 'hazard:strike' && e.kind === 'lightning');
    const spins = this.events('spin', star),
      dodges = this.events('dodge', star);
    const then = (list, t) => list.some(d => Math.abs(d.t - t) < 0.05);
    for (const e of strikes) {
      const at = [e.x, e.y, e.z];
      if (then(dodges, e.t)) this.add('bolt', e.t, star, 64, { words: 'Missed you', at });
      if (then(spins, e.t)) this.add('bolt', e.t, star, 68, { words: 'Struck', at, hit: true });
    }
    if (this.r.cfg.trick === 'bass') {
      for (const e of dodges) this.add('bass', e.t, star, 70, { words: 'Rode the bass' });
    }
    for (const e of this.events('fire', star)) this.add('fire', e.t, star, 50, { words: 'Warm again' });
  }

  /** The dust behind you: where it came closest, in every part of the race. */
  storm(star) {
    const { paths } = this.r,
      from = this.from + 9,
      to = this.to - 4,
      PART = 14;
    for (let a = from; a < to; a += PART) {
      let near = 1e9,
        at = 0;
      const end = Math.min(to, a + PART);
      for (let i = paths.index(a); i < paths.length && paths.time[i] < end; i++) {
        if (paths.gap[i] < near) {
          near = paths.gap[i];
          at = paths.time[i];
        }
      }
      if (near > 1e8) continue; // no storm in this race
      const inside = near < 4;
      const score = inside ? 76 : 62 + 26 * sat((120 - near) / 120);
      const words = inside ? 'In the dust' : near < 120 ? `${Math.round(near)} metres ahead of the dust` : 'Outrunning the dust';
      this.add('storm', at, star, score, { words, near });
    }
  }

  /** Places on the road that are a moment of their own: racing the train, the road that turns over. */
  sights(star) {
    const { paths, track } = this.r;
    for (const p of SIGHTS[this.r.cfg.world] || []) {
      for (const t of this.passing(star, track.sAt(p.at))) {
        if (paths.value(t, star, 'v') > 32) this.add(p.kind, t, star, p.score, { words: p.words, side: p.side });
      }
    }
    // where the road turns over: the moment is the instant at which the wheels point straight up
    const f = Track.frame(),
      way = paths.rows[star].way;
    let low = null;
    for (let i = 0; i < paths.length; i += 3) {
      const t = paths.time[i],
        up = track.at(way[i], f).u.y;
      if (up < -0.55 && (!low || up < low.up)) low = { up, t, high: f.p.y - track.at(way[i] - 80, f).p.y };
      if (!low || up < 0.2) continue;
      // a loop as high as a house is a better sight than a road that only rolls over
      const loop = low.high > 15;
      if (low.t > this.from) this.add('loop', low.t, star, loop ? 84 : 68, { words: loop ? 'Upside down' : 'Through the corkscrew' });
      low = null;
    }
  }
  /** Every time at which a car goes by a place on the road. */
  passing(star, s) {
    const { paths, track } = this.r,
      way = paths.rows[star].way,
      out = [];
    for (let i = 1; i < way.length; i++) {
      const a = track.gap(s, way[i - 1]),
        b = track.gap(s, way[i]);
      if (a < 0 && b >= 0 && b - a < 20) out.push(paths.time[i]);
    }
    return out;
  }

  /** Long stretches side by side or nose to tail. */
  company(star) {
    const { paths, cars } = this.r,
      EVERY = 5;
    for (const c of cars) {
      if (c.index === star) continue;
      const close = t =>
        this.apart(t, star, c.index) < 11 &&
        paths.value(t, star, 'v') > 30 &&
        !paths.flag(t, c.index, FLAG.out) &&
        t > this.from + 5 &&
        t < this.to - 1;
      let run = null;
      for (let i = 0; i < paths.length; i += EVERY) {
        const t = paths.time[i],
          near = close(t);
        if (near) {
          run ||= { a: t, near: 1e9 };
          run.b = t;
          const gap = this.apart(t, star, c.index);
          if (gap < run.near) {
            run.near = gap;
            run.t = t;
          }
        }
        if (!run || (near && i + EVERY < paths.length)) continue;
        // the stretch is over: was it long enough to be worth a look?
        const long = run.b - run.a;
        if (long > 0.9) {
          const score = 26 + Math.min(16, long * 4) + (c.champion ? 6 : 0);
          const words = c.isPlayer ? 'Side by side' : `Side by side with ${c.name}`;
          this.add('battle', run.t, star, score, { a: run.a, b: run.b, other: c.index, words });
        }
        run = null;
      }
    }
  }

  /** For a race in which nothing much happened: the fastest bend, the highest speed, and the best view. */
  roads(star) {
    const { paths, track, def, v } = this.r,
      f = Track.frame();
    const row = paths.rows[star],
      begin = this.from + (this.lap ? 1 : 6);
    let bend = { q: 0 },
      top = { q: 0 };
    for (let i = 0; i < paths.length; i += 2) {
      const t = paths.time[i];
      if (t < begin || t > this.to - 3) continue;
      const speed = row.v[i],
        kh = Math.abs(track.at(row.way[i], f).kh);
      if (track.tagged('tunnel', f.i)) continue;
      const q = speed * speed * kh; // how hard the bend pushes
      if (speed > 25 && q > bend.q) bend = { q, t };
      if (speed > top.q) top = { q: speed, t };
    }
    if (bend.t) this.add('bend', bend.t, star, 31, { words: 'Fastest corner' });
    if (top.t) this.add('fast', top.t, star, 29, { words: `${Math.round(top.q * 3.6)} km/h` });
    // the world's own shots know where it is prettiest
    (v.shots || def.shots || []).forEach((shot, i) => {
      const at = shot.look?.at ?? shot.to?.at ?? shot.from?.at;
      if (at === undefined) return;
      for (const t of this.passing(star, track.sAt(at))) {
        if (t > begin && t < this.to - 4) this.add('view', t, star, 30 - i, { shot: i });
      }
    });
  }

  /** How the film ends. */
  finish() {
    const { r } = this,
      star = r.players[0],
      ending = { other: null, words: null, score: 100 };
    if (this.lap) return { ...ending, kind: 'finish', t: this.lap.to, star };
    const lines = r.events.filter(e => e.name === 'race:finish');
    const crossed = r.players.map(p => lines.filter(e => e.car === p).at(-1)).filter(Boolean);
    if (r.failed || !crossed.length) {
      const words = { storm: 'The dust caught you', climb: 'The egg went cold', elimination: 'Out of the race' }[r.kind] || null;
      return { ...ending, kind: 'end', t: this.to, star, words, why: r.reason || r.kind };
    }
    // two players: the film ends with whoever was first over the line
    const first = crossed.reduce((a, b) => (b.t < a.t ? b : a));
    // and whoever crossed nearest to that, before or after, may be in the picture
    let near = null,
      margin = 1e9;
    for (const e of lines) {
      if (e.car === first.car || Math.abs(e.t - first.t) >= margin) continue;
      near = e;
      margin = Math.abs(e.t - first.t);
    }
    return {
      ...ending,
      kind: 'finish',
      t: first.t,
      star: first.car,
      place: first.place,
      margin,
      other: margin < 1.2 ? near.car : null,
      words: margin < 0.35 ? 'Photo finish' : null,
    };
  }
}

// ── which of it to show ───────────────────────────────────────────────────────
/**
 * What is left of a moment's score once these others are in the film, or -1 if it cannot join them.
 * own: the kinds this race is about. span: [from, to], the part of the tape the film is about.
 */
function worth(m, chosen, players, length, own, span) {
  let score = m.score,
    alike = 0;
  if (own.includes(m.kind) && !chosen.some(c => c.kind === m.kind)) score += PROUD;
  for (const c of chosen) {
    const gap = Math.abs(c.t - m.t);
    if (gap < APART) return -1; // the two would run into each other
    score -= 16 * sat((14 - gap) / 9);
    if (family(c) === family(m)) alike++;
    if (c.words && c.words === m.words) score -= 9;
    // the same corner again, a lap later
    const round = ((((c.s - m.s) % length) + length * 1.5) % length) - length / 2;
    if (c.s !== undefined && Math.abs(round) < 90) score -= 12;
  }
  score -= AGAIN[Math.min(alike, AGAIN.length - 1)];
  // a film should not leave half the race out: what happened far from everything else in it is worth more
  let alone = Math.min(m.t - span[0], span[1] - m.t);
  for (const c of chosen) alone = Math.min(alone, Math.abs(c.t - m.t));
  score += LONELY * sat((alone / (span[1] - span[0]) - 0.1) / 0.2);
  // two players: nobody gets the whole film
  if (players > 1) {
    const mine = chosen.filter(c => c.star === m.star).length;
    score -= Math.max(0, mine * 2 - chosen.length) * 9;
  }
  return score;
}

/**
 * A race too short or too quiet to give a film its moments: show the car at speed wherever the film has the most room left,
 * until there are enough pictures between the title and the end.
 */
function fill(chosen, finder, end) {
  const star = finder.r.players[0],
    first = finder.from + (finder.lap ? 0.5 : 5);
  while (chosen.length < FEWEST - 1) {
    const taken = [first - APART, ...chosen.map(m => m.t), end.t].sort((a, b) => a - b);
    let room = 0,
      at = 0;
    for (let i = 1; i < taken.length; i++) {
      if (taken[i] - taken[i - 1] <= room) continue;
      room = taken[i] - taken[i - 1];
      at = (taken[i] + taken[i - 1]) / 2;
    }
    if (room < APART * 2) return; // nowhere left that would not run into its neighbours
    const s = finder.r.paths.value(at, star, 'way');
    chosen.push({ kind: 'pace', t: at, star, other: null, words: null, s, score: 20, weight: 20 });
  }
}

/**
 * The moments of a race, in order. most: how many before the finish (the start counts as one of them).
 * Returns { list, finish, from, to, lap, found }: list has the start in it, if it is shown; found is everything there was to choose from.
 */
export function choose(report, most = MOST - 1) {
  const finder = new Finder(report);
  for (const p of report.players) finder.look(p);
  const end = finder.finish(),
    length = report.track.length;
  // nothing that would run into the ending, or be over before the lights are out
  const begin = finder.from + (finder.lap ? 0.5 : 5);
  const all = finder.found.filter(m => m.kind === 'start' || (m.t < end.t - 5.4 && m.t > begin));
  const chosen = [],
    own = speciality(report.cfg);
  // a field pulling away is how these things begin
  const start = all.filter(m => m.kind === 'start').sort((a, b) => b.score - a.score)[0];
  if (start && report.cars.length > 1) {
    start.weight = 1e3;
    chosen.push(start);
  }
  while (chosen.length < most) {
    let best = null,
      top = -1;
    for (const m of all) {
      if (chosen.includes(m)) continue;
      if (m.kind === 'start' && chosen.some(c => c.kind === 'start')) continue;
      const w = worth(m, chosen, report.players.length, length, own, [begin, end.t]);
      if (w > top) {
        top = w;
        best = m;
      }
    }
    if (!best || top < 0 || (chosen.length >= FEWEST && top < 34)) break;
    best.weight = top; // the last to be chosen is the first to go if the film gets too long
    chosen.push(best);
  }
  fill(chosen, finder, end);
  chosen.sort((a, b) => a.t - b.t);
  return { list: chosen, finish: end, from: finder.from, to: finder.to, lap: finder.lap || null, found: all };
}
