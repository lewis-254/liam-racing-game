# Turbo Dash: Sunbird

A Liam Project.

A racing game that runs in a web page. You find a golden egg on the road, belt it into the passenger seat, and drive it from the Indian Ocean to the top of the mountain, 4,985 metres up, before it goes cold. Seven worlds, nine cars, thirteen events.

The first game, four flat lanes and one red car, is still here: it is how the story starts, and you can play it on its own at `/classic/`.

## Playing

| | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Go | W or Up (or automatic) | Right trigger | automatic |
| Steer | A and D, or Left and Right | Left stick | Left thumb |
| Drift | Space | Right bumper | Right thumb |
| Boost | Shift | A | The egg |
| Brake | S or Down | Left trigger | Small button |
| Horn | H | D-pad up | |
| Change view, look back | C, V | Y | |
| Back on the road | R | | |
| Pause | P or Esc | Start | Small button |

Driving well warms the egg. Boost spends the warmth. Fill it right up and press boost, and you find out why it is called Sunbird.

After a race you can watch the film of it, cut from your best moments, and save it as a video. The pause menu has a camera: walk round your car, choose a look, and send the picture home as a postcard. Any lap you are proud of can be sent to a friend as a link, and they race against you.

Steering too slow or too nervous? Settings, also from the pause menu, has *Steering*: calm, normal, quick or very quick.

**Pole pole** is the gentle setting: one finger on the gas is enough to finish any road.

## Running it

There is nothing to install and nothing to build. With [Node](https://nodejs.org) 22 or newer:

```
npm run dev      # then open http://localhost:4173
npm test         # drives every road with nobody watching: a minute or two
npm run files    # after adding or removing a file in public/: renews the list that the offline copy is made from
```

On your own machine `http://localhost:4173/?go=jiji-1&all=1` jumps straight to an event with everything unlocked. `go` can be any event, or `garage`, `map`, `quick`, `trial`, `versus`, `dash`, `stroll` or `credits`.

To try it on a phone in the same house, start it with `HOST=0.0.0.0 npm run dev` and open the address of your computer, port 4173, on the phone.

To put it on the web, serve the `public` folder. Vercel does that by itself whenever `main` changes. If the site ever moves, change its address in the `og:` lines of `public/index.html`, so that chats still show the picture when somebody sends the link.

## Leaderboards

Best times and longest runs can be shared online through the same Supabase project as the first game. Run `docs/leaderboard.sql` there once to switch that on. Without it the game keeps scores in the browser and says nothing. Names typed into the game are then public on the boards; whoever types none is "Racer", and Settings has "Share my times" to turn it off. The first game's own leaderboard is untouched.

## How it is made

Everything you see is drawn in code and everything you hear is played live: apart from the icons and the picture that goes with a link, there are no pictures, models or recordings in this folder, only [three.js](https://threejs.org) and three open typefaces.

| | |
|---|---|
| `public/index.html` | The page. Loads `src/main.js` |
| `public/src/game.js`, `game/` | The flow from title to credits, one race on screen, cameras, special rules |
| `public/src/race/`, `car/`, `track/` | The race itself: rules, rival drivers, car physics, roads. Runs without a screen, which is how it is tested |
| `public/src/world/` | The seven worlds and the prop library they are built from |
| `public/src/render/`, `fx/`, `audio/` | Light, sky, post-processing, particles, engines, music |
| `public/src/ui/`, `public/css/` | Menus and the display |
| `public/src/story/` | Every event, every line anyone says, the portraits |
| `docs/` | What the game is meant to be, and how its parts fit together |
| `dev/` | Workbenches for looking at one thing at a time |
| `tests/` | `npm test` |

## Credits

Type by Afrotype (Tac One, Danfo) and Jeremy Tribby (Barlow), under the Open Font License. 3D by three.js, under the MIT licence.
