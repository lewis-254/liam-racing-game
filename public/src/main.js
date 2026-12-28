// Starts the game, or explains plainly why it cannot start and offers the original instead.
import { Game } from './game.js';
const canvas = document.getElementById('stage'),
  root = document.getElementById('ui'),
  boot = document.getElementById('boot');
let fade = 0,
  lost = 0;
const sorry = (title, text) => {
  clearTimeout(fade);
  boot.hidden = false;
  boot.className = 'stopped';
  boot.innerHTML = '';
  const h = document.createElement('h1'),
    p = document.createElement('p'),
    a = document.createElement('a');
  h.textContent = title;
  p.textContent = text;
  a.href = './classic/';
  a.textContent = 'Play the first Turbo Dash';
  boot.append(h, p, a);
};
/** Later, when the game is up and the line is quiet, ask sw.js to keep a copy for when there is no connection. Only on the real site: while developing you want the newest files. */
const keepCopy = () => {
  if (!('serviceWorker' in navigator) || navigator.connection?.saveData || !(location.protocol === 'https:' || /[?&]sw\b/.test(location.search)))
    return;
  navigator.serviceWorker
    .register('./sw.js')
    .then(() => setTimeout(() => navigator.serviceWorker.ready.then(r => r.active?.postMessage('keep')), 15000))
    .catch(() => {
      /* it plays just as well without */
    });
};
const gl = document.createElement('canvas').getContext('webgl2');
if (!gl)
  sorry('This browser cannot draw the road', 'Sunbird needs WebGL 2. Try the latest Chrome, Safari, Edge or Firefox. The first game runs anywhere.');
else {
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  const game = (window.game = new Game(canvas, root));
  // a phone that was put away for a moment gets its picture back by itself. The race waits in the pause menu, and only a picture that stays away is worth a word
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    game.pause();
    clearTimeout(lost);
    lost = setTimeout(() => {
      lost = -1;
      sorry('The picture was lost', 'The graphics card stopped answering. Reload the page to carry on. Your progress is saved.');
    }, 4000);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(lost);
    if (lost < 0) boot.hidden = true;
    lost = 0;
  });
  game.onReady = () => {
    game.onReady = null;
    boot.classList.add('gone');
    fade = setTimeout(() => {
      boot.hidden = true;
      boot.classList.remove('gone');
    }, 400);
    keepCopy();
  };
  game.start().catch(e => {
    console.error(e);
    sorry('Something broke', 'Reload the page to try again. Your progress is saved.');
  });
}
