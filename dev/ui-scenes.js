// Painted stand-ins for the 3D scene, so the interface can be judged over something with the right light and clutter. Not shipped.
import { WORLDS } from '/src/world/info.js';
import { rng } from '/src/core/math.js';
import { Print, paint } from '/src/ui/prints/pen.js';
import { palm, acacia, groundsel, elephant } from '/src/ui/prints/emblems.js';
import { carSvg } from '/src/ui/prints/cars.js';
const L = {
  pwani: ['#2f7fc4', '#bfe4ee', '#fbeed6', '#d8c9a3', '#8f8a80', '#1a9fa6'],
  nyika: ['#c97a3a', '#ffb95e', '#ffe2a8', '#b4552c', '#a24a27', '#8c3d20'],
  jiji: ['#0a0c24', '#1d1a48', '#4a2f6e', '#14122a', '#23213a', '#0e0d20'],
  ziwa: ['#9db9d6', '#f0cfd0', '#ffe9d2', '#a9bfc8', '#8f9ea8', '#cfe0e6'],
  moto: ['#2a2138', '#6a3a4c', '#e0703a', '#4a2d30', '#38303a', '#261d28'],
  kilele: ['#6f9fd0', '#e9c0c4', '#ffd9b8', '#eef4fa', '#dfe9f2', '#c9dbe8'],
  nyota: ['#0b0830', '#2a1f70', '#6a4ab0', '#c9c2ee', '#f0c860', '#7a68c8'],
  snow: ['#dfeaf4', '#f4f8fb', '#ffffff', '#f7fafc', '#eef3f8', '#e4edf4'],
};
export function paintScene(c, world, kind = 'race', car = 'farasi') {
  const D = devicePixelRatio,
    w = innerWidth,
    h = innerHeight;
  c.width = w * D;
  c.height = h * D;
  const x = c.getContext('2d');
  x.scale(D, D);
  const p = L[world] || L.pwani,
    r = rng(world + kind),
    hz = h * (kind === 'race' ? 0.44 : 0.56);
  let g = x.createLinearGradient(0, 0, 0, hz);
  g.addColorStop(0, p[0]);
  g.addColorStop(0.65, p[1]);
  g.addColorStop(1, p[2]);
  x.fillStyle = g;
  x.fillRect(0, 0, w, hz + 2);
  x.fillStyle = world === 'jiji' || world === 'nyota' ? '#ffffffbb' : '#fff6d8';
  if (world === 'jiji' || world === 'nyota') for (let i = 0; i < 90; i++) x.fillRect(r() * w, r() * hz * 0.8, 1.6, 1.6);
  else {
    x.beginPath();
    x.arc(w * 0.72, hz * 0.55, Math.min(w, h) * 0.07, 0, 7);
    x.fill();
  }
  for (let k = 0; k < 3; k++) {
    x.fillStyle = [p[1], p[5], p[3]][k];
    x.globalAlpha = 0.55 + k * 0.2;
    x.beginPath();
    x.moveTo(0, hz + 4);
    for (let i = 0; i <= 40; i++)
      x.lineTo((w * i) / 40, hz - (Math.abs(Math.sin(i * 0.37 + k * 2)) * 0.5 + Math.abs(Math.sin(i * 0.13 + k)) * 0.8) * h * (0.11 - k * 0.03));
    x.lineTo(w, hz + 4);
    x.fill();
  }
  x.globalAlpha = 1;
  g = x.createLinearGradient(0, hz, 0, h);
  g.addColorStop(0, p[3]);
  g.addColorStop(1, p[3]);
  x.fillStyle = g;
  x.fillRect(0, hz, w, h - hz);
  for (let i = 0; i < 500; i++) {
    const y = hz + r() ** 2 * (h - hz);
    x.fillStyle = r() < 0.5 ? '#0000000f' : '#ffffff14';
    x.fillRect(r() * w, y, (30 * (y - hz)) / (h - hz) + 3, 3);
  }
  if (kind === 'race') {
    const vx = w * 0.53;
    x.fillStyle = p[4];
    x.beginPath();
    x.moveTo(vx - 6, hz);
    x.lineTo(vx + 6, hz);
    x.lineTo(w * 0.5 + Math.max(w, h * 0.9) * 0.62, h);
    x.lineTo(w * 0.5 - Math.max(w, h * 0.9) * 0.62, h);
    x.fill();
    x.fillStyle = '#ffffffcc';
    for (let i = 1; i < 12; i++) {
      const a = (i / 12) ** 2.4,
        b = ((i + 0.45) / 12) ** 2.4;
      const X = t => vx + (w * 0.5 - vx) * t,
        y = t => hz + (h - hz) * t,
        W = t => 1 + 9 * t;
      x.beginPath();
      x.moveTo(X(a) - W(a), y(a));
      x.lineTo(X(a) + W(a), y(a));
      x.lineTo(X(b) + W(b), y(b));
      x.lineTo(X(b) - W(b), y(b));
      x.fill();
    }
  }
  const pr = new Print();
  for (let i = 0; i < 26; i++) {
    const t = (i / 26) ** 2,
      s = 0.12 + t * 2.6,
      side = r() < 0.5 ? -1 : 1,
      X = w * 0.53 + side * (w * 0.06 + t * w * 0.62 + r() * w * 0.1),
      y = hz + (h - hz) * t * 0.55 + 3;
    const k =
      {
        nyika: () => acacia(pr, X, y, s, '#2e1a12'),
        jiji: () =>
          pr.ink('#0b0a1c', `M${X - 20 * s} ${y}L${X - 20 * s} ${y - 110 * s}L${X + 20 * s} ${y - 110 * s}L${X + 20 * s} ${y}Z`).ink(
            r() < 0.5 ? '#ff9a3d' : '#ffe2a0',
            Array.from(
              { length: 6 },
              (_, j) =>
                `M${X - 12 * s} ${y - (100 - j * 14) * s}L${X + 10 * s} ${y - (100 - j * 14) * s}L${X + 10 * s} ${y - (94 - j * 14) * s}L${X - 12 * s} ${y - (94 - j * 14) * s}Z`,
            ),
          ),
        kilele: () => groundsel(pr, X, y, s, '#4b5a3a', '#6E8B4E'),
        snow: () => groundsel(pr, X, y, s, '#4b5a3a', '#6E8B4E'),
        moto: () => pr.ink('#241a22', `M${X - 16 * s} ${y}L${X - 14 * s} ${y - 120 * s}L${X + 14 * s} ${y - 116 * s}L${X + 17 * s} ${y}Z`),
        nyota: () => {},
      }[world] || (() => palm(pr, X, y, s, '#6b4a30', '#2f7a4a'));
    k();
  }
  paint(x, pr, {});
  if (kind === 'race') {
    const cw = Math.min(w * 0.24, h * 0.36),
      X = w * 0.5,
      y = h * 0.86;
    const B = (a, b, cc, d, f) => {
      x.fillStyle = f;
      x.beginPath();
      x.roundRect(X + a * cw, y + b * cw, cc * cw, d * cw, cw * 0.06);
      x.fill();
    };
    x.fillStyle = '#0006';
    x.beginPath();
    x.ellipse(X, y + cw * 0.04, cw * 0.62, cw * 0.08, 0, 0, 7);
    x.fill();
    B(-0.48, -0.22, 0.2, 0.26, '#15131f');
    B(0.28, -0.22, 0.2, 0.26, '#15131f');
    B(-0.5, -0.4, 1, 0.32, '#c81d18');
    B(-0.36, -0.58, 0.72, 0.24, '#a81511');
    B(-0.29, -0.55, 0.58, 0.14, '#1b2236');
    B(-0.45, -0.31, 0.16, 0.1, '#ff5a3a');
    B(0.29, -0.31, 0.16, 0.1, '#ff5a3a');
    B(-0.13, -0.3, 0.26, 0.13, '#fffdf6');
    for (const [dx, dy, s, col] of [
      [-0.11, 0.5, 0.2, '#2a6fd0'],
      [0.075, 0.53, 0.16, '#ffb21a'],
    ]) {
      x.fillStyle = col;
      const q = cw * s;
      x.beginPath();
      x.roundRect(w * (0.5 + dx) - q / 2, hz + (h - hz) * (dy - 0.4) - q * 0.5, q, q * 0.45, 3);
      x.fill();
    }
  } else {
    const el = document.createElement('div');
    el.innerHTML = carSvg(car, '#E0221B', '#17153B', { number: 7 });
    const m = new Image();
    const land = w > h;
    m.onload = () => {
      const cw = land ? Math.min(w * 0.5, h * 0.95) : w * 0.92;
      x.drawImage(m, land ? w * 0.67 - cw / 2 : (w - cw) / 2, (land ? h * 0.8 : h * 0.5) - cw * 0.47, cw, (cw * 114) / 236);
    };
    const s = el.firstChild;
    s.setAttribute('width', 944);
    s.setAttribute('height', 456);
    m.src = 'data:image/svg+xml,' + encodeURIComponent(s.outerHTML);
  }
}
