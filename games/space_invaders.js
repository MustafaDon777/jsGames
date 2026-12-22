// games/space_invaders.js
// Enhanced Space Invaders p5.js module with uncapped curve-based incremental upgrades,
// endless wave scaling, armored/boss waves, auto-fire option, and Game Menu integration.

(function () {
    const P5_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/p5.js/1.9.0/p5.min.js';

    let p5Instance = null;
    let rootEl = null;
    let menuEl = null;
    let joystickEl = null;
    let joystickKnobEl = null;
    let keyListener = null;
    let keyUpListener = null;
    let resizeListener = null;
    let touchStartListener = null;
    let touchMoveListener = null;
    let touchEndListener = null;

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
        if (document.getElementById('space-invaders-hub-styles')) return;
        const style = document.createElement('style');
        style.id = 'space-invaders-hub-styles';
        style.textContent = `
            .si-fullscreen-wrap {
                position: fixed;
                inset: 0;
                width: 100vw;
                height: 100vh;
                background: radial-gradient(circle at 50% 20%, #1e1b4b 0%, #0f172a 65%, #020617 100%);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 30;
                overflow: hidden;
                touch-action: none;
            }
            .si-fullscreen-wrap canvas {
                border-radius: 14px;
                border: 2px solid rgba(110, 231, 183, 0.5);
                box-shadow: 0 0 45px rgba(0, 0, 0, 0.85), 0 0 24px rgba(167, 139, 250, 0.25);
                max-width: 98vw;
                max-height: 95vh;
            }
            .si-top-bar {
                position: fixed;
                top: 14px;
                right: 16px;
                z-index: 35;
                display: flex;
                gap: 8px;
            }
            .si-menu-btn {
                background: rgba(15, 23, 42, 0.92);
                color: #6ee7b7;
                border: 1.5px solid rgba(110, 231, 183, 0.65);
                padding: 9px 14px;
                border-radius: 10px;
                font-size: 12px;
                font-weight: 700;
                letter-spacing: 0.06em;
                text-transform: uppercase;
                cursor: pointer;
                transition: transform 0.15s ease, background 0.15s ease;
            }
            .si-menu-btn:hover {
                background: rgba(16, 185, 129, 0.22);
                transform: translateY(-1px);
            }
            .si-menu-modal {
                position: fixed;
                inset: 0;
                z-index: 45;
                background: rgba(2, 6, 23, 0.85);
                backdrop-filter: blur(4px);
                display: none;
                align-items: center;
                justify-content: center;
                padding: 16px;
            }
            .si-menu-modal.open {
                display: flex;
            }
            .si-menu-card {
                width: 100%;
                max-width: 500px;
                max-height: 90vh;
                overflow-y: auto;
                background: rgba(15, 23, 42, 0.97);
                border: 2px solid rgba(110, 231, 183, 0.55);
                border-radius: 16px;
                padding: 22px;
                color: #f8fafc;
                box-shadow: 0 20px 50px rgba(0, 0, 0, 0.85);
            }
            .si-menu-card h2 {
                margin: 0 0 14px 0;
                font-size: 20px;
                color: #6ee7b7;
                letter-spacing: 0.05em;
                text-align: center;
            }
            .si-upgrades-box {
                background: rgba(2, 6, 23, 0.78);
                border: 1px solid rgba(110, 231, 183, 0.28);
                border-radius: 12px;
                padding: 12px;
                margin-bottom: 14px;
            }
            .si-upgrades-title {
                display: flex;
                justify-content: space-between;
                align-items: center;
                font-size: 12px;
                text-transform: uppercase;
                letter-spacing: 0.06em;
                color: #a7f3d0;
                margin-bottom: 10px;
            }
            .si-upg-row {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 8px;
                padding: 8px 0;
                border-top: 1px solid rgba(148, 163, 184, 0.14);
                font-size: 12px;
            }
            .si-upg-row:first-of-type {
                border-top: none;
                padding-top: 0;
            }
            .si-upg-meta strong {
                display: block;
                color: #f8fafc;
                font-size: 13px;
            }
            .si-upg-meta span {
                color: #94a3b8;
                font-size: 11px;
            }
            .si-upg-buy {
                background: #34d399;
                color: #022c22;
                border: none;
                border-radius: 7px;
                padding: 7px 10px;
                font-weight: 700;
                font-size: 11px;
                cursor: pointer;
                white-space: nowrap;
            }
            .si-upg-buy:disabled {
                background: #334155;
                color: #94a3b8;
                cursor: not-allowed;
            }
            .si-field {
                margin-bottom: 12px;
                text-align: left;
            }
            .si-field label {
                display: block;
                font-size: 11px;
                text-transform: uppercase;
                letter-spacing: 0.06em;
                color: #94a3b8;
                margin-bottom: 5px;
            }
            .si-field select {
                width: 100%;
                padding: 9px 12px;
                border-radius: 8px;
                background: #0f172a;
                color: #f8fafc;
                border: 1px solid rgba(148, 163, 184, 0.35);
                font-size: 13px;
            }
            .si-actions {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 10px;
                margin-top: 14px;
            }
            .si-btn {
                padding: 10px 12px;
                border-radius: 9px;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                border: none;
            }
            .si-btn-primary {
                background: #34d399;
                color: #052e16;
            }
            .si-btn-secondary {
                background: #334155;
                color: #f1f5f9;
            }
            .si-btn-exit {
                grid-column: 1 / -1;
                background: rgba(239, 68, 68, 0.18);
                color: #fca5a5;
                border: 1px solid rgba(248, 113, 113, 0.5);
            }
            .si-joystick {
                position: fixed;
                width: 120px;
                height: 120px;
                display: none;
                pointer-events: none;
                z-index: 34;
            }
            .si-joystick-base {
                width: 120px;
                height: 120px;
                background: rgba(148, 163, 184, 0.25);
                border: 1.5px solid rgba(110, 231, 183, 0.45);
                border-radius: 50%;
                position: relative;
            }
            .si-joystick-knob {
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
        if (touchStartListener) {
            document.removeEventListener('touchstart', touchStartListener);
            touchStartListener = null;
        }
        if (touchMoveListener) {
            document.removeEventListener('touchmove', touchMoveListener);
            touchMoveListener = null;
        }
        if (touchEndListener) {
            document.removeEventListener('touchend', touchEndListener);
            touchEndListener = null;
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
        rootEl.className = 'si-fullscreen-wrap';
        host.appendChild(rootEl);

        const topBar = document.createElement('div');
        topBar.className = 'si-top-bar';
        topBar.innerHTML = `
            <button type="button" id="si-upgrades-btn" class="si-menu-btn">Upgrades (U)</button>
            <button type="button" id="si-menu-btn" class="si-menu-btn">Game Menu (Esc)</button>
        `;
        rootEl.appendChild(topBar);

        menuEl = document.createElement('div');
        menuEl.className = 'si-menu-modal';
        menuEl.innerHTML = `
            <div class="si-menu-card">
                <h2>Space Invaders Menu</h2>
                <div class="si-upgrades-box">
                    <div class="si-upgrades-title">
                        <span>Uncapped Incremental Upgrades</span>
                        <span id="si-scrap-display">Scrap: 0</span>
                    </div>

                    <div class="si-upg-row">
                        <div class="si-upg-meta">
                            <strong id="si-upg-rate-label">Rapid Thruster (Lv.1)</strong>
                            <span id="si-upg-rate-desc">Uncapped firing speed curve</span>
                        </div>
                        <button type="button" id="si-buy-rate-btn" class="si-upg-buy">Buy</button>
                    </div>

                    <div class="si-upg-row">
                        <div class="si-upg-meta">
                            <strong id="si-upg-power-label">Plasma Core (Lv.1)</strong>
                            <span id="si-upg-power-desc">Uncapped bullet damage & scrap curve</span>
                        </div>
                        <button type="button" id="si-buy-power-btn" class="si-upg-buy">Buy</button>
                    </div>

                    <div class="si-upg-row">
                        <div class="si-upg-meta">
                            <strong id="si-upg-array-label">Multi-Cannon Array (Lv.1)</strong>
                            <span id="si-upg-array-desc">Uncapped beam count & wing drones</span>
                        </div>
                        <button type="button" id="si-buy-array-btn" class="si-upg-buy">Buy</button>
                    </div>

                    <div class="si-upg-row">
                        <div class="si-upg-meta">
                            <strong id="si-upg-hull-label">Aegis Hull (Lv.1)</strong>
                            <span id="si-upg-hull-desc">Uncapped max hull & wave repair</span>
                        </div>
                        <button type="button" id="si-buy-hull-btn" class="si-upg-buy">Buy</button>
                    </div>
                </div>

                <div class="si-field">
                    <label for="si-control-mode">Control Mode</label>
                    <select id="si-control-mode">
                        <option value="mouse">Mouse (Click to Shoot)</option>
                        <option value="keyboard">Keyboard (Arrows + Space)</option>
                        <option value="joystick">Joystick (Touch)</option>
                    </select>
                </div>
                <div class="si-field">
                    <label for="si-difficulty">Base Threat Level</label>
                    <select id="si-difficulty">
                        <option value="1">Standard</option>
                        <option value="2">Veteran</option>
                        <option value="3">Overdrive</option>
                    </select>
                </div>
                <div class="si-field">
                    <label for="si-autofire-mode">Autofire Assist (Toggle with F)</label>
                    <select id="si-autofire-mode">
                        <option value="off">Manual Shoot</option>
                        <option value="on">Auto-Fire ON</option>
                    </select>
                </div>
                <div class="si-actions">
                    <button type="button" id="si-resume-btn" class="si-btn si-btn-primary">Resume</button>
                    <button type="button" id="si-restart-btn" class="si-btn si-btn-secondary">Restart Run</button>
                    <button type="button" id="si-exit-btn" class="si-btn si-btn-exit">Exit to Hub</button>
                </div>
            </div>
        `;
        rootEl.appendChild(menuEl);

        joystickEl = document.createElement('div');
        joystickEl.className = 'si-joystick';
        joystickEl.innerHTML = `<div class="si-joystick-base"><div class="si-joystick-knob"></div></div>`;
        rootEl.appendChild(joystickEl);
        joystickKnobEl = joystickEl.querySelector('.si-joystick-knob');

        const p5Ctor = await ensureP5();

        p5Instance = new p5Ctor((p) => {
            const BASE_SHOOT_DELAY_MS = [420, 290, 190];
            const MIN_SHOOT_DELAY_MS = 55;
            const POWERUP_DURATION_MS = 6000;
            const JOYSTICK_RADIUS = 60;

            let viewW = 720;
            let viewH = 680;
            let player = { x: viewW / 2, y: viewH - 56 };
            let bullets = [];
            let enemyShots = [];
            let aliens = [];
            let stars = [];
            let powerUps = [];
            let particles = [];
            let floatingTexts = [];

            let score = 0;
            let scrap = 0;
            let wave = 1;
            let hull = 3;
            let combo = 0;
            let multiplier = 1;
            let gameOver = false;
            let gamePaused = false;
            let controlMode = 'mouse';
            let difficulty = 1;
            let autoFire = false;
            let mouseHeld = false;

            // Uncapped curve-based incremental upgrade levels
            let rateLv = 1;
            let powerLv = 1;
            let arrayLv = 1;
            let hullLv = 1;

            let lastShotMs = 0;
            let lastEnemyShotMs = 0;
            let lastMoveDownMs = 0;
            let invulnMs = 0;
            let rapidFireMs = 0;
            let doubleShotMs = 0;

            let heldKeys = { left: false, right: false, shoot: false };
            let joystickInput = { x: 0, y: 0 };
            let isDragging = false;
            let joystickCenter = { x: 0, y: 0 };
            let activeTouchId = null;

            function calcSize() {
                const w = Math.max(440, Math.min(window.innerWidth - 32, 920));
                const h = Math.max(460, Math.min(window.innerHeight - 32, 820));
                return { w, h };
            }

            // Uncapped curve formulas
            function getMaxHull() {
                return 3 + Math.floor(Math.pow(hullLv - 1, 0.85) * 1.8);
            }

            function getFireIntervalMs() {
                const base = BASE_SHOOT_DELAY_MS[difficulty - 1] || 300;
                const curveDelay = MIN_SHOOT_DELAY_MS + Math.max(0, base - MIN_SHOOT_DELAY_MS) * Math.pow(0.88, rateLv - 1);
                const powerupFactor = rapidFireMs > 0 ? 0.6 : 1.0;
                return Math.max(25, curveDelay * powerupFactor);
            }

            function getBulletDamage() {
                return 1 + Math.floor(Math.pow(powerLv - 1, 0.92) * 1.5);
            }

            function getStreamCount() {
                const baseStreams = 1 + Math.floor(Math.sqrt(arrayLv - 1) * 1.8);
                return doubleShotMs > 0 ? baseStreams + 1 : baseStreams;
            }

            function getScrapPerKill(basePts) {
                const curveBonus = Math.floor(Math.pow(powerLv - 1, 0.8));
                return Math.max(2, Math.round(basePts / 10) + curveBonus);
            }

            function getUpgradeCost(lv) {
                return Math.round(20 * Math.pow(1.36, lv - 1) + (lv - 1) * 8);
            }

            function syncUpgradeUI() {
                const scrapEl = document.getElementById('si-scrap-display');
                if (scrapEl) scrapEl.textContent = `Scrap: ${scrap}`;

                const rCost = getUpgradeCost(rateLv);
                const pCost = getUpgradeCost(powerLv);
                const aCost = getUpgradeCost(arrayLv);
                const hCost = getUpgradeCost(hullLv);

                const rLbl = document.getElementById('si-upg-rate-label');
                const rDesc = document.getElementById('si-upg-rate-desc');
                const rBtn = document.getElementById('si-buy-rate-btn');
                if (rLbl && rDesc && rBtn) {
                    rLbl.textContent = `Rapid Thruster (Lv.${rateLv})`;
                    rDesc.textContent = `Shot delay: ${Math.round(getFireIntervalMs())}ms • Uncapped`;
                    rBtn.textContent = `${rCost} Scrap`;
                    rBtn.disabled = scrap < rCost;
                }

                const pLbl = document.getElementById('si-upg-power-label');
                const pDesc = document.getElementById('si-upg-power-desc');
                const pBtn = document.getElementById('si-buy-power-btn');
                if (pLbl && pDesc && pBtn) {
                    pLbl.textContent = `Plasma Core (Lv.${powerLv})`;
                    pDesc.textContent = `Damage: ${getBulletDamage()} • Scrap +${Math.floor(Math.pow(powerLv - 1, 0.8))} • Uncapped`;
                    pBtn.textContent = `${pCost} Scrap`;
                    pBtn.disabled = scrap < pCost;
                }

                const aLbl = document.getElementById('si-upg-array-label');
                const aDesc = document.getElementById('si-upg-array-desc');
                const aBtn = document.getElementById('si-buy-array-btn');
                if (aLbl && aDesc && aBtn) {
                    aLbl.textContent = `Multi-Cannon Array (Lv.${arrayLv})`;
                    aDesc.textContent = `Active beams: ${getStreamCount()} • Uncapped`;
                    aBtn.textContent = `${aCost} Scrap`;
                    aBtn.disabled = scrap < aCost;
                }

                const hLbl = document.getElementById('si-upg-hull-label');
                const hDesc = document.getElementById('si-upg-hull-desc');
                const hBtn = document.getElementById('si-buy-hull-btn');
                if (hLbl && hDesc && hBtn) {
                    hLbl.textContent = `Aegis Hull (Lv.${hullLv})`;
                    hDesc.textContent = `Hull: ${hull}/${getMaxHull()} • Uncapped`;
                    hBtn.textContent = `${hCost} Scrap`;
                    hBtn.disabled = scrap < hCost;
                }
            }

            function spawnStars() {
                stars = [];
                for (let i = 0; i < 70; i++) {
                    stars.push({
                        x: Math.random() * viewW,
                        y: Math.random() * viewH,
                        size: 1 + Math.random() * 2.4,
                        speed: 0.6 + Math.random() * 1.8
                    });
                }
            }

            function spawnParticles(x, y, col, count = 10) {
                for (let i = 0; i < count; i++) {
                    const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
                    const spd = 1.5 + Math.random() * 3.5;
                    particles.push({
                        x,
                        y,
                        vx: Math.cos(ang) * spd,
                        vy: Math.sin(ang) * spd,
                        size: 3 + Math.random() * 3.5,
                        alpha: 255,
                        col
                    });
                }
            }

            function addFloatingText(x, y, text, col) {
                floatingTexts.push({ x, y, text, col, life: 45 });
            }

            function spawnWaveAliens(currentWave) {
                aliens = [];
                const isBossWave = currentWave % 5 === 0;
                const cols = isBossWave ? 9 : 8;
                const rows = isBossWave ? 5 : Math.min(6, 4 + Math.floor((currentWave - 1) / 4));
                const spacingX = Math.min(68, (viewW - 110) / cols);
                const spacingY = 44;
                const startX = (viewW - (cols - 1) * spacingX) / 2;

                const baseWaveHp = 1 + Math.floor(Math.pow(currentWave - 1, 0.85) * 0.9);

                for (let r = 0; r < rows; r++) {
                    for (let c = 0; c < cols; c++) {
                        let type = 'normal';
                        if (isBossWave && r === 0 && (c === 2 || c === 4 || c === 6)) {
                            type = 'dreadnought';
                        } else {
                            const roll = Math.random();
                            if (roll < 0.25) type = 'interceptor';
                            else if (roll < 0.5) type = 'armored';
                        }

                        let hp = baseWaveHp;
                        let points = 15;
                        let speedMult = 1.0;
                        let rad = 16;
                        let col = [244, 63, 94];

                        if (type === 'interceptor') {
                            hp = Math.max(1, Math.floor(baseWaveHp * 0.8));
                            points = 25;
                            speedMult = 1.35;
                            rad = 14;
                            col = [52, 211, 153];
                        } else if (type === 'armored') {
                            hp = baseWaveHp + 1 + Math.floor(currentWave / 3);
                            points = 35;
                            speedMult = 0.85;
                            rad = 18;
                            col = [96, 165, 250];
                        } else if (type === 'dreadnought') {
                            hp = baseWaveHp * 4 + currentWave * 2;
                            points = 120;
                            speedMult = 0.65;
                            rad = 24;
                            col = [192, 132, 252];
                        }

                        aliens.push({
                            x: startX + c * spacingX,
                            y: 78 + r * spacingY,
                            type,
                            hp,
                            maxHp: hp,
                            points,
                            speedMult,
                            rad,
                            col,
                            direction: 1,
                            hitFlash: 0
                        });
                    }
                }
            }

            function spawnPowerUp(x, y) {
                const types = ['rapidFire', 'doubleShot', 'hullRepair', 'scrapBurst'];
                const type = types[Math.floor(Math.random() * types.length)];
                const colorMap = {
                    rapidFire: [250, 204, 21],
                    doubleShot: [192, 132, 252],
                    hullRepair: [52, 211, 153],
                    scrapBurst: [56, 189, 248]
                };
                powerUps.push({
                    x,
                    y,
                    vy: 2.2,
                    r: 10,
                    type,
                    col: colorMap[type] || [250, 204, 21],
                    life: 480
                });
            }

            function shootPlayerWeapons(nowMs) {
                const interval = getFireIntervalMs();
                if (nowMs - lastShotMs < interval) return;
                lastShotMs = nowMs;

                const dmg = getBulletDamage();
                const streams = getStreamCount();
                const spreadStep = Math.max(4, Math.min(11, 66 / Math.max(1, streams)));
                const centerOffset = ((streams - 1) * spreadStep) / 2;

                for (let i = 0; i < streams; i++) {
                    const offsetX = i * spreadStep - centerOffset;
                    const normPos = streams > 1 ? (i / (streams - 1)) * 2 - 1 : 0;
                    const angleOffset = streams >= 3 ? normPos * 0.22 : 0;
                    const spd = 11;
                    bullets.push({
                        x: player.x + offsetX,
                        y: player.y - 18,
                        vx: Math.sin(angleOffset) * spd,
                        vy: -Math.cos(angleOffset) * spd,
                        dmg
                    });
                }
            }

            function openMenu() {
                gamePaused = true;
                syncUpgradeUI();
                menuEl.classList.add('open');
                joystickEl.style.display = 'none';
            }

            function closeMenu() {
                const modeSel = document.getElementById('si-control-mode');
                const diffSel = document.getElementById('si-difficulty');
                const autoSel = document.getElementById('si-autofire-mode');
                if (modeSel) controlMode = modeSel.value;
                if (diffSel) difficulty = parseInt(diffSel.value, 10) || 1;
                if (autoSel) autoFire = autoSel.value === 'on';
                menuEl.classList.remove('open');
                gamePaused = false;
                if (controlMode === 'joystick' && !gameOver) {
                    joystickEl.style.display = 'block';
                }
            }

            function resetRun() {
                rateLv = 1;
                powerLv = 1;
                arrayLv = 1;
                hullLv = 1;
                score = 0;
                scrap = 0;
                wave = 1;
                hull = getMaxHull();
                combo = 0;
                multiplier = 1;
                gameOver = false;
                gamePaused = false;
                invulnMs = 0;
                rapidFireMs = 0;
                doubleShotMs = 0;
                bullets = [];
                enemyShots = [];
                powerUps = [];
                particles = [];
                floatingTexts = [];
                heldKeys = { left: false, right: false, shoot: false };
                joystickInput = { x: 0, y: 0 };
                activeTouchId = null;
                isDragging = false;
                menuEl.classList.remove('open');
                joystickEl.style.display = 'none';

                player.x = viewW / 2;
                player.y = viewH - 56;
                lastShotMs = 0;
                lastEnemyShotMs = 0;
                lastMoveDownMs = p.millis();
                spawnStars();
                spawnWaveAliens(wave);
                syncUpgradeUI();
            }

            p.setup = () => {
                const sz = calcSize();
                viewW = sz.w;
                viewH = sz.h;
                const c = p.createCanvas(viewW, viewH);
                c.parent(rootEl);
                p.frameRate(60);
                resetRun();
            };

            function damagePlayerHull(amount) {
                if (invulnMs > 0 || gameOver) return;
                hull -= amount;
                invulnMs = 1400;
                combo = 0;
                multiplier = 1;
                spawnParticles(player.x, player.y, [248, 113, 113], 16);
                addFloatingText(player.x, player.y - 24, `-${amount} HULL`, [248, 113, 113]);
                if (hull <= 0) {
                    hull = 0;
                    gameOver = true;
                    joystickEl.style.display = 'none';
                }
                syncUpgradeUI();
            }

            function updateGame() {
                const dtMs = (p.deltaTime / 60) * 1000;
                const nowMs = p.millis();

                if (invulnMs > 0) invulnMs = Math.max(0, invulnMs - dtMs);
                if (rapidFireMs > 0) rapidFireMs = Math.max(0, rapidFireMs - dtMs);
                if (doubleShotMs > 0) doubleShotMs = Math.max(0, doubleShotMs - dtMs);

                const moveSpd = 6.2;
                if (controlMode === 'mouse') {
                    player.x = p.lerp(player.x, p.mouseX, 0.16);
                } else if (controlMode === 'keyboard') {
                    const dir = (heldKeys.right ? 1 : 0) - (heldKeys.left ? 1 : 0);
                    player.x += dir * moveSpd;
                } else if (controlMode === 'joystick') {
                    player.x += joystickInput.x * moveSpd;
                }
                player.x = p.constrain(player.x, 26, viewW - 26);

                const shouldShoot =
                    autoFire ||
                    heldKeys.shoot ||
                    (controlMode === 'mouse' && mouseHeld) ||
                    (controlMode === 'joystick' && Math.hypot(joystickInput.x, joystickInput.y) > 0.45);
                if (shouldShoot) {
                    shootPlayerWeapons(nowMs);
                }

                for (let i = bullets.length - 1; i >= 0; i--) {
                    const b = bullets[i];
                    b.x += b.vx;
                    b.y += b.vy;
                    if (b.y < -15 || b.x < -15 || b.x > viewW + 15) {
                        bullets.splice(i, 1);
                    }
                }

                const waveSpeed = Math.min(2.6, (0.45 + difficulty * 0.15) * (1 + 0.04 * (wave - 1)));
                let hitEdge = false;
                for (const a of aliens) {
                    a.x += a.direction * waveSpeed * a.speedMult;
                    if (a.x > viewW - 28 || a.x < 28) {
                        hitEdge = true;
                    }
                    if (a.hitFlash > 0) {
                        a.hitFlash = Math.max(0, a.hitFlash - dtMs);
                    }
                }

                if (hitEdge && nowMs - lastMoveDownMs > 450) {
                    lastMoveDownMs = nowMs;
                    for (const a of aliens) {
                        a.direction *= -1;
                        a.y += 18;
                        if (a.y + a.rad >= player.y - 16) {
                            damagePlayerHull(1);
                            a.y = 70;
                        }
                    }
                }

                const enemyFireCd = Math.max(450, 1450 - difficulty * 220 - Math.min(700, wave * 35));
                if (aliens.length > 0 && nowMs - lastEnemyShotMs > enemyFireCd) {
                    lastEnemyShotMs = nowMs;
                    const shooter = aliens[Math.floor(Math.random() * aliens.length)];
                    enemyShots.push({
                        x: shooter.x,
                        y: shooter.y + shooter.rad,
                        vy: 3.6 + Math.min(3.5, wave * 0.12),
                        r: 5
                    });
                }

                for (let i = enemyShots.length - 1; i >= 0; i--) {
                    const es = enemyShots[i];
                    es.y += es.vy;
                    if (Math.hypot(es.x - player.x, es.y - player.y) < es.r + 14) {
                        enemyShots.splice(i, 1);
                        damagePlayerHull(1);
                        continue;
                    }
                    if (es.y > viewH + 20) {
                        enemyShots.splice(i, 1);
                    }
                }

                for (let i = bullets.length - 1; i >= 0; i--) {
                    const b = bullets[i];
                    let consumed = false;
                    for (let j = aliens.length - 1; j >= 0; j--) {
                        const a = aliens[j];
                        if (Math.hypot(b.x - a.x, b.y - a.y) <= a.rad + 5) {
                            a.hp -= b.dmg;
                            a.hitFlash = 90;
                            bullets.splice(i, 1);
                            consumed = true;
                            spawnParticles(b.x, b.y, a.col, 5);

                            if (a.hp <= 0) {
                                aliens.splice(j, 1);
                                combo += 1;
                                multiplier = Math.min(8, 1 + Math.floor(combo / 6));
                                score += a.points * multiplier;
                                const gainedScrap = getScrapPerKill(a.points);
                                scrap += gainedScrap;
                                spawnParticles(a.x, a.y, a.col, 14);
                                addFloatingText(a.x, a.y - 10, `+${gainedScrap} Scrap`, [110, 231, 183]);
                                if (Math.random() < 0.16) {
                                    spawnPowerUp(a.x, a.y);
                                }
                                syncUpgradeUI();
                            }
                            break;
                        }
                    }
                    if (consumed) continue;
                }

                for (let i = powerUps.length - 1; i >= 0; i--) {
                    const pu = powerUps[i];
                    pu.y += pu.vy;
                    pu.life -= 1;
                    if (Math.hypot(pu.x - player.x, pu.y - player.y) < pu.r + 18) {
                        if (pu.type === 'rapidFire') {
                            rapidFireMs = POWERUP_DURATION_MS;
                            addFloatingText(player.x, player.y - 22, 'RAPID THRUSTER!', [250, 204, 21]);
                        } else if (pu.type === 'doubleShot') {
                            doubleShotMs = POWERUP_DURATION_MS;
                            addFloatingText(player.x, player.y - 22, 'EXTRA BEAM!', [192, 132, 252]);
                        } else if (pu.type === 'hullRepair') {
                            hull = Math.min(getMaxHull(), hull + 1);
                            addFloatingText(player.x, player.y - 22, '+1 HULL', [52, 211, 153]);
                        } else if (pu.type === 'scrapBurst') {
                            const bonus = 15 + wave * 3;
                            scrap += bonus;
                            addFloatingText(player.x, player.y - 22, `+${bonus} SCRAP`, [56, 189, 248]);
                        }
                        powerUps.splice(i, 1);
                        syncUpgradeUI();
                        continue;
                    }
                    if (pu.y > viewH + 20 || pu.life <= 0) {
                        powerUps.splice(i, 1);
                    }
                }

                if (aliens.length === 0 && !gameOver) {
                    wave += 1;
                    const waveScrap = 15 + wave * 5;
                    scrap += waveScrap;
                    hull = Math.min(getMaxHull(), hull + 1);
                    enemyShots = [];
                    lastMoveDownMs = nowMs;
                    addFloatingText(viewW / 2, viewH / 2 - 40, `WAVE ${wave} • +${waveScrap} SCRAP`, [110, 231, 183]);
                    spawnWaveAliens(wave);
                    syncUpgradeUI();
                }
            }

            p.draw = () => {
                p.background(10, 14, 28);

                p.noStroke();
                for (const s of stars) {
                    p.fill(226, 232, 240, 180);
                    p.ellipse(s.x, s.y, s.size, s.size);
                    if (!gamePaused && !gameOver) {
                        s.y += s.speed;
                        if (s.y > viewH) {
                            s.y = 0;
                            s.x = Math.random() * viewW;
                        }
                    }
                }

                const pulse = 1 + Math.sin(p.frameCount * 0.08) * 0.06;
                for (const a of aliens) {
                    p.push();
                    p.translate(a.x, a.y);
                    p.scale(pulse);
                    if (a.hitFlash > 0) {
                        p.fill(255, 255, 255);
                    } else {
                        p.fill(a.col[0], a.col[1], a.col[2]);
                    }
                    p.noStroke();

                    if (a.type === 'interceptor') {
                        p.triangle(0, -a.rad, a.rad, a.rad, -a.rad, a.rad);
                    } else if (a.type === 'armored') {
                        p.rectMode(p.CENTER);
                        p.rect(0, 0, a.rad * 1.8, a.rad * 1.4, 5);
                    } else if (a.type === 'dreadnought') {
                        p.beginShape();
                        for (let k = 0; k < 8; k++) {
                            const ang = (Math.PI * 2 * k) / 8;
                            p.vertex(Math.cos(ang) * a.rad, Math.sin(ang) * a.rad);
                        }
                        p.endShape(p.CLOSE);
                    } else {
                        p.beginShape();
                        for (let k = 0; k < 6; k++) {
                            const ang = (Math.PI * 2 * k) / 6;
                            p.vertex(Math.cos(ang) * a.rad, Math.sin(ang) * a.rad);
                        }
                        p.endShape(p.CLOSE);
                    }

                    if (a.maxHp > 1) {
                        const bw = a.rad * 1.8;
                        const pct = Math.max(0, a.hp / a.maxHp);
                        p.fill(15, 23, 42, 200);
                        p.rect(-bw / 2, a.rad + 5, bw, 4, 2);
                        p.fill(52, 211, 153);
                        p.rect(-bw / 2, a.rad + 5, bw * pct, 4, 2);
                    }
                    p.pop();
                }

                for (const pu of powerUps) {
                    p.noStroke();
                    p.fill(pu.col[0], pu.col[1], pu.col[2]);
                    p.circle(pu.x, pu.y, pu.r * 2);
                }

                if (!gameOver && (invulnMs <= 0 || Math.floor(p.frameCount / 4) % 2 === 0)) {
                    p.noStroke();
                    p.fill(52, 211, 153);
                    p.triangle(player.x, player.y - 18, player.x + 16, player.y + 14, player.x - 16, player.y + 14);
                    p.fill(167, 243, 208);
                    p.rect(player.x - 3, player.y - 6, 6, 12, 2);

                    if (arrayLv >= 3) {
                        p.fill(56, 189, 248);
                        p.circle(player.x - 24, player.y + 4, 9);
                        p.circle(player.x + 24, player.y + 4, 9);
                    }
                }

                p.fill(250, 204, 21);
                p.noStroke();
                for (const b of bullets) {
                    p.rect(b.x - 2.5, b.y - 6, 5, 12, 2);
                }

                p.fill(248, 113, 113);
                for (const es of enemyShots) {
                    p.circle(es.x, es.y, es.r * 2);
                }

                for (let i = particles.length - 1; i >= 0; i--) {
                    const pt = particles[i];
                    pt.x += pt.vx;
                    pt.y += pt.vy;
                    pt.alpha -= 7;
                    p.noStroke();
                    p.fill(pt.col[0], pt.col[1], pt.col[2], Math.max(0, pt.alpha));
                    p.circle(pt.x, pt.y, pt.size);
                    if (pt.alpha <= 0) particles.splice(i, 1);
                }

                for (let i = floatingTexts.length - 1; i >= 0; i--) {
                    const ft = floatingTexts[i];
                    ft.y -= 0.7;
                    ft.life -= 1;
                    p.fill(ft.col[0], ft.col[1], ft.col[2], Math.max(0, (ft.life / 45) * 255));
                    p.textSize(13);
                    p.textAlign(p.CENTER, p.CENTER);
                    p.text(ft.text, ft.x, ft.y);
                    if (ft.life <= 0) floatingTexts.splice(i, 1);
                }

                p.fill(15, 23, 42, 215);
                p.noStroke();
                p.rect(10, 10, viewW - 20, 34, 8);
                p.fill(110, 231, 183);
                p.textSize(13);
                p.textAlign(p.LEFT, p.CENTER);
                p.text(
                    `Wave ${wave}   |   Score: ${score}   |   Scrap: ${scrap}   |   Hull: ${hull}/${getMaxHull()}   |   x${multiplier}${autoFire ? '   |   AUTO' : ''}`,
                    20,
                    27
                );

                if (gameOver) {
                    p.fill(2, 6, 23, 210);
                    p.rect(0, 0, viewW, viewH);
                    p.fill(248, 113, 113);
                    p.textSize(30);
                    p.textAlign(p.CENTER, p.CENTER);
                    p.text(
                        `HULL BREACHED\nWave ${wave} • Score ${score} • Scrap ${scrap}\nPress R to Restart`,
                        viewW / 2,
                        viewH / 2
                    );
                }

                if (!gamePaused && !gameOver) {
                    updateGame();
                }
            };

            document.getElementById('si-menu-btn').addEventListener('click', () => {
                if (menuEl.classList.contains('open')) closeMenu();
                else openMenu();
            });
            document.getElementById('si-upgrades-btn').addEventListener('click', openMenu);
            document.getElementById('si-resume-btn').addEventListener('click', closeMenu);
            document.getElementById('si-restart-btn').addEventListener('click', resetRun);
            document.getElementById('si-exit-btn').addEventListener('click', exitToHub);

            document.getElementById('si-buy-rate-btn').addEventListener('click', () => {
                const cost = getUpgradeCost(rateLv);
                if (scrap >= cost) {
                    scrap -= cost;
                    rateLv += 1;
                    syncUpgradeUI();
                }
            });

            document.getElementById('si-buy-power-btn').addEventListener('click', () => {
                const cost = getUpgradeCost(powerLv);
                if (scrap >= cost) {
                    scrap -= cost;
                    powerLv += 1;
                    syncUpgradeUI();
                }
            });

            document.getElementById('si-buy-array-btn').addEventListener('click', () => {
                const cost = getUpgradeCost(arrayLv);
                if (scrap >= cost) {
                    scrap -= cost;
                    arrayLv += 1;
                    syncUpgradeUI();
                }
            });

            document.getElementById('si-buy-hull-btn').addEventListener('click', () => {
                const cost = getUpgradeCost(hullLv);
                if (scrap >= cost) {
                    scrap -= cost;
                    hullLv += 1;
                    hull = Math.min(getMaxHull(), hull + 1);
                    syncUpgradeUI();
                }
            });

            p.mousePressed = () => {
                if (controlMode === 'mouse' && !gamePaused && !gameOver) {
                    mouseHeld = true;
                    shootPlayerWeapons(p.millis());
                }
            };

            p.mouseReleased = () => {
                mouseHeld = false;
            };

            keyListener = (e) => {
                if (e.key === 'Escape' || e.key === 'u' || e.key === 'U') {
                    e.preventDefault();
                    if (menuEl.classList.contains('open')) closeMenu();
                    else openMenu();
                    return;
                }
                if (e.key === 'r' || e.key === 'R') {
                    resetRun();
                    return;
                }
                if (e.key === 'f' || e.key === 'F') {
                    autoFire = !autoFire;
                    const autoSel = document.getElementById('si-autofire-mode');
                    if (autoSel) autoSel.value = autoFire ? 'on' : 'off';
                    return;
                }
                if (!gamePaused && !gameOver) {
                    if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
                        e.preventDefault();
                    }
                    if (e.key === 'ArrowLeft') heldKeys.left = true;
                    if (e.key === 'ArrowRight') heldKeys.right = true;
                    if (e.key === ' ') heldKeys.shoot = true;
                }
            };

            keyUpListener = (e) => {
                if (e.key === 'ArrowLeft') heldKeys.left = false;
                if (e.key === 'ArrowRight') heldKeys.right = false;
                if (e.key === ' ') heldKeys.shoot = false;
            };

            resizeListener = () => {
                const sz = calcSize();
                viewW = sz.w;
                viewH = sz.h;
                p.resizeCanvas(viewW, viewH);
                player.y = viewH - 56;
                player.x = p.constrain(player.x, 26, viewW - 26);
                spawnStars();
            };

            window.addEventListener('keydown', keyListener);
            window.addEventListener('keyup', keyUpListener);
            window.addEventListener('resize', resizeListener);

            touchStartListener = (e) => {
                if (controlMode !== 'joystick' || gamePaused || gameOver) return;
                const t = e.changedTouches[0];
                if (!t || activeTouchId !== null) return;
                activeTouchId = t.identifier;
                isDragging = true;
                joystickCenter = { x: t.clientX, y: t.clientY };
                joystickEl.style.left = `${t.clientX - JOYSTICK_RADIUS}px`;
                joystickEl.style.top = `${t.clientY - JOYSTICK_RADIUS}px`;
                joystickEl.style.display = 'block';
            };

            touchMoveListener = (e) => {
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
            };

            touchEndListener = (e) => {
                for (const t of e.changedTouches) {
                    if (t.identifier === activeTouchId) {
                        isDragging = false;
                        activeTouchId = null;
                        joystickEl.style.display = 'none';
                        joystickInput = { x: 0, y: 0 };
                    }
                }
            };

            document.addEventListener('touchstart', touchStartListener, { passive: true });
            document.addEventListener('touchmove', touchMoveListener, { passive: true });
            document.addEventListener('touchend', touchEndListener, { passive: true });
            document.addEventListener('touchcancel', touchEndListener, { passive: true });
        });
    }

    window.startGame = startGame;
    window.initGame = startGame;
    window.stopGame = cleanup;
    window.cleanupGame = cleanup;
})();