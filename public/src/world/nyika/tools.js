// Small helpers that every place in Nyika uses.
import * as THREE from 'three';
import { Herd } from '../props/fauna.js';
import { PaintKit, solid, Batch } from '../props/signs.js';
import { live } from '../props/scenes.js';

/** How far fine detail reaches on a small machine, as a share of the full distance. */
const REACH = { low: 0.6, medium: 0.8 };
export const reachOf = ctx => REACH[ctx.quality.tier] || 1;

/** The built things of one place, drawn together. On a small machine they turn into plain shapes sooner and cast no shadows. */
export function batchFor(ctx, name) {
  return live(ctx, new Batch({ name, reach: reachOf(ctx), cast: ctx.quality.tier !== 'low' }));
}

/** How many of a herd the quality tier can afford. */
const HERD_SHARE = { low: 0.4, medium: 0.6 };

/** How far away the small things of a place are still drawn (metres, by quality tier). */
const SIGHT = { low: 330, medium: 480 };
export const sightOf = ctx => SIGHT[ctx.quality.tier] || 760;

/** The middle of where a herd lives, and how far from it an animal can be. */
function range({ path, area, spots }) {
  const points = path || (spots ? spots.map(([x, , z]) => [x, z]) : [[area.x, area.z]]),
    n = points.length,
    x = points.reduce((sum, p) => sum + p[0], 0) / n,
    z = points.reduce((sum, p) => sum + p[1], 0) / n;
  return { x, z, r: Math.max(...points.map(p => Math.hypot(p[0] - x, p[1] - z))) + (area?.r || 12) };
}

/** Animals that move by themselves and hear the horn. voice: the sound the nearest one answers with. extra: left out on low. seen: metres from which they are too small to be noticed. */
export function herd(ctx, terrain, { voice = null, extra = false, seen = 1e9, ...options }) {
  const { tier } = ctx.quality,
    share = HERD_SHARE[tier] || 1;
  if (extra && tier === 'low') return null;
  if (options.count) options.count = Math.max(3, Math.round(options.count * share));
  if (options.spots) options.spots = options.spots.slice(0, Math.ceil(options.spots.length * Math.max(share, 0.7)));
  const h = new Herd({ ground: terrain.heightAt, fx: ctx.fx, ...options }),
    home = range(options),
    sight = Math.min(seen, sightOf(ctx));
  if (tier === 'low')
    h.group.traverse(o => {
      o.castShadow = false;
    });
  ctx.add(h.group);
  ctx.update((dt, t, { cameras }) => {
    h.update(dt, t, cameras);
    // nobody sees a zebra from the far side of the plain
    let d = cameras?.length ? Infinity : 0;
    for (const camera of cameras || []) d = Math.min(d, Math.hypot(camera.position.x - home.x, camera.position.z - home.z));
    h.group.visible = d < home.r + sight;
  });
  ctx.on('car:horn', ({ car }) => {
    const nearest = h.horn(car);
    if (voice && nearest) ctx.audio?.play?.(voice, { gain: Math.max(0.25, 1 - (nearest.d || 0) / 130), delay: 0.4 });
  });
  ctx.onDispose(() => h.dispose());
  return h;
}

/** Points [x, z] that run along the road, d metres from its middle. */
export const along = (ctx, from, to, d, n = 12) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const p = ctx.beside(from + ((to - from) * i) / n, { d });
    return [p.x, p.z];
  });

/** Points [x, y, z] on the ground past metres outside the wall, about `step` metres apart. */
export function edge(ctx, from, to, side, past, { step = 3, h = 0 } = {}) {
  const { track } = ctx,
    a = track.sAt(from),
    b = track.sAt(to),
    n = Math.max(1, Math.round((b - a) / step)),
    out = [];
  for (let i = 0; i <= n; i++) {
    const p = ctx.beside(0, { s: a + ((b - a) * i) / n, side, past, h });
    out.push([p.x, p.y, p.z]);
  }
  return out;
}

/** Yaw of something at p that should look at q (people and buildings face +Z). */
export const facing = (p, q) => Math.atan2(q.x - p.x, q.z - p.z);

/** People in loose rows behind the wall, all watching the road. */
export function onlookers(ctx, r, { from, to, side, past = 1.6, rows = 2, gap = 1, fill = 0.6, kind }) {
  const { track } = ctx,
    a = track.sAt(from),
    L = track.wrap(track.sAt(to) - a),
    out = [];
  for (let row = 0; row < rows; row++)
    for (let q = r() * gap; q < L; q += gap * (0.8 + r() * 0.5)) {
      if (r() > fill) continue;
      const p = ctx.beside(0, { s: track.wrap(a + q), side, past: past + row * 1.1 + r() * 0.5 }),
        road = ctx.beside(0, { s: track.wrap(a + q - 6), d: 0 });
      out.push({ x: p.x, y: p.y, z: p.z, ry: facing(p, road) + (r() - 0.5) * 0.5, kind });
    }
  return out;
}

/** Draw something once with a PaintKit, around a point so that it can be culled. draw(k, local) gets points moved to that origin
 *  by local([x, y, z]). */
export function built(ctx, origin, draw, { cast = true, name = 'built' } = {}) {
  const k = new PaintKit(),
    local = p => [p[0] - origin.x, p[1] - origin.y, p[2] - origin.z];
  draw(k, local);
  const mesh = solid(k.build(), undefined, { cast });
  mesh.position.set(origin.x, origin.y, origin.z);
  mesh.name = name;
  return ctx.add(mesh);
}

/** Height of the top of a planted prop above (x, z), or null when there is nothing under that point. */
export function topOf(prop, item, x, z) {
  const mesh = new THREE.Mesh(prop.lods[1].geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  mesh.position.set(item.x, item.y, item.z);
  mesh.rotation.y = item.ry || 0;
  mesh.scale.setScalar(item.s || 1);
  mesh.updateMatrixWorld(true);
  const hit = new THREE.Raycaster(new THREE.Vector3(x, item.y + 60, z), new THREE.Vector3(0, -1, 0)).intersectObject(mesh, false)[0];
  return hit ? hit.point.y : null;
}

/** Read a list of [x, y] pairs, x rising, with soft steps between them. */
export function between(list, x) {
  if (x <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++)
    if (x <= list[i][0]) {
      const [a, y0] = list[i - 1],
        [b, y1] = list[i],
        t = (x - a) / (b - a);
      return y0 + (y1 - y0) * t * t * (3 - 2 * t);
    }
  return list.at(-1)[1];
}
