// All the art: a hill town at night, drawn from code. Units are field units (16 x 10).
import {RULES} from './rules.js';
import {beamPoints, fitField} from './view.js';

const INK = '#0f2a33', GROUND = '#17404b', LINE = '#1e4d59', ROOF = '#c96f4a', RIDGE = '#e29468', EAVE = '#7d3f2e';
const LIGHT = '#ffd76a', CLOUD = '#edf3ee', DOOR = '#8fe3a8', ALARM = '#ff5a4d';
export const SQUAD = ['#ff9d7a', '#f6f1df', '#7fd6e8'];

const circle = (ctx, x, y, r) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
};

export function createPainter(canvas) {
    const ctx = canvas.getContext('2d');
    const still = document.createElement('canvas');
    let field = fitField(16, 10), ratio = 1, painted = null;

    const resize = () => {
        const box = canvas.getBoundingClientRect();
        ratio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.round(box.width * ratio));
        canvas.height = Math.max(1, Math.round(box.height * ratio));
        field = fitField(box.width, box.height);
        painted = null;
    };

    const useField = (c) => {
        c.setTransform(ratio, 0, 0, ratio, 0, 0);
        c.transform(...field.matrix);
    };

    /** Ground, start and roofs never move, so they are painted once per board and size. */
    const paintStill = (board) => {
        still.width = canvas.width;
        still.height = canvas.height;
        const c = still.getContext('2d');
        useField(c);
        c.fillStyle = GROUND;
        c.fillRect(0, 0, RULES.width, RULES.height);
        c.strokeStyle = LINE;
        c.lineWidth = 0.04;
        c.beginPath();
        for (let y = 0; y < RULES.height; y++) {
            c.moveTo(0, y);
            c.lineTo(RULES.width, y);
            for (let x = y % 2 ? 0.5 : 1; x < RULES.width; x++) {
                c.moveTo(x, y);
                c.lineTo(x, y + 1);
            }
        }
        c.stroke();
        if (board) {
            c.strokeStyle = SQUAD[1];
            c.lineWidth = 0.06;
            c.setLineDash([0.2, 0.15]);
            circle(c, board.start.x, board.start.y, 0.7);
            c.stroke();
            c.setLineDash([]);
            for (const w of board.walls) paintRoof(c, w);
        }
        painted = board;
    };

    const paintRoof = (c, {x, y, w, h}) => {
        c.fillStyle = INK;
        c.fillRect(x + 0.08, y + 0.1, w, h);
        c.fillStyle = EAVE;
        c.fillRect(x, y, w, h);
        c.fillStyle = ROOF;
        c.fillRect(x + 0.06, y + 0.06, w - 0.12, h - 0.12);
        c.strokeStyle = EAVE;
        c.lineWidth = 0.035;
        c.beginPath();
        const tall = h > w;
        for (let d = 0.3; d < (tall ? h : w) - 0.1; d += 0.3) {
            if (tall) {
                c.moveTo(x + 0.06, y + d);
                c.lineTo(x + w - 0.06, y + d);
            } else {
                c.moveTo(x + d, y + 0.06);
                c.lineTo(x + d, y + h - 0.06);
            }
        }
        c.stroke();
        c.strokeStyle = RIDGE;
        c.lineWidth = 0.1;
        c.beginPath();
        if (tall) {
            c.moveTo(x + w / 2, y + 0.12);
            c.lineTo(x + w / 2, y + h - 0.12);
        } else {
            c.moveTo(x + 0.12, y + h / 2);
            c.lineTo(x + w - 0.12, y + h / 2);
        }
        c.stroke();
    };

    const paintGoal = (goal, seconds) => {
        const pulse = 0.5 + 0.5 * Math.sin(seconds * 3);
        ctx.fillStyle = `rgba(143, 227, 168, ${0.12 + 0.1 * pulse})`;
        circle(ctx, goal.x, goal.y, RULES.goalRadius + 0.25 + 0.12 * pulse);
        ctx.fill();
        ctx.strokeStyle = DOOR;
        ctx.lineWidth = 0.1;
        circle(ctx, goal.x, goal.y, RULES.goalRadius);
        ctx.stroke();
        ctx.fillStyle = DOOR;
        ctx.beginPath();
        ctx.moveTo(goal.x - 0.3, goal.y);
        ctx.lineTo(goal.x, goal.y - 0.3);
        ctx.lineTo(goal.x + 0.3, goal.y);
        ctx.lineTo(goal.x, goal.y + 0.3);
        ctx.fill();
    };

    const paintBeam = (board, watcher, angle, clouds) => {
        const points = beamPoints(board, watcher, angle, clouds);
        const glow = ctx.createRadialGradient(watcher.x, watcher.y, 0, watcher.x, watcher.y, watcher.range);
        glow.addColorStop(0, 'rgba(255, 215, 106, 0.62)');
        glow.addColorStop(1, 'rgba(255, 215, 106, 0.26)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.moveTo(watcher.x, watcher.y);
        for (const p of points) ctx.lineTo(p.x, p.y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 215, 106, 0.7)';
        ctx.lineWidth = 0.03;
        ctx.stroke();
        // A thin arc shows how far this lamp swings, so a plan can allow for it.
        ctx.strokeStyle = 'rgba(255, 215, 106, 0.4)';
        ctx.setLineDash([0.12, 0.12]);
        ctx.lineWidth = 0.05;
        ctx.beginPath();
        ctx.arc(watcher.x, watcher.y, 0.75, watcher.angle - watcher.sweep - watcher.halfView, watcher.angle + watcher.sweep + watcher.halfView);
        ctx.stroke();
        ctx.setLineDash([]);
    };

    const paintLamp = (watcher, angle) => {
        ctx.fillStyle = INK;
        circle(ctx, watcher.x, watcher.y, 0.42);
        ctx.fill();
        ctx.fillStyle = '#51717a';
        circle(ctx, watcher.x, watcher.y, 0.34);
        ctx.fill();
        ctx.fillStyle = LIGHT;
        circle(ctx, watcher.x + Math.cos(angle) * 0.14, watcher.y + Math.sin(angle) * 0.14, 0.17);
        ctx.fill();
    };

    const paintCloud = (c, strength, seconds) => {
        ctx.globalAlpha = strength;
        ctx.fillStyle = 'rgba(237, 243, 238, 0.55)';
        circle(ctx, c.x, c.y, RULES.cloudRadius);
        ctx.fill();
        ctx.fillStyle = CLOUD;
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + seconds * 0.15, r = 0.42 + 0.06 * Math.sin(seconds * 1.4 + i * 2);
            circle(ctx, c.x + Math.cos(a) * 0.68, c.y + Math.sin(a) * 0.68, r);
            ctx.fill();
        }
        circle(ctx, c.x, c.y, 0.68);
        ctx.fill();
        ctx.globalAlpha = 1;
    };

    const paintRoute = (route, linked) => {
        if (route.length < 2) return;
        ctx.beginPath();
        ctx.moveTo(route[0].x, route[0].y);
        for (const p of route) ctx.lineTo(p.x, p.y);
        ctx.lineJoin = ctx.lineCap = 'round';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.28;
        ctx.stroke();
        ctx.strokeStyle = linked ? DOOR : SQUAD[1];
        ctx.lineWidth = 0.14;
        ctx.stroke();
        if (!linked) {
            const end = route[route.length - 1];
            ctx.fillStyle = SQUAD[1];
            circle(ctx, end.x, end.y, 0.24);
            ctx.fill();
        }
    };

    const paintRunner = (p, colour, r, seconds) => {
        const out = r?.status === 'spotted' || r?.status === 'stranded';
        const bob = r?.status === 'running' ? 0.03 * Math.sin(seconds * 22) : 0;
        ctx.fillStyle = INK;
        circle(ctx, p.x, p.y, 0.31 + bob);
        ctx.fill();
        ctx.fillStyle = out ? '#6f8a91' : colour;
        circle(ctx, p.x, p.y, 0.25 + bob);
        ctx.fill();
        ctx.fillStyle = INK;
        circle(ctx, p.x, p.y, 0.1);
        ctx.fill();
        if (r?.status === 'running' && r.exposure > 0) {
            ctx.strokeStyle = ALARM;
            ctx.lineWidth = 0.1;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 0.45, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, r.exposure / RULES.exposureLimit));
            ctx.stroke();
        }
        if (out) {
            ctx.strokeStyle = r.status === 'spotted' ? ALARM : LIGHT;
            ctx.lineWidth = 0.12;
            ctx.beginPath();
            ctx.moveTo(p.x - 0.3, p.y - 0.3);
            ctx.lineTo(p.x + 0.3, p.y + 0.3);
            if (r.status === 'spotted') {
                ctx.moveTo(p.x + 0.3, p.y - 0.3);
                ctx.lineTo(p.x - 0.3, p.y + 0.3);
            }
            ctx.stroke();
        }
    };

    const paintSquad = (game, seconds) => {
        if (!game.run) {
            const spots = [[-0.1, -0.36], [0.32, 0.18], [-0.38, 0.24]];
            spots.forEach(([x, y], i) => paintRunner({
                x: game.board.start.x + x,
                y: game.board.start.y + y
            }, SQUAD[i], null, seconds));
            return;
        }
        const {runners} = game.run.state;
        // Drawn last to first, so the leader is on top.
        for (let i = runners.length - 1; i >= 0; i--) {
            const now = runners[i], was = game.before[i];
            const p = {x: was.x + (now.x - was.x) * game.blend, y: was.y + (now.y - was.y) * game.blend};
            if (now.status !== 'home') {
                paintRunner(p, SQUAD[i], now, seconds);
                continue;
            }
            const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
            paintRunner({
                x: game.board.goal.x + Math.cos(a) * 0.32,
                y: game.board.goal.y + Math.sin(a) * 0.32
            }, SQUAD[i], now, seconds);
        }
    };

    return {
        resize,
        /** Is this field point in the upper half of the screen? */
        isHigh: (p) => field.toScreen(p).y < canvas.clientHeight / 2,
        toField(x, y) {
            const box = canvas.getBoundingClientRect();
            return field.toField({x: x - box.left, y: y - box.top});
        },
        paint(game, seconds) {
            if (painted !== game.board || still.width !== canvas.width) paintStill(game.board);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(still, 0, 0);
            if (!game.board) return;
            useField(ctx);
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, RULES.width, RULES.height);
            ctx.clip();
            const time = game.run ? game.run.state.time : 0;
            const hiding = time <= RULES.cloudSeconds ? game.clouds : [];
            const fade = time <= RULES.cloudSeconds ? 1 : Math.max(0, 1 - (time - RULES.cloudSeconds) * 3);
            paintGoal(game.board.goal, seconds);
            for (const w of game.board.watchers) paintBeam(game.board, w, game.angleOf(w), hiding);
            if (fade > 0) for (const c of game.clouds) paintCloud(c, fade * 0.92, seconds);
            paintRoute(game.route, game.reachesGoal());
            for (const w of game.board.watchers) paintLamp(w, game.angleOf(w));
            paintSquad(game, seconds);
            ctx.restore();
        },
    };
}
