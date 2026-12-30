// Plays the real game in a real browser (Edge or Chrome, whichever is installed). No packages.
//   node tests/browser.mjs play   one whole aim run by mouse, the score, the second screen, a second player, walking away
//   node tests/browser.mjs pros   the same for Beat the pros (MADE_UP=1 uses made-up rounds even if there is match data)
//   node tests/browser.mjs still  freezes Beat the pros while two shots are coming, to look at (needs SHOTS)
//   node tests/browser.mjs away   walking away in the middle, eight times (SLOWER=6 pretends the computer is six times slower)
//   node tests/browser.mjs soak   40 runs back to back, checking that nothing piles up
//   node tests/browser.mjs lock   really holds the mouse and gives it back (grabs your pointer for a moment, so run it when nobody is using the computer)
//   node tests/browser.mjs fps    how smoothly it draws on this computer (run it alone)
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const what = process.argv[2] ?? 'play', port = 4400 + Math.floor(Math.random() * 500), site = `http://localhost:${port}`;
const root = fileURLToPath(new URL('..', import.meta.url)), shots = process.env.SHOTS; if (shots) mkdirSync(shots, { recursive: true });
const exe = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
if (!exe) throw new Error('No Edge or Chrome found. Set BROWSER to its path.');

const LIMIT = Number(process.env.LIMIT ?? 240); // seconds
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(name, check, ms = 40000) { const end = Date.now() + ms; for (;;) { const v = await check(); if (v) return v; if (Date.now() > end) throw new Error(`Timed out waiting for: ${name}`); await sleep(100); } }

const server = spawn(process.execPath, [join(root, 'serve.mjs')], { env: { ...process.env, PORT: port }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((r) => server.stdout.once('data', r));
const profile = mkdtempSync(join(tmpdir(), 'smashpot-')); // a throwaway profile, so real scores are never touched
const browser = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--window-size=1600,900', '--enable-precise-memory-info', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const address = await new Promise((r) => { let text = ''; browser.stderr.on('data', (d) => { text += d; const m = text.match(/ws:\/\/\S+/); if (m) r(m[0]); }); });

const ws = new WebSocket(address), waiting = new Map(), errors = []; let next = 1;
await new Promise((r) => { ws.onopen = r; });
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) { const { ok, no } = waiting.get(m.id); waiting.delete(m.id); if (m.error) no(new Error(m.error.message)); else ok(m.result); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
  if (m.method === 'Network.requestWillBeSent' && !m.params.request.url.startsWith(site) && !/^(data|blob):/.test(m.params.request.url)) errors.push(`Asked the internet for ${m.params.request.url}`);
};
const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const id = next++; waiting.set(id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });

// While the game holds the mouse, even a hidden browser feels the real one on your desk. Keep it out of the tests.
const NO_REAL_MOUSE = `addEventListener('mousemove', (e) => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);`;
// Holding the mouse for real, even in a hidden browser, traps and moves the pointer of whoever is using this computer.
// So every check except `lock` gets a pretend hold, which like the real one needs a click first.
const PRETEND_HOLD = `{
  let held = null, before = false; const tell = () => document.dispatchEvent(new Event('pointerlockchange'));
  Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => held });
  Element.prototype.requestPointerLock = async function () { if (!before && !navigator.userActivation.isActive) throw new DOMException('Needs a click first.', 'NotAllowedError'); await null; held = this; before = true; tell(); };
  Document.prototype.exitPointerLock = function () { if (held) setTimeout(() => { held = null; tell(); }); };
}`;
async function open(path, before = '') {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const page = {
    send: (method, params) => send(method, params, sessionId),
    async run(code) { const r = await page.send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; },
    async click(selector) { // waits until nothing is in the way, because the score card ignores clicks for its first moment
      const at = await until(`${selector} to be clickable`, () => page.run(`const el = document.querySelector(${JSON.stringify(selector)}), r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; return el.contains(document.elementFromPoint(x, y)) && { x, y };`), 5000);
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, ...at, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
    },
    async shot(name) { if (shots) writeFileSync(join(shots, `${name}.png`), Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); },
  };
  for (const d of ['Page', 'Runtime', 'Network']) await page.send(`${d}.enable`);
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: NO_REAL_MOUSE + (what === 'lock' ? '' : PRETEND_HOLD) + before });
  await page.send('Page.navigate', { url: site + path });
  return page;
}
const FASTER = (n) => `{ const real = performance.now.bind(performance); performance.now = () => real() * ${n}; }`;
const ready = (page) => until('the idle screen', () => page.run(`window.m = await import('/js/main.js'); return m.booth.screen === 'attract' && m.booth.run?.sim.tick > 30;`));

// Moves the real mouse handlers the way a player's hand would, using the demo player to decide where.
const HAND = (skill) => `
  const { Demo } = await import('/js/demo.js'), swing = (a, b) => ((b - a + 98304) % 65536 + 65536) % 65536 - 32768;
  let demo, run, down = false; clearInterval(window.hand);
  window.hand = setInterval(() => {
    const r = m.booth.run; if (!r.live || r.stopped || !r.active || r.lead > 0) return;
    if (r !== run) { run = r; demo = new Demo(5, ${skill}); }
    demo.yaw = r.yaw; demo.pitch = r.pitch; const [k, y, p] = demo.next(r.sim), step = 21 * r.sens;
    document.dispatchEvent(new MouseEvent('mousemove', { movementX: Math.round(-swing(((r.yaw % 65536) + 65536) % 65536, y) / step), movementY: Math.round((r.pitch - p) / step) }));
    if (!!k !== down) { down = !!k; document.dispatchEvent(new MouseEvent(down ? 'mousedown' : 'mouseup', { button: 0 })); }
  }, 8);`;
const AIM = '[data-mode="aim"]', PROS = '[data-mode="pros"]';
const wholeRun = async (page, skill, start, racing = false) => {
  const mode = start === PROS ? 'pros' : 'aim', opponent = racing ? await page.run(`const b = m.store.best(${JSON.stringify(mode)}); return b && { name: b.name, score: b.score };`) : null;
  await page.run(HAND(skill)); await page.click(start);
  await until('the live comparison state', () => page.run(`const r = m.booth.run; return r.sim.tick > 700 && document.querySelector('#race').hidden === ${!racing};`));
  if (racing) {
    const layout = await page.run(`const race = document.querySelector('#race').getBoundingClientRect(), mult = document.querySelector('#mult').getBoundingClientRect(), streak = document.querySelector('#streak').getBoundingClientRect(); return { font: getComputedStyle(document.querySelector('#race')).fontSize, raceBottom: race.bottom, multTop: mult.top, multBottom: mult.bottom, streakTop: streak.top };`);
    assert.equal(layout.font, '24px', 'the live comparison is large enough to read');
    assert.ok(layout.raceBottom <= layout.multTop, 'the live comparison does not overlap the multiplier');
    assert.ok(layout.multBottom <= layout.streakTop, 'the multiplier does not overlap the streak bar');
    const before = await page.run(`return document.querySelector('#race').textContent;`);
    await until('the live comparison to change', () => page.run(`return document.querySelector('#race').textContent !== ${JSON.stringify(before)};`));
  }
  await until('the score', () => page.run(`return m.booth.screen === 'result';`));
  return opponent;
};
const raceResultText = (score, opponent) => score > opponent.score
  ? `You beat ${opponent.name} by ${(score - opponent.score).toLocaleString('en-US')}`
  : score < opponent.score
    ? `${opponent.name} beat you by ${(opponent.score - score).toLocaleString('en-US')}`
    : `Level with ${opponent.name}`;

const STATE = "const r = m.booth.run; return { screen: m.booth.screen, live: r.live, stopped: r.stopped, active: r.active, tick: r.sim.tick, over: r.sim.over, stillFor: Math.round(performance.now() - r.moved), lastFrame: Math.round(performance.now() - r.last), focus: document.hasFocus(), hidden: document.hidden };";
async function walkAway(game, start) {
  await game.run(`window.before = m.booth.run;`); await game.click(start);
  try { await until('a new run', () => game.run(`const r = m.booth.run; return r !== window.before && r.live && !r.stopped && r.sim.tick > 60;`)); } catch (e) { console.error('The game was in this state:', await game.run(STATE)); throw e; }
  // Playing this run's own inputs again from zero must give its exact score, so nothing came over from the last player.
  const [now, again] = await game.run(`const { replay, BYTES } = await import('/js/sim.js'), { MODES } = await import('/js/modes.js'), { sim, log } = m.booth.run, copy = replay(sim.seed, log.slice(0, sim.tick * BYTES), MODES[m.booth.mode].make(sim.seed, sim.source)); return [sim, copy].map((s) => [s.tick, s.score, s.kills, s.streak]);`);
  assert.deepEqual(now, again, 'the next player starts from nothing');
  await game.run(`clearInterval(window.hand);`);
  try { await until('the idle screen after somebody walks away', () => game.run(`return m.booth.screen === 'attract';`), 15000); } catch (e) { console.error('The game was in this state:', await game.run(STATE)); throw e; }
}

const checks = {
  async play() {
    const game = await open('/', FASTER(4)); await ready(game); assert.equal(await game.run(`return document.querySelector('#race').hidden;`), true, 'the race is hidden while idle'); await game.shot('1-idle-empty');
    const board = await open('/board.html'); await sleep(500); await board.shot('2-board-empty');
    await game.run(HAND(0.6)); await game.click(AIM);
    await until('stage 1', () => game.run(`return m.booth.screen === 'game' && m.booth.run.sim.tick > 700;`)); assert.equal(await game.run(`return document.querySelector('#race').hidden;`), true, 'there is no comparison without a best'); await game.shot('3-tracking');
    assert.equal(await game.run(`return document.pointerLockElement?.id;`), 'stage', 'the game holds the mouse');
    assert.match(await board.run(`return document.querySelector('#now').textContent;`), /Playing now/); await board.shot('4-board-live');
    await until('stage 2', () => game.run(`return m.booth.run.sim.tick > 2500;`)); await game.shot('5-switching');
    await until('stage 3', () => game.run(`return m.booth.run.sim.tick > 4100;`)); await game.shot('6-flicks');
    await until('the score', () => game.run(`return m.booth.screen === 'result';`)); await sleep(300); await game.shot('7-score');
    const one = await game.run(`const r = m.store.board(); return { runs: r.length, score: r[0].score, shown: document.querySelector('#final').textContent, noRace: document.querySelector('#race-result').hidden, seed: r[0].seed, report: r[0].report, locked: !!document.pointerLockElement };`);
    assert.equal(one.runs, 1); assert.equal(one.shown, one.score.toLocaleString('en-US')); assert.equal(one.locked, false, 'the mouse is given back');
    assert.equal(one.noRace, true, 'there is no result comparison without a prior best');
    assert.equal(await game.run(`const { replay } = await import('/js/sim.js'), b = m.store.best(); return replay(b.seed, b.log).score;`), one.score, 'the recording gives the same score');
    const old = await game.run(`return m.store.board()[0].name;`); await game.click('#rename'); assert.notEqual(await game.run(`return m.store.board()[0].name;`), old, 'a new name is saved');
    await until('the idle screen by itself', () => game.run(`return m.booth.screen === 'attract';`), 15000); assert.match(await game.run(`return document.querySelector('#playing').textContent;`), /best run/); assert.equal(await game.run(`return document.querySelector('#race').hidden;`), true, 'the race is hidden on idle after a run'); await sleep(1500); await game.shot('8-idle-best');

    const opponent = await wholeRun(game, 1.2, AIM, true); await sleep(300); await game.shot('9-second-score');
    const two = await game.run(`return { n: m.store.board().length, pots: m.world.pots.size, score: m.store.board()[0].score, best: m.store.best('aim').score };`); assert.equal(two.n, 2);
    assert.ok(two.best > opponent.score, 'the new run replaces the captured best');
    const comparison = await game.run(`return { text: document.querySelector('#race-result').textContent, hidden: document.querySelector('#race-result').hidden };`), difference = Math.abs(two.score - opponent.score);
    assert.equal(comparison.hidden, false); assert.equal(comparison.text, raceResultText(two.score, opponent)); assert.ok(comparison.text.includes(difference.toLocaleString('en-US')) || difference === 0);
    await until('the second screen', () => board.run(`return document.querySelectorAll('#podium li').length === 2;`), 5000);

    await walkAway(game, '#again');
    assert.equal(await game.run(`return m.store.board().length;`), 2, 'a run somebody left is not saved');

    // A whole day of made-up scores, only in this throwaway profile, to see a full board.
    await game.run(`const { newName } = await import('/js/names.js'), taken = new Set(); for (let i = 0; i < 38; i++) { const name = newName(taken); taken.add(name); m.store.add({ seed: 1, name, score: 4000 + Math.floor(Math.random() * 30000), kills: 50, streak: 9, report: { track: 30 + i, swap: 900 - i * 5, flick: 800 - i * 4, plant: 5 + i } }, new Uint8Array(10)); }`);
    await until('the full board', () => board.run(`return document.querySelectorAll('#list li').length === 5;`), 5000); assert.ok(await board.run(`return document.querySelector('#list li:last-child').getBoundingClientRect().bottom <= document.querySelector('#now').getBoundingClientRect().top;`), 'every row on the second screen can be seen'); await board.shot('10-board-full');
    const staff = await open('/staff.html'); await until('the staff page', () => staff.run(`return document.querySelectorAll('#runs tr').length === 40;`)); await staff.shot('11-staff');
    console.log('first run', JSON.stringify(one));
  },

  async pros() {
    const game = await open('/', FASTER(4)); await ready(game); const board = await open('/board.html');
    const real = await game.run(`return m.pool.real;`); console.log(real ? 'With real rounds' : 'With made-up rounds'); assert.match(await game.run(`return document.querySelector('#rounds').textContent;`), real ? /really won/ : /made-up/);
    await game.shot('p1-idle'); await game.run(HAND(0.7)); await game.click(PROS);
    await until('round 1', () => game.run(`return m.booth.screen === 'game' && m.booth.run.sim.tick > 45;`)); assert.equal(await game.run(`return document.querySelector('#race').hidden;`), true, 'there is no pros comparison before a pros best exists'); await until('a ring closing on the pot', () => game.run(`return m.world.aims.some((r) => r.visible) && m.booth.run.sim.pots.some((p) => p.due - m.booth.run.sim.tick < 50);`)); await game.shot('p2-round-1');
    await until('the pro to take one', () => game.run(`return m.booth.run.sim.taken > 0 && m.booth.run.sim.kills > 0;`)); await game.shot('p3-taken');
    // Looking all the way to one side must show an arrow towards the pots on the other.
    assert.deepEqual(await game.run(`const r = m.booth.run, pot = { due: 1, hp: 1, x: 22, z: 20 }, see = (yaw) => { r.edges({ pots: [pot] }, yaw); return ['#left', '#right'].map((id) => !document.querySelector(id).hidden); }; return [see(16000), see(-16000), see(0)];`), [[false, true], [true, false], [false, false]], 'arrows point at pots you cannot see');
    assert.match(await board.run(`return document.querySelector('#game').textContent + document.querySelector('#now').textContent;`), /^Beat the pros.*Playing now/); await board.shot('p4-board-live');
    await until('round 5', () => game.run(`return m.booth.run.sim.at === 4 && m.booth.run.sim.stageTick > 170;`)); await game.shot('p5-round-5');
    await until('the score', () => game.run(`return m.booth.screen === 'result';`)); await sleep(300); await game.shot('p6-score');
    const end = await game.run(`const { replay } = await import('/js/sim.js'), { Pros } = await import('/js/pros.js'), [r] = m.store.board('pros'), b = m.store.best('pros'), s = replay(b.seed, b.log, new Pros(b.seed, b.rounds)); return { runs: m.store.board('pros').length, aim: m.store.board('aim').length, score: r.score, again: s.score, kills: s.kills, taken: s.taken, pots: b.rounds.reduce((n, q) => n + q.kills.length, 0), versus: document.querySelector('#versus').textContent, noRace: document.querySelector('#race-result').hidden, report: r.report };`);
    assert.equal(end.runs, 1); assert.equal(end.aim, 0, 'each game has its own board'); assert.equal(end.again, end.score, 'the recording gives the same score'); assert.equal(end.kills + end.taken, end.pots, 'every kill goes to somebody'); assert.ok(end.versus.includes(`You ${end.kills}, `)); assert.equal(end.noRace, true, 'there is no result comparison without a prior pros best');
    await until('the idle screen by itself', () => game.run(`return m.booth.screen === 'attract';`), 15000); assert.match(await game.run(`return document.querySelector('#playing').textContent;`), /best run of Beat the pros/);
    const opponent = await wholeRun(game, 0.95, PROS, true), comparison = await game.run(`return { text: document.querySelector('#race-result').textContent, hidden: document.querySelector('#race-result').hidden };`), score = Number((await game.run(`return document.querySelector('#final').textContent;`)).replaceAll(',', '')), difference = Math.abs(score - opponent.score);
    assert.equal(comparison.hidden, false); assert.equal(comparison.text, raceResultText(score, opponent)); assert.ok(comparison.text.includes(difference.toLocaleString('en-US')) || difference === 0);
    await until('the idle screen after the comparison', () => game.run(`return m.booth.screen === 'attract';`), 15000);
    await walkAway(game, PROS); assert.equal(await game.run(`return m.store.board('pros').length;`), 2, 'a run somebody left is not saved');
    await wholeRun(game, 1, AIM); assert.deepEqual(await game.run(`return [m.store.board('pros').length, m.store.board('aim').length];`), [2, 1]);
    await until('the second screen to follow the game', () => board.run(`return document.querySelector('#game').textContent === 'Aim trainer';`), 5000); await until('the second screen to turn to the other game', () => board.run(`return document.querySelector('#game').textContent === 'Beat the pros';`), 20000);
    const staff = await open('/staff.html'); await until('both games on the staff page', () => staff.run(`return document.querySelectorAll('#runs tr').length === 3 && document.querySelector('#data').textContent.length > 0;`)); await staff.shot('p7-staff');
    console.log(JSON.stringify(end));
  },

  async still() {
    const game = await open('/'); await ready(game);
    const shown = await game.run(`const { MODES } = await import('/js/modes.js'), { Demo } = await import('/js/demo.js'), { Run } = await import('/js/run.js'), { rounds: pick, make } = MODES.pros, up = (s) => s.pots.filter((p) => p.due - s.tick > 12 && p.hp > 0);
      for (let seed = 1; seed < 200; seed++) { const sim = make(seed, pick(seed, m.pool.rounds)), demo = new Demo(seed, 0.4); while (!sim.over && !(sim.at > 1 && up(sim).length > 1 && sim.kills && sim.taken)) sim.step(...demo.next(sim)); if (sim.over) continue;
        const [a, b] = up(sim), yaw = (p) => Math.atan2(22 - p.x, 36.2 - p.z); if (Math.abs(yaw(a) - yaw(b)) > 0.6) continue;
        m.booth.run.stop(); document.body.dataset.screen = 'game'; for (const id of ['attract', 'game']) document.querySelector('#' + id).hidden = id !== 'game';
        const r = new Run(m.world, { sim, feed: () => [0, 0, 0] }, () => {}); r.stop(); r.stopped = false; r.live = true; r.yaw = (yaw(a) + yaw(b)) / 2 * 65536 / (2 * Math.PI); r.pitch = -900; r.advance = () => {}; for (let i = 0; i < 40; i++) m.world.frame(sim, new Map(), 1, 0.016, { yaw: 0, pitch: 0 }); r.frame(); r.stopped = true;
        return m.world.aims.filter((q) => q.visible).length; } return 0;`);
    assert.ok(shown > 1, 'two rings on screen'); await sleep(200); await game.shot('still');
  },

  async away() {
    const game = await open('/', FASTER(4)); await ready(game); await game.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.SLOWER ?? 1) });
    for (let i = 0; i < 8; i++) { await game.run(HAND(1)); await walkAway(game, i % 2 ? PROS : AIM); await sleep(200); }
  },

  async lock() {
    const game = await open('/'); await ready(game); await game.click('.big');
    await until('the game to hold the mouse', () => game.run(`return document.pointerLockElement?.id === 'stage';`), 5000);
    await game.run(`m.booth.run.stop();`); await until('the mouse to be given back', () => game.run(`return !document.pointerLockElement;`), 5000);
  },

  async soak() {
    const page = await open('/'); await ready(page);
    const RUNS = Number(process.env.RUNS ?? 40), rows = [];
    for (let i = 0; i < RUNS; i += 10) {
      await page.run(`const { Run } = await import('/js/run.js'), { Demo } = await import('/js/demo.js'), { MODES } = await import('/js/modes.js'); m.booth.run.stop();
        for (let i = 0; i < 10; i++) { const demo = new Demo(i, 1), mode = MODES[i % 2 ? 'pros' : 'aim'], seed = 100 + i % 3, r = new Run(m.world, { sim: mode.make(seed, mode.rounds(seed, m.pool.rounds)), feed: (s) => demo.next(s) }, () => {}); while (!r.sim.over) { r.step(); if (r.sim.tick % 30 === 0) m.world.frame(r.sim, r.prev, 1, 0.05, { yaw: 0, pitch: 0 }); } r.stop(); await new Promise((d) => setTimeout(d)); }`);
      await page.send('HeapProfiler.collectGarbage');
      rows.push(await page.run(`const g = m.world.renderer.info.memory; return { runs: ${i + 10}, heapMB: +(performance.memory.usedJSHeapSize / 1e6).toFixed(1), shapes: g.geometries, textures: g.textures, objects: m.world.scene.children.length, elements: document.querySelectorAll('*').length };`));
    }
    console.table(rows);
    const [a, b] = [rows[0], rows.at(-1)];
    for (const k of ['shapes', 'textures', 'elements']) assert.ok(b[k] <= a[k] + 2, `${k} went from ${a[k]} to ${b[k]}`);
    assert.ok(b.heapMB < a.heapMB * 1.25 + 2, `memory went from ${a.heapMB} to ${b.heapMB} MB`);
  },

  async fps() {
    const page = await open('/'); await ready(page); await sleep(9000); // let it settle on a quality level
    const r = await page.run(`const gaps = []; let last = performance.now(); await new Promise((done) => { const f = () => { const t = performance.now(); gaps.push(t - last); last = t; if (gaps.length < 900) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
      gaps.sort((a, b) => a - b); const gl = m.world.renderer.getContext(), i = gl.getExtension('WEBGL_debug_renderer_info'); return { median: gaps[450], slowest5: gaps[855], level: m.world.level, chip: gl.getParameter(i.UNMASKED_RENDERER_WEBGL) };`);
    console.log(`${(1000 / r.median).toFixed(0)} frames a second, slowest 5% of frames over ${r.slowest5.toFixed(0)} ms, quality level ${r.level} (0 is best, 4 lowest)\n${r.chip}`);
  },
};

// Never leave a browser running behind, whatever happens.
let stopping = false;
async function stop(code) {
  if (stopping) return; stopping = true;
  server.kill(); send('Browser.close').catch((e) => console.error('Closing the browser:', e.message)); // killing it would miss the processes Edge starts by itself
  const gone = new Promise((r) => { ws.onclose = r; }); await Promise.race([gone, sleep(5000)]); await sleep(500);
  for (let i = 0; ; i++) { try { rmSync(profile, { recursive: true, force: true }); break; } catch (e) { if (i === 40) { console.error('Left behind, because the browser still had it open:', profile, e.code); break; } await sleep(250); } }
  process.exit(code);
}
setTimeout(() => { console.error(`${what}: FAILED, still not done after ${LIMIT} seconds`); stop(1); }, LIMIT * 1000);
for (const signal of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(signal, () => stop(1));

let failed = false;
try { await checks[what](); assert.deepEqual(errors, [], 'nothing went wrong in the console and nothing asked for the internet'); console.log(`${what}: passed`); } catch (e) { failed = true; console.error(`${what}: FAILED\n`, e, errors); }
await stop(failed ? 1 : 0);
