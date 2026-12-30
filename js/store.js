// Scores live in this browser, on this computer. Both screens read the same place, so the
// second screen needs no server and no network.
const RUNS = 'smashpot-booth.runs', BEST = 'smashpot-booth.best', SETTINGS = 'smashpot-booth.settings';
const bestOf = (mode) => (mode === 'aim' ? BEST : `${BEST}.${mode}`);
const DEFAULTS = { sens: 1, volume: 0.6, since: 0 };
const KEEP = 6000; // about 1.3 MB, well inside what browsers allow

export class Store {
  constructor(box = localStorage, clock = () => new Date()) { this.box = box; this.clock = clock; }

  read(key, empty) {
    const text = this.box.getItem(key);
    if (text === null) return empty;
    try { return JSON.parse(text); } catch {
      // Keep the damaged copy for someone to look at, and say so, rather than quietly losing scores.
      this.box.setItem(`${key}.damaged`, text); this.box.removeItem(key);
      this.problem = 'The saved scores were damaged. A copy was kept and a new board was started.';
      return empty;
    }
  }

  get settings() { return { ...DEFAULTS, ...this.read(SETTINGS, {}) }; }
  set(changes) { this.box.setItem(SETTINGS, JSON.stringify({ ...this.settings, ...changes })); }

  get all() { return this.read(RUNS, []); }
  dayStart() { const d = this.clock(); d.setHours(0, 0, 0, 0); return d.getTime(); }
  get from() { return Math.max(this.dayStart(), this.settings.since); }

  // The current board of one game, best first. On a tie, whoever got there first stays ahead.
  board(mode = 'aim') { const from = this.from; return this.all.filter((r) => r.at >= from && (r.mode ?? 'aim') === mode).sort((a, b) => b.score - a.score || a.at - b.at); }

  // Everyone gets the same courtyard and the same pots all day.
  seed() { const d = this.clock(); return Math.imul(d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(), 2654435761) >>> 0; }

  // rounds are only for Beat the pros, so that the recording still plays if the match data changes.
  add(run, log, rounds) {
    const saved = { ...run, id: `${this.clock().getTime().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, at: this.clock().getTime() };
    const runs = this.all; runs.push(saved);
    this.box.setItem(RUNS, JSON.stringify(runs.slice(-KEEP)));
    const board = this.board(run.mode), place = board.findIndex((r) => r.id === saved.id) + 1;
    if (place === 1) this.box.setItem(bestOf(run.mode ?? 'aim'), JSON.stringify({ id: saved.id, seed: run.seed, name: run.name, score: run.score, log: toText(log), rounds }));
    return { ...saved, place, of: board.length, others: board.filter((r) => r.id !== saved.id) };
  }

  rename(id, name) {
    this.box.setItem(RUNS, JSON.stringify(this.all.map((r) => (r.id === id ? { ...r, name } : r))));
    for (const mode of ['aim', 'pros']) { const best = this.read(bestOf(mode), null); if (best?.id === id) this.box.setItem(bestOf(mode), JSON.stringify({ ...best, name })); }
  }

  remove(id) { this.box.setItem(RUNS, JSON.stringify(this.all.filter((r) => r.id !== id))); for (const mode of ['aim', 'pros']) if (this.read(bestOf(mode), null)?.id === id) this.box.removeItem(bestOf(mode)); }

  // The recording of the best run, as long as it is still the best on this board.
  best(mode = 'aim') { const b = this.read(bestOf(mode), null), top = this.board(mode)[0]; return b && top && b.id === top.id ? { ...b, log: toBytes(b.log) } : null; }

  // Starts an empty board without deleting anything.
  newBoard() { this.set({ since: this.clock().getTime() }); }

  csv() {
    const cell = (v) => (v === null || v === undefined ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
    const rows = this.all.map((r) => [new Date(r.at).toISOString(), r.name, r.score, r.kills, r.streak, r.report.track, r.report.swap, r.report.flick, r.report.plant, r.mode ?? 'aim', r.report.first, r.report.ahead]);
    return [['time', 'name', 'score', 'smashed', 'best_streak', 'tracking_percent', 'switching_ms', 'flicks_ms', 'precision_percent', 'game', 'first_percent', 'ahead_ms'], ...rows].map((r) => r.map(cell).join(',')).join('\n');
  }
}

export function toText(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); }
export function toBytes(text) { return Uint8Array.from(atob(text), (c) => c.charCodeAt(0)); }
