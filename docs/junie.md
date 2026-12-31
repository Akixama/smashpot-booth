# How Junie built the live race

Smashpot already saved a recording of today's best run and played it back while nobody was at the booth. So why not let
the next visitor race it? That is the feature Junie, the coding agent in JetBrains IDEs, planned and built in WebStorm
on 30 December 2026.

![Racing today's best run, in a made-up round](race.jpg)

From the second player of the day, everybody has a named rival. The line under the score says how far ahead or behind
they are, and the score card says who won and by how much.

## Who did what

| Who     | Part                                                                                                                                                                                   |
|---------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Akixama | Directed the project, ran the Junie session in WebStorm and gave the go-ahead to build. Used Claude Code to draft the two messages, review the plan and the code, and make a final fix |
| Junie   | Read the code, planned the feature, wrote it and its tests, and ran the checks                                                                                                         |

Two agents on one feature sounds like too many. It worked because they had different jobs: one built, and the other only
looked for faults.

## 1. Ask for a plan first

The first message gave Junie the goal, the files to start from, and the limits: no packages, no commits, and stay out of
the folder with the licensed match data. It ended with "Show me your plan first."

Junie read the code and asked one question: should the race live inside the existing `Run` class, or on its own? It drew
both.

![Junie's question, with a diagram of each design](junie-choice.jpg)

We picked the separate helper, because it can be tested without a screen. The plan also covered three things the message
never mentioned:

- The bonus at the end of a run has to count for both sides.
- A recording of Beat the pros has to be replayed with the rounds it was played on.
- The rival has to be chosen before the new score is saved, or a new best would be compared with itself.

[The whole plan](../.junie/plans/race-todays-best.md) is in this repository.

## 2. Build it and test it

Junie wrote [`js/race.js`](../js/race.js), connected it to both games, and wrote the tests. One of them plays the same
run with and without a race, and checks that the score, the aim report and every recorded byte are the same.

Then it asked before each browser test. The first full test of Beat the pros failed. Junie read the failure, saw that
the race was right and the test still expected one saved score where there were now two, corrected the numbers and ran it
again.

![Junie explains the failed test and asks to run it again](junie-test.jpg)

## 3. Review it like anybody's code

All the tests passed, and the review still found things to change:

| What the review found                                             | Who fixed it              | What changed                                                          |
|-------------------------------------------------------------------|---------------------------|-----------------------------------------------------------------------|
| If the race broke, it disappeared without a word                  | Junie                     | Three errors that were swallowed are now logged. The player plays on. |
| The live line was too small to read against the sky               | Junie                     | 16 pixels became 24, on a dark background                             |
| "Win — 14,299 points ahead of Velvet Mint" is a mouthful          | Junie                     | "You beat Velvet Mint by 14,299"                                      |
| A replay that ended on the wrong score still disappeared silently | Akixama, with Claude Code | It is logged too, with a test                                         |

The size of the text only showed up in a picture of the game. No test would have caught it, so Junie added one that
measures it.

## What came out

- One new file of about 50 lines, and small changes to the files around it
- 10 more unit tests, from 38 to 48, and both browser tests extended to race a rival
- No new packages, and no change to how the game scores or records a run
- About 50 minutes from the first message to Junie's last passing check, including the time Junie spent waiting for a yes

## What we would tell the next team

- **Ask for the plan first.** Changing a plan takes a sentence. This one also found the three traps above before any
  code existed.
- **Say what must not change.** "The race must never change the player's own run, score or recording" became the most
  useful test.
- **Passing tests are not the end.** Read the changes and look at the screen. That is where the hidden errors and the
  tiny text were.

Not done yet: scripted players have raced each other many times, but no visitor at a real booth has.

## The two messages

<details>
<summary>The first message</summary>

```text
Add a live race against today's best run, in both games.

Everyone plays the same seed all day, and store.best(mode) already returns the recording of today's best run. While a person plays, step a second, invisible copy of the game with that recording, in time with theirs, and show how far ahead or behind they are.

- Under the score, show for example "340 ahead of Brisk Oak" or "120 behind Brisk Oak", updated as they play.
- Show nothing if there is no best run today, if its seed is different, or on the idle screen.
- On the score card, add one line saying whether they beat that run and by how much.
- The race must never change the player's own run, score or recording.

Start with js/run.js, js/main.js, js/store.js, js/modes.js and readTick in js/sim.js. Match the existing code style. Add no packages. Do not open or change anything in local/, because it holds licensed match data.

Add unit tests in tests/, including one that proves a run scores the same with and without a race. Then run npm test, node tests/browser.mjs play and node tests/browser.mjs pros. Never run node tests/browser.mjs lock. Do not commit. Show me your plan first.
```

</details>

<details>
<summary>The second message, after the review</summary>

```text
Good work. I reviewed the changes and want three small fixes:

1. Never hide a failure. The two catch blocks in js/race.js and the one around createRace in js/main.js swallow the error. Log each one with console.error and a short message saying the race was turned off. The player's run must still carry on. Test the two in js/race.js.
2. The live race line under the score is too small to read during play. Make it about 24px and easy to read against the bright sky. It must not overlap the multiplier or the streak bar.
3. Change the score card wording to "You beat Brisk Oak by 300", "Brisk Oak beat you by 300" and "Level with Brisk Oak". Update the tests to match without weakening any check.

Then run npm test, and the play and pros browser checks with MADE_UP=1. Never run the lock check. Do not open local/. Do not commit.
```

</details>
