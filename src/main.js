// Joins the game to the page: input, panels, sound and the frame loop.
import {RULES, dist} from './rules.js';
import {createBoards} from './boards.js';
import {createGame, TIMES} from './game.js';
import {createLeaderboard} from './leaderboard.js';
import {createPainter} from './draw.js';
import {createSound} from './sound.js';

const byId = (id) => document.getElementById(id);
const STAFF_HOLD = 2500;

const storage = (() => {
    try {
        return window.localStorage;
    } catch {
        return null;
    }
})();
const sound = createSound();
const boards = createBoards(() => new Worker(new URL('./board-worker.js', import.meta.url), {type: 'module'}));
const game = createGame({
    boards, leaderboard: createLeaderboard(storage),
    // The attract loop runs all day, so it stays silent.
    emit: (name) => {
        if (game.phase !== 'attract') sound.play(name);
    },
});
const canvas = byId('field');
const painter = createPainter(canvas);

/* ---------- drawing a route and placing clouds ---------- */
let gesture = null;

canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || gesture) return;
    if (game.phase === 'attract') {
        game.start();
        return;
    }
    if (game.phase === 'result') {
        game.skipResult();
        return;
    }
    if (game.phase !== 'plan') return;
    const at = painter.toField(event.clientX, event.clientY);
    const end = game.route[game.route.length - 1];
    gesture = {id: event.pointerId, from: at, level: game.level, kind: 'tap', cloud: -1};
    if (dist(at, game.board.start) < 1) gesture.restart = true;
    else if (dist(at, end) >= 0.8) gesture.cloud = game.cloudAt(at);
    canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener('pointermove', (event) => {
    if (!gesture || event.pointerId !== gesture.id || gesture.level !== game.level) return;
    const at = painter.toField(event.clientX, event.clientY);
    if (gesture.kind === 'tap') {
        if (dist(at, gesture.from) < 0.35) return;
        gesture.kind = gesture.cloud >= 0 ? 'cloud' : 'route';
        if (gesture.kind === 'route' && gesture.restart) game.clearRoute();
    }
    if (gesture.kind === 'cloud') game.moveCloud(gesture.cloud, at);
    else game.drawTo(at);
});

canvas.addEventListener('pointerup', (event) => {
    if (!gesture || event.pointerId !== gesture.id) return;
    if (gesture.kind === 'tap' && gesture.level === game.level) game.toggleCloud(gesture.from);
    gesture = null;
});
canvas.addEventListener('pointercancel', () => {
    gesture = null;
});

/* ---------- buttons, keys and staff ---------- */
for (const type of ['pointerdown', 'pointermove', 'keydown']) {
    window.addEventListener(type, () => game.touch(), {capture: true, passive: true});
}
for (const type of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(type, sound.wake, {capture: true});
window.addEventListener('contextmenu', (event) => event.preventDefault());

byId('play').addEventListener('click', game.start);
byId('again').addEventListener('click', game.start);
byId('go').addEventListener('click', game.go);
byId('clear').addEventListener('click', game.clearRoute);
byId('save').addEventListener('click', game.saveInitials);
byId('leave').addEventListener('click', game.showDemo);
byId('mute').addEventListener('click', () => {
    const muted = sound.toggle();
    byId('mute').textContent = muted ? 'Sound off' : 'Sound on';
    byId('mute').setAttribute('aria-pressed', String(muted));
});

const columns = [...byId('letters').children];
columns.forEach((column, i) => {
    const [up, down] = column.querySelectorAll('button');
    up.addEventListener('click', () => game.turnLetter(i, -1));
    down.addEventListener('click', () => game.turnLetter(i, 1));
});

let typed = 0;
window.addEventListener('keydown', (event) => {
    if (game.phase !== 'initials' || event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^[a-z]$/i.test(event.key)) {
        game.setLetter(typed % 3, event.key.toUpperCase());
        typed++;
    }
    if (event.key === 'Backspace') typed = Math.max(0, typed - 1);
});

// Staff hold the title for two and a half seconds. Clearing scores takes a second tap.
let hold = 0, sure = false;
const letGo = () => clearTimeout(hold);
byId('brand').addEventListener('pointerdown', () => {
    letGo();
    hold = setTimeout(() => {
        sure = false;
        showStaffNote('Scores are kept on this device only.');
        game.openStaff();
    }, STAFF_HOLD);
});
for (const type of ['pointerup', 'pointerleave', 'pointercancel']) byId('brand').addEventListener(type, letGo);
const showStaffNote = (text) => {
    byId('staff-note').textContent = text;
    byId('wipe').textContent = sure ? 'Yes, clear them' : "Clear today's scores";
};
byId('wipe').addEventListener('click', () => {
    if (sure) {
        game.clearScores();
        sure = false;
        showStaffNote("Today's scores are cleared.");
        return;
    }
    sure = true;
    showStaffNote("This removes all of today's scores for good.");
});

/* ---------- panels ---------- */
const setText = (id, text) => {
    const node = byId(id);
    if (node.textContent !== text) node.textContent = text;
};

const hint = () => {
    if (game.note) return game.note;
    if (game.reachesGoal()) return game.clouds.length < RULES.maxClouds ? 'Route ready. Tap to drop a cloud, or press Go.' : 'Ready. Press Go.';
    return game.route.length > 1 ? 'Keep drawing to the green ring.' : 'Drag from your squad to the green ring.';
};

const showScores = () => {
    const list = game.scores();
    setText('place', game.place ? `You are number ${game.place} today` : list.length ? `You scored ${game.total}` : 'No scores yet today');
    byId('list').replaceChildren(...list.map((entry, i) => {
        const row = document.createElement('li');
        row.className = i + 1 === game.place ? 'mine' : '';
        const name = document.createElement('span'), points = document.createElement('span');
        name.textContent = `${i + 1}. ${entry.initials}`;
        points.textContent = String(entry.score);
        row.append(name, points);
        return row;
    }));
};

const enterPhase = {
    attract() {
        const [first] = game.scores();
        setText('best', first ? `Best today: ${first.initials} ${first.score}` : 'No scores yet today');
    },
    result() {
        const {home, score, time, clouds, skipped} = game.last;
        setText('result-title', skipped ? 'Board skipped' : ['Nobody made it', 'One home', 'Two home', 'All three home'][home]);
        setText('result-detail', home ? `${time.toFixed(1)} seconds, ${clouds} of ${RULES.maxClouds} clouds used` : 'Keep out of the light');
        setText('result-score', `+${score}`);
        // Keep the card off the spot where a runner was caught, so the player can see what went wrong.
        const lost = game.run?.state.runners.find((r) => r.status !== 'home');
        byId('result').classList.toggle('low', Boolean(lost) && painter.isHigh(lost));
    },
    initials() {
        typed = 0;
        setText('final', String(game.total));
    },
    scores: showScores,
};

let shown = '';
const syncPage = () => {
    const {phase} = game;
    if (phase !== shown) {
        shown = phase;
        if (phase !== 'plan') gesture = null;
        document.body.dataset.phase = phase;
        for (const id of ['result', 'loading', 'initials', 'scores', 'staff']) byId(id).hidden = id !== phase;
        enterPhase[phase]?.();
    }
    setText('total', String(game.total));
    [...byId('progress').children].forEach((dot, i) => {
        dot.className = i < game.results.length ? 'done' : i === game.level ? 'now' : '';
    });
    if (phase === 'initials') columns.forEach((column, i) => {
        column.querySelector('output').textContent = game.initials[i];
    });
    if (phase !== 'plan') return;
    setText('seconds', String(Math.ceil(game.left)));
    byId('bar').style.transform = `scaleX(${game.left / TIMES.plan})`;
    setText('hint', hint());
    [...byId('clouds').children].forEach((pip, i) => {
        pip.className = i < game.clouds.length ? 'used' : '';
    });
    byId('go').disabled = !game.reachesGoal();
    byId('clear').disabled = game.route.length < 2;
};

/* ---------- frame loop ---------- */
new ResizeObserver(() => painter.resize()).observe(canvas);
painter.resize();

let last = performance.now();
const frame = (now) => {
    // A tab that was asleep must not jump ahead when it wakes.
    const seconds = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    game.tick(seconds);
    syncPage();
    painter.paint(game, now / 1000);
    requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

if (new URLSearchParams(location.search).has('debug')) window.cloudCover = game;
