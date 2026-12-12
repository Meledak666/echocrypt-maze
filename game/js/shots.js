// Screenshot scenes (?shot=title|early|sonar|victory): an autopilot plays the real
// rules forward — same movement, echo hardening, seal and sonar code as a human run —
// so every screenshot is a genuine frame of the game at a fixed seed.
import { DIRS, isFloor, keyOf } from './maze/pathfinding.js';

const SIM_STEP_SECONDS = 0.34; // a brisk human pace, so the clock in shots is honest

/**
 * State-space route: BFS over positions where entering a drift tile slides you
 * onward, exactly as the rules do, so the autopilot never ping-pongs on chevrons.
 * Returns a list of directions, or null while hardened echo seals every route.
 */
function route(game, target) {
  const { maze, gate } = game;
  const hard = game.echo.blockedSet(game.timer.steps, game.now);
  const start = { x: game.player.x, y: game.player.y };
  const prev = new Map([[keyOf(start.x, start.y), null]]);
  const queue = [start];
  const slide = (from, nx, ny) => {
    const drift = maze.drifts.get(keyOf(nx, ny));
    if (!drift) return { x: nx, y: ny };
    const tx = nx + drift.dx;
    const ty = ny + drift.dy;
    if ((tx === from.x && ty === from.y) || !isFloor(maze, tx, ty) || hard.has(keyOf(tx, ty))) return { x: nx, y: ny };
    if (gate.isExit(tx, ty) && !gate.isOpen) return { x: nx, y: ny };
    return { x: tx, y: ty };
  };
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    if (cur.x === target.x && cur.y === target.y) {
      const dirs = [];
      let node = cur;
      while (prev.get(keyOf(node.x, node.y))) {
        const step = prev.get(keyOf(node.x, node.y));
        dirs.unshift(step.dir);
        node = step.from;
      }
      return dirs;
    }
    for (const dir of DIRS) {
      const nx = cur.x + dir.dx;
      const ny = cur.y + dir.dy;
      if (!isFloor(maze, nx, ny) || hard.has(keyOf(nx, ny))) continue;
      if (gate.isExit(nx, ny) && !gate.isOpen && !(nx === target.x && ny === target.y)) continue;
      const landed = slide(cur, nx, ny);
      // Stepping onto the target counts even if a drift would slide past it.
      const node = (nx === target.x && ny === target.y) ? { x: nx, y: ny } : landed;
      const k = keyOf(node.x, node.y);
      if (prev.has(k)) continue;
      prev.set(k, { from: cur, dir });
      queue.push(node);
    }
  }
  return null;
}

function nearestSeal(game) {
  let best = null;
  let bestLen = Infinity;
  for (const seal of game.gate.seals) {
    if (seal.taken) continue;
    const path = route(game, seal);
    const len = path ? path.length : Infinity;
    if (len < bestLen) { bestLen = len; best = seal; }
  }
  return best;
}

/**
 * Walk toward `target` for at most `maxSteps` real steps. When your own echo wall
 * seals a dead end, stand still and let it melt — exactly what a human must do.
 */
function drive(game, target, maxSteps) {
  let moved = 0;
  let guard = 0;
  const visits = new Map();
  while (moved < maxSteps && guard < maxSteps * 8 + 240) {
    guard += 1;
    if (game.player.x === target.x && game.player.y === target.y) break;
    if (game.screen === 'win') break;
    const here = keyOf(game.player.x, game.player.y);
    visits.set(here, (visits.get(here) || 0) + 1);
    if (visits.get(here) > 7) {
      game.advanceSim(1.2); // looping: let echo fade and the route reopen
      visits.clear();
      continue;
    }
    const path = route(game, target);
    if (!path || path.length === 0) {
      game.advanceSim(0.7); // stand still while your own echo wall melts
      continue;
    }
    const dir = path[0];
    const before = game.timer.steps;
    game.stepDirection(dir.dx, dir.dy, true);
    game.advanceSim(SIM_STEP_SECONDS);
    if (game.timer.steps > before) moved += 1;
  }
  return moved;
}

/** Next seal to chase; if echo momentarily seals every route, wait for it to melt. */
function nextSeal(game) {
  for (let i = 0; i < 60; i += 1) {
    const seal = nearestSeal(game);
    if (seal) return seal;
    if (game.gate.remaining === 0) return null;
    game.advanceSim(0.7);
  }
  return null;
}

export function stageShot(game, name) {
  if (name === 'title') {
    game.setupTitle(game.difficulty, game.seed, game.seedLabel);
    return;
  }
  game.startRun(game.difficulty, game.seed, game.seedLabel);
  if (name === 'early') {
    const seal = nextSeal(game);
    if (seal) drive(game, seal, 20);
    game.showMessage('Your echo is hardening behind you…', '#fbbf24', 999);
  } else if (name === 'sonar') {
    for (let i = 0; i < 2; i += 1) {
      const seal = nextSeal(game);
      if (seal) drive(game, seal, 300);
    }
    game.advanceSim(5.5); // let the dead-end echo melt before heading out
    const third = nextSeal(game);
    if (third) drive(game, third, 13);
    game.fireSonar(true);
    // Freeze the ring mid-expansion, the moment the pulse is most legible.
    if (game.sonar.rings.length > 0) game.sonar.rings[game.sonar.rings.length - 1].bornAt = game.now - 0.62;
    game.showMessage('Sonar mapped the dark  ·  +3.0s', '#38bdf8', 999);
  } else if (name === 'victory') {
    for (let i = 0; i < 3; i += 1) {
      const seal = nextSeal(game);
      if (seal) drive(game, seal, 300);
      if (i < 2) game.fireSonar(true); // a real runner sonars between seals
      game.advanceSim(4.5);
    }
    drive(game, game.gate.exit, 300);
    game.message = null;
  }
  game.frozen = true;
}
