// Plays the film. It stands where a Race stands (game.mode, game.race) but nobody drives and nothing counts: no display, no comments, no rumble,
// nothing saved. The race runs again on two reels (reel.js). While one is on screen the other hurries to the next moment, so a cut is a cut.
//
//   const replay = new Replay(app, world, report, cut, { tape, sight, calm });  await replay.load();  await replay.start();
//   the game calls update(dt) before it draws and drawn(dt) after; the titles follow through onCut and onFrame, the recorder through onDrawn
import * as THREE from 'three';
import { bus } from '../../core/bus.js';
import { quality } from '../../core/quality.js';
import { G } from '../../render/shared.js';
import { Track } from '../../track/track.js';
import { clamp, damp, lerp, sat, smooth } from '../../core/math.js';
import { CarView } from '../carview.js';
import { Pickups } from '../pickups.js';
import { TvCam } from '../camera.js';
import { Reel } from './reel.js';
import { Eye, Operator, aim } from './cameras.js';
import { tempo, seconds } from './cut.js';
import { actor, jump, pose, tick } from './actors.js';
import { belly } from './belly.js';

const W = new THREE.Vector3(),
  X = new THREE.Vector3(),
  F = Track.frame();
const COVER = 0.3; // seconds the cloth needs to be right over the picture
const breath = () => new Promise(r => setTimeout(r));

export class Replay {
  constructor(app, world, report, cut, { tape, calm = false, sight = null } = {}) {
    Object.assign(this, { app, world, report, cut, tape, calm, sight, track: world.track, cfg: tape.cfg });
    this.phase = 'film';
    this.paused = false;
    this.cams = [];
    this.huds = [];
    this.camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.12, 9000);
    this.view = { camera: this.camera, rect: [0, 0, 1, 1], fx: {}, car: null };
    this.eye = new Eye();
    this.ears = bus.m; // the game's own listeners: they hear the film
    this.settings = app.save?.data.settings || {};
    this.still = calm || this.settings.shake === 0;
    this.clock = 0; // seconds of film so far
    this.jolt = 0;
    this.lit = world.v.lights || 0;
    this.notes = []; // what happened on the way, for the console and the tests
    this.stand = 'wait'; // 'film' while it runs, 'after' once it is over and the cars just roll on
    this.hold = false; // time stands still, but the picture is drawn: behind a closed curtain
    this.cloth = null; // flies through between two moments: { wipe(), covered, unwipe() }. Without it, a plain cut
    this.over = null; // called once, when the end card has had its time
    this.onFrame = this.onDrawn = this.onCut = null;
    this.beats = null; // the tests count their own beats
  }

  // ── building ───────────────────────────────────────────────────────────────
  async load() {
    const { app, world } = this,
      { stage, fx, audio } = app;
    await this.reload();
    const cars = this.reels[0].session.cars,
      featured = this.featured();
    this.actors = cars.map(c => actor(c));
    this.cast = { cars: this.actors, you: null, traffic: [], time: 0 };
    this.cars = [];
    for (const [i, c] of cars.entries()) {
      const near = quality.tier !== 'low' && (c.persona?.champion || featured.has(i));
      this.cars.push(
        new CarView(this.actors[i], {
          scene: stage.scene,
          fx,
          audio,
          detail: c.isPlayer || near ? 'high' : 'low',
          gold: c.persona?.gold || 0,
          night: world.v.lights || 0,
          soil: world.soil,
        }),
      );
      await breath();
    }
    this.bellies = this.cars.map(v => belly(v.model));
    this.pickups = new Pickups(this.reels[0].session, world.group);
    if ((world.v.lights || 0) > 0.2) this.headlamps();
    this.tv = new TvCam(1);
    this.dawn();
    stage.views = [this.view];
    return this;
  }
  /** Two fresh reels: for the first showing, and for every one after it. */
  async reload() {
    this.stand = 'wait';
    for (const r of this.reels || []) r.dispose();
    this.shown = this.next = this.ready = null;
    this.reels = [];
    for (let i = 0; i < 2; i++) {
      this.reels.push(await new Reel({ world: this.world, tape: this.tape, settings: this.settings }).load());
      await breath();
    }
  }
  /** The rivals who come close to a lens. */
  featured() {
    const out = new Set();
    for (const s of this.cut.scenes) if (s.moment.other != null) out.add(s.moment.other);
    return new Set([...out].slice(0, 3));
  }
  headlamps() {
    const l = (this.lamp = new THREE.SpotLight('#ffe6bd', 260 * this.world.v.lights, 85, 0.52, 0.75, 1.15));
    l.castShadow = false;
    this.app.stage.scene.add(l, l.target);
  }
  /** Where the light changes during the race (world.v.stages): when that was, so that every moment has its own light. */
  dawn() {
    const { paths, players, laps } = this.report,
      way = paths.rows[players[0]].way,
      whole = this.track.length * laps;
    this.stages = (this.world.v.stages || [])
      .slice()
      .sort((a, b) => a.at - b.at)
      .map(s => {
        const i = way.findIndex(w => w / whole >= s.at);
        return { ...s, t: i < 0 ? 1e9 : paths.time[i] };
      });
  }

  // ── the running order ──────────────────────────────────────────────────────
  /** From the beginning. Resolves when the first picture can be shown. */
  async start() {
    const { cut } = this,
      first = cut.scenes[0].shots[0];
    this.order = [
      { kind: 'title', shot: cut.title, scene: cut.scenes[0], from: Math.max(0, first.a - cut.title.seconds) },
      // elsewhere: in another part of the race, so it comes from the other reel
      ...cut.scenes.flatMap((scene, n) => scene.shots.map((shot, i) => ({ kind: 'shot', scene, shot, first: i === 0, elsewhere: i === 0 && n > 0 }))),
      { kind: 'card', scene: cut.scenes.at(-1), shot: cut.card },
    ];
    this.n = -1;
    this.clock = 0;
    this.leaving = false;
    this.stageN = this.lastBeat = null;
    this.flash = this.jolt = 0;
    this.notes.length = 0;
    this.t = this.order[0].from;
    const [a, b] = this.reels;
    while (!a.hurry(Math.max(this.t, 0), 12)) await breath();
    this.next = b;
    this.ready = null;
    this.on(a);
    this.stand = 'film';
    this.go(0);
  }
  /** Bring a reel on screen. */
  on(reel) {
    const { app } = this,
      was = this.shown;
    if (was) {
      was.tell = null;
      was.show(null);
    }
    this.shown = reel;
    reel.show(app, this.world.group);
    reel.tell = (name, e) => this.relay(name, e);
    reel.live = [this.camera];
    this.sims = new Map(reel.session.cars.map((c, i) => [c, this.actors[i]]));
    this.before = reel.time - reel.tick || 0;
    reel.session.cars.forEach((c, i) => jump(this.actors[i], c));
    const P = this.pickups,
      { coins, nitros, eggs } = reel.session;
    for (const [list, mine] of [
      [P.coins, coins],
      [P.cans, nitros],
      [P.eggs, eggs],
    ])
      list.forEach((o, i) => {
        o.c = mine[i];
        o.k = o.c.t > 0 ? 0 : 1;
      });
    bus.within(this.ears, () => bus.emit('race:gate', { finish: !!reel.session.lastLap }));
    app.fx?.clear();
    this.light(this.t);
  }
  /** The light of this point of the race. */
  light(t) {
    const { stage } = this.app,
      all = this.stages,
      n = all.filter(s => s.t <= t).length,
      sunrise = this.shown.systems.find(s => 'far' in s && Array.isArray(s.list));
    if (sunrise) sunrise.i = n;
    if (!all.length || n === this.stageN) return;
    const s = all[n - 1],
      before = all[n - 2];
    this.stageN = n;
    this.lit = [...all.slice(0, n)].reverse().find(q => q.lights !== undefined)?.lights ?? this.world.v.lights ?? 0;
    if (!s) return stage.setAtmosphere(this.world.v.atmosphere, 0);
    const long = s.seconds ?? 20,
      done = (t - s.t) / long;
    if (done > 0.92) return stage.setAtmosphere(s.atmosphere, 0);
    stage.setAtmosphere(before?.atmosphere || this.world.v.atmosphere, 0);
    stage.setAtmosphere(s.atmosphere, long);
    stage.blendT = done * long;
  }

  /** What a hidden race announces, the game hears from the actors. */
  relay(name, e) {
    if (this.stand === 'wait') return;
    const who = c => this.sims.get(c) || c,
      told = e && typeof e === 'object' ? { ...e } : e;
    if (told) for (const k of ['car', 'a', 'b', 'other']) if (told[k]) told[k] = who(told[k]);
    if (told?.pos?.isVector3) told.pos = e.car && this.sims.has(e.car) ? told.car.pos : told.pos.clone();
    this.felt(name, told);
    bus.within(this.ears, () => bus.emit(name, told));
    // whoever rolls over the line after the race was lost gets no confetti
    if (name === 'race:finish' && told.car.isPlayer && !this.extra.failed) this.crossed(told);
  }
  /** Over the line: what a race does for a player, minus everything that counts. */
  crossed({ car, place }) {
    this.app.audio?.music.stinger?.(place <= (this.shown.cfg.event?.need?.place || 1) ? 'win' : 'lose');
    this.app.fx?.burst('finish', W.copy(car.pos).addScaledVector(car.up, 1.5), { dir: car.fwd });
  }
  /** What the camera feels of it. */
  felt(name, e) {
    if (this.stand !== 'film' || this.still) return;
    const near = p => smooth(46, 3, this.camera.position.distanceTo(p));
    if (name === 'car:sunbird' && e.on && e.car === this.star) this.flash = this.settings.reducedFlashes || this.calm ? 0.1 : 0.55;
    if (name === 'car:wall') this.shake(sat(e.force / 14) * 0.8 * near(e.car.pos));
    if (name === 'car:bump') this.shake(sat(e.force / 14) * 0.7 * near(e.a.pos));
    if (name === 'car:land' && e.impact > 5) this.shake(sat(e.impact / 22) * 0.7 * near(e.car.pos));
    if (name === 'hazard:strike') this.shake(0.8 * near(e.pos));
  }
  shake(x) {
    this.jolt = Math.min(1, this.jolt + x);
  }

  get item() {
    return this.order[this.n];
  }
  /** Begin the next thing in the running order. */
  go(n) {
    this.n = n;
    const it = this.item,
      { shot, scene } = it;
    this.since = 0; // seconds of film since the cut
    this.scene = scene;
    this.star = this.actors[scene.moment.star];
    this.cast.you = this.star;
    this.slow = it.kind === 'title' ? [] : scene.slow;
    if (it.elsewhere) {
      this.t = shot.a;
      this.next = this.shown;
      this.on(this.ready);
      this.ready = null;
      this.notes.push({ kind: scene.moment.kind, planned: shot.a, reel: this.shown.time, late: this.wait || 0 });
    }
    this.wait = 0;
    this.a = it.kind === 'title' ? it.from : this.t;
    this.long = it.kind === 'title' || it.kind === 'card' ? shot.seconds : seconds(scene.slow, this.t, shot.b);
    this.operator = new Operator(this.track, shot);
    this.camera.near = shot.cabin ? 0.05 : 0.12;
    this.camera.updateProjectionMatrix();
    for (const s of this.app.stage.state) s.fresh = true; // the light and the speed blur of the last shot do not run on into this one
    this.onCut?.(it, n);
  }

  /** Has the music just come to a beat? Without music, never. */
  beat() {
    if (this.beats) return this.beats(this.clock);
    const b = this.app.audio?.music.beat;
    if (!b || !(b.phase || b.beat || b.bar)) return { hit: false, long: 0.5 };
    const now = b.bar * 16 + b.beat,
      hit = now !== this.lastBeat;
    this.lastBeat = now;
    return { hit, long: 60 / (b.bpm || 120) };
  }

  // ── every frame ────────────────────────────────────────────────────────────
  layout() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    if (this.paused || this.stand === 'wait' || this.gone) return;
    if (document.hidden && this.stand === 'film') return; // nobody is watching: the film waits, as its sound does
    if (this.hold) dt = 0;
    const film = this.stand === 'film';
    let step = dt;
    if (film) {
      this.clock += dt;
      this.since += dt;
      if (!this.hold) this.turn();
      step = dt * tempo(this.slow, this.t);
      if (this.wait) step = 0; // under the cloth: all the time there is goes to the other reel
    }
    // the title may begin before the tape does
    if (film && this.item.kind === 'title' && this.item.from <= 0 && this.since < this.cut.title.seconds - this.cut.scenes[0].shots[0].a) step = 0;
    this.advance(step);
    this.look(step, dt);
    this.picture(step, dt);
    if (film) this.hurry(dt);
    this.onFrame?.(this, dt);
  }

  /** Time for the next shot? On the beat nearest to where the cut was planned. */
  turn() {
    const { hit, long } = this.beat(),
      next = this.order[this.n + 1],
      elsewhere = !!next?.elsewhere;
    if (this.leaving) {
      // the cloth is on its way over the picture, or lying on it
      if (!this.cloth.covered) return;
      if (!this.ready) {
        this.wait = (this.wait || 0) + 1;
        return;
      }
      this.leaving = false;
      this.go(this.n + 1);
      this.cloth.unwipe();
      return;
    }
    const left = this.long - this.since - (elsewhere && this.cloth ? COVER : 0),
      half = Math.min(0.26, long / 2);
    if (!(left < half && (hit || left < -half))) return;
    if (!next) {
      if (left > 0) return;
      this.stand = 'after';
      for (const c of [...this.shown.session.coins, ...this.shown.session.nitros, ...this.shown.session.eggs]) c.t = 1e9; // none rolls through the last picture
      this.check();
      this.over?.();
      return;
    }
    if (elsewhere && this.cloth) {
      this.leaving = true;
      this.cloth.wipe();
      return;
    }
    if (elsewhere && !this.ready) return; // no cloth, and the next moment is not there yet: hold this one a little
    if (this.item.kind === 'title') this.t = Math.max(this.t, next.shot.a);
    this.go(this.n + 1);
  }

  /** Let the race run on to this.t + step. */
  advance(step) {
    const reel = this.shown;
    this.t += step;
    while (reel.time < this.t) {
      this.before = reel.time;
      reel.step();
      const { cars } = reel.session;
      for (let i = 0; i < cars.length; i++) tick(this.actors[i], cars[i]);
    }
    const gap = reel.time - this.before,
      k = gap > 0 ? sat(1 - (reel.time - this.t) / gap) : 1;
    for (const a of this.actors) pose(a, k);
    this.cast.time = this.t;
  }

  /** The other reel runs ahead to the next moment, in slices that nobody notices. */
  hurry(dt) {
    const next = this.next,
      to = next && this.order.slice(this.n + 1).find(o => o.elsewhere)?.shot.a;
    if (!next || this.ready) return;
    if (to === undefined) return this.finishLine(next);
    let left = this.long - this.since;
    for (let i = this.n + 1; i < this.order.length && !this.order[i].elsewhere; i++) left += this.order[i].shot.seconds;
    // as many milliseconds a frame as it takes to be there half a second early
    const t0 = performance.now(),
      was = next.time,
      frames = Math.max(1, (left - 0.5) / Math.max(dt, 0.004)),
      need = ((to - next.time) * (this.cost || 11)) / frames;
    if (next.hurry(to, clamp(need * 1.15, 1, this.wait ? 26 : 9))) this.ready = next;
    if (next.time > was) this.cost = lerp(this.cost || 11, (performance.now() - t0) / (next.time - was), 0.1);
  }
  /** Nothing left to hurry to: the spare reel has done its work. */
  finishLine(reel) {
    this.next = null;
    this.reels = this.reels.filter(r => r !== reel);
    reel.dispose();
  }

  /** Did the film end as the race did? */
  check() {
    const { report } = this,
      S = this.shown.session,
      seen = [];
    for (const r of report.results) {
      const c = S.cars[r.car];
      if (!r.you) continue;
      // a race that was lost has no time, even if the car still rolled over the line
      if (!report.failed && (c.finishTime ?? null) !== r.time) seen.push(`${r.name} finished at ${c.finishTime} and not at ${r.time}`);
      if (r.time && c.place !== r.place) seen.push(`${r.name} came ${c.place} and not ${r.place}`);
    }
    if (!!this.shown.extra.failed !== report.failed) seen.push(`failed: ${!!this.shown.extra.failed}`);
    this.verdict = { same: !seen.length, seen, finish: S.players.map(p => p.finishTime ?? null), place: S.players.map(p => p.place) };
    if (seen.length) console.warn('[film] this is not the race that was driven:', seen.join(', '));
    return this.verdict;
  }

  // ── the picture ────────────────────────────────────────────────────────────
  look(step, dt) {
    const it = this.item,
      { camera, eye } = this,
      { shot } = it;
    if (this.stand === 'after') {
      this.tv.cam.aspect = camera.aspect;
      this.tv.update(this.star, step);
      this.view.camera = this.tv.cam;
      this.view.car = this.carOf(this.star);
      this.tv.cam.updateMatrixWorld();
      return;
    }
    this.view.camera = camera;
    const u = it.kind === 'title' || it.kind === 'card' ? this.since / this.long : (this.t - this.a) / Math.max(0.2, shot.b - this.a);
    this.operator.frame(this.cast, step, u, eye);
    if (this.sight && !shot.own && shot.kind !== 'view') {
      const floor = this.sight.ground(eye.pos.x, eye.pos.y, eye.pos.z) + 0.26;
      if (eye.pos.y < floor && floor - eye.pos.y < 6) eye.pos.y = floor;
    }
    aim(camera, eye, this.t, this.still);
    this.jolt = Math.max(0, this.jolt - dt * 2.4);
    if (this.jolt > 0.01) {
      const a = this.jolt * this.jolt * 0.034 * Math.min(1, eye.fov / 40),
        t = this.clock * 34;
      camera.rotateX(Math.sin(t * 1.1) * a);
      camera.rotateY(Math.sin(t * 0.83 + 1) * a);
      camera.rotateZ(Math.sin(t * 0.71 + 2) * a * 0.6);
    }
    // everything that decides what to draw reads this matrix: without it the first frame after a cut would still be dressed for the last one
    camera.updateMatrixWorld();
    this.view.car = it.kind === 'title' ? null : this.carOf(this.star);
  }
  carOf(who) {
    return this.cars[this.actors.indexOf(who)]?.model.root || null;
  }

  /** The same work a race does for one frame of picture, for these cars and this camera. */
  picture(step, dt) {
    const { app, world, star, camera, track } = this,
      { stage, fx } = app,
      cams = [this.view.camera],
      it = this.item,
      own = !!it.shot.own && this.stand === 'film';
    this.lens(it, own, dt);
    const lit = this.shown.lit_ ?? this.lit;
    for (const v of this.cars) {
      const tun = (v.tunnel = damp(v.tunnel || 0, track.tagged('tunnel', v.sim.f.i) ? 1 : 0, 5, step));
      v.update(step, { lights: Math.max(lit, tun), dirtRate: world.v.dirt || 0.02 });
    }
    // from the road nobody sees what is under a car; in the air, or where the road turns over, everybody does
    this.bellies.forEach((b, i) => b?.show(!this.actors[i].grounded || this.actors[i].up.y < 0.75));
    G.uPlayer.value.copy(star.pos);
    if (it.kind === 'title')
      stage.focus.copy(camera.position).addScaledVector(W.set(0, 0, -1).applyQuaternion(camera.quaternion), quality.shadowDist * 0.4);
    else stage.focus.copy(star.pos).addScaledVector(star.fwd, quality.shadowDist * 0.1);
    if (this.lamp) {
      this.lamp.position.copy(star.pos).addScaledVector(star.fwd, 1.6).addScaledVector(star.up, 0.85);
      this.lamp.target.position.copy(star.pos).addScaledVector(star.fwd, 24).addScaledVector(star.up, -0.3);
      this.lamp.target.updateMatrixWorld();
    }
    this.mirror(step);
    this.clearLens();
    this.pickups.frame(step, cams);
    this.shown.live = cams;
    for (const s of this.shown.systems) s.frame?.(step, this.shown);
    world.update(step, { cameras: cams, cars: this.actors, player: star, session: this.shown.session, race: this.shown });
    fx?.update(step, cams);
    this.sound(step, dt, own);
  }

  /** A shilingi that hangs in front of a long lens is as large as a house, and the car is behind it. Whatever would fill a sixth of such a picture is not drawn. */
  clearLens() {
    const { camera, pickups: P } = this;
    if (camera.fov > 28) return;
    const near = 1.3 / (2 * Math.tan((camera.fov * Math.PI) / 360) * 0.16);
    for (const list of [P.coins, P.cans, P.eggs]) for (const o of list) if (o.pos.distanceToSquared(camera.position) < near * near) o.k = 0;
  }

  /** Focus, speed and flashes: only where they mean something. */
  lens(it, own, dt) {
    const f = this.view.fx,
      { shot } = it,
      { star, camera } = this;
    this.flash = Math.max(0, (this.flash || 0) - dt * 1.9);
    f.flash = this.flash;
    f.speed = f.boost = f.sunbird = 0;
    f.focus = null;
    f.letterbox = 0;
    if (this.stand !== 'film' || it.kind === 'title') return;
    const along = ['ride', 'orbit', 'bolt'].includes(shot.kind),
      slow = tempo(this.slow, this.t);
    if (along) {
      f.speed = sat((star.speed - 34) / 50) * 0.8 * slow;
      f.boost = star.boostAmt * 0.45 * slow;
    }
    f.sunbird = star.sunT > 0 ? (own ? 0.5 : 0.25) : 0;
    const far = camera.position.distanceTo(star.pos),
      soft = { head: 0.42, hero: 0.34, orbit: 0.3, egg: 0.5, nose: 0.26, mirror: 0.2 }[shot.name] || 0;
    if (soft && !(along && f.boost > 0.3 && shot.name !== 'egg'))
      f.focus = { distance: shot.cabin ? far * 0.8 : far, amount: it.kind === 'card' ? 0.5 : soft };
  }

  /** Wet roads and shallow water, as in a race. */
  mirror(step) {
    const { world, star, track } = this,
      { stage } = this.app,
      m = world.mirror ? world.mirror(star) : world.v.mirror;
    if (!m) {
      if (this.hadMirror) stage.setReflection(null);
      this.hadMirror = false;
      return;
    }
    this.hadMirror = true;
    if (typeof m === 'object') {
      stage.setReflection(m);
      return;
    }
    track.at(star.s + 4, F);
    const r = (this.refl ||= { point: new THREE.Vector3(), normal: new THREE.Vector3(0, 1, 0), amount: m });
    r.point.copy(F.p);
    if (this.since < 0.05) r.normal.copy(F.u);
    else r.normal.lerp(F.u, 1 - Math.exp(-6 * step)).normalize();
    r.amount = m;
    stage.setReflection(r);
  }

  /** Every car is heard from where the camera is; from a camera bolted to the car, from inside it. */
  sound(step, dt, own) {
    const a = this.app.audio;
    if (!a) return;
    const cam = this.view.camera,
      { star } = this,
      v = (this.camVel ||= new THREE.Vector3()),
      last = (this.camLast ||= cam.position.clone());
    W.copy(cam.position)
      .sub(last)
      .multiplyScalar(1 / Math.max(step, 0.002));
    if (this.since > 0.06 && W.length() < 160) v.lerp(W, 0.25);
    else v.copy(own ? star.vel : X.set(0, 0, 0));
    last.copy(cam.position);
    const far = c => c.sim.pos.distanceToSquared(cam.position),
      rivals = this.cars.filter(c => !c.sim.isPlayer).sort((x, y) => far(x) - far(y));
    rivals.forEach((c, i) => (i < 3 && far(c) < 16900 ? c.sound(step, cam, v) : c.hush()));
    for (const c of this.cars) if (c.sim.isPlayer) c.sound(step, own && c.sim === star ? null : cam, v);
    const n = this.order.length - 1,
      it = this.item,
      build = it.kind === 'title' ? 0.2 : it.kind === 'card' || this.stand !== 'film' ? 0.35 : 0.62 + (0.38 * this.n) / n;
    a.music.set?.({
      intensity: build,
      boost: star.boostAmt * 0.7,
      finalLap: false,
      drift: star.drifting ? star.driftTier / 3 : 0,
      sunbird: star.sunT > 0 && it.kind === 'shot',
    });
  }

  // ── what the game asks of a race ───────────────────────────────────────────
  get session() {
    return this.shown?.session || this.reels?.[0].session;
  }
  get extra() {
    return this.shown?.extra || {};
  }
  hush() {}
  hideHud() {}
  drawn(dt) {
    this.onDrawn?.(dt);
  }
  dispose() {
    if (this.gone) return;
    this.gone = true;
    this.phase = 'gone';
    this.stand = 'wait';
    for (const b of this.bellies || []) b?.remove();
    for (const v of this.cars || []) v.dispose();
    this.pickups?.dispose();
    for (const r of this.reels || []) r.dispose();
    if (this.lamp) {
      this.app.stage.scene.remove(this.lamp, this.lamp.target);
      this.lamp.dispose();
    }
    this.app.stage.setReflection(null);
    this.app.fx?.clear();
    if (this.stages?.length && this.stageN) this.world.light();
    this.onFrame = this.onDrawn = this.onCut = this.over = null;
  }
}
