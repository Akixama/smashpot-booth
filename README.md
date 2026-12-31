# Smashpot, booth edition

Two quick aim games for event booths. They take one mouse and no explaining. When a run ends you get a score, a place on
today's board, and four numbers about your aim.

**[Play it in your browser](https://akixama.github.io/smashpot-booth/)** ·
**[Watch the film](https://youtu.be/xc0Ta4x7MyI)** (2 minutes 19) ·
**[How Junie built the live race](docs/junie.md)**

You need a mouse. The online version uses made-up rounds.

Made for the Cloud9 x JetBrains "Sky's The Limit" hackathon, Category 3: Event Mini Game. Junie, the coding agent in
JetBrains IDEs, planned and wrote the live race against today's best run, in WebStorm. You can read
[its plan](.junie/plans/race-todays-best.md), [the code](js/race.js) and
[what the review changed](docs/junie.md#3-review-it-like-anybodys-code).

**Beat the pros** takes about a minute. It replays seven rounds that Cloud9 really won. Each pot stands for one kill: it
pops up in time with the real round, a blue ring closes on it, and when the ring touches it the pro takes the shot.
Smash
it first and the kill is yours.

![Beat the pros with made-up rounds, and two shots on the way](docs/pros.jpg)

**Aim trainer** takes 90 seconds. Angry flower pots come at you in three tests: tracking, switching and flicks.

![A run of the aim trainer](docs/run.jpg)

In both games you race today's best run. The game shows how far ahead or behind you are while you play.

![Racing today's best run in a made-up round](docs/race.jpg)

## Check it in 30 seconds

With [Node.js](https://nodejs.org) 22 or newer. There is nothing to install.

```
git clone https://github.com/Akixama/smashpot-booth
cd smashpot-booth
npm test
```

All 48 tests should pass. They cover the game, the scores, the match data tool and the live race.

## Start it

You need [Node.js](https://nodejs.org) 22 or newer. There is nothing to install and it never uses the internet.

```
git clone https://github.com/Akixama/smashpot-booth
cd smashpot-booth
node serve.mjs
```

Then open <http://localhost:4310>.

## Real rounds

The match data belongs to GRID, Riot Games and Cloud9, and its licence does not allow sharing it. So it is not in this
repository, and without it Beat the pros uses made-up rounds and says so on screen. To play the real ones:

1. Get the [official hackathon data](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter) and put it next
   to
   this folder. A few Cloud9 matches from `val/` are enough. Its licence applies to you too.
2. Run `node tools/rounds.mjs`. It keeps the rounds Cloud9 won with four or five kills and writes them to `local/`,
   which
   git ignores.
3. Reload the game. The staff page says which rounds it is using.

What is real: the match, the map, who got each kill, the time between kills, and roughly where each one happened. What
is
not: waits longer than two seconds are cut to two, the places are scaled to fit the courtyard, and each pot comes up 1.5
seconds before the pro's shot in the first round, down to 0.8 in the last.

This is a hackathon project. Cloud9, GRID and Riot Games do not own or endorse it.

## Set it up at a booth

1. Open <http://localhost:4310/staff.html> and set the mouse speed and the sound.
2. Open the game and the second screen from that page. Drag the second screen to the other monitor and press F11 in both
   windows.
3. Leave it alone. It runs itself all day.

Both windows must be in the same browser on the same computer. The scores live in that browser, so no Wi-Fi is needed.

| When this happens                 | It does this                                                                     |
|-----------------------------------|----------------------------------------------------------------------------------|
| Nobody is playing                 | Shows each game in turn, playing back its best run of the day                    |
| A run ends                        | Shows the score for 25 seconds, then goes back to the idle screen                |
| Somebody walks away in the middle | Goes back to the idle screen after 15 seconds and saves nothing                  |
| Somebody presses Esc              | Pauses until the next click                                                      |
| It is midnight                    | Starts new boards and a new courtyard, and keeps the old scores for the download |

Players never type. Each one gets a name such as Calm Fern and a pot drawn from it, so there is nothing rude to check
and nothing personal to store.

## What it measures

Beat the pros counts how many kills you got before the pro did, and how far ahead you were. The aim trainer has three
tests:

| Test                  | Tool                 | What you see                                          |
|-----------------------|----------------------|-------------------------------------------------------|
| Tracking, 30 seconds  | Rake, hold to fire   | How many of your shots hit                            |
| Switching, 30 seconds | Spade, wide shot     | Time from one smash to your next hit                  |
| Flicks, 30 seconds    | Stake, one shot each | Time from a pot popping up to smashing it             |
| All three             |                      | How often you hit the plant, which does double damage |

The tools reload faster than a hand can move, so the times are yours and not the tool's. Everyone who plays on the same
day gets the same courtyard and the same rounds. Each game has its own board.

![The score screen](docs/score.jpg)

The second screen shows the board, the best aim of the day, and the live score of whoever is playing. It follows the
game
being played and takes turns when nobody is. These are made-up test scores:

![The second screen](docs/board.jpg)

## Check it

```
npm test                       # 48 unit tests
node tests/browser.mjs play    # plays the aim trainer in Edge or Chrome, with both screens open
node tests/browser.mjs pros    # the same for Beat the pros
node tests/browser.mjs soak    # 40 runs in a row, looking for leaks
node tests/browser.mjs fps     # how smoothly it draws on your computer
```

The browser test uses a throwaway browser profile, so it never touches real scores. It also fails if any page asks the
internet for anything.

## Where things are

| File                         | What it does                                                              |
|------------------------------|---------------------------------------------------------------------------|
| `js/sim.js`                  | The whole game with no drawing. The same inputs always give the same run. |
| `js/pros.js`                 | Beat the pros, built on the same core                                     |
| `js/modes.js`                | The two games and what each one measures                                  |
| `js/rounds.js`               | Loads the real rounds, or makes some up                                   |
| `tools/rounds.mjs`           | Turns match data into rounds                                              |
| `js/world.js`                | Draws it with three.js                                                    |
| `js/run.js`                  | One run: mouse in, 60 steps a second, picture out                         |
| `js/main.js`                 | The booth loop: idle, run, score, idle                                    |
| `js/store.js`                | Scores, days and the download                                             |
| `js/race.js`                 | The live race against today's best run                                    |
| `js/report.js`               | The aim numbers                                                           |
| `js/board.js`, `js/staff.js` | The second screen and the staff page                                      |

[How it was built](docs/how-it-was-built.md) says who did what, and with which tools.
[How Junie built the live race](docs/junie.md) follows one feature from the first message to the last fix.

## Licence

[MIT](LICENSE). It includes [three.js](vendor/three/LICENSE) (MIT) and the [Bricolage Grotesque](vendor/fonts/LICENSE)
font (SIL Open Font License). Every picture, model and sound in the game is made by its own code.
