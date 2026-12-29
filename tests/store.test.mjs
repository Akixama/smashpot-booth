import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, toText, toBytes } from '../js/store.js';
import { newName, potIcon } from '../js/names.js';

class Box { map = new Map(); getItem(k) { return this.map.get(k) ?? null; } setItem(k, v) { this.map.set(k, String(v)); } removeItem(k) { this.map.delete(k); } }
const setup = (now = new Date(2027, 0, 5, 10)) => { const box = new Box(), time = { now }; return { box, time, store: new Store(box, () => new Date(time.now)) }; };
const run = (score, name = `P${score}`) => ({ seed: 9, name, score, kills: 3, streak: 2, report: { track: 50, swap: 400, flick: 500, plant: 10 } }), log = Uint8Array.from([1, 2, 3, 250]);

test('the board is best first, and the first to reach a score stays ahead', () => {
  const { store, time } = setup(); store.add(run(100, 'A'), log); time.now = new Date(+time.now + 1000); const b = store.add(run(300, 'B'), log); time.now = new Date(+time.now + 1000); const c = store.add(run(100, 'C'), log);
  assert.deepEqual(store.board().map((r) => r.name), ['B', 'A', 'C']); assert.equal(b.place, 1); assert.equal(c.place, 3); assert.equal(c.of, 3); assert.equal(c.others.length, 2);
});
test('a new day starts a new board and a new courtyard, and keeps the old scores', () => {
  const { store, time } = setup(new Date(2027, 0, 5, 23, 59)); store.add(run(100), log); const seed = store.seed();
  time.now = new Date(2027, 0, 6, 0, 1); assert.equal(store.board().length, 0); assert.equal(store.best(), null); assert.notEqual(store.seed(), seed); assert.equal(store.all.length, 1);
});
test('the best run keeps its recording, and a lower one does not replace it', () => {
  const { store } = setup(); store.add(run(200), log); store.add(run(100), Uint8Array.from([9])); assert.equal(store.best().score, 200); assert.deepEqual([...store.best().log], [...log]);
});
test('removing the best run also removes its recording', () => { const { store } = setup(); const a = store.add(run(200), log); store.add(run(100), log); store.remove(a.id); assert.equal(store.best(), null); assert.equal(store.board()[0].score, 100); });
test('a new name reaches the board and the recording', () => { const { store } = setup(); const a = store.add(run(200), log); store.rename(a.id, 'Calm Fern'); assert.equal(store.board()[0].name, 'Calm Fern'); assert.equal(store.best().name, 'Calm Fern'); });
test('an empty board started by staff deletes nothing', () => { const { store, time } = setup(); store.add(run(200), log); time.now = new Date(+time.now + 1000); store.newBoard(); assert.equal(store.board().length, 0); assert.equal(store.all.length, 1); assert.equal(store.csv().split('\n').length, 2); });
test('damaged scores are kept aside and reported, not lost in silence', () => { const { store, box } = setup(); box.setItem('smashpot-booth.runs', '{oops'); assert.deepEqual(store.board(), []); assert.match(store.problem, /damaged/); assert.equal(box.getItem('smashpot-booth.runs.damaged'), '{oops'); });
test('a full disk is an error the game can show, not a silent miss', () => { const { store, box } = setup(); box.setItem = () => { throw new Error('QuotaExceededError'); }; assert.throws(() => store.add(run(1), log), /Quota/); });
test('settings survive', () => { const { store, box } = setup(); store.set({ sens: 1.4 }); assert.equal(new Store(box).settings.sens, 1.4); assert.equal(store.settings.volume, 0.6); });
test('commas and quotes are safe in the download', () => { const { store } = setup(); store.add(run(5, 'a,"b"'), log); assert.match(store.csv(), /"a,""b"""/); });
test('recordings survive being turned into text', () => { const bytes = Uint8Array.from({ length: 27000 }, (_, i) => i * 7); assert.deepEqual(toBytes(toText(bytes)), bytes); });
test('two thousand names, none used twice', () => { const taken = new Set(); for (let i = 0; i < 2000; i++) { const n = newName(taken); assert.ok(!taken.has(n)); taken.add(n); } assert.match(potIcon('Calm Fern'), /^<svg/); });
