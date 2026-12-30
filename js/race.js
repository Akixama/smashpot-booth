import { BYTES, readTick } from './sim.js';
import { MODES } from './modes.js';

const num = (n) => n.toLocaleString('en-US');

export function finalRaceText(score, comparison) {
  if (!Number.isSafeInteger(score) || !Number.isSafeInteger(comparison?.score)) return '';
  const difference = score - comparison.score;
  if (difference > 0) return `You beat ${comparison.name} by ${num(difference)}`;
  if (difference < 0) return `${comparison.name} beat you by ${num(-difference)}`;
  return `Level with ${comparison.name}`;
}

export function createRace(mode, seed, best) {
  if (!best || best.seed !== seed || !Number.isSafeInteger(best.score) || best.score < 0) return null;
  const game = MODES[mode];
  if (!game || !(best.log instanceof Uint8Array)) return null;

  let sim, view;
  try {
    sim = game.make(best.seed, best.rounds);
    if (!sim || !Number.isSafeInteger(sim.length) || sim.length < 1 || typeof sim.step !== 'function') return null;
    if (best.log.byteLength !== sim.length * BYTES) return null;
    view = new DataView(best.log.buffer, best.log.byteOffset, best.log.byteLength);
  } catch (error) {
    console.error('Race turned off after replay setup failed.', error);
    return null;
  }

  let active = true, tick = 0;
  const name = typeof best.name === 'string' && best.name ? best.name : 'today’s best';
  return {
    name,
    finalScore: best.score,
    get active() { return active; },
    get tick() { return tick; },
    get score() { return active ? sim.score : null; },
    get comparison() { return active ? { name, score: best.score } : null; },
    advance() {
      if (!active || sim.over) return active;
      try {
        sim.step(...readTick(view, tick));
        tick++;
        if (sim.over ? tick !== sim.length || sim.score !== best.score : tick >= sim.length) throw new Error(`The replay stopped at tick ${tick} of ${sim.length} with ${sim.score} points, not ${best.score}.`);
      } catch (error) {
        console.error('Race turned off after replay step failed.', error);
        active = false;
      }
      return active;
    },
  };
}