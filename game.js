// ============================================================
// MEGAMANIA REMAKE - ARCADE REMIX (FINAL POLISH)
// ============================================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Internal resolution (pixel art)
const W = 240;
const H = 320;
canvas.width = W;
canvas.height = H;

// ===== AUDIO ENGINE =====
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx;
function ensureAudio() { if (!audioCtx) audioCtx = new AudioCtx(); }

function playSound(freq, type, decay, volume = 0.1) {
    ensureAudio();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(10, audioCtx.currentTime + decay);
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + decay);
    osc.start();
    osc.stop(audioCtx.currentTime + decay);
}

const playLaser = () => playSound(1200, 'square', 0.15, 0.08);
const playExplosion = () => playSound(150, 'triangle', 0.3, 0.2);
function playLevelUp() {
    [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => playSound(f, 'sine', 0.2, 0.1), i * 100);
    });
}

// ===== MODERN NEON PALETTE =====
const COLORS = {
    0: 'transparent',
    1: '#ff0055', // Red/Pink (Enemy shots)
    2: '#00ff88', // Green Neon
    3: '#00ccff', // Cyan (Player shots)
    4: '#ffdd00', // Yellow
    5: '#ff8800', // Orange
    6: '#ffffff', // White
    7: '#ff00aa', // Magenta
    8: '#8844ff', // Purple
    9: '#5522aa', // Dark Purple (Shadow)
    10: '#ffaa88', // Skin/Bread light
    11: '#cc7755', // Bread shadow
    12: '#444466', // Metal blue
    13: '#777799', // Metal light
    14: '#0066ff', // Deep Blue
    15: '#00cc88', // Dark Green
    16: '#ff66aa', // Soft Pink
};

// ===== PIXEL ART SPRITES (12x10) =====
const SHIP_SPRITE = [
    [0,0,0,0,0,6,6,0,0,0,0,0],
    [0,0,0,0,3,6,6,3,0,0,0,0],
    [0,0,0,3,3,3,3,3,3,0,0,0],
    [0,0,3,3,3,3,3,3,3,3,0,0],
    [0,14,3,3,3,3,3,3,3,3,14,0],
    [14,14,3,3,14,14,14,14,3,3,14,14],
    [14,14,14,14,14,14,14,14,14,14,14,14],
    [3,3,14,14,14,14,14,14,14,14,3,3],
    [0,2,2,0,0,0,0,0,0,2,2,0],
    [0,0,2,0,0,0,0,0,0,2,0,0],
];

const HAMBURGER_SPRITE = [
    [0,0,0,10,10,10,10,10,10,0,0,0],
    [0,0,10,10,10,6,6,10,10,10,0,0],
    [0,10,10,10,10,10,10,10,11,11,11,0],
    [0,2,2,15,15,15,15,15,15,2,2,0],
    [4,4,4,4,4,4,4,4,4,4,4,4],
    [0,1,1,1,1,1,1,1,1,1,1,0],
    [11,11,11,11,11,11,11,11,11,11,11,11],
    [0,11,11,11,11,11,11,11,11,11,11,0],
    [0,0,11,11,11,11,11,11,11,11,0,0],
    [0,0,0,0,0,0,0,0,0,0,0,0],
];

const COOKIE_SPRITE = [
    [0,0,0,10,10,10,10,10,0,0,0,0],
    [0,0,10,10,10,10,10,10,11,11,0,0],
    [0,10,10,9,10,10,10,10,11,11,11,0],
    [10,10,10,10,10,10,9,10,11,11,11,11],
    [10,10,9,10,10,10,10,10,10,11,11,11],
    [10,10,10,10,10,9,10,10,10,11,11,11],
    [10,10,10,10,10,10,10,10,11,11,11,11],
    [0,10,10,9,10,10,10,11,11,11,11,0],
    [0,0,11,11,11,11,11,11,11,11,0,0],
    [0,0,0,0,0,0,0,0,0,0,0,0],
];

const IRON_SPRITE = [
    [0,0,0,0,8,8,8,8,0,0,0,0],
    [0,0,0,8,8,6,6,8,8,0,0,0],
    [0,0,0,8,8,8,8,8,8,0,0,0],
    [0,0,12,12,12,12,12,12,12,12,0,0],
    [0,12,12,12,13,13,13,12,12,12,12,0],
    [12,12,12,13,13,6,6,13,13,12,12,12],
    [12,12,13,13,6,6,6,6,13,13,12,12],
    [12,12,12,13,13,13,13,13,13,12,12,12],
    [0,12,12,12,12,12,12,12,12,12,12,0],
    [0,0,12,12,12,12,12,12,12,12,0,0],
];

const BOWTIE_SPRITE = [
    [7,16,16,0,0,0,0,0,0,16,16,7],
    [16,7,7,16,0,0,0,0,16,7,7,16],
    [16,7,7,7,16,0,0,16,7,7,7,16],
    [0,16,7,7,7,16,16,7,7,7,16,0],
    [0,0,16,7,7,6,6,7,7,16,0,0],
    [0,0,16,7,7,6,6,7,7,16,0,0],
    [0,16,7,7,7,16,16,7,7,7,16,0],
    [16,7,7,7,16,0,0,16,7,7,7,16],
    [16,7,7,16,0,0,0,0,16,7,7,16],
    [7,16,16,0,0,0,0,0,0,16,16,7],
];

const DIAMOND_SPRITE = [
    [0,0,0,0,0,6,6,0,0,0,0,0],
    [0,0,0,0,3,6,6,3,0,0,0,0],
    [0,0,0,3,3,3,3,3,3,0,0,0],
    [0,0,3,3,3,6,6,3,3,3,0,0],
    [0,3,3,3,6,3,3,6,3,3,3,0],
    [3,3,3,6,3,3,3,3,6,3,3,3],
    [0,3,3,6,3,3,3,3,6,3,3,0],
    [0,0,3,3,6,3,3,6,3,3,0,0],
    [0,0,0,3,3,6,6,3,3,0,0,0],
    [0,0,0,0,0,3,3,0,0,0,0,0],
];

const ENEMY_SPRITES = [HAMBURGER_SPRITE, COOKIE_SPRITE, IRON_SPRITE, BOWTIE_SPRITE, DIAMOND_SPRITE];
const ENEMY_NAMES = ['HAMBÚRGUERES', 'BISCOITOS', 'FERROS RETRO', 'GRAVATAS', 'DIAMANTES'];

const spriteCache = {};
function prerenderSprite(name, data, scale) {
    const key = name + '_' + scale;
    if (spriteCache[key]) return spriteCache[key];
    const sw = Math.ceil(data[0].length * scale);
    const sh = Math.ceil(data.length * scale);
    const off = document.createElement('canvas');
    off.width = sw; off.height = sh;
    const oc = off.getContext('2d');
    data.forEach((row, r) => {
        row.forEach((ci, c) => {
            if (ci === 0) return;
            oc.fillStyle = COLORS[ci];
            oc.fillRect(c * scale, r * scale, Math.ceil(scale), Math.ceil(scale));
        });
    });
    spriteCache[key] = off;
    return off;
}

// ===== GAME STATE =====
let state = 'start';
let score = 0, lives = 3, level = 1, energy = 100;
let lastTime = 0, shakeTime = 0;
const BASE_ENERGY_DRAIN = 3.5;

const player = { x: W / 2, y: H - 45, w: 20, h: 16, speed: 155 };
let bullets = [], enemyBullets = [], enemies = [], explosions = [], stars = [];
const keys = {};
let mobileLeft = false, mobileRight = false, mobileFire = false, fireTimer = 0;
const FIRE_COOLDOWN = 0.17; 

// Scaling configuration
const ENEMY_SCALE = 1.35; // ~32% reduction from original 2.0
const ENEMY_W = 12 * ENEMY_SCALE;
const ENEMY_H = 10 * ENEMY_SCALE;

// ===== BACKGROUND =====
function initStars() {
    stars = Array.from({ length: 45 }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        s: 7 + Math.random() * 15, o: 0.1 + Math.random() * 0.45
    }));
}
function updateStars(dt) {
    stars.forEach(s => {
        s.y += s.s * dt;
        if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
    });
}
function drawStars() {
    stars.forEach(s => {
        ctx.fillStyle = `rgba(170, 170, 255, ${s.o})`;
        ctx.fillRect(Math.floor(s.x), Math.floor(s.y), 1, 1);
    });
}

// ===== ENEMIES =====
function spawnWave() {
    enemies = [];
    const spriteIdx = (level - 1) % ENEMY_SPRITES.length;
    const rows = 3, cols = 8;
    const spacingX = 26, spacingY = 22;
    const startX = (W - (cols - 1) * spacingX) / 2;
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            enemies.push({
                x: startX + c * spacingX, y: 30 + r * spacingY,
                baseX: startX + c * spacingX, baseY: 30 + r * spacingY,
                w: ENEMY_W, h: ENEMY_H, spriteIdx, alive: true,
                phase: (c * 0.25) + (r * 0.4),
                row: r, col: c
            });
        }
    }
}

function updateEnemies(dt) {
    const levelFactor = Math.min(level, 12);
    const speedMult = 1 + (levelFactor - 1) * 0.22;
    const zigzagSpeed = 1.3 * speedMult;
    const zigzagAmp = 38 + (levelFactor * 1.5);
    const descendSpeed = (7 + levelFactor * 2.2) * speedMult;
    
    let aliveCount = 0;
    enemies.forEach(e => {
        if (!e.alive) return;
        aliveCount++;
        e.phase += dt * zigzagSpeed;
        e.x = e.baseX + Math.sin(e.phase) * zigzagAmp;
        e.baseY += descendSpeed * dt;
        e.y = e.baseY + Math.cos(e.phase * 0.6) * 4; 
        
        if (e.baseY > H - 50) e.baseY = -20;

        if (rectsCollide(e.x - e.w/2, e.y - e.h/2, e.w, e.h, player.x - 7, player.y - 6, 14, 12)) {
            playerHit(); e.alive = false;
        }
    });

    // Enemy Shooting Logic - Higher level = more pressure
    const shootingProb = 0.006 + (levelFactor * 0.0035);
    const bulletSpeed = 95 + (levelFactor * 16);
    
    if (Math.random() < shootingProb && enemies.some(e => e.alive)) {
        const active = enemies.filter(e => e.alive);
        const s = active[Math.floor(Math.random() * active.length)];
        
        // Burst fire logic
        let bursts = 1;
        if (level >= 7) bursts = 3;
        else if (level >= 3) bursts = 2;

        for (let i = 0; i < bursts; i++) {
            setTimeout(() => {
                if (state === 'playing') {
                    enemyBullets.push({ 
                        x: s.x, 
                        y: s.y + 4, 
                        vy: bulletSpeed * (0.95 + Math.random() * 0.15) 
                    });
                }
            }, i * 140);
        }
    }

    if (aliveCount === 0 && state === 'playing') triggerLevelTransition();
}

function drawEnemies() {
    enemies.forEach(e => {
        if (!e.alive) return;
        const s = prerenderSprite('e' + e.spriteIdx, ENEMY_SPRITES[e.spriteIdx], ENEMY_SCALE);
        ctx.drawImage(s, Math.floor(e.x - s.width / 2), Math.floor(e.y - s.height / 2));
    });
}

// ===== OBJECTS =====
function updateBullets(dt) {
    bullets = bullets.filter(b => {
        b.y -= 330 * dt;
        let hit = false;
        for (let e of enemies) {
            if (e.alive && rectsCollide(b.x - 1, b.y - 5, 2, 8, e.x - e.w/2, e.y - e.h/2, e.w, e.h)) {
                e.alive = false; hit = true; score += 10 * level;
                spawnExplosion(e.x, e.y, COLORS[2]); playExplosion(); updateHUD();
                break;
            }
        }
        return !hit && b.y > -10;
    });

    enemyBullets = enemyBullets.filter(b => {
        b.y += b.vy * dt;
        if (rectsCollide(b.x - 1, b.y - 4, 2, 6, player.x - 7, player.y - 6, 14, 12)) {
            playerHit(); return false;
        }
        return b.y < H + 10;
    });
}

function drawBullets() {
    // Player - Cyan Glow
    bullets.forEach(b => {
        ctx.fillStyle = '#fff';
        ctx.fillRect(Math.floor(b.x - 1), Math.floor(b.y - 4), 2, 8);
        ctx.shadowBlur = 8; ctx.shadowColor = COLORS[3];
        ctx.fillStyle = COLORS[3];
        ctx.fillRect(Math.floor(b.x - 1), Math.floor(b.y - 4), 2, 8);
        ctx.shadowBlur = 0;
    });

    // Enemy - Brighter Neon Pink/Red
    enemyBullets.forEach(b => {
        ctx.fillStyle = '#fff';
        ctx.fillRect(Math.floor(b.x - 1), Math.floor(b.y - 3), 2, 6);
        ctx.shadowBlur = 12; ctx.shadowColor = COLORS[1];
        ctx.fillStyle = COLORS[1];
        ctx.fillRect(Math.floor(b.x - 1.5), Math.floor(b.y - 3.5), 3, 7);
        ctx.shadowBlur = 0;
    });
}

function spawnExplosion(x, y, color) {
    const parts = Array.from({ length: 14 }, () => ({
        x, y, vx: (Math.random() - 0.5) * 130, vy: (Math.random() - 0.5) * 130,
        l: 0.4 + Math.random() * 0.3, c: color
    }));
    explosions.push({ parts });
}

function updateExplosions(dt) {
    explosions = explosions.filter(ex => {
        ex.parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt; });
        return ex.parts.some(p => p.l > 0);
    });
}

function drawExplosions() {
    explosions.forEach(ex => ex.parts.forEach(p => {
        if (p.l <= 0) return;
        ctx.globalAlpha = p.l * 1.5; ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.2, 0, 7); ctx.fill();
    }));
    ctx.globalAlpha = 1;
}

// ===== PLAYER =====
function updatePlayer(dt) {
    const move = (keys['ArrowLeft'] || keys['a'] || mobileLeft ? -1 : 0) + (keys['ArrowRight'] || keys['d'] || mobileRight ? 1 : 0);
    player.x += move * player.speed * dt;
    player.x = Math.max(10, Math.min(W - 10, player.x));
    
    fireTimer -= dt;
    if ((keys[' '] || mobileFire) && fireTimer <= 0) {
        bullets.push({ x: player.x, y: player.y - 10 });
        fireTimer = FIRE_COOLDOWN; playLaser();
    }
}

function drawPlayer() {
    const s = prerenderSprite('ship', SHIP_SPRITE, 1.8);
    let ox = 0, oy = 0;
    if (shakeTime > 0) { ox = (Math.random()-0.5)*4; oy = (Math.random()-0.5)*4; }
    
    ctx.drawImage(s, Math.floor(player.x - s.width / 2 + ox), Math.floor(player.y - s.height / 2 + oy));
    
    // Engine
    const h = 5 + Math.random() * 6;
    ctx.fillStyle = COLORS[3];
    ctx.fillRect(player.x - 3 + ox, player.y + 7 + oy, 2, h);
    ctx.fillRect(player.x + 1 + ox, player.y + 7 + oy, 2, h);
    ctx.fillStyle = '#fff';
    ctx.fillRect(player.x - 2 + ox, player.y + 7 + oy, 1, h * 0.6);
    ctx.fillRect(player.x + 2 + ox, player.y + 7 + oy, 1, h * 0.6);
}

// ===== SYSTEM =====
function playerHit() {
    lives--; shakeTime = 0.3;
    spawnExplosion(player.x, player.y, COLORS[1]); playExplosion(); updateHUD();
    if (lives <= 0) { 
        state = 'gameover'; 
        document.getElementById('final-score').textContent = score; 
        document.getElementById('gameover-overlay').classList.remove('hidden'); 
    }
    else { 
        player.x = W / 2; energy = 100; 
        bullets = []; enemyBullets = []; 
    }
}

function triggerLevelTransition() {
    state = 'transition';
    level++;
    const overlay = document.getElementById('level-overlay');
    document.getElementById('level-title').textContent = `LEVEL ${level}`;
    document.getElementById('level-enemy-name').textContent = ENEMY_NAMES[(level - 1) % ENEMY_NAMES.length];
    overlay.classList.remove('hidden');
    playLevelUp();
    setTimeout(() => {
        overlay.classList.add('hidden');
        energy = 100; updateHUD(); spawnWave();
        state = 'playing'; lastTime = performance.now();
    }, 1800);
}

function updateHUD() {
    document.getElementById('score').textContent = String(score).padStart(4, '0');
    document.getElementById('level').textContent = level;
    document.getElementById('lives').textContent = '♥'.repeat(Math.max(0, lives));
}

function rectsCollide(x1, y1, w1, h1, x2, y2, w2, h2) {
    return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
}

// ===== LOOP =====
function loop(t) {
    requestAnimationFrame(loop);
    const dt = Math.min((t - lastTime) / 1000, 0.05);
    lastTime = t;
    
    let sx = 0, sy = 0;
    if (shakeTime > 0) {
        shakeTime -= dt;
        sx = (Math.random() - 0.5) * 6;
        sy = (Math.random() - 0.5) * 6;
    }

    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = '#050508'; ctx.fillRect(-10, -10, W+20, H+20);
    
    updateStars(dt); drawStars();
    
    if (state === 'playing') {
        updatePlayer(dt); updateEnemies(dt); updateBullets(dt); updateExplosions(dt);
        
        // Energy drain increases slightly with level
        const currentDrain = BASE_ENERGY_DRAIN + (Math.min(level, 10) * 0.2);
        energy -= currentDrain * dt;
        
        if (energy <= 0) { energy = 0; playerHit(); }
        document.getElementById('energy-bar').style.width = energy + '%';
        
        drawPlayer(); drawEnemies(); drawBullets(); drawExplosions();
    } else if (state === 'paused' || state === 'transition') {
        drawPlayer(); drawEnemies(); drawBullets(); drawExplosions();
    }
    
    ctx.restore();
}

// ===== INPUT =====
window.addEventListener('keydown', e => { 
    keys[e.key] = true; 
    if (e.key.toLowerCase() === 'p') togglePause(); 
    if (e.key === ' ') e.preventDefault(); 
});
window.addEventListener('keyup', e => keys[e.key] = false);

function togglePause() {
    if (state === 'playing') { state = 'paused'; document.getElementById('pause-overlay').classList.remove('hidden'); }
    else if (state === 'paused') { state = 'playing'; lastTime = performance.now(); document.getElementById('pause-overlay').classList.add('hidden'); }
}

document.getElementById('start-btn').onclick = () => { 
    document.getElementById('start-overlay').classList.add('hidden'); 
    ensureAudio(); score = 0; lives = 3; level = 1; energy = 100; 
    spawnWave(); updateHUD(); state = 'playing'; lastTime = performance.now(); 
};
document.getElementById('restart-btn').onclick = () => { 
    document.getElementById('gameover-overlay').classList.add('hidden'); 
    score = 0; lives = 3; level = 1; energy = 100; 
    spawnWave(); updateHUD(); state = 'playing'; lastTime = performance.now(); 
};
document.getElementById('pause-btn').onclick = togglePause;
document.getElementById('resume-btn').onclick = togglePause;

const addTouch = (id, dn, up) => {
    const el = document.getElementById(id);
    el.ontouchstart = e => { e.preventDefault(); dn(); };
    el.ontouchend = e => { e.preventDefault(); up(); };
    el.onmousedown = e => { e.preventDefault(); dn(); };
    el.onmouseup = e => { e.preventDefault(); up(); };
};
addTouch('btn-left', () => mobileLeft = true, () => mobileLeft = false);
addTouch('btn-right', () => mobileRight = true, () => mobileRight = false);
addTouch('btn-fire', () => mobileFire = true, () => mobileFire = false);

initStars(); lastTime = performance.now(); requestAnimationFrame(loop);
