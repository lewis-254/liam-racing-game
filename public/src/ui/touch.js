// On-screen controls. Left half: put a thumb down anywhere and slide. Right half: drift and the egg, and the nearest one wins, so a thumb can
// roll from one to the other without looking. The game reads steer, drift, boost and brake every frame.
import { h } from './dom.js';
import { Print, svg, limb, ring, wedge, poly } from './prints/pen.js';
const TAU = Math.PI * 2,
  clamp1 = v => (v < -1 ? -1 : v > 1 ? 1 : v),
  PRESSES = ['drift', 'boost', 'brake'];
const badge = () => {
  const p = new Print();
  p.ink(
    'k',
    Array.from({ length: 18 }, (_, i) => {
      const a = (i * TAU) / 18;
      return poly([
        [Math.cos(a - 0.15) * 84, Math.sin(a - 0.15) * 84],
        [Math.cos(a) * 99, Math.sin(a) * 99],
        [Math.cos(a + 0.15) * 84, Math.sin(a + 0.15) * 84],
      ]);
    }),
    wedge(0, 0, 87, 0, TAU),
  );
  p.ink('w', ring(0, 0, 80, 75));
  return p;
};
const drift = () => {
  const p = badge();
  p.ink(
    'w',
    limb(
      [
        [-46, 26],
        [-20, 20],
        [6, 0],
        [20, -34],
      ],
      [13, 13, 12, 10],
    ),
    limb(
      [
        [-14, 44],
        [16, 34],
        [40, 10],
        [51, -24],
      ],
      [13, 13, 12, 10],
    ),
  );
  return svg(p, { k: '#17153B', w: '#FFFDF6' }, { box: [-100, -100, 200, 200] });
};
const brake = () => {
  const p = badge();
  p.ink(
    'w',
    poly([
      [-30, -34],
      [30, -34],
      [38, 36],
      [-38, 36],
    ]),
  );
  p.ink(
    'k',
    [-16, 0, 16].map((y, i) =>
      limb(
        [
          [-24 - i * 2, y],
          [24 + i * 2, y],
        ],
        7,
      ),
    ),
  );
  return svg(p, { k: '#17153B', w: '#FFFDF6' }, { box: [-100, -100, 200, 200] });
};
const wheel = () => {
  const p = new Print();
  p.ink('k', wedge(0, 0, 98, 0, TAU))
    .ink(
      'w',
      ring(0, 0, 88, 70),
      wedge(0, 0, 26, 0, TAU),
      [0, 1, 2].map(i => {
        const a = (i * TAU) / 3 - TAU / 4;
        return limb(
          [
            [Math.cos(a) * 20, Math.sin(a) * 20],
            [Math.cos(a) * 74, Math.sin(a) * 74],
          ],
          20,
          { cap: 'flat' },
        );
      }),
    )
    .ink('r', wedge(0, 0, 13, 0, TAU));
  return svg(p, { k: '#17153B', w: '#FFFDF6', r: '#E0221B' }, { box: [-100, -100, 200, 200] });
};

export class Touch {
  constructor(el, C) {
    this.C = C;
    this.steer = 0;
    this.drift = this.boost = this.brake = false;
    this.on = false;
    this.right = new Map();
    this.left = null;
    this.knob = h('i.tc-knob', { html: wheel() });
    this.lane = h('div.tc-lane', h('i'));
    this.pad = h('div.tc-steer', this.lane, this.knob);
    this.btn = {
      drift: h('div.tc-b.tc-drift', { html: drift() }, h('b', 'Drift')),
      boost: h('div.tc-b.tc-boost'),
      brake: h('div.tc-b.tc-brake', { html: brake() }),
    };
    this.stop = h('div.tc-pause', { role: 'button', 'aria-label': 'Pause' }, h('i'), h('i'));
    this.el = h('div.tc', { hidden: true }, this.pad, this.btn.brake, this.btn.drift, this.btn.boost, this.stop);
    el.append(this.el);
    const o = { passive: false };
    this.el.addEventListener('pointerdown', e => this.down(e), o);
    this.el.addEventListener('pointermove', e => this.move(e), o);
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) this.el.addEventListener(n, e => this.up(e));
    this.el.addEventListener('contextmenu', e => e.preventDefault());
    this.el.addEventListener(
      'touchstart',
      e => {
        if (e.cancelable) e.preventDefault();
      },
      o,
    );
    document.addEventListener('gesturestart', e => e.preventDefault());
    addEventListener('focusout', e => {
      if (e.target?.matches?.('input')) setTimeout(() => scrollTo(0, 0), 80);
    });
    /* the keyboard of a phone pushes the page up, and some leave it there when it goes */ addEventListener('resize', () => this.turn());
    // a finger on the bare cloth of a menu must not take the mark off the button that goes on. (Beside a name that is being typed it may: that puts the keyboard away.)
    addEventListener('mousedown', e => {
      if (C.input?.() === 'touch' && !document.activeElement?.matches?.('input') && !e.target.closest?.('[data-nav],button,input,a'))
        e.preventDefault();
    });
    addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => document.hidden && this.clear());
  }
  /** Show or hide the controls. Hiding lets go of everything. */
  visible(on) {
    if (this.on === !!on) return;
    this.on = !!on;
    this.el.hidden = !on;
    this.clear();
    this.awake(on);
    if (on) {
      this.tilt = !!this.leans && !!this.C.save?.data.settings.tilt;
      this.pad.hidden = this.tilt;
      this.measure();
    }
  }
  /** While the thumbs drive, the screen stays on: whoever steers by tilting may not touch the glass for a long straight. The phone takes this back by itself when the game is put away. */
  awake(on) {
    try {
      if (!on) {
        this.lock?.release?.().catch(() => {});
        this.lock = null;
      } else if (!this.lock)
        navigator.wakeLock?.request('screen').then(
          l => {
            if (this.on) this.lock = l;
            else l.release().catch(() => {});
          },
          () => {},
        );
    } catch {
      /* the screen dims as it always did */
    }
  }
  /** The phone has told how it is held, so tilting can take over from the thumb. Without permission or without the sensor this never comes, and the thumb keeps the wheel. */
  lean() {
    if (this.leans) return;
    this.leans = true;
    if (this.on) {
      this.on = false;
      this.visible(true);
    }
  }
  /** Point at one control: the wheel rocks by itself until a thumb takes it. */
  show(what) {
    this.pad.classList.toggle('show', what === 'steer');
  }
  /** The window has changed. A phone that is being turned has no thumbs on it, and the car would drive itself off the road: the game waits. */
  turn() {
    const tall = innerHeight > innerWidth,
      turned = this.on && tall !== this.tall;
    this.tall = tall;
    if (turned) {
      this.clear();
      this.C.bus.emit('input:pause');
    }
    this.measure();
  }
  measure() {
    if (!this.on) return;
    this.tall = innerHeight > innerWidth;
    this.em = Math.min(19, parseFloat(getComputedStyle(document.documentElement).fontSize));
    this.range = Math.min(56, Math.max(38, this.em * 3)) / (this.C.save?.data.settings.steering || 1); // about 6 mm to each side for the whole wheel, less for whoever wants it sharper
    const c = e => {
      const r = e.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2];
    };
    this.at = { drift: c(this.btn.drift), boost: c(this.btn.boost), brake: c(this.btn.brake) };
    const p = this.pad;
    this.home = [p.offsetLeft + p.offsetWidth / 2, p.offsetTop + p.offsetHeight / 2];
  } // where it rests, not where a thumb has just taken it
  clear() {
    this.left = null;
    this.right.clear();
    this.steer = 0;
    this.press();
    this.pad.classList.remove('on');
    this.pad.style.transform = this.knob.style.transform = '';
  }
  tap(ms = 9) {
    try {
      navigator.vibrate?.(ms);
    } catch {
      /* not here */
    }
  }
  down(e) {
    e.preventDefault();
    const x = e.clientX,
      y = e.clientY;
    if (e.target.closest('.tc-pause')) {
      this.C.bus.emit('input:pause');
      this.C.bus.emit('ui:select', {});
      return;
    }
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      /* already gone */
    }
    if (x < innerWidth * 0.5 && !this.tilt) {
      if (this.left) return;
      const m = Math.max(this.range + 18, this.pad.offsetWidth / 2 + 4),
        X = Math.max(m, x),
        Y = Math.min(innerHeight - 30, Math.max(60, y));
      this.left = { id: e.pointerId, x0: x, d: 0, t: e.timeStamp, car: this.onCar(x, y) };
      this.pad.classList.add('on');
      this.pad.style.transform = `translate3d(${X - this.home[0]}px,${Y - this.home[1]}px,0)`;
      this.set(0);
      return;
    }
    if (this.onCar(x, y)) {
      this.honk();
      return;
    }
    this.right.set(e.pointerId, this.pick(x, y));
    this.press(true);
  }
  /** Tap your own car and it sounds its horn. */
  onCar(x, y) {
    return (
      Math.abs(x - innerWidth / 2) < Math.max(46, innerWidth * 0.07) &&
      y > innerHeight * 0.46 &&
      y < innerHeight * 0.9 &&
      !PRESSES.some(k => Math.hypot(x - this.at[k][0], y - this.at[k][1]) < this.at[k][2] * 1.5)
    );
  }
  honk() {
    this.C.bus.emit('input:horn', { player: 0 });
    this.tap(6);
  }
  /** Which of the big two is under this thumb? Right between them means both. The brake must be meant, and a finger up by the map or beside the pause button means neither. */
  pick(x, y) {
    const d = k => Math.hypot(x - this.at[k][0], y - this.at[k][1]),
      a = d('drift'),
      b = d('boost'),
      c = d('brake');
    if (c < this.at.brake[2] * 1.25 && c < a && c < b) return 4;
    if (y < this.at.boost[1] - this.at.boost[2] * 2.3) return 0;
    return Math.abs(a - b) < this.at.drift[2] * 0.3 && Math.max(a, b) < this.at.drift[2] * 2 ? 3 : a < b ? 1 : 2;
  }
  move(e) {
    const l = this.left;
    if (l && e.pointerId === l.id) {
      let d = e.clientX - l.x0;
      if (Math.abs(d) > this.range) {
        l.x0 += (Math.abs(d) - this.range) * Math.sign(d);
        d = Math.sign(d) * this.range;
      }
      l.d = Math.max(l.d, Math.abs(d));
      this.set(d);
      return;
    }
    if (!this.right.has(e.pointerId)) return;
    const was = this.right.get(e.pointerId);
    if (was === 4) return;
    const k = this.pick(e.clientX, e.clientY);
    if (k !== was && k !== 4) {
      this.right.set(e.pointerId, k);
      this.press(true);
    }
  }
  up(e) {
    const l = this.left;
    if (l?.id === e.pointerId) {
      if (l.car && e.type === 'pointerup' && l.d < 12 && e.timeStamp - l.t < 260) this.honk();
      this.left = null;
      this.steer = 0;
      this.pad.classList.remove('on');
      this.pad.style.transform = this.knob.style.transform = '';
    } else if (this.right.delete(e.pointerId)) this.press();
  }
  /** d: pixels from where the thumb went down (it follows if you go past the end, so turning back answers at once) */
  set(d) {
    const v = clamp1(d / this.range),
      a = Math.abs(v);
    this.steer = a < 0.04 ? 0 : (Math.sign(v) * (a - 0.04)) / 0.96;
    this.knob.style.transform = `translate3d(${d}px,0,0) rotate(${v * 100}deg)`;
  }
  press(buzz) {
    let bits = 0;
    for (const v of this.right.values()) bits |= v;
    const now = [!!(bits & 1), !!(bits & 2), !!(bits & 4)];
    PRESSES.forEach((k, i) => {
      if (this[k] !== now[i]) {
        this[k] = now[i];
        this.btn[k].classList.toggle('on', now[i]);
        if (now[i] && buzz) this.tap();
      }
    });
  }
}
