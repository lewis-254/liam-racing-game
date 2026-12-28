# Contracts

How the pieces of *Turbo Dash: Sunbird* fit together. Read `DESIGN.md` first for what we are making and why.

## Ground rules

- Plain ES modules in `/public/src`, no build step, no TypeScript, no new dependencies. `import * as THREE from 'three'` (r188, vendored at `/public/vendor/three.min.js`, mapped by an import map). Three's `examples/jsm` helpers are **not** shipped: write what you need.
- `/public` is the deployed site. `/dev` holds test pages and never ships. No external requests of any kind from the game except the optional leaderboard in `src/core/online.js`.
- No image, model or audio files, except the icons and the picture that goes with a link (`icons/`). Everything is generated in code. Fonts are self-hosted in `/public/fonts`.
- Metres, seconds, radians. Y up. **Forward is −Z, right is +X.** Colours are authored as sRGB hex; rendering is linear HDR.
- Deterministic worlds: use `rng(seed)` from `core/math.js`, never `Math.random()`, for anything that builds geometry.
- No per-frame allocations in update loops. Reuse vectors. Dispose what you create.
- Family friendly. No real-world brands, logos, teams or people.
- Comments: a line at the top of each file saying what it is, and short notes where something is not obvious. No essays.

### three.js r188 gotchas

- `vColor` is always a **vec4** in built-in shaders. Use `vColor.rgb`.
- `PCFSoftShadowMap` is gone; use `PCFShadowMap` (soft by default now) or `VSMShadowMap`.
- The Stage renders to a linear half-float target and does its own tone mapping and sRGB encode. Never set `toneMapped` or encode colours in a material.
- `Material.prototype.onBeforeCompile` is patched (in `render/shared.js`) so every material receives the global uniforms and our haze. If you need your own `onBeforeCompile`, use `patch(material, 'unique-key', shader => {...})` from `render/shared.js`. For a raw `ShaderMaterial`, set `fog: true` and include the fog chunks if it should receive haze.
- Additive materials: `defines: { FOG_FADE: 1 }` so haze dims them.

## Seeing your work

`npm run dev` serves the game at `http://localhost:4173` (`/` is `/public`, `/dev/` is `/dev`). On your own machine the address takes shortcuts, and `window.game` is the running game:

| Address | What you get |
|---|---|
| `/?go=jiji-1&all=1` | straight into an event, or `prologue`, `garage`, `menu`, `map`, `credits`, `quick`, `trial`, `versus`, `dash`, `stroll`. `all=1` opens everything, in a save that is thrown away |
| `/dev/play.html?event=jiji-1&auto=1&skip=1&t=40&q=high` | a race that drives itself, 40 seconds in, at one level of detail |
| `/dev/world.html?world=pwani&variant=morning` | one world: walk along its road, look at it from anywhere, count what it draws. `__clear()` in the console lists what stands on the road |
| `/dev/car.html`, `fx.html`, `audio.html`, `music.html`, `structures.html`, `ui.html` ... | one part at a time |

`dev/harness.js` gives you a Stage, an orbit camera and light in four moods; copy `dev/kit.html` to start a page of your own.

`tests/support/three.mjs` lets Node load the game's modules, and `tests/support/drive.mjs` loads worlds and drives races without a screen. `node --import ./tests/support/three.mjs --test tests/race.test.mjs` runs one file.

## Where things are

| Area | Files |
|---|---|
| Foundation and flow | `src/main.js`, `src/game.js`, `src/core/*`, `src/game/*`, `index.html`, `sw.js` |
| The race | `src/race/*`, `src/car/physics.js`, `src/track/*` |
| Picture | `src/render/*`, `src/fx/*` |
| Cars | `src/car/models/*` |
| Sound and music | `src/audio/*` |
| Interface | `src/ui/*`, `css/*` |
| Story | `src/story/*` |
| Worlds | `src/world/<id>.js` and `src/world/<id>/*`; the props they share in `src/world/props/*`. The brief is `docs/WORLDS.md` |

Prop files may be split (`flora_trees.js`, `structures_coast.js`...); import from the first name, which re-exports the rest.

---

## Shared state: `render/shared.js`

`G` holds global shader uniforms (time, sun, sky colours, haze, wind, wet, snow, night, player position, planar reflection). `GLSL_NOISE` and `GLSL_SKY` are shader snippets. `skyGradient(dir)` is the sky colour without clouds; haze uses the same function, so distant things always match the sky behind them. `GLSL_REFLECT` samples the planar mirror (wet roads, water). `G.uFlash` is lightning: set it to 1 and the Stage lights the sky and ambient, then decays it. `G.uCarCube` / `uCarCubeOn` is a small live cube map around the player for car paint (off on low tiers).

## Quality: `core/quality.js`

`quality.tier` is `low | medium | high | ultra`; fields: `dpr, msaa, shadow, shadowDist, bloom, reflections, particles, foliage, terrain, envCube, post, viewDist`. Targets: 60 fps at 1440×900 on an M1 at `high`; 60 fps on a good phone at `medium`; 30+ on a weak phone at `low`. Budgets per frame are in `docs/WORLDS.md`.

## Stage: `render/stage.js`

```js
const stage = new Stage(canvas);
stage.scene; stage.renderer; stage.sun; stage.focus /* Vector3: centre of the shadowed area */
stage.views = [{ camera, rect: [x, y, w, h] /* 0..1, origin bottom-left */, fx: {}, ready(i), done(i) /* optional: just before and after this view is drawn */ }];   // 1 view, or 2 for split screen
stage.setAtmosphere(preset, seconds = 0);     // blends from the current look when seconds > 0
stage.setReflection({ point: Vector3, normal: Vector3, amount } | null);  // planar mirror, call every frame; fills G.uReflTex / uReflMatrix / uReflOn
stage.refreshEnvironment();                   // rebuild image-based light from the sky
stage.still /* true: time stands still, only the camera moves */; stage.fine /* pixels per point for one very good picture */; stage.lend(view, w, h) /* one picture of any size */;   // for photo mode and the film
stage.inset = null;                           // { draw(stage, dt), dispose() }: drawn over the finished picture (the rear-view mirror, render/rearview.js)
stage.setQuality(tier); stage.resize(); await stage.compile(); stage.render(dt); stage.snapshot() // -> Promise<Blob> png
```

`view.fx` is written by the game every frame: `{ speed 0..1, boost 0..1, sunbird 0..1, hit 0..1, flash 0..1, fade 0..1, fadeColor '#hex', letterbox 0..1, desat 0..1, focus: { distance, amount } | null, underwater 0..1, frost 0..1 (ice growing in from the corners of the glass) }`.

**Atmosphere preset** (every field optional; missing fields fall back to a neutral default):

```js
{ zenith, mid, horizon, ground, sunGlow,            // css colours
  band: [midStart, zenithStart], glow: [widePower, wideAmount, tightPower, tightAmount],
  sunDir: [x, y, z],                                // toward the sun or moon
  disc: { size /* degrees */, color, intensity },   // sun disc
  moon: { dir: [x,y,z], size, color, intensity } | null,
  clouds: { cover 0..1, scale, speed, lit, shade, soft 0..1, streak 0..1, height 0..1 } | null,
  stars 0..1, milkyway 0..1,
  sun: { color, intensity }, ambient: { sky, ground, intensity }, env /* image light amount */,
  fog: { density, base, falloff, max },
  exposure,
  grade: { contrast 1, saturation 1, warmth 0 /* -1..1 */, tint 0, lift: [r,g,b], gamma: [r,g,b], gain: [r,g,b], vignette 0..1, grain 0..1 },
  bloom: { threshold, strength, radius }, rays 0..1 /* god rays */, haze 0..1 /* heat shimmer */, lensRain 0..1,
  wet 0..1, snow 0..1, night 0..1 }
```

## Cars: `car/models/index.js`

```js
export const CAR_IDS = ['farasi','swala','kifaru','tembo','duma','nganya','heroe','kivuli','yai'];
export const CAR_INFO = { farasi: { name, meaning, blurb /* one sentence */, paints: [[main, second], ...], number } , ... };
export function createCar(id, { paint, paint2, number, plate /* the driver's name */, pod /* rally lamps for night roads */, egg, detail = 'high' /* or 'low' for rivals far away */ } = {}) // -> CarModel
```

```js
CarModel {
  id,
  root,        // THREE.Group: origin on the ground, middle of the wheelbase, nose toward −Z. The game drives its position/quaternion
  body,        // THREE.Group inside root: everything sprung. The game sets body.position.y, body.rotation.x (pitch), body.rotation.z (roll)
  wheels: [FL, FR, RL, RR].map({ pivot /* Group: steer yaw, suspension y */, spin /* Object3D that rolls */, r, x, z, front }),
  dims: { length, width, height, wheelbase, track },
  exhausts: [Vector3], lamps: { head: [Vector3], tail: [Vector3] },   // in body space
  set({ steer /* rad, + = right */, spin /* rad */, brake 0..1, lights 0..1, boost 0..1, egg 0..1, crack 0..1, dirt 0..1, ghost 0..1, gold 0..1, time, dt,
        hazard 0..1 /* flashers */, air /* metres above the road: keeps the contact shadow on the ground */, dirtColor /* this world's soil */, blur 0..1 /* wheels, normally worked out */ }),
  setPaint(main, second), setNumber(n), setPlate(name), show(part, on) /* optional pieces such as 'pod' */, setGhost(0..1), dispose()
}
```

The how-to for building a car is the comment at the top of `car/models/toolkit.js`. `game/carview.js` drives a model from a `CarSim`.

Rolling forward turns a wheel so its top moves toward −Z. Budget: `high` ≤ 45k triangles and ≤ 12 draw calls; `low` ≤ 9k and ≤ 5.

## The simulated car: `car/physics.js` (`CarSim`)

Cars live in **track space**: `s` metres along the road, `d` metres right of the centre line, `y` metres above the surface, `psi` yaw relative to the road (+ = pointing right). World pose is derived every step. Effects, sound and interface read these fields and never write them:

```js
{ index, carId, driver, name, isPlayer, spec,
  s, d, y, psi, lap, progress, pos: Vector3, quat: Quaternion, vel: Vector3, fwd: Vector3, up: Vector3,
  speed /* m/s */, kmh, gear 1..6, rpm 0..1, steer −1..1, throttle 0..1, brake 0..1,
  grounded, airTime, surface /* 'asphalt'|'cobble'|'dirt'|'sand'|'grass'|'gravel'|'water'|'snow'|'ice'|'light' */, offroad, wet 0..1,
  drifting, driftDir −1|1, driftTier 0..3, driftCharge 0..1, slip /* rad */,
  warmth 0..1, boosting, boostAmt 0..1, sunbird 0..1 /* fraction left, 0 = off */, kick 0..1, draft 0..1,
  scrape: { side −1|0|1, force 0..1 }, pitch, roll, heave, wheelY: [4], wheelSpin,
  trick: null | { kind, t 0..1 }, place, finished, lapTimes: [] }
```

## Events: `core/bus.js`

`import { bus } from '/src/core/bus.js'`; `bus.on(name, fn)` returns an unsubscribe function.

`car:drift-start {car}` `car:drift-tier {car,tier}` `car:drift-end {car,tier}` `car:kick {car,tier}` `car:boost {car,on}` `car:sunbird {car,on}` `car:land {car,impact,clean}` `car:jump {car}` `car:trick {car,kind}` `car:wall {car,force,side}` `car:bump {a,b,force,traffic,side}` (`side`: 0 nose to tail … 1 flank to flank) `car:nearmiss {car}` `car:draft {car,on}` `car:pickup {car,kind:'coin'|'nitro'|'egg'}` `car:splash {car,force}` `car:reset {car}` `car:horn {car}`
`race:light {n}` (3, 2, 1) `race:go` `race:start-grade {car,grade:'perfect'|'good'|'late'|'spin'}` `race:away {car}` (over the line for the first time: the clock starts) `race:lap {car,lap,time,best}` `race:final-lap` `race:gate {finish}` (chequered cloth on the gate, or the world's own) `race:place {car,from,to}` `race:finish {car,place,time}` `race:out {car}` `race:end {results}`
`hazard:warn {kind,pos,s,d,r,time}` `hazard:strike {kind,pos,r}` `ui:move` `ui:select` `ui:back` `ui:type {who}` `game:pause {on}`

## Effects: `fx/fx.js`

```js
const fx = new Fx(scene);
fx.spawn(kind, x, y, z, vx, vy, vz, { size, life, color, n = 1, spread = 0 });
//   kinds: smoke dust sand spray snow spark sparkWhite sparkGold sparkFlame ember feather petal confetti debris steam flame
fx.burst(name, pos, { size, color, dir }); // eggCrack sunbirdIgnite geyser bassRing lightning crash splash finish pickupCoin pickupNitro pickupEgg
const cfx = fx.car(model, sim); cfx.update(dt); cfx.dispose();
fx.weather(kind | null, amount 0..1, seconds); // rain snow sand embers petals mist feathers fireflies ash
fx.update(dt, cameras); fx.clear(); fx.dispose();
```

`fx.car` does everything a car trails: tyre smoke, dust and spray by surface, skid marks, drift sparks by tier, boost flame, draft air, wall sparks, brake glow, underglow, and the full Sunbird (wings, trail, light).

## Sound: `audio/audio.js`

```js
audio.unlock();                       // from the first tap or key
audio.volumes({ master, music, sfx, voice });
const e = audio.engine(carId, { player: true }); e.update(sim, dt, { pan, distance, doppler }); e.stop();
audio.play(name, { gain = 1, pan = 0, rate = 1, delay = 0 });
audio.voice(who, text, { rate }) // -> { duration, stop() }  only the laps are called
// every car has its own horn: it answers `car:horn` on the bus (audio/horns.js)
audio.ambience(worldId | null, fade);
audio.duck(amount 0..1, seconds); audio.pause(on);
audio.music.play(trackId, { fade, intensity }); audio.music.set({ intensity 0..1, boost, finalLap, drift, sunbird }); audio.music.stinger(name); audio.music.stop(fade); audio.music.beat // -> { bar, beat, phase, bpm }
```

The sound module listens to the bus itself for car, race and interface events. Music track ids: `menu garage story pwani nyika jiji ziwa moto kilele nyota win lose summit hatch credits`.

## Interface: `ui/ui.js`

The game is one async flow; every screen resolves with what the player chose.

```js
ui.init(root, { save, audio, campaign, cars: CAR_INFO, specs, worlds });
const action = await ui.go(name, params);
const hud = ui.hud(playerIndex, { split: false, mode, touch }); hud.update(state, dt); hud.say(text, { kind }); hud.comment({ icon, text }) /* one small line at the top */; hud.learn('drift') /* which key, until the first race is won */; hud.lower(px /* makes room at the top for the mirror */); hud.destroy();
ui.wipe(worldId) // -> Promise: cloth covers the screen;  ui.unwipe()
ui.room // what the screen on top leaves open: { box: [left, top, right, bottom] in fractions of the window, hide } or null. The menu picture slides so that the car stands there.
        // A screen with one cloth along a side needs nothing; any other shape exports `room(width, height)` beside its `el`. See ui/room.js
ui.touch // on-screen controls: { steer −1..1, drift, boost, brake, visible(on) }
```

| screen | params | resolves with |
|---|---|---|
| `title` | – | `{ type: 'start' }` |
| `name` | `{ name }` | `{ name, difficulty }` |
| `menu` | `{ canContinue, next }` | `{ type: 'story' \| 'quick' \| 'stroll' \| 'trial' \| 'dash' \| 'versus' \| 'garage' \| 'settings' \| 'classic' }` |
| `map` | `{ focus }` | `{ type: 'event', id }` or `{ type: 'back' }` |
| `briefing` | `{ event }` | `{ type: 'go', car }`, `{ type: 'garage' }`, `{ type: 'back' }` |
| `quick`, `trial`, `versus`, `stroll` | the last `config`, or `{}` | `{ type: 'go', config }` or back |
| `challenge` | `{ lap }` | `{ type: 'go' }` or back: a lap that somebody sent |
| `garage` | `{}` | back; emits `garage:show {car, paint, paint2, number}` on the bus while browsing. `{ type: 'drive', world }` when a parcel is to be looked for |
| `shelf` | – | back, or `{ type: 'drive', world }`: the parcels found in *Just drive* |
| `loading` | `{ world, title, line }` | returns at once `{ set(0..1), done() -> Promise }` |
| `story` | `{ id, seconds }` | one press after the text has been read; with `seconds` it is a caption that goes by itself |
| `pause` | `{ event, cfg }` | `{ type: 'resume' \| 'restart' \| 'settings' \| 'photo' \| 'quit' }` |
| `results` | `{ event, results, you, feathers, coins, best, unlock }`; outside the story also `{ kind, cfg, record, lap, send() }` | `{ type: 'next' \| 'retry' \| 'map' }`; `retry` may carry `gentle`, the setting one step down |
| `settings`, `credits` | – | `{ type: 'back' }` |

`hud.update(state)`: `{ place, count, lap, laps, time, best, delta, kmh, gear, warmth, full, boosting, sunbird, driftTier, driftCharge, draft, wrongWay, coins, timer, objective, map: [{ x, y, color, you }], countdown, bestName /* whose lap you are chasing */, parcels: [bool × 3] }`. The HUD gets the track outline once through `hud.track(points)`.

Everything must work with keyboard, mouse, touch and gamepad, from a 360×640 phone to a 2560×1440 desktop, portrait and landscape, with safe-area padding, visible focus and `prefers-reduced-motion`.

**Real data to design against** (already written, read them): `world/info.js` (`WORLDS`: name, meaning, altitude, emblem, palette, blurb), `story/campaign.js` (`EVENTS`), `car/specs.js` (`SPECS` with garage bars and unlock text, `UPGRADES`), `core/save.js` (`save.data`, `save.driver`, `save.car(id)`, `save.event(id)`, `save.feathers()`, `save.open(id)`, `save.hasCar(id)`, `save.commit()`), `story/portraits.js` (`portrait(id, mood, { size, bg, zoom, live })` returns an SVG string; with `live` it blinks; `MOODS[id]` lists what each face can do), `story/parcels.js` (`PARCELS`).

## Building things: `world/kit.js`

`Kit` merges painted primitives into one geometry (`color` plus `aFx` = glow, sway, gloss, tint). `propMaterial()` is the one shared material: wind, night glow, wet sheen, settled snow, per-instance tint. `InstancedField` plants thousands with detail levels, one draw call per level. Read the file: it is short.

A plantable prop is `{ lods: [{ geometry, to }, ...], height, radius }`; the near level may be rich (≤ 2,500 triangles for trees), the far level must be very cheap (≤ 120).

## Worlds: `world/world.js`

`await loadWorld(id, { stage, fx, audio, variant, onProgress })` returns `{ id, def, variant, v, track, line, group, terrain, road, update(dt, info), light(seconds), dispose(), mirror? }`. What a world file exports, what `ctx` offers, and every hook the game reads are in `docs/WORLDS.md`. Shared builders: `track/road.js` (surface), `track/build.js` (`ribbon`, `buildTerrain`, `plant`), `track/water.js`, `world/far.js` (`mountain`, `hills`, `cloudSea`).

## A race: `race/session.js` and `game/race.js`

`Session` (`race/session.js`) is the pure simulation: cars, positions, laps, pickups, results. It knows nothing about pictures, steps at a fixed 120 Hz and also runs in Node, which is how most rules are tested. `Race` (`game/race.js`) owns everything you see: cameras, car models, HUDs, comments, goals. `Race.phase` goes `setup`, `ready`, `intro` (the flyover and the grid), `race`, `after`, `gone`; `session.state` says whether the lights are still red.

Rules that only some events have (dust storm, geysers, lightning, bass rings, traffic, the cold, Kivuli's drain, elimination, the sunrise, Endless Dash) are **systems** in `game/systems`, chosen in `systems/index.js`. Every method is optional:

```js
export default class Thing {
  constructor(race) {}
  init(session) {}            // once, before the grid is shown
  update(dt, session) {}      // inside the simulation step: rules only. May push cars and emit hazard:warn / hazard:strike
  frame(dt, race) {}          // once per drawn frame: pictures and sound
  hud(state, race) {}         // add to the display: state.timer, state.objective, state.bar = { label, value, danger }
  result(extra) {}            // facts for the judge
  dispose() {}
}
```

An event in `story/campaign.js` may carry `tune` (0 to 3: parts in the champion's car) and `fierce` (the least skill of its rivals on *Moto sana*, .93 if left out). `DIFFICULTY` in `race/session.js` says for each setting how good rivals are (`skill`), how much they wait and hurry (`elastic`, `chase`, `keen`) and how much the car helps (`assist`).

`session.rival` is the first champion on the list, or null; `Driver.company` keeps them near you, and `edge` and `gives` in `story/campaign.js` say how well they drive close to the flag. `car.wink` is 0 or 1 for a flash of the lights. After the flag `TvCam` puts the winner into whatever the results leave open (`TvCam.open`, which asks `ui.room`).

Anything a player must react to is announced at least 0.9 s ahead with `hazard:warn`.

## The film of a race: `game/film/index.js`

Every race writes a tape (`game/tape.js`: frame lengths and buttons). After the race the results offer "Watch the film", which drives the tape again and films it. Nothing in a film counts: it has no display, no comments, no goals and never touches the save.

```js
const film = new Film(game, race);            // right after the race, while its tape and its world are there (game.js does this in film(race))
film.prepare({ title, theme, score });        // scouts and cuts in slices of a few milliseconds while the results are counted
await film.play();                            // shows it over the results and comes back when the player has seen enough
film.back();                                  // Back was pressed while the cloth was still coming down: play() returns as soon as there is something behind the results
film.drop();                                  // when the results close
```

How it is put together: `reel.js` (a race re-driven from its tape, hidden until shown), `scout.js` (what happened, and where everybody was), `moments.js` (`choose(report)`: four to six moments, in order, ending on the finish), `sight.js` (what a camera beside the road can see), `cameras.js` (the shots), `cut.js` (storyboards per kind of moment, every camera rehearsed against the log before it is used), `replay.js` (plays the cut where a `Race` stands), `belly.js` (the underside of a car, which only a film ever shows), `titles.js` (title, captions, end card, cloth wipes), `recorder.js` (the saved file).

Rules that only some events have must repeat exactly when the tape is driven again: in a system, `update` may use the session's own random numbers and time, never `Math.random()` or the clock. `tests/film.test.mjs` drives every kind of event twice and compares the two to the last digit.

## Definition of done

1. It runs with no console errors, no shader errors, on all four quality tiers.
2. You looked at it, in context, from the distance and speed the player will see it, in at least two lights. You compared it with the design bible and kept improving until it was something you would put on the box.
3. It meets its budget (measure: `stage.renderer.info`).
4. The API above works exactly as written.
5. Your final report lists: files, any addition to the API, how to use it in a few lines, known gaps.

Do not commit, push, deploy, install packages, or touch the leaderboard.
