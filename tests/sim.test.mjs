import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Sim, sin, cos, replay, castWorld, makeMap, packTick, BYTES, RUN_TICKS, STAGE_TICKS, BREAK, SIZE, STAND, EYE, FIRE, TOOLS, POTS } from '../js/sim.js';
import { Demo } from '../js/demo.js';
import { report, beats, SKILLS } from '../js/report.js';

function play(seed, skill, watch = () => {}) {
  const sim = new Sim(seed), demo = new Demo(seed, skill), log = new Uint8Array(RUN_TICKS * BYTES), view = new DataView(log.buffer);
  while (!sim.over) { const input = demo.next(sim); packTick(view, sim.tick, ...input); sim.step(...input); watch(sim); }
  return { sim, log };
}

test('its own sine matches the real one', () => {
  for (let a = 0; a < 65536; a += 7) { const r = a / 65536 * 2 * Math.PI; assert.ok(Math.abs(sin(a) - Math.sin(r)) < 1e-8 && Math.abs(cos(a) - Math.cos(r)) < 1e-8, String(a)); }
});

test('the game avoids everything browsers disagree on', async () => {
  const code = (await readFile(new URL('../js/sim.js', import.meta.url), 'utf8')).replace(/\/\/.*/g, '');
  assert.doesNotMatch(code, /Math\.(sin|cos|tan|atan2?|hypot|pow|exp|log|random)|\*\*|Date|performance/);
});

test('a recorded run plays back to the same score, streak and aim report', () => {
  for (const seed of [1, 7, 20261229]) {
    const { sim, log } = play(seed, 0.7), again = replay(seed, log);
    assert.ok(sim.score > 0); assert.equal(again.score, sim.score); assert.equal(again.bestStreak, sim.bestStreak); assert.deepEqual(report(again), report(sim));
  }
});

test('every run lasts exactly 90 seconds, even if you do nothing', () => {
  const sim = new Sim(3); while (!sim.over) sim.step(0, 0, 0);
  assert.equal(sim.tick, 90 * 60); assert.equal(sim.score, 0); assert.deepEqual(report(sim), { track: null, swap: null, flick: null, plant: null });
});

test('five years of days all have a courtyard with plenty of pots in view', () => {
  for (let day = 0; day < 1826; day++) {
    const d = new Date(2026, 11, 29 + day), seed = Math.imul(d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(), 2654435761) >>> 0, sim = new Sim(seed);
    for (const places of sim.places) assert.ok(places.length >= 60, String(d));
  }
});

test('pots only appear where you can see them, and never leave the courtyard', () => {
  for (const seed of [2, 5, 11]) play(seed, 0.4, (sim) => {
    for (const e of sim.events) if (e.t === 'spawn') assert.ok(sim.clear(STAND.x, STAND.y + EYE, STAND.z, e.x, e.y + 0.7, e.z));
    for (const p of sim.pots) assert.ok(p.x > 1 && p.z > 1 && p.x < SIZE - 1 && p.z < SIZE - 1 && p.y >= sim.floorUnder(p.x, p.z, 0.24) - 1e-9);
  });
});

test('nothing carries over from one test to the next', () => {
  const sim = new Sim(4); while (sim.tick <= STAGE_TICKS) sim.step(0, 0, 0);
  assert.equal(sim.stage, 1); assert.equal(sim.pots.length, 0); assert.equal(sim.spines.length, 0);
  while (sim.stageTick < BREAK) { sim.step(FIRE, 0, 0); assert.equal(sim.stages[1].shots, 0, 'no shots while the tools change'); }
});

test('a pot that reaches you ends the streak but not the run', () => {
  const sim = new Sim(6); let hit = false;
  while (!sim.over) { sim.streak = 8; sim.streakLeft = 100; sim.step(0, 0, 0); if (sim.events.some((e) => e.t === 'struck')) { hit = true; assert.equal(sim.streak, 0); } }
  assert.ok(hit); assert.equal(sim.tick, RUN_TICKS);
});

test('hitting the plant does double damage and pays half as much again', () => {
  const sim = new Sim(1), pot = sim.add('urn', { x: 22, y: 0, z: 25 }), before = pot.hp;
  sim.tick = BREAK; sim.hurt(pot, 14, false, 0, 0, 0); assert.equal(pot.hp, before - 14);
  const a = sim.add('sprout', { x: 22, y: 0, z: 25 }), b = sim.add('sprout', { x: 22, y: 0, z: 25 });
  sim.hurt(a, 999, false, 0, 0, 0); const plain = sim.score; sim.hurt(b, 999, true, 0, 0, 0); assert.equal(sim.score - plain, plain * 1.5); assert.equal(plain, POTS.sprout.points);
});

test('the tools shoot faster than people can move, so the report times the person', () => {
  assert.ok(TOOLS[1].gap / 60 < 0.3); assert.ok(TOOLS[2].gap / 60 < 0.25);
  const slow = [], fast = []; for (const seed of [1, 2, 3, 4]) { slow.push(report(play(seed, 0.4).sim)); fast.push(report(play(seed, 1.5).sim)); }
  for (const k of ['swap', 'flick']) assert.ok(Math.min(...slow.map((r) => r[k])) > Math.max(...fast.map((r) => r[k])), k);
});

test('better players score more', () => { for (const seed of [1, 2, 3]) assert.ok(play(seed, 0.3).sim.score < play(seed, 1).sim.score); });

test('comparing a run with the others respects which way is better', () => {
  const others = [{ track: 50, flick: 400 }, { track: 70, flick: 600 }, { track: null, flick: null }], [track, , flick] = SKILLS;
  assert.deepEqual(beats(track, 60, others), { better: 1, of: 2 }); assert.deepEqual(beats(flick, 300, others), { better: 2, of: 2 }); assert.equal(beats(flick, null, others), null);
});

test('shots stop at walls', () => { assert.ok(castWorld(makeMap(1), 22, 1.5, 22, 1, 0, 0, 90) < 22); });
