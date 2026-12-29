// Plays the game by itself: on the idle screen before anyone has set a score, and in the tests.
import { FIRE, POTS, STAND, EYE, MAX_PITCH, rng } from './sim.js';

const TURN = 65536 / (2 * Math.PI);
const wrap = (d) => ((d + 98304) % 65536 + 65536) % 65536 - 32768;

export class Demo {
  // skill 1 is a decent player. Higher is steadier.
  constructor(seed, skill = 1) { this.r = rng(seed ^ 77); this.skill = skill; this.yaw = 0; this.pitch = 0; this.speedY = 0; this.speedP = 0; this.offY = 0; this.offP = 0; this.target = null; this.wait = 0; }

  next(sim) {
    const { r, skill } = this;
    const seen = sim.pots.filter((p) => p.hp > 0 && p.wake < 20 && sim.sees(p));
    const cost = (p) => Math.hypot(p.x - STAND.x, p.z - STAND.z) + Math.abs(wrap(Math.atan2(-(p.x - STAND.x), -(p.z - STAND.z)) * TURN - this.yaw)) / 900;
    if (!seen.includes(this.target)) { const old = this.target; this.target = seen.sort((a, b) => cost(a) - cost(b))[0] ?? null; if (this.target !== old) this.wait = Math.round((8 + r() * 8) / skill); }
    if (this.wait > 0) this.wait--;
    let keys = 0; const t = this.target;
    if (t && this.wait === 0) {
      const P = POTS[t.type], dx = t.x - STAND.x, dz = t.z - STAND.z, d = Math.hypot(dx, dz);
      this.offY += (r() - 0.5) * 60 / skill - this.offY * 0.06; this.offP += (r() - 0.5) * 40 / skill - this.offP * 0.06;
      const wantY = Math.atan2(-dx, -dz) * TURN + this.offY, wantP = Math.atan2(t.y + (sim.clear(STAND.x, STAND.y + EYE, STAND.z, t.x, t.y + P.h * 0.7, t.z) ? P.h * 0.7 : P.h + 0.05) - STAND.y - EYE, d) * TURN + this.offP;
      this.speedY = this.speedY * 0.5 + wrap(wantY - this.yaw) * 0.12; this.speedP = this.speedP * 0.5 + (wantP - this.pitch) * 0.12;
      this.yaw += this.speedY; this.pitch += this.speedP;
      if (Math.abs(wrap(wantY - this.yaw)) < Math.atan2(P.w * 1.1, d) * TURN) keys = FIRE;
    }
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch));
    return [keys, ((Math.round(this.yaw) % 65536) + 65536) % 65536, Math.round(this.pitch)];
  }
}
