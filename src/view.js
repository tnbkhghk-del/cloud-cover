// Geometry for the screen: where the field sits, and how far each beam of light reaches.
import {RULES, segmentHitsCircle} from './rules.js';

/** Fit the 16x10 field in a box. A tall box turns the field so the squad runs upwards. */
export function fitField(width, height) {
    const turned = height > width;
    const across = turned ? RULES.height : RULES.width, down = turned ? RULES.width : RULES.height;
    const scale = Math.min(width / across, height / down);
    const left = (width - across * scale) / 2, top = (height - down * scale) / 2;
    return {
        turned, scale, left, top,
        toScreen: (p) => (turned
            ? {x: left + p.y * scale, y: top + (RULES.width - p.x) * scale}
            : {x: left + p.x * scale, y: top + p.y * scale}),
        toField: (p) => (turned
            ? {x: RULES.width - (p.y - top) / scale, y: (p.x - left) / scale}
            : {x: (p.x - left) / scale, y: (p.y - top) / scale}),
        matrix: turned
            ? [0, -scale, scale, 0, left, top + RULES.width * scale]
            : [scale, 0, 0, scale, left, top],
    };
}

function wallDistance(o, dx, dy, r, range) {
    let near = 0, far = range;
    for (const [p, d, lo, hi] of [[o.x, dx, r.x, r.x + r.w], [o.y, dy, r.y, r.y + r.h]]) {
        if (Math.abs(d) < 1e-9) {
            if (p <= lo || p >= hi) return range;
            continue;
        }
        const u = (lo - p) / d, v = (hi - p) / d;
        near = Math.max(near, Math.min(u, v));
        far = Math.min(far, Math.max(u, v));
        if (near >= far) return range;
    }
    return near;
}

function cloudDistance(o, dx, dy, c, range) {
    if (segmentHitsCircle(o, o, c, RULES.cloudRadius)) return 0;
    const along = (c.x - o.x) * dx + (c.y - o.y) * dy;
    const offSquared = (c.x - o.x) ** 2 + (c.y - o.y) ** 2 - along * along;
    const inside = RULES.cloudRadius ** 2 - offSquared;
    if (along <= 0 || inside <= 0) return range;
    return Math.min(range, along - Math.sqrt(inside));
}

/** Distance that light from `o` travels at `angle` before a wall, a cloud or its range stops it. */
export function rayLength(map, o, angle, range, clouds) {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    let length = range;
    for (const r of map.walls) length = Math.min(length, wallDistance(o, dx, dy, r, range));
    for (const c of clouds) length = Math.min(length, cloudDistance(o, dx, dy, c, range));
    return length;
}

export function beamPoints(map, watcher, angle, clouds, rays = 48) {
    const points = [];
    for (let i = 0; i <= rays; i++) {
        const a = angle - watcher.halfView + (2 * watcher.halfView * i) / rays;
        const length = rayLength(map, watcher, a, watcher.range, clouds);
        points.push({x: watcher.x + Math.cos(a) * length, y: watcher.y + Math.sin(a) * length});
    }
    return points;
}
