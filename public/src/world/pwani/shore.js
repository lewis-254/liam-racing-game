// The shape of Pwani: where the land ends, how the beach shelves into the lagoon, the islands, the bay inside the lap,
// the hill and the harbour channel. Everything the water does (bands of colour, reefs, foam) follows from these numbers.
import { clamp, lerp, smooth, makeNoise } from '../../core/math.js';

const noise = makeNoise(11);

/** The coastline as [x, z], going round with the land inside. */
const COAST = [
  // the beach beside the start straight, north to where the causeway begins
  [-26, 200],
  [-31, 100],
  [-27, 0],
  [-33, -110],
  [-27, -220],
  [-32, -320],
  [-25, -400],
  [-14, -436],
  [2, -446],
  // the south shore of the bay: it comes up close to the palm road and the landing after the jump
  [20, -440],
  [42, -390],
  [56, -320],
  [96, -256],
  [160, -216],
  [230, -206],
  [300, -218],
  [360, -246],
  [430, -252],
  [500, -266],
  [560, -286],
  [630, -300],
  // the cove inside the curve of the hill
  [726, -302],
  [778, -314],
  [822, -354],
  [832, -408],
  [798, -460],
  [745, -470],
  [700, -482],
  [655, -518],
  [612, -556],
  // the waterfront under the old town
  [560, -582],
  [482, -626],
  [432, -672],
  [414, -730],
  [424, -790],
  [452, -850],
  [466, -900],
  [448, -950],
  [400, -985],
  // the headland with the fort
  [330, -1003],
  [240, -1010],
  [196, -1030],
  [188, -1060],
  [200, -1088],
  [240, -1106],
  [340, -1110],
  [440, -1100],
  // the mainland behind the town
  [540, -1096],
  [640, -1140],
  [780, -1240],
  [1000, -1400],
  [1700, -1700],
  [1700, -900],
  [1320, -830],
  [1120, -740],
  [1010, -650],
  // the ocean side of the hill, and the harbour
  [962, -560],
  [1000, -470],
  [1022, -350],
  [1000, -240],
  [930, -160],
  [850, -120],
  [790, -90],
  [700, -120],
  [640, -112],
  // the beach beside the palm road, all the way round to the start
  [560, -132],
  [470, -124],
  [392, -74],
  [340, -8],
  [290, 62],
  [282, 178],
  [236, 228],
  [166, 268],
  [92, 266],
  [34, 230],
  [-20, 188],
];

/** The channel from the bay to the harbour, right under the big jump: [x, z, half width]. */
const CHANNEL = [
  [560, -440, 60],
  [626, -340, 34],
  [676, -258, 24],
  [700, -190, 28],
  [712, -80, 60],
];

/** Sandbanks and small islands: [x, z, radius, height]. The low ones only just break the surface. */
export const ISLANDS = [
  [-150, -560, 30, 1.9],
  [-262, -716, 44, 2.6],
  [-122, -842, 22, 1.5],
  [-96, -330, 26, 0.28],
  [-196, -196, 34, 1.7],
  [-90, -700, 20, 0.22],
  [-376, -990, 52, 3],
  [150, -640, 24, 1.6],
  [214, -800, 18, 0.3],
  [262, -520, 30, 2],
  [106, -500, 16, 0.25],
  [330, -700, 22, 1.4],
  [-330, -430, 40, 2.2],
  [-60, -990, 24, 0.3],
  [60, -1230, 40, 2.4],
];

/** Metres from the coast: positive on land. Exact, and slow: see coastMap(). */
function measure(x, z) {
  let best = 1e12,
    inside = false;
  for (let i = 0, j = COAST.length - 1; i < COAST.length; j = i++) {
    const [ax, az] = COAST[i],
      [bx, bz] = COAST[j],
      dx = bx - ax,
      dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    const ex = x - ax - dx * t,
      ez = z - az - dz * t;
    best = Math.min(best, ex * ex + ez * ez);
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return Math.sqrt(best) * (inside ? 1 : -1);
}

/** The same distance read from a table with a value every 10 metres, because the terrain asks a quarter of a million times. */
function coastMap() {
  const step = 10,
    x0 = -960,
    z0 = -1840,
    w = 281,
    h = 281,
    table = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) table[j * w + i] = measure(x0 + i * step, z0 + j * step);
  return (x, z) => {
    const u = clamp((x - x0) / step, 0, w - 1.001),
      v = clamp((z - z0) / step, 0, h - 1.001),
      i = Math.floor(u),
      j = Math.floor(v),
      a = j * w + i;
    return lerp(lerp(table[a], table[a + 1], u - i), lerp(table[a + w], table[a + w + 1], u - i), v - j);
  };
}

/** The crest of the hill: it runs along the outside of the road, so that the land falls away toward the bay. */
const RIDGE = [
  [770, -630],
  [850, -560],
  [925, -480],
  [946, -390],
  [905, -270],
  [790, -205],
  [700, -205],
  [610, -180],
  [540, -170],
];

function fromLine(line, x, z) {
  let best = 1e12;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1],
      [bx, bz] = line[i],
      dx = bx - ax,
      dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2);
  }
  return Math.sqrt(best);
}

/** Metres from the bank of the channel: negative in the water. */
function fromChannel(x, z) {
  let best = 1e9;
  for (let i = 1; i < CHANNEL.length; i++) {
    const [ax, az, ar] = CHANNEL[i - 1],
      [bx, bz, br] = CHANNEL[i],
      dx = bx - ax,
      dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - lerp(ar, br, t));
  }
  return best;
}

/** Depth of the lagoon away from the shore: sandbanks, turquoise shallows, blue holes, and the drop beyond the reef. */
function seabed(x, z, off) {
  const big = noise.fbm(x * 0.0055 + 9, z * 0.0055, 3),
    small = noise.fbm(x * 0.02, z * 0.02 + 5, 2);
  const lagoon = 1.1 + 4.4 * smooth(-0.2, 0.5, big) + 0.5 * small;
  const reefEdge = smooth(-360, -520, x) + smooth(-1200, -1420, z) + smooth(380, 620, z) + smooth(1080, 1300, x) * smooth(-700, -560, z);
  const deep = lerp(lagoon, 13, clamp(reefEdge, 0, 1));
  return -lerp(off * 0.035, deep, smooth(4, 70, off));
}

/** How high the land would like to be, away from the beach. */
function upland(x, z) {
  const hill = lerp(19, 27, smooth(560, 720, x)) * smooth(165, 48, fromLine(RIDGE, x, z)),
    town = 9.5 * smooth(330, 150, Math.hypot(x - 570, z + 810));
  const inner = 6 * smooth(260, 60, Math.hypot(x - 150, z + 40)),
    back = 34 * smooth(1000, 1500, x - z * 0.35) * smooth(-560, -900, z);
  return 1.4 + Math.max(hill, town, inner) + back + 1.6 * noise.fbm(x * 0.012 + 3, z * 0.012, 3);
}

/** The ground of the whole world. q: the nearest piece of road ({ i, dist, side }). fort and view: [first, last] sample of road on the headland, and on the top of the hill. */
export function groundHeight(fort, view = [0, -1]) {
  const inland = coastMap();
  return (x, z, q) => {
    const ragged = noise.fbm(x * 0.016, z * 0.016, 3) * 13;
    let edge = inland(x, z) + ragged * 0.7;
    let y = edge > 0 ? Math.min(edge * 0.075, 1.5) + upland(x, z) * smooth(12, 74, edge) : seabed(x, z, -edge);
    if (edge < 0) {
      for (const [ix, iz, r, h] of ISLANDS) {
        if (Math.abs(x - ix) > r * 3 || Math.abs(z - iz) > r * 3) continue;
        const d = Math.hypot(x - ix, (z - iz) * 1.25) + ragged * 0.8;
        if (d < r * 2.6) y = Math.max(y, lerp(y, h, smooth(r * 2.4, r * 0.35, d)));
      }
    }
    const bank = fromChannel(x, z);
    if (bank < 16) y = lerp(Math.min(y, -4.5), y, smooth(-2, 13, bank + ragged * 0.35));
    if (q && q.i >= fort[0] && q.i <= fort[1]) y = lerp(8.3, y, smooth(31, 47, q.dist));
    // inside the curve of the hill a green slope runs down to the cove, steep enough that nothing hides the bay
    if (q && q.side > 0 && q.i >= view[0] && q.i <= view[1] && q.dist < 400) {
      const slope = Math.max(1.5, q.y - 2.6 - (q.dist - 13) * 0.5 + ragged * 0.12);
      y = edge > 0 && bank > 16 && q.dist < 90 ? lerp(Math.min(y, slope), slope, smooth(0, 26, edge)) : Math.min(y, slope);
    }
    return y;
  };
}

/** Sand, lawn, red earth, coral rock. */
export function groundColor(THREE) {
  const c1 = new THREE.Color('#f7ebcd'),
    wet = new THREE.Color('#d9c493'),
    green = new THREE.Color('#9fb765'),
    dark = new THREE.Color('#6f9a4e');
  const earth = new THREE.Color('#bd6a3f'),
    street = new THREE.Color('#dcc7a0'),
    coral = new THREE.Color('#f0dcb4'),
    shade = new THREE.Color('#dba873');
  return (x, z, y, slope, road, c) => {
    const n = noise.fbm(x * 0.03, z * 0.03),
      high = smooth(1.7, 3.4, y + n * 1.1);
    const hill = smooth(150, 70, fromLine(RIDGE, x, z)) * smooth(560, 640, x),
      town = smooth(250, 170, Math.hypot(x - 545, z + 810)) + smooth(200, 120, Math.hypot(x - 330, z + 1055));
    c.copy(wet).lerp(c1, smooth(0.1, 0.8, y));
    c.lerp(n > 0 ? green : dark, high * 0.92 * smooth(1.5, 9, road + n * 5));
    c.lerp(earth, hill * high * smooth(-0.35, 0.25, n + 0.25) * 0.9);
    c.lerp(street, clamp(town, 0, 1) * high * 0.85);
    c.lerp(n > 0 ? coral : shade, smooth(0.12, 0.3, slope) * high);
    // bushes and grass cling to the bluffs above the cove, in patches
    if (hill > 0) c.lerp(dark, smooth(-0.1, 0.25, noise.fbm(x * 0.04 + 7, z * 0.04)) * high * hill * smooth(0.02, 0.06, slope) * 0.85);
  };
}
