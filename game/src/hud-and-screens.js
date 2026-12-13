// hud-and-screens.js — title bar, HUD chips, side panel (minimap that fills
// as you explore, objective, route-changing tools, flood clock), menu with
// biome/mode picks, pause and victory cards. Big type: readable shrunk.

import { BIOMES, LEVELS } from './levels.js';
import { parseKey } from './maze-carver.js';

export function roundRect(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

export function text(ctx, str, x, y, size, color, weight = 700, align = 'left') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function drawBackground(ctx, biome, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, biome.sky[1]);
  grad.addColorStop(1, biome.sky[0]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);
  // drifting embers / spores / stars
  for (let i = 0; i < 70; i += 1) {
    const x = (i * 173 + Math.sin(time * 0.4 + i) * 22) % 1280;
    const y = (i * 97 + time * (6 + (i % 5) * 3)) % 720;
    ctx.globalAlpha = 0.14 + (i % 4) * 0.07;
    ctx.fillStyle = biome.glow;
    ctx.beginPath(); ctx.arc(x, 720 - y, 1.6 + (i % 3), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const vig = ctx.createRadialGradient(640, 360, 320, 640, 360, 820);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1280, 720);
}

export function drawTopBar(ctx, game) {
  const { biome, recipe } = game;
  text(ctx, '🔥 EMBERDEEP', 24, 34, 34, '#fff3d6', 900);
  text(ctx, `${biome.name} · Vault ${recipe.index + 1}/36 “${recipe.name}”`, 26, 66, 16, '#ffe1b0', 700);
  const chips = [
    ['⏱ TIME', fmtTime(game.seconds)],
    ['👣 STEPS / PAR', `${game.steps} / ${game.maze.par}`],
    ['★ SCORE', String(game.score)],
    ['HEARTS', '♥'.repeat(Math.max(0, game.hearts)) + '♡'.repeat(Math.max(0, 3 - game.hearts))],
    ['💎 GEMS', `${game.gemsGot}/${game.maze.gems.length}`],
    ['🗺 MAP', `${game.mapPct()}%`],
  ];
  chips.forEach(([label, value], i) => {
    const x = 392 + i * 146;
    roundRect(ctx, x, 12, 138, 58, 12, 'rgba(20,12,6,0.72)', biome.accent);
    text(ctx, label, x + 69, 30, 13, biome.glow, 800, 'center');
    text(ctx, value, x + 69, 53, 23, '#ffffff', 900, 'center');
  });
}

export function drawPanel(ctx, game) {
  const { biome, maze } = game;
  const px = 924; const pw = 332;
  roundRect(ctx, px, 84, pw, 556, 16, 'rgba(16,10,8,0.78)', 'rgba(255,220,170,0.5)');
  text(ctx, 'MAP — fills as you explore', px + 16, 108, 17, '#fff3d6', 900);
  text(ctx, `${game.mapPct()}%`, px + pw - 16, 108, 17, biome.accent, 900, 'right');
  // minimap
  const mx = px + 16; const my = 126; const mw = pw - 32; const mh = 196;
  roundRect(ctx, mx, my, mw, mh, 10, 'rgba(0,0,0,0.45)', 'rgba(255,255,255,0.18)');
  const cw = mw / maze.w; const ch = mh / maze.h;
  for (let y = 0; y < maze.h; y += 1) {
    for (let x = 0; x < maze.w; x += 1) {
      const k = `${x},${y}`;
      if (!game.explored.has(k)) continue;
      ctx.fillStyle = (x + y) % 2 ? biome.floorA : biome.floorB;
      ctx.fillRect(mx + x * cw + 0.5, my + y * ch + 0.5, cw - 1, ch - 1);
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 2;
      const walls = maze.walls[y][x];
      ctx.beginPath();
      if (walls & 1) { ctx.moveTo(mx + x * cw, my + y * ch); ctx.lineTo(mx + (x + 1) * cw, my + y * ch); }
      if (walls & 8) { ctx.moveTo(mx + x * cw, my + y * ch); ctx.lineTo(mx + x * cw, my + (y + 1) * ch); }
      if (walls & 2) { ctx.moveTo(mx + (x + 1) * cw, my + y * ch); ctx.lineTo(mx + (x + 1) * cw, my + (y + 1) * ch); }
      if (walls & 4) { ctx.moveTo(mx + x * cw, my + (y + 1) * ch); ctx.lineTo(mx + (x + 1) * cw, my + (y + 1) * ch); }
      ctx.stroke();
    }
  }
  const dot = (k, color, r = 5) => {
    const [x, y] = parseKey(k);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(mx + (x + 0.5) * cw, my + (y + 0.5) * ch, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
  };
  dot(maze.exit, '#7dff6a', 6);
  if (maze.keyCell && !game.hasKey && !game.gateOpen && game.explored.has(maze.keyCell)) dot(maze.keyCell, '#ffd23e');
  if (maze.portals) maze.portals.forEach((k) => { if (game.explored.has(k)) dot(k, '#6ee7ff', 4); });
  game.wardens.forEach((w) => { if (game.explored.has(`${w.x},${w.y}`)) dot(`${w.x},${w.y}`, '#ff5040', 4); });
  dot(`${game.player.x},${game.player.y}`, '#ff3355', 6);

  // objective
  roundRect(ctx, px + 16, 336, pw - 32, 58, 12, 'rgba(255,176,58,0.16)', biome.accent);
  text(ctx, '🎯 OBJECTIVE', px + 30, 354, 13, biome.glow, 900);
  text(ctx, game.objective(), px + 30, 378, 16.5, '#ffffff', 900);

  // flood clock
  const frac = Math.max(0, Math.min(1, game.floodLeft / recipeFlood(game)));
  text(ctx, `🌋 Flood clock ${fmtTime(Math.max(0, game.floodLeft))}`, px + 16, 418, 15, '#ffd9b0', 800);
  roundRect(ctx, px + 16, 432, pw - 32, 14, 7, 'rgba(255,255,255,0.14)');
  roundRect(ctx, px + 16, 432, (pw - 32) * frac, 14, 7, frac > 0.3 ? '#ff9a3a' : '#ff4040');

  // tools
  text(ctx, 'TOOLS THAT CHANGE YOUR ROUTE', px + 16, 472, 14, '#ffe1b0', 900);
  const tools = [
    [`✦ Reveal route (H)`, 'hint', '#ff6ec7'],
    [`❄ Freeze ×${game.freezes} (F)`, 'freeze', '#6ee7ff'],
    [`✕ Chalk mark (C)`, 'mark', '#ffffff'],
    [`⚡ Dash (Shift)`, 'dash', '#ffb03a'],
  ];
  tools.forEach(([label, action, color], i) => {
    const x = px + 16 + (i % 2) * ((pw - 32) / 2 + 4);
    const y = 488 + Math.floor(i / 2) * 52;
    const w = (pw - 32) / 2 - 4;
    roundRect(ctx, x, y, w, 44, 10, 'rgba(255,255,255,0.07)', color);
    text(ctx, label, x + w / 2, y + 22, 13.5, '#ffffff', 800, 'center');
    game.buttons.push({ x, y, w, h: 44, action });
  });

  text(ctx, '🔑 Bronze key opens the gate', px + 16, 604, 15, '#ffe9a8', 800);
  text(ctx, '🗿 Golem warden: do not touch!', px + 16, 626, 15, '#ffb3a8', 800);
}

function recipeFlood(game) { return game.recipe.floodSec; }

export function drawBanner(ctx, game) {
  const msg = game.banner();
  const w = Math.min(860, 40 + msg.length * 15.5);
  roundRect(ctx, 458 - w / 2, 652, w, 52, 26, 'rgba(20,12,6,0.85)', game.biome.accent);
  text(ctx, msg, 458, 678, 25, '#fff3d6', 900, 'center');
  text(ctx, 'WASD / arrows / click · P pause · R restart · M mute', 1256, 712, 13, 'rgba(255,255,255,0.75)', 600, 'right');
}

export function drawMenu(ctx, game) {
  const biome = BIOMES[game.selectedBiome];
  drawBackground(ctx, biome, game.time);
  text(ctx, '🔥 EMBERDEEP VAULTS', 640, 84, 58, '#fff3d6', 900, 'center');
  text(ctx, '36 isometric vault mazes · rotating rune gates · portals · golem wardens · flood clock',
    640, 128, 20, '#ffe1b0', 700, 'center');
  text(ctx, 'Carry the lantern, find the bronze key, outrun the flood, escape through the glowing arch.',
    640, 158, 18, 'rgba(255,255,255,0.9)', 600, 'center');

  BIOMES.forEach((b, i) => {
    const x = 92 + i * 282; const y = 196; const w = 262; const h = 196;
    const sel = game.selectedBiome === i;
    roundRect(ctx, x, y, w, h, 18, sel ? 'rgba(255,240,210,0.96)' : 'rgba(20,14,10,0.72)', sel ? b.accent : 'rgba(255,255,255,0.35)');
    // mini iso diamond preview
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        const cx = x + w / 2 + (c - r) * 26;
        const cy = y + 34 + (c + r) * 13;
        ctx.beginPath();
        ctx.moveTo(cx, cy); ctx.lineTo(cx + 26, cy + 13); ctx.lineTo(cx, cy + 26); ctx.lineTo(cx - 26, cy + 13);
        ctx.closePath();
        ctx.fillStyle = (c + r) % 2 ? b.floorA : b.wallTop;
        ctx.fill();
      }
    }
    text(ctx, b.name, x + w / 2, y + 128, 23, sel ? '#3a2410' : '#fff3d6', 900, 'center');
    text(ctx, b.rule, x + w / 2, y + 156, 15, sel ? '#7a5a30' : '#ffe1b0', 700, 'center');
    text(ctx, `Vaults ${i * 9 + 1}–${i * 9 + 9}`, x + w / 2, y + 178, 14, sel ? '#7a5a30' : 'rgba(255,255,255,0.7)', 700, 'center');
    game.buttons.push({ x, y, w, h, action: `biome:${i}` });
  });

  text(ctx, 'Choose a vault', 92, 432, 18, '#fff3d6', 900);
  for (let i = 0; i < 9; i += 1) {
    const idx = game.selectedBiome * 9 + i;
    const x = 92 + i * 78; const y = 452; const w = 68; const h = 64;
    const sel = game.selectedLevel === idx;
    roundRect(ctx, x, y, w, h, 12, sel ? biome.accent : 'rgba(20,14,10,0.72)', 'rgba(255,255,255,0.4)');
    text(ctx, String(idx + 1), x + w / 2, y + 22, 24, sel ? '#2b1606' : '#ffffff', 900, 'center');
    const best = game.save.best[idx];
    text(ctx, best ? `${'★'.repeat(best.stars)} ${best.grade}` : LEVELS[idx].name.split(' ')[0],
      x + w / 2, y + 47, 13, sel ? '#2b1606' : '#ffe1b0', 800, 'center');
    game.buttons.push({ x, y, w, h, action: `level:${idx}` });
  }

  const modes = [['▶ Campaign', 'campaign'], ['📅 Daily Vault', 'daily'], ['♾ Endless Deep', 'endless']];
  modes.forEach(([label, mode], i) => {
    const x = 92 + i * 238; const y = 544; const w = 222; const h = 62;
    const sel = game.mode === mode;
    roundRect(ctx, x, y, w, h, 14, sel ? '#2e9e4f' : 'rgba(20,14,10,0.72)', sel ? '#b6ff9e' : 'rgba(255,255,255,0.4)');
    text(ctx, label, x + w / 2, y + 31, 21, '#ffffff', 900, 'center');
    game.buttons.push({ x, y, w, h, action: `mode:${mode}` });
  });

  roundRect(ctx, 838, 544, 350, 62, 14, '#ffb03a', '#fff3d6');
  text(ctx, '▶  ENTER THE VAULT', 1013, 575, 25, '#2b1606', 900, 'center');
  game.buttons.push({ x: 838, y: 544, w: 350, h: 62, action: 'start' });

  text(ctx, `Total stars ${game.save.totalStars}/108 · Best score ${game.save.bestScore} · WASD/arrows/click · H reveal · F freeze · Shift dash`,
    640, 656, 16, 'rgba(255,255,255,0.85)', 700, 'center');
}

export function drawVictory(ctx, game) {
  drawBackground(ctx, game.biome, game.time);
  const r = game.result;
  roundRect(ctx, 330, 92, 620, 520, 24, 'rgba(255,246,224,0.97)', game.biome.accent);
  text(ctx, '🏆 VAULT ESCAPED!', 640, 152, 44, '#5c3410', 900, 'center');
  text(ctx, `Vault ${game.recipe.index + 1}/36 “${game.recipe.name}” · ${game.biome.name}`, 640, 196, 18, '#8a6435', 700, 'center');
  text(ctx, '★★★'.slice(0, r.stars) + '☆☆☆'.slice(0, 3 - r.stars), 640, 258, 72, '#ffb03a', 900, 'center');
  text(ctx, `Grade ${r.grade}`, 640, 322, 34, '#5c3410', 900, 'center');
  const rows = [
    ['⏱ Time', fmtTime(game.seconds)],
    ['👣 Steps / par', `${game.steps} / ${game.maze.par}`],
    ['💎 Gems', `${game.gemsGot}/${game.maze.gems.length}`],
    ['🗺 Map filled', `${game.mapPct()}%`],
    ['★ Score', String(game.score)],
    ['Campaign stars', `${game.save.totalStars}/108`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 372 + i * 34;
    text(ctx, k, 440, y, 19, '#8a6435', 700);
    text(ctx, v, 840, y, 19, '#3a2410', 900, 'right');
  });
  roundRect(ctx, 400, 578, 220, 0, 0, null); // spacer no-op keeps layout honest
  const next = game.recipe.index < 35 && game.mode === 'campaign';
  roundRect(ctx, 420, 584 - 24, 200, 54, 14, '#2e9e4f', '#b6ff9e');
  text(ctx, next ? '▶ Next vault' : '▶ Play again', 520, 587, 21, '#ffffff', 900, 'center');
  game.buttons.push({ x: 420, y: 560, w: 200, h: 54, action: next ? 'next' : 'again' });
  roundRect(ctx, 660, 560, 200, 54, 14, 'rgba(60,40,20,0.9)', '#c9a86a');
  text(ctx, '☰ Menu', 760, 587, 21, '#fff3d6', 900, 'center');
  game.buttons.push({ x: 660, y: 560, w: 200, h: 54, action: 'menu' });
}

export function drawPause(ctx, game) {
  ctx.fillStyle = 'rgba(8,5,3,0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  roundRect(ctx, 440, 220, 400, 280, 22, 'rgba(255,246,224,0.97)', game.biome.accent);
  text(ctx, '⏸ PAUSED', 640, 282, 40, '#5c3410', 900, 'center');
  text(ctx, `Vault ${game.recipe.index + 1} · ${fmtTime(game.seconds)} · ${game.steps} steps`, 640, 330, 18, '#8a6435', 700, 'center');
  roundRect(ctx, 520, 366, 240, 56, 14, '#2e9e4f', '#b6ff9e');
  text(ctx, '▶ Resume', 640, 394, 23, '#ffffff', 900, 'center');
  game.buttons.push({ x: 520, y: 366, w: 240, h: 56, action: 'resume' });
  roundRect(ctx, 520, 436, 240, 48, 14, 'rgba(60,40,20,0.9)', '#c9a86a');
  text(ctx, '☰ Menu', 640, 460, 20, '#fff3d6', 900, 'center');
  game.buttons.push({ x: 520, y: 436, w: 240, h: 48, action: 'menu' });
}
