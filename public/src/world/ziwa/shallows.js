// The shallows: the road is gone and you drive on the sky. Flamingos stand in thousands on both sides and go up in one long wave as you come.
import { Vector3 } from 'three';
import { FlamingoFlock, prepare } from '../props/fauna.js';
import { figure, seated } from '../props/people.js';
import { place, prop, structMaterial } from '../props/signs.js';
import { across, beside, distance, unmirrored } from './where.js';
import { surface } from './lake.js';
import { lanternArch } from './things.js';

/** The companies of birds, in the order you meet them: control point, metres right of the middle, radius, how many. */
const FLOCKS = [
  { at: 3.05, d: -6, r: 62, count: 1100 },
  { at: 3.75, d: 8, r: 74, count: 1700 },
  { at: 4.55, d: -10, r: 80, count: 2100 },
  { at: 5.3, d: 6, r: 66, count: 1300 },
];
const CLEAR = 3; // metres beyond the wall that stay free of standing birds
const EARLY = [6.5, 11]; // seconds before the car arrives at which most birds lift: it takes them eight to reach their height
// Metres up to which a bird is drawn at each level of detail.
const SHARP = { high: [9, 19, 46, 300], medium: [6, 13, 32, 250], low: [5, 11, 28, 220] };
const SEEN = 420; // metres from which a company is drawn at all
const SPOKEN = 300; // metres ahead at which Naserian speaks of them
const BOLD = 0.16; // share of birds that wait until the car is almost upon them

export async function shallows(ctx) {
  await prepare(['flamingo'], () => ctx.step(0.62));
  const land = ctx.world.terrain,
    { track } = ctx;
  const deepEnough = (x, z) => {
    const q = land.field(x, z),
      edge = q.side > 0 ? track.wr[q.i] : track.wl[q.i];
    const depth = surface(ctx, x, z) - land.heightAt(x, z);
    return q.dist > edge + CLEAR && depth > 0.02 && depth < 2.6;
  };
  const sharp = SHARP[ctx.quality.tier] || SHARP.high;
  const flocks = FLOCKS.map((f, i) => {
    const mid = across(ctx, f.at),
      x = mid.x + Math.cos(mid.ry) * f.d,
      z = mid.z - Math.sin(mid.ry) * f.d;
    const flock = new FlamingoFlock({
      count: f.count,
      seed: 11 + i,
      auto: false,
      alarm: 150,
      gap: 1.05,
      scale: 1.12,
      area: { x, z, r: f.r, k: 0.8, yaw: mid.ry + Math.PI / 2 },
      waterY: 0,
      ground: (a, b) => surface(ctx, a, b) - 0.12,
      keep: deepEnough,
    });
    flock.to = flock.to.map((to, k) => Math.min(to, sharp[k]));
    unmirrored(flock.mesh[3]);
    ctx.add(flock.group);
    ctx.onDispose(() => flock.dispose());
    flock.course(mid.x, mid.z, -Math.sin(mid.ry), -Math.cos(mid.ry));
    return flock;
  });
  const waves = flocks.map((flock, i) => new Wave(track, land, flock, track.sAt(FLOCKS[i].at), FLOCKS[i].r));
  waves.forEach((wave, i) => {
    const { x, z } = across(ctx, FLOCKS[i].at);
    Object.assign(wave, { x, z });
  });

  ctx.world.props.flocks = flocks;

  let look = 0;
  ctx.update((dt, time, { cameras, player, race }) => {
    if (!player) return;
    waves.forEach((wave, i) => {
      const near = distance(cameras, wave.x, wave.z) < SEEN;
      flocks[i].group.visible = near;
      if (near || race?.phase !== 'race') flocks[i].update(dt, time, cameras);
    });
    if (race?.phase !== 'race') {
      for (const wave of waves) wave.idle(time, race ? 0.2 : 0.55);
      return;
    }
    for (const wave of waves) wave.come(player, time);
    if (time < look) return;
    look = time + 0.3;
    if (waves.some(wave => wave.seen(player) && wave.aloft(time) > 200)) race.radio?.('birds');
  });

  lanternArch(ctx, 2.72);
  countingChair(ctx);
  return { flocks };
}

/** Where Naserian counts them every morning: a tall chair in the water, under an umbrella. */
function countingChair(ctx) {
  const draw = far => k => {
    k.paint('#c99a62', { gloss: -0.3 });
    for (const x of [-0.55, 0.55])
      for (const z of [-0.55, 0.55])
        k.tube([new Vector3(x * 1.5, -1.2, z * 1.5), new Vector3(x, 2.4, z)], [0.07, 0.05], { seg: 1, sides: far ? 4 : 6 });
    k.block(1.35, 0.1, 1.35, { y: 2.35, b: 0.02 }).block(1.2, 0.8, 0.08, { y: 2.9, z: -0.55, b: 0.02 });
    for (let i = 0; i < 6 && !far; i++) k.block(1.1, 0.06, 0.1, { y: 0.1 + i * 0.4, z: 0.85 - i * 0.055, b: 0.01 });
    k.paint('#5f4a3a').cyl(0.035, 0.035, 2.6, { y: 2.4, x: 0.5, z: -0.4, seg: 5 });
    for (let i = 0; i < 8; i++) k.paint(i % 2 ? '#fff6ea' : '#ff7e98').raw(slice(i, 8, 1.7, 4.45, 5.05, 0.5, -0.4));
    if (!far)
      figure(k, {
        ...seated(0.0),
        wear: ['skirt', 'long', 'hat', 'scarf'],
        skin: '#5f3a29',
        top: '#12b5ae',
        bottom: '#e9583f',
        y: 1.62,
        z: 0.1,
        R: [0.3, 1.1, 0, 1.2],
        L: [0.3, 0.9, 0, 0.9],
        head: [0.3, 0.1, 0],
      });
  };
  ctx.add(place(prop([[draw(false), 1e9]], { material: structMaterial({ double: true }) }), beside(ctx, 4.66, -1, 4, { afloat: true, turn: 0.5 })));
}

/** One slice of an umbrella, both sides. */
function slice(i, n, r, edge, top, x, z) {
  const at = q => {
      const a = (q / n) * Math.PI * 2;
      return [x + Math.sin(a) * r, edge, z + Math.cos(a) * r];
    },
    a = at(i),
    b = at(i + 1),
    c = [x, top, z];
  return [...a, ...b, ...c, ...b, ...a, ...c];
}

/** Sends one company up at the right moment: every bird knows how far along the road it stands, so the wave runs ahead of the car. */
class Wave {
  constructor(track, land, flock, middle, reach) {
    Object.assign(this, { track, flock, middle, reach, spread: 0 });
    this.along = Float32Array.from({ length: flock.count }, (_, i) => land.field(flock.P[i * 3], flock.P[i * 3 + 2]).i * track.ds);
  }

  /** A car is racing towards them. */
  come(player, time) {
    const { track, flock } = this,
      ahead = track.gap(player.s, this.middle),
      v = Math.max(28, player.v);
    if (ahead < -20 || ahead > v * EARLY[1] + this.reach || player.v < 8) return;
    for (let i = 0; i < flock.count; i++) {
      if (!this.rested(i, time)) continue;
      const h = flock.hash(i * 7.31 + 3.7),
        arrives = track.gap(player.s, this.along[i]) / v;
      const lead = flock.hash(i * 3.17 + 1.3) < BOLD ? 0.3 + h * 1.4 : EARLY[0] + h * (EARLY[1] - EARLY[0]);
      flock.raise(i, time + Math.max(0.05 + h * 0.8, arrives - lead));
    }
  }

  /** Behind the menu nobody is coming, but there are always some of them in the air. */
  idle(time, share) {
    const { flock } = this;
    if (time < this.spread) return;
    this.spread = time + 34;
    for (let i = 0; i < flock.count; i++)
      if (this.rested(i, time) && flock.hash(i * 5.13) < share) flock.raise(i, time - 14 + flock.hash(i * 7.31 + 3.7) * 44);
  }

  /** Is this company straight ahead, near enough to say something about it? */
  seen(player) {
    const ahead = this.track.gap(player.s, this.middle);
    return ahead > 0 && ahead < SPOKEN;
  }

  /** How many are in the air. */
  aloft(time) {
    const { lift, end, count } = this.flock;
    let n = 0;
    for (let i = 0; i < count; i++) if (time > lift[i] && time < end[i]) n++;
    return n;
  }

  rested(i, time) {
    const { lift, end } = this.flock;
    return lift[i] > 1e5 || time > end[i] + 3;
  }
}
