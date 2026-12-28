// Achieng's trick: her sound system throws a wall of bass back down the road. Drift, boost or fly through it and it lifts you; drive into it flat and it shoves you.
import * as THREE from 'three';
import { bus } from '../../core/bus.js';
import { GLSL_NOISE } from '../../render/shared.js';
import { Track } from '../../track/track.js';
import { clamp, sat, smooth } from '../../core/math.js';

const F = Track.frame(),
  P = new THREE.Vector3(),
  BARS = 26,
  WARN = 1.1;
// rest: how much longer between two walls. Then what running into one flat costs: speed kept, seconds held back and how much, warmth.
const LEVEL = {
  pole: { rest: 1.5, keep: 0.86, hold: 0.5, held: 0.72, cold: 0.06 },
  haraka: { rest: 1, keep: 0.8, hold: 0.7, held: 0.6, cold: 0.1 },
  moto: { rest: 0.9, keep: 0.74, hold: 0.9, held: 0.5, cold: 0.12 },
};
const VS = /* glsl */ `
attribute float aBar; uniform float uTime, uPow; varying vec2 vU; varying float vBar;
#include <fog_pars_vertex>
${GLSL_NOISE}
void main(){ vU = uv; vBar = aBar; vec3 p = position; float h = .35 + 1.0 * vnoise(vec2(aBar * .63, uTime * 7.)) + .9 * pow(vnoise(vec2(aBar * .21 + 9., uTime * 3.3)), 2.); p.y *= h * uPow; vec4 mvPosition = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;
const FS = /* glsl */ `
uniform float uTime, uPow; uniform vec3 uA, uB; varying vec2 vU; varying float vBar;
#include <fog_pars_fragment>
void main(){ float seg = smoothstep(.12, .24, fract(vU.y * 11.)) * smoothstep(1., .9, fract(vU.y * 11.)); float side = smoothstep(0., .1, vU.x) * smoothstep(1., .9, vU.x); vec3 c = mix(uB, uA, smoothstep(.1, 1., vU.y + .12 * sin(vBar * .5 + uTime * 6.))); float a = seg * side * uPow; gl_FragColor = vec4(c * (1.6 + 1.5 * vU.y) * a, a * .5);
#include <fog_fragment>
}`;

export default class Bass {
  constructor(race) {
    this.race = race;
    this.track = race.track;
    this.t = 8;
    this.state = 'rest';
    this.count = 0;
    this.L = LEVEL[race.cfg.difficulty] || LEVEL.haraka;
    this.rest = this.L.rest * (1 + 0.1 * (race.cfg.ease || 0));
    const g = new THREE.BufferGeometry(),
      pos = [],
      uv = [],
      bar = [],
      ix = [];
    for (let i = 0; i < BARS; i++) {
      const x0 = i / BARS - 0.5 + 0.004,
        x1 = (i + 1) / BARS - 0.5 - 0.004,
        b = i * 4;
      pos.push(x0, 0, 0, x1, 0, 0, x1, 2.7, 0, x0, 2.7, 0);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      bar.push(i, i, i, i);
      ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aBar', new THREE.Float32BufferAttribute(bar, 1));
    g.setIndex(ix);
    this.u = {
      uPow: { value: 0 },
      uA: { value: new THREE.Color('#ff3d9a') },
      uB: { value: new THREE.Color('#20e3a2') },
      fogColor: { value: new THREE.Color() },
      fogDensity: { value: 0 },
      fogNear: { value: 0 },
      fogFar: { value: 1 },
    };
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: VS,
        fragmentShader: FS,
        uniforms: this.u,
        fog: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        premultipliedAlpha: true,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        defines: { FOG_FADE: 1 },
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 6;
    race.world.group.add(this.mesh);
  }
  update(dt, S) {
    if (S.state !== 'race') {
      if (this.state === 'run' && (this.t = Math.min(this.t, 0.4) - dt) <= 0) this.state = 'rest';
      return;
    }
    const p = S.player,
      a = S.cars.find(c => c.persona?.champion) || S.cars.find(c => !c.isPlayer);
    if (!a) return;
    this.t -= dt;
    this.src = a;
    if (this.state === 'rest') {
      const g = this.track.gap(p.s, a.s);
      if (this.t <= 0 && Math.abs(g) > 14 && p.sunT <= 0) {
        this.state = 'warn';
        this.t = WARN;
        this.dir = g > 0 ? -1 : 1;
        bus.emit('hazard:warn', { kind: 'bass', s: a.s, d: 0, r: a.f.hw, time: WARN, pos: a.pos });
        this.race.app.audio?.play('bassWarn');
      }
    }
    // her sound system carries: however far apart you are, the wall starts close enough to reach you
    else if (this.state === 'warn') {
      if (this.t <= 0) {
        this.state = 'run';
        this.t = 4.2;
        const far = this.track.gap(p.s, a.s);
        this.s = this.track.wrap(this.dir < 0 ? p.s + Math.min(far, 150) - 4 : p.s + Math.max(far, -130) + 4);
        this.v = this.dir < 0 ? 6 : Math.max(a.v, p.v) + 42;
        this.fresh = true;
        this.done = false;
        this.rel = this.track.gap(p.s, this.s);
        bus.emit('hazard:strike', { kind: 'bass', r: a.f.hw, pos: a.pos });
      }
    } else {
      this.s = this.track.wrap(this.s + (this.dir < 0 ? Math.min(this.v, p.v * 0.25) : this.v) * dt);
      const rel = this.track.gap(p.s, this.s);
      if (!this.done && Math.sign(rel) !== Math.sign(this.rel) && Math.abs(rel) < 30) {
        this.done = true;
        this.meet(p);
        this.t = Math.min(this.t, 0.5);
      }
      this.rel = rel;
      if (this.t <= 0) {
        this.state = 'rest';
        this.count++;
        this.t = (Math.max(4.4, 8 - this.count * 0.4) + S.r() * 2) * this.rest;
      }
    }
  }
  meet(p) {
    const r = this.race,
      up = p.y > 1.1;
    if (p.drifting || p.boosting || p.sunT > 0 || up) {
      p.stats.dodges++;
      p.warm(0.12);
      if (p.drifting) p.charge += 0.5;
      r.huds[0]?.say('Rode the bass', { kind: 'good' });
      r.radio('bass');
      r.fxs[0].flash = Math.max(r.fxs[0].flash, 0.18);
    } else {
      const L = this.L;
      p.slowT = L.hold;
      p.slowK = L.held;
      p.v *= L.keep;
      p.warm(-L.cold);
      p.sp.heave.kick(2.2);
      p.sp.roll.kick(1.4);
      r.fxs[0].hit = 0.8;
      r.cams[0].hit(0.7);
      r.app.input?.rumble(0, 1, 0.4, 420);
      r.radio('bass-miss');
      r.huds[0]?.say('Drift or boost through it', { kind: 'bad' });
    }
  }
  frame(dt) {
    const { fx, audio } = this.race.app;
    if (this.fresh) {
      this.fresh = false;
      fx?.burst('bassRing', P.copy(this.src.pos), { size: 1, color: '#ff3d9a' });
      audio?.play('bassRing');
    }
    const on = this.state === 'run' ? smooth(0, 0.35, 4.2 - this.t) * smooth(0, 0.4, this.t) : 0;
    this.u.uPow.value = on;
    this.mesh.visible = on > 0.01;
    if (!this.mesh.visible) return;
    this.track.at(this.s, F);
    this.mesh.position
      .copy(F.p)
      .addScaledVector(F.u, 0.03)
      .addScaledVector(F.r, (F.wr - F.wl) / 2);
    this.mesh.scale.set(F.wl + F.wr, 1, 1);
    this.mesh.rotation.y = Math.atan2(-F.t.x, -F.t.z);
  }
  hud(o) {
    if (this.state === 'warn') {
      o.objective = 'Bass coming: drift or boost';
    }
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
