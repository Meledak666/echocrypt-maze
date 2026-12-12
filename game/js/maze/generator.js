// Hybrid maze generator: recursive backtracker + 25% braiding (tactical loops) + carved rooms,
// exit at the BFS-furthest tile, three seals spread by maximin distance, shards, lanterns, drift tiles.
import { bfsDistances, floorNeighbours, isFloor, keyOf } from './pathfinding.js';

/** Deterministic seeded RNG (mulberry32) so a seed always builds the same crypt. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable 32-bit hash of a string seed label such as a daily date. */
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const DIFFICULTIES = {
  easy: { label: 'Easy', width: 23, height: 17, shards: 8, parTime: 150, parSteps: 170 },
  medium: { label: 'Medium', width: 29, height: 21, shards: 12, parTime: 240, parSteps: 260 },
  large: { label: 'Large', width: 35, height: 25, shards: 16, parTime: 360, parSteps: 390 },
};

/**
 * Build one maze. `walls` is a Uint8Array (1 = wall, 0 = floor) in row-major order.
 * Start is the top-left chamber; the exit portal sits on the furthest reachable floor,
 * so the run always crosses the whole crypt. Seals favour dead ends far from each other.
 */
export function generateMaze(difficultyKey, seed) {
  const spec = DIFFICULTIES[difficultyKey] || DIFFICULTIES.medium;
  const { width, height } = spec;
  const rand = mulberry32(seed);
  const walls = new Uint8Array(width * height).fill(1);
  const at = (x, y) => y * width + x;
  const carve = (x, y) => { walls[at(x, y)] = 0; };

  // Recursive backtracker over the odd-coordinate cell lattice.
  const stack = [{ x: 1, y: 1 }];
  carve(1, 1);
  const visited = new Set([keyOf(1, 1)]);
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && !visited.has(keyOf(nx, ny))) {
        options.push({ nx, ny, wx: cur.x + dx / 2, wy: cur.y + dy / 2 });
      }
    }
    if (options.length === 0) { stack.pop(); continue; }
    const pick = options[Math.floor(rand() * options.length)];
    carve(pick.wx, pick.wy);
    carve(pick.nx, pick.ny);
    visited.add(keyOf(pick.nx, pick.ny));
    stack.push({ x: pick.nx, y: pick.ny });
  }

  // Braiding: knock through a quarter of the removable walls so loops exist.
  // Loops are the anti-soft-lock guarantee for the echo trail: there is usually another way round.
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      if (walls[at(x, y)] === 0) continue;
      const horizontal = walls[at(x - 1, y)] === 0 && walls[at(x + 1, y)] === 0 && walls[at(x, y - 1)] === 1 && walls[at(x, y + 1)] === 1;
      const vertical = walls[at(x, y - 1)] === 0 && walls[at(x, y + 1)] === 0 && walls[at(x - 1, y)] === 1 && walls[at(x + 1, y)] === 1;
      if ((horizontal || vertical) && rand() < 0.25) carve(x, y);
    }
  }

  // Two small chambers break up the corridor rhythm and give sonar something to reveal.
  const rooms = [];
  for (let r = 0; r < 2; r += 1) {
    const rx = 2 + Math.floor(rand() * (width - 6));
    const ry = 2 + Math.floor(rand() * (height - 6));
    for (let y = ry; y < ry + 3; y += 1) for (let x = rx; x < rx + 3; x += 1) carve(x, y);
    rooms.push({ x: rx + 1, y: ry + 1 });
  }

  const maze = { width, height, walls, difficulty: difficultyKey, seed, rooms, start: { x: 1, y: 1 } };
  const dist = bfsDistances(maze, 1, 1);
  const floors = [];
  let exit = { x: width - 2, y: height - 2 };
  let best = -1;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      if (!isFloor(maze, x, y)) continue;
      floors.push({ x, y, d: dist[at(x, y)] });
      if (dist[at(x, y)] > best) { best = dist[at(x, y)]; exit = { x, y }; }
    }
  }
  maze.exit = exit;
  maze.floorCount = floors.length;
  maze.solutionLength = best;

  // Seals: greedy maximin over far tiles, preferring dead ends (a wrong turn worth taking).
  const taken = new Set([keyOf(1, 1), keyOf(exit.x, exit.y)]);
  const sealCandidates = floors.filter((f) => f.d > best * 0.35 && !taken.has(keyOf(f.x, f.y)));
  const seals = [];
  while (seals.length < 3 && sealCandidates.length > 0) {
    let pick = null;
    let pickScore = -1;
    for (const c of sealCandidates) {
      if (taken.has(keyOf(c.x, c.y))) continue;
      const deadEnd = floorNeighbours(maze, c.x, c.y).length === 1 ? 14 : 0;
      let nearest = c.d;
      for (const s of seals) nearest = Math.min(nearest, Math.abs(s.x - c.x) + Math.abs(s.y - c.y) + 6);
      const score = nearest + deadEnd + rand() * 4;
      if (score > pickScore) { pickScore = score; pick = c; }
    }
    if (!pick) break;
    seals.push({ x: pick.x, y: pick.y, taken: false });
    taken.add(keyOf(pick.x, pick.y));
  }
  maze.seals = seals;

  // Shards and lanterns scatter on mid-distance floors, never on the start or portal.
  const scatter = (count, minDist) => {
    const pool = floors.filter((f) => f.d >= minDist && !taken.has(keyOf(f.x, f.y)));
    const out = [];
    while (out.length < count && pool.length > 0) {
      const i = Math.floor(rand() * pool.length);
      const f = pool.splice(i, 1)[0];
      out.push({ x: f.x, y: f.y, taken: false });
      taken.add(keyOf(f.x, f.y));
    }
    return out;
  };
  maze.shards = scatter(spec.shards, 6);
  maze.lanterns = scatter(2, 10);

  // Drift tiles: chevron floors that slide the runner one extra tile in the arrow direction.
  maze.drifts = new Map();
  const driftPool = floors.filter((f) => f.d >= 8 && !taken.has(keyOf(f.x, f.y)) && floorNeighbours(maze, f.x, f.y).length >= 2);
  while (maze.drifts.size < 6 && driftPool.length > 0) {
    const i = Math.floor(rand() * driftPool.length);
    const f = driftPool.splice(i, 1)[0];
    const options = floorNeighbours(maze, f.x, f.y).filter((n) => !(n.x === exit.x && n.y === exit.y));
    if (options.length === 0) continue;
    const dir = options[Math.floor(rand() * options.length)];
    maze.drifts.set(keyOf(f.x, f.y), { dx: dir.dx, dy: dir.dy });
    taken.add(keyOf(f.x, f.y));
  }
  return maze;
}
