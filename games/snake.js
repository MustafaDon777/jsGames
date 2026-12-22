// games/snake.js
// Open-world incremental p5.js Snake module with head-relative steering,
// lethal borders & boulders, severed tail pellet timeouts, beetle interactions,
// and full-screen Game Menu integration.

(function () {
    const P5_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/p5.js/1.4.2/p5.min.js';

    let p5Instance = null;
    let rootEl = null;
    let menuEl = null;
    let joystickEl = null;
    let joystickKnobEl = null;
    let keyListener = null;
    let keyUpListener = null;
    let resizeListener = null;

    function ensureP5() {
        return new Promise((resolve, reject) => {
            if (window.p5) {
                resolve(window.p5);
                return;
            }
            const existing = document.querySelector('script[data-p5-hub="true"]');
            if (existing) {
                existing.addEventListener('load', () => resolve(window.p5));
                existing.addEventListener('error', reject);
                return;
            }
            const tag = document.createElement('script');
            tag.src = P5_CDN;
            tag.async = true;
            tag.dataset.p5Hub = 'true';
            tag.onload = () => resolve(window.p5);
            tag.onerror = () => reject(new Error('Failed to load p5.js'));
            document.head.appendChild(tag);
        });
    }

    function injectStyles() {
        if (document.getElementById('snake-hub-styles')) return;
        const style = document.createElement('style');
        style.id = 'snake-hub-styles';
        style.textContent = `
            .snake-fullscreen-wrap {
                position: fixed;
                inset: 0;
                width: 100vw;
                height: 100vh;
                background: radial-gradient(circle at 50% 35%, #1d2614 0%, #0b1109 70%, #050805 100%);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 30;
                overflow: hidden;
                touch-action: none;
            }
            .snake-fullscreen-wrap canvas {
                border-radius: 14px;
                border: 2px solid rgba(110, 231, 183, 0.45);
                box-shadow: 0 0 45px rgba(0, 0, 0, 0.8), 0 0 24px rgba(85, 255, 85, 0.16);
                max-width: 98vw;
                max-height: 95vh;
            }
            .snake-top-bar {
                position: fixed;
                top: 14px;
                right: 16px;
                z-index: 35;
                display: flex;
                gap: 8px;
            }
            .snake-menu-btn {
                background: rgba(15, 23, 42, 0.9);
                color: #6ee7b7;
                border: 1.5px solid rgba(110, 231, 183, 0.6);
                padding: 9px 14px;
                border-radius: 10px;
                font-size: 12px;
                font-weight: 700;
                letter-spacing: 0.06em;
                text-transform: uppercase;
                cursor: pointer;
                transition: transform 0.15s ease, background 0.15s ease;
            }
            .snake-menu-btn:hover {
                background: rgba(16, 185, 129, 0.22);
                transform: translateY(-1px);
            }
            .snake-menu-modal {
                position: fixed;
                inset: 0;
                z-index: 45;
                background: rgba(3, 7, 18, 0.84);
                backdrop-filter: blur(4px);
                display: none;
                align-items: center;
                justify-content: center;
                padding: 16px;
            }
            .snake-menu-modal.open {
                display: flex;
            }
            .snake-menu-card {
                width: 100%;
                max-width: 460px;
                max-height: 90vh;
                overflow-y: auto;
                background: rgba(15, 23, 42, 0.97);
                border: 2px solid rgba(110, 231, 183, 0.5);
                border-radius: 16px;
                padding: 22px;
                color: #f8fafc;
                box-shadow: 0 20px 50px rgba(0, 0, 0, 0.8);
            }
            .snake-menu-card h2 {
                margin: 0 0 14px 0;
                font-size: 20px;
                color: #6ee7b7;
                letter-spacing: 0.05em;
                text-align: center;
            }
            .snake-upgrades-box {
                background: rgba(2, 6, 23, 0.75);
                border: 1px solid rgba(110, 231, 183, 0.25);
                border-radius: 12px;
                padding: 12px;
                margin-bottom: 14px;
            }
            .snake-upgrades-title {
                display: flex;
                justify-content: space-between;
                align-items: center;
                font-size: 12px;
                text-transform: uppercase;
                letter-spacing: 0.06em;
                color: #a7f3d0;
                margin-bottom: 10px;
            }
            .snake-upg-row {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 8px;
                padding: 8px 0;
                border-top: 1px solid rgba(148, 163, 184, 0.14);
                font-size: 12px;
            }
            .snake-upg-row:first-of-type {
                border-top: none;
                padding-top: 0;
            }
            .snake-upg-meta strong {
                display: block;
                color: #f8fafc;
                font-size: 13px;
            }
            .snake-upg-meta span {
                color: #94a3b8;
                font-size: 11px;
            }
            .snake-upg-buy {
                background: #10b981;
                color: #022c22;
                border: none;
                border-radius: 7px;
                padding: 7px 10px;
                font-weight: 700;
                font-size: 11px;
                cursor: pointer;
                white-space: nowrap;
            }
            .snake-upg-buy:disabled {
                background: #334155;
                color: #94a3b8;
                cursor: not-allowed;
            }
            .snake-field {
                margin-bottom: 12px;
                text-align: left;
            }
            .snake-field label {
                display: block;
                font-size: 11px;
                text-transform: uppercase;
                letter-spacing: 0.06em;
                color: #94a3b8;
                margin-bottom: 5px;
            }
            .snake-field select {
                width: 100%;
                padding: 9px 12px;
                border-radius: 8px;
                background: #0f172a;
                color: #f8fafc;
                border: 1px solid rgba(148, 163, 184, 0.35);
                font-size: 13px;
            }
            .snake-actions {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 10px;
                margin-top: 14px;
            }
            .snake-btn {
                padding: 10px 12px;
                border-radius: 9px;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                border: none;
            }
            .snake-btn-primary {
                background: #34d399;
                color: #052e16;
            }
            .snake-btn-secondary {
                background: #334155;
                color: #f1f5f9;
            }
            .snake-btn-exit {
                grid-column: 1 / -1;
                background: rgba(239, 68, 68, 0.18);
                color: #fca5a5;
                border: 1px solid rgba(248, 113, 113, 0.5);
            }
            .snake-joystick {
                position: fixed;
                width: 120px;
                height: 120px;
                display: none;
                pointer-events: none;
                z-index: 34;
            }
            .snake-joystick-base {
                width: 120px;
                height: 120px;
                background: rgba(148, 163, 184, 0.25);
                border: 1.5px solid rgba(110, 231, 183, 0.45);
                border-radius: 50%;
                position: relative;
            }
            .snake-joystick-knob {
                width: 54px;
                height: 54px;
                background: #34d399;
                border-radius: 50%;
                position: absolute;
                top: 33px;
                left: 33px;
                box-shadow: 0 0 14px rgba(52, 211, 153, 0.6);
            }
        `;
        document.head.appendChild(style);
    }

    function exitToHub() {
        cleanup();
        if (typeof window.returnToHub === 'function') {
            window.returnToHub();
        } else {
            const backBtn = document.getElementById('back-to-hub-btn');
            if (backBtn) backBtn.click();
        }
    }

    function cleanup() {
        if (keyListener) {
            window.removeEventListener('keydown', keyListener);
            keyListener = null;
        }
        if (keyUpListener) {
            window.removeEventListener('keyup', keyUpListener);
            keyUpListener = null;
        }
        if (resizeListener) {
            window.removeEventListener('resize', resizeListener);
            resizeListener = null;
        }
        if (p5Instance) {
            p5Instance.remove();
            p5Instance = null;
        }
        if (menuEl && menuEl.parentNode) {
            menuEl.parentNode.removeChild(menuEl);
            menuEl = null;
        }
        if (joystickEl && joystickEl.parentNode) {
            joystickEl.parentNode.removeChild(joystickEl);
            joystickEl = null;
        }
        if (rootEl && rootEl.parentNode) {
            rootEl.parentNode.removeChild(rootEl);
            rootEl = null;
        }
    }

    async function startGame(opts = {}) {
        cleanup();
        injectStyles();

        const host = opts.container || document.body;
        host.innerHTML = '';

        rootEl = document.createElement('div');
        rootEl.className = 'snake-fullscreen-wrap';
        host.appendChild(rootEl);

        const topBar = document.createElement('div');
        topBar.className = 'snake-top-bar';
        topBar.innerHTML = `
            <button type="button" id="snake-upgrades-quick-btn" class="snake-menu-btn">Upgrades (U)</button>
            <button type="button" id="snake-menu-btn" class="snake-menu-btn">Game Menu (Esc)</button>
        `;
        rootEl.appendChild(topBar);

        menuEl = document.createElement('div');
        menuEl.className = 'snake-menu-modal';
        menuEl.innerHTML = `
            <div class="snake-menu-card">
                <h2>Open-World Snake Menu</h2>
                <div class="snake-upgrades-box">
                    <div class="snake-upgrades-title">
                        <span>Incremental Upgrades</span>
                        <span id="snake-essence-display">Essence: 0</span>
                    </div>
                    <div class="snake-upg-row">
                        <div class="snake-upg-meta">
                            <strong id="upg-chomp-label">Faster Chomp (Lv.1)</strong>
                            <span id="upg-chomp-desc">Eat radius & cooldown</span>
                        </div>
                        <button type="button" id="buy-chomp-btn" class="snake-upg-buy">Upgrade</button>
                    </div>
                    <div class="snake-upg-row">
                        <div class="snake-upg-meta">
                            <strong id="upg-space-label">More Space (Lv.1)</strong>
                            <span id="upg-space-desc">Max body segments & fruit value</span>
                        </div>
                        <button type="button" id="buy-space-btn" class="snake-upg-buy">Upgrade</button>
                    </div>
                    <div class="snake-upg-row">
                        <div class="snake-upg-meta">
                            <strong id="upg-predator-label">Apex Jaw & Beetle Hunt (Lv.1)</strong>
                            <span id="upg-predator-desc">Eat beetles at Lv.5+ & resist tail cuts</span>
                        </div>
                        <button type="button" id="buy-predator-btn" class="snake-upg-buy">Upgrade</button>
                    </div>
                </div>

                <div class="snake-field">
                    <label for="snake-control-mode">Control Mode</label>
                    <select id="snake-control-mode">
                        <option value="mouse">Mouse Pointer</option>
                        <option value="keyboard">Arrow Keys (Head-Relative)</option>
                        <option value="joystick">Touch Joystick</option>
                    </select>
                </div>
                <div class="snake-field">
                    <label for="snake-fruit-count">Open-World Fruits</label>
                    <select id="snake-fruit-count">
                        <option value="60">60 Fruits</option>
                        <option value="120" selected>120 Fruits</option>
                        <option value="200">200 Fruits</option>
                    </select>
                </div>
                <div class="snake-actions">
                    <button type="button" id="snake-resume-btn" class="snake-btn snake-btn-primary">Resume</button>
                    <button type="button" id="snake-restart-btn" class="snake-btn snake-btn-secondary">Restart World</button>
                    <button type="button" id="snake-exit-btn" class="snake-btn snake-btn-exit">Exit to Hub</button>
                </div>
            </div>
        `;
        rootEl.appendChild(menuEl);

        joystickEl = document.createElement('div');
        joystickEl.className = 'snake-joystick';
        joystickEl.innerHTML = `<div class="snake-joystick-base"><div class="snake-joystick-knob"></div></div>`;
        rootEl.appendChild(joystickEl);
        joystickKnobEl = joystickEl.querySelector('.snake-joystick-knob');

        const p5Ctor = await ensureP5();

        p5Instance = new p5Ctor((p) => {
            const WORLD_SIZE = 2400;
            const SEGMENT_SPACING = 15;
            const BASE_SPEED = 4.0;
            const HEAD_TURN_RATE = 0.085;
            const JOYSTICK_RADIUS = 60;
            const SEVERED_PELLET_MAX_LIFE = 420; // ~7 seconds at 60fps

            let viewW = 900;
            let viewH = 650;
            let snake = [];
            let heading = 0; // Angle in radians based on snake head
            let currentSpeed = BASE_SPEED;
            let fruits = [];
            let droppedPellets = [];
            let beetles = [];
            let boulders = [];
            let particles = [];
            let floatingTexts = [];
            let totalFruitsGoal = 120;
            let fruitsEaten = 0;
            let essence = 0;
            let gameOver = false;
            let wonWorld = false;
            let deathReason = '';
            let gamePaused = false;
            let controlMode = 'mouse';
            let heldKeys = { left: false, right: false, up: false, down: false };
            let joystickInput = { x: 0, y: 0 };
            let isDragging = false;
            let joystickCenter = { x: 0, y: 0 };
            let activeTouchId = null;

            let upgChompLv = 1;
            let upgSpaceLv = 1;
            let upgPredatorLv = 1;
            let chompCooldown = 0;
            let selfBiteCooldown = 0;
            let beetleBiteCooldown = 0;

            function normalizeAngle(a) {
                while (a > Math.PI) a -= Math.PI * 2;
                while (a < -Math.PI) a += Math.PI * 2;
                return a;
            }

            function getMaxSegments() {
                return 14 + (upgSpaceLv - 1) * 14;
            }

            function getEatRadius() {
                return 26 + (upgChompLv - 1) * 7;
            }

            function getEatCooldownMax() {
                return Math.max(2, 10 - (upgChompLv - 1));
            }

            function canEatBeetles() {
                return upgPredatorLv >= 5;
            }

            function getUpgradeCost(level) {
                return Math.round(15 * Math.pow(1.45, level - 1));
            }

            function syncUpgradeUI() {
                const essenceEl = document.getElementById('snake-essence-display');
                if (essenceEl) essenceEl.textContent = `Essence: ${essence}`;

                const chompCost = getUpgradeCost(upgChompLv);
                const spaceCost = getUpgradeCost(upgSpaceLv);
                const predCost = getUpgradeCost(upgPredatorLv);

                const cLbl = document.getElementById('upg-chomp-label');
                const cDesc = document.getElementById('upg-chomp-desc');
                const cBtn = document.getElementById('buy-chomp-btn');
                if (cLbl && cDesc && cBtn) {
                    cLbl.textContent = `Faster Chomp (Lv.${upgChompLv})`;
                    cDesc.textContent = `Eat radius ${getEatRadius()}px • Cooldown ${getEatCooldownMax()}f`;
                    cBtn.textContent = `${chompCost} Essence`;
                    cBtn.disabled = essence < chompCost;
                }

                const sLbl = document.getElementById('upg-space-label');
                const sDesc = document.getElementById('upg-space-desc');
                const sBtn = document.getElementById('buy-space-btn');
                if (sLbl && sDesc && sBtn) {
                    sLbl.textContent = `More Space (Lv.${upgSpaceLv})`;
                    sDesc.textContent = `Max segments: ${getMaxSegments()} • Fruit essence +${upgSpaceLv}`;
                    sBtn.textContent = `${spaceCost} Essence`;
                    sBtn.disabled = essence < spaceCost;
                }

                const pLbl = document.getElementById('upg-predator-label');
                const pDesc = document.getElementById('upg-predator-desc');
                const pBtn = document.getElementById('buy-predator-btn');
                if (pLbl && pDesc && pBtn) {
                    pLbl.textContent = `Apex Jaw & Beetle Hunt (Lv.${upgPredatorLv})`;
                    pDesc.textContent = canEatBeetles()
                        ? 'ACTIVE: You can eat beetles for bonus essence!'
                        : `Reach Lv.5 to eat beetles (Lv.5 unlocks beetle eating)`;
                    pBtn.textContent = `${predCost} Essence`;
                    pBtn.disabled = essence < predCost;
                }
            }

            function addFloatingText(x, y, label, col) {
                floatingTexts.push({ x, y, label, col, life: 42 });
            }

            function spawnParticles(x, y, col, count = 10) {
                for (let i = 0; i < count; i++) {
                    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
                    const sp = 1.5 + Math.random() * 3.5;
                    particles.push({
                        x,
                        y,
                        vx: Math.cos(a) * sp,
                        vy: Math.sin(a) * sp,
                        life: 26,
                        maxLife: 26,
                        col
                    });
                }
            }

            function populateWorld() {
                fruits = [];
                droppedPellets = [];
                beetles = [];
                boulders = [];
                particles = [];
                floatingTexts = [];

                const startX = WORLD_SIZE / 2;
                const startY = WORLD_SIZE / 2;

                // Spawn lethal boulders away from the starting spot
                const boulderCount = 26;
                for (let i = 0; i < boulderCount; i++) {
                    let bx = 180 + Math.random() * (WORLD_SIZE - 360);
                    let by = 180 + Math.random() * (WORLD_SIZE - 360);
                    if (Math.hypot(bx - startX, by - startY) < 220) {
                        bx += 260;
                    }
                    const br = 24 + (i % 4) * 8;
                    boulders.push({ x: bx, y: by, r: br });
                }

                const palette = [
                    [255, 82, 102],
                    [250, 204, 21],
                    [168, 85, 247],
                    [56, 189, 248],
                    [251, 146, 60]
                ];

                for (let i = 0; i < totalFruitsGoal; i++) {
                    const margin = 90;
                    const fx = margin + Math.random() * (WORLD_SIZE - margin * 2);
                    const fy = margin + Math.random() * (WORLD_SIZE - margin * 2);
                    const c = palette[i % palette.length];
                    fruits.push({
                        x: fx,
                        y: fy,
                        r: 11 + (i % 3) * 2,
                        col: c,
                        phase: Math.random() * Math.PI * 2
                    });
                }

                const beetleCount = 16;
                for (let i = 0; i < beetleCount; i++) {
                    const angle = Math.random() * Math.PI * 2;
                    const sp = 1.6 + Math.random() * 1.1;
                    beetles.push({
                        x: 200 + Math.random() * (WORLD_SIZE - 400),
                        y: 200 + Math.random() * (WORLD_SIZE - 400),
                        vx: Math.cos(angle) * sp,
                        vy: Math.sin(angle) * sp,
                        r: 16,
                        biteTimer: 0,
                        turnTimer: 30 + Math.floor(Math.random() * 60)
                    });
                }
            }

            function cutTailAt(segIndex, reasonText, textColor) {
                if (segIndex < 3 || segIndex >= snake.length) return;
                const cutOff = snake.splice(segIndex);
                for (let i = 0; i < cutOff.length; i += 2) {
                    const seg = cutOff[i];
                    droppedPellets.push({
                        x: seg.x + (Math.random() - 0.5) * 18,
                        y: seg.y + (Math.random() - 0.5) * 18,
                        r: 9,
                        essenceVal: 2,
                        life: SEVERED_PELLET_MAX_LIFE,
                        maxLife: SEVERED_PELLET_MAX_LIFE
                    });
                }
                const head = snake[0];
                spawnParticles(head.x, head.y, textColor, 16);
                addFloatingText(head.x, head.y - 24, reasonText, textColor);
            }

            function triggerGameOver(reason) {
                if (gameOver) return;
                gameOver = true;
                wonWorld = false;
                deathReason = reason;
                joystickEl.style.display = 'none';
                const head = snake[0];
                if (head) {
                    spawnParticles(head.x, head.y, [248, 113, 113], 24);
                }
            }

            function computeViewport() {
                viewW = Math.max(480, Math.min(window.innerWidth - 24, 1280));
                viewH = Math.max(360, Math.min(window.innerHeight - 24, 860));
            }

            function openMenu() {
                gamePaused = true;
                syncUpgradeUI();
                menuEl.classList.add('open');
                joystickEl.style.display = 'none';
            }

            function closeMenu() {
                const modeSel = document.getElementById('snake-control-mode');
                const countSel = document.getElementById('snake-fruit-count');
                if (modeSel) controlMode = modeSel.value;
                if (countSel) {
                    const newGoal = parseInt(countSel.value, 10) || 120;
                    if (newGoal !== totalFruitsGoal) {
                        totalFruitsGoal = newGoal;
                        resetGame();
                        return;
                    }
                }
                menuEl.classList.remove('open');
                gamePaused = false;
                if (controlMode === 'joystick' && !gameOver) {
                    joystickEl.style.display = 'block';
                }
            }

            function resetGame() {
                upgChompLv = 1;
                upgSpaceLv = 1;
                upgPredatorLv = 1;
                fruitsEaten = 0;
                essence = 0;
                gameOver = false;
                wonWorld = false;
                deathReason = '';
                gamePaused = false;
                chompCooldown = 0;
                selfBiteCooldown = 0;
                beetleBiteCooldown = 0;
                activeTouchId = null;
                isDragging = false;
                heldKeys = { left: false, right: false, up: false, down: false };
                menuEl.classList.remove('open');
                joystickEl.style.display = 'none';

                const startX = WORLD_SIZE / 2;
                const startY = WORLD_SIZE / 2;
                heading = 0;
                currentSpeed = BASE_SPEED;
                snake = [];
                for (let i = 0; i < 8; i++) {
                    snake.push({ x: startX - i * SEGMENT_SPACING, y: startY });
                }
                populateWorld();
                syncUpgradeUI();
            }

            p.setup = () => {
                computeViewport();
                const c = p.createCanvas(viewW, viewH);
                c.parent(rootEl);
                p.frameRate(60);
                resetGame();
            };

            function updateGame() {
                if (chompCooldown > 0) chompCooldown -= 1;
                if (selfBiteCooldown > 0) selfBiteCooldown -= 1;
                if (beetleBiteCooldown > 0) beetleBiteCooldown -= 1;

                const head = snake[0];

                // Movement direction strictly derived from the snake head's heading
                if (controlMode === 'keyboard') {
                    if (heldKeys.left) heading = normalizeAngle(heading - HEAD_TURN_RATE);
                    if (heldKeys.right) heading = normalizeAngle(heading + HEAD_TURN_RATE);
                    const targetSp = heldKeys.up ? BASE_SPEED * 1.45 : heldKeys.down ? BASE_SPEED * 0.72 : BASE_SPEED;
                    currentSpeed += (targetSp - currentSpeed) * 0.15;
                } else if (controlMode === 'mouse') {
                    const camX = p.constrain(head.x - viewW / 2, 0, Math.max(0, WORLD_SIZE - viewW));
                    const camY = p.constrain(head.y - viewH / 2, 0, Math.max(0, WORLD_SIZE - viewH));
                    const worldMouseX = p.mouseX + camX;
                    const worldMouseY = p.mouseY + camY;
                    const dx = worldMouseX - head.x;
                    const dy = worldMouseY - head.y;
                    if (Math.hypot(dx, dy) > 8) {
                        const desired = Math.atan2(dy, dx);
                        const diff = normalizeAngle(desired - heading);
                        heading = normalizeAngle(heading + p.constrain(diff, -HEAD_TURN_RATE, HEAD_TURN_RATE));
                    }
                    currentSpeed += (BASE_SPEED - currentSpeed) * 0.15;
                } else if (controlMode === 'joystick') {
                    if (Math.hypot(joystickInput.x, joystickInput.y) > 0.2) {
                        const desired = Math.atan2(joystickInput.y, joystickInput.x);
                        const diff = normalizeAngle(desired - heading);
                        heading = normalizeAngle(heading + p.constrain(diff, -HEAD_TURN_RATE, HEAD_TURN_RATE));
                    }
                    currentSpeed += (BASE_SPEED - currentSpeed) * 0.15;
                }

                // Advance snake head along its heading vector
                head.x += Math.cos(heading) * currentSpeed;
                head.y += Math.sin(heading) * currentSpeed;

                // Lethal world borders
                const headRadius = 12;
                if (
                    head.x - headRadius <= 4 ||
                    head.x + headRadius >= WORLD_SIZE - 4 ||
                    head.y - headRadius <= 4 ||
                    head.y + headRadius >= WORLD_SIZE - 4
                ) {
                    triggerGameOver('HIT THE WORLD BORDER!');
                    return;
                }

                // Lethal boulders
                for (const b of boulders) {
                    if (Math.hypot(head.x - b.x, head.y - b.y) < headRadius + b.r - 2) {
                        triggerGameOver('CRASHED INTO A BOULDER!');
                        return;
                    }
                }

                // Body segments follow previous segment
                for (let i = 1; i < snake.length; i++) {
                    const prev = snake[i - 1];
                    const curr = snake[i];
                    const dx = prev.x - curr.x;
                    const dy = prev.y - curr.y;
                    const dist = Math.hypot(dx, dy);
                    if (dist > SEGMENT_SPACING) {
                        const factor = SEGMENT_SPACING / dist;
                        curr.x = prev.x - dx * factor;
                        curr.y = prev.y - dy * factor;
                    }
                }

                // Self-bite tail cutting
                if (selfBiteCooldown === 0) {
                    for (let i = 8; i < snake.length; i++) {
                        if (Math.hypot(head.x - snake[i].x, head.y - snake[i].y) < 12) {
                            cutTailAt(i, 'SELF BITE! Tail cut', [251, 113, 133]);
                            selfBiteCooldown = 35;
                            break;
                        }
                    }
                }

                // Eat fruits in open world
                const eatR = getEatRadius();
                const maxSegs = getMaxSegments();
                if (chompCooldown === 0) {
                    for (let i = fruits.length - 1; i >= 0; i--) {
                        const fr = fruits[i];
                        if (Math.hypot(head.x - fr.x, head.y - fr.y) <= eatR + fr.r) {
                            fruits.splice(i, 1);
                            fruitsEaten += 1;
                            const gain = 3 + upgSpaceLv;
                            essence += gain;
                            chompCooldown = getEatCooldownMax();
                            spawnParticles(fr.x, fr.y, fr.col, 10);
                            addFloatingText(fr.x, fr.y - 10, `+${gain} Essence`, [110, 231, 183]);

                            if (snake.length < maxSegs) {
                                const tail = snake[snake.length - 1];
                                snake.push({ x: tail.x, y: tail.y });
                            }

                            if (fruits.length === 0) {
                                wonWorld = true;
                                gameOver = true;
                                joystickEl.style.display = 'none';
                            }
                            break;
                        }
                    }
                }

                // Update & collect severed tail pellets (with timeout)
                for (let i = droppedPellets.length - 1; i >= 0; i--) {
                    const pel = droppedPellets[i];
                    pel.life -= 1;
                    if (pel.life <= 0) {
                        droppedPellets.splice(i, 1);
                        continue;
                    }
                    if (Math.hypot(head.x - pel.x, head.y - pel.y) <= eatR + pel.r) {
                        droppedPellets.splice(i, 1);
                        essence += pel.essenceVal;
                        spawnParticles(pel.x, pel.y, [110, 231, 183], 6);
                        if (snake.length < maxSegs) {
                            const tail = snake[snake.length - 1];
                            snake.push({ x: tail.x, y: tail.y });
                        }
                    }
                }

                // Update beetles: either eaten by snake (Lv.5+) or bite snake tail
                for (let i = beetles.length - 1; i >= 0; i--) {
                    const b = beetles[i];
                    if (b.biteTimer > 0) b.biteTimer -= 1;
                    b.turnTimer -= 1;
                    if (b.turnTimer <= 0) {
                        const a = Math.random() * Math.PI * 2;
                        const sp = 1.5 + Math.random() * 1.2;
                        b.vx = Math.cos(a) * sp;
                        b.vy = Math.sin(a) * sp;
                        b.turnTimer = 35 + Math.floor(Math.random() * 65);
                    }
                    b.x += b.vx;
                    b.y += b.vy;
                    if (b.x < 40 || b.x > WORLD_SIZE - 40) b.vx *= -1;
                    if (b.y < 40 || b.y > WORLD_SIZE - 40) b.vy *= -1;

                    if (canEatBeetles() && Math.hypot(head.x - b.x, head.y - b.y) <= eatR + b.r) {
                        beetles.splice(i, 1);
                        const bonus = 25 + upgPredatorLv * 5;
                        essence += bonus;
                        spawnParticles(b.x, b.y, [250, 204, 21], 16);
                        addFloatingText(b.x, b.y - 14, `ATE BEETLE! +${bonus}`, [250, 204, 21]);
                        continue;
                    }

                    if (beetleBiteCooldown === 0 && b.biteTimer === 0) {
                        for (let s = 3; s < snake.length; s++) {
                            if (Math.hypot(b.x - snake[s].x, b.y - snake[s].y) < b.r + 12) {
                                const cutStart = Math.min(snake.length - 1, s + Math.max(1, 4 - Math.floor(upgPredatorLv / 2)));
                                cutTailAt(cutStart, 'BEETLE BIT TAIL!', [251, 146, 60]);
                                b.biteTimer = 70;
                                beetleBiteCooldown = 30;
                                break;
                            }
                        }
                    }
                }
            }

            p.draw = () => {
                p.background(10, 16, 12);

                const head = snake[0] || { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 };
                const camX = p.constrain(head.x - viewW / 2, 0, Math.max(0, WORLD_SIZE - viewW));
                const camY = p.constrain(head.y - viewH / 2, 0, Math.max(0, WORLD_SIZE - viewH));

                p.push();
                p.translate(-camX, -camY);

                // World ground & grid
                p.fill(18, 28, 20);
                p.noStroke();
                p.rect(0, 0, WORLD_SIZE, WORLD_SIZE);

                p.stroke(32, 52, 36);
                p.strokeWeight(1);
                const gridStep = 120;
                const startGX = Math.floor(camX / gridStep) * gridStep;
                const endGX = Math.min(WORLD_SIZE, camX + viewW + gridStep);
                const startGY = Math.floor(camY / gridStep) * gridStep;
                const endGY = Math.min(WORLD_SIZE, camY + viewH + gridStep);

                for (let x = startGX; x <= endGX; x += gridStep) {
                    p.line(x, startGY, x, endGY);
                }
                for (let y = startGY; y <= endGY; y += gridStep) {
                    p.line(startGX, y, endGX, y);
                }

                // Lethal world border
                p.noFill();
                p.stroke(239, 68, 68);
                p.strokeWeight(6);
                p.rect(3, 3, WORLD_SIZE - 6, WORLD_SIZE - 6);

                // Draw lethal boulders
                for (const b of boulders) {
                    if (b.x < camX - 80 || b.x > camX + viewW + 80 || b.y < camY - 80 || b.y > camY + viewH + 80) continue;
                    p.fill(71, 85, 105);
                    p.stroke(148, 163, 184);
                    p.strokeWeight(2);
                    p.circle(b.x, b.y, b.r * 2);
                    p.noStroke();
                    p.fill(51, 65, 85);
                    p.circle(b.x - b.r * 0.25, b.y - b.r * 0.2, b.r * 0.75);
                }

                // Draw severed tail pellets with timeout fade
                for (const pel of droppedPellets) {
                    const alpha = Math.max(40, Math.min(255, Math.round((pel.life / pel.maxLife) * 255)));
                    p.noStroke();
                    p.fill(110, 231, 183, alpha);
                    p.circle(pel.x, pel.y, pel.r * 2);
                }

                // Draw fruits
                for (const fr of fruits) {
                    if (fr.x < camX - 40 || fr.x > camX + viewW + 40 || fr.y < camY - 40 || fr.y > camY + viewH + 40) continue;
                    const bob = Math.sin(p.frameCount * 0.08 + fr.phase) * 2.5;
                    p.noStroke();
                    p.fill(fr.col[0], fr.col[1], fr.col[2], 60);
                    p.circle(fr.x, fr.y + bob, fr.r * 2.7);
                    p.fill(fr.col[0], fr.col[1], fr.col[2]);
                    p.circle(fr.x, fr.y + bob, fr.r * 2);
                }

                // Draw beetles
                for (const b of beetles) {
                    if (b.x < camX - 50 || b.x > camX + viewW + 50 || b.y < camY - 50 || b.y > camY + viewH + 50) continue;
                    p.push();
                    p.translate(b.x, b.y);
                    p.rotate(Math.atan2(b.vy, b.vx));
                    p.noStroke();
                    p.fill(canEatBeetles() ? [250, 204, 21] : [220, 38, 38]);
                    p.ellipse(0, 0, b.r * 2.1, b.r * 1.6);
                    p.fill(24, 24, 27);
                    p.circle(b.r * 0.65, 0, b.r * 0.9);
                    p.pop();
                }

                // Draw snake
                for (let i = snake.length - 1; i >= 0; i--) {
                    const seg = snake[i];
                    const taper = Math.max(0.5, 1 - (i / Math.max(snake.length, 12)) * 0.4);
                    const rad = 24 * taper;
                    p.noStroke();
                    if (i === 0) {
                        p.fill(110, 255, 130);
                    } else if (i % 2 === 0) {
                        p.fill(52, 211, 153);
                    } else {
                        p.fill(16, 185, 129);
                    }
                    p.circle(seg.x, seg.y, rad);

                    if (i === 0) {
                        p.fill(255);
                        p.circle(seg.x + Math.cos(heading - 0.6) * 6, seg.y + Math.sin(heading - 0.6) * 6, 7);
                        p.circle(seg.x + Math.cos(heading + 0.6) * 6, seg.y + Math.sin(heading + 0.6) * 6, 7);
                        p.fill(15, 23, 42);
                        p.circle(seg.x + Math.cos(heading - 0.6) * 7.5, seg.y + Math.sin(heading - 0.6) * 7.5, 3.5);
                        p.circle(seg.x + Math.cos(heading + 0.6) * 7.5, seg.y + Math.sin(heading + 0.6) * 7.5, 3.5);
                    }
                }

                // Particles & floating texts
                for (let i = particles.length - 1; i >= 0; i--) {
                    const pt = particles[i];
                    pt.x += pt.vx;
                    pt.y += pt.vy;
                    pt.life -= 1;
                    p.noStroke();
                    p.fill(pt.col[0], pt.col[1], pt.col[2], (pt.life / pt.maxLife) * 255);
                    p.circle(pt.x, pt.y, 6);
                    if (pt.life <= 0) particles.splice(i, 1);
                }

                for (let i = floatingTexts.length - 1; i >= 0; i--) {
                    const ft = floatingTexts[i];
                    ft.y -= 0.7;
                    ft.life -= 1;
                    p.fill(ft.col[0], ft.col[1], ft.col[2], (ft.life / 42) * 255);
                    p.textSize(13);
                    p.textAlign(p.CENTER, p.CENTER);
                    p.text(ft.label, ft.x, ft.y);
                    if (ft.life <= 0) floatingTexts.splice(i, 1);
                }

                p.pop();

                // HUD top-left
                p.noStroke();
                p.fill(15, 23, 42, 220);
                p.rect(12, 12, 290, 86, 10);
                p.fill(110, 231, 183);
                p.textSize(14);
                p.textAlign(p.LEFT, p.TOP);
                p.text(`Fruits: ${fruitsEaten} / ${totalFruitsGoal} (Left: ${fruits.length})`, 22, 20);
                p.fill(250, 204, 21);
                p.text(`Essence: ${essence}   Length: ${snake.length}/${getMaxSegments()}`, 22, 44);
                p.fill(148, 163, 184);
                p.textSize(11);
                p.text('←/→ Turn Head • ↑ Boost • Boulders & Borders Lethal', 22, 70);

                // Minimap bottom-right
                const mapSize = 130;
                const mx = viewW - mapSize - 16;
                const my = viewH - mapSize - 16;
                p.fill(10, 15, 25, 215);
                p.stroke(110, 231, 183, 120);
                p.rect(mx, my, mapSize, mapSize, 8);

                p.noStroke();
                p.fill(148, 163, 184, 180);
                for (const b of boulders) {
                    p.circle(mx + (b.x / WORLD_SIZE) * mapSize, my + (b.y / WORLD_SIZE) * mapSize, 4);
                }
                p.fill(250, 204, 21, 180);
                for (const fr of fruits) {
                    p.circle(mx + (fr.x / WORLD_SIZE) * mapSize, my + (fr.y / WORLD_SIZE) * mapSize, 2.5);
                }
                p.fill(239, 68, 68);
                for (const b of beetles) {
                    p.circle(mx + (b.x / WORLD_SIZE) * mapSize, my + (b.y / WORLD_SIZE) * mapSize, 3.5);
                }
                p.fill(110, 255, 130);
                p.circle(mx + (head.x / WORLD_SIZE) * mapSize, my + (head.y / WORLD_SIZE) * mapSize, 5);

                if (gameOver) {
                    p.fill(2, 6, 23, 205);
                    p.rect(0, 0, viewW, viewH);
                    p.fill(wonWorld ? '#6ee7b7' : '#fb7185');
                    p.textSize(30);
                    p.textAlign(p.CENTER, p.CENTER);
                    p.text(
                        wonWorld
                            ? `ALL FRUITS EATEN!\nEssence Collected: ${essence}\nPress R for New World`
                            : `${deathReason || 'GAME OVER'}\nPress R to Restart`,
                        viewW / 2,
                        viewH / 2
                    );
                }

                if (!gamePaused && !gameOver) {
                    updateGame();
                }
            };

            // Menu & upgrade bindings
            document.getElementById('snake-menu-btn').addEventListener('click', () => {
                if (menuEl.classList.contains('open')) closeMenu();
                else openMenu();
            });
            document.getElementById('snake-upgrades-quick-btn').addEventListener('click', openMenu);
            document.getElementById('snake-resume-btn').addEventListener('click', closeMenu);
            document.getElementById('snake-restart-btn').addEventListener('click', resetGame);
            document.getElementById('snake-exit-btn').addEventListener('click', exitToHub);

            document.getElementById('buy-chomp-btn').addEventListener('click', () => {
                const cost = getUpgradeCost(upgChompLv);
                if (essence >= cost) {
                    essence -= cost;
                    upgChompLv += 1;
                    syncUpgradeUI();
                }
            });

            document.getElementById('buy-space-btn').addEventListener('click', () => {
                const cost = getUpgradeCost(upgSpaceLv);
                if (essence >= cost) {
                    essence -= cost;
                    upgSpaceLv += 1;
                    syncUpgradeUI();
                }
            });

            document.getElementById('buy-predator-btn').addEventListener('click', () => {
                const cost = getUpgradeCost(upgPredatorLv);
                if (essence >= cost) {
                    essence -= cost;
                    upgPredatorLv += 1;
                    syncUpgradeUI();
                }
            });

            keyListener = (e) => {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    if (menuEl.classList.contains('open')) closeMenu();
                    else openMenu();
                    return;
                }
                if (e.key === 'u' || e.key === 'U') {
                    e.preventDefault();
                    if (menuEl.classList.contains('open')) closeMenu();
                    else openMenu();
                    return;
                }
                if (e.key === 'r' || e.key === 'R') {
                    resetGame();
                    return;
                }
                if (!gamePaused && !gameOver) {
                    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
                        e.preventDefault();
                    }
                    if (e.key === 'ArrowLeft') heldKeys.left = true;
                    if (e.key === 'ArrowRight') heldKeys.right = true;
                    if (e.key === 'ArrowUp') heldKeys.up = true;
                    if (e.key === 'ArrowDown') heldKeys.down = true;
                }
            };

            keyUpListener = (e) => {
                if (e.key === 'ArrowLeft') heldKeys.left = false;
                if (e.key === 'ArrowRight') heldKeys.right = false;
                if (e.key === 'ArrowUp') heldKeys.up = false;
                if (e.key === 'ArrowDown') heldKeys.down = false;
            };

            resizeListener = () => {
                computeViewport();
                p.resizeCanvas(viewW, viewH);
            };

            window.addEventListener('keydown', keyListener);
            window.addEventListener('keyup', keyUpListener);
            window.addEventListener('resize', resizeListener);

            function onTouchStart(e) {
                if (controlMode !== 'joystick' || gamePaused || gameOver) return;
                const t = e.changedTouches[0];
                if (!t || activeTouchId !== null) return;
                activeTouchId = t.identifier;
                isDragging = true;
                joystickCenter = { x: t.clientX, y: t.clientY };
                joystickEl.style.left = `${t.clientX - JOYSTICK_RADIUS}px`;
                joystickEl.style.top = `${t.clientY - JOYSTICK_RADIUS}px`;
                joystickEl.style.display = 'block';
            }

            function onTouchMove(e) {
                if (!isDragging || controlMode !== 'joystick' || gamePaused || gameOver) return;
                for (const t of e.changedTouches) {
                    if (t.identifier === activeTouchId) {
                        let dx = t.clientX - joystickCenter.x;
                        let dy = t.clientY - joystickCenter.y;
                        const dist = Math.hypot(dx, dy);
                        const maxD = JOYSTICK_RADIUS / 2;
                        if (dist > maxD) {
                            dx = (dx / dist) * maxD;
                            dy = (dy / dist) * maxD;
                        }
                        joystickKnobEl.style.left = `${JOYSTICK_RADIUS / 2 + dx - 27}px`;
                        joystickKnobEl.style.top = `${JOYSTICK_RADIUS / 2 + dy - 27}px`;
                        joystickInput.x = dx / maxD;
                        joystickInput.y = dy / maxD;
                    }
                }
            }

            function onTouchEnd(e) {
                for (const t of e.changedTouches) {
                    if (t.identifier === activeTouchId) {
                        isDragging = false;
                        activeTouchId = null;
                        joystickEl.style.display = 'none';
                        joystickInput = { x: 0, y: 0 };
                    }
                }
            }

            rootEl.addEventListener('touchstart', onTouchStart, { passive: true });
            rootEl.addEventListener('touchmove', onTouchMove, { passive: true });
            rootEl.addEventListener('touchend', onTouchEnd, { passive: true });
            rootEl.addEventListener('touchcancel', onTouchEnd, { passive: true });
        });
    }

    window.startGame = startGame;
    window.initGame = startGame;
    window.stopGame = cleanup;
    window.cleanupGame = cleanup;
})();