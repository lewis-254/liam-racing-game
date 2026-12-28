// Loads a world: its track, road, ground, scenery and light. Each world file exports
//   { id, track: {...track def}, variants: { name: { atmosphere, weather: [kind, amount] | null, music, ambience, wet, ... } }, async build(ctx) }
// and uses the helpers on ctx so that all worlds are made with the same tools.
import * as THREE from 'three';
import { Track } from '../track/track.js';
import { racingLine } from '../track/line.js';
import { buildRoad, COL } from '../track/road.js';
import { buildTerrain, plant, ribbon } from '../track/build.js';
import { water } from '../track/water.js';
import { mountain, hills, cloudSea } from './far.js';
import { roadPaint } from './roadpaint.js';
import { InstancedField, propMaterial, Kit, thin } from './kit.js';
import { quality } from '../core/quality.js';
import { rng, makeNoise } from '../core/math.js';
import { bus } from '../core/bus.js';

const PATIENCE = 45000; // a slow line may take its time; a dead one says nothing at all
/** The world's files. again: how often this has been tried before. Some browsers remember that a file did not come and never ask for it twice, unless its address looks new. */
async function fetchWorld(id, again) {
  const ask = () => (again ? import(`./${id}.js`).catch(() => import(`./${id}.js?again=${again}`)) : import(`./${id}.js`));
  let timer;
  const late = new Promise((_, no) => {
    timer = setTimeout(no, PATIENCE, new Error(`${id} is taking too long`));
  });
  try {
    return (await Promise.race([ask(), late])).default;
  } catch (e) {
    e.missing = true;
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
/** The start gate stands where every race is at its heaviest. Its lamps and bulbs are left out when nobody looks that way; on smaller machines the bulbs are less round, and on low it throws no shadow. */
export function thriftyGate(group, tier = quality.tier) {
  const gate = group.getObjectByName('start-gate'),
    small = tier === 'low' || tier === 'medium';
  gate?.traverse(o => {
    if (tier === 'low') o.castShadow = false;
    if (!o.isInstancedMesh) return;
    o.frustumCulled = true;
    if (small && o.geometry.type === 'IcosahedronGeometry') {
      const { radius } = o.geometry.parameters;
      o.geometry.dispose();
      o.geometry = new THREE.IcosahedronGeometry(radius, 0);
    }
  });
}
/** Metres from which a flat road is no longer drawn on smaller machines: from the driver's seat it is thinner than a line by then. (The road of light in Nyota shines, and has nothing behind it: that one stays.) */
const FAR_ROAD = { low: 600, medium: 900 };
/** Puts the far pieces of the road away. A piece that is seen from above or that climbs a hill (the eye is well above or below it) stays. Returns the function to call every frame. */
export function thriftyRoad(road, reach) {
  const parts = [];
  let frame = 0;
  road.traverse(o => {
    if (!o.isMesh) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    parts.push([o, o.geometry.boundingSphere]);
  });
  return (dt, time, { cameras } = {}) => {
    if (!cameras?.length || frame++ % 5) return;
    for (const [o, { center, radius }] of parts)
      o.visible = cameras.some(c => {
        const e = c.matrixWorld.elements,
          d = Math.hypot(center.x - e[12], center.y - e[13], center.z - e[14]);
        return d - radius < reach || Math.abs(center.y - e[13]) > d * 0.035;
      });
  };
}
/** Throws an error with .missing when the files do not arrive: nothing has been built then, and it can be tried again. */
export async function loadWorld(id, { stage, fx = null, audio = null, variant, onProgress = () => {}, again = 0 }) {
  const def = await fetchWorld(id, again),
    vName = def.variants[variant] ? variant : Object.keys(def.variants)[0],
    v = def.variants[vName];
  const track = new Track(v.track ? { ...def.track, ...v.track } : def.track),
    line = racingLine(track),
    group = new THREE.Group();
  group.name = 'world:' + id;
  stage.scene.add(group);
  const updates = [],
    fields = [],
    disposers = [];
  let t0 = performance.now();
  const world = { id, def, variant: vName, v, track, line, group, terrain: null, road: null, updates, fields, time: 0, props: {} };
  const mid = track.box.getCenter(new THREE.Vector3()),
    middle = [mid.x, mid.z];
  // the soil of this world colours the dust behind a tyre, the ruts it leaves and the dirt on the cars
  const repaint = (colors = {}) => {
    const soil = Object.fromEntries(['dirt', 'sand', 'gravel', 'grass'].map(k => [k, colors[k] || COL[k]]));
    fx?.ground?.(soil);
    world.soil = soil.dirt;
  };
  const ctx = {
    THREE,
    stage,
    fx,
    audio,
    scene: group,
    track,
    line,
    quality,
    variant: vName,
    v,
    world,
    rng,
    noise: makeNoise,
    Kit,
    propMaterial,
    thin,
    add: o => (group.add(o), o),
    road: style => {
      repaint(style?.colors);
      return (world.road = ctx.add(buildRoad(track, style, line)));
    },
    terrain: async o => {
      world.terrain = await buildTerrain(track, { ...o, onStep: k => ctx.report(k) });
      group.add(world.terrain.group);
      return world.terrain;
    },
    ribbon: o => ctx.add(ribbon(track, o)),
    /** sea, lake or river over the finished terrain; see track/water.js */
    water: async o => {
      const m = ctx.add(await water(track, world.terrain, o));
      disposers.push(() => m.userData.u.uDepth.value.dispose());
      return m;
    }, // its map of depths is this world's own: nothing else lets go of it
    /** the far distance; see far.js. Bearings are measured from the middle of the track */
    mountain: o => ctx.add(mountain({ center: middle, ...o })),
    hills: o => ctx.add(hills({ center: middle, ...o })),
    cloudSea: o => ctx.add(cloudSea(o)),
    /** items beside the road; see plant() in track/build.js */
    plant: o => plant(track, world.terrain, o),
    /** put props (one, or several variants of the same thing) on a list of items. opts: { cast, receive, cell, material, double } */
    field: (props, items, o = {}) => {
      const list = Array.isArray(props) ? props : [props];
      if (!items.length) return [];
      return list
        .map((p, i) => {
          const mine = items.filter((_, k) => k % list.length === i);
          if (!mine.length) return null;
          const lods = p.lods.map(l => ({
            geometry: l.geometry,
            material: l.material || p.material || o.material || propMaterial({ double: !!o.double }),
            to: (l.to ?? 1e9) * (o.reach ?? 1),
          }));
          const f = new InstancedField({ lods, items: mine, cell: o.cell || 90, cast: o.cast ?? true, receive: o.receive ?? true });
          group.add(f.group);
          fields.push(f);
          return f;
        })
        .filter(Boolean);
    },
    /** single object from a prop or geometry placed in the world */
    place: (p, at = {}) => {
      const g = p.isBufferGeometry ? p : p.lods ? p.lods[0].geometry : null,
        m = g ? new THREE.Mesh(g, p.material || propMaterial()) : p;
      m.position.set(at.x || 0, at.y || 0, at.z || 0);
      m.rotation.set(at.rx || 0, at.ry || 0, at.rz || 0, 'YXZ');
      m.scale.setScalar(at.s ?? 1);
      if (g) {
        m.castShadow = at.cast ?? true;
        m.receiveShadow = true;
      }
      group.add(m);
      return m;
    },
    /** position and yaw for something standing beside (or over) the road. d is from the centre; use side + past for metres beyond the wall */
    beside: (at, { d = 0, side = 0, past = 0, h = 0, s } = {}) => {
      const S = s ?? track.sAt(at),
        f = track.at(S, Track.frame()),
        D = side ? side * ((side > 0 ? f.wr : f.wl) + past) : d;
      const p = f.p.clone().addScaledVector(f.r, D).addScaledVector(f.u, h);
      return {
        x: p.x,
        y: side && past > 1 && world.terrain ? world.terrain.heightAt(p.x, p.z) + h : p.y,
        z: p.z,
        ry: Math.atan2(-f.t.x, -f.t.z),
        s: 1,
        S,
        D,
      };
    },
    update: fn => updates.push(fn),
    onDispose: fn => disposers.push(fn),
    report: () => {},
    /** listen to something that happens in the race (see the event list in CONTRACTS.md); stops by itself when the world goes */
    on: (name, fn) => disposers.push(bus.on(name, fn)),
    /** progress + breathing room for the loading screen: await ctx.step(0..1) */
    step: async k => {
      onProgress(k);
      if (performance.now() - t0 > 12) {
        await new Promise(r => setTimeout(r));
        t0 = performance.now();
      }
    },
  };
  let base = 0;
  ctx.report = k => onProgress(base + k * 0.3);
  await ctx.step(0.05);
  base = 0.1;
  // a mistake in the scenery must never cost anybody a race: say so, and drive on whatever stands
  try {
    await def.build(ctx);
  } catch (e) {
    console.error(`[world] ${id} is not finished:`, e);
    if (!world.road) ctx.road({});
  }
  thriftyGate(group);
  if (FAR_ROAD[quality.tier] && world.road && id !== 'nyota') updates.push(thriftyRoad(world.road, FAR_ROAD[quality.tier]));
  const paint = roadPaint(world);
  if (paint) {
    group.add(paint);
    disposers.push(paint.userData.dispose);
  }
  onProgress(1);
  world.update = (dt, info) => {
    world.time += dt;
    for (const f of fields) f.update(info.cameras);
    for (let i = 0; i < updates.length; i++)
      try {
        updates[i](dt, world.time, info);
      } catch (e) {
        console.error(`[world] something in ${id} has stopped moving:`, e);
        updates.splice(i--, 1);
      }
  };
  world.dispose = () => {
    for (const d of disposers) d();
    for (const f of fields) f.dispose();
    group.removeFromParent();
    group.traverse(o => {
      if (o.geometry) o.geometry.dispose();
    });
  };
  world.light = secs => {
    stage.setAtmosphere(v.atmosphere, secs || 0);
  };
  world.light();
  stage.refreshEnvironment();
  return world;
}
