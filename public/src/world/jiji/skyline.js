// The city as you see it from above: the towers of plan.js, a sea of lit blocks between them, rivers of traffic, and the far edge of town.
import * as THREE from 'three';
import * as B from '../props/structures.js';
import { live, roadside } from '../props/scenes.js';
import { AVENUES, STREET_LEVEL, TOWERS, toAvenue } from './plan.js';
import { REACH, RICH_PUDDLES, notInPuddles } from './thrift.js';

const TINTS = ['#ffffff', '#f3e6da', '#e4e8f2', '#f6ddd0', '#dfe9e4', '#efe2f2'];

/** The walls of the lower town. Night takes most of the colour out of plaster, so these are stronger than they look. */
const PLASTER = ['#ff8f7a', '#ff9fc0', '#b48cff', '#7f9dff', '#6fd6d0', '#ffc07a', '#e8d8ff'];

/** All the tall towers. Returns the ground each one takes up. */
export async function towers(ctx) {
  const batch = new B.Batch({ name: 'towers', cast: false, reach: 1.2 * REACH }),
    designs = new Map(),
    footprints = [],
    r = ctx.rng(41);
  for (const [i, [id, x, z, bearing, tall = 1, wide = 1]] of TOWERS.entries()) {
    const key = id + (i % 2);
    if (!designs.has(key)) {
      designs.set(key, B.tower({ id, seed: 3 + (i % 2) * 5 }));
      await ctx.step(0.45 + i * 0.001);
    }
    const prop = designs.get(key),
      a = (bearing * Math.PI) / 180,
      ox = Math.sin(a),
      oz = -Math.cos(a);
    batch.add(prop, { x, y: STREET_LEVEL - 0.1, z, ry: Math.atan2(ox, oz), sx: wide, sz: wide, sy: tall, color: r.pick(TINTS) });
    footprints.push({
      x: x - (ox * wide * prop.dims.d) / 2,
      z: z - (oz * wide * prop.dims.d) / 2,
      r: (wide * Math.max(prop.dims.w, prop.dims.d)) / 2,
    });
  }
  live(ctx, batch);
  return footprints;
}

/** Everything lower: whole blocks where there is room, halves and quarters where a road, an avenue or a tower takes some of it. */
export async function blocks(ctx, footprints, { spread = 520 } = {}) {
  const R = roadside(ctx),
    r = ctx.rng(97),
    batch = new B.Batch({ name: 'city blocks', cast: false, receive: false, reach: 0.45 * REACH, layer: RICH_PUDDLES ? 0 : 1 });
  const SIZES = [
    [84, 58],
    [38, 30],
    [18, 16],
  ].map(([w, d], i) => ({ w: w + 10, d: d + 10, props: Array.from({ length: 6 - i }, (_, n) => B.cityBlock({ seed: 11 + i * 20 + n, w, d })) }));
  await ctx.step(0.6);
  const taken = (x, z, w, d) => {
    const across = Math.ceil(w / 14),
      along = Math.ceil(d / 14); // close enough together that no road slips between
    for (let i = 0; i <= across; i++)
      for (let j = 0; j <= along; j++) {
        const px = x + (i / across - 0.5) * w,
          pz = z + (j / along - 0.5) * d;
        if (!R.free(px, pz, 6) || toAvenue(px, pz) < 14) return true;
      }
    return footprints.some(p => Math.abs(p.x - x) < w / 2 + p.r * 0.9 && Math.abs(p.z - z) < d / 2 + p.r * 0.9);
  };
  // try the biggest size; if it does not fit, try four of the next size in its place
  const fill = (x, z, size) => {
    const { w, d, props } = SIZES[size];
    if (!taken(x, z, w, d)) batch.add(r.pick(props), { x, y: STREET_LEVEL, z, ry: r.chance(0.5) ? 0 : Math.PI, color: r.pick(PLASTER) });
    else if (size < 2) for (const u of [-1, 1]) for (const v of [-1, 1]) fill(x + u * w * 0.27, z + v * d * 0.27, size + 1);
  };
  const box = ctx.track.box;
  for (let x = box.min.x - spread; x < box.max.x + spread; x += 104)
    for (let z = box.min.z - spread; z < box.max.z + spread; z += 78) fill(x + r.range(-4, 4), z + r.range(-3, 3), 0);
  return live(ctx, batch);
}

/** The avenues themselves: wet asphalt with a pool of orange under every lamp and the long smear of the traffic in it. */
export function avenues(ctx) {
  const pos = [],
    uv = [],
    index = [],
    HALF = 13;
  for (const { from, to } of AVENUES) {
    const dx = to[0] - from[0],
      dz = to[1] - from[1],
      long = Math.hypot(dx, dz),
      nx = (-dz / long) * HALF,
      nz = (dx / long) * HALF,
      n = pos.length / 3;
    for (const [e, s] of [
      [from, 0],
      [to, long],
    ])
      for (const w of [-1, 1]) {
        pos.push(e[0] + nx * w, STREET_LEVEL + 0.12, e[1] + nz * w);
        uv.push(w, s);
      }
    index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    fog: true,
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 vAt;
      #include <fog_pars_vertex>
      void main() {
        vAt = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec2 vAt;
      #include <fog_pars_fragment>
      void main() {
        float s = vAt.y / 34., d = abs(vAt.x) * 13.;
        vec2 lamp = vec2((fract(s) - .5) * 34., d - 10.);
        float pool = exp(-dot(lamp, lamp) * .03), lane = step(.6, fract(vAt.y / 9.)) * smoothstep(.16, .06, abs(mod(d, 3.4) - .3)) * step(d, 11.);
        // the traffic smears its light along the wet asphalt: white on one side, red on the other
        float wet = smoothstep(11.5, 8., d) * smoothstep(.4, 2.4, d);
        vec3 smear = mix(vec3(1., .10, .05) * .3, vec3(1., .78, .5) * .34, step(0., vAt.x)) * wet * (.55 + .45 * sin(d * 5.));
        gl_FragColor = vec4(vec3(.016, .014, .030) + vec3(1., .45, .14) * pool * .5 + vec3(.5, .42, .3) * lane * .2 + smear, 1.);
        #include <fog_fragment>
      }`,
  });
  ctx.add(notInPuddles(new THREE.Mesh(g, material))).name = 'avenues';
  ctx.onDispose(() => material.dispose());
}

/** Head lamps coming, tail lamps going, along every avenue: one draw call, moved by the graphics card. */
export function traffic(ctx) {
  const r = ctx.rng(5),
    start = [],
    way = [],
    info = [];
  for (const { from, to, lanes } of AVENUES) {
    const dx = to[0] - from[0],
      dz = to[1] - from[1],
      long = Math.hypot(dx, dz),
      ux = dx / long,
      uz = dz / long;
    for (const dir of [1, -1])
      for (let lane = 0; lane < lanes; lane++)
        for (let s = r.range(0, 14); s < long; s += r.range(6, 17)) {
          const off = dir * (2.2 + lane * 3.4),
            a = dir > 0 ? from : to,
            speed = 13 - lane * 2 + r.range(-0.4, 0.4);
          for (const lamp of [-0.7, 0.7]) {
            start.push(a[0] - uz * (off + lamp), STREET_LEVEL + 0.8, a[1] + ux * (off + lamp));
            way.push(ux * dir, uz * dir, long);
            info.push(s, speed);
          }
        }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(start, 3));
  g.setAttribute('way', new THREE.Float32BufferAttribute(way, 3));
  g.setAttribute('info', new THREE.Float32BufferAttribute(info, 2));
  const uniforms = { uNow: { value: 0 }, uTall: { value: 720 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 way; attribute vec2 info; uniform float uNow, uTall; varying vec3 vC;
      void main() {
        float s = mod(info.x + info.y * uNow, way.z);
        vec3 p = position + vec3(way.x, 0., way.y) * s;
        vec3 toEye = cameraPosition - p; float far = length(toEye), facing = dot(normalize(toEye.xz), way.xy);
        vC = mix(vec3(1., .06, .03) * 1.5, vec3(1., .86, .6) * 3., smoothstep(-.12, .12, facing));
        vC *= exp(-far * .0011) * smoothstep(0., 20., s) * smoothstep(0., 20., way.z - s);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        gl_PointSize = clamp(uTall * 1.1 / gl_Position.w, 2., 22.);
      }`,
    fragmentShader: `varying vec3 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; float k = max(0., 1. - d); gl_FragColor = vec4(vC * (k * k * .8 + smoothstep(.55, .2, d)), 1.); }`,
  });
  const lights = new THREE.Points(g, material);
  lights.name = 'traffic lights';
  lights.frustumCulled = false;
  notInPuddles(ctx.add(lights));
  ctx.update((dt, time) => {
    uniforms.uNow.value = time;
    uniforms.uTall.value = ctx.stage?.renderer?.domElement?.height || 720;
  });
  ctx.onDispose(() => material.dispose());
}
