// The race display. Quiet by default, loud only when something happens. The game hands over a state every frame; the page is written to only when
// something a player could see has changed, and things move by transform and opacity alone.
//   const h = ui.hud(player, { split, mode, touch, event });  h.track(points);  h.update(state, dt);  h.say(text, { kind });  h.radio({ who, mood, text, seconds });  h.finish({ place, time, failed, mode });  h.visible(on);  h.destroy()
// Besides the state in docs/CONTRACTS.md it understands  score, level, lives (0..5),  bar { label, value 0..1, danger }  and  cold 0..1 (frost on the egg).
// Give it the campaign event and it names the three feather goals for the first few seconds, and again when one is earned.
// Until the first race is won it also teaches: when the radio says to hold drift, it shows which key or button that is, and drops it once that has been done.
//   h.say(text, { kind: 'hint', seconds, boost: true }) puts any line in the same place;  h.coach('steer' | 'gas' | 'drift' | 'boost') asks for a lesson directly
import { h, frag, time, gap, num, ord, put, calm } from './dom.js';
import { coin, featherIcon, tooth, eggIcon, parcelIcon } from './icons.js';
import { CAST } from '../story/script.js';
import { portrait } from '../story/portraits.js';
import { Egg } from './egg.js';
import { CONTROLS } from './screens/pause.js';
import { padsNow } from './screens/setup.js';
import { HANDS, pairing } from '../game/systems/sofa.js';
const suffix = n => ord(n).replace(/\d+/, ''),
  INK = '#17153B',
  CHALK = '#FFFDF6';
const KIND = { big: [1.8, 5], gold: [1.5, 4], bad: [1.3, 4], good: [1.15, 2], near: [0.85, 1], note: [1.7, 1] }; // seconds on screen, how much it matters
/** The four things to learn: its name in the list of controls, what to say with a key beside it, what to say when it is a thumb. */
const LESSONS = {
    gas: ['Go', 'Go as the last light goes out', 'Tap the egg as the last light goes out'],
    steer: ['Steer', 'Steer', 'Slide to steer'],
    drift: ['Drift', 'Hold and steer to drift', 'Hold and steer to drift'],
    boost: ['Boost', 'Hold to boost', 'Hold the egg to boost'],
  },
  STEERS = new Set(['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight']);
const FAIL = { storm: 'The dust caught you', climb: 'The egg went cold', elimination: 'You are out', dash: 'End of the road', free: 'Not this time' };
/** What a goal counts, in a word or two: the number alone says nothing. */
const UNIT = {
  coins: () => 'shilingi',
  drift: f => (f.tier > 2 ? 'flame drifts' : 'golden drifts'),
  draft: () => 's drafting',
  air: () => 's in the air',
  sunbird: f => (f.n > 1 ? 'Sunbirds' : 'Sunbird'),
  nearmiss: () => 'near misses',
  dodge: f => (/ring/.test(f.text) ? 'bass rings' : 'strikes missed'),
  lead: () => 's in the lead',
  geyser: () => 'geysers',
};
const faces = new Map();
const still = (who, mood, speaking) => {
  const i = new Image();
  try {
    i.src = 'data:image/svg+xml,' + encodeURIComponent(portrait(who, mood, { speaking }));
  } catch {
    /* no picture, just the words */
  }
  i.alt = '';
  i.ready = i.decode?.().catch(() => {});
  return i;
};
/** Two pictures of a face, resting and mid-word, decoded before they are needed so a line of radio never costs a frame. */
const face = (who, mood = 'neutral') => {
  const k = who + '|' + mood;
  if (!faces.has(k)) faces.set(k, [still(who, mood, false), still(who, mood, true)]);
  if (faces.size > 24) faces.delete(faces.keys().next().value);
  return faces.get(k);
};
const on = (el, cls, v) => {
  const k = '_' + cls;
  if (el[k] !== v) {
    el[k] = v;
    el.classList.toggle(cls, !!v);
  }
};

export class Hud {
  constructor(C, player = 0, { split = false, mode = 'race', touch = false, event = null } = {}) {
    touch ||= !split && C.input() === 'touch';
    this.C = C;
    this.player = player;
    this.split = split;
    this.mode = mode;
    this.event = event;
    this.teach = !split && !!C.save && !C.save.event('pwani-1').done;
    this.starts = !split && event?.id === 'pwani-2' && !C.save?.event('pwani-2').done; // the first race teaches a thumb to steer, the second one how to start
    this.t = 0;
    this.shown = {};
    this.queue = [];
    this.msgT = 0;
    this.msgP = 0;
    this.mapT = 0;
    this.slow = 0;
    this.goalN = [];
    const D = document.documentElement;
    this.em = parseFloat(getComputedStyle(D).fontSize);
    this.num = h('b');
    this.th = h('sup');
    this.of = h('small');
    this.place = h('div.h-place.plate', this.num, this.th, this.of);
    this.lap = h('span.h-lap');
    this.time = h('span.h-time.run');
    this.delta = h('span.h-delta.run');
    this.best = h('span.h-best');
    this.nearN = h('span');
    this.nearT = h('b.tab');
    this.near = h('p.h-near', tooth('up'), tooth('down'), this.nearN, this.nearT);
    this.goals = h('p.h-goals');
    this.score = h('b.h-score.run');
    this.lives = h(
      'span.h-lives',
      [0, 1, 2, 3, 4].map(() => eggIcon('h-life')),
    );
    this.map = h('canvas.h-map');
    this.coinN = h('b.tab');
    this.coins = h('p.h-coins', coin(), this.coinN);
    this.kmh = h('b.run');
    this.unit = h('small');
    this.speed = h('p.h-speed', this.kmh, this.unit);
    this.units();
    this.key = h('kbd.h-key');
    this.eggBox = h('div.h-egg', this.key);
    this.obj = h('p.h-obj');
    this.clock = h('b.h-clock.run.plate');
    this.beads = Array.from({ length: 16 }, () => h('i'));
    this.barName = h('span');
    this.bar = h('div.h-bar', this.barName, h('span.h-beads', this.beads));
    this.suns = [0, 1, 2].map(() => h('i'));
    this.lights = h('div.h-lights', this.suns);
    this.wrong = h('p.h-wrong', 'Wrong way');
    this.msg = [0, 1].map(() => h('p.h-say'));
    this.face = h('span.h-face');
    this.who = h('b.h-who');
    this.words = h('span.h-words');
    this.card = h('div.h-radio', this.face, h('p', this.who, this.words));
    this.caps = h('span.h-caps');
    this.told = h('span');
    this.lesson = h('p.h-coach', this.caps, this.told);
    this.ring = h('i.h-ring', { hidden: true });
    for (const e of [
      this.lap,
      this.delta,
      this.best,
      this.near,
      this.goals,
      this.score,
      this.lives,
      this.place,
      this.obj,
      this.clock,
      this.bar,
      this.lights,
      this.wrong,
      this.coins,
      this.key,
    ])
      e.hidden = true;
    this.el = h(
      'div.hud.off',
      { 'aria-hidden': 'true', class: `hud off ${split ? 'split p' + player : 'solo'}${touch ? ' touch' : ''}${mode === 'free' ? ' free' : ''}` },
      (this.tl = h(
        'div.h-tl',
        this.place,
        h('div.h-race', h('p.h-line', this.lap, this.score, this.time, this.delta), this.best, this.lives, this.near, this.goals),
      )),
      (this.tr = h('div.h-tr', this.map, this.coins)),
      this.speed,
      this.eggBox,
      (this.top = h('div.h-top', this.lights, this.obj, this.clock, this.bar)),
      h('div.h-mid', this.wrong, this.msg),
      this.card,
      this.ring,
      this.lesson,
    );
    if (mode === 'stroll') this.time.hidden = true;
    this.egg = new Egg(100, 1);
    this.eggBox.prepend(this.egg.el);
    C.huds.append(this.el);
    this.sized = new ResizeObserver(() => this.fit());
    for (const e of [this.top, this.card, this.tl, this.tr, ...this.top.children]) this.sized.observe(e);
    this.touch = !split && touch; // where the top is crowded, the radio card goes below what is really there (hud.css)
    this.resize = this.resize.bind(this);
    addEventListener('resize', this.resize);
    this.finger = e => {
      if (e.pointerType === 'touch' && !this.touch && !this.split && this.up) this.setTouch(true);
    };
    this.keyed = e => {
      if (STEERS.has(e.code)) this.steered = true;
      if (this.touch && !matchMedia('(pointer:coarse)').matches) this.setTouch(false);
    };
    addEventListener('pointerdown', this.finger);
    addEventListener('keydown', this.keyed);
    this.resize();
    for (const w of ['nuru', 'zawadi']) face(w, 'neutral');
  }
  /** How much room the things around the edge take just now: the radio card finds its place by these (hud.css). With thumbs, a top too narrow for a card sends it to the side. */
  fit() {
    const s = this.el.style,
      tl = this.tl,
      tr = this.tr,
      W = this.el.clientWidth,
      w = tl.offsetWidth,
      r = tr.offsetWidth,
      th = tl.offsetHeight,
      top = this.top.offsetHeight,
      f = Math.max(13, this.em);
    let mid = 0;
    for (const e of this.top.children) mid = Math.max(mid, e.offsetWidth);
    const beside = Math.min(19 * f, 0.42 * W) + 2 * this.em < (W - mid) / 2; // a card at the side fits beside what hangs from the middle of the top: then it need not go below it
    for (const [k, v] of [
      ['top', top],
      ['card', this.card.offsetHeight],
      ['tlw', w],
      ['tlh', th],
      ['trw', r],
      ['sidey', beside ? th : Math.max(th, top + (this.low || 0))],
    ])
      s.setProperty('--' + k, v + 'px');
    on(this.el, 'tight', W - w - r - 7 * this.em < 17 * f);
  }
  setTouch(v) {
    if (v !== this.touch) this.learnt();
    this.touch = v;
    this.el.classList.toggle('touch', v);
    this.C.ui.touch.visible(v && this.up);
    this.resize();
  }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.tall = innerHeight > innerWidth;
    this.el.classList.toggle('tall', this.tall);
    const e = this.eggBox.clientWidth || 140,
      m = this.map.clientWidth || 140;
    this.egg.size(e, dpr);
    this.eggDirty = true;
    this.mapPx = Math.round(m * dpr);
    this.pts && this.track(this.pts);
  }
  /** The outline of the road, once: points in 0..1, y down. */
  track(points) {
    this.pts = points;
    let x0 = 9,
      x1 = -9,
      y0 = 9,
      y1 = -9;
    for (const [x, y] of points) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    const n = this.mapPx,
      c = this.back || (this.back = document.createElement('canvas')),
      x = c.getContext('2d'),
      pad = n * 0.09,
      k = (n - pad * 2) / Math.max(x1 - x0, y1 - y0, 0.01),
      ox = n - pad - x1 * k,
      oy = pad - y0 * k,
      hh = Math.ceil((y1 - y0) * k + pad * 2);
    c.width = this.map.width = n;
    c.height = this.map.height = hh;
    this.map.style.height = (((hh / n) * 100) / 100) * this.map.clientWidth + 'px';
    this.mk = [ox, oy, k, hh];
    x.lineJoin = x.lineCap = 'round';
    x.beginPath();
    points.forEach((p, i) => {
      const a = ox + p[0] * k,
        b = oy + p[1] * k;
      i ? x.lineTo(a, b) : x.moveTo(a, b);
    });
    x.closePath();
    x.strokeStyle = INK;
    x.lineWidth = n * 0.062;
    x.stroke();
    x.strokeStyle = CHALK;
    x.lineWidth = n * 0.027;
    x.stroke();
    const [a, b] = points,
      q = Math.atan2(b[1] - a[1], b[0] - a[0]),
      X = ox + a[0] * k,
      Y = oy + a[1] * k;
    x.save();
    x.translate(X, Y);
    x.rotate(q);
    x.fillStyle = INK;
    x.fillRect(-n * 0.016, -n * 0.055, n * 0.032, n * 0.11);
    x.fillStyle = '#E0221B';
    x.fillRect(-n * 0.008, -n * 0.045, n * 0.016, n * 0.09);
    x.restore();
  }
  /** km/h or mph, whichever the settings ask for now. */
  units() {
    this.mph = this.C.save?.data.settings.units === 'mph';
    this.unit.textContent = this.mph ? 'mph' : 'km/h';
    this.shown.v = null;
  }
  /** Room at the top for the rear-view mirror, in CSS pixels. */
  lower(px) {
    px = Math.round(px);
    if (px === (this.low || 0)) return;
    this.low = px;
    this.el.style.setProperty('--mirror', px + 'px');
  }
  visible(v) {
    this.up = v;
    this.el.classList.toggle('off', !v);
    if (this.touch) this.C.ui.touch.visible(v && !this.done);
    if (v) {
      this.resize();
      this.eggDirty = true;
      if (this.teach && this.mode === 'free' && !this.steered) this.coach('steer');
    }
  }
  update(o, dt = 1 / 60) {
    this.t += dt;
    const S = this.shown;
    // what you are doing, every frame it changes
    if (this.eggDirty) {
      this.egg.level = -1;
      this.eggDirty = false;
    }
    this.egg.update(o, dt);
    on(this.eggBox, 'full', o.full && !o.boosting && !(o.sunbird > 0));
    on(this.eggBox, 'sun', o.sunbird > 0);
    if (o.boosting || o.sunbird > 0) this.used = true;
    if (this.doing) this.watch(o, dt);
    else if (this.cold && o.warmth > 0.3 && !(o.sunbird > 0)) {
      this.cold = false;
      if (!o.boosting) this.coach('boost');
    }
    const hint = o.full && !this.used && !this.touch && this.doing !== 'boost';
    if (hint !== S.hint) {
      S.hint = hint;
      this.key.hidden = !hint;
      if (hint) put(this.key, this.split ? HANDS[pairing(padsNow().length)[this.player]].boost[0] : this.C.input() === 'pad' ? 'A' : 'Shift');
    }
    const v = Math.round((o.kmh || 0) * (this.mph ? 0.6214 : 1));
    if (v !== S.v) {
      S.v = v;
      this.kmh.textContent = v;
    }
    if (o.countdown !== S.count) this.count(o.countdown);
    if (!!o.wrongWay !== S.wrong) {
      S.wrong = !!o.wrongWay;
      this.wrong.hidden = !S.wrong;
      if (S.wrong) this.C.play('alert');
    }
    if (o.place !== S.place || o.count !== S.field) this.setPlace(o.place, o.count);
    this.mapT -= dt;
    if (this.mapT <= 0 && o.map && this.mk) {
      this.mapT = 0.032;
      this.dots(o.map);
    }
    if (this.card._on) this.speak(dt);
    this.tell(dt);
    // the rest can wait for a tenth of a second
    this.slow -= dt;
    if (this.slow > 0) return;
    this.slow = 0.09;
    const lap = o.level != null ? 'Level ' + o.level : o.laps > 1 && o.laps < 90 && this.mode !== 'elimination' ? `Lap ${o.lap} of ${o.laps}` : '';
    if (lap !== S.lap) {
      S.lap = lap;
      this.lap.hidden = !lap;
      put(this.lap, lap);
    }
    put(this.time, time(o.time || 0, 1));
    if (o.score != null) {
      S.score = o.score;
      this.score.hidden = false;
      put(this.score, num(o.score));
      this.time.hidden = true;
    }
    if (o.lives != null && o.lives !== S.lives) {
      S.lives = o.lives;
      this.lives.hidden = false;
      [...this.lives.children].forEach((e, i) => {
        e.classList.toggle('gone', i >= o.lives);
        e.hidden = i >= Math.max(3, o.lives);
      });
      this.bump(this.lives);
    }
    const trial = this.mode === 'trial';
    if (trial && o.best !== S.best) {
      S.best = o.best;
      this.best.hidden = !o.best;
      put(this.best, `${o.bestName || 'Best'} ${time(o.best)}`);
    }
    const dl = o.delta == null ? null : Math.round(o.delta * 10) / 10;
    if (dl !== S.delta) {
      S.delta = dl;
      this.delta.hidden = dl == null;
      if (dl != null) {
        put(this.delta, gap(dl, 1));
        on(this.delta, 'up', dl <= 0);
      }
    }
    if (o.coins !== S.coins) {
      if (S.coins != null) this.bump(this.coins);
      S.coins = o.coins;
      this.coins.hidden = !(o.coins > 0);
      put(this.coinN, String(o.coins));
    }
    const n = o.ahead || o.behind;
    this.nearS = (this.nearS || 0) - 0.09;
    if (this.nearS <= 0) {
      this.nearS = 0.3;
      const show = !!n && o.count > 1 && Math.abs(n.t) < 30;
      if (show !== S.near) {
        S.near = show;
        this.near.hidden = !show;
      }
      if (show) {
        put(this.nearN, n.name);
        put(this.nearT, Math.abs(n.t).toFixed(1));
        on(this.near, 'behind', !o.ahead);
      }
    }
    on(this.near, 'tow', !!o.ahead && o.draft > 0.3);
    const ob = (this.touch && this.mode === 'stroll') || (this.tall && !this.split && o.countdown != null) ? '' : o.objective || ''; // upright, the lights take the room
    if (ob !== S.ob) {
      S.ob = ob;
      this.obj.hidden = !ob;
      if (ob) put(this.obj, ob);
    }
    const tm = o.timer == null ? null : o.timerDanger || o.timer < 10 ? o.timer.toFixed(1) : String(Math.ceil(o.timer));
    if (tm !== S.tm) {
      S.tm = tm;
      this.clock.hidden = tm == null;
      if (tm != null) put(this.clock, tm);
    }
    on(this.clock, 'bad', !!o.timerDanger);
    if (o.bar) {
      const k = Math.round(o.bar.value * 16);
      if (S.bar !== k) {
        S.bar = k;
        this.bar.hidden = false;
        this.beads.forEach((b, i) => on(b, 'on', i < k));
      }
      put(this.barName, o.bar.label || '');
      on(this.bar, 'bad', !!o.bar.danger);
    } else if (S.bar != null) {
      S.bar = null;
      this.bar.hidden = true;
    }
    on(this.el, 'busy', !!ob || tm != null || !!o.bar || o.countdown != null);
    if (this.card._on && this.el._busy && !this.el._side) on(this.el, 'side', true);
    if (o.goals) this.feathers(o.goals, o);
    if (o.parcels) this.parcels(o.parcels);
  }
  setPlace(p, n) {
    const S = this.shown,
      was = S.place;
    S.place = p;
    S.field = n;
    const solo = !(n > 1);
    this.place.hidden = solo;
    if (solo) return;
    const write = () => {
      put(this.num, String(p));
      put(this.th, suffix(p));
      put(this.of, `of ${n}`);
      on(this.place, 'first', p === 1);
    };
    if (was == null || was === p || calm()) return write();
    const up = p < was;
    on(this.place, 'gain', up);
    on(this.place, 'lost', !up);
    clearTimeout(this.pt);
    this.pt = setTimeout(() => {
      on(this.place, 'gain', false);
      on(this.place, 'lost', false);
    }, 900);
    const d = up ? -88 : 88;
    this.place
      .animate([{ transform: 'rotate(-2.5deg)' }, { transform: `rotate(-2.5deg) perspective(30rem) rotateX(${d}deg)` }], {
        duration: 90,
        easing: 'ease-in',
      })
      .finished.then(() => {
        write();
        this.place.animate(
          [
            { transform: `rotate(-2.5deg) perspective(30rem) rotateX(${-d}deg) scale(1.16)` },
            { transform: 'rotate(-2.5deg) perspective(30rem) rotateX(0deg) scale(1.1)', offset: 0.5 },
            { transform: 'rotate(-2.5deg)' },
          ],
          { duration: 240, easing: 'ease-out' },
        );
      })
      .catch(write);
  }
  bump(el) {
    el._a?.cancel();
    el._a = el.animate([{ transform: 'scale(1.22)' }, { transform: 'none' }], { duration: 170, easing: 'ease-out' });
  }
  dots(M) {
    const x = this.map.getContext('2d'),
      n = this.mapPx,
      [p, r0, k, hh] = this.mk;
    x.clearRect(0, 0, n, hh);
    x.drawImage(this.back, 0, 0);
    let you = null;
    for (const m of M) {
      if (m.out) continue;
      if (m.you) {
        you = m;
        continue;
      }
      x.fillStyle = INK;
      x.beginPath();
      x.arc(p + m.x * k, r0 + m.y * k, n * 0.044, 0, 7);
      x.fill();
      x.fillStyle = m.color || CHALK;
      x.beginPath();
      x.arc(p + m.x * k, r0 + m.y * k, n * 0.029, 0, 7);
      x.fill();
    }
    if (you) {
      const a = p + you.x * k,
        b = r0 + you.y * k;
      for (const [r, c] of [
        [0.078, INK],
        [0.06, CHALK],
        [0.043, '#E0221B'],
      ]) {
        x.fillStyle = c;
        x.beginPath();
        x.arc(a, b, n * r, 0, 7);
        x.fill();
      }
    }
  }
  /** "Just drive": the three parcels on this road, filled in as they are found. */
  parcels(found) {
    const key = found.map(Number).join('');
    if (key === this.shown.parcels) return;
    const first = this.shown.parcels === undefined;
    this.shown.parcels = key;
    this.goals.hidden = false;
    this.goals.replaceChildren(...found.map(got => h('span' + (got ? '.got' : ''), parcelIcon(got))));
    if (!first) this.bump(this.goals);
  }
  /** Three feathers to earn. Counting goals keep a number on screen; the words come and go. */
  feathers(G, o) {
    const F = this.event?.feathers;
    if (!this.goalEl) {
      this.goalEl = G.map((g, i) =>
        h(
          'span' + (g ? '' : '.plain'),
          featherIcon(false),
          g ? h('b.tab') : null,
          g && F ? h('span.h-unit', UNIT[F[i].type]?.(F[i])) : null,
          F ? h('em', F[i].text) : null,
        ),
      );
      this.goals.replaceChildren(...this.goalEl);
      this.goals.hidden = !F && !G.some(Boolean);
    }
    on(this.el, 'goals', !this.goals.hidden);
    // with thumbs only while the lights count down, or until Bibi has finished: her card hangs below them and must not jump. An upright phone has no room for it
    on(this.goals, 'told', !!F && o.time < (!this.touch ? 5.5 : this.tall ? 0 : this.card._on && this.goals._told ? 5.5 : 1.2));
    G.forEach((g, i) => {
      if (!g) return;
      const key = g.done ? 'x' : g.value,
        first = this.goalN[i] === undefined,
        e = this.goalEl[i];
      if (this.goalN[i] === key) return;
      this.goalN[i] = key;
      if (!g.done) put(e.children[1], `${g.value} of ${g.of}`);
      else {
        e.firstChild.replaceWith(featherIcon(true));
        e.children[1].hidden = true;
        on(e, 'got', true);
        if (!first) {
          this.C.play('goal');
          on(e, 'new', true);
          setTimeout(() => on(e, 'new', false), 3400);
        }
      }
      if (!first) this.bump(e);
    });
  }
  /* start lights: three suns go down one by one */
  count(n) {
    if (n === 3 && this.starts && this.touch) this.coach('gas');
    this.shown.count = n;
    const L = this.lights;
    if (n == null) {
      L.classList.add('gone');
      setTimeout(() => {
        if (this.shown.count == null) L.hidden = true;
      }, 260);
      return;
    }
    L.hidden = false;
    L.classList.remove('gone');
    L.classList.toggle('go', n === 0);
    this.suns.forEach((s, i) => s.classList.toggle('on', n === 0 || i < n));
    if (n === 0) this.say('Twende', { kind: 'big' });
  }
  /** Show what to press. what: one of LESSONS. It goes when it has been done, or after a while. */
  coach(what, text, seconds = 14) {
    const L = LESSONS[what],
      t = this.touch;
    if (this.done || (L && t && !L[2])) return;
    clearTimeout(this.lt);
    const keys = !L || t ? [] : CONTROLS[this.C.input() === 'pad' ? 'pad' : 'keys'].find(r => r[0] === L[0]).slice(1);
    this.caps.replaceChildren(...keys.map(k => h('kbd', k)));
    put(this.told, text || L[t ? 2 : 1]);
    this.doing = what;
    this.doT = seconds;
    this.lesson.className = `h-coach on ${what}`;
    this.lesson.animate(
      [
        { opacity: 0, transform: calm() ? 'none' : 'translateY(.8em)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 180, easing: 'ease-out' },
    );
    this.ring.hidden = !(what === 'boost' || (t && (what === 'drift' || what === 'gas')));
    this.ring.className = 'h-ring ' + what;
    on(this.el, 'lesson', what === 'steer' || what === 'drift');
    if (what === 'steer') this.steered = false;
    this.C.ui.touch.show?.(t ? what : null);
  }
  watch(o, dt) {
    const w = this.doing;
    this.doT -= dt;
    const did =
      w === 'gas'
        ? !o.countdown && o.kmh > 8
        : w === 'steer'
          ? this.steered || (this.touch && Math.abs(this.C.ui.touch.steer) > 0.35)
          : w === 'drift'
            ? o.driftTier > 0
            : w === 'boost'
              ? o.boosting || o.sunbird > 0
              : false;
    if (did || this.doT <= 0) {
      this.learnt(did);
      if (w === 'gas' && this.teach) this.coach('steer', '', 5);
    }
  }
  learnt(did) {
    if (!this.doing) return;
    this.doing = null;
    this.ring.hidden = true;
    this.C.ui.touch.show?.(null);
    const L = this.lesson;
    const off = () => {
      L.classList.remove('on');
      this.lt = setTimeout(() => on(this.el, 'lesson', false), 180);
    };
    if (!did) return off();
    L.classList.add('got');
    this.lt = setTimeout(off, 420);
  }
  /** Something happened. kinds: big, gold, good, bad, near, note, and hint, which is help and stays */
  say(text, { kind = 'good', seconds, boost } = {}) {
    if (!text || this.done) return;
    if (kind === 'hint') return this.coach(boost ? 'boost' : 'help', this.touch ? text.replace(/press boost/i, 'Press it') : text, seconds || 6);
    const [sec, pri] = KIND[kind] || KIND.good;
    if (this.msgT > 0 && text === this.said) {
      this.msgN = (this.msgN || 1) + 1;
      this.msgT = sec;
      const m = this.msg[this.mi];
      m.lastChild.textContent = ' \u00d7' + this.msgN;
      this.bump(m);
      return;
    }
    if (this.msgT > 0.25 && pri < this.msgP) {
      if (pri > 1 && this.queue.length < 2) this.queue.push([text, kind]);
      return;
    }
    this.msgN = 1;
    this.said = text;
    this.msgP = pri;
    this.msgT = sec;
    const old = this.msg[this.mi || 0];
    this.mi = this.mi ? 0 : 1;
    const m = this.msg[this.mi];
    old._a?.cancel();
    old.style.opacity = 0;
    m._a?.cancel();
    m.className = 'h-say k-' + kind;
    m.replaceChildren(h('span', { 'data-t': text }, text), h('i'));
    m.style.opacity = 1;
    m._a = m.animate(
      calm()
        ? [{ opacity: 0 }, { opacity: 1 }]
        : kind === 'near' || kind === 'note'
          ? [
              { opacity: 0, transform: 'translateY(.5em)' },
              { opacity: 1, transform: 'none' },
            ]
          : [
              { opacity: 0, transform: 'scale(1.7) rotate(-5deg)' },
              { opacity: 1, transform: 'scale(.95) rotate(1deg)', offset: 0.6 },
              { opacity: 1, transform: 'none' },
            ],
      { duration: kind === 'big' ? 260 : 190, easing: 'ease-out' },
    );
  }
  tell(dt) {
    if (this.msgT <= 0) return;
    this.msgT -= dt;
    if (this.msgT > 0) return;
    const m = this.msg[this.mi];
    m.style.opacity = 0;
    m._a = m.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: calm() ? 'none' : 'translateY(-.35em) scale(.96)' },
      ],
      { duration: 130, easing: 'ease-in' },
    );
    this.msgP = 0;
    this.said = null;
    const q = this.queue.shift();
    if (q) this.say(q[0], { kind: q[1] });
  }
  /** Someone on the radio. The game plays the voice; this shows the face and the words, a word at a time. Also after the flag: what is said at the line is heard then. */
  radio({ who = 'nuru', mood = 'neutral', text = '', seconds = 0 } = {}) {
    const c = CAST[who] || { name: who, color: INK },
      [rest, word] = face(who, mood);
    this.card.style.setProperty('--who', c.color);
    this.lips = calm() ? null : word.cloneNode();
    this.face.replaceChildren(rest.cloneNode(), ...(this.lips ? [this.lips] : []));
    this.ajar(false);
    this.who.className = 'h-who' + (who === 'achieng' ? ' fm' : '');
    this.who.textContent = who === 'achieng' ? 'Kasi FM' : c.name;
    const W = text.split(' ');
    this.words.replaceChildren(...W.flatMap((w, i) => [h('i', w), i < W.length - 1 ? ' ' : '']));
    let at = 0;
    const len = text.length || 1,
      dur = Math.max(0.4, (seconds || len * 0.055 + 1.8) - 1.8);
    this.wordAt = W.map(w => {
      const t = (at / len) * dur;
      at += w.length + 1;
      return t;
    });
    this.wi = 0;
    this.rt = 0;
    this.rEnd = seconds || dur + 1.8;
    this.line = text;
    this.lineDur = dur;
    if (this.teach) {
      const l = /\bthe gas\b/i.test(text) ? 'gas' : /\bhold drift\b/i.test(text) ? 'drift' : /\bhold boost\b/i.test(text) ? 'boost' : null;
      if (l === 'boost')
        this.cold = true; // shown as soon as there is something to spend
      else if (l) this.coach(l === 'gas' && this.touch ? 'steer' : l);
    }
    on(this.el, 'side', !!(this.el._busy || this.el._tight));
    this.card._on = true;
    this.card.classList.add('on');
    on(this.el, 'talk', true);
  }
  /** get the faces of an event ready while it loads */
  prepare(lines) {
    for (const l of lines) face(l.who, l.mood);
  }
  ajar(v) {
    this.open = v;
    if (this.lips) this.lips.style.opacity = v ? 1 : 0;
  }
  speak(dt) {
    this.rt += dt;
    const word = this.rt < this.lineDur && /[aeiouy]/i.test(this.line.charAt((this.rt / this.lineDur) * this.line.length));
    if (word !== this.open) this.ajar(word);
    const L = this.words.children;
    while (this.wi < L.length && this.wordAt[this.wi] <= this.rt) L[this.wi++].className = 'on';
    if (this.rt > this.rEnd) {
      this.card._on = false;
      this.card.classList.remove('on');
      on(this.el, 'talk', false);
    }
  }
  /** Over the line, or not. Everything else steps back. */
  finish({ place, time: t, failed, mode = this.mode } = {}) {
    this.learnt();
    this.done = true;
    const far = mode === 'dash' ? this.shown.score : null;
    failed ||= mode === 'dash';
    this.C.ui.touch.visible(false);
    this.msg.forEach(m => {
      m._a?.cancel();
      m.style.opacity = 0;
    });
    this.el.classList.add('fin');
    const solo = !(this.shown.field > 1);
    const end = failed
      ? h(
          'div.h-end',
          h('p.h-say.k-big', h('span', { 'data-t': FAIL[mode] || FAIL.free }, FAIL[mode] || FAIL.free)),
          far != null ? h('p.h-endtime.run', num(far)) : null,
        )
      : h(
          'div.h-end',
          solo ? null : h('div.h-place.plate' + (place === 1 ? '.first' : ''), h('b', String(place)), h('sup', suffix(place))),
          t ? h('p.h-endtime.run', time(t)) : null,
        );
    this.el.append(end);
  }
  destroy() {
    this.sized.disconnect();
    removeEventListener('resize', this.resize);
    removeEventListener('pointerdown', this.finger);
    removeEventListener('keydown', this.keyed);
    clearTimeout(this.pt);
    clearTimeout(this.lt);
    this.learnt();
    if (this.touch) this.C.ui.touch.visible(false);
    this.el.remove();
    this.map.width = this.egg.el.width = 1;
    if (this.back) this.back.width = 1;
  }
}
