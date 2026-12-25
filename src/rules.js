// Rules of Cloud Cover. No drawing, no clock, no Math.random: the same map, route and
// clouds always give the same result, so every visitor on a given day plays a fair board.
export const RULES = {
  width: 16, height: 10, step: 1 / 30, speed: 3.2, squad: 3, spacing: 0.55, body: 0.25,
  exposureLimit: 0.35, cloudRadius: 1.3, cloudSeconds: 6, maxClouds: 2, goalRadius: 0.6, maxRoute: 40,
};

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Does the segment a-b touch the rectangle, grown by `pad` on each side? */
export function segmentHitsRect(a, b, r, pad = 0) {
  let t0 = 0, t1 = 1;
  for (const [p, d, lo, hi] of [
    [a.x, b.x - a.x, r.x - pad, r.x + r.w + pad],
    [a.y, b.y - a.y, r.y - pad, r.y + r.h + pad],
  ]) {
    if (Math.abs(d) < 1e-9) { if (p <= lo || p >= hi) return false; continue; }
    const u = (lo - p) / d, v = (hi - p) / d;
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
    if (t0 >= t1) return false;
  }
  return true;
}

export function segmentHitsCircle(a, b, c, radius) {
  const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / len)) : 0;
  return dist({ x: a.x + t * dx, y: a.y + t * dy }, c) < radius;
}

const inside = (p) => p.x >= RULES.body && p.y >= RULES.body
  && p.x <= RULES.width - RULES.body && p.y <= RULES.height - RULES.body;
export const canWalk = (map, a, b) => inside(b) && !map.walls.some((w) => segmentHitsRect(a, b, w, RULES.body));

export function routeLength(route) {
  let n = 0;
  for (let i = 1; i < route.length; i++) n += dist(route[i - 1], route[i]);
  return n;
}

/** Add a finger position to the route. A finger that crosses a wall slides along it. */
export function extendRoute(map, route, target) {
  const from = route[route.length - 1];
  const steps = Math.ceil(dist(from, target) / 0.1);
  const out = route.slice();
  let at = from;
  for (let i = 0; i < steps; i++) {
    const d = dist(at, target);
    if (d < 1e-6) break;
    const k = Math.min(1, 0.1 / d), dx = (target.x - at.x) * k, dy = (target.y - at.y) * k;
    const next = [{ x: at.x + dx, y: at.y + dy }, { x: at.x + dx, y: at.y }, { x: at.x, y: at.y + dy }]
      .find((p) => dist(p, at) > 1e-4 && canWalk(map, at, p));
    if (!next) break;
    at = next;
    out.push(at);
  }
  return routeLength(out) <= RULES.maxRoute ? out : route;
}

export const watcherAngle = (w, t) => w.angle + w.sweep * Math.sin((2 * Math.PI * t) / w.period + w.phase);

export function sees(map, watcher, t, p, clouds) {
  if (dist(watcher, p) > watcher.range) return false;
  let off = Math.atan2(p.y - watcher.y, p.x - watcher.x) - watcherAngle(watcher, t);
  off = Math.atan2(Math.sin(off), Math.cos(off));
  if (Math.abs(off) > watcher.halfView) return false;
  if (map.walls.some((r) => segmentHitsRect(watcher, p, r))) return false;
  return t > RULES.cloudSeconds || !clouds.some((c) => segmentHitsCircle(watcher, p, c, RULES.cloudRadius));
}

function pointAt(route, lengths, d) {
  if (d <= 0) return route[0];
  let i = 1;
  while (i < route.length && lengths[i] < d) i++;
  if (i >= route.length) return route[route.length - 1];
  const a = route[i - 1], b = route[i], k = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

/** Start a run. Call step() until state.done; the screen draws state between steps. */
export function startRun(map, route, clouds = []) {
  if (clouds.length > RULES.maxClouds) throw new Error('Too many clouds');
  const lengths = [0];
  for (let i = 1; i < route.length; i++) lengths.push(lengths[i - 1] + dist(route[i - 1], route[i]));
  const state = {
    tick: 0, time: 0, done: false,
    runners: Array.from({ length: RULES.squad }, () => ({ ...route[0], exposure: 0, status: 'running' })),
  };
  const step = () => {
    if (state.done) return state;
    state.time = ++state.tick * RULES.step;
    state.runners.forEach((r, i) => {
      if (r.status !== 'running') return;
      const travelled = state.time * RULES.speed - i * RULES.spacing;
      Object.assign(r, pointAt(route, lengths, travelled));
      if (dist(r, map.goal) <= RULES.goalRadius) { r.status = 'home'; return; }
      if (dist(r, map.start) > 0.3 && map.watchers.some((w) => sees(map, w, state.time, r, clouds))) {
        r.exposure += RULES.step;
        if (r.exposure >= RULES.exposureLimit) { r.status = 'spotted'; return; }
      }
      if (travelled >= lengths[lengths.length - 1]) r.status = 'stranded';
    });
    state.done = state.runners.every((r) => r.status !== 'running');
    return state;
  };
  return { state, step };
}

export function play(map, route, clouds = []) {
  const run = startRun(map, route, clouds);
  while (!run.state.done) run.step();
  const home = run.state.runners.filter((r) => r.status === 'home').length;
  return { home, time: run.state.time, score: score(home, run.state.time, clouds.length) };
}

export const score = (home, time, clouds) => (home === 0 ? 0
  : home * 200 + Math.max(0, Math.round((12 - time) * 10)) + (RULES.maxClouds - clouds) * 40);
