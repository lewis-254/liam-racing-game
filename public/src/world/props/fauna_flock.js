// Flamingos by the thousand. Each bird is one number for the graphics card: where it stands, when it lifts and how it flies are worked out in the vertex shader
// from its home, its lift time and the clock. The processor only decides who takes off and which level of detail to draw, a few times a second.
import * as THREE from 'three';
import { quality } from '../../core/quality.js';
import { rng, clamp } from '../../core/math.js';
import { creatureMaterial } from './fauna_look.js';
import { Views, instanced, watchCar } from './fauna_crowd.js';

const TA = 3.6,
  TD = 3.5,
  DELAY = 0.3,
  SPEED = 14.5,
  ROW = 64,
  CL = ['feed', 'stand', 'sleep', 'march', 'run', 'fly', 'glide', 'look'];
const sm = (a, b, x) => {
  x = clamp((x - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};

// The wave's loop, seen from above: straight beside the road, round, back again, round. L length of the straight, R radius, S whole way round.
const PLACE = /* glsl */ `
attribute float aId;uniform sampler2D uBirds;uniform float uNow,uWater;uniform vec4 uFrame,uLoop,uPivot,uCar,uClips[8];uniform vec3 uPal[3];
vec4 aAnim;vec3 gTint,gP;mat3 gM;float gS;
float hh(float n){n=fract(n*.1031);n*=n+33.33;n*=n+n;return fract(n);}
float wrapA(float a){return mod(a+3.14159265,6.2831853)-3.14159265;}
float loopF(int c,float p){return uClips[c].x+fract(p)*uClips[c].y+.5;}
vec2 track(float s){float L=uLoop.x,R=uLoop.y,H=3.14159265*R;s=mod(s,uLoop.w);if(s<L)return vec2(s,0.);s-=L;if(s<H){s/=R;return vec2(L+sin(s)*R,R-cos(s)*R);}s-=H;if(s<L)return vec2(L-s,2.*R);s=(s-L)/R;return vec2(-sin(s)*R,R+cos(s)*R);}
float flown(float a,float V,float T){a=clamp(a,0.,T);float b=max(0.,a-${DELAY.toFixed(2)}),d=b<${TA.toFixed(2)}?V*b*b/${(2 * TA).toFixed(1)}:V*(b-${(TA / 2).toFixed(2)}),e=a-T+${TD};return e>0.?d-V*e*e/${(2 * TD).toFixed(1)}:d;}
vec3 flight(float a,vec2 home,vec4 B,float V,float T){float sg=sign(B.z),s0=abs(B.z)-1.,s=s0+flown(a,V,T),sd=B.y,w=6.2831853*s/uLoop.w,far=smoothstep(.8,9.5,a)*(1.-smoothstep(T-12.,T-1.4,a));
 vec2 q=track(s),d=uFrame.zw,r=vec2(-d.y,d.x),h=home-uFrame.xy,o=vec2(dot(h,d),dot(h,r)*sg-uLoop.z)-vec2(s0,0.);
 vec3 j=vec3(hh(sd*977.),hh(sd*431.),hh(sd*653.))-.5;j+=.16*vec3(sin(uNow*.43+sd*40.),cos(uNow*.37+sd*70.),sin(uNow*.51+sd*90.));
 q.y+=9.*sin(w*3.+1.+sg)*far;vec2 l=q+o*(1.-.94*far)+j.xy*vec2(22.,13.)*far;
 l.y-=step(hh(sd*411.),.2)*(uLoop.z+l.y)*(1.+.5*hh(sd*503.))*smoothstep(4.6,10.5,a)*(1.-smoothstep(12.,20.,a)); // some swing across, high over the road
 float up=smoothstep(1.7,8.6,a)*(1.-smoothstep(T-9.,T-1.3,a));float y=up*(13.+5.*sin(w*2.+sg)+3.*sin(w*5.)+j.z*8.);
 vec2 x=uFrame.xy+d*l.x+r*sg*(uLoop.z+l.y);return vec3(x.x,mix(B.w,uWater,smoothstep(0.,.5,a)*(1.-smoothstep(T-.3,T+.4,a)))+y,x.y);}
int act(float i,float sd){float h=hh(i*7.7+sd*113.);return h<.60?0:h<.87?1:2;}
void place(){int id=int(aId+.5);ivec2 c=ivec2(id%${ROW},(id/${ROW})*2);vec4 A=texelFetch(uBirds,c,0),B=texelFetch(uBirds,c+ivec2(0,1),0);
 float sd=fract(B.y),a=uNow-B.x,V=${SPEED.toFixed(2)}+2.4*(hh(sd*211.)-.5),T=uLoop.w/V+${(DELAY + TA / 2 + TD / 2).toFixed(2)},yaw=A.z,pitch=0.,roll=0.,m=0.,fa,fb;gS=A.w;vec2 home=A.xy;vec3 P=vec3(home.x,B.w,home.y);
 bool parade=B.y>=1.;if(parade){float g=uPivot.z*uNow,cg=cos(g),sg=sin(g);vec2 h=home-uPivot.xy;home=uPivot.xy+vec2(h.x*cg-h.y*sg,h.x*sg+h.y*cg);yaw-=g;P.xz=home;}
 float u=uNow/(9.+9.*hh(sd*57.))+sd*10.;int a0=act(floor(u),sd),a1=act(floor(u)+1.,sd);float rt=.9+.2*hh(sd*19.);
 fa=loopF(a0,uNow/uClips[a0].z*rt+sd*7.);fb=loopF(a1,uNow/uClips[a1].z*rt+sd*7.);m=smoothstep(.93,1.,fract(u));
 if(parade){fa=loopF(3,uNow*abs(uPivot.z)*length(home-uPivot.xy)/uClips[3].w+.12*sd);m=0.;}
 float look=0.,dC=distance(P.xz,uCar.xz);if(uCar.w>0.)look=smoothstep(uCar.w,uCar.w*.72,dC+20.*hh(sd*37.))*step(hh(sd*71.),.9);look=max(look,smoothstep(-.45,-.05,a)*(1.-smoothstep(T+1.,T+2.6,a)));
 float yf=yaw;vec3 v=vec3(0.);
 if(a>-.3&&a<T+6.){float h=a<T*.5?.22:-.22,t=clamp(a,.02,T-.02);vec3 p1=flight(t+h,home,B,V,T),p2=flight(t+2.*h,home,B,V,T);P=flight(a,home,B,V,T);vec3 p0=flight(t,home,B,V,T);v=(p1-p0)/h;vec3 ac=((p2-p1)/h-v)/h;yf=atan(-v.x,-v.z);
  float air=smoothstep(2.2,4.,a)*(1.-smoothstep(T-3.,T-1.5,a));pitch=clamp(atan(v.y,max(length(v.xz),1.)),-.5,.5)*.85*air+.16*smoothstep(T-4.5,T-2.,a)*(1.-smoothstep(T-1.5,T-.2,a));roll=-clamp(atan(dot(ac,vec3(cos(yf),0.,-sin(yf)))/9.8),-.95,.95)*air;
  yaw+=wrapA(yf-yaw)*smoothstep(-.3,.7,a)*(1.-smoothstep(T+1.,T+6.,a));}
 float rel=wrapA(atan(P.x-uCar.x,P.z-uCar.z)-yaw),lk=uClips[7].x+clamp(.5-rel/2.618,0.,1.)*uClips[7].y+.5;if(look>0.){if(m>.5)fa=fb;fb=lk;m=look;}
 if(a>0.&&a<T+.35){float up=1.7+1.1*hh(sd*83.),D=flown(a,V,T),st=D/uClips[4].w+sd,f1=loopF(4,a<T*.5?st:(D-uLoop.w)/uClips[4].w+sd),f2=loopF(5,uNow/uClips[5].z*(.92+.16*hh(sd*29.))+sd*9.);
  if(a<.5){fa=lk;fb=f1;m=smoothstep(0.,.5,a);}else if(a<up+.6){fa=f1;fb=f2;m=smoothstep(up,up+.6,a);}else if(a<T-2.3){fa=f2;fb=loopF(6,uNow/1.6+sd);m=.8*smoothstep(T-9.,T-7.,a)*(1.-smoothstep(T-4.,T-2.4,a))*step(.35,hh(sd*3.1+floor(uNow*.4+sd*5.)));}
  else if(a<T-.35){fa=f2;fb=f1;m=smoothstep(T-2.1,T-1.4,a);}else{fa=f1;fb=lk;m=smoothstep(T-.35,T+.35,a);}}
 aAnim=vec4(fa,fb,m,0.);float cy=cos(yaw),sy=sin(yaw),cx=cos(pitch),sx=sin(pitch),cz=cos(roll),sz=sin(roll);
 gM=mat3(cy*cz+sy*sx*sz,cx*sz,-sy*cz+cy*sx*sz,-cy*sz+sy*sx*cz,cx*cz,sy*sz+cy*sx*cz,sy*cx,-sx,cy*cx);gP=P;float k=hh(sd*131.);gTint=k<.05?uPal[2]:mix(uPal[0],uPal[1],hh(sd*17.));gTint*=.93+.13*hh(sd*23.);}
`;

const box = new THREE.Vector3();
export class FlamingoFlock {
  /** area: { x, z, r, k (stretch along z), yaw }. waterY: surface; the birds stand `depth` below it, or on ground(x, z) if given.
   *  keep(x, z) -> false where no bird may stand (road, islands). auto: rise ahead of the player's car without being told.
   *  reach: metres either side of the car's line that take off; alarm: metres at which heads go up. alt is not needed: the ribbon flies 8 to 21 m up. */
  constructor({
    asset,
    count = 3000,
    area = {},
    waterY = 0,
    depth = 0.1,
    ground = null,
    keep = null,
    seed = 1,
    auto = true,
    reach = 62,
    alarm = 120,
    march = 1,
    gap = 0.95,
    scale = 1,
    exact = false,
  } = {}) {
    const Q = quality.tier,
      r = rng(seed * 31 + 7);
    this.kind = 'flamingo';
    this.count = count = Math.max(1, Math.round(count * (exact ? 1 : Q === 'low' ? 0.35 : Q === 'medium' ? 0.6 : 1)));
    this.area = area = { x: 0, z: 0, r: 70, k: 1, yaw: 0, ...area };
    this.waterY = waterY;
    this.reach = reach;
    this.alarm = alarm;
    this.auto = auto;
    this.t = 0;
    this.r = r;
    this.asset = asset;
    this.views = new Views();
    this.tick = 0;
    this.group = new THREE.Group();
    this.group.name = 'flock:flamingo';
    const rows = Math.ceil(count / ROW) * 2,
      D = (this.D = new Float32Array(ROW * rows * 4));
    this.tex = new THREE.DataTexture(D, ROW, rows, THREE.RGBAFormat, THREE.FloatType);
    this.tex.needsUpdate = true;
    this.P = new Float32Array(count * 3);
    this.end = new Float32Array(count).fill(-1e6);
    this.lift = new Float32Array(count).fill(1e6);
    this.up = 0;
    this.lifting = 0;
    this.frame = { x: 0, z: 0, dx: 0, dz: -1, L: 60, R: 36, w: 14, S: 1 };
    this.scatter(area, gap, keep, ground, depth, march, scale);
    const rig = asset.rig,
      C = CL.map(n => {
        const c = rig.clips[n];
        return new THREE.Vector4(c.start, c.frames, c.seconds, c.stride || 1);
      });
    const m = (this.material = creatureMaterial(rig, { ...asset.sp.look, place: PLACE, key: 'flamingo-flock' })),
      U = (this.U = m.userData.u);
    Object.assign(U, {
      uBirds: { value: this.tex },
      uNow: { value: 0 },
      uWater: { value: waterY },
      uFrame: { value: new THREE.Vector4() },
      uLoop: { value: new THREE.Vector4(1, 1, 1, 100) },
      uPivot: { value: new THREE.Vector4(this.pivot[0], this.pivot[1], this.pivot[2], 0) },
      uCar: { value: new THREE.Vector4(0, 0, 0, -1) },
      uClips: { value: C },
      uPal: { value: [new THREE.Vector3(1.0, 0.8, 0.8), new THREE.Vector3(1.0, 1.12, 1.1), new THREE.Vector3(0.8, 1.02, 1.0)] },
    });
    const k = Q === 'low' ? 0.6 : Q === 'medium' ? 0.8 : Q === 'ultra' ? 1.4 : 1;
    this.to = [19 * k, 52 * k, 140 * k, Math.max(900, quality.viewDist)];
    this.mesh = asset.lods.map((g, i) => {
      const ids = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
      ids.setUsage(THREE.DynamicDrawUsage);
      const G = new THREE.InstancedBufferGeometry();
      for (const n in g.attributes) G.setAttribute(n, g.attributes[n]);
      G.setIndex(g.index);
      G.setAttribute('aId', ids);
      G.instanceCount = 0;
      const q = new THREE.Mesh(G, m);
      q.name = 'flamingo' + i;
      q.frustumCulled = false;
      q.matrixAutoUpdate = false;
      q.customDepthMaterial = m.userData.depth;
      q.castShadow = false;
      q.receiveShadow = i < 2;
      q.visible = false;
      q.ids = ids;
      this.group.add(q);
      return q;
    });
    this.group.matrixAutoUpdate = false;
    this.n = this.mesh.map(() => 0);
    this.eye = new THREE.Vector3(1e9, 0, 0);
    this.dir = new THREE.Vector3();
  }
  /** Bands and islands of birds: density follows slow noise, nobody closer than `gap`. */
  scatter(A, gap, keep, ground, depth, march, scale) {
    const { D, r, count, P } = this,
      cell = gap,
      map = new Map(),
      cy = Math.cos(A.yaw),
      sy = Math.sin(A.yaw),
      ph = [r() * 9, r() * 9, r() * 9, r() * 9];
    const dens = (x, z) => {
      const a = Math.sin(x * 0.061 + ph[0] + 1.7 * Math.sin(z * 0.043 + ph[1])),
        b = Math.sin(z * 0.079 + ph[2] + 1.4 * Math.sin(x * 0.052 + ph[3]));
      return a * 0.55 + b * 0.45;
    };
    // the parade: one dense company marching round a far pivot
    const pa = r() * 6.28,
      pr = A.r * 0.42,
      pc = [A.x + Math.sin(pa) * pr, A.z + Math.cos(pa) * pr],
      far = 34 + r() * 14,
      qa = r() * 6.28;
    this.pivot = [pc[0] + Math.sin(qa) * far, pc[1] + Math.cos(qa) * far, ((r() < 0.5 ? 1 : -1) * 0.5) / far];
    const crew = march ? Math.min(70, Math.round(count * 0.03 * march)) : 0;
    let i = 0,
      tries = 0;
    while (i < count && tries < count * 60) {
      tries++;
      const crewed = i < crew;
      let x, z;
      if (crewed) {
        const q = r() * 6.283,
          d = Math.sqrt(r()) * (1.2 + Math.sqrt(crew) * 0.42);
        x = pc[0] + Math.sin(q) * d;
        z = pc[1] + Math.cos(q) * d;
      } else {
        const q = r() * 6.283,
          d = Math.sqrt(r()) * A.r,
          lx = Math.sin(q) * d,
          lz = Math.cos(q) * d * A.k;
        if (dens(lx, lz) < -0.95 + 1.15 * r() * Math.min(1, 1.6 - tries / (count * 40))) continue;
        x = A.x + lx * cy + lz * sy;
        z = A.z - lx * sy + lz * cy;
        if (Math.hypot(x - pc[0], z - pc[1]) < 6.5 && crew) continue;
      }
      if (keep && !keep(x, z)) {
        if (crewed) i++;
        continue;
      }
      const g = crewed ? cell * 0.62 : cell,
        ix = Math.floor(x / cell),
        iz = Math.floor(z / cell);
      let ok = true;
      for (let a = -1; a <= 1 && ok; a++)
        for (let b = -1; b <= 1 && ok; b++) {
          const l = map.get(((ix + a) * 73856093) ^ ((iz + b) * 19349663));
          if (l)
            for (const j of l)
              if (Math.hypot(P[j * 3] - x, P[j * 3 + 2] - z) < g) {
                ok = false;
                break;
              }
        }
      if (!ok) continue;
      const key = (ix * 73856093) ^ (iz * 19349663);
      (map.get(key) || map.set(key, []).get(key)).push(i);
      const o = this.at(i),
        y = Math.max(ground ? ground(x, z) : -1e9, this.waterY - (ground ? 0.34 : depth));
      let yaw = r() * 6.283;
      if (crewed) {
        const dx = x - this.pivot[0],
          dz = z - this.pivot[1],
          w = this.pivot[2];
        yaw = Math.atan2(dz * w, -dx * w);
      } else yaw = Math.sin(x * 0.05 + ph[1]) * 1.6 + (r() - 0.5) * 3.4;
      D[o] = x;
      D[o + 1] = z;
      D[o + 2] = yaw;
      D[o + 3] = (0.86 + r() * 0.24) * scale;
      const q = o + ROW * 4;
      D[q] = 1e6;
      D[q + 1] = Math.min(0.999, r()) + (crewed ? 1 : 0);
      D[q + 2] = 1;
      D[q + 3] = y;
      P[i * 3] = x;
      P[i * 3 + 1] = y;
      P[i * 3 + 2] = z;
      i++;
    }
    this.count = i;
  }
  at(i) {
    return (Math.floor(i / ROW) * 2 * ROW + (i % ROW)) * 4;
  }
  /** Lay the loop beside the line the danger travels on. */
  course(x, z, dx, dz) {
    const A = this.area,
      F = this.frame,
      W = A.r,
      l = (A.x - x) * dx + (A.z - z) * dz;
    const c = Math.abs(dx * Math.sin(A.yaw) + dz * Math.cos(A.yaw)),
      ext = W * (c * A.k + (1 - c));
    F.dx = dx;
    F.dz = dz;
    F.L = Math.max(24, ext * 1.35);
    F.R = clamp(W * 0.55, 24, 46);
    F.w = clamp(W * 0.3, 9, 26);
    F.x = x + dx * (l - F.L * 0.5);
    F.z = z + dz * (l - F.L * 0.5);
    F.S = 2 * F.L + 2 * Math.PI * F.R;
    this.U.uFrame.value.set(F.x, F.z, dx, dz);
    this.U.uLoop.value.set(F.L, F.R, F.w, F.S);
  }
  /** Send bird i up at time `when`. */
  raise(i, when) {
    const F = this.frame,
      o = this.at(i),
      q = o + ROW * 4,
      D = this.D;
    let x = D[o],
      z = D[o + 1];
    if (D[q + 1] >= 1) {
      x = this.P[i * 3];
      z = this.P[i * 3 + 2];
    }
    const hx = x - F.x,
      hz = z - F.z,
      u = hx * F.dx + hz * F.dz,
      w = -hx * F.dz + hz * F.dx,
      sg = Math.abs(w) < 5 ? ((D[q + 1] * 977) % 1 < 0.5 ? -1 : 1) : Math.sign(w);
    D[q] = when;
    D[q + 2] = sg * (1 + clamp(u, 0, F.L));
    this.lift[i] = when;
    const s = D[q + 1] % 1,
      h = this.hash(s * 211),
      V = SPEED + 2.4 * (h - 0.5);
    this.end[i] = when + F.S / V + DELAY + TA / 2 + TD / 2;
    this.up++;
    this.dirty = true;
  }
  hash(n) {
    n = (n * 0.1031) % 1;
    n *= n + 33.33;
    n *= n + n;
    return n % 1;
  }
  /** The car sounds its horn: horn(car) or horn(position). Everyone within radius goes up, the nearest first. */
  horn(at, radius = 75) {
    return this.disturb(at.pos || at, radius);
  }
  /** Frighten the birds round pos (Vector3 or { x, z }): they lift from the middle outwards. Give a heading (radians or { x, z }) to choose which way the ribbon streams. */
  disturb(pos, radius = 40, heading) {
    let dx, dz;
    if (typeof heading === 'number') {
      dx = -Math.sin(heading);
      dz = -Math.cos(heading);
    } else if (heading) {
      dx = heading.x;
      dz = heading.z;
    } else {
      const c = watchCar.car;
      if (c.v > 3) {
        dx = c.vx;
        dz = c.vz;
      } else {
        dx = this.area.x - pos.x + 0.01;
        dz = this.area.z - pos.z;
      }
    }
    const m = Math.hypot(dx, dz) || 1;
    return this.sweep(pos.x, pos.z, dx / m, dz / m, 0, radius, 1.1);
  }
  /** Everything within `radius` of the line from (x, z) along (dx, dz) for `ahead` metres. With the speed of whatever is coming, most are up seconds before it arrives, so the sky ahead is full of them, and the bold ones wait until it is almost upon them. */
  sweep(x, z, dx, dz, ahead, radius, lag, speed = 0) {
    const { D, P, end, lift, t, count, waterY } = this;
    let n = 0;
    if (this.busy(t) === 0) this.fresh = true;
    for (let i = 0; i < count; i++) {
      const due = lift[i] < 1e5 && lift[i] > t;
      if (due ? !speed : t < end[i] + 3) continue;
      const hx = P[i * 3] - x,
        hz = P[i * 3 + 2] - z,
        far = hx * dx + hz * dz,
        u = clamp(far, 0, ahead),
        d = Math.hypot(hx - dx * u, hz - dz * u);
      if (d > radius) continue;
      const h = this.hash(i * 7.31 + 3.7);
      if (d > radius * 0.7 && h > 0.8) continue;
      if (this.fresh) {
        this.course(x, z, dx, dz);
        this.fresh = false;
      }
      const lead = this.hash(i * 3.17 + 1.3) < 0.3 ? 0.1 + h * 1.5 : 6.4 - (d / radius) * 1.8 - h * 1.4;
      const when = speed ? t + Math.max(0.05 + h * 0.6, far / speed - lead) : t + 0.3 + (d / radius) * lag + h * 0.55;
      if (due && when > lift[i] - 0.15) continue;
      /* the car sped up: go sooner than planned */ this.raise(i, when);
      n++;
    }
    return n;
  }
  busy(t) {
    let n = 0;
    for (let i = 0; i < this.count; i++) if (this.lift[i] < 1e5 && t < this.end[i] + 1) n++;
    return n;
  }
  /** where bird i is, near enough for culling */
  where(i, t, out) {
    const o = this.at(i),
      q = o + ROW * 4,
      D = this.D,
      a = t - D[q],
      F = this.frame;
    let x = D[o],
      z = D[o + 1];
    if (D[q + 1] >= 1) {
      const g = this.pivot[2] * t,
        c = Math.cos(g),
        s = Math.sin(g),
        hx = x - this.pivot[0],
        hz = z - this.pivot[1];
      x = this.pivot[0] + hx * c - hz * s;
      z = this.pivot[1] + hx * s + hz * c;
    }
    out.x = x;
    out.y = D[q + 3];
    out.z = z;
    const T = this.end[i] - D[q];
    if (a <= 0 || a >= T || D[q] > 1e5) return out;
    const V = SPEED + 2.4 * (this.hash((D[q + 1] % 1) * 211) - 0.5),
      b = Math.max(0, a - DELAY),
      e = a - T + TD,
      d = (b < TA ? (V * b * b) / (2 * TA) : V * (b - TA / 2)) - (e > 0 ? (V * e * e) / (2 * TD) : 0),
      sg = Math.sign(D[q + 2]),
      s0 = Math.abs(D[q + 2]) - 1;
    let s = (s0 + d) % F.S,
      tx,
      ty;
    const H = Math.PI * F.R;
    if (s < F.L) {
      tx = s;
      ty = 0;
    } else if ((s -= F.L) < H) {
      tx = F.L + Math.sin(s / F.R) * F.R;
      ty = F.R - Math.cos(s / F.R) * F.R;
    } else if ((s -= H) < F.L) {
      tx = F.L - s;
      ty = 2 * F.R;
    } else {
      s = (s - F.L) / F.R;
      tx = -Math.sin(s) * F.R;
      ty = F.R + Math.cos(s) * F.R;
    }
    const hx = x - F.x,
      hz = z - F.z,
      far = sm(0.8, 9.5, a) * (1 - sm(T - 12, T - 1.4, a)),
      k = 1 - 0.94 * far,
      l = tx + (hx * F.dx + hz * F.dz - s0) * k,
      w = F.w + ty + ((-hx * F.dz + hz * F.dx) * sg - F.w) * k;
    out.x = F.x + F.dx * l - F.dz * sg * w;
    out.z = F.z + F.dz * l + F.dx * sg * w;
    out.y += 13 * sm(1.7, 8.6, a) * (1 - sm(T - 9, T - 1.3, a));
    return out;
  }
  update(dt, t, cameras) {
    this.t = t;
    const U = this.U,
      car = watchCar(t, dt);
    U.uNow.value = t;
    U.uCar.value.set(car.p.x, car.p.y, car.p.z, car.on ? this.alarm : -1);
    if (this.auto && car.v > 5 && this.tick & 1) {
      const A = this.area,
        m = car.v,
        dx = car.vx / m,
        dz = car.vz / m,
        ahead = Math.min(420, m * 6.6),
        l = clamp((A.x - car.p.x) * dx + (A.z - car.p.z) * dz, 0, ahead);
      if (Math.hypot(car.p.x + dx * l - A.x, car.p.z + dz * l - A.z) < A.r * Math.max(1, A.k) + this.reach)
        this.lifting = Math.max(this.lifting * 0.97, this.sweep(car.p.x, car.p.z, dx, dz, ahead, this.reach, 1.5, m));
    }
    if (this.dirty) {
      this.tex.needsUpdate = true;
      this.dirty = false;
    }
    this.views.set(cameras);
    const e = this.views.n ? this.views.pos[0] : null;
    const cut = e && e.distanceToSquared(this.eye) > 9;
    if (this.tick++ & 3 && !cut) return;
    if (e) this.eye.copy(e);
    this.pack(t);
  }
  pack(t) {
    const { mesh, n, to, count, P, views } = this;
    n.fill(0);
    for (let i = 0; i < count; i++) {
      this.where(i, t, box);
      P[i * 3] = box.x;
      P[i * 3 + 1] = box.y;
      P[i * 3 + 2] = box.z;
      const d = views.see(box.x, box.y + 0.7, box.z, this.lift[i] < t && t < this.end[i] ? 22 : 7);
      if (d < 0 || d > to[3]) continue;
      const L = Math.min(mesh.length - 1, d < to[0] ? 0 : d < to[1] ? 1 : d < to[2] ? 2 : 3);
      mesh[L].ids.array[n[L]++] = i;
    }
    for (let L = 0; L < mesh.length; L++) {
      const m = mesh[L];
      m.geometry.instanceCount = n[L];
      m.visible = n[L] > 0;
      if (n[L]) {
        m.ids.clearUpdateRanges();
        m.ids.addUpdateRange(0, n[L]);
        m.ids.needsUpdate = true;
      }
    }
  }
  /** Everyone back on the water at once. */
  reset() {
    this.lift.fill(1e6);
    this.end.fill(-1e6);
    for (let i = 0; i < this.count; i++) this.D[this.at(i) + ROW * 4] = 1e6;
    this.dirty = true;
  }
  info() {
    return {
      birds: this.count,
      drawn: [...this.n],
      triangles: this.mesh.reduce((s, m, i) => s + (this.n[i] * m.geometry.index.count) / 3, 0),
      flying: this.busy(this.t),
    };
  }
  dispose() {
    for (const m of this.mesh) m.geometry.dispose();
    this.tex.dispose();
    this.material.dispose();
  }
}
