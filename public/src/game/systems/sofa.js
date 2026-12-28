// Two on a sofa. Says who holds what, tells one when the other is home, keeps the two within sight of each other and the score between them.
// On a phone or a tablet each half of the glass belongs to one player: a thumb slides to steer, further out to drift, down to brake, and the egg is the boost.
import { bus } from '../../core/bus.js';
import { clamp, smooth } from '../../core/math.js';
import { h } from '../../ui/dom.js';

/** What to press, by what is in the hands. Going is automatic. */
export const HANDS = {
  left: {
    name: 'This side of the keyboard',
    steer: ['A', 'D'],
    drift: ['Space'],
    boost: ['Left Shift'],
    told: 'A and D steer, Space drifts, left Shift boosts',
  },
  right: {
    name: 'The other side',
    steer: ['\u2190', '\u2192'],
    drift: ['M'],
    boost: ['Right Shift'],
    told: 'Arrows steer, M drifts, right Shift boosts',
  },
  pad: { name: 'Gamepad', steer: ['Stick'], drift: ['RB'], boost: ['A'], told: 'Stick steers, RB drifts, A boosts' },
  thumb: { name: 'One half of the screen', told: 'Slide to steer, hold the egg to boost', more: 'Slide further to drift, down to brake' },
};
/** Who has what: with one gamepad it is the second player's (see core/input.js). */
export const pairing = (pads, touch = false) => [pads > 1 ? 'pad' : touch ? 'thumb' : 'left', pads > 0 ? 'pad' : touch ? 'thumb' : 'right'];

const NEAR = 60,
  FAR = 260,
  TOW = 0.04; // metres behind the other, and the little more speed there is for it
const GRACE = 75,
  SHOWN = 30; // seconds that the second one has once the first is home, and when the clock is shown

export default class Sofa {
  constructor(race) {
    this.race = race;
  }
  init(S) {
    this.S = S;
    this.off = bus.on('race:finish', e => this.home(e.car));
  }

  // ── the rules, the same for a film of the race ─────────────────────────────
  update(dt, S) {
    if (S.state !== 'race') return;
    const [a, b] = S.players,
      gap = a.progress - b.progress,
      both = !a.finished && !b.finished;
    if (!a.auto) a.power = both && gap < 0 ? 1 + TOW * smooth(NEAR, FAR, -gap) : 1;
    if (!b.auto) b.power = both && gap > 0 ? 1 + TOW * smooth(NEAR, FAR, gap) : 1;
    if (a.finished === b.finished) return;
    this.left = (this.left ?? GRACE) - dt;
    if (this.left <= 0) S.end(); // nobody has to watch the other for ever
  }
  /** One of the two is over the line. */
  home(car) {
    const { players } = this.S || {},
      i = players?.indexOf(car) ?? -1,
      other = players?.[1 - i];
    if (i >= 0 && !other.finished) this.race.huds?.[1 - i]?.say(`${car.name} is home`, { kind: 'note' });
  }
  result(extra) {
    if (!this.race.huds?.length) return; // a film counts nothing
    const [a, b] = this.S.players,
      wins = (this.race.cfg.wins ||= [0, 0]),
      first = a.place < b.place ? 0 : 1;
    wins[first]++;
    extra.wins = wins.slice();
    extra.ahead = this.S.players[first].name;
  }

  // ── what each half shows ───────────────────────────────────────────────────
  hud(o, race, p) {
    if (!this.seen) {
      this.seen = true;
      race.cfg.wins ||= [0, 0];
      if (matchMedia('(any-pointer: coarse)').matches) this.thumbs = new Thumbs(race);
    }
    const i = race.session.players.indexOf(p),
      { wins } = race.cfg,
      t = race.session.time,
      [a, b] = race.session.players;
    if (race.session.state === 'count') {
      // the second time round everybody knows the keys, and wants to know how it stands
      o.objective = wins[0] + wins[1] ? `${a.name} ${wins[0]}, ${b.name} ${wins[1]}` : HANDS[this.way(i)].told;
    } else if (t > 2 && !(this.told ||= [])[i]) {
      this.told[i] = true;
      const way = HANDS[this.way(i)];
      if (!(wins[0] + wins[1])) race.huds[i].say(way.more || way.told, { kind: 'note' });
    }
    if (this.thumbs) race.huds[i].used = true; // the hint beside a full egg names a key
    if (this.left < SHOWN && !p.finished) {
      o.timer = Math.max(0, this.left);
      o.timerDanger = this.left < 10;
    }
  }
  way(i) {
    const { input } = this.race.app;
    return input.pad(i) ? 'pad' : this.thumbs && input.last === 'touch' ? 'thumb' : i ? 'right' : 'left';
  }
  dispose() {
    this.off?.();
    this.thumbs?.dispose();
  }
}

/** One thumb each, on one piece of glass. */
class Thumbs {
  constructor(race) {
    this.race = race;
    this.hands = [0, 1].map(i => {
      const knob = h('i', {
        style: {
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: '3.4rem',
          height: '3.4rem',
          margin: '-1.7rem',
          borderRadius: '50%',
          background: '#FFFDF6',
          border: '.42rem solid #17153B',
          boxSizing: 'border-box',
        },
      });
      const el = h(
        'div',
        {
          hidden: true,
          style: {
            position: 'absolute',
            width: '9rem',
            height: '1.7rem',
            margin: '-.85rem -4.5rem',
            background: '#17153B',
            borderRadius: '1rem',
            pointerEvents: 'none',
          },
        },
        knob,
      );
      return { i, el, knob, id: null, egg: new Set(), steer: 0, drift: false, brake: false, boost: false };
    });
    this.stop = h('div.tc-pause', { role: 'button', 'aria-label': 'Pause' }, h('i'), h('i'));
    this.el = h(
      'div.tc',
      { hidden: true },
      this.hands.map(q => q.el),
      this.stop,
    );
    race.app.ui.touch.el.after(this.el);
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
    this.off = bus.on('game:pause', e => {
      this.paused = e.on;
      this.see();
    });
    // what the thumbs do comes on top of keys and pads, for as long as this race lasts
    const { input } = race.app,
      read = input.read;
    this.release = () => {
      if (input.read === mine) delete input.read;
    };
    const mine = (input.read = (i, dt) => {
      const out = read.call(input, i, dt),
        q = this.hands[i];
      if (!q || (q.id === null && !q.egg.size)) return out;
      if (q.id !== null) {
        out.steer = q.steer;
        out.drift ||= q.drift;
        if (q.brake) {
          out.brake = 1;
          out.gas = 0;
        }
      }
      out.boost ||= q.boost;
      return out;
    });
    this.watch = setInterval(() => this.see(), 200);
  }
  see() {
    const on = this.race.phase === 'race' && !this.paused && this.race.app.input.last === 'touch';
    if (this.el.hidden === !on) return;
    this.el.hidden = !on;
    if (!on)
      for (const q of this.hands) {
        q.egg.clear();
        q.boost = false;
        this.let(q);
      }
  }
  /** Side by side on a wide screen, one above the other on a tall one: as the pictures are (race.js, layout). */
  half(x, y) {
    return innerHeight > innerWidth ? (y > innerHeight / 2 ? 1 : 0) : x > innerWidth / 2 ? 1 : 0;
  }
  onEgg(i, x, y) {
    const r = this.race.huds[i].eggBox.getBoundingClientRect();
    return Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) < Math.max(38, r.width * 0.62);
  }
  down(e) {
    if (e.pointerType === 'mouse') return;
    e.preventDefault();
    if (e.target.closest('.tc-pause')) {
      bus.emit('input:pause');
      return;
    }
    const x = e.clientX,
      y = e.clientY,
      q = this.hands[this.half(x, y)];
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      /* already gone */
    }
    if (this.onEgg(q.i, x, y) || q.id !== null) {
      q.egg.add(e.pointerId);
      q.boost = true;
      return;
    } // a second finger is the boost as well, wherever it lands
    Object.assign(q, { id: e.pointerId, x0: x, y0: y });
    q.el.hidden = false;
    q.el.style.left = x + 'px';
    q.el.style.top = y + 'px';
    this.set(q, 0, 0);
  }
  move(e) {
    const q = this.hands.find(q => q.id === e.pointerId);
    if (!q) return;
    const range = this.range,
      far = range * 2.1;
    let d = e.clientX - q.x0;
    if (Math.abs(d) > far) {
      q.x0 += (Math.abs(d) - far) * Math.sign(d);
      d = far * Math.sign(d);
    } // the middle follows, so turning back answers at once
    this.set(q, d, e.clientY - q.y0);
  }
  up(e) {
    for (const q of this.hands) {
      if (q.id === e.pointerId) this.let(q);
      if (q.egg.delete(e.pointerId)) q.boost = q.egg.size > 0;
    }
  }
  let(q) {
    q.id = null;
    q.steer = 0;
    q.drift = q.brake = false;
    q.el.hidden = true;
  }
  get range() {
    return clamp(Math.min(innerWidth, innerHeight) * 0.12, 40, 58);
  }
  set(q, d, down) {
    const r = this.range,
      v = clamp(d / r, -1, 1),
      a = Math.abs(v);
    q.steer = a < 0.06 ? 0 : Math.sign(v) * ((a - 0.06) / 0.94) ** 1.18;
    q.drift = Math.abs(d) > r * (q.drift ? 1.25 : 1.65);
    q.brake = down > 64 && down > Math.abs(d);
    q.knob.style.transform = `translate(${clamp(d, -r * 1.7, r * 1.7)}px, ${q.brake ? 18 : 0}px)`;
    q.knob.style.background = q.brake ? '#E0221B' : q.drift ? '#FFB21A' : '#FFFDF6';
  }
  dispose() {
    clearInterval(this.watch);
    this.off();
    this.release();
    this.el.remove();
  }
}
