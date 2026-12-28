// Photo mode: time stands still, and you walk round your car until the picture is right. Then it goes home as a postcard from Kenya.
//   await new Photo(app, race).run()        from the pause menu. The race is exactly as it was when this resolves
// This file owns the picture: the camera, the lens and what stands in front of it. The rest is in game/photo/:
//   controls.js  the strip of cloth, the postcard on screen, thumbs, keys and sticks
//   orbit.js     walking round the car          solid.js     what cannot be walked through
//   looks.js     the five prints                darkroom.js  the finished picture, saved or sent
import * as THREE from 'three';
import { clamp, wrapAngle, DEG } from '../core/math.js';
import { save } from '../core/save.js';
import { quality } from '../core/quality.js';
import { G } from '../render/shared.js';
import { calm } from '../ui/dom.js';
import { collect } from './photo/solid.js';
import { Orbit, LENS, SCOPE, heading } from './photo/orbit.js';
import { Press } from './photo/looks.js';
import { develop } from './photo/darkroom.js';
import { controls } from './photo/controls.js';
import { cardFacts, cardLayout } from './postcard.js';

const REST = 0.8; // seconds the picture is still drawn after the last movement, at most
const SETTLE = 2,
  EXPOSURES = 12; // frames for shadows and reflections to find their place, then so many exposures laid over each other
const GLASS = 0.85; // metres of glass in the largest lens. No shop sells it, but toys have always been photographed with one
const SOFTEST = 0.034; // the largest blur, in heights of the picture
const V = () => new THREE.Vector3(),
  _a = V(),
  _b = V(),
  _c = V(),
  _right = V(),
  _up = V(),
  _above = V(),
  _box = new THREE.Box3(),
  _m = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);
const LOWEST = 5 * DEG; // the arm of the camera never lies flatter than this when a card is composed
const PLAIN = [0, -0.06, 1]; // on a plain picture the car stands in the middle, a little low. The third: how much wider a card makes the view
/** What was chosen last time, until the page is closed. */
const last = { kind: 'picture', look: 'plain' };

export class Photo {
  constructor(app, race) {
    const world = race.world.id,
      player = race.session.player;
    this.app = app;
    this.race = race;
    this.world = world;
    this.player = player;
    this.own = race.cars.find(v => v.sim === player);
    this.camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 9000);
    this.press = new Press(app.stage, world);
    this.press.look = last.look;
    this.view = { camera: this.camera, rect: [0, 0, 1, 1], fx: {}, car: this.own.model.root, print: this.press };
    this.kind = last.kind;
    this.facts = cardFacts({ world, driver: save.data.name });
    this.aspect = 1.6;
    this.soft = 0;
    this.awake = REST;
    this.rush = 0.1;
    this.nth = -SETTLE;
    this.frames = 0; // pictures so far
    this.rest = PLAIN; // where in the picture the car is meant to stand
    this.composed = 'picture'; // and for what kind of picture that was worked out
    this.tipped = 0; // how much steeper the camera looks down because of it
    this.box = { x: 0, y: 0, w: innerWidth, h: innerHeight }; // where the picture is on the screen, in CSS pixels
    this.reach = 1;
    this.closed = false;
  }

  /** Opens the screen and resolves when the player goes back. */
  async run() {
    const { ui } = this.app;
    ui.add('photo', controls);
    this.enter();
    try {
      await ui.go('photo', { photo: this });
    } finally {
      this.leave();
    }
  }

  // ── in and out ─────────────────────────────────────────────────────────────
  enter() {
    const {
        app: { stage, game },
        race,
      } = this,
      P = race.pickups;
    this.was = {
      mode: game.mode,
      views: stage.views,
      inset: stage.inset,
      scale: stage.scale,
      adaptive: stage.adaptive,
      melt: race.cars.map(v => v.model.U.uMelt.value),
    };
    this.hung = [P?.mc, P?.mn, P?.me, P?.mh].filter(m => m?.visible); // coins and eggs would hang in front of the lens
    for (const m of this.hung) m.visible = false;
    for (const v of race.cars) v.model.U.uMelt.value = 0; // a rival that was thinned out for the driving camera is whole again
    stage.inset = null;
    stage.still = true;
    stage.onContextRestored = () => {
      this.sharpen();
      this.shine();
      this.wake();
    }; // the graphics card gave up and came back: the picture is gone, take it again
    this.sharpen();
    this.shine();
    this.walkers();
    game.mode = this; // from now on the game calls update() and layout() here
  }
  leave() {
    const {
      app: { stage, game },
      race,
      was,
    } = this;
    this.closed = true;
    for (const m of this.hung) m.visible = true;
    race.cars.forEach((v, i) => {
      v.model.U.uMelt.value = was.melt[i];
    });
    this.sight(1);
    this.forget();
    this.press.dispose();
    Object.assign(stage, {
      views: was.views,
      inset: was.inset,
      scale: was.scale,
      adaptive: was.adaptive,
      still: false,
      fine: 0,
      onContextRestored: null,
    });
    stage.resize();
    race.layout(); // the window may have been turned in the meantime
    race.mirror(this.player, 0);
    this.dress(race.seen || race.live); // flames and glows turn back to the driver's camera
    game.mode = was.mode;
  }
  /** A picture that stands still may be as sharp as the screen can show it. While it moves it goes back to what the machine managed in the race. */
  sharpen() {
    const { stage } = this.app,
      most = quality.tier === 'low' ? 2.4e6 : 4.2e6,
      screen = devicePixelRatio || 1;
    stage.fine = clamp(Math.sqrt(most / (innerWidth * innerHeight)), quality.dpr, 3);
    stage.resize();
    this.quick = Math.min(1, (this.was.scale * Math.min(screen, quality.dpr)) / Math.min(screen, stage.fine));
    this.fine = null;
  }
  /** Wet roads mirror from where the car is, not from where the driver was looking. */
  shine() {
    const { race, player } = this,
      { stage } = this.app,
      m = race.world.mirror ? race.world.mirror(player) : race.world.v.mirror;
    if (!m) return;
    if (typeof m === 'object') {
      stage.setReflection(m);
      return;
    }
    const f = race.track.at(player.s, race.track.constructor.frame());
    stage.setReflection({ point: f.p.clone(), normal: f.u.clone(), amount: m });
  }

  // ── the camera ─────────────────────────────────────────────────────────────
  /** Measure the cars, find out what stands around them, and begin where the race camera is. */
  walkers() {
    const { race, own } = this,
      { stage } = this.app;
    const others = race.cars.filter(v => v !== own && v.model.root.visible);
    stage.scene.updateMatrixWorld();
    const mine = bodyBox(own.model.root);
    this.cars = [{ ...mine, view: own }, ...others.map(v => ({ ...bodyBox(v.model.root), view: v }))];
    const { min, max } = mine;
    this.corners = [0, 1, 2, 3, 4, 5, 6, 7].map(i => {
      const corner = new THREE.Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z);
      return corner.applyMatrix4(mine.matrix);
    });
    this.focus = { point: mine.middle, deep: 2.3, car: true };
    const turn = new THREE.Quaternion().setFromRotationMatrix(_m.extractRotation(mine.matrix));
    const orbit = (this.orbit = new Orbit({ centre: mine.middle, turn, half: mine.half }));
    // the cars are not walls: the others go in as boxes, and the pickups are hidden anyway
    const skip = [own.model.root, ...others.map(v => v.model.root), race.pickups?.group].filter(Boolean);
    orbit.among(collect({ scene: stage.scene, middle: mine.middle, skip, fields: race.world.fields, boxes: this.cars.slice(1) }));
    const from = race.live[0],
      aspect = from.aspect;
    orbit.from(from, aspect);
    this.aspect = aspect;
    this.pose();
  }
  /** Walk to a good first picture: the front quarter that shows the slide, in the light,
   *  where nothing stands between the lens and the wheels and nothing stands right in front of the lens. */
  pose() {
    const { orbit, player } = this;
    const nose = Math.atan2(player.fwd.x, player.fwd.z),
      sun = G.uSunDir.value,
      slide = Math.sign(player.slip || 0);
    const long = Math.max(...orbit.half.toArray()) / 2.4; // a bus needs a larger frame than a coupe
    const arm = 7 * long;
    let best = { yaw: nose, pitch: 9 * DEG },
      most = -1e9;
    for (const side of [1, -1])
      for (const turn of [30, 40, 52, 66])
        for (const pitch of [9, 17]) {
          const yaw = nose + side * turn * DEG;
          const dir = heading(yaw, pitch * DEG, _a);
          const room = orbit.solid.ray(orbit.centre, dir, arm, 0.3);
          const eye = _b.copy(orbit.centre).addScaledVector(dir, room);
          let score = (room / arm) * 2;
          score += this.inView(eye) * 2.4;
          score -= Math.min(2, this.clutter(eye, dir, room) * 0.4);
          score += (sun.x * dir.x + sun.z * dir.z) * 0.35;
          score += side === -slide ? 0.3 : 0;
          score -= Math.abs(wrapAngle(yaw - orbit.at.yaw)) * 0.08; // a short walk is better than a long one
          score -= Math.abs(turn - 40) * 0.004 + (pitch - 9) * 0.03;
          if (score > most) {
            most = score;
            best = { yaw, pitch: pitch * DEG };
          }
        }
    const yaw = orbit.at.yaw + clamp(wrapAngle(best.yaw - orbit.at.yaw), -2.5, 2.5);
    Object.assign(orbit.to, { yaw, pitch: best.pitch, scope: 4.1 * long, lens: LENS.plain, x: PLAIN[0], y: PLAIN[1], roll: 0 });
    orbit.speed = 3.6;
    if (calm()) Object.assign(orbit.at, orbit.to); // no travelling for those who would rather not
  }
  /** How many lines of sight end close to the lens, out of 30: a lamp post, a trunk or a wall that would fill the front of the picture.
   *  It looks far to both sides, because a postcard shows much more of the road than a plain picture does.
   *  eye: where the camera would stand. back: the direction from the car to it. far: how far away the car is. */
  clutter(eye, back, far) {
    const { solid } = this.orbit,
      near = far * 0.6,
      { matrix, half } = this.cars[0];
    const above = _above.setFromMatrixColumn(matrix, 1).normalize(); // away from the ground the car stands on
    const right = _right.crossVectors(UP, back).normalize(),
      up = _up.crossVectors(back, right);
    let hits = 0;
    // four fans of lines: along the horizon, below it, down to the top of a low wall, and above it. [how high, how wide in degrees, how many]
    for (const [rise, wide, lines] of [
      [0.07, 56, 13],
      [-0.1, 40, 5],
      [-0.28, 45, 7],
      [0.22, 40, 5],
    ]) {
      for (let i = 0; i < lines; i++) {
        const turn = ((i / (lines - 1)) * 2 - 1) * wide * DEG;
        _c.copy(back).multiplyScalar(-Math.cos(turn)).addScaledVector(right, Math.sin(turn)).addScaledVector(up, rise).normalize();
        const free = solid.ray(eye, _c, near, 0.25);
        const high = above.dot(back) * far + above.dot(_c) * free + half.y; // how far above that ground the line ended
        if (free < near - 0.01 && high > 0.8) hits++; // lower than this it is the ground, or a pebble
      }
    }
    return hits;
  }
  /** How much of the car can be seen from here, 0 to 1: four wheels, four lamps and the roof. */
  inView(eye) {
    const { min, max, matrix } = this.cars[0],
      spots = [[0.5, 0.95, 0.5]];
    for (const x of [0.08, 0.92]) for (const z of [0.18, 0.82]) spots.push([x, 0.2, z]);
    for (const x of [0.1, 0.9]) for (const z of [0.02, 0.98]) spots.push([x, 0.5, z]);
    const seen = spots.filter(([x, y, z]) => {
      _c.set(min.x + (max.x - min.x) * x, min.y + (max.y - min.y) * y, min.z + (max.z - min.z) * z)
        .applyMatrix4(matrix)
        .sub(eye);
      const far = _c.length();
      return this.orbit.solid.ray(eye, _c.multiplyScalar(1 / far), far, 0) > far - 0.1;
    });
    return seen.length / spots.length;
  }
  /** Look at a point of the picture (x, y from -1 to 1): what is there is sharp from now on. */
  point(x, y) {
    const { orbit } = this,
      dir = orbit.through(x, y, _b);
    const met = this.cars.map(c => ({ c, far: throughBox(c, orbit.eye, dir) })).filter(o => o.far < 1e8);
    const car = met.sort((a, b) => a.far - b.far)[0]; // the nearest car on that line, if any
    const far = orbit.solid.ray(orbit.eye, dir, 90, 0);
    this.focus =
      car && car.far < far + 0.6
        ? { point: car.c.middle, deep: 2.3, car: true }
        : { point: orbit.eye.clone().addScaledVector(dir, far), deep: clamp(far * 0.1, 0.35, 6) };
    if (this.blur < 0.3) this.blur = 0.55; // pointing at something means wanting to see it
    this.wake();
  }
  /** Blur, from 0 to 1. */
  set blur(v) {
    this.soft = v;
    this.wake(true);
  }
  get blur() {
    return this.soft;
  }
  /** The blur of a real lens: it grows with the glass, and with how close the picture is. */
  glass() {
    const { orbit, view, blur } = this;
    if (blur < 0.02) {
      view.fx.focus = null;
      return;
    }
    const far = Math.max(0.4, orbit.depth(this.focus.point));
    const high = 2 * far * orbit.tan; // metres of picture, top to bottom, where it is sharp
    const size = (blur * blur * GLASS) / (2 * high),
      radius = Math.min(SOFTEST, size);
    view.fx.focus = { distance: far, amount: Math.min(1, blur * 3), depth: Math.min(this.focus.deep, far * 0.42), radius, strength: size / radius };
  }
  /** A long lens brings far things close: they need their better models as well. */
  sight(k) {
    if (Math.abs(k - this.reach) < 0.05) return;
    this.reach = k;
    this.lods ||= this.race.world.fields.map(f => ({ f, to: f.lods.map(l => l.to) }));
    for (const { f, to } of this.lods)
      f.lods.forEach((l, i) => {
        l.to = to[i] * k;
      });
    this.forget();
  }
  /** The scattered things only look again when the camera moves. Turning the lens has to count too. */
  forget() {
    for (const f of this.race.world.fields) f.key = '';
  }

  // ── every frame ────────────────────────────────────────────────────────────
  /** The picture has changed: draw it again. rush: quickly rather than finely, because more is coming. */
  wake(rush = false) {
    this.awake = REST;
    this.nth = -SETTLE;
    if (rush) this.rush = 0.1;
  }
  /** Where the picture is on the screen, in CSS pixels. */
  window({ x, y, w, h }) {
    const W = innerWidth,
      H = innerHeight;
    this.box = { x, y, w, h };
    this.view.rect = [x / W, 1 - (y + h) / H, w / W, h / H];
    this.aspect = w / h;
    this.wake();
  }
  update(dt) {
    const {
        app: { stage, fx },
        race,
        orbit,
        camera,
        was,
      } = this,
      tan = orbit.tan,
      wide = orbit.aspect;
    this.app.game.slowFor = 0; // a slow picture says nothing about how well the race runs (see Game.watch)
    this.screen?.frame(dt);
    orbit.update(dt, this.aspect);
    if (orbit.moving > 3e-4) this.wake(orbit.moving > 0.006);
    this.awake -= dt;
    this.rush -= dt;
    if (this.awake < 0) {
      stage.views = [];
      return;
    } // nothing moves: the last picture stays on the screen, and the machine can rest
    const fine = this.rush < 0; // the hand has let go: now it may take its time
    if (fine !== this.fine) {
      if (this.fine === false) this.quick = stage.scale;
      this.fine = fine;
      stage.scale = fine ? 1 : this.quick;
      stage.adaptive = was.adaptive && !fine;
    }
    if (camera.view) camera.clearViewOffset();
    orbit.write(camera);
    this.glass();
    this.expose(fine ? this.nth++ : -1);
    this.sight(clamp(Math.tan(LENS.plain / 2) / orbit.tan, 1, 3));
    if (Math.abs(orbit.tan - tan) > 1e-4 || wide !== orbit.aspect) this.forget();
    stage.views = [this.view];
    this.dress([camera]);
  }
  /** The nth exposure of a picture that stands still is taken a fraction of a pixel aside, and laid over the others. */
  expose(nth) {
    this.press.nth = nth;
    this.frames++;
    if (nth >= EXPOSURES) this.awake = 0; // it will not get any better
    if (nth < 1) return;
    const {
        camera,
        app: { stage },
        view: { rect, fx },
      } = this,
      w = Math.max(2, Math.round(rect[2] * stage.pw)),
      h = Math.max(2, Math.round(rect[3] * stage.ph));
    camera.setViewOffset(w, h, ((nth * 0.7549) % 1) - 0.5, ((nth * 0.5698) % 1) - 0.5, w, h);
    if (fx.focus) {
      const k = 0.9 + 0.2 * ((nth * 0.618) % 1);
      fx.focus.radius *= k;
      fx.focus.strength /= k;
    } // the blur is made of rings of dots: they move as well
  }
  /** Everything that turns towards the camera, or is only drawn where it looks. */
  dress(cameras) {
    const { race } = this,
      S = race.session;
    race.world.update(0, { cameras, cars: S.cars, player: this.player, session: S, race });
    this.app.fx?.update(0, cameras);
  }
  layout() {
    this.sharpen();
    this.screen?.resize();
  }

  // ── the picture ────────────────────────────────────────────────────────────
  set look(id) {
    this.press.look = last.look = id;
    this.awake = REST;
  }
  get look() {
    return this.press.look;
  }
  /** 'picture' or 'card'. */
  setKind(kind) {
    this.kind = last.kind = kind;
  }
  /** Put the car where this kind of picture has room for it. What the player has changed since then stays changed. */
  compose(tall) {
    const card = this.kind === 'card',
      key = card ? (tall ? 'tall card' : 'card') : 'picture';
    if (key === this.composed) return;
    this.composed = key;
    const { to } = this.orbit,
      was = this.rest;
    const rest = card ? this.place(cardLayout(this.world, tall)) : PLAIN;
    to.x = clamp(to.x + rest[0] - was[0], -0.85, 0.85);
    to.y = clamp(to.y + rest[1] - was[1], -0.85, 0.85);
    to.scope = clamp((to.scope * rest[2]) / was[2], SCOPE.near, SCOPE.far);
    this.rest = rest;
    // A car high up in the picture is seen from low down. The ground is in the way of that: look down more steeply instead
    const dip = Math.atan(to.y * this.orbit.optics(this.aspect).tan);
    to.pitch -= this.tipped;
    this.tipped = Math.max(0, dip + LOWEST - to.pitch);
    to.pitch += this.tipped;
  }
  /** Where the car goes on a card, and how much wider the view has to be for it to fit there: [x, y, wider]. */
  place({ window: [wx, wy, ww, wh], room: [rx, ry, rw, rh] }) {
    const plain = this.orbit.to.scope / this.rest[2]; // the view without what the last card did to it
    const [across, down, offX, offY] = this.orbit.share(this.corners, plain, ww / wh);
    const wider = clamp(Math.max((across * ww) / rw, (0.8 * down * wh) / rh), 0.6, 2.4); // the box is measured, and a car is lower than its box
    const x = ((rx + rw / 2 - wx) / ww) * 2 - 1,
      y = 1 - ((ry + rh / 2 - wy) / wh) * 2; // the middle of the room, as the camera counts
    return [x - offX / wider, y - offY / wider, wider];
  }
  get pixels() {
    return [this.box.w, this.box.h];
  }
  /** The shape of the card on this screen, and where its photograph goes. */
  card(tall) {
    return cardLayout(this.world, tall);
  }
  /** Make the finished picture. Resolves with { blob, name, canvas, ms }. */
  take({ tall = false } = {}) {
    if (this.camera.view) this.camera.clearViewOffset();
    this.orbit.write(this.camera);
    this.glass();
    this.wake();
    return develop(this, { tall });
  }
}

/** The solid part of a car as a box in its own space: glass, flames and shadows do not count. */
function bodyBox(root) {
  const inv = root.matrixWorld.clone().invert(),
    box = new THREE.Box3();
  root.traverseVisible(o => {
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!o.isMesh || !o.geometry || !m || m.transparent || m.depthWrite === false || m.blending !== THREE.NormalBlending) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.union(_box.copy(o.geometry.boundingBox).applyMatrix4(_m.multiplyMatrices(inv, o.matrixWorld)));
  });
  if (box.isEmpty() || box.max.x - box.min.x > 5 || box.max.z - box.min.z > 9)
    box.set(new THREE.Vector3(-1, 0, -2.2), new THREE.Vector3(1, 1.4, 2.2));
  const middle = box.getCenter(new THREE.Vector3()),
    half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5),
    matrix = root.matrixWorld.clone();
  return { matrix, min: box.min.clone(), max: box.max.clone(), half, middle: middle.applyMatrix4(matrix) };
}
/** How far along a line a car's box is met, or 1e9. */
function throughBox({ matrix, min, max }, from, dir) {
  const inv = _m.copy(matrix).invert(),
    o = from.clone().applyMatrix4(inv),
    d = dir.clone().transformDirection(inv);
  let near = 0,
    far = 1e9;
  for (const k of ['x', 'y', 'z']) {
    const a = (min[k] - o[k]) / d[k],
      b = (max[k] - o[k]) / d[k];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near <= far ? near : 1e9;
}
