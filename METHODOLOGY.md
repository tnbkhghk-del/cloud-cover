# Methodology

Claude, an AI made by Anthropic, designed, wrote and tested this game at the entrant's direction. The entrant chose to enter, approved building the game and approved installing the WebStorm trial. No person wrote the code.

## Design

A booth game has to make sense at a glance, keep a queue moving and give a fair leaderboard. That led to four decisions:

- **One idea.** Lamps see, walls and clouds block. The light on screen is the whole rulebook.
- **Plan, then watch.** Twelve seconds of planning and a few seconds of running keep a game to about 90 seconds.
- **The same boards for everyone.** The date sets the day's five boards. The rules use no randomness, so the same plan always gets the same score.
- **No impossible boards.** The board maker keeps a board only if the direct route fails and its solver has brought all three runners home.

## Build

1. **Rules first, 23 December 2026.** Claude wrote the rules, the board maker, the solver and nine tests in a cloud workspace, before there was anything to see.
2. **The game, 25 December 2026.** On the entrant's laptop, Claude wrote the drawing, sound, input, booth features and eight more tests. It used its own file tools, **not WebStorm's editor**.

It is plain JavaScript with a canvas: no libraries, image files, audio files or network calls. Boards are made in a background worker so the screen does not wait for them.

## Checks

- **Tests:** all 17 pass. One checks that the light drawn on screen matches the light the rules use. Another plays five boards through the real game and compares the score with the rules.
- **Play:** full games in a browser at 390 x 844 with simulated touch and at 800 x 450 with simulated mouse input gave the same score. At 1920 x 1080, planning was tried with mouse input.
- **What the checks caught:** an abandoned game that never returned to the start, an alarm ring that stayed on runners who were home, and a result card that hid where a runner was caught. All three were fixed.
- **Not checked:** a physical touchscreen, a real booth or real visitors. Nobody has judged the sound by ear.

## What WebStorm was used for

- **Code inspection,** from its command line. It led to four small fixes: an exception thrown and caught in the same function, an unused property, a callback declared without its parameters, and a helper named `$` that looked like jQuery.
- **Code formatting,** from its command line, on the 12 code files written on 25 December. Only spacing and line breaks changed.
- **Opening the project,** which created the `.idea` folder.

WebStorm's editor, debugger and test runner were not used. The tests ran with Node in a terminal. [JETBRAINS_LOG.md](JETBRAINS_LOG.md) lists each run, including the one that failed and the findings that stayed.
