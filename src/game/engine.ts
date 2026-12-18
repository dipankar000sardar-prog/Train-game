import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  CameraMode,
  CityId,
  GameHUDState,
  GraphicsQuality,
  InteractionPrompt,
  NPCDialogueOption,
  NPCDialogueState,
  PlayerMode,
  RadarBlip,
  TTEConfrontationState,
  TicketRecord,
  TrainId,
  VehicleType,
  WeatherType,
} from './types';
import {
  CITIES,
  PLAYER_HOUSE_POS,
  STATIONS,
  TRAIN_SPECS,
  TrackDefinition,
  VEHICLE_SPECS,
  WORLD_HALF_SIZE,
  buildTrackDefinitions,
  getCityAtPosition,
  groundHeightAt,
} from './worldData';
import { TextureBundle, createProceduralTextures } from './textures';
import {
  ArticulatedCharacter,
  TrainAssembly,
  VehicleAssembly,
  animateCharacter,
  buildTrainAssembly,
  buildVehicleAssembly,
  createCharacter,
} from './models';
import { WorldRefs, buildOpenWorld } from './worldBuilder';
import { SoundManager } from './audio';

// Module-scope reusable math helpers (Zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _cSkyDay = new THREE.Color(0x7dd3fc);
const _cSkyTopDay = new THREE.Color(0x0284c7);
const _cSkyDawn = new THREE.Color(0xfdba74);
const _cSkyTopDawn = new THREE.Color(0x1d4ed8);
const _cSkySunset = new THREE.Color(0xfb7185);
const _cSkyTopSunset = new THREE.Color(0x312e81);
const _cSkyNight = new THREE.Color(0x0f172a);
const _cSkyTopNight = new THREE.Color(0x020617);
const _cSkyRain = new THREE.Color(0x475569);
const _cSkyFogWeather = new THREE.Color(0xcbd5e1);
const _cFog = new THREE.Color();
const _cSkyTop = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);

interface TrainPassengerNPC {
  char: ArticulatedCharacter;
  coachIdx: number;
  localX: number;
  localZ: number;
  facing: number;
  seated: boolean;
}

interface TrainRuntime {
  id: TrainId;
  track: TrackDefinition;
  trackLength: number;
  assembly: TrainAssembly;
  distance: number; // along track loop
  speedMps: number;
  targetStopTimer: number;
  lastStopStationId: string | null;
  lastStopStationName: string | null;
  stopCooldown: number;
  passengers: TrainPassengerNPC[];
  tte: {
    char: ArticulatedCharacter;
    coachIdx: number;
    localZ: number;
    dir: number;
    pauseTimer: number;
  };
  rpfOnBoard: Array<{
    char: ArticulatedCharacter;
    coachIdx: number;
    localZ: number;
    active: boolean;
  }>;
  checkedThisVisit: boolean;
}

interface RoadVehicleRuntime {
  id: string;
  type: VehicleType;
  assembly: VehicleAssembly;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  aiControlled: boolean;
  aiCenter?: THREE.Vector3;
  aiAngle?: number;
}

interface CityNPC {
  id: string;
  name: string;
  role: string;
  city: string;
  greeting: string;
  options: NPCDialogueOption[];
  char: ArticulatedCharacter;
  pos: THREE.Vector3;
  baseYaw: number;
  rewardClaimed: boolean;
}

export class GameEngine {
  private container: HTMLElement;
  private onHUDUpdate: (state: GameHUDState) => void;
  private onOpenTicketCounter: (cityId: CityId) => void;
  private onTogglePhone: () => void;

  private renderer!: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private composerRt: THREE.WebGLRenderTarget | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private textures!: TextureBundle;
  private worldRefs!: WorldRefs;
  private sound = new SoundManager();

  private sunLight!: THREE.DirectionalLight;
  private fillLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rainPoints!: THREE.Points;
  private steamPuffs: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }> = [];

  private tracks!: Record<TrainId, TrackDefinition>;
  private trains: Map<TrainId, TrainRuntime> = new Map();
  private vehicles: RoadVehicleRuntime[] = [];
  private cityNpcs: CityNPC[] = [];
  private rpfGroundChaser: {
    char: ArticulatedCharacter;
    pos: THREE.Vector3;
    yaw: number;
    active: boolean;
  } | null = null;
  private rpfPoliceJeep: RoadVehicleRuntime | null = null;

  private playerChar!: ArticulatedCharacter;
  private playerPos = new THREE.Vector3(6, 0, 10);
  private playerVelY = 0;
  private playerYaw = Math.PI;
  private playerOnGround = true;
  private playerSpeed = 0;

  // Train interior / driver state
  private mode: PlayerMode = 'foot';
  private activeTrainId: TrainId | null = null;
  private localCoachIdx = 0;
  private localX = 0;
  private localZ = 0;
  private activeVehicle: RoadVehicleRuntime | null = null;

  // Camera state
  private cameraMode: CameraMode = 'follow';
  private camYawOffset = 0;
  private camPitch = 0.28;
  private isDraggingCam = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Gameplay economy & progression
  private cash = 1200;
  private wantedLevel = 0;
  private wantedCooldown = 0;
  private tickets: TicketRecord[] = [];
  private confrontation: TTEConfrontationState | null = null;
  private npcDialogue: NPCDialogueState | null = null;
  private activeNpcRef: CityNPC | null = null;
  private houseOpen = false;
  private houseAllowanceReady = true;
  private chaiBoostTimer = 0;
  private superJump = false;
  private bustedCount = 0;
  private ticketsVerifiedCount = 0;
  private toastMessage: string | null = null;
  private toastTimer = 0;

  // Environment & Graphics state
  private timeOfDay = 10.5;
  private weather: WeatherType = 'clear';
  private weatherAutoTimer = 95;
  private graphicsQuality: GraphicsQuality = 'ultra';

  // Input & virtual pad state
  private keys: Record<string, boolean> = {};
  private virtualMoveX = 0;
  private virtualMoveZ = 0;
  private virtualSprint = false;
  private virtualBrake = false;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private hudThrottle = 0;

  constructor(
    container: HTMLElement,
    callbacks: {
      onHUDUpdate: (state: GameHUDState) => void;
      onOpenTicketCounter: (cityId: CityId) => void;
      onTogglePhone: () => void;
    }
  ) {
    this.container = container;
    this.onHUDUpdate = callbacks.onHUDUpdate;
    this.onOpenTicketCounter = callbacks.onOpenTicketCounter;
    this.onTogglePhone = callbacks.onTogglePhone;

    this.initRendererAndScene();
    this.initWorldAndEntities();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.pushHUDState();
    this.tick();
  }

  private detectSoftwareGL(): boolean {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private buildOutdoorEnvironment(): THREE.Texture {
    const envScene = new THREE.Scene();
    const skyEnvMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {},
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vDir;
        void main() {
          float y = vDir.y;
          vec3 zenith = vec3(0.08, 0.42, 0.85);
          vec3 horizon = vec3(0.75, 0.90, 0.99);
          vec3 ground = vec3(0.24, 0.27, 0.20);
          vec3 col = y >= 0.0
            ? mix(horizon, zenith, pow(y, 0.55))
            : mix(horizon * 0.72, ground, pow(-y, 0.45));
          float sunSpot = pow(max(dot(vDir, normalize(vec3(0.6, 0.75, 0.4))), 0.0), 32.0);
          col += vec3(1.0, 0.95, 0.82) * sunSpot * 1.4;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const envSphere = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), skyEnvMat);
    envScene.add(envSphere);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const envTex = pmrem.fromScene(envScene, 0.02).texture;
    envSphere.geometry.dispose();
    skyEnvMat.dispose();
    pmrem.dispose();
    return envTex;
  }

  private initRendererAndScene() {
    this.isSoftwareGl = this.detectSoftwareGL();

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7dd3fc);
    this.scene.fog = new THREE.FogExp2(0x7dd3fc, 0.00058);
    this.scene.environment = this.buildOutdoorEnvironment();
    this.scene.environmentIntensity = 1.0;

    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.25, 1800);
    this.camera.position.set(0, 8, 22);

    // Outdoor 3-part lighting rig: Hemisphere sky/earth bounce + Key Sun + Cool Sky Fill
    this.hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x78350f, 0.74);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff7ed, 1.6);
    this.sunLight.position.set(80, 120, 60);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(4096, 4096);
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 290;
      const d = 68;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.00035;
      this.sunLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight(0xbae6fd, 0.4);
    this.fillLight.position.set(-70, 50, -60);
    this.scene.add(this.fillLight);

    if (!this.isSoftwareGl) {
      this.composerRt = new THREE.WebGLRenderTarget(Math.max(1, Math.floor(w * dpr)), Math.max(1, Math.floor(h * dpr)), {
        type: THREE.HalfFloatType,
        samples: 4,
      });
      this.composer = new EffectComposer(this.renderer, this.composerRt);
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.38, 0.90);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }
  }

  private initWorldAndEntities() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.tracks = buildTrackDefinitions();
    this.worldRefs = buildOpenWorld(this.scene, this.textures, this.tracks, maxAniso);

    // Player character with cool sunglasses face texture
    this.playerChar = createCharacter('player', 0, this.textures.faceTextures[0]);
    this.playerPos.set(6, groundHeightAt(6, 10), 10);
    this.playerChar.group.position.copy(this.playerPos);
    this.scene.add(this.playerChar.group);

    // Build all 5 Trains + Passengers (with faces!) + Active TTE + RPF Constables
    const trainOrder: TrainId[] = ['vande-bharat', 'rajdhani', 'local', 'goods', 'heritage'];
    trainOrder.forEach((tid, idx) => {
      const track = this.tracks[tid];
      const trackLen = track.curve.getLength();
      const assembly = buildTrainAssembly(tid, this.textures);
      this.scene.add(assembly.locoGroup);
      assembly.coachGroups.forEach((cg) => this.scene.add(cg));

      const spec = TRAIN_SPECS[tid];
      const passengers: TrainPassengerNPC[] = [];

      for (let c = 0; c < spec.coachCount; c++) {
        if (tid === 'goods' && c < spec.coachCount - 1) continue;
        const cg = assembly.coachGroups[c];
        const seatsZ = [-4.0, -1.8, 0.4, 2.6];
        seatsZ.forEach((sz, sIdx) => {
          if ((c + sIdx) % 2 === 0 || sIdx === 1) {
            const side = sIdx % 2 === 0 ? -1 : 1;
            const faceIdx = 3 + ((c + sIdx) % 3);
            const npc = createCharacter('passenger', c * 5 + sIdx + idx, this.textures.faceTextures[faceIdx]);
            npc.group.position.set(side * (spec.coachWidth * 0.5 - 0.58), 0.88, sz);
            npc.group.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
            cg.add(npc.group);
            passengers.push({
              char: npc,
              coachIdx: c,
              localX: npc.group.position.x,
              localZ: sz,
              facing: npc.group.rotation.y,
              seated: true,
            });
          }
        });
      }

      const tteChar = createCharacter('tte', idx, this.textures.faceTextures[1]);
      const tteStartCoach = tid === 'goods' ? spec.coachCount - 1 : 1;
      assembly.coachGroups[tteStartCoach].add(tteChar.group);
      tteChar.group.position.set(0, 0.85, 0);

      const rpfOnBoard = [0, spec.coachCount - 1].map((cIdx, rIdx) => {
        const rChar = createCharacter('rpf', rIdx, this.textures.faceTextures[2]);
        rChar.group.visible = false;
        assembly.coachGroups[cIdx].add(rChar.group);
        rChar.group.position.set(0, 0.85, rIdx === 0 ? 4.5 : -4.5);
        return {
          char: rChar,
          coachIdx: cIdx,
          localZ: rIdx === 0 ? 4.5 : -4.5,
          active: false,
        };
      });

      const startDist = (idx === 0 ? 0.02 : idx * 0.14) * trackLen;
      this.trains.set(tid, {
        id: tid,
        track,
        trackLength: trackLen,
        assembly,
        distance: startDist,
        speedMps: (spec.maxSpeedKmh / 3.6) * 0.72,
        targetStopTimer: 0,
        lastStopStationId: null,
        lastStopStationName: null,
        stopCooldown: 0,
        passengers,
        tte: {
          char: tteChar,
          coachIdx: tteStartCoach,
          localZ: 0,
          dir: 1,
          pauseTimer: 0,
        },
        rpfOnBoard,
        checkedThisVisit: false,
      });
    });

    // Spawn Interactive City NPCs across all 5 cities (with expressive faces & Bengali dialogue!)
    const npcConfigs: Array<{
      id: string;
      name: string;
      role: string;
      city: string;
      x: number;
      z: number;
      yaw: number;
      variant: number;
      faceIdx: number;
      greeting: string;
      options: NPCDialogueOption[];
    }> = [
      {
        id: 'npc_clerk',
        name: 'টিকিট বাবু শর্মা',
        role: 'রেলওয়ে বুকিং ক্লার্ক',
        city: 'মহানগর টার্মিনাস',
        x: -8,
        z: -0.6,
        yaw: 0,
        variant: 1,
        faceIdx: 3,
        greeting: 'নমস্কার! বন্দে ভারত বা রাজধানী এক্সপ্রেসে চড়বেন? সবসময় বৈধ টিকিট রাখুন, না হলে চলন্ত ট্রেনে টিটিই ধরে জরিমানা করবে!',
        options: [
          { label: 'টিকিট কাউন্টার খুলুন', action: 'open-tickets' },
          { label: 'টিটিই নিয়ম সম্পর্কে জানুন', action: 'reply', responseText: 'প্রতিটি চলন্ত কোচে টিটিই টিকিট পরীক্ষা করেন। টিকিট না থাকলে ভারী জরিমানা দিতে হবে অথবা আরপিএফ পুলিশ ধাওয়া করবে!' },
          { label: 'বিদায়', action: 'close' },
        ],
      },
      {
        id: 'npc_chai',
        name: 'রাজু চা-ওয়ালা',
        role: 'মেট্রো চায়ের দোকানদার',
        city: 'মহানগর মেট্রো',
        x: -14,
        z: 10.2,
        yaw: 0.6,
        variant: 2,
        faceIdx: 4,
        greeting: 'গরম মশলা চা! এক কাপ চা খেলে ৩০ সেকেন্ডের জন্য সুপার-ফাস্ট দৌড়ানোর শক্তি পাবেন, যা দিয়ে আরপিএফ-কে সহজেই পেছনে ফেলা যায়!',
        options: [
          { label: 'মশলা চা কিনুন (₹২০)', action: 'chai' },
          { label: 'গোপন ফোন কোড জানুন', action: 'reply', responseText: 'ফোন [P] খুলে ডায়াল করুন 1111 বুলেট বাইকের জন্য, 5555 বন্দে ভারতে চড়ার জন্য, বা 9999 ₹৫,০০০ টাকার জন্য!' },
          { label: 'ধন্যবাদ রাজু!', action: 'close' },
        ],
      },
      {
        id: 'npc_watchman',
        name: 'বাহাদুর কাকা',
        role: 'আপন ঘরের দারোয়ান',
        city: 'মহানগর মেট্রো',
        x: PLAYER_HOUSE_POS[0] - 5.2,
        z: PLAYER_HOUSE_POS[1] + 2.5,
        yaw: -0.8,
        variant: 0,
        faceIdx: 3,
        greeting: 'স্বাগতম সাহেব! আপনার নিজস্ব বাংলো "আপন ঘর" তৈরি। ড্রাইভওয়েতে বুলেট ৩৫০ পার্ক করা আছে, আর ভেতরে যেকোনো সময় বিশ্রাম নিতে পারবেন।',
        options: [
          { label: 'বাড়ির চিঠি ও বোনাস নিন (+₹১৫০)', action: 'reward', responseText: 'এই নিন প্রতিবেশীদের পাঠানো ₹১৫০ পার্সেল ডেলিভারি বোনাস!' },
          { label: 'বাড়ি কীভাবে ব্যবহার করব?', action: 'reply', responseText: 'সামনের বারান্দার দরজায় গিয়ে [E] চাপুন — সকাল পর্যন্ত ঘুম, দৈনিক হাতখরচ সংগ্রহ বা আরপিএফ থেকে লুকিয়ে থাকতে পারবেন!' },
          { label: 'পরে দেখা হবে', action: 'close' },
        ],
      },
      {
        id: 'npc_auto',
        name: 'পাপ্পু অটো চালক',
        role: 'মেট্রো ট্যাক্সি ও অটো ইউনিয়ন',
        city: 'মহানগর মেট্রো',
        x: 2,
        z: 4,
        yaw: -0.4,
        variant: 3,
        faceIdx: 5,
        greeting: 'কোথায় যাবেন দাদা? আমার অটো-রিকশা চালিয়ে পাশের খেতপুর গ্রাম, পাহাড়পুর শৈলশহর আর সমুদ্রপুর সৈকতে ঘুরে আসতে পারেন!',
        options: [
          { label: 'রুট পরীক্ষা করতে সাহায্য (+₹১৫০)', action: 'reward', responseText: 'ধন্যবাদ বন্ধু! সামনের রাস্তা দেখে দেওয়ার জন্য এই ₹১৫০ নিন!' },
          { label: 'পাহাড়ে কোন ট্রেন যায়?', action: 'reply', responseText: 'নীলগিরি হেরিটেজ স্টিম ট্রেন সরাসরি পাহাড়পুর রিজে ওঠে, অথবা ঘাট রোড দিয়ে বাইকেও যেতে পারেন!' },
          { label: 'চলো!', action: 'close' },
        ],
      },
      {
        id: 'npc_kisan',
        name: 'হরিশ কিষাণ',
        role: 'গ্রামের প্রবীণ ব্যক্তি',
        city: 'খেতপুর গ্রাম',
        x: -186,
        z: -133,
        yaw: 0.4,
        variant: 4,
        faceIdx: 3,
        greeting: 'নমস্কার! খেতপুর গ্রামে স্বাগতম। রাজধানী এক্সপ্রেস ও মালগাড়ি দুটিই আমাদের হল্ট স্টেশনের পাশ দিয়ে যায়।',
        options: [
          { label: 'শহরের খবরের কাগজ দিন (+₹১৫০)', action: 'reward', responseText: 'অনেক ধন্যবাদ! মহানগর থেকে খবর আনার জন্য এই ₹১৫০ নিন।' },
          { label: 'বিদায়', action: 'close' },
        ],
      },
      {
        id: 'npc_hill',
        name: 'তেনজিং গাইড',
        role: 'পাহাড়ি ট্রেইল গাইড',
        city: 'পাহাড়পুর শৈলশহর',
        x: 191,
        z: -156,
        yaw: -0.5,
        variant: 5,
        faceIdx: 5,
        greeting: 'পাহাড়পুরে স্বাগতম! এখানে কুয়াশার দিকে নজর রাখুন। আমাদের রিজ প্ল্যাটফর্ম থেকে হেরিটেজ স্টিম ট্রেনে চড়তে পারেন!',
        options: [
          { label: 'পাহাড়ি তথ্য বিনিময় (+₹১৫০)', action: 'reward', responseText: 'পাহাড়পুর রিজে আসার জন্য ₹১৫০ নিন! [G] চেপে স্টিম ইঞ্জিন চালিয়ে দেখুন!' },
          { label: 'বিদায়', action: 'close' },
        ],
      },
      {
        id: 'npc_ind',
        name: 'ফোরম্যান বর্মা',
        role: 'স্টিল ইয়ার্ড সুপারভাইজার',
        city: 'উদ্যোগ নগর',
        x: -186,
        z: 184,
        yaw: 0.7,
        variant: 6,
        faceIdx: 3,
        greeting: 'উদ্যোগ নগরে স্বাগতম! আমাদের ডব্লিউডিজি-৪ মালগাড়ি এখান থেকে খেতপুর পর্যন্ত ভারী কন্টেইনার বহন করে।',
        options: [
          { label: 'কার্গো তালিকা পরীক্ষা (+₹১৫০)', action: 'reward', responseText: 'সব কন্টেইনার ঠিক আছে! পরীক্ষার বোনাস হিসেবে ₹১৫০ নিন।' },
          { label: 'বিদায়', action: 'close' },
        ],
      },
      {
        id: 'npc_coast',
        name: 'জেভিয়ার মৎস্যজীবী',
        role: 'কোঙ্কণ উপকূলের নাবিক',
        city: 'সমুদ্রপুর উপকূল',
        x: 192,
        z: 184,
        yaw: -0.8,
        variant: 1,
        faceIdx: 4,
        greeting: 'স্বাগতম! বন্দে ভারত এক্সপ্রেস আর লোকাল ইএমইউ দুটিই সমুদ্রপুর জংশন সৈকতের কাছে থামে!',
        options: [
          { label: 'মাছ ধরার জাল টানতে সাহায্য (+₹১৫০)', action: 'reward', responseText: 'ধন্যবাদ বন্ধু! আজকের মাছ ধরা থেকে এই ₹১৫০ নিন!' },
          { label: 'বিদায়', action: 'close' },
        ],
      },
    ];

    npcConfigs.forEach((nc) => {
      const char = createCharacter('npc', nc.variant, this.textures.faceTextures[nc.faceIdx]);
      const y = groundHeightAt(nc.x, nc.z);
      char.group.position.set(nc.x, y, nc.z);
      char.group.rotation.y = nc.yaw;
      this.scene.add(char.group);
      this.cityNpcs.push({
        id: nc.id,
        name: nc.name,
        role: nc.role,
        city: nc.city,
        greeting: nc.greeting,
        options: nc.options,
        char,
        pos: new THREE.Vector3(nc.x, y, nc.z),
        baseYaw: nc.yaw,
        rewardClaimed: false,
      });
    });

    // Spawn Indian Cars & Bikes across all 5 neighboring cities + Player's Driveway!
    const initialSpawns: Array<{ type: VehicleType; x: number; z: number; yaw: number; ai?: boolean }> = [
      // Metro starting plaza & Player's House Driveway
      { type: 'auto', x: 1, z: 6, yaw: -0.4 },
      { type: 'taxi', x: -5, z: 10, yaw: 0.6 },
      { type: 'bullet', x: PLAYER_HOUSE_POS[0] - 6.8, z: PLAYER_HOUSE_POS[1] + 1.5, yaw: Math.PI }, // Parked in Player Driveway!
      { type: 'suv', x: 8, z: 16, yaw: 1.2 },
      { type: 'sportbike', x: -10, z: 14, yaw: -1.1 },
      // Village
      { type: 'bullet', x: -184, z: -131, yaw: 0.5 },
      { type: 'auto', x: -198, z: -140, yaw: -0.9 },
      // Hill Station
      { type: 'suv', x: 199, z: -154, yaw: 0.3 },
      { type: 'bullet', x: 186, z: -162, yaw: -0.5 },
      // Industrial
      { type: 'taxi', x: -183, z: 186, yaw: 0.8 },
      { type: 'suv', x: -200, z: 192, yaw: -0.2 },
      // Coastal
      { type: 'sportbike', x: 188, z: 190, yaw: 0.4 },
      { type: 'auto', x: 200, z: 182, yaw: -1.2 },
      // Bridgehead station pickups
      { type: 'bullet', x: 150, z: -10, yaw: -0.6 },
      { type: 'taxi', x: -152, z: -12, yaw: 0.7 },
      // AI cruising vehicles around Metro & Cities
      { type: 'taxi', x: 20, z: 14, yaw: 0, ai: true },
      { type: 'auto', x: -20, z: -10, yaw: Math.PI, ai: true },
      { type: 'suv', x: 186, z: 170, yaw: 0.5, ai: true },
    ];

    initialSpawns.forEach((sp, i) => {
      this.spawnVehicle(sp.type, sp.x, sp.z, sp.yaw, Boolean(sp.ai), `veh_${i}`);
    });

    // RPF Ground Chaser & Police Jeep (with face)
    const rpfGroundChar = createCharacter('rpf', 9, this.textures.faceTextures[2]);
    rpfGroundChar.group.visible = false;
    this.scene.add(rpfGroundChar.group);
    this.rpfGroundChaser = {
      char: rpfGroundChar,
      pos: new THREE.Vector3(),
      yaw: 0,
      active: false,
    };

    const jeepAssembly = buildVehicleAssembly('police');
    jeepAssembly.group.visible = false;
    this.scene.add(jeepAssembly.group);
    this.rpfPoliceJeep = {
      id: 'rpf_jeep',
      type: 'police',
      assembly: jeepAssembly,
      pos: new THREE.Vector3(0, 0, 40),
      yaw: 0,
      speed: 0,
      aiControlled: true,
    };

    // Rain particle system
    const rainCount = 1200;
    const rainGeo = new THREE.BufferGeometry();
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPositions[i * 3] = (Math.random() - 0.5) * 90;
      rainPositions[i * 3 + 1] = Math.random() * 45;
      rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.24,
      transparent: true,
      opacity: 0.65,
    });
    this.rainPoints = new THREE.Points(rainGeo, rainMat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    this.scene.add(this.rainPoints);
  }

  private spawnVehicle(
    type: VehicleType,
    x: number,
    z: number,
    yaw: number,
    aiControlled: boolean,
    id: string
  ): RoadVehicleRuntime {
    const assembly = buildVehicleAssembly(type);
    const y = groundHeightAt(x, z);
    assembly.group.position.set(x, y, z);
    assembly.group.rotation.y = yaw;
    this.scene.add(assembly.group);
    const rt: RoadVehicleRuntime = {
      id,
      type,
      assembly,
      pos: new THREE.Vector3(x, y, z),
      yaw,
      speed: aiControlled ? 10 : 0,
      aiControlled,
      aiCenter: new THREE.Vector3(x, y, z),
      aiAngle: Math.random() * Math.PI * 2,
    };
    this.vehicles.push(rt);
    return rt;
  }

  private bindEvents() {
    this.container.tabIndex = 0;
    this.container.style.outline = 'none';
    this.container.focus();

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleWindowBlur = () => {
    this.keys = {};
    this.virtualMoveX = 0;
    this.virtualMoveZ = 0;
    this.virtualSprint = false;
    this.virtualBrake = false;
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.container.focus();
    this.isDraggingCam = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isDraggingCam) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.camYawOffset -= dx * 0.0055;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, 0.05, 0.85);
  };

  private handlePointerUp = () => {
    this.isDraggingCam = false;
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }
    this.keys[e.code] = true;

    if (e.code === 'KeyF') {
      this.triggerPrimaryInteract();
    } else if (e.code === 'KeyG') {
      this.triggerDriveTrain();
    } else if (e.code === 'KeyE') {
      this.triggerTicketOrHouse();
    } else if (e.code === 'KeyT') {
      this.triggerTalkNPC();
    } else if (e.code === 'KeyH') {
      this.triggerHorn();
    } else if (e.code === 'KeyC') {
      this.cycleCameraMode();
    } else if (e.code === 'KeyP') {
      this.onTogglePhone();
    } else if (e.code === 'Escape') {
      this.closeNPCDialogue();
      this.closeHouseMenu();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  public setVirtualMove(x: number, z: number) {
    this.virtualMoveX = x;
    this.virtualMoveZ = z;
  }

  public setVirtualSprint(active: boolean) {
    this.virtualSprint = active;
  }

  public setVirtualBrake(active: boolean) {
    this.virtualBrake = active;
  }

  public setGraphicsQuality(quality: GraphicsQuality) {
    this.graphicsQuality = quality;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const maxDpr = quality === 'ultra' ? 2 : quality === 'high' ? 1.5 : 1;
    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxDpr);

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }

    if (!this.isSoftwareGl) {
      const shadowRes = quality === 'ultra' ? 4096 : quality === 'high' ? 2048 : 1024;
      this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
      this.sunLight.shadow.needsUpdate = true;
      if (this.bloomPass) {
        this.bloomPass.enabled = quality !== 'medium';
      }
    }

    this.renderer.toneMappingExposure = quality === 'ultra' ? 1.12 : quality === 'high' ? 1.06 : 1.0;
    const label = quality === 'ultra' ? 'আল্ট্রা হাই' : quality === 'high' ? 'হাই' : 'মিডিয়াম';
    this.showToast(`গ্রাফিক্স কোয়ালিটি: ${label}`);
    this.pushHUDState();
  }

  public cycleGraphicsQuality() {
    const order: GraphicsQuality[] = ['ultra', 'high', 'medium'];
    const next = order[(order.indexOf(this.graphicsQuality) + 1) % order.length];
    this.setGraphicsQuality(next);
  }

  public triggerJump() {
    if (this.mode === 'foot' && this.playerOnGround) {
      this.playerVelY = this.superJump ? 18 : 8.5;
      this.playerOnGround = false;
    }
  }

  public triggerHorn() {
    if (this.mode === 'train-driver' || this.mode === 'train-passenger') {
      this.sound.playTrainHorn();
      this.showToast('ডুয়াল-টোন লোকো হর্ন!');
    } else if (this.mode === 'vehicle') {
      this.sound.playCarHorn();
    }
  }

  public cycleCameraMode() {
    const order: CameraMode[] = ['follow', 'first-person', 'cinematic'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    this.showToast(
      `ক্যামেরা: ${
        this.cameraMode === 'follow'
          ? 'থার্ড পারসন'
          : this.cameraMode === 'first-person'
          ? 'ফার্স্ট পারসন'
          : 'সিনেম্যাটিক ওয়াইড'
      }`
    );
    this.pushHUDState();
  }

  public toggleMute(): boolean {
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    this.pushHUDState();
    return next;
  }

  public setWeather(w: WeatherType) {
    this.weather = w;
    this.rainPoints.visible = w === 'rain';
    this.showToast(`আবহাওয়া পরিবর্তন: ${w === 'rain' ? 'ভারতীয় বর্ষা' : w === 'fog' ? 'পাহাড়ি কুয়াশা' : 'পরিষ্কার আকাশ'}`);
    this.pushHUDState();
  }

  public setTimeOfDay(hour: number) {
    this.timeOfDay = ((hour % 24) + 24) % 24;
    this.pushHUDState();
  }

  public fastTravel(cityId: CityId) {
    const city = CITIES.find((c) => c.id === cityId);
    if (!city) return;
    if (this.mode !== 'foot') {
      this.exitCurrentRide(true);
    }
    const [sx, sz] = city.spawnPos;
    this.playerPos.set(sx, groundHeightAt(sx, sz), sz);
    this.playerVelY = 0;
    this.showToast(`দ্রুত ভ্রমণ: ${city.name}`);
    this.pushHUDState();
  }

  public buyTicket(trainId: TrainId | 'all'): boolean {
    const price = trainId === 'all' ? 500 : TRAIN_SPECS[trainId].ticketPrice;
    const label = trainId === 'all' ? 'অল-ইন্ডিয়া রেল পাস' : TRAIN_SPECS[trainId].name;
    if (this.cash < price) {
      this.showToast(`${label} কিনতে ₹${price} প্রয়োজন!`);
      return false;
    }
    this.cash -= price;
    const ticket: TicketRecord = {
      id: `TKT-${Math.floor(100000 + Math.random() * 899999)}`,
      trainId,
      trainName: label,
      farePaid: price,
      issuedAt: this.formatClock(this.timeOfDay),
      verified: false,
    };
    this.tickets.unshift(ticket);
    this.sound.playTicketChime();
    this.showToast(`টিকিট বুক হয়েছে: ${label} (₹${price})`);

    // If TTE confrontation was waiting, immediately resolve it cleanly!
    if (this.confrontation && this.confrontation.active && this.hasValidTicketFor(this.confrontation.trainId)) {
      this.confrontation = {
        ...this.confrontation,
        hasTicket: true,
        tteStatus: 'verified',
        message: 'মোবাইল রেলটিকিটের মাধ্যমে টিকিট যাচাই সফল হয়েছে! শুভ যাত্রা!',
      };
      this.ticketsVerifiedCount++;
      setTimeout(() => {
        if (this.confrontation?.tteStatus === 'verified') {
          this.confrontation = null;
          this.pushHUDState();
        }
      }, 2200);
    }

    this.pushHUDState();
    return true;
  }

  private hasValidTicketFor(trainId: TrainId): boolean {
    return this.tickets.some((t) => t.trainId === 'all' || t.trainId === trainId);
  }

  public resolveConfrontation(choice: 'pay-fine' | 'evade') {
    const current = this.confrontation;
    if (!current) return;
    const train = this.trains.get(current.trainId);

    if (choice === 'pay-fine') {
      if (this.cash >= current.fineAmount) {
        this.cash -= current.fineAmount;
        this.sound.playTicketChime();
        this.showToast(`টিটিই জরিমানা ₹${current.fineAmount} পরিশোধ করা হয়েছে।`);
        this.confrontation = null;
        if (train) train.checkedThisVisit = true;
      } else {
        this.showToast('জরিমানা দেওয়ার মতো টাকা নেই! আরপিএফ-কে খবর দেওয়া হয়েছে!');
        choice = 'evade';
      }
    }

    if (choice === 'evade') {
      this.wantedLevel = Math.max(2, this.wantedLevel);
      this.wantedCooldown = 18;
      this.sound.playTTEWhistle();
      this.confrontation = {
        ...current,
        tteStatus: 'chasing',
        message: 'আরপিএফ সতর্কতা! কনস্টেবলরা কোচের ভেতর আপনাকে তাড়া করছে — দৌড়ান বা লাফিয়ে নামুন!',
      };
      if (train) {
        train.checkedThisVisit = true;
        train.rpfOnBoard.forEach((rpf) => {
          rpf.active = true;
          rpf.char.group.visible = true;
        });
      }
      this.showToast('ওয়ান্টেড লেভেল ২: চলন্ত ট্রেনের ভেতর আরপিএফ ধাওয়া!');
      setTimeout(() => {
        if (this.confrontation?.tteStatus === 'chasing') {
          this.confrontation = null;
          this.pushHUDState();
        }
      }, 3200);
    }

    this.pushHUDState();
  }

  public executeCheatCode(rawCode: string): { ok: boolean; message: string } {
    const code = rawCode.trim();
    const spawnOffset = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw)).multiplyScalar(4.5);
    const sx = this.playerPos.x + spawnOffset.x;
    const sz = this.playerPos.z + spawnOffset.z;

    switch (code) {
      case '1111':
        this.spawnVehicle('bullet', sx, sz, this.playerYaw, false, `cheat_${Date.now()}`);
        this.showToast('চিট চালু: রয়্যাল বুলেট ৩৫০ এসেছে!');
        return { ok: true, message: 'সামনেই রয়্যাল বুলেট ৩৫০ হাজির!' };
      case '2222':
        this.spawnVehicle('auto', sx, sz, this.playerYaw, false, `cheat_${Date.now()}`);
        this.showToast('চিট চালু: অটো-রিকশা এসেছে!');
        return { ok: true, message: 'সামনে অটো-রিকশা চলে এসেছে!' };
      case '3333':
        this.spawnVehicle('taxi', sx, sz, this.playerYaw, false, `cheat_${Date.now()}`);
        this.showToast('চিট চালু: কালী-পিলি ট্যাক্সি এসেছে!');
        return { ok: true, message: 'সামনে কালী-পিলি ট্যাক্সি হাজির!' };
      case '4444':
        this.spawnVehicle('suv', sx, sz, this.playerYaw, false, `cheat_${Date.now()}`);
        this.showToast('চিট চালু: দেশি ৪x৪ থার এসেছে!');
        return { ok: true, message: 'সামনে দেশি ৪x৪ এসইউভি হাজির!' };
      case '5555': {
        const vb = this.trains.get('vande-bharat');
        if (vb) {
          this.exitCurrentRide(true);
          this.boardTrain('vande-bharat', 'train-passenger', 0);
          this.showToast('চিট চালু: বন্দে ভারত এক্সপ্রেসে উঠেছে!');
          return { ok: true, message: 'সরাসরি বন্দে ভারত এক্সপ্রেসে পৌঁছে গেছেন!' };
        }
        return { ok: false, message: 'ট্রেন এখন পাওয়া যাচ্ছে না' };
      }
      case '7777':
        this.superJump = !this.superJump;
        this.showToast(`সুপার জাম্প: ${this.superJump ? 'চালু' : 'বন্ধ'}`);
        return { ok: true, message: `সুপার জাম্প ${this.superJump ? 'চালু করা হয়েছে' : 'বন্ধ করা হয়েছে'}!` };
      case '8888':
        this.clearWanted();
        this.showToast('চিট চালু: আরপিএফ ওয়ান্টেড মুক্ত!');
        return { ok: true, message: 'সকল আরপিএফ ওয়ান্টেড স্টার মুছে ফেলা হয়েছে!' };
      case '9999':
        this.cash += 5000;
        this.sound.playTicketChime();
        this.showToast('চিট চালু: +₹৫,০০০ টাকা যোগ হয়েছে!');
        this.pushHUDState();
        return { ok: true, message: 'ওয়ালেটে ₹৫,০০০ টাকা যোগ হয়েছে!' };
      case '0000': {
        const order: WeatherType[] = ['clear', 'rain', 'fog'];
        const next = order[(order.indexOf(this.weather) + 1) % order.length];
        this.setWeather(next);
        const wLabel = next === 'clear' ? 'পরিষ্কার' : next === 'rain' ? 'বর্ষা' : 'কুয়াশা';
        return { ok: true, message: `আবহাওয়া পরিবর্তন: ${wLabel}` };
      }
      default:
        return { ok: false, message: 'ভুল চিট কোড! তালিকা দেখুন।' };
    }
  }

  private clearWanted() {
    this.wantedLevel = 0;
    this.wantedCooldown = 0;
    this.confrontation = null;
    this.trains.forEach((tr) => {
      tr.rpfOnBoard.forEach((r) => {
        r.active = false;
        r.char.group.visible = false;
      });
    });
    if (this.rpfGroundChaser) {
      this.rpfGroundChaser.active = false;
      this.rpfGroundChaser.char.group.visible = false;
    }
    if (this.rpfPoliceJeep) {
      this.rpfPoliceJeep.assembly.group.visible = false;
    }
    this.pushHUDState();
  }

  public triggerTicketOrHouse() {
    if (this.isNearPlayerHouse()) {
      this.houseOpen = true;
      this.pushHUDState();
      return;
    }
    const nearBooth = this.findNearestTicketCounter();
    if (nearBooth) {
      this.onOpenTicketCounter(nearBooth);
    }
  }

  public closeHouseMenu() {
    if (this.houseOpen) {
      this.houseOpen = false;
      this.pushHUDState();
    }
  }

  public performHouseAction(action: 'rest' | 'lay-low' | 'allowance' | 'spawn-bike') {
    if (action === 'rest') {
      this.timeOfDay = 7.0;
      this.houseAllowanceReady = true;
      this.showToast('আপন ঘরে বিশ্রাম সম্পূর্ণ! সুপ্রভাত (০৭:০০)।');
    } else if (action === 'lay-low') {
      this.clearWanted();
      this.showToast('বাড়িতে লুকিয়ে ছিলেন — আরপিএফ ওয়ান্টেড মুক্ত!');
    } else if (action === 'allowance') {
      if (this.houseAllowanceReady) {
        this.cash += 250;
        this.houseAllowanceReady = false;
        this.sound.playTicketChime();
        this.showToast('দৈনিক হাতখরচ ₹২৫০ সংগ্রহ করেছেন!');
      } else {
        this.showToast('আজকের টাকা নেওয়া হয়েছে! আবার পেতে সকাল পর্যন্ত ঘুমান।');
      }
    } else if (action === 'spawn-bike') {
      this.spawnVehicle('bullet', PLAYER_HOUSE_POS[0] - 6.8, PLAYER_HOUSE_POS[1] + 1.5, Math.PI, false, `home_bike_${Date.now()}`);
      this.showToast('ড্রাইভওয়েতে আপনার রয়্যাল বুলেট ৩৫০ পার্ক করা হয়েছে!');
    }
    this.pushHUDState();
  }

  public triggerTalkNPC() {
    const npc = this.findNearestNPC();
    if (!npc) return;
    this.activeNpcRef = npc;
    // Turn NPC to face player
    npc.char.group.rotation.y = Math.atan2(this.playerPos.x - npc.pos.x, this.playerPos.z - npc.pos.z);
    this.npcDialogue = {
      npcId: npc.id,
      name: npc.name,
      role: npc.role,
      city: npc.city,
      greeting: npc.greeting,
      replyText: null,
      options: npc.options,
    };
    this.pushHUDState();
  }

  public selectNPCOption(idx: number) {
    if (!this.npcDialogue) return;
    const opt = this.npcDialogue.options[idx];
    if (!opt) return;

    if (opt.action === 'close') {
      this.closeNPCDialogue();
      return;
    }
    if (opt.action === 'open-tickets') {
      this.closeNPCDialogue();
      this.onOpenTicketCounter('metro');
      return;
    }
    if (opt.action === 'chai') {
      if (this.cash < 20) {
        this.npcDialogue = { ...this.npcDialogue, replyText: 'বন্ধু, চায়ের দাম ₹২০!' };
      } else {
        this.cash -= 20;
        this.chaiBoostTimer = 30;
        this.sound.playTicketChime();
        this.npcDialogue = {
          ...this.npcDialogue,
          replyText: 'গরম মশলা চা উপভোগ করুন! (+৩০ সেকেন্ডের দ্রুত দৌড়ানোর ক্ষমতা!)',
        };
      }
      this.pushHUDState();
      return;
    }
    if (opt.action === 'reward') {
      if (this.activeNpcRef && !this.activeNpcRef.rewardClaimed) {
        this.activeNpcRef.rewardClaimed = true;
        this.cash += 150;
        this.sound.playTicketChime();
        this.npcDialogue = {
          ...this.npcDialogue,
          replyText: opt.responseText || 'সাহায্যের জন্য এই ₹১৫০ নিন!',
        };
      } else {
        this.npcDialogue = {
          ...this.npcDialogue,
          replyText: 'আবারও ধন্যবাদ! ৫টি শহরে নিরাপদে ভ্রমণ করুন।',
        };
      }
      this.pushHUDState();
      return;
    }
    if (opt.action === 'reply') {
      this.npcDialogue = {
        ...this.npcDialogue,
        replyText: opt.responseText || 'আপনার যাত্রা শুভ হোক!',
      };
      this.pushHUDState();
    }
  }

  public closeNPCDialogue() {
    if (this.npcDialogue) {
      if (this.activeNpcRef) {
        this.activeNpcRef.char.group.rotation.y = this.activeNpcRef.baseYaw;
      }
      this.npcDialogue = null;
      this.activeNpcRef = null;
      this.pushHUDState();
    }
  }

  public triggerDriveTrain() {
    if (this.mode === 'train-driver') {
      this.exitCurrentRide(false);
      return;
    }
    if (this.mode === 'train-passenger' && this.activeTrainId) {
      const tid = this.activeTrainId;
      this.mode = 'train-driver';
      this.playerChar.group.visible = false;
      this.confrontation = null;
      this.showToast(`${TRAIN_SPECS[tid].name} চালাচ্ছেন — W গতি · S/Space ব্রেক · H হর্ন`);
      this.pushHUDState();
      return;
    }
    const nearTrain = this.findNearestTrain();
    if (nearTrain && nearTrain.dist < 11) {
      this.boardTrain(nearTrain.train.id, 'train-driver', 0);
    }
  }

  public triggerPrimaryInteract() {
    if (this.mode === 'vehicle') {
      this.exitCurrentRide(false);
      return;
    }
    if (this.mode === 'train-passenger' || this.mode === 'train-driver') {
      this.exitCurrentRide(false);
      return;
    }

    if (this.isNearPlayerHouse()) {
      this.houseOpen = true;
      this.pushHUDState();
      return;
    }

    const nearBooth = this.findNearestTicketCounter();
    if (nearBooth) {
      this.onOpenTicketCounter(nearBooth);
      return;
    }

    const nearNpc = this.findNearestNPC();
    if (nearNpc) {
      this.triggerTalkNPC();
      return;
    }

    const nearVeh = this.findNearestVehicle();
    if (nearVeh && nearVeh.dist < 4.2) {
      this.enterVehicle(nearVeh.vehicle);
      return;
    }

    const nearTr = this.findNearestTrain();
    if (nearTr && nearTr.dist < 9.5) {
      this.boardTrain(nearTr.train.id, 'train-passenger', nearTr.coachIdx);
    }
  }

  private enterVehicle(veh: RoadVehicleRuntime) {
    this.mode = 'vehicle';
    this.activeVehicle = veh;
    veh.aiControlled = false;
    this.playerChar.group.visible = false;
    this.showToast(`${VEHICLE_SPECS[veh.type].name} চালাচ্ছেন`);
    this.pushHUDState();
  }

  private boardTrain(trainId: TrainId, targetMode: 'train-passenger' | 'train-driver', coachIdx: number) {
    const train = this.trains.get(trainId);
    if (!train) return;
    this.mode = targetMode;
    this.activeTrainId = trainId;
    this.localCoachIdx = Math.max(0, Math.min(TRAIN_SPECS[trainId].coachCount - 1, coachIdx));
    this.localX = 0;
    this.localZ = 0;
    train.checkedThisVisit = false;

    if (targetMode === 'train-passenger') {
      const cg = train.assembly.coachGroups[this.localCoachIdx];
      cg.add(this.playerChar.group);
      this.playerChar.group.visible = true;
      this.playerChar.group.position.set(0, 0.86, 0);
      this.playerYaw = Math.PI;
      this.showToast(`${TRAIN_SPECS[trainId].name} (কোচ ${this.localCoachIdx + 1})-এ উঠেছেন — টিটিই থেকে সাবধান!`);
    } else {
      this.playerChar.group.visible = false;
      this.showToast(`লোকো পাইলট কেবিন: ${TRAIN_SPECS[trainId].name} — Space/S দিয়ে থামান`);
    }
    this.pushHUDState();
  }

  private exitCurrentRide(silent: boolean) {
    if (this.mode === 'vehicle' && this.activeVehicle) {
      const v = this.activeVehicle;
      const sideX = Math.cos(v.yaw) * 2.4;
      const sideZ = -Math.sin(v.yaw) * 2.4;
      this.playerPos.set(v.pos.x + sideX, groundHeightAt(v.pos.x + sideX, v.pos.z + sideZ), v.pos.z + sideZ);
      this.activeVehicle = null;
      this.playerChar.group.visible = true;
      this.scene.add(this.playerChar.group);
      this.mode = 'foot';
      if (!silent) this.showToast('গাড়ি থেকে নেমেছেন');
    } else if ((this.mode === 'train-passenger' || this.mode === 'train-driver') && this.activeTrainId) {
      const train = this.trains.get(this.activeTrainId);
      if (train) {
        const refGroup =
          this.mode === 'train-driver'
            ? train.assembly.locoGroup
            : train.assembly.coachGroups[this.localCoachIdx];
        refGroup.updateWorldMatrix(true, false);
        _v1.set(3.1, 0, this.localZ).applyMatrix4(refGroup.matrixWorld);
        this.playerPos.set(_v1.x, groundHeightAt(_v1.x, _v1.z) + 0.3, _v1.z);
        this.confrontation = null;
      }
      this.scene.add(this.playerChar.group);
      this.playerChar.group.visible = true;
      this.activeTrainId = null;
      this.mode = 'foot';
      if (!silent) this.showToast('ট্রেন থেকে নেমেছেন');
    }
    this.pushHUDState();
  }

  private isNearPlayerHouse(): boolean {
    return this.playerPos.distanceTo(this.worldRefs.playerHouseDoorPos) < 5.2;
  }

  private findNearestNPC(): CityNPC | null {
    let best: CityNPC | null = null;
    let bestD = 3.8;
    for (const npc of this.cityNpcs) {
      const d = this.playerPos.distanceTo(npc.pos);
      if (d < bestD) {
        bestD = d;
        best = npc;
      }
    }
    return best;
  }

  private findNearestTicketCounter(): CityId | null {
    for (const tc of this.worldRefs.ticketCounters) {
      if (this.playerPos.distanceTo(tc.pos) < 5.2) {
        return tc.cityId;
      }
    }
    return null;
  }

  private findNearestVehicle(): { vehicle: RoadVehicleRuntime; dist: number } | null {
    let best: RoadVehicleRuntime | null = null;
    let bestD = Infinity;
    for (const v of this.vehicles) {
      const d = this.playerPos.distanceTo(v.pos);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best ? { vehicle: best, dist: bestD } : null;
  }

  private findNearestTrain(): { train: TrainRuntime; coachIdx: number; dist: number } | null {
    let bestTrain: TrainRuntime | null = null;
    let bestCoach = 0;
    let bestD = Infinity;
    this.trains.forEach((tr) => {
      const dLoco = this.playerPos.distanceTo(tr.assembly.locoGroup.position);
      if (dLoco < bestD) {
        bestD = dLoco;
        bestTrain = tr;
        bestCoach = 0;
      }
      tr.assembly.coachGroups.forEach((cg, idx) => {
        const dCoach = this.playerPos.distanceTo(cg.position);
        if (dCoach < bestD) {
          bestD = dCoach;
          bestTrain = tr;
          bestCoach = idx;
        }
      });
    });
    return bestTrain ? { train: bestTrain, coachIdx: bestCoach, dist: bestD } : null;
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    this.toastTimer = 3.2;
  }

  private formatClock(hours: number): string {
    const h = Math.floor(hours) % 24;
    const m = Math.floor((hours - Math.floor(hours)) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  private tick = () => {
    if (this.disposed) return;
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    this.updateDayNightAndWeather(dt, elapsed);
    this.updateTrains(dt, elapsed);
    this.updateVehicles(dt);
    this.updatePlayer(dt, elapsed);
    this.updateRPFGroundChase(dt, elapsed);
    this.updateSteamParticles(dt);
    this.updateCamera(dt);

    if (this.chaiBoostTimer > 0) {
      this.chaiBoostTimer = Math.max(0, this.chaiBoostTimer - dt);
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }

    const activeTrain = this.activeTrainId ? this.trains.get(this.activeTrainId) : null;
    const trainSpeedKmh = activeTrain ? Math.abs(activeTrain.speedMps * 3.6) : 0;
    this.sound.updateAmbience(dt, this.weather === 'rain', trainSpeedKmh, this.wantedLevel > 0);

    if (!this.isSoftwareGl && this.composer && this.graphicsQuality !== 'medium') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.12) {
      this.hudThrottle = 0;
      this.pushHUDState();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateDayNightAndWeather(dt: number, elapsed: number) {
    // 1 game hour = 14 real seconds
    this.timeOfDay = (this.timeOfDay + dt / 14) % 24;
    const h = this.timeOfDay;

    // Auto-cycle weather slowly every ~95 seconds
    this.weatherAutoTimer -= dt;
    if (this.weatherAutoTimer <= 0) {
      this.weatherAutoTimer = 95;
      const cycle: WeatherType[] = ['clear', 'clear', 'rain', 'fog'];
      const next = cycle[(cycle.indexOf(this.weather) + 1) % cycle.length];
      this.setWeather(next);
    }

    // Sun angle & color
    const sunAngle = ((h - 6) / 24) * Math.PI * 2;
    const sunHeight = Math.sin(sunAngle);
    const isNight = h < 5.5 || h > 19.2;

    if (h >= 5 && h < 7.5) {
      const k = (h - 5) / 2.5;
      _cFog.copy(_cSkyDawn).lerp(_cSkyDay, k);
      _cSkyTop.copy(_cSkyTopDawn).lerp(_cSkyTopDay, k);
    } else if (h >= 7.5 && h < 17) {
      _cFog.copy(_cSkyDay);
      _cSkyTop.copy(_cSkyTopDay);
    } else if (h >= 17 && h < 19.5) {
      const k = (h - 17) / 2.5;
      _cFog.copy(_cSkyDay).lerp(_cSkySunset, k);
      _cSkyTop.copy(_cSkyTopDay).lerp(_cSkyTopSunset, k);
    } else {
      _cFog.copy(_cSkyNight);
      _cSkyTop.copy(_cSkyTopNight);
    }

    if (this.weather === 'rain') {
      _cFog.lerp(_cSkyRain, 0.72);
      _cSkyTop.lerp(_cSkyRain, 0.78);
    } else if (this.weather === 'fog') {
      _cFog.lerp(_cSkyFogWeather, 0.65);
      _cSkyTop.lerp(_cSkyFogWeather, 0.55);
    }

    (this.scene.background as THREE.Color).copy(_cFog);
    this.worldRefs.skyTopMat.uniforms.topColor.value.copy(_cSkyTop);
    this.worldRefs.skyTopMat.uniforms.bottomColor.value.copy(_cFog);

    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(_cFog);
    fog.density = this.weather === 'fog' ? 0.0038 : this.weather === 'rain' ? 0.0018 : 0.00058;

    const sunIntensity = isNight ? 0.28 : THREE.MathUtils.clamp(0.45 + sunHeight * 1.2, 0.38, 1.65);
    this.sunLight.intensity = this.weather === 'rain' ? sunIntensity * 0.55 : sunIntensity;
    this.sunLight.color.setHex(isNight ? 0x93c5fd : h > 16.8 || h < 7.2 ? 0xfdba74 : 0xfff7ed);
    const sunDx = Math.cos(sunAngle) * 110;
    const sunDy = Math.max(28, Math.abs(sunHeight) * 140);
    const sunDz = 55;
    this.sunLight.position.set(this.playerPos.x + sunDx, sunDy, this.playerPos.z + sunDz);
    this.sunLight.target.position.copy(this.playerPos);
    this.sunLight.target.updateMatrixWorld();

    // Update sun disc & drifting clouds
    this.worldRefs.sunDisc.visible = !isNight && this.weather === 'clear';
    this.worldRefs.sunDisc.position.set(sunDx * 4.2, Math.max(25, sunHeight * 380), sunDz * 4.2);
    this.worldRefs.cloudsGroup.rotation.y += dt * 0.012;
    this.worldRefs.cloudsGroup.visible = !isNight;

    this.hemiLight.intensity = isNight ? 0.34 : 0.74;
    this.fillLight.intensity = isNight ? 0.14 : 0.4;
    const dayEnv = this.graphicsQuality === 'ultra' ? 1.0 : this.graphicsQuality === 'high' ? 0.88 : 0.7;
    this.scene.environmentIntensity = isNight ? 0.35 : dayEnv;

    // Night illumination for streetlights, windows, train interiors & headlights
    const nightBoost = isNight ? 2.2 : 0.2;
    this.worldRefs.streetLightMats.forEach((m) => (m.emissiveIntensity = nightBoost));
    this.worldRefs.windowGlowMats.forEach((m) => (m.emissiveIntensity = isNight ? 1.45 : 0.15));

    // Dual-layer ocean & river wave shimmer
    this.textures.water.offset.x = (elapsed * 0.025) % 1;
    this.textures.water.offset.y = (elapsed * 0.018) % 1;
    this.textures.waterNormal.offset.x = (-elapsed * 0.032) % 1;
    this.textures.waterNormal.offset.y = (elapsed * 0.022) % 1;

    // Rain particle fall around camera
    if (this.weather === 'rain') {
      this.rainPoints.position.set(this.camera.position.x, 0, this.camera.position.z);
      const posArr = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posArr.count; i++) {
        let ry = posArr.getY(i) - dt * 36;
        if (ry < 0) ry = 42;
        posArr.setY(i, ry);
      }
      posArr.needsUpdate = true;
    }
  }

  private updateTrains(dt: number, elapsed: number) {
    const isNight = this.timeOfDay < 6 || this.timeOfDay > 18.8;

    this.trains.forEach((tr) => {
      const spec = TRAIN_SPECS[tr.id];
      const isPlayerDriving = this.mode === 'train-driver' && this.activeTrainId === tr.id;
      const isPlayerRiding = this.mode === 'train-passenger' && this.activeTrainId === tr.id;

      if (tr.stopCooldown > 0) tr.stopCooldown -= dt;

      if (isPlayerDriving) {
        const maxMps = spec.maxSpeedKmh / 3.6;
        const braking = Boolean(this.keys['Space'] || this.virtualBrake);
        const throttleUp = Boolean(this.keys['KeyW'] || this.keys['ArrowUp'] || this.virtualMoveZ > 0.25);
        const throttleDown = Boolean(this.keys['KeyS'] || this.keys['ArrowDown'] || this.virtualMoveZ < -0.25);

        if (braking) {
          tr.speedMps = THREE.MathUtils.damp(tr.speedMps, 0, 7.5, dt);
          if (Math.abs(tr.speedMps) < 0.35) tr.speedMps = 0;
        } else if (throttleUp) {
          tr.speedMps = Math.min(maxMps, tr.speedMps + spec.accel * dt);
        } else if (throttleDown) {
          if (tr.speedMps > 0.3) {
            // Apply smooth service brakes down to 0 first so pressing Down stops the train cleanly!
            tr.speedMps = Math.max(0, tr.speedMps - spec.accel * 2.1 * dt);
          } else {
            tr.speedMps = Math.max(-maxMps * 0.35, tr.speedMps - spec.accel * 0.8 * dt);
          }
        } else {
          tr.speedMps = THREE.MathUtils.damp(tr.speedMps, 0, 0.55, dt);
          if (Math.abs(tr.speedMps) < 0.25) tr.speedMps = 0;
        }
      } else {
        // Autonomous Indian Railways schedule: smoothly approach and halt 8s at EVERY station
        const currDist = ((tr.distance % tr.trackLength) + tr.trackLength) % tr.trackLength;
        let approachingStationId: string | null = null;
        let approachingStationName = 'স্টেশন';
        let closestAheadDist = Infinity;

        for (const st of tr.track.stationStops) {
          const stopDist = st.t * tr.trackLength;
          const ahead = ((stopDist - currDist) % tr.trackLength + tr.trackLength) % tr.trackLength;
          const canStopHere = st.stationId !== tr.lastStopStationId || tr.stopCooldown <= 0;
          if (canStopHere && ahead < closestAheadDist) {
            closestAheadDist = ahead;
            approachingStationId = st.stationId;
            approachingStationName = st.stationName;
          }
        }

        if (tr.targetStopTimer > 0) {
          tr.targetStopTimer -= dt;
          tr.speedMps = 0;
          if (tr.targetStopTimer <= 0) {
            tr.stopCooldown = 4.0;
            if (isPlayerRiding || this.playerPos.distanceTo(tr.assembly.locoGroup.position) < 48) {
              this.sound.playTrainHorn();
            }
          }
        } else if (approachingStationId && closestAheadDist < 6.5) {
          tr.targetStopTimer = 8.0; // Hold cleanly at platform for 8 seconds!
          tr.lastStopStationId = approachingStationId;
          tr.lastStopStationName = approachingStationName;
          tr.speedMps = 0;
          if (isPlayerRiding || this.playerPos.distanceTo(tr.assembly.locoGroup.position) < 35) {
            this.showToast(`${spec.name} থেমেছে: ${approachingStationName}`);
          }
        } else {
          const cruiseMps = (spec.maxSpeedKmh * 0.7) / 3.6;
          let targetMps = cruiseMps;
          if (approachingStationId && closestAheadDist < 38) {
            targetMps = Math.max(4.5, cruiseMps * (closestAheadDist / 38));
          }
          tr.speedMps = THREE.MathUtils.damp(tr.speedMps, targetMps, 2.4, dt);
        }
      }

      tr.distance = (tr.distance + tr.speedMps * dt + tr.trackLength) % tr.trackLength;

      // Place Locomotive & Coupled Coaches cleanly along CatmullRomCurve3
      const placeAlongTrack = (obj: THREE.Object3D, distOffset: number) => {
        const d = ((tr.distance - distOffset) % tr.trackLength + tr.trackLength) % tr.trackLength;
        const u = d / tr.trackLength;
        const pos = tr.track.curve.getPointAt(u);
        const tan = tr.track.curve.getTangentAt(u).normalize();
        obj.position.copy(pos);
        _v1.copy(pos).add(tan);
        obj.lookAt(_v1);
      };

      placeAlongTrack(tr.assembly.locoGroup, 0);
      const spacing = spec.coachLength + 0.75;
      tr.assembly.coachGroups.forEach((cg, idx) => {
        placeAlongTrack(cg, (idx + 1) * spacing);
      });

      // Headlights & interior coach lights
      if (tr.assembly.headlightSpot) {
        tr.assembly.headlightSpot.intensity = isNight || isPlayerDriving ? 4.5 : 0;
      }
      tr.assembly.headlightMat.emissiveIntensity = isNight ? 2.0 : 0.7;
      tr.assembly.interiorLightMats.forEach((m) => (m.emissiveIntensity = isNight ? 1.4 : 0.35));

      // Heritage Steam puffs
      if (spec.isSteam && tr.assembly.steamEmitterLocalPos && Math.random() < 0.35) {
        tr.assembly.locoGroup.updateWorldMatrix(true, false);
        const emitPos = tr.assembly.steamEmitterLocalPos.clone().applyMatrix4(tr.assembly.locoGroup.matrixWorld);
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 7, 7),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.65, roughness: 1 })
        );
        puff.position.copy(emitPos);
        this.scene.add(puff);
        this.steamPuffs.push({
          mesh: puff,
          vel: new THREE.Vector3((Math.random() - 0.5) * 1.2, 3.2, (Math.random() - 0.5) * 1.2),
          life: 1.5,
        });
      }

      // Update Active TTE Patrol & Inspection Inside Train
      this.updateTrainTTE(tr, dt, elapsed, isPlayerRiding);
    });
  }

  private updateTrainTTE(tr: TrainRuntime, dt: number, elapsed: number, isPlayerRiding: boolean) {
    const spec = TRAIN_SPECS[tr.id];
    const tte = tr.tte;
    const minCoach = tr.id === 'goods' ? spec.coachCount - 1 : 0;
    const maxCoach = spec.coachCount - 1;
    const halfL = spec.coachLength * 0.44;

    if (tte.pauseTimer > 0) {
      tte.pauseTimer -= dt;
      animateCharacter(tte.char, 0, elapsed);
    } else if (isPlayerRiding && !tr.checkedThisVisit && !this.confrontation) {
      // TTE walks purposefully down the aisle toward the player!
      const walkSpeed = 2.6;
      if (tte.coachIdx < this.localCoachIdx) {
        tte.localZ -= walkSpeed * dt;
        tte.char.group.rotation.y = Math.PI;
        if (tte.localZ < -halfL) {
          tte.coachIdx++;
          tte.localZ = halfL;
          tr.assembly.coachGroups[tte.coachIdx].add(tte.char.group);
        }
      } else if (tte.coachIdx > this.localCoachIdx) {
        tte.localZ += walkSpeed * dt;
        tte.char.group.rotation.y = 0;
        if (tte.localZ > halfL) {
          tte.coachIdx--;
          tte.localZ = -halfL;
          tr.assembly.coachGroups[tte.coachIdx].add(tte.char.group);
        }
      } else {
        const dz = this.localZ - tte.localZ;
        if (Math.abs(dz) > 1.65) {
          const step = Math.sign(dz) * walkSpeed * dt;
          tte.localZ += step;
          tte.char.group.rotation.y = step > 0 ? 0 : Math.PI;
        } else {
          // TTE reaches player and checks ticket!
          this.triggerTTEInspection(tr);
        }
      }
      animateCharacter(tte.char, walkSpeed, elapsed);
    } else {
      // Normal patrol up and down the coaches
      const patrolSpeed = 1.65;
      tte.localZ += tte.dir * patrolSpeed * dt;
      tte.char.group.rotation.y = tte.dir > 0 ? 0 : Math.PI;

      if (tte.localZ > halfL) {
        if (tte.coachIdx > minCoach) {
          tte.coachIdx--;
          tte.localZ = -halfL;
          tr.assembly.coachGroups[tte.coachIdx].add(tte.char.group);
        } else {
          tte.dir = -1;
          tte.pauseTimer = 1.5;
        }
      } else if (tte.localZ < -halfL) {
        if (tte.coachIdx < maxCoach) {
          tte.coachIdx++;
          tte.localZ = halfL;
          tr.assembly.coachGroups[tte.coachIdx].add(tte.char.group);
        } else {
          tte.dir = 1;
          tte.pauseTimer = 1.5;
        }
      }
      animateCharacter(tte.char, patrolSpeed, elapsed);
    }

    tte.char.group.position.set(0, 0.86, tte.localZ);

    // Update RPF Chasers inside the train if active!
    tr.rpfOnBoard.forEach((rpf) => {
      if (!rpf.active || !isPlayerRiding) return;
      const chaseSpeed = 4.35;
      if (rpf.coachIdx < this.localCoachIdx) {
        rpf.localZ -= chaseSpeed * dt;
        rpf.char.group.rotation.y = Math.PI;
        if (rpf.localZ < -halfL) {
          rpf.coachIdx++;
          rpf.localZ = halfL;
          tr.assembly.coachGroups[rpf.coachIdx].add(rpf.char.group);
        }
      } else if (rpf.coachIdx > this.localCoachIdx) {
        rpf.localZ += chaseSpeed * dt;
        rpf.char.group.rotation.y = 0;
        if (rpf.localZ > halfL) {
          rpf.coachIdx--;
          rpf.localZ = -halfL;
          tr.assembly.coachGroups[rpf.coachIdx].add(rpf.char.group);
        }
      } else {
        const dz = this.localZ - rpf.localZ;
        rpf.localZ += Math.sign(dz) * Math.min(Math.abs(dz), chaseSpeed * dt);
        rpf.char.group.rotation.y = dz > 0 ? 0 : Math.PI;
        if (Math.abs(dz) < 1.0 && Math.abs(this.localX) < 0.9) {
          // BUSTED BY RPF INSIDE THE TRAIN!
          this.handlePlayerBusted('চলন্ত ট্রেনের ভেতর আরপিএফ কনস্টেবল আপনাকে ধরে ফেলেছে!');
        }
      }
      rpf.char.group.position.set(0, 0.86, rpf.localZ);
      animateCharacter(rpf.char, chaseSpeed, elapsed);
    });
  }

  private triggerTTEInspection(tr: TrainRuntime) {
    const spec = TRAIN_SPECS[tr.id];
    const hasValid = this.hasValidTicketFor(tr.id);
    this.sound.playTTEWhistle();

    if (hasValid) {
      tr.checkedThisVisit = true;
      this.ticketsVerifiedCount++;
      this.cash += 100;
      const ticket = this.tickets.find((t) => t.trainId === 'all' || t.trainId === tr.id);
      if (ticket) ticket.verified = true;

      this.confrontation = {
        active: true,
        trainId: tr.id,
        trainName: spec.name,
        fineAmount: spec.fineAmount,
        hasTicket: true,
        tteStatus: 'verified',
        message: 'টিকিট যাচাই সম্পূর্ণ! ধন্যবাদ, আপনার যাত্রা শুভ হোক (+₹১০০ সুনাগরিক বোনাস)।',
      };
      setTimeout(() => {
        if (this.confrontation?.tteStatus === 'verified') {
          this.confrontation = null;
          this.pushHUDState();
        }
      }, 2800);
    } else {
      this.confrontation = {
        active: true,
        trainId: tr.id,
        trainName: spec.name,
        fineAmount: spec.fineAmount,
        hasTicket: false,
        tteStatus: 'caught',
        message: `বিনা টিকিটে যাত্রা! আপনি বৈধ টিকিট ছাড়াই ${spec.name} ট্রেনে উঠেছেন। ₹${spec.fineAmount} জরিমানা দিন অথবা আরপিএফ-কে এড়িয়ে পালাতে চেষ্টা করুন!`,
      };
    }
    this.pushHUDState();
  }

  private handlePlayerBusted(reason: string) {
    this.bustedCount++;
    this.cash = Math.max(0, this.cash - 350);
    this.clearWanted();
    this.exitCurrentRide(true);
    // Respawn near current city station plaza
    const city = getCityAtPosition(this.playerPos.x, this.playerPos.z);
    const [sx, sz] = city.spawnPos;
    this.playerPos.set(sx, groundHeightAt(sx, sz), sz);
    this.showToast(`${reason} ₹৩৫০ জরিমানা হয়েছে!`);
    this.pushHUDState();
  }

  private updateVehicles(dt: number) {
    const isNight = this.timeOfDay < 6 || this.timeOfDay > 18.8;

    this.vehicles.forEach((v) => {
      v.assembly.headlightMat.emissiveIntensity = isNight ? 1.8 : 0.4;

      if (v === this.activeVehicle && this.mode === 'vehicle') {
        const spec = VEHICLE_SPECS[v.type];
        const maxMps = spec.topSpeedKmh / 3.6;

        if (this.keys['Space'] || this.virtualBrake) {
          v.speed = THREE.MathUtils.damp(v.speed, 0, 8, dt);
          if (Math.abs(v.speed) < 0.25) v.speed = 0;
        } else if (this.keys['KeyW'] || this.keys['ArrowUp'] || this.virtualMoveZ > 0.25) {
          v.speed = Math.min(maxMps, v.speed + spec.accel * dt);
        } else if (this.keys['KeyS'] || this.keys['ArrowDown'] || this.virtualMoveZ < -0.25) {
          v.speed = Math.max(-maxMps * 0.45, v.speed - spec.accel * 1.15 * dt);
        } else {
          v.speed = THREE.MathUtils.damp(v.speed, 0, 2.2, dt);
        }

        if (Math.abs(v.speed) > 0.6) {
          const turnDir = v.speed >= 0 ? 1 : -1;
          if (this.keys['KeyA'] || this.keys['ArrowLeft'] || this.virtualMoveX < -0.25) {
            v.yaw += spec.turnSpeed * turnDir * dt;
          }
          if (this.keys['KeyD'] || this.keys['ArrowRight'] || this.virtualMoveX > 0.25) {
            v.yaw -= spec.turnSpeed * turnDir * dt;
          }
        }

        v.pos.x += Math.sin(v.yaw) * v.speed * dt;
        v.pos.z += Math.cos(v.yaw) * v.speed * dt;
        v.pos.x = THREE.MathUtils.clamp(v.pos.x, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);
        v.pos.z = THREE.MathUtils.clamp(v.pos.z, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);
        v.pos.y = groundHeightAt(v.pos.x, v.pos.z);

        v.assembly.group.position.copy(v.pos);
        v.assembly.group.rotation.y = v.yaw;
        v.assembly.wheels.forEach((w) => (w.rotation.x += v.speed * dt * 2.5));
        this.playerPos.copy(v.pos);
        this.playerYaw = v.yaw;
        this.playerSpeed = Math.abs(v.speed * 3.6);
      } else if (v.aiControlled && v.aiCenter) {
        // Gentle city patrol loop
        v.aiAngle = (v.aiAngle || 0) + dt * 0.32;
        const rad = 22;
        const nx = v.aiCenter.x + Math.cos(v.aiAngle) * rad;
        const nz = v.aiCenter.z + Math.sin(v.aiAngle) * rad;
        v.yaw = Math.atan2(nx - v.pos.x, nz - v.pos.z);
        v.pos.set(nx, groundHeightAt(nx, nz), nz);
        v.assembly.group.position.copy(v.pos);
        v.assembly.group.rotation.y = v.yaw;
        v.assembly.wheels.forEach((w) => (w.rotation.x += 10 * dt));
      }
    });
  }

  private updatePlayer(dt: number, elapsed: number) {
    if (this.mode === 'foot') {
      const sprint = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.virtualSprint);
      const chaiMult = this.chaiBoostTimer > 0 ? 1.45 : 1;
      const moveSpeed = (sprint ? 12.0 : 7.0) * chaiMult;

      let forward = this.virtualMoveZ;
      let strafe = this.virtualMoveX;
      if (this.keys['KeyW'] || this.keys['ArrowUp']) forward += 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) forward -= 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) strafe -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) strafe += 1;
      forward = THREE.MathUtils.clamp(forward, -1, 1);
      strafe = THREE.MathUtils.clamp(strafe, -1, 1);

      // Move relative to camera look direction (+sin(yaw), +cos(yaw))
      const camForwardX = Math.sin(this.camYawOffset);
      const camForwardZ = Math.cos(this.camYawOffset);
      const camRightX = -Math.cos(this.camYawOffset);
      const camRightZ = Math.sin(this.camYawOffset);

      let mx = camForwardX * forward + camRightX * strafe;
      let mz = camForwardZ * forward + camRightZ * strafe;
      const mLen = Math.hypot(mx, mz);
      if (mLen > 0.01) {
        mx /= mLen;
        mz /= mLen;
        this.playerPos.x += mx * moveSpeed * dt;
        this.playerPos.z += mz * moveSpeed * dt;
        const targetYaw = Math.atan2(mx, mz);
        const diff = Math.atan2(Math.sin(targetYaw - this.playerYaw), Math.cos(targetYaw - this.playerYaw));
        this.playerYaw += diff * Math.min(1, dt * 12);
        this.playerSpeed = moveSpeed * 3.6;
      } else {
        this.playerSpeed = 0;
      }

      if (this.keys['Space'] && this.playerOnGround) {
        this.playerVelY = this.superJump ? 18 : 8.5;
        this.playerOnGround = false;
      }

      this.playerVelY -= 22 * dt;
      this.playerPos.y += this.playerVelY * dt;
      this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);
      this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);

      const gY = groundHeightAt(this.playerPos.x, this.playerPos.z);
      if (this.playerPos.y <= gY) {
        this.playerPos.y = gY;
        this.playerVelY = 0;
        this.playerOnGround = true;
      }

      this.playerChar.group.position.copy(this.playerPos);
      this.playerChar.group.rotation.y = this.playerYaw;
      animateCharacter(this.playerChar, mLen > 0.01 ? moveSpeed : 0, elapsed);
    } else if (this.mode === 'train-passenger' && this.activeTrainId) {
      const tr = this.trains.get(this.activeTrainId);
      if (tr) {
        const spec = TRAIN_SPECS[tr.id];
        const sprint = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.virtualSprint);
        const walkSpeed = (sprint ? 6.2 : 3.6) * (this.chaiBoostTimer > 0 ? 1.3 : 1);
        let dz = this.virtualMoveZ;
        let dx = -this.virtualMoveX;
        if (this.keys['KeyW'] || this.keys['ArrowUp']) dz += 1;
        if (this.keys['KeyS'] || this.keys['ArrowDown']) dz -= 1;
        if (this.keys['KeyA'] || this.keys['ArrowLeft']) dx += 1;
        if (this.keys['KeyD'] || this.keys['ArrowRight']) dx -= 1;
        dz = THREE.MathUtils.clamp(dz, -1, 1);
        dx = THREE.MathUtils.clamp(dx, -1, 1);

        const moving = Math.hypot(dx, dz) > 0.01;
        if (moving) {
          this.localZ += dz * walkSpeed * dt;
          this.localX += dx * walkSpeed * dt;
          this.playerYaw = Math.atan2(dx, dz);
        }

        const halfL = spec.coachLength * 0.48;
        // Clamp lateral inside aisle or doorway bays
        const inDoorZone = Math.abs(this.localZ) > spec.coachLength * 0.34;
        const maxSide = inDoorZone ? 1.35 : 0.68;
        this.localX = THREE.MathUtils.clamp(this.localX, -maxSide, maxSide);

        // Seamless coach-to-coach vestibule transitions!
        if (this.localZ > halfL) {
          if (this.localCoachIdx > 0 && Math.abs(this.localX) < 0.75) {
            this.localCoachIdx--;
            this.localZ = -halfL + 0.3;
            tr.assembly.coachGroups[this.localCoachIdx].add(this.playerChar.group);
          } else {
            this.localZ = halfL;
          }
        } else if (this.localZ < -halfL) {
          if (this.localCoachIdx < spec.coachCount - 1 && Math.abs(this.localX) < 0.75) {
            this.localCoachIdx++;
            this.localZ = halfL - 0.3;
            tr.assembly.coachGroups[this.localCoachIdx].add(this.playerChar.group);
          } else {
            this.localZ = -halfL;
          }
        }

        this.playerChar.group.position.set(this.localX, 0.86, this.localZ);
        this.playerChar.group.rotation.y = this.playerYaw;
        animateCharacter(this.playerChar, moving ? walkSpeed : 0, elapsed);

        // Sync world coordinates for radar/city detection
        const cg = tr.assembly.coachGroups[this.localCoachIdx];
        cg.updateWorldMatrix(true, false);
        _v1.set(this.localX, 0.86, this.localZ).applyMatrix4(cg.matrixWorld);
        this.playerPos.copy(_v1);
        this.playerSpeed = Math.abs(tr.speedMps * 3.6);
      }
    } else if (this.mode === 'train-driver' && this.activeTrainId) {
      const tr = this.trains.get(this.activeTrainId);
      if (tr) {
        this.playerPos.copy(tr.assembly.locoGroup.position);
        this.playerSpeed = Math.abs(tr.speedMps * 3.6);
      }
    }
  }

  private updateRPFGroundChase(dt: number, elapsed: number) {
    if (this.wantedLevel <= 0) return;

    // Cool down wanted timer when on foot or driving away
    if (this.mode !== 'train-passenger') {
      this.wantedCooldown -= dt;
      if (this.wantedCooldown <= 0) {
        this.clearWanted();
        this.showToast('আরপিএফ-কে ফাঁকি দিয়েছেন! ওয়ান্টেড মুক্ত।');
        return;
      }
    }

    // Activate ground RPF jeep & constable when player is on ground
    if (this.mode === 'foot' || this.mode === 'vehicle') {
      if (this.rpfPoliceJeep) {
        const jeep = this.rpfPoliceJeep;
        if (!jeep.assembly.group.visible) {
          // Spawn jeep 42m behind player
          const sx = THREE.MathUtils.clamp(this.playerPos.x - 40, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);
          const sz = THREE.MathUtils.clamp(this.playerPos.z - 40, -WORLD_HALF_SIZE, WORLD_HALF_SIZE);
          jeep.pos.set(sx, groundHeightAt(sx, sz), sz);
          jeep.assembly.group.visible = true;
        }
        const toPlayerX = this.playerPos.x - jeep.pos.x;
        const toPlayerZ = this.playerPos.z - jeep.pos.z;
        const dist = Math.hypot(toPlayerX, toPlayerZ);
        if (dist > 5.5) {
          jeep.yaw = Math.atan2(toPlayerX, toPlayerZ);
          const chaseSpd = 16.5;
          jeep.pos.x += (toPlayerX / dist) * chaseSpd * dt;
          jeep.pos.z += (toPlayerZ / dist) * chaseSpd * dt;
          jeep.pos.y = groundHeightAt(jeep.pos.x, jeep.pos.z);
          jeep.assembly.group.position.copy(jeep.pos);
          jeep.assembly.group.rotation.y = jeep.yaw;
          jeep.assembly.wheels.forEach((w) => (w.rotation.x += chaseSpd * dt * 2));
        }

        // Flash police red/blue beacons
        if (jeep.assembly.policeLights) {
          const flash = Math.floor(elapsed * 8) % 2 === 0;
          (jeep.assembly.policeLights.red.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 2.5 : 0.2;
          (jeep.assembly.policeLights.blue.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 0.2 : 2.5;
        }
      }

      if (this.rpfGroundChaser) {
        const ch = this.rpfGroundChaser;
        if (!ch.active) {
          ch.active = true;
          ch.char.group.visible = true;
          ch.pos.set(this.playerPos.x + 24, groundHeightAt(this.playerPos.x + 24, this.playerPos.z), this.playerPos.z);
        }
        const dx = this.playerPos.x - ch.pos.x;
        const dz = this.playerPos.z - ch.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.25 && this.mode === 'foot') {
          this.handlePlayerBusted('আরপিএফ টহল অফিসার আপনাকে ধরে ফেলেছেন!');
          return;
        }
        const spd = 7.4;
        if (dist > 0.5) {
          ch.pos.x += (dx / dist) * spd * dt;
          ch.pos.z += (dz / dist) * spd * dt;
          ch.pos.y = groundHeightAt(ch.pos.x, ch.pos.z);
          ch.yaw = Math.atan2(dx, dz);
          ch.char.group.position.copy(ch.pos);
          ch.char.group.rotation.y = ch.yaw;
          animateCharacter(ch.char, spd, elapsed);
        }
      }
    }
  }

  private updateSteamParticles(dt: number) {
    for (let i = this.steamPuffs.length - 1; i >= 0; i--) {
      const sp = this.steamPuffs[i];
      sp.life -= dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      sp.mesh.scale.addScalar(dt * 1.4);
      (sp.mesh.material as THREE.MeshStandardMaterial).opacity = Math.max(0, sp.life * 0.45);
      if (sp.life <= 0) {
        this.scene.remove(sp.mesh);
        sp.mesh.geometry.dispose();
        (sp.mesh.material as THREE.Material).dispose();
        this.steamPuffs.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number) {
    if (this.mode === 'train-passenger' && this.activeTrainId) {
      const tr = this.trains.get(this.activeTrainId);
      if (tr) {
        const cg = tr.assembly.coachGroups[this.localCoachIdx];
        cg.updateWorldMatrix(true, false);
        if (this.cameraMode === 'first-person') {
          _camTarget.set(this.localX, 2.35, this.localZ).applyMatrix4(cg.matrixWorld);
          _camLook.set(this.localX + Math.sin(this.playerYaw) * 4, 2.25, this.localZ + Math.cos(this.playerYaw) * 4).applyMatrix4(cg.matrixWorld);
        } else {
          // Comfortable interior/semi-chase angle looking down the coach aisle & out windows
          _camTarget.set(this.localX * 0.4, 2.55, this.localZ - 2.6).applyMatrix4(cg.matrixWorld);
          _camLook.set(this.localX, 1.9, this.localZ + 3.2).applyMatrix4(cg.matrixWorld);
        }
        this.camera.position.lerp(_camTarget, 1 - Math.exp(-12 * dt));
        this.camera.lookAt(_camLook);
        return;
      }
    }

    if (this.mode === 'train-driver' && this.activeTrainId) {
      const tr = this.trains.get(this.activeTrainId);
      if (tr) {
        const loco = tr.assembly.locoGroup;
        loco.updateWorldMatrix(true, false);
        if (this.cameraMode === 'first-person') {
          _camTarget.set(0, 3.1, 6.2).applyMatrix4(loco.matrixWorld);
          _camLook.set(0, 2.4, 26).applyMatrix4(loco.matrixWorld);
        } else {
          const dist = this.cameraMode === 'cinematic' ? 28 : 19;
          const height = this.cameraMode === 'cinematic' ? 11 : 7.5;
          _camTarget.set(Math.sin(this.camYawOffset) * dist, height, -Math.cos(this.camYawOffset) * dist).applyMatrix4(loco.matrixWorld);
          _camLook.set(0, 2.2, 4).applyMatrix4(loco.matrixWorld);
        }
        this.camera.position.lerp(_camTarget, 1 - Math.exp(-9 * dt));
        this.camera.lookAt(_camLook);
        return;
      }
    }

    // Foot or Road Vehicle camera
    const baseDist = this.mode === 'vehicle' ? (this.cameraMode === 'cinematic' ? 12 : 8.2) : this.cameraMode === 'cinematic' ? 10 : 6.2;
    const baseHeight = this.mode === 'vehicle' ? 3.2 : 2.3;

    if (this.cameraMode === 'first-person') {
      _camTarget.set(this.playerPos.x, this.playerPos.y + 1.68, this.playerPos.z);
      _camLook.set(
        this.playerPos.x + Math.sin(this.playerYaw) * 8,
        this.playerPos.y + 1.6,
        this.playerPos.z + Math.cos(this.playerYaw) * 8
      );
      this.camera.position.lerp(_camTarget, 1 - Math.exp(-16 * dt));
      this.camera.lookAt(_camLook);
      return;
    }

    const yaw = this.mode === 'vehicle' ? this.playerYaw + this.camYawOffset : this.camYawOffset;
    const horizDist = Math.cos(this.camPitch) * baseDist;
    const vertDist = Math.sin(this.camPitch) * baseDist + baseHeight;

    _camTarget.set(
      this.playerPos.x - Math.sin(yaw) * horizDist,
      this.playerPos.y + vertDist,
      this.playerPos.z - Math.cos(yaw) * horizDist
    );
    const minGround = groundHeightAt(_camTarget.x, _camTarget.z) + 0.8;
    if (_camTarget.y < minGround) _camTarget.y = minGround;

    this.camera.position.lerp(_camTarget, 1 - Math.exp(-10 * dt));
    _camLook.set(this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z);
    this.camera.lookAt(_camLook);
  }

  private computeInteraction(): InteractionPrompt | null {
    if (this.mode === 'vehicle') {
      return { key: 'F', label: 'গাড়ি থেকে নামুন', actionType: 'exit-vehicle' };
    }
    if (this.mode === 'train-passenger') {
      return { key: 'F', label: 'ট্রেন থেকে নামুন · [G] ইঞ্জিন চালান', actionType: 'exit-train' };
    }
    if (this.mode === 'train-driver') {
      return { key: 'G', label: 'লোকো কেবিন ছাড়ুন', actionType: 'exit-train' };
    }

    if (this.isNearPlayerHouse()) {
      return { key: 'E', label: 'আপন ঘরে প্রবেশ করুন (আপনার বাড়ি)', actionType: 'enter-house' };
    }

    const booth = this.findNearestTicketCounter();
    if (booth) {
      return { key: 'E', label: 'টিকিট কাউন্টার খুলুন', actionType: 'buy-ticket', targetId: booth };
    }

    const nearNpc = this.findNearestNPC();
    if (nearNpc) {
      return { key: 'T', label: `${nearNpc.name}-এর সাথে কথা বলুন`, actionType: 'talk-npc', targetId: nearNpc.id };
    }

    const nearVeh = this.findNearestVehicle();
    if (nearVeh && nearVeh.dist < 4.2) {
      return {
        key: 'F',
        label: `${VEHICLE_SPECS[nearVeh.vehicle.type].name} চালান`,
        actionType: 'enter-vehicle',
        targetId: nearVeh.vehicle.id,
      };
    }

    const nearTr = this.findNearestTrain();
    if (nearTr && nearTr.dist < 9.5) {
      return {
        key: 'F',
        label: `${TRAIN_SPECS[nearTr.train.id].name} ট্রেনে উঠুন · [G] চালান`,
        actionType: 'board-train',
        targetId: nearTr.train.id,
      };
    }
    return null;
  }

  private pushHUDState() {
    const city = getCityAtPosition(this.playerPos.x, this.playerPos.z);
    const activeTr = this.activeTrainId ? this.trains.get(this.activeTrainId) : null;

    const blips: RadarBlip[] = [];
    CITIES.forEach((c) => {
      blips.push({ id: c.id, x: c.center[0], z: c.center[1], kind: 'city', label: c.stationCode, color: c.accentColor });
    });
    STATIONS.forEach((st) => {
      blips.push({
        id: `st_${st.id}`,
        x: st.x,
        z: st.z,
        kind: 'station',
        label: st.code,
        color: '#38bdf8',
      });
    });
    blips.push({
      id: 'apna-ghar',
      x: PLAYER_HOUSE_POS[0],
      z: PLAYER_HOUSE_POS[1],
      kind: 'house',
      label: 'বাড়ি',
      color: '#f97316',
    });
    this.trains.forEach((tr) => {
      blips.push({
        id: tr.id,
        x: tr.assembly.locoGroup.position.x,
        z: tr.assembly.locoGroup.position.z,
        kind: 'train',
        label: TRAIN_SPECS[tr.id].number,
        color: '#facc15',
      });
    });
    if (this.wantedLevel > 0 && this.rpfGroundChaser?.active) {
      blips.push({
        id: 'rpf',
        x: this.rpfGroundChaser.pos.x,
        z: this.rpfGroundChaser.pos.z,
        kind: 'rpf',
        color: '#ef4444',
      });
    }

    this.onHUDUpdate({
      cash: this.cash,
      wantedLevel: this.wantedLevel,
      mode: this.mode,
      currentCity: city.name,
      currentStationNear: this.findNearestTicketCounter(),
      speedKmh: Math.round(this.playerSpeed),
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      cameraMode: this.cameraMode,
      graphicsQuality: this.graphicsQuality,
      activeTrainId: this.activeTrainId,
      activeTrainName: activeTr ? TRAIN_SPECS[activeTr.id].name : null,
      activeTrainSpeedKmh: activeTr ? Math.round(Math.abs(activeTr.speedMps * 3.6)) : 0,
      activeTrainStopStatus: activeTr
        ? activeTr.targetStopTimer > 0
          ? `স্টেশনে থেমেছে: ${activeTr.lastStopStationName ?? 'স্টেশন'}`
          : Math.abs(activeTr.speedMps) < 0.3
          ? 'স্টেশনে থামানো আছে'
          : 'যাত্রা চলছে'
        : null,
      activeVehicleName: this.activeVehicle ? VEHICLE_SPECS[this.activeVehicle.type].name : null,
      tickets: [...this.tickets],
      interaction: this.computeInteraction(),
      confrontation: this.confrontation,
      npcDialogue: this.npcDialogue,
      houseOpen: this.houseOpen,
      houseAllowanceReady: this.houseAllowanceReady,
      superJump: this.superJump,
      chaiBoostTimer: Math.ceil(this.chaiBoostTimer),
      soundMuted: this.sound.isMuted(),
      toastMessage: this.toastMessage,
      radarBlips: blips,
      playerPos: [this.playerPos.x, this.playerPos.y, this.playerPos.z],
      playerYaw: this.playerYaw,
      bustedCount: this.bustedCount,
      ticketsVerifiedCount: this.ticketsVerifiedCount,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.bloomPass?.dispose();
    this.composer?.dispose();
    this.composerRt?.dispose();
    if (this.scene.environment) {
      this.scene.environment.dispose();
    }
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
