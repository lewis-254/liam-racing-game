// Whole places on their real tracks: dev/structures.html?view=city|street|harbour|station   &at=<control point>&d=<across>&variant=<name>&bare=1 (without my scenery)
//   __at(at, { d, h, look, fov })  the driver's view    __drive(from, metres per second)  moving    __lap(n) cost round the lap    __over(at, up, back, fov) film view
import * as THREE from 'three';
import { loadWorld } from '/src/world/world.js';
import { Track } from '/src/track/track.js';
import * as Sc from '/src/world/props/scenes.js';
import { quality } from '/src/core/quality.js';
export const props = {};
const PLACES = {
  city: {
    world: 'jiji',
    at: 10.2,
    dress: async ctx => [await Sc.cityStreet(ctx, { from: 9.2, to: 17 }), await Sc.expressway(ctx, { from: 21, to: 7.6 }), await Sc.skyline(ctx, {})],
  },
  street: { world: 'pwani', at: 10.4, dress: async ctx => [await Sc.oldTown?.(ctx, { from: 9.6, to: 14.8 })] },
  harbour: { world: 'pwani', at: 17.6, dress: async ctx => [await Sc.harbour?.(ctx, {})] },
  station: { world: 'nyika', at: 17.2, dress: async ctx => [await Sc.railway?.(ctx, {})] },
};
const view = name => async ctx => {
  const P = PLACES[name],
    { h, params, num, G } = ctx,
    st = h.stage;
  quality.set(params.get('q') || 'high');
  for (const o of h.scene.children) if (o.isMesh && /Plane|Circle/.test(o.geometry?.type)) o.visible = false;
  const def = (await import(`/src/world/${P.world}.js`)).default,
    build = def.build,
    t0 = performance.now();
  let mine = 0;
  def.build = async c => {
    await build.call(def, c);
    if (c.world.dressed || params.get('bare')) return;
    const a = performance.now();
    window.__batches = (await P.dress(c)).flatMap(o => (o ? Object.values(o).filter(b => b && b.items?.[0]?.prop) : []));
    mine = Math.round(performance.now() - a);
  };
  const w = await loadWorld(P.world, { stage: st, variant: params.get('variant') || undefined }),
    T = w.track,
    f = Track.frame(),
    cam = h.camera;
  h.manualCamera = true;
  cam.near = 0.3;
  cam.far = 9000;
  if (params.get('time')) window.__sky(params.get('time'));
  let s = 0,
    d = 0,
    speed = 0,
    still = null;
  const eye = new THREE.Vector3(),
    to = new THREE.Vector3();
  const pose = () => {
    if (still) {
      cam.position.copy(still[0]);
      cam.lookAt(still[1]);
      G.uPlayer.value.copy(still[1]);
      st.focus.copy(still[2] || still[1]);
      return;
    }
    T.at(s, f);
    eye.copy(f.p).addScaledVector(f.r, d).addScaledVector(f.u, 2.3).addScaledVector(f.t, -6.4);
    T.at(s + 16, f);
    to.copy(f.p)
      .addScaledVector(f.r, d * 0.8)
      .addScaledVector(f.u, 1.5);
    cam.up.set(0, 1, 0);
    cam.position.copy(eye);
    cam.lookAt(to);
    T.at(s + 10, f);
    const m = w.mirror ? w.mirror({ s, pos: f.p }) : w.v.mirror;
    st.setReflection(m ? (typeof m === 'object' ? m : { point: f.p, normal: f.u, amount: m }) : null);
    T.at(s, f);
    G.uPlayer.value.copy(f.p);
    st.focus.copy(f.p);
  };
  const lens = v => {
    cam.fov = v;
    cam.updateProjectionMatrix();
  };
  window.__at = (at, o = {}) => {
    still = null;
    speed = o.speed || 0;
    s = T.sAt(at);
    d = o.d || 0;
    lens(o.fov || 62);
    pose();
    w.update(0.016, { cameras: [cam] });
    return Math.round(s);
  };
  window.__over = (at, up = 30, back = 40, fov = 50, side = 0, ahead = 40, h2 = 4) => {
    T.at(T.sAt(at), f);
    const e = f.p.clone().addScaledVector(f.t, -back).addScaledVector(f.r, side);
    e.y += up;
    T.at(T.sAt(at) + ahead, f);
    still = [e, f.p.clone().add(new THREE.Vector3(0, h2, 0)), f.p.clone()];
    lens(fov);
    pose();
    w.update(0.016, { cameras: [cam] });
  };
  window.__drive = (at, v = 60) => {
    window.__at(at, { speed: v });
  };
  window.__world = w;
  window.__stage = st;
  window.__viewcam = cam;
  const gl = st.renderer.getContext(),
    px = new Uint8Array(4);
  window.__lap = (n = 24, from = 0, to2 = T.def.points.length) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const at = +lerp(from, to2, i / n).toFixed(2);
      window.__at(at);
      st.render(0.016);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const a = performance.now();
      for (let j = 0; j < 3; j++) {
        w.update(0.016, { cameras: [cam] });
        st.render(0.016);
      }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      out.push({ at, calls: st.stats.calls, k: Math.round(st.stats.tris / 1000), ms: +((performance.now() - a) / 3).toFixed(1) });
    }
    const by = q => [...out].sort((x, y) => y[q] - x[q]);
    return { calls: by('calls').slice(0, 3), tris: by('k').slice(0, 3), ms: by('ms').slice(0, 3), mid: by('k')[n >> 1] };
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  ctx.ticks.push((dt, t) => {
    if (speed) s += speed * dt;
    pose();
    w.update(dt, { cameras: [cam] });
  });
  window.__at(num('at', P.at), { d: num('d', 0) });
  return { loadMs: Math.round(performance.now() - t0), mineMs: mine, stats: () => st.stats };
};
export const views = Object.fromEntries(Object.keys(PLACES).map(k => [k, view(k)]));
/** What each named part of the world costs in this frame: [name, draw calls, thousand triangles], dearest first. */
window.__bill = (at, n = 14) => {
  if (at !== undefined) window.__at(at);
  const w = window.__world,
    st = window.__stage,
    go = () => {
      for (let i = 0; i < 2; i++) {
        w.update(0.016, { cameras: [window.__viewcam] });
        st.render(0.016);
      }
      let c = 0,
        t = 0;
      for (let i = 0; i < 6; i++) {
        st.render(0.016);
        c += st.stats.calls;
        t += st.stats.tris;
      }
      return [c / 6, t / 6];
    };
  const by = new Map();
  for (const o of w.group.children) {
    const k = o.name || o.type + ':' + (o.children[0]?.name || o.geometry?.type || '');
    (by.get(k) || by.set(k, []).get(k)).push(o);
  }
  const [c0, t0] = go(),
    out = [];
  for (const [k, L] of by) {
    const was = L.map(o => o.visible);
    L.forEach(o => {
      o.visible = false;
    });
    const [c, t] = go();
    L.forEach((o, i) => {
      o.visible = was[i];
    });
    out.push([k, Math.round(c0 - c), Math.round((t0 - t) / 1000)]);
  }
  return JSON.stringify({ all: [Math.round(c0), Math.round(t0 / 1000)], parts: out.sort((a, b) => b[2] - a[2]).slice(0, n) });
};
/** For each Batch near `at`: how many items stand at each level and what they add up to (thousand triangles, before mirrors and shadows). */
window.__levels = at => {
  if (at !== undefined) window.__at(at);
  const w = window.__world,
    st = window.__stage;
  w.update(0.016, { cameras: [window.__viewcam] });
  st.render(0.016);
  return JSON.stringify(
    (window.__batches || []).map(b => {
      const c = {};
      for (const it of b.items) {
        const L = it.prop.lods[it.lod];
        if (!L) continue;
        const g = L.geo || L.geometry,
          t = g.index ? g.index.count / 3 : g.attributes.position.count / 3,
          o = (c['L' + it.lod] ||= [0, 0]);
        o[0]++;
        o[1] += t / 1000;
      }
      for (const k in c) c[k][1] = Math.round(c[k][1]);
      return [b.group.name, c];
    }),
  );
};
