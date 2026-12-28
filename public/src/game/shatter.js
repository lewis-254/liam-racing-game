// Breaks a flat picture into pieces of glass that fall toward you. Used once, when the first game cracks open.
const TAU = Math.PI * 2;
export class Shatter {
  /** source canvas drawn at rect {x,y,w,h} on a full-screen overlay; pieces radiate from (ox, oy) in source pixels */
  constructor(overlay, source, rect, ox, oy) {
    this.cv = overlay;
    this.c = overlay.getContext('2d');
    this.src = source;
    this.r = rect;
    this.k = rect.w / source.width;
    this.t = 0;
    this.o = [ox, oy];
    const W = source.width,
      H = source.height,
      rnd = (a, b) => a + Math.random() * (b - a),
      spokes = 13,
      a0 = Math.random(),
      ang = Array.from({ length: spokes }, (_, i) => a0 + ((i + rnd(-0.28, 0.28)) / spokes) * TAU),
      far = Math.hypot(W, H),
      rings = [0, 0.06, 0.15, 0.3, 0.55, 1.05];
    const P = rings.map((q, j) =>
      ang.map(a => {
        const d = far * q * (j && j < 5 ? rnd(0.8, 1.2) : 1);
        return [ox + Math.cos(a) * d, oy + Math.sin(a) * d];
      }),
    );
    this.P = P;
    this.cracks = ang.map((a, i) => P.map(ring => ring[i]));
    this.pieces = [];
    for (let j = 0; j < rings.length - 1; j++)
      for (let i = 0; i < spokes; i++) {
        const n = (i + 1) % spokes,
          poly = j ? [P[j][i], P[j + 1][i], P[j + 1][n], P[j][n]] : [[ox, oy], P[1][i], P[1][n]];
        const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length,
          cy = poly.reduce((s, p) => s + p[1], 0) / poly.length,
          d = Math.hypot(cx - ox, cy - oy) / far;
        if (cx < -W * 0.4 || cx > W * 1.4 || cy < -H * 0.4 || cy > H * 1.4) continue;
        this.pieces.push({
          poly,
          cx,
          cy,
          d,
          vx: ((cx - ox) / far) * rnd(700, 1300),
          vy: ((cy - oy) / far) * rnd(500, 1000) - 160,
          va: rnd(-3.4, 3.4),
          tilt: rnd(0, TAU),
          vt: rnd(3, 8),
          wait: d * 0.34 + rnd(0, 0.05),
          grow: rnd(0.5, 1.5),
          shine: rnd(0.2, 1),
        });
      }
  }
  /** golden cracks running outward: k 0..1 */
  crack(k) {
    const c = this.c,
      { r } = this;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.cv.width, this.cv.height);
    c.save();
    c.beginPath();
    c.rect(r.x, r.y, r.w, r.h);
    c.clip();
    c.setTransform(this.k, 0, 0, this.k, r.x, r.y);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const reach = k * (this.P.length - 1);
    for (const [w, col, a] of [
      [22, '#ff9a1a', 0.16],
      [9, '#ffc83d', 0.4],
      [3, '#fff6cf', 1],
    ]) {
      c.lineWidth = w;
      c.strokeStyle = col;
      c.globalAlpha = a;
      for (const line of this.cracks) {
        c.beginPath();
        c.moveTo(...line[0]);
        for (let j = 1; j < line.length; j++) {
          const f = Math.min(1, Math.max(0, reach - j + 1));
          if (f <= 0) break;
          const p = line[j - 1],
            q = line[j];
          c.lineTo(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f);
        }
        c.stroke();
      }
      for (let j = 1; j < this.P.length - 1; j++) {
        const f = Math.min(1, Math.max(0, (reach - j) * 1.4));
        if (f <= 0) break;
        const ring = this.P[j],
          n = ring.length;
        for (let i = 0; i < n; i++)
          if ((i + j) % 3) {
            const p = ring[i],
              q = ring[(i + 1) % n];
            c.beginPath();
            c.moveTo(...p);
            c.lineTo(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f);
            c.stroke();
          }
      }
    }
    c.restore();
    c.globalAlpha = 1;
  }
  /** pieces fly. Returns false when the last one is gone */
  fly(dt) {
    this.t += dt;
    const c = this.c,
      { r, k } = this;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.cv.width, this.cv.height);
    let any = false;
    for (const p of this.pieces) {
      const t = Math.max(0, this.t - p.wait),
        a = 1 - Math.max(0, t - 0.5) / 0.7;
      if (a <= 0) continue;
      any = true;
      const s = 1 + t * t * p.grow * 2.2,
        x = r.x + (p.cx + p.vx * t * 0.5) * k,
        y = r.y + (p.cy + p.vy * t * 0.5 + 900 * t * t) * k,
        fl = Math.cos(p.tilt * Math.min(1, t * 3) + p.vt * t);
      c.setTransform(k * s, 0, 0, k * s, x, y);
      c.rotate(p.va * t);
      c.scale(t > 0 ? fl || 0.01 : 1, 1);
      c.globalAlpha = a;
      c.beginPath();
      p.poly.forEach((q, i) => (i ? c.lineTo(q[0] - p.cx, q[1] - p.cy) : c.moveTo(q[0] - p.cx, q[1] - p.cy)));
      c.closePath();
      c.save();
      c.clip();
      c.drawImage(this.src, -p.cx, -p.cy);
      if (t > 0) {
        c.globalAlpha = a * 0.3 * p.shine * Math.abs(Math.sin(p.vt * t + p.tilt));
        c.fillStyle = '#ffe9a8';
        c.fill();
      }
      c.restore();
      c.globalAlpha = a;
      c.lineWidth = 1.6;
      c.strokeStyle = t > 0 ? '#ffd66b' : '#fff6cf';
      c.stroke();
    }
    c.globalAlpha = 1;
    return any;
  }
}
