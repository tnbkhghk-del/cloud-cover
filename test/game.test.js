import test from 'node:test';
import assert from 'node:assert/strict';
import {RULES, dist, play, sees, watcherAngle} from '../src/rules.js';
import {BOARDS_PER_GAME, daySeed, makeBoard} from '../src/maps.js';
import {DEMO_OFFSET, TIMES, createGame} from '../src/game.js';
import {createLeaderboard} from '../src/leaderboard.js';
import {fitField, rayLength} from '../src/view.js';

const today = () => new Date(2027, 0, 3);
const made = new Map();
const boards = {
    ask() {
    },
    get(seed, level) {
        const key = `${seed}/${level}`;
        if (!made.has(key)) made.set(key, makeBoard(seed, level));
        return made.get(key);
    },
};
const fakeStorage = () => {
    const map = new Map();
    return {getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k)};
};
const newGame = () => createGame({boards, leaderboard: createLeaderboard(fakeStorage()), today});
const wait = (game, seconds) => {
    for (let t = 0; t < seconds; t += 1 / 60) game.tick(1 / 60);
};
const waitFor = (game, phase, limit = 60) => {
    for (let t = 0; t < limit && game.phase !== phase; t += 1 / 60) {
        game.touch();
        game.tick(1 / 60);
    }
    assert.equal(game.phase, phase);
};

test('field and screen positions convert both ways in wide and tall boxes', () => {
    for (const [w, h] of [[390, 650], [650, 400], [1600, 1000]]) {
        const field = fitField(w, h), p = {x: 3, y: 7}, back = field.toField(field.toScreen(p));
        assert.ok(dist(p, back) < 1e-9);
        const [a, b, c, d, e, f] = field.matrix, screen = field.toScreen(p);
        assert.ok(Math.hypot(a * p.x + c * p.y + e - screen.x, b * p.x + d * p.y + f - screen.y) < 1e-9);
    }
});

test('the light drawn on screen is the light the rules use', () => {
    let checked = 0;
    for (let level = 0; level < BOARDS_PER_GAME; level++) {
        const board = boards.get(daySeed(today()), level), {clouds} = board.solution;
        for (const w of board.watchers) for (const t of [0, 1.3, 4]) for (const off of [-0.4, -0.17, 0.05, 0.31]) {
            const a = watcherAngle(w, t) + off, length = rayLength(board, w, a, w.range, clouds);
            const at = (d) => ({x: w.x + Math.cos(a) * d, y: w.y + Math.sin(a) * d});
            if (length > 0.02) assert.equal(sees(board, w, t, at(length - 0.01), clouds), true);
            assert.equal(sees(board, w, t, at(length + 0.01), clouds), false);
            checked++;
        }
    }
    assert.ok(checked > 100);
});

test('playing the known answers scores the same on screen as in the rules', () => {
    const game = newGame();
    game.start();
    let expected = 0;
    for (let level = 0; level < BOARDS_PER_GAME; level++) {
        assert.equal(game.phase, 'plan');
        const {route, clouds} = game.board.solution;
        game.route = route;
        clouds.forEach((c) => game.toggleCloud(c));
        expected += play(game.board, route, clouds).score;
        game.go();
        waitFor(game, 'result');
        assert.equal(game.last.home, RULES.squad);
        for (let t = 0; t < TIMES.result + 0.1; t += 1 / 60) game.tick(1 / 60);
    }
    assert.equal(game.phase, 'initials');
    assert.equal(game.total, expected);
    game.setLetter(0, 'C');
    game.saveInitials();
    assert.equal(game.place, 1);
    assert.deepEqual(game.scores(), [{initials: 'CAA', score: expected}]);
});

test('a visitor who walks away is back at the start in 20 waiting seconds', () => {
    const game = newGame();
    game.start();
    // Only planning counts as waiting: 12 seconds of the first board and 8 of the second.
    let waited = 0;
    for (let t = 0; t < 60 && game.phase !== 'attract'; t += 1 / 60) {
        if (game.phase === 'plan') waited += 1 / 60;
        game.tick(1 / 60);
    }
    assert.equal(game.phase, 'attract');
    assert.ok(Math.abs(waited - TIMES.idle) < 0.1, `waited ${waited}`);
});

test('the attract loop never plays one of today\'s boards', () => {
    const asked = [], game = createGame({
        boards: {
            ask() {
            }, get(seed, level) {
                asked.push(seed);
                return boards.get(seed, level);
            }
        },
        leaderboard: createLeaderboard(null), today,
    });
    wait(game, 20);
    assert.ok(asked.length > 1);
    assert.ok(asked.every((seed) => seed === daySeed(today()) + DEMO_OFFSET));
});

test('a third cloud is refused and a tap on a cloud lifts it', () => {
    const game = newGame();
    game.start();
    for (const x of [3, 8, 13]) game.toggleCloud({x, y: 5});
    assert.equal(game.clouds.length, 2);
    game.toggleCloud({x: 3.2, y: 5});
    assert.deepEqual(game.clouds, [{x: 8, y: 5}]);
});

test('the leaderboard keeps ten, puts the earlier of two equal scores first, and clears', () => {
    const scores = createLeaderboard(fakeStorage());
    for (let i = 1; i <= 10; i++) scores.add(1, 'AAA', i * 100);
    assert.equal(scores.add(1, 'BBB', 1000), 2);
    assert.equal(scores.add(1, 'CCC', 50), 0);
    assert.equal(scores.top(1).length, 10);
    assert.equal(scores.top(2).length, 0);
    scores.clear(1);
    assert.equal(scores.top(1).length, 0);
});

test('scores still work when storage is blocked', () => {
    const blocked = {
        getItem() {
            throw new Error();
        }, setItem() {
            throw new Error();
        }, removeItem() {
            throw new Error();
        }
    };
    const scores = createLeaderboard(blocked);
    scores.add(1, 'AAA', 5);
    assert.equal(scores.top(1).length, 1);
});
