// Everything that is printed over the film: the title, the names of the moments, the end card, and the cloth that flies through between them.
// It is painted on one canvas that lies over the picture, and the recorder copies that same canvas into the file, so what you saw is what you saved.
// Every piece of cloth is printed once, before the film begins. While it plays, prints are only moved.
import { WORLDS } from '../../world/info.js';
import { quality } from '../../core/quality.js';
import { calm, num, ord, time } from '../../ui/dom.js';
import { CLOTH, HOUSE, clothBitmap, clothFeel, clothOf, drawPindo, inks } from '../../ui/kanga.js';
import { carSvg } from '../../ui/prints/cars.js';
import { logoSvg } from '../../ui/logo.js';
import { clamp, sat } from '../../core/math.js';
import { seconds } from './cut.js';

const INK = HOUSE.ink,
  CHALK = HOUSE.paper;
const IN = 0.5,
  OUT = 0.26; // seconds for a print to come and to go
const COVER = 0.23; // and for the cloth to cover the picture
const BARE = 0.3; // and to leave it again
const LAG = 0.07; // the bands of a cloth do not all set off at once

/** Comes in fast, runs a hair too far, settles. */
const arrive = k => (k >= 1 ? 1 : 1 - (1 - k) ** 3 + Math.sin(k * Math.PI) * 0.012 * k);
const depart = k => k ** 2.4;

const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};
/** A picture from svg markup, w pixels wide. */
async function picture(markup, w) {
  const [, , bw, bh] = markup
      .match(/viewBox="([^"]+)"/)[1]
      .split(/\s+/)
      .map(Number),
    h = (w * bh) / bw,
    image = new Image();
  image.src = 'data:image/svg+xml,' + encodeURIComponent(markup.replace('<svg ', `<svg width="${Math.round(w)}" height="${Math.round(h)}" `));
  await image.decode();
  const c = canvas(w, h);
  c.getContext('2d').drawImage(image, 0, 0, c.width, c.height);
  return c;
}
/** The outline of a strip of cloth cut with pinking shears at one end or both. */
function pinked(x, w, h, tooth, left, right) {
  const n = Math.max(3, Math.round(h / tooth / 1.7)) * 2,
    y = i => (h * i) / n;
  x.beginPath();
  x.moveTo(left ? tooth : 0, 0);
  x.lineTo(w - (right ? tooth : 0), 0);
  if (right) for (let i = 1; i <= n; i++) x.lineTo(i % 2 ? w : w - tooth, y(i));
  else x.lineTo(w, h);
  x.lineTo(left ? tooth : 0, h);
  if (left) for (let i = n - 1; i >= 0; i--) x.lineTo(i % 2 ? 0 : tooth, y(i));
  x.closePath();
}

export class Titles {
  constructor(film) {
    this.film = film;
    this.id = clothOf(film.cfg.world);
    this.el = document.createElement('canvas');
    this.el.className = 'fm-titles';
    this.el.setAttribute('aria-hidden', 'true');
    this.x = this.el.getContext('2d');
    this.shown = []; // prints on their way in, there, or on their way out
    this.fly = null; // the cloth in flight
    this.opening = 9; // seconds since the curtain went up: the recorder paints that one itself
    this.t = 0;
  }

  // ── printing ───────────────────────────────────────────────────────────────
  /** Print everything this film needs, for the window as it is now. */
  async prepare() {
    await document.fonts.ready;
    this.layout();
    const { cut } = this.film,
      { u } = this;
    this.logo ||= await picture(logoSvg('full'), 15 * u);
    this.car ||= await this.carPrint();
    this.title = this.titleCard();
    this.end = this.endCard();
    this.names = new Map(cut.scenes.filter(s => s.moment.words).map(s => [s, this.strap(s)]));
    this.flag = calm() ? null : this.flagged();
  }
  layout() {
    const css = getComputedStyle(document.documentElement),
      px = Math.min(devicePixelRatio || 1, quality.tier === 'low' ? 1 : 2, 2000 / Math.max(innerWidth, innerHeight) + 0.4);
    this.px = px;
    this.w = this.el.width = Math.round(innerWidth * px);
    this.h = this.el.height = Math.round(innerHeight * px);
    this.u = parseFloat(css.fontSize) * px; // one rem, the unit of everything on screen
    const edge = side => (parseFloat(css.getPropertyValue('--s' + side)) || 0) * px;
    this.edge = { l: edge('l'), r: edge('r'), t: edge('t'), b: edge('b') };
    this.tall = this.h > this.w;
    this.stale = true;
  }
  /** The window has changed in the middle of the film. */
  resize() {
    if (!this.title) return;
    this.layout();
    this.logo = this.car = null;
    this.prepare().then(() => {
      // what is showing stays, and a cloth in flight flies on, for the film waits for it: only the prints are new
      const prints = { title: this.title, car: this.car, end: this.end, name: this.names?.get(this.scene) };
      for (const p of this.shown) p.art = prints[p.name] || p.art;
      this.last = null;
    });
  }

  font(kind, size) {
    const s = Math.round(size * this.u);
    if (kind === 'title' && this.id === 'jiji') return `400 ${Math.round(s * 0.8)}px "Danfo", "Tac One"`; // the lettering of the buses, for headlines only
    if (kind === 'title' || kind === 'display') return `400 ${s}px "Tac One"`;
    if (kind === 'number') return `italic 800 ${s}px "Barlow Condensed"`;
    return `600 ${s}px "Barlow Semi Condensed"`;
  }
  /** Set a line of text; returns how wide it is. fit: the most it may be. */
  set(x, words, at, y, kind, size, colour, { fit = 1e9, align = 'left' } = {}) {
    x.font = this.font(kind, size);
    let w = x.measureText(words).width;
    if (w > fit) {
      size *= fit / w;
      x.font = this.font(kind, size);
      w = x.measureText(words).width;
    }
    x.textAlign = align;
    x.textBaseline = 'alphabetic';
    x.fillStyle = colour;
    x.fillText(words, at, y);
    return w;
  }
  /** Break a title into two lines where it balances best. */
  halves(x, words) {
    const all = words.split(' ');
    if (all.length < 2) return [words];
    let best = null,
      top = 1e9;
    for (let i = 1; i < all.length; i++) {
      const two = [all.slice(0, i).join(' '), all.slice(i).join(' ')],
        w = Math.max(...two.map(t => x.measureText(t).width));
      if (w < top) {
        top = w;
        best = two;
      }
    }
    return best;
  }

  /** A length of cloth with the world's hem along the top and the bottom. */
  length(w, h, hem, ends) {
    const c = canvas(w, h),
      x = c.getContext('2d'),
      { cloth } = CLOTH[this.id];
    x.save();
    pinked(x, c.width, c.height, this.u * 0.62, ends.left, ends.right);
    x.clip();
    x.fillStyle = cloth;
    x.fillRect(0, 0, c.width, c.height);
    x.translate(-hem * 2, 0); // the hem of a longer cloth, whose ends are out of sight
    drawPindo(x, c.width + hem * 4, c.height, this.id, hem);
    x.translate(hem * 2, 0);
    clothFeel(x, c.width, c.height, this.px, false);
    x.restore();
    return c;
  }
  /** The car itself, as it is printed everywhere in the game, with its number. */
  async carPrint() {
    const star = this.film.report.cars[this.film.report.players[0]],
      sim = this.film.replay.actors[star.index],
      { u } = this;
    let markup = carSvg(sim.carId, sim.paint, sim.paint2, { number: sim.number, edge: CHALK });
    // pictures cannot use the page's fonts: take the number out of the print and set it by hand
    const [tag, x, y, size, figure] = markup.match(/<text x='([^']+)' y='([^']+)'.*?font-size='([^']+)'.*?>(.*?)<\/text>/) || [];
    if (tag) markup = markup.replace(tag, '');
    const w = u * 13,
      c = await picture(markup, w),
      k = w / 236,
      g = c.getContext('2d');
    if (tag) {
      g.font = `700 ${size * k}px "Barlow Condensed"`;
      g.textAlign = 'center';
      g.fillStyle = INK;
      g.fillText(figure, (+x + 118) * k, (+y + 112) * k);
    }
    c.ground = 112 * k; // where the wheels stand
    return c;
  }

  titleCard() {
    const { u, w, tall, edge, id } = this,
      { about, cfg, report } = this.film,
      place = WORLDS[cfg.world],
      colours = CLOTH[id],
      hem = 1.55 * u;
    const left = edge.l + 3.2 * u,
      right = w - edge.r - 3.2 * u,
      probe = canvas(1, 1).getContext('2d'),
      who = report.cars[report.players[0]];
    const room = tall ? right - left : (right - left) * 0.72,
      size = tall ? 5 : 6.2;
    probe.font = this.font('title', size);
    const lines = probe.measureText(about.title).width > room * 1.12 ? this.halves(probe, about.title) : [about.title];
    const body = (tall ? 5.7 : 3.5) + lines.length * size * 0.9,
      c = this.length(w + u, hem * 2 + body * u, hem, { right: true }),
      x = c.getContext('2d');
    let y = hem + 1 * u;
    lines.forEach(line => {
      y += size * 0.82 * u;
      this.set(x, line, left, y, 'title', size, colours.on, { fit: room });
      y += 0.1 * u;
    });
    y += 1.85 * u;
    this.set(x, `${place.name}, ${place.meaning.toLowerCase()}`, left, y, 'text', 1.7, colours.soft);
    const driver =
      report.players.length > 1 ? report.players.map(p => report.cars[p].name).join(' and ') : `${who.name} in ${this.carName(who.carId)}`;
    if (tall) this.set(x, driver, left, y + 2.1 * u, 'text', 1.7, colours.soft, { fit: room * 0.72 });
    else this.set(x, driver, right, y, 'text', 1.7, colours.soft, { align: 'right' });
    const high = /\d/.test(place.alt);
    if (tall) this.set(x, place.alt, right, y + 2.1 * u, 'number', high ? 2.8 : 1.8, colours.accent, { align: 'right' });
    else this.set(x, place.alt, right, y - 2.3 * u, 'number', high ? 5.4 : 2.9, colours.accent, { align: 'right' });
    return Object.assign(c, { atY: this.h - edge.b - c.height - (tall ? 6 : 2.4) * u, atX: 0 });
  }
  carName(id) {
    return this.film.app.ui.carName?.(id) || id[0].toUpperCase() + id.slice(1);
  }

  /** The name of a moment, on a short strip of cloth. */
  strap(scene) {
    const { u, id, edge, tall } = this,
      { words } = scene.moment,
      { report } = this.film;
    const colours = CLOTH[id],
      probe = canvas(1, 1).getContext('2d'),
      size = 3.25,
      hem = 1.15 * u,
      pad = edge.l + 2.6 * u;
    probe.font = this.font('display', size);
    const long = probe.measureText(words).width;
    const most = this.w - edge.l - edge.r - 4 * u,
      fit = Math.min(1, most / (long + 6.4 * u));
    const wide = Math.min(most, long * fit + pad + 3.2 * u),
      high = 5.5 * u,
      cloth = this.length(wide, high, hem, { right: true });
    // above it, on a tab of its own: whose moment it is, and on which lap
    const lap = scene.lap && report.laps > 1 && report.laps < 50 ? `Lap ${scene.lap}` : null;
    const star = report.players.length > 1 ? report.cars[scene.moment.star].name : null;
    const note = [star, lap].filter(Boolean).join(', ');
    const tab = note ? 2.1 * u : 0,
      c = canvas(wide, tab + high - hem),
      x = c.getContext('2d');
    // only the lower hem: the upper one is cut away
    x.drawImage(cloth, 0, tab - hem);
    x.clearRect(0, 0, c.width, tab);
    this.set(x, words, pad, tab + 2.72 * u, 'display', size * fit, colours.on);
    if (note) {
      x.font = this.font('text', 1.36);
      const w = x.measureText(note).width + pad + 1.6 * u;
      x.fillStyle = colours.accent;
      x.fillRect(0, 0, w, tab + 1);
      this.set(x, note, pad, 1.52 * u, 'text', 1.36, colours.onAccent);
    }
    return Object.assign(c, { atX: 0, atY: this.h - edge.b - c.height - (tall ? 7 : 2.6) * u });
  }

  /** What counts at the end of this kind of race: [figure, what it is]. */
  outcome() {
    const { report, about } = this.film,
      end = report.results.find(r => r.car === this.film.choice.finish.star) || report.results.find(r => r.you) || {};
    const last = this.film.choice.finish,
      place = last.kind === 'finish' && !this.film.choice.lap && report.cars.length > 1 ? end.place : null;
    if (report.kind === 'trial') return { figure: time(this.film.choice.lap?.time), label: 'Best lap' };
    if (about.score != null) return { figure: num(about.score), label: 'Points' };
    if (last.kind === 'end' || !end.time) return { said: last.words || 'Not yet', place: null };
    return {
      figure: time(end.time),
      place,
      of: report.results.length,
      label: report.players.length > 1 ? `${end.name} in ${this.carName(report.cars[end.car].carId)}` : null,
    };
  }
  endCard() {
    const { u, w, tall, edge, id } = this,
      { about, cfg } = this.film;
    const colours = CLOTH[id],
      hem = 1.55 * u,
      o = this.outcome();
    const margin = (tall ? 2.2 : 3.2) * u,
      left = edge.l + margin,
      right = w - edge.r - margin;
    const logo = { w: (tall ? 6.2 : 12.6) * u };
    logo.h = (logo.w * this.logo.height) / this.logo.width;
    // which race it was, and for some races a second line: whose car, or what the figure is
    const lines = [`${about.title}, ${WORLDS[cfg.world].name}`, o.label].filter(Boolean);
    const two = lines.length > 1 && !tall; // a wide card with two lines of text is a little higher
    // a tall screen has two rows: plate and time, then the race and the name of the game
    const second = (o.place ? 7 : 4.8) * u;
    const body = tall ? 1.3 * u + second + logo.h + 0.6 * u : (two ? 9.7 : 8.4) * u;
    const c = this.length(w + u, hem * 2 + body, hem, { right: true }),
      x = c.getContext('2d');
    const top = hem + (tall ? 1.3 : two ? 1.75 : 1.15) * u;

    // the plate, and beside it what the clock said
    let at = left;
    if (o.place) at += this.plate(x, left, top, o.place, o.of) + (tall ? 1.5 : 2.2) * u;
    const beside = (tall ? right : right - logo.w - 2 * u) - at;
    const line = top + (tall && o.place ? 4.3 : two ? 2.7 : 3.5) * u;
    if (o.said) this.set(x, o.said, at, line, 'display', 3.6, colours.on, { fit: beside });
    else this.set(x, o.figure, at, line, 'number', 4.6, colours.on, { fit: beside });

    // under the time, or on a tall screen under the plate, where the logo leaves room
    const from = tall ? left : at,
      down = tall ? top + second + 1.9 * u : top + (two ? 4.75 : 5.8) * u;
    const room = tall ? right - logo.w - u - left : beside;
    lines.forEach((words, i) => this.set(x, words, from, down + i * (two ? 1.85 : 1.9) * u, 'text', 1.7, colours.soft, { fit: room }));

    x.imageSmoothingQuality = 'high';
    x.drawImage(this.logo, right - logo.w, tall ? top + second : hem + (body - logo.h) / 2, logo.w, logo.h);
    return Object.assign(c, { atX: 0, atY: this.h - edge.b - c.height - (tall ? 6 : 2.4) * u });
  }
  /** A rally plate with a place on it; returns its width. */
  plate(x, left, top, place, of) {
    const { u } = this,
      w = 8.2 * u,
      h = 6.2 * u,
      line = 0.22 * u,
      r = 0.5 * u,
      number = String(place),
      th = ord(place).replace(/\d+/, '');
    x.save();
    x.translate(left + w / 2, top + h / 2);
    x.rotate(-0.035);
    x.translate(-w / 2, -h / 2);
    x.beginPath();
    x.roundRect(0, 0, w, h, r);
    x.fillStyle = INK;
    x.fill();
    x.beginPath();
    x.roundRect(line, line, w - line * 2, h - line * 2, r * 0.7);
    x.fillStyle = place === 1 ? HOUSE.b : CHALK;
    x.fill();
    x.fillStyle = INK;
    for (const bolt of [line + 0.42 * u, w - line - 0.42 * u]) {
      x.beginPath();
      x.arc(bolt, h / 2, 0.2 * u, 0, 7);
      x.fill();
    }
    x.font = this.font('display', 6.2);
    const nw = x.measureText(number).width;
    x.font = this.font('display', 2.3);
    const tw = x.measureText(th).width,
      at = (w - nw - tw - 0.15 * u) / 2;
    this.set(x, number, at, h - 1.8 * u, 'display', 6.2, INK);
    this.set(x, th, at + nw + 0.15 * u, h - 3.92 * u, 'display', 2.3, INK);
    this.set(x, `of ${of}`, w / 2, h - 0.56 * u, 'text', 1.3, INK, { align: 'center' });
    x.restore();
    return w;
  }

  /** The whole cloth of this world, cut into bands with pinked ends, as in ui/wipe.js. */
  flagged() {
    const { w, h, px, tall, u } = this,
      n = tall ? 26 : 20,
      band = h / n,
      tooth = band * 0.62,
      art = clothBitmap(this.id, w, h, { px, lane: 3.1 * u }),
      c = canvas(w + tooth * 2, h),
      x = c.getContext('2d'),
      K = inks(this.id);
    x.drawImage(art, tooth, 0);
    for (let i = 0; i < n; i++) {
      const y = i * band,
        m = y + band / 2;
      for (const [edge, tip, near] of [
        [tooth + 1, 0, tooth * 0.42],
        [w + tooth - 1, w + tooth * 2, w + tooth * 1.58],
      ]) {
        for (const [colour, point, slim] of [
          [K.ink, tip, 0],
          [K.b, near, band * 0.2],
        ]) {
          x.fillStyle = colour;
          x.beginPath();
          x.moveTo(edge, y + slim);
          x.lineTo(point, m);
          x.lineTo(edge, y + band - slim);
          x.fill();
        }
      }
    }
    return Object.assign(c, {
      n,
      band,
      tooth,
      lag: Array.from({ length: n }, (_, i) => LAG * (0.5 + 0.34 * Math.sin(i * 0.42 + 1) + 0.16 * Math.sin(i * 1.13 + 2))),
    });
  }

  // ── the running order ──────────────────────────────────────────────────────
  start() {
    this.opening = 0;
    this.t = 0;
  }
  /** The film has come to the next picture. */
  cue(item) {
    this.scene = item.scene;
    if (item.kind === 'title') {
      this.show('title', this.title, { after: 0.42, until: item.shot.seconds - 0.1 });
      this.show('car', this.car, { after: 0.7, until: item.shot.seconds - 0.15 });
    }
    if (item.first) {
      this.shown = [];
      // a moment has its name when it happens, not before
      const { scene } = item,
        name = this.names.get(scene),
        long = scene.shots.reduce((t, s) => t + s.seconds, 0),
        after = clamp(seconds(scene.slow, scene.shots[0].a, scene.moment.t), 0.4, long - 1.4);
      if (name) this.show('name', name, { after, until: Math.min(after + 2.8, long - 0.3) });
    }
    if (item.kind === 'card') {
      this.shown = this.shown.filter(p => p.name === 'name');
      for (const p of this.shown) p.until = Math.min(p.until, p.t + 0.05);
      this.show('end', this.end, { after: 0.3 });
    }
  }
  show(name, art, { after = 0, until = 1e9 }) {
    if (art) this.shown.push({ name, art, t: -after, until: until - after });
  }
  /** The cloth flies in. It covers everything after COVER seconds, and leaves when it is told to. */
  wipe() {
    this.fly = { t: 0, bare: null };
    this.film.app.audio?.play('wipe', { gain: 0.55 });
  }
  get covered() {
    return !!this.fly && this.fly.t >= COVER + LAG;
  }
  unwipe() {
    if (this.fly) this.fly.bare = 0;
  }

  /** Called for every picture. */
  frame(replay, dt) {
    this.t += dt;
    this.opening += dt;
    if (this.fly) {
      this.fly.t += dt;
      if (this.fly.bare !== null) this.fly.bare += dt;
      if (this.fly.bare > BARE + LAG) this.fly = null;
    }
    for (const p of this.shown) p.t += dt;
    this.shown = this.shown.filter(p => p.t < p.until + OUT);
    this.paint();
  }
  /** Where a print is now, or null while it is out of sight. */
  place(p) {
    const { art, t, until, name } = p,
      W = this.w;
    if (t <= 0) return null;
    const k = calm() ? 1 : arrive(sat(t / IN)),
      away = t > until ? depart(sat((t - until) / OUT)) : 0;
    if (name === 'car') {
      // it drives in along the hem, dawdles, and is off before the cloth is gone
      const stop = W * (this.tall ? 0.3 : 0.56) - art.width / 2,
        roll = Math.max(0, t) * 0.5 * this.u;
      const x = calm() ? stop : -art.width + (stop + art.width) * (1 - (1 - sat(t / 1.15)) ** 3) + roll + away * W;
      return [x, this.title.atY + 0.28 * this.u - art.ground];
    }
    if (name === 'title') return [(k - 1) * art.width + away * W * 1.05, art.atY];
    return [art.atX + (k - 1) * art.width - away * art.width, art.atY];
  }
  paint() {
    const { x, el, fly } = this,
      spots = this.shown.map(p => this.place(p)),
      sign = spots.map(s => (s ? s.map(Math.round).join() : '')).join('/') + (fly ? fly.t : '');
    if (sign === this.last && !this.stale) return;
    this.last = sign;
    this.stale = false;
    x.clearRect(0, 0, el.width, el.height);
    this.shown.forEach((p, i) => {
      if (!spots[i]) return;
      if (calm()) x.globalAlpha = sat(p.t / 0.2) * (1 - sat((p.t - p.until) / 0.2));
      x.drawImage(p.art, Math.round(spots[i][0]), Math.round(spots[i][1]));
      x.globalAlpha = 1;
    });
    if (fly) this.bands(x, fly.t / COVER, fly.bare === null ? 0 : fly.bare / BARE, 1);
  }
  /** The bands of the cloth: `on` from 0 to 1 they come in from the right, `off` they are gone to the left. */
  bands(x, on, off, scale) {
    const { flag, w } = this;
    if (!flag) return;
    const far = w + flag.tooth * 2 + 4;
    for (let i = 0; i < flag.n; i++) {
      const late = flag.lag[i],
        a = sat((on * COVER - late) / COVER),
        b = sat((off * BARE - late) / BARE),
        at = (1 - (1 - (1 - a) ** 2.2)) * far - b ** 1.9 * far;
      if (at >= far || at <= -far) continue;
      const y = Math.floor(i * flag.band),
        high = Math.ceil(flag.band) + 1;
      x.drawImage(flag, 0, y, flag.width, high, (at - flag.tooth) * scale, y * scale, flag.width * scale, high * scale);
    }
  }
  /** For the file: the same prints, and the curtain that on screen belongs to the interface. */
  copy(x, left, top, w, h) {
    if (this.shown.length || this.fly) x.drawImage(this.el, left, top, w, h);
    if (this.opening < BARE + LAG + 0.3 && this.flag) {
      x.save();
      x.translate(left, top);
      this.bands(x, 9, Math.max(0, this.opening - 0.2) / BARE, w / this.w);
      x.restore();
    }
  }

  /** The film is over: the end card makes room for the buttons. */
  close() {
    for (const p of this.shown) p.until = Math.min(p.until, Math.max(p.t, 0));
  }
  clear() {
    this.shown = [];
    this.fly = null;
    this.last = null;
    this.x.clearRect(0, 0, this.el.width, this.el.height);
  }
  dispose() {
    this.clear();
    for (const c of [this.el, this.title, this.end, this.flag, this.logo, this.car, ...(this.names?.values() || [])]) if (c) c.width = c.height = 1;
    this.names = this.title = this.end = this.flag = this.logo = this.car = null;
    this.el.remove();
  }
}
