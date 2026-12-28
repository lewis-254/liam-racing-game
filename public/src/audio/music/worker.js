// Renders music stems off the main thread. One message in, one stem out; the sample arrays are handed over, not copied.
import { Renderer } from './render.js';
let R = null,
  at = '',
  last = '';
const load = id =>
  id.startsWith('st_') ? import('./stingers.js').then(m => m.default[id.slice(3)]) : import(`./tracks/${id}.js`).then(m => m.default);
onmessage = async ({ data: { job, id, stem, base, lite } }) => {
  try {
    const track = await load(id),
      k = base + '/' + lite;
    if (k !== at) {
      R?.clear();
      R = new Renderer({ base, lite });
      at = k;
    }
    if (last !== id && !(last.startsWith('st_') && id.startsWith('st_'))) R.clear();
    last = id;
    const t = performance.now(),
      s = R.stem(track, stem);
    postMessage({ job, l: s.l, r: s.r, sr: s.sr, ms: performance.now() - t }, s.r ? [s.l.buffer, s.r.buffer] : [s.l.buffer]);
  } catch (e) {
    postMessage({ job, error: String(e?.stack || e) });
  }
};
