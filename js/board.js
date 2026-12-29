// The second screen. It reads the same saved scores as the game and hears the live score from it.
import { Store } from './store.js';
import { potIcon } from './names.js';
import { SKILLS } from './report.js';

const $ = (s) => document.querySelector(s), num = (n) => n.toLocaleString('en-US'), store = new Store();
let shown = '', known = null, runs = [], heard = 0;

function draw() {
  runs = store.board(); const state = JSON.stringify(runs.map((r) => [r.id, r.name]));
  if (state === shown) return;
  shown = state; const fresh = known ? runs.filter((r) => !known.has(r.id)).map((r) => r.id) : []; known = new Set(runs.map((r) => r.id));
  const mark = (r) => (fresh.includes(r.id) ? ' class="new"' : '');
  $('#count').textContent = runs.length ? `${num(runs.length)} ${runs.length === 1 ? 'run' : 'runs'} today` : '';
  $('#podium').innerHTML = runs.slice(0, 3).map((r) => `<li${mark(r)}><strong>${num(r.score)}</strong><b>${r.name}</b>${potIcon(r.name)}</li>`).join('');
  $('#list').innerHTML = runs.slice(3, 8).map((r, i) => `<li${mark(r)}><span>${i + 4}</span>${potIcon(r.name)}<b>${r.name}</b><strong>${num(r.score)}</strong></li>`).join('');
  $('#empty').hidden = runs.length > 0; document.querySelector('aside').hidden = !runs.length;
  $('#skills').innerHTML = SKILLS.map((k) => {
    const top = runs.filter((r) => r.report[k.key] !== null).sort((a, b) => (k.more ? b.report[k.key] - a.report[k.key] : a.report[k.key] - b.report[k.key]))[0];
    return top ? `<div><dt>${k.name}<p>${top.name}</p></dt><dd>${num(top.report[k.key])}${k.unit === '%' ? '%' : ` ${k.unit}`}</dd></div>` : '';
  }).join('');
}

function idle() { $('#now').className = ''; $('#now b').textContent = 'Free to play now'; $('#now span').textContent = '90 seconds, just the mouse'; }
function live({ score, left }) {
  const place = runs.filter((r) => r.score >= score).length + 1, next = runs[place - 2];
  $('#now').className = 'live'; $('#now b').textContent = `Playing now: ${num(score)}`;
  $('#now span').textContent = `${next ? `${num(next.score - score + 1)} more for place ${place - 1}` : 'In the lead'}, ${left} seconds left`;
}

new BroadcastChannel('smashpot-booth').addEventListener('message', ({ data }) => { heard = performance.now(); if (data.idle) idle(); else live(data); });
addEventListener('storage', draw);
setInterval(() => { draw(); if (performance.now() - heard > 20000) idle(); }, 2000); // also catches midnight, and a game window that was closed mid-run
draw(); idle();
