// Score and rank letter: seals and shards pay, map knowledge pays a little,
// and every second and step costs — so sonar and detours are real decisions.
import { DIFFICULTIES } from '../maze/generator.js';

export function computeScore({ difficulty, time, steps, seals, shards, mapPercent, finished }) {
  const spec = DIFFICULTIES[difficulty] || DIFFICULTIES.medium;
  const sealPoints = seals * 500;
  const shardPoints = shards * 150;
  const mapPoints = mapPercent * 10;
  const pacePoints = Math.max(0, Math.round(2400 - time * 7 - steps * 3));
  const finishBonus = finished ? 1000 : 0;
  const total = sealPoints + shardPoints + mapPoints + pacePoints + finishBonus;
  return { total, sealPoints, shardPoints, mapPoints, pacePoints, finishBonus, parTime: spec.parTime, parSteps: spec.parSteps };
}

/** S/A/B/C rank against the difficulty par, shown huge on the victory screen. */
export function rankFor(score, difficulty) {
  const spec = DIFFICULTIES[difficulty] || DIFFICULTIES.medium;
  const scale = spec.parTime / 240;
  if (score.total >= 5200 * scale) return 'S';
  if (score.total >= 4300 * scale) return 'A';
  if (score.total >= 3300 * scale) return 'B';
  return 'C';
}
