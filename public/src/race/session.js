// One race: cars, start, laps, places, contact, pickups, and the rules of each kind of event.
import { bus } from '../core/bus.js';
import { CarSim } from '../car/physics.js';
import { tuned } from '../car/specs.js';
import { Driver } from './ai.js';
import { clamp, lerp, sat, rng, smooth } from '../core/math.js';

export const DT = 1 / 120;
/** skill: added to what the event asks of its rivals. elastic: how much they wait for you and chase you. tune: parts in every rival's car (0..3).
 *  chase: how hard those behind you push (none of it is left after four losses). keen: how well the champions use their boost. floor: on the fierce setting even the first race of the story is driven by people who mean it. */
export const DIFFICULTY = {
  pole: { skill: -0.16, elastic: 1.6, chase: 0.3, assist: 0.85, tune: -3, label: 'Pole pole', gloss: 'Gentle, with steering help' },
  haraka: { skill: 0, elastic: 1, assist: 0, label: 'Haraka', gloss: 'Quick' },
  moto: { skill: 0.07, elastic: 0.55, keen: 1, assist: 0, tune: 2, floor: 0.93, label: 'Moto sana', gloss: 'Fierce' },
};

/** kinds that do not end after a number of laps */
const OPEN = new Set(['elimination', 'dash', 'stroll']);

export class Session {
  /** cfg: { kind, laps, players: [{carId, up, name}], rivals: [{carId, style, name, driver}], skill, difficulty, elastic, traffic, every, seed, solo } */
  constructor(world, cfg) {
    this.world = world;
    this.track = world.track;
    this.line = world.line;
    this.cfg = cfg;
    this.kind = cfg.kind || 'race';
    this.laps = cfg.laps || 3;
    this.time = 0;
    this.clock = 0;
    this.state = 'grid';
    this.running = false;
    this.acc = 0;
    this.cars = [];
    this.drivers = [];
    this.finished = [];
    this.order = [];
    this.obstacles = [];
    this.traffic = [];
    this.systems = [];
    this.lastLap = false;
    this.r = rng(cfg.seed || 7);
    const D = DIFFICULTY[cfg.difficulty] || DIFFICULTY.haraka;
    this.elastic = cfg.elastic ?? D.elastic * (1 + 0.12 * (cfg.ease || 0));
    this.chase = (D.chase ?? 1) * Math.max(0, 1 - 0.25 * (cfg.ease || 0));
    this.D = D;
    const rivals = cfg.rivals || [],
      total = cfg.players.length + rivals.length;
    let idx = 0;
    const add = (spec, o) => {
      const c = new CarSim(this.track, spec, { ...o, index: idx++ });
      c.stats = { hits: 0, near: 0, coins: 0, air: 0, draft: 0, lead: 0, drifts: [0, 0, 0, 0], sunbirds: 0, minWarm: 1, dodges: 0, geysers: 0 };
      c.nearSet = new Map();
      this.cars.push(c);
      return c;
    };
    const lead = rivals.find(q => q.champion);
    rivals.forEach((q, i) => {
      const up = q === lead ? 3 : clamp((q.up || 0) + (D.tune || 0), 0, 3),
        c = add(tuned(q.carId, { engine: up, grip: up, boost: q === lead ? 3 : 0 }), { driver: q.driver || q.style, name: q.name, isPlayer: false });
      c.paint = q.paint;
      c.paint2 = q.paint2;
      c.number = q.number;
      c.persona = q;
    });
    this.players = cfg.players.map(p => {
      const c = add(tuned(p.carId, p.up), { driver: 'you', name: p.name, isPlayer: true, assist: p.assist ?? D.assist });
      c.paint = p.paint;
      c.paint2 = p.paint2;
      c.number = p.number;
      return c;
    });
    this.player = this.players[0];
    this.rival = this.cars.find(c => c.persona?.champion) || null; // the one who races you, not only the road: see Driver.company
    this.cars.forEach((c, i) => {
      if (!c.isPlayer)
        this.drivers.push(
          new Driver(c, this.line, {
            style: c.persona.style,
            skill: Math.max(cfg.skill ?? 0.95, (D.floor ? (cfg.floor ?? D.floor) : 0) - 0.05 * (cfg.ease || 0)) + D.skill - i * 0.006,
            seed: i + 3 + (cfg.seed || 0),
            mimic: c.persona.mimic,
          }),
        );
    });
    // the rival's car is the best of its kind; how well it is driven at the end is what the event says (edge, gives)
    const R = this.drivers.find(d => d.sim === this.rival),
      E = cfg.event;
    if (R) {
      R.best = R.pace;
      if (E) R.pace = clamp(R.pace + (E.edge?.[cfg.difficulty] || 0) - (E.gives || 0) * (cfg.ease || 0), 0.6, 1.03);
    }
    // grid: two columns behind the line, players at the back unless told otherwise
    const slots = this.cars.map((c, i) => i);
    this.cars.forEach((c, i) => {
      const row = slots[i];
      c.put(-(9 + row * 6.5), (row % 2 ? 1 : -1) * Math.min(3, this.track.hw[0] * 0.4), 0, -1);
      c.warmth = c.isPlayer ? 0.25 : 0.1 + this.r() * 0.3;
    });
    if (cfg.solo) this.player.put(-9, 0, 0, -1);
    this.coins = this.track.coins.map(c => ({ ...c, t: 0 }));
    this.nitros = this.track.nitros.map(c => ({ ...c, t: 0 }));
    this.eggs = this.track.eggs.map(c => ({ ...c, t: cfg.kind === 'trial' ? 1e9 : 12 }));
    this.subs = [
      bus.on('car:drift-end', e => {
        if (e.tier && e.car.stats) e.car.stats.drifts[e.tier]++;
      }),
      bus.on('car:wall', e => {
        if (e.force > 3 && e.car.stats) this.knock(e.car);
      }),
      bus.on('car:sunbird', e => {
        if (e.on && e.car.stats) e.car.stats.sunbirds++;
      }),
    ];
    this.rank();
  }
  dispose() {
    for (const f of this.subs) f();
    this.systems.forEach(s => s.dispose?.());
  }
  add(sys) {
    this.systems.push(sys);
    sys.init?.(this);
    return sys;
  }
  get you() {
    return this.player;
  }
  /** lights: 3, 2, 1, go. Players may hold the gas early for a better or worse launch; a light foot on it, as automatic gas has, is a good start and no more. */
  start() {
    this.state = 'count';
    this.count = 3.6;
    this.lit = 4;
    this.gasAt = this.players.map(() => null);
  }
  update(dt, inputs = []) {
    this.players.forEach((p, i) => {
      if (inputs[i] && !p.auto && (!p.finished || this.keepDriving)) Object.assign(p.input, inputs[i]);
    });
    const n = Math.max(1, Math.round(dt / DT)),
      h = dt / n;
    for (let i = 0; i < n; i++) this.tick(h);
  } // whole steps per frame, so motion is exactly as smooth as the display
  tick(dt) {
    this.clock += dt;
    if (this.state === 'count') {
      const c0 = this.count;
      this.count -= dt;
      const n = Math.ceil(this.count);
      if (n < this.lit && n >= 1 && n <= 3) {
        this.lit = n;
        bus.emit('race:light', { n });
      }
      this.players.forEach((p, i) => {
        if (p.input.gas > 0.5) {
          if (this.gasAt[i] === null) this.gasAt[i] = this.count;
        } else this.gasAt[i] = null;
        p.rpm = lerp(p.rpm, p.input.gas > 0.5 ? 0.8 : 0.12, 0.08);
      });
      if (this.count <= 0) {
        this.go();
        return;
      }
      for (const c of this.cars) {
        c.frozen = true;
        c.step(dt);
      }
      return;
    }
    if (this.state === 'grid') {
      for (const c of this.cars) {
        c.frozen = true;
        c.step(dt);
      }
      return;
    }
    this.time += dt;
    this.running = this.state === 'race';
    for (const d of this.drivers) if (!d.sim.out) d.update(dt, this);
    this.drafts();
    for (const c of this.cars) {
      if (c.out) {
        if (c.retire > 0) this.goHome(c, dt);
        continue;
      }
      c.crossed = 0;
      c.step(dt);
      if (c.crossed) this.cross(c);
      if (!c.grounded && !c.falling) c.stats.air += dt;
      if (c.draft > 0.5) c.stats.draft += dt;
      if (c.place === 1) c.stats.lead += dt;
      if (this.running) c.stats.minWarm = Math.min(c.stats.minWarm, c.warmth);
    }
    this.contact();
    this.pick(dt);
    for (const s of this.systems) s.update?.(dt, this);
    this.rankT = (this.rankT || 0) - dt;
    if (this.rankT <= 0) {
      this.rankT = 0.1;
      this.rank();
    }
  }
  /** out of the race: pull over and roll to a stop, then disappear. Your own car stays in the picture */
  goHome(c, dt) {
    c.retire -= dt;
    c.ghosted = c.isPlayer ? 0 : 1;
    Object.assign(c.input, {
      gas: 0,
      drift: false,
      boost: false,
      brake: c.v > 6 ? 0.35 : c.v > 0.5 ? 1 : 0,
      steer: clamp((c.f.hw - 1 - c.d) * 0.12 - c.phi * 2, -1, 1),
    });
    c.step(dt);
    if (c.retire <= 0) c.isPlayer ? (c.retire = dt) : (c.hidden = true);
  }
  go() {
    this.state = 'race';
    this.running = true;
    bus.emit('race:go', {});
    for (const c of this.cars) c.frozen = false;
    this.players.forEach((p, i) => {
      const g = this.gasAt[i];
      const grade = g === null ? (p.input.gas > 0.1 ? 'good' : 'late') : g < 0.28 ? 'perfect' : g < 0.75 ? 'good' : g > 2.2 ? 'spin' : 'good';
      if (grade === 'perfect') {
        p.v = 14;
        p.giveKick(2);
      } else if (grade === 'good') {
        p.v = 6;
      } else if (grade === 'spin') {
        p.slowT = 0.9;
        p.slowK = 0.25;
      }
      bus.emit('race:start-grade', { car: p, grade });
    });
    for (const d of this.drivers) d.sim.v = 4 + this.r() * 5;
  }
  cross(c) {
    if (c.crossed < 0) return;
    if (c.lap === 0) {
      c.lapStart = this.time;
      bus.emit('race:away', { car: c });
      return;
    }
    if (c.lap < 1 || c.lap <= (c.maxLap || 0)) return;
    c.maxLap = c.lap;
    const t = this.time - (c.lapStart || 0);
    c.lapStart = this.time;
    c.lapTimes.push(t);
    const best = t <= Math.min(...c.lapTimes);
    bus.emit('race:lap', { car: c, lap: c.lap, time: t, best });
    if (OPEN.has(this.kind)) return;
    if (c.lap >= this.laps) this.finish(c);
    else if (c === this.player && c.lap === this.laps - 1 && this.laps > 1) {
      this.lastLap = true;
      bus.emit('race:final-lap', {});
    }
  }
  /** over the line for good. The sheet is what counted: a wall touched while rolling on takes nothing away */
  finish(c, extra = {}) {
    if (c.finished) return;
    c.finished = true;
    c.finishTime = this.time;
    this.finished.push(c);
    c.place = this.finished.length;
    c.sheet = { ...c.stats, drifts: c.stats.drifts.slice() };
    Object.assign(c, extra);
    bus.emit('race:finish', { car: c, place: c.place, time: c.finishTime });
    if (c.isPlayer) {
      c.input = { steer: 0, gas: 0, brake: 0, drift: false, boost: false };
      if (!this.keepDriving || c.place > 1) {
        const d = new Driver(c, this.line, { style: 'filler', skill: 0.8, seed: 99 });
        d.elastic = 0.7;
        this.drivers.push(d);
        c.auto = true;
      }
    }
    if (this.players.every(p => p.finished || p.out)) this.end();
  }
  end(extra = {}) {
    if (this.state === 'done') return;
    this.state = 'done';
    this.running = false;
    this.rank();
    const res = this.cars.slice().sort((a, b) => (a.finished ? a.finishTime : 1e6 - a.progress) - (b.finished ? b.finishTime : 1e6 - b.progress));
    this.results = res.map((c, i) => ({
      car: c,
      name: c.name,
      driver: c.driver,
      carId: c.carId,
      place: i + 1,
      time: c.finished ? c.finishTime : null,
      best: c.lapTimes.length ? Math.min(...c.lapTimes) : null,
      out: !!c.out,
      you: c.isPlayer,
    }));
    bus.emit('race:end', { results: this.results, ...extra });
  }
  rank() {
    const o = this.cars
      .filter(c => !c.out)
      .sort((a, b) => b.finished - a.finished || (a.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
    o.forEach((c, i) => {
      const was = c.place;
      if (!c.finished) c.place = i + 1;
      if (was !== c.place && was && this.running && c.isPlayer && this.time > 3) bus.emit('race:place', { car: c, from: was, to: c.place });
    });
    this.order = o;
  }
  drafts() {
    for (const c of this.cars) {
      let best = 0;
      if (c.grounded && c.v > 30)
        for (const o of this.cars) {
          if (o === c || o.out || o.noDraft) continue;
          const g = this.track.gap(c.s, o.s);
          if (g < 3.5 || g > 30) continue;
          const side = Math.abs(o.d - c.d);
          if (side > 1.9) continue;
          best = Math.max(best, (1 - (side / 1.9) * 0.6) * smooth(30, 16, g));
        }
      if (best > 0.4 && !c.inDraft) {
        c.inDraft = true;
        bus.emit('car:draft', { car: c, on: true });
      } else if (best < 0.1 && c.inDraft) {
        c.inDraft = false;
        bus.emit('car:draft', { car: c, on: false });
      }
      c.draftT = best;
    }
  }
  contact() {
    const C = this.cars,
      tr = this.track;
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) this.hit(C[i], C[j]);
    for (const o of this.traffic) for (const c of C) this.hit(c, o, true);
    for (const o of this.obstacles)
      for (const c of C) {
        if (o.gone || c.out || c.y > (o.h || 1.5)) continue;
        const g = tr.gap(c.s, o.s),
          dd = o.d - c.d,
          r = (o.r || 0.6) + 1.05;
        if (Math.abs(g) > r + 1.4 || Math.abs(dd) > r) continue;
        const l = Math.hypot(g * 0.7, dd) || 1;
        if (l < r) {
          if (o.onHit) {
            o.onHit(c);
            continue;
          }
          const p = r - l;
          c.d -= (dd / l) * p;
          c.v *= c.sunT > 0 ? 1 : 0.72;
          c.phi -= Math.sign(dd || 1) * 0.12;
          bus.emit('car:wall', { car: c, force: 6, side: Math.sign(dd) || 1 });
        }
      }
  }
  hit(a, b, isTraffic = false) {
    if (a.out || b.out || a.falling || b.falling || a.ghosted > 0 || b.ghosted > 0) return;
    const tr = this.track,
      g = tr.gap(a.s, b.s);
    if (Math.abs(g) > 8) return;
    const dd = b.d - a.d;
    if (Math.abs(dd) > 4 || Math.abs((a.y || 0) - (b.y || 0)) > 1.5) return;
    const ha = a.spec.half,
      hb = b.half || b.spec.half;
    let best = 0,
      nx = 0,
      nz = 0;
    const ca = Math.cos(a.psi),
      sa = Math.sin(a.psi),
      cb = Math.cos(b.psi || 0),
      sb = Math.sin(b.psi || 0),
      oa = ha[1] - ha[0],
      ob = hb[1] - hb[0],
      R = ha[0] + hb[0];
    for (const p of [-1, 0, 1])
      for (const q of [-1, 0, 1]) {
        const x = dd + sb * ob * q - sa * oa * p,
          z = g + cb * ob * q - ca * oa * p,
          l = Math.hypot(x, z),
          pen = R - l;
        if (pen > best) {
          best = pen;
          nx = x / (l || 1);
          nz = z / (l || 1);
        }
      }
    if (best <= 0) {
      if (a.isPlayer || b.isPlayer) this.near(a, b, g, dd, R);
      return;
    }
    const ma = a.spec.mass * (a.sunT > 0 ? 8 : 1),
      mb = (b.spec ? b.spec.mass : b.mass || 1.4) * (b.sunT > 0 ? 8 : 1),
      t = mb / (ma + mb);
    a.d -= nx * best * t;
    this.shove(a, -nz * best * t);
    b.d += nx * best * (1 - t);
    if (!isTraffic) this.shove(b, nz * best * (1 - t));
    a.hitT = b.hitT = this.time;
    const bv = b.v,
      bp = b.phi || 0;
    const ax = a.v * Math.sin(a.phi),
      az = a.v * Math.cos(a.phi),
      bx = bv * Math.sin(bp),
      bz = bv * Math.cos(bp),
      rel = (ax - bx) * nx + (az - bz) * nz;
    if (rel <= 0) return;
    const J = rel * 1.32;
    const set = (c, x, z, m) => {
      const vz = z,
        vx = x,
        sg = vz >= 0 ? 1 : -1;
      if (c.phi === undefined) {
        c.v = Math.max(0, vz);
        c.push = (c.push || 0) + vx;
        return;
      }
      c.v = sg * Math.hypot(vx, vz);
      c.phi = Math.atan2(vx * sg, vz * sg);
    };
    set(a, ax - nx * J * t, az - nz * J * t);
    set(b, bx + nx * J * (1 - t), bz + nz * J * (1 - t));
    if (rel > 2 && !(a.bumpWith === b && this.time - a.bumpAt < 0.3)) {
      a.bumpWith = b;
      a.bumpAt = this.time;
      if (a.sunT > 0 && b.spinOut) b.spinOut(1.1, 0.8);
      if (b.sunT > 0) a.spinOut(1.1, 0.8);
      if (rel > 5) {
        if (a.stats) this.knock(a);
        if (b.stats) this.knock(b);
      }
      a.sp?.roll.kick(-nx * Math.min(rel, 10) * 0.06);
      b.sp?.roll.kick(nx * Math.min(rel, 10) * 0.06);
      bus.emit('car:bump', { a, b, force: rel, traffic: isTraffic, side: Math.abs(nx) });
      if (isTraffic) {
        b.hit?.(a, rel);
        if (a.sunT <= 0 && rel > 14) a.warm(-0.08);
      }
    }
  }
  /** one crash is one hit, however many times the cars and the wall touch while it lasts */
  knock(c) {
    if (this.clock - (c.knockAt ?? -9) > 1) c.stats.hits++;
    c.knockAt = this.clock;
  }
  /** contact moves a car along the road as well, and over the line is over the line, pushed or driven */
  shove(c, ds) {
    const L = this.track.length,
      s = c.s + ds;
    c.s = this.track.wrap(s);
    c.crossed = s >= L ? 1 : s < 0 ? -1 : 0;
    if (c.crossed) {
      c.lap += c.crossed;
      this.cross(c);
    }
  }
  /** passing very close at speed warms the egg */
  near(a, b, g, dd, R) {
    const me = a.isPlayer ? a : b,
      o = me === a ? b : a;
    if (Math.abs(g) > 3.2 || Math.abs(dd) > R + 1.0 || me.v < 32 || Math.abs(me.v - o.v) < 7 || this.time - (o.hitT || -9) < 0.8) return;
    const last = me.nearSet.get(o) ?? -9;
    if (this.time - last < 2.5) return;
    me.nearSet.set(o, this.time);
    me.stats.near++;
    me.warm(0.075);
    bus.emit('car:nearmiss', { car: me, other: o });
  }
  pick(dt) {
    const tr = this.track,
      grab = (list, r, fn, back) => {
        for (const c of list) {
          if (c.t > 0) {
            c.t -= dt;
            continue;
          }
          for (const k of this.cars) {
            if (k.out || (!k.isPlayer && list === this.coins)) continue;
            const g = tr.gap(k.s, c.s);
            if (g > 2.6 || g < -2.6) continue;
            if (Math.abs(c.d - k.d) < r && Math.abs((c.h || 0) - k.y) < 2.4) {
              c.t = back;
              fn(k, c);
              break;
            }
          }
        }
      };
    grab(
      this.coins,
      1.9,
      (k, c) => {
        k.stats.coins++;
        k.warm(0.012);
        bus.emit('car:pickup', { car: k, kind: 'coin', s: c.s, d: c.d });
      },
      this.kind === 'dash' ? 6 : this.kind === 'stroll' ? 25 : 1e9,
    );
    grab(
      this.nitros,
      2,
      (k, c) => {
        k.warm(0.34);
        bus.emit('car:pickup', { car: k, kind: 'nitro', s: c.s, d: c.d });
      },
      14,
    );
    grab(
      this.eggs,
      2,
      (k, c) => {
        if (k.sunT > 0) k.sunT = k.sunLen;
        else {
          k.warmth = 1;
          k.boostHeld = false; /* a button that is down already will do */
        }
        bus.emit('car:pickup', { car: k, kind: 'egg', s: c.s, d: c.d });
      },
      45,
    );
    for (const p of tr.pads)
      for (const k of this.cars) {
        const g = tr.gap(p.s, k.s);
        if (g > 0 && g < p.len && Math.abs(k.d - p.d) < p.w / 2 + 0.6 && k.grounded && !(k.padT > this.time)) {
          k.padT = this.time + 1;
          k.giveKick(2, false);
        }
      }
  }
}
