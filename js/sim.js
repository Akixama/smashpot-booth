// The whole game, with no drawing in it. The same inputs always give the same run, on any
// computer, which is how the best run of the day can be played back on the idle screen.
// That is why nothing here uses Math.sin, Math.random or the clock: browsers disagree on those.

export const TICK = 60; // steps a second
export const STAGE_TICKS = 30 * TICK;
export const STAGES = 3;
export const RUN_TICKS = STAGE_TICKS * STAGES;
export const BREAK = 80; // ticks to swap tools at the start of a stage
export const SIZE = 44;
export const EYE = 1.5;
export const FIRE = 1;
export const MAX_PITCH = 16000;
export const STREAK_TICKS = 180;
const DT = 1 / TICK, GRAVITY = 24;

// One tool per stage. Each one trains a different skill. The gaps between shots are shorter than
// a person can switch or flick, so the aim report times the player and not the tool.
export const TOOLS = [
  { name: 'Rake', skill: 'Tracking', tip: 'Hold to fire. Stay on them.', gap: 6, damage: 14, spread: 0.009, pellets: 1, range: 70 },
  { name: 'Spade', skill: 'Switching', tip: 'Close groups. Smash one, move to the next.', gap: 16, damage: 9, spread: 0.05, pellets: 9, range: 34 },
  { name: 'Stake', skill: 'Flicks', tip: 'They pop up and duck. One shot each.', gap: 12, damage: 130, spread: 0, pellets: 1, range: 90 },
];

// w and h are the pot, cw and ch the plant growing out of it. The plant takes double damage.
export const POTS = {
  sprout: { hp: 30, points: 100, speed: 4, w: 0.36, h: 0.75, cw: 0.26, ch: 0.5 },
  cactus: { hp: 45, points: 150, speed: 3.2, w: 0.4, h: 0.8, cw: 0.24, ch: 0.9 },
  urn: { hp: 260, points: 500, speed: 2.4, w: 0.72, h: 1.7, cw: 0.5, ch: 0.6 },
  gold: { hp: 45, points: 600, speed: 6, w: 0.32, h: 0.62, cw: 0.22, ch: 0.4 },
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Angles are whole numbers: 65536 to a full turn.
const HALF_PI = 1.5707963267948966;
function quarter(x) {
  const s = x * x;
  return x * (1 - s / 6 * (1 - s / 20 * (1 - s / 42 * (1 - s / 72 * (1 - s / 110 * (1 - s / 156))))));
}
export function sin(a) {
  a = ((a % 65536) + 65536) % 65536;
  const q = Math.floor(a / 16384), f = (a - q * 16384) / 16384 * HALF_PI;
  if (q === 0) return quarter(f);
  if (q === 1) return quarter(HALF_PI - f);
  if (q === 2) return -quarter(f);
  return -quarter(HALF_PI - f);
}
export const cos = (a) => sin(a + 16384);

export const MAT = { FLOOR: 0, PLASTER: 1, GLAZE: 2, PLANTER: 3, BRICK: 4 };

// How near, how far and how wide pots appear in each stage.
const REACH = [{ near: 14, far: 34, wide: 0.85 }, { near: 15, far: 26, wide: 1.05 }, { near: 9, far: 26, wide: 0.95 }];

// You stand on a terrace at the near end of the courtyard and look down it.
export const STAND = { x: 22, y: 2, z: 36.2 };

export function makeMap(seed) {
  const r = rng(seed ^ 0x51ab1e), h = new Int8Array(SIZE * SIZE), m = new Uint8Array(SIZE * SIZE);
  const between = (a, b) => a + Math.floor(r() * (b - a + 1));
  const put = (x, z, v, mat) => {
    if (x < 2 || z < 2 || x > SIZE - 3 || z > 31) return;
    const i = z * SIZE + x;
    if (v >= h[i]) { h[i] = v; m[i] = mat; }
  };
  const block = (x0, z0, w, d, v, mat) => { for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) put(x0 + x, z0 + z, typeof v === 'function' ? v(x, z) : v, mat); };
  for (let n = 0; n < 4; n++) { // raised terraces with a step all the way round
    const w = between(5, 8), d = between(4, 6), top = between(1, 2);
    block(between(3, SIZE - 12), between(4, 20), w, d, (x, z) => Math.min(top, Math.min(x, z, w - 1 - x, d - 1 - z) + 1), MAT.GLAZE);
  }
  for (let n = 0; n < 9; n++) block(between(3, SIZE - 8), between(6, 29), between(1, 4), between(1, 2), 1, MAT.PLANTER); // planters they hop over
  for (const side of [0, 1]) { // taller things stay at the sides, so the middle is always in view
    for (let n = 0; n < 2; n++) block(side ? between(33, 39) : between(3, 9), between(6, 28), 2, 2, 5, MAT.BRICK);
    for (let n = 0; n < 2; n++) block(side ? between(32, 38) : between(3, 9), between(4, 24), between(2, 4), 1, between(2, 3), MAT.PLASTER);
  }
  for (let x = 13; x < 31; x++) for (let z = 34; z < SIZE - 1; z++) { h[z * SIZE + x] = z === 34 || x === 13 || x === 30 ? 1 : STAND.y; m[z * SIZE + x] = MAT.GLAZE; }
  for (let i = 0; i < SIZE; i++) for (const c of [i, i * SIZE, i * SIZE + SIZE - 1, (SIZE - 1) * SIZE + i]) { h[c] = 6; m[c] = MAT.PLASTER; }
  return { h, m, seed };
}

export const heightAt = (map, cx, cz) => (cx < 0 || cz < 0 || cx >= SIZE || cz >= SIZE ? 9 : map.h[cz * SIZE + cx]);

// First block the ray touches. Returns distance, or max if it touches nothing.
export function castWorld(map, ox, oy, oz, dx, dy, dz, max) {
  let cx = Math.floor(ox), cz = Math.floor(oz), t = 0;
  const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
  const ix = dx !== 0 ? Math.abs(1 / dx) : 1e30, iz = dz !== 0 ? Math.abs(1 / dz) : 1e30;
  let tx = dx !== 0 ? (dx > 0 ? cx + 1 - ox : ox - cx) * ix : 1e30;
  let tz = dz !== 0 ? (dz > 0 ? cz + 1 - oz : oz - cz) * iz : 1e30;
  while (t < max) {
    if (cx < 0 || cz < 0 || cx >= SIZE || cz >= SIZE) return max;
    const h = map.h[cz * SIZE + cx], out = Math.min(tx, tz, max), y0 = oy + dy * t;
    if (y0 < h) return t;
    if (dy < 0) { const top = (h - oy) / dy; if (top <= out) return top; }
    if (tx < tz) { t = tx; tx += ix; cx += sx; } else { t = tz; tz += iz; cz += sz; }
  }
  return max;
}

function rayBox(ox, oy, oz, dx, dy, dz, x, z, w, y0, y1) {
  let near = 0, far = 1e30;
  const slab = (o, d, lo, hi) => {
    if (d === 0) { if (o < lo || o > hi) far = -1; return; }
    let p = (lo - o) / d, q = (hi - o) / d;
    if (p > q) [p, q] = [q, p];
    if (p > near) near = p;
    if (q < far) far = q;
  };
  slab(ox, dx, x - w, x + w); slab(oy, dy, y0, y1); slab(oz, dz, z - w, z + w);
  return near <= far ? near : -1;
}

const DIRS = [[1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 3], [1, -1, 3], [-1, 1, 3], [-1, -1, 3]];
const freshStage = () => ({ shots: 0, landed: 0, hits: 0, plants: 0, kills: 0 });

export class Sim {
  constructor(seed) {
    this.seed = seed; this.findMap();
    this.spawnRnd = rng(seed ^ 0x9e3779b9); this.shotRnd = rng(seed ^ 0x2545f491);
    this.tick = 0; this.length = RUN_TICKS; this.over = false; this.events = [];
    this.score = 0; this.kills = 0; this.streak = 0; this.streakLeft = 0; this.bestStreak = 0; this.bonus = 0;
    this.yaw = 0; this.pitch = 0; this.wait = 0;
    this.pots = []; this.spines = []; this.queue = []; this.wave = 0; this.waveTick = 0; this.spawnWait = 0; this.nextId = 1;
    this.lastPeek = 0; this.lastKill = 0; this.switchFrom = null;
    // What the aim report is worked out from.
    this.stages = Array.from({ length: STAGES }, freshStage); this.switches = []; this.flicks = []; this.missedPeeks = 0;
    this.findPaths();
  }

  // Some courtyards hide too much from where you stand, so those are skipped.
  findMap() {
    for (let i = 0; i < 50; i++) {
      this.map = makeMap(this.seed + i); this.places = REACH.map((r) => this.placesInView(r));
      if (this.places.every((p) => p.length >= 60)) return;
    }
    throw new Error(`No good courtyard for seed ${this.seed}`);
  }

  placesInView({ near, far, wide }) {
    const list = [];
    for (let z = 3.5; z < 33; z++) for (let x = 2.5; x < SIZE - 2; x++) {
      const dx = x - STAND.x, dz = STAND.z - z, side = dx / dz, away = dx * dx + dz * dz, y = heightAt(this.map, Math.floor(x), Math.floor(z));
      if (y > 2 || side > wide || side < -wide || away < near * near || away > far * far) continue;
      if (this.clear(STAND.x, STAND.y + EYE, STAND.z, x, y + 0.7, z)) list.push({ x, y, z, side });
    }
    return list;
  }

  get stage() { return Math.min(STAGES - 1, Math.floor(this.tick / STAGE_TICKS)); }
  get stageTick() { return this.tick - this.stage * STAGE_TICKS; }
  get tool() { return TOOLS[this.stage]; }
  get part() { return this.stage; }
  get parts() { return TOOLS.map((t, i) => ({ name: t.skill, tip: t.tip, from: i * STAGE_TICKS, ticks: STAGE_TICKS })); }
  get mult() { return Math.min(4, 1 + Math.floor(this.streak / 6) * 0.5); }

  step(keys, yaw, pitch) {
    this.events.length = 0;
    if (this.over) return;
    this.yaw = yaw; this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch));
    if (this.stageTick === 0) this.startStage();
    if (this.stageTick >= BREAK) {
      this.shoot(keys);
      this.direct();
    }
    for (const p of this.pots) this.movePot(p);
    this.moveSpines();
    this.pots = this.pots.filter((p) => p.hp > 0 && !p.gone);
    if (this.streakLeft > 0 && --this.streakLeft === 0) this.streak = 0;
    if (++this.tick >= this.length) this.finish();
  }

  // Decides what comes up next.
  direct() { if (this.stage === 2) this.runPeeks(); else this.runWaves(); }

  startStage() {
    for (const p of this.pots) this.events.push({ t: 'left', type: p.type, x: p.x, y: p.y, z: p.z });
    this.pots = []; this.spines = []; this.queue = []; this.wave = 0; this.waveTick = 0; this.spawnWait = 0; this.wait = 0; this.switchFrom = null;
    this.events.push({ t: 'stage', n: this.part });
  }

  finish() {
    this.over = true;
    const shots = this.stages.reduce((n, s) => n + s.shots, 0), landed = this.stages.reduce((n, s) => n + s.landed, 0);
    this.bonus = shots ? Math.floor(this.kills * 60 * landed / shots) : 0;
    this.score += this.bonus;
    this.events.push({ t: 'over' });
  }

  shoot(keys) {
    if (this.wait > 0) this.wait--;
    if (!(keys & FIRE) || this.wait > 0) return;
    const w = this.tool, s = this.stages[this.stage]; this.wait = w.gap;
    const ox = STAND.x, oy = STAND.y + EYE, oz = STAND.z;
    const sy = sin(this.yaw), cy = cos(this.yaw), sp = sin(this.pitch), cp = cos(this.pitch);
    const ends = []; let hits = 0, plants = 0;
    for (let i = 0; i < w.pellets; i++) {
      const a = (this.shotRnd() - this.shotRnd()) * w.spread, b = (this.shotRnd() - this.shotRnd()) * w.spread;
      let dx = -sy * cp + cy * a + sy * sp * b, dy = sp + cp * b, dz = -cy * cp - sy * a + cy * sp * b;
      const n = Math.sqrt(dx * dx + dy * dy + dz * dz); dx /= n; dy /= n; dz /= n;
      const wall = castWorld(this.map, ox, oy, oz, dx, dy, dz, w.range), hit = this.firstPot(ox, oy, oz, dx, dy, dz, wall);
      if (hit) {
        hits++; if (hit.plant) plants++;
        this.hurt(hit.pot, w.damage * (hit.plant ? 2 : 1), hit.plant, ox + dx * hit.at, oy + dy * hit.at, oz + dz * hit.at);
      }
      const end = hit ? hit.at : wall;
      ends.push([ox + dx * end, oy + dy * end, oz + dz * end, !!hit, !hit && wall < w.range]);
    }
    s.shots++; if (hits) s.landed++; s.hits += hits; s.plants += plants;
    this.events.push({ t: 'shot', tool: this.stage, ends, hits, plants });
  }

  firstPot(ox, oy, oz, dx, dy, dz, wall) {
    let best = null;
    for (const p of this.pots) {
      if (p.hp <= 0) continue;
      const P = POTS[p.type];
      const body = rayBox(ox, oy, oz, dx, dy, dz, p.x, p.z, P.w, p.y, p.y + P.h);
      const top = rayBox(ox, oy, oz, dx, dy, dz, p.x, p.z, P.cw, p.y + P.h, p.y + P.h + P.ch);
      const plant = top >= 0 && (body < 0 || top < body), at = plant ? top : body;
      if (at >= 0 && at < wall && (!best || at < best.at)) best = { pot: p, at, plant };
    }
    return best;
  }

  hurt(p, damage, plant, x, y, z) {
    if (p.hp <= 0) return;
    if (this.switchFrom !== null && this.stage === 1) { this.switches.push(this.tick - this.switchFrom); this.switchFrom = null; }
    p.hp -= damage;
    this.events.push({ t: 'hit', id: p.id, type: p.type, plant, x, y, z, dead: p.hp <= 0 });
    if (p.hp > 0) return;
    this.kills++; this.stages[this.stage].kills++; this.streak++; this.streakLeft = STREAK_TICKS;
    if (this.streak > this.bestStreak) this.bestStreak = this.streak;
    const points = Math.floor(POTS[p.type].points * (plant ? 1.5 : 1) * this.mult);
    this.score += points;
    if (p.peek) this.flicks.push(this.tick - Math.max(p.upAt, this.lastKill));
    this.lastKill = this.tick;
    // Only time the switch when there is somebody to switch to.
    this.switchFrom = this.pots.some((o) => o.hp > 0 && o.wake === 0 && this.sees(o)) ? this.tick : null;
    this.events.push({ t: 'kill', id: p.id, type: p.type, points, plant, x: p.x, y: p.y, z: p.z });
  }

  // Something got to you. It costs the streak, never the run, so everyone plays the full 90 seconds.
  struck(from, big) {
    this.events.push({ t: 'struck', x: from.x, z: from.z, big, lost: this.streak });
    this.streak = 0; this.streakLeft = 0;
  }

  // Stages 1 and 2: groups come out of the courtyard. Clear one and the next comes sooner.
  runWaves() {
    this.waveTick++;
    if (this.queue.length === 0 && (this.wave === 0 || this.pots.length <= 1 || this.waveTick > 10 * TICK)) {
      const n = ++this.wave, second = this.stage === 1; this.waveTick = 0;
      const sprouts = Math.min(second ? 9 : 10, 3 + n), cacti = Math.min(4, second ? n : n - 2);
      for (let i = 0; i < sprouts; i++) { this.queue.push('sprout'); if (i < cacti) this.queue.push('cactus'); }
      if (n % 3 === 0) this.queue.push('urn');
      if (n % 2 === 0) this.queue.push('gold');
      this.events.push({ t: 'wave', n });
    }
    if (this.spawnWait > 0) { this.spawnWait--; return; }
    if (this.queue.length && this.pots.length < 18) { this.spawnWait = 8; const at = this.spot(0); this.add(this.queue.shift(), at); }
  }

  // Stage 3: pots pop up, wait a moment and duck. One at a time at first, then two, then three.
  runPeeks() {
    const third = Math.floor((this.stageTick - BREAK) / ((STAGE_TICKS - BREAK) / 3)), most = Math.min(3, third + 1);
    if (this.spawnWait > 0) { this.spawnWait--; return; }
    if (this.pots.length >= most) return;
    const r = this.spawnRnd(), type = r < 0.14 ? 'gold' : r < 0.4 ? 'cactus' : 'sprout';
    const p = this.add(type, this.spot(0.3)); p.peek = true; p.wake = 8; p.left = 125 - third * 15; p.upAt = this.tick + 8;
    this.spawnWait = 14;
  }

  // Picks a place in view, at least `apart` to the side of the last one. Uses the seed only, so
  // everyone playing that day meets the same pots in the same places.
  spot(apart) {
    const all = this.places[this.stage], far = all.filter((p) => Math.abs(p.side - this.lastPeek) >= apart), list = far.length ? far : all;
    const p = list[Math.floor(this.spawnRnd() * list.length)]; this.lastPeek = p.side;
    return p;
  }

  add(type, { x, y, z }) {
    const p = { id: this.nextId++, type, x, y, z, vx: 0, vy: 0, vz: 0, fx: 0, fz: 1, hp: POTS[type].hp, wake: 30, wait: 40, wind: 0, ground: true, sees: false, age: 0, peek: false };
    this.pots.push(p);
    this.events.push({ t: 'spawn', id: p.id, type, x, y, z });
    return p;
  }

  // Cheapest way to you from every cell. You never move, so once is enough.
  findPaths() {
    const h = this.map.h, goal = Math.floor(STAND.z) * SIZE + Math.floor(STAND.x), buckets = [[goal]];
    this.next = new Int32Array(SIZE * SIZE).fill(-1); this.cost = new Int32Array(SIZE * SIZE).fill(1 << 28);
    this.cost[goal] = 0; this.next[goal] = goal;
    for (let d = 0; d < buckets.length; d++) for (const c of buckets[d] ?? []) {
      if (this.cost[c] !== d) continue;
      const cx = c % SIZE, cz = (c - cx) / SIZE;
      for (const [ax, az, base] of DIRS) {
        const nx = cx + ax, nz = cz + az, n = nz * SIZE + nx;
        if (nx < 1 || nz < 1 || nx > SIZE - 2 || nz > SIZE - 2) continue;
        if (base === 3 && Math.max(h[cz * SIZE + nx], h[nz * SIZE + cx]) > Math.min(h[c], h[n])) continue;
        const up = h[c] - h[n], v = d + base + (up > 1 ? up * 6 : up === 1 ? 1 : 0);
        if (v < this.cost[n]) { this.cost[n] = v; this.next[n] = c; (buckets[v] ||= []).push(n); }
      }
    }
  }

  movePot(p) {
    if (p.hp <= 0) return;
    p.age++;
    if (p.wake > 0) { p.wake--; return; }
    if (p.peek) { if (--p.left <= 0) { p.gone = true; this.missedPeeks++; this.events.push({ t: 'ducked', x: p.x, y: p.y, z: p.z }); } return; }
    if (p.wait > 0) p.wait--;
    const P = POTS[p.type], dx = STAND.x - p.x, dz = STAND.z - p.z, dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
    if (p.type !== 'gold' && dist < (p.type === 'urn' ? 2.4 : 1.7)) {
      p.gone = true; this.struck(p, p.type === 'urn'); this.events.push({ t: 'burst', type: p.type, x: p.x, y: p.y, z: p.z }); return;
    }
    let [mx, mz] = p.type === 'gold' ? this.runAway(p) : this.towards(p, dx, dz, dist), speed = P.speed * (this.stage === 1 ? 0.7 : 1); // the second test starts closer, so it gives you longer
    if (p.gone) return;
    if (p.type === 'cactus' && this.aimSpine(p, dx, dz, dist)) speed = 0;
    const l = Math.sqrt(mx * mx + mz * mz);
    if (l > 0.01) { mx /= l; mz /= l; } else { mx = 0; mz = 0; }
    if (p.type === 'sprout' && dist > 5) { // weave from side to side, so there is something to track
      const sway = sin(p.age * 560 + p.id * 9973) * 0.85, ox = mx; mx -= mz * sway; mz += ox * sway;
    }
    for (const o of this.pots) { // keep out of each other's way
      if (o === p || o.hp <= 0) continue;
      const ex = p.x - o.x, ez = p.z - o.z, r = P.w + POTS[o.type].w, d2 = ex * ex + ez * ez;
      if (d2 > 0.0001 && d2 < r * r) { const d = Math.sqrt(d2); mx += ex / d * (1 - d / r) * 1.6; mz += ez / d * (1 - d / r) * 1.6; }
    }
    p.vx += (mx * speed - p.vx) * 0.18; p.vz += (mz * speed - p.vz) * 0.18;
    const still = speed === 0 || dist < 5, lx = still ? dx : p.vx, lz = still ? dz : p.vz, ll = Math.sqrt(lx * lx + lz * lz);
    if (ll > 0.1) { p.fx = lx / ll; p.fz = lz / ll; }
    this.slide(p, 'x'); this.slide(p, 'z');
    p.vy -= GRAVITY * DT; p.y += p.vy * DT;
    const floor = this.floorUnder(p.x, p.z, 0.24);
    if (p.y <= floor) { p.y = floor; p.vy = 0; p.ground = true; }
  }

  // Moves along one direction, or hops if there is a block in the way.
  slide(p, axis) {
    const nx = axis === 'x' ? p.x + p.vx * DT : p.x, nz = axis === 'z' ? p.z + p.vz * DT : p.z, h = this.floorUnder(nx, nz, 0.24);
    if (h <= p.y + 0.001) { p.x = nx; p.z = nz; return; }
    if (h <= 5 && p.ground) { p.vy = Math.sqrt(2 * GRAVITY * (h - p.y + 0.35)); p.ground = false; }
  }

  floorUnder(x, z, r) {
    const m = this.map, x0 = Math.floor(x - r), x1 = Math.floor(x + r), z0 = Math.floor(z - r), z1 = Math.floor(z + r);
    return Math.max(heightAt(m, x0, z0), heightAt(m, x1, z0), heightAt(m, x0, z1), heightAt(m, x1, z1));
  }

  towards(p, dx, dz, dist) {
    const c = Math.floor(p.z) * SIZE + Math.floor(p.x), n = this.next[c];
    if (n < 0 || n === c || dist < 3) return [dx, dz];
    const nx = n % SIZE;
    return [nx + 0.5 - p.x, (n - nx) / SIZE + 0.5 - p.z];
  }

  // The gold one crosses the courtyard and leaves.
  runAway(p) {
    if (p.dir === undefined) p.dir = p.x < STAND.x ? 1 : -1;
    if (p.age > 7 * TICK || (p.dir > 0 ? p.x > SIZE - 4 : p.x < 4)) { p.gone = true; this.events.push({ t: 'fled', x: p.x, y: p.y, z: p.z }); return [0, 0]; }
    return [p.dir, sin(p.age * 420) * 0.7];
  }

  // A cactus stops, shakes for half a second, then spits. Smash it before it does.
  aimSpine(p, dx, dz, dist) {
    if ((this.tick + p.id) % 10 === 0) p.sees = dist < 19 && this.sees(p);
    if (p.wind > 0) {
      if (--p.wind === 0) {
        const dy = STAND.y + 1 - (p.y + 1.2), l = Math.sqrt(dist * dist + dy * dy); p.wait = 150;
        this.spines.push({ id: this.nextId++, x: p.x, y: p.y + 1.2, z: p.z, vx: dx / l * 13, vy: dy / l * 13, vz: dz / l * 13, left: 150 });
        this.events.push({ t: 'spit', x: p.x, y: p.y + 1.2, z: p.z });
      }
      return true;
    }
    if (!p.sees || dist < 4) return false;
    if (p.wait === 0) { p.wind = 40; this.events.push({ t: 'aim', id: p.id }); }
    return true;
  }

  moveSpines() {
    for (const s of this.spines) {
      s.x += s.vx * DT; s.y += s.vy * DT; s.z += s.vz * DT; s.left--;
      if (s.y < heightAt(this.map, Math.floor(s.x), Math.floor(s.z))) { s.left = 0; this.events.push({ t: 'thud', x: s.x, y: s.y, z: s.z }); continue; }
      const dx = s.x - STAND.x, dz = s.z - STAND.z;
      if (dx * dx + dz * dz < 0.3) { s.left = 0; this.struck(s, false); }
    }
    this.spines = this.spines.filter((s) => s.left > 0);
  }

  sees(p) { return this.clear(STAND.x, STAND.y + EYE, STAND.z, p.x, p.y + POTS[p.type].h, p.z); }
  clear(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.sqrt(dx * dx + dy * dy + dz * dz);
    return l < 0.01 || castWorld(this.map, ax, ay, az, dx / l, dy / l, dz / l, l) >= l;
  }
}

// Recorded inputs: 5 bytes a tick (fire, yaw, pitch).
export const BYTES = 5;
export function packTick(view, i, keys, yaw, pitch) {
  view.setUint8(i * BYTES, keys); view.setUint16(i * BYTES + 1, yaw & 65535, true); view.setInt16(i * BYTES + 3, pitch, true);
}
export function readTick(view, i) {
  return [view.getUint8(i * BYTES), view.getUint16(i * BYTES + 1, true), view.getInt16(i * BYTES + 3, true)];
}
export function replay(seed, bytes, sim = new Sim(seed)) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < Math.floor(bytes.byteLength / BYTES) && !sim.over; i++) sim.step(...readTick(view, i));
  return sim;
}
