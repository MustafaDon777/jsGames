// games/brick_blaster.js
// PixiJS Brick Blaster module with level-scaled brick health, multi-ball (up to 12),
// 60s ball respawn timer, falling power-ups, 6 incremental upgrades (including Wider Paddle),
// and full-screen Game Menu integration.

(function () {
    const PIXI_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pixi.js/7.4.0/pixi.min.js';
    const BASE_RESPAWN_MS = 60000; // 1 minute (60 seconds)
    const MAX_BALL_CAP = 12;

    let pixiApp = null;
    let rootEl = null;
    let menuEl = null;
    let joystickEl = null;
    let joystickKnobEl = null;
    let keyListener = null;
    let keyUpListener = null;
    let resizeListener = null;
    let mouseMoveListener = null;
    let touchStartListener = null;
    let touchMoveListener = null;
    let touchEndListener = null;

    function ensurePixi() {
        return new Promise((resolve, reject) => {
            if (window.PIXI) {
                resolve(window.PIXI);
                return;
            }
            const existing = document.querySelector('script[data-pixi-hub="true"]');
            if (existing) {
                existing.addEventListener('load', () => resolve(window.PIXI));
                existing.addEventListener('error', reject);
                return;
            }
            const tag = document.createElement('script');
            tag.src = PIXI_CDN;
            tag.async = true;
            tag.dataset.pixiHub = 'true';
            tag.onload = () => resolve(window.PIXI);
            tag.onerror = () => reject(new Error('Failed to load PixiJS'));
            document.head.appendChild(tag);
        });
    }

    function injectStyles() {
        if (document.getElementById('brick-blaster-hub-styles')) return;
        const style = document.createElement('style');
        style.id = 'brick-blaster-hub-styles';
        style.textContent = `
            .bb-fullscreen-wrap {
                position: fixed;
                inset: 0;
                width: 100vw;
                height: 100vh;
                background: radial-gradient(circle at 50% 25%, #1e1b4b 0%, #0f172a 65%, #020617 100%);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 30;
                overflow: hidden;
                touch-action: none;
            }
            .bb-fullscreen-wrap canvas {
                border-radius: 14px;
                border: 2px solid rgba(110, 231, 183, 0.5);
                box-shadow: 0 0 45px rgba(0, 0, 0, 0.85), 0 0 24px rgba(56, 189, 248, 0.2);
                max-width: 98vw;
                max-height: 95vh;
            }
            .bb-top-bar {
                position: fixed;
                top: 14px;
                right: 16px;
                z-index: 35;
                display: flex;
                gap: 8px;
            }
            .bb-menu-btn {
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
            .bb-menu-btn:hover {
                background: rgba(16, 185, 129, 0.22);
                transform: translateY(-1px);
            }
            .bb-menu-modal {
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
            .bb-menu-modal.open {
                display: flex;
            }
            .bb-menu-card {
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
            .bb-menu-card h2 {
                margin: 0 0 14px 0;
                font-size: 20px;
                color: #6ee7b7;
                letter-spacing: 0.05em;
                text-align: center;
            }
            .bb-upgrades-box {
                background: rgba(2, 6, 23, 0.78);
                border: 1px solid rgba(110, 231, 183, 0.28);
                border-radius: 12px;
                padding: 12px;
                margin-bottom: 14px;
            }
            .bb-upgrades-title {
                display: flex;
                justify-content: space-between;
                align-items: center;
                font-size: 12px;
                text-transform: uppercase;
                letter-spacing: 0.06em;
                color: #a7f3d0;
                margin-bottom: 10px;
            }
            .bb-upg-row {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 8px;
                padding: 8px 0;
                border-top: 1px solid rgba(148, 163, 184, 0.14);
                font-size: 12px;
            }
            .bb-upg-row:first-of-type {
                border-top: none;
                padding-top: 0;
            }
            .bb-upg-meta strong {
                display: block;
                color: #f8fafc;
                font-size: 13px;
            }
            .bb-upg-meta span {
                color: #94a3b8;
                font-size: 11px;
            }
            .bb-upg-buy {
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
            .bb-upg-buy:disabled {
                background: #334155;
                color: #94a3b8;
                cursor: not-allowed;
            }
            .bb-field {
                margin-bottom: 12px;
                text-align: left;
            }
            .bb-field label {
                display: block;
                font-size: 11px;
                text-transform: uppercase;
                letter-spacing: 0.06em;
                color: #94a3b8;
                margin-bottom: 5px;
            }
            .bb-field select {
                width: 100%;
                padding: 9px 12px;
                border-radius: 8px;
                background: #0f172a;
                color: #f8fafc;
                border: 1px solid rgba(148, 163, 184, 0.35);
                font-size: 13px;
            }
            .bb-actions {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 10px;
                margin-top: 14px;
            }
            .bb-btn {
                padding: 10px 12px;
                border-radius: 9px;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                border: none;
            }
            .bb-btn-primary {
                background: #34d399;
                color: #052e16;
            }
            .bb-btn-secondary {
                background: #334155;
                color: #f1f5f9;
            }
            .bb-btn-exit {
                grid-column: 1 / -1;
                background: rgba(239, 68, 68, 0.18);
                color: #fca5a5;
                border: 1px solid rgba(248, 113, 113, 0.5);
            }
            .bb-joystick {
                position: fixed;
                width: 110px;
                height: 110px;
                display: none;
                pointer-events: none;
                z-index: 34;
            }
            .bb-joystick-base {
                width: 110px;
                height: 110px;
                background: rgba(148, 163, 184, 0.25);
                border: 1.5px solid rgba(110, 231, 183, 0.45);
                border-radius: 50%;
                position: relative;
            }
            .bb-joystick-knob {
                width: 48px;
                height: 48px;
                background: #34d399;
                border-radius: 50%;
                position: absolute;
                top: 31px;
                left: 31px;
                box-shadow: 0 0 12px rgba(52, 211, 153, 0.6);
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
        if (mouseMoveListener && pixiApp && pixiApp.view) {
            pixiApp.view.removeEventListener('mousemove', mouseMoveListener);
            mouseMoveListener = null;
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
        if (pixiApp) {
            pixiApp.destroy(true, { children: true });
            pixiApp = null;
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
        rootEl.className = 'bb-fullscreen-wrap';
        host.appendChild(rootEl);

        const topBar = document.createElement('div');
        topBar.className = 'bb-top-bar';
        topBar.innerHTML = `
            <button type="button" id="bb-upgrades-btn" class="bb-menu-btn">Upgrades (U)</button>
            <button type="button" id="bb-menu-btn" class="bb-menu-btn">Game Menu (Esc)</button>
        `;
        rootEl.appendChild(topBar);

        menuEl = document.createElement('div');
        menuEl.className = 'bb-menu-modal';
        menuEl.innerHTML = `
            <div class="bb-menu-card">
                <h2>Brick Blaster Menu</h2>
                <div class="bb-upgrades-box">
                    <div class="bb-upgrades-title">
                        <span>Incremental Upgrades</span>
                        <span id="bb-coins-display">Coins: 0</span>
                    </div>

                    <div class="bb-upg-row">
                        <div class="bb-upg-meta">
                            <strong id="bb-upg-width-label">Wider Paddle (Lv.1)</strong>
                            <span id="bb-upg-width-desc">Expands paddle catch span</span>
                        </div>
                        <button type="button" id="bb-buy-width-btn" class="bb-upg-buy">Buy</button>
                    </div>

                    <div class="bb-upg-row">
                        <div class="bb-upg-meta">
                            <strong id="bb-upg-balls-label">More Balls (Lv.1 • 1/12)</strong>
                            <span id="bb-upg-balls-desc">Adds more active balls (up to 12)</span>
                        </div>
                        <button type="button" id="bb-buy-balls-btn" class="bb-upg-buy">Buy</button>
                    </div>

                    <div class="bb-upg-row">
                        <div class="bb-upg-meta">
                            <strong id="bb-upg-recovery-label">Faster Ball Recovery (Lv.1)</strong>
                            <span id="bb-upg-recovery-desc">Shortens 60s dead-ball respawn timer</span>
                        </div>
                        <button type="button" id="bb-buy-recovery-btn" class="bb-upg-buy">Buy</button>
                    </div>

                    <div class="bb-upg-row">
                        <div class="bb-upg-meta">
                            <strong id="bb-upg-power-label">Powerful Ball (Lv.1)</strong>
                            <span id="bb-upg-power-desc">Higher brick damage & bonus coins</span>
                        </div>
                        <button type="button" id="bb-buy-power-btn" class="bb-upg-buy">Buy</button>
                    </div>

                    <div class="bb-upg-row">
                        <div class="bb-upg-meta">
                            <strong id="bb-upg-speed-label">Faster Balls (Lv.1)</strong>
                            <span id="bb-upg-speed-desc">Increases ball velocity</span>
                        </div>
                        <button type="button" id="bb-buy-speed-btn" class="bb-upg-buy">Buy</button>
                    </div>

                    <div class="bb-upg-row">
                        <div class="bb-upg-meta">
                            <strong id="bb-upg-drop-label">More Power-Up Probability (Lv.1)</strong>
                            <span id="bb-upg-drop-desc">Higher power-up drop chance from bricks</span>
                        </div>
                        <button type="button" id="bb-buy-drop-btn" class="bb-upg-buy">Buy</button>
                    </div>
                </div>

                <div class="bb-field">
                    <label for="bb-control-mode">Control Mode</label>
                    <select id="bb-control-mode">
                        <option value="mouse">Mouse</option>
                        <option value="keyboard">Keyboard (Arrow Keys)</option>
                        <option value="joystick">Joystick (Touch)</option>
                    </select>
                </div>
                <div class="bb-field">
                    <label for="bb-base-speed">Starting Ball Speed</label>
                    <select id="bb-base-speed">
                        <option value="5">Slow</option>
                        <option value="7" selected>Medium</option>
                        <option value="10">Fast</option>
                    </select>
                </div>
                <div class="bb-actions">
                    <button type="button" id="bb-resume-btn" class="bb-btn bb-btn-primary">Resume</button>
                    <button type="button" id="bb-restart-btn" class="bb-btn bb-btn-secondary">Restart Run</button>
                    <button type="button" id="bb-exit-btn" class="bb-btn bb-btn-exit">Exit to Hub</button>
                </div>
            </div>
        `;
        rootEl.appendChild(menuEl);

        joystickEl = document.createElement('div');
        joystickEl.className = 'bb-joystick';
        joystickEl.innerHTML = `<div class="bb-joystick-base"><div class="bb-joystick-knob"></div></div>`;
        rootEl.appendChild(joystickEl);
        joystickKnobEl = joystickEl.querySelector('.bb-joystick-knob');

        const PIXI = await ensurePixi();

        function calcStageSize() {
            const w = Math.max(420, Math.min(window.innerWidth - 32, 760));
            const h = Math.max(460, Math.min(window.innerHeight - 32, 760));
            return { w, h };
        }

        const initialSize = calcStageSize();
        pixiApp = new PIXI.Application({
            width: initialSize.w,
            height: initialSize.h,
            backgroundColor: 0x0b1120,
            antialias: true
        });
        rootEl.appendChild(pixiApp.view);

        let level = 1;
        let score = 0;
        let coins = 0;
        let gameOver = false;
        let levelCleared = false;
        let gamePaused = false;
        let controlMode = 'mouse';
        let baseSpeed = 7;
        let keyboardInput = { x: 0, y: 0 };
        let joystickInput = { x: 0, y: 0 };
        let mouseX = pixiApp.view.width / 2;

        // Incremental upgrade levels
        let widthLv = 1;     // Paddle width
        let ballsLv = 1;     // Up to MAX_BALL_CAP (12) balls
        let recoveryLv = 1;  // Faster dead-ball respawn from 60s
        let powerLv = 1;     // Ball damage & coin reward
        let speedLv = 1;     // Ball speed
        let dropLv = 1;      // Power-up probability from broken bricks

        let paddle = { x: pixiApp.view.width / 2, y: pixiApp.view.height - 46, tempWideMs: 0 };
        let ballSlots = [];
        let bricks = [];
        let powerUps = [];
        let sparks = [];

        const paddleSprite = new PIXI.Graphics();
        const ballsContainer = new PIXI.Container();
        const brickContainer = new PIXI.Container();
        const powerUpContainer = new PIXI.Container();
        const fxContainer = new PIXI.Container();

        pixiApp.stage.addChild(brickContainer);
        pixiApp.stage.addChild(powerUpContainer);
        pixiApp.stage.addChild(fxContainer);
        pixiApp.stage.addChild(paddleSprite);
        pixiApp.stage.addChild(ballsContainer);

        const hudText = new PIXI.Text('', {
            fontFamily: 'Arial, sans-serif',
            fontSize: 14,
            fontWeight: 'bold',
            fill: 0x6ee7b7
        });
        hudText.position.set(14, 12);
        pixiApp.stage.addChild(hudText);

        const statusText = new PIXI.Text('', {
            fontFamily: 'Arial, sans-serif',
            fontSize: 28,
            fontWeight: 'bold',
            fill: 0xffffff,
            align: 'center'
        });
        statusText.anchor.set(0.5);
        statusText.position.set(pixiApp.view.width / 2, pixiApp.view.height / 2);
        statusText.visible = false;
        pixiApp.stage.addChild(statusText);

        function getMaxBalls() {
            return Math.min(MAX_BALL_CAP, ballsLv);
        }

        function getRespawnDurationMs() {
            return Math.max(10000, BASE_RESPAWN_MS - (recoveryLv - 1) * 5000);
        }

        function getBallDamage() {
            return 1 + (powerLv - 1);
        }

        function getEffectiveBallSpeed() {
            return baseSpeed + (speedLv - 1) * 0.8 + Math.min(3.0, (level - 1) * 0.2);
        }

        function getPowerUpChance() {
            return Math.min(0.85, 0.12 + (dropLv - 1) * 0.08);
        }

        function getPaddleWidth() {
            const baseW = Math.max(90, pixiApp.view.width * 0.17);
            const upgradeBonus = (widthLv - 1) * 18;
            const tempBonus = paddle.tempWideMs > 0 ? 44 : 0;
            return baseW + upgradeBonus + tempBonus;
        }

        function getPaddleHeight() {
            return 14;
        }

        function getBallRadius() {
            return 8;
        }

        function getUpgradeCost(lv) {
            return Math.round(25 * Math.pow(1.42, lv - 1));
        }

        function countAliveBalls() {
            return ballSlots.filter((b) => b.alive).length;
        }

        function getNextDeadTimerSec() {
            const dead = ballSlots.filter((b) => !b.alive);
            if (!dead.length) return null;
            const minMs = Math.min(...dead.map((b) => b.respawnMs));
            return Math.max(0.1, minMs / 1000).toFixed(1);
        }

        function syncUpgradeUI() {
            const coinsDisp = document.getElementById('bb-coins-display');
            if (coinsDisp) coinsDisp.textContent = `Coins: ${coins}`;

            const wCost = getUpgradeCost(widthLv);
            const maxBalls = getMaxBalls();
            const bCost = getUpgradeCost(ballsLv);
            const rCost = getUpgradeCost(recoveryLv);
            const pCost = getUpgradeCost(powerLv);
            const sCost = getUpgradeCost(speedLv);
            const dCost = getUpgradeCost(dropLv);

            const wLbl = document.getElementById('bb-upg-width-label');
            const wDesc = document.getElementById('bb-upg-width-desc');
            const wBtn = document.getElementById('bb-buy-width-btn');
            if (wLbl && wDesc && wBtn) {
                wLbl.textContent = `Wider Paddle (Lv.${widthLv})`;
                wDesc.textContent = `Width: ${Math.round(getPaddleWidth())}px`;
                wBtn.textContent = `${wCost} Coins`;
                wBtn.disabled = coins < wCost;
            }

            const bLbl = document.getElementById('bb-upg-balls-label');
            const bDesc = document.getElementById('bb-upg-balls-desc');
            const bBtn = document.getElementById('bb-buy-balls-btn');
            if (bLbl && bDesc && bBtn) {
                bLbl.textContent = `More Balls (Lv.${ballsLv} • ${maxBalls}/${MAX_BALL_CAP})`;
                bDesc.textContent = `Alive: ${countAliveBalls()}/${maxBalls} balls`;
                bBtn.textContent = maxBalls >= MAX_BALL_CAP ? `Max (${MAX_BALL_CAP})` : `${bCost} Coins`;
                bBtn.disabled = maxBalls >= MAX_BALL_CAP || coins < bCost;
            }

            const rLbl = document.getElementById('bb-upg-recovery-label');
            const rDesc = document.getElementById('bb-upg-recovery-desc');
            const rBtn = document.getElementById('bb-buy-recovery-btn');
            if (rLbl && rDesc && rBtn) {
                const deadSec = getNextDeadTimerSec();
                rLbl.textContent = `Faster Ball Recovery (Lv.${recoveryLv})`;
                rDesc.textContent = `Respawn time: ${(getRespawnDurationMs() / 1000).toFixed(0)}s${deadSec ? ` • Next in ${deadSec}s` : ''}`;
                rBtn.textContent = `${rCost} Coins`;
                rBtn.disabled = coins < rCost;
            }

            const pLbl = document.getElementById('bb-upg-power-label');
            const pDesc = document.getElementById('bb-upg-power-desc');
            const pBtn = document.getElementById('bb-buy-power-btn');
            if (pLbl && pDesc && pBtn) {
                pLbl.textContent = `Powerful Ball (Lv.${powerLv})`;
                pDesc.textContent = `Damage: ${getBallDamage()} • Coin bonus: +${powerLv - 1}`;
                pBtn.textContent = `${pCost} Coins`;
                pBtn.disabled = coins < pCost;
            }

            const sLbl = document.getElementById('bb-upg-speed-label');
            const sDesc = document.getElementById('bb-upg-speed-desc');
            const sBtn = document.getElementById('bb-buy-speed-btn');
            if (sLbl && sDesc && sBtn) {
                sLbl.textContent = `Faster Balls (Lv.${speedLv})`;
                sDesc.textContent = `Ball speed: ${getEffectiveBallSpeed().toFixed(1)}`;
                sBtn.textContent = `${sCost} Coins`;
                sBtn.disabled = coins < sCost;
            }

            const dLbl = document.getElementById('bb-upg-drop-label');
            const dDesc = document.getElementById('bb-upg-drop-desc');
            const dBtn = document.getElementById('bb-buy-drop-btn');
            if (dLbl && dDesc && dBtn) {
                dLbl.textContent = `More Power-Up Probability (Lv.${dropLv})`;
                dDesc.textContent = `Drop chance: ${Math.round(getPowerUpChance() * 100)}%`;
                dBtn.textContent = `${dCost} Coins`;
                dBtn.disabled = coins < dCost;
            }
        }

        function updateHudText() {
            const alive = countAliveBalls();
            const total = ballSlots.length;
            const nextDead = getNextDeadTimerSec();
            const respawnStr = nextDead ? `  |  Respawn: ${nextDead}s` : '';
            hudText.text = `Lv.${level}  |  Score: ${score}  |  Coins: ${coins}  |  Balls: ${alive}/${total}${respawnStr}`;
        }

        function redrawPaddle() {
            const pw = getPaddleWidth();
            const ph = getPaddleHeight();
            paddleSprite.clear();
            paddleSprite.beginFill(paddle.tempWideMs > 0 ? 0x38bdf8 : 0x34d399);
            paddleSprite.drawRoundedRect(-pw / 2, -ph / 2, pw, ph, 7);
            paddleSprite.endFill();
            paddleSprite.position.set(paddle.x, paddle.y);
        }

        function createBallGraphic() {
            const br = getBallRadius();
            const g = new PIXI.Graphics();
            g.beginFill(0xfacc15);
            g.drawCircle(0, 0, br);
            g.endFill();
            return g;
        }

        function launchBallSlot(slot, spreadIndex = 0) {
            const spd = getEffectiveBallSpeed();
            const angle = -Math.PI / 2 + spreadIndex * 0.22 + (Math.random() - 0.5) * 0.2;
            slot.alive = true;
            slot.respawnMs = 0;
            slot.x = paddle.x + spreadIndex * 12;
            slot.y = paddle.y - getPaddleHeight() / 2 - getBallRadius() - 3;
            slot.vx = Math.cos(angle) * spd;
            slot.vy = Math.sin(angle) * spd;
            if (!slot.sprite) {
                slot.sprite = createBallGraphic();
                ballsContainer.addChild(slot.sprite);
            }
            slot.sprite.visible = true;
            slot.sprite.position.set(slot.x, slot.y);
        }

        function syncBallSlotsToUpgrade() {
            const targetCount = getMaxBalls();
            while (ballSlots.length < targetCount) {
                const idx = ballSlots.length;
                const offset = idx === 0 ? 0 : (idx % 2 === 1 ? Math.ceil(idx / 2) : -Math.ceil(idx / 2));
                const slot = {
                    alive: true,
                    respawnMs: 0,
                    x: paddle.x,
                    y: paddle.y - 24,
                    vx: 0,
                    vy: -getEffectiveBallSpeed(),
                    sprite: null
                };
                ballSlots.push(slot);
                launchBallSlot(slot, offset);
            }
        }

        function resetAllBalls() {
            ballsContainer.removeChildren();
            ballSlots = [];
            paddle.x = pixiApp.view.width / 2;
            paddle.y = pixiApp.view.height - 46;
            redrawPaddle();

            const count = getMaxBalls();
            for (let i = 0; i < count; i++) {
                const offset = i === 0 ? 0 : (i % 2 === 1 ? Math.ceil(i / 2) : -Math.ceil(i / 2));
                const slot = {
                    alive: true,
                    respawnMs: 0,
                    x: paddle.x,
                    y: paddle.y - 24,
                    vx: 0,
                    vy: -getEffectiveBallSpeed(),
                    sprite: null
                };
                ballSlots.push(slot);
                launchBallSlot(slot, offset);
            }
        }

        function getBrickColorForHp(hp, maxHp) {
            const ratio = maxHp > 0 ? hp / maxHp : 1;
            if (ratio > 0.75) return 0xa855f7;
            if (ratio > 0.5) return 0xf97316;
            if (ratio > 0.25) return 0x38bdf8;
            return 0xf43f5e;
        }

        function drawBrickGraphic(b) {
            b.sprite.clear();
            b.sprite.beginFill(getBrickColorForHp(b.hp, b.maxHp));
            b.sprite.drawRoundedRect(0, 0, b.width, b.height, 5);
            b.sprite.endFill();
            b.hpLabel.text = String(b.hp);
        }

        function spawnSparks(x, y, color) {
            for (let i = 0; i < 8; i++) {
                const g = new PIXI.Graphics();
                g.beginFill(color);
                g.drawCircle(0, 0, 3);
                g.endFill();
                g.position.set(x, y);
                fxContainer.addChild(g);
                const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
                const spd = 2 + Math.random() * 3;
                sparks.push({
                    sprite: g,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd,
                    life: 18
                });
            }
        }

        function spawnPowerUpDrop(x, y) {
            const kinds = ['coins', 'wide', 'revive'];
            const kind = kinds[Math.floor(Math.random() * kinds.length)];
            const color = kind === 'coins' ? 0xfacc15 : kind === 'wide' ? 0x38bdf8 : 0x34d399;
            const g = new PIXI.Graphics();
            g.beginFill(color);
            g.drawCircle(0, 0, 9);
            g.endFill();
            g.position.set(x, y);
            powerUpContainer.addChild(g);
            powerUps.push({ kind, x, y, vy: 2.2, r: 9, sprite: g });
        }

        function applyPowerUp(kind) {
            if (kind === 'coins') {
                coins += 10 + powerLv * 2;
            } else if (kind === 'wide') {
                paddle.tempWideMs = 8000;
                redrawPaddle();
            } else if (kind === 'revive') {
                const dead = ballSlots.find((b) => !b.alive);
                if (dead) {
                    launchBallSlot(dead, 0);
                } else {
                    coins += 8;
                }
            }
            updateHudText();
            syncUpgradeUI();
        }

        function spawnLevelBricks(lvl) {
            brickContainer.removeChildren();
            bricks = [];

            const cols = 8;
            const rows = Math.min(8, 4 + Math.floor((lvl - 1) / 2));
            const marginX = 36;
            const topOffset = 54;
            const gap = 6;
            const usableW = pixiApp.view.width - marginX * 2;
            const bw = (usableW - gap * (cols - 1)) / cols;
            const bh = 22;

            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const pattern = lvl % 4;
                    if (pattern === 2 && (r + c) % 3 === 2) continue;
                    if (pattern === 3 && r === 1 && (c === 0 || c === cols - 1)) continue;
                    if (pattern === 0 && lvl > 1 && Math.abs(c - 3.5) > 2.8 && r < 2) continue;

                    const rowBonus = Math.max(0, rows - 1 - r);
                    const hp = Math.max(1, lvl + Math.floor((rowBonus * lvl) / 4));

                    const sprite = new PIXI.Graphics();
                    const hpLabel = new PIXI.Text(String(hp), {
                        fontFamily: 'Arial, sans-serif',
                        fontSize: 11,
                        fontWeight: 'bold',
                        fill: 0xffffff
                    });
                    hpLabel.anchor.set(0.5);
                    hpLabel.position.set(bw / 2, bh / 2);
                    sprite.addChild(hpLabel);

                    const x = marginX + c * (bw + gap);
                    const y = topOffset + r * (bh + gap);
                    sprite.position.set(x, y);
                    brickContainer.addChild(sprite);

                    const brickObj = { x, y, width: bw, height: bh, hp, maxHp: hp, sprite, hpLabel };
                    drawBrickGraphic(brickObj);
                    bricks.push(brickObj);
                }
            }
        }

        function clearTransientEntities() {
            for (const p of powerUps) {
                powerUpContainer.removeChild(p.sprite);
                p.sprite.destroy();
            }
            powerUps = [];
            for (const sp of sparks) {
                fxContainer.removeChild(sp.sprite);
                sp.sprite.destroy();
            }
            sparks = [];
            paddle.tempWideMs = 0;
        }

        function startLevel(nextLvl, keepProgress) {
            level = nextLvl;
            if (!keepProgress) {
                score = 0;
                coins = 0;
                widthLv = 1;
                ballsLv = 1;
                recoveryLv = 1;
                powerLv = 1;
                speedLv = 1;
                dropLv = 1;
            }
            clearTransientEntities();
            levelCleared = false;
            gameOver = false;
            gamePaused = false;
            statusText.visible = false;
            spawnLevelBricks(level);
            resetAllBalls();
            updateHudText();
            syncUpgradeUI();
        }

        function openMenu() {
            gamePaused = true;
            syncUpgradeUI();
            menuEl.classList.add('open');
            joystickEl.style.display = 'none';
        }

        function closeMenu() {
            const modeSel = document.getElementById('bb-control-mode');
            const speedSel = document.getElementById('bb-base-speed');
            if (modeSel) controlMode = modeSel.value;
            if (speedSel) {
                baseSpeed = parseFloat(speedSel.value) || 7;
                const spd = getEffectiveBallSpeed();
                for (const slot of ballSlots) {
                    if (slot.alive) {
                        const mag = Math.hypot(slot.vx, slot.vy) || 1;
                        slot.vx = (slot.vx / mag) * spd;
                        slot.vy = (slot.vy / mag) * spd;
                    }
                }
            }
            menuEl.classList.remove('open');
            gamePaused = false;
            if (controlMode === 'joystick' && !gameOver && !levelCleared) {
                joystickEl.style.display = 'block';
            }
        }

        // Upgrade & menu bindings
        document.getElementById('bb-menu-btn').addEventListener('click', () => {
            if (menuEl.classList.contains('open')) closeMenu();
            else openMenu();
        });
        document.getElementById('bb-upgrades-btn').addEventListener('click', openMenu);
        document.getElementById('bb-resume-btn').addEventListener('click', closeMenu);
        document.getElementById('bb-restart-btn').addEventListener('click', () => {
            menuEl.classList.remove('open');
            startLevel(1, false);
        });
        document.getElementById('bb-exit-btn').addEventListener('click', exitToHub);

        document.getElementById('bb-buy-width-btn').addEventListener('click', () => {
            const cost = getUpgradeCost(widthLv);
            if (coins >= cost) {
                coins -= cost;
                widthLv += 1;
                redrawPaddle();
                updateHudText();
                syncUpgradeUI();
            }
        });

        document.getElementById('bb-buy-balls-btn').addEventListener('click', () => {
            const cost = getUpgradeCost(ballsLv);
            if (getMaxBalls() < MAX_BALL_CAP && coins >= cost) {
                coins -= cost;
                ballsLv += 1;
                syncBallSlotsToUpgrade();
                updateHudText();
                syncUpgradeUI();
            }
        });

        document.getElementById('bb-buy-recovery-btn').addEventListener('click', () => {
            const cost = getUpgradeCost(recoveryLv);
            if (coins >= cost) {
                coins -= cost;
                recoveryLv += 1;
                const maxMs = getRespawnDurationMs();
                for (const slot of ballSlots) {
                    if (!slot.alive && slot.respawnMs > maxMs) {
                        slot.respawnMs = maxMs;
                    }
                }
                updateHudText();
                syncUpgradeUI();
            }
        });

        document.getElementById('bb-buy-power-btn').addEventListener('click', () => {
            const cost = getUpgradeCost(powerLv);
            if (coins >= cost) {
                coins -= cost;
                powerLv += 1;
                updateHudText();
                syncUpgradeUI();
            }
        });

        document.getElementById('bb-buy-speed-btn').addEventListener('click', () => {
            const cost = getUpgradeCost(speedLv);
            if (coins >= cost) {
                coins -= cost;
                speedLv += 1;
                const spd = getEffectiveBallSpeed();
                for (const slot of ballSlots) {
                    if (slot.alive) {
                        const mag = Math.hypot(slot.vx, slot.vy) || 1;
                        slot.vx = (slot.vx / mag) * spd;
                        slot.vy = (slot.vy / mag) * spd;
                    }
                }
                updateHudText();
                syncUpgradeUI();
            }
        });

        document.getElementById('bb-buy-drop-btn').addEventListener('click', () => {
            const cost = getUpgradeCost(dropLv);
            if (coins >= cost) {
                coins -= cost;
                dropLv += 1;
                updateHudText();
                syncUpgradeUI();
            }
        });

        // Input handlers
        mouseMoveListener = (e) => {
            if (controlMode === 'mouse' && !gamePaused && !gameOver) {
                const rect = pixiApp.view.getBoundingClientRect();
                mouseX = e.clientX - rect.left;
            }
        };
        pixiApp.view.addEventListener('mousemove', mouseMoveListener);

        keyListener = (e) => {
            if (e.key === 'Escape' || e.key === 's' || e.key === 'S' || e.key === 'u' || e.key === 'U') {
                e.preventDefault();
                if (menuEl.classList.contains('open')) closeMenu();
                else openMenu();
                return;
            }
            if (levelCleared && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                startLevel(level + 1, true);
                return;
            }
            if (e.key === 'r' || e.key === 'R') {
                startLevel(1, false);
                return;
            }
            if (controlMode === 'keyboard' && !gamePaused && !gameOver) {
                if (e.key === 'ArrowLeft') keyboardInput.x = -1;
                if (e.key === 'ArrowRight') keyboardInput.x = 1;
            }
        };

        keyUpListener = (e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                keyboardInput.x = 0;
            }
        };

        window.addEventListener('keydown', keyListener);
        window.addEventListener('keyup', keyUpListener);

        let isDragging = false;
        let joystickCenter = { x: 0, y: 0 };
        const joystickRadius = 55;

        function handleTouch(event, isStart) {
            if (controlMode !== 'joystick' || gamePaused || gameOver) return;
            const touch = event.touches && event.touches[0] ? event.touches[0] : null;
            if (!touch && isStart) return;

            if (isStart && touch) {
                isDragging = true;
                joystickCenter = { x: touch.clientX, y: touch.clientY };
                joystickEl.style.left = `${touch.clientX - joystickRadius}px`;
                joystickEl.style.top = `${touch.clientY - joystickRadius}px`;
                joystickEl.style.display = 'block';
            }

            if (isDragging && touch) {
                let dx = touch.clientX - joystickCenter.x;
                let dy = touch.clientY - joystickCenter.y;
                const dist = Math.hypot(dx, dy);
                const maxD = joystickRadius / 2;
                if (dist > maxD) {
                    dx = (dx / dist) * maxD;
                    dy = (dy / dist) * maxD;
                }
                joystickKnobEl.style.left = `${25 + dx}px`;
                joystickKnobEl.style.top = `${25 + dy}px`;
                joystickInput.x = dx / maxD;
                joystickInput.y = dy / maxD;
            }

            if (!isStart) {
                isDragging = false;
                joystickEl.style.display = 'none';
                joystickKnobEl.style.left = '25px';
                joystickKnobEl.style.top = '25px';
                joystickInput = { x: 0, y: 0 };
            }
        }

        touchStartListener = (e) => handleTouch(e, true);
        touchMoveListener = (e) => handleTouch(e, true);
        touchEndListener = (e) => handleTouch(e, false);

        document.addEventListener('touchstart', touchStartListener, { passive: true });
        document.addEventListener('touchmove', touchMoveListener, { passive: true });
        document.addEventListener('touchend', touchEndListener, { passive: true });

        // Main loop
        pixiApp.ticker.add((delta) => {
            for (let i = sparks.length - 1; i >= 0; i--) {
                const sp = sparks[i];
                sp.sprite.x += sp.vx * delta;
                sp.sprite.y += sp.vy * delta;
                sp.life -= delta;
                sp.sprite.alpha = Math.max(0, sp.life / 18);
                if (sp.life <= 0) {
                    fxContainer.removeChild(sp.sprite);
                    sp.sprite.destroy();
                    sparks.splice(i, 1);
                }
            }

            if (gamePaused || gameOver || levelCleared) return;

            const dtMs = (delta / 60) * 1000;
            let hudNeedsRefresh = false;

            if (paddle.tempWideMs > 0) {
                paddle.tempWideMs = Math.max(0, paddle.tempWideMs - dtMs);
                if (paddle.tempWideMs === 0) redrawPaddle();
            }

            for (let i = 0; i < ballSlots.length; i++) {
                const slot = ballSlots[i];
                if (!slot.alive) {
                    slot.respawnMs -= dtMs;
                    hudNeedsRefresh = true;
                    if (slot.respawnMs <= 0) {
                        const offset = i === 0 ? 0 : (i % 2 === 1 ? Math.ceil(i / 2) : -Math.ceil(i / 2));
                        launchBallSlot(slot, offset);
                        spawnSparks(slot.x, slot.y, 0x6ee7b7);
                    }
                }
            }

            const pw = getPaddleWidth();
            const ph = getPaddleHeight();
            const br = getBallRadius();
            const spd = getEffectiveBallSpeed();
            const dmg = getBallDamage();

            if (controlMode === 'mouse') {
                paddle.x = mouseX;
            } else if (controlMode === 'keyboard') {
                paddle.x += keyboardInput.x * 7.5 * delta;
            } else if (controlMode === 'joystick') {
                paddle.x += joystickInput.x * 7.5 * delta;
            }

            paddle.x = Math.max(pw / 2, Math.min(pixiApp.view.width - pw / 2, paddle.x));
            paddleSprite.position.set(paddle.x, paddle.y);

            for (let i = powerUps.length - 1; i >= 0; i--) {
                const pu = powerUps[i];
                pu.y += pu.vy * delta;
                pu.sprite.position.set(pu.x, pu.y);

                if (
                    pu.y + pu.r >= paddle.y - ph / 2 &&
                    pu.y - pu.r <= paddle.y + ph / 2 &&
                    pu.x + pu.r >= paddle.x - pw / 2 &&
                    pu.x - pu.r <= paddle.x + pw / 2
                ) {
                    applyPowerUp(pu.kind);
                    powerUpContainer.removeChild(pu.sprite);
                    pu.sprite.destroy();
                    powerUps.splice(i, 1);
                    continue;
                }

                if (pu.y - pu.r > pixiApp.view.height) {
                    powerUpContainer.removeChild(pu.sprite);
                    pu.sprite.destroy();
                    powerUps.splice(i, 1);
                }
            }

            for (const slot of ballSlots) {
                if (!slot.alive) continue;

                slot.x += slot.vx * delta;
                slot.y += slot.vy * delta;

                if (slot.x - br < 0) {
                    slot.x = br;
                    slot.vx = Math.abs(slot.vx);
                } else if (slot.x + br > pixiApp.view.width) {
                    slot.x = pixiApp.view.width - br;
                    slot.vx = -Math.abs(slot.vx);
                }

                if (slot.y - br < 0) {
                    slot.y = br;
                    slot.vy = Math.abs(slot.vy);
                }

                if (slot.y - br > pixiApp.view.height) {
                    slot.alive = false;
                    slot.respawnMs = getRespawnDurationMs();
                    if (slot.sprite) slot.sprite.visible = false;
                    hudNeedsRefresh = true;
                    continue;
                }

                if (
                    slot.vy > 0 &&
                    slot.y + br >= paddle.y - ph / 2 &&
                    slot.y - br <= paddle.y + ph / 2 &&
                    slot.x + br >= paddle.x - pw / 2 &&
                    slot.x - br <= paddle.x + pw / 2
                ) {
                    const hitOffset = (slot.x - paddle.x) / (pw / 2);
                    const clampedOffset = Math.max(-0.85, Math.min(0.85, hitOffset));
                    const bounceAngle = -Math.PI / 2 + clampedOffset * (Math.PI / 3);
                    slot.vx = Math.cos(bounceAngle) * spd;
                    slot.vy = Math.sin(bounceAngle) * spd;
                    slot.y = paddle.y - ph / 2 - br - 1;
                    spawnSparks(slot.x, slot.y, 0x34d399);
                }

                for (let i = bricks.length - 1; i >= 0; i--) {
                    const b = bricks[i];
                    if (
                        slot.x + br > b.x &&
                        slot.x - br < b.x + b.width &&
                        slot.y + br > b.y &&
                        slot.y - br < b.y + b.height
                    ) {
                        b.hp -= dmg;
                        slot.vy = -slot.vy;
                        spawnSparks(slot.x, slot.y, getBrickColorForHp(b.hp + dmg, b.maxHp));

                        if (b.hp <= 0) {
                            const bx = b.x + b.width / 2;
                            const by = b.y + b.height / 2;
                            brickContainer.removeChild(b.sprite);
                            b.sprite.destroy();
                            bricks.splice(i, 1);
                            score += 10 * level;
                            coins += 2 + powerLv;
                            if (Math.random() < getPowerUpChance()) {
                                spawnPowerUpDrop(bx, by);
                            }
                            hudNeedsRefresh = true;
                            syncUpgradeUI();
                        } else {
                            drawBrickGraphic(b);
                        }
                        break;
                    }
                }

                if (slot.sprite) {
                    slot.sprite.position.set(slot.x, slot.y);
                }
            }

            const anyAlive = ballSlots.some((b) => b.alive);
            const anyRespawning = ballSlots.some((b) => !b.alive && b.respawnMs > 0);
            if (!anyAlive && !anyRespawning) {
                gameOver = true;
                joystickEl.style.display = 'none';
                statusText.text = `ALL BALLS LOST\nScore: ${score} • Coins: ${coins}\nPress R to Restart`;
                statusText.visible = true;
                return;
            }

            if (hudNeedsRefresh) {
                updateHudText();
            }

            if (bricks.length === 0) {
                levelCleared = true;
                const clearBonus = 20 + level * 5;
                coins += clearBonus;
                score += 50 * level;
                updateHudText();
                syncUpgradeUI();
                joystickEl.style.display = 'none';
                statusText.text = `LEVEL ${level} CLEARED!\n+${clearBonus} Clear Coins\nPress Enter for Level ${level + 1}`;
                statusText.visible = true;
            }
        });

        resizeListener = () => {
            const sz = calcStageSize();
            pixiApp.renderer.resize(sz.w, sz.h);
            statusText.position.set(sz.w / 2, sz.h / 2);
            spawnLevelBricks(level);
            resetAllBalls();
        };
        window.addEventListener('resize', resizeListener);

        startLevel(1, false);
    }

    window.startGame = startGame;
    window.initGame = startGame;
    window.stopGame = cleanup;
    window.cleanupGame = cleanup;
})();