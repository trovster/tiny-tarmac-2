# Tiny Tarmac 2

![Tiny Tarmac 2: a red truck piled with packages on a desert road](public/assets/img/og-image.jpg)

"Off the road, onto the dust."

The sequel to [Tiny Tarmac](https://github.com/trovster/tiny-tarmac), out of town and into the desert. You start at the depot on the edge of town with every package already on the truck, and five places to deliver them. Stay on the main road, or cut across the dirt tracks, but a shortcut can end at a roadblock or a rock fall, and if you wander too far from every track you are lost.

Play it at https://tiny-tarmac-2.games.trovster.com

## How to play

- **Follow the arrow** to the next delivery. Drive into the yellow ring and stop: a package hops off.
- **Tarmac** is fast and grippy, **dirt** is looser and slower, **sand** drags. In the snow nothing grips.
- **A hard knock** throws the top package onto the nearest track. The arrow points you back to it.
- **Lost?** Be far from every track for a couple of seconds and the arrow points back to the road.
- Three stars a level: finish, beat the bot's time, and drop nothing.
- Five levels: Dust Road, Mesa Run, Canyon Pass, Night Haul and Christmas. Finish one to open the next (`?unlock` opens them all while developing, `?level=3` starts one).

| | Keyboard | Touch |
| --- | --- | --- |
| Steer | ← → or A D | Pads, bottom left (or a thumbstick, in the pause menu) |
| Drive / brake and reverse | ↑ ↓ or W S | Pedals, bottom right |
| Handbrake | Space | Pedal |
| Horn | H | Tap the screen |
| Reset to the nearest track | R | Button |
| Pause / mute | P or Escape / M | Buttons |

It plays on iPhones, iPads and desktops, and works offline once it has loaded.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173/
npm test           # the truck, the levels, the deliveries and the bot
npm run build
node tests/play.mjs  # the bot drives every level and reports its time
```

Three.js, TypeScript and Vite; every model is built in code. The simulation (`src/game/Run.ts`, `Vehicle.ts`, `src/world/Terrain.ts`) draws nothing, so the tests replay whole runs. Levels are generated from a seed in `Terrain.ts`: a winding main road, delivery loops, shortcuts where the road is longest compared with the straight line, and dead ends shut with a roadblock or a rock fall.

### The wheels

In Tiny Tarmac the bed sat on the wheels, so the wheels showed through it when the truck swayed. Here the bed and cab are lifted clear and the drawn roll and suspension travel are limited (`src/game/Rig.ts`). A test flicks the truck at speed and checks the gap every step.

See `docs/artwork.md` to regenerate the icons, logo and launch images (`npm run artwork`).
