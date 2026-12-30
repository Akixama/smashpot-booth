// The two games. They share the courtyard, the mouse and the second screen, but each has its own board.
import { Sim } from './sim.js';
import { Pros, choose } from './pros.js';
import { SKILLS, PRO_SKILLS, report, proReport } from './report.js';

export const MODES = {
  pros: { name: 'Beat the pros', skills: PRO_SKILLS, report: proReport, make: (seed, rounds) => new Pros(seed, rounds), rounds: choose },
  aim: { name: 'Aim trainer', skills: SKILLS, report, make: (seed) => new Sim(seed), rounds: () => undefined },
};
