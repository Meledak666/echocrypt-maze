// The seal gate: the emerald exit portal stays chained until all three violet seals
// hidden in the crypt's dead ends are collected; its beacon is visible from the start.

export class SealGate {
  constructor(maze) {
    this.exit = maze.exit;
    this.seals = maze.seals;
  }

  get collected() {
    return this.seals.filter((s) => s.taken).length;
  }

  get total() {
    return this.seals.length;
  }

  get remaining() {
    return this.total - this.collected;
  }

  get isOpen() {
    return this.remaining === 0;
  }

  /** Collect a seal under the runner; returns the seal, or null. */
  collectAt(x, y) {
    const seal = this.seals.find((s) => !s.taken && s.x === x && s.y === y);
    if (seal) seal.taken = true;
    return seal || null;
  }

  isExit(x, y) {
    return this.exit.x === x && this.exit.y === y;
  }

  /** One-line objective for the top bar, changing as seals fall. */
  objectiveText() {
    if (this.isOpen) return 'Portal open — run for the emerald light!';
    return `Collect ${this.remaining} more seal${this.remaining === 1 ? '' : 's'} to unchain the emerald portal`;
  }
}
