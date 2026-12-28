// The end of the climb. You have won. The road goes on, and there is a car off it with its lights on.
// Nothing makes you stop. You can drive past for as long as you like. Only stopping moves the story.
import * as THREE from 'three';
import { SCENES } from '../story/script.js';
import { eventById } from '../story/campaign.js';
import { propMaterial } from '../world/kit.js';
import { save } from '../core/save.js';
import { damp, ease, lerp, sat, smooth } from '../core/math.js';
import { Track } from '../track/track.js';
import { ShotCam } from './camera.js';
import { Race } from './race.js';
import { eventConfig } from './goals.js';

const UP = new THREE.Vector3(0, 1, 0);
const v3 = () => new THREE.Vector3();
const NEAR = 42; // metres either side of the stranded car where braking means "stop here"

/** Hatch the bird behind the loading cloth, out of sight: building it when the egg cracks would stop the picture at the worst moment. */
export async function nest({ stage }) {
  try {
    const { Sunbird } = await import('../world/props/sunbird.js'),
      bird = new Sunbird();
    stage.scene.add(bird.group);
    bird.update(1 / 60, 0, stage.views[0].camera);
    await stage.compile();
    bird.group.removeFromParent();
    return bird;
  } catch (e) {
    console.warn('sunbird:', e.message);
    return null;
  }
}

/** The summit is won, but nobody has stopped for the lights in the snow yet: the story is not over. */
export const unfinished = save => {
  const e = save.event('kilele-2');
  return !!e.done && !e.feathers[2];
};

/**
 * For whoever won the summit and then left: the free road above it again, in the morning that the race ended in. No lights, no laps and no race with Kivuli:
 * the car off the road is still there, and so is the brake. Resolves with { stopped: true } when the egg has hatched (the win was there already; the third
 * feather and its shilingi are written down here), or with { left: 'quit' } when the driver left again. Either way the menu's picture is up and uncovered.
 */
export async function ledge(game) {
  const { app } = game,
    { save, stage, ui } = app,
    ev = eventById('kilele-2');
  for (;;) {
    await game.load(ev.world, ev.variant, { title: 'Above the summit', line: 'The road goes on' });
    const world = game.world,
      bird = await nest(game);
    try {
      if (world.v.stages) game.relight();
      const race = (game.race = new Race(app, world, eventConfig(ev, save, save.data.car)));
      await race.prepare();
      game.weather();
      // the sun came up during the race: it is up
      const morning = (world.v.stages || [])
        .slice()
        .sort((a, b) => a.at - b.at)
        .at(-1);
      if (morning) {
        stage.setAtmosphere(morning.atmosphere, 0);
        if (morning.lights !== undefined) race.lit_ = morning.lights;
        stage.refreshEnvironment?.();
        for (const s of race.systems) if (Array.isArray(s.list) && 'far' in s) s.i = s.list.length;
      }
      const me = race.session.player,
        track = world.track,
        had = save.event(ev.id).feathers;
      me.put(track.wrap(track.sAt(world.def.ledge?.at ?? 2.4) - 330), 0, 34, 0);
      me.warmth = 0.5;
      race.session.time = 30; // the race is long over: its goal is not shown again
      race.cams?.forEach((c, i) => c.snap?.(race.session.players[i]));
      const out = { won: true, feathers: [true, !!had[1], false], extra: race.extra };
      const told = summit(game, race, out, bird, () => game.hatched(), { back: true });
      ui.unwipe();
      await told;
      if (out.left === 'restart') continue;
      return out.left ? { left: out.left } : { stopped: true };
    } finally {
      bird?.dispose();
    }
  }
}

/** bird: from nest(). Yours to throw away afterwards. won(): called when you have stopped, before the long part: write that down now.
 *  back: the driver has been up here before and left (see ledge): nobody cheers, and the hint comes one pass sooner. */
export async function summit(game, race, out, bird = null, won = () => {}, { back = false } = {}) {
  const { app, world } = game;
  const { ui, audio, input, stage, fx } = app;
  const S = race.session,
    me = S.player,
    track = world.track;
  const spot = { at: 2.4, side: 1, past: 4.5, drop: 1.4, ...world.def.ledge };
  const mine = race.cars.find(v => v.sim === me);
  const kv = race.cars.find(v => v.sim.carId === 'kivuli' && !v.sim.isPlayer);
  const s0 = track.sAt(spot.at),
    side = spot.side;
  const f0 = track.at(s0, Track.frame()),
    edge = side > 0 ? f0.wr : f0.wl;

  // ── Free road: the race is over, the mountain is yours ────────────────────
  race.mode2 = 'free';
  race.keep = true;
  race.resolve = null;
  race.extra.failed = false;
  race.cfg.kind = S.kind = 'free';
  race.hudGone = true;
  // the race display has said its last word. This road needs one that still passes on the radio, and that has room for two thumbs
  for (const h of race.huds) h.destroy();
  race.huds = [(race.director.hud = ui.hud(0, { mode: 'free', touch: input.last === 'touch' }))];
  race.huds[0].visible(true);
  Object.assign(me, { finished: false, auto: false, input: { steer: 0, gas: 1, brake: 0, drift: false, boost: false } });
  S.drivers.length = 0;
  S.laps = 999;
  S.keepDriving = true;
  race.free();
  input.enabled = true;
  race.director.load('kilele-2:free');
  race.director.fire(back ? 'back' : 'finish');
  audio.music.play('summit', { fade: 3, intensity: 0.2 });

  // ── Places. Everything is measured from the stranded car: metres along the road, metres toward its side, height ──
  const at = (ds, d, h = 0) => track.toWorld(track.wrap(s0 + ds), d * side, h, v3());
  const along = (ds, yaw = 0, pitch = 0, roll = 0) => {
    const f = track.at(track.wrap(s0 + ds), Track.frame());
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.r, f.u, f.t.clone().negate()));
    return q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')));
  };
  const lost = { p: at(0, edge + spot.past, -spot.drop), q: along(0, -side * 0.95, -0.34, side * 0.2) };
  const lip = { p: at(4.5, edge - 0.5, 0.5), q: along(4.5, -side * 0.5, 0.24, side * 0.08) };
  const home = { p: at(8.5, 6.4, 0), q: along(8.5, side * 0.06) };

  // ── The stranded car, its hazard lights, and the light they throw on the snow ──
  // The effects have one real light that is always in the scene, and the story borrows it. A light of its own would make the graphics card
  // rebuild every material in the world, in the middle of the scene.
  let rescue = 0,
    clock = 0;
  const pull = v3(),
    was = v3(),
    bulb = fx?.bulb,
    usual = bulb && { distance: bulb.distance, decay: bulb.decay };
  if (bulb) Object.assign(bulb, { distance: 60, decay: 1.4 });
  if (kv) {
    Object.assign(kv.sim, { hidden: false, out: true, retire: 0 });
    kv.update = () => {};
    was.copy(lost.p);
  }
  const strand = dt => {
    if (!kv) return;
    clock += dt;
    const { root } = kv.model,
      k = ease.inOut(sat(rescue)),
      a = 1 - k,
      free = rescue >= 1;
    root.visible = true;
    root.position
      .set(0, 0, 0)
      .addScaledVector(lost.p, a * a)
      .addScaledVector(lip.p, 2 * a * k)
      .addScaledVector(home.p, k * k);
    k < 0.5 ? root.quaternion.copy(lost.q).slerp(lip.q, smooth(0, 0.5, k)) : root.quaternion.copy(lip.q).slerp(home.q, smooth(0.5, 1, k));
    const moved = root.position.distanceTo(was);
    was.copy(root.position);
    kv.spin = (kv.spin || 0) + moved / 0.33;
    if (!free && Math.sin(clock * 8.5) > 0) fx?.lamp(root.position.x, root.position.y + 1.3, root.position.z, 1, 0.254, 0.01, 90);
    kv.goldK = damp(kv.goldK || 0, kv.goldTo || 0, 1.1, dt);
    kv.model.set({
      hazard: free ? 0 : 1,
      lights: free ? 0.55 : 0,
      gold: kv.goldK,
      steer: (1 - k) * 0.3 * side,
      spin: kv.spin,
      brake: 0,
      boost: 0,
      egg: 0,
      crack: 0,
      dirt: 0,
      ghost: 0,
      time: clock,
      dt,
    });
    if (!free && Math.random() < dt * (rescue > 0 ? 60 : 8))
      fx?.spawn('snow', root.position.x, root.position.y + (rescue > 0 ? 0.2 : 1), root.position.z, 0, rescue > 0 ? 2.4 : 1.2, 0, {
        n: rescue > 0 ? 2 : 1,
        size: 0.55,
        life: 1.2,
        spread: 1.5,
      });
  };

  // ── A small film crew: one camera, one clock ──────────────────────────────
  const film = new ShotCam(innerWidth / innerHeight),
    view = race.views[0],
    timers = [];
  let cine = null,
    shot = null,
    shotT = 0,
    act = null,
    lens = 0,
    lensTo = 0,
    bars = 0;
  const wait = secs => new Promise(done => timers.push({ left: secs, done }));
  const cut = next => {
    const p = q => (q.isVector3 ? { world: q } : q);
    shot = { ease: 'inOut', ...next, from: p(next.from), to: p(next.to || next.from), look: p(next.look), lookTo: p(next.lookTo || next.look) };
    shotT = 0;
    cine = film.cam;
    roll(0);
  };
  const roll = dt => {
    if (!shot) return;
    shotT += dt;
    lens = damp(lens, lensTo, 3.4, dt);
    film.shift = lens;
    film.frame(track, shot, shotT / shot.secs, me);
  };
  /** the conversation covers the lower third, so the lens slides up to keep the picture above it */
  const talk = async id => {
    lensTo = 0.15;
    await ui.go('scene', { lines: SCENES[id].lines, place: 'live', id });
    lensTo = 0;
  };
  const park = (ds, d, v = 0) =>
    Object.assign(me, {
      s: track.wrap(s0 + ds),
      d: d * side,
      y: 0,
      vy: 0,
      psi: 0,
      phi: 0,
      v,
      falling: 0,
      grounded: true,
      drifting: false,
      trick: null,
      ghosted: 0,
      spinT: 0,
      boostAmt: 0,
      kick: 0,
      sunT: 0,
      steer: 0,
      brake: 0,
      frozen: true,
    });

  let passes = 0,
    near = false,
    hold = 0,
    stopped = null;
  const found = new Promise(done => {
    stopped = done;
  });
  const look = dt => {
    const g = track.gap(me.s, s0),
      close = Math.abs(g) < NEAR;
    if (g < 150 && g > 0 && !near) {
      near = true;
      race.director.fire('lights:' + ++passes);
      if (passes > (back ? 1 : 2)) race.huds[0]?.say?.('Hold the brake to stop', { kind: 'note' });
    }
    if (near && g < -NEAR - 6) {
      near = false;
      race.director.fire('drove-on:' + passes);
    } // not while stopping here would still count
    if (close && me.brake > 0.3) me.v = me.v < 1.6 ? 0 : me.v * (1 - dt * 0.9); // here, braking always means stop and never reverse
    hold = close && me.speed < 2.2 ? hold + dt : 0;
    if (hold > 0.45 && !me.falling) {
      const done = stopped;
      stopped = null;
      me.frozen = true;
      done();
    }
  };

  const drive = race.update.bind(race);
  race.override = () => cine;
  game.mode = {
    layout() {
      race.layout();
      film.cam.aspect = innerWidth / innerHeight;
    },
    update(dt) {
      drive(dt);
      if (race.paused) return;
      strand(dt);
      if (stopped) return look(dt);
      act?.(dt);
      roll(dt);
      view.fx.letterbox = bars = damp(bars, 1, 3, dt);
      for (const t of [...timers])
        if ((t.left -= dt) <= 0) {
          timers.splice(timers.indexOf(t), 1);
          t.done();
        }
    },
  };
  // the pause menu works up here as well. Whoever leaves has won the race all the same, and still has one feather to find
  const left = await Promise.race([
    found,
    new Promise(done => {
      game.leave = done;
    }),
  ]);
  game.leave = null;
  if (left) {
    race.director.stop();
    await ui.wipe(race.cfg.world);
    game.mode = race.override = null;
    if (bulb) Object.assign(bulb, usual);
    if (left.type === 'quit') {
      await game.showBackdrop();
      ui.unwipe();
    }
    return Object.assign(out, { told: true, left: left.type });
  }
  out.extra.stopped = true;
  out.feathers[2] = true;
  out.told = true;
  won();

  // ── 1. You stopped ────────────────────────────────────────────────────────
  race.director.stop();
  race.hideHud();
  input.enabled = false;
  race.phase = 'cut';
  race.extra.stopped = true;
  audio.music.stop?.(2.5);
  audio.duck?.(0.3, 1);
  if (kv) race.cfg.trick = null;
  park(8, 5.4);
  // both cars stay in the picture for as long as the talking takes: yours on the left, the lost one on the right, above the speaker's portrait
  cut({ from: at(-13, 3, 1.9), to: at(-11, 4.2, 1.5), look: at(3, edge - 0.9, 0), lookTo: at(3, edge - 0.4, -0.1), fov: 40, secs: 14 });
  await wait(2);
  await talk('kilele-2:stop');

  // ── 2. The rope that was always behind the seat ───────────────────────────
  const ropeGeo = new THREE.TubeGeometry(new THREE.LineCurve3(v3(), new THREE.Vector3(0, 0, 1)), 18, 0.042, 6);
  const threads = ropeGeo.attributes.position.count,
    hemp = new THREE.Color('#d9a441').toArray();
  ropeGeo.setAttribute(
    'color',
    new THREE.BufferAttribute(
      Float32Array.from({ length: threads * 3 }, (_, i) => hemp[i % 3]),
      3,
    ),
  );
  ropeGeo.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(threads * 4), 4));
  const rope = new THREE.Mesh(ropeGeo, propMaterial()); // the material everything by the road is made of, so there is nothing to build
  const straight = ropeGeo.attributes.position.array.slice(),
    A = v3(),
    B = v3(),
    C = v3(),
    Q = new THREE.Quaternion(),
    Z = new THREE.Vector3(0, 0, 1);
  rope.castShadow = true;
  rope.frustumCulled = false;
  stage.scene.add(rope);
  const tie = slack => {
    A.copy(me.pos).addScaledVector(me.fwd, -2.05).addScaledVector(me.up, 0.42);
    B.set(0, 0.36, -2.15).applyQuaternion(kv.model.root.quaternion).add(kv.model.root.position);
    const L = C.copy(B).sub(A).length(),
      pos = ropeGeo.attributes.position.array;
    Q.setFromUnitVectors(Z, C.divideScalar(L));
    for (let i = 0; i < pos.length; i += 3) {
      const z = straight[i + 2];
      C.set(straight[i], straight[i + 1], z * L)
        .applyQuaternion(Q)
        .add(A);
      pos[i] = C.x;
      pos[i + 1] = C.y - Math.sin(z * Math.PI) * slack;
      pos[i + 2] = C.z;
    }
    ropeGeo.attributes.position.needsUpdate = true;
  };
  audio.play('rope');
  cut({ from: at(8, -5.4, 1.5), to: at(13.5, -5.8, 1.35), look: at(3.4, 7.6, 0.4), lookTo: at(12.4, 5.8, 0.6), fov: 46, secs: 5.6 }); // from the side: the rope is what this picture is about
  let tow = 0;
  act = dt => {
    // slack for a second, then three and a half seconds of a car coming back out of the snow
    tow += dt;
    rescue = sat((tow - 1.1) / 3.6);
    const go = ease.inOut(rescue),
      v = rescue > 0 && rescue < 1 ? 5 : 0;
    park(8 + go * 9.6, 5.4, v);
    me.rpm = rescue > 0 && rescue < 1 ? 0.62 : 0.12;
    me.wheelSpin += v * 2.2 * dt; // the tyres turn faster than the car moves
    if (kv) tie((1 - sat(tow / 1.1)) * 0.42 + 0.03);
    if (v && fx)
      for (const x of [-0.8, 0.8])
        if (Math.random() < dt * 40) {
          pull.copy(me.pos).addScaledVector(me.fwd, -1.4).addScaledVector(C.crossVectors(me.fwd, me.up), x);
          fx.spawn('snow', pull.x, pull.y + 0.15, pull.z, -me.fwd.x * 5, 2.2, -me.fwd.z * 5, { n: 1, size: 0.5, life: 0.9, spread: 0.6 });
        }
  };
  await wait(5.3);
  rescue = 1;
  act = null;
  park(17.6, 5.4);
  stage.scene.remove(rope);
  ropeGeo.dispose();
  cut({ from: at(7, -6.4, 1.1), to: at(8.6, -5.2, 1.2), look: at(12.6, 6, 0.75), fov: 34, secs: 12 });
  await wait(0.7);
  await talk('kilele-2:pulled');

  // ── 3. It never wanted speed. It wanted warmth ────────────────────────────
  mine.model.root.updateMatrixWorld(true);
  const egg = mine.model.egg ? mine.model.egg.getWorldPosition(v3()) : me.pos.clone().addScaledVector(UP, 0.9);
  const right = v3().crossVectors(me.fwd, UP).normalize();
  const beside = (r, u, f) => egg.clone().addScaledVector(right, r).addScaledVector(UP, u).addScaledVector(me.fwd, f);
  audio.music.play('hatch', { fade: 0.5 });
  audio.play('eggCrack');
  cut({ from: beside(-0.35, 0.62, 2.7), to: beside(-0.3, 0.4, 1.5), look: beside(0.2, 0, 0), lookTo: beside(0.06, 0, 0), fov: 34, secs: 6.5 });
  let warm = 0;
  const calm = save.data.settings.reducedFlashes ? 0.35 : 1;
  const draw = mine.update.bind(mine);
  mine.update = (dt, o) => draw(dt, { ...o, lights: 0, crack: smooth(1.5, 6, warm) });
  act = dt => {
    warm += dt;
    me.warmth = lerp(0.3, 1, sat(warm / 5));
    view.fx.flash = smooth(5.6, 6.4, warm) * calm;
  };
  await wait(6.5);

  // ── 4. The Sunbird ────────────────────────────────────────────────────────
  mine.update = draw;
  if (mine.model.egg) mine.model.egg.visible = false;
  let age = 0;
  if (bird) {
    bird.group.position.copy(egg);
    bird.group.quaternion.copy(along(17.6, side * 2.1)); // facing the lens
    bird.yaw = new THREE.Euler().setFromQuaternion(bird.group.quaternion, 'YXZ').y;
    bird.climb = 0;
    bird.flyTo(null).pose('hatch');
    stage.scene.add(bird.group);
  }
  if (bulb) Object.assign(bulb, { distance: 220, decay: 1.2 }); // from here on the whole ridge is lit by the bird
  const heart = egg.clone(),
    gaze = egg.clone();
  fx?.burst('sunbirdIgnite', egg, { size: 1.1 });
  fx?.weather('feathers', 0.7, 4);
  if (world.def.variants.hatched) stage.setAtmosphere(world.def.variants.hatched.atmosphere, 7);
  if (kv) kv.goldTo = 1;
  const wing = (pts, speed, name = 'fly') => {
    // take the bird up off its hover and send it along a path
    bird.group.position.y += bird.model.position.y;
    bird.model.position.y = 0;
    bird.pose(name, 1.2).flyTo(pts, { speed });
  };
  const ring = (ds, d, r, y0, y1, turns = 1.6) =>
    Array.from({ length: 15 }, (_, i) => {
      const a = (i / 14) * turns * Math.PI * 2;
      return at(ds + Math.sin(a) * r, d + Math.cos(a) * r, lerp(y0, y1, i / 14));
    });
  act = dt => {
    age += dt;
    me.warmth = damp(me.warmth, 0, 0.6, dt);
    if (bird) {
      bird.update(dt, undefined, film.cam);
      heart.copy(bird.heart);
      if (bird.hatchT < 0) {
        bird.group.position.y += bird.model.position.y;
        bird.model.position.y = 0;
      } // hatched: stay up there, however long the talking takes
    }
    gaze.lerp(pull.copy(heart).addScaledVector(UP, 1), 1 - Math.exp(-3 * dt)); // the lens follows, a little late
    fx?.lamp(heart.x, heart.y, heart.z, 1, 0.54, 0.068, 210 * smooth(0, 1.4, age));
    view.fx.flash = Math.max(0, (view.fx.flash || 0) - dt * 1.1);
  };
  cut({ from: at(11.4, -7.6, 0.95), to: at(10.6, -9, 1.3), look: at(15.2, 6, 1.4), lookTo: at(15.6, 6, 4.4), fov: 46, fovTo: 54, secs: 5 });
  await wait(4.6);
  // she sees it from below, wings right across the sky
  cut({ from: at(8.6, -3.4, 0.8), to: at(9.2, -4.4, 0.9), look: gaze, fov: 58, secs: 12 });
  await talk('kilele-2:hatch');
  if (bird)
    wing(
      [
        bird.group.position.clone().addScaledVector(UP, bird.model.position.y),
        at(24, 1, 11),
        at(34, -12, 16),
        at(20, -26, 19),
        at(0, -20, 18),
        at(-14, 0, 15),
        at(-20, 14, 14),
      ],
      13,
    );
  await wait(2.1);
  // the two cars nose to tail, and behind them the bird, going round and round as if it had all the time in the world
  if (bird) {
    bird.group.position.copy(at(-22, 22, 9));
    wing(ring(-30, 8, 15, 9, 12, 5), 12, 'glide');
  }
  cut({ from: at(26, -0.6, 0.85), to: at(24.6, 0.8, 1), look: at(12, 6.4, 1.5), lookTo: at(12, 6.4, 1.7), fov: 42, secs: 16 });
  await talk('kilele-2:after');
  if (bird) {
    bird.group.position.copy(at(6, 14, 7));
    wing([at(6, 14, 7), at(20, 6, 8), at(44, 0, 12), at(80, 4, 24), at(130, 18, 48), at(190, 30, 86), at(260, 30, 130)], 20);
  }
  cut({ from: at(2.4, -2.8, 1.3), to: at(1, -3.6, 1.9), look: at(15, 5.2, 2.4), lookTo: heart, fov: 48, fovTo: 42, secs: 3.4 });
  await wait(3.9);

  // ── 5. Wipe to the road above the summit ──────────────────────────────────
  await ui.wipe('nyota');
  game.mode = null;
  race.override = null;
  film.shift = 0;
  if (bulb) Object.assign(bulb, usual);
  bird?.group.removeFromParent();
  fx?.weather(null, 0, 0);
  audio.duck?.(0, 1);
  await game.showBackdrop?.();
  ui.unwipe();
  return out;
}
