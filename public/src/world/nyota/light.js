// The light of Nyota: a low golden sun in the north-west, indigo overhead with the Milky Way in it, rose along the horizon,
// and a great golden moon in the south, straight ahead when the road comes out of the barrel roll.
export const ATMOSPHERE = {
  zenith: '#120b4e',
  mid: '#3b2394',
  horizon: '#c4589a',
  ground: '#4a2c96',
  sunGlow: '#ff9d52',
  band: [0.24, 0.72],
  glow: [5, 0.5, 42, 1.1],
  sunDir: [-0.66, 0.12, -0.7],
  disc: { size: 2.6, color: '#fff0c8', intensity: 6 },
  moon: { dir: [-0.16, 0.15, 1], size: 11, color: '#ffe0b0', intensity: 0.9 },
  sun: { color: '#ffc487', intensity: 2.5 },
  ambient: { sky: '#6f5cd0', ground: '#a04a90', intensity: 1.1 },
  clouds: { cover: 0.22, scale: 1.1, speed: 0.4, lit: '#ff9fb0', shade: '#4d33a8', soft: 0.8, streak: 0.35, height: 0.55 },
  stars: 1,
  milkyway: 1,
  fog: { density: 0.0003 },
  exposure: 1.05,
  night: 1,
  fill: 1.35,
  bloom: { threshold: 0.95, strength: 0.55, radius: 0.7 },
};

/** The sea of cloud. The golden sun would turn it to sand, so its colours lean far into the blue before the light falls on them. */
export function seaOfCloud(ctx) {
  const sea = ctx.cloudSea({ y: -74, tall: 92, scale: 640 }),
    { uLit, uShade } = sea.material.uniforms;
  uLit.value.setRGB(1.0, 1.0, 1.7);
  uShade.value.setRGB(0.34, 0.26, 1.9);
  return sea;
}

/** Snowy teeth of Kilele that reach through the cloud beside the last long straight: [x, z, height]. */
const TEETH = [
    [470, 400, 235],
    [770, 330, 175],
    [215, 320, 150],
  ],
  TEETH_FLOOR = -84;

export function summits(ctx) {
  // the one you climbed, and its sister, far away
  ctx.mountain({ az: 0.24, dist: 5200, height: 900, y: -330, haze: 0.3 });
  if (ctx.quality.tier !== 'low') lighter(ctx.mountain({ az: -0.52, dist: 7200, height: 760, y: -300, haze: 0.45, turn: 2 }));
  const few = { low: 1, medium: 2 }[ctx.quality.tier] ?? TEETH.length;
  const teeth = TEETH.slice(0, few).map(([x, z, height], i) =>
    lighter(ctx.mountain({ center: [x, z], dist: 0, height, y: TEETH_FLOOR, haze: 0.4, turn: i * 2.1 })),
  );
  const from = ctx.track.sAt(17.2),
    to = ctx.track.sAt(33.4);
  ctx.update((dt, time, { player }) => {
    const seen = !player || (player.s > from && player.s < to);
    for (const tooth of teeth) tooth.visible = seen;
  });
}

/** The same peak with a quarter of its triangles. These stand in haze, and whatever is in this sky is drawn twice: once more for the shine on the cars. */
function lighter(peak) {
  const shape = peak.geometry,
    points = shape.attributes.position.count,
    faces = shape.index.count / 3;
  for (let segs = 2; segs < 400; segs += 2) {
    // the peak is a grid of rings round the top: find its size, then keep every second ring and spoke
    const rings = points / (segs + 1) - 1,
      row = segs + 1,
      index = [];
    if (!Number.isInteger(rings) || rings % 2 || segs * (2 * rings - 1) !== faces) continue;
    for (let i = 0; i < rings; i += 2)
      for (let j = 0; j < segs; j += 2) {
        const a = i * row + j,
          b = a + 2,
          d = a + 2 * row,
          e = d + 2;
        if (i) index.push(a, b, d);
        index.push(b, e, d);
      }
    shape.setIndex(index);
    break;
  }
  return peak;
}
