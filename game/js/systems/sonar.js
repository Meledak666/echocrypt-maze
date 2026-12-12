// Sonar Pulse: right-click (or E) sends a ring of light through the walls and sketches
// the surrounding crypt onto the minimap — for +3 seconds on the clock, 4s cooldown.

export const SONAR_COST_SECONDS = 3;
export const SONAR_COOLDOWN = 4;
export const SONAR_RADIUS = 8;

export class SonarPulse {
  constructor() {
    this.rings = []; // {x, y, bornAt}
    this.readyAt = 0;
    this.pulses = 0;
  }

  canFire(time) {
    return time >= this.readyAt;
  }

  cooldownLeft(time) {
    return Math.max(0, this.readyAt - time);
  }

  /** Fire a pulse from tile (x, y); returns false while cooling down. */
  fire(x, y, time) {
    if (!this.canFire(time)) return false;
    this.rings.push({ x, y, bornAt: time });
    this.readyAt = time + SONAR_COOLDOWN;
    this.pulses += 1;
    return true;
  }

  /** Live rings with 0..1 expansion, pruned after they cross the sonar radius. */
  liveRings(time) {
    this.rings = this.rings.filter((r) => time - r.bornAt < 1.15);
    return this.rings.map((r) => ({ ...r, progress: Math.min(1, (time - r.bornAt) / 1.0) }));
  }
}
