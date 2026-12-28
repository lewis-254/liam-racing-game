// How it begins: the first game, for about ten seconds. Then the golden egg, and the flat road tips over and becomes a real one.
import * as THREE from 'three';
import { Race } from './race.js';
import { Retro, W, H, LANES } from './retro.js';
import { Shatter } from './shatter.js';
import { playerEntry } from './goals.js';
import { bus } from '../core/bus.js';
import { Track } from '../track/track.js';
import { clamp, damp, ease, lerp, sat, smooth } from '../core/math.js';

const PXM = 22,
  FOV = 46,
  A = new THREE.Vector3(),
  B = new THREE.Vector3(),
  U = new THREE.Vector3(),
  Q = new THREE.Quaternion(),
  M = new THREE.Matrix4();
export async function prologue(game, { fast = false } = {}) {
  const { app } = game,
    { ui, audio, save, stage } = app;
  await game.load('pwani', 'morning', { title: 'Turbo Dash' });
  const world = game.world;
  const best = (() => {
    try {
      return +localStorage.getItem('turboDashBest') || 0;
    } catch {
      return 0;
    }
  })();
  const race = (game.race = new Race(app, world, {
    id: 'prologue',
    kind: 'free',
    world: 'pwani',
    variant: 'morning',
    laps: 999,
    players: [playerEntry(save, 'farasi')],
    rivals: [],
    solo: true,
    difficulty: 'pole',
  }));
  await race.prepare();
  const me = race.session.player,
    track = world.track,
    from = track.sAt(world.def.prologue?.at ?? 3.2);
  me.put(from, 0, 0, 0);
  me.warmth = 1;
  race.director.muted = false;
  for (const h of race.huds) {
    h.visible?.(false);
    h.el?.classList.add('says');
  }

  // the old picture, in its old frame
  const el = document.createElement('div');
  el.className = 'prologue';
  el.style.cssText = 'position:fixed;inset:0;z-index:30;background:#07000f;touch-action:none;user-select:none';
  const cv = document.createElement('canvas'),
    over = document.createElement('canvas');
  cv.width = W * 2;
  cv.height = H * 2;
  el.append(cv, over);
  document.body.append(el);
  const gl = stage.canvas;
  let rect;
  const fit = () => {
    const k = Math.min(1.25, (innerHeight - 16) / (H + 6), innerWidth / (W + 6)),
      w = W * k,
      h = H * k;
    rect = { x: (innerWidth - w) / 2, y: (innerHeight - h) / 2, w, h, k };
    cv.style.cssText = `position:absolute;left:${rect.x - 3}px;top:${rect.y - 3}px;width:${w}px;height:${h}px;border:3px solid #e30000;border-radius:8px;box-sizing:content-box;box-shadow:0 0 40px #e3000066,0 0 80px #e3000033`;
    over.width = innerWidth;
    over.height = innerHeight;
    over.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  };
  fit();
  addEventListener('resize', fit);
  const retro = new Retro(cv, {
    color: save.car('farasi').paint?.toLowerCase() === '#e0221b' ? '#e30000' : save.car('farasi').paint || '#e30000',
    best,
  });
  const thumbs = app.input.last === 'touch' || (navigator.maxTouchPoints > 0 && matchMedia('(pointer:coarse)').matches);
  retro.hint = thumbs ? ['TAP LEFT', 'OR RIGHT'] : ['LEFT AND RIGHT', 'ARROW KEYS'];
  retro.onSound = n => audio.play({ coin: 'retro-coin', crash: 'retro-crash', near: 'retro-near' }[n]);
  const key = e => {
      if (e.repeat) return;
      if (['ArrowLeft', 'KeyA'].includes(e.code)) retro.move(-1);
      if (['ArrowRight', 'KeyD'].includes(e.code)) retro.move(1);
    },
    tap = e => retro.move(e.clientX < innerWidth / 2 ? -1 : 1);
  addEventListener('keydown', key);
  el.addEventListener('pointerdown', tap);
  /** The two arrows on the dark page beside the old picture, where a thumb would tap: they breathe until somebody has moved, and the one that was pressed fills up. */
  let pressed = 0,
    seen = 0,
    shown = false;
  const arrows = dt => {
    const c = over.getContext('2d');
    if (shown) c.clearRect(0, 0, over.width, over.height);
    shown = false;
    pressed = Math.max(0, pressed - dt * 3);
    if (retro.moves !== seen) pressed = 1;
    seen = retro.moves;
    const s = Math.min(46, rect.x * 0.2, innerHeight * 0.1);
    if (s < 16 || retro.tell <= 0) return;
    shown = true;
    for (const d of [-1, 1]) {
      const x = innerWidth / 2 + (d * (rect.w + rect.x)) / 2,
        y = innerHeight / 2,
        hit = retro.moved === d ? pressed : 0;
      c.save();
      c.translate(x + d * (4 * Math.sin(t * 4) + 8 * hit), y);
      c.scale((d * s) / 40, s / 40);
      c.globalAlpha = retro.tell;
      c.lineWidth = 4;
      c.lineJoin = 'round';
      c.strokeStyle = '#e30000';
      c.fillStyle = '#e30000';
      c.beginPath();
      if (thumbs) c.arc(0, 0, 58, 0, 7);
      else c.roundRect(-52, -52, 104, 104, 16);
      if (hit > 0) {
        c.globalAlpha = retro.tell * hit;
        c.fill();
        c.globalAlpha = retro.tell;
      }
      c.stroke();
      c.fillStyle = '#fff';
      c.beginPath();
      c.moveTo(24, 0);
      c.lineTo(-15, -25);
      c.lineTo(-15, 25);
      c.closePath();
      c.fill();
      c.restore();
    }
  };
  const waits = [],
    nap = s => new Promise(r => waits.push({ s, r })); // seconds of the picture, not of the clock: a tab that is hidden for a while misses nothing
  let phase = 'old',
    t = 0,
    shatter = null,
    turn = 0,
    open = 0,
    done;
  const finished = new Promise(r => {
    done = r;
  });
  const cam = race.cams[0],
    crane = new THREE.PerspectiveCamera(FOV, 1, 0.25, 9000);
  let look = null;
  const far = Track.frame(); // the road a little way ahead: the car that drives itself turns in before the bend and keeps the speed it was given, or it meets the wall
  let full = false; // the game has said that the egg is full: until the wings are out, no wall makes that untrue, and a button that is down already will do
  /** camera straight above, framed so the real car sits exactly where the drawn one was; k 0..1 brings it down behind the car */
  race.override = (p, dt) => {
    const px = rect.k * PXM,
      high = innerHeight / px / 2 / Math.tan((FOV * Math.PI) / 360),
      e = ease.inOut(sat(turn)),
      th = lerp(Math.PI / 2, 0.24, e),
      D = lerp(high, 7.6, Math.pow(e, 0.8));
    if (!look) look = { x: (retro.player.x - W / 2) / PXM, y: (retro.player.y - H / 2) / PXM };
    const f = track.at(
      p.s,
      race._pf || (race._pf = { ...p.f, p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3() }),
    );
    A.copy(p.pos)
      .addScaledVector(f.r, -look.x * (1 - e))
      .addScaledVector(f.t, look.y * (1 - e) + 3.4 * e)
      .addScaledVector(f.u, 1.1 * e);
    crane.position
      .copy(A)
      .addScaledVector(f.t, -Math.cos(th) * D)
      .addScaledVector(f.u, Math.sin(th) * D);
    U.copy(f.t).multiplyScalar(Math.sin(th)).addScaledVector(f.u, Math.cos(th));
    crane.up.copy(U);
    crane.lookAt(A);
    crane.aspect = innerWidth / innerHeight;
    crane.fov = lerp(FOV, 60, e);
    const w = smooth(0.72, 1, turn);
    if (w > 0) {
      crane.position.lerp(cam.cam.position, w);
      crane.quaternion.slerp(cam.cam.quaternion, w);
      crane.fov = lerp(crane.fov, cam.cam.fov, w);
    }
    crane.updateProjectionMatrix();
    return turn >= 1 ? null : crane;
  };
  const clip = () => {
    const e = ease.inOut(sat(open)),
      l = rect.x * (1 - e),
      top = rect.y * (1 - e);
    gl.style.clipPath = open >= 1 ? '' : `inset(${top}px ${l}px ${top}px ${l}px round ${8 * (1 - e)}px)`;
  };
  const mode = {
    layout() {
      race.layout();
      fit();
    },
    update(dt) {
      t += dt;
      for (let i = waits.length; i--;) if ((waits[i].s -= dt) <= 0) waits.splice(i, 1)[0].r();
      if (phase === 'old') {
        retro.update(dt);
        retro.draw();
        arrows(dt);
        if (!retro.egg && t > (fast ? 1.5 : 6)) {
          retro.dropEgg();
        }
        if (retro.caught) {
          phase = 'crack';
          t = 0;
          audio.play('eggCrack');
          audio.music.stop?.(0.1);
          const s2 = document.createElement('canvas');
          s2.width = cv.width;
          s2.height = cv.height;
          retro.text.length = 0;
          retro.draw();
          s2.getContext('2d').drawImage(cv, 0, 0);
          shatter = new Shatter(over, s2, rect, retro.caught.x * 2, retro.caught.y * 2);
          me.d = (retro.player.x - W / 2) / PXM;
          el.removeEventListener('pointerdown', tap);
          removeEventListener('keydown', key);
        }
      } else if (phase === 'crack') {
        shatter.crack(ease.outCubic(sat(t / 0.75)));
        race.update(0.0001);
        if (t > 1.05) {
          phase = 'fly';
          t = 0;
          cv.style.opacity = 0;
          el.style.background = 'none';
          el.style.pointerEvents = 'none';
          document.body.style.background = '#07000f';
          race.fxs[0].flash = save.data.settings.reducedFlashes ? 0.1 : 0.8;
          me.v = 62;
          race.free();
          me.auto = true;
          audio.play('shatter');
          audio.music.play('pwani', { fade: 0.4, intensity: 0.9 });
          frame.style.opacity = 1;
        }
      } else {
        if (phase === 'fly' && !shatter.fly(dt)) {
          over.getContext('2d').clearRect(0, 0, over.width, over.height);
          phase = 'open';
        }
        if (t > 1.5) {
          turn = Math.min(1, turn + dt / 3.1);
          open = Math.min(1, open + dt / 2.5);
          frame.style.opacity = 1 - sat(open * 2.2);
        }
        if (me.auto) {
          me.input.steer = clamp(-me.d * 0.1 - me.phi * 2.2 + track.at(me.s + 8 + me.v * 0.32, far).kh * me.v * 2, -1, 1);
          me.input.gas = me.v < 62 ? 1 : 0;
        }
        if (full && me.sunT <= 0) {
          me.warmth = 1;
          me.boostHeld = false;
        }
        race.update(dt);
      }
      clip();
    },
  };
  const frame = document.createElement('div');
  el.append(frame);
  const box = () => {
    frame.style.cssText = `position:absolute;left:${rect.x - 3}px;top:${rect.y - 3}px;width:${rect.w}px;height:${rect.h}px;border:3px solid #e30000;border-radius:8px;box-sizing:content-box;box-shadow:0 0 40px #e3000066;opacity:0;pointer-events:none`;
  };
  box();
  addEventListener('resize', box);
  clip();
  game.mode = mode;
  await ui.unwipe();
  while (phase !== 'fly' && phase !== 'open') await nap(0.05);
  // the reveal. Bibi speaks while the car still drives itself and the sea is on both sides: by the time the car is the player's, the fort is in the way.
  // Her words are the only part of the display that is up before then (.hud.off.says in screens.css)
  await nap(1.3);
  race.director.fire('open');
  await nap(2.9);
  race.director.fire('sea');
  await nap(0.6);
  document.body.style.background = '';
  await nap(3.6);
  me.auto = false;
  race.override = null;
  app.input.enabled = true;
  for (const h of race.huds) h.visible?.(true);
  race.director.fire('yours');
  await nap(2.8);
  if (me.sunT <= 0) {
    full = true;
    race.huds[0]?.say?.('The egg is full. Press boost', { kind: 'hint', seconds: 6, boost: true });
  }
  const flew =
    me.sunT > 0 ||
    new Promise(r => {
      const off = bus.on('car:sunbird', e => {
        if (e.on) {
          off();
          r();
        }
      });
      nap(7.5).then(() => {
        off();
        r();
      });
    });
  await flew;
  full = false;
  if (me.sunT <= 0) {
    me.auto = true;
    me.warmth = 1;
    me.boostHeld = false;
    me.input.boost = true;
    await nap(0.2);
    me.auto = false;
  }
  // the name of the game, under the wings that it is named after. Nobody talks over it
  await nap(0.9);
  race.director.muted = true;
  ui.titleCard?.({ title: 'Turbo Dash: Sunbird', sub: 'A Liam Project', seconds: 3.4 });
  await nap(3.7);
  race.director.muted = false;
  await nap(1);
  removeEventListener('resize', fit);
  removeEventListener('resize', box);
  await ui.wipe('pwani');
  app.input.enabled = false;
  el.remove();
  gl.style.clipPath = '';
  game.clear();
}
