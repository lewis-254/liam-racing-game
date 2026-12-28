// Tiny DOM helpers and text formatting shared by every screen.
/** h('button.b.big', { onclick, 'data-nav': '' }, 'Text', child, [more]) */
export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.'),
    el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props && (props.nodeType || typeof props !== 'object' || Array.isArray(props))) {
    kids.unshift(props);
    props = null;
  }
  for (const k in props) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') for (const s in v) s.startsWith('--') ? el.style.setProperty(s, v[s]) : (el.style[s] = v[s]);
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = c => {
    if (c == null || c === false) return;
    Array.isArray(c) ? c.forEach(add) : el.append(c.nodeType ? c : String(c));
  };
  kids.forEach(add);
  return el;
}
/** Element from markup. */
export const frag = html => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};
/** 83.4567 -> 1:23.46 */
export const time = (s, d = 2) => {
  if (s == null || !isFinite(s)) return d === 1 ? '-:--.-' : '-:--.--';
  const p = 10 ** d,
    t = Math.floor(s * p + 1e-6),
    m = Math.floor(t / (60 * p)),
    r = t - m * 60 * p;
  return m + ':' + String(Math.floor(r / p)).padStart(2, '0') + '.' + String(r % p).padStart(d, '0');
};
export const gap = (s, d = 2) => (s < 0 ? '\u2212' : '+') + Math.abs(s).toFixed(d);
export const num = n => Math.round(n).toLocaleString('en-GB');
export const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export const plural = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const word = n => words[n] ?? String(n);
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const nap = ms => new Promise(r => setTimeout(r, ms));
/** Something is below the fold: a pinked edge and a tooth pointing down, sewn under any scroller. Press it to go down a page. */
export function cue(box) {
  const m = h('i.more', {
    'aria-hidden': 'true',
    onclick: () => box.scrollBy({ top: box.clientHeight * 0.7, behavior: calm() ? 'auto' : 'smooth' }),
  });
  box.after(m);
  let on = null;
  const see = () => {
    const q = box.scrollHeight - box.clientHeight - box.scrollTop > 14;
    if (q !== on) {
      on = q;
      m.classList.toggle('on', q);
    }
  };
  box.addEventListener('scroll', see, { passive: true });
  const ro = new ResizeObserver(see),
    mo = new MutationObserver(see);
  ro.observe(box);
  mo.observe(box, { childList: true, subtree: true });
  see();
  return () => {
    ro.disconnect();
    mo.disconnect();
  };
}
/** Set text only when it changes. */
export const put = (el, v) => {
  if (el._v !== v) {
    el._v = v;
    el.textContent = v;
  }
};
