# best-maze-game-20261212-1200

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/smarttochoice/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/smarttochoice/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**PULSEPATH — route the signal home.** You are a signal pulse inside a glowing
circuit board. Three boards (Boot Trace 19×13, Clock Drift 23×15, Kernel Deep
27×17) each hide 3 cores that unlock the EXIT port. Flip switches to open and
shut cyan/magenta gates and reroute yourself, dodge patrolling sentry viruses
(+5s sting), spend +3s on a hint trace when lost, and hold Shift to overclock.
The schematic map fills in as you explore; every run is timed against par and
counted in steps, cores and explored %.

Controls: WASD/arrows move · click any cell to route there (hover previews the
route) · Shift overclock · H hint trace · P pause · R restart board · M sound.
Static files only, no network, no build step.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand in / verify the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source layout (one job per file): `game/js/maze.js` generation + BFS,
`levels.js` board configs, `state.js` board setup (cores/gates/switches/
sentries), `render.js` all drawing, `input.js` keyboard+mouse, `audio.js`
WebAudio bleeps, `layout.js` geometry/buttons, `random.js` seeded RNG,
`shots.js` staged screenshot scenes, `main.js` loop + actions.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
