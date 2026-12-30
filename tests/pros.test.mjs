import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Pros, choose, ROUNDS, LEAD, QUIET } from '../js/pros.js';
import { madeUp } from '../js/rounds.js';
import { proReport } from '../js/report.js';
import { replay, packTick, BYTES, RUN_TICKS, STAND, EYE } from '../js/sim.js';
import { Demo } from '../js/demo.js';
import { Store } from '../js/store.js';
import { readMatch, turn } from '../tools/rounds.mjs';

const pool = madeUp(), game = (seed) => new Pros(seed, choose(seed, pool));
function play(seed, skill) {
  const sim = game(seed), demo = new Demo(seed, skill), log = new Uint8Array(sim.length * BYTES), view = new DataView(log.buffer), seen = [];
  while (!sim.over) { const input = demo.next(sim); packTick(view, sim.tick, ...input); sim.step(...input); seen.push(...sim.events.map((e) => ({ ...e, tick: sim.tick - 1 }))); }
  return { sim, log, seen };
}

test('it avoids everything browsers disagree on', async () => {
  assert.doesNotMatch((await readFile(new URL('../js/pros.js', import.meta.url), 'utf8')).replace(/\/\/.*/g, ''), /Math\.(sin|cos|tan|atan2?|hypot|pow|exp|log|random)|\*\*|Date|performance/);
});

test('a recording plays back the same from its own rounds, whatever the match data is by then', () => {
  for (const seed of [1, 8, 20270112]) { const { sim, log } = play(seed, 0.4), again = replay(seed, log, new Pros(seed, JSON.parse(JSON.stringify(sim.source)))); assert.ok(sim.score > 0); assert.equal(again.score, sim.score); assert.equal(again.taken, sim.taken); assert.deepEqual(proReport(again), proReport(sim)); }
});

test('everyone gets the same rounds on the same day, and other rounds on other days', () => {
  assert.deepEqual(choose(5, pool), choose(5, pool)); const month = Array.from({ length: 30 }, (_, i) => choose(i + 1, pool).map((r) => pool.indexOf(r)).join()); assert.ok(new Set(month).size >= 27, 'hardly any two days the same'); assert.equal(new Set(choose(5, pool)).size, ROUNDS);
});

test('if you do nothing the pros take every kill, and you score nothing', () => {
  const sim = game(3), all = sim.source.reduce((n, r) => n + r.kills.length, 0); while (!sim.over) sim.step(0, 0, 0);
  assert.equal(sim.taken, all); assert.equal(sim.score, 0); assert.deepEqual(proReport(sim), { first: 0, ahead: null, flick: null, plant: null });
});

test('every kill goes to you or to the pro, never both', () => {
  for (const seed of [2, 4, 9]) { const { sim, seen } = play(seed, 0.3), mine = seen.filter((e) => e.t === 'kill').map((e) => e.id), theirs = seen.filter((e) => e.t === 'taken').map((e) => e.id); assert.ok(mine.length && theirs.length); assert.equal(new Set([...mine, ...theirs]).size, mine.length + theirs.length); assert.equal(mine.length + theirs.length, sim.source.reduce((n, r) => n + r.kills.length, 0)); }
});

test('the pro shoots at the real moments: short gaps are kept, long ones are cut', () => {
  const kills = [0, 400, 1400, 30000].map((at, i) => ({ at, by: 'A', side: i / 4, away: i / 4 })), sim = new Pros(1, [{ team: 'T', versus: 'V', map: 'M', kills }]), up = [], shot = [];
  while (!sim.over) { sim.step(0, 0, 0); for (const e of sim.events) if (e.t === 'spawn') up.push(sim.tick); else if (e.t === 'taken') shot.push(sim.tick); }
  assert.deepEqual(shot.slice(1).map((t, i) => t - shot[i]), [24, 60, QUIET]); assert.deepEqual(shot.map((t, i) => t - up[i]), [LEAD[0], LEAD[0], LEAD[0], LEAD[0]]);
});

test('even the longest rounds fit in a recording', () => {
  const kills = [0, 1, 2, 3, 4].map((i) => ({ at: i * 60000, by: 'A', side: 0, away: 0 })), sim = new Pros(1, Array(ROUNDS).fill({ team: 'T', versus: 'V', map: 'M', kills })); assert.ok(sim.length <= RUN_TICKS, String(sim.length));
});

test('every pot can be seen from where you stand, on two years of days', () => {
  for (let seed = 1; seed < 730; seed++) for (const r of game(seed).rounds) { const spots = r.kills.map((k) => k.spot); assert.equal(new Set(spots).size, spots.length); }
  const sim = game(7); for (const r of sim.rounds) for (const { spot: p } of r.kills) assert.ok(sim.clear(STAND.x, STAND.y + EYE, STAND.z, p.x, p.y + 0.7, p.z));
});

test('faster players win more and are further ahead', () => {
  for (const seed of [1, 2, 3]) { const a = play(seed, 0.3).sim, b = play(seed, 1).sim; assert.ok(b.kills > a.kills && b.score > a.score && proReport(b).ahead > proReport(a).ahead); }
});

test('each game has its own board and its own best run', () => {
  const map = new Map(), store = new Store({ getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) }), run = (mode, score) => ({ mode, seed: 1, name: mode, score, kills: 1, streak: 1, report: { first: 50 } }), rounds = [{ team: 'T' }];
  store.add(run('aim', 900), new Uint8Array([1])); const p = store.add(run('pros', 100), new Uint8Array([2]), rounds);
  assert.equal(p.place, 1); assert.equal(p.of, 1); assert.equal(store.best('aim').score, 900); assert.deepEqual(store.best('pros').rounds, rounds); store.rename(p.id, 'New'); assert.equal(store.best('pros').name, 'New'); assert.equal(store.best('aim').name, 'aim');
  store.remove(p.id); assert.equal(store.best('pros'), null); assert.equal(store.board('aim').length, 1); assert.match(store.csv().split('\n')[0], /game,first_percent,ahead_ms$/);
});

// A tiny made-up match in the documented format. No real match data belongs in this repository.
const line = (s, type, actor, target) => JSON.stringify({ occurredAt: new Date(Date.UTC(2027, 0, 1) + s * 1000).toISOString(), events: [{ type, actor, target }] });
const who = (name, teamId, x, y) => ({ id: name, state: { name, teamId, game: { position: { x, y } } } }), kill = (s, by, over, undo = '') => line(s, `player-${undo}killed-player`, by, over);
const US = who('ann', '1', 0, 0), THEM = (n) => who(`foe${n}`, '2', 1000, n * 300 - 600);
const start = (g) => line(0, 'series-started-game', { state: { teams: [{ id: '1', name: 'Us' }, { id: '2', name: 'Them' }] } }, { id: g });
const round = (id, winner, ...middle) => [line(1, 'game-started-round', { state: { map: { name: 'court' } } }, { id }), kill(2, US, THEM(9)), line(3, 'round-ended-freezetime', {}, {}), ...middle, line(90, 'team-won-round', { id: winner }, { id })];
const four = [10, 11, 12.5, 20].map((s, i) => kill(s, US, THEM(i)));

test('it reads only rounds the team won with four or five kills, timed from the first one', async () => {
  const found = await readMatch([start('g'), ...round('r1', '1', ...four), ...round('r2', '2', ...four), ...round('r3', '1', ...four.slice(1)), ...round('r4', '1', kill(9, THEM(0), US), ...four)], 'Us');
  assert.equal(found.length, 2); assert.deepEqual(found[0].kills.map((k) => k.at), [0, 1000, 2500, 10000]); assert.equal(found[0].versus, 'Them'); assert.equal(found[0].map, 'court'); assert.equal(found[0].kills[0].by, 'ann');
});

test('rounds, games and kills that were taken back do not count', async () => {
  assert.equal((await readMatch([start('g'), ...round('r1', '1', ...four), line(95, 'team-!won-round', { id: '1' }, { id: 'r1' })], 'Us')).length, 0);
  assert.equal((await readMatch([start('g'), ...round('r1', '1', ...four), line(95, 'series-!started-game', {}, { id: 'g' })], 'Us')).length, 0);
  assert.equal((await readMatch([start('g'), ...round('r1', '1', ...four, kill(21, US, THEM(3), '!'))], 'Us')).length, 0);
  assert.equal((await readMatch([start('g'), ...round('r1', '1', ...four)], 'Somebody else')).length, 0);
});

test('the shape of the fight is kept: far stays far, and the two sides stay apart', () => {
  const at = (x, y) => ({ at: 0, by: 'a', a: { x: 0, y: 0 }, b: { x, y } }), [near, far, one, other] = turn([at(500, 0), at(2500, 0), at(1500, 900), at(1500, -900)]);
  assert.equal(near.away, 0); assert.equal(far.away, 1); assert.ok(one.side * other.side < 0); assert.ok(Math.abs(near.side) < 0.01);
});
