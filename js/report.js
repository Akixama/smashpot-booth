// Turns a finished run into four numbers about your aim.
import { TICK } from './sim.js';

const ENOUGH = 3; // fewer than this and the number would only be luck
const middle = (list) => { const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const ms = (ticks) => Math.round(ticks / TICK * 1000);
const percent = (part, all) => Math.round(part / all * 100);

export const SKILLS = [
  { key: 'track', name: 'Tracking', unit: '%', more: true, about: 'Rake shots that hit' },
  { key: 'swap', name: 'Switching', unit: 'ms', more: false, about: 'From one smash to the next hit' },
  { key: 'flick', name: 'Flicks', unit: 'ms', more: false, about: 'From popping up to smashed' },
  { key: 'plant', name: 'Precision', unit: '%', more: true, about: 'Hits on the plant, not the pot' },
];

export const PRO_SKILLS = [
  { key: 'first', name: 'First', unit: '%', more: true, about: 'Kills you got before the pro' },
  { key: 'ahead', name: 'Ahead by', unit: 'ms', more: true, about: 'How early those were' },
  { key: 'flick', name: 'Flicks', unit: 'ms', more: false, about: 'From popping up to smashed' },
  { key: 'plant', name: 'Precision', unit: '%', more: true, about: 'Hits on the plant, not the pot' },
];

export function proReport(sim) {
  const { track, swap, ...both } = report(sim);
  return { first: percent(sim.kills, sim.kills + sim.taken), ahead: sim.leads.length >= ENOUGH ? ms(middle(sim.leads)) : null, ...both };
}

export function report(sim) {
  const [rake] = sim.stages, hits = sim.stages.reduce((n, s) => n + s.hits, 0), plants = sim.stages.reduce((n, s) => n + s.plants, 0);
  return {
    track: rake.shots >= ENOUGH ? percent(rake.landed, rake.shots) : null,
    swap: sim.switches.length >= ENOUGH ? ms(middle(sim.switches)) : null,
    flick: sim.flicks.length >= ENOUGH ? ms(middle(sim.flicks)) : null,
    plant: hits >= ENOUGH ? percent(plants, hits) : null,
  };
}

// How many of the other runs this one beats at a skill.
export function beats(skill, value, others) {
  const known = others.map((o) => o[skill.key]).filter((v) => v !== null && v !== undefined);
  if (value === null) return null;
  return { better: known.filter((v) => (skill.more ? value > v : value < v)).length, of: known.length };
}
