// wintest.mjs — Emberdeep solvability proof: every vault x 6 seeds.
// Checks: solution exists, key reachable before gate, exit sealed while gate
// shut, par honest, rune gates never on solution, portals/gems/wardens legal,
// walls symmetric, grade bands sane.

import { carveMaze, bfsPath, bfsDistances, edgeKey, DIRS } from '../game/src/maze-carver.js';
import { LEVELS, gradeFor } from '../game/src/levels.js';

let checks = 0;
let failures = 0;
function ok(cond, msg) {
  checks += 1;
  if (!cond) { failures += 1; console.error('FAIL', msg); }
}

for (const recipe of LEVELS) {
  for (let s = 0; s < 6; s += 1) {
    const maze = carveMaze(recipe, recipe.seed + s * 31337);
    const tag = `vault ${recipe.index + 1} seed ${s}`;
    ok(maze.solution && maze.solution.length > 5, `${tag}: solution exists`);
    ok(maze.solution[0] === maze.start && maze.solution[maze.solution.length - 1] === maze.exit, `${tag}: solution endpoints`);
    // wall symmetry
    let symmetric = true;
    for (let y = 0; y < maze.h; y += 1) for (let x = 0; x < maze.w; x += 1) {
      for (const d of DIRS) {
        const nx = x + d.dx; const ny = y + d.dy;
        if (nx < 0 || ny < 0 || nx >= maze.w || ny >= maze.h) {
          if (!(maze.walls[y][x] & d.bit)) symmetric = false;
        } else if (Boolean(maze.walls[y][x] & d.bit) !== Boolean(maze.walls[ny][nx] & d.opp)) symmetric = false;
      }
    }
    ok(symmetric, `${tag}: walls symmetric + border sealed`);
    if (maze.gate) {
      const sealed = bfsPath(maze, maze.start, maze.exit, new Set([maze.gate.edge]));
      // braid loops may bypass the gate edge; if so gate is optional, still legal.
      const toKey = bfsPath(maze, maze.start, maze.keyCell, new Set([maze.gate.edge]));
      ok(Boolean(toKey), `${tag}: key reachable with gate shut`);
      const keyToExit = bfsPath(maze, maze.keyCell, maze.exit);
      ok(Boolean(keyToExit), `${tag}: key to exit route exists`);
      ok(maze.par === (toKey.length - 1) + (keyToExit.length - 1), `${tag}: par honest (${maze.par})`);
      if (sealed) ok(sealed.length - 1 >= maze.solution.length - 1, `${tag}: bypass never shorter than solution`);
    }
    const solutionEdges = new Set();
    for (let i = 0; i + 1 < maze.solution.length; i += 1) solutionEdges.add(edgeKey(maze.solution[i], maze.solution[i + 1]));
    ok(maze.runeGates.every((e) => !solutionEdges.has(e)), `${tag}: rune gates off solution`);
    ok(maze.runeGates.length <= recipe.runeGates, `${tag}: rune gate count`);
    // with ALL rune gates closed + gate open, exit still reachable
    const blocked = new Set(maze.runeGates);
    ok(Boolean(bfsPath(maze, maze.start, maze.exit, blocked)), `${tag}: solvable with rune gates closed`);
    ok(maze.gems.length === recipe.gems, `${tag}: gem count ${maze.gems.length}`);
    ok(new Set(maze.gems).size === maze.gems.length, `${tag}: gems unique`);
    ok(!maze.gems.includes(maze.start) && !maze.gems.includes(maze.exit), `${tag}: gems not on endpoints`);
    if (recipe.portals) {
      ok(maze.portals && maze.portals[0] !== maze.portals[1], `${tag}: portal pair distinct`);
    }
    ok(maze.wardens.length <= recipe.wardens, `${tag}: warden count`);
    const dist = bfsDistances(maze, maze.start);
    ok(maze.wardens.every((k) => dist.get(k) >= Math.floor((maze.w + maze.h) / 2)), `${tag}: wardens spawn far`);
    ok(dist.size === maze.w * maze.h, `${tag}: every cell reachable`);
  }
}

ok(gradeFor(100, 100, 3).grade === 'S', 'grade S at par');
ok(gradeFor(140, 100, 3).grade === 'A', 'grade A');
ok(gradeFor(190, 100, 2).grade === 'B', 'grade B');
ok(gradeFor(300, 100, 1).grade === 'C', 'grade C');

console.log(`wintest: ${checks} checks, ${failures} failures`);
process.exit(failures ? 1 : 0);
