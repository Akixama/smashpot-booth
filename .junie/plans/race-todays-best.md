---
sessionId: session-261230-211108-298j
---

# Requirements

### Outcome
- In both games, show the live points difference under the score against the best eligible run captured when play starts. Show `Level with Brisk Oak` for a tie.
- Show a score-card line reporting a win, loss, or tie and the final difference against that same captured run, including final bonuses.
- Hide both comparisons when there is no eligible recording, its seed differs, or the recording cannot be replayed; never show the race on the idle screen.
- Keep the player's simulation, inputs, score, recording, sounds, and rendering independent of the race. Add no packages, do not access `local/`, do not run the `lock` browser check, and do not commit.
- Log race setup and replay failures with `console.error` while allowing the player's run to continue.
- Make the live comparison about 24px and readable against the sky without overlapping the multiplier or streak bar.
- Use the score-card wording `You beat <name> by <difference>`, `<name> beat you by <difference>`, or `Level with <name>`.

# Technical Design

### Approach
`js/main.js` already selects modes through `MODES`, and `js/run.js` advances the live simulation and records one input per tick. `store.best(mode)` provides the current board leader and recorded inputs; pros recordings contain their own source rounds. Use the chosen separate helper to reconstruct an independent simulation, rather than replaying into the player's simulation or its `World`.

At live start, create the player simulation once, capture that mode's best before any score is saved, and accept it only when its seed matches the player's seed. Construct the replay with `MODES[mode].make(best.seed, best.rounds)` and a `DataView` respecting the recording's byte offset and length. Reject incomplete or malformed recordings safely. Do not initialize a race for attract-mode replays.

After each successful player tick, advance the replay once with `readTick`; do not route its events, audio, drawing, or recording through `Run`. It stops when its recording or simulation ends, retaining its final score if the player's run lasts longer. If replay initialization or stepping fails, disable the comparison without interrupting or altering the player run. The ordinary pause, countdown, catch-up, and abandonment paths therefore govern both simulations together.

The HUD compares scores at the same tick, using formatted absolute differences and an explicit tie. On the score card, compare the player's final score to the captured best's saved final score, not a freshly queried best or a potentially unfinished replay: pros recordings may have a different duration, and saving can replace the best. This preserves the original opponent even if names or board rankings change during play.

### Interfaces
- `createRace(mode, seed, best)` returns a race or `null`; it validates eligibility and owns the separate replay simulation and recorded inputs.
- The race exposes a one-tick advance and the captured opponent name, final score, and current replay score; failure disables the race.
- `Run` receives an optional race and passes its surviving captured comparison to the completion callback; `main.js` renders the final comparison before or independently of `store.add()`.

### Files
- Add `js/race.js` for isolated replay and comparison logic.
- Update `js/main.js` and `js/run.js` for race lifecycle, tick synchronization, and completion data.
- Update `index.html` and `css/game.css` for the live and result comparison lines.
- Add `tests/race.test.mjs` and extend `tests/browser.mjs` for both game paths. Existing `js/store.js`, `js/modes.js`, and `js/sim.js` supply the current contracts; no storage or simulation format change is needed.

### Flow
```mermaid
graph LR
  Store --> Main
  Main --> Run
  Main --> Race
  Run --> PlayerSim
  Run --> Race
  Race --> ReplaySim
  Run --> HUD
  Run --> ScoreCard
```

# Testing

### Automated checks
- Unit-test both modes with deterministic recordings, verifying replay progress and score at matching ticks, final bonuses, ties, different durations, valid typed-array offsets, and saved pros rounds.
- Drive the production `Run.step()` path with identical player inputs with and without a race; assert identical scores, reports, and recorded bytes. Exercise pause/countdown, replay exhaustion or failure, absent and wrong-seed bests, and reset behavior.
- Extend the existing browser scenarios to check both games' no-best and eligible-best displays, live changes, final comparison against the pre-save leader, and no stale comparison on idle or a new run.
- Run `npm test`, `node tests/browser.mjs play`, and `node tests/browser.mjs pros`. Set `MADE_UP=1` for both browser commands so the server does not inspect or open `local/`; never run `node tests/browser.mjs lock`.

# Delivery Steps

### ✓ Step 1: Build isolated best-run replay
An eligible best recording can be replayed independently one tick at a time.

- Add `js/race.js` using `MODES`, `readTick`, and the saved rounds, with seed and recording validation.
- Isolate replay failures and handle different replay lengths without affecting the player.
- Add deterministic helper tests for both modes, matching ticks, offsets, invalid recordings, and final bonuses.

### ✓ Step 2: Connect race to live play
The live score shows the changing difference without modifying the player's run.

- Capture the current best in `js/main.js` when starting a live game and pass an optional race into `Run`.
- Advance the helper alongside player ticks in `js/run.js` and render the live line using `index.html` and `css/game.css`.
- Test the production tick path with and without a race for identical scores, reports, and recording bytes; cover countdown, pause, failure, and idle reset.

### ✓ Step 3: Show final comparison and verify flows
The score card compares the completed player run with the opponent captured at the start.

- Pass the captured comparison through run completion and render win, loss, and tie outcomes using the saved final opponent score.
- Extend `tests/browser.mjs` to cover the live and result displays for both games, including a best score replaced on save.
- Run `npm test` and the requested `play` and `pros` browser checks with `MADE_UP=1`; do not run `lock` or access `local/`.

### ✓ Step 4: Surface failures and polish comparison display
Race failures remain visible in diagnostics, and both comparison displays use the requested styling and wording.

- Log each of the two race helper failures and the race-creation failure without interrupting player play; test both helper failure paths.
- Increase live comparison text to about 24px with readable contrast and keep it in normal layout flow above the multiplier and streak bar.
- Update final comparison wording and strengthen unit/browser assertions to exact outcomes and HUD layout.
- Run `npm test` and the requested `play` and `pros` browser checks with `MADE_UP=1`; do not run `lock` or access `local/`.