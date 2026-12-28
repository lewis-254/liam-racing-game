// Kivuli, the shadow. A black cloak thrown over a car: no windows, no driver, no number.
// The cloak ends in one long hem, and a single line of light burns under it all the way round. From behind it is a smile, and not a kind one.
import * as THREE from 'three';
import { Net, fromFront, poly, arches, recess, diffuser, sheet, light, clamp, lerp } from './toolkit.js';

export const dims = { length: 4.5, width: 2, height: 1.12, wheelbase: 2.7, track: 1.72, z0: -2.25, z1: 2.25 };
const FZ = -1.35,
  RZ = 1.35,
  R = 0.35,
  TAIL = 10; // TAIL: the station of the back corners

// The hem: where the cloak ends, nose to tail. [x, y, z, height of the lit gap]
const HEM = [
  [0, 0.405, -2.25, 0.028],
  [0.36, 0.425, -2.225, 0.027],
  [0.75, 0.488, -2.12, 0.025],
  [0.945, 0.622, -1.88, 0.02],
  [0.985, 0.806, -1.35, 0.016],
  [0.95, 0.735, -0.8, 0.018],
  [0.905, 0.64, -0.1, 0.02],
  [0.935, 0.7, 0.62, 0.018],
  [1.0, 0.825, 1.35, 0.018],
  [0.99, 0.85, 1.8, 0.022],
  [0.935, 0.9, 2.25, 0.015],
  [0.8, 0.775, 2.238, 0.024],
  [0.62, 0.676, 2.212, 0.032],
  [0.29, 0.612, 2.178, 0.038],
  [0, 0.6, 2.168, 0.04],
];
// which way is out, seen from above
const OUT = HEM.map((p, i) => {
  const a = HEM[i - 1] || [-HEM[1][0], 0, HEM[1][2]],
    b = HEM[i + 1] || [-HEM[i - 1][0], 0, HEM[i - 1][2]],
    dx = b[0] - a[0],
    dz = b[2] - a[2],
    l = Math.hypot(dx, dz);
  return [dz / l, -dx / l];
});
/** A point near the hem at station i: `out` metres outward, `up` metres up. As a Net point, relative to the station's z. */
const near = (i, out, up) => {
  const [x, y] = HEM[i],
    [nx, nz] = OUT[i];
  return [Math.max(0, x === 0 ? 0 : x + nx * out), y + up, nz * out];
};

export function build(k) {
  const hi = k.hi,
    size = hi ? 0.13 : 0.42,
    turn = hi ? 0.22 : 0.5;
  k.dims = { ...dims };
  k.wheels({
    style: { rim: 'disc', color: '#1b1a20', lip: '#2c2a33', caliper: '#17161b', rough: 0.5 },
    front: { r: R, w: 0.235, x: 0.845, z: FZ },
    rear: { r: R, w: 0.3, x: 0.835, z: RZ },
  });

  // ── the cloak: one sheet from the hem over the shoulders and the blind canopy ──
  // each row: brow, ridge (top of the wing), valley, cheek (foot of the canopy), cant, plane (edge of the middle facet), centre
  const CLOAK = [
    [
      [0, 0.417, 0.02],
      [0, 0.43, 0.05],
      [0, 0.438, 0.08],
      [0, 0.445, 0.1],
      [0, 0.452, 0.12],
      [0, 0.458, 0.14],
      [0, 0.462, 0.16],
    ],
    [
      [0.35, 0.442, 0.04],
      [0.315, 0.472, 0.1],
      [0.25, 0.47, 0.14],
      [0.19, 0.472, 0.17],
      [0.13, 0.478, 0.19],
      [0.05, 0.49, 0.21],
      [0, 0.484, 0.22],
    ],
    [
      [0.735, 0.522, 0.04],
      [0.672, 0.575, 0.12],
      [0.53, 0.515, 0.17],
      [0.39, 0.506, 0.2],
      [0.26, 0.512, 0.22],
      [0.085, 0.53, 0.24],
      [0, 0.52, 0.25],
    ],
    [
      [0.936, 0.682, 0.01],
      [0.855, 0.757, 0.05],
      [0.67, 0.625, 0.06],
      [0.5, 0.556, 0.08],
      [0.32, 0.56, 0.08],
      [0.115, 0.584, 0.08],
      [0, 0.57, 0.08],
    ],
    [
      [0.968, 0.872],
      [0.85, 0.945],
      [0.64, 0.8],
      [0.48, 0.7],
      [0.34, 0.676],
      [0.15, 0.692],
      [0, 0.672],
    ],
    [
      [0.932, 0.8],
      [0.815, 0.858],
      [0.68, 0.735],
      [0.57, 0.738],
      [0.4, 0.83],
      [0.18, 0.905],
      [0, 0.905],
    ],
    [
      [0.884, 0.69],
      [0.8, 0.728],
      [0.68, 0.705],
      [0.58, 0.8],
      [0.425, 1.0],
      [0.175, 1.098],
      [0, 1.122],
    ],
    [
      [0.918, 0.758],
      [0.825, 0.806],
      [0.66, 0.725],
      [0.5, 0.812],
      [0.35, 0.995],
      [0.135, 1.078],
      [0, 1.108],
    ],
    [
      [0.985, 0.902],
      [0.868, 0.968],
      [0.65, 0.772],
      [0.4, 0.78],
      [0.24, 0.884],
      [0.085, 0.94],
      [0, 0.966],
    ],
    [
      [0.978, 0.918],
      [0.868, 0.98],
      [0.64, 0.775],
      [0.37, 0.742],
      [0.195, 0.786],
      [0.068, 0.828],
      [0, 0.842],
    ],
    [
      [0.928, 0.918, -0.05],
      [0.845, 0.962, -0.15],
      [0.62, 0.8, -0.25],
      [0.36, 0.735, -0.33],
      [0.19, 0.765, -0.37],
      [0.06, 0.798, -0.4],
      [0, 0.812, -0.4],
    ],
    [
      [0.785, 0.802, -0.05],
      [0.7, 0.838, -0.15],
      [0.525, 0.768, -0.22],
      [0.31, 0.73, -0.28],
      [0.17, 0.75, -0.3],
      [0.054, 0.781, -0.32],
      [0, 0.791, -0.32],
    ],
    [
      [0.602, 0.702, -0.04],
      [0.535, 0.748, -0.11],
      [0.4, 0.744, -0.16],
      [0.25, 0.728, -0.21],
      [0.145, 0.737, -0.23],
      [0.048, 0.765, -0.25],
      [0, 0.772, -0.25],
    ],
    [
      [0.284, 0.64, -0.02],
      [0.26, 0.68, -0.06],
      [0.2, 0.712, -0.09],
      [0.13, 0.722, -0.12],
      [0.075, 0.73, -0.13],
      [0.025, 0.746, -0.14],
      [0, 0.75, -0.14],
    ],
    [
      [0, 0.628, -0.02],
      [0, 0.67, -0.05],
      [0, 0.708, -0.07],
      [0, 0.721, -0.08],
      [0, 0.73, -0.09],
      [0, 0.738, -0.1],
      [0, 0.741, -0.1],
    ],
  ];
  const cloak = new Net({
    lines: ['tuck', 'hem', 'brow', 'ridge', 'valley', 'cheek', 'cant', 'plane', 'centre'],
    wrap: 'both',
    edge: 0.01,
    crease: {
      hem: 1,
      ridge: [0.3, 0.5, 0.75, 0.85, 0.9, 0.85, 0.8, 0.85, 0.9, 0.95, 0.85, 0.55, 0.15, 0, 0],
      cheek: [0, 0.2, 0.4, 0.6, 0.7, 0.5, 0.3, 0.3, 0.5, 0.6, 0.5, 0.3, 0.2, 0, 0],
      plane: [0.3, 0.5, 0.7, 0.9, 0.9, 0.9, 0.85, 0.85, 0.9, 0.9, 0.85, 0.8, 0.7, 0.4, 0.3],
    },
    rows: CLOAK.map((row, i) => [HEM[i][2], near(i, -0.045, 0.004), near(i, 0, 0), ...row]),
  });
  k.mat('paint', { rough: 0.58, coat: 0.24 }).skin(cloak.skin({ size, turn }));
  k.tally('cloak');

  // ── what stands under the cloak ──
  // each row: sill, rocker (a blade along the side), waist. At the tail the waist is the lower lip of the smile.
  const FOOT = [
    [
      [0, 0.13, 0.1],
      [0, 0.175, 0.06],
      [0, 0.3, 0.05],
    ],
    [
      [0.4, 0.13, 0.1],
      [0.4, 0.175, 0.06],
      [0.385, 0.31, 0.05],
    ],
    [
      [0.74, 0.13, 0.08],
      [0.76, 0.18, 0.04],
      [0.75, 0.335, 0.04],
    ],
    [
      [0.91, 0.13, 0.03],
      [0.935, 0.19, 0.01],
      [0.935, 0.39, 0.01],
    ],
    [
      [0.94, 0.14],
      [0.97, 0.21],
      [0.965, 0.48],
    ],
    [
      [0.93, 0.14],
      [0.965, 0.215],
      [0.88, 0.42],
    ],
    [
      [0.94, 0.14],
      [0.975, 0.215],
      [0.805, 0.4],
    ],
    [
      [0.94, 0.14],
      [0.985, 0.22],
      [0.86, 0.42],
    ],
    [
      [0.94, 0.16],
      [0.99, 0.24],
      [0.985, 0.5],
    ],
    [
      [0.88, 0.27],
      [0.94, 0.34],
      [0.965, 0.56],
    ],
    [
      [0.8, 0.39, -0.07],
      [0.86, 0.47, -0.05],
      [0.915, 0.775, -0.02],
    ],
    [
      [0.69, 0.388, -0.06],
      [0.74, 0.45, -0.04],
      [0.78, 0.655, -0.015],
    ],
    [
      [0.56, 0.385, -0.05],
      [0.6, 0.43, -0.03],
      [0.61, 0.534, -0.01],
    ],
    [
      [0.26, 0.38, -0.04],
      [0.265, 0.415, -0.02],
      [0.288, 0.456, 0],
    ],
    [
      [0, 0.38, -0.04],
      [0, 0.41, -0.02],
      [0, 0.438, 0],
    ],
  ];
  const foot = new Net({
    lines: ['sill', 'rocker', 'waist', 'lip', 'tuck'],
    wrap: 'both',
    mirror: false,
    edge: 0.008, // it stops under the hem, short of the centre line
    crease: {
      rocker: [0.5, 0.6, 0.7, 0.8, 0.9, 0.9, 0.9, 0.9, 0.9, 0.8, 0.5, 0.4, 0.4, 0.4, 0.4],
      waist: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.3, 0.9, 0.9, 0.9, 0.9, 0.9],
      lip: 1,
    },
    rows: FOOT.map((row, i) => [HEM[i][2], ...row, near(i, 0.004, -HEM[i][3]), near(i, -0.045, -HEM[i][3] + 0.006)]),
  });
  let skin = arches(k, foot.skin({ size, turn }), { gap: 0.03, flare: 0, front: { min: 0.68, inner: 0.69 }, rear: { min: 0.64, inner: 0.66 } });
  // the jaw: a wide dark intake under the front line
  const jaw = fromFront(
    poly([
      [-0.1, 0.175],
      [0.56, 0.175, 0.03],
      [0.7, 0.335, 0.03],
      [-0.1, 0.3],
    ]),
    -1.7,
  );
  skin = recess(k, skin, jaw, { dir: [0, 0, 1], depth: 0.12, floor: 'mesh', size: 0.08 }).skin;
  // the mouth: everything between the two lips of the smile is hollow
  const lips = poly([
    [-0.1, 0.45],
    [0.29, 0.468, 0.3],
    [0.61, 0.548, 0.4],
    [0.88, 0.79, 0.01],
    [0.61, 0.622, 0.4],
    [0.29, 0.562, 0.3],
    [-0.1, 0.548],
  ]);
  skin = recess(k, skin, (x, y, z) => Math.max(lips(x, y), 1.8 - z), { depth: 0.07, floor: 'mesh', size: 0.06 }).skin;
  k.mat('paint', { rough: 0.58, coat: 0.24 }).skin(skin);
  k.tally('foot');
  diffuser(k, { z0: 1.62, y0: 0.14, z1: 2.04, y1: 0.365, w: 0.74, blades: hi ? [0.16, 0.48] : [], depth: 0.03, side: 0.03 });
  k.mat('dark').skin(
    sheet(
      [
        [
          [0, 0.14, -2.12],
          [0.7, 0.14, -2.02],
        ],
        [
          [0, 0.13, -1.75],
          [0.72, 0.13, -1.75],
        ],
        [
          [0, 0.13, 1.62],
          [0.72, 0.13, 1.62],
        ],
      ],
      { flip: true },
    ),
  );
  k.tally('under');

  // ── the line, the smile and what they light up ──
  k.extra(lineMesh(cloak, foot, hi))
    .onSet(glow)
    .underglow('#ff1210', 0.5);
  for (const s of [-1, 1])
    k.exhaust(s * 0.3, 0.4, 2.16)
      .lampAt('tail', s * 0.88, 0.83, 2.24)
      .lampAt('head', s * 0.62, 0.44, -2.17);
  // blacker than paint, and blackest near the ground
  k.livery(d => {
    if (light(d.main)) return;
    const shade = (b, x0, x1, y0, y1, a) =>
      b.poly(
        [
          [x0, y0],
          [x1, y0],
          [x1, y1],
          [x0, y1],
        ],
        `rgba(0,0,0,${a})`,
      );
    d.side(b => {
      shade(b, -2.3, 2.3, 0, 1.2, 0.5);
      shade(b, -2.3, 2.3, 0, 0.3, 0.4);
    });
    d.top(b => shade(b, -1.1, 1.1, -2.3, 2.3, 0.5));
    d.front(b => shade(b, -1.1, 1.1, 0, 1.2, 0.5));
    d.rear(b => shade(b, -1.1, 1.1, 0, 1.2, 0.5));
  });
}

// ── light ──
const RED = new THREE.Color(1, 0.01, 0.014),
  GOLD = new THREE.Color(1, 0.36, 0.035),
  UNDER = new THREE.Color(1, 0.3, 0.03);
const PART = { line: 0, spill: 1, lip: 2 };

/** One mesh for all of Kivuli's light: the line in its gap, the lower lip of the smile, and the shine both throw on the bodywork next to them. */
function lineMesh(cloak, foot, hi) {
  const P = [],
    A = [],
    I = [],
    n = hi ? 156 : 52,
    last = HEM.length - 1,
    steps = Array.from({ length: n + 1 }, (_, i) => (i / n) * last);
  const lift = (net, u, v, d) => {
    const p = net.point(u, v),
      q = net.normal(u, v);
    return p.map((c, i) => c + q[i] * d);
  };
  // a ribbon between two edges, on both sides of the car; across runs 0..1 from edge a to edge b
  const ribbon = (vs, a, b, part, across = [0, 1]) => {
    for (const side of [1, -1]) {
      const base = P.length / 3;
      for (const v of vs)
        for (const [p, f] of [
          [a(v), across[0]],
          [b(v), across[1]],
        ]) {
          P.push(p[0] * side, p[1], p[2]);
          A.push(f, part);
        }
      for (let i = 0; i < vs.length - 1; i++) {
        const q = base + i * 2;
        side > 0 ? I.push(q, q + 1, q + 3, q, q + 3, q + 2) : I.push(q, q + 3, q + 1, q, q + 2, q + 3);
      }
    }
  };
  const HEM_U = 1,
    WAIST_U = 2,
    LIP_U = 3;
  // stay clear of the wheel openings
  const room = v => {
    const p = foot.point(LIP_U, v),
      d = Math.min(...[FZ, RZ].map(z => Math.hypot(p[2] - z, p[1] - R))) - 0.39;
    return clamp(d / 0.24, 0.02, 0.5);
  };
  ribbon(
    steps,
    v => foot.point(LIP_U, v),
    v => cloak.point(HEM_U, v),
    PART.line,
  );
  ribbon(
    steps,
    v => lift(cloak, HEM_U + 0.03, v, 0.003),
    v => lift(cloak, HEM_U + 0.8, v, 0.003),
    PART.spill,
  );
  ribbon(
    steps,
    v => lift(foot, LIP_U - 0.02, v, 0.003),
    v => lift(foot, LIP_U - room(v), v, 0.003),
    PART.spill,
  );
  // the lower lip: thick in the middle, gone at the corners
  const tail = steps.filter(v => v >= TAIL),
    thick = v => 0.011 * Math.min(1, (v - TAIL) * 1.5);
  const lip = f => v => {
    const p = lift(foot, WAIST_U, v, 0.004);
    return [p[0], p[1] + f * thick(v), p[2]];
  };
  ribbon(tail, lip(-1), lip(1), PART.lip);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aGlow', new THREE.Float32BufferAttribute(A, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, null);
  m.name = 'kivuli-line';
  m.renderOrder = 1;
  return m;
}

/** Light without a surface: the ribbons cover what is behind them, the shine only adds to it. uLook: where the bright spot stands, left to right. */
const lineMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uCol: { value: new THREE.Color() },
      uLine: { value: 0 },
      uLip: { value: 0 },
      uLook: { value: 0 },
      uFade: { value: 1 },
    },
    vertexShader: `
    attribute vec2 aGlow; varying vec2 vGlow; varying vec3 vAt;
    #include <fog_pars_vertex>
    void main() {
      vGlow = aGlow; vAt = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
    fragmentShader: `
    uniform vec3 uCol; uniform float uLine, uLip, uLook, uFade; varying vec2 vGlow; varying vec3 vAt;
    #include <fog_pars_fragment>
    void main() {
      float d = (vAt.x - uLook) / .20, eye = exp(-d * d) * smoothstep(1.8, 2., abs(vAt.z)), k = uLine * (1. + eye), a = 1.; vec3 c;
      float core = 1. - abs(vGlow.x * 2. - 1.); core *= core;
      if (vGlow.y < .5) c = uCol * k * (.55 + core * .9) + vec3(.9, .55, .5) * uCol.r * k * core * .10;      // hot in the middle
      else if (vGlow.y < 1.5) { float f = 1. - vGlow.x; c = uCol * k * f * f * f * .075; a = 0.; }
      else c = uCol * uLip * (.5 + core) + vec3(.004);
      gl_FragColor = vec4(c, a) * uFade;
      #ifdef USE_FOG
        vec3 ray = (vec4(vFogView, 0.) * viewMatrix).xyz; gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColorFor(ray) * gl_FragColor.a, fogAmount(ray));
      #endif
    }`,
  });

/** Runs on every set(). Gold changes the light and leaves the black alone. */
function glow(model, s) {
  const line = (model.kivuliLine ||= model.body.getObjectByName('kivuli-line')),
    U = model.U,
    g = s.gold;
  if (!line.material) {
    line.material = lineMaterial();
    model.mats.push(line.material);
  }
  // it never goes out by itself; only a wreck in the snow, lamps off and hazards on, has nothing left but the blinking
  const wink = Math.sin(s.time * 8.5) > 0 ? 1 : 0,
    dead = s.hazard * (1 - Math.min(1, s.lights * 2)),
    u = line.material.uniforms;
  u.uCol.value.lerpColors(RED, GOLD, g);
  u.uLine.value = lerp(3.2 + s.lights * 1.6 + s.boost * 2.5 + s.brake * 1.5, 0.12 + wink * 4.5, dead);
  u.uLip.value = s.brake * 6 * (1 - dead);
  u.uLook.value = Math.sin(s.time * 1.7) * 0.78;
  u.uFade.value = 1 - U.uGhost.value * 0.6;
  U.uGold.value = 0;
  U.uUnder.value.lerpColors(U.uUnder.value, UNDER.clone().multiplyScalar(0.12 + s.lights * 0.1), g);
}
