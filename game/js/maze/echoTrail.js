// The echo trail: every tile you leave glows, hardens into a blocking crystal wall after
// 3 more steps, then fades away after 14 steps or 5 seconds — a wrong turn costs you the
// way back, but never forever, so the crypt cannot soft-lock.
import { keyOf } from './pathfinding.js';

export const ECHO_HARDEN_STEPS = 3;
export const ECHO_FADE_STEPS = 14;
export const ECHO_FADE_SECONDS = 5;

export class EchoTrail {
  constructor() {
    this.entries = new Map(); // key -> {x, y, bornStep, bornTime}
    this.fadeScale = 1; // a lantern pickup shortens the fade
  }

  /** Leave an echo on the tile the runner just vacated (revisiting refreshes it). */
  leave(x, y, step, time) {
    this.entries.set(keyOf(x, y), { x, y, bornStep: step, bornTime: time });
  }

  /** Drop echoes that have faded by step count or by the clock. */
  prune(step, time) {
    for (const [k, e] of this.entries) {
      if (step - e.bornStep > ECHO_FADE_STEPS || time - e.bornTime > ECHO_FADE_SECONDS * this.fadeScale) {
        this.entries.delete(k);
      }
    }
  }

  /** 'fresh' (walkable glow), 'hard' (blocking crystal), or null for one tile. */
  stateAt(x, y, step, time) {
    const e = this.entries.get(keyOf(x, y));
    if (!e) return null;
    if (step - e.bornStep > ECHO_FADE_STEPS || time - e.bornTime > ECHO_FADE_SECONDS * this.fadeScale) return null;
    return step - e.bornStep >= ECHO_HARDEN_STEPS ? 'hard' : 'fresh';
  }

  isHard(x, y, step, time) {
    return this.stateAt(x, y, step, time) === 'hard';
  }

  /** Set of hardened tile keys, for pathfinding around your own walls. */
  blockedSet(step, time) {
    const out = new Set();
    for (const e of this.entries.values()) {
      if (this.stateAt(e.x, e.y, step, time) === 'hard') out.add(keyOf(e.x, e.y));
    }
    return out;
  }

  /** Live echoes with a 0..1 age, oldest last, for rendering the fading breadcrumb line. */
  live(step, time) {
    const out = [];
    for (const e of this.entries.values()) {
      const state = this.stateAt(e.x, e.y, step, time);
      if (!state) continue;
      const age = Math.min(1, Math.max((step - e.bornStep) / ECHO_FADE_STEPS, (time - e.bornTime) / (ECHO_FADE_SECONDS * this.fadeScale)));
      out.push({ ...e, state, age });
    }
    return out.sort((a, b) => a.bornStep - b.bornStep);
  }

  /** A lantern makes every echo fade 40% faster for the rest of the run. */
  hastenFade() {
    this.fadeScale = Math.max(0.35, this.fadeScale * 0.6);
  }
}
