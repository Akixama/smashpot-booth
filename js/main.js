// The booth loop: idle screen, a run, the score, and back again. It must never need a member of staff.
import { World } from './world.js';
import { Run } from './run.js';
import { Demo } from './demo.js';
import { Store } from './store.js';
import { BYTES, readTick } from './sim.js';
import { createRace, finalRaceText } from './race.js';
import { MODES } from './modes.js';
import { loadRounds } from './rounds.js';
import { beats } from './report.js';
import { newName, potIcon } from './names.js';
import { wake, volume } from './sound.js';

const $ = (s) => document.querySelector(s), num = (n) => n.toLocaleString('en-US'), RESULT = 25000;
const place = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'}`;
export const store = new Store(), booth = { screen: '', run: null, mode: 'aim' };
const second = new BroadcastChannel('smashpot-booth'); // the other screen, on this same computer
export const pool = await loadRounds();
export let world = null;
try { world = new World($('#stage')); } catch (e) { console.error(e); $('#broken').hidden = false; $('#attract').hidden = true; }

function show(screen) { booth.screen = screen; document.body.dataset.screen = screen; for (const id of ['attract', 'game', 'result']) $(`#${id}`).hidden = id !== screen; }
function start(options, done) { booth.run?.stop(); booth.run = new Run(world, options, done); }
const fresh = (mode, seed = store.seed()) => MODES[mode].make(seed, MODES[mode].rounds(seed, pool.rounds));

// The idle screen shows the game somebody just played, then each one in turn.
function attract(mode = booth.mode === 'pros' ? 'aim' : 'pros') {
  const { name } = MODES[mode]; booth.mode = mode;
  show('attract'); second.postMessage({ idle: true });
  const top = store.board(mode).slice(0, 5), best = store.best(mode), seed = best?.seed ?? store.seed(), demo = new Demo(seed);
  $('#tops h2').textContent = `${name}: today’s best`;
  $('#top').innerHTML = top.map((r, i) => `<li><span>${i + 1}</span>${potIcon(r.name, 28)}<b>${r.name}</b><strong>${num(r.score)}</strong></li>`).join('');
  $('#tops').hidden = !top.length; $('#problem').textContent = store.problem ?? '';
  $('#playing').textContent = best ? `You’re watching today’s best run of ${name}, by ${best.name}` : `You’re watching ${name}`;
  const view = best && new DataView(best.log.buffer);
  start({ sim: best ? MODES[mode].make(seed, best.rounds) : fresh(mode), feed: best ? (sim, n) => readTick(view, Math.min(n, best.log.length / BYTES - 1)) : (sim) => demo.next(sim) }, () => attract());
}

function play(mode) {
  const { sens, volume: level } = store.settings, sim = fresh(mode); let race = null;
  try { race = createRace(mode, sim.seed, store.best(mode)); } catch (error) { console.error('Race turned off after race creation failed.', error); }
  booth.mode = mode; show('game');
  start({ sim, race, sens, tell: (now) => second.postMessage({ mode, ...now }) }, (end) => (end.left ? attract(mode) : result(end)));
  wake(); volume(level);
}

function result({ sim, log, comparison }) {
  const { mode } = booth, { skills } = MODES[mode];
  booth.run.stop(); second.postMessage({ idle: true, mode });
  $('#race-result').textContent = finalRaceText(sim.score, comparison); $('#race-result').hidden = !comparison;
  const aim = MODES[mode].report(sim); let saved = null, trouble = '';
  if (sim.score > 0) {
    const run = { mode, seed: sim.seed, name: newName(taken()), score: sim.score, kills: sim.kills, streak: sim.bestStreak, report: aim };
    try { saved = store.add(run, log, sim.source); } catch (e) { console.error(e); trouble = 'This score could not be saved. Please tell the staff.'; }
  }
  const others = saved?.others ?? store.board(mode);
  $('#final').textContent = num(sim.score);
  $('#where').textContent = trouble || (!saved ? 'Nothing smashed this time. Move the mouse to aim and hold the button.' : saved.place === 1 ? (saved.of > 1 ? `Best of ${saved.of} today` : 'First on the board today') : `${place(saved.place)} of ${saved.of} today`);
  $('#versus').hidden = !sim.rounds; if (sim.rounds) $('#versus').textContent = `You ${sim.kills}, ${sim.rounds[0].team} ${sim.taken}. ${sim.kills > sim.taken ? 'You win.' : sim.kills < sim.taken ? 'They win.' : 'A draw.'}`;
  $('#you').hidden = !saved; if (saved) sign(saved);
  $('#aim').innerHTML = skills.map((k) => {
    const v = aim[k.key], b = beats(k, v, others);
    return `<div><dt>${k.name}</dt><dd>${v === null ? '–' : `${num(v)}<small>${k.unit}</small>`}</dd><p>${k.about}</p><p class="rank">${v === null ? 'Not enough shots' : b.of < 3 ? '' : `Beats ${b.better} of ${b.of}`}</p></div>`;
  }).join('');
  show('result');
  const until = performance.now() + RESULT;
  const tick = () => {
    if (booth.screen !== 'result') return;
    const left = until - performance.now(); if (left <= 0) { attract(mode); return; }
    $('#back i').style.transform = `scaleX(${left / RESULT})`; requestAnimationFrame(tick);
  };
  tick();
}

const taken = () => new Set(Object.keys(MODES).flatMap((mode) => store.board(mode).map((r) => r.name)));
function sign(run) {
  const draw = (name) => { $('#pot').innerHTML = potIcon(name, 64); $('#name').textContent = name; };
  draw(run.name); $('#rename').onclick = () => { const name = newName(taken()); store.rename(run.id, name); draw(name); };
}

if (world) {
  addEventListener('resize', () => world.resize()); addEventListener('contextmenu', (e) => e.preventDefault());
  $('#rounds').textContent = pool.real ? `Seven rounds ${pool.rounds[0].team} really won. Smash each pot before their shot lands.` : 'Seven made-up rounds. Smash each pot before the pro does.';
  $('#attract').addEventListener('click', (e) => play(e.target.closest('[data-mode]')?.dataset.mode ?? 'pros')); $('#again').addEventListener('click', () => play(booth.mode)); $('#done').addEventListener('click', () => attract(booth.mode));
  addEventListener('keydown', (e) => { if ((e.code === 'Space' || e.code === 'Enter') && booth.screen === 'attract' && !e.target.closest?.('button')) play('pros'); });
  attract();
}
