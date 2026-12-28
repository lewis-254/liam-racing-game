// The film of a race, from the tape to the last button.
//
//   const film = new Film(game, race);      right after the race, while its tape and its world are still there
//   film.prepare({ title, theme });         scouts the race and cuts the film, a few milliseconds a frame, while the results are counted
//   await film.play();                      shows it, and comes back when the player has seen enough. The results are still open underneath
//   film.drop();                            when the results close
//
// Nothing here counts for anything: the race was judged and written down before the first picture of the film.
import { save } from '../../core/save.js';
import { quality } from '../../core/quality.js';
import { WORLDS } from '../../world/info.js';
import { calm } from '../../ui/dom.js';
import { Reel } from './reel.js';
import { Scout } from './scout.js';
import { choose } from './moments.js';
import { Sight } from './sight.js';
import { Room } from './cut.js';
import { Replay } from './replay.js';
import { Titles } from './titles.js';
import { Recorder, canRecord } from './recorder.js';

let lastFilm = null; // which cameras the film before this one used
const DROPPED = Symbol('nobody wants this film any more');
const GENTLE = 4,
  BUSY = 22; // milliseconds of work a frame: behind the results, and behind the cloth
const nap = ms => new Promise(r => setTimeout(r, ms));
const frames = async n => {
  while (n--) await new Promise(r => requestAnimationFrame(r));
};

/** Everything in the world that came with the race and leaves with it: no camera needs to look out for it. */
function propsOf(race) {
  const out = new Set([race.pickups?.group]);
  for (const s of race.systems || []) for (const v of Object.values(s)) for (const o of [v, v?.mesh, v?.group]) if (o?.isObject3D) out.add(o);
  return out;
}

export class Film {
  constructor(game, race) {
    this.game = game;
    this.app = game.app;
    this.tape = race.tape;
    this.cfg = race.tape.cfg;
    this.world = race.world;
    this.props = propsOf(race);
    this.about = {};
    this.gone = false; // the results are closed
    this.wanted = false; // somebody is waiting for it
    this.on = false; // it is being shown
  }

  // ── before anybody asks ────────────────────────────────────────────────────
  /** about: { title, theme: 'win' | 'lose', place, time, score }: what stands on the titles, and the music to go back to. */
  prepare(about) {
    this.about = about;
    this.ready ||= this.scout().catch(e => {
      if (e !== DROPPED) {
        this.failed = e;
        console.error('[film]', e);
      }
    });
    return this.ready;
  }
  /** Give a worker its few milliseconds a frame until it is done. */
  async slices(worker) {
    for (;;) {
      if (this.gone) throw DROPPED;
      if (worker.work(this.wanted ? BUSY : GENTLE)) return;
      await (this.wanted ? nap(0) : frames(1));
    }
  }
  async scout() {
    if (!this.wanted) await nap(700); // the results come in first
    if (this.gone) throw DROPPED;
    const reel = await new Reel({ world: this.world, tape: this.tape, settings: save.data.settings }).load(),
      scout = new Scout(reel);
    try {
      await this.slices(scout);
    } finally {
      reel.dispose();
    }
    this.report = scout.report;
    this.choice = choose(this.report);
    if (this.game.world === this.world) await this.edit();
  }
  /** Look at the place, then cut. Both need the world to be standing. */
  async edit() {
    if (this.sight?.world !== this.world) {
      this.sight = new Sight(this.world, this.props);
      await this.slices(this.sight);
    }
    this.shape = innerWidth / innerHeight;
    const report = { ...this.report, track: this.world.track, v: this.world.v, def: this.world.def };
    this.before ||= lastFilm;
    const room = new Room(report, this.choice, {
      sight: this.sight,
      aspect: this.shape,
      before: this.before,
      seed: Math.round(this.report.paths.to * 1000),
    });
    await this.slices(room);
    lastFilm = room.cut.pictures;
    this.report = report;
    this.cut = room.cut;
  }
  /** Was the phone turned since? Then other cameras are the right ones. */
  get stale() {
    return !this.cut || Math.abs(Math.log(innerWidth / innerHeight / this.shape)) > 0.25;
  }

  // ── showing it ─────────────────────────────────────────────────────────────
  /** Shows the film, and resolves when the results are wanted again. */
  async play() {
    if (this.on || this.gone) return;
    this.on = this.wanted = true;
    this.left = this.regret = false;
    const { game, cfg } = this,
      { ui, audio } = this.app;
    try {
      audio.music.stop(0.5);
      await game.load(cfg.world, cfg.variant, { title: this.about.title }); // the cloth comes down and the race goes home; the world is built again if it was left
      this.world = game.world;
      await this.ready;
      if (this.failed || this.gone) throw this.failed || DROPPED;
      if (this.stale) await this.edit();
      await this.build();
      if (this.regret) throw DROPPED;
      const seen = ui.go('film', { film: this });
      await this.roll();
      await seen; // the screen has called leave() by now
    } catch (e) {
      if (e !== DROPPED) console.error('[film]', e);
      await this.leave();
    }
    await ui.unwipe(); // until the results can be seen again, no key reaches them
    this.on = this.wanted = false;
  }
  /** Back was pressed while the cloth was still down. The results need the cars behind them, so it is only remembered. */
  back() {
    this.regret = true;
  }
  /** Put the film together behind the cloth. */
  async build() {
    const { app, world, report, cut, tape, sight, game } = this;
    this.titles ||= new Titles(this);
    this.replay = new Replay(app, world, report, cut, { tape, sight, calm: calm() });
    await this.replay.load();
    await this.rewind();
    game.race = game.mode = this.replay;
    game.weather();
  }
  /** Everything in place for the first picture. */
  async rewind() {
    const { replay, titles, app } = this;
    replay.hold = true;
    await replay.start();
    await titles.prepare();
    titles.clear();
    replay.cloth = titles.flag ? titles : null;
    replay.over = () => this.end();
    replay.onCut = item => titles.cue(item);
    replay.onFrame = (r, dt) => titles.frame(r, dt);
    replay.onDrawn = dt => this.record(dt);
    titles.cue(replay.item);
    this.rec = !this.saved && canRecord() && quality.tier !== 'low' ? new Recorder(app, titles) : null;
  }
  /** Curtain up. */
  async roll() {
    const { replay, titles, app, world, cfg } = this;
    this.done = false;
    await app.stage.compile();
    await frames(3); // the first pictures cost the most: they are drawn behind the cloth
    if (this.left) return;
    app.audio.pause(false);
    app.audio.music.play(world.v.music || cfg.world, { fade: 0.3, intensity: 0.2, restart: true });
    titles.start();
    this.guard(() => this.rec?.start());
    replay.hold = false;
    this.onState?.('film');
    app.ui.unwipe();
  }
  record(dt) {
    const { rec, replay } = this;
    if (!rec || replay.hold) return;
    this.guard(() => {
      rec.frame(dt);
      if (replay.item.kind === 'card' && replay.since > replay.long - 1.3) rec.fade();
    });
  }
  /** Recording is a present, not a promise: if the browser will not do it, the film plays on without. */
  guard(fn) {
    try {
      fn();
    } catch (e) {
      console.warn('[film] not recording:', e);
      this.rec?.cancel();
      this.rec = null;
    }
  }
  /** The end card has had its time. */
  async end() {
    const { rec, titles, app } = this;
    this.done = true;
    this.rec = null;
    try {
      this.saved = (await rec?.stop()) || this.saved || null;
    } catch (e) {
      console.warn('[film]', e);
    }
    if (this.gone || this.left) return;
    titles.close();
    app.audio.music.play(this.about.theme || 'win', { fade: 1.2 });
    this.onState?.('end');
  }
  /** Once more, from the beginning. */
  async again() {
    const { replay, app } = this;
    this.done = false;
    app.audio.music.stop(0.4);
    await app.ui.wipe(this.cfg.world);
    if (this.left) return;
    this.winding = replay.reload().then(() => this.rewind());
    await this.winding;
    await this.roll();
  }
  /** Behind the cloth, everything the way the results left it. The cars roll on behind them. */
  async leave() {
    if (this.left) return;
    this.left = true;
    const { app, replay, titles, rec } = this;
    this.rec = null;
    rec?.cancel();
    if (!this.done) app.audio.music.stop(0.4);
    await app.ui.wipe(this.cfg.world);
    await this.winding?.catch(() => {}); // out again while it was being wound back: only now does everything stand still
    this.rec = null;
    titles?.clear();
    if (replay && !replay.gone) {
      replay.onDrawn = replay.onFrame = replay.onCut = replay.over = null;
      replay.hold = false;
      if (replay.stand === 'film') replay.stand = 'after';
    }
    if (!this.done) app.audio.music.play(this.about.theme || 'win', { fade: 0.6 });
  }

  // ── keeping it ─────────────────────────────────────────────────────────────
  /** turbo-dash-pwani.mp4 */
  get filename() {
    return `turbo-dash-${this.cfg.world}.${this.saved?.type.includes('mp4') ? 'mp4' : 'webm'}`;
  }
  /** Hand the file to the phone, or put it in the downloads. Answers 'shared', 'saved', 'cancelled' or 'failed'. */
  async save() {
    const { saved, filename } = this;
    if (!saved) return 'failed';
    const file = new File([saved], filename, { type: saved.type.split(';')[0] }),
      phone = matchMedia('(pointer: coarse)').matches;
    if (phone && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `${this.about.title}, ${WORLDS[this.cfg.world].name}` });
        return 'shared';
      } catch (e) {
        if (e.name === 'AbortError') return 'cancelled';
      }
    }
    const url = URL.createObjectURL(saved),
      a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return 'saved';
  }

  /** Nobody can ask for it any more. The replay itself belongs to the game by now, which clears it away like any race. */
  drop() {
    this.gone = true;
    this.rec?.cancel();
    this.titles?.dispose();
    this.rec = this.saved = this.titles = this.sight = this.report = this.choice = this.cut = null;
  }
}
