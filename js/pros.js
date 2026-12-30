// Beat the pros: rounds a professional team really won, played again as pots. Each pot stands for one kill.
// It comes up shortly before the pro got that kill. Smash it first and the kill is yours, or the pro takes it.
// Like sim.js, nothing here may use anything browsers disagree on.
import { Sim, rng, STAND, SIZE, BREAK, TICK, RUN_TICKS } from './sim.js';

export const ROUNDS = 7;
export const LEAD = [90, 82, 74, 66, 58, 50, 46]; // ticks from a pot coming up to the pro's shot, shorter every round
export const QUIET = 2 * TICK; // longer waits between two kills are cut to this
const TAIL = 45;

const ticks = (ms) => Math.floor(ms * TICK / 1000);
const pace = (round) => round.kills[round.kills.length - 1].at / (round.kills.length - 1);

// Seven rounds for the day out of the quicker half, slowest first. The same seed and pool always give the same ones.
export function choose(seed, pool) {
  const quick = [...pool].sort((a, b) => pace(a) - pace(b)).slice(0, Math.max(ROUNDS, Math.ceil(pool.length / 2))), r = rng(seed ^ 0x6b43a9), out = [];
  while (out.length < ROUNDS && quick.length) out.push(quick.splice(Math.floor(r() * quick.length), 1)[0]);
  return out.sort((a, b) => pace(b) - pace(a));
}

export class Pros extends Sim {
  constructor(seed, rounds) {
    super(seed);
    this.source = rounds; this.at = 0; this.taken = 0; this.leads = []; this.length = 0;
    this.rounds = rounds.map((round, n) => {
      const from = this.length, used = []; let due = BREAK + LEAD[n];
      const kills = round.kills.map((k, i) => {
        if (i) due += Math.min(QUIET, ticks(k.at - round.kills[i - 1].at));
        const spot = this.place(k, used); used.push(spot);
        return { by: k.by, spot, up: due - LEAD[n], due: from + due };
      });
      this.length += due + TAIL;
      return { from, kills, next: 0, team: round.team, title: round.title ?? `${round.team} v ${round.versus}, ${round.map}` };
    });
    if (this.length > RUN_TICKS) throw new Error(`These rounds take ${this.length} ticks, and a recording holds ${RUN_TICKS}`);
  }

  get stage() { return 2; } // always the stake: one shot, one pot
  get stageTick() { return this.tick - this.rounds[this.at].from; }
  get part() { return this.at; }
  get parts() { return this.rounds.map((r, i) => ({ name: `Round ${i + 1}`, tip: i ? r.title : `Beat ${r.team} to every pot`, from: r.from, ticks: (this.rounds[i + 1]?.from ?? this.length) - r.from })); }

  // The nearest place in view to where the kill was, with the round scaled to fit the courtyard.
  place({ side, away }, used) {
    const deep = 11 + away * 14, wantZ = STAND.z - deep, wantX = Math.max(3, Math.min(SIZE - 3, STAND.x + side * 0.8 * deep));
    let best = null, least = 1e30;
    for (const p of this.places[2]) {
      const dx = p.x - wantX, dz = p.z - wantZ; let d = dx * dx + dz * dz;
      for (const u of used) { const ux = p.x - u.x, uz = p.z - u.z; if (ux * ux + uz * uz < 4) d += 1000; } // not on top of each other
      if (d < least) { least = d; best = p; }
    }
    return best;
  }

  step(keys, yaw, pitch) {
    if (this.at + 1 < this.rounds.length && this.tick === this.rounds[this.at + 1].from) this.at++;
    super.step(keys, yaw, pitch);
  }

  direct() {
    const r = this.rounds[this.at];
    while (r.next < r.kills.length && r.kills[r.next].up <= this.stageTick) {
      const k = r.kills[r.next++], p = this.add(r.next === r.kills.length ? 'cactus' : 'sprout', k.spot);
      p.peek = true; p.wake = 8; p.upAt = this.tick + 8; p.due = k.due; p.lead = LEAD[this.at]; p.by = k.by;
    }
  }

  movePot(p) {
    if (p.hp <= 0) return;
    p.age++; if (p.wake > 0) p.wake--;
    if (this.tick < p.due) return;
    p.gone = true; this.taken++; this.streak = 0; this.streakLeft = 0;
    this.events.push({ t: 'taken', id: p.id, type: p.type, x: p.x, y: p.y, z: p.z, by: p.by });
  }

  // On top of the usual points: up to 100 more for how far ahead of the pro you were.
  hurt(p, ...hit) {
    const alive = p.hp > 0; super.hurt(p, ...hit);
    if (!alive || p.hp > 0) return;
    const ahead = p.due - this.tick, extra = Math.floor(100 * ahead / LEAD[0]);
    this.leads.push(ahead); this.score += extra; this.events[this.events.length - 1].points += extra;
  }
}
