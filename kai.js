// Constants
const bMin = -0.1;
const bMax = 0.1;

const LINEAR = 0;
const LEAKY_RELU = 1;
const SIGMOID = 2;
const TANH = 3;

// KAI Setup Constants
// KAI Inputs(10):  [Target relative X,
//                  Target relative Z,
//                  Target Forward velocity, 
//                  Target Sideways velocity,
//                  Forward velocity, 
//                  Sideways velocity,
//                  Tank angular velocity,
//                  Signed aiming error,
//                  Reload progress,
//                  Blocked by terrain]
// KAI Outputs(4): [-1: Backward 0: nothing 1: Forward,
//                  -1: Chassis Left 0: nothing 1: Chassis Right,
//                  -1: Turret Left 0: nothing 1: Turret Right,
//                  Turret Shoot]

const inN = 10;
const layers = [ Array(8).fill(LEAKY_RELU), Array(8).fill(LEAKY_RELU), [TANH, TANH, TANH, SIGMOID]];
// KAI-TA Stage 7, Generation 871. Inference weights only.
const weights = [[[[-0.637844830372665,-0.01309970107316071,0.008569821003662409,-0.08944369263317664,0.020930628156206818,-0.016596014837499604,0.025718181380688775,-1.723565813357809,0.09405934269083373,0.14668607864871472],0.14589869990958373],[[-0.32145305464237356,-0.47146120532265273,0.004004992361059887,-0.006776464107011853,0.036386198588902456,0.0007442562543187122,-0.030696287558777655,-0.22488862906490015,-0.6411025058522325,0.35071419808880205],-0.11264619964074936],[[0.21479338761328562,0.7781523465411452,0.07613579604422147,0.00233255740271303,0.0645292987928087,0.004263872594014151,0.06340518900812994,-1.3362369977628705,0.08651306543417113,0.6411130477319829],0.3559229274448344],[[-0.8136407837558929,0.4642632682368242,0.04648384806778069,-0.10412765008034083,0.0360021151593629,0.011753941163069692,-0.1540189726832375,1.3098866452153706,0.06537471420068608,0.41200721365617216],0.355279164245335],[[1.1003937009982832,-0.0320976658055169,0.027038198655566437,0.1261802946325596,0.008759742151984017,0.015039242567526711,0.08126455760796375,0.3815308626126663,0.33334883154735767,0.4866980465737465],0.1763913036232345],[[-0.011806229357804118,0.44708283102343044,-0.014589257394510197,0.015087920970490441,-0.012936844302589803,0.0014581093132425178,-0.002590448173576838,-0.054432527525075054,-0.20599180367659853,-0.6653971206284724],0.03765881418829428],[[-0.35828839124114015,-0.273460175124898,0.0012295018212018125,0.002661571277424519,-0.005482667636764656,0.0006472136913640639,-0.004179964471996978,-0.5137122119510968,-0.7122660769828413,-0.19742856220402183],0.11703847867336796],[[0.5651535836400167,-0.25813910872962376,-0.033918106456800025,0.09052873784991097,0.006427384396528702,0.003272663632202813,0.09330837719583629,-0.08822675766263889,0.14005548656675007,-0.004257680494742154],0.2933464878924109]],[[[-0.7257198231144625,-0.4138522694902549,-0.1568372038304174,-0.7664503743066725,-0.8567470875387604,-0.31059299142809005,0.49920264362603045,-0.19264725343073327],-0.010278191740756613],[[-0.8432906667902142,0.41304770093896087,-0.11618611688199343,1.4109022308382873,0.20632992844492948,-0.15128182182906863,0.4824902748775033,-0.8971948528342559],0.6103964852028319],[[-0.6765160593057555,-0.5995439838515815,0.5195259790940752,-0.5781042818202446,1.2715158594428915,0.7199444744662831,0.8115692579909085,0.5753306625858196],0.28487189866816176],[[-0.37711893232053867,-0.23834453802782032,-0.06693393710663242,0.6661943662100454,0.016320493843611658,-0.5323546880433798,0.5450576009398811,-0.7706104877415768],-0.19848763229921862],[[0.8147547298358865,-0.718586455724046,-0.8220828818345823,-0.5204891614424518,-0.5231272031858061,-0.6071924556892414,0.20035675238294606,-0.8577000809244819],-0.06568692376644514],[[-0.053471605277687705,-0.05361773293747812,0.02301038935590097,-0.1304726099697195,-0.21983659493901705,0.10102379175823774,0.4536902011036573,0.18515364582927182],-0.03654599857903244],[[-0.3358704773794041,-0.6052182984742578,-0.3404401483552394,0.2810473525772078,0.2755444138579464,-0.07058976872831656,-0.6009691120735429,0.360055279992555],-0.23040446996553543],[[1.3585953971310902,-0.09829117534289167,1.0998871863602262,-0.25510916948961615,-0.5402388736810096,-0.002141823785686694,0.3935500467773087,-0.035382888030615026],0.3785413462034547]],[[[-0.004269836935324522,0.700465976653775,-0.24036253614283457,0.032847812328678686,-0.008618756228510866,-0.0017929512073413868,-0.06120465602861913,0.6864392341201363],0.15426016854610708],[[1.076058026401392e-05,0.4592921693347696,-1.2760251971492027,0.08998202067147855,0.013969268912283804,0.004477850403399612,-0.02583805509007177,0.40036264561574136],0.1912740262555577],[[-0.2998296563637469,-1.3910766801172079,0.006060128452228078,0.021718739232506612,-0.013276617617940504,-0.12275291548770038,0.29746961934904437,1.4419919794081837],-0.28143889183681986],[[0.6596530992094136,-0.5823433274042447,0.6064265554493123,0.6112891990027545,0.08694660531109326,0.2674429106312437,-0.3640442636011514,0.8307077850448469],0.13609322007404503]]];
const trainingDataSet = [];
//loss_function: Callable
//gradients_function: Callable
//evaluation_function: Callable = nmse
const errorThreshold = 0.01;
const maxGeneration = 1000;
const size_per_generation = 5;
const batchSize = 20;
const learningRate = 0.05;
const momentum = 0.0;

function randomUniform(a, b) {
    return a + Math.random() * (b - a);
}

function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}

class Neuron {
    //0: Linear 1: Leaky ReLU 2: Sigmoid 3: Tanh
    constructor(ntype, wb = null, inN = null, outN = null){
        this.inputs = [];
        this.preActivation = 0;
        this.output = 0;
        this.dead = false;
        this.ntype = ntype;
        if (wb) {
            this.weight = wb[0];
            this.bias = wb[1];
        } else {
            if (inN === null || outN === null) {
                throw new Error("Not enough information was given to create Neuron");
            }
            if ([LEAKY_RELU].includes(this.ntype)) { // He Initialization
                var lim = Math.sqrt(6 / inN);
            } else if ([LINEAR, SIGMOID, TANH].includes(this.ntype)) { // Xavier Initialization
                var lim = Math.sqrt(6 / (inN + outN));
            } else {
                throw new TypeError("Neuron Type Undefined");
            }
            this.weight = Array.from(
                { length: inN },
                () => randomUniform(0 - lim, 0 + lim)
            );
            this.bias = randomUniform(bMin, bMax);
        }
        this.weightGradients = this.weight.map(() => 0);
        this.biasGradient = 0;
        this.batchSize = 0;
        this.delta = 0;
        this.weightVelocity = this.weight.map(() => 0);
        this.biasVelocity = 0;
    }
    calculate(inputs) {
        this.inputs = inputs;
        this.preActivation = this.bias;
        for (let i = 0; i < inputs.length; i++) {
            this.preActivation += inputs[i] * this.weight[i];
        }
        if (this.ntype === LINEAR) {
            this.output = this.preActivation;
        } else if (this.ntype === LEAKY_RELU) {
            if (this.preActivation > 0) {
                this.output = this.preActivation;
            } else {
                this.output = 0.01 * this.preActivation;
            }
        } else if (this.ntype === SIGMOID) {
            this.output = 1 / (1 + Math.exp(-this.preActivation));
        } else if (this.ntype === TANH) {
            this.output = Math.tanh(this.preActivation);
        }
    }
    activationDerivative() {
        if (this.ntype === LINEAR) {
            return 1;
        } else if (this.ntype === LEAKY_RELU) {
            if (this.preActivation > 0){
                return 1;
            } else {
                return 0.01;
            }
        } else if (this.ntype === SIGMOID) {
            return this.output * (1 - this.output);
        } else if (this.ntype === TANH) {
            return 1 - this.output ** 2;
        }
    }
    returnWB() {
        return [this.weight, this.bias];
    }
    updateWB(learningRate, momentum) {
        if (this.batchSize === 0) {
            return;
        }
        for (let w = 0; w < this.weight.length; w++) {
            this.weightVelocity[w] =
                (momentum * this.weightVelocity[w]) -
                learningRate * (
                    this.weightGradients[w] / this.batchSize
                );
            this.weight[w] += this.weightVelocity[w];
        }

        this.biasVelocity =
            (momentum * this.biasVelocity) -
            learningRate * (
                this.biasGradient / this.batchSize
            );
        this.bias += this.biasVelocity;

        this.weightGradients = this.weight.map(() => 0);
        this.biasGradient = 0;
        this.batchSize = 0;
    }
}

export class KAI {
    constructor(useTrainedWeights = true){
        this.initiateModel([
            inN,
            layers,
            useTrainedWeights ? structuredClone(weights) : null,
            learningRate,
            momentum,
        ]);
    }
    initiateModel(storedModel) {
        let weights;
        [
            this.inN,
            this.layers,
            weights,
            this.learningRate,
            this.momentum
        ] = storedModel;
        this.model = [];
        for (let l = 0; l < this.layers.length; l++) {
            this.model.push([]);
            for (let n = 0; n < this.layers[l].length; n++) {
                if (weights === null) {
                    if (l === 0) {
                        var inN = this.inN;
                    } else {
                        var inN = this.layers[l - 1].length;
                    }
                    if (l === this.layers.length - 1) {
                        var outN = 1;
                    } else {
                        var outN = this.layers[l + 1].length;
                    }
                    this.model[l].push(
                        new Neuron(
                            this.layers[l][n],
                            null,
                            inN,
                            outN
                        )
                    );
                } else {
                    this.model[l].push(
                        new Neuron(
                            this.layers[l][n],
                            weights[l][n]
                        )
                    );
                }
            }
        }
    }
    calculate(inputs) {
        if (inputs.length !== this.inN) {
            throw new Error(
                `Expected ${this.inN} inputs, but received ${inputs.length} inputs.`
            );
        }
        this.inputs = inputs;
        for (let l = 0; l < this.layers.length; l++) {
            this.outputs = [];
            for (let n = 0; n < this.layers[l].length; n++) {
                this.model[l][n].calculate(this.inputs);
                this.outputs.push(this.model[l][n].output);
            }
            this.inputs = this.outputs;
        }
    }
    distributeError(errorGradients) {
        for (let l = this.layers.length - 1; l >= 0; l--) {
            for (let n = 0; n < this.layers[l].length; n++) {
                if (l >= this.layers.length - 1) {
                    this.model[l][n].delta =
                        errorGradients[n] *
                        this.model[l][n].activationDerivative();
                } else {
                    let total = 0;
                    for (const nextNeuron of this.model[l + 1]) {
                        total += nextNeuron.delta * nextNeuron.weight[n];
                    }

                    this.model[l][n].delta = total * this.model[l][n].activationDerivative();
                }

                for (let i = 0; i < this.model[l][n].weight.length; i++) {
                    this.model[l][n].weightGradients[i] += this.model[l][n].delta * this.model[l][n].inputs[i];
                }

                this.model[l][n].biasGradient += this.model[l][n].delta;
                this.model[l][n].batchSize += 1;
            }
        }
    }

    train(trainingDataSet, batchSize, lossFunction, gradientsFunction) {
        let errors = [];
        shuffle(trainingDataSet);
        let currentSample = 0;
        for (const trainingData of trainingDataSet) {
            this.calculate(trainingData.inputs);
            errors.push(lossFunction(this.outputs, trainingData.outputs));
            this.distributeError(gradientsFunction(this.outputs, trainingData.outputs));
            currentSample += 1;
            if (currentSample === batchSize) {
                currentSample = 0;
                this.updateWB();
            }
        }
        if (currentSample !== 0) {
            this.updateWB();
        }
        return errors.reduce((a, b) => a + b, 0) / errors.length;
    }
    storeModel() {
        return [
            this.inN,
            this.layers,
            this.model.map(layers =>
                layers.map(neuron =>
                    neuron.returnWB()
                )
            ),
            this.learningRate,
            this.momentum
        ];
    }
    updateWB() {
        for (const layers of this.model) {
            for (const neuron of layers) {
                neuron.updateWB(this.learningRate, this.momentum);
            }
        }
    }
}