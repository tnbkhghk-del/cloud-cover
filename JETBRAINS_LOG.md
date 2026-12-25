# What JetBrains tools were really used for

Tool: WebStorm 2026.3.2 (build WS-263.9005.87) on Windows 11. All entries are from 25 December 2026.

## How the code was written
Claude, an AI, wrote the code with its own file tools, not in WebStorm's editor. The rules, board maker and their tests came first, from a cloud workspace (see DESIGN.md). WebStorm was used to open the project, and its command line tools to inspect and format the code.

## Entries

1. **Project opened in WebStorm.** It created the `.idea` folder. No code was written in this session.
2. **Command-line inspection, first try: failed.** `bin\inspect.bat` stopped with "Start Failed ... `.port`: The file cannot be accessed by the system". It had been started from inside another app's shell. Nothing was inspected.
3. **Inspection run 1, from a normal terminal: worked.** Default profile, whole project. What it found and what was done:
   - `serve.js`: "'throw' of exception caught locally". Fixed: refused requests now get a direct 404 answer.
   - `src/sound.js`: "Unused property muted". Fixed: the property was removed.
   - `src/main.js`: the `emit` callback takes a name, but its default in `src/game.js` declared no parameters. The default was changed to declare them.
   - `src/main.js`: "Duplicated jQuery selector", four times. The project has no jQuery; the helper was called `$`. It was renamed `byId`.
   - `src/style.css`: four "never used" selectors. Kept: the class names are set from JavaScript.
   - `serve.js`: `process` and `listen()` unresolved. Kept: they are part of Node, and the server runs.
   - `DESIGN.md`: two spelling and style notes. Left as they are.
   - One finding was in a temporary test script that has since been deleted.
4. **Inspection run 2, after the fixes.** The `serve.js` exception finding was gone. The `muted`, jQuery and `emit` findings were still listed, although a text search showed that `muted` and `$` were no longer in the code. The reason was not established; an out-of-date index is possible.
5. **Inspection run 3, after later fixes to the game.** Same list as run 2.
6. **Formatter, check only.** `bin\format.bat -dry -r -allowDefaults -m '*.js,*.css,*.html'` on the project. It changed nothing and reported that all 15 files it checked needed reformatting to WebStorm's default style.
7. **Formatter, real run.** `bin\format.bat -allowDefaults` on 12 files: `index.html`, `serve.js`, the nine files in `src` written on 25 December, and `test/game.test.js`. WebStorm reported 12 scanned and 12 formatted. A comparison with a copy made beforehand showed that only spacing and line breaks changed. `src/rules.js`, `src/maps.js` and `test/rules.test.js` were left out on purpose, so that they stay exactly as first written. All 17 tests passed afterwards.
8. **Inspection run 4, on the formatted code.** `bin\inspect.bat <project> -e <results folder> -v2 -format json`. Ten findings:
   - The `muted`, jQuery and `emit` findings from runs 2 and 3 were gone.
   - `src/style.css`: five "never used" selectors. Kept: the class names are set from JavaScript.
   - `serve.js`: `process` and `listen()` unresolved. Kept: they are part of Node, and the server runs.
   - `DESIGN.md` and `README.md`: three spelling and style notes, two of them about the British spelling "licence". Left as they are.

   No code was changed after this run.

## Not used
- **WebStorm's editor.** All the code was written outside it.
- **WebStorm's debugger.**
- **WebStorm's test runner.** Tests were run with `node --test` in a terminal: 17 of 17 passed.

## Found without WebStorm
- Playing the game in a browser showed runners keeping their alarm ring after reaching the goal, and the result card hiding the place where a runner was caught. Both were fixed.
- A unit test showed that an abandoned game never returned to the start, because the idle clock reset with each new screen. Fixed.
