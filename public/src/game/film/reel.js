// A reel: the race driven again from its tape, one tick at a time.
// To the rules that live on top of a race (game/systems) it looks like a Race, but it has no display, no comments and nobody at the wheel,
// and until it is put on screen nobody can hear or see it. So two of them can run at once: one is watched while the other hurries ahead.
import * as THREE from 'three';
import { bus } from '../../core/bus.js';
import { Session, DT } from '../../race/session.js';
import { Driver } from '../../race/ai.js';
import { makeSystems } from '../systems/index.js';

const NOTHING_PRESSED = [];
/** What a hidden reel draws on. */
const NO_STAGE = { setAtmosphere() {}, setReflection() {}, focus: new THREE.Vector3(), views: [] };
const nothing = () => {};

export class Reel {
  /** tape: a Tape that knows its configuration (tape.cfg). world: a loaded world, or for the tests just { def, track, line, v }. */
  constructor({ world, tape, cfg = tape.cfg, settings = {} }) {
    this.track = world.track;
    this.group = new THREE.Group(); // whatever the rules draw; joins the scene while this reel is on screen
    this.world = { ...world, v: world.v || {}, group: this.group };
    this.tape = tape;
    this.cfg = cfg;
    this.settings = settings;
    this.app = { stage: NO_STAGE, fx: null, audio: null, input: null, save: null, ui: null };
    this.ears = new Map();
    this.tell = null; // (name, event) => {}: hears everything this reel announces
    this.phase = 'grid';
    this.extra = {};
    this.huds = [];
    this.systems = [];
    this.time = 0; // seconds of tape played
    this.left = 0; // ticks still to do in the recorded frame
    this.first = false;
    this.free = false; // past the end of the recorded race: the cars just roll on
  }

  async load() {
    this.quietly(() => {
      this.session = new Session(this.world, this.cfg);
    });
    const { players } = this.session;
    this.cams = players.map(() => ({ hit: nothing }));
    this.views = players.map(() => ({ fx: {} }));
    this.fxs = players.map(() => ({ hit: 0, flash: 0, sun: 0 }));
    this.live = [];
    if (this.cfg.trick === 'shadow') this.session.keepDriving = true;
    this.systems = await makeSystems(this);
    this.quietly(() => {
      for (const s of this.systems) this.session.add(s);
      bus.on('race:end', e => this.ended(e));
      bus.on('*', (name, e) => this.tell?.(name, e));
    });
    this.head = this.tape.head();
    return this;
  }

  /** Run fn so that only this reel hears what is announced meanwhile. */
  quietly(fn) {
    return bus.within(this.ears, fn);
  }
  /** Listen to this reel alone. */
  on(name, fn) {
    this.quietly(() => bus.on(name, fn));
  }

  // ── what the rules expect of a race ────────────────────────────────────────
  mine(car) {
    return this.session.players.indexOf(car);
  }
  note() {
    return false;
  }
  freeze() {}
  slowmo() {}
  fail(reason) {
    if (this.phase !== 'race') return;
    this.extra.failed = true;
    this.extra.reason = reason;
    this.session.end({ failed: true });
  }
  ended(e) {
    if (this.phase === 'after') return;
    if (e.failed) this.extra.failed = true;
    for (const s of this.systems) s.result?.(this.extra);
    this.phase = 'after';
    for (const c of this.session.cars) c.noDraft = true;
  }

  // ── running ────────────────────────────────────────────────────────────────
  /** One tick of the recorded race, exactly as long as it was. Past the end of the tape the cars roll on by themselves. */
  step() {
    if (!this.left) this.frame();
    const pressed = this.first ? this.head.inputs : NOTHING_PRESSED; // buttons are read once per recorded frame
    this.first = false;
    this.left--;
    this.time += this.tick;
    this.quietly(() => this.session.update(this.tick, pressed));
  }
  /** Open the next recorded frame: what happened before it, what was pressed, and how many ticks it had. */
  frame() {
    if (!this.free && this.head.next()) for (const what of this.head.marks) this.mark(what);
    else this.rollOn();
    const secs = this.free ? DT : this.head.dt;
    this.left = Math.max(1, Math.round(secs / DT));
    this.tick = secs / this.left;
    this.first = !this.free;
  }
  mark(what) {
    const S = this.session;
    if (what === 'start') {
      this.phase = 'race';
      this.quietly(() => S.start());
    }
    if (what === 'reset') this.quietly(() => S.player.respawn());
    if (what === 'retire') this.quietly(() => S.finish(S.player));
    if (what === 'auto') for (const p of S.players) this.chauffeur(p, this.cfg.autoSkill || 1, 50);
    if (what === 'free') this.rollOn();
  }
  /** The race is over and nobody is at the wheel any more. */
  rollOn() {
    if (this.free) return;
    this.free = true;
    for (const p of this.session.players) if (!p.auto) this.chauffeur(p, 0.8, 99);
  }
  chauffeur(car, skill, seed) {
    car.auto = true;
    this.session.drivers.push(new Driver(car, this.session.line, { style: 'filler', skill, seed }));
  }

  /** Hurry on towards a moment for at most so many milliseconds. True once it is there. */
  hurry(until, ms) {
    const end = performance.now() + ms;
    while (this.time < until) {
      for (let i = 0; i < 24 && this.time < until; i++) this.step();
      if (performance.now() >= end) break;
    }
    return this.time >= until;
  }

  /** Come on screen: from now on the rules draw, and are heard. show(null) takes the reel off again. */
  show(app, parent) {
    Object.assign(this.app, app ? { stage: app.stage, fx: app.fx, audio: app.audio } : { stage: NO_STAGE, fx: null, audio: null });
    if (parent) parent.add(this.group);
    else this.group.removeFromParent();
  }

  dispose() {
    this.tell = null;
    this.show(null);
    for (const s of this.systems) s.dispose?.();
    if (!this.session) return;
    this.session.systems.length = 0;
    this.session.dispose();
  }
}
