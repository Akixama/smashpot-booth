// Turns Cloud9's hackathon match data into rounds for "Beat the pros".
//   node tools/rounds.mjs [team]      reads every match found in val/ of the data folder
// The data folder is ../stl-hackathon-2026-grid-starter, or set STL_DATA_DIR. The result goes to local/rounds.json,
// which git ignores, because the data licence does not allow sharing it. This prints totals only, for the same reason.
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createZstdDecompress } from 'node:zlib';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WANT = /"(series-!?started-game|game-!?started-round|round-ended-freezetime|player-!?killed-player|team-!?won-round)"/;

// Reads one match, line by line, and gives back the rounds `team` won with 4 or 5 kills.
export async function readMatch(lines, team) {
  const rounds = []; let us = null, map = '', versus = '', game = '', round = null;
  for await (const line of lines) {
    if (!WANT.test(line)) continue; // most lines are not needed, and reading them all takes minutes
    const { occurredAt, events } = JSON.parse(line), at = Date.parse(occurredAt);
    for (const e of events) {
      const { actor, target } = e;
      switch (e.type) {
        case 'series-started-game': {
          const teams = actor.state.teams; us = teams.find((t) => t.name === team)?.id ?? null; versus = teams.find((t) => t.id !== us)?.name ?? ''; game = target.id; round = null; break;
        }
        case 'series-!started-game': for (const r of rounds) if (r.game === target.id) r.undone = true; round = null; break;
        case 'game-started-round': map = actor.state.map?.name ?? map; round = { game, id: target.id, map, versus, live: null, kills: [] }; break;
        case 'game-!started-round': case 'team-!won-round': for (const r of rounds) if (r.game === game && r.id === target.id) r.undone = true; if (e.type === 'game-!started-round') round = null; break;
        case 'round-ended-freezetime': if (round) { round.live = at; round.kills = []; } break;
        case 'player-killed-player': {
          const a = actor.state.game?.position, b = target.state.game?.position;
          if (round?.live && us && actor.state.teamId === us && target.state.teamId !== us && a && b) round.kills.push({ at, by: actor.state.name, over: target.state.name, a, b });
          break;
        }
        case 'player-!killed-player': if (round) { const i = round.kills.findLastIndex((k) => k.by === actor.state.name && k.over === target.state.name); if (i >= 0) round.kills.splice(i, 1); } break;
        case 'team-won-round': if (round && actor.id === us && round.kills.length >= 4 && round.kills.length <= 5) rounds.push(round); round = null; break;
      }
    }
  }
  return rounds.filter((r) => !r.undone).map((r) => ({ team, versus: r.versus, map: r.map, kills: turn(r.kills) }));
}

// Keeps the shape of the fight, seen from where the team stood: side is -1 (far left) to 1, away is 0 (nearest) to 1.
export function turn(kills) {
  const mean = (of) => ({ x: kills.reduce((n, k) => n + k[of].x, 0) / kills.length, y: kills.reduce((n, k) => n + k[of].y, 0) / kills.length });
  const from = mean('a'), to = mean('b'), l = Math.hypot(to.x - from.x, to.y - from.y), fx = l > 1 ? (to.x - from.x) / l : 1, fy = l > 1 ? (to.y - from.y) / l : 0;
  const seen = kills.map((k) => { const x = k.b.x - from.x, y = k.b.y - from.y; return { ahead: x * fx + y * fy, side: y * fx - x * fy }; });
  const near = Math.min(...seen.map((s) => s.ahead)), deep = Math.max(800, Math.max(...seen.map((s) => s.ahead)) - near), wide = Math.max(800, ...seen.map((s) => Math.abs(s.side))); // at least 8 metres, so a tight fight stays tight
  const short = (v) => Math.round(v * 1000) / 1000;
  return kills.map((k, i) => ({ at: k.at - kills[0].at, by: k.by, side: short(seen[i].side / wide), away: short((seen[i].ahead - near) / deep) }));
}

async function main() {
  const root = fileURLToPath(new URL('..', import.meta.url)), data = process.env.STL_DATA_DIR ?? join(root, '..', 'stl-hackathon-2026-grid-starter'), team = process.argv[2] ?? 'Cloud9';
  if (!existsSync(join(data, 'val'))) throw new Error(`No match data in ${data}. Get it from https://github.com/cloud9esports/stl-hackathon-2026-grid-starter or set STL_DATA_DIR.`);
  const files = readdirSync(join(data, 'val')).filter((f) => /^events_\d+_grid\.jsonl\.zst$/.test(f)), rounds = [];
  for (const f of files) {
    const found = await readMatch(createInterface({ input: createReadStream(join(data, 'val', f)).pipe(createZstdDecompress()), crlfDelay: Infinity }), team);
    rounds.push(...found);
  }
  if (rounds.length < 7) throw new Error(`Only ${rounds.length} rounds for ${team} in ${files.length} matches. The game needs at least 7, so fetch more matches.`);
  mkdirSync(join(root, 'local'), { recursive: true });
  writeFileSync(join(root, 'local', 'rounds.json'), JSON.stringify({ notice: 'Made from GRID and Cloud9 data. Copyright (c) GRID eSports GmbH, Riot Games, Inc. and Cloud9 Esports, Inc. All rights reserved. For the Sky\'s The Limit 2026 hackathon only. Do not share.', rounds }));
  const spans = rounds.map((r) => r.kills.at(-1).at / 1000).sort((a, b) => a - b);
  console.log(`${rounds.length} rounds from ${files.length} matches, ${rounds.reduce((n, r) => n + r.kills.length, 0)} kills. First kill to last: ${spans[0].toFixed(1)} s at the fastest, ${spans[spans.length >> 1].toFixed(1)} s in the middle.`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
