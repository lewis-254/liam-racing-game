// Validates and calibrates the soundtrack without a browser. Not shipped.
//   node dev/music-check.mjs                    check every track: harmony, motif, loudness, peaks, bands, seams, stereo, cost
//   node dev/music-check.mjs pwani stingers     only these
//   node dev/music-check.mjs --calibrate pwani  solve part gains so each part plays at its `lu` target, write public/src/audio/music/levels.js
//   node dev/music-check.mjs --score pwani lead,bass    print the notes with their role in each chord
//   --out dir   also write <id>.wav (the full mix)      --lite 1   phone sample rates      --jobs 3      --quiet
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const HERE = path.dirname(fileURLToPath(import.meta.url)),
  ROOT = path.resolve(HERE, '..'),
  MUSIC = ROOT + '/public/src/audio/music';
registerHooks({ resolve: (s, c, next) => next(s.startsWith('/src/') ? pathToFileURL(ROOT + '/public' + s).href : s, c) });
const RATE = 48000,
  TARGET = -15.5,
  SUNBIRD = 1.3,
  clampDb = x => Math.max(-6, Math.min(6, x)),
  IDS = [
    'menu',
    'retro',
    'garage',
    'story',
    'pwani',
    'nyika',
    'jiji',
    'ziwa',
    'moto',
    'kilele',
    'nyota',
    'win',
    'lose',
    'summit',
    'hatch',
    'glow',
    'credits',
  ];
const load = async id =>
    id.startsWith('st_')
      ? (await import(pathToFileURL(MUSIC).href + '/stingers.js')).default[id.slice(3)]
      : (await import(`${pathToFileURL(MUSIC).href}/tracks/${id}.js`)).default,
  f1 = x => (x >= 0 ? ' ' : '') + x.toFixed(1);

// ---- jobs that run in threads
async function measureParts(id) {
  // calibration: loudness of every part and drum on its own, before any effects
  const { Renderer } = await import(MUSIC + '/render.js'),
    { lufs } = await import(MUSIC + '/dsp.js'),
    t = await load(id),
    R = new Renderer({ base: RATE }),
    stems = {};
  const loud = (sid, o) => {
    const s = R.stem(t, sid, { ...o, dry: true, raw: true });
    return lufs(s.r ? [s.l, s.r] : [s.l], s.sr);
  };
  for (const [sid, st] of Object.entries(t.stems)) {
    stems[sid] = st.parts.map((d, i) => {
      if (d.kit) {
        const o = {};
        for (const [v, k] of Object.entries(d.kit))
          if (k.lu !== undefined) {
            const x = loud(sid, { solo: i, voice: v });
            o[v] = x < -90 ? 0 : +(k.lu - x).toFixed(1);
          }
        return o;
      }
      if (d.lu === undefined) return 0;
      const x = loud(sid, { solo: i });
      return x < -90 ? 0 : +(d.lu - x).toFixed(1);
    });
    R.clear();
  }
  return { id, stems };
}
async function measureMix(id, lite) {
  // the whole track the way the player would hear it at full intensity
  const { Renderer } = await import(MUSIC + '/render.js'),
    D = await import(MUSIC + '/dsp.js'),
    A = await import(HERE + '/music-analyse.js'),
    t = await load(id),
    R = new Renderer({ base: RATE, lite }),
    S = {},
    out = { id, stems: {}, ms: 0, mb: 0 };
  for (const sid of Object.keys(t.stems)) {
    const t0 = performance.now(),
      s = (S[sid] = R.stem(t, sid)),
      ms = performance.now() - t0,
      b = A.bands(s.l, s.r, s.sr).bands,
      q = A.seam(s.l, s.r, s.sr),
      st = A.stereo(s.l, s.r, s.sr),
      mb = (s.l.length * 4 * (s.r ? 2 : 1)) / 1e6;
    out.ms += ms;
    out.mb += mb;
    out.stems[sid] = {
      sr: s.sr,
      st: !!s.r,
      sec: s.sec,
      ms,
      mb,
      lufs: D.lufs(s.r ? [s.l, s.r] : [s.l], s.sr),
      peak: D.toDb(A.peakOf(s.l, s.r)),
      gr: s.gr,
      bands: b,
      seam: q,
      stereo: st,
      bad: s.l.some(v => !Number.isFinite(v)),
    };
  }
  const loop = t.loop !== false,
    sec = Math.max(...Object.values(S).map(s => s.l.length / s.sr)),
    mixOf = (list, len = sec) => {
      const n = Math.round(len * RATE),
        m = [new Float32Array(n), new Float32Array(n)];
      for (const k of list) if (S[k]) A.addStem(m, S[k], 1, RATE);
      return m;
    };
  const core = t.core || ['low', 'high', 'bass', 'harm', 'lead'],
    rep = (list, len) => {
      const m = mixOf(list, len),
        q = D.lufs(m, RATE, true);
      return {
        lufs: q.integrated,
        lo: Math.min(...q.short),
        hi: Math.max(...q.short),
        peak: D.toDb(A.peakOf(...m)),
        bands: A.bands(m[0], m[1], RATE).bands,
        stereo: A.stereo(m[0], m[1], RATE),
        thirds: A.thirds(m[0], m[1], RATE),
        m,
      };
    };
  const full = rep(core);
  out.full = full;
  if (S.lift) out.lift = rep([...core, 'lift']);
  if (S.sunbird) out.sunbird = rep(['low', 'high', 'sunbird'], S.sunbird.sec);
  out.sec = sec;
  out.loop = loop;
  out.trim = +(t.lufs ?? TARGET) - full.lufs;
  if (out.sunbird) out.sunbirdTrim = +(t.lufs ?? TARGET) + SUNBIRD - out.sunbird.lufs;
  out.wav = full.m;
  for (const k of ['full', 'lift', 'sunbird'])
    if (out[k]) {
      const { m, ...x } = out[k];
      out[k] = x;
    }
  return out;
}
if (!isMainThread) {
  const { job, id, lite } = workerData;
  (job === 'parts' ? measureParts(id) : measureMix(id, lite)).then(
    r => parentPort.postMessage(r),
    e => {
      throw e;
    },
  );
} else await main();

async function main() {
  const a = process.argv.slice(2),
    opt = k => {
      const i = a.indexOf('--' + k);
      return i < 0 ? undefined : a.splice(i, 2)[1];
    },
    flag = k => {
      const i = a.indexOf('--' + k);
      return i >= 0 && !!a.splice(i, 1);
    },
    out = opt('out'),
    lite = +(opt('lite') || 0),
    jobs = +(opt('jobs') || 3),
    cal = flag('calibrate'),
    sc = flag('score'),
    quiet = flag('quiet');
  const A = await import(HERE + '/music-analyse.js');
  if (sc) {
    console.log(A.score(await load(a[0]), a[1]?.split(',')));
    return;
  }
  const ST = Object.keys((await import(MUSIC + '/stingers.js')).default).map(k => 'st_' + k),
    ids = a.length
      ? a.flatMap(x => (x === 'stingers' ? ST : [x]))
      : [...IDS, ...ST].filter(i => i.startsWith('st_') || fs.existsSync(`${MUSIC}/tracks/${i}.js`));
  const pool = async (job, list) => {
    const res = new Map(),
      q = [...list];
    await Promise.all(
      Array.from({ length: Math.min(jobs, list.length) }, async () => {
        while (q.length) {
          const id = q.shift();
          res.set(
            id,
            await new Promise((ok, no) => {
              const w = new Worker(fileURLToPath(import.meta.url), { workerData: { job, id, lite }, execArgv: ['--no-warnings'] });
              w.once('message', ok);
              w.once('error', no);
            }),
          );
        }
      }),
    );
    return list.map(i => res.get(i));
  };
  const readLevels = async () => (await import(`${MUSIC}/levels.js?${Date.now()}`)).default,
    writeLevels = o =>
      fs.writeFileSync(
        MUSIC + '/levels.js',
        '// Generated by  node dev/music-check.mjs --calibrate  : gains (dB) that bring every part to the loudness its track asks for (`lu`, in LUFS). Do not edit by hand.\nexport default {\n' +
          Object.entries(o)
            .map(([k, v]) => `  ${k}: ${JSON.stringify(v).replace(/"/g, '')},`)
            .join('\n') +
          '\n};\n',
      );
  if (cal) {
    const L = await readLevels();
    for (const r of await pool('parts', ids)) L[r.id] = { trim: 0, stems: r.stems };
    writeLevels(L);
    for (let k = 0; k < 3; k++) {
      for (const r of await pool('mix', ids)) {
        const l = L[r.id];
        l.trim = +(l.trim + r.trim).toFixed(1);
        if (r.sunbird) l.sunbird = +((l.sunbird || 0) + clampDb((r.sunbirdTrim - r.trim) * 1.15)).toFixed(1);
      }
      writeLevels(L);
      if (ids.every(i => Math.abs(L[i].trim) < 40)) {
        continue;
      }
    }
    console.log('calibrated', ids.map(i => `${i} trim ${L[i].trim}`).join(', '));
  }
  let fails = 0;
  for (const r of await pool('mix', ids)) {
    const t = await load(r.id),
      bad = [],
      note = (c, m) => {
        if (!c) bad.push(m);
      };
    const B = o =>
      Object.entries(o)
        .map(([k, v]) => k + v.toFixed(0))
        .join(' ');
    const str = A.strays(t),
      cl = A.clashes(t),
      mo = A.motif(t),
      want = t.lufs ?? -15;
    note(Math.abs(r.full.lufs - want) < 1, `loudness ${r.full.lufs.toFixed(1)} wants ${want}`);
    for (const k of ['full', 'lift', 'sunbird']) if (r[k]) note(r[k].peak < (k === 'full' ? -1 : 0.5), `${k} peak ${r[k].peak.toFixed(1)}`);
    note(mo.length || t.motifIs, 'motif missing');
    note(!str.length, str.length + ' stray notes');
    note(!cl.length, cl.length + ' clashes');
    note(r.full.stereo.low > 0.9 || Math.max(r.full.bands.sub, r.full.bands.bass) < -28, 'low end not mono');
    note(Math.abs(r.full.stereo.balance) < (r.id.startsWith('st_') ? 2 : 1), `balance ${r.full.stereo.balance.toFixed(1)}`);
    note(r.full.stereo.monoLoss > -2.2, 'mono loss');
    for (const [k, s] of Object.entries(r.stems)) {
      note(!s.bad, k + ' NaN');
      if (r.loop) note(s.seam.jump < 1.5 || s.seam.abs < 0.004, `${k} seam ${s.seam.jump.toFixed(1)}`);
    }
    console.log(
      `\n${r.id}  ${((60 * t.beats) / t.bar).toFixed(1)} bpm  ${r.sec.toFixed(1)} s  ${r.ms.toFixed(0)} ms  ${r.mb.toFixed(1)} MB  motif x${mo.length} (${[...new Set(mo.map(m => m.stem + '/' + m.part))].join(', ')})`,
    );
    if (!quiet)
      for (const [k, s] of Object.entries(r.stems))
        console.log(
          `  ${k.padEnd(8)} ${s.sr / 1000}k${s.st ? '' : ' mono'} ${s.sec.toFixed(1)}s ${s.ms.toFixed(0)}ms ${s.mb.toFixed(1)}MB  ${f1(s.lufs)} LUFS pk${f1(s.peak)} lim${f1(s.gr)}  ${B(s.bands)}  corr ${s.stereo.corr.toFixed(2)}`,
        );
    for (const k of ['full', 'lift', 'sunbird'])
      if (r[k])
        console.log(
          `  ${k.toUpperCase().padEnd(8)} ${f1(r[k].lufs)} LUFS  short ${f1(r[k].lo)}..${f1(r[k].hi)}  peak ${f1(r[k].peak)}  ${B(r[k].bands)}  corr ${r[k].stereo.corr.toFixed(2)} low ${r[k].stereo.low.toFixed(2)} mono ${f1(r[k].stereo.monoLoss)} bal ${f1(r[k].stereo.balance)}`,
        );
    if (!quiet) {
      for (const x of str.slice(0, 12))
        console.log(`  stray  bar ${x.bar} beat ${x.beat} ${x.stem}/${x.part}: ${x.note} = ${x.as} over ${x.over}, ${x.len} beats`);
      for (const x of cl.slice(0, 12)) console.log(`  clash  bar ${x.bar} beat ${x.beat} ${x.a} against ${x.b} over ${x.over}, ${x.beats} beats`);
    }
    console.log(bad.length ? '  CHECK ' + bad.join('; ') : '  OK');
    fails += bad.length ? 1 : 0;
    if (out) {
      fs.mkdirSync(out, { recursive: true });
      const [l, rr] = r.wav,
        n = l.length,
        b = Buffer.alloc(44 + n * 4);
      b.write('RIFF', 0);
      b.writeUInt32LE(36 + n * 4, 4);
      b.write('WAVEfmt ', 8);
      b.writeUInt32LE(16, 16);
      b.writeUInt16LE(1, 20);
      b.writeUInt16LE(2, 22);
      b.writeUInt32LE(RATE, 24);
      b.writeUInt32LE(RATE * 4, 28);
      b.writeUInt16LE(4, 32);
      b.writeUInt16LE(16, 34);
      b.write('data', 36);
      b.writeUInt32LE(n * 4, 40);
      for (let i = 0; i < n; i++) {
        b.writeInt16LE(Math.max(-32768, Math.min(32767, l[i] * 32767)) | 0, 44 + i * 4);
        b.writeInt16LE(Math.max(-32768, Math.min(32767, rr[i] * 32767)) | 0, 46 + i * 4);
      }
      fs.writeFileSync(`${out}/${r.id}.wav`, b);
    }
  }
  console.log(fails ? `\n${fails} track(s) need attention` : '\nall good');
  process.exitCode = fails ? 1 : 0;
}
