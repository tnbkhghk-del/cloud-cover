// Boards for a given day. Each board is kept only if the direct route fails and a full
// rescue has been found by actually playing it, so no visitor meets an impossible board.
import { RULES, canWalk, dist, play, sees } from './rules.js';

export function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CELL = 0.5, COLS = RULES.width / CELL - 1, ROWS = RULES.height / CELL - 1;
const point = (i) => ({ x: ((i % COLS) + 1) * CELL, y: (Math.floor(i / COLS) + 1) * CELL });
const index = (p) => Math.round(p.x / CELL - 1) + COLS * Math.round(p.y / CELL - 1);

/** Cheapest walk from start to goal; `cost` adds a price for standing on a cell. */
export function findRoute(map, cost = () => 0) {
  const n = COLS * ROWS, best = new Array(n).fill(Infinity), from = new Array(n).fill(-1), done = new Uint8Array(n);
  const goal = index(map.goal);
  best[index(map.start)] = 0;
  for (;;) {
    let at = -1;
    for (let i = 0; i < n; i++) if (!done[i] && best[i] < Infinity && (at < 0 || best[i] < best[at])) at = i;
    if (at < 0) return null;
    if (at === goal) break;
    done[at] = 1;
    const a = point(at), col = at % COLS, row = Math.floor(at / COLS);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const c = col + dx, r = row + dy, to = c + COLS * r;
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS || done[to]) continue;
      const b = point(to), total = best[at] + dist(a, b) + cost(b);
      if (total < best[to] && canWalk(map, a, b)) { best[to] = total; from[to] = at; }
    }
  }
  const route = [];
  for (let i = goal; i >= 0; i = from[i]) route.unshift(point(i));
  return route;
}

/** Find a way to bring all runners home, using as few clouds as possible. */
export function solve(map) {
  const watched = (p) => {
    let n = 0;
    for (let t = 0; t < 6; t += 0.5) for (const w of map.watchers) if (sees(map, w, t, p, [])) n++;
    return n / 12;
  };
  const routes = [0, 1.5, 6].map((k) => findRoute(map, k ? (p) => k * watched(p) : undefined)).filter(Boolean);
  const spots = [];
  for (let x = 1; x < RULES.width; x += 1) for (let y = 1; y < RULES.height; y += 1) {
    const p = { x, y };
    if (map.watchers.some((w) => dist(w, p) < w.range)) spots.push(p);
  }
  for (const route of routes) if (play(map, route).home === RULES.squad) return { route, clouds: [] };
  for (const route of routes) {
    const ranked = spots.map((c) => ({ c, r: play(map, route, [c]) })).sort((a, b) => b.r.home - a.r.home || b.r.time - a.r.time);
    if (ranked[0]?.r.home === RULES.squad) return { route, clouds: [ranked[0].c] };
    for (const { c } of ranked.slice(0, 6)) for (const d of spots) {
      if (play(map, route, [c, d]).home === RULES.squad) return { route, clouds: [c, d] };
    }
  }
  return null;
}

function draft(rnd, level) {
  const between = (a, b) => a + rnd() * (b - a), half = (v) => Math.round(v * 2) / 2;
  const map = {
    start: { x: 1, y: half(between(2, 8)) }, goal: { x: 15, y: half(between(2, 8)) }, walls: [], watchers: [],
  };
  for (let i = 0; i < 5 + Math.floor(rnd() * 3); i++) {
    const tall = rnd() < 0.6;
    const w = tall ? 0.6 : half(between(1.5, 3)), h = tall ? half(between(2, 4)) : 0.6;
    map.walls.push({ x: half(between(2.5, 13 - w)), y: half(between(0, RULES.height - h)), w, h });
  }
  const count = Math.min(5, 2 + Math.floor(level / 2));
  for (let tries = 0; map.watchers.length < count && tries < 60; tries++) {
    const p = { x: between(4, 14), y: between(0.6, 9.4) };
    const blocked = map.walls.some((r) => p.x > r.x - 0.4 && p.x < r.x + r.w + 0.4 && p.y > r.y - 0.4 && p.y < r.y + r.h + 0.4);
    if (blocked || dist(p, map.goal) < 2.2 || map.watchers.some((o) => dist(o, p) < 2.5)) continue;
    map.watchers.push({
      ...p, angle: Math.atan2(5 - p.y, 8 - p.x) + between(-0.8, 0.8), sweep: between(0.2, 0.5 + level * 0.1),
      period: between(3, 5), phase: between(0, 6.28), halfView: 0.42, range: between(4, 5 + level * 0.3),
    });
  }
  return map.watchers.length === count ? map : null;
}

export function makeBoard(seed, level) {
  const rnd = random(Math.imul(seed, 1009) + level * 7919);
  const wanted = level < 2 ? 1 : 2; // first two boards need at most one cloud
  for (let tries = 1; tries <= 400; tries++) {
    const map = draft(rnd, level);
    const direct = map && findRoute(map);
    if (!direct || play(map, direct).home === RULES.squad) continue;
    const solution = solve(map);
    if (solution && solution.clouds.length <= wanted && (level === 0 || solution.clouds.length > 0)) {
      return { ...map, solution, tries };
    }
  }
  throw new Error(`No board for seed ${seed}, level ${level}`);
}

export const BOARDS_PER_GAME = 5;
export const daySeed = (date) => date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
