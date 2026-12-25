# Cloud Cover: booth mini game (Cloud9 x JetBrains, Category 3)

*This is the plan written on 23 December 2026, before the game screen existed. What really happened, including what was not done in WebStorm, is in [METHODOLOGY.md](METHODOLOGY.md).*

**Pitch.** You are the caller. You get a few seconds to read a board, draw one route with a finger, drop up to two clouds to block the watchers' sight, then watch your squad of three run it. Five boards, about 90 seconds, everyone on the same boards that day.

**The problem it solves.** A booth needs a game that a passer-by understands in one look, that keeps a queue moving, and that gives a fair leaderboard. It must also run all day without internet or staff.

## Round
1. Plan, 12 seconds: drag from the squad to the goal, tap to place a cloud, tap a cloud to remove it.
2. Run, about 5 seconds: no control. A runner seen for 0.35 seconds is out. Clouds fade after 6 seconds.
3. Result, 3 seconds: 200 per runner home, plus speed, plus 40 per unused cloud.

## Done outside the IDE (say so in the entry)
Rules, daily board maker, solver and their tests, written by Claude in a cloud workspace on 23 December 2026.

## Planned for WebStorm (mostly built outside it instead)
- Drawing, original art, sound, touch and mouse input, plan timer.
- Booth mode: attract loop that plays the solver's answer, initials entry, today's leaderboard kept on the device, return to the start after 20 idle seconds, staff reset.
- Make boards while the previous one is played: the slowest of 150 took 0.8 seconds here.
- Use the IDE's inspections, debugger and test runner for real, and note what each found. The methodology write-up may describe only what happened.
