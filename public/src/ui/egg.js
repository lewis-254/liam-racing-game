// The boost meter is the egg itself. Gold rises from the bottom, petals open round it while a drift charges, light breaks out of it when it is
// full, it burns while you boost, frost creeps down it when it goes cold, and during Sunbird it is a small sun that runs out ray by ray. One little canvas, redrawn only when it changes.
import { Print, paint, limb, poly } from './prints/pen.js';
import { eggPath, eggMarks, blade, sunbird } from './prints/emblems.js';
const TAU = Math.PI * 2,
  U = 224,
  CX = 112,
  CY = 114,
  H = 122,
  W = 0.78,
  INK = '#17153B',
  CHALK = '#FFFDF6',
  GOLD = '#FFB21A',
  FLAME = '#FF4A1C',
  DARK = '#2E2A78';
const TIER = [INK, CHALK, GOLD, FLAME],
  EGG = new Path2D(eggPath(H, W)),
  PETAL = new Path2D(blade(27, 0.5)),
  VEIN = new Path2D(
    limb(
      [
        [0, -2],
        [0, -20],
      ],
      [2.2, 0.6],
      { cap: 'flat' },
    ),
  );
const RX = H * W * 0.5 + 14,
  RY = H * 0.5 + 14,
  PETALS = Array.from({ length: 16 }, (_, i) => {
    const pair = i >> 1,
      a = (i % 2 ? 1 : -1) * (Math.PI - ((pair + 0.5) * TAU) / 16);
    return { pair, x: Math.sin(a) * RX, y: -Math.cos(a) * RY, r: Math.atan2(Math.sin(a) / RX, Math.cos(a) / RY) };
  });
const CRACKS = [
  [
    [4, -61],
    [-5, -44],
    [6, -33],
    [-8, -18],
    [2, -8],
    [-6, 6],
  ],
  [
    [-5, -44],
    [-19, -37],
    [-16, -25],
    [-30, -16],
  ],
  [
    [6, -33],
    [20, -28],
    [17, -15],
    [31, -7],
    [26, 5],
  ],
];
const flame = s => {
  const P = [];
  for (let i = 0; i <= 8; i++) {
    const a = -Math.PI * 0.98 + (i / 8) * Math.PI * 0.96 * 2 * 0.5 * 1.02,
      c = Math.cos(a),
      q = Math.sin(a),
      j = Math.sin(i * 2.4 + s * 2.1) * 10,
      tip = i % 2 ? 1 : 0.6;
    P.push([c * (RX - 3) * 1.02, q * (RY - 6)], [c * (RX + 4) + 6 * Math.sin(s + i), q * (RY + 4) - (16 + j) * tip - 8]);
  }
  return new Path2D(poly([[-RX * 0.9, 20], ...P, [RX * 0.9, 20]]));
};
const FLAMES = [0, 1, 2, 3].map(flame);
const FLAKES = [
  [4, -44, 7],
  [-16, -24, 8],
  [18, -20, 7],
  [0, -6, 8],
  [-26, 4, 6],
  [27, 6, 7],
  [-8, 14, 6],
];
const still = new Map();
/** The parts that never change, drawn once per pixel size. */
function parts(px) {
  if (still.has(px)) return still.get(px);
  const mk = fn => {
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(U * px);
    const x = c.getContext('2d');
    fn(x, (print, inks, s = 1, dy = 0) => paint(x, print, inks, [px * s, 0, 0, px * s, CX * px, (CY + dy) * px], 0));
    return c;
  };
  const P = fn => {
    const p = new Print();
    fn(p);
    return p;
  };
  const out = {
    empty: mk((x, d) => {
      d(
        P(p =>
          p
            .ink(CHALK, eggPath(H + 25, W + 0.025))
            .ink(INK, eggPath(H + 17, W + 0.015))
            .ink(DARK, eggPath(H, W)),
        ),
        {},
      );
      d(
        P(p => eggMarks(p, '#524EB4', '#221F5E')),
        {},
        H / 100,
      );
    }),
    gold: mk((x, d) => {
      d(
        P(p => p.ink(GOLD, eggPath(H, W))),
        {},
      );
      d(
        P(p => eggMarks(p)),
        {},
        H / 100,
      );
    }),
    sun: mk((x, d) => {
      x.setTransform(px, 0, 0, px, CX * px, CY * px);
      for (const [r, k] of [
        [57, CHALK],
        [53, INK],
        [46, GOLD],
      ]) {
        x.fillStyle = k;
        x.beginPath();
        x.arc(0, 0, r, 0, TAU);
        x.fill();
      }
      x.setTransform(1, 0, 0, 1, 0, 0);
      d(
        P(p => sunbird(p, { gold: 'r', rose: 'k', dark: 'k', light: 'w' })),
        { r: '#E0221B', k: INK, w: CHALK },
        0.47,
        1,
      );
    }),
  };
  still.set(px, out);
  return out;
}

export class Egg {
  constructor(css, dpr) {
    this.el = document.createElement('canvas');
    this.x = this.el.getContext('2d');
    this.t = 0;
    this.level = -1;
    this.open = 0;
    this.crack = 0;
    this.burst = 0;
    this.burstTier = 0;
    this.slosh = 0;
    this.tier = 0;
    this.size(css, dpr);
  }
  size(css, dpr) {
    this.px = Math.max(0.25, Math.round(((css * dpr) / U) * 100) / 100);
    this.el.width = this.el.height = Math.ceil(U * this.px);
    this.parts = parts(this.px);
    this.level = -1;
  }
  /** A drift was let go: the petals fly. */
  release(tier) {
    this.burst = 1;
    this.burstTier = tier;
  }
  update(o, dt) {
    this.t += dt;
    const w = o.warmth || 0,
      dw = Math.abs(w - this.last) / Math.max(dt, 0.001);
    this.last = w;
    if (this.wasDrift && !o.drifting && this.tier > 0) this.release(this.tier);
    this.wasDrift = o.drifting;
    if (o.drifting) this.tier = o.driftTier;
    const was = this.open;
    this.open += ((o.drifting ? 1 : 0) - this.open) * Math.min(1, dt * (o.drifting ? 16 : 11));
    if (this.open < 0.02 && !o.drifting) this.open = 0;
    const ck = this.crack;
    this.crack = o.full && !o.sunbird ? Math.min(1, this.crack + dt * 3) : 0;
    this.burst = Math.max(0, this.burst - dt * 2.9);
    if (!(dw >= 0)) this.slosh = 0;
    else this.slosh += (Math.min(1, dw * 2.4) - this.slosh) * Math.min(1, dt * 5);
    const busy = o.boosting || o.sunbird > 0 || o.full || this.open || was || this.burst || ck,
      cold = o.cold || 0;
    if (!busy && Math.abs(w - this.level) < 0.004 && Math.abs(cold - (this.frost || 0)) < 0.01) return false;
    this.level = w;
    this.frost = cold;
    this.draw(o, w);
    return true;
  }
  draw(o, w) {
    const x = this.x,
      px = this.px,
      t = this.t,
      step = Math.floor(t * 13);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, this.el.width, this.el.height);
    const base = () => x.setTransform(px, 0, 0, px, CX * px, CY * px);
    base();
    x.lineJoin = 'round';
    if (o.sunbird > 0) {
      const n = 16,
        lit = Math.ceil(n * o.sunbird),
        turn = t * 0.9;
      for (let i = 0; i < n; i++) {
        const a = (i * TAU) / n + turn,
          on = i < lit,
          L = on ? 104 + (i % 2) * -10 + ((step + i) % 3) * 2 : 70,
          q = on ? 0.15 : 0.1;
        x.fillStyle = on ? (i % 2 ? FLAME : GOLD) : INK;
        x.strokeStyle = INK;
        x.lineWidth = 5;
        x.beginPath();
        x.moveTo(Math.sin(a - q) * 56, -Math.cos(a - q) * 56);
        x.lineTo(Math.sin(a) * L, -Math.cos(a) * L);
        x.lineTo(Math.sin(a + q) * 56, -Math.cos(a + q) * 56);
        x.closePath();
        if (on) x.stroke();
        x.fill();
      }
      const s = 1 + 0.035 * Math.sin(t * 12);
      x.setTransform(s, 0, 0, s, CX * px * (1 - s), CY * px * (1 - s));
      x.drawImage(this.parts.sun, 0, 0);
      return;
    }
    if (this.crack) {
      const R = 108 * Math.min(1, this.crack * 1.5);
      for (let i = 0; i < 9; i++) {
        const a = (i * TAU) / 9 + t * 0.45,
          q = 0.085 + 0.05 * Math.abs(Math.sin(i * 7.7 + step * 0.9));
        x.fillStyle = i % 2 ? '#FFE9A8' : '#FFC83D';
        x.beginPath();
        x.moveTo(0, 0);
        x.lineTo(Math.sin(a - q) * R, -Math.cos(a - q) * R);
        x.lineTo(Math.sin(a + q) * R, -Math.cos(a + q) * R);
        x.fill();
      }
    }
    if (o.boosting) {
      const F = FLAMES[step % 4];
      x.lineWidth = 8;
      x.strokeStyle = INK;
      x.stroke(F);
      x.fillStyle = FLAME;
      x.fill(F);
      x.save();
      x.scale(0.9, 0.86);
      x.fillStyle = GOLD;
      x.fill(FLAMES[(step + 1) % 4]);
      x.restore();
    }
    if (this.open || this.burst) {
      const tier = o.drifting ? o.driftTier : this.tier,
        up = Math.min(3, tier + 1),
        lit = tier >= 3 ? 8 : Math.floor((o.driftCharge || 0) * 8 + 0.01),
        fly = this.burst ? 1 - this.burst : 0;
      for (const p of PETALS) {
        const s = o.drifting
          ? this.open * (tier >= 3 ? 1.02 + 0.09 * Math.sin(t * 22 + p.pair) : 1)
          : this.burst
            ? 0.7 + 0.5 * this.burst
            : this.open;
        if (s < 0.03) continue;
        const k = !o.drifting ? this.burstTier || tier : p.pair < lit ? up : tier;
        base();
        x.translate(p.x, p.y);
        x.rotate(p.r);
        if (fly) {
          x.translate(0, -16 * fly);
          x.globalAlpha = this.burst;
        }
        x.scale(s, s);
        x.lineWidth = 7;
        x.strokeStyle = INK;
        x.stroke(PETAL);
        x.fillStyle = TIER[k];
        x.fill(PETAL);
        x.fillStyle = k ? (k === 3 ? '#FFD23A' : INK) : '#4A46A0';
        x.fill(VEIN);
        x.globalAlpha = 1;
      }
      base();
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(this.parts.empty, 0, 0);
    base();
    if (w > 0.004) {
      const y = H * (0.5 - w),
        A = w > 0.985 ? 0 : 2 + this.slosh * 6,
        line = () => {
          x.moveTo(-70, y);
          for (let i = 0; i <= 12; i++) {
            const q = -60 + i * 10;
            x.lineTo(q, y + Math.sin(q * 0.075 + t * 7) * A);
          }
          x.lineTo(70, y);
        };
      x.save();
      x.beginPath();
      line();
      x.lineTo(70, 90);
      x.lineTo(-70, 90);
      x.closePath();
      x.clip();
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.drawImage(this.parts.gold, 0, 0);
      x.restore();
      if (A) {
        base();
        x.save();
        x.clip(EGG);
        x.strokeStyle = '#FFE08A';
        x.lineWidth = 5;
        x.beginPath();
        line();
        x.stroke();
        x.restore();
      }
    }
    if (this.frost > 0.02) {
      const y = H * (-0.47 + 0.66 * Math.min(1, this.frost));
      base();
      x.save();
      x.clip(EGG);
      x.beginPath();
      x.moveTo(-70, -90);
      x.lineTo(70, -90);
      for (let i = 0; i <= 10; i++) x.lineTo(66 - i * 13.2, y + (i % 2 ? 15 : -3) + (i % 4 === 1 ? 6 : 0));
      x.closePath();
      x.lineWidth = 6;
      x.strokeStyle = INK;
      x.stroke();
      x.fillStyle = '#CFEAF5';
      x.fill();
      x.strokeStyle = '#8CC6E0';
      x.lineWidth = 3.4;
      x.lineCap = 'round';
      for (const [a, b, r] of FLAKES) {
        if (b > y - 6) continue;
        x.beginPath();
        for (let k = 0; k < 3; k++) {
          const c = Math.cos((k * Math.PI) / 3) * r,
            q = Math.sin((k * Math.PI) / 3) * r;
          x.moveTo(a - c, b - q);
          x.lineTo(a + c, b + q);
        }
        x.stroke();
      }
      x.restore();
    }
    if (this.crack) {
      base();
      x.lineCap = 'round';
      for (const [q, k] of [
        [8, INK],
        [3.8, CHALK],
      ]) {
        x.lineWidth = q;
        x.strokeStyle = k;
        for (const c of CRACKS) {
          const n = 1 + (c.length - 1) * this.crack;
          x.beginPath();
          x.moveTo(...c[0]);
          for (let i = 1; i < c.length; i++) {
            const f = Math.min(1, n - i);
            if (f <= 0) break;
            x.lineTo(c[i - 1][0] + (c[i][0] - c[i - 1][0]) * f, c[i - 1][1] + (c[i][1] - c[i - 1][1]) * f);
          }
          x.stroke();
        }
      }
    }
  }
}
