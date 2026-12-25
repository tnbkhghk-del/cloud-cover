import test from 'node:test';
import assert from 'node:assert/strict';
import { RULES, extendRoute, canWalk, play, routeLength, score, sees } from '../src/rules.js';
import { BOARDS_PER_GAME, daySeed, makeBoard } from '../src/maps.js';

const open = { start: { x: 1, y: 5 }, goal: { x: 15, y: 5 }, walls: [], watchers: [] };
const straight = [open.start, open.goal];
const watcher = { x: 8, y: 2, angle: Math.PI / 2, sweep: 0, period: 4, phase: 0, halfView: 0.5, range: 5 };

test('an unwatched straight run brings everyone home', () => assert.equal(play(open, straight).home, 3));
test('a watcher stops the squad and a cloud hides it', () => {
  const map = { ...open, watchers: [watcher] };
  assert.equal(play(map, straight).home, 0);
  assert.equal(play(map, straight, [{ x: 8, y: 3 }]).home, 3);
});
test('a wall blocks sight', () => {
  const map = { ...open, walls: [{ x: 6, y: 3, w: 4, h: 0.5 }], watchers: [watcher] };
  assert.equal(sees(map, watcher, 0, { x: 8, y: 5 }, []), false);
});
test('clouds fade', () => {
  const map = { ...open, watchers: [watcher] }, cloud = [{ x: 8, y: 3 }];
  assert.equal(sees(map, watcher, RULES.cloudSeconds - 0.1, { x: 8, y: 5 }, cloud), false);
  assert.equal(sees(map, watcher, RULES.cloudSeconds + 0.1, { x: 8, y: 5 }, cloud), true);
});
test('a route that stops short strands the squad', () => assert.equal(play(open, [open.start, { x: 5, y: 5 }]).home, 0));
test('a third cloud is refused', () => assert.throws(() => play(open, straight, [open.goal, open.goal, open.goal])));
test('a finger dragged through a wall never puts the route inside it', () => {
  const map = { ...open, walls: [{ x: 6, y: 3, w: 1, h: 4 }] };
  let route = [map.start];
  for (const p of [{ x: 9, y: 5.5 }, { x: 5, y: 8 }, { x: 9, y: 8 }, map.goal]) route = extendRoute(map, route, p);
  for (let i = 1; i < route.length; i++) assert.ok(canWalk(map, route[i - 1], route[i]));
  assert.equal(play(map, route).home, 3);
  assert.ok(routeLength(route) <= RULES.maxRoute);
});
test('saving more runners always beats speed and unused clouds', () => {
  assert.equal(score(0, 1, 0), 0);
  const fastest = 13.4 / RULES.speed; // start and goal are 14 apart, the goal is reached 0.6 early
  for (const home of [1, 2]) assert.ok(score(home + 1, 99, RULES.maxClouds) > score(home, fastest, 0));
});
test('30 days of boards are repeatable and can be fully solved', () => {
  let worst = 0;
  for (let d = 0; d < 30; d++) {
    const seed = daySeed(new Date(2027, 0, 1 + d));
    for (let level = 0; level < BOARDS_PER_GAME; level++) {
      const t = performance.now(), b = makeBoard(seed, level);
      worst = Math.max(worst, performance.now() - t);
      assert.equal(play(b, b.solution.route, b.solution.clouds).home, RULES.squad);
      if (d < 2) assert.deepEqual(makeBoard(seed, level), b);
    }
  }
  console.log(`slowest board: ${worst.toFixed(0)} ms`);
});
