# Cloud Cover

A 90-second puzzle for an event booth. Draw one route for your squad of three, drop up to two clouds to block the lamps, then watch them run. Everyone gets the same five boards on the same day, so the leaderboard is fair.

**Claude, an AI, built this game**: the design, code, drawing, sound and tests. See [METHODOLOGY.md](METHODOLOGY.md) for how, and [JETBRAINS_LOG.md](JETBRAINS_LOG.md) for what WebStorm was used for.

**[Play it online](https://cloud-cover-game.netlify.app)** or **[watch the demo video](https://youtu.be/XUzRVO1O0Pk)** (played by a script).

## How to play

1. **Plan, 12 seconds.** Drag from the squad to the green ring. Tap to drop a cloud, drag a cloud to move it, tap it again to lift it. Press Go, or wait for the timer.
2. **Run.** You can only watch. A runner who stays in the light for 0.35 seconds is out. Clouds fade after 6 seconds.
3. **Score.** 200 points for each runner home, plus a speed bonus and 40 for each unused cloud. If nobody gets home, the board scores 0.

It works with touch or a mouse, in portrait and landscape.

## Run it

You need [Node.js](https://nodejs.org). There is nothing to install and no internet is needed.

```
node serve.js
```

Then open http://localhost:4173. For another port, use `node serve.js 8080`. Opening `index.html` by double-clicking does not work, because browsers do not load JavaScript modules that way.

## At a booth

- A demo plays while nobody is at the screen. It uses its own boards, so it never shows today's answers.
- The game goes back to the start after 20 seconds of waiting for a visitor.
- Scores stay in the browser on that device, one top ten per day.
- Staff: hold the title "Cloud Cover" for two and a half seconds to clear today's scores.

## Run the tests

```
node --test
```

There are 17 tests. The slowest makes and solves 30 days of boards, and takes about 40 seconds on the laptop used here.

## Files

| Path | What it does |
| --- | --- |
| `src/rules.js` | Movement, sight, clouds and scoring |
| `src/maps.js` | Makes each day's boards and proves each can be solved |
| `src/game.js` | Phases, timers, the demo and idle reset |
| `src/view.js`, `src/draw.js` | Screen geometry and all the art |
| `src/sound.js` | All the sound, made in code |
| `src/main.js` | Input, panels and the frame loop |
| `src/boards.js`, `src/board-worker.js` | Make boards in the background |
| `src/leaderboard.js` | Today's scores on this device |

MIT licence, see [LICENSE](LICENSE).
