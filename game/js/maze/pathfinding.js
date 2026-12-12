// Breadth-first pathfinding over maze floors, with an optional set of blocked tiles (hardened echo).
export const DIRS = [
  { dx: 1, dy: 0, name: 'east' },
  { dx: -1, dy: 0, name: 'west' },
  { dx: 0, dy: 1, name: 'south' },
  { dx: 0, dy: -1, name: 'north' },
];

export const keyOf = (x, y) => `${x},${y}`;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.width && y < maze.height;
export const isFloor = (maze, x, y) => inBounds(maze, x, y) && maze.walls[y * maze.width + x] === 0;

/** BFS distance from (sx, sy) to every reachable floor tile; -1 where unreachable or wall. */
export function bfsDistances(maze, sx, sy, blocked = null) {
  const dist = new Int32Array(maze.width * maze.height).fill(-1);
  const queue = [sx, sy];
  dist[sy * maze.width + sx] = 0;
  for (let head = 0; head < queue.length; head += 2) {
    const x = queue[head];
    const y = queue[head + 1];
    const d = dist[y * maze.width + x];
    for (const { dx, dy } of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!isFloor(maze, nx, ny) || dist[ny * maze.width + nx] !== -1) continue;
      if (blocked && blocked.has(keyOf(nx, ny))) continue;
      dist[ny * maze.width + nx] = d + 1;
      queue.push(nx, ny);
    }
  }
  return dist;
}

/** Shortest floor path from `from` to `to` as a list of tiles (excluding `from`), or null. */
export function findPath(maze, from, to, blocked = null) {
  if (from.x === to.x && from.y === to.y) return [];
  const prev = new Map();
  const seen = new Set([keyOf(from.x, from.y)]);
  const queue = [from];
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    for (const { dx, dy } of DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const k = keyOf(nx, ny);
      if (!isFloor(maze, nx, ny) || seen.has(k)) continue;
      if (blocked && blocked.has(k) && !(nx === to.x && ny === to.y)) continue;
      seen.add(k);
      prev.set(k, cur);
      if (nx === to.x && ny === to.y) {
        const path = [{ x: nx, y: ny }];
        let step = cur;
        while (!(step.x === from.x && step.y === from.y)) {
          path.unshift(step);
          step = prev.get(keyOf(step.x, step.y));
        }
        return path;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/** Floor neighbours of a tile, in DIRS order. */
export function floorNeighbours(maze, x, y) {
  const out = [];
  for (const { dx, dy } of DIRS) {
    if (isFloor(maze, x + dx, y + dy)) out.push({ x: x + dx, y: y + dy, dx, dy });
  }
  return out;
}
