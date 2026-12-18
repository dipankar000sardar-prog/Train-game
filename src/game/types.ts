export type CityId = 'metro' | 'village' | 'hill' | 'industrial' | 'coastal';

export type TrainId = 'vande-bharat' | 'rajdhani' | 'local' | 'goods' | 'heritage';

export type VehicleType = 'taxi' | 'auto' | 'suv' | 'bullet' | 'sportbike' | 'police';

export type WeatherType = 'clear' | 'rain' | 'fog';

export type CameraMode = 'follow' | 'cinematic' | 'first-person';

export type GraphicsQuality = 'ultra' | 'high' | 'medium';

export type PlayerMode = 'foot' | 'vehicle' | 'train-passenger' | 'train-driver';

export interface CityInfo {
  id: CityId;
  name: string;
  hindiTag: string;
  stationName: string;
  stationCode: string;
  description: string;
  center: [number, number];
  stationPos: [number, number];
  spawnPos: [number, number];
  accentColor: string;
}

export interface StationInfo {
  id: string;
  cityId: CityId;
  name: string;
  bengaliTag: string;
  code: string;
  x: number;
  z: number;
  length: number;
  width: number;
  boothX: number;
  boothZ: number;
}

export type BridgeStyle = 'steel-arch' | 'truss' | 'sea-viaduct' | 'girder' | 'stone-arch';

export interface WaterBridgeDef {
  id: string;
  name: string;
  style: BridgeStyle;
  axis: 'x' | 'z'; // 'x' spans along X at fixed zCenter; 'z' spans along Z at fixed xCenter
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  deckY: number;
  rampLen: number;
  pierColor: number;
  accentColor: number;
}

export interface TrainSpec {
  id: TrainId;
  name: string;
  number: string;
  subtitle: string;
  maxSpeedKmh: number;
  accel: number;
  ticketPrice: number;
  fineAmount: number;
  coachCount: number;
  coachLength: number;
  coachWidth: number;
  coachHeight: number;
  primaryColor: string;
  secondaryColor: string;
  hasOHE: boolean;
  isSteam: boolean;
  routeCities: string[];
}

export interface VehicleSpec {
  type: VehicleType;
  name: string;
  topSpeedKmh: number;
  accel: number;
  turnSpeed: number;
  isBike: boolean;
}

export interface CheatCode {
  code: string;
  label: string;
  description: string;
}

export interface TicketRecord {
  id: string;
  trainId: TrainId | 'all';
  trainName: string;
  farePaid: number;
  issuedAt: string;
  verified: boolean;
}

export interface NPCDialogueOption {
  label: string;
  action: 'reply' | 'chai' | 'reward' | 'open-tickets' | 'close';
  responseText?: string;
}

export interface NPCDialogueState {
  npcId: string;
  name: string;
  role: string;
  city: string;
  greeting: string;
  replyText: string | null;
  options: NPCDialogueOption[];
}

export interface InteractionPrompt {
  key: string;
  label: string;
  actionType:
    | 'board-train'
    | 'drive-train'
    | 'enter-vehicle'
    | 'buy-ticket'
    | 'talk-npc'
    | 'enter-house'
    | 'exit-train'
    | 'exit-vehicle';
  targetId?: string;
}

export interface TTEConfrontationState {
  active: boolean;
  trainId: TrainId;
  trainName: string;
  fineAmount: number;
  hasTicket: boolean;
  message: string;
  tteStatus: 'checking' | 'verified' | 'caught' | 'chasing';
}

export interface RadarBlip {
  id: string;
  x: number;
  z: number;
  kind: 'city' | 'station' | 'train' | 'rpf' | 'house';
  label?: string;
  color: string;
}

export interface GameHUDState {
  cash: number;
  wantedLevel: number; // 0 to 3 stars
  mode: PlayerMode;
  currentCity: string;
  currentStationNear: CityId | null;
  speedKmh: number;
  timeOfDay: number; // 0..24 hours
  weather: WeatherType;
  cameraMode: CameraMode;
  graphicsQuality: GraphicsQuality;
  activeTrainId: TrainId | null;
  activeTrainName: string | null;
  activeTrainSpeedKmh: number;
  activeTrainStopStatus: string | null;
  activeVehicleName: string | null;
  tickets: TicketRecord[];
  interaction: InteractionPrompt | null;
  confrontation: TTEConfrontationState | null;
  npcDialogue: NPCDialogueState | null;
  houseOpen: boolean;
  houseAllowanceReady: boolean;
  superJump: boolean;
  chaiBoostTimer: number;
  soundMuted: boolean;
  toastMessage: string | null;
  radarBlips: RadarBlip[];
  playerPos: [number, number, number];
  playerYaw: number;
  bustedCount: number;
  ticketsVerifiedCount: number;
}

export const CHEAT_CODES: CheatCode[] = [
  { code: '1111', label: 'রয়্যাল বুলেট বাইক', description: 'কাছেই ক্রুজার মোটরসাইকেল আনুন' },
  { code: '2222', label: 'দেশি অটো-রিকশা', description: 'সবুজ-হলুদ অটো-রিকশা আনুন' },
  { code: '3333', label: 'কালী-পিলি ট্যাক্সি', description: 'ক্লাসিক শহরের ট্যাক্সি আনুন' },
  { code: '4444', label: 'দেশি ৪x৪ এসইউভি', description: 'শক্তিশালী অফ-রোড থার গাড়ি আনুন' },
  { code: '5555', label: 'বন্দে ভারতে চড়ুন', description: 'সরাসরি বন্দে ভারত এক্সপ্রেসে উঠুন' },
  { code: '7777', label: 'সুপার জাম্প', description: 'উঁচুতে লাফানোর ক্ষমতা চালু/বন্ধ করুন' },
  { code: '8888', label: 'আরপিএফ কেস মকুব', description: 'সব আরপিএফ ওয়ান্টেড স্টার মুছে ফেলুন' },
  { code: '9999', label: '₹৫,০০০ টাকা যোগ', description: 'ওয়ালেটে তৎক্ষণাৎ টাকা যোগ করুন' },
  { code: '0000', label: 'আবহাওয়া বদল', description: 'পরিষ্কার / বর্ষা / কুয়াশা পরিবর্তন করুন' },
];
