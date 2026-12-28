# Building the worlds

Read `DESIGN.md` first (what the game is), then the ground rules in `CONTRACTS.md`. This file says how a world is put together, what the game needs from it, and what each of the seven should look like.

A lap takes 45 to 60 seconds at about 55 m/s. Think of it as a ride with **eight or nine places in it, each about six seconds long**, and each with something in it that a child would point at.

---

## 1. What makes a world good here

**You see it from a car at 200 km/h**, from a camera 2 m up and 6 m behind, looking 60 to 150 m ahead. Build for that eye, not for a map.

- **Near layer (0 to 12 m past the wall): speed.** Posts, grass, stones, bunting, people, lamp posts. Something must stream past all the time, on both sides, or the car feels slow. Small, cheap, dense, uneven.
- **Middle layer (12 to 150 m): places.** Buildings, trees, herds, rocks. Arrange them in groups with gaps between. A gap is what makes a group a place.
- **Far layer (150 m to the horizon): scale.** Hills, towers, the sea, the mountain. Always at least two silhouettes behind one another with air between them.
- **Sky.** Low light, long shadows. One bright area per view.
- **Things over the road.** Gates, arches, washing lines, branches, bridges: passing under something is the cheapest thrill there is. At least four per lap, never lower than 6.5 m above the road.
- **Reveals.** Close the view down, then open it. Before every big sight there should be a few seconds of something narrow, dark or climbing.
- **Aim the road at things.** Where the road is straight, the player looks at one point for five seconds. Put something there.
- **Life.** Something alive or moving in every view: birds, cloth, people, steam, boats, animals running with the cars.
- **Nothing floats and nothing is stuck on like a sticker.** Bury bases, dress the foot of every building, wall and rock with dust, stones, grass. Put a gutter, a kerb or a drift between the road and whatever stands next to it.
- **Big calm areas, small rich details, one loud accent.** If a view feels busy, remove things. Land keeps natural colours; made things wear kanga colours.

**The world answers.** The player has a horn (`car:horn`). In every world something near the car should react when it sounds: people wave and jump, elephants lift their trunks, flamingos go up, a matatu honks back, the train whistles. Children will find this in the first minute and tell each other about it.

**The mountain is the thread.** The summit you are driving to stands on the horizon of every world (`ctx.mountain`) and grows as you climb: a pale tooth in Pwani, a snow-capped giant in Moto. Give the player a clean look at it at least once a lap, ideally straight ahead.

## 2. Rules that keep it playable

1. **Never touch the shape of the road** (`track.points`, widths, zones, ramps, gaps). It is tuned: AI, jumps and difficulty depend on it. You may move a coin line, nitro can or egg slightly if your scenery changes where it makes sense, but not the count.
2. **Nothing solid between the walls.** The walls are at `d = −wl` and `d = +wr`; cars slide along them. Scenery starts at least 0.4 m outside. Check with `--clear`.
3. **Headroom.** At least 6.5 m above the road, 9 m near ramps and crests, 10 m over jumps (cars fly).
4. **The road must always read.** The surface has to contrast with what is beside it, in every variant, including in fog and at night. The next bend must be visible at least 120 m ahead or be announced by `cornerBoard`s on its outside. Do not plant tall things on the inside of bends within 8 m of the wall.
5. **Bends tell the truth.** Walls, lamp posts and tree lines should follow the road so that the eye can read the corner.
6. **No flicker.** No long rows of evenly spaced, high-contrast bars that strobe at speed (tunnel lights: at least 14 m apart, soft edges). No flashing lights faster than 3 per second.
7. **Low walls are 0.6 to 1 m.** Higher only in the town, tunnels and narrows, where there is something worth being close to.

## 3. The file

`src/world/<id>.js` exports the definition and `build(ctx)`. When it grows past about 250 lines split it into `src/world/<id>/town.js`, `harbour.js` and so on, one file per place, and let `<id>.js` read like a table of contents. **Write it to be read**: one idea per line, normal line lengths, a short comment above each place. Named constants at the top for things a person might want to change.

```js
export default {
  id, track: {...},                         // already there; see rule 1
  variants: { morning: {                    // the first is the default
    atmosphere: {...},                      // stage.setAtmosphere preset, see CONTRACTS
    weather: ['mist', .4] | null,           // rain snow sand embers petals mist feathers fireflies ash
    lights: 0..1,                           // headlamps
    mirror: 0..1,                           // planar reflection on the road (wet) — costs a second render
    dirt: .02, music: 'pwani', ambience: 'pwani',
    shots: [...], stages: [...] } },
  paint: { more: [{ art: 'heart', at: 4.6, d: 0, turn: 0, k: 1 }], none: [[9.6, 14.8]] }, // or `paint: false`. The game paints the road by itself (`world/roadpaint.js`: start line, grid boxes, arrows before bends, words, pictures); this adds to it, or keeps a stretch clean
  shots: [ { t: 3.2, from: P, to: P, look: P, lookTo: P, fov: 48, fovTo: 40, ease: 'inOutCubic' }, ... ],
      // the flyover before a race: 2 or 3 shots of about 3 s, each showing off one place. The game adds the grid shot itself.
      // P is { at: controlPoint, d: metres right, h: metres up } or 'car'
  postcard: { at, d, yaw, shots: [...] },   // where the car stands for the menu, garage and map: the most beautiful still view in the world. Compose it for an empty window, car a little right of the middle: the picture slides by itself so that the car stands clear of whatever cloth is in front of it
  async build(ctx) { ... },
};
```

### ctx

| | |
|---|---|
| `ctx.track`, `ctx.terrain(o)`, `ctx.road(style)`, `ctx.ribbon(o)` | See the comments above `buildTerrain`, `ribbon` and `plant` in `track/build.js` and `buildRoad` in `track/road.js`. Terrain meets the road by itself and passes underneath where a zone is tagged `bridge` or `float`. A ribbon is only drawn from the side its profile faces: list the profile **from the outside in**, or say `double: true` when both sides show |
| `await ctx.water({ y, bed, shallow, deep, clarity, reef, calm, foam, flow, mirror })` | Sea, lake or river. Colour, reefs and foam come from the depth of your terrain, so shape the ground and the water follows. Build it after the terrain. See `track/water.js` |
| `ctx.mountain({ az, dist, height, haze })`, `ctx.hills({ layers })`, `ctx.cloudSea({ y, tall, lit, shade })` | The far distance. Bearings are radians, 0 = −Z, + = to the right, from the middle of the track. See `world/far.js` |
| `ctx.beside(at, { side, past, d, h })` | Position and yaw of a spot next to the road: `side: 1, past: 6` is six metres outside the right wall |
| `ctx.plant({...})` then `ctx.field(props, spots, opts)` | Scatter, then draw as instances with detail levels |
| `ctx.place(prop, { x, y, z, ry, s })`, `ctx.add(object)` | One thing |
| `ctx.update((dt, time, { cameras, cars, player, session, race }) => ...)` | Every frame. `race` is `null` behind the menu |
| `ctx.fx`, `ctx.audio`, `ctx.stage`, `ctx.quality`, `ctx.variant`, `ctx.v` | May be missing in tools: write `ctx.fx?.` and `ctx.audio?.` |
| `await ctx.step(0..1)` | Loading progress and a chance for the page to breathe. Call it often; no single stretch over 50 ms |
| `ctx.on('car:horn', ({ car }) => ...)` | Listen to the race; stops by itself with the world. Useful ones: `car:horn`, `car:sunbird`, `car:splash`, `race:go`, `race:final-lap`, `race:finish` |
| `ctx.onDispose(fn)` | For anything not inside the group |

**Light without a hitch.** Never add a light to the scene, or remove one, or switch its `visible`, while the game is running: every lit material is rebuilt and the picture stands still for a second or more. A fire, a lantern or a flash asks for the one light that is always there: `ctx.fx?.lamp?.(x, y, z, r, g, b, intensity)` in every frame that it burns (linear colour; the brightest near the camera wins). Everything else glows by itself: `LightPools`, emissive paint, `fx.glows`.

`race.note('train')` brings up the comment that waits for it in `story/script.js` (once per race). `player.s`, `player.lap` and `ctx.track.sAt(controlPoint)` tell you where the player is. `ctx.world.mirror = car => 0..1` replaces the fixed `mirror` amount when it should depend on where the car is.

### Hooks the game reads

`def.track.vents` (Ziwa, Moto: the game erupts them; you dress the ground around them), `def.fires` (Kilele: the game draws the fires; you make each a camp), `def.ledge` (Kilele: keep it clear, the ending is staged there), `def.prologue.at` (Pwani), `def.postcard`, `def.shots`, `variants.<name>.stages` (Kilele: `[{ at: 0..1 of the race, atmosphere, seconds, say }]`).

### The parcels

In "Just drive" three small cloth bundles lie along each road (`story/parcels.js`; the game draws them). Two are usually on the verge between the road and the wall, one is in the air over a jump. Nothing of yours may hide them or stand in front of them, and a good place deserves something behind it: a bench, a milestone, a fire, a boat. Keep `mirror`, water and fog such that a child can spot them from 60 m.

### The library

Read the comment at the top of each file and above each export; everything is documented there. **Look before you build**: the thing you want probably exists.

| File | What is in it |
|---|---|
| `props/flora.js` | `plantHabitat(ctx, id, {...})` plants a whole world's vegetation in one call; every plant and rock on its own; `dress(entry, spots)` |
| `props/fauna.js` | `Herd` (elephant, calf, giraffe, zebra, impala, gazelle, buffalo, ostrich, warthog, piglet, donkey, horse, cat, hyrax), `FlamingoFlock`, `SkyFlock` (vulture, kite, lammergeier, gull, crow, starling, sunbirds), `SeaLife` (reef fish, turtles), `Constellation` |
| `props/sunbird.js` | The Sunbird |
| `props/structures.js` | Start gate, stands, boards, flags, bunting; the coast town, fort, lighthouse, jetty, stalls; railway and viaduct, ranger post, airstrip; power station, pipes; mountain hut, snow poles; towers, midrises, arcades, gantries, street lamps, neon, billboards, footbridge, wires |
| `props/people.js` | `Crowd` (instanced, animated), `rowsOf`, and posed people: marshal, fisherman, vendor, bao players, children on walls |
| `props/vehicles.js` | `Fleet` for anything that drives, `matatu`, cars, lorries, boda-bodas; dhows and canoes; the Alfajiri train and `RailPath` |
| `props/signs.js` | `PaintKit` (Kit with prints, bevels, cloth), `Batch` (many different props, one draw call), `LightPools`, every sign and kanga |

If you need something that does not exist, build it with `PaintKit` in your own world folder. 

## 4. Budgets

Measured at 1280×720 in the first event of each world, with all cars, shadows and reflections.

| Tier | Draw calls | Triangles | Frame (M1) |
|---|---|---|---|
| high | ≤ 420 anywhere | ≤ 1.2 million anywhere | median ≤ 13 ms, worst ≤ 18 ms when the machine is quiet |
| medium | ≤ 350 | ≤ 500k | |
| low | ≤ 190 | ≤ 260k | |

World build ≤ 3 s. Use `ctx.thin(spots)` and `ctx.quality.tier` to drop things people will not miss. Split big merged meshes by place so that they can be culled: nothing you cannot see should be drawn. Turn shadows off for anything small, far or above the camera.

## 5. Looking at it

`/dev/world.html?world=pwani&variant=morning` (after `npm run dev`) walks the whole road, looks from anywhere, counts calls and triangles, and lists with `__clear()` anything that stands on the road or hangs too low over it. `/dev/play.html?event=pwani-1&auto=1&skip=1` is the real race, with the computer driving.

Judge full-size pictures. For each one ask: what is this place? What am I looking at? Where does the road go? Would I put this on the box?

---

## 6. The seven worlds

Numbers are control-point positions along the road (`at`). Turn directions are as driven. Every world lists its **places** in order, its **poster frames** (these must be spectacular; check them full size in every variant), its **life**, and its **light**.

### Pwani, the coast (0 m) — `morning`, `sunset`

The first thing anyone sees of this game. It has to make them say "oh". Bright, clean, wide, happy. Clear water is the star.

| at | Place |
|---|---|
| 25 – 3.2 | **The beach road and the grid.** Lagoon and white sand close on the left, coconut palms leaning over the road from both sides, start gate in kanga cloth, a stand and a crowd on the right, ngalawas pulled up on the sand, the mountain dead ahead, tiny and pale |
| 3.2 – 7.6 | **The causeway.** The road leaves the land. White coral-stone arches, a low parapet, turquoise shallows and dark reef on both sides, dhows sailing alongside, reef fish and turtles near the arches, gulls hanging in the wind. The fort grows at the end of it |
| 7.6 – 9.6 | **The fort gate.** Ochre walls, the road goes through the arch. Dark, then a courtyard with cannons, flags, people on the walls, a second arch |
| 9.6 – 14.8 | **The old town.** Cobbles, houses shoulder to shoulder right behind the walls, carved doors, balconies, bougainvillea, kanga lines overhead, shops, cats, children on walls, two street arches, a square at 13.9 with the lighthouse at the end of the view |
| 15 – 18.4 | **The hill.** The town falls away; baobabs, red earth, the whole bay visible from the top (29 m) with the causeway you just drove |
| 18.6 – 19.6 | **The harbour jump.** An inlet cut deep into the land, dhows at anchor and under sail in the gap, jetties, stacked crates, crowds on both banks, bunting across the take-off |
| 20 – 25 | **The palm road home.** Rows of tall palms making a tunnel of stripes, market stalls, madafu sellers, donkeys, then the sea opens again on the last bend |

**Poster frames:** 0.3 · 4.5 · 7.4 · 11 · 13.7 · 18.5 · 23.5
**Ground:** you own the terrain function. Put real sea on the left of the start straight, all around the causeway and in the inlet; sandbars and little islands with a few palms in the lagoon; a beach that shelves gently so that the water shows its bands of colour.
**Light:** `morning` is crisp, blue and gold, with small white clouds. `sunset` is the same place an hour before dark: long orange light, violet shade, lanterns lit in the town, lamps on the dhows, gold on the water.

### Nyika, the wild (560 m) — `golden`, `storm`

Space. The horizon should feel fifty kilometres away. Murram-red road, straw-gold grass, black silhouettes, a giant low sun.

| at | Place |
|---|---|
| 27 – 3.2 | **The plain.** Grid by a ranger post and a wooden stand, safari jeeps, flat-topped acacias far apart, the mountain with snow on it across the plain |
| 3.5 – 6.6 | **The kopjes.** Piled granite taller than houses on both sides of the long left-hander, hyraxes sunning, lone fig or euphorbia on top |
| 7 – 14.4 | **The crests.** The road rises and falls over red ridges. A great baobab marks each crest. Giraffes on the skyline, a herd of zebra, impala and ostrich running beside the cars (outside the wall) from 8.6 to 11, dust in the light |
| 14.4 – 17 | **The airstrip.** Descent past a windsock, a small parked bush plane, a water tower, a wind pump with buffalo and gazelle around it |
| 17.2 – 21.6 | **The train.** The concrete viaduct runs beside the road on the left, about 26 m outside the wall and 11 m up. The Alfajiri comes up from behind and races the player: its nose is level with the player's car for most of the straight (match its speed softly to the player; let it win by a little or lose by a little), passengers wave, the horn sounds, and at 21.3 the line swings over the road and the train crosses above as you drive under it (headroom at least 8 m). `race.radio('train')` as it draws level |
| 21.6 – 23 | **The river.** Shallow brown-gold water across the road, elephants drinking and throwing dust on the bank, doum palms, reeds, a warthog family trotting off with its tails up |
| 23.4 – 27 | **The red road home.** Termite mounds, whistling thorns, a village fence, children running along it |

**Poster frames:** 0.3 · 5 · 9.5 · 13.9 · 18.8 (train alongside) · 21 (train overhead) · 22 (elephants)
**Ground:** broad swells, dry riverbeds, open plain. Red earth near the road fading into gold grass. The plain must look endless: hide the end of the terrain with haze and `hills`.
**Light:** `golden`: sun low in the west, everything rim-lit, dust glowing. `storm`: the light turns copper, the wind picks up, fewer animals and all of them moving away; the game itself draws the wall of dust.

### Jiji, the city (1,795 m) — `rain`, `neon`

Night. Everything twice: once in the air and once in the wet road. Huge above, crowded below.

| at | Place |
|---|---|
| 21 – 3.2 | **The expressway.** Fourteen metres up. Towers on both sides close enough to look into, gantries over the road, billboards, the round tower with the saucer on top straight ahead of the start straight, traffic lights streaming on the streets below. The grid stands under a gantry of kanga LEDs |
| 3.2 – 7 | **The long curve.** The skyline turns around you. Rooftop bars, water tanks, washing, aircraft beacons, searchlights |
| 7 – 9.2 | **The way down.** The off-ramp drops between the piers, jacarandas in bloom under sodium lamps, petals on the wet road |
| 9.2 – 17 | **Market street.** Shops with their lights on wall to wall, neon and hand-painted signs, arcades, wires, awnings, umbrellas, steam from food stalls, boda-bodas, a matatu stage at 12 with six painted matatus pumping light, a footbridge full of people, the roundabout with its monument at 15.5 |
| 17.6 – 20.6 | **The tunnel.** Tiled, with a kanga mural running its whole length and soft lamps; the sound closes in |
| 20.6 – 21 | **Out.** Straight up the ramp into the sky, with the whole skyline ahead |

**Poster frames:** 0.6 · 2.6 · 5 · 8.6 · 11 · 12.4 · 19 · 21.2
**Notes:** the mirror doubles the cost of what it shows; keep an eye on `--cost`. Light the street with emissive surfaces and `LightPools`, not real lights. `rain` is wetter, bluer and has umbrellas; `neon` is after the rain, clearer, pinker, louder: Achieng's night, with her sound system parked at the stage.
**Mountain:** a black tooth against the glow, seen between two towers from the long curve.

### Ziwa, the lake (990 m) — `dawn`, `mist`

Quiet. The breath between the city and the fire. Water that holds the sky, and then ten thousand birds.

| at | Place |
|---|---|
| 20.5 – 2.4 | **The shore road.** Grid on a spit with water on both sides, a lakeside camp with canoes, a bird hide, gulls, the mountain and its reflection across the lake |
| 2.5 – 6 | **The shallows.** The road disappears; you drive on the sky. Poles and lanterns mark the way. The flamingos stand in thousands on both sides and lift off in a wave as the player comes through (`FlamingoFlock`), pink from end to end, `race.radio('birds')` |
| 6.2 – 9.6 | **The fever trees.** Yellow bark glowing, light falling through in shafts, impala between the trunks, tall grass |
| 10 – 12 | **The spit.** Thin water again, rock islands white with soda, steam ahead |
| 12.5 – 16.4 | **The steam terraces.** Mineral terraces in orange, white and turquoise, boiling pools beside the road, vents (the game erupts them; build the ringed ground around each), Naserian's instruments and tents |
| 17.2 – 20.4 | **The long wade.** The widest water. Empty, huge, still: the mountain mirrored, birds crossing far away, a single fisherman in a canoe |

**Poster frames:** 0.4 · 3.5 (birds lifting) · 7.8 · 11 · 14 · 18.6
**Notes:** the road in the wet zones lies exactly at lake level (y = 0) and has the lake's own look; your water sheet sits just below it. Match the two so well that the edge of the road cannot be seen, and use `ctx.world.mirror` so that reflections are strongest on the water. `mist` closes the view to 200 m and turns everything into layers of grey-pink paper; the birds come out of nothing.

### Moto, fire (1,900 m) — `dusk`, `storm`

Weight and heat. Dark rock pressing in, orange light from below, violet light from above.

| at | Place |
|---|---|
| 25 – 1.8 | **The rim.** Grid beside the power station: turbine hall, cooling stacks breathing steam, silver pipes, floodlights, hard hats in the crowd. The gorge glows on the right |
| 1.8 – 5.5 | **Going down.** Orange cliffs in bands, the road cut into the side, the drop on one side, the first basalt |
| 5.6 – 10 | **The narrows.** Hexagonal basalt columns 25 to 40 m tall on both sides, leaning in, broken ones on the ground, lava glowing in the cracks between them, a strip of violet sky overhead. The tightest and darkest place in the game |
| 11 – 12 | **The leap.** The bridge is broken. A river of lava 60 m wide runs underneath, with a lava fall at its head, heat shimmer, sparks. Light everything from below here |
| 12.5 – 16 | **The floor of the gorge.** It opens out: scorched trees, black sand, sulphur pools, ember rocks, obsidian, a camp of stunt drivers with ramps, tyre stacks and Radi's flags |
| 16.4 – 18.6 | **The pipes.** Steam pipes run beside and over the road in great square arches, leaking jets, valve wheels, warning lamps |
| 19 – 25 | **The switchbacks.** Back up the orange wall; at every turn the whole gorge is visible below with the lava river through it. Campers with lanterns on the ledges |

**Poster frames:** 0.6 · 3.8 · 7.4 · 11.1 · 11.5 (in the air) · 17.4 · 21.5
**Notes:** `emissive` lava with slow crust movement; build it yourself as a river surface with `patch` or a `ShaderMaterial` (look at how `track/water.js` does it). `storm` is night with rain and lightning: `G.uFlash` lights everything for an instant, so the silhouettes must be worth seeing.
**Mountain:** close now, black against the last light, with snow catching it.

### Kilele, the summit (4,985 m) — `night`, `sunrise`, `hatched`

Thin air. Few things, each one strange. The start line is at the top: every lap goes down and climbs back.

| at | Place |
|---|---|
| 24.6 – .8 | **The top.** The hut with lit windows, a weather mast, strings of kanga pennants cracking in the wind, people in big coats round lanterns, the black teeth of the summit standing over the grid, cloud below on every side |
| .8 – 2.8 | **The ridge.** Nothing on either side but air and the sea of cloud. Snow poles, a rope, spindrift blowing across. Keep the outside of the right-hand edge from 1.4 to 2.8 free: the ending is staged on the snow shelf at `ledge` |
| 3 – 11 | **The descent.** Hairpins between black rock and old snow, frozen waterfalls, scree, a camp round the fire at 6.6, the first giant groundsels at about 7 |
| 11.3 – 14 | **The ice tunnel.** Blue ice, lit from inside, light shafts through cracks, bubbles and dark stones frozen in, a glow at the end |
| 14.4 – 16.9 | **The tarn.** Black ice like glass with white cracks in it, reflecting the stars or the sunrise, giant lobelias round the shore, a camp at 14.3 |
| 17 – 24 | **The garden and the climb.** A forest of giant groundsels in the snow, lit by the fire at 20.6; then rock again, the last camp at 24.3, and the top |

**Poster frames:** 0.2 · 1.8 · 6.4 · 9 · 12.6 · 15.4 · 20.4 · 24.6
**Light:** `night`: deep blue, stars, a moon, snow glowing by itself. `sunrise` has `stages`: it starts as night, and by the last lap the snow is pink and gold and the cloud sea is on fire; that change is the reason the race exists, so make every stage beautiful and the last one unforgettable. `hatched` is the morning after, already lit by the lead: keep its values.
**Around:** `ctx.cloudSea` far below; no `ctx.mountain`, because you are on it: build the crown of black teeth yourself so that it matches the silhouette in `world/far.js`.

### Nyota, the stars — `stars`

Joy. Nothing here is real, so nothing may look like a default.

| at | Place |
|---|---|
| 31.4 – 2.4 | **The first light.** A grid floating over a sea of rose and indigo cloud, the two summits standing out of it, everyone you raced on the line, lanterns drifting up |
| 2.5 – 11.4 | **The loop.** Rings of light mark the way in and out; the road glows with kanga patterns that light up under the cars |
| 11.5 – 14.6 | **The comet jump.** A comet hangs beyond the gap; you jump through its tail |
| 14.7 – 18.4 | **The walkers.** The elephant, the giraffe and the horse made of stars walk across the sky beside the road, enormous, unhurried |
| 18.6 – 26.6 | **The barrel roll.** The sky turns over. Feathers of light, a tunnel of slow rings |
| 27 – 31.2 | **The Sunbird.** It flies alongside, close, wings lit, for the length of the straight before the last leap, then climbs away ahead of you |
| 31.6 – 34.9 | **The way home.** The last leap, and the great lantern that answers your horn, with the road back to the start turning under it |

**Poster frames:** 0.4 · 5.6 (upside down) · 13.8 · 16.4 · 22 · 28.6
**Notes:** the road is made of light: give it kanga patterns from the six worlds you drove through, one after the other, so that the last lap goes past the whole journey. Gold, rose and indigo; keep black out of it. Fly the Sunbird with its own `flyTo`, relative to the player's position on the road, never closer than 9 m.

---

## 7. Done means

1. Every place in your table exists, and you would know which one you are in from a single frame.
2. Every poster frame, full size, in every variant, is something you would put on the box. You iterated on them; you did not stop at the first version.
3. `__clear()` lists nothing (a "road/ramp" line is harmless). The world's events run with the AI and finish.
4. Budgets hold on high, medium and low.
5. No console errors, no shader errors, no popping at 55 m/s, no gaps under buildings, no floating trees.
6. The code reads well.
7. Your report says what you built, what is weak, and what you wanted from the library but did not have.
