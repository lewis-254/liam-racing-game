// Dialogue. Whoever is speaking stands at the edge of a length of cloth; the line types itself in time with the voice. Tap or press to finish the
// line, again to go on, hold to leave the whole scene.
import { h, calm } from '../dom.js';
import { CAST } from '../../story/script.js';
import { portrait, talk } from '../../story/portraits.js';
import { tooth } from '../icons.js';
const HOLD = 850,
  GRACE = 260,
  PER = 1 / 34;
export default function scene(C, { lines = [], id = '' } = {}, done) {
  const world = C.eventById(id.split(':')[0])?.world || 'farasi';
  const patch = side => h('div.sc-face.' + side, h('div.sc-pic')),
    L = patch('left'),
    R = patch('right'),
    who = h('p.sc-who'),
    text = h('p.sc-text'),
    sw = h('p.sc-sw'),
    en = h('p.sc-en'),
    next = h('i.sc-next', tooth('down')),
    bar = h('i'),
    skip = h('p.sc-skip', h('span', 'Hold to skip'), h('b', bar));
  const el = h(
    'div',
    { 'aria-label': 'Conversation' },
    skip,
    h('div.cloth.hem-t.sc-cloth.in-b', L, R, h('div.sc-lines', who, text, h('div.sc-say', sw, en)), next),
  );
  let i = -1,
    voice = null,
    typing = false,
    timer = 0,
    soon = 0,
    over = false,
    held = 0,
    raf = 0,
    face = null,
    seen = 0;
  const mouth = c => {
      if (face) talk(face, /[aeiouy]/i.test(c));
    },
    stop = () => {
      voice?.stop?.();
      voice = null;
      clearInterval(timer);
      clearTimeout(timer);
      timer = 0;
      mouth('.');
    };
  /** Reveal by moving one boundary between two spans, so the words never reflow as they arrive. */
  const type = (box, str, who, then) => {
    const a = h('span'),
      b = h('span.sc-hid', str);
    box.replaceChildren(a, b);
    let n = 0,
      ended = false;
    const show = k => {
        if (k <= n) return;
        n = Math.min(str.length, k);
        a.textContent = str.slice(0, n);
        b.textContent = str.slice(n);
        mouth(str[n - 1] || '.');
        if (n >= str.length) end();
      },
      end = () => {
        if (ended) return;
        ended = true;
        mouth('.');
        clearInterval(timer);
        timer = setTimeout(then, 140);
      };
    let heard = false;
    seen++;
    const me = seen;
    try {
      voice =
        C.audio?.voice?.(who, str, {
          onChar: k => {
            if (me !== seen) return;
            heard = true;
            show(k + 1);
          },
        }) || null;
    } catch {
      voice = null;
    }
    const t0 = performance.now();
    timer = setInterval(() => {
      if (me !== seen) return;
      const t = (performance.now() - t0) / 1000;
      if (!heard && t > 0.35) {
        show(Math.floor((t - 0.35) / PER) + 1);
      } else if (heard && t > (voice?.duration || str.length * PER) + 0.6) show(str.length);
    }, 24);
    return {
      finish: () => {
        seen++;
        stop();
        n = str.length;
        a.textContent = str;
        b.textContent = '';
      },
    };
  };
  // Bibi always has the left. Someone alone with Bibi gets the right; when three or more talk, the others take turns on both sides
  const others = [...new Set(lines.map(l => l.who))].filter(q => q !== 'nuru'),
    bibi = lines.some(l => l.who === 'nuru'),
    sideOf = q => (q === 'nuru' ? false : bibi ? true : others.indexOf(q) % 2 === 1);
  let run = null;
  const settle = () => {
    typing = false;
    el.classList.add('ready');
  };
  function say(k) {
    const l = lines[k];
    if (!l) return finish();
    i = k;
    typing = true;
    el.classList.remove('ready');
    const c = CAST[l.who] || { name: l.who, color: '#17153B' },
      right = sideOf(l.who),
      box = right ? R : L,
      other = right ? L : R;
    el.dataset.side = right ? 'right' : 'left';
    if (box._who !== l.who || box._mood !== l.mood) {
      const fresh = box._who !== l.who;
      box._who = l.who;
      box._mood = l.mood;
      box.firstChild.innerHTML = portrait(l.who, l.mood || 'neutral', { live: !calm() });
      box.classList.add('here');
      if (fresh && !calm())
        box.animate(
          [
            { transform: `translate3d(${right ? 3 : -3}rem,2rem,0) rotate(${right ? 5 : -5}deg)`, opacity: 0 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 300, easing: 'cubic-bezier(.2,1.2,.4,1)' },
        );
    }
    face = box;
    el.classList.add(right ? 'has-r' : 'has-l');
    box.classList.add('on');
    other.classList.remove('on');
    who.textContent = c.name;
    who.style.setProperty('--who', c.color);
    who.className = 'sc-who strip' + (l.who === 'achieng' ? ' fm' : '');
    sw.textContent = en.textContent = '';
    el.classList.toggle('saying', !!l.sw);
    en.classList.remove('on');
    const words = l.text || '';
    const after = () => {
      if (!l.sw) return settle();
      run = type(sw, l.sw, l.who, () => {
        en.textContent = l.en || '';
        en.classList.add('on');
        settle();
      });
    };
    run = words ? type(text, words, l.who, after) : ((text.textContent = ''), after());
  }
  const finish = () => {
    if (over) return;
    over = true;
    stop();
    seen++;
    cancelAnimationFrame(raf);
    done({ type: 'done' });
  };
  function go() {
    if (over) return;
    if (typing) {
      const l = lines[i];
      run?.finish();
      stop();
      text.textContent = l.text || '';
      if (l.sw) {
        sw.textContent = l.sw;
        en.textContent = l.en || '';
        en.classList.add('on');
      }
      settle();
      return;
    }
    C.bus.emit('ui:move', {});
    say(i + 1);
  }
  // holding: a stitch runs along the tag, and at the end of it the scene is over
  const tick = now => {
      if (!held) return;
      const k = Math.max(0, (now - held - GRACE) / HOLD);
      bar.style.transform = `scaleX(${Math.min(1, k)})`;
      skip.classList.toggle('on', k > 0);
      if (k >= 1) {
        C.bus.emit('ui:back');
        return finish();
      }
      raf = requestAnimationFrame(tick);
    },
    press = () => {
      if (held || over) return;
      held = performance.now();
      raf = requestAnimationFrame(tick);
    },
    let_go = () => {
      held = 0;
      cancelAnimationFrame(raf);
      bar.style.transform = 'scaleX(0)';
      skip.classList.remove('on');
    };
  el.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault();
    go();
    press();
  });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, let_go);
  return {
    el,
    cloth: world,
    mounted() {
      soon = setTimeout(
        () => {
          if (i < 0) say(0);
        },
        calm() ? 0 : 240,
      );
    },
    destroy() {
      over = true;
      clearTimeout(soon);
      stop();
      seen++;
      let_go();
    }, // a quick tap may have begun already
    act(a, down, src, code, again) {
      if (again) return true; // a key still held from the driving (steering right, braking above the summit) repeats itself: that is not somebody reading
      if (a === 'go' || a === 'start' || a === 'next' || a === 'right' || a === 'down') {
        if (down) {
          go();
          if (a !== 'right' && a !== 'down') press();
        } else let_go();
        return true;
      }
      if (a === 'back') {
        down ? press() : let_go();
        return true;
      }
      return true;
    },
  };
}
