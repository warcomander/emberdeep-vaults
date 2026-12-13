// maze-carver.js — seeded isometric-vault maze generation for Emberdeep.
// Pure logic (no DOM): recursive-backtracker carving, braid loops, a locked
// gate on the true route with its key in a reachable dead end, rune gates on
// shortcuts, a portal pair, gems and warden spawns. Wintest imports this.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, bit: 1, opp: 4 },
  { name: 'east', dx: 1, dy: 0, bit: 2, opp: 8 },
  { name: 'south', dx: 0, dy: 1, bit: 4, opp: 1 },
  { name: 'west', dx: -1, dy: 0, bit: 8, opp: 2 },
];

export const keyOf = (x, y) => `${x},${y}`;
export const parseKey = (k) => k.split(',').map(Number);

export function edgeKey(a, b) { return a < b ? `${a}|${b}` : `${b}|${a}`; }

// Breadth-first route. blockedEdges is a Set of edgeKey() treated as walls.
export function bfsPath(maze, from, to, blockedEdges = new Set()) {
  if (from === to) return [from];
  const prev = new Map([[from, null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    const [cx, cy] = parseKey(cur);
    for (const d of DIRS) {
      if (maze.walls[cy][cx] & d.bit) continue;
      const nx = cx + d.dx; const ny = cy + d.dy;
      if (nx < 0 || ny < 0 || nx >= maze.w || ny >= maze.h) continue;
      const nk = keyOf(nx, ny);
      if (prev.has(nk)) continue;
      if (blockedEdges.has(edgeKey(cur, nk))) continue;
      prev.set(nk, cur);
      if (nk === to) {
        const path = [nk];
        let p = cur;
        while (p) { path.unshift(p); p = prev.get(p); }
        return path;
      }
      queue.push(nk);
    }
  }
  return null;
}

export function bfsDistances(maze, from, blockedEdges = new Set()) {
  const dist = new Map([[from, 0]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    const [cx, cy] = parseKey(cur);
    for (const d of DIRS) {
      if (maze.walls[cy][cx] & d.bit) continue;
      const nx = cx + d.dx; const ny = cy + d.dy;
      if (nx < 0 || ny < 0 || nx >= maze.w || ny >= maze.h) continue;
      const nk = keyOf(nx, ny);
      if (dist.has(nk) || blockedEdges.has(edgeKey(cur, nk))) continue;
      dist.set(nk, dist.get(cur) + 1);
      queue.push(nk);
    }
  }
  return dist;
}

function openDegree(maze, x, y) {
  let n = 0;
  for (const d of DIRS) if (!(maze.walls[y][x] & d.bit)) n += 1;
  return n;
}

export function carveMaze(recipe, seed) {
  const rand = mulberry32(seed);
  const { w, h } = recipe;
  const walls = Array.from({ length: h }, () => Array(w).fill(15));
  const seen = Array.from({ length: h }, () => Array(w).fill(false));
  const stack = [[0, h - 1]];
  seen[h - 1][0] = true;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cx + d.dx; const ny = cy + d.dy;
      return nx >= 0 && ny >= 0 && nx < w && ny < h && !seen[ny][nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rand() * options.length)];
    const nx = cx + d.dx; const ny = cy + d.dy;
    walls[cy][cx] &= ~d.bit;
    walls[ny][nx] &= ~d.opp;
    seen[ny][nx] = true;
    stack.push([nx, ny]);
  }
  // Braid: knock extra loops so wrong turns can recover (more with depth).
  const braidEdges = [];
  for (let i = 0; i < recipe.braid; i += 1) {
    const x = Math.floor(rand() * w); const y = Math.floor(rand() * h);
    const d = DIRS[Math.floor(rand() * 4)];
    const nx = x + d.dx; const ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
    if (walls[y][x] & d.bit) {
      walls[y][x] &= ~d.bit; walls[ny][nx] &= ~d.opp;
      braidEdges.push(edgeKey(keyOf(x, y), keyOf(nx, ny)));
    }
  }

  const maze = { w, h, walls };
  const start = keyOf(0, h - 1);
  const exit = keyOf(w - 1, 0);
  const solution = bfsPath(maze, start, exit);

  // Locked gate sits on the true route; key hides on the start side.
  let gate = null; let keyCell = null;
  if (recipe.keys > 0 && solution && solution.length > 8) {
    const gi = Math.floor(solution.length * (0.45 + rand() * 0.2));
    gate = { a: solution[gi], b: solution[gi + 1], edge: edgeKey(solution[gi], solution[gi + 1]) };
    const reach = bfsDistances(maze, start, new Set([gate.edge]));
    const deadEnds = [...reach.keys()].filter((k) => {
      const [x, y] = parseKey(k);
      return k !== start && openDegree(maze, x, y) === 1;
    });
    // Key dead end at a fair detour (~55% of the deepest reachable), not the
    // farthest corner — par stays honest and the detour stays fun.
    const deepest = Math.max(1, ...deadEnds.map((k) => reach.get(k)));
    deadEnds.sort((a, b) => Math.abs(reach.get(a) - deepest * 0.55) - Math.abs(reach.get(b) - deepest * 0.55));
    keyCell = deadEnds[0] || solution[Math.floor(gi / 2)];
  }

  // Rune gates ride braid shortcuts only — the true route never needs them,
  // so a closed rune gate can delay you but can never seal the vault.
  const solutionEdges = new Set();
  if (solution) for (let i = 0; i + 1 < solution.length; i += 1) solutionEdges.add(edgeKey(solution[i], solution[i + 1]));
  const runeGates = braidEdges.filter((e) => !solutionEdges.has(e)).slice(0, recipe.runeGates);

  const distFromStart = bfsDistances(maze, start);
  const far = [...distFromStart.entries()]
    .filter(([k]) => k !== start && k !== exit && k !== keyCell)
    .sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const deadEndsAll = far.filter((k) => { const [x, y] = parseKey(k); return openDegree(maze, x, y) === 1; });

  const gems = [];
  for (const k of deadEndsAll) { if (gems.length >= recipe.gems) break; if (!gems.includes(k)) gems.push(k); }
  for (const k of far) { if (gems.length >= recipe.gems) break; if (!gems.includes(k)) gems.push(k); }

  let portals = null;
  if (recipe.portals && deadEndsAll.length >= 2) {
    const a = deadEndsAll[deadEndsAll.length - 1];
    const b = deadEndsAll.find((k) => k !== a && !gems.includes(k)) || deadEndsAll[0];
    if (a !== b) portals = [a, b];
  }

  const wardens = [];
  for (const k of far) {
    if (wardens.length >= recipe.wardens) break;
    if (distFromStart.get(k) < Math.floor((w + h) / 2)) continue;
    if (wardens.some((o) => { const [ax, ay] = parseKey(o); const [bx, by] = parseKey(k); return Math.abs(ax - bx) + Math.abs(ay - by) < 4; })) continue;
    wardens.push(k);
  }

  // Par = honest route: start -> key -> exit (gate open), portals ignored.
  let par = solution ? solution.length - 1 : 0;
  if (keyCell && gate) {
    const toKey = bfsPath(maze, start, keyCell, new Set([gate.edge]));
    const toExit = bfsPath(maze, keyCell, exit);
    if (toKey && toExit) par = (toKey.length - 1) + (toExit.length - 1);
  }

  return { ...maze, start, exit, solution, gate, keyCell, runeGates, gems, portals, wardens, par, seed };
}
