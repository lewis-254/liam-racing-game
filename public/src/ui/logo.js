// The title lettering. Outlines of Tac One (Afrotype, SIL Open Font License), cut and extended by hand: the T throws speed lines,
// the golden egg rides in the o, and the sunbird's wing is the wind. Drawn as svg so it stays sharp on anything.
import { Print, curve, limb, poly, ell, xf, svg } from './prints/pen.js';
import { eggPath, eggMarks } from './prints/emblems.js';
/* glyph: [advance, outline], y down, baseline at 0, 1000 units to the em */
const G = {
  T: [430, 'M130 0L130 -436L10 -436L10 -554L430 -554L398 -436L298 -436L298 0L130 0Z'],
  u: [494, 'M89 0Q62 -32 47 -86Q31 -139 31 -200L31 -400L202 -400L202 -211Q202 -136 226 -96Q250 -55 284 -35L284 -400L455 -400L455 0L89 0Z'],
  r: [277, 'M31 0L31 -240Q31 -295 45 -332Q58 -368 89 -400L290 -400L291 -398Q242 -357 223 -314Q203 -271 203 -205L203 0L31 0Z'],
  b: [
    486,
    'M40 0L40 -574L211 -574L211 -400L393 -400Q427 -372 448 -316Q469 -260 469 -186Q469 -162 462 -128Q454 -94 437 -60Q420 -26 393 0L40 0ZM211 -34Q255 -67 276 -109Q296 -151 296 -205Q296 -261 270 -303Q243 -345 211 -367L211 -34Z',
  ],
  o: [
    490,
    'M77 0Q43 -57 33 -108Q23 -159 23 -200Q23 -244 34 -300Q44 -356 75 -400L411 -400Q446 -348 457 -296Q467 -243 467 -200Q467 -156 457 -101Q447 -46 414 0L77 0ZM244 -34Q270 -70 282 -112Q294 -154 294 -200Q294 -247 282 -288Q269 -329 244 -366Q219 -329 208 -288Q196 -247 196 -200Q196 -155 208 -116Q219 -76 244 -34Z',
  ],
  D: [
    521,
    'M44 0L44 -554L415 -554Q501 -426 501 -291Q501 -238 490 -183Q479 -128 460 -80Q441 -32 415 0L44 0ZM217 -32Q273 -70 302 -139Q330 -207 330 -282Q330 -334 316 -382Q302 -430 277 -466Q252 -502 217 -516L217 -32Z',
  ],
  a: [
    461,
    'M72 0Q39 -27 27 -66Q14 -104 14 -139Q14 -182 29 -222Q44 -262 72 -281L251 -281Q243 -316 229 -345Q215 -374 196 -398L196 -400L395 -400Q409 -378 420 -333Q430 -287 430 -240L430 0L72 0ZM259 -33L259 -205Q259 -216 259 -226Q258 -235 257 -244Q229 -231 207 -206Q185 -180 185 -142Q185 -109 204 -78Q222 -47 259 -33Z',
  ],
  s: [
    259,
    'M29 0L27 -2Q47 -27 59 -54Q70 -80 70 -105Q70 -125 59 -151Q47 -176 37 -195Q27 -213 20 -234Q12 -254 12 -281Q12 -350 55 -400L229 -400L231 -398Q209 -373 199 -346Q188 -319 188 -297Q188 -278 196 -258Q204 -237 215 -217Q226 -198 237 -171Q248 -144 248 -112Q248 -50 210 0L29 0Z',
  ],
  h: [
    495,
    'M40 0L40 -574L211 -574L211 -400L406 -400Q433 -369 449 -316Q464 -262 464 -200L464 0L293 0L293 -189Q293 -257 272 -299Q250 -341 211 -366L211 0L40 0Z',
  ],
  S: [
    315,
    'M36 0L36 -2Q106 -79 106 -142Q106 -159 102 -176Q97 -193 86 -217Q74 -241 54 -279Q22 -340 22 -395Q22 -432 39 -475Q56 -517 89 -554L276 -554L276 -552Q239 -511 223 -479Q207 -446 207 -412Q207 -387 216 -363Q225 -339 245 -301Q272 -252 283 -222Q293 -191 293 -159Q293 -116 279 -79Q265 -41 233 0L36 0Z',
  ],
  n: [494, 'M39 0L39 -400L405 -400Q432 -369 448 -316Q463 -262 463 -200L463 0L292 0L292 -189Q292 -257 271 -299Q249 -341 210 -366L210 0L39 0Z'],
  i: [253, 'M40 -438L40 -518L213 -518L213 -438L40 -438ZM40 0L40 -400L213 -400L213 0L40 0Z'],
  d: [
    488,
    'M96 0Q69 -26 53 -60Q36 -94 28 -128Q20 -162 20 -186Q20 -260 41 -316Q62 -372 96 -400L278 -400L278 -574L449 -574L449 0L96 0ZM278 -34L278 -367Q246 -345 220 -303Q193 -261 193 -205Q193 -151 214 -109Q234 -67 278 -34Z',
  ],
  A: [
    521,
    'M47 0Q42 -25 37 -64Q32 -103 29 -146Q26 -189 26 -223Q26 -314 46 -401Q66 -488 102 -554L422 -554Q458 -488 478 -401Q498 -314 498 -223Q498 -189 495 -146Q492 -103 488 -64Q483 -25 477 0L305 0Q314 -39 319 -69Q324 -99 327 -130Q330 -161 332 -201L192 -201Q194 -161 197 -130Q200 -99 206 -69Q211 -39 219 0L47 0ZM197 -315L327 -315Q320 -366 303 -420Q286 -474 262 -515Q238 -474 221 -421Q204 -367 197 -315Z',
  ],
  L: [384, 'M44 0L44 -554L215 -554L215 -125L400 -125L368 0L44 0Z'],
  m: [
    742,
    'M40 0L40 -400L640 -400Q661 -383 677 -353Q693 -323 703 -288Q712 -252 712 -216L712 0L541 0L541 -189Q541 -254 515 -297Q488 -340 433 -365L431 -365Q447 -324 453 -291Q459 -258 459 -209L459 0L293 0L293 -185Q293 -247 275 -290Q257 -333 213 -364L211 -364L211 0L40 0Z',
  ],
  P: [
    495,
    'M44 0L44 -554L408 -554Q428 -541 445 -512Q461 -483 472 -447Q482 -411 482 -377Q482 -318 463 -264Q443 -210 408 -171L217 -171L217 0L44 0ZM217 -209Q309 -270 309 -374Q309 -427 284 -466Q258 -505 217 -516L217 -209Z',
  ],
  j: [
    256,
    'M43 -438L43 -518L216 -518L216 -438L43 -438ZM-25 174L-26 173Q5 126 24 69Q43 12 43 -34L43 -400L216 -400L216 27Q216 52 211 81Q206 110 199 135Q191 160 181 174L-25 174Z',
  ],
  e: [
    452,
    'M66 0Q52 -22 42 -68Q31 -114 31 -160L31 -400L389 -400Q422 -373 434 -335Q447 -297 447 -262Q447 -232 436 -200Q425 -168 402 -146L209 -146Q212 -110 224 -74L414 -74L394 0ZM204 -184Q239 -196 258 -217Q276 -238 276 -272Q276 -299 258 -326Q239 -354 202 -367L202 -216Q202 -199 204 -184Z',
  ],
  c: [
    291,
    'M83 0Q56 -37 38 -88Q20 -138 20 -202Q20 -263 33 -310Q46 -357 73 -400L285 -400L285 -399Q241 -353 217 -306Q193 -259 193 -200Q193 -142 221 -94Q249 -45 295 -2L295 0L83 0Z',
  ],
  t: [
    278,
    'M68 0Q54 -22 44 -68Q33 -114 33 -160L33 -500L204 -500L204 -400L264 -400L264 -280L204 -280L204 -195Q204 -129 223 -84Q241 -38 267 -2L267 0L68 0Z',
  ],
};
const word = (t, x, y, s, kern = {}) => {
  let d = '',
    o = 0;
  const at = [];
  [...t].forEach((c, i) => {
    o += kern[i] || 0;
    at.push(x + o * s);
    d += xf(G[c][1], [s, 0, 0, s, x + o * s, y]);
    o += G[c][0];
  });
  return { d, w: o * s, at };
};
const INK = '#17153B',
  CHALK = '#FFFDF6',
  RED = '#E0221B',
  YOLK = '#FFB21A',
  ROSE = '#FF6A4D',
  DEEP = '#EE8412';
const lean = d => xf(d, [1, 0, -0.12, 1, 0, 0]); // the whole thing leans into the climb

/** The bird, flying right. Beak tip near 0,0; the wing runs back a long way. */
function bird() {
  const p = new Print();
  const k = 4.5,
    tip = {};
  const lead = [
      [34, -8],
      [30, -34],
      [14, -58],
      [-12, -76],
      [-46, -84],
    ],
    on = t => {
      const x = t * 4,
        i = Math.min(3, x | 0),
        q = x - i;
      return [lead[i][0] + (lead[i + 1][0] - lead[i][0]) * q, lead[i][1] + (lead[i + 1][1] - lead[i][1]) * q];
    };
  const far = [
    [52, -18],
    [68, -46],
    [68, -76],
    [54, -102],
  ];
  const line = (x, y, l, up) => [
    [x, y],
    [x - l * 0.42, y + 1.2 - up * 0.3],
    [x - l, y - up],
  ];
  p.at(0, 0, k, 0, () => {
    [
      [60, -34, 70, 6],
      [67, -50, 86, 8],
      [67, -66, 92, 9],
      [63, -81, 80, 8],
      [56, -95, 58, 5],
    ].forEach(([x, y, l, u], i) => {
      const q = line(x, y, l, u);
      p.ink(INK, limb(q, [19, 16, 1.6], tip)).ink(i % 2 ? ROSE : RED, limb(q, [12.6, 9.6, 0.2], tip));
    });
    p.ink(INK, limb(far, [17, 16, 13, 5])).ink(DEEP, limb(far, [9.6, 9, 7, 0.6]));
    for (const [y, l, c] of [
      [3, 190, RED],
      [12, 236, YOLK],
    ]) {
      const q = [
        [-14, y - 5],
        [-76, y + 3],
        [-140, y + 1],
        [-20 - l, y - 9],
      ];
      p.ink(INK, limb(q, [15, 13, 11, 1], tip)).ink(c, limb(q, [8, 6.8, 5.2, 0.2], tip));
    }
    const F = [
      [0.05, 84, 3],
      [0.19, 150, 5],
      [0.33, 116, 5],
      [0.47, 214, 8],
      [0.61, 172, 7],
      [0.75, 262, 10],
      [0.88, 206, 7],
      [1, 238, 6],
    ];
    const Q = F.map(([t, l, u]) => {
      const [x, y] = on(t);
      return line(x + 4, y + 1, l, u);
    });
    Q.forEach(q => p.ink(INK, limb(q, [19.6, 16.6, 1.6], tip)));
    Q.forEach((q, i) => p.ink(i % 3 === 0 && i ? CHALK : YOLK, limb([q[0], q[1], [q[2][0] + 5, q[2][1]]], [12.6, 9.8, 0.2], tip)));
    F.forEach(([t], i) => {
      if (i > 6) return;
      const [x, y] = on(t);
      p.ink(
        RED,
        limb(
          [
            [x + 2, y + 1],
            [x - 18, y + 1],
            [x - 34, y + 0.6],
          ],
          [12, 9.4, 0.3],
          tip,
        ),
      );
    });
    p.ink(INK, limb(lead, [25, 24, 21, 15, 5]))
      .ink(YOLK, limb(lead, [16, 15.4, 13, 8, 0.6]))
      .ink(
        INK,
        [0.1, 0.28, 0.46, 0.64, 0.82].map(t => ell(...on(t), 2.7 - t)),
      );
    p.ink(
      INK,
      limb(
        [
          [86, -28],
          [110, -39],
          [133, -36],
          [152, -16],
        ],
        [15, 12, 9.4, 3],
      ),
    ).ink(
      DEEP,
      limb(
        [
          [86, -28],
          [110, -39],
          [133, -36],
          [150, -18],
        ],
        [8, 5.6, 3.6, 0.5],
        tip,
      ),
    );
    p.ink(
      INK,
      curve([
        [99, -21, 1],
        [94, -36],
        [79, -43],
        [61, -35],
        [40, -23],
        [8, -12],
        [-26, 0],
        [-46, 9, 1],
        [-14, 19],
        [22, 24],
        [56, 15],
        [78, -1],
        [90, -11],
      ]),
    );
    p.ink(
      DEEP,
      curve([
        [91, -20, 1],
        [87, -31],
        [78, -37],
        [64, -30],
        [42, -18],
        [10, -8],
        [-22, 3],
        [-30, 7, 1],
        [-10, 5],
        [30, -4],
        [60, -16],
        [78, -20],
      ]),
    )
      .ink(
        YOLK,
        curve([
          [92, -20, 1],
          [88, -32],
          [78, -37],
          [64, -30],
          [55, -22],
          [66, -17.6],
          [80, -16],
        ]),
      )
      .ink(
        RED,
        curve([
          [54, -14, 1],
          [72, -12.6],
          [82, -10],
          [70, 1],
          [52, 11],
          [22, 18.6],
          [-8, 15],
          [-24, 9, 1],
          [8, 6],
          [34, -2],
        ]),
      );
    p.ink(
      INK,
      [
        [53, -3.6],
        [40, 4],
        [26, 8.6],
        [60, -7.6],
        [12, 11],
      ].map(([x, y]) =>
        curve([
          [x - 5, y + 2, 1],
          [x, y - 2.8],
          [x + 5, y - 0.6, 1],
          [x, y + 0.6],
        ]),
      ),
    );
    p.ink(INK, ell(79.6, -27.4, 5.2)).ink(CHALK, ell(81.4, -29.4, 2));
  });
  return p;
}
let made;
const build = () => {
  if (made) return made;
  const T = word('Turbo', 0, 0, 1, { 1: -46, 2: -10, 3: -14, 4: -18 }),
    D = word('Dash', 356, 624, 1, { 1: -12, 2: -10, 3: -8 }),
    S = word('Sunbird', 0, 0, 0.43, { 1: -6 }),
    A = word('ALiam', 0, 0, 0.2, { 1: 150, 2: -10 }),
    J = word('Project', 0, 0, 0.2, { 1: -16 });
  // the o loses its own middle and gains a nest; the T and D throw lines
  const o = T.at[4],
    oBody = xf(G.o[1].split('Z')[0] + 'Z', [1, 0, 0, 1, o, 0]);
  const turbo =
    'Turb'
      .split('')
      .map((c, i) => xf(G[c][1], [1, 0, 0, 1, T.at[i], 0]))
      .join('') + oBody;
  const dart = (x, y, l, h) =>
    poly([
      [x, y],
      [x, y + h],
      [x - l, y + h * 0.62],
      [x - l, y + h * 0.38],
    ]);
  const tl = dart(14, -554, 262, 33) + dart(14, -510, 150, 31) + dart(14, -468, 218, 32);
  const dl = [
    [100, 330, 34],
    [150, 226, 34],
    [200, 372, 34],
    [250, 258, 34],
    [300, 166, 34],
  ]
    .map(([y, l, hh]) => dart(404, 86 + y, l, hh))
    .join('');
  return (made = { turbo: lean(turbo + tl), dash: lean(D.d + dl), egg: [o + 245, -198], sun: S, liam: A, project: J, bird: bird() });
};

/** Logo markup. kind 'full' has the bird and the names; 'word' is the two words only. */
export function logoSvg(kind = 'full') {
  const L = build(),
    full = kind === 'full';
  const eggP = new Print();
  eggP.at(L.egg[0] + 24, L.egg[1], 2.62, 0.1, () => {
    eggP.ink(INK, eggPath(114, 0.8)).ink(YOLK, eggPath(101, 0.79));
    eggMarks(eggP);
  });
  const plates = (d, k) =>
    `<g class="lg-${k}"><path class="lg-out" d="${d}" fill="${INK}" stroke="${INK}" stroke-width="78" stroke-linejoin="round"/><path class="lg-red" transform="translate(17 21)" d="${d}" fill="${RED}" stroke="${INK}" stroke-width="0"/><path class="lg-key" d="${d}" fill="${CHALK}"/></g>`;
  const eggs = `<g class="lg-egg">${eggP.L.map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('')}</g>`;
  const bird = `<g class="lg-bird" transform="translate(1560 -668)">${L.bird.L.map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('')}</g>`;
  const ribbon = (x0, x1, y0, y1, n) => {
    let q = `M${x0} ${y0}L${x1} ${y0}`;
    const st = (y1 - y0) / n;
    for (let i = 0; i < n; i++) q += `L${x1 + 34} ${y0 + st * (i + 0.5)}L${x1} ${y0 + st * (i + 1)}`;
    return lean(q + `L${x0} ${y1}Z`);
  };
  const sw = L.sun.w,
    pw = Math.max(L.liam.w, L.project.w),
    rib = (d, fill) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="66" stroke-linejoin="round" paint-order="stroke"/>`;
  const tag = `<g class="lg-tag" transform="translate(196 1000)">${rib(ribbon(sw + 60, sw + pw + 196, -240, 48, 5), RED)}<g fill="${CHALK}"><path transform="translate(${sw + 158} -116)" d="${lean(L.liam.d)}"/><path transform="translate(${sw + 158 - 16} 18)" d="${lean(L.project.d)}"/></g>${rib(ribbon(-64, sw + 54, -262, 70, 5), YOLK)}<path fill="${INK}" transform="translate(0 22)" d="${lean(L.sun.d)}"/></g>`;
  return full
    ? `<svg xmlns="http://www.w3.org/2000/svg" class="logo" viewBox="-370 -1190 2760 2330" role="img" aria-label="Turbo Dash: Sunbird. A Liam Project"><g transform="rotate(-3.5 1000 0)">${tag}${plates(L.dash, 'dash')}${plates(L.turbo, 'turbo')}${eggs}${bird}</g></svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" class="logo" viewBox="-300 -620 2580 1290" role="img" aria-label="Turbo Dash">${plates(L.dash, 'dash')}${plates(L.turbo, 'turbo')}${eggs}</svg>`;
}
