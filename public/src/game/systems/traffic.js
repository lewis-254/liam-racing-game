// Rush hour. Matatus, tuk-tuks, bodas, buses and lorries going about their evening on the same road.
// They keep to lanes, signal before they move over (matatus do not always bother) and brake for each other.
import * as THREE from 'three';
import { bus } from '../../core/bus.js';
import { clamp, damp, lerp, rng, sat } from '../../core/math.js';
import { Track } from '../../track/track.js';
import { Kit, propMaterial } from '../../world/kit.js';
import { G } from '../../render/shared.js';
import { GLOW } from '../../fx/glows.js';

const F = Track.frame(),
  L = new THREE.Vector3(),
  M = new THREE.Matrix4(),
  P = new THREE.Vector3(),
  Q = new THREE.Quaternion(),
  T = new THREE.Quaternion(),
  B = new THREE.Matrix4(),
  Z = new THREE.Vector3(),
  ONE = new THREE.Vector3(1, 1, 1),
  HIDE = new THREE.Matrix4().makeScale(0, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  X = new THREE.Vector3(1, 0, 0);
/** what drives here: half size (width, length) as in props/vehicles.js, mass, speed in m/s, share of the traffic, lamp: height of the rear lights */
export const KINDS = {
  matatu: { half: [1.06, 3.55], lamp: 0.95, mass: 2.6, v: [25, 32], share: 5, rude: 1, tall: 2.6 },
  car: { half: [0.88, 2.1], lamp: 0.76, mass: 1.3, v: [21, 28], share: 7, tall: 1.5 },
  tuktuk: { half: [0.64, 1.3], lamp: 0.62, mass: 0.6, v: [15, 19], share: 3, tall: 1.8 },
  boda: { half: [0.38, 1.0], lamp: 0.7, mass: 0.32, v: [22, 30], share: 3, rude: 0.6, tall: 1.7 },
  lorry: { half: [1.2, 4.12], lamp: 0.85, mass: 6, v: [16, 21], share: 2, tall: 3.4 },
  bus: { half: [1.25, 5.5], lamp: 0.85, mass: 7, v: [18, 23], share: 1.4, tall: 3.2 },
};
export const PAINTS = ['#e9e6df', '#c9ced6', '#7e1d1d', '#1f4a7a', '#2e2f36', '#d9a441', '#3f6d4e', '#8c8f97', '#b84a2a', '#f4f1ea'];

/** Simple stand-ins, used only if the detailed vehicles cannot be loaded. */
function plain(kind) {
  const k = new Kit(),
    {
      half: [w, l],
      tall,
    } = KINDS[kind],
    body = kind === 'matatu' ? '#ffb21a' : kind === 'lorry' ? '#3f6d8e' : kind === 'bus' ? '#2f7d5b' : kind === 'tuktuk' ? '#e0b322' : '#ffffff';
  k.paint(body, { gloss: 0.6 });
  k.box(w * 2, tall * 0.62, l * 2, { y: tall * 0.42, bevel: 0.16 });
  k.paint('#1b2030', { gloss: 0.9 });
  k.box(w * 1.86, tall * 0.3, l * 1.5, { y: tall * 0.82, bevel: 0.14 });
  k.paint('#ff2a1a', { glow: 1.6 });
  for (const x of [-0.7, 0.7]) k.box(0.26, 0.14, 0.06, { x: x * w, y: tall * 0.42, z: l + 0.01, bevel: 0.02 });
  k.paint('#fff2cc', { glow: 1.8 });
  for (const x of [-0.7, 0.7]) k.box(0.26, 0.16, 0.06, { x: x * w, y: tall * 0.4, z: -l - 0.01, bevel: 0.02 });
  k.paint('#15151a');
  for (const x of [-1, 1]) for (const z of [-0.62, 0.62]) k.cyl(0.34, 0.34, 0.24, { x: x * (w - 0.1), y: 0.34, z: z * l, rz: Math.PI / 2, seg: 12 });
  return { variants: [{ geometry: k.build(), material: propMaterial({ wind: 0 }) }] };
}

export default class Traffic {
  constructor(race, o = {}) {
    this.race = race;
    this.track = race.track;
    this.r = rng(race.cfg.seed || 31);
    this.n = o.count ?? (typeof race.cfg.traffic === 'number' ? race.cfg.traffic : 24);
    this.cars = [];
    this.lanes = [-0.75, -0.25, 0.25, 0.75];
    this.t = 0;
    this.honk = 0;
    const bag = [];
    for (const k in KINDS) for (let i = 0; i < KINDS[k].share * 2; i++) bag.push(k);
    this.bag = bag;
    for (let i = 0; i < this.n; i++) this.cars.push(this.make(i));
    this.group = new THREE.Group();
    race.world.group.add(this.group);
    this.ready = this.dress();
  }
  make(i) {
    const kind = this.bag[Math.floor(this.r() * this.bag.length)],
      K = KINDS[kind];
    return {
      i,
      kind,
      half: K.half,
      mass: K.mass,
      tall: K.tall,
      rude: K.rude || 0.1,
      cruise: lerp(K.v[0], K.v[1], this.r()),
      v: 0,
      s: 0,
      d: 0,
      y: 0,
      phi: undefined,
      psi: 0,
      lane: Math.floor(this.r() * 4),
      to: 0,
      blink: 0,
      push: 0,
      brake: 0,
      seed: this.r(),
      think: this.r() * 3,
      spin: 0,
      hit(a, rel) {
        this.wob = Math.min(1, rel / 12);
        this.shock = 1.2;
      },
    };
  }
  init(S) {
    S.traffic.push(...this.cars);
    const L = this.track.length;
    this.cars.forEach((c, i) => {
      c.s = this.track.wrap(160 + ((i + this.r() * 0.6) * (L - 220)) / this.n);
      c.to = c.lane;
      c.d = this.laneD(c.lane, c.s);
      c.v = c.cruise;
    });
  }
  laneD(l, s) {
    this.track.at(s, F);
    return this.lanes[clamp(l, 0, 3)] * (F.hw - 0.6);
  }
  /** One fleet draws them all: near ones in full detail, far ones simply, with lamps that work and light on the road at night. */
  async dress() {
    let lib = null;
    try {
      lib = await import('../../world/props/vehicles.js');
    } catch (e) {
      console.warn('[traffic]', e.message);
    }
    if (!lib?.Fleet) return this.standIns();
    const fleet = new lib.Fleet({ pools: this.n * 2 });
    for (const kind of new Set(this.cars.map(c => c.kind))) {
      const set = lib.traffic(kind),
        paints = lib.CAR_COLORS || PAINTS;
      for (const c of this.cars)
        if (c.kind === kind)
          c.it = fleet.add(set.props[Math.floor(c.seed * 97) % set.props.length], {
            q: new THREE.Quaternion(),
            color: set.variants[0].tint ? paints[Math.floor(c.seed * 991) % paints.length] : null,
            visible: false,
          });
    }
    this.fleet = fleet;
    this.group.add(fleet.group);
  }
  standIns() {
    this.sets = {};
    for (const kind of Object.keys(KINDS)) {
      const list = this.cars.filter(c => c.kind === kind);
      if (!list.length) continue;
      const v = plain(kind).variants[0],
        m = new THREE.InstancedMesh(v.geometry, v.material, list.length);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (kind === 'car') list.forEach((c, i) => m.setColorAt(i, new THREE.Color(PAINTS[Math.floor(c.seed * 991) % PAINTS.length])));
      this.group.add(m);
      this.sets[kind] = [{ mesh: m, list }];
    }
  }
  update(dt, S) {
    this.t += dt;
    const tr = this.track;
    for (const c of this.cars) {
      c.think -= dt;
      if (c.think <= 0) {
        c.think = 0.25 + this.r() * 0.2;
        this.mind(c, S);
      }
      c.shock = Math.max(0, (c.shock || 0) - dt);
      const want = c.shock > 0 ? c.v * 0.6 : Math.min(c.cruise * (this.pace || 1), c.limit ?? 1e9);
      const was = c.v;
      c.v += clamp(want - c.v, -16 * dt, 5 * dt);
      c.brake = damp(c.brake, was - c.v > 2 * dt ? 1 : 0, 6, dt);
      if (c.blink > 0) {
        c.blink -= dt;
        if (c.blink <= 0) c.lane = c.to;
      }
      const target = this.laneD(c.lane, c.s),
        slide = clamp((target - c.d) * 1.5, -3.4, 3.4);
      c.lat = damp(c.lat || 0, slide, 4, dt);
      c.push = damp(c.push || 0, 0, 2.2, dt);
      tr.at(c.s, F);
      c.d = clamp(c.d + (c.lat + c.push) * dt, -F.wl + c.half[0], F.wr - c.half[0]);
      c.psi = Math.atan2(c.lat + c.push * 0.5, Math.max(8, c.v)) + (c.wob || 0) * Math.sin(this.t * 17) * 0.16;
      c.wob = damp(c.wob || 0, 0, 2, dt);
      c.s = tr.wrap(c.s + (c.v * dt) / Math.max(0.3, 1 - F.kh * c.d));
    }
  }
  mind(c, S) {
    // brake for whoever is ahead in my lane, and sometimes change lanes
    let ahead = 1e9,
      vo = 0;
    for (const o of this.cars) {
      if (o === c) continue;
      const g = this.track.gap(c.s, o.s);
      if (g > 0 && g < 60 && Math.abs(o.d - c.d) < o.half[0] + c.half[0] + 0.5 && g < ahead) {
        ahead = g;
        vo = o.v;
      }
    }
    const room = ahead - c.half[1] - 5;
    c.limit = room < 30 ? Math.max(0, vo + (room - 7) * 0.5) : 1e9;
    if (c.blink > 0 || c.lane !== c.to) return;
    if ((room < 24 && this.r() < 0.3) || this.r() < 0.01) {
      const dir = this.r() < 0.5 ? -1 : 1,
        to = c.lane + dir;
      if (to < 0 || to > 3) return;
      const d = this.laneD(to, c.s);
      for (const o of [...this.cars, ...S.cars]) {
        if (o === c || o.out) continue;
        const g = this.track.gap(c.s, o.s),
          close = o.spec ? Math.max(0, o.v - c.v) * 0.9 : 6;
        if (g > -(9 + close) && g < 13 && Math.abs(o.d - d) < 2.4) return;
      }
      c.to = to;
      c.blink = c.rude > 0.5 ? 0.35 : 1.1;
    }
  }
  /** Where a car stands: P and Q */
  pose(c) {
    this.track.at(c.s, F);
    P.copy(F.p).addScaledVector(F.r, c.d).addScaledVector(F.u, c.y);
    Z.copy(F.t).negate();
    Q.setFromRotationMatrix(B.makeBasis(F.r, F.u, Z));
    T.setFromAxisAngle(Y, -c.psi);
    Q.multiply(T);
    T.setFromAxisAngle(Z.set(0, 0, 1), clamp(-c.psi * 0.4, -0.06, 0.06) + (c.wob || 0) * Math.sin(this.t * 13) * 0.05);
    Q.multiply(T);
  }
  /** Halos on the lamps of the cars you are coming up to. A light the size of a hand is easy to miss at this speed, and you need the warning. */
  lamps(race, p) {
    const g = race.app.fx?.glows;
    if (!g) return;
    const flash = (G.uTime.value * 1.5) % 1 >= 0.5;
    for (const c of this.cars) {
      const turn = c.it.turn,
        stop = c.brake > 0.3;
      if (!(turn && flash) && !stop) continue;
      const q = this.track.gap(p.s, c.s);
      if (q < -14 || q > 170) continue;
      this.pose(c);
      const K = KINDS[c.kind],
        big = Math.min(1.5, 0.62 + Math.max(0, q) * 0.008);
      for (const side of [-1, 1]) {
        const on = turn && flash && Math.sign(turn) === side;
        if (!on && !stop) continue;
        L.set(side * (c.half[0] - 0.16), K.lamp, c.half[1] + 0.06)
          .applyQuaternion(Q)
          .add(P);
        on ? g.face(GLOW.halo, L.x, L.y, L.z, big, 3.4, 1.35, 0.1) : g.face(GLOW.halo, L.x, L.y, L.z, big * 0.8, 2.6, 0.16, 0.08);
      }
    }
  }
  frame(dt, race) {
    const cam = race.live?.[0]?.position,
      p = race.session.player,
      far = () => cam && P.distanceToSquared(cam) > 490000;
    if (this.fleet) {
      for (const c of this.cars) {
        this.pose(c);
        const it = c.it;
        it.x = P.x;
        it.y = P.y;
        it.z = P.z;
        it.q.copy(Q);
        it.visible = !far();
        it.brake = c.brake;
        it.turn = c.blink > 0 ? Math.sign(c.to - c.lane) : 0;
      }
      if (race.live?.length) this.fleet.update(race.live);
      this.lamps(race, p);
    } else if (this.sets)
      for (const kind in this.sets)
        for (const { mesh, list } of this.sets[kind]) {
          list.forEach((c, i) => {
            this.pose(c);
            mesh.setMatrixAt(i, far() ? HIDE : M.compose(P, Q, ONE));
          });
          mesh.instanceMatrix.needsUpdate = true;
        }
    else return;
    this.honk -= dt;
    if (this.honk <= 0 && race.phase === 'race')
      for (const c of this.cars) {
        const g = this.track.gap(p.s, c.s);
        if (g > -6 && g < 12 && Math.abs(c.d - p.d) < 3.4 && p.v > c.v + 15) {
          this.honk = 2.5 + Math.random() * 3;
          if (c.kind === 'matatu') race.app.audio?.play('matatu', { gain: 0.5, pan: clamp((c.d - p.d) * 0.3, -0.8, 0.8) });
          break;
        }
      }
  }
  dispose() {
    this.group.removeFromParent();
    this.fleet?.dispose();
    for (const k in this.sets || {}) for (const { mesh } of this.sets[k]) mesh.dispose();
  }
}
