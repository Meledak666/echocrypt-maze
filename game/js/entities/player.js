// The runner: a gold lantern-orb that glides between tiles instead of teleporting,
// so every step lands with weight and the echo trail reads as a path, not a stamp.

export class Player {
  constructor(start) {
    this.x = start.x;
    this.y = start.y;
    this.renderX = start.x;
    this.renderY = start.y;
    this.fromX = start.x;
    this.fromY = start.y;
    this.moveT = 1; // 0..1 glide progress toward (x, y)
    this.facing = { dx: 1, dy: 0 };
    this.bumpT = 0; // brief squash when a wall or hardened echo refuses a step
    this.bumpDir = { dx: 0, dy: 0 };
  }

  get isGliding() {
    return this.moveT < 1;
  }

  /** Begin gliding into the neighbouring tile (collision is decided by the game). */
  stepTo(nx, ny) {
    this.fromX = this.renderX;
    this.fromY = this.renderY;
    this.facing = { dx: Math.sign(nx - this.x) || this.facing.dx, dy: Math.sign(ny - this.y) };
    if (nx !== this.x) this.facing.dy = 0;
    this.x = nx;
    this.y = ny;
    this.moveT = 0;
  }

  bump(dx, dy) {
    this.bumpT = 1;
    this.bumpDir = { dx, dy };
    this.facing = { dx, dy };
  }

  update(dt) {
    if (this.moveT < 1) {
      this.moveT = Math.min(1, this.moveT + dt / 0.13);
      const e = 1 - (1 - this.moveT) * (1 - this.moveT); // ease-out: fast launch, soft landing
      this.renderX = this.fromX + (this.x - this.fromX) * e;
      this.renderY = this.fromY + (this.y - this.fromY) * e;
    } else {
      this.renderX = this.x;
      this.renderY = this.y;
    }
    if (this.bumpT > 0) this.bumpT = Math.max(0, this.bumpT - dt / 0.18);
  }

  /** Snap instantly (screenshot staging and new runs). */
  teleport(x, y) {
    this.x = x;
    this.y = y;
    this.renderX = x;
    this.renderY = y;
    this.fromX = x;
    this.fromY = y;
    this.moveT = 1;
  }
}
