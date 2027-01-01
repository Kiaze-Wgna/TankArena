export class KAITrainingDashboard {
    constructor(trainer, trainingStages){
        this.trainer = trainer;
        this.trainingStages = trainingStages;
        this.lastStatistics = undefined;

        this.obj = document.createElement("div");
        this.obj.id = "kai-dashboard";

        this.obj.innerHTML = `
            <style>
                #kai-dashboard {
                    box-sizing: border-box;
                    min-width: 0;
                    min-height: 0;
                    padding: 16px;
                    overflow: auto;

                    display: flex;
                    flex-direction: column;

                    background: #ffffff;
                    border-left: 1px solid #bcbcbc;
                    color: #222222;

                    font-family: Arial, sans-serif;
                    font-size: 13px;
                    font-variant-numeric: tabular-nums;
                }

                #kai-dashboard .heading {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;

                    font-size: 19px;
                    font-weight: 600;

                    padding-bottom: 12px;
                    margin-bottom: 14px;
                    border-bottom: 1px solid #bcbcbc;
                }

                #kai-dashboard [data-field="status"] {
                    font-size: 11px;
                    font-weight: 500;
                }

                #kai-dashboard .row {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                }

                #kai-dashboard .label {
                    font-size: 12px;
                    color: #555555;
                }

                #kai-dashboard .progress {
                    height: 5px;
                    flex-shrink: 0;
                    background: #dddddd;
                    margin: 8px 0;
                }

                #kai-dashboard .progress-fill {
                    height: 100%;
                    width: 0%;
                    background: #1f77b4;
                }

                #kai-dashboard .section {
                    border-top: 1px solid #bcbcbc;
                    padding-top: 10px;
                    margin-top: 10px;
                }

                #kai-dashboard .metric {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 4px 0;
                }

                #kai-dashboard .value {
                    font-weight: 500;
                }

                #kai-dashboard .plots {
                    flex: 1;
                    min-height: 270px;
                    display: grid;
                    grid-template-rows: repeat(3, minmax(0, 1fr));
                    gap: 10px;
                    margin-top: 12px;
                }

                #kai-dashboard .chart {
                    min-height: 0;
                    display: grid;
                    grid-template-rows: auto minmax(0, 1fr);
                }

                #kai-dashboard .chart-title {
                    text-align: center;
                    font-size: 13px;
                    margin-bottom: 4px;
                }

                #kai-dashboard .plot-area {
                    position: relative;
                    min-width: 0;
                    min-height: 0;
                    overflow: hidden;
                }

                #kai-dashboard canvas {
                    position: absolute;
                    inset: 0;
                    width: 100%;
                    height: 100%;
                }
                
                #kai-dashboard .load-controls {
                    display: flex;
                    gap: 8px;
                    margin-top: 10px;
                }

                #kai-dashboard .load-controls button {
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    gap: 6px;
                }

                #kai-dashboard .load-controls svg {
                    flex-shrink: 0;
                    width: 15px;
                    height: 15px;
                }

                #kai-dashboard [data-field="loadMessage"] {
                    margin-top: 5px;
                }

                #kai-dashboard [data-field="loadMessage"]:empty {
                    display: none !important;
                }
                
                #kai-dashboard .export-controls {
                    display: flex;
                    gap: 8px;
                    border-top: 1px solid #bcbcbc;
                    padding-top: 12px;
                    margin-top: 12px;
                }

                #kai-dashboard button {
                    flex: 1;
                    padding: 7px;
                    background: #f5f5f5;
                    border: 1px solid #bcbcbc;
                    border-radius: 3px;
                    font: inherit;
                    color: #222222;
                    cursor: pointer;
                }

                #kai-dashboard .training-controls {
                    display: grid;
                    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
                    gap: 8px;
                    margin-top: 8px;
                }

                #kai-dashboard .start-button {
                    min-width: 0;
                    width: 100%;
                    background: #1f77b4;
                    color: white;
                    border: 1px solid #1a689d;
                    font-weight: 500;
                }

                #kai-dashboard .start-button:hover:not(:disabled) {
                    background: #1a689d;
                }

                #kai-dashboard .auto-button {
                    background: #38763d;
                    border-color: #2a6230;
                }

                #kai-dashboard .auto-button:hover:not(:disabled) {
                    background: #2a6230;
                }

                #kai-dashboard .start-button:disabled {
                    background: #e5e5e5;
                    color: #888888;
                    border-color: #cccccc;
                    cursor: default;
                }

                #kai-dashboard button:hover {
                    background: #e5e5e5;
                }

                @media (max-width: 700px) {
                    #kai-training-layout[data-mode="training"] {
                        grid-template-columns: minmax(0, 1fr) !important;
                        grid-template-rows: minmax(0, 45vh)
                                            minmax(0, 1fr) !important;
                    }

                    #kai-dashboard {
                        border-left: none;
                        border-top: 1px solid #bcbcbc;
                    }
                }
            </style>

            <div class="heading">
                <span>KAI-TA Training Dashboard</span>
                <span data-field="status"></span>
            </div>

            <div data-field="stageName"
                style="font-size:15px; font-weight:600; margin-bottom:12px">
            </div>

            <div class="row">
                <span>Generation <b data-field="generation">1</b></span>
                <span><b data-field="arenas">9</b> arenas</span>
            </div>

            <div class="progress">
                <div class="progress-fill" data-field="progressBar"></div>
            </div>

            <div class="row label">
                <span data-field="frame"></span>
                <span data-field="progress"></span>
            </div>

            <div class="load-controls" data-field="loadControls">
                <button data-field="loadModel">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M12 16V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>
                    </svg>
                    Load Model
                </button>
                <button data-field="loadAutosave">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M3 10a9 9 0 1 1 2 8M3 4v6h6M12 7v5l3 2"/>
                    </svg>
                    Load Autosave
                </button>
            </div>

            <input
                type="file"
                accept=".json"
                data-field="modelFile"
                hidden
            >

            <div class="label" data-field="loadMessage"></div>

            <div class="training-controls">
                <button class="start-button auto-button" data-field="auto">Auto Train</button>
                <button class="start-button" data-field="start">Start Training</button>
            </div>
            <button data-field="returnTitle" style="flex:none;margin-top:8px">Return to Title Screen</button>

            <div class="section">
                <div class="label" data-field="resultsTitle">
                    Awaiting first generation
                </div>

                ${this.metric("Shot accuracy", "accuracy")}
                ${this.metric("Mean aim error", "aimError")}
                ${this.metric("Final alignment rate", "alignmentRate")}
                ${this.metric("Pursuit success", "pursuit")}
                ${this.metric("Approach kills", "approachKills")}
                ${this.metric("Close exposure", "closeExposure")}
                ${this.metric("Duel win rate", "duelWins")}
                ${this.metric("Losses / draws", "duelLosses")}
                ${this.metric("HP dealt / taken", "duelDamage")}
                ${this.metric("Entry model score", "anchorScore")}
                ${this.metric("Recent model score", "recentScore")}
                ${this.metric("Scripted wins", "scriptedWins")}
                ${this.metric("Retreating targets", "retreatKills")}
                ${this.metric("Total reward", "reward")}
                ${this.metric("Targets destroyed", "targets")}
                ${this.metric("Hits / shots", "hits")}
                ${this.metric("Experiences", "experiences")}
            </div>

            <div class="plots section">
                ${this.chart("Shot Accuracy (%)", "accuracyChart")}
                ${this.chart("Mean Aim Error (°)", "aimChart")}
                ${this.chart("Total Reward", "rewardChart")}
            </div>

            <div class="export-controls">
                <button data-field="exportModel">Export Model</button>
                <button data-field="exportStatistics">Export CSV</button>
            </div>
        `;

        this.trainer.game.trainingLayout.appendChild(this.obj);

        this.fields = {};

        for (const element of this.obj.querySelectorAll("[data-field]")){
            this.fields[element.dataset.field] = element;
        }

        this.fields.loadModel.addEventListener("click", () => {
            this.fields.modelFile.click();
        });

        this.fields.modelFile.addEventListener("change", async () => {
            const file = this.fields.modelFile.files[0];

            if (!file) return;

            try {
                const checkpoint = JSON.parse(await file.text());

                this.trainer.loadCheckpoint(checkpoint);
                this.showLoadedCheckpoint();

            } catch (error){
                this.set("loadMessage", error.message);
            }

            this.fields.modelFile.value = "";
        });

        this.fields.loadAutosave.addEventListener("click", () => {
            try {
                this.trainer.loadAutosave();
                this.showLoadedCheckpoint();
            } catch (error){
                this.set("loadMessage", error.message);
            }
        });
        
        this.fields.exportModel.addEventListener("click", () => {
            this.exportModel();
        });

        this.fields.exportStatistics.addEventListener("click", () => {
            this.exportStatistics();
        });

        this.fields.start.addEventListener("click", () => {
            this.trainer.advanceStage();
        });

        this.fields.auto.addEventListener("click", () => this.trainer.toggleAutoTraining());
        this.fields.returnTitle.addEventListener("click", () => this.trainer.game.showTitle());

        this.update();
        this.resizeObserver = new ResizeObserver(() => {
            this.updateCharts();
        });

        for (const plot of this.obj.querySelectorAll(".plot-area")){
            this.resizeObserver.observe(plot);
        }
    }

    metric(label, name){
        return `
            <div class="metric">
                <span>${label}</span>
                <span class="value" data-field="${name}">—</span>
            </div>
        `;
    }

    chart(label, name){
        return `
            <div class="chart">
                <div class="chart-title">${label}</div>
                <div class="plot-area">
                    <canvas data-field="${name}"></canvas>
                </div>
            </div>
        `;
    }

    set(name, value){
        this.fields[name].textContent = value;
    }

    showLoadedCheckpoint(){
        const stage =
            this.trainingStages[this.trainer.resumeStageIndex];

        this.set(
            "loadMessage",
            `Loaded Generation ${this.trainer.generation} — ${stage.name}`
        );

        this.update();
    }

    update(){
        const waiting = this.trainer.stageIndex === 0;

        this.fields.loadControls.style.display = waiting ? "flex" : "none";
        this.fields.loadMessage.style.display = waiting ? "block" : "none";

        const latest = this.trainer.trainingHistory.at(-1);

        const stats = latest?.stageIndex === this.trainer.stageIndex
            ? latest
            : null;

        const resolving = this.trainer.currentFrame === -1;

        const progress = this.trainer.stageIndex === 0 ? 0
        : (resolving ? 1 : Math.min(
            1,
            this.trainer.currentFrame / this.trainingStages[this.trainer.stageIndex].framesPerGeneration
        ));

        this.set("stageName", `Stage ${this.trainer.stageIndex}: ${this.trainingStages[this.trainer.stageIndex].name}`);
        this.set("generation", this.trainer.generation + 1);
        this.set("arenas", this.trainer.sections.length);

        const ready = this.trainer.stageIndex != 0 || this.trainer.isReady();
        const pending = this.trainer.pendingStage != 0;
        const finalStage = this.trainer.stageIndex === this.trainingStages.length - 1;

        this.fields.start.disabled = !ready || pending || (finalStage && !this.trainer.trainingFinished);
        this.fields.auto.disabled = !ready || pending;
        this.set("auto", this.trainer.autoTraining ? "Stop Auto Advance" : "Auto Train");
        this.fields.auto.title = this.trainer.autoTraining ? "Disable automatic advancement; manual training continues" : "Automatically advance after each stage generation budget";

        if (!ready){
            this.set("status", "● LOADING");
            this.fields.status.style.color = "#d97706";
            this.set("start", "Loading Assets...");
        } else if (this.trainer.stageIndex == 0){
            this.set("status", "● READY");
            this.fields.status.style.color = "#1f77b4";
            this.set("start", this.trainer.generation > 0 ? "Resume Training" : "Start Training");
        } else {
            this.set("status",
                resolving ? "● RESOLVING" : "● TRAINING"
            );

            this.fields.status.style.color =
                resolving ? "#d97706" : "#22863a";

            if (pending){
                this.set("start", "Advancing After Generation...");
            } else if (finalStage){
                this.set("start", "Final Stage");
            } else {
                this.set("start", "Advance Stage");
            }
        }

        if (this.trainer.trainingFinished){
            this.set("status", "● COMPLETE");
            this.fields.status.style.color = "#22863a";
            this.set("start", "Continue Training");
        }

        this.set("frame", resolving
            ? "Resolving remaining effects..."
            : `${this.trainer.currentFrame.toLocaleString()} / ${
                this.trainingStages[this.trainer.stageIndex].framesPerGeneration.toLocaleString()
            } frames`
        );

        this.set("progress", `${(progress * 100).toFixed(1)}%`);

        this.fields.progressBar.style.width = `${progress * 100}%`;

        // Only update historical statistics when a generation finishes.
        if (this.lastStatistics === stats && this.lastStageIndex === this.trainer.stageIndex){
            return;
        }

        this.lastStatistics = stats;
        this.lastStageIndex = this.trainer.stageIndex;
        const approachingStage = this.trainer.stageIndex === 5;
        this.fields.approachKills.parentElement.style.display = approachingStage ? "" : "none";
        this.fields.closeExposure.parentElement.style.display = approachingStage ? "" : "none";
        const selfPlayStage = this.trainer.stageIndex === 7;
        const combatStage = this.trainer.stageIndex === 6 || selfPlayStage;
        for (const field of ["anchorScore", "recentScore", "scriptedWins", "retreatKills"]){
            this.fields[field].parentElement.style.display = selfPlayStage ? "" : "none";
        }
        this.fields.pursuit.parentElement.style.display = combatStage ? "none" : "";
        for (const field of ["duelWins", "duelLosses"]){
            this.fields[field].parentElement.style.display = combatStage && !selfPlayStage ? "" : "none";
        }
        this.fields.duelDamage.parentElement.style.display = combatStage ? "" : "none";

        if (stats !== null){
            this.set("resultsTitle",
                `Generation ${stats.generation + 1} — ${stats.stageName}`
            );

            this.set("accuracy", stats.hitRate === null
                ? "N/A"
                : `${(stats.hitRate * 100).toFixed(1)}%`
            );

            this.set("aimError", stats.averageAimError === null
                ? "N/A"
                : `${stats.averageAimError.toFixed(1)}°`
            );

            this.set("alignmentRate",
                Number.isFinite(stats.finalAlignmentRate10)
                    ? `${(stats.finalAlignmentRate10 * 100).toFixed(1)}%`
                    : "N/A"
            );

            this.set("pursuit", Number.isFinite(stats.pursuitSuccessRate)
                ? `${stats.pursuitSuccesses}/${stats.pursuitAttempts} (${(stats.pursuitSuccessRate * 100).toFixed(1)}%)`
                : "N/A"
            );

            this.set("approachKills", Number.isFinite(stats.approachKillRate)
                ? `${stats.approachTargetsDestroyed}/${stats.approachEncounters} (${(stats.approachKillRate * 100).toFixed(1)}%)`
                : "N/A"
            );

            this.set("closeExposure", Number.isFinite(stats.approachCloseRate)
                ? `${(stats.approachCloseRate * 100).toFixed(1)}%`
                : "N/A"
            );

            this.set("duelWins", Number.isFinite(stats.duelWinRate)
                ? `${stats.duelWins}/${stats.duelCount} (${(stats.duelWinRate * 100).toFixed(1)}%)`
                : "N/A");
            this.set("duelLosses", stats.duelCount > 0
                ? `${stats.duelLosses} / ${stats.duelDraws}` : "N/A");
            this.set("duelDamage", stats.duelCount > 0
                ? `${stats.duelDamageDealt} / ${stats.duelDamageTaken}` : "N/A");

            this.set("anchorScore", Number.isFinite(stats.anchorScore)
                ? `${(stats.anchorScore * 100).toFixed(1)}% (G${stats.anchorGeneration})` : "N/A");
            this.set("recentScore", Number.isFinite(stats.recentScore)
                ? `${(stats.recentScore * 100).toFixed(1)}% (G${stats.recentGeneration})` : "N/A");
            this.set("scriptedWins", stats.scriptedCount > 0
                ? `${stats.scriptedWins} / ${stats.scriptedCount}` : "N/A");
            this.set("retreatKills", stats.retreatCount > 0
                ? `${stats.retreatKills} / ${stats.retreatCount}` : "N/A");

            this.set("reward",
                `${stats.totalReward >= 0 ? "+" : ""}${
                    stats.totalReward.toFixed(2)
                }`
            );

            this.set("targets",
                `${stats.targetsDestroyed} / ${this.trainer.sections.length}`
            );

            this.set("hits", `${stats.hits} / ${stats.shots}`);

            this.set("experiences",
                stats.experiences.toLocaleString()
            );
        } else {
            this.set("resultsTitle", "Waiting for data...");

            for (const field of [
                "accuracy",
                "aimError",
                "alignmentRate",
                "pursuit",
                "approachKills",
                "closeExposure",
                "duelWins",
                "duelLosses",
                "duelDamage",
                "anchorScore",
                "recentScore",
                "scriptedWins",
                "retreatKills",
                "reward",
                "targets",
                "hits",
                "experiences"
            ]){
                this.set(field, "—");
            }
        }

        this.updateCharts();
    }

    getChartHistory(){
        return this.trainer.trainingHistory.filter(stats =>
            stats.stageIndex === this.trainer.stageIndex
        );
    }

    updateCharts(){
        const history = this.getChartHistory();

        const aimingStage = this.trainer.stageIndex === 1;

        this.fields.accuracyChart
            .closest(".chart")
            .querySelector(".chart-title")
            .textContent = aimingStage
                ? "Final Alignment Rate (%)"
                : "Shot Accuracy (%)";

        this.drawChart(
            this.fields.accuracyChart,
            history.map(s => {
                const rate = aimingStage
                    ? s.finalAlignmentRate10
                    : s.hitRate;

                return Number.isFinite(rate) ? rate * 100 : null;
            }),
            "#1f77b4",
            0, 100, "%"
        );

        this.drawChart(
            this.fields.aimChart,
            history.map(s => s.averageAimError),
            "#ff7f0e",
            0, 180, "°"
        );

        const selfPlayStage = this.trainer.stageIndex === 7;
        const combatStage = this.trainer.stageIndex === 6 || selfPlayStage;
        this.fields.rewardChart
            .closest(".chart")
            .querySelector(".chart-title")
            .textContent = selfPlayStage ? "Entry Model Score (10-gen avg, %)"
                : combatStage ? "Duel Win Rate (%)" : "Total Reward";

        const rewards = history.map(s => s.totalReward);
        const anchorTrend = selfPlayStage ? history.map((_, i) => {
            const recent = history.slice(Math.max(0, i - 9), i + 1);
            const matches = recent.reduce((sum, s) => sum + (s.anchorCount ?? 0), 0);
            const points = recent.reduce((sum, s) =>
                sum + (s.anchorWins ?? 0) + 0.5 * (s.anchorDraws ?? 0), 0);
            return matches ? 100 * points / matches : null;
        }) : [];

        this.drawChart(
            this.fields.rewardChart,
            selfPlayStage ? anchorTrend
                : combatStage ? history.map(s => Number.isFinite(s.duelWinRate) ? s.duelWinRate * 100 : null)
                : rewards,
            "#2ca02c",
            combatStage ? 0 : Math.min(0, ...rewards),
            combatStage ? 100 : Math.max(1, ...rewards),
            combatStage ? "%" : ""
        );
    }

    drawChart(canvas, data, color, min, max, suffix = ""){
        const scale = window.devicePixelRatio || 1;

        const w = canvas.clientWidth;
        const h = canvas.clientHeight;

        if (w < 60 || h < 40) return;

        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);

        const ctx = canvas.getContext("2d");
        ctx.scale(canvas.width / w, canvas.height / h);

        const left = 40;
        const right = w - 14;
        const top = 10;
        const bottom = h - 18;

        ctx.clearRect(0, 0, w, h);

        ctx.font = "10px Arial";
        ctx.lineWidth = 0.6;
        ctx.strokeStyle = "#cccccc";
        ctx.fillStyle = "#333333";

        // Horizontal grid lines and Y-axis ticks
        ctx.textAlign = "right";

        for (let i = 0; i <= 4; i++){
            const y = top + (bottom - top) * i / 4;
            const value = max - (max - min) * i / 4;

            ctx.beginPath();
            ctx.moveTo(left, y);
            ctx.lineTo(right, y);
            ctx.stroke();

            ctx.fillText(
                Number(value.toPrecision(3)) + suffix,
                left - 5,
                y + 3
            );
        }

        // Vertical grid lines and generation ticks
        const history = this.getChartHistory();

        const indices = [...new Set(
            Array.from({length: 5}, (_, i) =>
                Math.round(i * (history.length - 1) / 4)
            )
        )];

        ctx.textAlign = "center";

        if (history.length > 0){
            for (const index of indices){
                const x = left +
                    index / Math.max(1, history.length - 1)
                    * (right - left);

                ctx.beginPath();
                ctx.moveTo(x, top);
                ctx.lineTo(x, bottom);
                ctx.stroke();

                ctx.fillText(
                    history[index].generation + 1,
                    x,
                    bottom + 13
                );
            }
        }

        // Plot border
        ctx.strokeStyle = "#333333";
        ctx.lineWidth = 0.8;

        ctx.strokeRect(
            left, top,
            right - left,
            bottom - top
        );

        if (!data.some(Number.isFinite)){
            ctx.fillStyle = "#888888";
            ctx.textAlign = "center";

            ctx.fillText(
                "Awaiting data",
                (left + right) / 2,
                (top + bottom) / 2
            );

            return;
        }

        // Plot data
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 1.5;
        ctx.lineJoin = "round";

        ctx.beginPath();

        let started = false;
        const points = [];

        for (let i = 0; i < data.length; i++){
            if (!Number.isFinite(data[i])){
                started = false;
                continue;
            }

            const x = left +
                i / Math.max(1, data.length - 1)
                * (right - left);

            const y = bottom -
                (data[i] - min) / (max - min)
                * (bottom - top);

            if (started){
                ctx.lineTo(x, y);
            } else {
                ctx.moveTo(x, y);
                started = true;
            }

            points.push([x, y]);
        }

        ctx.stroke();

        // Mark latest data point
        const [x, y] = points.at(-1);

        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
    }
    downloadFile(filename, content, type){
        const blob = new Blob([content], {type: type});
        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.download = filename;

        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    exportModel(){
        const checkpoint = this.trainer.getCheckpoint();

        this.downloadFile(
            `KAI-TA-Gen-${checkpoint.generation}.json`,
            JSON.stringify(checkpoint, null, 2),
            "application/json"
        );
    }
    exportStatistics(){
        const history = this.trainer.trainingHistory;

        if (history.length === 0) return;

        const columns = [
            ...new Set(history.flatMap(stats => Object.keys(stats)))
        ];

        const rows = history.map(stats =>
            columns.map(column => stats[column] ?? "").join(",")
        );

        const csv = [
            columns.join(","),
            ...rows
        ].join("\n");

        this.downloadFile(
            `KAI-TA-Statistics-${this.trainer.generation}.csv`,
            csv,
            "text/csv"
        );
    }
}