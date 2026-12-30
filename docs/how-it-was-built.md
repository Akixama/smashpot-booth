# How it was built

## Who did what

Akixama chose the game, decided what this edition should be, and directs and reviews the work. Claude Code, an AI coding
agent, wrote most of the code and the tests under that direction. Commits it worked on carry its name as co-author.
Junie, the JetBrains agent, planned and wrote the live race against today's best run.

This edition grew out of Smashpot, a full first-person shooter by the same author from December 2026. The look, the 3D
drawing code and the idea of a repeatable game core come from there. The three aim tests, the mouse-only controls, the
booth loop, the second screen, the staff page, the aim report and the browser tests were made for this edition.

## How the work went

1. **Cut it down.** The original needs a keyboard, a server and an account. A stranger at a booth has none of those and
   no patience for a tutorial. Walking, jumping, health and accounts went. Standing still and aiming stayed.
2. **Make the game core repeatable.** `js/sim.js` never uses the clock, `Math.random` or `Math.sin`, because those
   differ between browsers. The same mouse movements always give the same run. That is what lets the idle screen play
   back today's best run from a 27 KB recording.
3. **Balance it with numbers first.** A scripted player runs at different skill levels, and the results decide the
   speeds and group sizes.
4. **Test it in a real browser.** `tests/browser.mjs` opens Edge or Chrome, plays whole runs with mouse events, and
   checks both screens.
5. **Look at it.** Every screen was checked by eye from pictures the browser test takes.
6. **Add Beat the pros.** Aim trainers are common, and Cloud9 published real match data for this hackathon. So a second
   game asks a question only that data can answer: could you have got there before the pro did? It reuses the same
   repeatable core, so its best runs can be played back too.
7. **Keep the data private.** The licence forbids sharing the data or anything made from it. The tool that reads it runs
   on
   the player's own computer, writes to a folder git ignores and prints only totals. The tests use a tiny made-up match.
8. **Give everybody a rival.** Junie built a live race against today's best run, in both games.
   [How Junie built it](junie.md) has the plan, the failed test and what the review changed.

## What testing caught

| What went wrong                                               | How it showed up                                                                        | What changed                                                                          |
|---------------------------------------------------------------|-----------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------|
| The Switching time was the same for every player              | The scripted players all got 567 ms. That was the tool's reload time, not the player's. | The tools now reload faster than a hand can move, and a test guards it                |
| About 1 courtyard in 400 had nowhere for pots to appear       | Trying hundreds of days in a row                                                        | Poor courtyards are skipped, and a test covers five years of days                     |
| Pots that reached you blocked the whole view                  | Pictures of a run                                                                       | A small puff of soil instead                                                          |
| The second screen cut off the lower places                    | Pictures of a full board                                                                | A new layout, and a test that every row can be seen                                   |
| The idle-screen player kept shooting a wall                   | One day scored far lower than the others                                                | It now aims at the part of the pot it can see                                         |
| The walk-away test failed now and then                        | The real mouse on the desk was leaking into the test browser                            | The test now ignores the real mouse. The game was right.                              |
| Pots in Beat the pros were hard to find in time               | Pictures of a run                                                                       | A ring closes on each pot, and arrows point at pots off the screen                    |
| Pots were still rising while the pro was already aiming       | A frozen picture of two shots on the way                                                | They come up three times faster in this game                                          |
| On a very busy computer the browser refused to hold the mouse | The browser test, with several browsers open at once                                    | The game asks for the mouse before doing anything else, and asks again on every click |

## JetBrains tools

WebStorm 2026.3.2 with **Junie**: planned the live race, wrote it and its tests, ran the checks, and fixed what the review
found. The whole story is in [How Junie built the live race](junie.md), and its plan is in `.junie/plans`.

IntelliJ IDEA 2025.2.3 (Community Edition):

- **Project setup.** The `.idea` and `.run` folders are in the repository. Open the folder in a JetBrains IDE and the
  six run configurations are ready: start the booth, unit tests, play each game in a browser, 40 runs in a row, and read
  the match data.
  Third-party code is excluded, and the project has its own dictionary.
- **Code inspection from the command line**, with grammar and spelling checks on, over the pages, settings and
  documents:

  ```
  inspect.bat <project> .idea/inspectionProfiles/Project_Default.xml <results> -v1 -format json
  ```

  An early run reported nothing, which looked too good. A copy with planted mistakes showed that the inspection works
  and that the first result came from a stale cache. The clean run then found four badly formatted tables in these
  documents.
- **The formatter from the command line** (`format.bat`) fixed those tables.

The Community Edition does not understand JavaScript, so it has not checked the game code itself.
