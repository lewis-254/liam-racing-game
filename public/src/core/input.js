// Keyboard, gamepad, touch and tilt, turned into one simple driving state per player.
import { approach, clamp } from './math.js';
import { bus } from './bus.js';

const KEYS = {
  one: {
    left: ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    gas: ['ArrowUp', 'KeyW'],
    brake: ['ArrowDown', 'KeyS'],
    drift: ['Space'],
    boost: ['ShiftLeft', 'ShiftRight', 'KeyX', 'KeyE', 'Enter'],
  },
  two: [
    { left: ['KeyA'], right: ['KeyD'], gas: ['KeyW'], brake: ['KeyS'], drift: ['Space', 'KeyF'], boost: ['ShiftLeft', 'KeyE', 'KeyG'] },
    {
      left: ['ArrowLeft'],
      right: ['ArrowRight'],
      gas: ['ArrowUp'],
      brake: ['ArrowDown'],
      drift: ['Slash', 'KeyM', 'Numpad0'],
      boost: ['ShiftRight', 'Enter', 'Period', 'NumpadEnter'],
    },
  ],
};
const HORN = { one: ['KeyH'], two: ['KeyQ', 'KeyN'] };
const DEAD = 0.16,
  dz = v => (Math.abs(v) < DEAD ? 0 : (v - Math.sign(v) * DEAD) / (1 - DEAD));
export class Input {
  constructor() {
    this.down = new Set();
    this.players = 1;
    this.touch = null;
    this.autoGas = true;
    this.tilt = false;
    this.tiltSteer = 0;
    this.keen = 1; // steering sensitivity, from the settings
    this.last = 'keyboard';
    this.enabled = false;
    this.steer = [0, 0];
    this.padPrev = {};
    addEventListener('keydown', e => {
      if (e.target?.matches?.('input,textarea,select')) return;
      if (!e.repeat) {
        this.last = 'keyboard';
        this.down.add(e.code);
        if (this.enabled) this.press(e.code);
      }
      if (this.enabled && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', e => this.down.delete(e.code), true); // before an open screen can keep it to itself: a key let go there would steer for ever
    addEventListener('gamepaddisconnected', () => {
      if (this.last === 'pad') bus.emit('input:pause');
    });
    addEventListener('blur', () => {
      this.down.clear();
    });
    addEventListener(
      'pointerdown',
      e => {
        if (e.pointerType === 'touch') this.last = 'touch';
      },
      { passive: true },
    );
    addEventListener('deviceorientation', e => {
      if (!this.tilt || e.gamma === null) return;
      const land = innerWidth > innerHeight,
        a = land ? (screen.orientation?.angle === 270 || window.orientation === -90 ? -e.beta : e.beta) : e.gamma;
      this.tiltSteer = clamp((Math.abs(a) < 1.5 ? 0 : a - Math.sign(a) * 1.5) / (17 / this.keen), -1, 1);
      this.touch?.lean();
    });
    addEventListener(
      'touchend',
      () => {
        if (this.tilt && !this.asked)
          globalThis.DeviceOrientationEvent?.requestPermission?.().then(
            () => {
              this.asked = true;
            },
            () => {},
          );
      },
      { passive: true },
    ); // an iPhone wants to be asked again on every visit, and by a finger
  }
  press(code) {
    if (code === 'Escape' || code === 'KeyP') bus.emit('input:pause');
    else if (code === 'KeyC') bus.emit('input:camera');
    else if (code === 'KeyR') bus.emit('input:reset');
    else if (code === 'KeyV') bus.emit('input:look');
    else {
      const who = (this.players === 2 ? HORN.two : HORN.one).indexOf(code);
      if (who >= 0) bus.emit('input:horn', { player: who });
    }
  }
  any(list) {
    for (const k of list) if (this.down.has(k)) return true;
    return false;
  }
  /** The pads that are there. One the browser has no map for is better than none: its stick is the first one too, and some button will do. */
  get pads() {
    const g = [...(navigator.getGamepads?.() || [])].filter(p => p?.connected),
      known = g.filter(p => p.mapping === 'standard');
    return known.length ? known : g.filter(p => p.axes.length > 1 && p.buttons.length > 3);
  }
  /** Player i's pad. Of two players each has one, and a single one is for the second. A pad that drops out leaves its place empty: nobody is handed the other one's in the middle of a race. */
  pad(i) {
    const g = this.pads;
    if (this.dealt !== this.players) {
      this.dealt = this.players;
      this.own = [];
    }
    const free = g.filter(p => !this.own.includes(p.index));
    for (const k of this.players < 2 ? [0] : g.length > 1 ? [0, 1] : [1])
      if (free.length && !g.some(p => p.index === this.own[k])) this.own[k] = free.shift().index;
    return g.find(p => p.index === this.own[i]) || null;
  }
  /** Is anything pressed on any pad? */
  padHeld() {
    return this.pads.some(p => p.buttons.some(b => b.pressed));
  }
  /** A screen has closed. What is still pressed on a pad was meant for it, and counts again once it has been let go. */
  settle() {
    this.stale = {};
    for (const p of this.pads) this.stale[p.index] = new Set(p.buttons.flatMap((b, k) => (b.pressed ? [k] : [])));
  }
  /** driving state for player i. Call once per frame. */
  read(i, dt) {
    const foot = this.lights ? 0.4 : 1; // automatic gas waits for the start lights with a light foot: flat out from the first red one is a wheelspin
    const K = this.players === 2 ? KEYS.two[i] : KEYS.one,
      o = this['s' + i] || (this['s' + i] = { steer: 0, gas: 0, brake: 0, drift: false, boost: false });
    let st = (this.any(K.right) ? 1 : 0) - (this.any(K.left) ? 1 : 0),
      gas = this.any(K.gas) ? 1 : 0,
      brake = this.any(K.brake) ? 1 : 0,
      drift = this.any(K.drift),
      boost = this.any(K.boost);
    const p = this.pad(i);
    if (p) {
      const old = this.stale?.[p.index];
      if (old?.size) for (const k of old) if (!p.buttons[k]?.pressed) old.delete(k);
      const b = k => p.buttons[k]?.pressed && !old?.has(k),
        v = k => p.buttons[k]?.value || 0;
      const x = dz(p.axes[0]) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0);
      if (Math.abs(x) > 0.02) {
        st = clamp(Math.sign(x) * Math.pow(Math.abs(x), 1.35 / this.keen), -1, 1);
        this.last = 'pad';
      }
      gas = Math.max(gas, v(7));
      brake = Math.max(brake, v(6));
      drift = drift || b(5) || b(1) || b(2);
      boost = boost || b(0) || b(4);
      const pr = this.padPrev[i] || {};
      if (b(9) && !pr.s) bus.emit('input:pause');
      if (b(3) && !pr.y) bus.emit('input:camera');
      if (b(12) && !pr.h) bus.emit('input:horn', { player: i });
      this.padPrev[i] = { s: b(9), y: b(3), h: b(12) };
      if (v(7) > 0.1 || [0, 1, 2, 4, 5].some(b)) this.last = 'pad';
    }
    if (this.touch && i === 0 && this.last === 'touch') {
      const t = this.touch;
      if (this.tilt && t.leans) st = this.tiltSteer;
      else st = clamp(t.steer || 0, -1, 1);
      brake = t.brake ? 1 : brake;
      drift = drift || !!t.drift;
      boost = boost || !!t.boost;
      if (t.boost && !this.egged) this.rev = 0.6;
      this.egged = !!t.boost;
      this.rev = Math.max(0, (this.rev || 0) - (dt || 0));
      gas = brake ? 0 : this.lights && this.rev > 0 ? 1 : foot;
    } // no gas under a thumb: at the lights a tap on the egg revs for a moment, so a perfect start can be had on glass too, and whoever holds it from the first light loses nothing
    if (this.autoGas && !brake) gas = Math.max(gas, foot);
    o.steer = st;
    o.keen = this.keen;
    o.gas = brake > 0.3 && !gas ? 0 : gas;
    o.brake = brake;
    o.drift = !!drift;
    o.boost = !!boost;
    return o;
  }
  rumble(i, strong, weak, ms) {
    const p = this.pad(i);
    try {
      p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {});
    } catch {
      /* not supported */
    }
    if (!p && this.last === 'touch' && strong > 0.5) navigator.vibrate?.(Math.min(40, ms));
  }
}
