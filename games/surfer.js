// games/surfer.js
// 3D Infinite Highway Drifter & Racer Three.js module with drift charge/boost mechanics,
// curve-based incremental upgrades, and full-screen Game Menu integration.

(function () {
    const THREE_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';

    let renderer = null;
    let scene = null;
    let camera = null;
    let rafId = null;
    let rootEl = null;
    let menuEl = null;
    let joystickEl = null;
    let joystickKnobEl = null;
    let keyListener = null;
    let keyUpListener = null;
    let resizeListener = null;
    let mouseMoveListener = null;
    let mouseDownListener = null;
    let mouseUpListener = null;
    let touchStartListener = null;
    let touchMoveListener = null;
    let touchEndListener = null;

    function ensureThree() {
        return new Promise((resolve, reject) => {
            if (window.THREE) {
                resolve(window.THREE);
                return;
            }
            const existing = document.querySelector('script[data-three-hub="true"]');
            if (existing) {
                existing.addEventListener('load', () => resolve(window.THREE));
                existing.addEventListener('error', reject);
                return;
            }
            const tag = document.createElement('script');
            tag.src = THREE_CDN;
            tag.async = true;
            tag.dataset.threeHub = 'true';
            tag.onload = () => resolve(window.THREE);
            tag.onerror = () => reject(new Error('Failed to load Three.js'));
            document.head.appendChild(tag);
        });
    }

    function injectStyles() {
        if (document.getElementById('surfer-3d-hub-styles')) return;
        const style = document.createElement('style');
        style.id = 'surfer-3d-hub-styles';
        style.textContent = `
            .sf-fullscreen-wrap {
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
            .sf-fullscreen-wrap canvas {
                border-radius: 14px;
                border: 2px solid rgba(110, 231, 183, 0.5);
                box-shadow: 0 0 45px rgba(0, 0, 0, 0.85), 0 0 24px rgba(56, 189, 248, 0.25);
                max-width: 98vw;
                max-height: 95vh;
            }
            .sf-hud {
                position: fixed;
                top: 14px;
                left: 16px;
                z-index: 34;
                background: rgba(15, 23, 42, 0.88);
                border: 1px solid rgba(110, 231, 183, 0.45);
                color: #6ee7b7;
                padding: 9px 14px;
                border-radius: 10px;
                font-size: 13px;
                font-weight: 700;
                letter-spacing: 0.03em;
                pointer-events: none;
            }
            .sf-center-banner {
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                z-index: 34;
                text-align: center;
                color: #f8fafc;
                font-size: 28px;
                font-weight: 800;
                text-shadow: 0 4px 20px rgba(0, 0, 0, 0.9);
                pointer-events: none;
                display: none;
                white-space: pre-line;
            }
            .sf-top-bar {
                position: fixed;
                top: 14px;
                right: 16px;
                z-index: 35;
                display: flex;
                gap: 8px;
            }
            .sf-menu-btn {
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
            .sf-menu-btn:hover {
                background: rgba(16, 185, 129, 0.22);
                transform: translateY(-1px);
            }
            .sf-menu-modal {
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
            .sf-menu-modal.open {
                display: flex;
            }
            .sf-menu-card {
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
            .sf-menu-card h2 {
                margin: 0 0 14px 0;
                font-size: 20px;
                color: #6ee7b7;
                letter-spacing: 0.05em;
                text-align: center;
            }
            .sf-upgrades-box {
                background: rgba(2, 6, 23, 0.78);
                border: 1px solid rgba(110, 231, 183, 0.28);
                border-radius: 12px;
                padding: 12px;
                margin-bottom: 14px;
            }
            .sf-upgrades-title {
                display: flex;
                justify-content: space-between;
                align-items: center;
                font-size: 12px;
                text-transform: uppercase;
                letter-spacing: 0.06em;
                color: #a7f3d0;
                margin-bottom: 10px;
            }
            .sf-upg-row {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 8px;
                padding: 8px 0;
                border-top: 1px solid rgba(148, 163, 184, 0.14);
                font-size: 12px;
            }
            .sf-upg-row:first-of-type {
                border-top: none;
                padding-top: 0;
            }
            .sf-upg-meta strong {
                display: block;
                color: #f8fafc;
                font-size: 13px;
            }
            .sf-upg-meta span {
                color: #94a3b8;
                font-size: 11px;
            }
            .sf-upg-buy {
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
            .sf-upg-buy:disabled {
                background: #334155;
                color: #94a3b8;
                cursor: not-allowed;
            }
            .sf-field {
                margin-bottom: 12px;
                text-align: left;
            }
            .sf-field label {
                display: block;
                font-size: 11px;
                text-transform: uppercase;
                letter-spacing: 0.06em;
                color: #94a3b8;
                margin-bottom: 5px;
            }
            .sf-field select {
                width: 100%;
                padding: 9px 12px;
                border-radius: 8px;
                background: #0f172a;
                color: #f8fafc;
                border: 1px solid rgba(148, 163, 184, 0.35);
                font-size: 13px;
            }
            .sf-actions {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 10px;
                margin-top: 14px;
            }
            .sf-btn {
                padding: 10px 12px;
                border-radius: 9px;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                border: none;
            }
            .sf-btn-primary {
                background: #34d399;
                color: #052e16;
            }
            .sf-btn-secondary {
                background: #334155;
                color: #f1f5f9;
            }
            .sf-btn-exit {
                grid-column: 1 / -1;
                background: rgba(239, 68, 68, 0.18);
                color: #fca5a5;
                border: 1px solid rgba(248, 113, 113, 0.5);
            }
            .sf-joystick {
                position: fixed;
                width: 110px;
                height: 110px;
                display: none;
                pointer-events: none;
                z-index: 34;
            }
            .sf-joystick-base {
                width: 110px;
                height: 110px;
                background: rgba(148, 163, 184, 0.25);
                border: 1.5px solid rgba(110, 231, 183, 0.45);
                border-radius: 50%;
                position: relative;
            }
            .sf-joystick-knob {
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
        if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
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
        if (mouseMoveListener && renderer && renderer.domElement) {
            renderer.domElement.removeEventListener('mousemove', mouseMoveListener);
            mouseMoveListener = null;
        }
        if (mouseDownListener && renderer && renderer.domElement) {
            renderer.domElement.removeEventListener('mousedown', mouseDownListener);
            mouseDownListener = null;
        }
        if (mouseUpListener) {
            window.removeEventListener('mouseup', mouseUpListener);
            mouseUpListener = null;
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
        if (renderer) {
            renderer.dispose();
            if (renderer.domElement && renderer.domElement.parentNode) {
                renderer.domElement.parentNode.removeChild(renderer.domElement);
            }
            renderer = null;
        }
        scene = null;
        camera = null;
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
        rootEl.className = 'sf-fullscreen-wrap';
        host.appendChild(rootEl);

        const hudEl = document.createElement('div');
        hudEl.className = 'sf-hud';
        hudEl.textContent = 'Dist: 0m | Cash: $0 | Armor: 2/2 | Drift: 0%';
        rootEl.appendChild(hudEl);

        const bannerEl = document.createElement('div');
        bannerEl.className = 'sf-center-banner';
        rootEl.appendChild(bannerEl);

        const topBar = document.createElement('div');
        topBar.className = 'sf-top-bar';
        topBar.innerHTML = `
            <button type="button" id="sf-upgrades-btn" class="sf-menu-btn">Upgrades (U)</button>
            <button type="button" id="sf-menu-btn" class="sf-menu-btn">Game Menu (Esc)</button>
        `;
        rootEl.appendChild(topBar);

        menuEl = document.createElement('div');
        menuEl.className = 'sf-menu-modal';
        menuEl.innerHTML = `
            <div class="sf-menu-card">
                <h2>3D Drift Highway Menu</h2>
                <div class="sf-upgrades-box">
                    <div class="sf-upgrades-title">
                        <span>Curve Incremental Upgrades</span>
                        <span id="sf-cash-display">Cash: $0</span>
                    </div>

                    <div class="sf-upg-row">
                        <div class="sf-upg-meta">
                            <strong id="sf-upg-engine-label">Turbo Engine (Lv.1)</strong>
                            <span id="sf-upg-engine-desc">Curve-scaled top speed & pace</span>
                        </div>
                        <button type="button" id="sf-buy-engine-btn" class="sf-upg-buy">Buy</button>
                    </div>

                    <div class="sf-upg-row">
                        <div class="sf-upg-meta">
                            <strong id="sf-upg-drift-label">Drift Chassis (Lv.1)</strong>
                            <span id="sf-upg-drift-desc">Faster drift charge & nitro burst</span>
                        </div>
                        <button type="button" id="sf-buy-drift-btn" class="sf-upg-buy">Buy</button>
                    </div>

                    <div class="sf-upg-row">
                        <div class="sf-upg-meta">
                            <strong id="sf-upg-bounty-label">Bounty Rig (Lv.1)</strong>
                            <span id="sf-upg-bounty-desc">Wider pickup magnet & cash curve</span>
                        </div>
                        <button type="button" id="sf-buy-bounty-btn" class="sf-upg-buy">Buy</button>
                    </div>

                    <div class="sf-upg-row">
                        <div class="sf-upg-meta">
                            <strong id="sf-upg-armor-label">Reinforced Bumper (Lv.1)</strong>
                            <span id="sf-upg-armor-desc">Absorbs traffic & barrier hits</span>
                        </div>
                        <button type="button" id="sf-buy-armor-btn" class="sf-upg-buy">Buy</button>
                    </div>
                </div>

                <div class="sf-field">
                    <label for="sf-control-mode">Control Mode (Shift / Click = Drift)</label>
                    <select id="sf-control-mode">
                        <option value="mouse">Mouse Steer (Hold Click to Drift)</option>
                        <option value="keyboard">Keyboard (Left/Right + Shift Drift)</option>
                        <option value="joystick">Joystick (Touch)</option>
                    </select>
                </div>
                <div class="sf-field">
                    <label for="sf-base-speed">Highway Pace</label>
                    <select id="sf-base-speed">
                        <option value="22">Cruising</option>
                        <option value="32" selected>Highway</option>
                        <option value="44">Apex</option>
                    </select>
                </div>
                <div class="sf-actions">
                    <button type="button" id="sf-resume-btn" class="sf-btn sf-btn-primary">Resume</button>
                    <button type="button" id="sf-restart-btn" class="sf-btn sf-btn-secondary">Restart Run</button>
                    <button type="button" id="sf-exit-btn" class="sf-btn sf-btn-exit">Exit to Hub</button>
                </div>
            </div>
        `;
        rootEl.appendChild(menuEl);

        joystickEl = document.createElement('div');
        joystickEl.className = 'sf-joystick';
        joystickEl.innerHTML = `<div class="sf-joystick-base"><div class="sf-joystick-knob"></div></div>`;
        rootEl.appendChild(joystickEl);
        joystickKnobEl = joystickEl.querySelector('.sf-joystick-knob');

        const THREE = await ensureThree();

        function calcViewportSize() {
            const w = Math.max(440, Math.min(window.innerWidth - 32, 960));
            const h = Math.max(460, Math.min(window.innerHeight - 32, 820));
            return { w, h };
        }

        const vp = calcViewportSize();
        renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        renderer.setSize(vp.w, vp.h);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true;
        rootEl.appendChild(renderer.domElement);

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x090d1a);
        scene.fog = new THREE.FogExp2(0x090d1a, 0.011);

        camera = new THREE.PerspectiveCamera(62, vp.w / vp.h, 0.1, 240);
        camera.position.set(0, 6.2, 11.5);
        camera.lookAt(0, 1.2, -16);

        // Lighting
        const hemiLight = new THREE.HemisphereLight(0xa7f3d0, 0x1e1b4b, 0.95);
        scene.add(hemiLight);

        const dirLight = new THREE.DirectionalLight(0xffffff, 1.0);
        dirLight.position.set(10, 22, 12);
        dirLight.castShadow = true;
        scene.add(dirLight);

        // Highway road + lane stripes + roadside posts
        const ROAD_HALF_W = 6.2;
        const roadGeo = new THREE.PlaneGeometry(ROAD_HALF_W * 2, 220);
        const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
        const roadMesh = new THREE.Mesh(roadGeo, roadMat);
        roadMesh.rotation.x = -Math.PI / 2;
        roadMesh.position.set(0, 0, -85);
        roadMesh.receiveShadow = true;
        scene.add(roadMesh);

        // Side curbs
        const curbGeo = new THREE.BoxGeometry(0.45, 0.35, 220);
        const curbMat = new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.4 });
        const leftCurb = new THREE.Mesh(curbGeo, curbMat);
        leftCurb.position.set(-ROAD_HALF_W - 0.22, 0.17, -85);
        scene.add(leftCurb);

        const rightCurb = new THREE.Mesh(curbGeo, curbMat);
        rightCurb.position.set(ROAD_HALF_W + 0.22, 0.17, -85);
        scene.add(rightCurb);

        // Scrolling lane markings
        const laneStripes = [];
        const stripeGeo = new THREE.PlaneGeometry(0.22, 4.2);
        const stripeMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
        const laneXPositions = [-2.05, 2.05];
        for (const lx of laneXPositions) {
            for (let z = 6; z > -150; z -= 11) {
                const st = new THREE.Mesh(stripeGeo, stripeMat);
                st.rotation.x = -Math.PI / 2;
                st.position.set(lx, 0.02, z);
                scene.add(st);
                laneStripes.push(st);
            }
        }

        // Roadside pylons
        const pylons = [];
        const pylonGeo = new THREE.BoxGeometry(0.3, 1.4, 0.3);
        const pylonMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35 });
        for (let z = 4; z > -150; z -= 14) {
            const lp = new THREE.Mesh(pylonGeo, pylonMat);
            lp.position.set(-ROAD_HALF_W - 1.1, 0.7, z);
            scene.add(lp);
            pylons.push(lp);

            const rp = new THREE.Mesh(pylonGeo, pylonMat);
            rp.position.set(ROAD_HALF_W + 1.1, 0.7, z);
            scene.add(rp);
            pylons.push(rp);
        }

        // 3D Player Car Group
        const carGroup = new THREE.Group();
        const chassisMesh = new THREE.Mesh(
            new THREE.BoxGeometry(1.7, 0.65, 3.3),
            new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.3, metalness: 0.25 })
        );
        chassisMesh.position.y = 0.65;
        chassisMesh.castShadow = true;
        carGroup.add(chassisMesh);

        const cabinMesh = new THREE.Mesh(
            new THREE.BoxGeometry(1.35, 0.5, 1.65),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.5 })
        );
        cabinMesh.position.set(0, 1.15, -0.15);
        carGroup.add(cabinMesh);

        const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 14);
        wheelGeo.rotateZ(Math.PI / 2);
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.8 });
        const wheelOffsets = [
            [-0.95, 0.42, 1.05],
            [0.95, 0.42, 1.05],
            [-0.95, 0.42, -1.05],
            [0.95, 0.42, -1.05]
        ];
        for (const [wx, wy, wz] of wheelOffsets) {
            const w = new THREE.Mesh(wheelGeo, wheelMat);
            w.position.set(wx, wy, wz);
            carGroup.add(w);
        }
        scene.add(carGroup);

        // Dynamic entities
        let hazards = [];
        let cashPickups = [];
        let driftSparks = [];

        function clearEntities() {
            for (const h of hazards) scene.remove(h.mesh);
            for (const c of cashPickups) scene.remove(c.mesh);
            for (const sp of driftSparks) scene.remove(sp.mesh);
            hazards = [];
            cashPickups = [];
            driftSparks = [];
        }

        // Game & incremental state
        let distanceM = 0;
        let cash = 0;
        let armor = 2;
        let driftCharge = 0; // 0..100
        let boostTimer = 0; // seconds remaining
        let invulnTimer = 0;
        let gameOver = false;
        let gamePaused = false;
        let controlMode = 'mouse';
        let baseHighwaySpeed = 32;

        // Curve incremental upgrade levels
        let engineLv = 1;
        let driftLv = 1;
        let bountyLv = 1;
        let armorLv = 1;

        let carX = 0;
        let lateralVel = 0;
        let driftAngle = 0;
        let steerNorm = 0;
        let driftHeld = false;
        let mouseDownDrift = false;
        let heldKeys = { left: false, right: false, drift: false };
        let joystickInput = { x: 0, y: 0 };
        let isDragging = false;
        let joystickCenter = { x: 0, y: 0 };
        let activeTouchId = null;

        let spawnHazardAccum = 0;
        let spawnCashAccum = 0;

        // Curve formulas
        function getMaxArmor() {
            return 2 + Math.floor(Math.pow(armorLv - 1, 0.85) * 1.4);
        }

        function getCruiseSpeed() {
            const curveBoost = Math.pow(engineLv - 1, 0.82) * 3.4;
            const distRamp = Math.min(26, distanceM * 0.008);
            const nitroBonus = boostTimer > 0 ? 18 + Math.pow(driftLv - 1, 0.75) * 3.5 : 0;
            return baseHighwaySpeed + curveBoost + distRamp + nitroBonus;
        }

        function getDriftChargeRate() {
            return 34 + Math.pow(driftLv - 1, 0.85) * 9.5; // % per second while drifting
        }

        function getMagnetRadius() {
            return 1.6 + Math.pow(bountyLv - 1, 0.78) * 0.85;
        }

        function getCashRewardBase() {
            return 10 + Math.floor(Math.pow(bountyLv - 1, 0.9) * 8);
        }

        function getUpgradeCost(lv) {
            return Math.round(25 * Math.pow(1.4, lv - 1) + (lv - 1) * 10);
        }

        function syncUpgradeUI() {
            const cashDisp = document.getElementById('sf-cash-display');
            if (cashDisp) cashDisp.textContent = `Cash: $${cash}`;

            const eCost = getUpgradeCost(engineLv);
            const dCost = getUpgradeCost(driftLv);
            const bCost = getUpgradeCost(bountyLv);
            const aCost = getUpgradeCost(armorLv);

            const eLbl = document.getElementById('sf-upg-engine-label');
            const eDesc = document.getElementById('sf-upg-engine-desc');
            const eBtn = document.getElementById('sf-buy-engine-btn');
            if (eLbl && eDesc && eBtn) {
                eLbl.textContent = `Turbo Engine (Lv.${engineLv})`;
                eDesc.textContent = `Speed curve: ${Math.round(getCruiseSpeed())} u/s`;
                eBtn.textContent = `$${eCost}`;
                eBtn.disabled = cash < eCost;
            }

            const dLbl = document.getElementById('sf-upg-drift-label');
            const dDesc = document.getElementById('sf-upg-drift-desc');
            const dBtn = document.getElementById('sf-buy-drift-btn');
            if (dLbl && dDesc && dBtn) {
                dLbl.textContent = `Drift Chassis (Lv.${driftLv})`;
                dDesc.textContent = `Charge: ${Math.round(getDriftChargeRate())}%/s • Boost: ${(1.2 + (driftLv - 1) * 0.15).toFixed(1)}s`;
                dBtn.textContent = `$${dCost}`;
                dBtn.disabled = cash < dCost;
            }

            const bLbl = document.getElementById('sf-upg-bounty-label');
            const bDesc = document.getElementById('sf-upg-bounty-desc');
            const bBtn = document.getElementById('sf-buy-bounty-btn');
            if (bLbl && bDesc && bBtn) {
                bLbl.textContent = `Bounty Rig (Lv.${bountyLv})`;
                bDesc.textContent = `Magnet: ${getMagnetRadius().toFixed(1)}m • Cash: $${getCashRewardBase()}`;
                bBtn.textContent = `$${bCost}`;
                bBtn.disabled = cash < bCost;
            }

            const aLbl = document.getElementById('sf-upg-armor-label');
            const aDesc = document.getElementById('sf-upg-armor-desc');
            const aBtn = document.getElementById('sf-buy-armor-btn');
            if (aLbl && aDesc && aBtn) {
                aLbl.textContent = `Reinforced Bumper (Lv.${armorLv})`;
                aDesc.textContent = `Armor: ${armor}/${getMaxArmor()}`;
                aBtn.textContent = `$${aCost}`;
                aBtn.disabled = cash < aCost;
            }
        }

        function updateHud() {
            const driftPct = Math.round(driftCharge);
            const nitroTag = boostTimer > 0 ? ' [NITRO]' : '';
            hudEl.textContent = `Dist: ${Math.floor(distanceM)}m  |  Cash: $${cash}  |  Armor: ${armor}/${getMaxArmor()}  |  Drift: ${driftPct}%${nitroTag}`;
        }

        function spawnHazard() {
            const lanes = [-3.8, 0, 3.8];
            const x = lanes[Math.floor(Math.random() * lanes.length)] + (Math.random() - 0.5) * 0.8;
            const isBarrier = Math.random() < 0.45;
            const mesh = new THREE.Mesh(
                isBarrier ? new THREE.BoxGeometry(2.4, 1.1, 1.1) : new THREE.BoxGeometry(1.75, 1.1, 3.4),
                new THREE.MeshStandardMaterial({
                    color: isBarrier ? 0xf97316 : 0xf43f5e,
                    roughness: 0.35
                })
            );
            mesh.position.set(x, 0.55, -135);
            mesh.castShadow = true;
            scene.add(mesh);
            hazards.push({
                mesh,
                halfW: isBarrier ? 1.2 : 0.9,
                halfD: isBarrier ? 0.55 : 1.7,
                relSpeed: isBarrier ? 0 : 8 + Math.random() * 6
            });
        }

        function spawnCashOrb() {
            const x = (Math.random() * 2 - 1) * (ROAD_HALF_W - 1.1);
            const mesh = new THREE.Mesh(
                new THREE.OctahedronGeometry(0.65, 0),
                new THREE.MeshStandardMaterial({
                    color: 0xfacc15,
                    emissive: 0xca8a04,
                    emissiveIntensity: 0.4
                })
            );
            mesh.position.set(x, 0.95, -135);
            scene.add(mesh);
            cashPickups.push({ mesh, radius: 0.75 });
        }

        function spawnDriftSpark(x, z) {
            const mesh = new THREE.Mesh(
                new THREE.BoxGeometry(0.22, 0.22, 0.22),
                new THREE.MeshBasicMaterial({ color: boostTimer > 0 ? 0x38bdf8 : 0xfacc15 })
            );
            mesh.position.set(x + (Math.random() - 0.5) * 1.2, 0.2, z + 1.4);
            scene.add(mesh);
            driftSparks.push({
                mesh,
                vx: (Math.random() - 0.5) * 4,
                vy: 1.5 + Math.random() * 3,
                vz: 2 + Math.random() * 3,
                life: 0.35
            });
        }

        function triggerDriftReleaseBoost() {
            if (driftCharge >= 35) {
                const powerRatio = driftCharge / 100;
                boostTimer = (1.0 + (driftLv - 1) * 0.14) * (0.6 + powerRatio * 0.6);
                const driftCash = Math.round(getCashRewardBase() * (0.5 + powerRatio));
                cash += driftCash;
                bannerEl.textContent = `DRIFT NITRO! +$${driftCash}`;
                bannerEl.style.display = 'block';
                setTimeout(() => {
                    if (bannerEl) bannerEl.style.display = 'none';
                }, 850);
                syncUpgradeUI();
            }
            driftCharge = 0;
        }

        function resetRun() {
            clearEntities();
            engineLv = 1;
            driftLv = 1;
            bountyLv = 1;
            armorLv = 1;
            distanceM = 0;
            cash = 0;
            armor = getMaxArmor();
            driftCharge = 0;
            boostTimer = 0;
            invulnTimer = 0;
            carX = 0;
            lateralVel = 0;
            driftAngle = 0;
            steerNorm = 0;
            driftHeld = false;
            mouseDownDrift = false;
            spawnHazardAccum = 0;
            spawnCashAccum = 0;
            gameOver = false;
            gamePaused = false;
            bannerEl.style.display = 'none';
            carGroup.position.set(0, 0, 0);
            carGroup.rotation.set(0, 0, 0);
            updateHud();
            syncUpgradeUI();
        }

        function openMenu() {
            gamePaused = true;
            syncUpgradeUI();
            menuEl.classList.add('open');
            joystickEl.style.display = 'none';
        }

        function closeMenu() {
            const modeSel = document.getElementById('sf-control-mode');
            const speedSel = document.getElementById('sf-base-speed');
            if (modeSel) controlMode = modeSel.value;
            if (speedSel) baseHighwaySpeed = parseFloat(speedSel.value) || 32;
            menuEl.classList.remove('open');
            gamePaused = false;
            if (controlMode === 'joystick' && !gameOver) {
                joystickEl.style.display = 'block';
            }
        }

        // Menu & upgrade bindings
        document.getElementById('sf-menu-btn').addEventListener('click', () => {
            if (menuEl.classList.contains('open')) closeMenu();
            else openMenu();
        });
        document.getElementById('sf-upgrades-btn').addEventListener('click', openMenu);
        document.getElementById('sf-resume-btn').addEventListener('click', closeMenu);
        document.getElementById('sf-restart-btn').addEventListener('click', resetRun);
        document.getElementById('sf-exit-btn').addEventListener('click', exitToHub);

        document.getElementById('sf-buy-engine-btn').addEventListener('click', () => {
            const cost = getUpgradeCost(engineLv);
            if (cash >= cost) {
                cash -= cost;
                engineLv += 1;
                updateHud();
                syncUpgradeUI();
            }
        });

        document.getElementById('sf-buy-drift-btn').addEventListener('click', () => {
            const cost = getUpgradeCost(driftLv);
            if (cash >= cost) {
                cash -= cost;
                driftLv += 1;
                updateHud();
                syncUpgradeUI();
            }
        });

        document.getElementById('sf-buy-bounty-btn').addEventListener('click', () => {
            const cost = getUpgradeCost(bountyLv);
            if (cash >= cost) {
                cash -= cost;
                bountyLv += 1;
                updateHud();
                syncUpgradeUI();
            }
        });

        document.getElementById('sf-buy-armor-btn').addEventListener('click', () => {
            const cost = getUpgradeCost(armorLv);
            if (cash >= cost) {
                cash -= cost;
                armorLv += 1;
                armor = Math.min(getMaxArmor(), armor + 1);
                updateHud();
                syncUpgradeUI();
            }
        });

        // Input handlers
        mouseMoveListener = (e) => {
            if (controlMode === 'mouse' && !gamePaused && !gameOver) {
                const rect = renderer.domElement.getBoundingClientRect();
                const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
                steerNorm = Math.max(-1, Math.min(1, normX * 1.4));
            }
        };
        mouseDownListener = () => {
            if (controlMode === 'mouse' && !gamePaused && !gameOver) {
                mouseDownDrift = true;
            }
        };
        mouseUpListener = () => {
            mouseDownDrift = false;
        };

        renderer.domElement.addEventListener('mousemove', mouseMoveListener);
        renderer.domElement.addEventListener('mousedown', mouseDownListener);
        window.addEventListener('mouseup', mouseUpListener);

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
            if (!gamePaused && !gameOver) {
                if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') heldKeys.left = true;
                if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') heldKeys.right = true;
                if (e.key === 'Shift') heldKeys.drift = true;
            }
        };

        keyUpListener = (e) => {
            if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') heldKeys.left = false;
            if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') heldKeys.right = false;
            if (e.key === 'Shift') heldKeys.drift = false;
        };

        window.addEventListener('keydown', keyListener);
        window.addEventListener('keyup', keyUpListener);

        const JOYSTICK_RADIUS = 55;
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
                    joystickKnobEl.style.left = `${27 + dx}px`;
                    joystickKnobEl.style.top = `${27 + dy}px`;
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

        resizeListener = () => {
            const nextVp = calcViewportSize();
            camera.aspect = nextVp.w / nextVp.h;
            camera.updateProjectionMatrix();
            renderer.setSize(nextVp.w, nextVp.h);
        };
        window.addEventListener('resize', resizeListener);

        resetRun();

        let lastTime = performance.now();
        function animate(now) {
            rafId = requestAnimationFrame(animate);
            const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
            lastTime = now;

            if (!gamePaused && !gameOver) {
                if (boostTimer > 0) boostTimer = Math.max(0, boostTimer - dt);
                if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);

                if (controlMode === 'keyboard') {
                    steerNorm = (heldKeys.right ? 1 : 0) - (heldKeys.left ? 1 : 0);
                } else if (controlMode === 'joystick') {
                    steerNorm = joystickInput.x;
                }

                const wantDrift =
                    heldKeys.drift ||
                    mouseDownDrift ||
                    (controlMode === 'joystick' && Math.abs(joystickInput.y) > 0.45);

                const isDrifting = wantDrift && Math.abs(steerNorm) > 0.15;
                if (!wantDrift && driftCharge > 0) {
                    triggerDriftReleaseBoost();
                }

                const targetLatVel = steerNorm * (isDrifting ? 13.5 : 10.5);
                lateralVel += (targetLatVel - lateralVel) * Math.min(1, dt * (isDrifting ? 7 : 12));
                carX += lateralVel * dt;

                const maxCarX = ROAD_HALF_W - 1.05;
                if (carX < -maxCarX) {
                    carX = -maxCarX;
                    lateralVel = 0;
                } else if (carX > maxCarX) {
                    carX = maxCarX;
                    lateralVel = 0;
                }

                const targetYaw = isDrifting ? -steerNorm * 0.42 : -steerNorm * 0.14;
                driftAngle += (targetYaw - driftAngle) * Math.min(1, dt * 10);

                carGroup.position.x = carX;
                carGroup.rotation.y = driftAngle;
                carGroup.rotation.z = -steerNorm * 0.08;
                carGroup.visible = invulnTimer <= 0 || Math.floor(now / 90) % 2 === 0;

                if (isDrifting) {
                    driftCharge = Math.min(100, driftCharge + getDriftChargeRate() * dt);
                    spawnDriftSpark(carX, 0);
                } else if (driftCharge > 0) {
                    driftCharge = Math.max(0, driftCharge - 25 * dt);
                }

                const roadSpeed = getCruiseSpeed();
                distanceM += roadSpeed * dt * 0.65;

                // Scroll road stripes & pylons
                for (const st of laneStripes) {
                    st.position.z += roadSpeed * dt;
                    if (st.position.z > 12) st.position.z -= 154;
                }
                for (const py of pylons) {
                    py.position.z += roadSpeed * dt;
                    if (py.position.z > 12) py.position.z -= 154;
                }

                // Spawn hazards & cash orbs
                spawnHazardAccum += dt;
                const hazardInterval = Math.max(0.42, 1.15 - Math.min(0.6, distanceM * 0.0005));
                if (spawnHazardAccum >= hazardInterval) {
                    spawnHazardAccum = 0;
                    spawnHazard();
                }

                spawnCashAccum += dt;
                if (spawnCashAccum >= 0.55) {
                    spawnCashAccum = 0;
                    spawnCashOrb();
                }

                // Update hazards
                for (let i = hazards.length - 1; i >= 0; i--) {
                    const h = hazards[i];
                    h.mesh.position.z += (roadSpeed - h.relSpeed) * dt;

                    const dz = Math.abs(h.mesh.position.z - carGroup.position.z);
                    const dx = Math.abs(h.mesh.position.x - carX);
                    if (dz < h.halfD + 1.65 && dx < h.halfW + 0.85) {
                        if (boostTimer > 0) {
                            // Smashing through hazards during Nitro Drift Boost awards cash!
                            cash += Math.max(5, Math.round(getCashRewardBase() * 0.6));
                            scene.remove(h.mesh);
                            hazards.splice(i, 1);
                            syncUpgradeUI();
                            continue;
                        } else if (invulnTimer <= 0) {
                            armor -= 1;
                            invulnTimer = 1.25;
                            scene.remove(h.mesh);
                            hazards.splice(i, 1);
                            if (armor <= 0) {
                                armor = 0;
                                gameOver = true;
                                joystickEl.style.display = 'none';
                                bannerEl.textContent = `WRECKED!\nDist: ${Math.floor(distanceM)}m • Cash: $${cash}\nPress R to Restart`;
                                bannerEl.style.display = 'block';
                            }
                            syncUpgradeUI();
                            continue;
                        }
                    }

                    if (h.mesh.position.z > 18) {
                        scene.remove(h.mesh);
                        hazards.splice(i, 1);
                    }
                }

                // Update cash pickups with magnet pull
                const magR = getMagnetRadius();
                for (let i = cashPickups.length - 1; i >= 0; i--) {
                    const c = cashPickups[i];
                    c.mesh.position.z += roadSpeed * dt;
                    c.mesh.rotation.y += 3.5 * dt;

                    const dx = carX - c.mesh.position.x;
                    const dz = carGroup.position.z - c.mesh.position.z;
                    const dist = Math.hypot(dx, dz);
                    if (dist < magR && dist > 0.01) {
                        c.mesh.position.x += (dx / dist) * 14 * dt;
                        c.mesh.position.z += (dz / dist) * 14 * dt;
                    }

                    if (dist < c.radius + 1.5) {
                        const mult = boostTimer > 0 ? 2 : 1;
                        cash += getCashRewardBase() * mult;
                        scene.remove(c.mesh);
                        cashPickups.splice(i, 1);
                        syncUpgradeUI();
                        continue;
                    }

                    if (c.mesh.position.z > 18) {
                        scene.remove(c.mesh);
                        cashPickups.splice(i, 1);
                    }
                }

                // Update drift sparks
                for (let i = driftSparks.length - 1; i >= 0; i--) {
                    const sp = driftSparks[i];
                    sp.mesh.position.x += sp.vx * dt;
                    sp.mesh.position.y += sp.vy * dt;
                    sp.mesh.position.z += sp.vz * dt;
                    sp.life -= dt;
                    if (sp.life <= 0) {
                        scene.remove(sp.mesh);
                        driftSparks.splice(i, 1);
                    }
                }

                // Dynamic chase camera
                const camTargetX = carX * 0.55;
                const camTargetZ = boostTimer > 0 ? 10.2 : 11.5;
                camera.position.x += (camTargetX - camera.position.x) * Math.min(1, dt * 8);
                camera.position.z += (camTargetZ - camera.position.z) * Math.min(1, dt * 6);
                camera.lookAt(carX * 0.35, 1.2, -16);

                updateHud();
            }

            renderer.render(scene, camera);
        }

        rafId = requestAnimationFrame(animate);
    }

    window.startGame = startGame;
    window.initGame = startGame;
    window.stopGame = cleanup;
    window.cleanupGame = cleanup;
})();