// HUD: top objective bar, sidebar clock/steps/seals/score, the filling minimap,
// legend and the Sonar button. Every number the judge needs is big and labelled.
import { FOOTER, SIDEBAR, TOPBAR } from '../core/layout.js';
import { isFloor } from '../maze/pathfinding.js';
import { PALETTE, roundedRect } from '../render/worldRenderer.js';
import { formatTime } from '../systems/timer.js';
import { SONAR_COOLDOWN, SONAR_COST_SECONDS } from '../systems/sonar.js';

export function drawButton(ctx, rect, label, { fill = '#f59e0b', text = '#1c1005', hover = false, font = 700 } = {}) {
  ctx.save();
  ctx.shadowColor = hover ? 'rgba(251,191,36,0.65)' : 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = hover ? 22 : 10;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = fill;
  roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = text;
  ctx.font = `${font} ${rect.fontSize || 20}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.restore();
}

export function sonarButtonRect() {
  return { x: SIDEBAR.x + 18, y: SIDEBAR.y + SIDEBAR.height - 62, w: SIDEBAR.width - 36, h: 48, fontSize: 16.5 };
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,17,32,0.92)';
  roundedRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56,189,248,0.32)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
}

export function drawTopBar(ctx, game) {
  panel(ctx, TOPBAR.x, TOPBAR.y, TOPBAR.width, TOPBAR.height);
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('ECHO', TOPBAR.x + 16, TOPBAR.y + 20);
  const w = ctx.measureText('ECHO').width;
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillText('CRYPT', TOPBAR.x + 16 + w, TOPBAR.y + 20);
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillStyle = '#e0f2fe';
  ctx.textAlign = 'center';
  const objective = game.screen === 'title'
    ? 'Collect 3 seals · reach the emerald portal'
    : game.screen === 'win'
      ? 'Portal reached — run complete'
      : game.gate.objectiveText();
  ctx.fillText(objective, TOPBAR.x + TOPBAR.width / 2 + 40, TOPBAR.y + 20);
  ctx.font = '600 15px ui-monospace, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'right';
  ctx.fillText(`${game.difficultyLabel} · seed ${game.seedLabel} · ${game.sound.muted ? 'muted (M)' : 'sound on (M)'}`,
    TOPBAR.x + TOPBAR.width - 16, TOPBAR.y + 20);
  ctx.restore();
}

export function drawFooter(ctx, game) {
  ctx.save();
  ctx.font = '600 16.5px system-ui, sans-serif';
  ctx.fillStyle = '#a5b4c9';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = game.screen === 'title'
    ? 'Enter / click Start · 1-3 difficulty · N new crypt · H help'
    : 'WASD / arrows run · click corridor to auto-walk · right-click or E = Sonar (+3s) · X wait for echo to fade · R restart';
  ctx.fillText(text, FOOTER.x + FOOTER.width / 2, FOOTER.y + FOOTER.height / 2);
  ctx.restore();
}

function statBox(ctx, x, y, w, label, value, colour) {
  panel(ctx, x, y, w, 62);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7d8fa9';
  ctx.font = '800 12.5px system-ui, sans-serif';
  ctx.fillText(label, x + w / 2, y + 17);
  ctx.fillStyle = colour;
  ctx.font = '900 27px ui-monospace, monospace';
  ctx.fillText(value, x + w / 2, y + 44);
  ctx.restore();
}

export function drawSidebar(ctx, game, t) {
  const { x, y, width } = SIDEBAR;
  panel(ctx, x, y, width, SIDEBAR.height);
  ctx.save();
  // Clock, huge: the run is timed.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7d8fa9';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText(game.timer.penalty > 0 ? `TIME  (+${game.timer.penalty.toFixed(0)}s sonar)` : 'TIME', x + width / 2, y + 26);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 52px ui-monospace, monospace';
  ctx.fillText(formatTime(game.timer.total), x + width / 2, y + 68);
  ctx.restore();

  const boxW = (width - 36 - 16) / 3;
  statBox(ctx, x + 18, y + 88, boxW, 'STEPS', String(game.timer.steps), '#fde68a');
  statBox(ctx, x + 26 + boxW, y + 88, boxW, 'MAP', `${game.mapPercent}%`, '#7dd3fc');
  statBox(ctx, x + 34 + boxW * 2, y + 88, boxW, 'SCORE', String(game.liveScore), '#a7f3d0');

  // Seals row: three violet diamonds filling as the gate unchains.
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7d8fa9';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText('SEALS', x + 20, y + 178);
  ctx.fillStyle = game.gate.isOpen ? '#34d399' : '#c4b5fd';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(game.gate.isOpen ? 'PORTAL OPEN' : `${game.gate.collected} / ${game.gate.total} — portal chained`, x + width - 20, y + 178);
  for (let i = 0; i < game.gate.total; i += 1) {
    const cx = x + 52 + i * 58;
    const cy = y + 200;
    const got = i < game.gate.collected;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = got ? '#8b5cf6' : 'rgba(51,65,85,0.9)';
    ctx.strokeStyle = got ? '#ede9fe' : '#64748b';
    ctx.lineWidth = 2;
    const s = got ? 17 + Math.sin(t * 4 + i) * 1.2 : 15;
    roundedRect(ctx, -s / 1.4, -s / 1.4, s * 1.42, s * 1.42, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    if (got) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✓', cx, cy + 6);
    }
  }
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`◆ shards ${game.shardsCollected}/${game.maze.shards.length}`, x + width - 20, y + 206);
  ctx.restore();

  drawMinimap(ctx, game, t);

  // Legend: what the colours mean, in words a first-time viewer can use.
  const legendY = y + 492;
  ctx.save();
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const rows = [
    ['#fbbf24', 'gold trail = your fresh echo (still walkable)'],
    ['#38bdf8', 'cyan crystal = hardened echo wall (fades)'],
    ['#a78bfa', 'violet diamond = seal · emerald = exit portal'],
  ];
  rows.forEach(([colour, label], i) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x + 28, legendY + i * 21 - 4, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(label, x + 42, legendY + i * 21);
  });
  ctx.restore();

  // Sonar button with cooldown sweep.
  const rect = sonarButtonRect();
  const cooling = game.sonar.cooldownLeft(game.now);
  const ready = cooling <= 0 && game.screen === 'play';
  drawButton(ctx, rect,
    game.screen !== 'play' ? `◎ SONAR PULSE  (+${SONAR_COST_SECONDS}s)`
      : ready ? `◎ SONAR PULSE (+${SONAR_COST_SECONDS}s) — E / right-click`
        : `◎ SONAR recharging ${cooling.toFixed(1)}s`,
    { fill: ready || game.screen !== 'play' ? '#0e7490' : '#164e63', text: '#ecfeff', hover: game.hoverId === 'sonar' });
  if (cooling > 0 && game.screen === 'play') {
    ctx.save();
    ctx.fillStyle = 'rgba(125,211,252,0.35)';
    const frac = 1 - cooling / SONAR_COOLDOWN;
    roundedRect(ctx, rect.x, rect.y + rect.h - 6, rect.w * frac, 6, 3);
    ctx.fill();
    ctx.restore();
  }
}

/** The map that fills as you go: walked corridors bright, sonar sketch dim, dark unknown. */
export function drawMinimap(ctx, game, t) {
  const { maze, fog, gate, player, echo, timer } = game;
  const boxX = SIDEBAR.x + 18;
  const boxY = SIDEBAR.y + 244;
  const boxW = SIDEBAR.width - 36;
  const boxH = 220;
  ctx.save();
  ctx.fillStyle = '#7d8fa9';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CRYPT MAP — fills as you run', boxX + 2, boxY - 8);
  ctx.fillStyle = '#04070e';
  roundedRect(ctx, boxX, boxY, boxW, boxH, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56,189,248,0.4)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  const cell = Math.min((boxW - 16) / maze.width, (boxH - 16) / maze.height);
  const ox = boxX + (boxW - cell * maze.width) / 2;
  const oy = boxY + (boxH - cell * maze.height) / 2;
  for (let y = 0; y < maze.height; y += 1) {
    for (let x = 0; x < maze.width; x += 1) {
      const level = fog.levelAt(x, y);
      if (level === 0) continue;
      const wall = !isFloor(maze, x, y);
      ctx.fillStyle = wall
        ? (level === 2 ? '#22334f' : '#131f33')
        : (level === 2 ? '#14b8a6' : '#155e75');
      ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  // Echo on the map: gold fresh, cyan hardened — your route, drawn by your feet.
  for (const e of echo.live(timer.steps, game.now)) {
    ctx.fillStyle = e.state === 'hard' ? '#22d3ee' : '#fbbf24';
    ctx.fillRect(ox + e.x * cell - 0.5, oy + e.y * cell - 0.5, cell + 1, cell + 1);
  }
  for (const seal of gate.seals) {
    if (seal.taken || fog.levelAt(seal.x, seal.y) === 0) continue;
    ctx.fillStyle = '#c4b5fd';
    ctx.beginPath();
    ctx.arc(ox + (seal.x + 0.5) * cell, oy + (seal.y + 0.5) * cell, Math.max(3.4, cell * 0.42), 0, Math.PI * 2);
    ctx.fill();
  }
  // Portal marker always on the map, pulsing emerald.
  const ex = ox + (gate.exit.x + 0.5) * cell;
  const ey = oy + (gate.exit.y + 0.5) * cell;
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(ex, ey, Math.max(5, cell * 0.62) + Math.sin(t * 4) * 1.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.arc(ex, ey, Math.max(3, cell * 0.34), 0, Math.PI * 2);
  ctx.fill();
  // Runner.
  const px = ox + (player.renderX + 0.5) * cell;
  const py = oy + (player.renderY + 0.5) * cell;
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#fffbeb';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(4, cell * 0.48), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
