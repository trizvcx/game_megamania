// ===== AUDIO ENGINE (Web Audio API) =====
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx;
function ensureAudio() { if (!audioCtx) audioCtx = new AudioCtx(); }

function playTone(freq, type, dur, vol) {
    ensureAudio();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination);
    o.type = type;
    o.frequency.setValueAtTime(freq, audioCtx.currentTime);
    o.frequency.exponentialRampToValueAtTime(10, audioCtx.currentTime + dur);
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.start(); o.stop(audioCtx.currentTime + dur);
}

function playLaser() { playTone(1400, 'square', 0.12, 0.06); }
function playExplosion() { playTone(120, 'triangle', 0.25, 0.18); }
function playHit() { playTone(300, 'sawtooth', 0.08, 0.1); }
function playLevelUp() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => playTone(f, 'sine', 0.18, 0.08), i * 90));
}
function playDeath() { playTone(200, 'sawtooth', 0.5, 0.15); }
function playMenuSelect() { playTone(800, 'square', 0.08, 0.05); }
