// Jiji on paper: where the avenues run and where every tall tower stands. x = east, z = south, in metres.
// The towers are placed by hand, in groups with gaps between them, so that each stretch of road looks at something.

/** The city floor. The expressway stands about eleven metres above it. */
export const STREET_LEVEL = 3.2;

/** Wide straight avenues full of moving traffic. The road looks down each one for a moment as it passes over. */
export const AVENUES = [
  { from: [-285, -152], to: [760, -152], lanes: 3 }, // crosses under the start straight
  { from: [-590, -392], to: [760, -392], lanes: 3 }, // crosses under the end of the start straight
  { from: [-190, 330], to: [-190, -1250], lanes: 2 }, // crosses under the long curve
  { from: [-470, -372], to: [-470, -1250], lanes: 2 }, // crosses under the far side of the long curve
  { from: [128, 345], to: [980, 40], lanes: 4 }, // straight into downtown, dead ahead as you leave the tunnel
];

/** The city train crosses the long curve from north to south and ends inside its station. */
export const METRO = { x: -404, from: -1290, to: -426 };

// Each tower: [design, x, z, compass bearing of its front (0 = north), height scale, width scale]
const N = 0,
  E = 90,
  S = 180,
  W = 270;

export const TOWERS = [
  // The round tower with the saucer, dead ahead of the start straight, and the low shoulders that make it look taller
  ['mnara', 17, -572, S, 1.45, 1.5],
  ['umoja', -78, -745, S, 1.1],
  ['benki', 92, -722, S, 0.9],

  // The canyon round the grid: close enough to look into
  ['dhahabu', -28, -52, E, 1],
  ['kona', -30, -96, E, 1.1],
  ['hoteli', 46, -20, W, 1.15],
  ['taji', 34, -66, W, 1],
  ['umoja', 33, -112, W, 1.25],
  ['benki', -22, 24, E, 1.1],
  ['sindano', -52, 60, E, 0.95],

  // The second gate of towers, just before the bend
  ['mapacha', -30, -250, E, 0.95],
  ['hoteli', -29, -300, E, 1],
  ['pembe', 34, -218, W, 1],
  ['kona', 33, -262, W, 0.95],
  ['umoja', -34, -345, E, 1.2],

  // Outside the long curve: three groups with sky between them
  ['sindano', -150, -745, S, 0.85],
  ['mapacha', -262, -742, S, 1.1],
  ['dhahabu', -318, -748, S, 0.85],
  ['hoteli', -352, -722, S, 1],
  ['kona', -520, -722, S, 1.1],
  ['pembe', -556, -735, S, 0.85],

  // The two that frame the mountain, west of the curve
  ['sindano', -812, -760, E, 1.15],
  ['taji', -775, -735, E, 1],
  ['dhahabu', -800, -590, E, 1.1],
  ['benki', -742, -560, E, 1.2],

  // The way down, on the outside and at its end
  ['umoja', -728, -470, E, 1],
  ['hoteli', -724, -418, E, 1.2],
  ['mapacha', -700, -300, S, 0.9],
  ['kona', -650, -262, N, 1.2],

  // Seen above the roofs of the market
  ['dhahabu', -240, -315, W, 0.95],
  ['pembe', -268, -190, W, 0.9],
  ['taji', -300, -60, N, 0.95],
  ['sindano', -700, -10, E, 0.8],
  ['hoteli', -660, 60, E, 1.1],
  ['benki', -330, 0, N, 1],
  ['kona', -390, 180, N, 1.1],
  ['umoja', -470, 190, N, 1.1],

  // Inside the curve: the old business district, with the station of the city train
  ['umoja', -404, -442, N, 1.15, 1.2],
  ['taji', -150, -470, N, 1],
  ['kona', -110, -440, N, 1],
  ['benki', -230, -500, N, 1.1],
  ['dhahabu', -300, -520, N, 0.8],
  ['hoteli', -380, -560, N, 1],
  ['umoja', -120, -260, E, 1.1],
  ['pembe', -130, -200, E, 0.85],
  ['mapacha', -140, -60, E, 0.8],
  ['benki', -110, 40, E, 1],

  // Downtown, the great cluster: tallest in the middle, stepping down to both sides
  ['sindano', 402, 118, S, 1.55, 1.25],
  ['taji', 520, 40, S, 1.5],
  ['mapacha', 330, 60, S, 1.6, 1.15],
  ['pembe', 455, 190, W, 1.5, 1.2],
  ['dhahabu', 372, 196, W, 1.45, 1.1],
  ['taji', 300, 130, W, 1.2],
  ['mapacha', 560, 150, W, 1.1],
  ['sindano', 285, -10, W, 1],
  ['kona', 260, 70, W, 1.3],
  ['benki', 240, 150, W, 1.1],
  ['pembe', 330, -70, W, 1.05],
  ['taji', 250, -90, W, 1],
  ['hoteli', 205, 205, W, 1.2],
  ['umoja', 222, 20, W, 1.3],
  ['dhahabu', 460, -40, W, 1],
  ['benki', 330, 270, W, 1.2],
  ['kona', 420, 290, W, 1.1],
  ['umoja', 300, 330, W, 1.2],
  ['hoteli', 505, 260, W, 1.2],
  ['taji', 620, 210, W, 0.95],

  // Along the east side, seen to the right of the start straight
  ['kona', 190, -230, W, 1],
  ['mapacha', 230, -290, W, 0.9],
  ['benki', 160, -320, W, 1],
  ['dhahabu', 250, -470, W, 0.9],
  ['hoteli', 150, -520, W, 1],
  ['umoja', 110, -450, W, 1],

  // South of the tunnel, behind you at the ramp and beside you before it
  ['kona', -330, 420, N, 1],
  ['benki', -120, 480, N, 0.9],
  ['umoja', -40, 470, N, 1],
  ['hoteli', 60, 450, N, 1.1],
  ['taji', 150, 400, W, 1],
];

/** Distance from (x, z) to the middle line of the nearest avenue. The train's viaduct counts as a narrow one. */
export function toAvenue(x, z) {
  let best = z < METRO.to ? Math.abs(x - METRO.x) + 9 : 1e9;
  for (const {
    from: [ax, az],
    to: [bx, bz],
  } of AVENUES) {
    const dx = bx - ax,
      dz = bz - az;
    const k = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * k, z - az - dz * k));
  }
  return best;
}

/** The lamp room of the round tower, under its mast. */
export const BEACON = [17, 192, -572];

/** Where the searchlights stand: on the round tower and on the tallest roofs downtown. */
export const BEAMS = [
  [3, 200, -600],
  [402, 300, 104],
  [330, 232, 48],
  [-262, 160, -753],
  [-812, 200, -760],
];
