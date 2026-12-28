// Ahead of the dust: a wall of red dust follows you round the track. Behind it you lose heat and speed, and after a few seconds the run is over.
// Baraka drives with you and drops water barrels for the people behind; they bounce.
import * as THREE from 'three';
import { bus } from '../../core/bus.js';
import { GLSL_NOISE } from '../../render/shared.js';
import { Track } from '../../track/track.js';
import { clamp, damp, lerp, sat, smooth, rng } from '../../core/math.js';
import { Kit, propMaterial } from '../../world/kit.js';

const PACE = { pole: 0.62, haraka: 0.8, moto: 0.9 },
  F = Track.frame(),
  P = new THREE.Vector3(),
  Q = new THREE.Vector3(),
  M = new THREE.Matrix4(),
  QT = new THREE.Quaternion(),
  E = new THREE.Euler(),
  ONE = new THREE.Vector3(1, 1, 1),
  HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

// The wall: hundreds of big soft puffs that rise, roll and curl forward, lit by the sun, in front of a dark curtain. Drawn from back to front, which is always
// the right order because the camera is always ahead of it.
const WIDE = 1.08,
  R = 480,
  H = 140,
  PUFFS = 1100;
const PUFF_VS = /* glsl */ `
attribute vec4 aAt; attribute vec4 aSeed; uniform float uTime; varying vec2 vQ; varying vec4 vS; varying vec3 vR, vU2, vF; varying float vH, vD;
#include <fog_pars_vertex>
void main(){
  float h = fract(aSeed.x + uTime * aSeed.y), a = aAt.x + sin(uTime * .13 + aSeed.x * 40.) * .012, size = aAt.w * mix(.72, 1.22, smoothstep(0., .8, h));
  float curl = 16. * exp(-h * 7.) - 13. * sin(h * 3.1) + 30. * smoothstep(.55, 1., h), r = R0 - aAt.z + curl;
  vec4 mvPosition = modelViewMatrix * vec4(sin(a) * r, pow(h, .88) * H0 - 10. + aAt.y, R0 - cos(a) * r, 1.);
  float roll = aSeed.z * 6.283 + uTime * (aSeed.w - .5) * .22, c = cos(roll), s = sin(roll);
  vQ = position.xy; vS = vec4(aSeed.xzw, smoothstep(0., .07, h) * smoothstep(1., .82, h)); vH = h;
  vR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vU2 = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vF = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  mvPosition.xy += position.xy * size; vS.y = roll; vD = aAt.z / 34.; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const PUFF_FS = /* glsl */ `
uniform float uTime, uFlash; uniform vec3 uLit, uShade, uDeep; varying vec2 vQ; varying vec4 vS; varying vec3 vR, vU2, vF; varying float vH, vD;
#include <fog_pars_fragment>
${GLSL_NOISE}
void main(){
  float c = cos(vS.y), s = sin(vS.y); vec2 q = mat2(c, s, -s, c) * vQ; float r0 = length(vQ); if (r0 > 1.) discard;
  float n = fbm3(q * 1.7 + vS.x * 53.), r = r0 + (n - .44) * .55, a = smoothstep(.80, .62, r) * vS.w * smoothstep(12., 60., length(vFogView)); if (a < .012) discard;
  // each puff is a ball lit from the sun's side and from above; where it meets its neighbours it falls into shade
  vec2 e = vQ * 1.2; vec3 N = normalize(vR * (e.x + (n - .44) * 1.3) + vU2 * (e.y + (n - .44) * .9) + vF * sqrt(max(.05, 1. - dot(e, e)))), L = normalize(uSunDir + vU2 * .55 + vF * .25);
  float sun = smoothstep(.05, .95, dot(N, L) * .5 + .5), rim = smoothstep(.78, .30, r), up = N.y * .5 + .5;
  vec3 col = mix(uDeep, uShade, up * .55 + rim * .45); col = mix(col, uLit, sun * sun * (.35 + .65 * rim) * mix(1., .55, vD));
  col *= mix(.30, 1.1, smoothstep(-.05, .62, vH + up * .14)) * (.80 + .36 * vS.z) * mix(1.06, .60, vD); col += vec3(.8, .8, 1.) * uFlash * .8 * up;
  gl_FragColor = vec4(col, a * .96);
  #include <fog_fragment>
}`;
const BACK_VS = /* glsl */ `varying vec2 vU;\n#include <fog_pars_vertex>\nvoid main(){ vU = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`;
const BACK_FS = /* glsl */ `
uniform float uTime; uniform vec3 uDeep, uShade; varying vec2 vU;
#include <fog_pars_fragment>
${GLSL_NOISE}
void main(){ float n = fbm3(vec2(vU.x * 14., vU.y * 3. - uTime * .06)); float a = smoothstep(.84 + n * .16, .52 + n * .16, vU.y) * smoothstep(0., .1, vU.x) * smoothstep(1., .9, vU.x) * smoothstep(20., 90., length(vFogView)); if (a < .01) discard; gl_FragColor = vec4(mix(uDeep * .8, uShade, vU.y * .55 + n * .3), a);
#include <fog_fragment>
}`;
function wall() {
  const g = new THREE.Group(),
    r = rng(4242),
    fogU = () => ({ fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 }, fogNear: { value: 0 }, fogFar: { value: 1 } }),
    tone = () => ({
      uLit: { value: new THREE.Color('#ffc890').multiplyScalar(1.75) },
      uShade: { value: new THREE.Color('#b05a2c') },
      uDeep: { value: new THREE.Color('#4a1a0d') },
    });
  const back = new THREE.CylinderGeometry(R - 34, R - 26, H + 50, 48, 1, true, Math.PI - WIDE, WIDE * 2);
  back.translate(0, H / 2 - 5, R);
  const bm = new THREE.Mesh(
    back,
    new THREE.ShaderMaterial({
      vertexShader: BACK_VS,
      fragmentShader: BACK_FS,
      fog: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { ...fogU(), ...tone() },
    }),
  );
  bm.renderOrder = 2;
  bm.frustumCulled = false;
  g.add(bm);
  const q = new THREE.InstancedBufferGeometry();
  q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  q.setIndex([0, 1, 2, 0, 2, 3]);
  const at = [],
    seed = [];
  const list = [];
  for (let i = 0; i < PUFFS; i++) {
    const deep = Math.pow(r(), 0.8) * 34;
    list.push([
      deep,
      r.range(-WIDE, WIDE) * 0.97,
      r.range(-6, 6),
      (13 + 27 * Math.pow(r(), 1.7)) * (deep > 20 ? 1.35 : 1),
      r(),
      r.range(0.022, 0.046),
      r(),
      r(),
    ]);
  }
  list.sort((x, y) => y[0] - x[0]);
  for (const p of list) {
    at.push(p[1], p[2], p[0], p[3]);
    seed.push(p[4], p[5], p[6], p[7]);
  }
  q.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  q.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 4));
  q.instanceCount = PUFFS;
  const pm = new THREE.Mesh(
    q,
    new THREE.ShaderMaterial({
      vertexShader: PUFF_VS,
      fragmentShader: PUFF_FS,
      fog: true,
      transparent: true,
      depthWrite: false,
      defines: { R0: R.toFixed(1), H0: H.toFixed(1) },
      uniforms: { ...fogU(), ...tone() },
    }),
  );
  pm.frustumCulled = false;
  pm.renderOrder = 3;
  g.add(pm);
  return g;
}
function barrelProp() {
  const k = new Kit();
  k.paint('#1c6fb5', { gloss: 0.4 });
  k.lathe(
    [
      [0, 0],
      [0.33, 0],
      [0.36, 0.04],
      [0.36, 0.3],
      [0.38, 0.33],
      [0.36, 0.36],
      [0.36, 0.62],
      [0.38, 0.65],
      [0.36, 0.68],
      [0.36, 0.96],
      [0.33, 1],
      [0, 1],
    ],
    { seg: 16 },
  );
  k.paint('#fffdf6');
  k.lathe(
    [
      [0.364, 0.42],
      [0.366, 0.44],
      [0.366, 0.54],
      [0.364, 0.56],
    ],
    { seg: 16 },
  );
  return k.build();
}

/** how many to make this frame for so many a second: the same fire at 30 pictures a second as at 144 */
const per = (rate, dt) => {
  const x = rate * Math.min(dt, 0.05),
    n = Math.floor(x);
  return n + (Math.random() < x - n ? 1 : 0);
};
export default class Storm {
  constructor(race) {
    this.race = race;
    this.track = race.track;
    this.front = null;
    this.gap = 150;
    this.caught = 0;
    this.near = false;
    this.r = rng(77);
    this.t = 0;
    this.wall = wall();
    this.wall.name = 'storm'; // world/nyika/economy.js: the one thing the mirror is there for
    race.world.group.add(this.wall);
    this.dust = race.cfg.difficulty || 'haraka';
    const line = race.world.line,
      sp = line.speeds({ grip: 25, vmax: 84 }, {});
    let T = 0;
    for (let s = 0; s < this.track.length; s += 20) T += 20 / sp(s);
    this.base = (this.track.length / T) * (PACE[this.dust] || 0.8) * (1 - 0.03 * (race.cfg.ease || 0));
    this.barrels = Array.from({ length: 10 }, () => ({ on: false, r: 0.5, h: 1.1, gone: true, s: 0, d: 0, v: 0, roll: 0 }));
    this.bt = 9;
    this.mesh = new THREE.InstancedMesh(barrelProp(), propMaterial({ wind: 0 }), this.barrels.length);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.barrels.forEach((b, i) => this.mesh.setMatrixAt(i, HIDE));
    race.world.group.add(this.mesh);
  }
  init(S) {
    S.obstacles.push(...this.barrels);
    for (const b of this.barrels) b.onHit = c => this.knock(b, c);
  }
  update(dt, S) {
    if (S.state !== 'race') {
      this.bt = 1;
      this.drop(dt, S);
      return;
    } // what has been dropped rolls on, but nothing new comes
    const p = S.player;
    this.t += dt;
    if (this.front === null) this.front = p.progress - 170;
    // the wall slows a little when it is right behind you and hurries when you are far away: always there, rarely unfair
    const gap = p.progress - this.front,
      v = this.base * lerp(0.84, 1.16, smooth(25, 260, gap)) * (1 + 0.05 * sat(S.time / 90)) * smooth(0, 6, S.time);
    this.front += v * dt;
    if (gap > 300) this.front = p.progress - 300;
    this.gap = gap;
    if (gap < 0) {
      this.caught += dt;
      p.warm(-0.14 * dt);
      p.slowT = 0.1;
      p.slowK = 0.84;
      if (this.caught > 3.2) this.race.fail('storm');
      if (this.front > p.progress + 12) this.front = p.progress + 12;
    } else this.caught = Math.max(0, this.caught - dt * 1.5);
    if (gap < 55 && !this.near) {
      this.near = true;
      this.race.radio('storm-near');
    } else if (gap > 170 && this.near) {
      this.near = false;
      this.race.radio('storm-far');
    }
    for (const c of S.cars) if (!c.isPlayer) c.hurry = c.progress < this.front + 60 ? 1.12 : 1; // Baraka knows how to stay out of it
    this.drop(dt, S);
  }
  drop(dt, S) {
    const b = S.cars.find(c => !c.isPlayer),
      p = S.player;
    this.bt -= dt;
    const lead = b ? b.progress - p.progress : -1;
    if (this.bt <= 0 && lead > 25 && lead < 190) {
      const o = this.barrels.find(x => x.gone);
      if (o) {
        Object.assign(o, {
          gone: false,
          s: this.track.wrap(b.s - 5),
          d: clamp(b.d + this.r.range(-1, 1), -b.f.hw + 1, b.f.hw - 1),
          v: b.v * 0.42,
          vd: this.r.range(-1.6, 1.6),
          y: 1.1,
          vy: 2,
          life: 12,
          roll: 0,
          fly: 0,
          wet: null,
        });
        bus.emit('hazard:warn', { kind: 'barrel', s: o.s, d: o.d, r: 0.6, time: 1, pos: this.track.toWorld(o.s, o.d, 0.5, new THREE.Vector3()) });
      }
      this.bt = 5 + this.r() * 5;
    }
    for (const o of this.barrels) {
      if (o.gone && !o.fly) continue;
      o.life -= dt;
      o.v = Math.max(0, o.v - 5 * dt);
      o.s = this.track.wrap(o.s + o.v * dt);
      o.d += (o.vd || 0) * dt;
      o.vd *= 1 - 0.6 * dt;
      o.roll += ((o.v + Math.abs(o.vd) + 1.2) * dt) / 0.36;
      o.vy -= 21 * dt;
      o.y += o.vy * dt;
      if (o.y < 0 && !o.fly) {
        o.y = 0;
        o.vy = Math.abs(o.vy) > 2 ? -o.vy * 0.45 : 0;
      }
      if (o.life <= 0 || (o.fly && o.y < -2) || this.track.gap(S.player.s, o.s) < -40) {
        o.gone = true;
        o.fly = 0;
      }
    }
  }
  knock(b, c) {
    if (b.fly) return;
    b.gone = true;
    b.fly = 1;
    b.v = c.v * 1.25;
    b.vd = (b.d - c.d) * 6 || 3;
    b.vy = 7;
    b.life = 1.6;
    if (c.sunT <= 0) {
      c.v *= 0.86;
      c.warm(-0.05);
    }
    b.wet = c;
  }
  frame(dt, race) {
    const { fx, audio } = race.app,
      p = race.session.player,
      k = sat(1 - this.gap / 190);
    this.k = damp(this.k || 0, k, 2, dt);
    const front = this.front ?? p.progress - 170;
    // place the wall across the road, turning smoothly with it
    this.track.at(front, F);
    const yaw = Math.atan2(-F.t.x, -F.t.z);
    this.yaw = this.yaw === undefined ? yaw : this.yaw + Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * (1 - Math.exp(-1.6 * dt));
    this.wall.position.lerp(P.copy(F.p), this.set ? 1 - Math.exp(-5 * dt) : 1);
    this.set = true;
    this.wall.rotation.y = this.yaw;
    if (race.phase === 'race' || race.phase === 'after') {
      this.wt = (this.wt || 0) - dt;
      if (this.wt <= 0) {
        this.wt = 0.5;
        fx?.weather('sand', 0.35 + 0.65 * this.k, 1);
      }
      for (let i = per(60 * this.k, dt); i > 0; i--) {
        this.track.toWorld(p.s - 8 - Math.random() * 22, (Math.random() - 0.5) * 20, 0.4, Q);
        fx?.spawn('dust', Q.x, Q.y, Q.z, F.t.x * p.v * 1.1, 2 + Math.random() * 3, F.t.z * p.v * 1.1, {
          size: 3.4 + Math.random() * 3,
          life: 1.4,
          color: '#c9743e',
        });
      }
    }
    const f = race.views[0].fx,
      inside = sat(this.caught / 3.2),
      veil = smooth(14, -6, this.gap);
    if (race.phase !== 'after') {
      f.fade = damp(f.fade || 0, veil * 0.26 + inside * 0.34, 5, dt);
      f.fadeColor = '#b06232';
    }
    this.st = (this.st || 0) - dt;
    if (this.st <= 0 && this.k > 0.12 && race.phase === 'race') {
      this.st = 5.4;
      audio?.play('storm', { gain: 0.25 + 0.75 * this.k });
    }
    this.barrels.forEach((b, i) => {
      if (b.gone && !b.fly) {
        this.mesh.setMatrixAt(i, HIDE);
        return;
      }
      this.track.at(b.s, F);
      P.copy(F.p)
        .addScaledVector(F.r, b.d)
        .addScaledVector(F.u, Math.max(-1, b.y) + 0.37);
      E.set(0, Math.atan2(-F.t.x, -F.t.z), Math.PI / 2, 'YXZ');
      QT.setFromEuler(E).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.roll));
      this.mesh.setMatrixAt(i, M.compose(P, QT, ONE));
      if (b.wet) {
        fx?.burst('splash', P, { size: 1.1 });
        audio?.play('barrel');
        b.wet = null;
      }
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  hud(o) {
    o.bar = { label: 'Storm', value: sat(1 - this.gap / 240), danger: this.gap < 55 };
    if (this.caught > 0.3) {
      o.timer = Math.max(0, 3.2 - this.caught);
      o.timerDanger = true;
      o.objective = 'Get out of the dust';
    } else if (this.gap < 300) o.objective = o.objective || `${Math.max(0, Math.round(this.gap))} m ahead of the dust`;
  }
  result(extra) {
    extra.gap = Math.max(0, this.gap);
  }
  dispose() {
    this.wall.removeFromParent();
    this.wall.children.forEach(m => {
      m.geometry.dispose();
      m.material.dispose();
    });
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.dispose();
    this.race.app.fx?.weather(null, 0, 1);
  }
}
