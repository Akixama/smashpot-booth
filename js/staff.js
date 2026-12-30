import { Store } from './store.js';
import { MODES } from './modes.js';
import { loadRounds } from './rounds.js';

const $ = (s) => document.querySelector(s), store = new Store();
const all = () => Object.entries(MODES).flatMap(([mode, { name }]) => store.board(mode).map((r, i) => ({ ...r, place: i + 1, game: name })));

for (const [id, text] of [['sens', (v) => `${v}x`], ['volume', (v) => `${Math.round(v * 100)}%`]]) {
  const input = $(`#${id}`), label = () => { $(`#${id}out`).textContent = text(Number(input.value)); };
  input.value = store.settings[id]; label(); input.addEventListener('input', () => { store.set({ [id]: Number(input.value) }); label(); });
}

function draw() {
  const runs = all(); $('#none').hidden = runs.length > 0;
  $('#runs').innerHTML = runs.map((r) => `<tr><td>${r.game}</td><td>${r.place}</td><td>${r.name}</td><td>${r.score.toLocaleString('en-US')}</td><td>${new Date(r.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td><td><button class="btn small" data-id="${r.id}">Remove</button></td></tr>`).join('');
}
$('#runs').addEventListener('click', (e) => {
  const id = e.target.dataset.id, run = id && all().find((r) => r.id === id);
  if (run && confirm(`Remove ${run.name} with ${run.score.toLocaleString('en-US')}? This can’t be undone.`)) { store.remove(id); draw(); }
});
$('#fresh').addEventListener('click', () => { if (confirm('Start an empty board now? Earlier scores stay in the download.')) { store.newBoard(); draw(); } });
$('#save').addEventListener('click', () => {
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([store.csv()], { type: 'text/csv' })), download: 'smashpot-scores.csv' });
  link.click(); URL.revokeObjectURL(link.href);
});
addEventListener('storage', draw); draw();
const pool = await loadRounds();
$('#data').textContent = pool.real ? `Beat the pros is using ${pool.rounds.length} real rounds won by ${pool.rounds[0].team}.` : 'Beat the pros is using made-up rounds. To use real ones, follow “Real rounds” in the README.';
