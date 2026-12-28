// Ears for a page that cannot hear: loudness, spectrum, spectrograms and waveforms drawn on a canvas. Used by dev/audio.html.
export const dB = v => 20 * Math.log10(Math.max(v, 1e-9)),
  pdB = v => 10 * Math.log10(Math.max(v, 1e-18));
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }
  for (let l = 2; l <= n; l <<= 1) {
    const a = (-2 * Math.PI) / l,
      wr = Math.cos(a),
      wi = Math.sin(a),
      h = l >> 1;
    for (let i = 0; i < n; i += l) {
      let cr = 1,
        ci = 0;
      for (let k = 0; k < h; k++) {
        const p = i + k,
          q = p + h,
          xr = re[q] * cr - im[q] * ci,
          xi = re[q] * ci + im[q] * cr;
        re[q] = re[p] - xr;
        im[q] = im[p] - xi;
        re[p] += xr;
        im[p] += xi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}
export const mono = (L, R) => {
  if (!R) return L;
  const m = new Float32Array(L.length);
  for (let i = 0; i < m.length; i++) m[i] = (L[i] + R[i]) / 2;
  return m;
};
/** BS.1770: integrated loudness (gated), loudest 0.4 s, and the 0.4 s curve every 0.1 s */
export function lufs(L, R, sr) {
  const kw = x => {
    const f0 = 1681.974450955533,
      G = 3.999843853973347,
      Q = 0.7071752369554196,
      K = Math.tan((Math.PI * f0) / sr),
      Vh = 10 ** (G / 20),
      Vb = Vh ** 0.4996667741545416,
      a0 = 1 + K / Q + K * K,
      b = [(Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0],
      a = [(2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0],
      f1 = 38.13547087602444,
      q1 = 0.5003270373238773,
      k = Math.tan((Math.PI * f1) / sr),
      d = 1 + k / q1 + k * k,
      c = [(2 * (k * k - 1)) / d, (1 - k / q1 + k * k) / d];
    const y = new Float32Array(x.length);
    let x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = 0,
      z1 = 0,
      z2 = 0,
      u1 = 0,
      u2 = 0;
    for (let i = 0; i < x.length; i++) {
      const v = x[i],
        w = b[0] * v + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2;
      x2 = x1;
      x1 = v;
      y2 = y1;
      y1 = w;
      const o = w - 2 * z1 + z2 - c[0] * u1 - c[1] * u2;
      z2 = z1;
      z1 = w;
      u2 = u1;
      u1 = o;
      y[i] = o;
    }
    return y;
  };
  const a = kw(L),
    b = R ? kw(R) : a,
    w = Math.round(0.4 * sr),
    h = Math.round(0.1 * sr),
    E = [];
  for (let o = 0; o + w <= a.length || o === 0; o += h) {
    let s = 0;
    const e = Math.min(a.length, o + w);
    for (let i = o; i < e; i++) s += a[i] * a[i] + b[i] * b[i];
    E.push(s / w);
    if (e === a.length) break;
  }
  const l = v => -0.691 + pdB(v),
    mean = q => q.reduce((x, y) => x + y, 0) / (q.length || 1),
    g1 = E.filter(e => l(e) > -70),
    t = l(mean(g1)) - 10,
    g2 = g1.filter(e => l(e) > t);
  return { I: +l(mean(g2)).toFixed(1), max: +l(Math.max(...E)).toFixed(1), curve: E.map(l) };
}
export function stats(L, R, sr) {
  let pk = 0,
    e = 0,
    dc = 0,
    step = 0,
    over = 0;
  for (const x of R ? [L, R] : [L]) {
    let s = 0;
    for (let i = 0; i < x.length; i++) {
      const v = x[i],
        a = Math.abs(v);
      if (a > pk) pk = a;
      if (a >= 0.999) over++;
      e += v * v;
      s += v;
      if (i) step = Math.max(step, Math.abs(v - x[i - 1]));
    }
    dc = Math.max(dc, Math.abs(s / x.length));
  }
  return { peak: +dB(pk).toFixed(1), rms: +pdB(e / L.length / (R ? 2 : 1)).toFixed(1), dc: +dB(dc).toFixed(0), over, step: +step.toFixed(3) };
}
export function bands(x, sr, from = 0, to = x.length) {
  const N = 4096,
    re = new Float64Array(N),
    im = new Float64Array(N),
    p = new Float64Array(N / 2);
  let c = 0;
  for (let o = from; o + N <= to || c === 0; o += N / 2) {
    im.fill(0);
    for (let i = 0; i < N; i++) re[i] = (x[o + i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im);
    for (let k = 0; k < N / 2; k++) p[k] += re[k] * re[k] + im[k] * im[k];
    c++;
  }
  const E = (a, b) => {
      let s = 0;
      for (let k = Math.max(1, Math.round((a * N) / sr)); k < Math.min(N / 2, Math.round((b * N) / sr)); k++) s += p[k];
      return s;
    },
    T = E(20, 20000),
    q = (a, b) => +pdB(E(a, b) / T).toFixed(1);
  return { sub: q(20, 120), low: q(120, 400), mid: q(400, 2000), pres: q(2000, 6000), air: q(6000, 20000) };
}
const RAMP = (() => {
  const s = [
      [0, 17, 15, 38],
      [0.25, 50, 22, 95],
      [0.5, 160, 36, 104],
      [0.72, 240, 90, 60],
      [0.88, 255, 178, 46],
      [1, 255, 253, 246],
    ],
    a = new Uint8ClampedArray(768);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let k = 0;
    while (k < s.length - 2 && t > s[k + 1][0]) k++;
    const [p, ...c] = s[k],
      [q, ...d] = s[k + 1],
      u = Math.min(1, (t - p) / (q - p));
    for (let j = 0; j < 3; j++) a[i * 3 + j] = c[j] + (d[j] - c[j]) * u;
  }
  return a;
})();
/** Waveform strip on top, log-frequency spectrogram beneath, optional loudness curve and marks. */
export function draw(
  c,
  x,
  sr,
  X,
  Y,
  W,
  H,
  { label = '', fmin = 40, fmax = 14000, N = 2048, range = 76, marks = [], curve = null, wave = 34, scale = 1 } = {},
) {
  c.fillStyle = '#110F26';
  c.fillRect(X, Y, W, H);
  const n = x.length,
    sh = H - wave,
    re = new Float64Array(N),
    im = new Float64Array(N),
    col = [];
  let top = 1e-12;
  for (let i = 0; i < W; i++) {
    const o = Math.round(((i + 0.5) / W) * n - N / 2);
    im.fill(0);
    for (let k = 0; k < N; k++) re[k] = (x[o + k] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * k) / N));
    fft(re, im);
    const p = new Float32Array(N / 2);
    for (let k = 0; k < N / 2; k++) {
      p[k] = re[k] * re[k] + im[k] * im[k];
      if (p[k] > top) top = p[k];
    }
    col.push(p);
  }
  const img = c.createImageData(W, sh),
    ref = pdB(top),
    hz = sr / N,
    lg = Math.log(fmax / fmin);
  for (let j = 0; j < sh; j++) {
    const f0 = fmin * Math.exp((1 - (j + 1) / sh) * lg),
      f1 = fmin * Math.exp((1 - j / sh) * lg),
      a = f0 / hz,
      b = Math.max(a + 0.001, f1 / hz);
    for (let i = 0; i < W; i++) {
      const p = col[i];
      let v = 0;
      if (b - a < 1) {
        const k = Math.floor((a + b) / 2),
          u = (a + b) / 2 - k;
        v = (p[k] || 0) * (1 - u) + (p[k + 1] || 0) * u;
      } else for (let k = Math.floor(a); k <= b; k++) v = Math.max(v, p[k] || 0);
      const q = Math.max(0, Math.min(255, Math.round((1 + (pdB(v) - ref) / range) * 255))),
        o = (j * W + i) * 4;
      img.data[o] = RAMP[q * 3];
      img.data[o + 1] = RAMP[q * 3 + 1];
      img.data[o + 2] = RAMP[q * 3 + 2];
      img.data[o + 3] = 255;
    }
  }
  c.putImageData(img, X, Y + wave);
  c.fillStyle = '#FFB21A';
  for (let i = 0; i < W; i++) {
    let lo = 0,
      hi = 0;
    for (let k = Math.floor((i / W) * n); k < ((i + 1) / W) * n; k++) {
      const v = x[k];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const m = Y + wave / 2;
    c.fillRect(X + i, m - (hi * scale * wave) / 2, 1, Math.max(1, ((hi - lo) * scale * wave) / 2));
  }
  c.font = '10px monospace';
  c.fillStyle = '#ffffff88';
  for (const f of [100, 200, 500, 1000, 2000, 5000, 10000])
    if (f > fmin && f < fmax) {
      const y = Y + wave + (1 - Math.log(f / fmin) / lg) * sh;
      c.fillRect(X, y, 5, 1);
      if (H > 150) c.fillText(f >= 1000 ? f / 1000 + 'k' : f, X + 7, y + 3);
    }
  const sec = n / sr,
    tick = sec > 20 ? 5 : sec > 4 ? 1 : 0.25;
  for (let t = tick; t < sec; t += tick) c.fillRect(X + (t / sec) * W, Y + H - 4, 1, 4);
  if (curve) {
    c.strokeStyle = '#20E3A2';
    c.lineWidth = 1.5;
    c.beginPath();
    curve.forEach((v, i) => {
      const xx = X + (((i + 2) * 0.1) / sec) * W,
        yy = Y + wave + sh * Math.min(1, Math.max(0, -v / 60));
      i ? c.lineTo(xx, yy) : c.moveTo(xx, yy);
    });
    c.stroke();
  }
  c.fillStyle = '#FFFDF6';
  marks.forEach(([t, s], i) => {
    const xx = X + (t / sec) * W;
    c.fillRect(xx, Y + wave, 1, sh);
    c.fillText(s, xx + 3, Y + wave + 11 + (i % 4) * 11);
  });
  c.fillStyle = '#FFFDF6';
  c.font = 'bold 12px monospace';
  c.fillText(label, X + 6, Y + 12);
}
