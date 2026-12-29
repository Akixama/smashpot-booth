// The booth loop: idle screen, a run, the score, and back again. It must never need a member of staff.
import { World } from './world.js';
import { Run } from './run.js';
import { Demo } from './demo.js';
import { Store } from './store.js';
import { BYTES, readTick } from './sim.js';
import { report, beats, SKILLS } from './report.js';
import { newName, potIcon } from './names.js';
import { wake, volume } from './sound.js';

const $ = (s) => document.querySelector(s), num = (n) => n.toLocaleString('en-US'), RESULT = 25000;
const place = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'}`;
export const store = new Store(), booth = { screen: '', run: null };
const second = new BroadcastChannel('smashpot-booth'); // the other screen, on this same computer
export let world = null;
try { world = new World($('#stage')); } catch (e) { console.error(e); $('#broken').hidden = false; $('#attract').hidden = true; }

function show(screen) { booth.screen = screen; document.body.dataset.screen = screen; for (const id of ['attract', 'game', 'result']) $(`#${id}`).hidden = id !== screen; }
function start(options, done) { booth.run?.stop(); booth.run = new Run(world, { seed: store.seed(), ...options }, done); }

function attract() {
  show('attract'); second.postMessage({ idle: true });
  const top = store.board().slice(0, 5), best = store.best(), seed = best?.seed ?? store.seed(), demo = new Demo(seed);
  $('#top').innerHTML = top.map((r, i) => `<li><span>${i + 1}</span>${potIcon(r.name, 28)}<b>${r.name}</b><strong>${num(r.score)}</strong></li>`).join('');
  $('#tops').hidden = !top.length; $('#problem').textContent = store.problem ?? '';
  $('#playing').textContent = best ? `You’re watching today’s best run, by ${best.name}` : '';
  const view = best && new DataView(best.log.buffer);
  start({ seed, feed: best ? (sim, n) => readTick(view, Math.min(n, best.log.length / BYTES - 1)) : (sim) => demo.next(sim) }, attract);
}

function play() {
  const { sens, volume: level } = store.settings; show('game');
  start({ sens, tell: (now) => second.postMessage(now) }, (end) => (end.left ? attract() : result(end)));
  wake(); volume(level);
}

function result({ sim, log }) {
  booth.run.stop(); second.postMessage({ idle: true });
  const aim = report(sim); let saved = null, trouble = '';
  if (sim.score > 0) {
    const run = { seed: sim.seed, name: newName(new Set(store.board().map((r) => r.name))), score: sim.score, kills: sim.kills, streak: sim.bestStreak, report: aim };
    try { saved = store.add(run, log); } catch (e) { console.error(e); trouble = 'This score could not be saved. Please tell the staff.'; }
  }
  const others = saved?.others ?? store.board();
  $('#final').textContent = num(sim.score);
  $('#where').textContent = trouble || (!saved ? 'Nothing smashed this time. Move the mouse to aim and hold the button.' : saved.place === 1 ? (saved.of > 1 ? `Best of ${saved.of} today` : 'First on the board today') : `${place(saved.place)} of ${saved.of} today`);
  $('#you').hidden = !saved; if (saved) sign(saved);
  $('#aim').innerHTML = SKILLS.map((k) => {
    const v = aim[k.key], b = beats(k, v, others);
    return `<div><dt>${k.name}</dt><dd>${v === null ? '–' : `${num(v)}<small>${k.unit}</small>`}</dd><p>${k.about}</p><p class="rank">${v === null ? 'Not enough shots' : b.of < 3 ? '' : `Beats ${b.better} of ${b.of}`}</p></div>`;
  }).join('');
  show('result');
  const until = performance.now() + RESULT;
  const tick = () => {
    if (booth.screen !== 'result') return;
    const left = until - performance.now(); if (left <= 0) { attract(); return; }
    $('#back i').style.transform = `scaleX(${left / RESULT})`; requestAnimationFrame(tick);
  };
  tick();
}

function sign(run) {
  const draw = (name) => { $('#pot').innerHTML = potIcon(name, 64); $('#name').textContent = name; };
  draw(run.name); $('#rename').onclick = () => { const name = newName(new Set(store.board().map((r) => r.name))); store.rename(run.id, name); draw(name); };
}

if (world) {
  addEventListener('resize', () => world.resize()); addEventListener('contextmenu', (e) => e.preventDefault());
  $('#attract').addEventListener('click', play); $('#again').addEventListener('click', play); $('#done').addEventListener('click', attract);
  addEventListener('keydown', (e) => { if ((e.code === 'Space' || e.code === 'Enter') && booth.screen === 'attract') play(); });
  attract();
}
