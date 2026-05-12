// ===== MEGAMANIA ARCADE REMIX — MAIN ENGINE =====
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const GW = 240, GH = 320; // Internal game resolution

function resize() {
    const dpr = window.devicePixelRatio || 1;
    const ww = window.innerWidth;
    const wh = window.innerHeight;
    const gameRatio = GW / GH;
    const screenRatio = ww / wh;

    let w, h;
    if (screenRatio > gameRatio) {
        h = wh;
        w = h * gameRatio;
    } else {
        w = ww;
        h = w / gameRatio;
    }

    // Set display size
    cv.style.width = `${w}px`;
    cv.style.height = `${h}px`;

    // Set actual canvas size for high resolution
    cv.width = w * dpr;
    cv.height = h * dpr;

    // Scale context to match game resolution
    ctx.scale(w * dpr / GW, h * dpr / GH);

    // Ensure crisp pixel art
    ctx.imageSmoothingEnabled = false;
    ctx.webkitImageSmoothingEnabled = false;
    ctx.mozImageSmoothingEnabled = false;
}
resize();
window.addEventListener('resize', resize);

// ===== STATE =====
let state = 'menu'; // menu, playing, paused, transition, gameover
let score = 0, lives = 3, level = 1, energy = 100, hiScore = +localStorage.getItem('mega_hi') || 0;
let lastT = 0, shakeT = 0, transT = 0, menuSel = 0;
const MENU_ITEMS = ['START GAME', 'HIGH SCORE'];
const ESC = 1.4; // Enemy sprite scale

// Player
const P = { x: GW / 2, y: GH - 38, spd: 160 };
let bullets = [], eBullets = [], enemies = [], particles = [], stars = [];
const keys = {};
let ml = false, mr = false, mf = false, ft = 0;
const FC = 0.15; // fire cooldown

// ===== PARALLAX STARS =====
function initStars() {
    stars = [];
    for (let i = 0; i < 3; i++) // 3 layers
        for (let j = 0; j < 20; j++)
            stars.push({ x: Math.random()*GW, y: Math.random()*GH, s: 4+i*8+Math.random()*6, o: 0.15+i*0.15, l: i });
}

function updStars(dt) {
    stars.forEach(s => { s.y += s.s * dt; if (s.y > GH) { s.y = -1; s.x = Math.random() * GW; } });
}

function drwStars() {
    stars.forEach(s => {
        ctx.globalAlpha = s.o;
        ctx.fillStyle = s.l === 2 ? '#aaf' : s.l === 1 ? '#88a' : '#446';
        ctx.fillRect(s.x|0, s.y|0, s.l === 2 ? 2 : 1, s.l === 2 ? 2 : 1);
    });
    ctx.globalAlpha = 1;
}

// ===== ENEMIES =====
function spawnWave() {
    enemies = [];
    const si = (level - 1) % ENEMY_SPRITES.length;
    const rows = Math.min(3 + Math.floor(level / 4), 5);
    const cols = Math.min(6 + Math.floor(level / 3), 9);
    const sx = 22, sy = 20;
    const ox = (GW - (cols - 1) * sx) / 2;
    const margin = 20; // top margin
    for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++)
            enemies.push({
                x: ox + c * sx, y: margin + r * sy,
                bx: ox + c * sx, by: margin + r * sy,
                si, alive: true, ph: c * 0.3 + r * 0.5, r, c,
                w: 12 * ESC, h: 10 * ESC
            });
}

function updEnemies(dt) {
    const lf = Math.min(level, 15);
    const sm = 1 + (lf - 1) * 0.18;
    const zs = 1.4 * sm, za = Math.min(32 + lf * 2, 55);
    const ds = (5 + lf * 1.8) * sm;
    let alive = 0;

    enemies.forEach(e => {
        if (!e.alive) return;
        alive++;
        e.ph += dt * zs;
        // Zigzag + clamp to screen (leave a small margin)
        let nx = e.bx + Math.sin(e.ph) * za;
        const hw = e.w / 2;
        nx = Math.max(hw + 4, Math.min(GW - hw - 4, nx));
        e.x = nx;
        
        e.by += ds * dt;
        e.y = e.by + Math.cos(e.ph * 0.6) * 3;
        
        // Loop back to top but stay below HUD and above fuel bar
        const HUD_BOTTOM = 30;
        const FUEL_TOP = GH - 40;
        if (e.by > FUEL_TOP) e.by = HUD_BOTTOM;

        if (boxHit(e.x - e.w/2, e.y - e.h/2, e.w, e.h, P.x - 7, P.y - 6, 14, 12)) {
            hitPlayer(); e.alive = false;
        }
    });

    // Enemy fire
    const prob = 0.005 + lf * 0.003;
    const bspd = 85 + lf * 14;
    if (Math.random() < prob) {
        const a = enemies.filter(e => e.alive);
        if (a.length && eBullets.length < 5 + Math.floor(lf / 2)) {
            const s = a[Math.random() * a.length | 0];
            const bursts = level >= 7 ? 3 : level >= 3 ? 2 : 1;
            for (let i = 0; i < bursts; i++)
                setTimeout(() => { if (state === 'playing') eBullets.push({ x: s.x, y: s.y + 5, vy: bspd * (0.92 + Math.random() * 0.16) }); }, i * 120);
        }
    }
    if (alive === 0 && state === 'playing') startTransition();
}

function drwEnemies() {
    enemies.forEach(e => {
        if (!e.alive) return;
        const s = renderSprite('e' + e.si, ENEMY_SPRITES[e.si], ESC);
        ctx.drawImage(s, (e.x - s.width / 2)|0, (e.y - s.height / 2)|0);
    });
}

// ===== BULLETS =====
function updBullets(dt) {
    bullets = bullets.filter(b => {
        b.y -= 340 * dt;
        for (let e of enemies) {
            if (e.alive && boxHit(b.x - 1, b.y - 4, 2, 8, e.x - e.w/2, e.y - e.h/2, e.w, e.h)) {
                e.alive = false; score += 10 * level;
                boom(e.x, e.y, '#0f8'); playExplosion();
                return false;
            }
        }
        return b.y > -10;
    });
    eBullets = eBullets.filter(b => {
        b.y += b.vy * dt;
        if (boxHit(b.x - 1, b.y - 3, 2, 6, P.x - 7, P.y - 6, 14, 12)) { hitPlayer(); return false; }
        return b.y < GH + 5;
    });
}

function drwBullets() {
    bullets.forEach(b => {
        ctx.shadowBlur = 6; ctx.shadowColor = '#0cf';
        ctx.fillStyle = '#fff'; ctx.fillRect((b.x-1)|0, (b.y-4)|0, 2, 8);
        ctx.shadowBlur = 0;
    });
    eBullets.forEach(b => {
        ctx.shadowBlur = 8; ctx.shadowColor = '#f05';
        ctx.fillStyle = '#f88'; ctx.fillRect((b.x-1)|0, (b.y-3)|0, 2, 6);
        ctx.shadowBlur = 0;
    });
}

// ===== PARTICLES =====
function boom(x, y, col) {
    for (let i = 0; i < 12; i++)
        particles.push({ x, y, vx: (Math.random()-.5)*140, vy: (Math.random()-.5)*140, l: .35+Math.random()*.25, c: col });
}

function updParts(dt) {
    particles = particles.filter(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt; return p.l > 0; });
}

function drwParts() {
    particles.forEach(p => {
        ctx.globalAlpha = Math.min(1, p.l * 2.5);
        ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.2, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
}

// ===== PLAYER =====
function updPlayer(dt) {
    const d = (keys.ArrowLeft || keys.a || ml ? -1 : 0) + (keys.ArrowRight || keys.d || mr ? 1 : 0);
    P.x = Math.max(10, Math.min(GW - 10, P.x + d * P.spd * dt));
    ft -= dt;
    if ((keys[' '] || mf) && ft <= 0) { bullets.push({ x: P.x, y: P.y - 10 }); ft = FC; playLaser(); }
}

function drwPlayer() {
    const s = renderSprite('ship', SP_SHIP, 1.7);
    let ox = 0, oy = 0;
    if (shakeT > 0) { ox = (Math.random()-.5)*5; oy = (Math.random()-.5)*5; }
    ctx.drawImage(s, (P.x - s.width/2 + ox)|0, (P.y - s.height/2 + oy)|0);
    // Thruster
    const h = 4 + Math.random() * 5;
    ctx.fillStyle = '#0cf'; ctx.fillRect(P.x - 3 + ox, P.y + 7 + oy, 2, h); ctx.fillRect(P.x + 1 + ox, P.y + 7 + oy, 2, h);
    ctx.fillStyle = '#fff'; ctx.fillRect(P.x - 2 + ox, P.y + 7 + oy, 1, h * .6); ctx.fillRect(P.x + 2 + ox, P.y + 7 + oy, 1, h * .6);
}

// ===== HUD =====
function drwHUD() {
    ctx.font = '7px monospace'; ctx.textBaseline = 'top';
    // Score
    ctx.fillStyle = '#0f8'; ctx.textAlign = 'left';
    ctx.fillText('SCORE', 6, 5); ctx.fillText(String(score).padStart(6, '0'), 6, 14);
    // Level
    ctx.fillStyle = '#0cf'; ctx.textAlign = 'center';
    ctx.fillText('LEVEL', GW/2, 5); ctx.fillText(level, GW/2, 14);
    // Lives
    ctx.fillStyle = '#f0a'; ctx.textAlign = 'right';
    ctx.fillText('LIVES', GW - 6, 5);
    for (let i = 0; i < lives; i++) { ctx.fillStyle = '#f0a'; ctx.fillRect(GW - 8 - i * 9, 14, 7, 7); }
    // Energy bar
    ctx.fillStyle = '#222'; ctx.fillRect(20, GH - 14, GW - 40, 5);
    const ep = Math.max(0, energy) / 100;
    const grd = ctx.createLinearGradient(20, 0, GW - 20, 0);
    grd.addColorStop(0, '#f05'); grd.addColorStop(0.5, '#fd0'); grd.addColorStop(1, '#0f8');
    ctx.fillStyle = grd; ctx.fillRect(20, GH - 14, (GW - 40) * ep, 5);
    ctx.fillStyle = '#fd0'; ctx.font = '5px monospace'; ctx.textAlign = 'center';
    ctx.fillText('ENERGY', GW / 2, GH - 22);
    // Enemy name
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.font = '5px monospace';
    ctx.fillText(ENEMY_NAMES[(level-1) % ENEMY_NAMES.length], GW / 2, GH - 30);
}

// ===== MENU SCREEN =====
function drwMenu() {
    // Title
    ctx.fillStyle = '#0cf'; ctx.font = '16px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowBlur = 15; ctx.shadowColor = '#0cf';
    ctx.fillText('MEGAMANIA', GW/2, 80);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f0a'; ctx.font = '7px monospace';
    ctx.fillText('✦ ARCADE REMIX ✦', GW/2, 100);
    // Menu items
    MENU_ITEMS.forEach((t, i) => {
        const sel = i === menuSel;
        ctx.fillStyle = sel ? '#0f8' : '#556';
        ctx.font = (sel ? '8px' : '7px') + ' monospace';
        ctx.fillText((sel ? '▶ ' : '  ') + t, GW/2, 160 + i * 22);
    });
    // Hi Score
    ctx.fillStyle = '#fd0'; ctx.font = '6px monospace';
    ctx.fillText('HI-SCORE: ' + String(hiScore).padStart(6,'0'), GW/2, 230);
    // Controls
    ctx.fillStyle = '#445'; ctx.font = '5px monospace';
    ctx.fillText('ARROWS/WASD MOVE  |  SPACE FIRE  |  P PAUSE', GW/2, 270);
    ctx.fillText('TAP SCREEN TO PLAY ON MOBILE', GW/2, 282);
    // Blinking prompt
    if ((performance.now()/600|0) % 2 === 0) {
        ctx.fillStyle = '#0cf'; ctx.font = '6px monospace';
        ctx.fillText('PRESS ENTER OR TAP TO START', GW/2, 300);
    }
}

// ===== GAME OVER / TRANSITION =====
function drwGameOver() {
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(0, 0, GW, GH);
    ctx.fillStyle = '#f05'; ctx.font = '14px monospace'; ctx.textAlign = 'center';
    ctx.shadowBlur = 10; ctx.shadowColor = '#f05';
    ctx.fillText('GAME OVER', GW/2, 120); ctx.shadowBlur = 0;
    ctx.fillStyle = '#0f8'; ctx.font = '8px monospace';
    ctx.fillText('SCORE: ' + score, GW/2, 160);
    if (score >= hiScore) { ctx.fillStyle = '#fd0'; ctx.fillText('★ NEW HI-SCORE! ★', GW/2, 180); }
    if ((performance.now()/600|0)%2===0) { ctx.fillStyle='#0cf'; ctx.font='6px monospace'; ctx.fillText('PRESS ENTER TO RETRY',GW/2,220); }
}

function drwTransition() {
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0, 0, GW, GH);
    ctx.fillStyle = '#0cf'; ctx.font = '12px monospace'; ctx.textAlign = 'center';
    ctx.shadowBlur = 12; ctx.shadowColor = '#0cf';
    ctx.fillText('LEVEL ' + level, GW/2, 140); ctx.shadowBlur = 0;
    ctx.fillStyle = '#fd0'; ctx.font = '7px monospace';
    ctx.fillText(ENEMY_NAMES[(level-1)%ENEMY_NAMES.length], GW/2, 165);
}

function drwPaused() {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0,0,GW,GH);
    ctx.fillStyle = '#0cf'; ctx.font = '12px monospace'; ctx.textAlign = 'center';
    ctx.fillText('⏸ PAUSED', GW/2, GH/2 - 10);
    ctx.fillStyle = '#888'; ctx.font = '6px monospace';
    ctx.fillText('PRESS P TO RESUME', GW/2, GH/2 + 15);
}

// ===== MOBILE TOUCH =====
function setupTouch() {
    let tid = null;
    cv.addEventListener('touchstart', e => {
        e.preventDefault(); ensureAudio();
        if (state === 'menu') { startGame(); return; }
        if (state === 'gameover') { startGame(); return; }
        const t = e.touches[0];
        const rect = cv.getBoundingClientRect();
        const tx = (t.clientX - rect.left) / rect.width * GW;
        if (tx < GW * 0.33) { ml = true; mr = false; }
        else if (tx > GW * 0.66) { mr = true; ml = false; }
        else { mf = true; }
    });
    cv.addEventListener('touchmove', e => {
        e.preventDefault();
        const t = e.touches[0];
        const rect = cv.getBoundingClientRect();
        const tx = (t.clientX - rect.left) / rect.width * GW;
        ml = tx < GW * 0.33; mr = tx > GW * 0.66;
        mf = !ml && !mr;
    });
    cv.addEventListener('touchend', e => { e.preventDefault(); ml = mr = mf = false; });
    cv.addEventListener('click', () => {
        ensureAudio();
        if (state === 'menu') startGame();
        else if (state === 'gameover') startGame();
    });
}

// ===== GAME FLOW =====
function hitPlayer() {
    lives--; shakeT = 0.3; boom(P.x, P.y, '#f44'); playDeath();
    if (lives <= 0) {
        state = 'gameover';
        if (score > hiScore) { hiScore = score; localStorage.setItem('mega_hi', hiScore); }
    } else { P.x = GW / 2; energy = 100; bullets = []; eBullets = []; }
}

function startTransition() {
    state = 'transition'; level++; transT = 1.8; playLevelUp();
}

function startGame() {
    score = 0; lives = 3; level = 1; energy = 100;
    P.x = GW / 2; bullets = []; eBullets = []; particles = [];
    spawnWave(); state = 'playing'; lastT = performance.now(); playMenuSelect();
}

function boxHit(x1,y1,w1,h1,x2,y2,w2,h2) {
    return x1<x2+w2 && x1+w1>x2 && y1<y2+h2 && y1+h1>y2;
}

// ===== MAIN LOOP =====
function loop(t) {
    requestAnimationFrame(loop);
    const dt = Math.min((t - lastT) / 1000, 0.05);
    lastT = t;

    // Shake offset
    let sx = 0, sy = 0;
    if (shakeT > 0) { shakeT -= dt; sx = (Math.random()-.5)*5; sy = (Math.random()-.5)*5; }

    ctx.save(); ctx.translate(sx, sy);
    ctx.fillStyle = '#02020a'; ctx.fillRect(-5, -5, GW+10, GH+10);
    updStars(dt); drwStars();

    if (state === 'menu') {
        drwMenu();
    } else if (state === 'playing') {
        updPlayer(dt); updEnemies(dt); updBullets(dt); updParts(dt);
        energy -= (3.2 + Math.min(level, 10) * 0.25) * dt;
        if (energy <= 0) { energy = 0; hitPlayer(); }
        drwPlayer(); drwEnemies(); drwBullets(); drwParts(); drwHUD();
    } else if (state === 'paused') {
        drwPlayer(); drwEnemies(); drwBullets(); drwParts(); drwHUD(); drwPaused();
    } else if (state === 'transition') {
        drwPlayer(); drwEnemies(); drwHUD(); drwTransition();
        transT -= dt;
        if (transT <= 0) { energy = 100; spawnWave(); state = 'playing'; }
    } else if (state === 'gameover') {
        drwEnemies(); drwParts(); drwHUD(); drwGameOver();
    }
    ctx.restore();
}

// ===== INPUT =====
addEventListener('keydown', e => {
    keys[e.key] = true;
    if (e.key === ' ') e.preventDefault();
    if (state === 'menu') {
        if (e.key === 'ArrowDown') { menuSel = (menuSel + 1) % MENU_ITEMS.length; playMenuSelect(); }
        if (e.key === 'ArrowUp') { menuSel = (menuSel - 1 + MENU_ITEMS.length) % MENU_ITEMS.length; playMenuSelect(); }
        if (e.key === 'Enter' || e.key === ' ') { ensureAudio(); if (menuSel === 0) startGame(); }
    }
    if (e.key.toLowerCase() === 'p' && (state === 'playing' || state === 'paused')) {
        state = state === 'playing' ? 'paused' : 'playing';
        if (state === 'playing') lastT = performance.now();
    }
    if (state === 'gameover' && (e.key === 'Enter' || e.key === ' ')) startGame();
});
addEventListener('keyup', e => keys[e.key] = false);

// ===== INIT =====
initStars(); setupTouch(); lastT = performance.now(); requestAnimationFrame(loop);
