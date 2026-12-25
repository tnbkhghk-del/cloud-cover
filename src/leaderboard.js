// Today's scores, kept on this device only. Falls back to memory when storage is blocked.
const PREFIX = 'cloud-cover:scores:';
const KEEP = 10;

export function createLeaderboard(storage) {
    const memory = new Map();

    const read = (day) => {
        let list = memory.get(day);
        try {
            const saved = storage?.getItem(PREFIX + day);
            if (saved) list = JSON.parse(saved);
        } catch { /* blocked or damaged storage: use what is in memory */
        }
        return Array.isArray(list) ? list : [];
    };

    const write = (day, list) => {
        memory.set(day, list);
        try {
            storage?.setItem(PREFIX + day, JSON.stringify(list));
        } catch { /* storage full or blocked: the scores last until the page closes */
        }
    };

    return {
        top: (day) => read(day),
        /** Add a score. Returns its place, counting from 1, or 0 when it is outside the top ten. */
        add(day, initials, score) {
            const entry = {initials, score};
            // On equal scores the earlier visitor stays ahead.
            const list = [...read(day), entry].sort((a, b) => b.score - a.score);
            const place = list.indexOf(entry) + 1;
            write(day, list.slice(0, KEEP));
            return place <= KEEP ? place : 0;
        },
        clear(day) {
            memory.delete(day);
            try {
                storage?.removeItem(PREFIX + day);
            } catch { /* nothing stored */
            }
        },
    };
}
