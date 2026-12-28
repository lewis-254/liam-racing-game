// Old friends on the move: the Alfajiri on rails of light, matatus that have learned to fly, dhows on the sea of cloud,
// and flamingos that rise under the star elephant.
import * as THREE from 'three';
import { Train, RailPath, Fleet, matatu, dhow } from '../props/vehicles.js';
import { FlamingoFlock } from '../props/fauna.js';
import { propMaterial } from '../kit.js';
import { hideFromMirror } from '../../render/env.js';
import { smooth, clamp } from '../../core/math.js';
import { Track } from '../../track/track.js';
import { cloudIsle, cloudMaterial } from './clouds.js';

// ---------------------------------------------------------------- the train
// It comes out of the sun, crosses high over the road before the comet, runs beside the player, and goes home over the first straight.
const LINE = [
  [-180, 72, -690],
  [20, 70, -770],
  [150, 62, -745],
  [300, 53, -780],
  [480, 52, -800],
  [650, 54, -770],
  [735, 46, -640],
  [640, 34, -440],
  [420, 38, -270],
  [200, 52, -190],
  [0, 56, -176],
  [-170, 48, -240],
  [-270, 52, -400],
  [-270, 64, -580],
];
const MEET = [10.4, 15.6],
  SWAP = [4.6, 8.2]; // beside the player; and out of sight, when it may take its place

function railOfLight(path) {
  const pos = [],
    ix = [],
    col = [],
    fx = [],
    n = Math.round(path.length / 7);
  const p = new THREE.Vector3(),
    q = new THREE.Vector3(),
    side = new THREE.Vector3(),
    gold = new THREE.Color('#ffd98a');
  for (const rail of [-0.72, 0.72]) {
    const start = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const at = (i / n) * path.length;
      path.at(at, p);
      path.at(at + 1, q).sub(p);
      side.set(-q.z, 0, q.x).normalize();
      for (const [x, y] of [
        [-0.07, 0],
        [0.07, 0],
        [0, -0.16],
      ]) {
        pos.push(p.x + side.x * (rail + x), p.y + y, p.z + side.z * (rail + x));
        col.push(gold.r, gold.g, gold.b);
        fx.push(1.3, 0, 0, 0);
      }
      if (i)
        for (let k = 0; k < 3; k++) {
          const a = start + (i - 1) * 3 + k,
            b = start + (i - 1) * 3 + ((k + 1) % 3);
          ix.push(a, b, a + 3, b, b + 3, a + 3);
        }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aFx', new THREE.Float32BufferAttribute(fx, 4));
  g.setIndex(ix);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, propMaterial({ double: true, wind: 0 }));
  m.name = 'rails of light';
  return m;
}

export function alfajiri(ctx) {
  const { track } = ctx,
    path = new RailPath(LINE, { loop: true }),
    train = new Train({ path, coaches: 6, speed: 40, loop: true });
  train.lights.mesh.visible = false; // there is no ground for them to fall on
  ctx.add(train.group);
  ctx.add(railOfLight(path));
  ctx.onDispose(() => train.dispose());
  const [from, to] = MEET.map(at => track.sAt(at)),
    [hide, show] = SWAP.map(at => track.sAt(at));
  // nose of the train for a place of the player: metres along the line, counted from its first point
  const nose = s => 60 + (s - from) * 1.02;
  let told = false;
  ctx.update((dt, time, { cameras, player, race }) => {
    const s = player?.s ?? 0,
      v = player?.speed ?? 0;
    if (s > hide && s < show) train.s = nose(from) - (from - s) * 0.8;
    if (s > from && s < to) {
      const late = nose(s) - train.s;
      if (Math.abs(late) > 300) train.s += late; // after a reset, or in a picture
      train.speed = clamp(v * 1.02 + late * 0.5, 12, 110);
      if (!told && s > track.sAt(12.2)) {
        told = true;
        race?.radio?.('train');
      }
    } else train.speed += (44 - train.speed) * Math.min(1, dt);
    train.update(dt, time, cameras);
  });
  return train;
}

// ---------------------------------------------------------------- the matatus
/** Three of them fly on the left of the road through the city's stretch, bouncing to their own music. */
export function matatus(ctx) {
  const { track } = ctx,
    fleet = new Fleet({ pools: 0 }),
    f = Track.frame(),
    basis = new THREE.Matrix4(),
    back = new THREE.Vector3();
  const from = track.sAt(11.05),
    to = track.sAt(14.15);
  const cars = ['kasi', 'malaika', 'simba'].map((id, i) =>
    Object.assign(fleet.add(matatu(id), { x: 0, y: -500, z: 0, q: new THREE.Quaternion(), s: 1.15 }), {
      ahead: 20 + i * 19,
      out: -18.5 - (i % 2) * 5,
      phase: i * 2.1,
    }),
  );
  ctx.add(fleet.group);
  ctx.update((dt, time, { cameras, player }) => {
    const s = player?.s ?? 0,
      here = smooth(from, from + 90, s) * (1 - smooth(to - 60, to + 60, s));
    fleet.group.visible = here > 0.001;
    if (!fleet.group.visible) return;
    for (const c of cars) {
      track.at(track.wrap(s + c.ahead + Math.sin(time * 0.4 + c.phase) * 7), f);
      const bounce = Math.abs(Math.sin(time * 5.2 + c.phase)) * 0.35,
        h = 1.6 + bounce + Math.sin(time * 0.8 + c.phase) * 1.2 - (1 - here) * 60;
      c.x = f.p.x + f.r.x * c.out;
      c.y = f.p.y + h;
      c.z = f.p.z + f.r.z * c.out;
      c.q.setFromRotationMatrix(basis.makeBasis(f.r, f.u, back.copy(f.t).negate()));
    }
    fleet.update(cameras);
  });
  return cars;
}

// ---------------------------------------------------------------- the dhows
const BOATS = [
  [0.5, -46, 1.2, 1],
  [1.05, 52, 1.5, 2],
  [1.75, -60, 1.3, 3],
  [2.3, 66, 1.1, 4],
  [33.4, -52, 1.3, 5],
];

/** Dhows under sail on the clouds, each pushing a bow wave of its own. */
export function dhows(ctx) {
  const { track } = ctx,
    fleet = new Fleet({ pools: 0 }),
    wave = cloudIsle(5).lods[1].geometry,
    f = Track.frame();
  const boats = BOATS.map(([at, d, size, seed]) => {
    track.at(track.sAt(at), f);
    const x = f.p.x + f.r.x * d,
      z = f.p.z + f.r.z * d,
      y = f.p.y - 4.5,
      ry = Math.atan2(-f.t.x, -f.t.z);
    const cloud = new THREE.Mesh(wave, cloudMaterial());
    cloud.name = 'bow wave';
    cloud.scale.set(7 * size, 5 * size, 11 * size);
    cloud.rotation.y = ry;
    ctx.add(cloud);
    return { item: fleet.add(dhow({ seed, state: 'sail', size }), { x, y, z, ry }), cloud, x, z, y, tx: f.t.x, tz: f.t.z, phase: seed * 13 };
  });
  ctx.add(fleet.group);
  ctx.update((dt, time, { cameras }) => {
    for (const b of boats) {
      const way = Math.sin(time * 0.02 + b.phase) * 60; // slowly up and down their own reach
      b.item.x = b.x + b.tx * way;
      b.item.z = b.z + b.tz * way;
      b.item.y = b.y + Math.sin(time * 0.5 + b.phase) * 0.4;
      b.cloud.position.set(b.item.x, b.item.y + 0.9, b.item.z);
    }
    fleet.update(cameras);
  });
}

// ---------------------------------------------------------------- the flamingos
const FLOCK = { at: 16.9, d: 72, r: 46, h: -5, count: 1100 };

export function flamingos(ctx) {
  const mid = ctx.beside(FLOCK.at, { d: FLOCK.d, h: FLOCK.h });
  const flock = new FlamingoFlock({
    count: Math.round(FLOCK.count * Math.min(1, ctx.quality.foliage)),
    seed: 4,
    alarm: 170,
    reach: 90,
    scale: 1.3,
    gap: 1.1,
    area: { x: mid.x, z: mid.z, r: FLOCK.r, k: 0.8 },
    waterY: mid.y,
    depth: 0.1,
    keep: (x, z) => Math.hypot(x - mid.x, z - mid.z) < FLOCK.r,
  });
  // birds and cloud lie far below the edge of the road, where its reflection never looks
  hideFromMirror(ctx.add(flock.group));
  ctx.onDispose(() => flock.dispose());
  // from anywhere else on the lap they are only dots
  const from = ctx.track.sAt(12.5),
    rise = ctx.track.sAt(13.75),
    to = ctx.track.sAt(19);
  let up = false;
  ctx.update((dt, time, { cameras, player }) => {
    const eye = cameras?.[0]?.matrixWorld.elements;
    const seen = !player || (player.s > from && player.s < to) || (eye && Math.hypot(eye[12] - mid.x, eye[14] - mid.z) < 300);
    flock.group.visible = seen;
    // they need five seconds to get going, so they start before the leap and are in the air when the player lands,
    // across the road and under the elephant; back on their cloud for the next lap
    const now = !!player && player.s > rise && player.s < to;
    if (now && !up) {
      flock.disturb(mid, FLOCK.r + 20, { x: 0.75, z: -0.66 });
      ctx.audio?.play?.('flamingos', { gain: 0.55, pan: 0.5, delay: 2.4 });
    }
    if (up && !now) flock.reset();
    up = now;
    if (seen) flock.update(dt, time, cameras);
  });
  // the cloud they stand on
  const bed = [
    [0, 0, 40],
    [-34, 14, 24],
    [32, -16, 26],
    [18, 30, 22],
    [-20, -30, 24],
  ];
  const mounds = bed.map(([x, z, s], i) => ({ x: mid.x + x, y: mid.y + 0.2 - i * 0.15, z: mid.z + z, ry: i, sx: s, sy: s * 0.35, sz: s, s }));
  for (const f of ctx.field(cloudIsle(8), mounds, { cast: false, receive: false, cell: 400 })) hideFromMirror(f.group);
  return flock;
}
