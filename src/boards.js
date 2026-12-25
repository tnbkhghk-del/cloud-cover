// Board store: asks the worker for boards ahead of time and keeps them for the day.
import {makeBoard} from './maps.js';

export function createBoards(startWorker) {
    const ready = new Map(), asked = new Set();
    let worker = null;

    const makeHere = (key, seed, level) => setTimeout(() => {
        try {
            ready.set(key, makeBoard(seed, level));
        } catch (error) {
            ready.set(key, null);
            console.error(error);
        }
    });

    const stopWorker = () => {
        worker?.terminate();
        worker = null;
        for (const key of asked) {
            if (!ready.has(key)) makeHere(key, ...key.split('/').map(Number));
        }
    };

    try {
        worker = startWorker();
        worker.addEventListener('message', ({data}) => {
            if (data.error) console.error(data.error);
            ready.set(data.key, data.board ?? null);
        });
        worker.addEventListener('error', stopWorker);
    } catch {
        worker = null;
    }

    const ask = (seed, level) => {
        const key = `${seed}/${level}`;
        if (asked.has(key)) return;
        asked.add(key);
        if (worker) worker.postMessage({key, seed, level});
        else makeHere(key, seed, level);
    };

    return {
        ask,
        /** The board, null when none could be made, or undefined while it is being made. */
        get(seed, level) {
            ask(seed, level);
            return ready.get(`${seed}/${level}`);
        },
    };
}
