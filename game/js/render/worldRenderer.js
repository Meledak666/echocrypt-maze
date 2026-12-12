// 2.5D world renderer: extruded slate walls with neon cyan edges over obsidian floors,
// gold lantern light around the runner, emerald portal beacon, violet seals, cyan echo
// crystals and sonar rings. Obsidian & bioluminescent cyan-gold palette throughout.
import { BOARD, tileCentre, tileGeometry } from '../core/layout.js';
import { isFloor, keyOf } from '../maze/pathfinding.js';
import { makeFloorTexture, makeWallTexture, tileHash } from './textureGen.js';

export const PALETTE = {
  bg: '#070b14', floor: '#0b101b', wall: '#1e293b', cyan: '#38bdf8',
  gold: '#fbbf24', emerald: '#10b981', violet: '#a78bfa', magenta: '#f472b6',
};

let floorTex = null;
let wallTex = null;

function textures(ctx) {
  if (!floorTex) {
    floorTex = ctx.createPattern(makeFloorTexture(), 'repeat');
    wallTex = ctx.createPattern(makeWallTexture(), 'repeat');
  }
  return { floorTex, wallTex };
}

export function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glow(ctx, px, py, radius, colour, alpha) {
  const g = ctx.createRadialGradient(px, py, 0, px, py, radius);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);
  ctx.restore();
}

function diamond(ctx, px, py, r) {
  ctx.beginPath();
  ctx.moveTo(px, py - r);
  ctx.lineTo(px + r * 0.72, py);
  ctx.lineTo(px, py + r);
  ctx.lineTo(px - r * 0.72, py);
  ctx.closePath();
}

/** Draw the whole maze board for the current game state at animation time `t` (seconds). */
export function drawWorld(ctx, game, t) {
  const { maze, fog, echo, gate, player, timer } = game;
  const geo = tileGeometry(maze);
  const { tile, originX, originY } = geo;
  const tex = textures(ctx);

  // Board panel and deep background.
  ctx.fillStyle = '#05080f';
  roundedRect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.width + 12, BOARD.height + 12, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56,189,248,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.save();
  roundedRect(ctx, originX, originY, tile * maze.width, tile * maze.height, 8);
  ctx.clip();

  // Floors and unknown dark.
  for (let y = 0; y < maze.height; y += 1) {
    for (let x = 0; x < maze.width; x += 1) {
      const px = originX + x * tile;
      const py = originY + y * tile;
      const level = fog.levelAt(x, y);
      if (level === 0) {
        // Unexplored crypt: near-black, but wall silhouettes hint at the maze's shape
        // so the board never reads as empty — walked corridors still blaze by contrast.
        ctx.fillStyle = isFloor(maze, x, y) ? '#04060c' : '#0c1526';
        ctx.fillRect(px, py, tile, tile);
        if (!isFloor(maze, x, y)) {
          ctx.strokeStyle = 'rgba(56,189,248,0.13)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
        } else if (tileHash(x, y, 31) > 0.72) {
          ctx.fillStyle = 'rgba(56,189,248,0.10)';
          ctx.fillRect(px + tile / 2 - 1, py + tile / 2 - 1, 2, 2);
        }
        continue;
      }
      if (!isFloor(maze, x, y)) continue;
      ctx.save();
      ctx.globalAlpha = level === 2 ? 1 : 0.42;
      ctx.translate(px, py);
      ctx.scale(tile / 128, tile / 128);
      ctx.fillStyle = tex.floorTex;
      ctx.fillRect(0, 0, 128, 128);
      ctx.restore();
      const drift = maze.drifts.get(keyOf(x, y));
      if (drift && level === 2) drawDrift(ctx, px, py, tile, drift, t);
    }
  }

  // Title backdrop: the golden solution thread winding through the crypt.
  if (game.titleTrail) drawTitleTrail(ctx, geo, game.titleTrail, t);

  // Echo trail under the runner: fresh gold breadcrumbs, hardened cyan crystal walls.
  for (const e of echo.live(timer.steps, game.now)) {
    const px = originX + e.x * tile;
    const py = originY + e.y * tile;
    if (e.state === 'fresh') {
      const a = 0.75 * (1 - e.age);
      glow(ctx, px + tile / 2, py + tile / 2, tile * 0.85, 'rgba(251,191,36,0.55)', a);
      ctx.fillStyle = `rgba(253,224,71,${0.35 + a * 0.6})`;
      ctx.beginPath();
      ctx.arc(px + tile / 2, py + tile / 2, tile * (0.30 - e.age * 0.12), 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawEchoCrystal(ctx, px, py, tile, e.age, t);
    }
  }

  // Pickups, seals and portal (portal beacon punches through fog: the exit is always marked).
  drawPickups(ctx, game, geo, t);
  drawPortal(ctx, game, geo, t);

  // Walls last among tiles so their extruded fronts overlap the floor below.
  for (let y = 0; y < maze.height; y += 1) {
    for (let x = 0; x < maze.width; x += 1) {
      if (isFloor(maze, x, y)) continue;
      const level = fog.levelAt(x, y);
      if (level === 0) continue;
      drawWall(ctx, game, geo, tex, x, y, level);
    }
  }

  // Click-to-walk path preview: dotted route the runner is about to take.
  if (game.pathPreview && game.pathPreview.length > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(224,242,254,0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([2, 7]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    const start = tileCentre(geo, player.renderX, player.renderY);
    ctx.moveTo(start.px, start.py);
    for (const step of game.pathPreview) {
      const c = tileCentre(geo, step.x, step.y);
      ctx.lineTo(c.px, c.py);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Sonar rings expanding through walls.
  for (const ring of game.sonar.liveRings(game.now)) {
    const c = tileCentre(geo, ring.x, ring.y);
    for (const [scale, alpha] of [[1, 0.9], [0.72, 0.55], [0.45, 0.35]]) {
      ctx.save();
      ctx.globalAlpha = alpha * (1 - ring.progress * 0.55);
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 3.5 - scale;
      ctx.shadowColor = PALETTE.cyan;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(c.px, c.py, Math.max(4, ring.progress * 8 * tile * scale), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawParticles(ctx, game, geo, t);
  if (game.screen !== 'title') drawPlayer(ctx, game, geo, t);

  // Lantern light: warm pool around the runner, darkness gathering at the board edges.
  const pc = tileCentre(geo, player.renderX, player.renderY);
  glow(ctx, pc.px, pc.py, tile * 5.2, 'rgba(251,191,36,0.20)', 1);
  const vig = ctx.createRadialGradient(pc.px, pc.py, tile * 4.2, pc.px, pc.py, tile * 15);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,4,10,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(originX, originY, tile * maze.width, tile * maze.height);

  ctx.restore();

  // Toast message over the board's lower edge.
  if (game.message && game.now < game.message.until) {
    ctx.save();
    ctx.font = '700 19px system-ui, sans-serif';
    const w = ctx.measureText(game.message.text).width + 36;
    const x = BOARD.x + (BOARD.width - w) / 2;
    const y = BOARD.y + BOARD.height - 52;
    ctx.fillStyle = 'rgba(4,10,20,0.88)';
    roundedRect(ctx, x, y, w, 38, 19);
    ctx.fill();
    ctx.strokeStyle = game.message.colour || 'rgba(56,189,248,0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#f0f9ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(game.message.text, BOARD.x + BOARD.width / 2, y + 20);
    ctx.restore();
  }
  return geo;
}

function drawWall(ctx, game, geo, tex, x, y, level) {
  const { tile, originX, originY } = geo;
  const px = originX + x * tile;
  const py = originY + y * tile;
  const dim = level === 2 ? 1 : 0.45;
  ctx.save();
  ctx.globalAlpha = dim;
  // Drop shadow and extruded front face.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(px + 2, py + tile - 3, tile, 7);
  ctx.fillStyle = '#101c30';
  ctx.fillRect(px, py + tile - 8, tile, 8);
  // Textured top slab.
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(tile / 128, tile / 128);
  ctx.fillStyle = tex.wallTex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.restore();
  // Neon edge wherever the wall meets a corridor: corridors read instantly.
  ctx.strokeStyle = 'rgba(56,189,248,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (isFloor(game.maze, x, y + 1)) { ctx.moveTo(px, py + tile - 1); ctx.lineTo(px + tile, py + tile - 1); }
  if (isFloor(game.maze, x, y - 1)) { ctx.moveTo(px, py + 1); ctx.lineTo(px + tile, py + 1); }
  if (isFloor(game.maze, x - 1, y)) { ctx.moveTo(px + 1, py); ctx.lineTo(px + 1, py + tile); }
  if (isFloor(game.maze, x + 1, y)) { ctx.moveTo(px + tile - 1, py); ctx.lineTo(px + tile - 1, py + tile); }
  ctx.stroke();
  ctx.restore();
}

function drawEchoCrystal(ctx, px, py, tile, age, t) {
  const inset = 2.5;
  const pulse = 0.75 + 0.25 * Math.sin(t * 5 + px * 0.05);
  ctx.save();
  ctx.globalAlpha = Math.max(0.35, 1 - age * 0.75);
  glow(ctx, px + tile / 2, py + tile / 2, tile * 0.95, 'rgba(56,189,248,0.5)', 0.55 * pulse);
  const g = ctx.createLinearGradient(px, py, px + tile, py + tile);
  g.addColorStop(0, '#67e8f9');
  g.addColorStop(0.5, '#0284c7');
  g.addColorStop(1, '#164e63');
  ctx.fillStyle = g;
  roundedRect(ctx, px + inset, py + inset, tile - inset * 2, tile - inset * 2, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(224,242,254,0.95)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Crystal facets: an X crack that says "your own wall" at thumbnail size.
  ctx.strokeStyle = 'rgba(240,249,255,0.75)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(px + inset + 4, py + inset + 4);
  ctx.lineTo(px + tile - inset - 4, py + tile - inset - 4);
  ctx.moveTo(px + tile - inset - 4, py + inset + 4);
  ctx.lineTo(px + inset + 4, py + tile - inset - 4);
  ctx.stroke();
  ctx.restore();
}

function drawDrift(ctx, px, py, tile, drift, t) {
  const cx = px + tile / 2;
  const cy = py + tile / 2;
  const bob = Math.sin(t * 4 + px * 0.1 + py * 0.07) * 2;
  ctx.save();
  ctx.translate(cx + drift.dx * bob, cy + drift.dy * bob);
  ctx.rotate(Math.atan2(drift.dy, drift.dx));
  ctx.strokeStyle = 'rgba(244,114,182,0.95)';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  for (const off of [-tile * 0.18, tile * 0.08]) {
    ctx.beginPath();
    ctx.moveTo(off - 4, -tile * 0.22);
    ctx.lineTo(off + 5, 0);
    ctx.lineTo(off - 4, tile * 0.22);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPickups(ctx, game, geo, t) {
  const { maze, fog, gate } = game;
  const { tile } = geo;
  for (const shard of maze.shards) {
    if (shard.taken || fog.levelAt(shard.x, shard.y) === 0) continue;
    const c = tileCentre(geo, shard.x, shard.y);
    const bob = Math.sin(t * 3.2 + shard.x * 1.7 + shard.y) * 2.4;
    glow(ctx, c.px, c.py + bob, tile * 0.62, 'rgba(56,189,248,0.55)', 0.7);
    ctx.fillStyle = '#7dd3fc';
    diamond(ctx, c.px, c.py + bob, tile * 0.26);
    ctx.fill();
    ctx.fillStyle = '#f0f9ff';
    diamond(ctx, c.px, c.py + bob, tile * 0.12);
    ctx.fill();
  }
  for (const lantern of maze.lanterns) {
    if (lantern.taken || fog.levelAt(lantern.x, lantern.y) === 0) continue;
    const c = tileCentre(geo, lantern.x, lantern.y);
    glow(ctx, c.px, c.py, tile * 1.05, 'rgba(251,191,36,0.6)', 0.85);
    ctx.fillStyle = '#f59e0b';
    roundedRect(ctx, c.px - tile * 0.2, c.py - tile * 0.26, tile * 0.4, tile * 0.52, 5);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(c.px, c.py, tile * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const seal of gate.seals) {
    if (seal.taken) continue;
    const level = fog.levelAt(seal.x, seal.y);
    const c = tileCentre(geo, seal.x, seal.y);
    if (level === 0) {
      // A faint violet breath in the dark: worth finding, not yet found.
      glow(ctx, c.px, c.py, tile * 0.9, 'rgba(167,139,250,0.5)', 0.28 + 0.14 * Math.sin(t * 2.6 + seal.x));
      continue;
    }
    const bob = Math.sin(t * 2.8 + seal.x * 2.1) * 3;
    glow(ctx, c.px, c.py + bob, tile * 1.25, 'rgba(167,139,250,0.75)', 0.95);
    ctx.save();
    ctx.strokeStyle = 'rgba(196,181,253,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.px, c.py + bob, tile * (0.44 + 0.05 * Math.sin(t * 3.4)), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#8b5cf6';
    diamond(ctx, c.px, c.py + bob, tile * 0.4);
    ctx.fill();
    ctx.strokeStyle = '#ede9fe';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    diamond(ctx, c.px, c.py + bob, tile * 0.17);
    ctx.fill();
    ctx.restore();
  }
}

function drawPortal(ctx, game, geo, t) {
  const { gate } = game;
  const { tile, originY } = geo;
  const c = tileCentre(geo, gate.exit.x, gate.exit.y);
  const open = gate.isOpen;
  // Beacon beam to the top of the board: the exit is marked from the first second.
  const beam = ctx.createLinearGradient(0, originY, 0, c.py);
  beam.addColorStop(0, 'rgba(16,185,129,0)');
  beam.addColorStop(1, open ? 'rgba(52,211,153,0.5)' : 'rgba(16,185,129,0.30)');
  ctx.fillStyle = beam;
  ctx.fillRect(c.px - tile * 0.34, originY, tile * 0.68, c.py - originY);
  glow(ctx, c.px, c.py, tile * (open ? 2.1 : 1.5), 'rgba(16,185,129,0.8)', open ? 1 : 0.75);
  // Swirling portal disc.
  ctx.save();
  ctx.translate(c.px, c.py);
  for (let i = 0; i < 3; i += 1) {
    ctx.save();
    ctx.rotate(t * (open ? 1.6 : 0.7) * (i % 2 ? -1 : 1) + i * 2.1);
    ctx.strokeStyle = i === 0 ? '#a7f3d0' : 'rgba(52,211,153,0.85)';
    ctx.lineWidth = 3.4 - i * 0.7;
    ctx.beginPath();
    ctx.arc(0, 0, tile * (0.54 - i * 0.12), 0.3, Math.PI * 1.55);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = open ? '#ecfdf5' : '#064e3b';
  ctx.beginPath();
  ctx.arc(0, 0, tile * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (!open) {
    // Chain links and remaining-seal pips across the locked portal.
    ctx.save();
    ctx.strokeStyle = 'rgba(226,232,240,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(c.px - tile * 0.42, c.py - tile * 0.3);
    ctx.lineTo(c.px + tile * 0.42, c.py + tile * 0.3);
    ctx.moveTo(c.px + tile * 0.42, c.py - tile * 0.3);
    ctx.lineTo(c.px - tile * 0.42, c.py + tile * 0.3);
    ctx.stroke();
    for (let i = 0; i < gate.total; i += 1) {
      const px = c.px + (i - 1) * tile * 0.34;
      ctx.fillStyle = i < gate.collected ? '#a78bfa' : 'rgba(71,85,105,0.95)';
      diamond(ctx, px, c.py - tile * 0.62, tile * 0.15);
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawTitleTrail(ctx, geo, trail, t) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [width, colour, alpha] of [[13, 'rgba(251,191,36,0.20)', 1], [6, 'rgba(56,189,248,0.75)', 1], [2.6, '#fef9c3', 1]]) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    trail.forEach((step, i) => {
      const c = tileCentre(geo, step.x, step.y);
      if (i === 0) ctx.moveTo(c.px, c.py);
      else ctx.lineTo(c.px, c.py);
    });
    ctx.stroke();
  }
  // Echo crystals hardening along the golden thread.
  trail.forEach((step, i) => {
    if (i % 9 !== 4) return;
    const c = tileCentre(geo, step.x, step.y);
    drawEchoCrystal(ctx, c.px - geo.tile / 2, c.py - geo.tile / 2, geo.tile, 0.15, t + i);
  });
  ctx.restore();
}

function drawParticles(ctx, game, geo, t) {
  // Ambient dust motes drifting in the lantern light (deterministic positions).
  ctx.save();
  for (let i = 0; i < 46; i += 1) {
    const x = BOARD.x + ((tileHash(i, 61, 12) * BOARD.width + t * (4 + tileHash(i, 67, 13) * 9)) % BOARD.width);
    const y = BOARD.y + ((tileHash(i, 71, 14) * BOARD.height + Math.sin(t * 0.7 + i) * 12 + BOARD.height) % BOARD.height);
    ctx.fillStyle = `rgba(186,230,253,${0.10 + tileHash(i, 73, 15) * 0.22})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.4 + tileHash(i, 79, 16) * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Burst particles from pickups and the win.
  for (const p of game.particles) {
    const age = game.now - p.bornAt;
    if (age < 0 || age > p.life) continue;
    const k = age / p.life;
    const c = tileCentre(geo, p.x + p.vx * age, p.y + p.vy * age);
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(c.px, c.py, p.size * (1 - k * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlayer(ctx, game, geo, t) {
  const { player } = game;
  const { tile } = geo;
  let { px, py } = tileCentre(geo, player.renderX, player.renderY);
  if (player.bumpT > 0) {
    const push = Math.sin(player.bumpT * Math.PI) * tile * 0.16;
    px += player.bumpDir.dx * push;
    py += player.bumpDir.dy * push;
  }
  const bob = Math.sin(t * 6) * 1.6;
  glow(ctx, px, py + bob, tile * 1.35, 'rgba(251,191,36,0.85)', 0.95);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(px, py + tile * 0.34, tile * 0.3, tile * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(px - tile * 0.12, py + bob - tile * 0.14, 2, px, py + bob, tile * 0.42);
  body.addColorStop(0, '#fffbeb');
  body.addColorStop(0.45, '#fcd34d');
  body.addColorStop(1, '#d97706');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(px, py + bob, tile * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff7ed';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // Direction eye: where the runner is headed, readable at a glance.
  const ex = px + player.facing.dx * tile * 0.15;
  const ey = py + bob + player.facing.dy * tile * 0.15;
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.arc(ex, ey, tile * 0.085, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ex + 1.5, ey - 1.5, tile * 0.03, 0, Math.PI * 2);
  ctx.fill();
  // Orbiting spark.
  const a = t * 3.4;
  ctx.fillStyle = '#7dd3fc';
  ctx.beginPath();
  ctx.arc(px + Math.cos(a) * tile * 0.52, py + bob + Math.sin(a) * tile * 0.3, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
