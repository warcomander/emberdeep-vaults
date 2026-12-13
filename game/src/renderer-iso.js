// renderer-iso.js — isometric vault renderer: extruded stone walls with lit
// tops, checkered floors, torches, a big hooded keeper, golem wardens,
// portal arch exit, gems, key, gates and drifting embers. Canvas 2D only.

import { parseKey, keyOf } from './maze-carver.js';

export function makeLayout(maze) {
  const boardW = 884; const boardH = 548;
  const tw = Math.min((boardW * 2) / (maze.w + maze.h), (boardH * 4) / (maze.w + maze.h + 3)) * 0.93;
  const th = tw / 2;
  const wallH = tw * 0.34;
  const ox = 440 - ((maze.w - maze.h) * tw) / 4;
  const oy = 372 - ((maze.w + maze.h) * th) / 4 + wallH * 0.4;
  return { tw, th, wallH, ox, oy };
}

export function cellCenter(layout, x, y) {
  return {
    x: layout.ox + (x - y) * (layout.tw / 2),
    y: layout.oy + (x + y) * (layout.th / 2) + layout.th / 2,
  };
}

function corners(layout, x, y) {
  const cx = layout.ox + (x - y) * (layout.tw / 2);
  const cy = layout.oy + (x + y) * (layout.th / 2);
  return {
    top: [cx, cy],
    right: [cx + layout.tw / 2, cy + layout.th / 2],
    bottom: [cx, cy + layout.th],
    left: [cx - layout.tw / 2, cy + layout.th / 2],
    center: [cx, cy + layout.th / 2],
  };
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

function drawWall(ctx, layout, biome, p1, p2, center, dim, torch, time) {
  const up = layout.wallH;
  const mx = (p1[0] + p2[0]) / 2; const my = (p1[1] + p2[1]) / 2;
  let ix = center[0] - mx; let iy = center[1] - my;
  const len = Math.hypot(ix, iy) || 1;
  const thick = layout.tw * 0.13;
  ix = (ix / len) * thick; iy = (iy / len) * thick;
  const f = dim ? 0.8 : 1;
  // side face
  poly(ctx, [p1, p2, [p2[0], p2[1] - up], [p1[0], p1[1] - up]], shade(biome.wallSide, f));
  // inner face
  poly(ctx, [
    [p1[0] + ix, p1[1] + iy], [p2[0] + ix, p2[1] + iy],
    [p2[0] + ix, p2[1] + iy - up], [p1[0] + ix, p1[1] + iy - up],
  ], shade(biome.wallDark, f * 1.15));
  // lit top
  poly(ctx, [
    [p1[0], p1[1] - up], [p2[0], p2[1] - up],
    [p2[0] + ix, p2[1] + iy - up], [p1[0] + ix, p1[1] + iy - up],
  ], shade(biome.wallTop, f));
  ctx.strokeStyle = `rgba(0,0,0,${dim ? 0.25 : 0.35})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(p1[0], p1[1] - up); ctx.lineTo(p2[0], p2[1] - up);
  ctx.stroke();
  if (torch && !dim) {
    const tx = mx + ix * 0.4; const ty = my - up * 0.55;
    const flick = 1 + Math.sin(time * 9 + mx) * 0.18;
    const grad = ctx.createRadialGradient(tx, ty, 2, tx, ty, 34 * flick);
    grad.addColorStop(0, 'rgba(255,190,80,0.55)');
    grad.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(tx, ty, 34 * flick, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffcf6e';
    ctx.beginPath(); ctx.ellipse(tx, ty, 3.2, 6 * flick, 0, 0, 7); ctx.fill();
  }
}

function drawKeeper(ctx, x, y, s, time, accent) {
  const bob = Math.sin(time * 6) * s * 0.03;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y + s * 0.42, s * 0.34, s * 0.12, 0, 0, 7); ctx.fill();
  // lantern glow
  const grad = ctx.createRadialGradient(x + s * 0.42, y, 4, x + s * 0.42, y, s * 1.5);
  grad.addColorStop(0, 'rgba(255,205,110,0.5)');
  grad.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x + s * 0.42, y, s * 1.5, 0, 7); ctx.fill();
  // cape
  poly(ctx, [
    [x - s * 0.3, y + s * 0.44], [x - s * 0.22, y - s * 0.28 + bob],
    [x + s * 0.24, y - s * 0.28 + bob], [x + s * 0.34, y + s * 0.44],
  ], '#7a1f2b');
  poly(ctx, [
    [x - s * 0.16, y + s * 0.44], [x - s * 0.1, y - s * 0.2 + bob],
    [x + s * 0.14, y - s * 0.2 + bob], [x + s * 0.18, y + s * 0.44],
  ], '#a52a3a');
  // hood + face
  ctx.fillStyle = '#5c1622';
  ctx.beginPath(); ctx.arc(x, y - s * 0.42 + bob, s * 0.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.arc(x, y - s * 0.38 + bob, s * 0.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#2b1a12';
  ctx.beginPath(); ctx.arc(x - s * 0.07, y - s * 0.4 + bob, s * 0.028, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + s * 0.07, y - s * 0.4 + bob, s * 0.028, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2b1a12'; ctx.lineWidth = Math.max(1.4, s * 0.03);
  ctx.beginPath(); ctx.arc(x, y - s * 0.34 + bob, s * 0.08, 0.2, Math.PI - 0.2); ctx.stroke();
  // scarf + belt gem
  ctx.fillStyle = accent;
  ctx.fillRect(x - s * 0.2, y - s * 0.2 + bob, s * 0.4, s * 0.09);
  // arm + lantern
  ctx.strokeStyle = '#7a1f2b'; ctx.lineWidth = s * 0.11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + s * 0.18, y - s * 0.1 + bob); ctx.lineTo(x + s * 0.42, y + s * 0.02); ctx.stroke();
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(x + s * 0.34, y - s * 0.02, s * 0.17, s * 0.24);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(x + s * 0.37, y + s * 0.02, s * 0.11, s * 0.15);
}

function drawGolem(ctx, x, y, s, time, crowned, frozen) {
  const bob = Math.sin(time * 3.2 + x) * s * 0.02;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(x, y + s * 0.46, s * 0.4, s * 0.13, 0, 0, 7); ctx.fill();
  const body = frozen ? '#9fd8ef' : '#8b93a6';
  const dark = frozen ? '#6fb6d6' : '#565d70';
  // arms
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.ellipse(x - s * 0.42, y + s * 0.08 + bob, s * 0.16, s * 0.3, 0.25, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + s * 0.42, y + s * 0.08 + bob, s * 0.16, s * 0.3, -0.25, 0, 7); ctx.fill();
  // torso
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.34, y + s * 0.46);
  ctx.lineTo(x - s * 0.3, y - s * 0.22 + bob);
  ctx.quadraticCurveTo(x, y - s * 0.42 + bob, x + s * 0.3, y - s * 0.22 + bob);
  ctx.lineTo(x + s * 0.34, y + s * 0.46);
  ctx.closePath(); ctx.fill();
  // rune core + eyes
  const pulse = 0.75 + Math.sin(time * 5 + x) * 0.25;
  ctx.fillStyle = frozen ? '#e8fbff' : `rgba(255,80,60,${pulse})`;
  ctx.beginPath(); ctx.arc(x, y + s * 0.08 + bob, s * 0.11, 0, 7); ctx.fill();
  // stone brow + glowing eyes + jaw
  ctx.fillStyle = dark;
  ctx.fillRect(x - s * 0.24, y - s * 0.42 + bob, s * 0.48, s * 0.1);
  ctx.fillStyle = frozen ? '#0b3a52' : '#ff5040';
  ctx.beginPath(); ctx.arc(x - s * 0.13, y - s * 0.26 + bob, s * 0.055, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + s * 0.13, y - s * 0.26 + bob, s * 0.055, 0, 7); ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = Math.max(2, s * 0.04);
  ctx.beginPath(); ctx.moveTo(x - s * 0.14, y - s * 0.12 + bob); ctx.lineTo(x + s * 0.14, y - s * 0.12 + bob); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - s * 0.2, y + s * 0.3 + bob); ctx.lineTo(x - s * 0.05, y + s * 0.18 + bob); ctx.stroke();
  if (crowned) {
    ctx.fillStyle = '#ffd23e';
    poly(ctx, [
      [x - s * 0.24, y - s * 0.44 + bob], [x - s * 0.24, y - s * 0.66 + bob],
      [x - s * 0.1, y - s * 0.52 + bob], [x, y - s * 0.72 + bob],
      [x + s * 0.1, y - s * 0.52 + bob], [x + s * 0.24, y - s * 0.66 + bob],
      [x + s * 0.24, y - s * 0.44 + bob],
    ], '#ffd23e');
  }
}

function drawExitArch(ctx, x, y, s, time, biome) {
  const grad = ctx.createRadialGradient(x, y - s * 0.5, 6, x, y - s * 0.5, s * 2.1);
  grad.addColorStop(0, 'rgba(255,230,150,0.75)');
  grad.addColorStop(1, 'rgba(255,200,80,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y - s * 0.5, s * 2.1, 0, 7); ctx.fill();
  // pillars + arch
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(x - s * 0.42, y - s * 0.95, s * 0.16, s * 1.25);
  ctx.fillRect(x + s * 0.26, y - s * 0.95, s * 0.16, s * 1.25);
  ctx.fillStyle = '#c9b489';
  ctx.fillRect(x - s * 0.48, y - s * 1.12, s * 0.96, s * 0.2);
  // swirling door light
  const swirl = ctx.createLinearGradient(x, y - s, x, y + s * 0.3);
  swirl.addColorStop(0, '#fff7d6'); swirl.addColorStop(0.6, biome.accent); swirl.addColorStop(1, '#ff8c3a');
  ctx.fillStyle = swirl;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.26, y + s * 0.3);
  ctx.lineTo(x - s * 0.26, y - s * 0.7);
  ctx.quadraticCurveTo(x, y - s * 1.05, x + s * 0.26, y - s * 0.7);
  ctx.lineTo(x + s * 0.26, y + s * 0.3);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const yy = y - s * 0.55 + i * s * 0.3 + Math.sin(time * 4 + i) * 3;
    ctx.beginPath(); ctx.moveTo(x - s * 0.18, yy); ctx.quadraticCurveTo(x, yy - 7, x + s * 0.18, yy); ctx.stroke();
  }
  // EXIT sign
  ctx.fillStyle = '#173d1e';
  const w = s * 1.15;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - s * 1.52, w, s * 0.34, 8); ctx.fill();
  ctx.fillStyle = '#b6ff9e';
  ctx.font = `900 ${Math.round(s * 0.26)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('EXIT ➜', x, y - s * 1.34);
}

export function drawBoard(ctx, game) {
  const { maze, biome, layout, explored, time } = game;
  // floors
  for (let y = 0; y < maze.h; y += 1) {
    for (let x = 0; x < maze.w; x += 1) {
      const c = corners(layout, x, y);
      const seen = explored.has(keyOf(x, y));
      const base = (x + y) % 2 ? biome.floorA : biome.floorB;
      poly(ctx, [c.top, c.right, c.bottom, c.left], shade(base, seen ? 1.12 : 0.78));
      if (seen && (x * 7 + y * 13) % 11 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath(); ctx.arc(c.center[0], c.center[1], 2.2, 0, 7); ctx.fill();
      }
    }
  }
  // hint route
  if (game.hintUntil > time && game.hintPath) {
    ctx.strokeStyle = 'rgba(255,240,170,0.95)';
    ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.setLineDash([2, 12]);
    ctx.beginPath();
    game.hintPath.forEach((k, i) => {
      const [x, y] = parseKey(k);
      const c = cellCenter(layout, x, y);
      if (i) ctx.lineTo(c.x, c.y); else ctx.moveTo(c.x, c.y);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  // chalk marks
  for (const k of game.marks) {
    const [x, y] = parseKey(k);
    const c = cellCenter(layout, x, y);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(c.x - 7, c.y - 4); ctx.lineTo(c.x + 7, c.y + 4);
    ctx.moveTo(c.x + 7, c.y - 4); ctx.lineTo(c.x - 7, c.y + 4);
    ctx.stroke();
  }

  const items = [];
  for (let y = 0; y < maze.h; y += 1) {
    for (let x = 0; x < maze.w; x += 1) {
      const c = corners(layout, x, y);
      const dim = !explored.has(keyOf(x, y));
      const walls = maze.walls[y][x];
      if (walls & 1) items.push({ d: x + y - 0.6, fn: () => drawWall(ctx, layout, biome, c.top, c.right, c.center, dim, (x + y * 3) % 13 === 0, time) });
      if (walls & 8) items.push({ d: x + y - 0.6, fn: () => drawWall(ctx, layout, biome, c.left, c.top, c.center, dim, (x * 3 + y) % 17 === 0, time) });
      if (x === maze.w - 1 && (walls & 2)) items.push({ d: x + y + 0.6, fn: () => drawWall(ctx, layout, biome, c.right, c.bottom, c.center, dim, false, time) });
      if (y === maze.h - 1 && (walls & 4)) items.push({ d: x + y + 0.6, fn: () => drawWall(ctx, layout, biome, c.left, c.bottom, c.center, dim, false, time) });
    }
  }
  const s = layout.tw * 0.92;
  // gems
  for (const k of game.gemsLeft) {
    const [x, y] = parseKey(k);
    if (!explored.has(k)) continue;
    items.push({ d: x + y - 0.2, fn: () => {
      const c = cellCenter(layout, x, y);
      const bob = Math.sin(time * 4 + x * 2 + y) * 3;
      poly(ctx, [[c.x, c.y - 13 + bob], [c.x + 8, c.y - 2 + bob], [c.x, c.y + 10 + bob], [c.x - 8, c.y - 2 + bob]], '#5ee7ff');
      poly(ctx, [[c.x, c.y - 13 + bob], [c.x + 8, c.y - 2 + bob], [c.x, c.y - 2 + bob]], '#d8fbff');
    } });
  }
  // portals
  if (maze.portals) {
    for (const k of maze.portals) {
      const [x, y] = parseKey(k);
      items.push({ d: x + y - 0.15, fn: () => {
        const c = cellCenter(layout, x, y);
        for (let r = 16; r > 4; r -= 5) {
          ctx.strokeStyle = `rgba(150,240,255,${0.35 + (16 - r) * 0.05})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(c.x, c.y - 4, r, r * 0.55, 0, time * 2 + r, time * 2 + r + 4.4);
          ctx.stroke();
        }
      } });
    }
  }
  // key
  if (maze.keyCell && !game.hasKey && !game.gateOpen) {
    const [x, y] = parseKey(maze.keyCell);
    items.push({ d: x + y - 0.1, fn: () => {
      const c = cellCenter(layout, x, y);
      const bob = Math.sin(time * 3.4) * 4;
      const grad = ctx.createRadialGradient(c.x, c.y - 12 + bob, 3, c.x, c.y - 12 + bob, 42);
      grad.addColorStop(0, 'rgba(255,215,90,0.8)'); grad.addColorStop(1, 'rgba(255,200,60,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(c.x, c.y - 12 + bob, 42, 0, 7); ctx.fill();
      ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(c.x - 9, c.y - 16 + bob, 8, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c.x - 3, c.y - 10 + bob); ctx.lineTo(c.x + 15, c.y + 6 + bob); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c.x + 9, c.y + bob); ctx.lineTo(c.x + 15, c.y - 5 + bob); ctx.stroke();
    } });
  }
  // locked gate + rune gates (bars across the edge midpoint)
  const drawBars = (a, b, color, label) => {
    const [ax, ay] = parseKey(a); const [bx, by] = parseKey(b);
    const ca = cellCenter(layout, ax, ay); const cb = cellCenter(layout, bx, by);
    const mx = (ca.x + cb.x) / 2; const my = (ca.y + cb.y) / 2;
    ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(mx + i * 11, my + 8);
      ctx.lineTo(mx + i * 11, my - layout.wallH * 0.95);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(mx - 17, my - layout.wallH * 0.55); ctx.lineTo(mx + 17, my - layout.wallH * 0.55); ctx.stroke();
    if (label) {
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.fillText(label, mx, my - layout.wallH * 0.95 - 8);
    }
  };
  if (maze.gate && !game.gateOpen) {
    const [x, y] = parseKey(maze.gate.a);
    items.push({ d: x + y + 0.3, fn: () => drawBars(maze.gate.a, maze.gate.b, '#e8b13a', '🔒') });
  }
  maze.runeGates.forEach((edge, i) => {
    const [a, b] = edge.split('|');
    const [x, y] = parseKey(a);
    const closed = game.runeClosed(i);
    items.push({ d: x + y + 0.3, fn: () => {
      if (closed) drawBars(a, b, biome.accent, '✦');
      else {
        const [ax, ay] = parseKey(a); const [bx, by] = parseKey(b);
        const ca = cellCenter(layout, ax, ay); const cb = cellCenter(layout, bx, by);
        ctx.fillStyle = biome.accent;
        ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('✦', (ca.x + cb.x) / 2, (ca.y + cb.y) / 2 - 6);
      }
    } });
  });
  // exit arch
  {
    const [x, y] = parseKey(maze.exit);
    items.push({ d: x + y + 1.4, fn: () => {
      const c = cellCenter(layout, x, y);
      drawExitArch(ctx, c.x, c.y + 6, s * 0.88, time, biome);
    } });
  }
  // wardens
  for (const wdn of game.wardens) {
    items.push({ d: wdn.px + wdn.py + 1.5, fn: () => {
      const c = cellCenter(layout, wdn.px, wdn.py);
      if (wdn.alert) {
        ctx.fillStyle = '#ff5040';
        ctx.font = '900 24px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('!', c.x, c.y - s * 0.85);
      }
      drawGolem(ctx, c.x, c.y, s * (wdn.crowned ? 1.3 : 1.1), time, wdn.crowned, game.frozenUntil > time);
    } });
  }
  // keeper
  items.push({ d: game.player.px + game.player.py + 1.6, fn: () => {
    const c = cellCenter(layout, game.player.px, game.player.py);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(c.x, c.y + s * 0.34, s * 0.42, s * 0.17, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(c.x - 9, c.y - s * 1.02 + Math.sin(time * 5) * 3);
    ctx.lineTo(c.x + 9, c.y - s * 1.02 + Math.sin(time * 5) * 3);
    ctx.lineTo(c.x, c.y - s * 0.86 + Math.sin(time * 5) * 3);
    ctx.closePath(); ctx.fill();
    if (game.invulnUntil > time && Math.floor(time * 10) % 2 === 0) ctx.globalAlpha = 0.45;
    drawKeeper(ctx, c.x, c.y, s * 1.12, time, biome.accent);
    ctx.globalAlpha = 1;
  } });

  items.sort((a, b) => a.d - b.d).forEach((it) => it.fn());

  // particles
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
