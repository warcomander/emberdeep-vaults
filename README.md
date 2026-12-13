# emberdeep-vaults

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/warcomander/emberdeep-vaults/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/warcomander/emberdeep-vaults/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Emberdeep Vaults — a lantern keeper escapes 36 isometric maze vaults across 4 biomes (Ember, Frost, Verdant, Void), each biome adding a rule: bronze keys hide in dead ends and open the gate sealing the true route; rotating rune gates open and shut on a clock, never on the solution; portal pairs fold the vault in half; golem wardens patrol, then hunt along the real shortest route, ending in crowned throne wardens. A flood clock rises while you explore, the whole vault is always visible, and the map fills as you walk. Every run is timed and step-counted against a proven par route, then graded S/A/B/C with up to 3 stars. Tools change your route at a price: reveal route, freeze wardens, chalk marks, dash. Campaign, Daily Vault and Endless modes; keyboard (WASD/arrows), mouse click-to-walk and touch; best times and stars saved; procedural WebAudio; fully offline static files, no build step.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Tests (all 36 vaults × 6 seeds solvable, key reachable with the gate shut, rune gates off the solution, portals/gems/wardens legal, par honest):

```sh
node tests/wintest.mjs
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=t8eh7z42&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
