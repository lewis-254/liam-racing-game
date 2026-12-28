// The city floor, the walls along the road at street level, and what lies beyond the last street lamp.
import * as THREE from 'three';
import { STREET_LEVEL, toAvenue } from './plan.js';
import { REACH, noShadow, notInPuddles } from './thrift.js';

// The floor is flat: on slower machines it is made of bigger pieces and ends sooner behind the houses.
const COARSE = REACH < 1 ? 2 : 1;

/** Wet ground with the orange of the street lamps lying along the avenues. */
export async function ground(ctx) {
  const noise = ctx.noise(12),
    T = ctx.track,
    nearest = T.field(),
    under = [T.sAt(17.7), T.sAt(20.5)];
  // no ground inside the tunnel: the road dips under the street there, and a coarse mesh would cut through it
  const inTunnel = (x, z) => {
    const { i, dist } = nearest(x, z),
      s = i * T.ds;
    return dist < 24 && s > under[0] && s < under[1];
  };
  const land = await ctx.terrain({
    detail: 'none',
    inner: 3,
    outer: 12,
    margin: 420 / COARSE,
    near: 13 * COARSE,
    hole: inTunnel,
    height: () => STREET_LEVEL,
    color: (x, z, y, slope, roadDist, c) => {
      c.set('#23222c').multiplyScalar(0.85 + 0.3 * (typeof noise === 'function' ? noise(x * 0.02, z * 0.02) : 0));
      const lamp = Math.max(0, 1 - toAvenue(x, z) / (17 * COARSE));
      if (lamp) c.lerp(c.clone().set('#8a5a38'), lamp * 0.7);
    },
  });
  notInPuddles(noShadow(land.group));
}

/** Low concrete walls where the road runs on the ground. (The expressway brings its own.) In the market they stand a hand further back, behind the painted boards. */
export function walls(ctx) {
  const wall = back => [
    [0.34, -1.4],
    [0.34, 0.86],
    [0.3, 0.92],
    [back + 0.04, 0.92],
    [back, 0.86],
    [back, -0.8],
  ];
  const colors = ['#6a6a76', '#8a8a96', '#ffb070', '#ffb070', '#8a8490'],
    glow = [0, 0, 0.5, 0.5, 0.12];
  for (const side of [1, -1])
    for (const [from, to, back] of [
      [8, 9.2, 0],
      [9.2, 17, 0.2],
      [17, 17.62, 0],
      [20.6, 21, 0],
    ]) {
      notInPuddles(ctx.ribbon({ side, from, to, cast: false, chunk: 600, profile: wall(back), colors, glow, name: 'street walls' }));
    }
}

const WEST = -1.56; // the bearing of the mountain from the middle of the city

/** The mountain, a black tooth against the glow that the city throws on the cloud behind it, and the dark hills round the plain. */
export function beyond(ctx) {
  notInPuddles(
    ctx.hills({
      layers: [
        { dist: 5200, height: 260, color: '#151434', haze: 0.55, seed: 3, rough: 0.5 },
        { dist: 2600, height: 90, color: '#17142f', haze: 0.35, seed: 8, rough: 0.4 },
      ],
    }),
  );
  notInPuddles(ctx.mountain({ az: WEST, dist: 7000, height: 1650, haze: 0.1, warm: 0.15 }));
  notInPuddles(ctx.add(cityGlow(WEST, 7350)));
}

/** A wide, soft patch of light low in the sky, behind the mountain. */
function cityGlow(bearing, dist) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vAt;
      void main() {
        vec2 p = (vAt - vec2(.5, .0)) * vec2(2., 1.25);
        float near = exp(-dot(p, p) * 3.2), low = exp(-vAt.y * 9.) * exp(-p.x * p.x * 2.);
        gl_FragColor = vec4(vec3(1., .42, .62) * near * .8 + vec3(1., .66, .36) * low * .6, 1.);
      }`,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(11000, 4200), material);
  glow.position.set(Math.sin(bearing) * dist, 2000, -Math.cos(bearing) * dist);
  glow.rotation.y = -bearing;
  glow.frustumCulled = false;
  glow.renderOrder = -6;
  glow.name = 'city glow';
  return glow;
}
