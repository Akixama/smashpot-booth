import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, finalRaceText } from '../js/race.js';
import { MODES } from '../js/modes.js';
import { BYTES, packTick, RUN_TICKS } from '../js/sim.js';
import { Demo } from '../js/demo.js';
import { madeUp } from '../js/rounds.js';
import { choose } from '../js/pros.js';
import { Run } from '../js/run.js';

function record(mode, seed, rounds, skill = 0.7) {
  const sim = MODES[mode].make(seed, rounds), demo = new Demo(seed, skill), log = new Uint8Array(sim.length * BYTES), view = new DataView(log.buffer);
  const checkpoints = new Map();
  while (!sim.over) {
    const input = demo.next(sim);
    packTick(view, sim.tick, ...input); sim.step(...input);
    if ([1, 120, 600].includes(sim.tick)) checkpoints.set(sim.tick, sim.score);
  }
  return { sim, log, checkpoints };
}

const bestOf = (seed, name, sim, log, rounds) => ({ seed, name, score: sim.score, log, rounds });

test('aim replay advances at matching ticks, honors byte offsets and retains its final bonus', () => {
  const seed = 41, { sim, log, checkpoints } = record('aim', seed), padded = new Uint8Array(log.length + 4);
  padded.set(log, 2);
  const race = createRace('aim', seed, bestOf(seed, 'Brisk Oak', sim, padded.subarray(2, 2 + log.length)));

  assert.ok(race);
  for (let tick = 0; tick < 600; tick++) assert.equal(race.advance(), true);
  assert.equal(race.tick, 600);
  assert.equal(race.score, checkpoints.get(600));
  while (race.tick < sim.length) assert.equal(race.advance(), true);
  assert.equal(sim.bonus > 0, true);
  assert.equal(race.score, sim.score);
  assert.equal(race.finalScore, sim.score);
  assert.deepEqual(race.comparison, { name: 'Brisk Oak', score: sim.score });
  race.advance();
  assert.equal(race.tick, sim.length);
  assert.equal(race.score, sim.score);
});

test('pros replay uses the saved rounds and keeps the captured score after playback ends', () => {
  const seed = 2027, rounds = JSON.parse(JSON.stringify(choose(seed, madeUp()))), { sim, log, checkpoints } = record('pros', seed, rounds, 0.45);
  const race = createRace('pros', seed, bestOf(seed, 'Brisk Oak', sim, log, rounds));

  assert.ok(race);
  for (let tick = 0; tick < Math.min(600, sim.length); tick++) assert.equal(race.advance(), true);
  if (checkpoints.has(600)) assert.equal(race.score, checkpoints.get(600));
  while (race.tick < sim.length) assert.equal(race.advance(), true);
  assert.equal(race.score, sim.score);
  assert.equal(race.finalScore, sim.score);
  assert.deepEqual(race.comparison, { name: 'Brisk Oak', score: sim.score });
  assert.notEqual(sim.length, RUN_TICKS);
  assert.equal(createRace('pros', seed, bestOf(seed, 'Brisk Oak', sim, log, [])), null);
});

test('missing, wrong-seed, incomplete and malformed best recordings are ineligible', () => {
  const seed = 17, { sim, log } = record('aim', seed), best = bestOf(seed, 'Brisk Oak', sim, log);
  assert.equal(createRace('aim', seed, null), null);
  assert.equal(createRace('aim', seed + 1, best), null);
  assert.equal(createRace('aim', seed, { ...best, log: log.subarray(0, log.length - BYTES) }), null);
  assert.equal(createRace('aim', seed, { ...best, score: NaN }), null);
  assert.equal(createRace('unknown', seed, best), null);
  assert.equal(createRace('aim', seed, { ...best, log: Array.from(log) }), null);
});

test('final comparison reports wins, losses and ties against the captured score', () => {
  const comparison = { name: 'Brisk Oak', score: 1200 };
  assert.equal(finalRaceText(1500, comparison), 'You beat Brisk Oak by 300');
  assert.equal(finalRaceText(900, comparison), 'Brisk Oak beat you by 300');
  assert.equal(finalRaceText(1200, comparison), 'Level with Brisk Oak');
  assert.equal(finalRaceText(900, null), '');
});

test('a replay setup failure is logged and disables comparison', () => {
  const originalMake = MODES.aim.make, originalError = console.error, failure = new Error('setup failed'), errors = [];
  MODES.aim.make = () => { throw failure; };
  console.error = (...args) => errors.push(args);
  try {
    assert.equal(createRace('aim', 3, { seed: 3, name: 'Brisk Oak', score: 0, log: new Uint8Array(BYTES) }), null);
    assert.deepEqual(errors, [['Race turned off after replay setup failed.', failure]]);
  } finally {
    MODES.aim.make = originalMake;
    console.error = originalError;
  }
});

test('a replay stepping failure is logged, disables comparison and leaves the player run running', () => {
  const original = MODES.aim.make;
  const originalError = console.error, failure = new Error('replay failed'), errors = [];
  MODES.aim.make = () => ({ length: 1, score: 0, over: false, step() { throw failure; } });
  console.error = (...args) => errors.push(args);
  try {
    const race = createRace('aim', 3, { seed: 3, name: 'Brisk Oak', score: 0, log: new Uint8Array(BYTES) });
    assert.ok(race);
    MODES.aim.make = original;
    const player = makeSteppingRun('aim', 3, 0.8, race);
    player.run.step();
    assert.equal(player.run.sim.tick, 1);
    assert.equal(race.advance(), false);
    assert.equal(race.active, false);
    assert.equal(race.score, null);
    assert.equal(race.comparison, null);
    assert.equal(errors.length, 1);
    assert.equal(errors[0][0], 'Race turned off after replay step failed.');
    assert.match(errors[0][1].message, /replay failed/);
  } finally {
    MODES.aim.make = original;
    console.error = originalError;
  }
});

test('a replay that ends on a different score is logged and disables comparison', () => {
  const seed = 17, { sim, log } = record('aim', seed), race = createRace('aim', seed, { ...bestOf(seed, 'Brisk Oak', sim, log), score: sim.score + 1 }), originalError = console.error, errors = [];
  console.error = (...args) => errors.push(args);
  try {
    while (race.tick < sim.length - 1) assert.equal(race.advance(), true);
    assert.equal(race.advance(), false);
    assert.equal(race.comparison, null);
    assert.equal(errors.length, 1);
    assert.match(errors[0][1].message, new RegExp(`with ${sim.score} points, not ${sim.score + 1}`));
  } finally {
    console.error = originalError;
  }
});

function makeSteppingRun(mode, seed, skill, race = null, rounds = MODES[mode].rounds(seed, madeUp())) {
  const sim = MODES[mode].make(seed, rounds), demo = new Demo(seed, skill), log = new Uint8Array(sim.length * BYTES), run = Object.create(Run.prototype);
  Object.assign(run, { sim, race, feed: (s) => demo.next(s), live: false, tap: false, view: new DataView(log.buffer), from: { yaw: 0, pitch: 0 }, prev: new Map(), react() {} });
  return { run, log };
}

test('Run.step produces identical scores, reports and input bytes with and without a race', () => {
  for (const mode of ['aim', 'pros']) {
    const seed = 73, rounds = MODES[mode].rounds(seed, madeUp()), { sim: bestSim, log: bestLog } = record(mode, seed, rounds, 0.25), race = createRace(mode, seed, bestOf(seed, 'Brisk Oak', bestSim, bestLog, bestSim.source));
    const plain = makeSteppingRun(mode, seed, 0.9, null, rounds), raced = makeSteppingRun(mode, seed, 0.9, race, rounds);
    while (!plain.run.sim.over) { plain.run.step(); raced.run.step(); }
    assert.equal(raced.run.sim.score, plain.run.sim.score, mode);
    assert.deepEqual(MODES[mode].report(raced.run.sim), MODES[mode].report(plain.run.sim), mode);
    assert.deepEqual(raced.log, plain.log, mode);
    assert.equal(race.tick, bestSim.length, mode);
  }
});

test('Run.step keeps a shorter replay score after it is exhausted', () => {
  const seed = 91, rounds = choose(seed, madeUp()), shortRounds = [rounds[0]], { sim: bestSim, log } = record('pros', seed, shortRounds, 0.4), race = createRace('pros', seed, bestOf(seed, 'Brisk Oak', bestSim, log, bestSim.source));
  const player = makeSteppingRun('pros', seed, 0.8, race, rounds);
  assert.ok(bestSim.length < player.run.sim.length);
  while (player.run.sim.tick < bestSim.length) player.run.step();
  const score = race.score;
  while (!player.run.sim.over) player.run.step();
  assert.equal(race.tick, bestSim.length);
  assert.equal(race.score, score);
  assert.equal(race.finalScore, bestSim.score);
});

test('Run.advance does not step either game during countdown or while paused', () => {
  const seed = 101, { sim: bestSim, log } = record('aim', seed, undefined), race = createRace('aim', seed, bestOf(seed, 'Brisk Oak', bestSim, log));
  const player = makeSteppingRun('aim', seed, 0.8, race), run = player.run, canvas = {}, count = { textContent: '' }, original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { pointerLockElement: canvas, querySelector: () => count } });
  try {
    Object.assign(run, { live: true, world: { canvas }, last: performance.now(), moved: performance.now(), lead: 3000, count: 3, clock: 0 });
    run.advance();
    assert.equal(run.sim.tick, 0);
    assert.equal(race.tick, 0);
    document.pointerLockElement = null;
    run.last = performance.now(); run.advance();
    assert.equal(run.sim.tick, 0);
    assert.equal(race.tick, 0);
    document.pointerLockElement = canvas;
    run.lead = 0; run.last = performance.now() - 50; run.moved = performance.now(); run.clock = 0;
    run.advance();
    assert.ok(run.sim.tick > 0);
    assert.equal(race.tick, run.sim.tick);
  } finally {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else delete globalThis.document;
  }
});