// Makes boards away from the screen thread, so drawing never waits for the solver.
import {makeBoard} from './maps.js';

self.addEventListener('message', ({data: {key, seed, level}}) => {
    try {
        self.postMessage({key, board: makeBoard(seed, level)});
    } catch (error) {
        self.postMessage({key, error: String(error)});
    }
});
