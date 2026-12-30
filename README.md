![Tiny Tarmac 2: a red truck piled with packages crossing a river in the desert](public/assets/img/og-image.jpg)

# Tiny Tarmac 2

> **Off the road, onto the dust.**

[![Play Tiny Tarmac 2](play-the-game.svg)](https://tiny-tarmac-2.games.trovster.com)
<br>
[Find out more](https://games.trovster.com/tiny-tarmac/2/)

The sequel to [Tiny Tarmac](https://github.com/trovster/tiny-tarmac), out of town and into the desert. You start at the depot on the edge of town with every package already on the truck, and five places to deliver them. Houses stand on three sides of the yard, so the only way is out into the dust. Stay on the main road or try the dirt tracks: a few are shortcuts, but more of them end at a roadblock, a rock fall, a closed mine or a wreck, and if you wander too far from every track you are lost.

- **Follow the arrow** to the next delivery. It points straight at the place, so the way there is up to you. Signposts mark the dirt tracks that lead to one. Drive into the yellow ring and stop: a package hops off.
- **Tarmac** is fast and grippy, **dirt** is looser and slower, **sand** drags. In the snow nothing grips.
- **A hard knock** throws the top package onto the nearest track. The arrow points you back to it.
- **Mind what you hit.** A cone is £5, a cactus or a tree is £50 because the truck needs fixing, and a signpost is £100: pay the owner. Crash into a telegraph pole and the council bills you £200, on top of the package you lose.
- **Keep an eye on the road.** The odd pickup, camper or tanker comes the other way. Give them room: they stop for you, but they won't get out of your way.
- **Lost?** The arrow keeps pointing at the delivery, however far you are from a track.

Three stars a level: finish, beat the bot's time, and drop nothing. There are five levels, each with its own road and its own places to deliver to: Dust Road (over a river and a railway), Mesa Run (in and out of the mesas), Canyon Pass (switchbacks and three bridges), Night Haul (a figure of eight round a dry lake, and over a river twice) and Christmas (a spiral in to a giant tree). Finish one to open the next (`?unlock` opens them all while developing, `?level=3` starts one).

## Controls

| | Keyboard | Touch |
| --- | --- | --- |
| Steer | ← → or A D | Pads, bottom left (or a thumbstick, in the pause menu) |
| Drive / brake and reverse | ↑ ↓ or W S | Pedals, bottom right |
| Handbrake | Space | Pedal |
| Horn | H | Tap the screen |
| Lights on or off | L | – |
| Reset to the nearest track | R | Button |
| Pause / mute | P or Escape / M | Buttons |

It plays on iPhones, iPads and desktops, and works offline once it has loaded.

## Development

```bash
npm install
npm run dev        # http://localhost:5173/
npm test           # the truck, the levels, the deliveries and the bot
npm run build
node tests/play.mjs  # the bot drives every level and reports its time
```

Three.js, TypeScript and Vite; every model is built in code. The simulation (`src/game/Run.ts`, `Vehicle.ts`, `src/world/Terrain.ts`) draws nothing, so the tests replay whole runs. Each level is drawn by hand in `src/world/Levels.ts`: the line of the road, the deliveries, the shortcuts, the dead ends and the landmarks. Boulders and cacti are scattered from a seed. `Terrain.ts` turns that into tracks, walls and signposts; `Scenery.ts`, `Places.ts` and `Town.ts` draw it. The tests check that nothing solid stands on an open track, that every dead end is shut, and that both ways in to every delivery have a signpost, off the road. After moving a road, run `node tests/play.mjs` and set the level's `par` a little above the bot's time.

### The wheels

The wheels move with the suspension while the bed rolls above them, so a hard sway used to push them through it. `Truck` in `src/models.ts` stops each wheel just under the bed, in both games, and a test looks straight down on the empty bed while the truck is thrown about.

See `docs/artwork.md` to regenerate the icons, logo and launch images (`npm run artwork`).
