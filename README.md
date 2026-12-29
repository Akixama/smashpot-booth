# Smashpot, booth edition

A 90-second aim trainer for event booths. You stand on a terrace, angry flower pots come at you, and you smash them. It
takes one mouse and no explaining. When the run ends you get a score, a place on today's board, and four numbers about
your aim.

![A run in progress](docs/run.jpg)

## Start it

You need [Node.js](https://nodejs.org) 22 or newer. There is nothing to install and it never uses the internet.

```
git clone https://github.com/Akixama/smashpot-booth
cd smashpot-booth
node serve.mjs
```

Then open <http://localhost:4310>.

## Set it up at a booth

1. Open <http://localhost:4310/staff.html> and set the mouse speed and the sound.
2. Open the game and the second screen from that page. Drag the second screen to the other monitor and press F11 in both
   windows.
3. Leave it alone. It runs itself all day.

Both windows must be in the same browser on the same computer. The scores live in that browser, so no Wi-Fi is needed.

| When this happens                 | It does this                                                                      |
|-----------------------------------|-----------------------------------------------------------------------------------|
| Nobody is playing                 | Plays back today's best run, exactly as it was played                             |
| A run ends                        | Shows the score for 25 seconds, then goes back to the idle screen                 |
| Somebody walks away in the middle | Goes back to the idle screen after 15 seconds and saves nothing                   |
| Somebody presses Esc              | Pauses until the next click                                                       |
| It is midnight                    | Starts a new board and a new courtyard, and keeps the old scores for the download |

Players never type. Each one gets a name such as Calm Fern and a pot drawn from it, so there is nothing rude to check
and nothing personal to store.

## What it measures

| Test                  | Tool                 | What you see                                          |
|-----------------------|----------------------|-------------------------------------------------------|
| Tracking, 30 seconds  | Rake, hold to fire   | How many of your shots hit                            |
| Switching, 30 seconds | Spade, wide shot     | Time from one smash to your next hit                  |
| Flicks, 30 seconds    | Stake, one shot each | Time from a pot popping up to smashing it             |
| All three             |                      | How often you hit the plant, which does double damage |

The tools reload faster than a hand can move, so the times are yours and not the tool's. Everyone who plays on the same
day gets the same courtyard.

![The score screen](docs/score.jpg)

The second screen shows the board, the best aim of the day, and the live score of whoever is playing. These are made-up
test scores:

![The second screen](docs/board.jpg)

## Check it

```
npm test                       # 25 unit tests
node tests/browser.mjs play    # plays whole runs in Edge or Chrome, with both screens open
node tests/browser.mjs soak    # 40 runs in a row, looking for leaks
node tests/browser.mjs fps     # how smoothly it draws on your computer
```

The browser test uses a throwaway browser profile, so it never touches real scores. It also fails if any page asks the
internet for anything.

## Where things are

| File                         | What it does                                                              |
|------------------------------|---------------------------------------------------------------------------|
| `js/sim.js`                  | The whole game with no drawing. The same inputs always give the same run. |
| `js/world.js`                | Draws it with three.js                                                    |
| `js/run.js`                  | One run: mouse in, 60 steps a second, picture out                         |
| `js/main.js`                 | The booth loop: idle, run, score, idle                                    |
| `js/store.js`                | Scores, days and the download                                             |
| `js/report.js`               | The four aim numbers                                                      |
| `js/board.js`, `js/staff.js` | The second screen and the staff page                                      |

[How it was built](docs/how-it-was-built.md) says who did what, and with which tools.

## Licence

[MIT](LICENSE). It includes [three.js](vendor/three/LICENSE) (MIT) and the [Bricolage Grotesque](vendor/fonts/LICENSE)
font (SIL Open Font License). Every picture, model and sound in the game is made by its own code.
