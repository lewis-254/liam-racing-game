// The whole game as one readable story: title, prologue, map, race, results, repeat. Every screen is awaited in turn.
import * as THREE from 'three';
import { bus } from './core/bus.js';
import { save } from './core/save.js';
import { quality } from './core/quality.js';
import { Input } from './core/input.js';
import { online } from './core/online.js';
import { Stage } from './render/stage.js';
import { Fx } from './fx/fx.js';
import { audio } from './audio/audio.js';
import { ui } from './ui/ui.js';
import { loadWorld } from './world/world.js';
import { WORLDS } from './world/info.js';
import { CAR_INFO } from './car/models/index.js';
import { SPECS } from './car/specs.js';
import { EVENTS, eventById, nextEvent } from './story/campaign.js';
import { SCENES } from './story/script.js';
import { Race } from './game/race.js';
import { Backdrop } from './game/backdrop.js';
import { Garage } from './game/garage.js';
import { Photo } from './game/photo.js';
import { prologue } from './game/prologue.js';
import { nest, summit, ledge, unfinished } from './game/summit.js';
import { eventConfig, freeConfig, rewards } from './game/goals.js';
import { fittingLap, lapFromAddress, lapToSend, sendLap } from './game/challenge.js';

const FAST = 1 / 24,
  FAIR = 1 / 42,
  TIERS = ['low', 'medium', 'high', 'ultra'],
  KEPT = 'sunbird.picture';
/** The detail this device was stepped down to in the last two weeks, if that is less than its chip promises. */
function stepped() {
  try {
    const k = JSON.parse(localStorage.getItem(KEPT));
    return k && Date.now() - k.at < 14 * 864e5 && TIERS.includes(k.tier) && TIERS.indexOf(k.tier) < TIERS.indexOf(quality.guess()) ? k.tier : null;
  } catch {
    return null;
  }
}
const FREE = { quick: 'Quick race', trial: 'Time trial', versus: 'Two players', dash: 'Endless Dash', stroll: 'Just drive' };
/** Thrown when the player gives up on a road that would not load: everything under way is dropped, and the menu comes back. */
const AWAY = new Error('back to the menu');
export class Game {
  constructor(canvas, root) {
    this.canvas = canvas;
    this.root = root;
    this.mode = null;
    this.race = null;
    this.world = null;
    this.avg = 1 / 60;
    this.last = 0;
    this.faults = new Set();
  }

  // ── engine room ────────────────────────────────────────────────────────────
  async boot() {
    save.load();
    const s = save.data.settings;
    this.auto = stepped();
    quality.set(s.quality === 'auto' ? this.auto || quality.guess() : s.quality);
    this.stage = new Stage(this.canvas);
    this.fx = new Fx(this.stage.scene);
    this.input = new Input();
    this.app = { stage: this.stage, fx: this.fx, audio, input: this.input, ui, save, game: this };
    ui.init(this.root, { save, audio, campaign: EVENTS, cars: CAR_INFO, specs: SPECS, worlds: WORLDS, online });
    this.input.touch = ui.touch;
    this.settings();
    const wake = () => {
      audio.unlock();
    };
    for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wake, { passive: true });
    addEventListener('resize', () => this.resize());
    screen.orientation?.addEventListener?.('change', () => setTimeout(() => this.resize(), 120));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pause();
        audio.pause(true);
      } else if (!this.race?.paused) audio.pause(false);
    });
    bus.on('input:pause', () => this.pause());
    bus.on('settings:changed', () => this.settings());
    addEventListener('hashchange', () => {
      if (lapFromAddress()) location.reload();
    }); // a lap that was pasted over the address of a game that is already open
    requestAnimationFrame(t => {
      this.last = t;
      this.frame(t);
    });
  }
  settings() {
    const s = save.data.settings;
    audio.volumes({ master: s.master, music: s.music, sfx: s.sfx, voice: s.voice });
    this.input.autoGas = s.autoGas !== false;
    this.input.tilt = !!s.tilt;
    const want = s.quality === 'auto' ? this.auto || quality.guess() : s.quality;
    if (want !== quality.tier) this.stage.setQuality(want);
    this.stage.reducedFlashes = s.reducedFlashes;
    const race = this.race;
    if (!race) return;
    for (const c of race.cams || []) c.shake = s.shake;
    for (const h of race.huds || []) h.units?.();
    if (race.director) race.director.subtitles = s.subtitles !== false;
  }
  resize() {
    this.stage.resize();
    this.mode?.layout?.();
  }
  frame(now) {
    requestAnimationFrame(t => this.frame(t));
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.05);
    this.avg += (dt - this.avg) * 0.1;
    if (this.avg < 1 / 50) this.quick = true;
    if (Math.abs(dt - this.avg) < 0.004) dt = this.avg; // steady steps for steady motion
    if (this.mode) {
      try {
        this.mode.update(dt);
      } catch (e) {
        this.fault(e);
      }
      try {
        this.stage.render(dt);
      } catch (e) {
        this.fault(e);
      }
      this.mode?.drawn?.(dt);
    }
    this.watch(dt);
  }
  /** Something went wrong in a frame. Say so once, and keep the picture moving. */
  fault(e) {
    const k = String(e?.stack || e)
      .split('\n', 2)
      .join();
    if (this.faults.has(k)) return;
    this.faults.add(k);
    console.error('[game]', e);
  }
  /** On automatic quality, step down a tier if the machine clearly cannot keep up: under 24 pictures a second, or under 42 although this screen has shown 50 on
   *  this road, or the Stage has already taken away a third of the pixels, or the drawing itself takes too long. (A display that is held at 30 by its power saving does none of these.) The step is remembered for two weeks. */
  watch(dt) {
    if (save.data.settings.quality !== 'auto' || !this.race || this.race.phase !== 'race' || document.hidden || navigator.webdriver) {
      this.slowFor = 0;
      return;
    } // a test browser on a busy machine says nothing about the player's
    const st = this.stage,
      slow = this.avg > FAST || (this.avg > FAIR && (this.quick || st.scale < 0.66 || st.stats.cpu > 18));
    this.slowFor = slow ? (this.slowFor || 0) + dt * (this.avg > FAST ? 1 : 0.625) : Math.max(0, (this.slowFor || 0) - dt);
    if (this.slowFor <= 5) return;
    this.slowFor = -20;
    const i = TIERS.indexOf(quality.tier);
    if (i <= 0) return;
    this.auto = TIERS[i - 1];
    st.setQuality(this.auto);
    try {
      localStorage.setItem(KEPT, JSON.stringify({ tier: this.auto, at: Date.now() }));
    } catch {
      /* then it is found out again next time */
    }
  }

  // ── worlds ─────────────────────────────────────────────────────────────────
  /** Bring a world up behind a sheet of cloth. Leaves the cloth down: call ui.unwipe() when there is something to see. */
  async load(id, variant, { title, line, leave = true } = {}) {
    if (this.world?.id === id && this.world.variant === variant) {
      await ui.wipe(id);
      this.clear();
      return this.world;
    }
    await ui.wipe(id);
    this.clear();
    this.world?.dispose();
    this.world = null;
    this.quick = false;
    audio.music.prepare(id);
    const l = await ui.go('loading', { world: id, title: title || WORLDS[id].name, line });
    this.onReady?.();
    const t0 = performance.now();
    for (let again = 0; !this.world; again++) {
      try {
        this.world = await loadWorld(id, { stage: this.stage, fx: this.fx, audio, variant, again, onProgress: k => l.set(k * 0.9) });
      } catch (e) {
        if (!e.missing) throw e;
        console.warn('[game]', e.message);
        if ((await l.fail({ leave })) === 'leave') {
          await l.done();
          throw AWAY;
        }
        if (again && (await this.online())) {
          location.reload();
          await new Promise(() => {});
        } // the site answers, but this page cannot get the file: a new page can
      }
    }
    this.weather();
    const v = this.world.v;
    audio.ambience(v.ambience || id, 1.5);
    const cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.25, 9000);
    cam.position.set(0, 60, 0);
    this.stage.views = [{ camera: cam, rect: [0, 0, 1, 1], fx: {} }];
    await this.stage.compile();
    l.set(1);
    const wait = 900 - (performance.now() - t0);
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    await l.done();
    return this.world;
  }
  /** Does the site answer at all? */
  online() {
    return fetch(new URL('../files.json', import.meta.url), { method: 'HEAD', cache: 'no-store' }).then(
      r => r.ok,
      () => false,
    );
  }
  /** Do something that ends at the menu. A road that would not load ends there as well. */
  async home(fn) {
    try {
      return await fn();
    } catch (e) {
      if (e !== AWAY) throw e;
      this.input.players = 1;
      this.leave = null;
      this.clear();
    }
  }
  weather() {
    const w = this.world.v.weather;
    this.fx.weather(w ? w[0] : null, w ? w[1] : 0, 0);
  }
  clear() {
    this.mode = null;
    if (this.race) {
      this.race.dispose();
      this.race = null;
    }
    this.backdrop?.dispose();
    this.backdrop = null;
  }
  /** The living picture behind the title and menus: your car, parked somewhere in the furthest world you have reached. */
  async showBackdrop() {
    if (this.backdrop) return;
    const ev = unfinished(save) ? eventById('kilele-2') : save.current(),
      first = EVENTS.find(e => e.world === ev.world);
    if (this.world?.id !== ev.world) await this.load(ev.world, first.variant, { leave: false });
    else this.clear();
    this.backdrop = new Backdrop(this.app, this.world);
    this.mode = this.backdrop;
    this.weather();
  }

  // ── the story of one evening ───────────────────────────────────────────────
  async start() {
    await this.boot();
    const go = this.shortcut();
    if (go) {
      this.onReady?.();
      return go;
    }
    const lap = await fittingLap();
    if (lap) {
      history.replaceState(null, '', location.pathname + location.search);
      this.onReady?.();
      await this.home(() => this.free('trial', { lap }));
    }
    await this.showBackdrop();
    audio.music.play('menu', { fade: 1 });
    ui.unwipe();
    await ui.go('title', { fresh: save.isNew });
    if (!save.data.seen.prologue) {
      if (!save.data.name || save.isNew) {
        const n = await ui.go('name', { name: save.data.name });
        save.data.name = n.name;
        save.data.difficulty = n.difficulty || save.data.difficulty;
        save.commit();
      }
      await this.home(() => this.opening());
    }
    for (;;) await this.home(() => this.menu());
  }
  async opening() {
    await prologue(this);
    save.data.seen.prologue = true;
    save.commit();
    await this.garageScene('intro');
    await this.event('pwani-1', { straight: true });
    await this.story();
  }
  async menu() {
    await this.showBackdrop();
    audio.music.play('menu', { fade: 1.5 });
    ui.unwipe();
    const a = await ui.go('menu', { canContinue: save.event('pwani-1').done, next: save.current() });
    if (a.type === 'story') return this.story();
    if (a.type === 'garage') return this.garage();
    if (a.type === 'settings') {
      await ui.go('settings');
      return this.settings();
    }
    if (a.type === 'classic') {
      location.href = './classic/';
      return new Promise(r => addEventListener('pageshow', r, { once: true }));
    } // on the way back the browser may show this page just as it was left
    if (a.type === 'prologue') return this.opening();
    if (a.type === 'credits') return ui.go('credits');
    if (['quick', 'trial', 'versus', 'dash', 'stroll'].includes(a.type)) return this.free(a.type);
  }
  /** You stopped above the summit. fresh: from bank(), so that the results count this as well. */
  hatched(fresh = null) {
    const e = save.data.events['kilele-2'];
    if (!e || e.feathers[2]) return;
    const locked = Object.keys(SPECS).filter(c => !save.hasCar(c));
    e.feathers[2] = true;
    save.data.coins += 100;
    save.commit();
    if (!fresh) return;
    fresh.feathers[2] = true;
    fresh.coins += 100;
    fresh.unlock.push(...locked.filter(c => save.hasCar(c)));
  }
  async story() {
    if (unfinished(save)) await ledge(this); // whoever won the summit and left goes back up there first
    let focus = save.current().id;
    for (;;) {
      await this.showBackdrop();
      audio.music.play('story', { fade: 1.5 });
      ui.unwipe();
      const m = await ui.go('map', { focus });
      if (m.type === 'back') return;
      if (m.ledge) {
        await ledge(this);
        focus = save.current().id;
      } else focus = (await this.event(m.id)) || m.id;
    }
  }
  /** One campaign event, from the briefing to the results. Returns the id the map should look at next. */
  async event(id, { straight = false } = {}) {
    const ev = eventById(id),
      rec = save.event(id);
    let car = save.data.car;
    if (!straight)
      for (;;) {
        const b = await ui.go('briefing', { event: ev });
        if (b.type === 'back') return id;
        if (b.type === 'garage') {
          await this.garage();
          await this.showBackdrop();
          ui.unwipe();
          continue;
        }
        car = b.car || save.data.car;
        break;
      }
    await this.load(ev.world, ev.variant, { title: ev.name, line: ev.goal });
    let tell = !rec.done && !!SCENES[id + ':before'],
      again = false;
    const bird = id === 'kilele-2' ? await nest(this) : null;
    // who made this: once, on the way out of the last event, whatever became of the tries after the win
    const names = async () => {
      if (id !== 'nyota-1' || !save.event(id).done || save.data.seen.credits) return;
      await ui.wipe('nyota');
      this.clear();
      await this.credits();
      save.data.seen.credits = true;
      save.commit();
    };
    try {
      for (;;) {
        const r = await this.drive(eventConfig(ev, save, car), { scene: tell ? id + ':before' : null, track: ev.world, again });
        tell = false;
        again = true;
        if (r.type === 'quit') {
          this.clear();
          await names();
          return id;
        }
        const film = this.film(this.race);
        let out = r.out;
        const fresh = this.bank(ev, out); // the win is safe before the free road begins: it may be left by closing the window
        if (id === 'kilele-2' && out.won) out = await summit(this, this.race, out, bird, () => this.hatched(fresh));
        if (out.left === 'restart') {
          film?.drop();
          await this.load(ev.world, ev.variant);
          continue;
        }
        audio.music.play(out.won ? 'win' : 'lose', { fade: 0.6 });
        this.race?.hideHud();
        const a = await ui.go('results', {
          event: ev,
          results: out.results,
          you: out,
          feathers: out.feathers,
          fresh: fresh.feathers,
          coins: fresh.coins,
          best: save.event(id).best,
          unlock: fresh.unlock,
          won: out.won,
          film: film?.offer({ title: ev.name, theme: out.won ? 'win' : 'lose' }),
        });
        film?.drop();
        if (a.gentle) {
          save.data.difficulty = a.gentle;
          save.commit();
        }
        // before going on, or round again: the next try may be lost, and this belongs to the win
        if (out.won && !save.data.seen[id + ':after'] && SCENES[id + ':after'] && !out.told) await this.talk(id + ':after', this.race);
        if (a.type === 'retry') {
          await this.load(ev.world, ev.variant, { title: ev.name, line: ev.goal });
          continue;
        } // the summit leaves another world standing
        await names();
        return out.won ? nextEvent(id)?.id || id : id;
      }
    } finally {
      bird?.dispose();
    }
  }
  /** Write down what was won. */
  bank(ev, out) {
    const e = save.data.events[ev.id] || (save.data.events[ev.id] = { done: false, best: null, place: null, feathers: [false, false, false] }),
      first = out.won && !e.done;
    let n = 0;
    const had = e.feathers.slice(),
      cars = Object.keys(SPECS).filter(c => !save.hasCar(c));
    e.feathers = e.feathers.map((h, i) => {
      if (!h && out.feathers[i]) n++;
      return h || !!out.feathers[i];
    });
    if (out.won) e.done = true;
    e.losses = out.won ? 0 : (e.losses || 0) + 1;
    if (out.time) e.best = e.best ? Math.min(e.best, out.time) : out.time;
    if (out.won) e.place = e.place ? Math.min(e.place, out.place) : out.place;
    const coins = rewards(ev, out.car, out.won, n);
    save.data.coins += coins;
    const st = save.data.stats;
    st.races++;
    if (out.won) st.wins++;
    st.sunbirds += out.stats.sunbirds;
    st.drifts += out.stats.drifts.reduce((a, b) => a + b, 0);
    st.metres += Math.round(Math.max(0, out.car.progress));
    save.commit();
    return { first, coins, feathers: e.feathers.map((h, i) => h && !had[i]), unlock: cars.filter(c => save.hasCar(c)) };
  }
  /** Runs a race, with its opening scene and flyover the first time, and quick restarts after that. */
  async drive(cfg, { scene = null, track, again = false } = {}) {
    let first = !again;
    for (;;) {
      if (this.world.v.stages) this.relight(); // the morning that came up in the last race goes back down
      const race = (this.race = new Race(this.app, this.world, cfg));
      await race.prepare();
      this.weather();
      audio.music.play(this.world.v.music || track || cfg.world, { fade: 1, intensity: 0.3 });
      if (first) {
        race.waitShot();
        this.mode = race;
        ui.unwipe();
        if (scene) await this.talk(scene, race);
        await race.intro();
      } else {
        this.mode = race;
        ui.unwipe();
      }
      const leave = new Promise(r => {
          this.leave = r;
        }),
        r = await Promise.race([race.run().then(out => ({ type: 'done', out })), leave]);
      this.leave = null;
      if (r.type === 'restart') {
        this.keep(race);
        await ui.wipe(cfg.world);
        this.clear();
        first = false;
        if (cfg.event) cfg = eventConfig(cfg.event, save, cfg.players[0].carId);
        continue;
      }
      if (r.type === 'quit') await ui.wipe(cfg.world);
      return r;
    }
  }
  /** Starting again must not throw away what was just driven: the coins of a drive without a flag, a best score or a best lap go in the book and on the board first. */
  keep(race) {
    const { kind, world, players } = race.cfg,
      car = players[0].carId,
      score = race.score;
    if (kind === 'dash' && score > save.data.dash.best) {
      save.data.dash.best = score;
      online.submit('dash', { value: score, car });
    }
    if (kind === 'trial' && race.newBest) online.submit(`trial:${world}`, { value: race.newBest, car });
    if (['dash', 'trial', 'stroll'].includes(kind)) {
      save.data.coins += race.session.player.stats.coins * 5;
      save.commit();
    }
  }
  async pause() {
    const race = this.race;
    if (!race || race.phase !== 'race' || this.pausing || !this.leave) return;
    this.pausing = true;
    race.pause(true);
    const huds = on => race.huds.forEach(h => h.visible?.(on));
    huds(false);
    for (;;) {
      const a = await ui.go('pause', { event: race.cfg.event, cfg: race.cfg });
      if (a.type === 'settings') {
        await ui.go('settings', { inRace: true });
        this.settings();
        continue;
      }
      if (a.type === 'photo') {
        await new Photo(this.app, race).run();
        continue;
      }
      this.pausing = false;
      huds(true);
      race.pause(false);
      if (a.type === 'quit' && (race.myLap || race.score)) return race.retire();
      if (a.type === 'restart' || a.type === 'quit') {
        race.phase = 'leaving';
        this.leave?.({ type: a.type });
      }
      return;
    }
  }
  /** Dialogue over whatever is on screen. */
  async talk(key, race) {
    const sc = SCENES[key];
    if (!sc) return;
    race?.hush?.(true);
    audio.music.duck?.(0.45, 0.5);
    audio.duck?.(0.45, 0.5);
    await ui.go('scene', { lines: sc.lines, place: sc.place, id: key });
    audio.duck?.(0, 0.8);
    save.data.seen[key] = true;
    save.commit();
    race?.hush?.(false);
  }
  async garageScene(key) {
    await ui.wipe('garage');
    this.clear();
    if (this.world) this.world.group.visible = false;
    const g = new Garage(this.app);
    this.mode = g;
    audio.music.play('garage', { fade: 1 });
    ui.unwipe();
    await this.talk(key);
    await ui.wipe('pwani');
    this.mode = null;
    g.dispose();
    this.relight();
  }
  async garage() {
    await ui.wipe('garage');
    this.clear();
    if (this.world) this.world.group.visible = false;
    const g = new Garage(this.app);
    this.mode = g;
    audio.music.play('garage', { fade: 1 });
    ui.unwipe();
    const a = await ui.go('garage', {});
    await ui.wipe('garage');
    this.mode = null;
    g.dispose();
    save.commit();
    this.relight();
    if (a?.type === 'drive') return this.free('stroll', { world: a.world });
  }
  /** the garage borrows the lights: give them back to the world */
  relight() {
    if (!this.world) return;
    this.world.group.visible = true;
    this.world.light();
    this.stage.refreshEnvironment();
    this.weather();
  }
  async credits() {
    await this.showBackdrop();
    audio.music.play('credits', { fade: 1 });
    ui.unwipe();
    await ui.go('credits');
  }
  /** Quick race, time trial, two players, Endless Dash, just driving, or a lap that somebody sent you. */
  async free(kind, { lap = null, world = null } = {}) {
    await this.showBackdrop();
    ui.unwipe();
    let last = world ? { world } : null;
    for (;;) {
      const a = lap
        ? await ui.go('challenge', { lap })
        : kind === 'dash'
          ? { type: 'go', config: { world: 'jiji', variant: 'neon', car: save.data.car } }
          : await ui.go(kind, last || {});
      if (a.type === 'back') return;
      last = a.config;
      const cfg = freeConfig(kind, lap ? { world: lap.world, lap } : { ...a.config }, save);
      await this.load(cfg.world, cfg.variant, { title: lap ? `Race ${lap.name}` : FREE[kind] });
      this.input.players = kind === 'versus' ? 2 : 1;
      await this.rounds(kind, cfg);
      this.input.players = 1;
      await ui.wipe(cfg.world);
      this.clear();
      if (kind === 'dash' || lap) return;
      await this.showBackdrop();
      ui.unwipe();
    }
  }
  /** Drive, see how it went, drive again, until the player has had enough. */
  async rounds(kind, cfg) {
    for (let again = false; ; again = true) {
      const r = await this.drive(cfg, { again }),
        race = this.race;
      if (r.type === 'quit') {
        if (kind === 'stroll' || kind === 'trial') {
          save.data.coins += race.session.player.stats.coins * 5;
          save.commit();
        } // a drive without a flag still pays what was picked up
        return;
      }
      const out = r.out,
        coins = out.stats.coins * 5,
        car = cfg.players[0].carId,
        name = kind === 'dash' ? 'dash' : kind === 'trial' ? `trial:${cfg.world}` : null;
      const won = kind === 'versus' ? out.results[0].you : kind === 'dash' ? (out.extra.score || 0) > save.data.dash.best : out.place === 1; // with two at the wheel, either of them will do; alone in the traffic nobody is beaten, only your own longest run
      let posted = null;
      if (kind === 'dash') {
        const score = out.extra.score || 0;
        out.record = score > save.data.dash.best;
        save.data.dash.best = Math.max(save.data.dash.best, score);
        posted = online.submit(name, { value: score, car });
      }
      const kept = kind === 'trial' && save.data.trials[cfg.world];
      if (kept) posted = online.submit(name, { value: kept.best, car: kept.car }); // always the best one: it may have been driven without a connection
      const board = name ? Promise.resolve(posted).then(() => online.top(name, 8)) : null; // everybody's best, if there is a board and it answers
      save.data.coins += coins;
      save.commit();
      audio.music.play(won ? 'win' : 'lose', { fade: 0.6 });
      race.hideHud();
      const send = race.myLap ? () => this.send(race.myLap, cfg.world) : null;
      const film = this.film(race),
        watch = film?.offer({ title: cfg.lap ? `Race ${cfg.lap.name}` : FREE[kind], theme: won ? 'win' : 'lose', score: out.extra.score });
      const b = await ui.go('results', {
        event: null,
        kind,
        cfg,
        results: out.results,
        you: out,
        coins,
        best: out.best,
        record: kind === 'trial' ? !!out.newBest : out.record,
        won,
        lap: cfg.lap,
        send,
        board,
        film: watch,
      });
      film?.drop();
      if (b.type !== 'retry') return;
      await ui.wipe(cfg.world);
      this.clear();
    }
  }
  /** A film of the race that was just driven, for the results to offer. It is scouted and cut while the counting goes on. */
  film(race) {
    if (!race?.tape.length || race.cfg.kind === 'stroll') return null;
    const got = import('./game/film/index.js')
      .then(m => new m.Film(this, race))
      .catch(e => {
        console.error('[film]', e);
        return null;
      });
    return {
      offer: about => {
        got.then(f => f?.prepare(about));
        const watch = async () => (await got)?.play();
        watch.back = () => {
          got.then(f => f?.back());
        };
        return watch;
      },
      drop: () => {
        got.then(f => f?.drop());
      },
    };
  }
  /** Send a lap to a friend. Resolves with 'shared', 'copied', 'cancelled' or 'failed'. */
  send(rec, world) {
    const lap = lapToSend(rec, world, save.driver),
      s = rec.time,
      clock = `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
    return sendLap(lap, `${lap.name} drove ${WORLDS[world].name} in ${clock}. Can you?`);
  }
  /** ?go=jiji-1 jumps straight to an event, ?all=1 opens everything. Only on a developer's own machine. */
  shortcut() {
    const P = new URLSearchParams(location.search);
    if (!/^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname)) return null;
    if (P.get('all')) {
      for (const e of EVENTS) {
        save.data.events[e.id] = { done: true, best: 90, place: 1, feathers: [true, true, true] };
        save.data.seen[e.id + ':after'] = true;
      }
      save.data.coins = 9999;
      save.data.seen.prologue = save.data.seen.credits = true;
      save.data.name ||= 'Liam';
      save.isNew = false;
      save.commit = () => true;
    }
    const g = P.get('go');
    if (!g) return null;
    const loop = async () => {
      for (;;) await this.home(() => this.menu());
    };
    return (async () => {
      if (g === 'prologue') {
        await prologue(this, { fast: !!P.get('fast') });
        await this.garageScene('intro');
        return loop();
      }
      if (g === 'garage') {
        await this.garage();
        return loop();
      }
      if (g === 'menu') return loop();
      if (g === 'map') {
        await this.home(() => this.story());
        return loop();
      }
      if (g === 'credits') {
        await this.credits();
        return loop();
      }
      if (eventById(g)) {
        await this.home(() => this.event(g, { straight: true }));
        return loop();
      }
      if (['quick', 'trial', 'versus', 'dash', 'stroll'].includes(g)) {
        await this.home(() => this.free(g));
        return loop();
      }
      return loop();
    })();
  }
}
