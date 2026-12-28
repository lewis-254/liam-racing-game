// The map: the climb from the Indian Ocean to the summit and up into the stars, one long printed cloth. The car drives along it from stop to stop.
import { h, frag, num, time, word, calm } from '../dom.js';
import { featherIcon, lock } from '../icons.js';
import { inks, useCloth } from '../kanga.js';
import { paint, limb } from '../prints/pen.js';
import { land, road, stitches, RAW, ORDER, WORLD_X } from '../prints/land.js';
import { blade } from '../prints/emblems.js';
import { carSvg } from '../prints/cars.js';
import { clamp, lerp, sat } from '../../core/math.js';
const hexRgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
/** Sky, sun (x, y as a share of the screen, size in rem, colour) and stars at every stop. */
const AIR = {
  'pwani-1': ['#BFEDE5', 0.3, 0.3, 9, '#FF6A4D', 0],
  'pwani-2': ['#FFC9A6', 0.24, 0.42, 11, '#FF5A3C', 0],
  'nyika-1': ['#FFC45C', 0.3, 0.34, 15, '#FFF3DC', 0],
  'nyika-2': ['#F2935A', 0.34, 0.4, 17, '#E8501A', 0],
  'jiji-1': ['#4632AE', 0.74, 0.2, 6, '#FFFDF6', 0.8],
  'jiji-2': ['#2E2184', 0.7, 0.17, 6, '#FF9A3D', 1],
  'ziwa-1': ['#FFD9CC', 0.6, 0.36, 10, '#FF7E98', 0],
  'ziwa-2': ['#D7E8EE', 0.52, 0.33, 10, '#FFFDF6', 0],
  'moto-1': ['#8A4F74', 0.3, 0.4, 12, '#FF5A1F', 0.1],
  'moto-2': ['#4F3A6B', 0.26, 0.46, 12, '#FFD23A', 0.35],
  'kilele-1': ['#183A72', 0.78, 0.2, 5, '#CFEAF5', 1],
  'kilele-2': ['#FF9E80', 0.4, 0.46, 19, '#FFE3B0', 0.1],
  'nyota-1': ['#1A1250', 0.2, 0.7, 7, '#FFC83D', 1],
};
const KIND = { race: 'Race', duel: 'Duel', storm: 'Storm run', elimination: 'Last car out', climb: 'The climb' };
/** The summit is won, but nobody has stopped above it yet (game/summit.js): the Star Road stays shut, and the summit's stop leads back up to the free road. */
export const waiting = S => {
  const e = S?.event?.('kilele-2');
  return !!e?.done && !e.feathers?.[2];
};
export const describe = e =>
  [KIND[e.kind] || 'Race', e.kind === 'elimination' ? null : `${word(e.laps)} laps`, e.field > 2 ? `${word(e.field)} cars` : null]
    .filter(Boolean)
    .join(', ');

function sign(state, got) {
  const col = { done: '#FFB21A', next: '#E0221B', shut: '#201D50' }[state],
    ring = state === 'shut' ? '#46438F' : '#17153B';
  const f = [-38, 0, 38]
    .map((a, i) => {
      const on = got[i];
      return state === 'shut'
        ? ''
        : `<g transform="translate(40 40) rotate(${a}) translate(0 -23)"><path d="${blade(31, 0.42)}" fill="${on ? '#FFB21A' : '#FFFDF6'}" fill-opacity="${on ? 1 : 0.55}" stroke="#17153B" stroke-width="${on ? 3.4 : 2.6}" ${on ? '' : 'stroke-dasharray="4 3"'} stroke-linejoin="round" paint-order="stroke"/>${
            on
              ? `<path d="${limb(
                  [
                    [0, 0],
                    [0, -26],
                  ],
                  [2.4, 0.6],
                  { cap: 'flat' },
                )}" fill="#17153B"/>`
              : ''
          }</g>`;
    })
    .join('');
  return frag(
    `<svg viewBox="0 -18 80 158" aria-hidden="true"><path fill="${ring}" d="M36.5 58H43.5V138H36.5Z"/>${f}<circle cx="40" cy="40" r="24" fill="${ring}"/><circle cx="40" cy="40" r="19" fill="${col}"/>${state === 'done' ? '<path d="M31 40L38 47L50 33" fill="none" stroke="#17153B" stroke-width="5.4"/>' : state === 'next' ? '<path fill="#FFFDF6" d="M40 27L43.6 35.6L53 36.3L45.8 42.4L48 51.5L40 46.6L32 51.5L34.2 42.4L27 36.3L36.4 35.6Z"/>' : '<circle cx="40" cy="40" r="4" fill="#46438F"/>'}</svg>`,
  );
}

export default function map(C, { focus } = {}, done) {
  const S = C.save,
    E = C.events,
    wait = waiting(S),
    cur = wait ? C.eventById('kilele-2') : S.current(),
    isOpen = e => S.open(e.id) && !(wait && e.id === 'nyota-1'),
    got = e => S.event(e.id).feathers || [];
  let sel = Math.max(
    0,
    E.findIndex(e => e.id === (focus?.id || focus || cur.id)),
  );
  if (!isOpen(E[sel])) sel = E.indexOf(cur);
  const next = E.indexOf(cur),
    above = e => wait && e === cur;
  const stopS = E.map(e => road.stop[e.id]),
    high = E.map(e => Math.min(6200, C.worlds[e.world].altitude));
  const sky = h('div.mp-sky'),
    sun = h('div.mp-sun'),
    stars = h('canvas.mp-stars'),
    far = h('canvas.mp-far'),
    world = h('div.mp-world'),
    car = h('div.mp-car', {
      html: carSvg(S.data.car, C.carLook(S.data.car).paint, C.carLook(S.data.car).paint2, { number: C.carLook(S.data.car).number, edge: '#FFFDF6' }),
    });
  const signs = E.map((e, i) => {
    const st = above(e) ? 'next' : S.event(e.id).done ? 'done' : isOpen(e) ? 'next' : 'shut';
    const b = h(
      'button.mp-stop.' + st,
      {
        tabIndex: -1,
        'aria-label': `${e.name}, ${C.worlds[e.world].name}`,
        onclick: ev => {
          ev.stopPropagation();
          if (moved > 6) return;
          if (sel === i) go();
          else choose(i);
        },
      },
      sign(st, got(e)),
    );
    if (st === 'next') b.append(h('i.mp-flag'));
    return b;
  });
  const wName = h('h1.mp-name'),
    wNote = h('p.mp-note'),
    alt = h('b.run'),
    altBox = h('p.mp-alt', alt);
  const card = h('section.mp-card', { 'aria-live': 'polite' }),
    hint = h('p.mp-hint');
  const el = h(
    'div',
    { 'aria-label': 'Rally map' },
    sky,
    stars,
    sun,
    far,
    world,
    h('header.mp-head', wName, wNote, altBox),
    card,
    h('button.b.sml.mp-back', { onclick: () => back() }, 'Back'),
  );
  /* ---- printing the land, nearest world first ---- */
  let k = 1,
    px = 1,
    W = 1,
    H = 1,
    view = { x: 0, y: 0 },
    cx = 0.6,
    cy = 0.5;
  const sheets = {};
  const shut = w => !E.some(e => e.world === w && isOpen(e));
  const lastOpen = E.reduce((a, e, i) => (isOpen(e) ? i : a), 0),
    openTo = stopS[lastOpen];
  for (const w of ORDER) {
    const c = h('canvas');
    sheets[w] = c;
    world.append(c);
  }
  world.append(...signs, car);
  const roadPath = (from, to) => {
    const p = new Path2D();
    let on = false;
    road.pts.forEach((q, i) => {
      if (road.L[i] < from || road.L[i] > to) return;
      on ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]);
      on = true;
    });
    return p;
  };
  const driven = roadPath(0, openTo),
    ahead = roadPath(openTo, 1e9),
    lit = roadPath(road.stop['kilele-2'] + 60, 1e9),
    starOpen = openTo > road.stop['kilele-2'] + 200;
  function printWorld(w) {
    const c = sheets[w],
      { print, box } = land(w),
      s = px;
    c.width = Math.ceil(box[2] * s);
    c.height = Math.ceil(box[3] * s);
    const x = c.getContext('2d'),
      raw = shut(w);
    paint(x, print, raw ? RAW : inks(w), [s, 0, 0, s, -box[0] * s, -box[1] * s], raw ? 0 : 0.9 * Math.min(1, s));
    x.setTransform(s, 0, 0, s, -box[0] * s, -box[1] * s);
    x.lineJoin = x.lineCap = 'round';
    if (w !== 'pwani' && w !== 'nyota') {
      x.fillStyle = raw ? '#46438F' : '#FFFDF6';
      x.fill(new Path2D(stitches(w)));
    }
    x.strokeStyle = '#17153B';
    x.lineWidth = 25;
    x.stroke(ahead);
    x.lineCap = 'butt';
    x.strokeStyle = '#8D89C9';
    x.lineWidth = 4.4;
    x.setLineDash([15, 11]);
    x.stroke(ahead);
    x.setLineDash([]);
    x.lineCap = 'round';
    x.strokeStyle = '#17153B';
    x.lineWidth = 27;
    x.stroke(driven);
    x.strokeStyle = '#FFFDF6';
    x.lineWidth = 17.5;
    x.stroke(driven);
    x.lineCap = 'butt';
    x.strokeStyle = '#E0221B';
    x.lineWidth = 3.4;
    x.setLineDash([15, 11]);
    x.stroke(driven);
    x.setLineDash([]);
    if (starOpen) {
      x.lineCap = 'round';
      for (const [q, lw] of [
        ['#17153B', 29],
        ['#FFC83D', 22],
        ['#FF7EA8', 13],
        ['#FFFDF6', 5],
      ]) {
        x.strokeStyle = q;
        x.lineWidth = lw;
        x.stroke(lit);
      }
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
  }
  function place() {
    for (const w of ORDER) {
      const b = land(w).box,
        c = sheets[w];
      c.style.cssText = `left:${b[0] * k}px;top:${b[1] * k}px;width:${b[2] * k}px;height:${b[3] * k}px`;
    }
    E.forEach((e, i) => {
      const [x, y] = road.at(stopS[i]);
      signs[i].style.transform = `translate(${x * k}px,${y * k}px)`;
    });
    el.style.setProperty('--k', k);
  }
  let job = 0;
  function size() {
    W = innerWidth;
    H = innerHeight;
    const tall = H > W,
      D = Math.min(devicePixelRatio, 2);
    const short = H < 500;
    k = tall ? clamp((H * 0.6) / 700, 0.62, 2) : short ? clamp(H / 560, 0.55, 1) : H / 820;
    cx = tall ? 0.5 : 0.63;
    cy = tall ? 0.37 : short ? 0.62 : 0.6;
    px = Math.min(k * D, matchMedia('(pointer:coarse)').matches ? 1.15 : 1.5);
    place();
    const near = [...ORDER].sort((a, b) => dist(a) - dist(b)),
      id = ++job;
    let i = 0;
    const step = () => {
      if (id !== job || (!el.isConnected && i > 1)) return;
      if (i < near.length) {
        printWorld(near[i++]);
        i < 2 ? step() : setTimeout(step, 24);
      }
    };
    step();
    printSky();
  }
  const dist = w => Math.max(0, WORLD_X[w][0] - road.at(stopS[sel])[0], road.at(stopS[sel])[0] - WORLD_X[w][1]);
  function printSky() {
    const D = Math.min(devicePixelRatio, 1.5);
    const fq = Math.min(1, 3000 / (W * 2.2)) * Math.min(D, 1.2);
    far.width = Math.ceil(W * 2.2 * fq);
    far.height = Math.ceil(H * fq);
    far.style.width = W * 2.2 + 'px';
    far.style.height = H + 'px';
    let x = far.getContext('2d');
    const q = far.height / 1000,
      U = far.width / q;
    x.scale(q, q);
    const ridge = (y, a, f, o) => {
      x.fillStyle = `rgba(23,21,59,${a})`;
      x.beginPath();
      x.moveTo(0, 1000);
      for (let t = 0; t <= U + 20; t += 20) x.lineTo(t, y - Math.abs(Math.sin(t * f + o)) * 130 - Math.abs(Math.sin(t * f * 2.7 + o * 2)) * 46);
      x.lineTo(U + 20, 1000);
      x.fill();
    };
    ridge(660, 0.09, 0.0031, 0.6);
    ridge(770, 0.1, 0.0043, 2);
    x.fillStyle = 'rgba(255,253,246,.5)';
    for (let i = 0, cx0 = 240; cx0 < U + 100; i++, cx0 += 380 + ((i * 137) % 160)) {
      const cy0 = 130 + ((i * 83) % 150),
        s = 0.72 + ((i * 29) % 50) / 100;
      x.beginPath();
      for (const [a, b, r] of [
        [-70, 0, 26],
        [-34, -14, 36],
        [10, -22, 42],
        [52, -8, 32],
        [84, 2, 22],
      ])
        x.ellipse(cx0 + a * s, cy0 + b * s, r * s, r * s, 0, 0, 7);
      x.rect(cx0 - 92 * s, cy0, 196 * s, 24 * s);
      x.fill();
    }
    stars.width = W * D;
    stars.height = H * D;
    x = stars.getContext('2d');
    x.scale(D, D);
    x.fillStyle = '#FFFDF6';
    let s = 3;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 130; i++) {
      const q = 0.6 + r() * 1.3;
      x.beginPath();
      x.arc(r() * W, r() * H * 0.8, q, 0, 7);
      x.fill();
    }
  }
  /* ---- driving along it ---- */
  let at = stopS[sel],
    vel = 0,
    to = at,
    drag = null,
    moved = 0,
    raf = 0,
    last = 0,
    face = 1,
    tilt = 0,
    lastW = '',
    lastAlt = -1,
    lastSky = '';
  const xToS = x => {
    let a = 0;
    for (let i = 0; i < road.pts.length; i++)
      if (road.pts[i][0] >= x) {
        a = road.L[i];
        break;
      } else a = road.L[i];
    return a;
  };
  function air(s) {
    let i = 0;
    while (i < stopS.length - 2 && s > stopS[i + 1]) i++;
    const t = sat((s - stopS[i]) / (stopS[i + 1] - stopS[i])),
      a = AIR[E[i].id],
      b = AIR[E[i + 1].id];
    return { a, b, i, t, q: t * t * (3 - 2 * t) };
  }
  function draw() {
    const [x, y, ang] = road.at(at),
      sx = x * k,
      sy = y * k;
    const tx = W * cx - sx,
      ty = clamp(H * cy - sy, H * (H > W ? 0.62 : 1) - 1300 * k, 560 * k + H * 0.2);
    view.x = tx;
    view.y = ty;
    world.style.transform = `translate3d(${tx}px,${ty}px,0)`;
    far.style.transform = `translate3d(${lerp(0, -W * 1.2, sat(at / road.len))}px,${H * 0.1 - (y - 800) * k * 0.12}px,0)`;
    const dir = Math.cos(ang) >= 0 ? 1 : -1,
      going = Math.abs(vel) > 30 ? Math.sign(vel) : 1;
    face = dir * going;
    const cs = Math.min(at, openTo),
      [qx, qy, qa] = cs === at ? [x, y, ang] : road.at(cs),
      a = Math.cos(qa) >= 0 ? qa : qa - Math.PI;
    tilt = Math.atan2(Math.sin(a), Math.cos(a));
    car.style.transform = `translate(${qx * k}px,${qy * k}px) rotate(${tilt}rad) scaleX(${cs === at ? face : 1})`;
    const w = air(at),
      m = (i, u) => lerp(w.a[i], w.b[i], u);
    const ca = hexRgb(w.a[0]),
      cb = hexRgb(w.b[0]),
      col = `rgb(${ca.map((v, i) => Math.round(lerp(v, cb[i], w.q)))})`;
    if (col !== lastSky) {
      lastSky = col;
      sky.style.backgroundColor = col;
      const sa = hexRgb(w.a[4]),
        sb = hexRgb(w.b[4]);
      sun.style.backgroundColor = `rgb(${sa.map((v, i) => Math.round(lerp(v, sb[i], w.q)))})`;
      stars.style.opacity = m(5, w.q).toFixed(2);
      far.style.opacity = (1 - m(5, w.q) * 0.55).toFixed(2);
    }
    sun.style.transform = `translate(${m(1, w.q) * W}px,${m(2, w.q) * H}px) scale(${m(3, w.q) / 20})`;
    // at a stop, the height that its signs and postcards give
    const here = stopS.findIndex(q => Math.abs(q - at) < 30),
      metres = here < 0 ? Math.round(lerp(high[w.i], high[w.i + 1], w.t)) : high[here];
    if (metres !== lastAlt) {
      lastAlt = metres;
      alt.textContent = metres > 5000 ? 'Above the numbers' : num(metres) + ' m';
      altBox.classList.toggle('over', metres > 5000);
    }
    const i = w.t < 0.5 ? stopS.indexOf(stopS.find((q, j) => AIR[E[j].id] === w.a)) : stopS.findIndex((q, j) => AIR[E[j].id] === w.b);
    const wid = E[Math.max(0, i)].world;
    if (wid !== lastW) {
      lastW = wid;
      const o = C.worlds[wid];
      wName.replaceChildren(h('span.mp-word', { 'data-t': o.name }, o.name));
      wName.className = 'mp-name' + (wid === 'jiji' ? ' bus' : '');
      wNote.textContent = o.meaning;
      el.dataset.cloth = useCloth(wid);
    }
  }
  function tick(now) {
    const dt = Math.min(0.034, (now - last) / 1000 || 0.016);
    last = now;
    const d = to - at;
    if (drag) {
      at += d * (1 - Math.exp(-22 * dt));
      vel = 0;
    } else {
      const a = d * 62 - vel * 15.4;
      vel = clamp(vel + a * dt, -5200, 5200);
      at += vel * dt;
    }
    if (!drag && Math.abs(d) < 0.3 && Math.abs(vel) < 4) {
      at = to;
      vel = 0;
      draw();
      raf = 0;
      return;
    }
    draw();
    raf = requestAnimationFrame(tick);
  }
  const run = () => {
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  };
  /* ---- the card ---- */
  const btn = h('button.b.mp-go', { 'data-nav': '', onclick: () => go() }, 'Drive');
  function fill() {
    const e = E[sel],
      w = C.worlds[e.world],
      ev = S.event(e.id),
      open = isOpen(e),
      f = got(e);
    card.dataset.cloth = useCloth(e.world);
    const inner = h(
      'div.mp-in',
      h('p.quiet', describe(e)),
      h('h2.mid' + (e.id === 'jiji-2' ? '.bus' : ''), e.name),
      open ? h('p.read', above(e) ? 'You won. The road goes on above the summit' : e.goal) : null,
      open
        ? h(
            'ul.fl',
            e.feathers.map((q, i) => h('li' + (f[i] ? '' : '.no'), featherIcon(!!f[i]), h('span', q.text))),
          )
        : h(
            'p.read.mp-shut',
            lock(),
            wait ? 'Not yet. Something is waiting above the summit' : `Finish \u201c${E[sel - 1]?.name || 'the stop before'}\u201d first`,
          ),
    );
    card.replaceChildren(inner, h('div.mp-foot', btn, ev.best ? h('p.quiet', 'Best ', h('b.run', time(ev.best))) : null));
    btn.textContent = !open ? 'Back to my stop' : above(e) ? 'Go back up' : ev.done ? 'Drive it again' : 'Drive';
    signs.forEach((b, i) => b.classList.toggle('on', i === sel));
    if (C.nav.top?.el === el) C.nav.focus(btn);
  }
  function choose(i, loud = true) {
    i = clamp(i, 0, E.length - 1);
    if (i === sel && to === stopS[i]) {
      if (loud) {
        vel += (i ? 1 : -1) * 260;
        run();
      }
      return;
    }
    sel = i;
    to = stopS[i];
    if (loud) C.bus.emit('ui:move', { stop: E[i].id });
    fill();
    if (calm()) {
      at = to;
      draw();
    } else run();
  }
  const go = () => {
      const e = E[sel];
      if (!isOpen(e)) {
        choose(next);
        return;
      }
      done(above(e) ? { type: 'event', id: e.id, ledge: true } : { type: 'event', id: e.id });
    },
    back = () => done({ type: 'back' });
  /* ---- hands on it ---- */
  let wheel = 0,
    wheelAt = 0;
  el.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      const now = performance.now(),
        d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (now - wheelAt > 260) wheel = 0;
      wheelAt = now;
      wheel += d;
      if (Math.abs(wheel) > 46) {
        choose(sel + Math.sign(wheel));
        wheel = 0;
      }
    },
    { passive: false },
  );
  el.addEventListener('pointerdown', e => {
    if (e.target.closest('.mp-card,.mp-back') || e.button) return;
    moved = 0;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: road.at(at)[0], t: performance.now(), lx: e.clientX, v: 0 };
  });
  el.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    moved = Math.max(moved, Math.hypot(dx, dy));
    if (moved < 6) return;
    if (!drag.on) {
      drag.on = true;
      el.setPointerCapture?.(e.pointerId);
      el.classList.add('drag');
    }
    drag.v = drag.v * 0.7 + (e.clientX - drag.lx) * 0.3;
    drag.lx = e.clientX;
    to = clamp(xToS(drag.sx - ((dx - dy * 0.5) / k) * 1.15), stopS[0] - 260, stopS.at(-1) + 200);
    run();
  });
  const drop = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const was = drag;
    drag = null;
    el.classList.remove('drag');
    if (!was.on) return;
    const aim = to - was.v * 22;
    let best = 0;
    stopS.forEach((s, i) => {
      if (Math.abs(s - aim) < Math.abs(stopS[best] - aim)) best = i;
    });
    sel = best;
    to = stopS[best];
    C.bus.emit('ui:move', { stop: E[best].id });
    fill();
    run();
    setTimeout(() => {
      moved = 0;
    }, 60);
  };
  el.addEventListener('pointerup', drop);
  el.addEventListener('pointercancel', drop);
  size();
  fill();
  if (!calm()) {
    at = Math.max(stopS[0] - 500, to - 900);
  }
  draw();
  return {
    el,
    cloth: E[sel].world,
    back,
    first: btn,
    resize() {
      size();
      draw();
    },
    mounted() {
      run();
    },
    destroy() {
      cancelAnimationFrame(raf);
      raf = 1;
      job++;
      for (const c of [...Object.values(sheets), far, stars])
        setTimeout(() => {
          c.width = c.height = 1;
        }, 300);
    },
    act(a, down) {
      if (!down) return ['left', 'right', 'up', 'down'].includes(a);
      if (a === 'right' || a === 'up') {
        choose(sel + 1);
        return true;
      }
      if (a === 'left' || a === 'down') {
        choose(sel - 1);
        return true;
      }
      if (a === 'next' || a === 'prev') {
        const s = a === 'next' ? 1 : -1;
        let i = sel;
        const w = E[sel].world;
        while (E[i + s] && E[i].world === w) i += s;
        if (s < 0) while (E[i - 1] && E[i - 1].world === E[i].world) i--;
        choose(i);
        return true;
      }
      if (a === 'go') {
        go();
        return true;
      }
      return false;
    },
  };
}
