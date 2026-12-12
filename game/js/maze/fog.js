// Fog of war: corridors you have walked stay lit on the map; sonar paints a dimmer
// through-wall sketch. The explored percentage is the map filling up as you go.
import { inBounds, isFloor, keyOf } from './pathfinding.js';

export class FogOfWar {
  constructor(maze) {
    this.maze = maze;
    this.seen = new Set();
    this.sketched = new Set(); // sonar-only tiles, drawn dimmer than walked tiles
  }

  /** Reveal tiles within `radius` of the runner, occluded by walls along the sight line. */
  revealAround(cx, cy, radius = 4) {
    for (let y = cy - radius; y <= cy + radius; y += 1) {
      for (let x = cx - radius; x <= cx + radius; x += 1) {
        if (!inBounds(this.maze, x, y)) continue;
        const d = Math.hypot(x - cx, y - cy);
        if (d > radius + 0.4) continue;
        if (d > 1.6 && !this.hasSightLine(cx, cy, x, y)) continue;
        this.seen.add(keyOf(x, y));
      }
    }
  }

  hasSightLine(x0, y0, x1, y1) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
    for (let i = 1; i < steps; i += 1) {
      const x = Math.round(x0 + ((x1 - x0) * i) / steps);
      const y = Math.round(y0 + ((y1 - y0) * i) / steps);
      if (x === x1 && y === y1) break;
      if (!isFloor(this.maze, x, y)) return false;
    }
    return true;
  }

  /** Sonar pulse: sketch every tile in radius, straight through walls. */
  sonarReveal(cx, cy, radius = 8) {
    let fresh = 0;
    for (let y = cy - radius; y <= cy + radius; y += 1) {
      for (let x = cx - radius; x <= cx + radius; x += 1) {
        if (!inBounds(this.maze, x, y) || Math.hypot(x - cx, y - cy) > radius) continue;
        const k = keyOf(x, y);
        if (!this.seen.has(k) && !this.sketched.has(k)) fresh += 1;
        this.sketched.add(k);
      }
    }
    return fresh;
  }

  /** 0 = unknown, 1 = sonar sketch, 2 = walked and lit. */
  levelAt(x, y) {
    const k = keyOf(x, y);
    if (this.seen.has(k)) return 2;
    if (this.sketched.has(k)) return 1;
    return 0;
  }

  /** Percentage of floor tiles mapped (walked counts full, sketched counts half). */
  exploredPercent() {
    let mapped = 0;
    for (let y = 0; y < this.maze.height; y += 1) {
      for (let x = 0; x < this.maze.width; x += 1) {
        if (!isFloor(this.maze, x, y)) continue;
        const level = this.levelAt(x, y);
        if (level === 2) mapped += 1;
        else if (level === 1) mapped += 0.5;
      }
    }
    return Math.min(100, Math.round((mapped / this.maze.floorCount) * 100));
  }

  /** Title-screen backdrop: the whole crypt sketched, so the cover shows the maze itself. */
  sketchAll() {
    for (let y = 0; y < this.maze.height; y += 1) {
      for (let x = 0; x < this.maze.width; x += 1) this.sketched.add(keyOf(x, y));
    }
  }
}
