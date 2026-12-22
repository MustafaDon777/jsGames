// games/zuma.js
// 3D Open Space Action-RPG Three.js module with enemy sight range & idle return-to-spawn,
// aligned 3D sword/gun attack visuals, boss-dropped swords and guns,
// curve-based incremental upgrades, and Game Menu integration.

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
        if (document.getElementById('zuma-3d-space-rpg-styles')) return;
        const style = document.createElement('style');
        style.id = 'zuma-3d-space-rpg-styles';
        style.textContent = `
            .zr-fullscreen-wrap {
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
            .zr-fullscreen-wrap canvas {
                border-radius: 14px;
                border: 2px solid rgba(110, 231, 183, 0.5);
                box-shadow: 0 0 45px rgba(0, 0, 0, 0.85), 0 0 24px rgba(56, 189, 248, 0.25);
                max-width: 98vw;
                max-height: 95vh;
            }
            .zr-hud {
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
            .zr-banner {
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                z-index: 34;
                text-align: center;
                color: #f8fafc;
                font-size: 26px;
                font-weight: 800;
                text-shadow: 0 4px 20px rgba(0, 0, 0, 0.92);
                pointer-events: none;
                display: none;
                white-space: pre-line;
            }
            .zr-top-bar {
                position: fixed;
                top: 14px;
                right: 16px;
                z-index: 35;
                display: flex;
                gap: 8px;
            }
            .zr-menu-btn {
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
            .zr-menu-btn:hover {
                background: rgba(16, 185, 129, 0.22);
                transform: translateY(-1px);
            }
            .zr-menu-modal {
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
            .zr-menu-modal.open {
                display: flex;
            }
            .zr-menu-card {
                width: 100%;
                max-width: 520px;
                max-height: 90vh;
                overflow-y: auto;
                background: rgba(15, 23, 42, 0.97);
                border: 2px solid rgba(110, 231, 183, 0.55);
                border-radius: 16px;
                padding: 22px;
                color: #f8fafc;
                box-shadow: 0 20px 50px rgba(0, 0, 0, 0.85);
            }
            .zr-menu-card h2 {
                margin: 0 0 14px 0;
                font-size: 20px;
                color: #6ee7b7;
                letter-spacing: 0.05em;
                text-align: center;
            }
            .zr-upgrades-box {
                background: rgba(2, 6, 23, 0.78);
                border: 1px solid rgba(110, 231, 183, 0.28);
                border-radius: 12px;
                padding: 12px;
                margin-bottom: 14px;
            }
            .zr-upgrades-title {
                display: flex;
                justify-content: space-between;
                align-items: center;
                font-size: 12px;
                text-transform: uppercase;
                letter-spacing: 0.06em;
                color: #a7f3d0;
                margin-bottom: 10px;
            }
            .zr-upg-row {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 8px;
                padding: 8px 0;
                border-top: 1px solid rgba(148, 163, 184, 0.14);
                font-size: 12px;
            }
            .zr-upg-row:first-of-type {
                border-top: none;
                padding-top: 0;
            }
            .zr-upg-meta strong {
                display: block;
                color: #f8fafc;
                font-size: 13px;
            }
            .zr-upg-meta span {
                color: #94a3b8;
                font-size: 11px;
            }
            .zr-upg-buy {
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
            .zr-upg-buy:disabled {
                background: #334155;
                color: #94a3b8;
                cursor: not-allowed;
            }
            .zr-field {
                margin-bottom: 12px;
                text-align: left;
            }
            .zr-field label {
                display: block;
                font-size: 11px;
                text-transform: uppercase;
                letter-spacing: 0.06em;
                color: #94a3b8;
                margin-bottom: 5px;
            }
            .zr-field select {
                width: 100%;
                padding: 9px 12px;
                border-radius: 8px;
                background: #0f172a;
                color: #f8fafc;
                border: 1px solid rgba(148, 163, 184, 0.35);
                font-size: 13px;
            }
            .zr-actions {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 10px;
                margin-top: 14px;
            }
            .zr-btn {
                padding: 10px 12px;
                border-radius: 9px;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                border: none;
            }
            .zr-btn-primary {
                background: #34d399;
                color: #052e16;
            }
            .zr-btn-secondary {
                background: #334155;
                color: #f1f5f9;
            }
            .zr-btn-exit {
                grid-column: 1 / -1;
                background: rgba(239, 68, 68, 0.18);
                color: #fca5a5;
                border: 1px solid rgba(248, 113, 113, 0.5);
            }
            .zr-joystick {
                position: fixed;
                width: 110px;
                height: 110px;
                display: none;
                pointer-events: none;
                z-index: 34;
            }
            .zr-joystick-base {
                width: 110px;
                height: 110px;
                background: rgba(148, 163, 184, 0.25);
                border: 1.5px solid rgba(110, 231, 183, 0.45);
                border-radius: 50%;
                position: relative;
            }
            .zr-joystick-knob {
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
        rootEl.className = 'zr-fullscreen-wrap';
        host.appendChild(rootEl);

        const hudEl = document.createElement('div');
        hudEl.className = 'zr-hud';
        hudEl.textContent = 'Sector 1 | HP: 6/6 | Crystals: 0 | Weapon: Sword';
        rootEl.appendChild(hudEl);

        const bannerEl = document.createElement('div');
        bannerEl.className = 'zr-banner';
        rootEl.appendChild(bannerEl);

        const topBar = document.createElement('div');
        topBar.className = 'zr-top-bar';
        topBar.innerHTML = `
            <button type="button" id="zr-weapon-btn" class="zr-menu-btn">Swap Weapon (Q)</button>
            <button type="button" id="zr-upgrades-btn" class="zr-menu-btn">Upgrades (U)</button>
            <button type="button" id="zr-menu-btn" class="zr-menu-btn">Game Menu (Esc)</button>
        `;
        rootEl.appendChild(topBar);

        menuEl = document.createElement('div');
        menuEl.className = 'zr-menu-modal';
        menuEl.innerHTML = `
            <div class="zr-menu-card">
                <h2>Open Space RPG Menu</h2>
                <div class="zr-upgrades-box">
                    <div class="zr-upgrades-title">
                        <span>Curve Incremental Upgrades</span>
                        <span id="zr-crystals-display">Crystals: 0</span>
                    </div>

                    <div class="zr-upg-row">
                        <div class="zr-upg-meta">
                            <strong id="zr-upg-might-label">Weapon Might (Lv.1)</strong>
                            <span id="zr-upg-might-desc">Curve-scaled sword & gun damage</span>
                        </div>
                        <button type="button" id="zr-buy-might-btn" class="zr-upg-buy">Buy</button>
                    </div>

                    <div class="zr-upg-row">
                        <div class="zr-upg-meta">
                            <strong id="zr-upg-haste-label">Combat Haste (Lv.1)</strong>
                            <span id="zr-upg-haste-desc">Faster sword swings, shots & speed</span>
                        </div>
                        <button type="button" id="zr-buy-haste-btn" class="zr-upg-buy">Buy</button>
                    </div>

                    <div class="zr-upg-row">
                        <div class="zr-upg-meta">
                            <strong id="zr-upg-hull-label">Aegis Hull (Lv.1)</strong>
                            <span id="zr-upg-hull-desc">Curve-scaled max HP & repair</span>
                        </div>
                        <button type="button" id="zr-buy-hull-btn" class="zr-upg-buy">Buy</button>
                    </div>

                    <div class="zr-upg-row">
                        <div class="zr-upg-meta">
                            <strong id="zr-upg-greed-label">Salvage Core (Lv.1)</strong>
                            <span id="zr-upg-greed-desc">Wider crystal magnet & loot curve</span>
                        </div>
                        <button type="button" id="zr-buy-greed-btn" class="zr-upg-buy">Buy</button>
                    </div>
                </div>

                <div class="zr-field">
                    <label for="zr-control-mode">Control Mode (Click / Space = Attack, Q = Swap Sword/Gun)</label>
                    <select id="zr-control-mode">
                        <option value="keyboard">Keyboard (WASD / Arrows + Space Attack)</option>
                        <option value="mouse">Mouse (Aim + Click Attack)</option>
                        <option value="joystick">Joystick (Touch)</option>
                    </select>
                </div>
                <div class="zr-field">
                    <label for="zr-threat-pace">Sector Threat Pace</label>
                    <select id="zr-threat-pace">
                        <option value="0.85">Recon</option>
                        <option value="1" selected>Frontier</option>
                        <option value="1.35">Void Lord</option>
                    </select>
                </div>
                <div class="zr-actions">
                    <button type="button" id="zr-resume-btn" class="zr-btn zr-btn-primary">Resume</button>
                    <button type="button" id="zr-restart-btn" class="zr-btn zr-btn-secondary">Restart Sector</button>
                    <button type="button" id="zr-exit-btn" class="zr-btn zr-btn-exit">Exit to Hub</button>
                </div>
            </div>
        `;
        rootEl.appendChild(menuEl);

        joystickEl = document.createElement('div');
        joystickEl.className = 'zr-joystick';
        joystickEl.innerHTML = `<div class="zr-joystick-base"><div class="zr-joystick-knob"></div></div>`;
        rootEl.appendChild(joystickEl);
        joystickKnobEl = joystickEl.querySelector('.zr-joystick-knob');

        const THREE = await ensureThree();

        function calcViewport() {
            const w = Math.max(440, Math.min(window.innerWidth - 32, 960));
            const h = Math.max(460, Math.min(window.innerHeight - 32, 820));
            return { w, h };
        }

        const vp = calcViewport();
        renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        renderer.setSize(vp.w, vp.h);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true;
        rootEl.appendChild(renderer.domElement);

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x060913);
        scene.fog = new THREE.FogExp2(0x060913, 0.0085);

        camera = new THREE.PerspectiveCamera(60, vp.w / vp.h, 0.1, 280);
        camera.position.set(0, 18, 22);
        camera.lookAt(0, 0, 0);

        const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, 1.0);
        scene.add(hemiLight);
        const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
        dirLight.position.set(16, 28, 16);
        dirLight.castShadow = true;
        scene.add(dirLight);

        // Open space starfield & grid plane
        const WORLD_BOUND = 48;
        const starPositions = [];
        for (let i = 0; i < 450; i++) {
            starPositions.push(
                (Math.random() - 0.5) * 180,
                -4 + Math.random() * 28,
                (Math.random() - 0.5) * 180
            );
        }
        const starGeo = new THREE.BufferGeometry();
        starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
        const starMat = new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.55 });
        const starPoints = new THREE.Points(starGeo, starMat);
        scene.add(starPoints);

        const spaceGrid = new THREE.GridHelper(WORLD_BOUND * 2, 24, 0x38bdf8, 0x1e293b);
        spaceGrid.position.y = -0.5;
        scene.add(spaceGrid);

        // 3D Hero Rig: forward direction is +Z when rotation.y = 0 (dirX = sin(yaw), dirZ = cos(yaw))
        const heroGroup = new THREE.Group();
        const heroBody = new THREE.Mesh(
            new THREE.OctahedronGeometry(1.15, 1),
            new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.25, metalness: 0.35 })
        );
        heroBody.position.y = 1.0;
        heroBody.castShadow = true;
        heroGroup.add(heroBody);

        // Forward nose marker so player orientation (+Z) is unmistakable
        const noseMarker = new THREE.Mesh(
            new THREE.ConeGeometry(0.45, 1.1, 8),
            new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xeab308, emissiveIntensity: 0.45 })
        );
        noseMarker.rotation.x = Math.PI / 2;
        noseMarker.position.set(0, 1.05, 1.35);
        heroGroup.add(noseMarker);

        // Sword blade extending forward along +Z on right side
        const swordMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.12, 2.5),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55 })
        );
        swordMesh.position.set(1.15, 1.0, 1.25);
        heroGroup.add(swordMesh);

        // Gun barrel extending forward along +Z on left side
        const gunMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.28, 1.6),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.45 })
        );
        gunMesh.position.set(-1.15, 1.0, 1.1);
        gunMesh.visible = false;
        heroGroup.add(gunMesh);

        // Slash arc centered in front of +Z
        const slashArcMesh = new THREE.Mesh(
            new THREE.RingGeometry(1.7, 3.2, 24, 1, -Math.PI * 0.35, Math.PI * 0.7),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
        );
        slashArcMesh.rotation.x = Math.PI / 2;
        slashArcMesh.rotation.z = Math.PI / 2;
        slashArcMesh.position.set(0, 0.95, 0.6);
        slashArcMesh.visible = false;
        heroGroup.add(slashArcMesh);

        scene.add(heroGroup);

        // Open-world space cover / asteroids
        let obstacles = [];
        let enemies = [];
        let bossEntity = null;
        let projectiles = [];
        let enemyProjectiles = [];
        let pickups = [];
        let sparks = [];

        function clearWorldEntities() {
            for (const o of obstacles) scene.remove(o.mesh);
            for (const e of enemies) scene.remove(e.mesh);
            if (bossEntity && bossEntity.mesh) scene.remove(bossEntity.mesh);
            for (const p of projectiles) scene.remove(p.mesh);
            for (const ep of enemyProjectiles) scene.remove(ep.mesh);
            for (const pk of pickups) scene.remove(pk.mesh);
            for (const sp of sparks) scene.remove(sp.mesh);
            obstacles = [];
            enemies = [];
            bossEntity = null;
            projectiles = [];
            enemyProjectiles = [];
            pickups = [];
            sparks = [];
        }

        // Game & RPG state
        let sector = 1;
        let crystals = 0;
        let score = 0;
        let hp = 6;
        let activeWeapon = 'sword';
        let swordTier = 1;
        let gunTier = 0;
        const weaponNames = {
            sword: ['Starter Blade', 'Void Edge', 'Solar Sabre', 'Starbreaker'],
            gun: ['Pulse Pistol', 'Plasma Repeater', 'Nova Cannon', 'Omega Railgun']
        };

        // Curve incremental upgrade levels
        let mightLv = 1;
        let hasteLv = 1;
        let hullLv = 1;
        let greedLv = 1;

        let heroX = 0;
        let heroZ = 6;
        let yawAngle = 0;
        let attackCd = 0;
        let slashVisTimer = 0;
        let invulnTimer = 0;
        let gameOver = false;
        let gamePaused = false;
        let controlMode = 'keyboard';
        let threatPace = 1.0;

        let keys = { up: false, down: false, left: false, right: false };
        let aimTarget = new THREE.Vector3(0, 1, 10);
        let joystickInput = { x: 0, y: 0 };
        let isDragging = false;
        let joystickCenter = { x: 0, y: 0 };
        let activeTouchId = null;

        // Curve formulas
        function getMaxHp() {
            return 6 + Math.floor(Math.pow(hullLv - 1, 0.85) * 3) * 2;
        }

        function getWeaponDamage() {
            const tierBonus = activeWeapon === 'sword' ? (swordTier - 1) * 2 : Math.max(0, gunTier - 1) * 2;
            const curveScale = 1 + Math.floor(Math.pow(mightLv - 1, 0.92) * 1.6);
            return curveScale + tierBonus;
        }

        function getAttackCooldownSec() {
            const baseCd = activeWeapon === 'sword' ? 0.34 : 0.22;
            return Math.max(0.08, baseCd * Math.pow(0.88, hasteLv - 1));
        }

        function getMoveSpeed() {
            return 11.5 + Math.min(8.5, Math.pow(hasteLv - 1, 0.72) * 0.9);
        }

        function getMagnetRadius() {
            return 4.5 + Math.pow(greedLv - 1, 0.8) * 2.2;
        }

        function getCrystalBonus() {
            return Math.floor(Math.pow(greedLv - 1, 0.85) * 2);
        }

        function getUpgradeCost(lv) {
            return Math.round(20 * Math.pow(1.38, lv - 1) + (lv - 1) * 8);
        }

        function updateWeaponVisuals() {
            swordMesh.visible = activeWeapon === 'sword';
            gunMesh.visible = activeWeapon === 'gun';
        }

        function syncUpgradeUI() {
            const disp = document.getElementById('zr-crystals-display');
            if (disp) disp.textContent = `Crystals: ${crystals}`;

            const mCost = getUpgradeCost(mightLv);
            const haCost = getUpgradeCost(hasteLv);
            const huCost = getUpgradeCost(hullLv);
            const gCost = getUpgradeCost(greedLv);

            const mLbl = document.getElementById('zr-upg-might-label');
            const mDesc = document.getElementById('zr-upg-might-desc');
            const mBtn = document.getElementById('zr-buy-might-btn');
            if (mLbl && mDesc && mBtn) {
                mLbl.textContent = `Weapon Might (Lv.${mightLv})`;
                mDesc.textContent = `Dmg: ${getWeaponDamage()} • Sword T${swordTier} / Gun T${gunTier}`;
                mBtn.textContent = `${mCost} C`;
                mBtn.disabled = crystals < mCost;
            }

            const haLbl = document.getElementById('zr-upg-haste-label');
            const haDesc = document.getElementById('zr-upg-haste-desc');
            const haBtn = document.getElementById('zr-buy-haste-btn');
            if (haLbl && haDesc && haBtn) {
                haLbl.textContent = `Combat Haste (Lv.${hasteLv})`;
                haDesc.textContent = `CD: ${getAttackCooldownSec().toFixed(2)}s • Spd: ${getMoveSpeed().toFixed(1)}`;
                haBtn.textContent = `${haCost} C`;
                haBtn.disabled = crystals < haCost;
            }

            const huLbl = document.getElementById('zr-upg-hull-label');
            const huDesc = document.getElementById('zr-upg-hull-desc');
            const huBtn = document.getElementById('zr-buy-hull-btn');
            if (huLbl && huDesc && huBtn) {
                huLbl.textContent = `Aegis Hull (Lv.${hullLv})`;
                huDesc.textContent = `HP: ${hp}/${getMaxHp()}`;
                huBtn.textContent = `${huCost} C`;
                huBtn.disabled = crystals < huCost;
            }

            const gLbl = document.getElementById('zr-upg-greed-label');
            const gDesc = document.getElementById('zr-upg-greed-desc');
            const gBtn = document.getElementById('zr-buy-greed-btn');
            if (gLbl && gDesc && gBtn) {
                gLbl.textContent = `Salvage Core (Lv.${greedLv})`;
                gDesc.textContent = `Magnet: ${getMagnetRadius().toFixed(1)}m • Bonus: +${getCrystalBonus()}C`;
                gBtn.textContent = `${gCost} C`;
                gBtn.disabled = crystals < gCost;
            }
        }

        function updateHud() {
            const wName =
                activeWeapon === 'sword'
                    ? weaponNames.sword[Math.min(weaponNames.sword.length - 1, swordTier - 1)]
                    : weaponNames.gun[Math.min(weaponNames.gun.length - 1, gunTier)];
            const bossTag = bossEntity
                ? `  |  BOSS HP: ${bossEntity.hp}/${bossEntity.maxHp} (${bossEntity.state.toUpperCase()})`
                : '  |  Boss Defeated';
            hudEl.textContent = `Sector ${sector}  |  HP: ${hp}/${getMaxHp()}  |  Crystals: ${crystals}  |  ${wName}${bossTag}`;
        }

        function showBanner(msg, durationMs = 1600) {
            bannerEl.textContent = msg;
            bannerEl.style.display = 'block';
            if (durationMs > 0) {
                setTimeout(() => {
                    if (bannerEl && !gameOver) bannerEl.style.display = 'none';
                }, durationMs);
            }
        }

        function spawnSparks(x, z, colHex, count = 8) {
            for (let i = 0; i < count; i++) {
                const m = new THREE.Mesh(
                    new THREE.BoxGeometry(0.28, 0.28, 0.28),
                    new THREE.MeshBasicMaterial({ color: colHex })
                );
                m.position.set(x, 1.0, z);
                scene.add(m);
                const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
                const spd = 3 + Math.random() * 6;
                sparks.push({
                    mesh: m,
                    vx: Math.cos(ang) * spd,
                    vy: 2 + Math.random() * 4,
                    vz: Math.sin(ang) * spd,
                    life: 0.35
                });
            }
        }

        function spawnPickup(x, z, kind) {
            const colHex =
                kind === 'boss_sword'
                    ? 0x38bdf8
                    : kind === 'boss_gun'
                    ? 0xfacc15
                    : kind === 'heal'
                    ? 0xf43f5e
                    : 0x34d399;
            const geo = kind.startsWith('boss_') ? new THREE.OctahedronGeometry(1.05, 0) : new THREE.OctahedronGeometry(0.6, 0);
            const m = new THREE.Mesh(
                geo,
                new THREE.MeshStandardMaterial({ color: colHex, emissive: colHex, emissiveIntensity: 0.4 })
            );
            m.position.set(x, 1.1, z);
            scene.add(m);
            pickups.push({ mesh: m, kind, radius: kind.startsWith('boss_') ? 1.2 : 0.8 });
        }

        function populateSector(secNum) {
            clearWorldEntities();
            const curveMult = 1 + Math.pow(secNum - 1, 0.82) * 0.65;

            // Floating space rocks/cover
            for (let i = 0; i < 10; i++) {
                const ang = (Math.PI * 2 * i) / 10;
                const dist = 16 + (i % 3) * 8;
                const ox = Math.cos(ang) * dist;
                const oz = Math.sin(ang) * dist;
                const rock = new THREE.Mesh(
                    new THREE.DodecahedronGeometry(1.9, 0),
                    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 })
                );
                rock.position.set(ox, 1.4, oz);
                rock.castShadow = true;
                scene.add(rock);
                obstacles.push({ mesh: rock, radius: 2.1 });
            }

            // Roaming space enemies with spawn home & sight limit
            const mobCount = 5 + Math.min(8, secNum * 2);
            for (let i = 0; i < mobCount; i++) {
                const ang = Math.random() * Math.PI * 2;
                const rad = 14 + Math.random() * 24;
                const hx = Math.cos(ang) * rad;
                const hz = Math.sin(ang) * rad;
                const maxHp = Math.max(2, Math.round(3 * curveMult));
                const m = new THREE.Mesh(
                    new THREE.BoxGeometry(1.5, 1.5, 1.5),
                    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 })
                );
                m.position.set(hx, 1.0, hz);
                m.castShadow = true;
                scene.add(m);
                enemies.push({
                    mesh: m,
                    homeX: hx,
                    homeZ: hz,
                    sightRange: 17.5,
                    state: 'idle',
                    hp: maxHp,
                    maxHp,
                    radius: 1.15,
                    fireCd: 1.4 + Math.random() * 1.4
                });
            }

            // Sector Boss with spawn home & sight limit
            const bossHomeX = 0;
            const bossHomeZ = -24;
            const bossHp = Math.max(18, Math.round(24 * curveMult));
            const bossMesh = new THREE.Mesh(
                new THREE.IcosahedronGeometry(2.8, 1),
                new THREE.MeshStandardMaterial({
                    color: 0xa855f7,
                    emissive: 0x581c87,
                    emissiveIntensity: 0.45,
                    roughness: 0.3
                })
            );
            bossMesh.position.set(bossHomeX, 2.2, bossHomeZ);
            bossMesh.castShadow = true;
            scene.add(bossMesh);
            bossEntity = {
                mesh: bossMesh,
                homeX: bossHomeX,
                homeZ: bossHomeZ,
                sightRange: 24,
                state: 'idle',
                hp: bossHp,
                maxHp: bossHp,
                radius: 2.9,
                fireCd: 1.2,
                dropKind: secNum % 2 === 1 ? 'boss_sword' : 'boss_gun'
            };
        }

        function triggerAttack() {
            if (attackCd > 0 || gamePaused || gameOver) return;
            attackCd = getAttackCooldownSec();
            const dmg = getWeaponDamage();
            // Forward vector matches heroGroup.rotation.y where +Z is forward
            const dirX = Math.sin(yawAngle);
            const dirZ = Math.cos(yawAngle);

            if (activeWeapon === 'sword') {
                slashVisTimer = 0.16;
                slashArcMesh.visible = true;
                swordMesh.rotation.x = 0.65;

                const slashRange = 5.4;
                const hitCenterX = heroX + dirX * 2.6;
                const hitCenterZ = heroZ + dirZ * 2.6;

                for (let i = enemies.length - 1; i >= 0; i--) {
                    const e = enemies[i];
                    const ex = e.mesh.position.x;
                    const ez = e.mesh.position.z;
                    const toEnemyX = ex - heroX;
                    const toEnemyZ = ez - heroZ;
                    const distToEnemy = Math.hypot(toEnemyX, toEnemyZ) || 0.001;
                    const dotForward = (toEnemyX * dirX + toEnemyZ * dirZ) / distToEnemy;

                    if (
                        (Math.hypot(ex - hitCenterX, ez - hitCenterZ) < e.radius + slashRange * 0.65 ||
                            (distToEnemy < e.radius + 3.4 && dotForward > 0.15))
                    ) {
                        e.hp -= dmg;
                        e.mesh.position.x += dirX * 1.5;
                        e.mesh.position.z += dirZ * 1.5;
                        spawnSparks(ex, ez, 0x38bdf8, 6);
                        if (e.hp <= 0) {
                            crystals += 4 + getCrystalBonus();
                            score += 30 * sector;
                            spawnPickup(ex, ez, Math.random() < 0.2 ? 'heal' : 'crystal');
                            scene.remove(e.mesh);
                            enemies.splice(i, 1);
                        }
                    }
                }

                if (bossEntity) {
                    const bx = bossEntity.mesh.position.x;
                    const bz = bossEntity.mesh.position.z;
                    const toBossX = bx - heroX;
                    const toBossZ = bz - heroZ;
                    const distToBoss = Math.hypot(toBossX, toBossZ) || 0.001;
                    const dotBoss = (toBossX * dirX + toBossZ * dirZ) / distToBoss;

                    if (
                        Math.hypot(bx - hitCenterX, bz - hitCenterZ) < bossEntity.radius + slashRange * 0.7 ||
                        (distToBoss < bossEntity.radius + 3.6 && dotBoss > 0.1)
                    ) {
                        bossEntity.hp -= dmg;
                        spawnSparks(bx, bz, 0x38bdf8, 8);
                        if (bossEntity.hp <= 0) {
                            handleBossDefeated();
                        }
                    }
                }
            } else {
                const pellets = gunTier >= 2 ? 3 : 1;
                const spread = 0.14;
                for (let p = 0; p < pellets; p++) {
                    const offsetAng = pellets > 1 ? (p - 1) * spread : 0;
                    const ang = yawAngle + offsetAng;
                    const bMesh = new THREE.Mesh(
                        new THREE.SphereGeometry(0.35, 8, 8),
                        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
                    );
                    bMesh.position.set(heroX + Math.sin(ang) * 1.7, 1.0, heroZ + Math.cos(ang) * 1.7);
                    scene.add(bMesh);
                    projectiles.push({
                        mesh: bMesh,
                        vx: Math.sin(ang) * 34,
                        vz: Math.cos(ang) * 34,
                        dmg,
                        life: 1.35
                    });
                }
            }
            updateHud();
            syncUpgradeUI();
        }

        function handleBossDefeated() {
            if (!bossEntity) return;
            const bx = bossEntity.mesh.position.x;
            const bz = bossEntity.mesh.position.z;
            const dropKind = bossEntity.dropKind;
            scene.remove(bossEntity.mesh);
            bossEntity = null;

            crystals += 25 + sector * 8;
            score += 200 * sector;
            spawnSparks(bx, bz, 0xa855f7, 18);
            spawnPickup(bx, bz, dropKind);
            spawnPickup(bx + 1.8, bz, 'crystal');
            spawnPickup(bx - 1.8, bz, 'heal');
            showBanner(
                dropKind === 'boss_sword'
                    ? 'BOSS DEFEATED! NEW SWORD CORE DROPPED!'
                    : 'BOSS DEFEATED! NEW GUN CORE DROPPED!',
                2200
            );
            updateHud();
            syncUpgradeUI();
        }

        function damageHero(amount) {
            if (invulnTimer > 0 || gameOver) return;
            hp = Math.max(0, hp - amount);
            invulnTimer = 1.1;
            spawnSparks(heroX, heroZ, 0xf43f5e, 10);
            updateHud();
            syncUpgradeUI();

            if (hp <= 0) {
                gameOver = true;
                joystickEl.style.display = 'none';
                showBanner(`SHIP HULL DESTROYED\nSector ${sector} • Crystals: ${crystals}\nPress R to Restart`, 0);
            }
        }

        function resetSector(nextSector, keepUpgrades) {
            sector = nextSector;
            if (!keepUpgrades) {
                crystals = 0;
                score = 0;
                mightLv = 1;
                hasteLv = 1;
                hullLv = 1;
                greedLv = 1;
                swordTier = 1;
                gunTier = 0;
                activeWeapon = 'sword';
            }
            hp = getMaxHp();
            heroX = 0;
            heroZ = 6;
            yawAngle = 0;
            attackCd = 0;
            invulnTimer = 0;
            gameOver = false;
            gamePaused = false;
            bannerEl.style.display = 'none';
            heroGroup.position.set(heroX, 0, heroZ);
            heroGroup.rotation.y = yawAngle;
            updateWeaponVisuals();
            populateSector(sector);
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
            const modeSel = document.getElementById('zr-control-mode');
            const paceSel = document.getElementById('zr-threat-pace');
            if (modeSel) controlMode = modeSel.value;
            if (paceSel) threatPace = parseFloat(paceSel.value) || 1.0;
            menuEl.classList.remove('open');
            gamePaused = false;
            if (controlMode === 'joystick' && !gameOver) {
                joystickEl.style.display = 'block';
            }
        }

        function swapWeapon() {
            activeWeapon = activeWeapon === 'sword' ? 'gun' : 'sword';
            updateWeaponVisuals();
            updateHud();
        }

        // UI & upgrade bindings
        document.getElementById('zr-weapon-btn').addEventListener('click', swapWeapon);
        document.getElementById('zr-menu-btn').addEventListener('click', () => {
            if (menuEl.classList.contains('open')) closeMenu();
            else openMenu();
        });
        document.getElementById('zr-upgrades-btn').addEventListener('click', openMenu);
        document.getElementById('zr-resume-btn').addEventListener('click', closeMenu);
        document.getElementById('zr-restart-btn').addEventListener('click', () => {
            menuEl.classList.remove('open');
            resetSector(1, false);
        });
        document.getElementById('zr-exit-btn').addEventListener('click', exitToHub);

        document.getElementById('zr-buy-might-btn').addEventListener('click', () => {
            const cost = getUpgradeCost(mightLv);
            if (crystals >= cost) {
                crystals -= cost;
                mightLv += 1;
                updateHud();
                syncUpgradeUI();
            }
        });

        document.getElementById('zr-buy-haste-btn').addEventListener('click', () => {
            const cost = getUpgradeCost(hasteLv);
            if (crystals >= cost) {
                crystals -= cost;
                hasteLv += 1;
                updateHud();
                syncUpgradeUI();
            }
        });

        document.getElementById('zr-buy-hull-btn').addEventListener('click', () => {
            const cost = getUpgradeCost(hullLv);
            if (crystals >= cost) {
                crystals -= cost;
                hullLv += 1;
                hp = Math.min(getMaxHp(), hp + 2);
                updateHud();
                syncUpgradeUI();
            }
        });

        document.getElementById('zr-buy-greed-btn').addEventListener('click', () => {
            const cost = getUpgradeCost(greedLv);
            if (crystals >= cost) {
                crystals -= cost;
                greedLv += 1;
                updateHud();
                syncUpgradeUI();
            }
        });

        // Input handlers
        const raycaster = new THREE.Raycaster();
        const pointerNdc = new THREE.Vector2();
        const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.0);

        mouseMoveListener = (e) => {
            if (controlMode === 'mouse' && !gamePaused && !gameOver) {
                const rect = renderer.domElement.getBoundingClientRect();
                pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
                pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
                raycaster.setFromCamera(pointerNdc, camera);
                raycaster.ray.intersectPlane(groundPlane, aimTarget);
            }
        };

        mouseDownListener = (e) => {
            if (e.button === 0 && !gamePaused && !gameOver) {
                triggerAttack();
            }
        };

        renderer.domElement.addEventListener('mousemove', mouseMoveListener);
        renderer.domElement.addEventListener('mousedown', mouseDownListener);

        keyListener = (e) => {
            if (e.key === 'Escape' || e.key === 'u' || e.key === 'U') {
                e.preventDefault();
                if (menuEl.classList.contains('open')) closeMenu();
                else openMenu();
                return;
            }
            if (e.key === 'r' || e.key === 'R') {
                resetSector(1, false);
                return;
            }
            if (e.key === 'q' || e.key === 'Q' || e.key === '1' || e.key === '2') {
                swapWeapon();
                return;
            }
            if (!gamePaused && !gameOver) {
                if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
                    e.preventDefault();
                }
                if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = true;
                if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = true;
                if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
                if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
                if (e.key === ' ') triggerAttack();
            }
        };

        keyUpListener = (e) => {
            if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = false;
            if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = false;
            if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
            if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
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
            const nextVp = calcViewport();
            camera.aspect = nextVp.w / nextVp.h;
            camera.updateProjectionMatrix();
            renderer.setSize(nextVp.w, nextVp.h);
        };
        window.addEventListener('resize', resizeListener);

        resetSector(1, false);

        let lastTime = performance.now();
        function animate(now) {
            rafId = requestAnimationFrame(animate);
            const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
            lastTime = now;

            if (!gamePaused && !gameOver) {
                if (attackCd > 0) attackCd = Math.max(0, attackCd - dt);
                if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
                if (slashVisTimer > 0) {
                    slashVisTimer = Math.max(0, slashVisTimer - dt);
                    if (slashVisTimer === 0) {
                        slashArcMesh.visible = false;
                        swordMesh.rotation.x = 0;
                    }
                }

                const spd = getMoveSpeed();
                let mvX = 0;
                let mvZ = 0;

                if (controlMode === 'joystick') {
                    mvX = joystickInput.x;
                    mvZ = joystickInput.y;
                } else {
                    mvX = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
                    mvZ = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
                }

                const len = Math.hypot(mvX, mvZ);
                if (len > 0) {
                    mvX /= len;
                    mvZ /= len;
                    heroX += mvX * spd * dt;
                    heroZ += mvZ * spd * dt;
                }

                heroX = Math.max(-WORLD_BOUND + 2, Math.min(WORLD_BOUND - 2, heroX));
                heroZ = Math.max(-WORLD_BOUND + 2, Math.min(WORLD_BOUND - 2, heroZ));

                for (const o of obstacles) {
                    const dx = heroX - o.mesh.position.x;
                    const dz = heroZ - o.mesh.position.z;
                    const d = Math.hypot(dx, dz) || 0.001;
                    const minD = o.radius + 1.15;
                    if (d < minD) {
                        heroX += (dx / d) * (minD - d);
                        heroZ += (dz / d) * (minD - d);
                    }
                }

                // Aim direction matches +Z forward when yawAngle = 0 (atan2(dirX, dirZ))
                if (controlMode === 'mouse') {
                    const adx = aimTarget.x - heroX;
                    const adz = aimTarget.z - heroZ;
                    if (Math.hypot(adx, adz) > 0.25) {
                        yawAngle = Math.atan2(adx, adz);
                    }
                } else if (len > 0) {
                    yawAngle = Math.atan2(mvX, mvZ);
                }

                heroGroup.position.set(heroX, 0, heroZ);
                heroGroup.rotation.y = yawAngle;
                heroGroup.visible = invulnTimer <= 0 || Math.floor(now / 85) % 2 === 0;

                // Update gun projectiles
                for (let i = projectiles.length - 1; i >= 0; i--) {
                    const p = projectiles[i];
                    p.mesh.position.x += p.vx * dt;
                    p.mesh.position.z += p.vz * dt;
                    p.life -= dt;
                    let hit = false;

                    for (let j = enemies.length - 1; j >= 0; j--) {
                        const e = enemies[j];
                        if (Math.hypot(p.mesh.position.x - e.mesh.position.x, p.mesh.position.z - e.mesh.position.z) < e.radius + 0.5) {
                            e.hp -= p.dmg;
                            hit = true;
                            spawnSparks(e.mesh.position.x, e.mesh.position.z, 0xfacc15, 5);
                            if (e.hp <= 0) {
                                crystals += 4 + getCrystalBonus();
                                score += 30 * sector;
                                spawnPickup(e.mesh.position.x, e.mesh.position.z, Math.random() < 0.2 ? 'heal' : 'crystal');
                                scene.remove(e.mesh);
                                enemies.splice(j, 1);
                            }
                            break;
                        }
                    }

                    if (!hit && bossEntity) {
                        if (
                            Math.hypot(p.mesh.position.x - bossEntity.mesh.position.x, p.mesh.position.z - bossEntity.mesh.position.z) <
                            bossEntity.radius + 0.5
                        ) {
                            bossEntity.hp -= p.dmg;
                            hit = true;
                            spawnSparks(bossEntity.mesh.position.x, bossEntity.mesh.position.z, 0xfacc15, 7);
                            if (bossEntity.hp <= 0) {
                                handleBossDefeated();
                            }
                        }
                    }

                    if (hit || p.life <= 0) {
                        scene.remove(p.mesh);
                        projectiles.splice(i, 1);
                    }
                }

                // Update roaming enemies with sight limit & return-to-spawn idle behavior
                for (let i = enemies.length - 1; i >= 0; i--) {
                    const e = enemies[i];
                    const ex = e.mesh.position.x;
                    const ez = e.mesh.position.z;
                    const toHeroX = heroX - ex;
                    const toHeroZ = heroZ - ez;
                    const distToHero = Math.hypot(toHeroX, toHeroZ) || 0.001;

                    if (distToHero <= e.sightRange) {
                        e.state = 'chase';
                        const eSpd = 4.6 * threatPace;
                        e.mesh.position.x += (toHeroX / distToHero) * eSpd * dt;
                        e.mesh.position.z += (toHeroZ / distToHero) * eSpd * dt;

                        if (distToHero < e.radius + 1.1) {
                            damageHero(1);
                        }

                        e.fireCd -= dt;
                        if (e.fireCd <= 0) {
                            e.fireCd = (1.8 + Math.random() * 1.2) / threatPace;
                            const epMesh = new THREE.Mesh(
                                new THREE.SphereGeometry(0.32, 8, 8),
                                new THREE.MeshBasicMaterial({ color: 0xf43f5e })
                            );
                            epMesh.position.set(ex, 1.0, ez);
                            scene.add(epMesh);
                            enemyProjectiles.push({
                                mesh: epMesh,
                                vx: (toHeroX / distToHero) * 12 * threatPace,
                                vz: (toHeroZ / distToHero) * 12 * threatPace,
                                life: 2.2
                            });
                        }
                    } else {
                        e.state = 'idle';
                        const toHomeX = e.homeX - ex;
                        const toHomeZ = e.homeZ - ez;
                        const distToHome = Math.hypot(toHomeX, toHomeZ);
                        if (distToHome > 0.35) {
                            const homeSpd = 3.2 * threatPace;
                            const step = Math.min(distToHome, homeSpd * dt);
                            e.mesh.position.x += (toHomeX / distToHome) * step;
                            e.mesh.position.z += (toHomeZ / distToHome) * step;
                        }
                    }
                    e.mesh.rotation.y += 2.2 * dt;
                }

                // Update boss with sight limit & return-to-spawn idle behavior
                if (bossEntity) {
                    const bx = bossEntity.mesh.position.x;
                    const bz = bossEntity.mesh.position.z;
                    const toHeroX = heroX - bx;
                    const toHeroZ = heroZ - bz;
                    const distToHero = Math.hypot(toHeroX, toHeroZ) || 0.001;

                    if (distToHero <= bossEntity.sightRange) {
                        bossEntity.state = 'chase';
                        const bSpd = 3.8 * threatPace;
                        bossEntity.mesh.position.x += (toHeroX / distToHero) * bSpd * dt;
                        bossEntity.mesh.position.z += (toHeroZ / distToHero) * bSpd * dt;

                        if (distToHero < bossEntity.radius + 1.15) {
                            damageHero(2);
                        }

                        bossEntity.fireCd -= dt;
                        if (bossEntity.fireCd <= 0) {
                            bossEntity.fireCd = 1.15 / threatPace;
                            const baseAng = Math.atan2(toHeroX, toHeroZ);
                            for (const spread of [-0.24, 0, 0.24]) {
                                const ang = baseAng + spread;
                                const epMesh = new THREE.Mesh(
                                    new THREE.SphereGeometry(0.45, 8, 8),
                                    new THREE.MeshBasicMaterial({ color: 0xc084fc })
                                );
                                epMesh.position.set(bx, 1.4, bz);
                                scene.add(epMesh);
                                enemyProjectiles.push({
                                    mesh: epMesh,
                                    vx: Math.sin(ang) * 14 * threatPace,
                                    vz: Math.cos(ang) * 14 * threatPace,
                                    life: 2.5
                                });
                            }
                        }
                    } else {
                        bossEntity.state = 'idle';
                        const toHomeX = bossEntity.homeX - bx;
                        const toHomeZ = bossEntity.homeZ - bz;
                        const distToHome = Math.hypot(toHomeX, toHomeZ);
                        if (distToHome > 0.4) {
                            const homeSpd = 2.8 * threatPace;
                            const step = Math.min(distToHome, homeSpd * dt);
                            bossEntity.mesh.position.x += (toHomeX / distToHome) * step;
                            bossEntity.mesh.position.z += (toHomeZ / distToHome) * step;
                        }
                    }
                    bossEntity.mesh.rotation.y += 1.5 * dt;
                }

                // Update enemy projectiles
                for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
                    const ep = enemyProjectiles[i];
                    ep.mesh.position.x += ep.vx * dt;
                    ep.mesh.position.z += ep.vz * dt;
                    ep.life -= dt;
                    if (Math.hypot(ep.mesh.position.x - heroX, ep.mesh.position.z - heroZ) < 1.35) {
                        damageHero(1);
                        scene.remove(ep.mesh);
                        enemyProjectiles.splice(i, 1);
                        continue;
                    }
                    if (ep.life <= 0) {
                        scene.remove(ep.mesh);
                        enemyProjectiles.splice(i, 1);
                    }
                }

                // Update pickups with magnet pull
                const magR = getMagnetRadius();
                for (let i = pickups.length - 1; i >= 0; i--) {
                    const pk = pickups[i];
                    pk.mesh.rotation.y += 3.0 * dt;
                    const dx = heroX - pk.mesh.position.x;
                    const dz = heroZ - pk.mesh.position.z;
                    const dist = Math.hypot(dx, dz) || 0.001;

                    if (dist < magR) {
                        pk.mesh.position.x += (dx / dist) * 16 * dt;
                        pk.mesh.position.z += (dz / dist) * 16 * dt;
                    }

                    if (dist < pk.radius + 1.3) {
                        if (pk.kind === 'boss_sword') {
                            swordTier += 1;
                            activeWeapon = 'sword';
                            updateWeaponVisuals();
                            showBanner(
                                `EQUIPPED ${weaponNames.sword[Math.min(weaponNames.sword.length - 1, swordTier - 1)].toUpperCase()}!`,
                                1800
                            );
                        } else if (pk.kind === 'boss_gun') {
                            gunTier += 1;
                            activeWeapon = 'gun';
                            updateWeaponVisuals();
                            showBanner(`EQUIPPED ${weaponNames.gun[Math.min(weaponNames.gun.length - 1, gunTier)].toUpperCase()}!`, 1800);
                        } else if (pk.kind === 'heal') {
                            hp = Math.min(getMaxHp(), hp + 2);
                        } else {
                            crystals += 5 + getCrystalBonus();
                            score += 20 * sector;
                        }
                        scene.remove(pk.mesh);
                        pickups.splice(i, 1);
                        updateHud();
                        syncUpgradeUI();
                    }
                }

                // Update sparks
                for (let i = sparks.length - 1; i >= 0; i--) {
                    const sp = sparks[i];
                    sp.mesh.position.x += sp.vx * dt;
                    sp.mesh.position.y += sp.vy * dt;
                    sp.mesh.position.z += sp.vz * dt;
                    sp.life -= dt;
                    if (sp.life <= 0) {
                        scene.remove(sp.mesh);
                        sparks.splice(i, 1);
                    }
                }

                // Advance to next open space sector once boss is defeated and most mobs cleared
                if (!bossEntity && enemies.length <= 1) {
                    crystals += 15 + sector * 5;
                    resetSector(sector + 1, true);
                    showBanner(`WARPING TO SECTOR ${sector}!`, 1600);
                    return;
                }

                // Smooth 3D camera follow
                camera.position.x += (heroX * 0.85 - camera.position.x) * Math.min(1, dt * 6);
                camera.position.z += (heroZ + 17 - camera.position.z) * Math.min(1, dt * 6);
                camera.lookAt(heroX * 0.85, 0.8, heroZ - 3);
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