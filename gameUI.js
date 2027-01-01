export const difficulties = { easy: 1, normal: 2, hard: 3 };
export const playerHealthHits = { easy: 12, normal: 10, hard: 8 };
export const preparationSeconds = 8;
export const firstSpawnInterval = 2;

export function formatTime(seconds){
    const whole = Math.max(0, Math.floor(seconds));
    return String(Math.floor(whole / 60)).padStart(2, "0") + ":" +
        String(whole % 60).padStart(2, "0");
}

// Only game rules; no Three.js objects or neural network dependencies.
export class SurvivalRun {
    constructor(difficulty){
        this.difficulty = difficulty;
        this.enemyCount = difficulties[difficulty];
        this.playerHealthHits = playerHealthHits[difficulty];
        this.preparationStarted = false;
        this.preparationRemaining = preparationSeconds;
        this.timeSurvived = 0;
        this.kills = 0;
        this.spawned = 0;
        this.nextSpawn = 0;
    }
    update(dt, moved, spawn){
        if (!this.preparationStarted && moved) this.preparationStarted = true;
        if (!this.preparationStarted) return;

        if (this.preparationRemaining > 0){
            const before = this.preparationRemaining;
            this.preparationRemaining = Math.max(0, before - dt);
            if (this.preparationRemaining > 0) return;
            dt = Math.max(0, dt - before);
            spawn(this.spawned++);
            this.nextSpawn = firstSpawnInterval;
        }

        this.timeSurvived += dt;
        if (this.spawned < this.enemyCount){
            this.nextSpawn -= dt;
            while (this.nextSpawn <= 0 && this.spawned < this.enemyCount){
                spawn(this.spawned++);
                this.nextSpawn += firstSpawnInterval;
            }
        }
    }
}

export class TankArenaUI {
    constructor(game){
        this.game = game;
        this.difficulty = "normal";
        this.obj = document.createElement("div");
        this.obj.id = "tankarena-ui";
        this.obj.innerHTML = `
            <style>
                #tankarena-ui { position:absolute; inset:0; font-family:Arial,sans-serif; color:#f6f2e8; pointer-events:none; font-variant-numeric:tabular-nums; }
                #tankarena-ui [hidden] { display:none !important; }
                #tankarena-ui button { cursor:pointer; font:inherit; color:inherit; }
                #tankarena-ui button:focus-visible { outline:2px solid #f4e9b8; outline-offset:3px; }
                #tankarena-ui .screen { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; background:linear-gradient(180deg,rgba(18,26,20,.30),rgba(18,26,20,.18) 48%,rgba(18,26,20,.46)); }
                #tankarena-ui .menu { display:flex; flex-direction:column; align-items:center; width:min(86vw,460px); padding:15px; gap:12px; pointer-events:auto; }
                #tankarena-ui .logo { width:min(100%,420px); max-height:37vh; object-fit:contain; filter:drop-shadow(0 3px 10px #20251a55); }
                #tankarena-ui .buttons { width:min(100%,280px); display:grid; gap:10px; }
                #tankarena-ui .difficulty { display:grid; grid-template-columns:repeat(3,1fr); border:1px solid #a2a79a; border-radius:4px; overflow:hidden; background:#1b221bd9; }
                #tankarena-ui .difficulty button { font-size:14px; padding:10px; border:0; background:transparent; }
                #tankarena-ui .difficulty button[aria-pressed="true"] { background:#65725b; font-weight:bold; }
                #tankarena-ui .difficulty button:hover { background:#505d48; }
                #tankarena-ui .primary { border:1px solid #35532b; background:#4b8135; border-radius:4px; min-height:52px; font-weight:bold; font-size:23px; text-shadow:0 1px 2px #26391e; }
                #tankarena-ui .primary:hover:not(:disabled) { background:#5a9242; }
                #tankarena-ui .secondary { background:#1e251de0; border:1px solid #a0aa98; border-radius:4px; padding:11px; font-size:14px; }
                #tankarena-ui .secondary:hover:not(:disabled) { background:#3c4836; }
                #tankarena-ui button:disabled { cursor:default; opacity:.65; background:#535953; border-color:#777; }
                #tankarena-ui .loading { width:100%; height:5px; background:#252b23aa; border-radius:2px; overflow:hidden; }
                #tankarena-ui .loading div { background:#a1bd78; height:100%; width:0%; transition:width .15s; }
                #tankarena-ui .message { text-align:center; font-size:12px; text-shadow:0 1px 3px #111; }
                #tankarena-ui .footer { position:absolute; bottom:24px; left:26px; right:26px; display:flex; align-items:end; justify-content:space-between; font-size:12px; text-shadow:0 1px 4px #111; }
                #tankarena-ui .powered { margin-left:auto; text-align:right; line-height:1.15; }
                #tankarena-ui .powered span { display:block; font-size:11px; text-transform:uppercase; letter-spacing:.1em; }
                #tankarena-ui .powered img { display:block; width:94px; height:94px; object-fit:contain; mix-blend-mode:screen; }
                #tankarena-ui .powered strong { display:block; font-size:30px; letter-spacing:.04em; }
                #tankarena-ui .result { text-align:center; display:grid; gap:14px; width:min(100%,300px); }
                #tankarena-ui .result h1 { font-size:clamp(25px,5vw,45px); margin:0; color:#ffb4a7; text-shadow:0 2px 6px #141914; }
                #tankarena-ui .stats { display:flex; justify-content:space-between; gap:15px; background:#1b241bba; padding:12px 16px; border-radius:4px; }
                #tankarena-ui .stat { display:grid; gap:4px; font-size:12px; }
                #tankarena-ui .stat b { font-size:26px; }
                #tankarena-ui .hud { position:absolute; inset:20px; display:flex; flex-direction:column; justify-content:space-between; text-shadow:0 1px 4px #111; }
                #tankarena-ui .hud-top, #tankarena-ui .hud-bottom { display:flex; justify-content:space-between; align-items:end; gap:16px; }
                #tankarena-ui .hud b { font-size:24px; }
                #tankarena-ui .health { width:min(220px,45vw); }
                #tankarena-ui .health-bar { height:8px;background:#2229;margin-top:5px; }
                #tankarena-ui .health-bar div { height:100%;background:#a8c971; }
                #tankarena-ui .prep { position:absolute; top:22%; left:50%; transform:translateX(-50%); text-align:center; background:#1b241bba; border-radius:4px; padding:10px 18px; }
                #tankarena-ui .pause { position:absolute; inset:0; display:grid; place-content:center; justify-items:stretch; gap:10px; background:#1119; pointer-events:auto; text-align:center; }
                #tankarena-ui .pause button { min-width:230px; }
                @media(max-height:540px) { #tankarena-ui .logo { max-height:28vh; } #tankarena-ui .menu { gap:5px; } #tankarena-ui .buttons { gap:5px; } #tankarena-ui .primary { min-height:38px; } #tankarena-ui .footer { bottom:8px; } }
            </style>
            <div class="screen" data-field="screen">
                <div class="menu">
                    <img class="logo" src="/assets/tankarena-logo.png" alt="TankArena">
                    <div class="buttons" data-field="menu">
                        <div class="difficulty" aria-label="Difficulty">
                            <button data-difficulty="easy" aria-pressed="false">Easy</button>
                            <button data-difficulty="normal" aria-pressed="true">Normal</button>
                            <button data-difficulty="hard" aria-pressed="false">Hard</button>
                        </div>
                        <button class="primary" data-field="play" disabled>PLAY</button>
                        <div class="loading" data-field="loading"><div data-field="progress"></div></div>
                        <div class="message" data-field="message">Loading assets…</div>
                        <button class="secondary" data-field="testing" disabled>Testing Mode</button>
                    </div>
                    <div class="result" data-field="result" hidden>
                        <h1>GAME OVER</h1>
                        <div data-field="resultDifficulty"></div>
                        <div class="stats">
                            <div class="stat"><b data-field="resultKills">0</b><span>Tanks destroyed</span></div>
                            <div class="stat"><b data-field="resultTime">00:00</b><span>Time survived</span></div>
                        </div>
                        <button class="primary" data-field="return">Return to Title Screen</button>
                    </div>
                </div>
                <div class="footer">
                    <a data-field="article" href="" target="_blank" rel="noopener noreferrer" style="color:inherit;pointer-events:auto">About the project ↗</a>
                    <div class="powered"><span>Powered by</span><img data-field="kaiLogo" alt="KAI" hidden><strong data-field="kaiText">KAI</strong></div>
                </div>
            </div>
            <div class="hud" data-field="hud" hidden>
                <div class="hud-top">
                    <div class="stat">Tanks destroyed<b data-field="kills">0</b></div>
                    <div class="stat" style="text-align:right">Survival time<b data-field="time">00:00</b></div>
                </div>
                <div class="prep" data-field="prep"></div>
                <div class="hud-bottom">
                    <div class="health"><span data-field="health">Health</span><div class="health-bar"><div data-field="healthFill"></div></div></div>
                    <div data-field="gun"></div>
                </div>
            </div>
            <div class="pause" data-field="pause" hidden>
                <b>Paused</b>
                <button class="primary" data-field="resume">Resume</button>
                <button class="secondary" data-field="quit">Return to Title Screen</button>
            </div>`;
        this.fields = Object.fromEntries([...this.obj.querySelectorAll("[data-field]")].map(el => [el.dataset.field, el]));
        for (const button of this.obj.querySelectorAll("[data-difficulty]")){
            button.addEventListener("click", () => {
                this.difficulty = button.dataset.difficulty;
                for (const other of this.obj.querySelectorAll("[data-difficulty]")){
                    other.setAttribute("aria-pressed", String(other === button));
                }
            });
        }
        this.fields.play.addEventListener("click", () => game.startGame(this.difficulty));
        this.fields.testing.addEventListener("click", () => game.enterTraining());
        this.fields.return.addEventListener("click", () => game.showTitle());
        this.fields.resume.addEventListener("click", () => game.requestPointerLock());
        this.fields.quit.addEventListener("click", () => game.showTitle());
        // Add the PRISM article URL to the href above once it is published.
        this.fields.article.addEventListener("click", event => {
            if (!this.fields.article.getAttribute("href")) event.preventDefault();
        });
        const logo = this.fields.kaiLogo;
        logo.addEventListener("load", () => { logo.hidden = false; this.fields.kaiText.hidden = true; });
        logo.addEventListener("error", () => { logo.hidden = true; });
        logo.src = "/assets/kai-logo.png";
        game.gameViewport.appendChild(this.obj);
    }
    loading(progress, failed = false){
        this.fields.progress.style.width = Math.floor(progress * 100) + "%";
        this.fields.message.textContent = failed ? "An asset failed to load. Reload to retry." :
            "Loading assets… " + Math.floor(progress * 100) + "%";
    }
    ready(){
        this.fields.play.disabled = false;
        this.fields.testing.disabled = false;
        this.fields.loading.hidden = true;
        this.fields.message.hidden = true;
    }
    mode(mode, run){
        this.fields.screen.hidden = mode === "playing" || mode === "training";
        this.fields.menu.hidden = mode === "gameover";
        this.fields.result.hidden = mode !== "gameover";
        this.fields.hud.hidden = mode !== "playing";
        this.fields.pause.hidden = true;
        if (mode === "gameover"){
            this.fields.resultDifficulty.textContent = run.difficulty[0].toUpperCase() + run.difficulty.slice(1) + " difficulty";
            this.fields.resultKills.textContent = run.kills;
            this.fields.resultTime.textContent = formatTime(run.timeSurvived);
        }
    }
    updateHUD(run, tank, paused){
        this.fields.kills.textContent = run.kills;
        this.fields.time.textContent = formatTime(run.timeSurvived);
        this.fields.health.textContent = "Health · " + tank.hp + " / " + tank.maxHp;
        this.fields.healthFill.style.width = (100 * tank.hp / tank.maxHp) + "%";
        this.fields.gun.textContent = tank.armed ? "READY" : "RELOADING";
        this.fields.prep.hidden = run.spawned > 0;
        this.fields.prep.textContent = !run.preparationStarted ? "Move to begin" :
            "Enemies arriving in " + Math.ceil(run.preparationRemaining);
        this.fields.pause.hidden = !paused;
    }
}
