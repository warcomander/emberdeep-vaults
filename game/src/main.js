// main.js — Emberdeep Vaults game state, input, tools, wardens, flood clock,
// shot staging for screenshots, and the render loop. Keyboard + mouse + touch.

import { carveMaze, bfsPath, bfsDistances, keyOf, parseKey, edgeKey, DIRS } from './maze-carver.js';
import { BIOMES, LEVELS, gradeFor } from './levels.js';
import { VaultAudio } from './audio-synth.js';
import { makeLayout, cellCenter, drawBoard } from './renderer-iso.js';
import { drawBackground, drawTopBar, drawPanel, drawBanner, drawMenu, drawVictory, drawPause } from './hud-and-screens.js';
import { loadSave, storeSave } from './save-progress.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const game = {
  screen: 'menu',
  time: 0,
  buttons: [],
  particles: [],
  selectedBiome: 0,
  selectedLevel: 0,
  mode: 'campaign',
  save: loadSave(),
  audio: new VaultAudio(),
  shake: 0,
  endlessDepth: 0,
};

function seedFor(recipe) {
  if (game.mode === 'daily') {
    const d = new Date();
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  }
  if (game.mode === 'endless') return recipe.seed + game.endlessDepth * 104729;
  return recipe.seed;
}

function startLevel(index) {
  game.recipe = LEVELS[index];
  game.biome = BIOMES[game.recipe.biome];
  game.maze = carveMaze(game.recipe, seedFor(game.recipe));
  game.layout = makeLayout(game.maze);
  const [sx, sy] = parseKey(game.maze.start);
  game.player = { x: sx, y: sy, px: sx, py: sy, tx: sx, ty: sy, moving: 0 };
  game.queue = [];
  game.explored = new Set();
  game.steps = 0;
  game.seconds = 0;
  game.started = false;
  game.hearts = 3;
  game.score = 0;
  game.gemsGot = 0;
  game.gemsLeft = new Set(game.maze.gems);
  game.hasKey = false;
  game.gateOpen = !game.maze.gate;
  game.freezes = 2;
  game.frozenUntil = 0;
  game.invulnUntil = 0;
  game.hintUntil = 0;
  game.hintPath = null;
  game.marks = new Set();
  game.floodLeft = game.recipe.floodSec;
  game.wardenTimer = 0;
  game.portalCooldown = 0;
  game.wardens = game.maze.wardens.map((k, i) => {
    const [x, y] = parseKey(k);
    return { x, y, px: x, py: y, tx: x, ty: y, moving: 0, alert: false, crowned: game.recipe.crowned && i === 0 };
  });
  reveal();
  game.screen = 'play';
}

game.runeClosed = (i) => {
  // Rune gates cycle: 4s open, 3s closed, staggered per gate.
  const phase = (game.time + i * 2.3) % 7;
  return phase >= 4;
};

function blockedEdges() {
  const blocked = new Set();
  if (game.maze.gate && !game.gateOpen) blocked.add(game.maze.gate.edge);
  game.maze.runeGates.forEach((edge, i) => { if (game.runeClosed(i)) blocked.add(edge); });
  return blocked;
}

function reveal() {
  const { x, y } = game.player;
  for (let dy = -3; dy <= 3; dy += 1) {
    for (let dx = -3; dx <= 3; dx += 1) {
      const nx = x + dx; const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= game.maze.w || ny >= game.maze.h) continue;
      if (Math.abs(dx) + Math.abs(dy) <= 4) game.explored.add(keyOf(nx, ny));
    }
  }
}

game.mapPct = () => Math.round((game.explored.size / (game.maze.w * game.maze.h)) * 100);

game.objective = () => {
  if (!game.gateOpen && !game.hasKey) return 'Find the bronze key (dead end)!';
  if (!game.gateOpen && game.hasKey) return 'Key in hand — open the gate!';
  return 'Escape through the arch!';
};

game.banner = () => {
  if (game.frozenUntil > game.time) return '❄ Golems frozen — run for the glowing arch!';
  if (!game.gateOpen && !game.hasKey) return '🔑 Find the bronze key — dodge the golems!';
  if (!game.gateOpen) return '🔓 Open the bronze gate on the true route!';
  return '✨ The arch is open — escape before the flood!';
};

function burst(cellKey, color, n = 16) {
  const [x, y] = parseKey(cellKey);
  const c = cellCenter(game.layout, x, y);
  for (let i = 0; i < n; i += 1) {
    game.particles.push({
      x: c.x, y: c.y - 14,
      vx: (Math.random() - 0.5) * 190, vy: -Math.random() * 170 - 30,
      r: 2 + Math.random() * 3.4, life: 1, color,
    });
  }
}

function canStep(x, y, dir) {
  if (game.maze.walls[y][x] & dir.bit) return false;
  const nx = x + dir.dx; const ny = y + dir.dy;
  if (nx < 0 || ny < 0 || nx >= game.maze.w || ny >= game.maze.h) return false;
  const edge = edgeKey(keyOf(x, y), keyOf(nx, ny));
  if (blockedEdges().has(edge)) {
    if (game.maze.gate && edge === game.maze.gate.edge && game.hasKey) {
      game.gateOpen = true;
      game.hasKey = false;
      game.score += 400;
      game.audio.gate();
      burst(keyOf(nx, ny), '#ffd23e', 26);
      return true;
    }
    return false;
  }
  return true;
}

function tryMove(dir) {
  const p = game.player;
  if (p.moving > 0) { game.queue = [dir]; return; }
  if (!canStep(p.x, p.y, dir)) {
    game.audio.bump();
    game.shake = Math.max(game.shake, 3);
    return;
  }
  p.tx = p.x + dir.dx; p.ty = p.y + dir.dy;
  p.moving = 1;
  game.started = true;
}

function arrive() {
  const p = game.player;
  p.x = p.tx; p.y = p.ty; p.px = p.x; p.py = p.y; p.moving = 0;
  game.steps += 1;
  game.audio.step();
  reveal();
  const here = keyOf(p.x, p.y);
  if (game.gemsLeft.has(here)) {
    game.gemsLeft.delete(here);
    game.gemsGot += 1;
    game.score += 150;
    game.audio.gem();
    burst(here, '#5ee7ff');
  }
  if (game.maze.keyCell === here && !game.hasKey && !game.gateOpen) {
    game.hasKey = true;
    game.score += 300;
    game.audio.key();
    burst(here, '#ffd23e', 24);
  }
  if (game.maze.portals && game.portalCooldown <= 0 && game.maze.portals.includes(here)) {
    const other = game.maze.portals.find((k) => k !== here);
    const [ox, oy] = parseKey(other);
    burst(here, '#6ee7ff', 22);
    p.x = ox; p.y = oy; p.px = ox; p.py = oy; p.tx = ox; p.ty = oy;
    game.portalCooldown = 1.2;
    game.audio.portal();
    reveal();
    burst(other, '#6ee7ff', 22);
  }
  if (here === game.maze.exit && game.gateOpen) win();
  if (game.queue.length && game.screen === 'play') tryMove(game.queue.shift());
}

function win() {
  const timeBonus = Math.max(0, Math.round(game.floodLeft)) * 8;
  const heartBonus = game.hearts * 250;
  const parBonus = Math.max(0, (game.maze.par * 2 - game.steps)) * 10;
  game.score += 1000 + timeBonus + heartBonus + parBonus;
  game.result = gradeFor(game.steps, game.maze.par, game.hearts);
  const prev = game.save.best[game.recipe.index];
  if (!prev || game.result.stars > prev.stars) {
    game.save.best[game.recipe.index] = { stars: game.result.stars, grade: game.result.grade };
  }
  game.save.totalStars = Object.values(game.save.best).reduce((a, b) => a + b.stars, 0);
  game.save.bestScore = Math.max(game.save.bestScore, game.score);
  storeSave(game.save);
  game.audio.fanfare();
  burst(game.maze.exit, '#ffd23e', 40);
  game.screen = 'victory';
}

function hurt() {
  if (game.invulnUntil > game.time || game.screen !== 'play') return;
  game.hearts -= 1;
  game.audio.hurt();
  game.shake = 9;
  burst(keyOf(game.player.x, game.player.y), '#ff5040', 22);
  if (game.hearts <= 0) {
    game.hearts = 3;
    game.score = Math.max(0, game.score - 500);
    game.floodLeft = Math.max(game.floodLeft, 45);
  }
  const [sx, sy] = parseKey(game.maze.start);
  Object.assign(game.player, { x: sx, y: sy, px: sx, py: sy, tx: sx, ty: sy, moving: 0 });
  game.queue = [];
  game.invulnUntil = game.time + 2;
  reveal();
}

function moveWardens() {
  if (game.frozenUntil > game.time) return;
  const playerKey = keyOf(game.player.x, game.player.y);
  for (const w of game.wardens) {
    if (w.moving > 0) continue;
    const here = keyOf(w.x, w.y);
    const dist = bfsDistances(game.maze, here, blockedEdges());
    const dPlayer = dist.get(playerKey);
    w.alert = dPlayer !== undefined && dPlayer <= 7;
    let next = null;
    if (w.alert && dPlayer > 0) {
      const path = bfsPath(game.maze, here, playerKey, blockedEdges());
      if (path && path.length > 1) next = path[1];
      if (w.alert && dPlayer <= 3 && Math.random() < 0.5) game.audio.alarm();
    } else {
      const options = DIRS.filter((d) => !(game.maze.walls[w.y][w.x] & d.bit)
        && !blockedEdges().has(edgeKey(here, keyOf(w.x + d.dx, w.y + d.dy))));
      if (options.length) {
        const d = options[Math.floor(Math.random() * options.length)];
        next = keyOf(w.x + d.dx, w.y + d.dy);
      }
    }
    if (next) {
      const [nx, ny] = parseKey(next);
      w.tx = nx; w.ty = ny; w.moving = 1;
    }
  }
}

function useTool(action) {
  game.audio.ensure();
  if (action === 'hint') {
    const from = keyOf(game.player.x, game.player.y);
    const target = (!game.gateOpen && !game.hasKey && game.maze.keyCell) ? game.maze.keyCell : game.maze.exit;
    const blocked = blockedEdges();
    if (game.hasKey && game.maze.gate) blocked.delete(game.maze.gate.edge);
    game.hintPath = bfsPath(game.maze, from, target, blocked);
    game.hintUntil = game.time + 3.5;
    game.score = Math.max(0, game.score - 60);
    game.audio.gem();
  } else if (action === 'freeze' && game.freezes > 0) {
    game.freezes -= 1;
    game.frozenUntil = game.time + 4;
    game.audio.freeze();
  } else if (action === 'mark') {
    const here = keyOf(game.player.x, game.player.y);
    if (game.marks.has(here)) game.marks.delete(here); else game.marks.add(here);
  } else if (action === 'dash') {
    game.audio.dash();
    // Dash: glide up to 3 cells along the current facing of the hint route,
    // or simply reveal + brief speed via queued steps toward the exit route.
    const from = keyOf(game.player.x, game.player.y);
    const target = (!game.gateOpen && !game.hasKey && game.maze.keyCell) ? game.maze.keyCell : game.maze.exit;
    const blocked = blockedEdges();
    if (game.hasKey && game.maze.gate) blocked.delete(game.maze.gate.edge);
    const path = bfsPath(game.maze, from, target, blocked);
    if (path && path.length > 1) {
      const dirs = [];
      for (let i = 0; i + 1 < Math.min(path.length, 4); i += 1) {
        const [ax, ay] = parseKey(path[i]);
        const [bx, by] = parseKey(path[i + 1]);
        dirs.push(DIRS.find((d) => d.dx === bx - ax && d.dy === by - ay));
      }
      game.queue = dirs.filter(Boolean);
      if (game.player.moving <= 0 && game.queue.length) tryMove(game.queue.shift());
      game.score = Math.max(0, game.score - 40);
    }
  }
}

function handleAction(action) {
  game.audio.ensure();
  if (action.startsWith('biome:')) {
    game.selectedBiome = Number(action.split(':')[1]);
    game.selectedLevel = game.selectedBiome * 9;
  } else if (action.startsWith('level:')) {
    game.selectedLevel = Number(action.split(':')[1]);
  } else if (action.startsWith('mode:')) {
    game.mode = action.split(':')[1];
  } else if (action === 'start') {
    game.endlessDepth = 0;
    startLevel(game.mode === 'daily' ? 18 : game.selectedLevel);
  } else if (action === 'next') {
    if (game.mode === 'endless') { game.endlessDepth += 1; startLevel(Math.min(35, 18 + game.endlessDepth)); }
    else startLevel(Math.min(35, game.recipe.index + 1));
  } else if (action === 'again') {
    if (game.mode === 'endless') { game.endlessDepth += 1; startLevel(Math.min(35, 18 + game.endlessDepth)); }
    else startLevel(game.recipe.index);
  } else if (action === 'menu') {
    game.screen = 'menu';
  } else if (action === 'resume') {
    game.screen = 'play';
  } else {
    useTool(action);
  }
}

const KEY_DIRS = {
  ArrowUp: DIRS[0], w: DIRS[0], W: DIRS[0],
  ArrowRight: DIRS[1], d: DIRS[1], D: DIRS[1],
  ArrowDown: DIRS[2], s: DIRS[2], S: DIRS[2],
  ArrowLeft: DIRS[3], a: DIRS[3], A: DIRS[3],
};

addEventListener('keydown', (e) => {
  game.audio.ensure();
  if (game.screen === 'menu' && (e.key === 'Enter' || e.key === ' ')) { handleAction('start'); return; }
  if (game.screen === 'victory' && e.key === 'Enter') { handleAction(game.recipe.index < 35 ? 'next' : 'again'); return; }
  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
    if (game.screen === 'play') game.screen = 'pause';
    else if (game.screen === 'pause') game.screen = 'play';
    return;
  }
  if (game.screen !== 'play') return;
  if (KEY_DIRS[e.key]) { e.preventDefault(); tryMove(KEY_DIRS[e.key]); }
  else if (e.key === 'h' || e.key === 'H') useTool('hint');
  else if (e.key === 'f' || e.key === 'F') useTool('freeze');
  else if (e.key === 'c' || e.key === 'C') useTool('mark');
  else if (e.key === 'Shift') useTool('dash');
  else if (e.key === 'r' || e.key === 'R') startLevel(game.recipe.index);
  else if (e.key === 'm' || e.key === 'M') game.audio.muted = !game.audio.muted;
});

canvas.addEventListener('pointerdown', (e) => {
  game.audio.ensure();
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * 1280;
  const y = ((e.clientY - rect.top) / rect.height) * 720;
  for (const b of game.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { handleAction(b.action); return; }
  }
  if (game.screen !== 'play') return;
  // Click a cell: walk the shortest open route there.
  let best = null; let bestDist = 1e9;
  for (let cy = 0; cy < game.maze.h; cy += 1) {
    for (let cx = 0; cx < game.maze.w; cx += 1) {
      const c = cellCenter(game.layout, cx, cy);
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < bestDist) { bestDist = d; best = keyOf(cx, cy); }
    }
  }
  if (!best || bestDist > game.layout.tw * 0.75) return;
  const from = keyOf(game.player.x, game.player.y);
  const blocked = blockedEdges();
  if (game.hasKey && game.maze.gate) blocked.delete(game.maze.gate.edge);
  const path = bfsPath(game.maze, from, best, blocked);
  if (!path || path.length < 2) return;
  const dirs = [];
  for (let i = 0; i + 1 < path.length; i += 1) {
    const [ax, ay] = parseKey(path[i]);
    const [bx, by] = parseKey(path[i + 1]);
    dirs.push(DIRS.find((d) => d.dx === bx - ax && d.dy === by - ay));
  }
  game.queue = dirs.filter(Boolean);
  if (game.player.moving <= 0 && game.queue.length) tryMove(game.queue.shift());
});

// ---- screenshot staging: real renders of real states, deterministic ----
function stageShot(name) {
  const stage = (level, opts = {}) => {
    startLevel(level);
    game.screen = 'play';
    game.seconds = opts.seconds ?? 47;
    game.steps = opts.steps ?? 38;
    game.score = opts.score ?? 6420;
    game.hearts = opts.hearts ?? 3;
    game.gemsGot = opts.gems ?? 4;
    game.started = true;
    const sol = game.maze.solution;
    const at = sol[Math.floor(sol.length * (opts.at ?? 0.45))];
    const [x, y] = parseKey(at);
    Object.assign(game.player, { x, y, px: x, py: y, tx: x, ty: y });
    // explored: solution prefix + radius reveals along it = map fills honestly
    sol.slice(0, Math.floor(sol.length * (opts.at ?? 0.45)) + 1).forEach((k) => {
      const [cx, cy] = parseKey(k);
      for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) {
        const nx = cx + dx; const ny = cy + dy;
        if (nx >= 0 && ny >= 0 && nx < game.maze.w && ny < game.maze.h && Math.abs(dx) + Math.abs(dy) <= 3) {
          game.explored.add(keyOf(nx, ny));
        }
      }
    });
    if (opts.hasKey) game.hasKey = true;
    if (opts.gateOpen) { game.gateOpen = true; game.hasKey = false; }
    if (opts.frozen) game.frozenUntil = 1e9;
    if (opts.hint) {
      game.hintPath = bfsPath(game.maze, at, game.maze.exit, new Set());
      game.hintUntil = 1e9;
    }
    // park first warden two cells from the keeper for drama
    if (game.wardens.length && sol.length > 6) {
      const idx = Math.min(sol.length - 1, Math.floor(sol.length * (opts.at ?? 0.45)) + 3);
      const [wx, wy] = parseKey(sol[idx]);
      Object.assign(game.wardens[0], { x: wx, y: wy, px: wx, py: wy, tx: wx, ty: wy, alert: true });
    }
    game.floodLeft = game.recipe.floodSec * (opts.flood ?? 0.62);
    game.time = 12.4;
  };
  if (name === 'cover') stage(4, { hasKey: true, at: 0.45, seconds: 47, steps: 41, score: 6380 });
  else if (name === 'frost') stage(17, { at: 0.5, seconds: 83, steps: 57, score: 7940, gems: 6, hint: true });
  else if (name === 'void') stage(35, { gateOpen: true, frozen: true, at: 0.62, seconds: 94, steps: 63, score: 9120, gems: 8, hearts: 2, flood: 0.34 });
  else if (name === 'victory') {
    stage(35, { gateOpen: true, at: 0.9, seconds: 118, steps: 71, score: 18460, gems: 11 });
    game.result = { grade: 'S', stars: 3 };
    game.save.totalStars = 96;
    game.screen = 'victory';
  } else if (name === 'menu') {
    game.selectedBiome = 0; game.selectedLevel = 5; game.screen = 'menu'; game.time = 12.4;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) game.time += dt;
  game.buttons = [];

  if (game.screen === 'play' && !shot) {
    if (game.started) {
      game.seconds += dt;
      game.floodLeft -= dt;
      if (game.floodLeft <= 0) {
        game.floodLeft = 45;
        hurt();
      }
    }
    game.portalCooldown = Math.max(0, game.portalCooldown - dt);
    const p = game.player;
    if (p.moving > 0) {
      p.moving -= dt / 0.15;
      const t = 1 - Math.max(0, p.moving);
      p.px = p.x + (p.tx - p.x) * t;
      p.py = p.y + (p.ty - p.y) * t;
      if (p.moving <= 0) arrive();
    }
    game.wardenTimer -= dt;
    if (game.wardenTimer <= 0) {
      game.wardenTimer = game.recipe.crowned ? 0.42 : 0.52;
      moveWardens();
    }
    for (const w of game.wardens) {
      if (w.moving > 0) {
        w.moving -= dt / 0.3;
        const t = 1 - Math.max(0, w.moving);
        w.px = w.x + (w.tx - w.x) * t;
        w.py = w.y + (w.ty - w.y) * t;
        if (w.moving <= 0) { w.x = w.tx; w.y = w.ty; w.px = w.x; w.py = w.y; }
      }
      if (w.x === game.player.x && w.y === game.player.y) hurt();
    }
  }

  game.particles = game.particles.filter((pt) => pt.life > 0);
  for (const pt of game.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 260 * dt; pt.life -= dt * 1.4;
  }

  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
    game.shake = Math.max(0, game.shake - dt * 26);
  }
  if (game.screen === 'menu') {
    drawMenu(ctx, game);
  } else if (game.screen === 'victory') {
    drawVictory(ctx, game);
  } else {
    drawBackground(ctx, game.biome, game.time);
    drawBoard(ctx, game);
    drawTopBar(ctx, game);
    drawPanel(ctx, game);
    drawBanner(ctx, game);
    if (game.screen === 'pause') drawPause(ctx, game);
  }
  ctx.restore();
  requestAnimationFrame(frame);
}

if (shot) stageShot(shot);
else { game.recipe = LEVELS[0]; game.biome = BIOMES[0]; }
window.__emberdeep = game;
requestAnimationFrame(frame);
