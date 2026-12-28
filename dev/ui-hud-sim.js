// A made-up race that drives the real race display. ?screen=hud&state=cruise|drift1|drift2|drift3|full|boost|sun|lights|go|storm|elim|trial|dash|radio|wrong|finish|fail&split=1&touch=1&t=seconds
import { eventById } from '/src/story/campaign.js';
export function runHud(ui, q) {
  let st = q.get('state') || 'cruise';
  const split = !!q.get('split'),
    touch = !!q.get('touch'),
    T = +(q.get('t') || 1.2),
    mode = { storm: 'storm', elim: 'elimination', trial: 'trial', dash: 'dash', fail: 'storm', cold: 'climb' }[st] || 'race';
  const P = Array.from({ length: 180 }, (_, i) => {
    const a = (i / 180) * Math.PI * 2;
    return [0.5 + Math.cos(a) * (0.42 + 0.07 * Math.sin(a * 3)), 0.5 + Math.sin(a) * (0.33 + 0.1 * Math.cos(a * 2 + 0.6)) + 0.05 * Math.sin(a * 5)];
  });
  const huds = (split ? [0, 1] : [0]).map(i => {
      const h = ui.hud(i, { split, mode, touch, event: eventById(q.get('event') || 'pwani-1') });
      h.track(P);
      h.visible(true);
      return h;
    }),
    at = s => {
      const f = (((s % 1) + 1) % 1) * 180,
        a = P[Math.floor(f)],
        b = P[(Math.floor(f) + 1) % 180],
        k = f % 1;
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    };
  const solo = ['trial', 'dash', 'fail'].includes(st),
    n = solo ? 1 : 6,
    map = Array.from({ length: n }, (_, i) => ({ x: 0, y: 0, you: false, color: i === 1 ? '#FF6A4D' : '#FFFDF6', out: false }));
  let t = 0;
  const S = huds.map(() => ({ map }));
  const step = dt => {
    t += dt;
    huds.forEach((h, i) => {
      const o = S[i],
        s = t * 0.021 + i * 0.03;
      map.forEach((m, k) => {
        [m.x, m.y] = at(s + 0.02 - k * 0.012);
        m.you = k === (solo ? 0 : 2 - i);
      });
      Object.assign(o, {
        place: solo ? 1 : (+q.get('place') || 3) - i,
        count: n,
        lap: 2,
        laps: solo ? 99 : 3,
        time: 72.4 + t,
        best: 61.42,
        delta: st === 'trial' ? -0.34 + Math.sin(t) * 0.5 : null,
        kmh: 214 + Math.sin(t * 1.3) * 22,
        gear: 5,
        warmth: 0.56 + 0.05 * Math.sin(t * 0.8),
        full: false,
        boosting: false,
        sunbird: 0,
        driftTier: 0,
        driftCharge: 0,
        drifting: false,
        draft: 0,
        coins: 12 + Math.floor(t * 0.8),
        wrongWay: st === 'wrong',
        countdown: null,
        timer: null,
        timerDanger: false,
        bar: null,
        objective: '',
        ahead: solo ? null : { name: 'Zawadi', driver: 'zawadi', t: 0.42 },
        behind: { name: 'Otieno', t: 1.3 },
        goals: solo
          ? null
          : [
              null,
              { value: Math.min(3, Math.floor(t / 4)), of: 3, done: t > 12 },
              { value: Math.min(25, 12 + Math.floor(t * 0.8)), of: 25, done: false },
            ],
      });
      if (/^drift/.test(st)) {
        const tier = +st[5] - 1;
        Object.assign(o, {
          drifting: true,
          driftTier: Math.min(3, tier + (st === 'drift3' ? 1 : 0)),
          driftCharge: st === 'drift3' ? 1 : (t * 0.5) % 1,
          warmth: 0.68,
        });
      }
      if (st === 'full') Object.assign(o, { warmth: 1, full: true });
      if (st === 'boost') Object.assign(o, { boosting: true, warmth: Math.max(0.1, 0.8 - t * 0.12), kmh: 296 });
      if (st === 'sun') Object.assign(o, { sunbird: Math.max(0.05, 1 - t / 5), warmth: 1 - t / 5, kmh: 322 });
      if (st === 'lights') o.countdown = Math.max(1, 3 - Math.floor(t));
      if (st === 'go') o.countdown = t < 0.3 ? 1 : t < 1.4 ? 0 : null;
      if (st === 'storm')
        Object.assign(o, { bar: { label: 'Dust', value: 0.5 + 0.3 * Math.sin(t), danger: t % 6 > 4 }, objective: 'Stay ahead of the storm' });
      if (st === 'elim')
        Object.assign(o, { timer: 12 - (t % 12), timerDanger: 12 - (t % 12) < 8, objective: 'You are last. Pass someone', place: 6 });
      if (st === 'dash') Object.assign(o, { score: 12400 + Math.floor(t * 180), lives: +(q.get('lives') || 2), level: 4 });
      if (st === 'cold')
        Object.assign(o, {
          cold: +(q.get('cold') || 0.6),
          warmth: 0.16,
          kmh: 184,
          objective: 'The egg is going cold',
          timer: 3.1,
          timerDanger: true,
        });
      if (q.get('start')) {
        o.time = t;
        o.objective = 'Finish in the top 3';
      }
      if (q.get('tow')) o.draft = 0.8;
      if (st === 'cruise' && t < 0) o.objective = 'Finish in the top 3';
      h.update(o, dt);
    });
  };
  if (q.get('coach')) setTimeout(() => huds[0].coach(q.get('coach')), 200);
  const fire = (a, f) => setTimeout(f, a * 1000);
  if (st === 'radio' || q.get('radio'))
    huds[0].radio({
      who: q.get('who') || 'nuru',
      mood: q.get('mood') || 'warm',
      text: q.get('text') || 'Slow into the corner, fast out of it. The egg likes the wind, not the wall.',
      seconds: 6,
    });
  if (q.get('say'))
    fire(+(q.get('sayat') || 0.2), () =>
      huds.forEach(h => h.say(q.get('say'), { kind: q.get('kind2') || 'big', boost: !!q.get('press'), seconds: 6 })),
    );
  if (st === 'finish') fire(0.4, () => huds[0].finish({ place: +(q.get('place') || 1), time: 148.37, mode }));
  if (st === 'fail') fire(0.4, () => huds[0].finish({ failed: true, mode }));
  if (st === 'cruise' && q.get('gain'))
    fire(0.9, () => {
      q.set('place', 2);
    });
  window.__huds = huds;
  window.__set = v => {
    st = v;
    t = 0;
  };
  window.__step = step;
  if (q.get('bench')) return;
  let last = 0;
  const loop = now => {
    if (window.__stop) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    step(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
