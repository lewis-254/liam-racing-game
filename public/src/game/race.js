// One race on screen, from the first flyover to the flag. Owns the session, the cars you see, cameras, display and radio.
import * as THREE from 'three';
import { bus } from '../core/bus.js';
import { G } from '../render/shared.js';
import { RearView } from '../render/rearview.js';
import { quality } from '../core/quality.js';
import { Session } from '../race/session.js';
import { Driver } from '../race/ai.js';
import { Track } from '../track/track.js';
import { ChaseCam, ShotCam, TvCam, VIEWS } from './camera.js';
import { CarView } from './carview.js';
import { Pickups } from './pickups.js';
import { Director } from './director.js';
import { Recorder, GhostSim, timeAt, fits } from './recorder.js';
import { Tape } from './tape.js';
import { makeSystems } from './systems/index.js';
import { counted, judge, track as goalProgress } from './goals.js';
import { SPECS, tuned } from '../car/specs.js';
import { clamp, damp, lerp, sat, smooth } from '../core/math.js';

const IDLE = { steer: 0, gas: 0, brake: 0, drift: false, boost: false },
  W = new THREE.Vector3(),
  F = Track.frame();
export const DEFAULT_SHOTS = tr => [
  { t: 3.2, from: { at: 0, d: -14, h: 16 }, to: { at: 0.7, d: -9, h: 9 }, look: { at: 1.6, h: 2 }, fov: 48 },
  { t: 3.2, from: { at: tr.nPts * 0.42, d: 12, h: 12 }, to: { at: tr.nPts * 0.45, d: 8, h: 6 }, look: { at: tr.nPts * 0.5, h: 2 }, fov: 50 },
];
const GRID_SHOT = {
  t: 2.6,
  from: { car: 1, f: 7.5, r: 4.2, h: 0.75 },
  to: { car: 1, f: 4.6, r: 3.6, h: 1.05 },
  look: 'car',
  fov: 40,
  ease: 'outCubic',
};

export class Race {
  constructor(app, world, cfg) {
    this.app = app;
    this.world = world;
    this.track = world.track;
    this.cfg = cfg;
    this.phase = 'setup';
    this.time = 0;
    this.slow = 1;
    this.slowTo = 1;
    this.slowT = 0;
    this.stopT = 0;
    this.paused = false;
    this.offs = [];
    this.extra = {};
    this.trainFlags = {};
    TvCam.open = () => app.ui?.room || null;
  }
  async prepare() {
    const { stage, fx, audio, ui, save } = this.app,
      cfg = this.cfg;
    for (const q of cfg.rivals || []) if (q.mimic && !fits(q.mimic, this.track)) q.mimic = null; // a line from a road that has been built anew since
    const S = (this.session = new Session(this.world, cfg));
    this.star = S.player;
    this.split = S.players.length > 1;
    this.settings = save?.data.settings || {};
    const near = quality.tier !== 'low',
      gate = () => new Promise(r => setTimeout(r));
    this.cars = [];
    for (const c of S.cars) {
      this.cars.push(
        new CarView(c, {
          scene: stage.scene,
          fx,
          audio,
          detail: near && (c.isPlayer || c.persona?.champion) ? 'high' : 'low',
          egg: c.isPlayer,
          gold: c.persona?.gold || 0,
          night: this.world.v.lights || 0,
          soil: this.world.soil,
        }),
      );
      await gate();
    }
    this.pickups = new Pickups(S, this.world.group);
    this.systems = await makeSystems(this);
    for (const s of this.systems) S.add(s);
    this.cams = S.players.map(() => new ChaseCam(1));
    this.shot = new ShotCam(1);
    this.tv = new TvCam(1);
    this.views = S.players.map((p, i) => ({
      camera: this.cams[i].cam,
      rect: [0, 0, 1, 1],
      fx: {},
      ready: () => {
        if (i) this.beam(S.players[i]);
        this.thin(i);
      },
      done: () => {
        this.solid();
        if (i) this.beam(S.player);
      },
    }));
    this.fxs = S.players.map(() => ({ hit: 0, flash: 0, sun: 0 }));
    this.layout();
    this.cams.forEach((c, i) => {
      c.shake = this.settings.shake ?? 1;
      c.view = this.settings.view || 'chase';
      c.snap(S.players[i]);
    });
    stage.views = this.views;
    const touch = this.app.input?.last === 'touch';
    this.huds = ui
      ? S.players.map((p, i) => {
          const h = ui.hud(i, { split: this.split, mode: cfg.kind, touch, event: cfg.event });
          h.track?.(this.track.outline());
          return h;
        })
      : [];
    if (!ui) this.track.outline();
    this.states = S.players.map(() => ({
      map: S.cars.map(c => ({ x: 0, y: 0, color: c.isPlayer ? '#FFB21A' : c.persona?.champion ? '#FF6A4D' : '#FFFDF6', you: false })),
    }));
    bus.emit('race:gate', { finish: false }); // the last race may have left the chequered cloth up
    this.director = new Director({
      id: cfg.id,
      hud: this.huds[0],
      audio,
      subtitles: this.settings.subtitles !== false,
      where: at => this.track.sAt(at) / this.track.length,
    });
    this.rec = new Recorder(this.track);
    this.tape = new Tape(S.players.length, cfg);
    if (cfg.trick === 'shadow') {
      this.keep = true;
      S.keepDriving = true;
    }
    if (cfg.kind === 'trial') this.loadGhost();
    if ((this.world.v.lights || 0) > 0.2) this.headlamps();
    this.listen();
    if (cfg.auto) this.autopilot();
    await this.warm();
    this.phase = 'ready';
    return this;
  }
  /** Still behind the cloth: the world was warmed up when it was loaded, but the race has brought cars and coins since, a headlamp (with one more lamp every lit shader is another shader),
   *  and the world builds some of its things when it first moves. All of it is compiled now, and so is the see-through look a car takes after a fall: left to the first picture that
   *  needs them, they stopped it. A warm-up that fails costs nobody the race. */
  async warm() {
    const { stage } = this.app,
      S = this.session,
      all = this.ghostView ? [...this.cars, this.ghostView] : this.cars;
    if (!stage.compile) return;
    try {
      this.world.update?.(0, {
        cameras: this.cams.map(c => (c.cam.updateMatrixWorld(), c.cam)),
        cars: S.cars,
        player: S.player,
        session: S,
        race: this,
      });
      await stage.compile();
      for (const v of all) v.model.setGhost?.(0.5);
      await stage.compile();
    } catch (e) {
      console.warn('[race] warm-up', e);
    }
    for (const v of all) v.model.setGhost?.(0);
  }
  /** Where each player's picture goes. Two players: side by side on a wide screen, stacked on a tall one. The flyover is for both. */
  layout() {
    const w = innerWidth,
      h = innerHeight,
      tall = h > w,
      one = !this.split || this.solo || this.loopShots || this.introDone;
    this.views.forEach((v, i) => {
      v.rect = one ? [0, 0, 1, 1] : tall ? [0, i ? 0 : 0.5, 1, 0.5] : [i ? 0.5 : 0, 0, 0.5, 1];
      v.aspect = (w * v.rect[2]) / (h * v.rect[3]);
    });
    for (const c of [this.shot, this.tv]) {
      c.cam.aspect = w / h;
    }
    this.cams.forEach((c, i) => {
      c.cam.aspect = this.views[i].aspect;
    });
  }
  autopilot() {
    this.tape.mark('auto');
    for (const p of this.session.players) {
      p.auto = true;
      this.session.drivers.push(new Driver(p, this.world.line, { style: 'filler', skill: this.cfg.autoSkill || 1, seed: 50 }));
    }
  }
  headlamps() {
    const l = (this.lamp = new THREE.SpotLight('#ffe6bd', 260 * this.world.v.lights, 85, 0.52, 0.75, 1.15));
    l.castShadow = false;
    this.app.stage.scene.add(l, l.target);
  }
  /** One lamp for everybody: it rides on the first player's car, and on the other's while that half of the screen is drawn. The stage sets matrices once a frame, so here the lamp sees to its own. */
  beam(p) {
    const l = this.lamp;
    if (!l) return;
    l.position.copy(p.pos).addScaledVector(p.fwd, 1.6).addScaledVector(p.up, 0.85);
    l.target.position.copy(p.pos).addScaledVector(p.fwd, 24).addScaledVector(p.up, -0.3);
    l.updateMatrixWorld();
    l.target.updateMatrixWorld();
  }
  /** the lap to chase: one that a friend sent, or your own best */
  loadGhost() {
    const sent = this.cfg.lap,
      rec = sent ? { ...sent.rec, car: sent.car, up: sent.up, paint: sent.paint || undefined } : this.app.save?.ghost.get(`${this.cfg.world}.best`);
    if (!rec?.t?.length || !fits(sent ? { ...rec, length: sent.length } : rec, this.track)) return;
    this.bestLap = rec;
    const sim = (this.ghost = new GhostSim(this.track, tuned(rec.car || 'farasi', rec.up), rec));
    sim.paint = rec.paint;
    this.ghostView = new CarView(sim, { scene: this.app.stage.scene, detail: 'low', ghost: 0.62 });
  }

  // ── what happens when ──────────────────────────────────────────────────────
  /** Sound a player's horn. The crowd and the animals hear it (car:horn), and sometimes a rival close by answers. */
  horn(car) {
    const now = performance.now();
    if (!car || this.paused || now < (this.hornNext || 0) || !['intro', 'race', 'after'].includes(this.phase)) return;
    this.hornNext = now + 420;
    bus.emit('car:horn', { car });
    const near = this.session.cars.filter(c => !c.isPlayer && !c.out && Math.abs(this.track.gap(car.s, c.s)) < 45);
    if (near.length && !this.answer && Math.random() < 0.4)
      this.answer = { t: 0.5 + Math.random() * 0.4, car: near[Math.floor(Math.random() * near.length)] };
  }
  on(name, fn) {
    this.offs.push(bus.on(name, fn));
  }
  mine(c) {
    return this.session.players.indexOf(c);
  }
  listen() {
    const S = this.session,
      D = this.director,
      say = (i, t, kind) => this.huds[i]?.say(t, { kind }),
      rum = (i, a, b, ms) => this.app.input?.rumble(i, a, b, ms);
    this.on('race:light', e => {
      this.lit = e.n;
      this.litAt = this.time;
    });
    this.on('race:go', () => {
      this.lit = 0;
      this.litAt = this.time;
      D.fire('go');
    });
    this.on('race:start-grade', e => {
      const i = this.mine(e.car);
      if (i < 0) return;
      const t = { perfect: 'Perfect start', good: 'Good start', spin: 'Wheelspin' }[e.grade];
      if (t) say(i, t, e.grade === 'spin' ? 'bad' : 'good');
      if (e.grade === 'perfect') D.chatter('perfect', 0.8, 0);
    });
    this.on('car:wall', e => {
      const i = this.mine(e.car);
      if (i < 0) return;
      const k = sat(e.force / 14);
      this.cams[i].hit(0.25 + k * 0.6);
      this.fxs[i].hit = Math.max(this.fxs[i].hit, k);
      rum(i, 0.3 + k * 0.6, 0.4, 120 + k * 120);
      if (k > 0.55) this.freeze(0.05);
      if (e.force > 4 && !this.split) {
        if (!D.count('wall')) D.chatter('wall', 0.4);
      }
    });
    this.on('car:bump', e => {
      for (const c of [e.a, e.b]) {
        const i = this.mine(c);
        if (i < 0) continue;
        const k = sat(e.force / 14);
        this.cams[i].hit(0.15 + k * 0.5);
        this.fxs[i].hit = Math.max(this.fxs[i].hit, k * 0.7);
        rum(i, 0.2 + k * 0.6, 0.3, 110);
      }
    });
    this.on('car:land', e => {
      const i = this.mine(e.car);
      if (i < 0) return;
      this.cams[i].land(e.impact);
      if (e.impact > 4) {
        this.cams[i].hit(sat(e.impact / 22) * 0.5);
        rum(i, sat(e.impact / 16), 0.3, 130);
      }
      if (e.air > 1 && e.clean) say(i, `${e.air.toFixed(1)} s in the air`, 'good');
    });
    this.on('car:jump', e => {
      if (e.car === S.player) this.jumpAt = this.time;
    });
    this.on('car:trick', e => {
      const i = this.mine(e.car);
      if (i >= 0) say(i, e.kind === 'roll' ? 'Barrel roll' : 'Full turn', 'good');
    });
    this.on('car:nearmiss', e => {
      const i = this.mine(e.car);
      if (i < 0) return;
      say(i, 'Close one', 'near');
      rum(i, 0.1, 0.5, 60);
      if (i === 0) D.count('nearmiss');
    });
    this.on('car:sunbird', e => {
      const i = this.mine(e.car);
      if (i < 0 || !e.on) return;
      this.fxs[i].flash = this.settings.reducedFlashes ? 0.15 : 0.7;
      this.cams[i].hit(0.4);
      this.freeze(0.09);
      rum(i, 1, 1, 400);
      if (this.cfg.id !== 'prologue') say(i, 'Sunbird', 'gold');
      D.fire('sunbird') || D.chatter('sunbird', 0.7, 8);
    });
    this.on('car:boost', e => {
      const i = this.mine(e.car);
      if (i >= 0 && e.on) {
        this.cams[i].hit(0.12);
        rum(i, 0.3, 0.5, 120);
      }
    });
    this.on('car:kick', e => {
      const i = this.mine(e.car);
      if (i >= 0) {
        this.cams[i].hit(0.05 * e.tier);
        if (e.tier === 3) D.chatter('flame', 0.25, 24);
      }
    });
    this.on('car:pickup', e => {
      const i = this.mine(e.car);
      if (i >= 0 && e.kind === 'egg') {
        say(i, 'The egg is full', 'gold');
        this.fxs[i].flash = 0.25;
      }
    });
    this.on('car:reset', e => {
      const i = this.mine(e.car);
      if (i < 0) return;
      this.cams[i].first = true;
      if (i === 0) D.chatter('fall', 0.8, 6);
    });
    this.on('race:final-lap', () => {
      if (S.kind === 'trial') return;
      say(0, 'Final lap', 'big');
      D.fire('final');
    });
    this.on('race:away', e => {
      if (e.car === S.player) this.rec?.start();
    });
    this.on('race:lap', e => {
      const i = this.mine(e.car);
      if (i > 0 && e.lap === S.laps - 1) say(i, 'Final lap', 'big');
      if (i !== 0) return;
      D.fire('lap:' + e.lap);
      const best = this.lapDone(e.time, e.car);
      if (S.kind === 'trial') say(0, this.fmt(e.time), best ? 'gold' : 'good');
    });
    this.on('race:place', e => {
      if (e.car !== S.player) return;
      if (e.to === 1) D.fire('lead');
      else if (e.from === 1) D.fire('lost-lead');
      if (e.to === S.order.length && S.order.length > 2) D.fire('last') || D.chatter('last', 0.4, 22);
    });
    this.on('input:horn', e => this.horn(S.players[e.player]));
    this.on('race:out', e => {
      if (!e.car.isPlayer) {
        D.fire('out');
        say(0, `${e.car.name} is out`, 'note');
      }
    });
    this.on('race:finish', e => {
      if (e.car === S.player || (this.split && this.mine(e.car) >= 0)) this.crossed(e.car);
    });
    this.on('race:end', e => this.ended(e));
    this.on('input:camera', () => this.nextView());
    this.on('input:reset', () => {
      if (this.phase === 'race' && S.running) {
        this.tape.mark('reset');
        S.player.respawn();
      }
    });
    this.on('hazard:strike', e => {
      for (let i = 0; i < S.players.length; i++) {
        const d = S.players[i].pos.distanceTo(e.pos);
        this.cams[i].hit(smooth(60, 5, d) * 0.8);
      }
    });
  }
  radio(on) {
    return this.director.fire(on);
  }
  fmt(t) {
    const m = Math.floor(t / 60),
      s = t - m * 60;
    return `${m}:${s.toFixed(2).padStart(5, '0')}`;
  }
  /** A hard hit stops the picture for a moment. Not with two at the wheel: one driver's crash would make the other's race stutter. */
  freeze(t) {
    if (!this.split) this.stopT = Math.max(this.stopT, t);
  }
  slowmo(k, t) {
    this.slowTo = k;
    this.slowT = t;
  }
  nextView() {
    const v = VIEWS[(VIEWS.indexOf(this.cams[0].view) + 1) % VIEWS.length];
    for (const c of this.cams) {
      c.view = v;
      c.first = true;
    }
    if (this.app.save) {
      this.settings.view = v;
      this.app.save.commit();
    }
    this.huds[0]?.say({ chase: 'Chase view', far: 'Far view', bonnet: 'Bonnet view', classic: 'Classic view' }[v], { kind: 'note' });
  }
  /** A lap is over. Keep it if it is worth keeping: as your ghost, as something to send, and as what Kivuli will drive. True if its time belongs in gold. */
  lapDone(time, car) {
    const rec = this.rec.take(time),
      save = this.app.save,
      { world, kind, lap: sent } = this.cfg;
    if (!rec || !save) return;
    const { up, paint2, number } = this.cfg.players[0];
    Object.assign(rec, { car: car.carId, up, paint: car.paint, paint2, number, length: this.track.length });
    let gold = false;
    if (kind === 'trial') {
      if (!this.myLap || time < this.myLap.time) this.myLap = rec;
      const old = this.kept(`${world}.best`),
        before = this.bestTime ?? (sent ? sent.rec.time : old?.time) ?? 1e9;
      gold = time < before;
      this.bestTime = Math.min(before, time);
      if (!old || time < old.time) {
        save.ghost.set(`${world}.best`, rec);
        save.data.trials[world] = { best: time, car: car.carId };
        save.commit();
        this.newBest = time;
        if (!sent) {
          this.bestLap = rec;
          if (this.ghost) this.ghost.rec = rec;
          else this.loadGhost();
        }
      }
      if (sent && time < sent.rec.time && !this.beaten) {
        this.beaten = true;
        gold = false;
        this.huds[0]?.say(`You beat ${sent.name}`, { kind: 'gold' });
      } // one golden line at a time
    }
    const line = `${world}.line`,
      prev = this.kept(line);
    if (!prev || time < prev.time) save.ghost.set(line, { step: rec.step, n: rec.n, time, d: rec.d, v: rec.v, length: rec.length });
    return gold;
  }
  /** A lap from the book, if it was driven on the road as it is now. */
  kept(key) {
    const lap = this.app.save.ghost.get(key);
    return lap && fits(lap, this.track) ? lap : null;
  }
  /** Points so far, where there are points. */
  get score() {
    return this.systems.find(s => s.score > 0)?.score || 0;
  }
  /** Enough laps for today: the car rolls on by itself while the results come up. */
  retire() {
    this.brief = true;
    this.tape.mark('retire');
    this.session.finish(this.session.player);
  }

  /** A slow, endless look at the grid, for dialogue to play over. */
  waitShot() {
    const c = this.session.cars.findIndex(x => x.persona?.champion),
      who = c >= 0 ? this.session.cars[c] : this.session.player,
      you = this.session.player;
    this.shots = [
      { t: 14, who, from: { car: 1, f: 5.6, r: 3.6, h: 0.9 }, to: { car: 1, f: 6.2, r: -2.2, h: 1.3 }, look: 'car', fov: 36 },
      { t: 12, who: you, from: { car: 1, f: 3.4, r: 2.6, h: 1.25 }, to: { car: 1, f: 4.6, r: 1.2, h: 1.1 }, look: 'car', fov: 34 },
      { t: 13, who: you, from: { car: 1, f: -7, r: -3, h: 1.7 }, to: { car: 1, f: -5.5, r: 2.6, h: 1.3 }, look: 'car', fov: 42 },
    ];
    this.loopShots = true;
    this.shotI = 0;
    this.shotT = 0;
    this.phase = 'intro';
    for (const h of this.huds) h.visible?.(false);
    this.views[0].camera = this.shot.cam;
    this.views[0].rect = [0, 0, 1, 1];
    this.shot.cam.aspect = innerWidth / innerHeight;
    this.app.stage.views = [this.views[0]];
  }
  hush(on) {
    this.director.muted = on;
  }
  /** The results are coming. Two players had a picture each: from here on there is one, of whoever of the two was ahead. */
  hideHud() {
    this.hudGone = true;
    for (const h of this.huds) h.visible?.(false);
    const S = this.session;
    if (!this.keep) for (const c of [...S.coins, ...S.nitros, ...S.eggs]) c.t = 1e9; // nothing on the road any more: a coin as big as a house would roll between the camera and the winner
    if (!this.split || this.solo) return;
    this.star = this.session.players.reduce((a, b) => (b.place < a.place ? b : a));
    this.solo = true;
    this.layout();
    this.app.stage.views = [this.views[0]];
  }
  // ── running ────────────────────────────────────────────────────────────────
  /** Flyover shots, then the grid. Any press skips, but not the one that ended the dialogue before it. */
  intro(shots) {
    this.loopShots = false;
    this.shots = [...(shots || this.world.v.shots || this.world.def.shots || DEFAULT_SHOTS(this.track)), GRID_SHOT];
    this.shotI = 0;
    this.shotT = 0;
    this.phase = 'intro';
    for (const h of this.huds) h.visible?.(false);
    this.views[0].camera = this.shot.cam;
    this.views[0].rect = [0, 0, 1, 1];
    this.app.stage.views = [this.views[0]];
    return new Promise(res => {
      const from = performance.now() + 400;
      this.padHeld = true;
      this.introDone = () => {
        if (!this.introDone) return;
        this.introDone = null;
        removeEventListener('keydown', skip);
        removeEventListener('pointerdown', skip);
        this.layout();
        this.views.forEach((v, i) => {
          v.camera = this.cams[i].cam;
        });
        this.app.stage.views = this.views;
        this.cams.forEach((c, i) => c.snap(this.session.players[i]));
        res();
      };
      const skip = (this.skip = e => {
        if (performance.now() > from && !e?.repeat) this.introDone?.();
      });
      addEventListener('keydown', skip);
      addEventListener('pointerdown', skip);
    });
  }
  /** Lights out and away. Resolves with the outcome once the dust has settled. */
  run() {
    this.phase = 'race';
    for (const h of this.huds) h.visible?.(true);
    if (this.app.input) {
      this.app.input.enabled = true;
      this.app.input.settle();
    }
    if (this.cfg.kind === 'stroll') {
      this.free();
      this.director.fire('go');
    } else {
      this.director.fire('grid');
      this.tape.mark('start');
      this.session.start();
    }
    return new Promise(res => {
      this.resolve = res;
    });
  }
  /** already moving, no lights, no rules: for the prologue and the road above the summit */
  free() {
    this.phase = 'race';
    this.tape.mark('free');
    const S = this.session;
    S.state = 'race';
    S.running = true;
    for (const c of S.cars) c.frozen = false;
  }
  crossed(car) {
    const i = this.mine(car);
    if (i === 0) {
      this.director.fire('finish');
      if (!this.extra.failed) this.app.audio?.music.stinger?.(car.place <= (this.cfg.event?.need?.place || 1) ? 'win' : 'lose');
    }
    W.copy(car.pos).addScaledVector(car.up, 1.5);
    this.app.fx?.burst('finish', W, { dir: car.fwd });
    if (this.session.players.every(p => p.finished || p.out)) this.slowmo(0.28, 1.1);
  } // time slows for the last one home: until then somebody is still racing
  ended(e) {
    if (this.phase === 'after') return;
    if (e.failed) this.extra.failed = true;
    if (this.session.player.place > 1) this.keep = false;
    for (const s of this.systems) s.result?.(this.extra);
    this.phase = 'after';
    this.afterT = 0;
    for (const c of this.cars) c.sim.noDraft = true;
  }
  fail(reason) {
    if (this.phase !== 'race') return;
    this.extra.failed = true;
    this.extra.reason = reason;
    this.session.end({ failed: true });
  }
  outcome() {
    const S = this.session,
      ev = this.cfg.event,
      car = S.player;
    const j = ev ? judge(ev, car, this.extra) : { won: car.finished, feathers: [] };
    this.settle();
    return {
      ...j,
      car,
      place: car.place,
      time: car.finishTime || null,
      best: car.lapTimes.length ? Math.min(...car.lapTimes) : null,
      results: S.results,
      stats: counted(car),
      extra: this.extra,
      newBest: this.newBest || null,
    };
  }
  /** Your race ends when you are home, but the others drive on, and want to know how close it was. Whoever came in while the picture was still rolling has a time of their own;
   *  for the rest it is worked out from the road they have left. (On the sheet as est: nobody measured it.) */
  settle() {
    const S = this.session,
      way = S.laps * this.track.length;
    if (this.extra.failed || this.brief || !S.players.some(p => p.finished && !p.out)) return;
    for (const r of S.results) {
      if (r.time || r.out) continue;
      if (r.car.finished) {
        r.time = r.car.finishTime;
        continue;
      }
      const { v, progress } = r.car,
        pace = Math.max(12, (Math.max(0, v) + Math.max(0, progress) / Math.max(1, S.time)) / 2);
      if (progress > 0) r.est = S.time + Math.max(0, way - progress) / pace;
    }
    // over the line in another order than they were driving in when the flag fell: the clock is right
    const rows = S.results,
      when = r => r.time || r.est || 1e6 + r.place;
    rows
      .sort((a, b) => !!a.out - !!b.out || when(a) - when(b))
      .forEach((r, i) => {
        r.place = i + 1;
      });
  }
  update(dt) {
    if (this.paused || this.phase === 'setup') return;
    const real = dt,
      S = this.session,
      { stage, fx, input, audio } = this.app;
    this.time += real;
    if (this.answer && (this.answer.t -= real) <= 0) {
      bus.emit('car:horn', { car: this.answer.car });
      this.answer = null;
    }
    if (this.slowT > 0) this.slowT -= real;
    else this.slowTo = 1;
    this.slow = damp(this.slow, this.slowTo, this.slowTo < 1 ? 14 : 3, real);
    dt *= this.slow;
    if (this.stopT > 0) {
      this.stopT -= real;
      dt *= 0.08;
    }
    if (input) input.lights = S.state === 'count';
    const live = this.phase === 'race' || (this.phase === 'after' && this.keep),
      ins = S.players.map((p, i) => (input && live ? input.read(i, real) : IDLE));
    this.tape.write(dt, ins);
    S.update(dt, ins);
    const lit = this.lit_ ?? this.world.v.lights ?? 0;
    // in a tunnel the lamps come on, and neither snow nor rain falls in that player's picture (fx/weather.js asks the camera)
    for (const v of this.cars) {
      const tun = (v.tunnel = damp(v.tunnel || 0, this.track.tagged('tunnel', v.sim.f.i) ? 1 : 0, 5, dt)),
        me = this.mine(v.sim);
      if (me >= 0) this.cams[me].cam.userData.shelter = tun;
      v.update(dt, { lights: Math.max(lit, tun), dirtRate: this.world.v.dirt || 0.02 });
    }
    if (this.ghost) {
      const p = S.player;
      this.ghost.at(S.time - (p.lapStart || 0), dt);
      this.ghost.hidden = this.ghost.hidden || p.lap < 0;
      this.ghostView.update(dt);
    }
    this.look(dt, real);
    this.glanceBack();
    const cams = this.live,
      p0 = S.player;
    G.uPlayer.value.copy(p0.pos);
    stage.focus.copy(
      this.phase === 'intro' && this.shotI < this.shots.length - 1
        ? this.loopShots
          ? W.copy(this.shots[this.shotI].who.pos)
          : W.copy(cams[0].position).addScaledVector(this.dirOf(cams[0]), quality.shadowDist * 0.4)
        : W.copy(this.star.pos).addScaledVector(this.star.fwd, quality.shadowDist * 0.3),
    );
    this.beam(this.star);
    if (this.split && !this.solo) for (let i = 0; i < S.players.length; i++) this.mirror(S.players[i], dt, i);
    else this.mirror(this.star, dt);
    this.pickups.frame(dt, cams);
    for (const s of this.systems) s.frame?.(dt, this);
    this.world.update(dt, { cameras: this.seen, cars: S.cars, player: p0, session: S, race: this });
    fx?.update(dt, cams);
    this.sound(dt, real);
    this.radioTick(real);
    this.display(real);
    if (this.rec && S.running && p0.lap >= 0) this.rec.tick(p0, S.time - (p0.lapStart || 0));
    if (this.phase === 'after') {
      this.afterT += real;
      if (this.afterT > (this.keep ? 1.4 : this.brief ? 0.5 : this.extra.failed ? 2.2 : 4.4) && this.resolve) {
        const r = this.resolve;
        this.resolve = null;
        r(this.outcome());
      }
    }
  }
  dirOf(cam) {
    return new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
  }
  /** wet roads and shallow water: tell the renderer where the mirror lies. view: whose half of a split screen it is for: each player has a road of their own under the wheels, so each gets
   *  a plane of their own (and a copy, because a world may hand out the same one for everybody). Left out: for the one picture there is. */
  mirror(p, dt, view = -1) {
    const m = this.world.mirror ? this.world.mirror(p) : this.world.v.mirror;
    const st = this.app.stage,
      k = Math.max(view, 0),
      had = (this.hadMirror ||= []);
    if (!m) {
      if (had[k]) st.setReflection(null, view);
      had[k] = false;
      return;
    }
    const R = ((this.refl ||= [])[k] ||= { point: new THREE.Vector3(), normal: new THREE.Vector3(0, 1, 0), amount: 0 });
    if (typeof m === 'object') {
      R.point.copy(m.point);
      R.normal.copy(m.normal);
      R.amount = m.amount;
    } else {
      this.track.at(p.s + 10, F);
      R.point.copy(F.p);
      R.normal.lerp(F.u, 1 - Math.exp(-6 * dt)).normalize();
      R.amount = m;
    }
    st.setReflection(R, view);
    had[k] = true;
  }
  look(dt, real) {
    const S = this.session;
    if (this.phase === 'intro') {
      const sh = this.shots[this.shotI];
      this.shotT += real;
      if (this.shotT > sh.t) {
        this.shotI++;
        this.shotT = 0;
        if (this.shotI >= this.shots.length) {
          this.shotI = this.loopShots ? 0 : this.shots.length - 1;
          if (!this.loopShots) this.introDone?.();
        }
      }
      const held = !!this.app.input?.padHeld();
      if (held && !this.padHeld && !this.loopShots) this.skip();
      this.padHeld = held;
      const cur = this.shots[this.shotI];
      this.shot.frame(this.track, cur, this.shotT / cur.t, cur.who || S.player);
      this.views[0].fx.letterbox = 1;
      this.live = [this.shot.cam];
      return;
    }
    S.players.forEach((p, i) => {
      const cam = this.cams[i],
        v = this.views[i],
        X = this.fxs[i],
        f = v.fx;
      cam.update(p, dt);
      if (this.phase === 'after' && (!this.split || this.solo) && (this.afterT > 1.3 || (p.auto && this.afterT > 0.9)) && !this.keep) {
        if (i === 0) this.tv.update(this.star, dt);
        v.camera = this.tv.cam;
        f.letterbox = damp(f.letterbox || 0, this.hudGone ? 0 : 1, 5, real);
      } else {
        v.camera = cam.cam;
        f.letterbox = damp(f.letterbox || 0, 0, 5, real);
      }
      const other = this.override?.(p, dt);
      if (other) {
        v.camera = other;
        f.letterbox = 0;
      }
      X.hit = Math.max(0, X.hit - real * 2.4);
      X.flash = Math.max(0, X.flash - real * 1.9);
      X.sun = damp(X.sun, p.sunT > 0 ? 1 : 0, 7, real);
      f.speed = sat((p.speed - 40) / 48) * (this.phase === 'after' ? 0.3 : 1);
      f.boost = p.boostAmt;
      f.sunbird = X.sun;
      f.hit = X.hit;
      f.flash = X.flash;
      f.desat = damp(f.desat || 0, this.extra.failed ? 0.7 : p.spinT > 0 ? 0.4 : 0, 5, real);
      f.fade = f.fade || 0;
    });
    this.live = this.views.map(v => v.camera);
  }
  /** The rear-view mirror: when a storm is after you, and in the view from the bonnet. Only on machines with something to spare. */
  glanceBack() {
    const { stage } = this.app,
      p = this.session.player,
      from = this.cams[0];
    this.seen = this.live;
    if (this.split || innerWidth < innerHeight * 1.2) {
      this.huds[0]?.lower?.(this.split ? 0 : stage.inset?.height || 0);
      return;
    } // a window turned upright in mid-race: the mirror swings away and the display follows it up
    // in a duel, a rival close behind is worth a look too
    const R = this.cfg.kind === 'duel' && this.session.rival,
      back = R ? p.progress - R.progress : -1;
    if (back > 4 && back < (this.time - (this.tailAt ?? -9) < 2.5 ? 90 : 60)) this.tailAt = this.time;
    const want =
      this.phase === 'race' &&
      this.live[0] === from.cam &&
      (this.cfg.kind === 'storm' || from.view === 'bonnet' || this.time - (this.tailAt ?? -9) < 2.5) &&
      from.view !== 'classic' &&
      quality.post > 1 &&
      !this.tired;
    // out of breath is a picture that stays soft. One that is tried soft for a second and given back (a screen that shows 30 pictures a second whatever is drawn, see Pace in render/stage.js) cost the mirror for the whole race
    if (!(stage.scale < 0.72)) this.softAt = this.time;
    else if (this.time - (this.softAt ??= this.time) > 2.5) this.tired = true;
    // the world draws only what a camera can see: it has to hear that somebody is looking back as well, or the mirror shows a land without trees and people
    if (want) {
      const m = (stage.inset ||= new RearView()),
        both = (this.both ||= []);
      m.show(p, this.cars.find(v => v.sim === p)?.model.root);
      m.aim(p);
      both[0] = this.live[0];
      both[1] = m.cam;
      this.seen = both;
    }
    this.huds[0]?.lower?.(stage.inset?.height || 0);
  }
  /** A rival on your tail ends up between the camera and your car: the closer it comes, the thinner it is drawn. */
  thin(i) {
    const c = this.cams[i],
      { camera } = this.views[i];
    if (camera === this.tv.cam) {
      // on television as well: nobody drives through the picture of the winner
      const to = this.star.pos,
        from = camera.position,
        k = W.copy(to).sub(from).lengthSq() || 1;
      for (const v of this.cars)
        if (v.sim !== this.star) {
          const t = sat(W.copy(v.sim.pos).sub(from).dot(F.p.copy(to).sub(from)) / k);
          v.model.U.uMelt.value =
            1 -
            smooth(
              2.4,
              4.2,
              W.copy(from)
                .lerp(to, t * 0.8)
                .distanceTo(v.sim.pos),
            );
        }
      return;
    }
    if (camera !== c.cam || c.view === 'bonnet') return;
    for (const v of this.cars)
      if (v.sim !== this.session.players[i])
        v.model.U.uMelt.value = 1 - smooth(2.9, 5, W.copy(v.sim.pos).addScaledVector(v.sim.up, 0.6).distanceTo(camera.position));
  }
  /** That was for one view only: the other player, the mirror and photo mode see whole cars. */
  solid() {
    for (const v of this.cars) v.model.U.uMelt.value = 0;
  }
  sound(dt, real) {
    const a = this.app.audio;
    if (!a) return;
    const S = this.session,
      cam = this.live[0],
      cv = this.camVel || (this.camVel = new THREE.Vector3()),
      last = this.camLast || (this.camLast = cam.position.clone());
    if (real > 0) {
      W.copy(cam.position)
        .sub(last)
        .multiplyScalar(1 / Math.max(real, 0.004));
      if (W.length() < 160) cv.lerp(W, 0.2);
      last.copy(cam.position);
    }
    const outside = this.phase === 'intro' || cam === this.tv.cam;
    const near = this.cars
      .filter(v => !v.sim.isPlayer)
      .sort((x, y) => x.sim.pos.distanceToSquared(cam.position) - y.sim.pos.distanceToSquared(cam.position));
    near.forEach((v, i) => (i < 3 && v.sim.pos.distanceTo(cam.position) < 130 ? v.sound(dt, cam, cv) : v.hush()));
    for (const v of this.cars) if (v.sim.isPlayer) v.sound(dt, outside ? cam : null, cv);
    const p = S.player;
    a.music.set?.({
      intensity: this.phase !== 'race' ? 0.25 : clamp(0.3 + sat(p.speed / 80) * 0.35 + (p.place === 1 ? 0.12 : 0) + (S.lastLap ? 0.2 : 0), 0, 1),
      boost: p.boostAmt,
      finalLap: S.lastLap,
      drift: p.drifting ? p.driftTier / 3 : 0,
      sunbird: p.sunT > 0,
    });
  }
  radioTick(dt) {
    const S = this.session,
      p = S.player,
      D = this.director;
    D.update(dt, Math.max(0, p.lap) + 1, p.lap < 0 ? 0 : p.s / this.track.length);
    if (this.phase !== 'race') return;
    if (this.jumpAt && p.airTime > 0.75 && !p.falling) {
      this.jumpAt = 0;
      D.fire('jump');
    }
    const champ = S.cars.find(c => c.persona?.champion);
    if (champ && S.time > 5) {
      const ahead = p.progress > champ.progress + 4 ? 1 : p.progress < champ.progress - 4 ? -1 : 0;
      if (ahead && this.wasAhead && ahead !== this.wasAhead) D.fire(ahead > 0 ? 'pass' : 'passed');
      if (ahead) this.wasAhead = ahead;
      else if (!this.wasAhead) this.wasAhead = -1;
    }
  }
  display(dt) {
    const S = this.session;
    if (!this.huds.length) return;
    S.players.forEach((p, i) => {
      const h = this.huds[i],
        o = this.states[i];
      const lapT = p.lap < 0 ? 0 : S.time - (p.lapStart || 0);
      o.place = p.place;
      o.count = S.cars.length;
      o.lap = clamp(p.lap + 1, 1, S.laps);
      o.laps = S.laps;
      o.time = S.kind === 'trial' ? lapT : p.finished ? p.finishTime : S.time;
      o.bestName = this.cfg.lap?.name;
      o.best = S.kind === 'trial' ? (this.bestLap?.time ?? null) : p.lapTimes.length ? Math.min(...p.lapTimes) : null;
      o.delta = S.kind === 'trial' && this.bestLap && p.lap >= 0 && lapT > 2 ? lapT - timeAt(this.bestLap, p.s) : null;
      o.kmh = p.kmh;
      o.gear = p.gear;
      o.rpm = p.rpm;
      o.warmth = p.warmth;
      o.full = p.warmth >= 0.995 && p.sunT <= 0;
      o.boosting = p.boosting;
      o.sunbird = p.sunbird;
      o.driftTier = p.driftTier;
      o.driftCharge = p.driftCharge;
      o.drifting = p.drifting;
      o.draft = p.draft;
      o.coins = p.stats.coins;
      const cp = Math.cos(p.psi);
      o.wrongT = p.v > 0 && cp * p.v < -4 && S.running ? (o.wrongT || 0) + dt : 0;
      o.wrongWay = o.wrongT > 0.8;
      o.countdown = this.lit === undefined ? null : this.lit > 0 ? this.lit : this.time - this.litAt < 1.1 ? 0 : null;
      o.timer = null;
      o.timerDanger = false;
      o.bar = null;
      o.objective = S.time < 8 ? this.cfg.event?.goal || '' : '';
      o.ahead = this.gapTo(p, -1);
      o.behind = this.gapTo(p, 1); // wrong way means nose first: backing away from a wall is the right thing to do
      const xy = this.track.mapXY;
      S.cars.forEach((c, k) => {
        const m = o.map[k],
          q = xy(c.pos.x, c.pos.z);
        m.x = q[0];
        m.y = q[1];
        m.you = c === p;
        m.out = !!c.out;
      });
      if (this.cfg.event && i === 0) o.goals = this.cfg.event.feathers.map(f => goalProgress(f, p));
      for (const s of this.systems) s.hud?.(o, this, p);
      h.update(o, dt);
      if (this.phase === 'after' && !this.hudGone && !o.over) {
        o.over = true;
        h.finish?.({ place: p.place, time: p.finishTime, failed: this.extra.failed, mode: S.kind });
      }
    });
  }
  /** seconds to the car one place ahead (-1) or behind (+1) */
  gapTo(p, dir) {
    const o = this.session.order[p.place - 1 + dir];
    if (!o) return null;
    return { name: o.name, driver: o.driver, t: Math.abs(o.progress - p.progress) / Math.max(12, Math.max(o.v, p.v)) };
  }
  pause(on) {
    this.paused = on;
    if (this.app.input) {
      this.app.input.enabled = !on;
      this.app.input.down.clear();
      this.app.input.settle();
    }
    this.app.audio?.pause(on);
    bus.emit('game:pause', { on });
  }
  dispose() {
    this.phase = 'gone';
    for (const f of this.offs) f();
    this.director.stop();
    for (const h of this.huds) h.destroy();
    for (const s of this.systems) s.dispose?.();
    for (const v of this.cars) v.dispose();
    this.ghostView?.dispose();
    this.pickups.dispose();
    this.session.systems.length = 0;
    this.session.dispose();
    if (this.lamp) {
      this.app.stage.scene.remove(this.lamp, this.lamp.target);
      this.lamp.dispose();
    }
    this.app.stage.setReflection(null);
    this.app.fx?.clear();
    if (this.app.input) this.app.input.enabled = false;
  }
}
