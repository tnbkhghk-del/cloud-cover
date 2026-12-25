// The booth round as a state machine. It has no drawing and no clock of its own: the page calls
// tick(seconds) and the player's actions, and reads the fields. That keeps it testable in Node.
import {RULES, dist, extendRoute, score, startRun, watcherAngle} from './rules.js';
import {BOARDS_PER_GAME, daySeed} from './maps.js';

export const TIMES = {
    plan: 12,
    ready: 0.6,
    result: 3,
    idle: 20,
    demoLook: 0.8,
    demoDraw: 2,
    demoCloud: 0.5,
    demoHold: 1.6
};
// The attract loop uses its own boards. Playing today's would show the queue the answers.
export const DEMO_OFFSET = 50_000_000;
const DEMO_LEVELS = 4;
const WAITING = new Set(['plan', 'initials', 'scores', 'staff']);

export function createGame({
                               boards, leaderboard, today = () => new Date(), emit = (_name, _detail) => {
    }
                           }) {
    const game = {
        phase: 'attract', seed: daySeed(today()), level: 0, total: 0, results: [], board: null, route: [], clouds: [],
        run: null, before: [], blend: 1, clock: 0, left: 0, idle: 0, sweep: 0, readyFrom: 0, last: null,
        initials: ['A', 'A', 'A'], place: 0, demoLevel: 1, note: '',
    };

    // Idle time carries over from one phase to the next, so an abandoned game cannot reset it.
    const enter = (phase) => {
        game.phase = phase;
        game.clock = 0;
    };

    const setBoard = (board) => {
        Object.assign(game, {board, route: [{...board.start}], clouds: [], run: null, before: [], blend: 1, note: ''});
    };

    const askToday = () => {
        for (let i = 0; i < BOARDS_PER_GAME; i++) boards.ask(game.seed, i);
    };

    const openLevel = () => {
        const board = boards.get(game.seed, game.level);
        if (board === undefined) {
            if (game.phase !== 'loading') enter('loading');
            return;
        }
        if (board === null) {
            finishLevel({home: 0, time: 0, score: 0, clouds: 0, skipped: true});
            return;
        }
        setBoard(board);
        game.left = TIMES.plan;
        enter('plan');
        emit('board');
    };

    const finishLevel = (result) => {
        game.last = result;
        game.results.push(result);
        game.total += result.score;
        enter('result');
        emit('result', result);
    };

    const beginRun = () => {
        game.run = startRun(game.board, game.route, game.clouds);
        game.before = game.run.state.runners.map((r) => ({...r}));
        game.lag = 0;
    };

    /** Advance the fixed-step run by real seconds; `blend` smooths drawing between two steps. */
    const advanceRun = (seconds) => {
        const {state, step} = game.run;
        game.lag += seconds;
        while (game.lag >= RULES.step && !state.done) {
            game.lag -= RULES.step;
            game.before = state.runners.map((r) => ({...r}));
            step();
            state.runners.forEach((r, i) => {
                const was = game.before[i];
                if (r.status !== was.status) emit(r.status);
                else if (r.exposure > was.exposure) emit('seen');
            });
        }
        game.blend = state.done ? 1 : game.lag / RULES.step;
        game.sweep = state.time;
        return state.done;
    };

    const go = () => {
        if (game.phase !== 'plan') return;
        game.readyFrom = game.sweep;
        enter('ready');
        emit('go');
    };

    const showDemo = () => {
        enter('attract');
        game.board = null;
        game.demo = null;
    };

    const tickDemo = (seconds) => {
        if (!game.demo) {
            const board = boards.get(game.seed + DEMO_OFFSET, game.demoLevel);
            askToday();
            if (board === undefined) return;
            if (board === null) {
                game.demoLevel = (game.demoLevel + 1) % DEMO_LEVELS;
                return;
            }
            setBoard(board);
            game.demo = {t: 0, hold: 0};
            boards.ask(game.seed + DEMO_OFFSET, (game.demoLevel + 1) % DEMO_LEVELS);
        }
        const {route, clouds} = game.board.solution, demo = game.demo;
        const drawn = TIMES.demoLook + TIMES.demoDraw;
        const starts = drawn + clouds.length * TIMES.demoCloud + TIMES.ready;
        demo.t += seconds;
        if (demo.t < starts) {
            const part = Math.max(0, Math.min(1, (demo.t - TIMES.demoLook) / TIMES.demoDraw));
            const upto = part * (route.length - 1), whole = Math.floor(upto), next = route[whole + 1];
            game.route = route.slice(0, whole + 1);
            if (next) {
                const a = route[whole], k = upto - whole;
                game.route.push({x: a.x + (next.x - a.x) * k, y: a.y + (next.y - a.y) * k});
            }
            game.clouds = clouds.slice(0, Math.max(0, Math.floor((demo.t - drawn) / TIMES.demoCloud) + 1));
            if (demo.t < drawn) game.clouds = [];
            game.sweep = demo.t - starts;
            return;
        }
        if (!game.run) {
            game.route = route;
            game.clouds = clouds;
            beginRun();
        }
        if (advanceRun(seconds)) {
            demo.hold += seconds;
            if (demo.hold > TIMES.demoHold) {
                game.demo = null;
                game.demoLevel = (game.demoLevel + 1) % DEMO_LEVELS;
            }
        }
    };

    const nextLevel = () => {
        game.level++;
        if (game.level < BOARDS_PER_GAME) {
            openLevel();
            return;
        }
        game.initials = ['A', 'A', 'A'];
        game.place = 0;
        game.idle = 0;
        enter(game.total > 0 ? 'initials' : 'scores');
        emit('finish');
    };

    const ticks = {
        attract(seconds) {
            const seed = daySeed(today());
            if (seed !== game.seed) {
                game.seed = seed;
                game.demo = null;
            }
            tickDemo(seconds);
        },
        loading: openLevel,
        plan(seconds) {
            const before = Math.ceil(game.left);
            game.left = Math.max(0, game.left - seconds);
            game.sweep = -game.left - TIMES.ready;
            if (game.left === 0) go();
            else if (Math.ceil(game.left) < before && game.left < 3) emit('tick');
        },
        ready() {
            if (game.clock < TIMES.ready) return;
            beginRun();
            enter('run');
        },
        run(seconds) {
            if (!advanceRun(seconds)) return;
            const {runners, time} = game.run.state;
            const home = runners.filter((r) => r.status === 'home').length;
            finishLevel({home, time, clouds: game.clouds.length, score: score(home, time, game.clouds.length)});
        },
        result() {
            if (game.clock >= TIMES.result) nextLevel();
        },
        initials() {
        }, scores() {
        }, staff() {
        },
    };

    return Object.assign(game, {
        tick(seconds) {
            game.clock += seconds;
            if (WAITING.has(game.phase)) {
                game.idle += seconds;
                if (game.idle >= TIMES.idle) {
                    showDemo();
                    return;
                }
            }
            ticks[game.phase](seconds);
        },
        /** Any touch, click or key: the visitor is still here. */
        touch() {
            game.idle = 0;
        },
        start() {
            Object.assign(game, {seed: daySeed(today()), level: 0, total: 0, results: [], last: null, idle: 0});
            askToday();
            openLevel();
        },
        showDemo,
        go,
        skipResult() {
            if (game.phase === 'result' && game.clock > 0.6) nextLevel();
        },
        reachesGoal: () => game.board !== null && dist(game.route[game.route.length - 1], game.board.goal) <= RULES.goalRadius,
        clearRoute() {
            if (game.phase === 'plan') {
                game.route = [{...game.board.start}];
                game.note = '';
            }
        },
        drawTo(point) {
            if (game.phase !== 'plan' || game.reachesGoal()) return;
            const longer = extendRoute(game.board, game.route, point);
            if (longer === game.route) {
                game.note = 'That route is too long. Tap Clear and try a shorter one.';
                return;
            }
            if (longer.length > game.route.length) {
                game.route = longer;
                game.note = '';
                emit('draw');
            }
            if (game.reachesGoal()) emit('linked');
        },
        cloudAt: (point) => game.clouds.findIndex((c) => dist(c, point) < RULES.cloudRadius * 0.8),
        toggleCloud(point) {
            if (game.phase !== 'plan') return;
            const hit = game.cloudAt(point);
            if (hit >= 0) {
                game.clouds = game.clouds.filter((_, i) => i !== hit);
                game.note = '';
                emit('uncloud');
                return;
            }
            if (game.clouds.length >= RULES.maxClouds) {
                game.note = 'Both clouds are out. Tap one to lift it.';
                emit('denied');
                return;
            }
            game.clouds = [...game.clouds, clampToField(point)];
            game.note = '';
            emit('cloud');
        },
        moveCloud(index, point) {
            if (game.phase === 'plan') game.clouds = game.clouds.map((c, i) => (i === index ? clampToField(point) : c));
        },
        angleOf(watcher) {
            if (game.phase !== 'ready') return watcherAngle(watcher, game.sweep);
            const k = Math.min(1, game.clock / TIMES.ready), ease = k * k * (3 - 2 * k);
            const from = watcherAngle(watcher, game.readyFrom);
            return from + (watcherAngle(watcher, 0) - from) * ease;
        },
        turnLetter(index, by) {
            const code = game.initials[index].charCodeAt(0) - 65;
            game.initials[index] = String.fromCharCode(65 + ((code + by + 26) % 26));
        },
        setLetter(index, letter) {
            game.initials[index] = letter;
        },
        saveInitials() {
            if (game.phase !== 'initials') return;
            game.place = leaderboard.add(game.seed, game.initials.join(''), game.total);
            enter('scores');
            emit('saved');
        },
        openStaff() {
            enter('staff');
        },
        clearScores() {
            leaderboard.clear(game.seed);
        },
        scores: () => leaderboard.top(game.seed),
    });
}

const clampToField = (p) => ({
    x: Math.max(0, Math.min(RULES.width, p.x)), y: Math.max(0, Math.min(RULES.height, p.y)),
});
