import * as THREE from "three";
import { Explosion } from "./explosion.js";
import { KAI } from "./kai.js";
import { KAITrainingDashboard } from "./kaiDashboard.js";
import { SurvivalRun, TankArenaUI } from "./gameUI.js";
import { GLTFLoader } from "jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "jsm/loaders/RGBELoader.js";
import {OrbitControls} from "jsm/controls/OrbitControls.js"

//control panel
const autoTrainGenerations = [0, 500, 60, 40, 80, 30, 40, 120];
const smoothKAIOutputs = true;
const aimReturnGamma = 0.95;
const projectileReturnGamma = 0.99;
const sectionPerGeneration = 9;
const sectionSeparationDistance = 500;
const checkpointKey = "KAI-TA-checkpoint";
const trainingStages = [
    {
        name: "Waiting to Start",
        actionMask: [false, false, false, false],
        framesPerGeneration: 0,
        aimRewardMultiplier: 0,
        hitReward: 0,
        missReward: 0,
    },
    {
        name: "Turret Aiming",
        learningRate: 0.05,
        actionMask: [false, false, true, false],
        framesPerGeneration: 600,
        aimRewardMultiplier: 1,
        hitReward: 0,
        missReward: 0,
        alignmentReward: 0.5,
        alignmentTolerance: 5 * Math.PI / 180,
    },
    {
        name: "Target Practice",
        learningRate: 0.005,
        actionMask: [false, false, true, true],
        framesPerGeneration: 1800,

        aimRewardMultiplier: 1,
        alignmentReward: 0.5,
        alignmentTolerance: 5 * Math.PI / 180,

        hitReward: 10,
        missReward: -2
    },
    {
        name: "Moving Target Practice",
        learningRate: 0.005,
        actionMask: [false, false, true, true],
        framesPerGeneration: 1800,

        targetBehavior: "circle",
        inactiveInputs: [2, 3],

        aimRewardMultiplier: 1,
        alignmentReward: 0.5,
        alignmentTolerance: 5 * Math.PI / 180,

        hitReward: 10,
        missReward: -2
    },
    {
        name: "Pursuit",
        learningRate: 0.005,
        actionMask: [true, true, true, true],
        framesPerGeneration: 3600,
        targetBehavior: "retreat",
        inactiveInputs: [4, 5, 6],
        inactiveOutputs: [0, 1],

        movementActionFrames: 30,
        movementNeutral: 0.25,
        movementRewardScale: 20,
        shootingRange: 35,

        aimRewardMultiplier: 1,
        alignmentReward: 0.5,
        alignmentTolerance: 5 * Math.PI / 180,
        hitReward: 10,
        missReward: -2
    },
    {
        name: "Approaching Enemy",
        learningRate: 0.0025,
        actionMask: [true, true, true, true],
        framesPerGeneration: 3600,
        targetBehavior: "mixedApproach",

        movementActionFrames: 30,
        movementNeutral: 0.25,
        movementRewardScale: 10,
        shootingRange: 35,
        rangeControl: true,

        aimRewardMultiplier: 1,
        alignmentReward: 0.5,
        alignmentTolerance: 5 * Math.PI / 180,
        hitReward: 10,
        missReward: -2
    },
    {
        name: "Free Combat",
        learningRate: 0.0025,
        actionMask: [true, true, true, true],
        framesPerGeneration: 3600,
        targetBehavior: "mixedCombat",

        movementActionFrames: 30,
        movementNeutral: 0.25,
        movementRewardScale: 10,
        rangeControl: true,

        combatWeight: 0.25,
        combatGamma: 0.995,
        opponentFireInterval: 2.25,

        aimRewardMultiplier: 1,
        alignmentReward: 0.5,
        alignmentTolerance: 5 * Math.PI / 180,
        hitReward: 10,
        missReward: -2
    },
    {
        name: "Self-Play",
        learningRate: 0.0025,
        actionMask: [true, true, true, true],
        framesPerGeneration: 3600,
        targetBehavior: "mixedSelfPlay",

        movementActionFrames: 30,
        movementNeutral: 0.25,
        movementRewardScale: 10,
        rangeControl: true,

        combatWeight: 0.5,
        combatGamma: 0.999,
        opponentFireInterval: 2.25,
        opponentRefreshGenerations: 5,

        aimRewardMultiplier: 1,
        alignmentReward: 0.5,
        alignmentTolerance: 5 * Math.PI / 180,
        hitReward: 10,
        missReward: -2
    }
];

//constants
const tankWidth=3.7
const chassisBoxLength=690
const chassisBoxWidth=463
const chassisBoxHeight=195
const pixelPerMeter=chassisBoxWidth/tankWidth
const tankLength=chassisBoxLength/pixelPerMeter
const tankHeight=chassisBoxHeight/pixelPerMeter
const playerMass=60000
const physicsSettings=[playerMass,chassisBoxLength,chassisBoxWidth,chassisBoxHeight,tankLength,tankWidth,tankHeight,0.16,0.13,9.8]
const timescale=1
const tractionForceRatio=0.2
const projectileReloadTime=1.5;
const projectileRenderDistance = 100;
const projectileSpeed = 1500;
const projectileSteps = 150;
const maxVelocity=5
const trackSoundLimit = 1
const maxAngVel=0.7
const angVelTrackSoundLimit = 0.47
const playerStartPosition = [0,0];
const enemyspawnrange = 50;
const tankHitboxRadius = 3.7 * pixelPerMeter;
const chunkSize = 30000;
const chunkSpawnScale = 0.15;
const turretRotationSpeed = 0.015;
const tankStartingHealth = 100;
const projectileDamage = 25;

function randnum(lowerLimit,upperLimit) {
    return lowerLimit + (Math.random() * (upperLimit-lowerLimit));
}

function getDistance(pos1, pos2) {
    return Math.sqrt(((pos1.x - pos2.x) ** 2) + ((pos1.y - pos2.y) ** 2) + ((pos1.z - pos2.z) ** 2));
}

function fadeOut(sound, duration = 0.7) {
    const now = sound.context.currentTime;
    const gain = sound.gain.gain;

    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, now + duration);

    clearTimeout(sound.fadeTimer);
    sound.fadeTimer = setTimeout(() => {
        if (sound.isPlaying) sound.stop();
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(1.0, sound.context.currentTime);
    }, duration * 500);
}

function getDirectionalPolicy(x, temperature = 1, neutralAtZero = 0.9){
    const k = Math.log(90);

    const neutral = neutralAtZero * (1 - 0.9 * x ** 2);
    const remaining = 1 - neutral;
    const sigmoid = 1 / (1 + Math.exp(-k * x));

    const probabilities = [remaining * (1 - sigmoid), neutral, remaining * sigmoid];
    
    const dNeutral = -1.8 * neutralAtZero * x;
    const dRemaining = -dNeutral;
    const dSigmoid = k * sigmoid * (1 - sigmoid);

    const derivatives = [
        dRemaining * (1 - sigmoid) - remaining * dSigmoid,
        dNeutral,
        dRemaining * sigmoid + remaining * dSigmoid
    ];

    const scaled = probabilities.map(p => p ** (1 / temperature));

    const total = scaled.reduce((a, b) => a + b, 0);
    const adjusted = scaled.map(p => p / total);

    const logDerivatives = derivatives.map((d, i) => d / probabilities[i]);

    const averageDerivative = adjusted.reduce((sum, p, i) => sum + p * logDerivatives[i],0);

    return {
        probabilities: adjusted,
        logDerivatives: logDerivatives.map(d => (d - averageDerivative) / temperature)
    };
}

function getStateDistance(state){
    return Math.hypot(state[0], state[1]) * enemyspawnrange;
}

function isShootingDecision(state, actionMask, shootingRange = Infinity){
    return actionMask[3] && state[8] >= 1 && getStateDistance(state) <= shootingRange;
}

//classes
class InputHandler {
    constructor(game){
        this.game = game;
        window.addEventListener("keydown", e => {
            if (!this.game.inputEnabled) return;
            if (((e.key === "ArrowUp")||(e.key === "w")||(e.key === "W"))&&(this.game.keyFwd==false)){
                this.game.keyFwd=true;
            }
            if (((e.key === "ArrowDown")||(e.key === "s")||(e.key === "S"))&&(this.game.keyBwd==false)){
                this.game.keyBwd=true;
            }
            if (((e.key === "ArrowRight")||(e.key === "d")||(e.key === "D"))&&(this.game.keyRight==false)){
                this.game.keyRight=true;
            }
            if (((e.key === "ArrowLeft")||(e.key === "a")||(e.key === "A"))&&(this.game.keyLeft==false)){
                this.game.keyLeft=true;
            }
            if ((e.key === " ")&&(this.game.keyShoot==false)){
                this.game.keyShoot=true;
            }
            if (e.key === "Shift" && !e.repeat){
                if (this.game.keySKCam){
                    this.game.keySKCam=false;
                } else {
                    this.game.keySKCam=true;
                }
            }
        });
        window.addEventListener("mousedown", e => {
            if (!this.game.inputEnabled) return;
            if (e.button === 0) {
                this.game.keyShoot=true;
            }
            if (e.button === 2) {
                this.game.keySCam=true;
            }
        });
        window.addEventListener("keyup", e => {
            if ((e.key === "ArrowUp")||(e.key === "w")||(e.key === "W")){
                this.game.keyFwd=false;
            }
            if ((e.key === "ArrowDown")||(e.key === "s")||(e.key === "S")){
                this.game.keyBwd=false;
            }
            if ((e.key === "ArrowRight")||(e.key === "d")||(e.key === "D")){
                this.game.keyRight=false;
            }
            if ((e.key === "ArrowLeft")||(e.key === "a")||(e.key === "A")){
                this.game.keyLeft=false;
            }
            if (e.key === " "){
                this.game.keyShoot=false;
            }
        });
        window.addEventListener("blur", () => this.game.clearInput());
        window.addEventListener("mouseup", e => {
            if (e.button === 0) {
                this.game.keyShoot=false;
            }
            if (e.button === 2) {
                this.game.keySCam=false;
            }
        });
    }
}

class Terrain{
    constructor(game){
        this.game=game
        this.terrainTiles = [new TerrainTiles(this, 0, 0)];
    }
    renderChunk() {
        for (let tank of this.game.tankList) {
            if (tank.dead) continue;

            const pPosX = tank.obj.position.x;
            const pPosZ = tank.obj.position.z;
            const curChunkX = Math.round(pPosX / chunkSize);
            const curChunkZ = Math.round(pPosZ / chunkSize);
            let changeX = 0;
            let changeZ = 0;
            if (((curChunkX + chunkSpawnScale) * chunkSize) < pPosX) {
                changeX = 1;
            }
            if (pPosX < ((curChunkX - chunkSpawnScale) * chunkSize)) {
                changeX = -1;
            }
            if (((curChunkZ + chunkSpawnScale) * chunkSize) < pPosZ) {
                changeZ = 1;
            }
            if (pPosZ < ((curChunkZ - chunkSpawnScale) * chunkSize)) {
                changeZ = -1;
            }
            let spawn01 = true;
            let spawn10 = true;
            let spawn11 = true;
            for (let tile of this.terrainTiles) {
                if ((tile.chunkX == curChunkX) && (tile.chunkZ == (curChunkZ + changeZ))) {
                    spawn01 = false;
                }
                if ((tile.chunkX == (curChunkX + changeX)) && (tile.chunkZ == curChunkZ)) {
                    spawn10 = false;
                }
                if ((tile.chunkX == (curChunkX + changeX)) && (tile.chunkZ == (curChunkZ + changeZ))) {
                    spawn11 = false;
                }
            }
            if (spawn01) {
                this.terrainTiles.push(new TerrainTiles(this, curChunkX, curChunkZ + changeZ));
            }
            if (spawn10) {
                this.terrainTiles.push(new TerrainTiles(this, curChunkX + changeX, curChunkZ));
            }
            if (spawn11) {
                this.terrainTiles.push(new TerrainTiles(this, curChunkX + changeX, curChunkZ + changeZ));
            }
        }
    }
    heightAt(x, z) {
        let y = 0;
    
        let amplitude = 3*pixelPerMeter;
        let frequency = 1/(50*pixelPerMeter);
    
        for (let i = 0; i < 5; i++) {
            const nx = x * frequency;
            const nz = z * frequency;
    
            y += Math.sin(nx + Math.sin(nz * 1.7)) * amplitude;
            y += Math.cos(nz + Math.cos(nx * 1.3)) * amplitude * 0.5;
    
            amplitude *= 0.5;
            frequency *= 2.2;
        }
    
        return y;
    }
}

class TerrainTiles {
    constructor(terrain,chunkX,chunkZ) {
        this.terrain = terrain;
        this.chunkX = chunkX;
        this.chunkZ = chunkZ;
        this.centerX = chunkX * chunkSize;
        this.centerZ = chunkZ * chunkSize;

        this.geometry = new THREE.PlaneGeometry(chunkSize, chunkSize, chunkSize/100, chunkSize/100);
        this.geometry.rotateX(-Math.PI / 2);
        this.pos = this.geometry.attributes.position;
        for (let i = 0; i < this.pos.count; i++) {
            this.x = this.pos.getX(i) + this.centerX;
            this.z = this.pos.getZ(i) + this.centerZ;
            this.pos.setY(i, this.terrain.heightAt(this.x, this.z));
        }
        this.pos.needsUpdate = true;
        this.geometry.computeVertexNormals();
        
        this.mat = new THREE.MeshStandardMaterial({
            color: 0x6b8e23,
            roughness: 1.0,
            metalness: 0.0,
        });
        this.tile = new THREE.Mesh(this.geometry, this.mat);
        this.tile.position.set(this.centerX, 0, this.centerZ);
        this.tile.receiveShadow = true;
        this.terrain.game.scene.add(this.tile);
    }
}

class Projectile{
    constructor(tank,orientation,position){
        this.tank=tank
        this.bulletGeo= new THREE.CylinderGeometry(9,9,30)
        this.bulletGeo.rotateX(Math.PI / 2)
        this.bulletMat= new THREE.MeshStandardMaterial({
            color: 0xcffffff,
            flatShading:true
        });
        this.bullet= new THREE.Mesh(this.bulletGeo,this.bulletMat);
        this.bullet.quaternion.copy(orientation)
        this.bullet.position.set(position.x,position.y,position.z)
        this.tank.game.scene.add(this.bullet)

        var forward = new THREE.Vector3(0, 0, projectileSpeed/projectileSteps);
        forward.applyQuaternion(orientation);
        this.speedX=forward.x + this.tank.velocity.x;
        this.speedY=forward.y;
        this.speedZ=forward.z + this.tank.velocity.z;
        this.deltapos = 0;
        this.bullet.position.x+=forward.x * 0.39 * this.tank.pixelPerMeter; 
        this.bullet.position.y+=forward.y * 0.39 * this.tank.pixelPerMeter; 
        this.bullet.position.z+=forward.z * 0.39 * this.tank.pixelPerMeter; 
        this.explosion = null;
        this.flying = true;
        this.dead = false;
        this.hit = false;
    }
    update() {
        if (this.flying) {
            for (let i = 0; i < projectileSteps; i++){
                this.deltapos += projectileSpeed/projectileSteps * this.tank.game.time * this.tank.pixelPerMeter; 
                this.bullet.position.x+=this.speedX * this.tank.game.time * this.tank.pixelPerMeter; 
                this.bullet.position.y+=this.speedY * this.tank.game.time * this.tank.pixelPerMeter; 
                this.bullet.position.z+=this.speedZ * this.tank.game.time * this.tank.pixelPerMeter; 
                for (let tank of this.tank.game.tankList) {
                    if (tank === this.tank || tank.dead) continue;
                    if (getDistance(tank.obj.position, this.bullet.position) < tankHitboxRadius) {
                        if (tank.hit(this.tank)){
                            this.dead = true;
                        } else {
                            const explosionPosition = this.bullet.position.clone();

                            tank.obj.worldToLocal(explosionPosition);

                            this.explosion = new Explosion(this.tank.game, tank.obj, explosionPosition, false);
                        }
                        this._dispose();
                        this.hit = true;
                        this.flying = false;
                        return;
                    }
                }
                if (this.tank.terrain.heightAt(this.bullet.position.x, this.bullet.position.z) >= this.bullet.position.y) {
                    this.explosion = new Explosion(this.tank.game, this.tank.game.scene, this.bullet.position, false);
                    this._dispose();
                    this.flying = false;
                    return;
                }
                if (this.deltapos > projectileRenderDistance * this.tank.pixelPerMeter) {
                    this._dispose();
                    this.dead = true;
                    this.flying = false;
                    return;
                }
            }
        }
        if (this.explosion != null) {
            this.explosion.update();
            if (this.explosion.dead) {
                this.dead = true;
            }
        }
    }
    dispose(){
        if (this.bullet) this._dispose();
        this.explosion?.dispose();
        this.dead = true;
        this.flying = false;
    }
    _dispose() {
        this.bullet.removeFromParent();
        this.bullet.geometry.dispose();
        this.bullet.material.dispose();
        this.bullet = null;
    }
}

//////////////////////////////////////////////////////////////////////////////////////////////////
//                                      Training Materials                                      //
//////////////////////////////////////////////////////////////////////////////////////////////////
class RewardBaseline {
    constructor(bins, stateFunction){
        this.bins = bins;
        this.stateFunction = stateFunction;
        this.reset();
    }

    reset(){
        this.baselines = Array(this.bins).fill(0);
        this.sums = Array(this.bins).fill(0);
        this.counts = Array(this.bins).fill(0);
    }

    apply(state, reward){
        const normalized = this.stateFunction(state);

        const index = Math.max(
            0,
            Math.min(
                this.bins - 1,
                Math.floor(normalized * this.bins)
            )
        );

        this.sums[index] += reward;
        this.counts[index]++;

        return reward - this.baselines[index];
    }

    update(){
        for (let i = 0; i < this.bins; i++){
            if (this.counts[i] > 0){
                this.baselines[i] =
                    this.sums[i] / this.counts[i];
            }
        }

        this.sums.fill(0);
        this.counts.fill(0);
    }
}
class KAITrainer{
    constructor(game){
        this.game = game;
        this.kai = new KAI(false);
        this.sections = [];
        this.currentFrame = 0;
        this.generation = 0;
        this.trainingHistory = [];
        this.stageIndex = 0;
        this.pendingStage = 0;
        this.resumeStageIndex = 1;
        this.selfPlay = null;
        this.autoTraining = false;
        this.trainingFinished = false;
        this.rewardBaselines = {
            aim: new RewardBaseline(
                36,
                state => (state[7] + 1) / 2
            ),

            shooting: new RewardBaseline(
                36,
                state => Math.abs(state[7])
            ),
            drive: new RewardBaseline(54, state => {
                const distance = getStateDistance(state);
                const band = distance < 15 ? 0 : distance > 30 ? 2 : 1;
                const bearing = Math.atan2(state[0], state[1]);
                const angleBin = Math.min(17, Math.floor(
                    (bearing + Math.PI) / (2 * Math.PI) * 18
                ));
                return (band * 18 + angleBin + 0.5) / 54;
            }),
            chassis: new RewardBaseline(36, state =>
                (Math.atan2(state[0], state[1]) + Math.PI) / (2 * Math.PI)
            )
        };
        this.policyTemperature = 1;
        this.createSections(sectionPerGeneration);
        this.initializeTraining();
        this.dashboard = new KAITrainingDashboard(this, trainingStages);
    }
    createSections(sectionPerGeneration){
        let direction = 0; // 0: right 1: up 2: left 3: down
        let distanceLimit = 1;
        let distance = distanceLimit;
        let increaseLimit = false;
        let curQuadrantX = 0;
        let curQuadrantY = 0;
        this.sections.push(
            new KAISectionTrainer(this.game, curQuadrantX, curQuadrantY)
        );
        sectionPerGeneration--;
        while(sectionPerGeneration > 0) {
            if (distance == 0) { // change direction
                direction++;
                if (direction >= 4) {
                    direction = 0;
                }
                if (increaseLimit) {
                    increaseLimit = false;
                    distanceLimit++;
                } else {
                    increaseLimit = true;
                }
                distance = distanceLimit;
            }
            if (direction == 0) {
                curQuadrantX++;
            } else if (direction == 1) {
                curQuadrantY++;
            } else if (direction == 2) {
                curQuadrantX--;
            } else if (direction == 3) {
                curQuadrantY--;
            }
            this.sections.push(
                new KAISectionTrainer(this.game, curQuadrantX, curQuadrantY)
            );
            distance--;
            sectionPerGeneration--;
        }
    }
    initializeInactiveInputs(){
        for (const index of trainingStages[this.stageIndex].inactiveInputs ?? []){
            for (const neuron of this.kai.model[0]){
                neuron.weight[index] = 0;
                neuron.weightVelocity[index] = 0;
            }
        }
    }
    initializeInactiveOutputs(){
        for (const index of trainingStages[this.stageIndex].inactiveOutputs ?? []){
            const neuron = this.kai.model.at(-1)[index];
            neuron.weight.fill(0);
            neuron.weightVelocity.fill(0);
            neuron.bias = 0;
            neuron.biasVelocity = 0;
        }
    }
    // Freeze independent policy copies. Updating the learner must not mutate
    // either the stage-entry benchmark or the current sparring partner.
    prepareSelfPlay(){
        if (this.stageIndex !== 7) return;
        if (!this.selfPlay){
            this.selfPlay = {
                anchorGeneration: this.generation,
                anchor: new KAI(),
                recentGeneration: this.generation,
                recent: new KAI()
            };
            this.selfPlay.anchor.initiateModel(structuredClone(this.kai.storeModel()));
            this.selfPlay.recent.initiateModel(structuredClone(this.kai.storeModel()));
        }
        const refresh = trainingStages[7].opponentRefreshGenerations;
        if (this.generation - this.selfPlay.recentGeneration >= refresh){
            this.selfPlay.recent.initiateModel(structuredClone(this.kai.storeModel()));
            this.selfPlay.recentGeneration = this.generation;
        }
    }
    initializeTraining(){
        this.prepareSelfPlay();
        if (trainingStages[this.stageIndex].learningRate !== undefined){
            this.kai.learningRate = trainingStages[this.stageIndex].learningRate;
        }

        this.policyTemperature = 1;

        if (this.stageIndex === 1){
            const recent = this.trainingHistory.filter(s => s.stageIndex === 1).slice(-10);
            if (recent.length === 10){
                const alignmentRate = recent.reduce(
                    (sum, s) => sum + s.finalAlignmentRate,
                    0
                ) / recent.length;

                if (alignmentRate >= 0.95){
                    this.policyTemperature = 0.6;
                } else if (alignmentRate >= 0.8){
                    this.policyTemperature = 0.8;
                }
            }
        }

        const stage = trainingStages[this.stageIndex];
        for (const [index, section] of this.sections.entries()) {
            let targetBehavior = stage.targetBehavior ?? "stationary";
            let spawnRange = null;

            if (targetBehavior === "mixedApproach"){
                // Six approaching encounters, three pursuit refreshers.
                // Rotate the assignment so every arena sees both behaviours.
                targetBehavior = (index + this.generation) % 3 === 0
                    ? "retreat" : "approach";
                spawnRange = targetBehavior === "approach" ? [12, 35] : [30, 65];
            }

            if (targetBehavior === "mixedCombat"){
                const group = (index + this.generation) % 3;
                targetBehavior = group === 0 ? "retreat"
                    : group === 1 ? "combatStationary" : "combatApproach";
                spawnRange = group === 0 ? [30, 65] : [20, 55];
            }

            let opponent = null;
            if (targetBehavior === "mixedSelfPlay"){
                const group = (index + this.generation) % 9;
                if (group < 3){
                    targetBehavior = "selfPlayAnchor";
                    opponent = this.selfPlay.anchor;
                } else if (group < 6){
                    targetBehavior = "selfPlayRecent";
                    opponent = this.selfPlay.recent;
                } else {
                    targetBehavior = ["combatStationary", "combatApproach", "retreat"][group - 6];
                }
                spawnRange = targetBehavior === "retreat" ? [30, 65] : [20, 55];
            }

            section.initializeTraining(this.kai, targetBehavior, spawnRange, stage, opponent);
            section.kaiTank.policyTemperature = this.policyTemperature;
        }
        this.currentFrame = 0;
    }
    isReady(){
        return Boolean(this.game.envMap) &&
            this.sections.every(section =>
                section.kaiTank.tank.isReady() &&
                section.target.tank.isReady()
            );
    }

    toggleAutoTraining(){
        if (!this.isReady()) return;
        this.autoTraining = !this.autoTraining;
        if (this.autoTraining){
            this.trainingFinished = false;
            if (this.stageIndex === 0) this.advanceStage();
        }
    }
    advanceStage(){
        if (!this.isReady()) return;
        if (this.trainingFinished){
            this.trainingFinished = false;
            return;
        }

        if (this.pendingStage != 0) return;

        const nextStage = this.stageIndex == 0 ? this.resumeStageIndex : this.stageIndex + 1;

        if (nextStage >= trainingStages.length) return;

        if (this.stageIndex == 0){
            this.stageIndex = nextStage;
            this.initializeTraining();
        } else {
            this.pendingStage = nextStage;
        }
    }
    loadCheckpoint(checkpoint){
        if (this.stageIndex !== 0){
            throw new Error("Cannot load during training.");
        }

        if (
            !Array.isArray(checkpoint.model) ||
            !Array.isArray(checkpoint.trainingHistory) ||
            !Number.isInteger(checkpoint.generation) ||
            checkpoint.generation < 0 ||
            !Number.isInteger(checkpoint.stageIndex) ||
            checkpoint.stageIndex < 1 ||
            checkpoint.stageIndex >= trainingStages.length
        ){
            throw new Error("Invalid checkpoint.");
        }

        const loadedModel = new KAI();
        loadedModel.initiateModel(checkpoint.model);

        let selfPlay = null;
        if (checkpoint.stageIndex === 7){
            const saved = checkpoint.selfPlay;
            if (!saved || !Array.isArray(saved.anchorModel) || !Array.isArray(saved.recentModel) ||
                !Number.isInteger(saved.anchorGeneration) || !Number.isInteger(saved.recentGeneration) ||
                saved.anchorGeneration < 0 || saved.anchorGeneration > saved.recentGeneration ||
                saved.recentGeneration > checkpoint.generation){
                throw new Error("Stage 7 checkpoint is missing its frozen opponents.");
            }
            selfPlay = {
                anchorGeneration: saved.anchorGeneration,
                anchor: new KAI(),
                recentGeneration: saved.recentGeneration,
                recent: new KAI()
            };
            selfPlay.anchor.initiateModel(structuredClone(saved.anchorModel));
            selfPlay.recent.initiateModel(structuredClone(saved.recentModel));
        }

        this.kai = loadedModel;
        this.selfPlay = selfPlay;
        this.resumeStageIndex = checkpoint.stageIndex;
        this.generation = checkpoint.generation;
        this.trainingHistory = checkpoint.trainingHistory;

        for (const baseline of Object.values(this.rewardBaselines)){
            baseline.reset();
        }
    }
    loadAutosave(){
        const stored = localStorage.getItem(checkpointKey);

        if (stored === null){
            throw new Error("No autosave found.");
        }

        this.loadCheckpoint(JSON.parse(stored));
    }
    getCheckpoint(){
        return {
            stageIndex: this.stageIndex === 0 ? this.resumeStageIndex : this.stageIndex,
            generation: this.generation,
            model: this.kai.storeModel(),
            trainingHistory: this.trainingHistory,
            ...(this.selfPlay ? { selfPlay: {
                anchorGeneration: this.selfPlay.anchorGeneration,
                anchorModel: this.selfPlay.anchor.storeModel(),
                recentGeneration: this.selfPlay.recentGeneration,
                recentModel: this.selfPlay.recent.storeModel()
            }} : {})
        };
    }
    saveCheckpoint(){
        const checkpoint = this.getCheckpoint();

        try {
            localStorage.setItem(
                checkpointKey,
                JSON.stringify(checkpoint)
            );
        } catch (error){
            console.error("Failed to save checkpoint:", error);
        }
    }
    update(){
        if (this.stageIndex == 0 || this.trainingFinished) {
            this.dashboard.update();
            return;
        }
        if (this.currentFrame >= trainingStages[this.stageIndex].framesPerGeneration){
            this.currentFrame = -1;
        }
        if (this.currentFrame == -1) {
            if (!this.sections.some(section => section.hasPendingEffects())) {
                this.trainNewModel()
                if (this.autoTraining && this.pendingStage === 0){
                    const completed = this.trainingHistory.filter(s => s.stageIndex === this.stageIndex).length;
                    if (completed >= autoTrainGenerations[this.stageIndex]){
                        if (this.stageIndex === trainingStages.length - 1){
                            this.autoTraining = false;
                            this.trainingFinished = true;
                            this.saveCheckpoint();
                            this.initializeTraining();
                            this.dashboard.update();
                            return;
                        }
                        this.pendingStage = this.stageIndex + 1;
                    }
                }
                if (this.pendingStage != 0){
                    this.stageIndex = this.pendingStage;
                    this.pendingStage = 0;
                    this.initializeInactiveInputs();
                    this.initializeInactiveOutputs();
                }
                this.prepareSelfPlay();
                this.saveCheckpoint();
                this.initializeTraining();
            }
        }
        for (const section of this.sections) {
            section.update(
                this.currentFrame,
                trainingStages[this.stageIndex]
            );
        }
        if (this.currentFrame >= 0) {
            this.currentFrame++;
        }
        this.dashboard.update();
    }
    getDirectionalGradient(output, action, reward, neutralAtZero = 0.9){
        return -reward * getDirectionalPolicy(output, this.policyTemperature, neutralAtZero).logDerivatives[action + 1];
    }
    getShootingGradient(output, action, reward){
        const epsilon = 1e-7;
        const p = Math.max(epsilon, Math.min(1 - epsilon, output));

        if (action === 1){
            return -reward / p;
        }

        return reward / (1 - p);
    }
    getPolicyGradients(outputs, experience, shootingScale){
        const stage = trainingStages[this.stageIndex];
        const actions = experience.action;
        const aimAdvantage = this.rewardBaselines.aim.apply(experience.state, experience.aimReturn);

        const rewardScale = Math.max(
            1,
            Math.abs(stage.hitReward),
            Math.abs(stage.missReward)
        );

        const projectileReward = experience.projectileReturn / rewardScale;
        const directionalReward = aimAdvantage + projectileReward;

        const canShoot = isShootingDecision(experience.state, stage.actionMask, stage.shootingRange);
        const shootingAdvantage = canShoot ? this.rewardBaselines.shooting.apply(experience.state, experience.shootingReward) : 0;

        const movementScale = (stage.movementRewardScale ?? 1) *
            (stage.movementActionFrames ?? 30);
        const movementNeutral = stage.movementNeutral ?? 0.25;
        // The outcome return affects movement, not the probability of a shot we
        // already know hit or missed. Preserve the existing aim/shoot credit.
        const combatSignal = (stage.combatWeight ?? 0) * (experience.combatReturn ?? 0);

        return [
            stage.actionMask[0] && experience.movementDecision
                ? this.getDirectionalGradient(
                    outputs[0], actions[0],
                    this.rewardBaselines.drive.apply(experience.state, experience.driveReward + combatSignal) * movementScale,
                    movementNeutral
                ) : 0,

            stage.actionMask[1] && experience.movementDecision
                ? this.getDirectionalGradient(
                    outputs[1], actions[1],
                    this.rewardBaselines.chassis.apply(experience.state, experience.chassisReward + combatSignal) * movementScale,
                    movementNeutral
                ) : 0,

            stage.actionMask[2]
                ? this.getDirectionalGradient(
                    outputs[2], actions[2], directionalReward
                ) : 0,

            canShoot
                ? this.getShootingGradient(
                    outputs[3],
                    actions[3],
                    shootingAdvantage * shootingScale
                ) : 0
        ];
    }
    updateBaseline(){
        for (const baseline of Object.values(this.rewardBaselines)){
            baseline.update();
        }
    }
    getTrainingStatistics(){
        let experienceCount = 0;
        let hits = 0;
        let misses = 0;
        let totalReward = 0;
        let totalAimError = 0;
        let targetsDestroyed = 0;
        let alignedTanks = 0;
        let looselyAlignedTanks = 0;
        let evaluatedTanks = 0;
        let pursuitAttempts = 0;
        let pursuitSuccesses = 0;
        let totalApproachDistance = 0;
        let approachEncounters = 0;
        let approachTargetsDestroyed = 0;
        let approachHits = 0;
        let approachShots = 0;
        let approachFrames = 0;
        let approachCloseFrames = 0;
        let duelCount = 0;
        let duelWins = 0;
        let duelLosses = 0;
        let duelDraws = 0;
        let duelSurvivors = 0;
        let duelDamageDealt = 0;
        let duelDamageTaken = 0;
        let combatReward = 0;
        let anchorCount = 0, anchorWins = 0, anchorDraws = 0;
        let recentCount = 0, recentWins = 0, recentDraws = 0;
        let scriptedCount = 0, scriptedWins = 0, scriptedDraws = 0;
        let retreatCount = 0, retreatKills = 0;
        const shootingRange = trainingStages[this.stageIndex].shootingRange;

        for (const section of this.sections){
            const isApproaching = section.target.behavior === "approach";
            const isAnchor = section.target.behavior === "selfPlayAnchor";
            const isRecent = section.target.behavior === "selfPlayRecent";
            const isScriptedDuel = section.target.behavior === "combatStationary" ||
                                   section.target.behavior === "combatApproach";
            const isDuel = isAnchor || isRecent || isScriptedDuel;
            if (isDuel){
                duelCount++;
                const selfDead = section.kaiTank.tank.dead;
                const targetDead = section.target.tank.dead;
                const win = targetDead && !selfDead;
                const loss = selfDead && !targetDead;
                const draw = !win && !loss;
                if (win) duelWins++;
                else if (loss) duelLosses++;
                else duelDraws++;

                if (isAnchor){
                    anchorCount++; anchorWins += Number(win); anchorDraws += Number(draw);
                } else if (isRecent){
                    recentCount++; recentWins += Number(win); recentDraws += Number(draw);
                } else {
                    scriptedCount++; scriptedWins += Number(win); scriptedDraws += Number(draw);
                }

                if (!selfDead) duelSurvivors++;
                duelDamageDealt += tankStartingHealth - section.target.tank.hp;
                duelDamageTaken += tankStartingHealth - section.kaiTank.tank.hp;
            }
            if (section.target.behavior === "retreat"){
                retreatCount++;
                if (section.target.tank.dead) retreatKills++;
            }
            if (isApproaching){
                approachEncounters++;
                if (section.target.tank.dead) approachTargetsDestroyed++;
            }

            if (!isApproaching && shootingRange !== undefined && section.initialTargetDistance > shootingRange){
                pursuitAttempts++;
                if (section.minimumTargetDistance <= shootingRange) pursuitSuccesses++;
                totalApproachDistance += section.initialTargetDistance - section.minimumTargetDistance;
            }
            if (section.target.tank.dead){
                targetsDestroyed++;
            }

            const lastExperience = section.experiences.at(-1);

            if (lastExperience){
                evaluatedTanks++;

                if (lastExperience.aimError <= 5 * Math.PI / 180){
                    alignedTanks++;
                }

                if (lastExperience.aimError <= 10 * Math.PI / 180){
                    looselyAlignedTanks++;
                }
            }

            for (const experience of section.experiences){
                experienceCount++;

                totalReward += experience.aimRewards +
                            experience.projRewards;
                combatReward += experience.combatReward ?? 0;

                totalAimError += experience.aimError;

                if (isApproaching){
                    approachFrames++;
                    if (getStateDistance(experience.state) < 8) approachCloseFrames++;
                    if (experience.results[1] === 2) approachHits++;
                    if (experience.results[1] === 1 || experience.results[1] === 2) approachShots++;
                }

                if (experience.results[1] === 2){
                    hits++;
                } else if (experience.results[1] === 1){
                    misses++;
                }
            }
        }

        const shots = hits + misses;

        return {
            stageIndex: this.stageIndex,
            stageName: trainingStages[this.stageIndex].name,
            generation: this.generation,
            experiences: experienceCount,
            shots: shots,
            hits: hits,
            misses: misses,
            hitRate: shots > 0 ? hits / shots : null,
            targetsDestroyed: targetsDestroyed,
            averageAimError: experienceCount > 0 ?
                totalAimError / experienceCount * 180 / Math.PI : null,
            averageReward: experienceCount > 0 ?
                totalReward / experienceCount : null,
            totalReward: totalReward,
            finalAlignmentRate: evaluatedTanks > 0 ? alignedTanks / evaluatedTanks : null,
            finalAlignmentRate10: evaluatedTanks > 0 ? looselyAlignedTanks / evaluatedTanks : null,
            pursuitAttempts,
            pursuitSuccesses,
            pursuitSuccessRate: pursuitAttempts > 0 ? pursuitSuccesses / pursuitAttempts : null,
            meanApproachDistance: pursuitAttempts > 0 ? totalApproachDistance / pursuitAttempts : null,
            approachEncounters,
            approachTargetsDestroyed,
            approachKillRate: approachEncounters > 0 ? approachTargetsDestroyed / approachEncounters : null,
            approachHits,
            approachShots,
            approachAccuracy: approachShots > 0 ? approachHits / approachShots : null,
            approachFrames,
            approachCloseFrames,
            approachCloseRate: approachFrames > 0 ? approachCloseFrames / approachFrames : null,
            duelCount,
            duelWins,
            duelLosses,
            duelDraws,
            duelWinRate: duelCount > 0 ? duelWins / duelCount : null,
            duelSurvivalRate: duelCount > 0 ? duelSurvivors / duelCount : null,
            duelDamageDealt,
            duelDamageTaken,
            combatReward,
            anchorGeneration: this.stageIndex === 7 ? this.selfPlay?.anchorGeneration : null,
            recentGeneration: this.stageIndex === 7 ? this.selfPlay?.recentGeneration : null,
            anchorCount, anchorWins, anchorDraws,
            anchorScore: anchorCount ? (anchorWins + 0.5 * anchorDraws) / anchorCount : null,
            recentCount, recentWins, recentDraws,
            recentScore: recentCount ? (recentWins + 0.5 * recentDraws) / recentCount : null,
            scriptedCount, scriptedWins, scriptedDraws,
            scriptedWinRate: scriptedCount ? scriptedWins / scriptedCount : null,
            retreatCount, retreatKills
        };
    }
    trainNewModel(){
        for (const section of this.sections) {
            section.calculateRewards(trainingStages[this.stageIndex]);
        }
        const statistics = this.getTrainingStatistics();
        this.trainingHistory.push(statistics);
        console.table([statistics]);
        let experienceCount = 0;
        let shootingDecisions = 0;
        const stage = trainingStages[this.stageIndex];

        for (const section of this.sections){
            for (const experience of section.experiences){
                experienceCount++;

                if (isShootingDecision(experience.state, stage.actionMask, stage.shootingRange)){
                    shootingDecisions++;
                }
            }
        }

        const shootingScale = shootingDecisions > 0
            ? experienceCount / shootingDecisions
            : 0;
        for (const section of this.sections) {
            for (const experience of section.experiences) {
                this.kai.calculate(experience.state);

                const gradients = this.getPolicyGradients(
                    this.kai.outputs,
                    experience,
                    shootingScale
                );

                this.kai.distributeError(gradients);
            }
        }
        this.kai.updateWB();
        this.updateBaseline();
        this.generation++
    }
}
class KAISectionTrainer{
    constructor(game, quadrantX, quadrantY){
        this.game = game;
        this.quadrantX = quadrantX;
        this.quadrantY = quadrantY;
        this.centerX = quadrantX * sectionSeparationDistance;
        this.centerY = quadrantY * sectionSeparationDistance;
        this.target = new ScriptedEnemy(this.game, false, [this.centerX, this.centerY]);
        this.kaiTank = new Enemy(this.game, false);
        this.kaiTank.setTarget(this.target.tank);
        this.target.setTarget(this.kaiTank.tank);
    }
    initializeTraining(kai, targetBehavior = "stationary", spawnRange = null, stage = {}, opponent = null){
        this.target.reset(targetBehavior, stage.opponentFireInterval);
        this.kaiTank.reset(spawnRange);
        this.target.peer = null;
        if (opponent){
            // Reuse the existing opponent tank; no new mesh, collider or tank-list entry.
            if (!this.peerController) this.peerController = new Enemy(this.game, false);
            const peer = this.peerController;
            peer.tank = this.target.tank;
            peer.target = this.kaiTank.tank;
            peer.kai = opponent;
            peer.policyTemperature = 1;
            peer.movementFrame = 0;
            peer.heldMovement = [0, 0];
            peer.movementDecision = false;
            peer.tank.turretPivot.rotation.y = randnum(-Math.PI, Math.PI);
            // Randomize which side occupies the centre versus offset spawn.
            if (Math.random() < 0.5){
                const own = this.kaiTank.tank;
                const ppm = this.game.pixelPerMeter;
                const ownPos = [own.obj.position.x / ppm, own.obj.position.z / ppm];
                const otherPos = [peer.tank.obj.position.x / ppm, peer.tank.obj.position.z / ppm];
                own.setPosition(otherPos);
                peer.tank.setPosition(ownPos);
                own.updateProjection();
                peer.tank.updateProjection();
            }
            this.target.peer = peer;
        }
        if (targetBehavior === "retreat" || targetBehavior === "approach" ||
            targetBehavior === "combatStationary" || targetBehavior === "combatApproach"){
            this.target.faceTarget(targetBehavior === "retreat");
        }
        this.initialTargetDistance = this.getTargetDistance();
        this.minimumTargetDistance = this.initialTargetDistance;
        this.kaiTank.kai = kai;
        this.experiences = [];
        this.aimError = this.getAimError();
        this.previousOwnHP = this.kaiTank.tank.hp;
        this.previousTargetHP = this.target.tank.hp;
    }
    hasPendingEffects(){
        for (const tank of [this.target.tank, this.kaiTank.tank]){
            if (tank.projectiles.length > 0){
                return true;
            }

            if (tank.dead && (tank.explosion == null || !tank.explosion.dead)){
                return true;
            }
        }

        return false;
    }
    update(currentFrame, stage){
        if (this.target.tank.dead || this.kaiTank.tank.dead || currentFrame === -1){
            for (const tank of [this.target.tank, this.kaiTank.tank]){
                tank.updateProjectiles();
                if (tank.dead && (tank.explosion == null || !tank.explosion.dead)){
                    tank.updateState();
                }
            }
        } else if (this.target.peer){
            // Both policies decide before either tank advances physics.
            const peer = this.target.peer;
            const createdProjectile = this.kaiTank.prepareAction(stage.actionMask, stage);
            peer.prepareAction(stage.actionMask, stage);
            // Alternate physics update order to avoid systematic first-mover bias.
            if ((currentFrame + this.quadrantX + this.quadrantY) % 2 === 0){
                this.kaiTank.tank.update();
                peer.tank.update();
            } else {
                peer.tank.update();
                this.kaiTank.tank.update();
            }
            this.minimumTargetDistance = Math.min(this.minimumTargetDistance, this.getTargetDistance());
            this.experiences.push(new KAIActionExperience(
                currentFrame, this, createdProjectile,
                [...this.kaiTank.kai_input], [...this.kaiTank.kai_actions],
                this.kaiTank.movementDecision
            ));
        } else {
            this.target.update();
            // The scripted opponent may have killed KAI during its update.
            // Do not record stale state/actions for a tank that cannot act.
            if (!this.kaiTank.tank.dead && !this.target.tank.dead){
                const createdProjectile = this.kaiTank.update(stage.actionMask, stage);
                this.minimumTargetDistance = Math.min(this.minimumTargetDistance, this.getTargetDistance());
                this.experiences.push(
                    new KAIActionExperience(
                        currentFrame,
                        this,
                        createdProjectile,
                        [...this.kaiTank.kai_input],
                        [...this.kaiTank.kai_actions],
                        this.kaiTank.movementDecision
                    )
                );
            }
        }

        for (const experience of this.experiences) experience.update();

        // Attribute damage to the latest real decision, including delayed
        // projectile impacts while the encounter is resolving.
        const ownHP = this.kaiTank.tank.hp;
        const targetHP = this.target.tank.hp;
        const last = this.experiences.at(-1);
        if (last){
            last.damageTaken += Math.max(0, this.previousOwnHP - ownHP);
            last.damageDealt += Math.max(0, this.previousTargetHP - targetHP);
        }
        this.previousOwnHP = ownHP;
        this.previousTargetHP = targetHP;
    }
    updateRewardsReturn(stage = {}) {
        let aimReturn = 0;
        let projectileReturn = 0;
        let combatReturn = 0;

        for (let i = this.experiences.length - 1 ; i >= 0; i--) {
            aimReturn = this.experiences[i].aimRewards + aimReturnGamma * aimReturn;
            projectileReturn = this.experiences[i].projRewards + projectileReturnGamma * projectileReturn;
            this.experiences[i].aimReturn = aimReturn;
            this.experiences[i].projectileReturn = projectileReturn;
            combatReturn = this.experiences[i].combatReward + (stage.combatGamma ?? 0) * combatReturn;
            this.experiences[i].combatReturn = combatReturn;
            this.experiences[i].rewards = aimReturn + projectileReturn;
        }
    }
    calculateRewards(stage){
        const last = this.experiences.at(-1);
        if (last && stage.combatWeight !== undefined){
            const selfDead = this.kaiTank.tank.dead;
            const targetDead = this.target.tank.dead;
            last.combatOutcome = targetDead && !selfDead ? 1
                : selfDead && !targetDead ? -1 : 0;
        }

        for (const experience of this.experiences){
            experience.updateRewards(stage);
        }

        this.updateRewardsReturn(stage);
    }
    getTargetDistance(){
        const dx = this.target.tank.obj.position.x - this.kaiTank.tank.obj.position.x;
        const dz = this.target.tank.obj.position.z - this.kaiTank.tank.obj.position.z;
        return Math.hypot(dx, dz) / this.game.pixelPerMeter;
    }
    getAimError() {
        const dx = this.target.tank.obj.position.x - this.kaiTank.tank.obj.position.x;
        const dz = this.target.tank.obj.position.z - this.kaiTank.tank.obj.position.z;

        const targetAngle = Math.atan2(dx, dz);
        const turretAngle = this.kaiTank.tank.turretPivot.rotation.y + this.kaiTank.tank.rotation;

        let error = targetAngle - turretAngle;

        error = Math.atan2(Math.sin(error), Math.cos(error));

        return Math.abs(error);
    }
}

class KAIActionExperience{
    constructor(currentFrame, trainer, projectile, state, action, movementDecision = false){
        this.currentFrame = currentFrame;
        this.projectile = projectile;
        this.state = state;
        this.action = action;
        this.movementDecision = movementDecision;
        this.damageTaken = 0;
        this.damageDealt = 0;
        this.combatOutcome = 0;
        this.results = this.getResults(trainer)
    }
    update(){
        if ((this.projectile != null) && (!this.projectile.flying)) {
            if (this.projectile.hit) {
                this.results[1] = 2;
            } else {
                this.results[1] = 1;
            }
            this.projectile = null;
        }
    }
    getResults(trainer){
        // [Aim Improvements, Projectile Result]
        // Aim Improvements

        const aimImprovements = trainer.aimError - trainer.getAimError()
        trainer.aimError = trainer.getAimError()
        this.aimError = trainer.aimError;

        // Projectile Result: null: does not exist 0: still flying 1: didnt hit, 2: hit target\
        if (this.projectile == null){
            return [aimImprovements, null]
        }
        return [aimImprovements, 0]// and more
    }
    updateRewards(stage){
        this.driveReward = 0;
        this.chassisReward = 0;
        this.combatReward = stage.combatWeight !== undefined
            ? ((this.damageDealt ?? 0) - (this.damageTaken ?? 0)) / projectileDamage +
              2 * (this.combatOutcome ?? 0)
            : 0;
        if (stage.movementRewardScale !== undefined && this.movementDecision){
            const distance = getStateDistance(this.state);
            const bearing = Math.atan2(this.state[0], this.state[1]);
            const [drive, turn] = this.action;
            const desired = distance > 30 ? 1 : distance < 15 ? -1 : 0;

            this.driveReward = desired === 0
                ? (drive === 0 ? 0.25 : 0)
                : drive * Math.cos(bearing) * desired;

            if (stage.rangeControl){
                // Positive when the target is moving away, negative when approaching.
                const radialVelocity = maxVelocity * (
                    this.state[2] * Math.cos(bearing) + this.state[3] * Math.sin(bearing)
                );
                const desired = Math.max(-1, Math.min(1, (distance - 25) / 8 + radialVelocity / 1.5));
                this.driveReward = drive * Math.cos(bearing) * desired +
                    (drive === 0 ? 0.25 * (1 - Math.abs(desired)) : 0);

                if (distance < 25) this.driveReward *= 1.5;
            }

            this.chassisReward = Math.abs(bearing) < Math.PI / 18
                ? (turn === 0 ? 0.25 : 0)
                : -turn * Math.max(-1, Math.min(1, bearing / (Math.PI / 4)));
        }

        // Normalized aim improvement
        const aimImprovement = Math.max(
            -1,
            Math.min(1, this.results[0] / turretRotationSpeed)
        );

        this.aimRewards = aimImprovement * stage.aimRewardMultiplier;
        if (this.aimError <= stage.alignmentTolerance && this.action[2] === 0){
            this.aimRewards += stage.alignmentReward;
        }
        // Projectile Result Rewards
        this.projRewards = 0;
        if (this.results[1] == 1) {
            this.projRewards += stage.missReward;
        } else if (this.results[1] == 2) {
            this.projRewards += stage.hitReward;
        }
        this.rewards = this.aimRewards + this.projRewards;
        this.shootingReward = 0;
        if (this.results[1] === 1) {
            this.shootingReward = -1;
        } else if (this.results[1] === 2) {
            this.shootingReward = 1;
        }
    }
}
///////////////////////////////////////////////////////////////////////////////////////////////////
//                                   End of Training Materials                                   //
///////////////////////////////////////////////////////////////////////////////////////////////////

function updateTankGunElevation(tank, target){
    const targetPosition = new THREE.Vector3();
    target.turretPivot.getWorldPosition(targetPosition);

    tank.turretPivot.worldToLocal(targetPosition);

    const offset = targetPosition.sub(tank.gunPivot.position);

    const horizontalDistance = Math.hypot(offset.x, offset.z);

    tank.gunPivot.rotation.x =
        -Math.atan2(offset.y, horizontalDistance);
}
function hasClearShot(tank, target){
    const start = new THREE.Vector3();
    const end = new THREE.Vector3();

    tank.turretPivot.getWorldPosition(start);
    target.turretPivot.getWorldPosition(end);

    const distance = start.distanceTo(end);
    const stepSize = 0.5 * tank.pixelPerMeter;
    const steps = Math.max(2, Math.ceil(distance / stepSize));

    const position = new THREE.Vector3();

    for (let i = 1; i < steps; i++){
        position.lerpVectors(start, end, i / steps);

        if (tank.terrain.heightAt(position.x, position.z) >= position.y){
            return 0;
        }
    }

    return 1;
}

class ScriptedEnemy{
    constructor(game,showHitbox, startPosition = playerStartPosition){
        this.game=game;
        this.tank=new Tank(this.game,this.game.terrain,physicsSettings,startPosition,showHitbox);
        this.controls = [false,false,false,false,false,false,false];
    }
    reset(behavior = "stationary", fireInterval = 2.25){
        this.tank.reset();
        this.behavior = behavior;
        this.fireInterval = fireInterval;
        this.fireCooldown = fireInterval;
        if (this.isCombatOpponent()){
            this.tank.turretPivot.rotation.y = randnum(-Math.PI, Math.PI);
        }

        if (behavior === "circle"){
            this.turnDirection =
                Math.random() < 0.5 ? -1 : 1;

            const angle = randnum(-Math.PI, Math.PI);

            this.tank.rotation = angle;

            this.tank.yawQuat.setFromAxisAngle(
                new THREE.Vector3(0, 1, 0),
                angle
            );

            this.tank.finalQuat.copy(this.tank.yawQuat);
            this.tank.updateProjection();
        }
    }
    setTarget(target){
        this.target=target;
    }
    faceTarget(away = false){
        const dx = this.target.obj.position.x - this.tank.obj.position.x;
        const dz = this.target.obj.position.z - this.tank.obj.position.z;
        const direction = away ? -1 : 1;
        const angle = Math.atan2(direction * dx, direction * dz);
        this.tank.rotation = angle;
        this.tank.yawQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle);
        this.tank.finalQuat.copy(this.tank.yawQuat);
        this.tank.updateProjection();
    }
    isCombatOpponent(){
        return this.behavior === "combatStationary" || this.behavior === "combatApproach";
    }
    getScriptedControls(){
        if (this.isCombatOpponent()){
            const dx = this.target.obj.position.x - this.tank.obj.position.x;
            const dz = this.target.obj.position.z - this.tank.obj.position.z;
            const distance = Math.hypot(dx, dz) / this.game.pixelPerMeter;
            const bearing = Math.atan2(dx, dz);
            const chassisError = Math.atan2(
                Math.sin(bearing - this.tank.rotation),
                Math.cos(bearing - this.tank.rotation)
            );
            const angle = bearing - this.tank.rotation - this.tank.turretPivot.rotation.y;
            const aimError = Math.atan2(Math.sin(angle), Math.cos(angle));
            const moving = this.behavior === "combatApproach";
            return [
                moving && distance > 20 && Math.abs(chassisError) < Math.PI / 4 &&
                    this.tank.velocity.length() < 2,
                false,
                moving && chassisError < -0.12,
                moving && chassisError > 0.12,
                aimError < -0.025,
                aimError > 0.025,
                !this.target.dead && this.tank.armed && this.fireCooldown <= 0 &&
                    Math.abs(aimError) <= 0.07 && distance <= projectileRenderDistance &&
                    hasClearShot(this.tank, this.target)
            ];
        }
        if (this.behavior === "approach"){
            const dx = this.target.obj.position.x - this.tank.obj.position.x;
            const dz = this.target.obj.position.z - this.tank.obj.position.z;
            const angle = Math.atan2(dx, dz) - this.tank.rotation;
            const error = Math.atan2(Math.sin(angle), Math.cos(angle));
            return [
                Math.abs(error) < Math.PI / 4 && this.tank.velocity.length() < 2,
                false,
                error < -0.12,
                error > 0.12,
                false,
                false,
                false
            ];
        }
        if (this.behavior === "retreat"){
            return [this.tank.velocity.length() < 1.5, false, false, false, false, false, false];
        }
        if (this.behavior === "circle"){
            return [
                true,
                false,
                this.turnDirection === 1,
                this.turnDirection === -1,
                false,
                false,
                false
            ];
        }

        return [false, false, false, false, false, false, false];
    }
    update(){
        this.tank.updateState()
        if (!this.tank.dead) {
            if (this.isCombatOpponent()){
                this.fireCooldown = Math.max(0, this.fireCooldown - this.game.time);
            }
            this.controls = this.getScriptedControls();
            if (this.controls[0]){
                this.tank.forwards()
            }
            if (this.controls[1]){
                this.tank.backwards()
            }
            if (this.controls[2]){
                this.tank.right()
            }
            if (this.controls[3]){
                this.tank.left()
            }
            if (this.controls[4]){
                this.tank.turretRight()
            }
            if (this.controls[5]){
                this.tank.turretLeft()
            }
            if (this.isCombatOpponent()) updateTankGunElevation(this.tank, this.target);
            if (this.controls[6]){
                if (this.tank.shoot()) this.fireCooldown = this.fireInterval;
            }
        }
        this.tank.update()
    }
};

class Enemy{
    constructor(game,showHitbox){
        this.game=game;
        this.showHitbox = showHitbox;
        this.kai_input = [0,0,0,0,0,0,0,0,0];
        this.kai_actions = [0,0,0,0]
        this.movementFrame = 0;
        this.heldMovement = [0, 0];
        this.movementDecision = false;
        this.smoothedOutputs = null;
        this.kai = new KAI()
    }
    setTarget(target){
        this.target = target;
        const targetX = this.target.obj.position.x / this.game.pixelPerMeter;
        const targetZ = this.target.obj.position.z / this.game.pixelPerMeter;

        const startPosition = [
            targetX + randnum(-enemyspawnrange, enemyspawnrange),
            targetZ + randnum(-enemyspawnrange, enemyspawnrange)
        ];
        this.tank = new Tank(
            this.game,
            this.game.terrain,
            physicsSettings,
            startPosition,
            this.showHitbox
        );

        this.tank.updateProjection();
    }
    reset(spawnRange = null){
        const targetX = this.target.obj.position.x / this.game.pixelPerMeter;
        const targetZ = this.target.obj.position.z / this.game.pixelPerMeter;

        let startPosition;
        if (spawnRange !== null){
            const angle = randnum(-Math.PI, Math.PI);
            const distance = randnum(spawnRange[0], spawnRange[1]);
            startPosition = [
                targetX + Math.sin(angle) * distance,
                targetZ + Math.cos(angle) * distance
            ];
        } else {
            startPosition = [
                targetX + randnum(-enemyspawnrange, enemyspawnrange),
                targetZ + randnum(-enemyspawnrange, enemyspawnrange)
            ];
        }

        this.tank.reset(startPosition)
        this.movementFrame = 0;
        this.heldMovement = [0, 0];
        this.movementDecision = false;
        this.smoothedOutputs = null;
        this.tank.turretPivot.rotation.y = randnum(-Math.PI, Math.PI);
    }
    updateGunElevation(){
        updateTankGunElevation(this.tank, this.target);
    }
    getTurretRaycast(){
        return hasClearShot(this.tank, this.target);
    }
    getKAIInputs() {
        // Direction vectors of the tank
        const forward = new THREE.Vector3(0, 0, 1);
        const right = new THREE.Vector3(1, 0, 0);

        forward.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.tank.rotation);
        right.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.tank.rotation);

        // Target position relative to tank
        const targetRelative = new THREE.Vector3()
            .subVectors(this.target.obj.position, this.tank.obj.position);

        // Convert target position from world space to tank-local space
        const targetX = targetRelative.dot(right);
        const targetZ = targetRelative.dot(forward);

        // Convert target tank velocity from world space to tank-local space
        const targetForwardVelocity = this.target.velocity.dot(forward);
        const targetSidewaysVelocity = this.target.velocity.dot(right);

        // Convert tank velocity from world space to tank-local space
        const forwardVelocity = this.tank.velocity.dot(forward);
        const sidewaysVelocity = this.tank.velocity.dot(right);

        // Turret angle relative to tank between -PI and PI
        const turretRelativeAngle = Math.atan2(
            Math.sin(this.tank.turretPivot.rotation.y),
            Math.cos(this.tank.turretPivot.rotation.y)
        );

        const targetAngle = Math.atan2(targetX, targetZ);

        const signedAimError = Math.atan2(
            Math.sin(targetAngle - turretRelativeAngle),
            Math.cos(targetAngle - turretRelativeAngle)
        );

        if (this.tank.armed){
            var reloadProgress = 1
        } else {
            var reloadProgress = (projectileReloadTime - this.tank.reload) / projectileReloadTime
        }

        return [
            targetX / (this.game.pixelPerMeter * enemyspawnrange),
            targetZ / (this.game.pixelPerMeter * enemyspawnrange),
            targetForwardVelocity / maxVelocity,
            targetSidewaysVelocity / maxVelocity,
            forwardVelocity / maxVelocity,
            sidewaysVelocity / maxVelocity,
            this.tank.angVelY / maxAngVel,
            signedAimError / Math.PI,
            reloadProgress,
            this.getTurretRaycast()
        ];
    }
    getStochasticProbabilities(x, neutralAtZero = 0.9){
        return getDirectionalPolicy(x, this.policyTemperature ?? 1, neutralAtZero).probabilities;
    }
    getStochasticAction(x, neutralAtZero = 0.9){
        const stochasticProbability = this.getStochasticProbabilities(x, neutralAtZero);
        let ran = Math.random();
        if (ran < stochasticProbability[0]) { // left
            return -1;
        } else if (ran < stochasticProbability[0] + stochasticProbability[1]) { // neutral
            return 0;
        }// right
        return 1;
    }
    getActions(kaiOutputs, actionMask, stage = {}, continuousTurret = false) {
        const movementFrames = stage.movementActionFrames ?? 30;
        const movementNeutral = stage.movementNeutral ?? 0.25;
        this.movementDecision = this.movementFrame % movementFrames === 0;

        if (this.movementDecision){
            this.heldMovement = [
                actionMask[0] ? this.getStochasticAction(kaiOutputs[0], movementNeutral) : 0,
                actionMask[1] ? this.getStochasticAction(kaiOutputs[1], movementNeutral) : 0
            ];
        }
        this.movementFrame++;

        return [
            actionMask[0] ? this.heldMovement[0] : 0,
            actionMask[1] ? this.heldMovement[1] : 0,
            actionMask[2] ? (continuousTurret ? kaiOutputs[2] : this.getStochasticAction(kaiOutputs[2])) : 0,
            isShootingDecision(this.kai_input, actionMask, stage.shootingRange)
                ? (Math.random() < kaiOutputs[3] ? 1 : 0) : 0
        ];
    }
    getGameplayActions(kaiOutputs, actionMask, stage){
        // Smooth signed controls, not the probability of firing.
        if (this.smoothedOutputs === null){
            this.smoothedOutputs = [...kaiOutputs];
        }

        for (let i = 0; i < 3; i++){
            const timeConstant = i === 2 ? 0.02 : 0.08;
            const alpha = 1 - Math.exp(-this.game.time / timeConstant);
            this.smoothedOutputs[i] += alpha * (kaiOutputs[i] - this.smoothedOutputs[i]);
        }
        this.smoothedOutputs[3] = kaiOutputs[3];

        return this.getActions(this.smoothedOutputs, actionMask, stage, true);
    }
    prepareAction(actionMask = [true, true, true, true], stage = {}){
        let createdProjectile = null;
        this.tank.updateState()
        if (!this.tank.dead && (this.game.mode === "training" || !this.target.dead)) {
            this.kai_input = this.getKAIInputs();
            this.kai.calculate(this.kai_input);
            this.kai_actions = this.game.mode !== "training" && smoothKAIOutputs
                ? this.getGameplayActions(this.kai.outputs, actionMask, stage)
                : this.getActions(this.kai.outputs, actionMask, stage);
            if (this.kai_actions[0] == 1){
                this.tank.forwards()
            }
            if (this.kai_actions[0] == -1){
                this.tank.backwards()
            }
            if (this.kai_actions[1] == 1){
                this.tank.right()
            }
            if (this.kai_actions[1] == -1){
                this.tank.left()
            }
            if (this.kai_actions[2] > 0){
                this.tank.turretRight(this.kai_actions[2])
            }
            if (this.kai_actions[2] < 0){
                this.tank.turretLeft(-this.kai_actions[2])
            }
            this.updateGunElevation();         
            if (this.kai_actions[3] == 1){
                createdProjectile = this.tank.shoot();
            }
        }
        return createdProjectile;
    }
    update(actionMask = [true, true, true, true], stage = {}){
        const createdProjectile = this.prepareAction(actionMask, stage);
        this.tank.update();
        return createdProjectile;
    }
};

class Player{
    constructor(game){
        this.game=game;
        this.tank=new Tank(this.game,this.game.terrain,physicsSettings,playerStartPosition,false);
        this.turretPivot = this.tank.turretPivot
        this.gunPivot = this.tank.gunPivot
        
        // Shooting Camera Arm
        this.cameraShootArm= new THREE.Object3D();
        this.cameraShootArm.position.set(0,58,10);
        this.cameraShootArm.rotation.y=Math.PI;
        this.gunPivot.add(this.cameraShootArm);
        // Camera Pivot
        this.cameraPivot= new THREE.Object3D();
        this.turretPivot.add(this.cameraPivot)
        // Camera Arm
        this.cameraArm = new THREE.Object3D();
        this.cameraXi=0
        this.cameraYi=500
        this.cameraZi=-1500
        this.cameraArm.position.set(this.cameraXi,this.cameraYi,this.cameraZi); 
        this.cameraArm.rotation.y=Math.PI;
        this.cameraPivot.add(this.cameraArm);
        
    }
    update(){
        if (this.game.mode === "playing"){
            if ((this.game.keySCam) || (this.game.keySKCam)) {
                this.cameraShootArm.add(this.game.camera.camera)
            } else {
                this.cameraArm.add(this.game.camera.camera)
            }
        }
        this.tank.updateState()
        if (this.tank.dead){
            this.tank.update();
            return;
        }
        if (this.game.keyShoot){
            this.tank.shoot();
        }
        if (this.game.keyFwd){
            this.tank.forwards()
        }
        if (this.game.keyBwd){
            this.tank.backwards()
        }
        if (this.game.keyRight){
            this.tank.right()
        }
        if (this.game.keyLeft){
            this.tank.left()
        }
        this.tank.update()
    }
};

class Tank{
    constructor(game,terrain,settings,startPosition,showHitbox){
        this.game=game
        this.maxHp = tankStartingHealth;
        this.hp = this.maxHp;
        this.dead = false;
        this.explosion = null;

        this.game.tankList.push(this);

        // Projectiles
        this.armed=false;
        this.reload=projectileReloadTime;
        this.projectiles=[];

        // Chassis
        this.mass=settings[0];
        this.chassisL=settings[1]
        this.chassisW=settings[2]
        this.chassisH=settings[3]
        this.objL=settings[4]
        this.objW=settings[5]
        this.objH=settings[6]
        this.obj= new THREE.Object3D();
        this.game.scene.add(this.obj)
        //Hitbox
        if (showHitbox) {
            this.hitbox = new THREE.Mesh(
                new THREE.SphereGeometry(tankHitboxRadius, 32, 16),
                new THREE.MeshBasicMaterial({
                    color: 0xff0000,
                    transparent: true,
                    opacity: 0.25,
                    depthWrite: false
                })
            );
            this.obj.add(this.hitbox);
        }
        
        // Track Sound
        this.trackSound = new THREE.PositionalAudio(this.game.camera.listener);
        this.trackFade = false;
        this.obj.add(this.trackSound);
        this.game.audioLoader.load("/assets/trackSound.mp3", (buffer) => {
            this.trackSound.setBuffer(buffer);
            this.trackSound.setRefDistance(2 * this.pixelPerMeter);   // distance where volume is “normal”
            this.trackSound.setVolume(0.7);
        });
        this.accSound = new THREE.PositionalAudio(this.game.camera.listener);
        this.accFade = false;
        this.obj.add(this.accSound);
        this.game.audioLoader.load("/assets/acc.mp3", (buffer) => {
            this.accSound.setBuffer(buffer);
            this.accSound.setRefDistance(2 * this.pixelPerMeter);   // distance where volume is “normal”
            this.accSound.setVolume(1.0);
        });
        this.decSound = new THREE.PositionalAudio(this.game.camera.listener);
        this.decFade = false;
        this.obj.add(this.decSound);
        this.game.audioLoader.load("/assets/decSound.mp3", (buffer) => {
            this.decSound.setBuffer(buffer);
            this.decSound.setRefDistance(2 * this.pixelPerMeter);   // distance where volume is “normal”
            this.decSound.setVolume(1.0);
        });
        // Turret Pivot
        this.turretPivot= new THREE.Object3D();
        this.turretPivot.position.set(0, 210, 39)
        this.obj.add(this.turretPivot)
        // Turret
        this.turret= new THREE.Object3D();
        this.turretPivot.add(this.turret);
        // Gun Pivot
        this.gunPivot= new THREE.Object3D();
        this.gunPivot.position.set(0,58,235);
        this.turretPivot.add(this.gunPivot)
        // Gun
        this.gun= new THREE.Object3D();
        this.gunPivot.add(this.gun);
        // Track Sound
        this.fireSound = new THREE.PositionalAudio(this.game.camera.listener);
        this.gunPivot.add(this.fireSound);
        this.game.audioLoader.load("/assets/firing.mp3", (buffer) => {
            this.fireSound.setBuffer(buffer);
            this.fireSound.setRefDistance(2 * this.pixelPerMeter);   // distance where volume is “normal”
            this.fireSound.setVolume(1.0);
        });

        this.modelsLoaded = 0;
        this.loadModels();

        this.cosf=settings[7]
        this.codf=settings[8]
        this.g=settings[9]
        this.accuracy=1
        this.terrain=terrain
        this.pixelPerMeter=this.game.pixelPerMeter

        this.forces=[0,0,0]
        this.acceleration=[0,0,0]
        this.velocity=new THREE.Vector3(0,0,0)
        this.totalVelocity = 0;
        this.prevVelocity = 0;

        this.torqueY=0
        this.angAccY=0
        this.inertiaY = this.mass * ( (this.objW*this.objW + this.objL*this.objL) / 12 );
        this.prevAngVel = 0;
        this.angVelY=0
        this.rotation=0

        this.startPosition=startPosition;
        this.setPosition(startPosition);
        this.yawQuat = new THREE.Quaternion();
        this.tiltQuat = new THREE.Quaternion();
        this.finalQuat = this.yawQuat.clone().multiply(this.tiltQuat);

        this.updateState()
    }
    setPosition(position) {
        this.obj.position.set(
            position[0] * this.pixelPerMeter,
            0,
            position[1] * this.pixelPerMeter
        );
    }
    createWreck(){
        // Copy only the loaded model branches, never live audio, impact
        // particles, hitboxes or other children attached to the tank.
        const wreck = this.obj.clone(false);
        const turretPivot = this.turretPivot.clone(false);
        const gunPivot = this.gunPivot.clone(false);
        wreck.add(this.chassisModel.clone(true));
        wreck.add(turretPivot);
        turretPivot.add(this.turret.clone(true));
        turretPivot.add(gunPivot);
        gunPivot.add(this.gun.clone(true));
        return wreck;
    }
    clearEffects(){
        for (const projectile of this.projectiles) projectile.dispose();
        this.projectiles = [];
        this.explosion?.dispose();
        this.explosion = null;
        this.stopSounds();
    }
    stopSounds(){
        for (const sound of [this.trackSound, this.accSound, this.decSound, this.fireSound]){
            clearTimeout(sound.fadeTimer);
            if (sound.isPlaying) sound.stop();
            sound.gain.gain.cancelScheduledValues(sound.context.currentTime);
        }
        this.trackSound.setVolume(0.7);
        this.accSound.setVolume(1);
        this.decSound.setVolume(1);
        this.trackFade = this.accFade = this.decFade = false;
    }
    reset(position = this.startPosition, maxHp = tankStartingHealth) {
        this.clearEffects();
        this.lastHitBy = null;
        // Health
        this.maxHp = maxHp;
        this.hp = this.maxHp;
        this.dead = false;
        this.explosion = null;

        // Reload
        this.armed = false;
        this.reload = projectileReloadTime;
        this.projectiles=[];//

        // Linear movement
        this.forces = [0,0,0];
        this.acceleration = [0,0,0];
        this.velocity.set(0,0,0);
        this.totalVelocity = 0;
        this.prevVelocity = 0;

        // Angular movement
        this.torqueY = 0;
        this.angAccY = 0;
        this.prevAngVel = 0;
        this.angVelY = 0;
        this.rotation = 0;

        // Position and orientation
        this.setPosition(position)

        this.yawQuat.identity();
        this.tiltQuat.identity();
        this.finalQuat.identity();

        this.obj.quaternion.identity();
        this.turretPivot.rotation.set(0,0,0);
        this.gunPivot.rotation.set(0,0,0);

        this.updateProjection();
        this.updateState();
    }
    hit(attacker = null) {
        if (this.dead) return false;
        this.lastHitBy = attacker;
        if (this.hp <= projectileDamage) {
            this.hp = 0;
            this.dead = true;
            this.updateState();
            return true;
        } else {
            this.hp -= projectileDamage;
            return false;
        }
    }
    loadModels(){
        this.game.loader.load("/assets/chassis.glb", (gltf) => {
            gltf.scene.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                    if (child.material) {
                        child.material.needsUpdate = true;
                    }
                }
            });
            this.chassisModel = gltf.scene;
            this.obj.add(this.chassisModel);
            this.modelsLoaded++;
        });
        this.game.loader.load("/assets/turret.glb", (gltf) => {
            gltf.scene.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                    if (child.material) {
                        child.material.needsUpdate = true;
                    }
                }
            });
            this.turret.add(gltf.scene);
            this.modelsLoaded++;
        });
        this.game.loader.load("/assets/gun.glb", (gltf) => {
            gltf.scene.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                    if (child.material) {
                        child.material.needsUpdate = true;
                    }
                }
            });
            this.gun.add(gltf.scene);
            this.modelsLoaded++;
        });
    }
    isReady(){
        return this.modelsLoaded === 3 &&
            [
                this.trackSound,
                this.accSound,
                this.decSound,
                this.fireSound
            ].every(sound => Boolean(sound.buffer));
    }
    update(){
        if (!this.dead){
            this.updatePosition()
            this.updateProjection()
            this.handleProjectiles()
        }
        this.updateProjectiles()
    }
    handleProjectiles(){
        if (!this.armed){
            this.reload-=this.game.time
        }
        if (this.reload<=0) {
            this.reload=projectileReloadTime
            this.armed=true
        }
    }
    updateProjectiles(){
        for (let i = 0; i < this.projectiles.length; i++){
            this.projectiles[i].update()
            if (this.projectiles[i].dead) {
                this.projectiles.splice(i, 1);
                i--;
            }
        }
    }
    shoot(){
        if (this.armed){
            this.armed=false
            var gunRotation= new THREE.Quaternion();
            this.gunPivot.getWorldQuaternion(gunRotation);
            var gunPosition= new THREE.Vector3();
            this.gunPivot.getWorldPosition(gunPosition);
            const projectile = new Projectile(this,gunRotation,gunPosition);
            this.projectiles.push(projectile);
            this.fireSound.play();
            return projectile;
        }
        return null;
    }
    updateState(){
        if (this.dead) {
            if (this.explosion == null) {
                this.explosion = new Explosion(this.game, this.game.scene, this.obj.position.clone(),
                    this.game.mode === "playing" || this.game.mode === "gameover");
            } else {
                this.explosion.update();
            }
        } else {
            this.torqueY = 0
            this.forces=[0,0,0]
            if ((this.velocity.x==0)&&(this.velocity.z==0)&&(this.angVelY==0)){
                this.cFriction=this.cosf;
            } else {
                this.cFriction=this.codf;
            }
            this.forward = new THREE.Vector3(0, 0, tractionForceRatio*this.mass*this.g);
            this.forward.applyEuler(new THREE.Euler(0,this.rotation,0));
        }
    }
    forwards(){
        this.forces[0]+=this.forward.x
        this.forces[2]+=this.forward.z
    }
    backwards(){
        this.forces[0]-=this.forward.x
        this.forces[2]-=this.forward.z
    }
    right(){
        this.torqueY -= tractionForceRatio*this.mass*this.g*(this.objW/2);
    }
    left(){
        this.torqueY += tractionForceRatio*this.mass*this.g*(this.objW/2);
    }
    turretRight(strength = 1){
        this.turretPivot.rotation.y -= turretRotationSpeed * strength;
    }
    turretLeft(strength = 1){
        this.turretPivot.rotation.y += turretRotationSpeed * strength;
    }
    updatePosition(){
        //Linear
        this.prevVelocity = this.totalVelocity
        this.acceleration=[this.forces[0]/this.mass,0,this.forces[2]/this.mass]
        this.velocity.x += this.acceleration[0]*this.game.time
        this.velocity.z += this.acceleration[2]*this.game.time
        //friction
        if (this.velocity.length()>this.cFriction*this.g*this.game.time){
            this.velocity.addScaledVector(this.velocity, -this.cFriction*this.g*this.game.time/this.velocity.length());
        } else {
            this.velocity.set(0,0,0)
        }

        if (this.velocity.length()>maxVelocity){
            this.velocity.setLength(maxVelocity)
        }
        this.totalVelocity = this.velocity.length();
        this.obj.position.x+=this.velocity.x*this.game.time*this.pixelPerMeter
        this.obj.position.z+=this.velocity.z*this.game.time*this.pixelPerMeter

        //Angular
        this.prevAngVel = this.angVelY
        this.angAccY=this.torqueY/this.inertiaY
        this.angVelY+=this.angAccY*this.game.time
        //Friction
        if (Math.abs(this.angVelY)>(this.objW/2)*this.cFriction*(this.mass/this.inertiaY)*this.g*this.game.time){
            this.angVelY-=Math.sign(this.angVelY)*(this.objW/2)*this.cFriction*(this.mass/this.inertiaY)*this.g*this.game.time
        } else {
            this.angVelY=0
        }
        
        this.angVelY = Math.max(-maxAngVel, Math.min(maxAngVel,this.angVelY))
        
        this.rotation+=this.angVelY*this.game.time
        this.yawQuat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.angVelY * this.game.time));
        this.handleTrackSounds();
    }
    handleTrackSounds(){
        //track sounds
        if ((!this.trackSound.isPlaying) && ((this.totalVelocity > trackSoundLimit + 0.3) || (Math.abs(this.angVelY) > angVelTrackSoundLimit + 0.03))) {
            this.trackFade = false;
            this.trackSound.play();
            this.decSound.stop()
        }
        if ((this.trackSound.isPlaying) && (!this.trackFade) && (this.totalVelocity <= trackSoundLimit - 0.3) && (Math.abs(this.angVelY) <= angVelTrackSoundLimit - 0.03)) {
            this.trackFade = true;
            fadeOut(this.trackSound,0.7);
            this.decSound.play();
        }
        if ((!this.accSound.isPlaying) && (((this.totalVelocity > this.prevVelocity) && (this.totalVelocity < maxVelocity - 0.3)) || ((Math.abs(this.angVelY) > Math.abs(this.prevAngVel)) && (Math.abs(this.angVelY) < maxAngVel - 0.05)))) {
            this.accFade = false;
            this.accSound.play();
        }
        if ((this.accSound.isPlaying) && (!this.accFade) && (this.totalVelocity <= this.prevVelocity) && (Math.abs(this.angVelY) <= Math.abs(this.prevAngVel))) {
            this.accFade = true;
            fadeOut(this.accSound,0.05);
        }
    }
    updateProjection(){
        var hw = this.chassisW / 2;
        var hl = this.chassisL  / 2;

        this.corners = [
            new THREE.Vector3( hw, 0,  hl),
            new THREE.Vector3(-hw, 0,  hl),
            new THREE.Vector3( hw, 0, -hl),
            new THREE.Vector3(-hw, 0, -hl),
        ];

        for (let c of this.corners){
            c.applyQuaternion(this.finalQuat);
            c.add(this.obj.position);
            c.y = this.terrain.heightAt(c.x, c.z);
        }

        const right = new THREE.Vector3()
            .subVectors(this.corners[2], this.corners[3]) // BR - BL
            .normalize();

            const forward = new THREE.Vector3()
            .subVectors(this.corners[0], this.corners[2]) // FLIP
            .normalize();

        const up = new THREE.Vector3()
            .crossVectors(forward, right)
            .normalize();
        if (up.y < 0) {
            right.negate();
            up.crossVectors(forward, right).normalize();
        }
        const rotationMatrix = new THREE.Matrix4().makeBasis(
            right,
            up,
            forward
        );
        
        this.tiltQuat.setFromRotationMatrix(rotationMatrix);
        const euler = new THREE.Euler().setFromQuaternion(this.tiltQuat, 'YXZ');

        euler.y = 0;
        this.tiltQuat.setFromEuler(euler);
        this.finalQuat = this.yawQuat.clone().multiply(this.tiltQuat);
        this.obj.quaternion.copy(this.finalQuat);
        this.obj.position.y =
            (this.corners[0].y + this.corners[1].y + this.corners[2].y + this.corners[3].y) * 0.25;
    }
}

class Camera{
    constructor(game){
        this.game=game;
        this.fov = 75;
        this.aspect = this.game.width/this.game.height;
        this.nearLimit = 0.1; //<near no render
        this.farLimit = 700000; //>far no render
        this.camera = new THREE.PerspectiveCamera(this.fov,this.aspect,this.nearLimit,this.farLimit);
        this.listener = new THREE.AudioListener();
        this.camera.add(this.listener);
        {
            this.yaw = 0;
            this.pitch = 0;
            window.addEventListener("mousemove", e => {
                if (this.game.inputEnabled && !this.game.player.tank.dead) {
                    this.game.turned = true;
                    this.yaw   -= e.movementX * 0.002;
                    this.pitch -= e.movementY * 0.002;
                    if ((this.game.keySCam)||(this.game.keySKCam)) {
                        this.pitch = Math.max(-0.13, Math.min(0.45, this.pitch));
                    } else {
                        this.pitch = Math.max(-0.1, Math.min(0.05, this.pitch));
                    }
                }
            });
            this.minZoomScale = 0.7;
            this.maxZoomScale = 1.5;
            this.zoomSpeed = 0.001;
            window.addEventListener("wheel", e => {
                if (this.game.inputEnabled && !this.game.player.tank.dead && !this.game.keySCam && !this.game.keySKCam){
                    this.game.player.cameraArm.position.x += e.deltaY * this.zoomSpeed * this.game.player.cameraXi;
                    this.game.player.cameraArm.position.x = Math.max(
                        this.minZoomScale * this.game.player.cameraXi,
                        Math.min(this.maxZoomScale * this.game.player.cameraXi, this.game.player.cameraArm.position.x)
                    );

                    this.game.player.cameraArm.position.y += e.deltaY * this.zoomSpeed * this.game.player.cameraYi;
                    this.game.player.cameraArm.position.y = Math.max(
                        this.minZoomScale * this.game.player.cameraYi,
                        Math.min(this.maxZoomScale * this.game.player.cameraYi, this.game.player.cameraArm.position.y)
                    );

                    this.game.player.cameraArm.position.z += e.deltaY * this.zoomSpeed * this.game.player.cameraZi;
                    this.game.player.cameraArm.position.z = Math.min(
                        this.minZoomScale * this.game.player.cameraZi,
                        Math.max(this.maxZoomScale * this.game.player.cameraZi, this.game.player.cameraArm.position.z)
                    );
                }
            }, { passive: false });
        }
        this.controls = new OrbitControls(this.camera, this.game.renderer.domElement);
        this.controls.enabled = false;
    }
    update(){
        if (this.game.mode === "playing"){
            this.game.player.turretPivot.rotation.y = this.yaw;
            this.game.player.cameraPivot.rotation.x = this.pitch;
            this.game.player.gunPivot.rotation.x = -this.pitch;
        }
    }
};

class Game{
    constructor(pixelPerMeter){
        this.mode = "loading";
        this.pixelPerMeter = pixelPerMeter;
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.renderer = new THREE.WebGLRenderer({antialias:true});
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        this.trainingLayout = document.createElement("div");
        this.trainingLayout.id = "kai-training-layout";
        this.trainingLayout.dataset.mode = "loading";
        Object.assign(this.trainingLayout.style, {
            position:"fixed", inset:"0", display:"grid",
            gridTemplateColumns:"minmax(0,1fr)", gridTemplateRows:"minmax(0,1fr)", overflow:"hidden"
        });
        this.gameViewport = document.createElement("div");
        Object.assign(this.gameViewport.style, {position:"relative",minWidth:"0",minHeight:"0",overflow:"hidden",background:"#172018"});
        this.trainingLayout.appendChild(this.gameViewport);
        document.body.appendChild(this.trainingLayout);
        this.gameViewport.appendChild(this.renderer.domElement);
        this.renderer.domElement.style.display = "block";
        this.renderer.setSize(this.width, this.height);
        this.camera = new Camera(this);
        this.camera.listener.setMasterVolume(0); // Silent demo; gameplay audio starts on Play.
        this.camera.camera.position.set(0, 4500, -7000);
        this.camera.camera.lookAt(0, 0, 0);

        this.time = 0;
        this.last_time = performance.now();
        this.clearInput();
        this.input = new InputHandler(this);
        document.addEventListener("pointerlockchange", () => {
            this.clearInput();
            if (!this.inputEnabled && this.mode === "playing"){
                for (const tank of this.tankList) tank.stopSounds();
            }
        });
        document.addEventListener("visibilitychange", () => {
            this.last_time = performance.now();
            this.clearInput();
        });
        this.manager = new THREE.LoadingManager();
        this.loadingError = false;
        this.assetProgress = 0;
        this.manager.onProgress = (url, loaded, total) => {
            this.assetProgress = Math.min(.99, loaded / total);
        };
        this.manager.onError = url => {
            this.loadingError = true;
            console.error("TankArena asset failed to load:", url);
        };
        this.audioLoader = new THREE.AudioLoader(this.manager);
        this.loader = new GLTFLoader(this.manager);
        this.effectAssets = { smoke:null, fire:null, audio:null };
        const textureLoader = new THREE.TextureLoader(this.manager);
        textureLoader.load("/assets/smoke_blur.png", texture => this.effectAssets.smoke = texture);
        textureLoader.load("/assets/fire_desat.png", texture => this.effectAssets.fire = texture);
        this.audioLoader.load("/assets/explosion.mp3", buffer => this.effectAssets.audio = buffer);

        this.playWorld = this.createWorld();
        this.activateWorld(this.playWorld);
        this.player = new Player(this);
        this.enemyPool = Array.from({length:3}, () => {
            const enemy = new Enemy(this,false);
            enemy.setTarget(this.player.tank);
            return enemy;
        });
        this.playTanks = [this.player.tank, ...this.enemyPool.map(enemy => enemy.tank)];
        this.effects = [];
        this.wrecks = [];
        this.setActiveTanks([]);
        this.ui = new TankArenaUI(this);

        this.pmrem = new THREE.PMREMGenerator(this.renderer);
        this.pmrem.compileEquirectangularShader();
        new RGBELoader(this.manager).setPath("/assets/").load("studio.hdr", hdr => {
            this.envMap = this.pmrem.fromEquirectangular(hdr).texture;
            this.playWorld.scene.environment = this.envMap;
            this.playWorld.scene.background = this.envMap;
            hdr.dispose();
            this.pmrem.dispose();
        });

        this.viewportObserver = new ResizeObserver(() => this.resize());
        this.viewportObserver.observe(this.gameViewport);
    }
    createWorld(){
        const scene = new THREE.Scene();
        const sun = new THREE.DirectionalLight(0xffffff, 1);
        sun.position.set(500*this.pixelPerMeter,1000*this.pixelPerMeter,500*this.pixelPerMeter);
        sun.castShadow = true;
        sun.shadow.mapSize.width = sun.shadow.mapSize.height = 2048;
        Object.assign(sun.shadow.camera,{left:-2000,right:2000,top:2000,bottom:-2000});
        scene.add(sun);
        if (this.envMap) scene.environment = scene.background = this.envMap;
        return {scene, sun, tankList:[], terrain:null};
    }
    activateWorld(world){
        this.scene = world.scene;
        this.sun = world.sun;
        this.tankList = world.tankList;
        if (!world.terrain) world.terrain = new Terrain(this);
        this.terrain = world.terrain;
    }
    setActiveTanks(tanks){
        this.tankList.length = 0;
        this.tankList.push(...tanks);
        for (const tank of this.playTanks) tank.obj.visible = tanks.includes(tank);
    }
    get inputEnabled(){
        return this.mode === "playing" && document.pointerLockElement === this.renderer.domElement && !document.hidden;
    }
    clearInput(){
        this.keyFwd = this.keyBwd = this.keyRight = this.keyLeft = false;
        this.keyShoot = this.keySCam = this.keySKCam = false;
        this.turned = false;
    }
    requestPointerLock(){
        this.camera.listener.context.resume().catch(console.warn);
        try {
            const request = this.renderer.domElement.requestPointerLock();
            request?.catch(console.warn);
        } catch (error){ console.warn(error); }
    }
    exitPointerLock(){
        if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
        this.clearInput();
    }
    resetPlayWorld(){
        this.camera.camera.removeFromParent();
        this.camera.controls.enabled = false;
        for (const tank of this.playTanks) tank.clearEffects();
        for (const effect of this.effects) effect.dispose();
        this.effects.length = 0;
        // Do not dispose geometry or materials: the live tanks share them.
        for (const wreck of this.wrecks) wreck.removeFromParent();
        this.wrecks.length = 0;
        this.setActiveTanks([]);
        this.clearInput();
    }
    resetEnemy(enemy, position, target){
        enemy.target = target;
        enemy.tank.reset(position);
        enemy.movementFrame = 0;
        enemy.heldMovement = [0,0];
        enemy.movementDecision = false;
        enemy.smoothedOutputs = null;
        enemy.tank.turretPivot.rotation.y = randnum(-Math.PI,Math.PI);
    }
    showTitle(){
        this.exitPointerLock();
        if (this.mode === "training"){
            for (const tank of this.tankList) tank.stopSounds();
            this.kaiTrainer.dashboard.obj.style.display = "none";
            this.activateWorld(this.playWorld);
            this.trainingLayout.style.gridTemplateColumns = "minmax(0,1fr)";
        }
        this.mode = "title";
        this.trainingLayout.dataset.mode = "title";
        this.camera.listener.setMasterVolume(0);
        this.resetPlayWorld();
        const [a,b] = this.enemyPool;
        // Vary the battlefield, engagement distance and approach direction.
        const centerX = randnum(-55,55);
        const centerZ = randnum(-55,55);
        const angle = randnum(-Math.PI,Math.PI);
        const radius = randnum(20,45)/2;
        const dx = Math.sin(angle)*radius;
        const dz = Math.cos(angle)*radius;
        this.resetEnemy(a,[centerX-dx,centerZ-dz],b.tank);
        this.resetEnemy(b,[centerX+dx,centerZ+dz],a.tank);
        this.setActiveTanks([a.tank,b.tank]);
        this.demoTime = 0;
        this.demoEndTime = null;
        this.demoCameraState = null;
        this.renderer.domElement.style.opacity = "0";
        this.ui.mode("title");
        this.resize();
    }
    updateDemo(){
        const [a,b] = this.enemyPool;
        this.demoTime += this.time;
        if (!a.tank.dead && !b.tank.dead){
            a.prepareAction();
            b.prepareAction();
            a.tank.update();
            b.tank.update();
        } else {
            this.demoEndTime ??= this.demoTime;
            for (const tank of this.tankList){
                tank.updateProjectiles();
                if (tank.dead) tank.updateState();
            }
        }
        this.updateDemoCamera(a.tank,b.tank);
        // Hide the reset itself, not the title or its controls.
        const remaining = Math.min(60-this.demoTime,
            this.demoEndTime === null ? Infinity : 3-(this.demoTime-this.demoEndTime));
        const fade = Math.max(0,Math.min(1,this.demoTime/.55,remaining/.55));
        this.renderer.domElement.style.opacity = String(fade);
        if (remaining <= 0) this.showTitle();
    }
    updateDemoCamera(a,b){
        const camera = this.camera.camera;
        const ppm = this.pixelPerMeter;
        const dt = this.time;
        const pa = a.obj.position;
        const pb = b.obj.position;
        const dx = pb.x-pa.x;
        const dz = pb.z-pa.z;
        const separation = Math.hypot(dx,dz)/ppm;
        const midpoint = pa.clone().add(pb).multiplyScalar(.5);
        midpoint.y += 1.2 * ppm;

        // One continuous broadside shot; both tanks share the same focal point.
        const bearing = Math.atan2(dx,-dz) + Math.PI/2;
        const desiredAngle = bearing + .12*Math.sin(this.demoTime*.22);
        const halfWidthFactor = Math.tan(camera.fov*Math.PI/360)*camera.aspect;
        const desiredRadius = Math.max(13,
            (separation/2+4)/(halfWidthFactor*.73),
            separation/(2*halfWidthFactor*.58))*ppm;

        // When they get close, gently raise the action above the centered menu.
        const close = Math.max(0,Math.min(1,(20-separation)/15));
        const desiredFrameY = .08 + .46*close;
        if (this.demoCameraState === null){
            this.demoCameraState = {
                focus:midpoint, angle:desiredAngle,
                radius:desiredRadius, frameY:desiredFrameY
            };
        }
        const rig = this.demoCameraState;
        rig.focus.lerp(midpoint,1-Math.exp(-dt*5));
        rig.radius += (desiredRadius-rig.radius) *
            (1-Math.exp(-dt*(desiredRadius>rig.radius ? 6 : 2)));
        rig.frameY += (desiredFrameY-rig.frameY)*(1-Math.exp(-dt*2));

        // The two broadside angles differ by 180 degrees. Always choose
        // the nearer one so crossing tanks never causes a camera reversal.
        if (separation > 3){
            const delta = desiredAngle-rig.angle;
            const turn = .5*Math.atan2(Math.sin(2*delta),Math.cos(2*delta));
            rig.angle += Math.max(-.45*dt,Math.min(.45*dt,turn*(1-Math.exp(-dt*2))));
        }

        const focus = rig.focus.clone();
        const position = new THREE.Vector3(
            focus.x + Math.sin(rig.angle)*rig.radius,
            focus.y + Math.max(4*ppm,rig.radius*.3),
            focus.z - Math.cos(rig.angle)*rig.radius
        );

        // Only a vertical composition offset: neither tank gets pushed
        // off the side of the screen by the title layout.
        const forward = focus.clone().sub(position).normalize();
        const right = forward.clone().cross(new THREE.Vector3(0,1,0)).normalize();
        const up = right.clone().cross(forward).normalize();
        const halfHeight = position.distanceTo(focus)*Math.tan(camera.fov*Math.PI/360);
        const offset = up.multiplyScalar(-rig.frameY*halfHeight);
        position.add(offset);
        focus.add(offset);
        position.y = Math.max(position.y,
            this.terrain.heightAt(position.x,position.z)+2*ppm);
        camera.position.copy(position);
        camera.lookAt(focus);
    }
    startGame(difficulty){
        if (this.mode !== "title") return;
        this.renderer.domElement.style.opacity = "1";
        this.resetPlayWorld();
        this.mode = "playing";
        this.trainingLayout.dataset.mode = "playing";
        this.run = new SurvivalRun(difficulty);
        this.player.tank.reset(playerStartPosition, this.run.playerHealthHits * projectileDamage);
        this.setActiveTanks([this.player.tank]);
        this.camera.yaw = this.camera.pitch = 0;
        this.player.cameraArm.position.set(this.player.cameraXi,this.player.cameraYi,this.player.cameraZi);
        this.player.cameraArm.add(this.camera.camera);
        this.camera.camera.position.set(0,0,0);
        this.camera.camera.rotation.set(0,0,0);
        this.camera.listener.setMasterVolume(1);
        this.ui.mode("playing");
        this.requestPointerLock();
    }
    enemySpawnPosition(){
        const p = this.player.tank.obj.position;
        const ppm = this.pixelPerMeter;
        // Spawn on a ring in the player's vicinity. Prefer separation from existing tanks.
        let candidate;
        let best = -Infinity;
        for (let i=0;i<24;i++){
            const angle = Math.random()*Math.PI*2;
            const distance = randnum(35,50);
            const pos = [p.x/ppm + Math.sin(angle)*distance,p.z/ppm + Math.cos(angle)*distance];
            const separation = Math.min(...this.tankList.filter(t => !t.dead).map(t =>
                Math.hypot(pos[0]-t.obj.position.x/ppm,pos[1]-t.obj.position.z/ppm)));
            if (separation > best){ best = separation; candidate = pos; }
            if (separation >= 15) break;
        }
        return candidate;
    }
    spawnEnemy(index){
        const enemy = this.enemyPool[index];
        this.resetEnemy(enemy,this.enemySpawnPosition(),this.player.tank);
        enemy.tank.obj.visible = true;
        if (!this.tankList.includes(enemy.tank)) this.tankList.push(enemy.tank);
    }
    updateGame(){
        if (!this.inputEnabled){
            this.ui.updateHUD(this.run,this.player.tank,true);
            return;
        }
        const moved = this.keyFwd || this.keyBwd || this.keyRight || this.keyLeft || this.turned;
        this.turned = false;
        this.run.update(this.time,moved,index => this.spawnEnemy(index));
        this.camera.update();
        this.player.update();
        for (let i=0;i<this.run.spawned;i++){
            const enemy = this.enemyPool[i];
            if (!enemy.tank.dead) enemy.update();
        }
        for (let i=0;i<this.run.spawned;i++){
            const tank = this.enemyPool[i].tank;
            if (!tank.dead) continue;
            if (tank.lastHitBy === this.player.tank) this.run.kills++;
            // Keep the destruction effect visible at the previous location.
            if (tank.explosion){
                this.effects.push(tank.explosion);
                tank.explosion = null;
            }
            if (!this.player.tank.dead){
                // Keep a static wreck; recycle only the live tank/controller.
                const wreck = tank.createWreck();
                this.scene.add(wreck);
                this.wrecks.push(wreck);
                // Move existing impact effects to the wreck before resetting
                // the live tank. Its cloned root has the same local transform.
                for (const source of this.tankList){
                    for (const projectile of source.projectiles){
                        const impact = projectile.explosion;
                        if (impact && !impact.dead && impact.anchor === tank.obj){
                            wreck.add(impact.group);
                            impact.anchor = wreck;
                        }
                    }
                }
                this.spawnEnemy(i);
            }
        }
        this.effects = this.effects.filter(effect => { effect.update(); return !effect.dead; });
        if (this.player.tank.dead){
            this.mode = "gameover";
            this.trainingLayout.dataset.mode = "gameover";
            this.exitPointerLock();
            this.camera.controls.enabled = false;
            for (const tank of this.tankList){
                tank.stopSounds();
                for (const projectile of tank.projectiles) projectile.dispose();
                tank.projectiles = [];
            }
            this.ui.mode("gameover",this.run);
            return;
        }
        this.ui.updateHUD(this.run,this.player.tank,false);
    }
    enterTraining(){
        if (this.mode !== "title") return;
        this.renderer.domElement.style.opacity = "1";
        this.resetPlayWorld();
        this.mode = "training";
        this.trainingLayout.dataset.mode = "training";
        this.camera.listener.setMasterVolume(0);
        this.trainingWorld ??= this.createWorld();
        this.activateWorld(this.trainingWorld);
        this.trainingLayout.style.gridTemplateColumns = "minmax(0,1fr) clamp(300px,25vw,420px)";
        this.ui.mode("training");
        this.camera.camera.position.set(0,90000,-90000);
        this.camera.controls.target.set(0,0,0);
        this.camera.controls.enabled = true;
        this.camera.controls.update();
        if (!this.kaiTrainer) this.kaiTrainer = new KAITrainer(this);
        this.kaiTrainer.dashboard.obj.style.display = "flex";
        this.resize();
    }
    resize(){
        this.width = Math.max(1,this.gameViewport.clientWidth);
        this.height = Math.max(1,this.gameViewport.clientHeight);
        this.camera.camera.aspect = this.width / this.height;
        this.camera.camera.updateProjectionMatrix();
        this.renderer.setSize(this.width,this.height);
    }
    update(){
        const now = performance.now();
        this.time = Math.min(Math.max(0,(now-this.last_time)/1000),1/30)*timescale;
        this.last_time = now;
        if (document.hidden) return;
        switch(this.mode){
            case "loading":
                this.ui.loading(this.assetProgress,this.loadingError);
                if (!this.loadingError && this.envMap &&
                    Object.values(this.effectAssets).every(Boolean) &&
                    this.playTanks.every(tank => tank.isReady())){
                    this.ui.ready();
                    this.showTitle();
                }
                break;
            case "title": this.updateDemo(); break;
            case "playing": this.updateGame(); break;
            case "gameover":
                this.player.tank.updateState();
                this.effects = this.effects.filter(effect => {effect.update();return !effect.dead;});
                break;
            case "training": this.kaiTrainer.update(); break;
        }
        this.terrain.renderChunk();
    }
    render(){
        this.renderer.render(this.scene,this.camera.camera);
    }
};


//actual code
var gamelis=[new Game(pixelPerMeter)]
function animation() {
    gamelis[0].update();
    gamelis[0].render();
    requestAnimationFrame(animation);
}
animation();

window.addEventListener("resize", () => {gamelis[0].resize(window.innerWidth, window.innerHeight)}, false)