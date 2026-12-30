// The rounds for "Beat the pros". Cloud9's match data may not be shared, so the real ones are only on a computer where
// tools/rounds.mjs has been run. Everywhere else the game uses rounds made up here, and says so.
import { rng } from './sim.js';

export function madeUp() {
  const r = rng(2027), rounds = [];
  for (let n = 0; n < 24; n++) {
    let at = 0; const kills = [];
    for (let i = 0; i < 4 + n % 2; i++) { if (i) at += r() < 0.3 ? 300 + Math.floor(r() * 500) : 900 + Math.floor(r() * 2600); kills.push({ at, by: `Pro ${1 + Math.floor(r() * 5)}`, side: Math.round((r() * 2 - 1) * 1000) / 1000, away: Math.round(r() * 1000) / 1000 }); }
    rounds.push({ team: 'the pros', title: 'A made-up round', kills });
  }
  return rounds;
}

export async function loadRounds() {
  const answer = await fetch('rounds.json'), real = answer.ok ? (await answer.json())?.rounds : null;
  return real ? { real: true, rounds: real } : { real: false, rounds: madeUp() };
}
