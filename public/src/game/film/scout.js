// The scout drives the whole race again without pictures, a few milliseconds at a time, and writes down what happened and where everybody was.
// What it brings back (scout.report) is all that the choice of moments and the cutting need.
import { Paths, STEP } from './paths.js';

const TAIL = 8.3; // seconds to follow the cars after the end: the end card plays over them
/** What a player's car can do that is worth remembering, and the facts that go with it. */
const DEEDS = {
  'race:start-grade': e => ({ grade: e.grade }),
  'race:away': () => ({}),
  'race:lap': e => ({ lap: e.lap, time: e.time }),
  'race:finish': e => ({ place: e.place, time: e.time }),
  'race:out': () => ({}),
  'car:sunbird': e => ({ on: !!e.on }),
  'car:boost': e => ({ on: !!e.on }),
  'car:jump': () => ({}),
  'car:land': e => ({ air: e.air, impact: e.impact, clean: e.clean }),
  'car:trick': e => ({ kind: e.kind }),
  'car:drift-start': () => ({}),
  'car:drift-end': e => ({ tier: e.tier }),
  'car:wall': e => ({ force: e.force, side: e.side }),
  'car:fall': () => ({}),
  'car:reset': () => ({}),
};
const ANYBODY = new Set(['race:finish', 'race:out']); // worth knowing about the rivals too

export class Scout {
  constructor(reel) {
    this.reel = reel;
    this.done = false;
    this.events = [];
    this.next = 0;
    this.over = null; // tape time at which the race was over
    const S = reel.session;
    this.cars = S.cars.map((c, index) => ({
      index,
      carId: c.carId,
      name: c.name,
      driver: c.driver,
      isPlayer: c.isPlayer,
      champion: !!c.persona?.champion,
      half: c.spec.half,
      tall: c.spec.tall || 1.3,
    }));
    this.paths = new Paths(reel.track, this.cars);
    this.storm = reel.systems.find(s => 'front' in s && 'gap' in s) || null;
    this.fires = reel.systems.find(s => Array.isArray(s.fires))?.fires || [];
    this.dash = reel.systems.find(s => 'lives' in s) || null;
    this.last = S.players.map(p => ({ geysers: p.stats.geysers, dodges: p.stats.dodges, spin: 0 }));
    this.used = this.fires.map(f => f.used);
    this.lives = this.dash?.lives ?? 0;
    this.listen();
  }

  note(name, car, more) {
    this.events.push({ t: this.reel.time, name, car, ...more });
  }

  listen() {
    const { reel } = this,
      S = reel.session,
      who = c => S.cars.indexOf(c);
    for (const name in DEEDS)
      reel.on(name, e => {
        if (e.car && (e.car.isPlayer || ANYBODY.has(name))) this.note(name, who(e.car), DEEDS[name](e));
      });
    reel.on('race:go', () => {
      this.go = reel.time;
    });
    // the places are being worked out at that instant: the old order still says who was there before
    reel.on('race:place', e => this.note('race:place', who(e.car), { from: e.from, to: e.to, other: who(S.order[e.to - 1]) }));
    reel.on('car:nearmiss', e => this.note('car:nearmiss', who(e.car), { other: who(e.other), traffic: S.traffic.indexOf(e.other) }));
    reel.on('car:bump', e => {
      for (const [car, other] of [
        [e.a, e.b],
        [e.b, e.a],
      ]) {
        if (car?.isPlayer) this.note('car:bump', who(car), { other: who(other), force: e.force, traffic: !!e.traffic, vehicle: other.kind || null });
      }
    });
    reel.on('hazard:strike', e => {
      const p = this.nearest(e.pos);
      if (p.pos.distanceTo(e.pos) < 90) this.note('hazard:strike', who(p), { kind: e.kind, x: e.pos.x, y: e.pos.y, z: e.pos.z });
    });
    reel.on('race:end', e => {
      this.over = reel.time;
      this.failed = !!e.failed;
    });
  }
  nearest(pos) {
    let best = null,
      near = 1e9;
    for (const p of this.reel.session.players) {
      const d = p.pos.distanceToSquared(pos);
      if (d < near) {
        near = d;
        best = p;
      }
    }
    return best;
  }

  /** What the rules do to a player without announcing it. */
  watch() {
    const S = this.reel.session;
    S.players.forEach((p, i) => {
      const was = this.last[i],
        car = S.cars.indexOf(p);
      if (p.stats.geysers > was.geysers) this.note('geyser', car);
      if (p.stats.dodges > was.dodges) this.note('dodge', car);
      if (p.spinT > 0 && was.spin <= 0) this.note('spin', car);
      was.geysers = p.stats.geysers;
      was.dodges = p.stats.dodges;
      was.spin = p.spinT;
    });
    this.fires.forEach((f, i) => {
      if (f.used > this.used[i]) this.note('fire', S.cars.indexOf(S.player));
      this.used[i] = f.used;
    });
    if (this.dash && this.dash.lives < this.lives) this.note('life', S.cars.indexOf(S.player), { left: this.dash.lives });
    this.lives = this.dash?.lives ?? 0;
  }

  /** Go on for at most so many milliseconds. True when the whole race has been seen. */
  work(ms) {
    const { reel } = this,
      end = performance.now() + ms;
    while (!this.done) {
      for (let i = 0; i < 12 && !this.done; i++) this.tick();
      if (performance.now() >= end) break;
    }
    return this.done;
  }
  tick() {
    const { reel } = this;
    reel.step();
    if (reel.phase === 'grid') return; // nobody has turned a wheel yet
    this.watch();
    this.next ||= reel.time;
    if (reel.time >= this.next) {
      this.paths.add(reel.time, reel.session, this.storm);
      this.next += STEP;
    }
    if (reel.free && this.over === null) this.over = reel.time; // the tape stops in the middle of a race
    if (this.over !== null && reel.time > this.over + TAIL) this.done = true;
  }

  get report() {
    const { reel } = this,
      S = reel.session;
    return {
      track: reel.track,
      def: reel.world.def,
      v: reel.world.v,
      cfg: reel.cfg,
      kind: reel.cfg.kind || 'race',
      laps: S.laps,
      cars: this.cars,
      players: S.players.map(p => S.cars.indexOf(p)),
      go: this.go ?? this.paths.from,
      over: this.over,
      failed: !!reel.extra.failed,
      reason: reel.extra.reason || null,
      extra: { ...reel.extra },
      events: this.events,
      paths: this.paths,
      results: (S.results || []).map(r => ({
        car: S.cars.indexOf(r.car),
        name: r.name,
        place: r.place,
        time: r.time,
        best: r.best,
        out: r.out,
        you: r.you,
      })),
    };
  }
}
