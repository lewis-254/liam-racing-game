// Thumbs, mouse, keys and sticks, turned into steps round the car.
//   const hands = new Hands(view, photo, { tap(x, y), take(), hide(), show(), look(step), leave() });
//   hands.frame(dt)                    keys and sticks that are held down
//   hands.act(name, down, from, code)  what the navigation heard (ui/nav.js). True when it was used here
//   hands.free()                       let go of everything, and stop listening
// A thumb or the left button walks round, two thumbs come closer, slide and tilt, the right button slides.
import { clamp, DEG } from '../../core/math.js';
import { LENS } from './orbit.js';

const SLIP = 7; // pixels a finger may slip and still be a tap
const TAP = 380; // milliseconds it may take
const TWIST = 8 * DEG; // two fingers must mean it before the horizon tilts
export const LEAN = 25 * DEG; // the horizon tilts so far to either side
const WALK = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, 1],
  KeyS: [0, -1],
};
const NEAR = { KeyE: -1, PageUp: -1, Equal: -1, NumpadAdd: -1, KeyQ: 1, PageDown: 1, Minus: 1, NumpadSubtract: 1 }; // E comes closer, Q goes away
const DPAD = { up: 12, down: 13, left: 14, right: 15 };
const dead = v => (Math.abs(v || 0) < 0.16 ? 0 : Math.sign(v) * ((Math.abs(v) - 0.16) / 0.84) ** 1.6);
const pad = () => [...(navigator.getGamepads?.() || [])].find(p => p?.connected && p.mapping === 'standard');

export class Hands {
  constructor(view, photo, does) {
    this.view = view;
    this.photo = photo;
    this.does = does;
    this.fingers = new Map();
    this.keys = new Set();
    this.was = {}; // the buttons of the gamepad a moment ago
    this.fast = [0, 0]; // how quickly the finger moves, in pixels a second
    const on = (target, name, fn, o) => {
      target.addEventListener(name, fn, o);
      this.off.push(() => target.removeEventListener(name, fn, o));
    };
    this.off = [];
    on(view, 'pointerdown', e => this.down(e));
    on(view, 'pointermove', e => this.move(e));
    on(view, 'pointerup', e => this.up(e, true));
    on(view, 'pointercancel', e => this.up(e, false));
    on(view, 'lostpointercapture', e => this.up(e, false));
    on(view, 'wheel', e => this.wheel(e), { passive: false });
    on(view, 'contextmenu', e => e.preventDefault());
    on(view, 'gesturestart', e => e.preventDefault()); // a pinch on the trackpad of a Mac must not zoom the page
    on(window, 'keydown', e => this.key(e, true));
    on(window, 'keyup', e => this.key(e, false));
    on(window, 'blur', () => this.keys.clear());
  }
  free() {
    this.off.forEach(f => f());
    this.keys.clear();
    this.fingers.clear();
  }

  // ── fingers and mouse ──────────────────────────────────────────────────────
  down(e) {
    if (e.button === 1) return;
    try {
      this.view.setPointerCapture(e.pointerId);
    } catch {
      /* it has gone already */
    }
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.first = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    this.tapping = this.fingers.size === 1 && e.button === 0;
    this.sliding = e.button === 2 || e.shiftKey;
    this.fast = [0, 0];
    this.pair = null;
    this.photo.orbit.throw(0, 0);
    this.does.held(true);
  }
  move(e) {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    if (this.tapping && Math.hypot(e.clientX - this.first.x, e.clientY - this.first.y) < SLIP) return;
    if (this.tapping) {
      this.tapping = false;
      f.x = e.clientX;
      f.y = e.clientY;
      f.t = e.timeStamp;
      return;
    } // from here on, so that nothing jumps
    const dx = e.clientX - f.x,
      dy = e.clientY - f.y,
      dt = Math.max(1, e.timeStamp - (f.t || e.timeStamp - 16)) / 1000;
    f.x = e.clientX;
    f.y = e.clientY;
    f.t = e.timeStamp;
    if (this.fingers.size > 1) {
      this.two();
      return;
    }
    if (this.sliding) {
      this.slide(dx, dy);
      return;
    }
    this.turn(dx, dy);
    const k = 1 - Math.exp(-dt * 30);
    this.fast = [this.fast[0] + (dx / dt - this.fast[0]) * k, this.fast[1] + (dy / dt - this.fast[1]) * k];
    this.lastMove = e.timeStamp;
  }
  up(e, meant) {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    this.fingers.delete(e.pointerId);
    this.pair = null;
    if (this.fingers.size) return;
    this.does.held(false);
    if (meant && this.tapping && e.timeStamp - this.first.at < TAP) this.does.tap(e.clientX, e.clientY);
    else if (meant && !this.tapping && !this.sliding && e.timeStamp - this.lastMove < 70) {
      const [x, y] = this.fast,
        k = this.gain();
      if (Math.hypot(x, y) > 160) this.photo.orbit.throw(-x * k * 0.8, y * k * 0.5);
    }
    this.tapping = false;
    const { to } = this.photo.orbit;
    if (Math.abs(to.roll) < 2 * DEG) to.roll = 0; // nearly level is level
  }
  /** Radians for every pixel: right across the picture is a little over half way round. A long lens needs a quieter hand. */
  gain() {
    return (3.4 / Math.max(this.view.clientWidth, 420)) * Math.sqrt(this.photo.orbit.at.lens / LENS.plain);
  }
  turn(dx, dy) {
    const k = this.gain();
    this.photo.orbit.look(-dx * k, dy * k * 0.8);
    this.does.used('turn');
  }
  slide(dx, dy) {
    const [w, h] = this.photo.pixels;
    this.photo.orbit.move((dx * 2) / w, (-dy * 2) / h);
  }

  /** Two fingers: how far apart, where, and at what angle. */
  two() {
    const [a, b] = [...this.fingers.values()],
      o = this.photo.orbit;
    const now = {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      far: Math.max(24, Math.hypot(b.x - a.x, b.y - a.y)),
      angle: Math.atan2(b.y - a.y, b.x - a.x),
      turned: 0,
    };
    const was = this.pair;
    this.pair = now;
    if (!was) return;
    o.closer(was.far / now.far);
    this.slide(now.x - was.x, now.y - was.y);
    const turn = Math.atan2(Math.sin(now.angle - was.angle), Math.cos(now.angle - was.angle));
    now.turned = was.turned + turn;
    if (Math.abs(now.turned) > TWIST) o.lean(clamp(o.to.roll + turn, -LEAN, LEAN));
    this.does.used('near');
  }
  wheel(e) {
    e.preventDefault();
    const step = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
    this.photo.orbit.closer(Math.exp(clamp(step, -150, 150) * (e.ctrlKey ? 0.011 : 0.0017)));
    this.does.used('near');
  }

  // ── keys and sticks ────────────────────────────────────────────────────────
  /** Keys that the navigation does not know. */
  key(e, down) {
    if (!down) {
      this.keys.delete(e.code);
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || NEAR[e.code]) this.keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyH') this.does.hide();
    if (e.code === 'Tab') this.does.show();
    if (/^Digit[1-9]$/.test(e.code)) this.does.look(0, +e.code.slice(5) - 1);
  }
  act(name, down, from, code) {
    if (from === 'pad') return this.button(name, down);
    if (NEAR[code]) {
      down ? this.keys.add(code) : this.keys.delete(code);
      return true;
    }
    if (!WALK[code]) return false;
    if (!down) return this.keys.delete(code);
    if (code.startsWith('Arrow') && document.activeElement !== this.view) return false; // in the strip the arrows move from one control to the next
    if (!this.keys.has(code) && !this.keys.has('ShiftLeft')) this.photo.orbit.look(WALK[code][0] * 0.05, WALK[code][1] * 0.035); // a short tap is a small step
    this.keys.add(code);
    return true;
  }
  button(name, down) {
    if (DPAD[name]) return !pad()?.buttons[DPAD[name]]?.pressed; // the left stick walks. Only the cross moves through the strip
    if (!down) return false;
    if (name === 'prev' || name === 'next') {
      this.does.look(name === 'next' ? 1 : -1);
      return true;
    }
    if (name === 'start') {
      this.does.leave();
      return true;
    }
    return false;
  }
  frame(dt) {
    let x = 0,
      y = 0,
      near = 0;
    for (const code of this.keys) {
      if (WALK[code]) {
        x += WALK[code][0];
        y += WALK[code][1];
      }
      near += NEAR[code] || 0;
    }
    const o = this.photo.orbit,
      shift = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    if (x || y) {
      if (shift) o.move(x * 0.7 * dt, y * 0.7 * dt);
      else o.look(x * 1.5 * dt, y * 0.85 * dt);
      this.does.used('turn');
    }
    const p = pad();
    if (p) {
      const [lx, ly, rx, ry] = [0, 1, 2, 3].map(i => dead(p.axes[i]));
      if (lx || ly) {
        o.look(lx * 2.2 * dt, -ly * 1.3 * dt);
        this.does.used('turn');
      }
      if (rx || ry) o.move(rx * 0.9 * dt, -ry * 0.9 * dt);
      near += (p.buttons[6]?.value || 0) - (p.buttons[7]?.value || 0);
      const x1 = !!p.buttons[2]?.pressed,
        y1 = !!p.buttons[3]?.pressed;
      if (x1 && !this.was.x) this.does.take();
      if (y1 && !this.was.y) this.does.hide();
      this.was = { x: x1, y: y1 };
    }
    if (near) {
      o.closer(Math.exp(clamp(near, -1, 1) * 1.25 * dt));
      this.does.used('near');
    }
  }
}
