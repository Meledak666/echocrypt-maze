// Run clock and step counter: the run is timed and counted, and sonar buys map
// knowledge with seconds added straight onto the clock where everyone can see them.

export class RunTimer {
  constructor() {
    this.elapsed = 0;
    this.penalty = 0;
    this.steps = 0;
    this.running = false;
  }

  get total() {
    return this.elapsed + this.penalty;
  }

  start() {
    this.running = true;
  }

  stop() {
    this.running = false;
  }

  update(dt) {
    if (this.running) this.elapsed += dt;
  }

  countStep() {
    this.steps += 1;
  }

  addPenalty(seconds) {
    this.penalty += seconds;
  }
}

/** Seconds as m:ss.t, the format shown big in the sidebar. */
export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}
