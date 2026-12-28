// The Stage owns the frame: scene, sun and shadows, sky, image-based light, mirrors, one or two views, and the post chain.
// Everything else in the game just adds objects to stage.scene and calls stage.render(dt). API: docs/CONTRACTS.md.
import * as THREE from 'three';
import { G, sharedFog } from './shared.js';
import { quality } from '../core/quality.js';
import { Post } from './post.js';
import { Sky, ATMOSPHERES, resolveAtmosphere, blendAtmosphere, toLinear } from './sky.js';
import { Sun, EnvMap, CarCube, Mirror, cloudTile, openCamera, aimFill } from './env.js';
export { ATMOSPHERES, turned } from './sky.js';
export { LAYER, hideFromMirror, hideFromCarCube, cameraOnly } from './env.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  ss = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
const _d = new THREE.Vector3(),
  _f = new THREE.Vector3(),
  _c = new THREE.Color();

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    }));
    r.autoClear = false;
    r.info.autoReset = false;
    r.toneMapping = THREE.NoToneMapping;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.setPixelRatio(1);
    r.setClearColor(0x000000, 1);
    this.shadows(r.shadowMap);
    this.scene = new THREE.Scene();
    this.scene.fog = sharedFog();
    this.scene.matrixWorldAutoUpdate = false; // matrices are updated once per frame, not once per pass
    this.focus = new THREE.Vector3();
    this.views = [];
    this.time = 0;
    this.scale = 1;
    this.adaptive = !navigator.webdriver;
    this.lost = false;
    this.onContextLost = this.onContextRestored = null;
    this.inset = null;
    this.away = [];
    this.star = null; // inset: something small to draw on top of the finished picture, { draw(stage, dt), free() }

    this.stats = { fps: 60, ms: 0, scale: 1, calls: 0, tris: 0 };
    this.state = [0, 1].map(() => ({
      prev: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      fresh: true,
      lit: 0,
      plane: null,
      camera: null,
      fx: null,
      mine: null,
      car: null,
      cars: [],
      dist: [],
      at: new THREE.Vector3(),
      vp: new THREE.Vector2(0.5, 0.5),
      sun: { x: 0, y: 0, k: 0, color: new THREE.Color() },
    }));
    this.sun = new Sun();
    this.sun.shadow.focus = this.focus;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
    this.scene.add(this.sun, this.hemi);
    this.post = new Post(r);
    this.sky = new Sky(r, this.post.passes);
    this.scene.add(this.sky.mesh);
    this.envMap = new EnvMap(this.post.passes, this.sky);
    this.scene.environment = this.envMap.texture;
    this.cube = new CarCube(r);
    this.mirror = new Mirror(r);
    this.tile = cloudTile(this.post.passes);
    this.timer = new GpuTimer(r.getContext());
    this.pace = new Pace();
    this.from = this.to = null;
    this.now = resolveAtmosphere({});
    this.blendT = this.blendS = 0;
    this.envAge = 0;
    this.wasBaking = false;
    this._lost = e => {
      e.preventDefault();
      this.lost = true;
      this.release();
      this.onContextLost?.();
    };
    this._back = () => this.restore();
    canvas.addEventListener('webglcontextlost', this._lost);
    canvas.addEventListener('webglcontextrestored', this._back);
    this.tier();
    this.resize();
    this.setAtmosphere({});
  }

  // ---- size and quality -------------------------------------------------------------------------------------------------
  tier() {
    const s = this.sun.shadow;
    s.mapSize.set(quality.shadow, quality.shadow);
    s.radius = quality.post >= 2 ? 2 : 1;
    s.free();
    this.cube.configure();
    this.mirror.free();
  }
  setQuality(t) {
    quality.set(t);
    this.tier();
    this.post.build();
    this.sky.configure();
    this.envMap.now();
    this.resize();
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth,
      h = this.canvas.clientHeight || innerHeight,
      p = Math.min((this.dp = devicePixelRatio || 1), this.fine || quality.dpr);
    this.w = w;
    this.h = h;
    this.pw = Math.max(2, Math.round(w * p));
    this.ph = Math.max(2, Math.round(h * p));
    this.renderer.setSize(this.pw, this.ph, false);
    this.layout = 0;
    this.pace.reset();
  }
  /** Buffers fit the largest view, so a split screen costs no more memory than a single one. */
  fit() {
    let w = 2,
      h = 2,
      k = 1;
    for (const v of this.views) {
      const r = v.rect || FULL;
      w = Math.max(w, Math.ceil(r[2] * this.pw));
      h = Math.max(h, Math.ceil(r[3] * this.ph));
      k = k * 17 + r[0] + r[1] * 3 + r[2] * 5 + r[3] * 11;
    }
    if (k !== this.layout) {
      this.layout = k;
      this.post.setSize(w, h, this.pw * this.ph > 2e6);
      for (const s of this.state) s.fresh = true;
    }
  }

  // ---- light ----------------------------------------------------------------------------------------------------------------
  /** preset: see docs/CONTRACTS.md, or the name of one of ATMOSPHERES. seconds > 0 blends every field from the current look. */
  setAtmosphere(preset, seconds = 0) {
    const to = resolveAtmosphere(typeof preset === 'string' ? ATMOSPHERES[preset] : preset);
    if (seconds > 0) {
      this.from = this.now === this.mixed ? structuredClone(this.now) : this.now;
      this.to = to;
      this.blendT = 0;
      this.blendS = seconds;
      return;
    }
    this.from = this.to = null;
    this.now = to;
    this.sky.set(to);
    this.sky.bakeNow();
    this.light();
    this.envMap.now();
  }
  /** For players who need it: lightning becomes one soft swell and white flashes stay faint. */
  set reducedFlashes(b) {
    this.sky.calm = this.post.calm = !!b;
  }
  get reducedFlashes() {
    return this.sky.calm;
  }
  get atmosphere() {
    return this.now;
  }
  get blending() {
    return !!this.to;
  }
  refreshEnvironment() {
    this.sky.set(this.now);
    this.light();
    this.envMap.now();
  }
  /** Write the current look (plus lightning) to the shared uniforms and the lights. */
  light() {
    const a = this.now,
      f = G.uFlash.value,
      g = G;
    const L = (k, c, up = 0) => {
      toLinear(c, g[k].value);
      if (f > 0 && up) {
        const v = g[k].value;
        v.r += 0.62 * f * up;
        v.g += 0.74 * f * up;
        v.b += 1.15 * f * up;
      }
    };
    L('uSkyZenith', a.zenith, 0.05);
    L('uSkyMid', a.mid, 0.1);
    L('uSkyHorizon', a.horizon, 0.12);
    L('uSkyGround', a.ground, 0.08);
    L('uSunCol', a.sunGlow);
    g.uSunDir.value.fromArray(a.sunDir);
    g.uSkyBand.value.fromArray(a.band);
    g.uSkyGlow.value.fromArray(a.glow);
    g.uFogDensity.value = a.fogD;
    g.uFogBase.value = a.fogBase;
    g.uFogFalloff.value = a.fogFall;
    g.uFogMax.value = a.fogMax;
    g.uWet.value = a.wet;
    g.uSnow.value = a.snow;
    g.uNight.value = a.night;
    g.uGlare.value = a.glare;
    const s = this.sun,
      h = this.hemi;
    s.position.fromArray(a.lightDir);
    toLinear(a.sunColor, s.color);
    s.intensity = a.sunInt;
    toLinear(a.ambSky, h.color);
    toLinear(a.ambGround, h.groundColor);
    h.intensity = a.ambInt;
    this.scene.environmentIntensity = a.env * (1 + f * 1.2);
    if (f > 0) {
      const I = s.intensity + f * 5.5;
      _c.setRGB(0.74, 0.84, 1.12);
      s.color.lerp(_c, (f * 5.5) / Math.max(I, 0.01));
      s.intensity = I;
      h.color.lerp(_c, Math.min(1, f * 0.8));
      h.intensity += f * 2.4;
    }
    const w = this.sky.wind,
      sh = g.uCloudSh.value;
    sh.x = w[0] * 0.00052;
    sh.y = w[1] * 0.00052;
    sh.z = 1 - 0.72 * a.cover;
    sh.w =
      quality.post > 0
        ? a.cShadow *
          0.62 *
          ss(0.06, 0.3, a.cover) *
          (1 - ss(0.66, 0.9, a.cover)) *
          ss(0.08, 0.3, a.lightDir[1]) *
          (1 - 0.8 * a.night) *
          (1 - Math.min(1, f))
        : 0;
  }
  /** plane = { point, normal, amount } or null. Call every frame while something wet is in view. view: 0 or 1 in split screen; leave it out to use the plane for both. */
  setReflection(plane, view = -1) {
    for (let i = 0; i < 2; i++) if (view < 0 || view === i) this.state[i].plane = plane && plane.amount > 0.003 ? plane : null;
  }

  // ---- the frame ------------------------------------------------------------------------------------------------------------
  render(dt = 1 / 60) {
    if (this.still) dt = 0; // photo mode: water, wind and clouds hold their breath as well
    const r = this.renderer;
    if (this.lost || !this.views.length) return;
    if ((devicePixelRatio || 1) !== this.dp) this.resize(); // a window dragged to a screen of another density is not resized, so nobody else would notice
    const t0 = performance.now();
    this.time += dt;
    G.uTime.value = this.time;
    this.fit();
    const cam0 = this.views[0].camera,
      T = this.timer;
    if (T.detail) T.poll();
    if (this.adaptive) this.scale = this.pace.step(t0, this.scale);
    T.begin('prep');
    // sky and light
    if (this.to) {
      this.blendT += dt;
      const x = Math.min(1, this.blendT / this.blendS);
      this.mixed = blendAtmosphere(this.from, this.to, this.blendS > 10 ? x : x * x * (3 - 2 * x), this.mixed);
      this.now = this.mixed;
      if (x >= 1) {
        this.now = this.to;
        this.from = this.to = null;
      }
      this.sky.set(this.now);
      this.envAge += dt;
      if (this.envAge > 0.25 || !this.to) {
        this.envAge = 0;
        this.envMap.begin();
      }
    }
    cam0.updateMatrixWorld();
    cam0.getWorldDirection(_f);
    this.sky.update(dt, _f);
    if (this.wasBaking && this.sky.state === 'idle') this.envMap.begin();
    this.wasBaking = this.sky.state !== 'idle';
    this.light();
    this.envMap.update();
    r.info.reset();
    this.scene.updateMatrixWorld();
    for (let i = 0; i < this.views.length; i++) {
      const v = this.views[i];
      v.ready?.(i);
      this.view(i, dt);
      v.done?.(i);
    }
    this.inset?.draw(this, dt);
    T.end();
    const S = this.stats,
      ms = performance.now() - t0;
    S.calls = r.info.render.calls;
    S.tris = r.info.render.triangles;
    S.scale = this.scale;
    S.cpu = S.cpu ? S.cpu + (ms - S.cpu) * 0.1 : ms;
    S.gpu = T.detail ? T.ms : 0;
    S.ms = S.cpu;
    if (this.t0) {
      const gap = t0 - this.t0;
      if (gap < 250) {
        this.gap = (this.gap || gap) + (gap - (this.gap || gap)) * 0.06;
        S.fps = 1000 / this.gap;
      }
    }
    this.t0 = t0;
  }
  view(i, dt) {
    const r = this.renderer,
      v = this.views[i],
      s = this.state[i] || this.state[0],
      cam = v.camera,
      R = v.rect || FULL,
      T = this.timer,
      scene = this.scene;
    const X = Math.round(R[0] * this.pw),
      Y = Math.round(R[1] * this.ph),
      W = Math.round((R[0] + R[2]) * this.pw) - X,
      H = Math.round((R[1] + R[3]) * this.ph) - Y;
    openCamera(cam);
    if (cam.isPerspectiveCamera && Math.abs(cam.aspect - W / H) > 0.002) {
      cam.aspect = W / H;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
    s.camera = cam;
    s.fx = v.fx || NOFX;
    this.follow(i, v, s, cam);
    this.lean(s);
    this.hero(s, cam, dt);
    this.aim(s, cam, dt);
    // the first pass of each view renders the shadows, fitted to this view; the others reuse them
    this.sun.shadow.view = cam;
    this.sun.shadow.focus = s.at;
    this.star = s.mine;
    r.shadowMap.needsUpdate = true;
    let mir = false;
    if (s.plane && quality.reflections) {
      T.split('mirror');
      this.twin(i, cam);
      try {
        mir = this.mirror.render(scene, i, cam, s.plane, W, H);
      } finally {
        for (const o of this.away) o.visible = true;
        this.away.length = 0;
      }
    }
    if (mir) this.mirror.use(i, s.plane.amount);
    else G.uReflOn.value = 0;
    T.split('scene');
    this.post.begin(Math.round(W * this.scale), Math.round(H * this.scale));
    r.render(scene, cam);
    if (!i) {
      T.split('cube');
      this.cube.update(scene, s.at, s.mine);
    } // after the shadows are drawn: the car is left out of this picture but still has to cast
    T.split('resolve');
    this.post.mark = T.detail ? n => T.split(n) : null;
    OUT[0] = X;
    OUT[1] = Y;
    OUT[2] = W;
    OUT[3] = H;
    // a view can bring its own printing press (photo mode): then the finished picture goes onto its paper first, and the press puts it on the canvas
    const paper = v.print?.paper(W, H);
    if (paper) OUT[0] = OUT[1] = 0;
    this.post.into = paper || null;
    this.post.end(s, this.now, OUT, this.time);
    this.post.into = null;
    if (paper) v.print.press(X, Y, W, H);
  }
  /** The car a view belongs to gets the crisp shadows and carries the live reflections; it and the cars near it stay sharp in the speed blur, they travel along with the camera.
   *  The game can name it (view.car: its root object or a Matrix4, null for none); left out, it is the car (a group called 'car-...') at G.uPlayer, or else the one
   *  standing where a chase camera would keep it. */
  follow(i, v, s, cam) {
    let c = v.car,
      best = 24;
    const auto = c === undefined,
      other = i ? this.state[0].mine : null,
      L = s.cars,
      D = s.dist;
    L.length = D.length = 0;
    if (auto) c = null;
    if (v.car !== null)
      for (const o of this.scene.children) {
        if (!o.visible || !o.name.startsWith('car-')) continue;
        _d.setFromMatrixPosition(o.matrixWorld);
        const gap = auto && !i ? _d.distanceToSquared(G.uPlayer.value) : 9;
        _d.applyMatrix4(cam.matrixWorldInverse);
        const z = -_d.z;
        if (auto && o !== other) {
          const k = gap < 4 ? gap - 1e3 - (o === s.mine ? 3 : 0) : z > 1 && z < 16 ? 3 * Math.abs(_d.x) + z - (o === s.mine ? 3 : 0) : 99;
          if (k < best) {
            best = k;
            c = o;
          }
        }
        if (z > -3 && z < 45) {
          let j = L.length;
          L.push(null);
          D.push(0);
          for (; j && D[j - 1] > z; j--) {
            L[j] = L[j - 1];
            D[j] = D[j - 1];
          }
          L[j] = o.matrixWorld;
          D[j] = z;
        } // nearest first
      }
    s.mine = c && !c.isMatrix4 ? c : null;
    s.car = s.mine ? c.matrixWorld : c;
    if (s.car) {
      s.at.setFromMatrixPosition(s.car);
      let j = L.indexOf(s.car);
      if (j < 0) {
        j = L.length;
        L.push(null);
      }
      for (; j; j--) L[j] = L[j - 1];
      L[0] = s.car;
    } else s.at.copy(this.focus);
  }
  /** On the low tier only the car a view belongs to throws a real shadow: the others keep the soft patch that every car carries under it (eight cars on a grid drew as many triangles into the shadow map as into the picture). */
  lean(s) {
    const low = quality.tier === 'low';
    for (const o of this.scene.children) {
      if (!o.name.startsWith('car-')) continue;
      const on = !low || !s.mine || o === s.mine;
      if ((o.userData.casts ?? true) === on) continue;
      o.userData.casts = on;
      o.traverse(m => {
        if (m.isMesh) {
          m.userData.cast ??= m.castShadow;
          m.castShadow = on && m.userData.cast;
        }
      });
    }
  }
  /** Shadows are drawn after a camera has picked what it shows and before it draws it. In that gap cars put on their light bodies: on low and medium all of them, on high all but the one you drive.
   *  A full body costs 40,000 triangles in every shadow map. Cars that only this one picture leaves out (see twin) cast as ever. */
  shadows(map) {
    const draw = map.render;
    map.render = (lights, scene, cam) => {
      if (!map.needsUpdate || scene !== this.scene) return draw.call(map, lights, scene, cam);
      const cars = quality.tier === 'ultra' ? NONE : scene.children,
        fine = quality.tier === 'high' ? this.star : null;
      for (const o of this.away) o.visible = true;
      for (const o of cars) if (o !== fine) o.userData.model?.shade(true);
      try {
        draw.call(map, lights, scene, cam);
      } finally {
        for (const o of cars) o.userData.model?.shade(false);
      }
    };
  }
  /** What a wet road shows of the cars on medium: those near by, with their light bodies. Ripples hide the difference, and it is the third time that every car is drawn. */
  twin(i, cam) {
    const mid = quality.tier === 'medium',
      twin = this.mirror.v[i]?.cam;
    if (twin) twin.userData.coarse = mid ? 7 : 1;
    if (!mid) return;
    for (const o of this.scene.children)
      if (
        o.visible &&
        o.name.startsWith('car-') &&
        _d.setFromMatrixPosition(o.matrixWorld).distanceToSquared(_f.setFromMatrixPosition(cam.matrixWorld)) > MIRRORED * MIRRORED
      ) {
        o.visible = false;
        this.away.push(o);
      }
  }
  /** The hero light on that car: near white with a breath of the sky in it. Comes and goes softly when a view changes cars. */
  hero(s, cam, dt) {
    const a = this.now,
      k = s.car ? 1 : 0;
    s.lit = s.fresh ? k : s.lit + (k - s.lit) * (1 - Math.exp(-5 * dt));
    toLinear(a.ambSky, _c);
    _c.multiplyScalar(1 / Math.max(_c.r, _c.g, _c.b, 0.01)).lerp(WHITE, 0.62);
    G.uFill.value.copy(_c).multiplyScalar(HERO * a.fill * s.lit);
    aimFill(cam, s.at, a.lightDir);
  }
  /** Where the camera is heading on screen (centre of the speed blur) and where the sun is (centre of the god rays). */
  aim(s, cam, dt) {
    const e = cam.matrixWorld.elements;
    _d.set(e[12], e[13], e[14]);
    if (s.fresh) {
      s.prev.copy(_d);
      s.vel.set(0, 0, 0);
      s.fresh = false;
    }
    _d.sub(s.prev);
    s.prev.set(e[12], e[13], e[14]);
    if (dt > 1e-4 && _d.lengthSq() < 900) {
      _d.multiplyScalar(1 / dt);
      s.vel.lerp(_d, 1 - Math.exp(-9 * dt));
    }
    const v = s.vel,
      sp = v.length();
    _f.set(-e[8], -e[9], -e[10]);
    const ahead = sp > 1 ? v.dot(_f) / sp : 1;
    if (sp > 2 && ahead > 0.35)
      _d.copy(v)
        .multiplyScalar(1 / sp)
        .lerp(_f, 1 - ss(0.35, 0.7, ahead));
    else {
      _d.copy(_f);
      if (Math.abs(_f.y) < 0.5) _d.y *= 0.3;
    }
    _d.multiplyScalar(1000).add(s.prev).project(cam);
    s.vp.set(clamp(_d.x * 0.5 + 0.5, -0.3, 1.3), clamp(_d.y * 0.5 + 0.5, -0.3, 1.3));
    const a = this.now,
      S = s.sun,
      moon = a.discInt <= 0 && a.moonDir && a.moonInt > 0,
      D = moon ? a.moonDir : a.sunDir;
    S.k = 0;
    if (a.rays <= 0) return;
    _d.set(D[0], D[1], D[2]);
    const z = _d.dot(_f);
    if (z < 0.12) return;
    _d.multiplyScalar(1000).add(s.prev).project(cam);
    const off = Math.max(Math.abs(_d.x), Math.abs(_d.y));
    S.x = _d.x * 0.5 + 0.5;
    S.y = _d.y * 0.5 + 0.5;
    S.k = a.rays * (1 - ss(1, 1.9, off)) * ss(0.12, 0.35, z) * 0.9;
    toLinear(moon ? a.moonColor : a.sunGlow, S.color);
  }

  // ---- loading, pictures, failure ------------------------------------------------------------------------------------------------
  /** Compile every shader and touch every pipeline now, so nothing hitches later. Call after the world is built. */
  async compile() {
    const v = this.views[0];
    if (!v || this.lost) return;
    const r = this.renderer;
    this.fit();
    openCamera(v.camera);
    this.scene.updateMatrixWorld();
    try {
      await r.compileAsync(this.scene, v.camera);
    } catch (e) {
      console.warn('[stage] compile', e);
    }
    if (this.lost) return;
    const off = [];
    this.scene.traverse(o => {
      if (o.frustumCulled) {
        off.push(o);
        o.frustumCulled = false;
      }
    });
    const k = this.scale,
      ad = this.adaptive;
    this.adaptive = false;
    this.scale = 0.1;
    this.post.warm = true;
    shadowKinds(this.scene);
    const hide = showKinds(this.scene);
    // whatever goes wrong in that one picture, the stage must come out of it as it went in: left at a tenth of its sharpness, the whole race was a blur
    try {
      this.render(0);
    } catch (e) {
      console.warn('[stage] compile', e);
    } finally {
      hide();
      this.post.warm = false;
      this.scale = k;
      this.adaptive = ad;
      for (const o of off) o.frustumCulled = true;
      for (const s of this.state) s.fresh = true;
      this.pace.reset();
    }
  }
  /** For photographs of any size: until the function it returns is called, render() draws this one view, w by h pixels large. */
  lend(view, w, h) {
    const { views, pw, ph, scale, adaptive, inset } = this;
    Object.assign(this, { views: [view], pw: w, ph: h, scale: 1, adaptive: false, inset: null, layout: 0 });
    return () => Object.assign(this, { views, pw, ph, scale, adaptive, inset, layout: 0 });
  }
  /** The current picture as a PNG blob. */
  snapshot(type = 'image/png', q) {
    this.render(0);
    return new Promise((ok, no) => this.canvas.toBlob(b => (b ? ok(b) : no(new Error('snapshot failed'))), type, q));
  }
  release() {
    this.inset?.free?.();
    this.post.free();
    this.sky.free();
    this.envMap.free();
    this.tile.dispose();
    this.cube.dispose();
    this.mirror.free();
    this.sun.shadow.free();
  }
  /** The graphics context came back after a loss: draw again everything that was baked. The game does not have to do anything. */
  restore() {
    this.lost = false;
    this.timer = new GpuTimer(this.renderer.getContext());
    this.tile = cloudTile(this.post.passes);
    this.tier();
    this.sky.restore();
    this.envMap.now();
    this.layout = 0;
    this.pace.reset();
    this.onContextRestored?.();
  }
  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this._lost);
    this.canvas.removeEventListener('webglcontextrestored', this._back);
    this.release();
    this.envMap.dispose();
    this.sky.dispose();
    this.post.dispose();
    this.sun.dispose();
    this.scene.environment = null;
    this.views = [];
    this.renderer.dispose();
  }
}
/** What an object brings along that changes the program that draws it. */
const shapeOf = o => {
  const g = o.geometry.attributes;
  return [!!o.isInstancedMesh, !!o.instanceColor, !!o.isBatchedMesh, !!o._colorsTexture, !!o.isSkinnedMesh, !!g.normal, !!g.color, !!g.uv].join();
};
const DEPTH = new Map(),
  THROWN = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
/** three.js draws all plain shadows with one shared material, and which program that asks for depends on what was drawn just before: a new order further along the road meant a new program there, a freeze.
 *  With a material for every kind of shadow the order no longer matters (nor does three.js have to look the program up again at every change of kind, in every frame). Those with holes in them already have their own. */
export function shadowKinds(scene) {
  scene.traverse(o => {
    const m = o.material;
    if (!o.isMesh || !o.castShadow || o.customDepthMaterial || !m || Array.isArray(m) || m.alphaTest > 0 || m.alphaToCoverage || m.displacementMap)
      return;
    const side = m.shadowSide ?? THROWN[m.side],
      key = [shapeOf(o), side, m.map?.channel ?? -1, m.alphaMap?.channel ?? -1].join();
    let d = DEPTH.get(key);
    if (!d) {
      d = new THREE.MeshDepthMaterial({ side });
      d.name = 'shadow ' + key;
      DEPTH.set(key, d);
    }
    o.customDepthMaterial = d;
  });
}
/** A program is only made (and handed to the graphics chip) when something first uses it. What is out of sight at the start, such as the animals further along the road and their shadows, would do that
 *  in the middle of the race. So for one picture, one of every kind is brought into view. Returns the function that hides them again. */
export function showKinds(scene) {
  const have = new Set(),
    wait = [],
    undo = [];
  const kinds = o => {
    const m = Array.isArray(o.material) ? o.material[0] : o.material,
      d = o.customDepthMaterial,
      shape = shapeOf(o),
      out = [m.uuid + shape];
    if (o.castShadow)
      out.push(
        'shadow' +
          shape +
          (d ? d.name + d.customProgramCacheKey() : [m.side, m.shadowSide, m.alphaTest > 0, !!m.alphaMap, !!m.map, m.wireframe].join()),
      );
    return out;
  };
  const walk = (o, seen) => {
    seen &&= o.visible;
    if ((o.isMesh || o.isPoints || o.isLine) && o.material) {
      const k = kinds(o);
      if (seen && o.count !== 0) for (const x of k) have.add(x);
      else wait.push([k, o]);
    }
    for (const c of o.children) walk(c, seen);
  };
  walk(scene, true);
  const set = (o, key, v) => {
    if (o[key] === v) return;
    const old = o[key];
    o[key] = v;
    undo.push(() => {
      o[key] = old;
    });
  };
  for (const [k, o] of wait) {
    if (k.every(x => have.has(x))) continue;
    for (const x of k) have.add(x);
    if (o.isInstancedMesh && !o.count) set(o, 'count', 1);
    for (let p = o; p; p = p.parent) {
      set(p, 'visible', true);
      if (p.isLOD) set(p, 'autoUpdate', false);
    }
  }
  return () => {
    for (const f of undo.reverse()) f();
  };
}
const FULL = [0, 0, 1, 1],
  OUT = [0, 0, 1, 1],
  NOFX = {},
  NONE = [],
  MIRRORED = 45,
  WHITE = new THREE.Color(1, 1, 1),
  HERO = 1.45;

/** Measures GPU time where the browser allows it. split(name) breaks the frame into parts when stage.timer.detail is on. */
class GpuTimer {
  constructor(gl) {
    this.gl = gl;
    this.x = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.pool = [];
    this.wait = [];
    this.q = null;
    this.ms = 0;
    this.detail = false;
    this.parts = {};
    this.sum = 0;
    this.id = 0;
  }
  begin(name) {
    if (!this.detail || !this.x || this.q || this.wait.length > 24) return;
    this.id++;
    this.open(name);
  }
  open(name) {
    const q = this.pool.pop() || { h: this.gl.createQuery() };
    q.name = name;
    q.id = this.id;
    this.gl.beginQuery(this.x.TIME_ELAPSED_EXT, q.h);
    this.q = q;
  }
  close() {
    this.gl.endQuery(this.x.TIME_ELAPSED_EXT);
    this.wait.push(this.q);
    this.q = null;
  }
  split(name) {
    if (!this.detail || !this.q) return;
    this.close();
    this.open(name);
  }
  end() {
    if (this.q) {
      this.q.last = true;
      this.close();
    }
  }
  poll() {
    const g = this.gl;
    while (this.wait.length) {
      const q = this.wait[0];
      if (!g.getQueryParameter(q.h, g.QUERY_RESULT_AVAILABLE)) break;
      const ms = g.getQueryParameter(q.h, g.QUERY_RESULT) / 1e6;
      this.wait.shift();
      this.pool.push(q);
      if (g.getParameter(this.x.GPU_DISJOINT_EXT)) {
        this.sum = 0;
        q.last = false;
        continue;
      }
      if (this.detail) (this.parts[q.name] || (this.parts[q.name] = [])).push(ms);
      this.sum += ms;
      if (q.last) {
        this.ms = this.ms ? this.ms + (this.sum - this.ms) * 0.12 : this.sum;
        this.sum = 0;
        q.last = false;
      }
    }
  }
}

/** Keeps 60 frames a second by changing how many pixels are rendered. It counts late frames rather than averaging, so one hitch never costs sharpness;
 *  it takes small steps down, waits before trying to come back up, waits longer each time that turns out to be a mistake,
 *  and if fewer pixels do not make things faster it gives them all back, and waits longer before it tries that again: 45 seconds, 90, then three minutes
 *  (where a screen shows 30 pictures a second whatever is drawn, the picture went soft for three seconds in every 49). */
export class Pace {
  constructor() {
    this.hold = 6;
    this.reset();
  }
  reset() {
    this.last = 0;
    this.wait = 1.5;
    this.good = this.fails = this.run = 0;
    this.share = -1;
    this.start = 1;
    this.upAt = -1e9;
    this.rest = 22.5;
    this.clear();
  }
  clear() {
    this.n = this.late = this.t = 0;
  }
  step(now, scale) {
    const gap = now - this.last;
    this.last = now;
    if (!(gap > 0) || gap > 300) {
      this.clear();
      return scale;
    }
    if (this.wait > 0) {
      this.wait -= gap / 1000;
      this.clear();
      return scale;
    }
    this.n++;
    this.t += gap;
    if (gap > 21.7) this.late++;
    const share = this.late / this.n;
    if (this.t > 600 && this.late > 5 && share > 0.4) return this.down(now, scale, share, 0.86);
    if (this.t < 2000) return scale;
    this.clear();
    if (share > 0.08) return this.down(now, scale, share, 0.94);
    this.good += 2;
    this.fails = 0;
    this.share = -1;
    if (this.good > 90) this.hold = Math.max(6, this.hold * 0.6);
    if (scale < 1 && this.good >= (this.run ? 2 : this.hold)) {
      this.good = 0;
      this.run++;
      this.upAt = now;
      this.wait = 0.3;
      return Math.min(1, scale * 1.06);
    }
    return scale;
  }
  down(now, scale, share, k) {
    this.clear();
    this.good = this.run = 0;
    this.wait = 0.4;
    if (now - this.upAt < 7000) {
      this.hold = Math.min(120, this.hold * 2);
      this.upAt = -1e9;
    }
    if (this.share < 0) this.start = scale;
    else if (share > this.share * 0.8) {
      if (++this.fails >= 3) {
        this.fails = 0;
        this.share = -1;
        this.wait = this.rest = Math.min(180, this.rest * 2);
        return this.start;
      }
    } else this.fails = 0;
    this.share = share;
    return Math.max(0.5, scale * k);
  }
}
