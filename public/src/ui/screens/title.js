// The title: the lettering over the live scene, and one thing to do.
import { h, frag } from '../dom.js';
import { logoSvg } from '../logo.js';
import { place } from '../room.js';
export default function title(C, _, done) {
  const word = () => ({ touch: 'Tap to start', pad: 'Press any button', keys: 'Press any key', mouse: 'Click to start' })[C.input()];
  const prompt = h('p.t-go.strip', word()),
    el = h('div', { 'aria-label': 'Turbo Dash: Sunbird' }, h('div.t-logo', frag(logoSvg('full'))), prompt);
  let left = false;
  const go = () => {
    if (left) return;
    left = true;
    C.bus.emit('ui:select', { el: prompt });
    done({ type: 'start' });
  };
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    C.audio?.unlock?.();
  });
  el.addEventListener('click', go);
  const t = setInterval(() => {
    const w = word();
    if (prompt.textContent !== w) prompt.textContent = w;
  }, 300);
  const room = (W, H) => {
    const a = place(el.firstChild),
      b = place(prompt);
    return { box: W > H ? [a.r / W, 0, 1, b.l > W / 2 ? b.t / H : 1] : [0, a.b / H, 1, b.t / H] };
  };
  return { el, cloth: 'farasi', room, any: go, destroy: () => clearInterval(t) };
}
