import { Store } from './store.js';

const $ = (s) => document.querySelector(s), store = new Store();

for (const [id, text] of [['sens', (v) => `${v}x`], ['volume', (v) => `${Math.round(v * 100)}%`]]) {
  const input = $(`#${id}`), label = () => { $(`#${id}out`).textContent = text(Number(input.value)); };
  input.value = store.settings[id]; label(); input.addEventListener('input', () => { store.set({ [id]: Number(input.value) }); label(); });
}

function draw() {
  const runs = store.board(); $('#none').hidden = runs.length > 0;
  $('#runs').innerHTML = runs.map((r, i) => `<tr><td>${i + 1}</td><td>${r.name}</td><td>${r.score.toLocaleString('en-US')}</td><td>${new Date(r.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td><td><button class="btn small" data-id="${r.id}">Remove</button></td></tr>`).join('');
}
$('#runs').addEventListener('click', (e) => {
  const id = e.target.dataset.id, run = id && store.board().find((r) => r.id === id);
  if (run && confirm(`Remove ${run.name} with ${run.score.toLocaleString('en-US')}? This can’t be undone.`)) { store.remove(id); draw(); }
});
$('#fresh').addEventListener('click', () => { if (confirm('Start an empty board now? Earlier scores stay in the download.')) { store.newBoard(); draw(); } });
$('#save').addEventListener('click', () => {
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([store.csv()], { type: 'text/csv' })), download: 'smashpot-scores.csv' });
  link.click(); URL.revokeObjectURL(link.href);
});
addEventListener('storage', draw); draw();
