// Drives a whole event in Node the way the game does it: with the rules of the event, frames of uneven length, and a tape running.
// It stands in for game/race.js, which needs a screen. The film's tests drive a race here and then ask the film to repeat it.
import * as THREE from 'three';
import { bus } from '../../public/src/core/bus.js';
import { rng } from '../../public/src/core/math.js';
import { Track } from '../../public/src/track/track.js';
import { Session } from '../../public/src/race/session.js';
import { Driver } from '../../public/src/race/ai.js';
import { makeSystems } from '../../public/src/game/systems/index.js';
import { eventConfig } from '../../public/src/game/goals.js';
import { eventById } from '../../public/src/story/campaign.js';
import { Tape } from '../../public/src/game/tape.js';
import Traffic from '../../public/src/game/systems/traffic.js';
import { world } from './drive.mjs';

Traffic.prototype.dress = async function () {
  this.sets = {};
}; // no pictures here

/** A save file that has seen everything and changed nothing. */
export const SAVE = {
  data: { car: 'farasi', difficulty: 'haraka', events: {}, dash: { best: 0 } },
  driver: 'Test',
  car: () => ({ up: { engine: 1, grip: 1, boost: 1 }, paint: '#FF5B3A', paint2: '#FFFDF6', number: 7 }),
  ghost: { get: () => null },
};
export const eventCfg = (id, more = {}) => ({ ...eventConfig(eventById(id), SAVE, 'farasi'), ...more });

/** The world as the game hands it over, without anything to look at. */
export async function place(cfg) {
  const w = await world(cfg.world),
    names = Object.keys(w.def.variants);
  return { ...w, v: w.def.variants[cfg.variant] || w.def.variants[names[0]] };
}

const STAGE = { setAtmosphere() {}, setReflection() {}, focus: new THREE.Vector3(), views: [] };
/** What the rules expect of a race. drawn: also draw them, at whatever moments the frames come. */
class Live {
  constructor(w, cfg, tape) {
    Object.assign(this, {
      cfg,
      track: w.track,
      world: { ...w, group: new THREE.Group() },
      tape,
      phase: 'race',
      extra: {},
      huds: [],
      settings: {},
      live: [],
    });
    this.app = { stage: STAGE, fx: null, audio: null, input: null, save: null, ui: null };
  }
  async load() {
    const S = (this.session = new Session(this.world, this.cfg));
    this.cams = S.players.map(() => ({ hit() {} }));
    this.views = S.players.map(() => ({ fx: {} }));
    this.fxs = S.players.map(() => ({ hit: 0, flash: 0, sun: 0 }));
    if (this.cfg.trick === 'shadow') S.keepDriving = true;
    this.systems = await makeSystems(this);
    for (const s of this.systems) S.add(s);
    this.off = bus.on('race:end', e => this.ended(e));
    return this;
  }
  mine(c) {
    return this.session.players.indexOf(c);
  }
  radio() {
    return false;
  }
  freeze(t) {
    this.stop = t;
  }
  slowmo(k, t) {
    this.slow = { k, t };
  }
  fail(reason) {
    if (this.phase !== 'race') return;
    Object.assign(this.extra, { failed: true, reason });
    this.session.end({ failed: true });
  }
  ended(e) {
    if (this.phase === 'after') return;
    if (e.failed) this.extra.failed = true;
    for (const s of this.systems) s.result?.(this.extra);
    this.phase = 'after';
    for (const c of this.session.cars) c.noDraft = true;
  }
  dispose() {
    this.off();
    for (const s of this.systems) s.dispose?.();
    this.session.systems.length = 0;
    this.session.dispose();
  }
}

/** Somebody with quick, careless hands: drives well enough to win something and badly enough to hit things. */
export function hands(seed, { drift = 0.7, boost = 0.4, wild = 0.7 } = {}) {
  const r = rng(seed),
    f = Track.frame(),
    o = { steer: 0, gas: 1, brake: 0, drift: false, boost: false };
  let wait = 0;
  return car => {
    if ((wait -= 1) <= 0) {
      wait = 3 + Math.floor(r() * 14);
      const g = car.track.at(car.s + 8 + car.v * 0.5, f);
      o.steer = Math.max(-1, Math.min(1, g.kh * 60 - (car.d / g.hw) * 0.8 - car.phi * 2 + (r() - 0.5) * wild));
      o.gas = 1;
      o.brake = r() < 0.03 ? 1 : 0;
      o.drift = Math.abs(g.kh) > 0.006 && r() < drift;
      o.boost = car.warmth > 0.3 && r() < boost;
    }
    return o;
  };
}

/**
 * Drive an event to its end and a little further. auto: the computer drives, otherwise careless hands do.
 * Returns { live, tape, cfg, world }: the session as it was left, and the tape to repeat it from.
 */
export async function drive(cfg, { auto = false, seed = 3, limit = 260, after = 4, marks = {}, wild } = {}) {
  const w = await place(cfg),
    tape = new Tape(cfg.players.length, cfg),
    live = await new Live(w, cfg, tape).load(),
    S = live.session,
    r = rng(seed * 7 + 1);
  const wheel = S.players.map((_, i) => hands(seed + i, { wild }));
  if (auto) {
    tape.mark('auto');
    for (const p of S.players) {
      p.auto = true;
      S.drivers.push(new Driver(p, w.line, { style: 'filler', skill: cfg.autoSkill || 1, seed: 50 }));
    }
  }
  let t = 0,
    tail = 0,
    slow = 1;
  const wait = 40;
  for (let i = 0; t < limit && tail < after; i++) {
    if (i === wait) {
      tape.mark('start');
      S.start();
    }
    if (marks[i] === 'reset') {
      tape.mark('reset');
      S.player.respawn();
    }
    if (marks[i] === 'retire') {
      tape.mark('retire');
      S.finish(S.player);
    }
    if (live.stop) {
      slow = 0.08;
      live.stop = 0;
    } else if (live.slow?.t > 0) {
      slow = live.slow.k;
      live.slow.t -= 1 / 60;
    } else slow = 1;
    const dt = (r() < 0.9 ? 1 / 60 : 1 / 60 + r() * 0.03) * slow,
      over = live.phase === 'after' && !S.keepDriving;
    const press = S.players.map((p, k) => (over ? { steer: 0, gas: 0, brake: 0, drift: false, boost: false } : { ...wheel[k](p) }));
    tape.write(dt, press);
    S.update(dt, press);
    if (r() < 0.7) for (const s of live.systems) s.frame?.(dt * (0.5 + r()), live); // drawn now and then, never in step
    t += dt;
    if (live.phase === 'after') tail += dt;
  }
  return { live, tape, cfg, world: w };
}
