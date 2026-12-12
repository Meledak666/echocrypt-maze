# ECHOCRYPT — your footsteps harden into walls

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Meledak666/echocrypt-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Meledak666/echocrypt-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Entry for the make.fun bounty [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200).

Every tile you leave glows gold, crystallises into a cyan wall behind you after
3 steps, then fades after 14 steps or 5 seconds. A wrong turn can seal the way
back — plan the route, not just the run. Collect 3 violet seals hidden in the
crypt's dead ends to unchain the emerald exit portal, whose beacon is visible
from the first second. The map fills as you explore; runs are timed and counted.

## How to play

- **Run:** WASD / arrow keys, or click a corridor to auto-walk there
- **Sonar Pulse:** right-click or `E` — maps through walls for +3 seconds
- **Wait:** `X` stands still while your echo walls melt
- **Shards** are +150 score, **lanterns** make echo fade faster, pink **drift
  chevrons** slide you one extra tile
- `R` restart · `N` new crypt · `1`–`3` difficulty · `M` mute · `H` help
- Easy / Medium / Large crypts plus a Daily Crypt seed

## Run it

Static and fully offline (no network requests, no libraries, procedural
WebAudio sound). Play locally with `node serve.ts`, then open
http://localhost:8080 — or open `game/index.html` in a desktop browser.
Hand-in program: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
(Node 22, standard library only) copies `game/` + `screenshots/` to the output
and writes `dossier.json` via the vendored make.fun library.

Maze generation is a hybrid recursive backtracker with 25% braiding (tactical
loops, so echo can never soft-lock you), carved chambers, BFS furthest-node
exit placement and maximin-spread seals. Source is split by job under
`game/js/` — `maze/echoTrail.js`, `maze/sealGate.js`, `systems/sonar.js`,
`render/worldRenderer.js` and friends.

MIT licensed. Built by @meledak (Meledak666) with Muse.
