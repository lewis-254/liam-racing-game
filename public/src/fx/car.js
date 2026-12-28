// Everything one car trails. Reads the CarSim fields and the model's measurements, writes nothing back.
import * as THREE from 'three';
import { G } from '../render/shared.js';
import { sat, smooth, damp, lerp } from '../core/math.js';
import { rnd, rr, r1, lin } from './common.js';
import { P, S, B } from './particles.js';
import { GLOW } from './glows.js';
import { RIBBON } from './ribbons.js';
import { SKID } from './skids.js';
import { WingRig, N as FEATHERS } from './wings.js';

const TIER = [
  null,
  { kind: S.sparkWhite, c: [0.75, 0.88, 1.15], n: 80 },
  { kind: S.sparkGold, c: [1.25, 0.78, 0.2], n: 105 },
  { kind: S.sparkFlame, c: [1.4, 0.42, 0.12], n: 125 },
];
const GOLD = [1, 0.66, 0.2],
  UNDER = { nganya: ['#7a5be0', '#20e3a2'], kivuli: ['#ff2a1a', '#ff2a1a'] };
const FINGER = [1, 4, 11],
  SILK = [1, 0.8, 0.6],
  WIDE = [1, 0.75, 0.55],
  ROSE = [1, 0.5, 0.7]; // which feathers the ribbons leave from, how bright, how wide
const _t = new THREE.Vector3();

export class CarFx {
  constructor(fx, model, sim, o = {}) {
    this.fx = fx;
    this.model = model;
    this.sim = sim;
    this.w = model.wheels.map(() => ({ skid: fx.skids.open(), x: 0, y: 0, z: 0, has: false, acc: 0, acc2: 0, heat: 0 }));
    this.heat = [fx.ribbons.open(RIBBON.heat), fx.ribbons.open(RIBBON.heat)];
    this.vap = [fx.ribbons.open(RIBBON.air), fx.ribbons.open(RIBBON.air)];
    this.gold = [];
    for (let i = 0; i < 6; i++) this.gold.push(fx.ribbons.open(RIBBON.gold));
    this.rig = new WingRig(fx.wings);
    this.tier = 0;
    this.air = 0;
    this.vy = 0;
    this.boost = 0;
    this.flame = 0;
    this.pop = 0;
    this.gear = sim.gear;
    this.sun = 0;
    this.sunGlow = 0;
    this.draft = 0;
    this.scrape = 0;
    this.acc = [0, 0, 0, 0, 0, 0];
    this.seed = rnd() * 9;
    this.nova = -1;
    this.under = o.underglow ? [lin(o.underglow), lin(o.underglow)] : UNDER[model.id] ? UNDER[model.id].map(lin) : null;
    this.gone = false;
    this.surge = 0;
    this.swim = false;
    this.hop = -1;
    this.silk = new Float32Array(18);
    this.sv = new THREE.Vector3();
    this.ends = [0, 0];
    const tl = model.lamps && model.lamps.tail;
    if (tl)
      for (let i = 0; i < tl.length; i++) {
        if (tl[i].x < tl[this.ends[0]].x) this.ends[0] = i;
        if (tl[i].x > tl[this.ends[1]].x) this.ends[1] = i;
      } // the two outermost lamps draw the trails
  }
  /** Call after the model has been posed for this frame and before fx.update. */
  update(dt) {
    const { fx, model, sim, w } = this;
    if (this.gone || dt <= 0) return;
    const root = model.root;
    root.updateWorldMatrix(true, false);
    const m = root.matrixWorld.elements,
      px = m[12],
      py = m[13],
      pz = m[14],
      near = fx.air.near(px, py, pz);
    const shown = root.visible,
      q = fx.q,
      lod = !shown ? 0 : near < 8100 ? 1 : near < 40000 ? 0.45 : near < 160000 ? 0.15 : 0,
      t = fx.air.time,
      night = fx.night;
    const rx = m[0],
      ry = m[1],
      rz = m[2],
      ux = m[4],
      uy = m[5],
      uz = m[6],
      bx = m[8],
      by = m[9],
      bz = m[10]; // right, up, back
    const mine = sim.isPlayer;
    fx.particles.crowd = mine ? 0 : 1;
    const vx = sim.vel.x,
      vy = sim.vel.y,
      vz = sim.vel.z,
      speed = sim.speed,
      slip = Math.abs(sim.slip),
      ground = sim.grounded,
      D = model.dims,
      tyre = clampW(D.width);
    model.body.updateWorldMatrix(false, false);
    const bm = model.body.matrixWorld.elements;
    if (sim.isPlayer && night > 0.05 && shown) this._headlights(bm, night);

    /* ---------------- wheels: marks, smoke, dust, water, snow */
    const sf = fx.surf[sim.surface] || fx.surf.asphalt,
      hard = sf.hard,
      wet = Math.max(sim.wet || 0, sim.surface === 'water' ? 1 : 0, hard ? G.uWet.value : 0),
      bk = sim.brake,
      launch = sim.throttle > 0.7 && speed < 9 && speed > 0.3 ? 1 - speed / 9 : 0;
    for (let i = 0; i < 4; i++) {
      const W = model.wheels[i],
        h = w[i],
        wy = sim.wheelY ? sim.wheelY[i] || 0 : 0,
        cx = px + rx * W.x + bx * W.z,
        cy = py + ry * W.x + by * W.z,
        cz = pz + rz * W.x + bz * W.z,
        rear = !W.front;
      if (!h.has || Math.abs(cx - h.x) + Math.abs(cz - h.z) > 14) {
        h.x = cx;
        h.y = cy;
        h.z = cz;
        h.has = true;
        if (h.skid.slot >= 0) fx.skids.lift(h.skid);
        h.skid.slot = -1;
      }
      if (ground && lod > 0.1) {
        // how hard this tyre is working
        const bite = hard
          ? Math.max(smooth(0.1, 0.42, slip) * (rear ? 1 : 0.55), smooth(0.8, 1, bk) * smooth(9, 26, speed) * 0.42, rear ? launch * 0.8 : 0)
          : Math.min(1, 0.35 + slip * 1.6 + bk * 0.4) * smooth(1, 6, speed);
        const ty = hard && wet > 0.35 ? SKID.wet : sf.skid;
        if (near < (ty === SKID.wet && !mine ? 1600 : 14400)) {
          if (ty >= 0 && (rear || hard))
            fx.skids.push(
              h.skid,
              ty,
              cx,
              cy,
              cz,
              rx * tyre,
              ry * tyre,
              rz * tyre,
              ty === SKID.wet ? wet * smooth(8, 25, speed) : ty === SKID.light ? smooth(4, 18, speed) : bite,
            );
        } else if (h.skid.slot !== -1) fx.skids.lift(h.skid);
        this._tyre(h, i, rear, sf, cx, cy, cz, bite, wet, slip, speed, lod * fx.thick * (mine ? 1 : 0.6), dt, D);
      } else if (h.skid.slot !== -1) fx.skids.lift(h.skid);
      // brakes that have been used hard glow through the wheel
      h.heat = damp(h.heat, W.front ? smooth(0.35, 1, bk) * smooth(14, 40, speed) : 0, bk > 0.3 ? 1.3 : 0.7, dt);
      if (h.heat > 0.03 && near < 2500 && shown) {
        const sx = W.x < 0 ? -1 : 1,
          off = W.x + sx * 0.03,
          R = W.r * 0.66,
          Y = W.r + wy,
          g = h.heat * h.heat;
        fx.glows.flat(
          GLOW.disc,
          px + rx * off + ux * Y + bx * W.z,
          py + ry * off + uy * Y + by * W.z,
          pz + rz * off + uz * Y + bz * W.z,
          bx * R,
          by * R,
          bz * R,
          ux * R,
          uy * R,
          uz * R,
          3.4 * g,
          0.55 * g,
          0.06 * g,
        );
      }
      h.x = cx;
      h.y = cy;
      h.z = cz;
    }

    /* ---------------- into the water: it leaves in two curling sheets, one each side of the nose */
    const swim = ground && sim.surface === 'water';
    if (swim && !this.swim && lod && speed > 9) this._enter(sat(speed / 48), m, D, vx, vz, lod * fx.thick * (mine ? 1 : 0.6));
    if (ground) this.swim = swim;

    /* ---------------- drift sparks */
    const tier = sim.drifting ? sim.driftTier : 0;
    if (lod && tier > this.tier) this._pop(tier, m, D);
    if (lod && this.tier && !sim.drifting) this._release(this.tier, m, D);
    this.tier = tier;
    if (tier && ground && lod) {
      const T = TIER[tier],
        out = -sim.driftDir,
        n = T.n * lod * q * dt * (0.7 + 0.5 * sim.driftCharge) * (mine ? 1 : 0.45);
      let pw = 0.75 + 0.25 * Math.sin(t * 47 + this.seed) * Math.sin(t * 31);
      for (let i = 0; i < 4; i++) {
        const W = model.wheels[i];
        if (W.front) continue;
        const h = w[i],
          x = h.x,
          y = h.y + 0.05,
          z = h.z;
        let k = this._count(i, n);
        while (k-- > 0) {
          const f = rnd(),
            a = rr(0.5, 1),
            up = rr(1, 5.2) * a,
            bk2 = rr(1.5, 9),
            sd = out * rr(-0.5, 6.5) * a;
          fx.particles.spark(
            T.kind,
            x + vx * dt * -f,
            y,
            z + vz * dt * -f,
            vx * 0.62 + bx * bk2 + rx * sd + ux * up,
            vy * 0.6 + by * bk2 + ry * sd + uy * up,
            vz * 0.62 + bz * bk2 + rz * sd + uz * up,
            rr(0.7, 1.3),
            rr(0.7, 1.3),
            null,
            1,
            0.05,
            ux,
            uy,
            uz,
            -f * dt,
          );
        }
        fx.glows.face(
          GLOW.flare,
          x + bx * 0.1,
          y + 0.03,
          z + bz * 0.1,
          0.42 + 0.1 * tier,
          T.c[0] * 1.5 * pw,
          T.c[1] * 1.5 * pw,
          T.c[2] * 1.5 * pw,
          0,
          0.8,
        );
        const R = 1.1 + 0.25 * tier;
        fx.glows.flat(
          GLOW.pool,
          x + bx * 0.3,
          y,
          z + bz * 0.3,
          rx * R,
          ry * R,
          rz * R,
          bx * R * 1.3,
          by * R * 1.3,
          bz * R * 1.3,
          T.c[0] * 0.5 * pw,
          T.c[1] * 0.5 * pw,
          T.c[2] * 0.5 * pw,
        );
      }
      const X = px + bx * D.wheelbase * 0.5,
        Y = py + 0.3,
        Z = pz + bz * D.wheelbase * 0.5,
        l = (0.8 + tier * 0.35) * pw;
      fx.air.light(X, Y, Z, 1.6, T.c[0] * l, T.c[1] * l, T.c[2] * l);
      fx.lamp(X, Y + 0.2, Z, T.c[0], T.c[1], T.c[2], 5 + tier * 4);
      if (this.hop >= 0) {
        this.hop += dt;
        const u = this.hop / 0.34,
          R = 2 + 0.45 * tier,
          g = 1.7;
        if (u >= 1) this.hop = -1;
        else
          for (let i = 0; i < 4; i++)
            if (!model.wheels[i].front) {
              const h = w[i];
              fx.glows.flat(
                GLOW.shock,
                h.x,
                h.y + 0.03,
                h.z,
                rx * R,
                ry * R,
                rz * R,
                bx * R,
                by * R,
                bz * R,
                T.c[0] * g,
                T.c[1] * g,
                T.c[2] * g,
                this.seed + i,
                u,
              );
            }
      } // the new tier runs out over the road as a ring of light
      if (tier === 3) {
        let k = this._count(4, 34 * lod * q * dt);
        while (k-- > 0) {
          const h = w[rnd() < 0.5 ? 2 : 3];
          fx.particles.puff(
            P.flame,
            h.x + r1() * 0.1,
            h.y + 0.12,
            h.z + r1() * 0.1,
            vx * 0.82 + bx * 2 + r1(),
            1.2 + rnd(),
            vz * 0.82 + bz * 2 + r1(),
            rr(0.6, 1),
            rr(0.7, 1.1),
            null,
            0.8,
            h.y,
          );
        }
      }
    }

    /* ---------------- exhaust */
    const b = sim.boostAmt,
      sun = sim.sunbird > 0;
    if (sim.gear > this.gear && sim.rpm > 0.55 && speed > 12) this.pop = 0.1;
    this.gear = sim.gear;
    if (this.pop > 0) this.pop -= dt;
    const want = Math.max(b, sun ? 1 : 0, sat(sim.kick || 0) * 0.8, this.pop > 0 ? 0.34 : 0);
    if (b > 0.15 && this.boost <= 0.15 && lod) this._ignite(bm, m, D);
    this.boost = b;
    this.flame = damp(this.flame, want, want > this.flame ? 26 : 9, dt);
    this.surge *= Math.exp(-5.5 * dt);
    if (this.flame > 0.02 && lod) {
      const F = this.flame,
        flick = 1 + 0.1 * Math.sin(t * 61 + this.seed) + 0.07 * Math.sin(t * 97),
        ex = model.exhausts,
        dx = bx,
        dy = by,
        dz = bz;
      for (let i = 0; i < ex.length; i++) {
        const e = ex[i],
          x = bm[0] * e.x + bm[4] * e.y + bm[8] * e.z + bm[12],
          y = bm[1] * e.x + bm[5] * e.y + bm[9] * e.z + bm[13],
          z = bm[2] * e.x + bm[6] * e.y + bm[10] * e.z + bm[14];
        fx.jets.add(
          x,
          y,
          z,
          dx,
          dy,
          dz,
          (0.5 + 2 * F + 1.3 * this.surge) * flick,
          (0.1 + 0.085 * F) * (1 + 0.4 * this.surge),
          0.4 + 0.75 * F,
          this.seed + i * 2.3,
          this.sun * 0.75,
        );
        fx.glows.face(GLOW.halo, x + dx * 0.3, y + dy * 0.3, z + dz * 0.3, 0.5 + 0.5 * F, 0.42 * F * flick, 0.15 * F * flick, 0.035 * F * flick);
        let k = this._count(5, 9 * F * lod * q * dt);
        while (k-- > 0)
          fx.particles.spark(
            S.ember,
            x + dx * rr(0.4, 1.4),
            y,
            z + dz * rr(0.4, 1.4),
            vx * 0.8 + dx * 4 + r1() * 1.5,
            rr(0.2, 1.6),
            vz * 0.8 + dz * 4 + r1() * 1.5,
            rr(0.6, 1.1),
            rr(0.3, 0.7),
            null,
            1,
            1,
          );
      }
      const e = D.length * 0.5 + 1.1,
        X = px + bx * e,
        Y = py + by * e,
        Z = pz + bz * e,
        k = F * flick * lerp(0.2, 0.26, night) * (1 + this.surge);
      fx.glows.flat(GLOW.pool, X, Y + 0.02, Z, rx * 2.3, ry * 2.3, rz * 2.3, bx * 3.6, by * 3.6, bz * 3.6, 1.1 * k, 0.4 * k, 0.07 * k);
      fx.air.light(X, Y + 0.5, Z, 2.4, 2.1 * F, 0.85 * F, 0.2 * F);
      fx.lamp(X, Y + 1.05, Z, 1, 0.45, 0.12, lerp(5, 8, night) * F * (1 + 0.8 * this.surge));
    }

    /* ---------------- lamps, hot trails, vapour, underglow */
    const au = sim.carId === 'kivuli' ? model.s?.gold || 0 : 0,
      tl = model.lamps && model.lamps.tail,
      lit = shown && near < 40000 && tl ? Math.max(bk * 0.9, night * 0.4) : 0;
    if (tl) {
      const hot = Math.max(sim.boostAmt, sun ? 1 : 0, night * smooth(30, 62, speed) * 0.32);
      for (let i = 0; i < tl.length; i++) {
        const e = tl[i],
          x = bm[0] * e.x + bm[4] * e.y + bm[8] * e.z + bm[12],
          y = bm[1] * e.x + bm[5] * e.y + bm[9] * e.z + bm[13],
          z = bm[2] * e.x + bm[6] * e.y + bm[10] * e.z + bm[14];
        if (lit > 0.02)
          fx.glows.face(
            GLOW.flare,
            x + bx * 0.05,
            y,
            z + bz * 0.05,
            0.34 + 0.22 * bk,
            1.5 * lit,
            lerp(0.16, 0.75, au) * lit,
            lerp(0.05, 0.12, au) * lit,
            0,
            0.7,
          );
        if (i === this.ends[0] || i === this.ends[1]) {
          const h = this.heat[i === this.ends[0] ? 0 : 1];
          if (hot > 0.06 && lod === 1 && speed > 10) {
            const k = hot * 0.5;
            fx.ribbons.push(h, x, y, z, 0.5 + 0.5 * hot, (sun ? 1.6 : 1.5) * k, (sun ? 0.8 : 0.34) * k, (sun ? 0.22 : 0.07) * k, vx, vy, vz);
          } else if (h.on) fx.ribbons.cut(h);
        }
      }
      if (lit > 0.1 && night > 0.1) {
        const e = D.length * 0.5 + 0.8,
          k = lit * night * 0.11;
        fx.glows.flat(
          GLOW.pool,
          px + bx * e,
          py + by * e,
          pz + bz * e,
          rx * 2.1,
          ry * 2.1,
          rz * 2.1,
          bx * 2.6,
          by * 2.6,
          bz * 2.6,
          k,
          lerp(0.045, 0.5, au) * k,
          lerp(0.02, 0.08, au) * k,
        );
      }
    }
    const vap = !ground && this.air > 0.3 && lod === 1 ? smooth(0.3, 0.9, this.air) * smooth(22, 48, speed) : 0;
    for (let i = 0; i < 2; i++) {
      const h = this.vap[i];
      if (vap > 0.02) {
        const sx = i ? 1 : -1,
          X = sx * D.width * 0.46,
          Y = D.height * 0.7,
          Z = D.length * 0.46;
        fx.ribbons.push(
          h,
          px + rx * X + ux * Y + bx * Z,
          py + ry * X + uy * Y + by * Z,
          pz + rz * X + uz * Y + bz * Z,
          vap,
          0.2 * vap,
          0.22 * vap,
          0.24 * vap,
          vx,
          vy,
          vz,
        );
      } else if (h.on) fx.ribbons.cut(h);
    }
    if (this.under && shown && near < 22500) {
      const k = (0.35 + 0.65 * night) * (1 + 0.25 * Math.sin(t * 5.2)),
        a = this.under[0],
        c = this.under[1],
        u = 0.5 + 0.5 * Math.sin(t * 1.9),
        X = D.width * 0.95,
        Z = D.length * 0.78;
      fx.glows.flat(
        GLOW.under,
        px,
        py,
        pz,
        rx * X,
        ry * X,
        rz * X,
        bx * Z,
        by * Z,
        bz * Z,
        lerp(a[0], c[0], u) * k,
        lerp(a[1], c[1], u) * k,
        lerp(a[2], c[2], u) * k,
      );
    }

    /* ---------------- slipstream */
    this.draft = damp(this.draft, mine ? sim.draft || 0 : 0, 7, dt);
    this.whip = (this.whip || 0) * Math.exp(-2.4 * dt);
    const wind = Math.max(this.draft, this.whip); // whip: set to 1 by a near miss (listen.js)
    if (wind > 0.03 && near < 3600 && shown) fx.draft.add(m, D, sat(wind), speed);

    /* ---------------- walls */
    const sc = sim.scrape;
    if (sc && sc.side && sc.force > 0.02 && lod) this._scrape(sc.side, sat(sc.force), m, D, vx, vy, vz, speed, dt, lod * q, night);

    /* ---------------- leaving the ground and coming back to it */
    if (!ground) {
      this.air += dt;
      this.vy = Math.min(vy, this.vy);
    } else {
      if (this.air > 0.2 && lod) this._land(sat(-this.vy / 11 + this.air * 0.12), sf, m, D, vx, vz, wet, lod * fx.thick * (mine ? 1 : 0.6));
      this.air = 0;
      this.vy = 0;
    }

    /* ---------------- the Sunbird */
    if (sun && !this.sun && shown) {
      this.rig.ignite();
      this.nova = 0;
      fx.bursts.ignite(px, py, pz, vx, vy, vz, 1);
    } else if (!sun && this.sun) {
      this.rig.release();
      this._burnOff(vx, vz);
    }
    this.sun = sun ? 1 : 0;
    if (this.rig.live && shown) this._sunbird(dt, m, D, lod * q, vx, vy, vz, speed, near);
    else for (const h of this.gold) if (h.on) fx.ribbons.cut(h);
    if (this.nova >= 0) this._nova(dt, m, shown);
    fx.particles.crowd = 0;
  }
  /** The flash of ignition rides along with the car: a sun at its heart, rays, and a ring of light running out over the road. */
  _nova(dt, m, shown) {
    this.nova += dt;
    const u = this.nova / 0.75;
    if (u >= 1) {
      this.nova = -1;
      return;
    }
    if (!shown) return;
    const g = this.fx.glows,
      x = m[12],
      y = m[13],
      z = m[14],
      a = sat(this.nova / 0.38),
      k = (1 - u) * (1 - u) * g.dim,
      d = g.dim,
      f = 1.5;
    if (a < 1) {
      g.face(GLOW.flash, x + m[8] * f, y + 0.85, z + m[10] * f, 3, 1.25 * d, 0.62 * d, 0.18 * d, 0, 1, 0, a || 0.001);
    }
    g.face(GLOW.rays, x + m[8] * f, y + 0.9, z + m[10] * f, 6.4, 0.95 * d, 0.46 * d, 0.12 * d, this.nova * 0.7, 1, this.seed, u || 0.001);
    const R = 13;
    g.flat(
      GLOW.shock,
      x,
      y + 0.03,
      z,
      m[0] * R,
      m[1] * R,
      m[2] * R,
      m[8] * R,
      m[9] * R,
      m[10] * R,
      1.9 * d,
      0.95 * d,
      0.26 * d,
      this.seed,
      u || 0.001,
    );
    this.fx.lamp(x, y + 1.6, z, 1, 0.66, 0.26, 110 * k);
    this.fx.air.light(x, y + 1, z, 6, 4 * k, 2.3 * k, 0.8 * k);
  }
  /** How many to make this frame for a fractional rate, carrying the remainder. */
  _count(i, n) {
    this.acc[i] += n;
    const k = this.acc[i] | 0;
    this.acc[i] -= k;
    return k;
  }
  _headlights(bm, night) {
    this.fx.air.head = true;
    const U = this.fx.air.U,
      h = this.model.lamps && this.model.lamps.head && this.model.lamps.head[0];
    const y = h ? h.y : 0.6,
      z = h ? h.z : -2;
    U.uHP.value.set(bm[4] * y + bm[8] * z + bm[12], bm[5] * y + bm[9] * z + bm[13], bm[6] * y + bm[10] * z + bm[14], 1.5 * night);
    U.uHD.value.set(-bm[8], -bm[9] - 0.03, -bm[10]).normalize();
  }
  _tyre(h, i, rear, sf, x, y, z, bite, wet, slip, speed, k, dt, D) {
    const { fx, sim } = this,
      pt = fx.particles,
      m = this.model.root.matrixWorld.elements,
      bx = m[8],
      bz = m[10],
      rx = m[0],
      rz = m[2],
      vx = sim.vel.x,
      vz = sim.vel.z,
      sd = this.model.wheels[i].x < 0 ? -1 : 1,
      run = 7 + speed * 0.62;
    if (sf.hard) {
      if (wet > 0.15) {
        // rooster tail: a low fan off the tread and a haze that hangs
        const a = wet * smooth(7, 34, speed) * (rear ? 1 : 0.55);
        h.acc += run * a * k * dt * 0.95;
        while (h.acc >= 1) {
          h.acc--;
          const f = rnd(),
            X = lerp(x, h.x, f),
            Z = lerp(z, h.z, f),
            up = rr(0.6, 2.1) + speed * 0.018,
            out = sd * rr(0.2, 1.7) + r1() * 0.7,
            b = rr(1, 4) + speed * 0.05;
          if (!pt.crowd && rnd() < 0.3)
            pt.puff(
              P.fine,
              X,
              y + 0.08,
              Z,
              vx * 0.5 + bx * b + rx * out,
              up,
              vz * 0.5 + bz * b + rz * out,
              rr(0.45, 0.8),
              rr(0.45, 0.8),
              null,
              0.5 + 0.4 * a,
              y,
              -f * dt,
            );
          else
            pt.puff(
              P.haze,
              X,
              y + 0.1,
              Z,
              vx * 0.62 + bx * b * 0.6 + rx * out * 0.7,
              up * 0.8,
              vz * 0.62 + bz * b * 0.6 + rz * out * 0.7,
              rr(0.7, 1.2) * (0.75 + a * 0.4),
              rr(0.7, 1.1),
              null,
              0.5 + 0.5 * a,
              y,
              -f * dt,
            );
        }
      }
      const s = bite * (1 - wet * 0.45);
      if (s > 0.05) {
        h.acc2 += run * Math.min(1, s * 6) * (0.5 + 0.55 * s) * k * dt * 1.05;
        while (h.acc2 >= 1) {
          h.acc2--;
          const f = rnd(),
            drag = rr(0.3, 0.5);
          pt.puff(
            wet > 0.4 ? P.mist : P.smoke,
            lerp(x, h.x, f) + r1() * 0.08,
            y + 0.12,
            lerp(z, h.z, f) + r1() * 0.08,
            vx * drag + bx * rr(0.5, 3) + r1() * 0.8,
            rr(0.3, 1.5),
            vz * drag + bz * rr(0.5, 3) + r1() * 0.8,
            rr(0.75, 1.2) * (0.65 + 0.55 * s),
            rr(0.75, 1.15),
            null,
            0.2 + 0.8 * s,
            y,
            -f * dt,
          );
        }
      }
      return;
    }
    // loose ground: a rolling cloud, and a fan of the stuff itself when the tyre digs in
    const roll = smooth(3, 26, speed),
      dig = sat(slip * 1.9 + sim.brake * 0.6) * smooth(3, 14, speed);
    if (!rear && dig < 0.3 && sf.id !== 'water') return;
    h.acc += run * roll * sf.cloud * (1.15 + dig * 0.15) * k * dt * (rear ? 1 : 0.22);
    const col = sf.col,
      night = fx.night;
    while (h.acc >= 1) {
      h.acc--;
      const f = rnd(),
        X = lerp(x, h.x, f),
        Z = lerp(z, h.z, f),
        drag = rr(0.42, 0.72),
        out = r1() * 1.1 + sd * 0.5;
      pt.puff(
        sf.puff,
        X + r1() * 0.1,
        y + 0.1,
        Z + r1() * 0.1,
        vx * drag + rx * out,
        rr(0.3, 1.5),
        vz * drag + rz * out,
        rr(0.7, 1.3) * (0.72 + 0.33 * dig),
        rr(0.75, 1.2),
        col,
        sf.dense * (0.82 + 0.18 * dig),
        y,
        -f * dt,
      );
    }
    const fan = sf.fan * (0.22 * roll + 1.15 * dig) * (rear ? 1 : 0.7);
    h.acc2 += run * fan * k * dt;
    while (h.acc2 >= 1) {
      h.acc2--;
      const f = rnd(),
        X = lerp(x, h.x, f),
        Z = lerp(z, h.z, f),
        a = rnd(),
        b = rr(1, 5) + speed * 0.05,
        up = lerp(1, 3.6, a) * (0.7 + 0.5 * dig) * sf.up,
        out = sf.id === 'water' ? sd * rr(0.8, 4.4) : -sim.driftDir * dig * rr(0, 5) + r1() * 1.2;
      const kind = sf.id === 'water' ? (rnd() < 0.5 ? P.drops : P.fine) : sf.grit;
      if (kind >= 0)
        pt.puff(
          kind,
          X,
          y + 0.08,
          Z,
          vx * 0.55 + bx * b + rx * out,
          up,
          vz * 0.55 + bz * b + rz * out,
          rr(0.6, 1.1) * sf.size,
          rr(0.7, 1.1),
          col,
          0.95,
          y,
          -f * dt,
        );
      if (sf.chip && rnd() < 0.3 * dig + 0.04)
        pt.bit(
          B.debris,
          X,
          y + 0.08,
          Z,
          vx * 0.5 + bx * b * 1.3 + rx * out * 1.2,
          up * 1.5,
          vz * 0.5 + bz * b * 1.3 + rz * out * 1.2,
          rr(0.25, 0.6),
          rr(0.6, 1),
          sf.chip,
          0,
          y,
        );
      if (sf.id === 'light')
        pt.spark(
          rnd() < 0.4 ? S.glint : S.ember,
          X,
          y + 0.1,
          Z,
          vx * rr(0.5, 0.85) + rx * out,
          up * 0.7,
          vz * rr(0.5, 0.85) + rz * out,
          rr(0.4, 0.9),
          rr(0.5, 1.1),
          rnd() < 0.4 ? ROSE : null,
          0.8,
          1,
        );
      if (sf.id === 'ice' && rnd() < 0.55)
        pt.spark(
          S.frost,
          X,
          y + 0.1,
          Z,
          vx * rr(0.4, 0.7) + rx * out * 1.3,
          up * rr(0.8, 1.5),
          vz * rr(0.4, 0.7) + rz * out * 1.3,
          rr(0.4, 0.9),
          rr(0.6, 1.2),
          null,
          0.8,
          0.5,
        );
    }
  }
  /** The tier went up: a crack of light at both back wheels you can feel in the corner of your eye. */
  _pop(tier, m, D) {
    this.hop = 0;
    const { fx, sim } = this,
      T = TIER[tier],
      c = T.c,
      q = fx.q;
    for (let i = 2; i < 4; i++) {
      const h = this.w[i];
      if (!h.has) continue;
      const x = h.x,
        y = h.y + 0.16,
        z = h.z,
        vx = sim.vel.x,
        vz = sim.vel.z;
      fx.glows.pop(GLOW.flash, x, y, z, 0.85 + 0.2 * tier, 0.2, c[0] * 2.4, c[1] * 2.4, c[2] * 2.4, vx, 0, vz);
      for (let k = 0, n = (14 + tier * 8) * q; k < n; k++) {
        const a = rnd() * 6.283,
          s = rr(2.5, 7.5);
        fx.particles.spark(
          T.kind,
          x,
          y,
          z,
          vx * 0.85 + Math.cos(a) * s,
          rr(1.5, 6.5),
          vz * 0.85 + Math.sin(a) * s,
          rr(0.65, 1.15),
          rr(0.7, 1.2),
          null,
          1.3,
          0.16,
        );
      }
    }
  }
  _release(tier, m, D) {
    const c = TIER[tier].c,
      { fx, sim } = this,
      x = m[12] + m[8] * D.length * 0.45,
      y = m[13] + 0.4,
      z = m[14] + m[10] * D.length * 0.45;
    fx.glows.pop(GLOW.rays, x, y, z, 1.5 + tier * 0.35, 0.32, c[0] * 1.5, c[1] * 1.5, c[2] * 1.5, sim.vel.x, 0, sim.vel.z);
    this.pop = 0.12 + tier * 0.08;
  }
  _ignite(bm, m, D) {
    this.surge = 1;
    const { fx, model, sim } = this,
      vx = sim.vel.x,
      vz = sim.vel.z;
    for (const e of model.exhausts) {
      const x = bm[0] * e.x + bm[4] * e.y + bm[8] * e.z + bm[12],
        y = bm[1] * e.x + bm[5] * e.y + bm[9] * e.z + bm[13],
        z = bm[2] * e.x + bm[6] * e.y + bm[10] * e.z + bm[14];
      fx.glows.pop(GLOW.flash, x + m[8] * 0.3, y, z + m[10] * 0.3, 1.5, 0.2, 1.5, 0.62, 0.14, vx, 0, vz);
      for (let i = 0; i < 5 * fx.q; i++)
        fx.particles.puff(
          P.flame,
          x + m[8] * rr(0.1, 0.7),
          y + r1() * 0.1,
          z + m[10] * rr(0.1, 0.7),
          vx * 0.92 + m[8] * rr(1, 4) + r1() * 1.6,
          rr(-0.2, 1.4),
          vz * 0.92 + m[10] * rr(1, 4) + r1() * 1.6,
          rr(0.7, 1.2),
          rr(0.4, 0.62),
          null,
          1,
          y - m[13],
        );
      for (let i = 0; i < 10 * fx.q; i++)
        fx.particles.spark(
          S.sparkGold,
          x,
          y,
          z,
          vx * 0.75 + m[8] * rr(3, 13) + r1() * 2.5,
          r1() * 2.5 + 0.8,
          vz * 0.75 + m[10] * rr(3, 13) + r1() * 2.5,
          rr(0.8, 1.2),
          rr(0.5, 1),
          null,
          1.1,
          y - m[13],
        );
    }
  }
  _scrape(sd, f, m, D, vx, vy, vz, speed, dt, k, night) {
    const { fx } = this,
      W = D.width * 0.5 + 0.03,
      t = fx.air.time,
      flick = 0.7 + 0.3 * Math.sin(t * 53) * Math.sin(t * 37 + 1);
    let n = this._count(0, (80 + 230 * f) * k * dt * smooth(2, 14, speed));
    while (n-- > 0) {
      const p = flank(m, sd * W, rnd() < 0.6 ? rr(-1, -0.6) * D.length * 0.42 : rr(-0.5, 0.5) * D.length * 0.8, rr(0.28, 0.62)),
        o = -sd * rr(0.4, 4.2),
        b = rr(0.3, 0.85);
      fx.particles.spark(
        rnd() < 0.55 ? S.spark : S.sparkGold,
        p.x,
        p.y,
        p.z,
        vx * b + m[0] * o + r1() * 0.8,
        vy + rr(-0.6, 4.4),
        vz * b + m[2] * o + r1() * 0.8,
        rr(0.45, 1.05),
        rr(0.7, 1.4),
        null,
        1.1,
        p.y - m[13],
        m[4],
        m[5],
        m[6],
      );
    }
    for (let i = 0; i < 2; i++) {
      const p = flank(m, sd * W, i ? D.length * 0.3 : -D.length * 0.38, 0.45),
        a = f * flick * (i ? 0.5 : 1);
      fx.glows.face(GLOW.flare, p.x, p.y, p.z, 0.7, 2.2 * a, 1.1 * a, 0.32 * a);
    }
    const p = flank(m, sd * W, -0.4, 0.1);
    fx.glows.flat(
      GLOW.pool,
      p.x,
      m[13],
      p.z,
      m[0] * 1.5,
      m[1] * 1.5,
      m[2] * 1.5,
      m[8] * 2.8,
      m[9] * 2.8,
      m[10] * 2.8,
      0.8 * f * flick,
      0.4 * f * flick,
      0.1 * f * flick,
    );
    fx.air.light(p.x, p.y + 0.4, p.z, 1.6, 1.6 * f, 0.8 * f, 0.25 * f);
    fx.lamp(p.x - m[0] * sd * 0.3, p.y + 0.5, p.z - m[2] * sd * 0.3, 1, 0.6, 0.22, 16 * f * flick);
    let s = this._count(1, 9 * f * k * dt);
    while (s-- > 0) {
      const p = flank(m, sd * (W - 0.3), rr(-0.4, 0.4) * D.length, 0.4);
      fx.particles.puff(P.smoke, p.x, p.y, p.z, vx * 0.45 - m[0] * sd * 2.2, 0.7, vz * 0.45 - m[2] * sd * 2.2, 0.55, 0.7, null, 0.42, m[13]);
    } // kept off the wall, or the wall would slice it
  }
  _enter(f, m, D, vx, vz, k) {
    const { fx } = this,
      n = Math.round(24 * k * (0.4 + f));
    for (let sd = -1; sd <= 1; sd += 2) {
      for (let i = 0; i < n; i++) {
        const a = rnd(),
          o = sd * lerp(2, 9.5, a) * (0.5 + 0.5 * f),
          up = lerp(6.8, 2.4, a) * (0.5 + 0.5 * f) * rr(0.7, 1.1),
          b = rr(0.62, 0.95),
          p = flank(m, sd * D.width * 0.42, -D.length * 0.36 + r1() * 0.4, 0.12);
        fx.particles.puff(
          i % 3 === 2 ? P.haze : i & 1 ? P.drops : P.fine,
          p.x,
          p.y,
          p.z,
          vx * b + m[0] * o,
          up,
          vz * b + m[2] * o,
          rr(0.9, 1.5) * (0.7 + 0.4 * f),
          rr(0.9, 1.2),
          null,
          0.95,
          m[13],
          rnd() * 0.07,
        );
      }
      const p = flank(m, sd * D.width * 0.5, -D.length * 0.3, 0.02);
      fx.glows.popFlat(GLOW.ripple, p.x, p.y, p.z, 2.6, 0, 0, 0, 0, 2.6, 0.8, 0.4, 0.46, 0.5);
    }
  }
  _land(f, sf, m, D, vx, vz, wet, k) {
    const { fx } = this,
      q = k * (0.4 + f);
    for (let i = 0; i < 4; i++) {
      const h = this.w[i],
        n = Math.round((3 + 6 * f) * q * (sf.hard ? 0.8 : 1.2));
      for (let j = 0; j < n; j++) {
        const a = ((j + rnd()) / n) * 6.283,
          s = rr(2, 5) * (0.6 + f),
          c = Math.cos(a),
          z = Math.sin(a),
          kind = sf.hard ? (wet > 0.4 ? P.mist : P.smoke) : sf.puff;
        fx.particles.puff(
          kind,
          h.x + c * 0.2,
          h.y + 0.1,
          h.z + z * 0.2,
          vx * 0.6 + c * s,
          rr(0.1, 0.8),
          vz * 0.6 + z * s,
          rr(0.7, 1.15) * (0.55 + 0.45 * f),
          rr(0.55, 0.85),
          sf.hard ? null : sf.col,
          sf.hard ? 0.5 + 0.3 * f : 0.7 + 0.3 * f,
          h.y,
        );
        if (!sf.hard && sf.grit >= 0 && rnd() < 0.7)
          fx.particles.puff(
            sf.id === 'water' ? P.drops : sf.grit,
            h.x,
            h.y + 0.1,
            h.z,
            vx * 0.55 + c * s,
            rr(1.5, 4.5) * (0.6 + f * 0.6),
            vz * 0.55 + z * s,
            rr(0.8, 1.3) * sf.size,
            1,
            sf.col,
            1,
            h.y,
          );
      }
    }
    if (f > 0.45 && sf.hard)
      for (let i = 0; i < 26 * q; i++)
        fx.particles.spark(
          S.spark,
          m[12] + m[8] * r1() + m[0] * r1() * 0.7,
          m[13] + 0.1,
          m[14] + m[10] * r1() + m[2] * r1() * 0.7,
          vx * 0.7 + r1() * 3 + m[8] * 4,
          rr(0.5, 3),
          vz * 0.7 + r1() * 3 + m[10] * 4,
          1,
          1,
          null,
          1,
          0.1,
        );
  }
  _sunbird(dt, m, D, k, vx, vy, vz, speed, near) {
    const { fx, sim, rig } = this,
      t = fx.air.time,
      px = m[12],
      py = m[13],
      pz = m[14];
    rig.update(dt, m, D, sim.steer, speed, sim.sunbird);
    if (!rig.live) return;
    const o = sat(rig.open),
      gone = rig.on ? 0 : sat(rig.off / 1.2),
      L = rig.lum * o * (1 - gone) * (1 - gone) * (0.92 + 0.16 * -rig.beat);
    // light: panes of colour on the road, a glow on everything near, gold in the smoke
    if (L > 0.02) {
      const R = 7.4 * (0.75 + 0.25 * o),
        z = 0.7;
      // a car in the air leaves its light on the road: held up at the car's own height it would lie across it for a camera that looks from below
      const air = sim.grounded || !sim.up ? 0 : Math.max(0, sim.y - (sim.g?.h || 0)),
        k2 = L * lerp(0.6, 0.55, fx.night) * Math.exp(-air * 0.3);
      const dx = air * (sim.up?.x || 0),
        dy = air * (sim.up?.y || 0),
        dz = air * (sim.up?.z || 0);
      fx.glows.flat(
        GLOW.stained,
        px + m[8] * z - dx,
        py + 0.02 - dy,
        pz + m[10] * z - dz,
        m[0] * R,
        m[1] * R,
        m[2] * R,
        m[8] * R * 0.82,
        m[9] * R * 0.82,
        m[10] * R * 0.82,
        k2,
        k2,
        k2,
      );
      fx.air.light(px, py + 1.6, pz, 4.6, 1.7 * L, 1 * L, 0.32 * L);
      fx.lamp(px + m[8] * 1.3, py + 3, pz + m[10] * 1.3, 1, 0.5, 0.13, lerp(9, 20, fx.night) * L);
    }
    // ribbons from three fingers of each wing. They follow the tips a little late, so a knock to the car bends the silk instead of snapping it
    if (rig.t > 0.8 && gone < 0.5 && near < 40000) {
      const e = 1 - Math.exp(-15 * dt),
        a = this.gold[0].on ? 1 - Math.exp(-9 * dt) : 1,
        O = this.silk,
        V = this.sv;
      V.x += (vx - V.x) * a;
      V.y += (vy - V.y) * a;
      V.z += (vz - V.z) * a;
      for (let i = 0; i < 6; i++) {
        const h = this.gold[i],
          j = i * 3,
          p = rig.tip(FINGER[i >> 1], i & 1, _t),
          g = SILK[i >> 1] * (1 - gone * 2),
          f = h.on ? e : 1;
        O[j] += (p.x - px - O[j]) * f;
        O[j + 1] += (p.y - py - O[j + 1]) * f;
        O[j + 2] += (p.z - pz - O[j + 2]) * f;
        fx.ribbons.push(h, px + O[j], py + O[j + 1], pz + O[j + 2], WIDE[i >> 1], g, g, g, V.x, V.y, V.z);
      }
    } else for (const h of this.gold) if (h.on) fx.ribbons.cut(h);
    // embers and the odd loose feather come away with the wind
    let n = this._count(2, 95 * k * o * (1 - gone) * dt);
    while (n-- > 0) {
      const p = rig.tip((rnd() * 17) | 0, rnd() < 0.5 ? 0 : 1, _t),
        a = rr(0.78, 0.93);
      fx.particles.spark(
        S.ember,
        p.x + r1() * 0.15,
        p.y + r1() * 0.15,
        p.z + r1() * 0.15,
        vx * a + r1() * 1.2,
        vy * 0.5 + rr(-0.2, 1.8),
        vz * a + r1() * 1.2,
        rr(0.45, 1.1),
        rr(0.4, 1),
        null,
        0.8,
        3,
      );
    }
    n = this._count(4, 3.4 * k * o * dt);
    while (n-- > 0) {
      const p = rig.tip((rnd() * 17) | 0, rnd() < 0.5 ? 0 : 1, _t);
      fx.particles.bit(B.feather, p.x, p.y, p.z, vx * 0.8 + r1(), 0.8, vz * 0.8 + r1(), rr(0.8, 1.3), rr(0.8, 1.2), null, 1, py);
    }
  }
  /** The end: the wings lift, the glass burns back from the tips, and what is left drifts away as feathers and sparks. */
  _burnOff(vx, vz) {
    const { fx, rig } = this,
      k = fx.q;
    for (let s = 0; s < 2; s++)
      for (let i = 0; i < 17; i++) {
        const p = rig.tip(i, s, _t),
          late = 0.1 + rnd() * 0.75;
        if (rnd() < 0.75 * k)
          fx.particles.bit(
            B.feather,
            p.x + vx * late * 0.9,
            p.y - rnd() * 0.4,
            p.z + vz * late * 0.9,
            vx * 0.8 + r1() * 1.5,
            rr(0.5, 2.2),
            vz * 0.8 + r1() * 1.5,
            rr(0.8, 1.5),
            rr(0.9, 1.3),
            null,
            1.1,
            this.sim.pos.y,
            late,
          );
        for (let j = 0; j < 5 * k; j++)
          fx.particles.spark(
            S.ember,
            p.x + vx * late * 0.9 + r1() * 0.3,
            p.y - rnd() * 0.8,
            p.z + vz * late * 0.9 + r1() * 0.3,
            vx * 0.85 + r1() * 1.6,
            rr(0.2, 2.6),
            vz * 0.85 + r1() * 1.6,
            rr(0.7, 1.4),
            rr(0.6, 1.3),
            null,
            1.1,
            3,
            0,
            1,
            0,
            late,
          );
      }
  }
  dispose() {
    if (this.gone) return;
    this.gone = true;
    for (const h of this.w) if (h.skid.slot >= 0) this.fx.skids.lift(h.skid);
    this.fx.cars.delete(this);
  }
}
/** A point on the side of the car, in the world. */
const flank = (m, X, Z, Y) =>
  _t.set(m[12] + m[0] * X + m[4] * Y + m[8] * Z, m[13] + m[1] * X + m[5] * Y + m[9] * Z, m[14] + m[2] * X + m[6] * Y + m[10] * Z);
const clampW = w => (w < 1.7 ? 0.11 : w > 2 ? 0.17 : 0.14);
