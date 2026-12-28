// Moving around with keyboard, mouse, touch or gamepad. The focused element is always the thing that will happen if you press go.
// A scope is one open screen: { el, back(), act(name, down, source, key code, again) -> true when handled, first: element }. again: the key or stick is being held and repeats itself.
// An element can take directions itself:  el._nav = { left(), right(), up(), down() } returning true when it used the press.
import { bus } from '../core/bus.js';
const KEYS = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  Enter: 'go',
  NumpadEnter: 'go',
  Space: 'go',
  Escape: 'back',
  Backspace: 'back',
  KeyQ: 'prev',
  KeyE: 'next',
  PageUp: 'prev',
  PageDown: 'next',
};
const PAD = { 0: 'go', 1: 'back', 4: 'prev', 5: 'next', 9: 'start', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const typing = el => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.type !== 'range';

export class Nav {
  constructor(root, onInput) {
    this.root = root;
    this.scopes = [];
    this.kind = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys';
    this.onInput = onInput;
    this.held = {};
    this.mouse = [0, 0];
    this.poll = this.poll.bind(this);
    root.dataset.input = this.kind;
    addEventListener('keydown', e => this.key(e, true), true);
    addEventListener('keyup', e => this.key(e, false), true);
    addEventListener(
      'pointermove',
      e => {
        if (e.pointerType !== 'mouse' || Math.hypot(e.clientX - this.mouse[0], e.clientY - this.mouse[1]) < 3) return;
        this.mouse = [e.clientX, e.clientY];
        this.used('mouse');
        const s = this.top;
        if (!s || s.dragging) return;
        const t = e.target.closest?.('[data-nav]');
        if (t && s.el.contains(t) && !t.disabled) this.focus(t, true);
      },
      { passive: true },
    );
    addEventListener(
      'pointerdown',
      e => {
        this.downAt = performance.now();
        this.used(e.pointerType === 'mouse' ? 'mouse' : 'touch');
        this.onInput?.('gesture');
        const s = this.top;
        if (!s) return;
        const t = e.target.closest?.('[data-nav]');
        if (t && s.el.contains(t)) this.focus(t);
      },
      true,
    );
    root.addEventListener('focusin', e => {
      const s = this.top;
      if (s && s.el.contains(e.target) && e.target.matches('[data-nav]')) s.last = e.target;
    });
    // a press that began before this screen opened belongs to the last one: it must not act here
    root.addEventListener(
      'click',
      e => {
        if (e.detail > 0 && this.top && this.downAt < this.top.born) {
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        const t = e.target.closest?.('[data-nav]');
        if (t && this.top?.el.contains(t) && !t.hasAttribute('data-quiet')) bus.emit('ui:select', { el: t });
      },
      true,
    );
  }
  get top() {
    return this.scopes.at(-1);
  }
  used(kind) {
    if (this.kind !== kind) {
      this.kind = kind;
      this.root.dataset.input = kind;
      this.onInput?.('kind', kind);
    }
  }
  push(s) {
    this.scopes.push(s);
    s.born = performance.now();
    this.held = {};
    this.wait = true;
    if (this.scopes.length === 1) {
      cancelAnimationFrame(this.next);
      this.next = requestAnimationFrame(this.poll);
    }
    this.home(s);
    return s;
  }
  pop(s) {
    const i = this.scopes.indexOf(s);
    if (i < 0) return;
    this.scopes.splice(i, 1);
    const t = this.top;
    if (t) {
      t.born = performance.now();
      this.wait = true;
      this.home(t);
    } else if (document.activeElement && this.root.contains(document.activeElement)) document.activeElement.blur();
  }
  home(s = this.top) {
    const el =
      (s.last?.isConnected && !s.last.disabled && s.last) ||
      (typeof s.first === 'function' ? s.first() : s.first) ||
      s.el.querySelector('[data-nav][data-first]') ||
      this.list(s)[0];
    if (el) this.focus(el, false, true);
  }
  list(s = this.top) {
    return s ? [...s.el.querySelectorAll('[data-nav]')].filter(e => !e.disabled && e.offsetParent !== null) : [];
  }
  focus(el, loud = false, scroll = false) {
    const s = this.top;
    if (!el || (document.activeElement === el && s?.last === el)) return;
    const was = s?.last;
    if (s) s.last = el;
    el.focus({ preventScroll: true });
    if (scroll || this.kind !== 'mouse') this.reveal(el);
    if (loud && was !== el) bus.emit('ui:move', { el });
  }
  /** Only a real scroller may scroll: anything else would drag the whole screen about. */
  reveal(el) {
    const box = el.closest('.scroll');
    if (!box) return;
    const b = box.getBoundingClientRect(),
      r = el.getBoundingClientRect(),
      pad = Math.min(56, b.height * 0.16),
      dy = r.top < b.top + pad ? r.top - b.top - pad : r.bottom > b.bottom - pad ? r.bottom - b.bottom + pad : 0,
      dx = r.left < b.left + 8 ? r.left - b.left - 8 : r.right > b.right - 8 ? r.right - b.right + 8 : 0;
    if (dy || dx) box.scrollBy({ top: dy, left: dx, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  key(e, down) {
    const s = this.top;
    if (down) this.onInput?.('gesture');
    if (!s || e.metaKey || e.ctrlKey || e.altKey) return;
    const inText = typing(document.activeElement);
    let a = KEYS[e.code];
    if (inText && !['Escape', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
      e.stopPropagation();
      return;
    }
    if (down) this.used('keys');
    if (s.any && down && !e.repeat) {
      if (performance.now() - s.born > 250) s.any(e);
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (e.code === 'Tab') {
      if (down) {
        const L = this.list(s),
          i = L.indexOf(document.activeElement);
        this.focus(L[(i + (e.shiftKey ? -1 : 1) + L.length) % L.length], true);
      }
      e.preventDefault();
      return;
    }
    if (!a) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (down && e.repeat && (a === 'go' || a === 'back')) return;
    this.do(a, down, 'keys', e.code, e.repeat);
  }
  do(a, down, src, code, again = false) {
    const s = this.top;
    if (!s) return;
    if (performance.now() - s.born < 180 && (a === 'go' || a === 'back' || a === 'start')) return;
    if (s.act?.(a, down, src, code, again)) return;
    if (!down) return;
    if (a === 'back') {
      if (s.back) {
        bus.emit('ui:back');
        s.back();
      }
      return;
    }
    const el = document.activeElement,
      on = el && s.el.contains(el) && el.matches('[data-nav]') ? el : null;
    if (a === 'go' || a === 'start') {
      if (on) {
        on._nav?.go?.() || on.click();
      } else this.home(s);
      return;
    }
    if (a === 'prev' || a === 'next') return;
    if (!on) return this.home(s);
    if (on._nav?.[a]?.()) return;
    const t = this.find(on, a);
    if (t) this.focus(t, true);
  }
  /** Nearest thing in that direction, preferring what lines up; wraps round when there is nothing. */
  find(from, dir, s = this.top) {
    const L = this.list(s).filter(e => e !== from),
      r = from.getBoundingClientRect(),
      v = dir === 'up' || dir === 'down',
      sg = dir === 'down' || dir === 'right' ? 1 : -1;
    let best = null,
      bs = 1e9,
      wrap = null,
      ws = 1e9;
    for (const e of L) {
      const q = e.getBoundingClientRect(),
        a0 = v ? r.left : r.top,
        a1 = v ? r.right : r.bottom,
        b0 = v ? q.left : q.top,
        b1 = v ? q.right : q.bottom,
        off = Math.max(0, b0 - a1, a0 - b1),
        mid = Math.abs((a0 + a1) / 2 - (b0 + b1) / 2) * 0.15,
        d = (((v ? q.top + q.bottom : q.left + q.right) - (v ? r.top + r.bottom : r.left + r.right)) / 2) * sg;
      const edge = v ? (sg > 0 ? q.top - r.bottom : r.top - q.bottom) : sg > 0 ? q.left - r.right : r.left - q.right;
      if (edge > -Math.min(r.height, q.height) * 0.5 && d > 1) {
        if (!v && off > r.height * 1.5) continue;
        const sc = Math.max(0, edge) + off * 3 + mid;
        if (sc < bs) {
          bs = sc;
          best = e;
        }
      } else if (v && off < 1) {
        const sc = d;
        if (sc < ws) {
          ws = sc;
          wrap = e;
        }
      }
    }
    return best || (v && from.closest('[data-wrap]') ? wrap : null);
  }
  poll(now) {
    if (!this.scopes.length) return;
    this.next = requestAnimationFrame(this.poll);
    const pads = navigator.getGamepads?.() || [];
    const cur = {};
    for (const p of pads) {
      if (!p) continue;
      for (const b in PAD) if (p.buttons[b]?.pressed) cur[PAD[b]] = 1;
      if (!cur.up && !cur.down && !cur.left && !cur.right) {
        const x = p.axes[0] || 0,
          y = p.axes[1] || 0;
        if (Math.max(Math.abs(x), Math.abs(y)) > 0.55) cur[Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up'] = 1;
      }
      if (this.top?.any) for (const b of p.buttons) if (b.pressed) cur.go = 1;
    }
    if (this.wait) {
      if (!Object.keys(cur).length) this.wait = false;
      else {
        this.held = cur;
        for (const k in cur) cur[k] = Infinity;
        return;
      }
    }
    for (const a in cur) {
      const t = this.held[a];
      if (!t) {
        this.used('pad');
        this.onInput?.('gesture');
        cur[a] = now + 340;
        if (this.top?.any) {
          this.top.any();
          return;
        }
        this.do(a, true, 'pad');
      } else if (now > t && ['up', 'down', 'left', 'right'].includes(a)) {
        cur[a] = now + 85;
        this.do(a, true, 'pad', undefined, true);
      } else cur[a] = t;
    }
    for (const a in this.held) if (!cur[a]) this.do(a, false, 'pad');
    this.held = cur;
  }
}
