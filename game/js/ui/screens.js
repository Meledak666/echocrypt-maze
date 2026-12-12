// Title, victory and help screens drawn over the live crypt: the cover shows the maze,
// the golden echo thread and the portal; victory shows time, steps, map and rank.
import { BOARD, STAGE } from '../core/layout.js';
import { PALETTE, roundedRect } from '../render/worldRenderer.js';
import { formatTime } from '../systems/timer.js';
import { drawButton } from './hud.js';

export function titleButtons() {
  return [
    { id: 'start', x: 64, y: 512, w: 252, h: 58, fontSize: 24 },
    { id: 'daily', x: 332, y: 512, w: 196, h: 58, fontSize: 19 },
    { id: 'easy', x: 64, y: 588, w: 132, h: 44, fontSize: 18 },
    { id: 'medium', x: 208, y: 588, w: 132, h: 44, fontSize: 18 },
    { id: 'large', x: 352, y: 588, w: 132, h: 44, fontSize: 18 },
  ];
}

export function victoryButtons() {
  return [
    { id: 'again', x: BOARD.x + 196, y: BOARD.y + 468, w: 220, h: 54, fontSize: 21 },
    { id: 'newcrypt', x: BOARD.x + 436, y: BOARD.y + 468, w: 220, h: 54, fontSize: 21 },
  ];
}

export function drawTitle(ctx, game, t) {
  // Dark glass over the left of the board; the crypt, echo thread and portal stay visible.
  const grad = ctx.createLinearGradient(0, 0, 760, 0);
  grad.addColorStop(0, 'rgba(3,7,16,0.93)');
  grad.addColorStop(0.72, 'rgba(3,7,16,0.78)');
  grad.addColorStop(1, 'rgba(3,7,16,0.05)');
  ctx.fillStyle = grad;
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);

  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('A  M A Z E  W H E R E  Y O U  A R E  T H E  W A L L', 66, 128);
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(56,189,248,0.55)';
  ctx.shadowBlur = 26;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('ECHO', 60, 218);
  const echoW = ctx.measureText('ECHO').width;
  ctx.fillStyle = '#e0f2fe';
  ctx.fillText('CRYPT', 60 + echoW + 6, 218);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fde68a';
  ctx.font = 'italic 700 27px Georgia, serif';
  ctx.fillText('Your footsteps harden into walls.', 66, 262);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('Every tile you leave glows, crystallises behind you, then fades.', 66, 298);
  ctx.fillText('A wrong turn can seal the way back — plan the route, not just the run.', 66, 326);

  const features = [
    ['#a78bfa', 'Collect 3 violet seals to unchain the emerald portal'],
    ['#38bdf8', 'Sonar Pulse maps through walls — for +3 seconds'],
    ['#fbbf24', 'Timed, step-counted runs · map fills as you explore'],
  ];
  features.forEach(([colour, label], i) => {
    const y = 372 + i * 40;
    ctx.save();
    ctx.translate(80, y - 6);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = colour;
    roundedRect(ctx, -8, -8, 16, 16, 3);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 19.5px system-ui, sans-serif';
    ctx.fillText(label, 106, y);
  });
  ctx.restore();

  const buttons = titleButtons();
  drawButton(ctx, buttons[0], '▶  START RUN', { hover: game.hoverId === 'start' });
  drawButton(ctx, buttons[1], '☀ DAILY CRYPT', { fill: '#0e7490', text: '#ecfeff', hover: game.hoverId === 'daily' });
  for (const b of buttons.slice(2)) {
    const active = game.difficulty === b.id;
    drawButton(ctx, b, `${active ? '● ' : ''}${b.id[0].toUpperCase()}${b.id.slice(1)}`, {
      fill: active ? '#164e63' : 'rgba(15,23,42,0.92)',
      text: active ? '#a5f3fc' : '#94a3b8',
      hover: game.hoverId === b.id,
    });
  }
  void t;
}

export function drawVictory(ctx, game, t) {
  const result = game.result;
  if (!result) return;
  ctx.save();
  ctx.fillStyle = 'rgba(3,8,14,0.55)';
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
  const panelX = BOARD.x + 136;
  const panelY = BOARD.y + 52;
  const panelW = BOARD.width - 272;
  const panelH = 492;
  ctx.shadowColor = 'rgba(16,185,129,0.45)';
  ctx.shadowBlur = 34;
  ctx.fillStyle = 'rgba(6,18,26,0.96)';
  roundedRect(ctx, panelX, panelY, panelW, panelH, 20);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(52,211,153,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#6ee7b7';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('◆ ◆ ◆   ALL SEALS COLLECTED   ◆ ◆ ◆', BOARD.x + BOARD.width / 2, panelY + 42);
  ctx.fillStyle = '#ecfdf5';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText('PORTAL REACHED!', BOARD.x + BOARD.width / 2, panelY + 96);

  // Rank letter, huge and gold.
  const rankX = panelX + 108;
  const rankY = panelY + 218;
  ctx.save();
  ctx.shadowColor = 'rgba(251,191,36,0.7)';
  ctx.shadowBlur = 30 + Math.sin(t * 4) * 8;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 128px Georgia, serif';
  ctx.fillText(result.rank, rankX, rankY + 46);
  ctx.restore();
  ctx.fillStyle = '#94a3b8';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText('RANK', rankX, rankY + 84);

  const stats = [
    ['TIME', formatTime(result.time)],
    ['STEPS', String(result.steps)],
    ['MAP EXPLORED', `${result.mapPercent}%`],
    ['SHARDS', `${result.shards} ◆`],
    ['SONAR PULSES', String(result.pulses)],
    ['SCORE', String(result.score.total)],
  ];
  stats.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = panelX + 218 + col * 176;
    const y = panelY + 150 + row * 84;
    ctx.fillStyle = '#7d8fa9';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(label, x, y);
    ctx.fillStyle = i === 5 ? '#fde68a' : '#f8fafc';
    ctx.font = '900 34px ui-monospace, monospace';
    ctx.fillText(value, x, y + 38);
  });

  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'italic 700 19px Georgia, serif';
  ctx.fillText(result.flavour, BOARD.x + BOARD.width / 2, panelY + 400);
  ctx.restore();

  const buttons = victoryButtons();
  drawButton(ctx, buttons[0], '↻  RUN IT AGAIN', { hover: game.hoverId === 'again' });
  drawButton(ctx, buttons[1], '✦  NEW CRYPT', { fill: '#0e7490', text: '#ecfeff', hover: game.hoverId === 'newcrypt' });
}

export function drawHelp(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(2,6,14,0.78)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  const w = 640;
  const h = 470;
  const x = (STAGE.width - w) / 2;
  const y = (STAGE.height - h) / 2;
  ctx.fillStyle = 'rgba(8,15,30,0.98)';
  roundedRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56,189,248,0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fde68a';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('How to run the crypt', x + 36, y + 52);
  const lines = [
    ['Run', 'WASD / arrow keys, or click a corridor to auto-walk'],
    ['Echo', 'tiles you leave harden into cyan walls after 3 steps'],
    ['', 'they fade after 14 steps or 5 seconds — never forever'],
    ['Wait', 'X stands still while your echo walls melt'],
    ['Sonar', 'right-click / E maps through walls, +3s on the clock'],
    ['Seals', '3 violet seals unchain the emerald exit portal'],
    ['Shards', 'cyan crystals, +150 score each'],
    ['Lantern', 'gold lantern makes echo fade faster'],
    ['Drift', 'pink chevrons slide you one extra tile'],
    ['Keys', 'R restart · N new crypt · 1-3 difficulty · M mute'],
  ];
  lines.forEach(([key, label], i) => {
    const ly = y + 98 + i * 36;
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(key, x + 36, ly);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(label, x + 128, ly);
  });
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press H or Esc to return', STAGE.width / 2, y + h - 26);
  ctx.restore();
}
