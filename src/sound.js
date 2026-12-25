// Every sound is made here from oscillators and noise. There are no audio files.
export function createSound() {
    let audio = null, out = null, noise = null, muted = false, lastDraw = 0, lastSeen = 0;

    const wake = () => {
        if (!audio) {
            const Audio = window.AudioContext;
            if (!Audio) return;
            audio = new Audio();
            out = audio.createGain();
            out.gain.value = muted ? 0 : 0.5;
            out.connect(audio.destination);
            noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
            const data = noise.getChannelData(0);
            for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        }
        if (audio.state === 'suspended') audio.resume().catch(() => {
        });
    };

    const envelope = (at, length, volume) => {
        const gain = audio.createGain();
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
        gain.connect(out);
        return gain;
    };

    const tone = (from, to, length, volume = 0.2, type = 'triangle', delay = 0) => {
        const at = audio.currentTime + delay, osc = audio.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(from, at);
        osc.frequency.exponentialRampToValueAtTime(to, at + length);
        osc.connect(envelope(at, length, volume));
        osc.start(at);
        osc.stop(at + length + 0.02);
    };

    const puff = (from, to, length, volume) => {
        const at = audio.currentTime, source = audio.createBufferSource(), filter = audio.createBiquadFilter();
        source.buffer = noise;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(from, at);
        filter.frequency.exponentialRampToValueAtTime(to, at + length);
        source.connect(filter).connect(envelope(at, length, volume));
        source.start(at, Math.random() * 0.4, length);
    };

    const sounds = {
        draw() {
            if (audio.currentTime - lastDraw < 0.07) return;
            lastDraw = audio.currentTime;
            tone(420, 480, 0.04, 0.05);
        },
        linked() {
            tone(523, 523, 0.12);
            tone(784, 784, 0.18, 0.2, 'triangle', 0.08);
        },
        cloud() {
            puff(1600, 200, 0.45, 0.5);
        },
        uncloud() {
            puff(300, 1400, 0.25, 0.3);
        },
        denied() {
            tone(180, 150, 0.16, 0.2, 'square');
        },
        go() {
            tone(330, 660, 0.3, 0.2, 'sawtooth');
        },
        tick() {
            tone(880, 880, 0.06, 0.15, 'square');
        },
        seen() {
            if (audio.currentTime - lastSeen < 0.12) return;
            lastSeen = audio.currentTime;
            tone(960, 900, 0.07, 0.12, 'square');
        },
        spotted() {
            tone(300, 80, 0.45, 0.3, 'sawtooth');
        },
        stranded() {
            tone(240, 160, 0.3, 0.15);
        },
        home() {
            tone(660, 660, 0.1);
            tone(990, 990, 0.22, 0.2, 'triangle', 0.08);
        },
        finish() {
            [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.3, 0.18, 'triangle', i * 0.12));
        },
        saved() {
            tone(784, 1175, 0.25);
        },
    };

    return {
        wake,
        play(name) {
            if (audio && !muted && audio.state === 'running') sounds[name]?.();
        },
        toggle() {
            muted = !muted;
            if (out) out.gain.value = muted ? 0 : 0.5;
            return muted;
        },
    };
}
