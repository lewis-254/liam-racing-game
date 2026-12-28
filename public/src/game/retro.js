// The first Turbo Dash, redrawn from its own code: same canvas, same lanes, same red car. The prologue plays it for a few seconds and then breaks it.
export const W = 420,
  H = 640,
  LANES = [84, 168, 252, 336],
  CAR_H = 88;
const ENEMY = ['#1565C0', '#2E7D32', '#F57F17', '#6A1B9A', '#00695C', '#37474F', '#c62828'],
  SHAPES = ['sedan', 'sedan', 'truck', 'sport'];
const dim = (hex, f = 0.5) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${Math.round((n >> 16) * f)},${Math.round(((n >> 8) & 255) * f)},${Math.round((n & 255) * f)})`;
};
const less = hex => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${Math.max(0, (n >> 16) - 50)},${Math.max(0, ((n >> 8) & 255) - 50)},${Math.max(0, (n & 255) - 50)})`;
};
export class Retro {
  constructor(canvas, { color = '#e30000', best = 0 } = {}) {
    this.cv = canvas;
    this.c = canvas.getContext('2d');
    this.color = color;
    this.best = best;
    this.t = 0;
    this.f = 0;
    this.acc = 0;
    this.score = 0;
    this.off = 0;
    this.player = { x: LANES[1], y: H + 70, lane: 1, inv: 0, flash: 0 };
    this.cars = [];
    this.coins = [];
    this.bits = [];
    this.text = [];
    this.egg = null;
    this.caught = null;
    this.speed = 5.9;
    this.spawn = 60;
    this.coinIn = 90;
    this.shake = 0;
    this.onSound = null;
    this.hint = null;
    this.tell = 0;
    this.moved = this.moves = 0;
    this.stars = Array.from({ length: 60 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.5 + 0.3,
      v: Math.random() * 0.4 + 0.15,
    }));
  }
  move(d) {
    this.moved = d;
    this.moves++;
    const p = this.player,
      l = p.lane + d;
    if (l < 0 || l > 3 || this.caught) return;
    p.lane = l;
  }
  /** time runs in the original's 60 frames a second whatever the screen does */
  update(dt) {
    this.acc = Math.min(this.acc + dt * 60, 4);
    while (this.acc >= 1) {
      this.acc--;
      if (!this.caught) this.step();
    }
  }
  step() {
    this.f++;
    const p = this.player,
      s = this.speed;
    p.y += (H - 118 - p.y) * 0.07;
    p.x += (LANES[p.lane] - p.x) * 0.34;
    this.off = (this.off + s * 1.4) % 66;
    for (const q of this.stars) {
      q.y += q.v;
      if (q.y > H) q.y = 0;
    }
    if (p.inv > 0) p.inv--;
    if (p.flash > 0) p.flash--;
    if (this.shake > 0) this.shake--;
    this.tell = Math.max(0, Math.min(1, this.tell + (this.caught || this.egg || (this.moved && this.f > 150) ? -0.06 : 0.06))); // how to move: until it has been done, and for two and a half seconds at the least
    if (--this.spawn <= 0 && !this.egg) {
      const lane = Math.floor(Math.random() * 4),
        wait = !this.moved && lane === p.lane;
      if (!wait && !this.cars.some(e => e.lane === lane && e.y < 140))
        this.cars.push({
          lane,
          x: LANES[lane],
          y: -80,
          color: ENEMY[Math.floor(Math.random() * 7)],
          shape: SHAPES[Math.floor(Math.random() * 4)],
          v: s * 0.55 + Math.random(),
        });
      this.spawn = 40 + Math.random() * 26;
    } // nobody is run over before they have found the arrows
    for (const e of this.cars) {
      e.y += e.v + s * 0.35;
      if (!e.passed && e.y > p.y + CAR_H) {
        e.passed = true;
        this.score += 10;
      }
      if (p.inv <= 0 && Math.abs(e.x - p.x) < 34 && Math.abs(e.y - p.y) < 74) {
        p.inv = 110;
        p.flash = 24;
        this.shake = 20;
        e.y = H + 300;
        this.boom(p.x, p.y - 40);
        this.text.push({ x: p.x, y: p.y - 70, t: 'CRASH!', s: 20, c: '#ff4400', l: 1 });
        this.onSound?.('crash');
      } else if (!e.near && !e.passed && Math.abs(e.x - p.x) < 92 && Math.abs(e.x - p.x) > 40 && Math.abs(e.y - p.y) < 50) {
        e.near = true;
        this.score += 20;
        this.text.push({ x: p.x, y: p.y - 52, t: 'CLOSE CALL!', s: 15, c: '#ffaa00', l: 1 });
        this.onSound?.('near');
      }
    }
    this.cars = this.cars.filter(e => e.y < H + 120);
    if (--this.coinIn <= 0 && this.coins.length < 4 && !this.egg) {
      this.coins.push({ x: LANES[Math.floor(Math.random() * 4)], y: -30 });
      this.coinIn = 80 + Math.random() * 60;
    }
    for (const q of this.coins) {
      q.y += s * 0.9;
      if (Math.abs(q.x - p.x) < 24 && Math.abs(q.y - p.y) < 40) {
        q.got = true;
        this.score += 15;
        this.text.push({ x: q.x, y: q.y - 24, t: '+15', s: 14, c: '#ffd700', l: 1 });
        this.onSound?.('coin');
      }
    }
    this.coins = this.coins.filter(q => !q.got && q.y < H + 40);
    if (this.egg) {
      const e = this.egg;
      e.y += s * 0.62;
      if (e.home) e.x += (p.x - e.x) * 0.05;
      if (Math.abs(e.x - p.x) < 32 && Math.abs(e.y - p.y) < 46) {
        this.caught = { x: e.x, y: e.y };
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * 6.283,
            v = 2 + Math.random() * 4;
          this.bits.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * v,
            vy: Math.sin(a) * v,
            l: 1,
            r: 3 + Math.random() * 4,
            c: i & 1 ? '#fff9a0' : '#ffd700',
            g: 0.05,
          });
        }
      } else if (e.y > H + 40) this.dropEgg(true);
    }
    if (Math.random() < 0.55)
      this.bits.push({
        x: p.x + (Math.random() - 0.5) * 8,
        y: p.y + CAR_H / 2,
        vx: (Math.random() - 0.5) * 1.4,
        vy: 1.4 + Math.random() * 1.8,
        l: 1,
        r: 2 + Math.random() * 3,
        c: Math.random() < 0.5 ? '#ff6600' : '#999',
        g: 0,
        k: 0.045,
      });
    this.settle();
  }
  settle() {
    for (const b of this.bits) {
      b.x += b.vx;
      b.y += b.vy;
      b.vy += b.g;
      b.l -= b.k || 0.025;
    }
    this.bits = this.bits.filter(b => b.l > 0);
    for (const t of this.text) {
      t.y -= 0.9;
      t.l -= 0.018;
    }
    this.text = this.text.filter(t => t.l > 0);
  }
  boom(x, y) {
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 6.283,
        v = 2 + Math.random() * 6;
      this.bits.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        l: 1,
        r: 4 + Math.random() * 6,
        c: Math.random() < 0.5 ? '#ff4400' : '#ffcc00',
        g: 0.25,
      });
    }
  }
  /** the golden egg comes down the road, as it always did: one lane over, or straight at somebody who has not moved yet. The second one will not be missed. */
  dropEgg(home = false) {
    this.egg = { x: home || !this.moved ? LANES[this.player.lane] : LANES[this.player.lane === 0 ? 1 : this.player.lane - 1], y: -50, home };
    for (const e of this.cars) if (e.y < 60) e.y = H + 200;
  }
  rr(x, y, w, h, r) {
    this.c.beginPath();
    this.c.roundRect(x, y, w, h, r);
  }
  draw({ hidePlayer = false } = {}) {
    const c = this.c,
      p = this.player,
      k = this.cv.width / W;
    c.setTransform(k, 0, 0, k, 0, 0);
    if (this.shake > 0) c.translate((Math.random() - 0.5) * Math.min(this.shake, 7) * 2, (Math.random() - 0.5) * 6);
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#03001a');
    sky.addColorStop(1, '#07002a');
    c.fillStyle = sky;
    c.fillRect(-10, -10, W + 20, H + 20);
    c.globalAlpha = 0.7;
    c.fillStyle = '#fff';
    for (const s of this.stars) {
      c.beginPath();
      c.arc(s.x, s.y, s.r, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    const road = c.createLinearGradient(0, 0, W, 0);
    road.addColorStop(0, '#111');
    road.addColorStop(0.5, '#1c1c1c');
    road.addColorStop(1, '#111');
    c.fillStyle = road;
    c.fillRect(42, -10, W - 84, H + 20);
    c.fillStyle = '#e30000';
    c.fillRect(42, -10, 6, H + 20);
    c.fillRect(W - 48, -10, 6, H + 20);
    c.setLineDash([38, 28]);
    c.lineDashOffset = -this.off;
    c.strokeStyle = '#ffffff28';
    c.lineWidth = 3;
    for (const x of [126, 210, 294]) {
      c.beginPath();
      c.moveTo(x, -66);
      c.lineTo(x, H + 66);
      c.stroke();
    }
    c.setLineDash([]);
    for (const b of this.bits) {
      c.globalAlpha = Math.max(0, b.l);
      c.fillStyle = b.c;
      c.beginPath();
      c.arc(b.x, b.y, Math.max(0.1, b.r * b.l), 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    for (const e of this.cars) this.enemy(e);
    for (const q of this.coins) this.coin(q.x, q.y);
    if (this.egg && !this.caught) this.drawEgg(this.egg.x, this.egg.y);
    if (!hidePlayer) {
      c.globalAlpha = p.inv > 0 && Math.floor(this.f / 5) % 2 ? 0.35 : 1;
      this.ferrari(p.x, p.y, p.flash > 0);
      c.globalAlpha = 1;
    }
    if (this.caught) this.drawEgg(this.caught.x, this.caught.y);
    for (const t of this.text) {
      c.globalAlpha = t.l;
      c.fillStyle = t.c;
      c.font = `bold ${t.s}px "Arial Black",Arial`;
      c.textAlign = 'center';
      c.fillText(t.t, t.x, t.y);
    }
    if (this.hint && this.tell > 0) this.say(this.hint, 262);
    c.globalAlpha = 1;
    c.textAlign = 'left';
    c.fillStyle = '#fff';
    c.font = 'bold 13px "Arial Black",Arial';
    c.fillText(`Score: ${this.score}`, 8, 22);
    c.fillStyle = '#ffd21a';
    c.font = 'bold 10px "Arial Black",Arial';
    c.fillText(`Best: ${Math.max(this.best, this.score)}`, 8, 39);
    c.fillStyle = '#fff';
    c.font = 'bold 13px "Arial Black",Arial';
    c.textAlign = 'right';
    c.fillText('Lvl 1', W - 8, 22);
    c.textAlign = 'center';
    c.fillStyle = '#e30000';
    for (let i = 0; i < 3; i++) this.heart(W / 2 - 18 + i * 18, 17);
  }
  /** two or three words across the road, in the old game's own letters */
  say(lines, y) {
    const c = this.c;
    c.globalAlpha = this.tell * (0.86 + 0.14 * Math.sin(this.f / 9));
    c.textAlign = 'center';
    const font = n => {
      c.font = `bold ${n}px "Arial Black",Arial`;
    };
    font(40);
    const n = Math.min(40, Math.floor((40 * 296) / Math.max(...lines.map(t => c.measureText(t)?.width || 290))));
    font(n);
    c.lineJoin = 'round';
    c.lineWidth = 8;
    c.strokeStyle = '#111';
    c.fillStyle = '#fff';
    lines.forEach((t, i) => {
      c.strokeText(t, W / 2, y + i * n * 1.25);
      c.fillText(t, W / 2, y + i * n * 1.25);
    });
  }
  heart(x, y) {
    const c = this.c;
    c.beginPath();
    c.moveTo(x, y + 5);
    c.bezierCurveTo(x - 9, y - 1, x - 5, y - 8, x, y - 3);
    c.bezierCurveTo(x + 5, y - 8, x + 9, y - 1, x, y + 5);
    c.fill();
  }
  ferrari(x, y, flash) {
    const c = this.c,
      col = this.color,
      dark = dim(col),
      top = y - CAR_H / 2;
    c.globalAlpha *= 0.22;
    c.fillStyle = '#000';
    c.beginPath();
    c.ellipse(x, y + CAR_H / 2 - 4, 22, 7, 0, 0, 7);
    c.fill();
    c.globalAlpha = Math.min(1, c.globalAlpha / 0.22);
    const g = c.createLinearGradient(x - 22, 0, x + 22, 0),
      b = flash ? '#ff8888' : col;
    g.addColorStop(0, dark);
    g.addColorStop(0.3, b);
    g.addColorStop(0.7, b);
    g.addColorStop(1, dark);
    c.fillStyle = g;
    this.rr(x - 22, top, 44, CAR_H, 10);
    c.fill();
    c.fillStyle = dim(col, 0.45);
    c.fillRect(x - 24, top + 6, 48, 7);
    c.fillStyle = '#1a3a5c';
    this.rr(x - 13, top + 18, 26, 30, 5);
    c.fill();
    c.strokeStyle = '#5599cc';
    c.lineWidth = 1.5;
    c.stroke();
    this.horse(x, top + 58);
    for (const [wx, wy] of [
      [x - 24, top + 12],
      [x + 12, top + 12],
      [x - 24, y + CAR_H / 2 - 28],
      [x + 12, y + CAR_H / 2 - 28],
    ]) {
      c.fillStyle = '#0d0d0d';
      c.beginPath();
      c.ellipse(wx + 6, wy + 7, 7, 9, 0, 0, 7);
      c.fill();
      c.strokeStyle = '#555';
      c.lineWidth = 1.5;
      c.stroke();
      c.strokeStyle = '#aaa';
      c.lineWidth = 1;
      c.beginPath();
      c.ellipse(wx + 6, wy + 7, 3, 4, 0, 0, 7);
      c.stroke();
    }
  }
  horse(x, y) {
    const c = this.c;
    c.fillStyle = '#ffcc00';
    c.beginPath();
    for (const [i, q] of [
      [-6, 3],
      [-4, -2],
      [1, -2],
      [3, -7],
      [6, -8],
      [7, -5],
      [5, -4],
      [5, 0],
      [6, 5],
      [4, 5],
      [3, 1],
      [-2, 1],
      [-3, 5],
      [-5, 5],
      [-5, 1],
    ].entries())
      i ? c.lineTo(x + q[0], y + q[1]) : c.moveTo(x + q[0], y + q[1]);
    c.fill();
  }
  enemy(e) {
    const c = this.c,
      { x, y, color, shape } = e,
      h = shape === 'truck' ? CAR_H * 1.15 : CAR_H,
      w = shape === 'truck' ? 46 : shape === 'sport' ? 36 : 40;
    c.globalAlpha = 0.92;
    const g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, less(color));
    g.addColorStop(0.4, color);
    g.addColorStop(0.6, color);
    g.addColorStop(1, less(color));
    c.fillStyle = g;
    this.rr(x - w / 2, y - h / 2, w, h, 8);
    c.fill();
    c.fillStyle = less(color);
    if (shape === 'truck') c.fillRect(x - w / 2 + 3, y - h / 2 + 8, w - 6, h * 0.3);
    else {
      this.rr(x - 12, y - h / 2 + 18, 24, h * 0.32, 4);
      c.fill();
    }
    c.fillStyle = '#1a3a5c99';
    this.rr(x - 10, y - h / 2 + 22, 20, 16, 3);
    c.fill();
    c.fillStyle = '#0d0d0d';
    for (const [wx, wy] of [
      [x - w / 2 - 2, y - h / 2 + 10],
      [x + w / 2 - 10, y - h / 2 + 10],
      [x - w / 2 - 2, y + h / 2 - 24],
      [x + w / 2 - 10, y + h / 2 - 24],
    ]) {
      c.beginPath();
      c.ellipse(wx + 6, wy + 7, 6, 8, 0, 0, 7);
      c.fill();
      c.strokeStyle = '#444';
      c.lineWidth = 1.2;
      c.stroke();
    }
    c.fillStyle = 'rgba(255,0,0,.5)';
    for (const q of [-12, 12]) {
      c.beginPath();
      c.ellipse(x + q, y + h / 2 - 8, 5, 4, 0, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  drawEgg(x, y) {
    const c = this.c,
      pulse = 0.85 + 0.15 * Math.sin(this.f / 11),
      r = 16 * pulse,
      g = c.createRadialGradient(x, y, 0, x, y, r * 2.8);
    g.addColorStop(0, 'rgba(255,215,0,.55)');
    g.addColorStop(0.5, 'rgba(255,180,0,.2)');
    g.addColorStop(1, 'rgba(255,160,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r * 2.8, 0, 7);
    c.fill();
    c.save();
    c.scale(1, 1.35);
    const e = c.createRadialGradient(x - 4, y / 1.35 - 4, 2, x, y / 1.35, r);
    e.addColorStop(0, '#fff9a0');
    e.addColorStop(0.4, '#ffd700');
    e.addColorStop(0.75, '#e8a000');
    e.addColorStop(1, '#b87800');
    c.fillStyle = e;
    c.beginPath();
    c.arc(x, y / 1.35, r, 0, 7);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.45)';
    c.beginPath();
    c.ellipse(x - 4, y / 1.35 - 5, r * 0.38, r * 0.22, -0.4, 0, 7);
    c.fill();
    c.restore();
  }
  coin(x, y) {
    const c = this.c,
      r = 8 * (0.9 + 0.1 * Math.sin(this.f / 15)),
      g = c.createRadialGradient(x - 2, y - 2, 1, x, y, r);
    g.addColorStop(0, '#fffaaa');
    g.addColorStop(0.5, '#ffd700');
    g.addColorStop(1, '#b8860b');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
    c.fillStyle = '#a06010';
    c.font = 'bold 8px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('$', x, y);
    c.textBaseline = 'alphabetic';
  }
}
