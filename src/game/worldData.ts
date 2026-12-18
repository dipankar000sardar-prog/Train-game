import * as THREE from 'three';
import {
  CityId,
  CityInfo,
  StationInfo,
  TrainId,
  TrainSpec,
  VehicleSpec,
  VehicleType,
  WaterBridgeDef,
} from './types';

export const WORLD_HALF_SIZE = 320;
export const WATER_LEVEL = -1.0;
export const PLAYER_HOUSE_POS: [number, number] = [16, 10];

/**
 * Wide, grand 5-city Indian open world separated by rivers, canals, coastal sea bays,
 * 5 monumental water bridges, and 11 railway stations across all routes.
 */
export const CITIES: CityInfo[] = [
  {
    id: 'metro',
    name: 'মহানগর মেট্রো',
    hindiTag: 'মহানগর',
    stationName: 'মহানগর টার্মিনাস',
    stationCode: 'MNGT',
    description: 'ব্যস্ত রাজধানী শহর — গগনচুম্বী ভবন, আপনার বাড়ি, টিকিট কাউন্টার এবং ৩টি রেল প্ল্যাটফর্ম।',
    center: [0, 0],
    stationPos: [0, -24],
    spawnPos: [4, 8],
    accentColor: '#f59e0b',
  },
  {
    id: 'village',
    name: 'খেতপুর গ্রাম',
    hindiTag: 'খেতপুর',
    stationName: 'খেতপুর হল্ট',
    stationCode: 'KHTP',
    description: 'পশ্চিম নদীর ওপারে শান্ত গ্রামীণ জনপদ — বটগাছ, মাটির কুঁড়েঘর আর সর্ষে ক্ষেত।',
    center: [-190, -145],
    stationPos: [-190, -172],
    spawnPos: [-190, -135],
    accentColor: '#22c55e',
  },
  {
    id: 'hill',
    name: 'পাহাড়পুর শৈলশহর',
    hindiTag: 'পাহাড়পুর',
    stationName: 'পাহাড়পুর রিজ',
    stationCode: 'PHDP',
    description: 'গিরিখাত সেতুর ওপারে কুয়াশাচ্ছন্ন পাহাড়ি শহর — পাইন বন, কটেজ ও ঐতিহ্যবাহী টয় ট্রেন।',
    center: [195, -175],
    stationPos: [195, -196],
    spawnPos: [195, -158],
    accentColor: '#38bdf8',
  },
  {
    id: 'industrial',
    name: 'উদ্যোগ নগর',
    hindiTag: 'উদ্যোগ নগর',
    stationName: 'উদ্যোগ ফ্রেইট ইয়ার্ড',
    stationCode: 'UDYG',
    description: 'দামোদর খাল সেতুর দক্ষিণে ভারী শিল্পাঞ্চল — কারখানা, চিমনি, সাইলো ও মালগাড়ির ইয়ার্ড।',
    center: [-190, 175],
    stationPos: [-190, 152],
    spawnPos: [-190, 186],
    accentColor: '#fb923c',
  },
  {
    id: 'coastal',
    name: 'সমুদ্রপুর উপকূল',
    hindiTag: 'সমুদ্রপুর',
    stationName: 'সমুদ্রপুর জংশন',
    stationCode: 'SMDP',
    description: 'সাগর সেতুর ওপারে সোনালি বালুকাবেলা, নারকেল গাছ ও বাতিঘরের কোঙ্কণ উপকূলীয় শহর।',
    center: [190, 175],
    stationPos: [180, 152],
    spawnPos: [195, 186],
    accentColor: '#06b6d4',
  },
];

/**
 * 11 Railway Stations distributed across cities, bridgeheads, and scenic countryside halts
 */
export const STATIONS: StationInfo[] = [
  {
    id: 'metro',
    cityId: 'metro',
    name: 'মহানগর টার্মিনাস',
    bengaliTag: 'মহানগর',
    code: 'MNGT',
    x: 0,
    z: -24,
    length: 44,
    width: 5.2,
    boothX: -8,
    boothZ: -4,
  },
  {
    id: 'howrah-east',
    cityId: 'metro',
    name: 'হাওড়া সেতু পূর্ব জংশন',
    bengaliTag: 'পূর্ব সেতু জংশন',
    code: 'HWSJ',
    x: 152,
    z: -24,
    length: 34,
    width: 4.8,
    boothX: 152,
    boothZ: -13,
  },
  {
    id: 'paschim-nadi',
    cityId: 'metro',
    name: 'পশ্চিম নদী পাড় হল্ট',
    bengaliTag: 'পশ্চিম নদী হল্ট',
    code: 'PNDH',
    x: -148,
    z: -28,
    length: 34,
    width: 4.8,
    boothX: -148,
    boothZ: -17,
  },
  {
    id: 'village',
    cityId: 'village',
    name: 'খেতপুর হল্ট',
    bengaliTag: 'খেতপুর',
    code: 'KHTP',
    x: -190,
    z: -172,
    length: 36,
    width: 4.8,
    boothX: -190,
    boothZ: -161,
  },
  {
    id: 'sorshebagan',
    cityId: 'village',
    name: 'সর্ষেবাগান হল্ট',
    bengaliTag: 'সর্ষেবাগান',
    code: 'SRSB',
    x: -192,
    z: -74,
    length: 30,
    width: 4.5,
    boothX: -182,
    boothZ: -74,
  },
  {
    id: 'industrial',
    cityId: 'industrial',
    name: 'উদ্যোগ ফ্রেইট ইয়ার্ড',
    bengaliTag: 'উদ্যোগ নগর',
    code: 'UDYG',
    x: -190,
    z: 152,
    length: 36,
    width: 4.8,
    boothX: -190,
    boothZ: 164,
  },
  {
    id: 'damodar-bandar',
    cityId: 'industrial',
    name: 'দামোদর বন্দর জংশন',
    bengaliTag: 'দামোদর বন্দর',
    code: 'DMBJ',
    x: -48,
    z: 186,
    length: 32,
    width: 4.6,
    boothX: -48,
    boothZ: 175,
  },
  {
    id: 'sagartat-beach',
    cityId: 'coastal',
    name: 'সাগরতট বিচ হল্ট',
    bengaliTag: 'সাগরতট',
    code: 'SGTB',
    x: 48,
    z: 186,
    length: 32,
    width: 4.6,
    boothX: 48,
    boothZ: 175,
  },
  {
    id: 'coastal',
    cityId: 'coastal',
    name: 'সমুদ্রপুর জংশন',
    bengaliTag: 'সমুদ্রপুর',
    code: 'SMDP',
    x: 180,
    z: 152,
    length: 36,
    width: 4.8,
    boothX: 180,
    boothZ: 164,
  },
  {
    id: 'pahadpur-foothill',
    cityId: 'hill',
    name: 'পাহাড়পুর পাদদেশ হল্ট',
    bengaliTag: 'গিরিপথ পাদদেশ',
    code: 'PHDF',
    x: 150,
    z: -112,
    length: 32,
    width: 4.6,
    boothX: 150,
    boothZ: -101,
  },
  {
    id: 'hill',
    cityId: 'hill',
    name: 'পাহাড়পুর রিজ',
    bengaliTag: 'পাহাড়পুর',
    code: 'PHDP',
    x: 195,
    z: -196,
    length: 36,
    width: 4.6,
    boothX: 195,
    boothZ: -183,
  },
];

/**
 * 5 Distinct Iconic Water Bridges spanning carved rivers, canals, gorge, and coastal sea bay
 */
export const WATER_BRIDGES: WaterBridgeDef[] = [
  {
    id: 'bridge-howrah-east',
    name: 'হাওড়া স্টিল আর্চ সেতু',
    style: 'steel-arch',
    axis: 'x',
    x1: 62,
    z1: -24,
    x2: 126,
    z2: -24,
    width: 24,
    deckY: 3.6,
    rampLen: 18,
    pierColor: 0x64748b,
    accentColor: 0xb91c1c,
  },
  {
    id: 'bridge-ganga-west',
    name: 'গঙ্গা ট্রাস রেল-সড়ক সেতু',
    style: 'truss',
    axis: 'x',
    x1: -126,
    z1: -28,
    x2: -62,
    z2: -28,
    width: 22,
    deckY: 3.6,
    rampLen: 18,
    pierColor: 0x475569,
    accentColor: 0x334155,
  },
  {
    id: 'bridge-samudrapur-sea',
    name: 'সমুদ্রপুর সাগর সেতু',
    style: 'sea-viaduct',
    axis: 'z',
    x1: 165,
    z1: 82,
    x2: 165,
    z2: 138,
    width: 22,
    deckY: 4.2,
    rampLen: 18,
    pierColor: 0xcbd5e1,
    accentColor: 0x0284c7,
  },
  {
    id: 'bridge-damodar-canal',
    name: 'দামোদর শিল্প খাল সেতু',
    style: 'girder',
    axis: 'z',
    x1: -165,
    z1: 54,
    x2: -165,
    z2: 112,
    width: 22,
    deckY: 3.6,
    rampLen: 18,
    pierColor: 0x57534e,
    accentColor: 0xd97706,
  },
  {
    id: 'bridge-pahadpur-gorge',
    name: 'পাহাড়পুর গিরিখাত সেতু',
    style: 'stone-arch',
    axis: 'x',
    x1: 54,
    z1: -112,
    x2: 124,
    z2: -112,
    width: 20,
    deckY: 5.4,
    rampLen: 20,
    pierColor: 0x78350f,
    accentColor: 0xb45309,
  },
];

export const TRAIN_SPECS: Record<TrainId, TrainSpec> = {
  'vande-bharat': {
    id: 'vande-bharat',
    name: 'বন্দে ভারত এক্সপ্রেস',
    number: '22436',
    subtitle: 'সেমি-হাই স্পিড এসি চেয়ার কার',
    maxSpeedKmh: 145,
    accel: 14,
    ticketPrice: 250,
    fineAmount: 1000,
    coachCount: 3,
    coachLength: 12.5,
    coachWidth: 3.3,
    coachHeight: 3.4,
    primaryColor: '#f8fafc',
    secondaryColor: '#f97316',
    hasOHE: true,
    isSteam: false,
    routeCities: ['মহানগর টার্মিনাস', 'হাওড়া সেতু পূর্ব', 'সমুদ্রপুর জংশন', 'সাগরতট বিচ'],
  },
  rajdhani: {
    id: 'rajdhani',
    name: 'রাজধানী এক্সপ্রেস',
    number: '12951',
    subtitle: 'প্রিমিয়াম এলএইচবি এসি স্লিপার',
    maxSpeedKmh: 130,
    accel: 11,
    ticketPrice: 200,
    fineAmount: 800,
    coachCount: 3,
    coachLength: 12.5,
    coachWidth: 3.3,
    coachHeight: 3.4,
    primaryColor: '#b91c1c',
    secondaryColor: '#cbd5e1',
    hasOHE: true,
    isSteam: false,
    routeCities: ['মহানগর', 'পশ্চিম নদী পাড়', 'খেতপুর', 'সর্ষেবাগান', 'উদ্যোগ নগর'],
  },
  local: {
    id: 'local',
    name: 'লোকাল প্যাসেঞ্জার ইএমইউ',
    number: '90412',
    subtitle: 'শহরতলির দৈনিক যাত্রীবাহী ট্রেন',
    maxSpeedKmh: 100,
    accel: 16,
    ticketPrice: 50,
    fineAmount: 400,
    coachCount: 3,
    coachLength: 12.0,
    coachWidth: 3.3,
    coachHeight: 3.3,
    primaryColor: '#2563eb',
    secondaryColor: '#facc15',
    hasOHE: true,
    isSteam: false,
    routeCities: ['মহানগর', 'হাওড়া পূর্ব', 'সমুদ্রপুর', 'সাগরতট', 'দামোদর বন্দর'],
  },
  goods: {
    id: 'goods',
    name: 'মালগাড়ি ফ্রেইট এক্সপ্রেস',
    number: '58104',
    subtitle: 'ডব্লিউডিজি-৪ ভারী কার্গো ট্রেন',
    maxSpeedKmh: 85,
    accel: 8,
    ticketPrice: 80,
    fineAmount: 500,
    coachCount: 3,
    coachLength: 11.5,
    coachWidth: 3.2,
    coachHeight: 3.3,
    primaryColor: '#ea580c',
    secondaryColor: '#15803d',
    hasOHE: false,
    isSteam: false,
    routeCities: ['উদ্যোগ ফ্রেইট', 'দামোদর বন্দর', 'সর্ষেবাগান', 'খেতপুর'],
  },
  heritage: {
    id: 'heritage',
    name: 'নীলগিরি হেরিটেজ স্টিম',
    number: '56136',
    subtitle: 'ঐতিহ্যবাহী পাহাড়ি টয় ট্রেন',
    maxSpeedKmh: 72,
    accel: 9,
    ticketPrice: 150,
    fineAmount: 600,
    coachCount: 3,
    coachLength: 10.5,
    coachWidth: 3.0,
    coachHeight: 3.2,
    primaryColor: '#1d4ed8',
    secondaryColor: '#fef3c7',
    hasOHE: false,
    isSteam: true,
    routeCities: ['হাওড়া পূর্ব', 'পাহাড়পুর পাদদেশ', 'পাহাড়পুর রিজ'],
  },
};

export const VEHICLE_SPECS: Record<VehicleType, VehicleSpec> = {
  taxi: {
    type: 'taxi',
    name: 'কালী-পিলি ট্যাক্সি',
    topSpeedKmh: 105,
    accel: 26,
    turnSpeed: 2.3,
    isBike: false,
  },
  auto: {
    type: 'auto',
    name: 'দেশি অটো-রিকশা',
    topSpeedKmh: 80,
    accel: 30,
    turnSpeed: 2.9,
    isBike: false,
  },
  suv: {
    type: 'suv',
    name: 'দেশি ৪x৪ থার',
    topSpeedKmh: 128,
    accel: 29,
    turnSpeed: 2.1,
    isBike: false,
  },
  bullet: {
    type: 'bullet',
    name: 'রয়্যাল বুলেট ৩৫০',
    topSpeedKmh: 122,
    accel: 34,
    turnSpeed: 2.8,
    isBike: true,
  },
  sportbike: {
    type: 'sportbike',
    name: 'দেশি স্ট্রিটফাইটার বাইক',
    topSpeedKmh: 148,
    accel: 40,
    turnSpeed: 3.0,
    isBike: true,
  },
  police: {
    type: 'police',
    name: 'আরপিএফ টহল জিপ',
    topSpeedKmh: 125,
    accel: 32,
    turnSpeed: 2.3,
    isBike: false,
  },
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Pure terrain elevation (carves deep river channels, canals, and coastal bay below WATER_LEVEL)
 */
export function terrainHeightAt(x: number, z: number): number {
  let h = Math.sin(x * 0.025) * Math.cos(z * 0.025) * 0.22;

  // 1. Pahadpur Hill Station plateau around (195, -175)
  const dxHill = x - 195;
  const dzHill = z + 175;
  const distHill = Math.hypot(dxHill, dzHill);
  const hillFactor = 1 - smoothstep(42, 92, distHill);
  h += hillFactor * 11.0;

  // Flatten Hill Station platform & plaza
  if (distHill < 42) {
    const f = 1 - smoothstep(32, 42, distHill);
    h = THREE.MathUtils.lerp(h, 11.0, f);
  }

  // 2. Flatten main city plazas before carving rivers
  const flatCenters: Array<[number, number, number]> = [
    [0, -6, 48], // Metro
    [152, -24, 22], // Howrah East Station plaza
    [-148, -28, 22], // Paschim Nadi Station plaza
    [-190, -155, 42], // Village
    [-192, -74, 20], // Sorshebagan
    [-190, 165, 44], // Industrial
    [-48, 182, 22], // Damodar Bandar
    [48, 182, 22], // Sagartat Beach
    [186, 165, 40], // Coastal Town
    [150, -112, 22], // Pahadpur Foothills
  ];
  for (const [cx, cz, rad] of flatCenters) {
    const d = Math.hypot(x - cx, z - cz);
    if (d < rad + 16) {
      const f = 1 - smoothstep(rad, rad + 16, d);
      h = THREE.MathUtils.lerp(h, 0.0, f);
    }
  }

  // 3. Carve 5 Waterways (2 Main N-S Rivers, West Industrial Canal, Coastal Sea Inlet, & Outer Sea)
  // 3A. East River (under Bridge #1 at z=-24 & Bridge #5 at z=-112)
  const eastRiverX = 94 + Math.sin(z * 0.012) * 8;
  const dEastRiver = Math.abs(x - eastRiverX);
  if (dEastRiver < 26) {
    const f = 1 - smoothstep(14, 26, dEastRiver);
    h = THREE.MathUtils.lerp(h, -3.2, f);
  }

  // 3B. West River (under Bridge #2 at z=-28)
  const westRiverX = -94 + Math.cos(z * 0.012) * 8;
  const dWestRiver = Math.abs(x - westRiverX);
  if (dWestRiver < 26) {
    const f = 1 - smoothstep(14, 26, dWestRiver);
    h = THREE.MathUtils.lerp(h, -3.2, f);
  }

  // 3C. West Industrial Damodar Canal (under Bridge #4 at x=-165, z=54..112)
  if (x < -100) {
    const canalZ = 82 + Math.sin(x * 0.018) * 6;
    const dCanal = Math.abs(z - canalZ);
    if (dCanal < 24) {
      const f = 1 - smoothstep(12, 24, dCanal);
      h = THREE.MathUtils.lerp(h, -3.0, f);
    }
  }

  // 3D. Samudrapur Coastal Sea Bay Channel (under Bridge #3 at x=165, z=82..138) + Open Ocean
  if (x > 96) {
    const bayZ = 110 + Math.cos(x * 0.02) * 5;
    const dBay = Math.abs(z - bayZ);
    if (dBay < 24) {
      const f = 1 - smoothstep(12, 24, dBay);
      h = THREE.MathUtils.lerp(h, -3.4, f);
    }
  }

  // 3E. Far SE Ocean beyond coastal peninsula
  const coastDist = Math.max(x - 225, z - 225);
  if (x > 90 && z > 90 && coastDist > 0) {
    const seaFactor = smoothstep(0, 40, coastDist);
    h = THREE.MathUtils.lerp(h, -3.6, seaFactor);
  }

  // 4. Outer mountain rim beyond playable bounds (±305+)
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  if (edgeDist > 305 && !(x > 90 && z > 90)) {
    const rim = smoothstep(305, 365, edgeDist);
    h += rim * 20;
  }

  return h;
}

/**
 * Returns the drivable/walkable deck height if (x, z) is on any of the 5 Water Bridges (including approach ramps)
 */
export function bridgeDeckHeightAt(x: number, z: number): number | null {
  for (const b of WATER_BRIDGES) {
    const halfW = b.width * 0.5 + 1.0;
    if (b.axis === 'x') {
      const minX = Math.min(b.x1, b.x2);
      const maxX = Math.max(b.x1, b.x2);
      const zCenter = b.z1;
      if (Math.abs(z - zCenter) <= halfW && x >= minX - b.rampLen && x <= maxX + b.rampLen) {
        if (x >= minX && x <= maxX) return b.deckY;
        const rampDist = x < minX ? minX - x : x - maxX;
        const t = 1 - smoothstep(0, b.rampLen, rampDist);
        return b.deckY * t;
      }
    } else {
      const minZ = Math.min(b.z1, b.z2);
      const maxZ = Math.max(b.z1, b.z2);
      const xCenter = b.x1;
      if (Math.abs(x - xCenter) <= halfW && z >= minZ - b.rampLen && z <= maxZ + b.rampLen) {
        if (z >= minZ && z <= maxZ) return b.deckY;
        const rampDist = z < minZ ? minZ - z : z - maxZ;
        const t = 1 - smoothstep(0, b.rampLen, rampDist);
        return b.deckY * t;
      }
    }
  }
  return null;
}

/**
 * Effective walkable/drivable height (supports all 5 bridges high over water!)
 */
export function groundHeightAt(x: number, z: number): number {
  const th = terrainHeightAt(x, z);
  const bh = bridgeDeckHeightAt(x, z);
  return bh !== null ? Math.max(th, bh) : th;
}

export function getCityAtPosition(x: number, z: number): CityInfo {
  let closest = CITIES[0];
  let bestDist = Infinity;
  for (const city of CITIES) {
    const d = Math.hypot(x - city.center[0], z - city.center[1]);
    if (d < bestDist) {
      bestDist = d;
      closest = city;
    }
  }
  if (bestDist > 68) {
    return {
      ...closest,
      name: 'জাতীয় সড়ক ও সেতু',
      hindiTag: 'মহাসড়ক',
    };
  }
  return closest;
}

export interface TrackDefinition {
  trainId: TrainId;
  points: THREE.Vector3[];
  stationStops: Array<{ stationId: string; cityId: CityId; stationName: string; t: number; pos: THREE.Vector3 }>;
  curve: THREE.CatmullRomCurve3;
}

function makeTrackPoint(x: number, z: number, extraY = 0): THREE.Vector3 {
  return new THREE.Vector3(x, groundHeightAt(x, z) + extraY, z);
}

/**
 * 5 separate railway loops passing directly over the 5 water bridges and connecting all 11 stations.
 */
export function buildTrackDefinitions(): Record<TrainId, TrackDefinition> {
  // 1. Vande Bharat: Metro -> Bridge #1 (Howrah Steel Arch) -> Howrah East -> Bridge #3 (Samudrapur Sea Bridge) -> Coastal -> Sagartat Beach -> Metro
  const vbPts = [
    makeTrackPoint(-20, -20),
    makeTrackPoint(0, -20),
    makeTrackPoint(22, -20),
    makeTrackPoint(46, -20),
    makeTrackPoint(62, -20),
    makeTrackPoint(94, -20), // Over Bridge #1
    makeTrackPoint(126, -20),
    makeTrackPoint(152, -20), // Howrah East Station
    makeTrackPoint(162, 18),
    makeTrackPoint(162, 82), // Approach Bridge #3
    makeTrackPoint(162, 110), // Over Bridge #3 (Sea Bridge)
    makeTrackPoint(162, 138),
    makeTrackPoint(180, 148), // Samudrapur Junction
    makeTrackPoint(205, 166),
    makeTrackPoint(186, 194),
    makeTrackPoint(110, 192),
    makeTrackPoint(48, 182), // Sagartat Beach Halt
    makeTrackPoint(-6, 152),
    makeTrackPoint(-34, 88),
    makeTrackPoint(-44, 18),
    makeTrackPoint(-42, -20),
  ];

  // 2. Rajdhani Express: Metro -> Bridge #2 (Ganga West) -> Paschim Nadi -> Village -> Sorshebagan -> Bridge #4 (Damodar Canal) -> Industrial -> Metro
  const rajPts = [
    makeTrackPoint(-20, -29),
    makeTrackPoint(0, -29),
    makeTrackPoint(22, -29),
    makeTrackPoint(34, -56),
    makeTrackPoint(-40, -68),
    makeTrackPoint(-62, -32),
    makeTrackPoint(-94, -32), // Over Bridge #2
    makeTrackPoint(-126, -32),
    makeTrackPoint(-148, -32), // Paschim Nadi Station
    makeTrackPoint(-192, -74), // Sorshebagan Halt
    makeTrackPoint(-190, -172), // Khetpur Halt
    makeTrackPoint(-225, -172),
    makeTrackPoint(-236, -110),
    makeTrackPoint(-228, -28),
    makeTrackPoint(-162, 34),
    makeTrackPoint(-162, 54),
    makeTrackPoint(-162, 82), // Over Bridge #4 (Canal)
    makeTrackPoint(-162, 112),
    makeTrackPoint(-190, 148), // Udyog Nagar Station
    makeTrackPoint(-218, 168),
    makeTrackPoint(-152, 190),
    makeTrackPoint(-54, 140),
    makeTrackPoint(-42, 40),
  ];

  // 3. Local EMU: Metro -> Bridge #1 -> Howrah East -> Bridge #3 (Sea Bridge) -> Coastal -> Sagartat -> Damodar Bandar -> Metro
  const locPts = [
    makeTrackPoint(-20, -37),
    makeTrackPoint(0, -37),
    makeTrackPoint(22, -37),
    makeTrackPoint(46, -31),
    makeTrackPoint(62, -29),
    makeTrackPoint(94, -29), // Over Bridge #1
    makeTrackPoint(126, -29),
    makeTrackPoint(152, -29), // Howrah East
    makeTrackPoint(170, 26),
    makeTrackPoint(170, 82),
    makeTrackPoint(170, 110), // Over Bridge #3 (Sea Bridge)
    makeTrackPoint(170, 138),
    makeTrackPoint(180, 157), // Samudrapur Station
    makeTrackPoint(120, 190),
    makeTrackPoint(48, 190), // Sagartat Beach Halt
    makeTrackPoint(-48, 190), // Damodar Bandar Junction
    makeTrackPoint(-56, 130),
    makeTrackPoint(-56, 40),
    makeTrackPoint(-52, -37),
  ];

  // 4. Goods Freight Express: Industrial -> Damodar Bandar -> Bridge #4 -> Sorshebagan -> Village -> Paschim Nadi -> West outer loop
  const goodsPts = [
    makeTrackPoint(-190, 157), // Industrial Yard
    makeTrackPoint(-130, 186),
    makeTrackPoint(-48, 181), // Damodar Bandar
    makeTrackPoint(-115, 138),
    makeTrackPoint(-170, 112),
    makeTrackPoint(-170, 82), // Over Bridge #4
    makeTrackPoint(-170, 54),
    makeTrackPoint(-148, -23), // Paschim Nadi
    makeTrackPoint(-188, -74), // Sorshebagan
    makeTrackPoint(-190, -167), // Village Halt
    makeTrackPoint(-246, -160),
    makeTrackPoint(-262, -10),
    makeTrackPoint(-262, 145),
    makeTrackPoint(-225, 178),
  ];

  // 5. Heritage Mountain Toy Train: Howrah East -> Bridge #5 (Pahadpur Gorge Bridge) -> Pahadpur Foothills -> Pahadpur Ridge
  const herPts = [
    makeTrackPoint(152, -34), // Howrah East
    makeTrackPoint(42, -74),
    makeTrackPoint(36, -114),
    makeTrackPoint(54, -114),
    makeTrackPoint(90, -114), // Over Bridge #5 (Gorge Stone Viaduct)
    makeTrackPoint(124, -114),
    makeTrackPoint(150, -114), // Pahadpur Foothill Station
    makeTrackPoint(215, -135),
    makeTrackPoint(242, -172),
    makeTrackPoint(218, -196),
    makeTrackPoint(195, -196), // Pahadpur Ridge Station
    makeTrackPoint(168, -196),
    makeTrackPoint(138, -168),
    makeTrackPoint(154, -126),
    makeTrackPoint(172, -82),
  ];

  const stMap = new Map(STATIONS.map((s) => [s.id, s]));

  const makeDef = (
    trainId: TrainId,
    pts: THREE.Vector3[],
    stopIds: string[],
    customPos?: Partial<Record<string, THREE.Vector3>>
  ): TrackDefinition => {
    const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.35);
    const totalLen = curve.getLength();
    const samples = 600;
    const stationStops = stopIds.map((sid) => {
      const st = stMap.get(sid)!;
      const targetPos = customPos?.[sid] ?? makeTrackPoint(st.x, st.z);
      let bestT = 0;
      let bestD = Infinity;
      for (let i = 0; i < samples; i++) {
        const t = i / samples;
        const p = curve.getPointAt(t);
        const d = p.distanceToSquared(targetPos);
        if (d < bestD) {
          bestD = d;
          bestT = t;
        }
      }
      const coachAlignT = (bestT + 18 / totalLen) % 1;
      return {
        stationId: st.id,
        cityId: st.cityId,
        stationName: st.name,
        t: coachAlignT,
        pos: targetPos,
      };
    });
    return { trainId, points: pts, stationStops, curve };
  };

  return {
    'vande-bharat': makeDef('vande-bharat', vbPts, ['metro', 'howrah-east', 'coastal', 'sagartat-beach'], {
      metro: makeTrackPoint(0, -20),
      'howrah-east': makeTrackPoint(152, -20),
      coastal: makeTrackPoint(180, 148),
      'sagartat-beach': makeTrackPoint(48, 182),
    }),
    rajdhani: makeDef('rajdhani', rajPts, ['metro', 'paschim-nadi', 'sorshebagan', 'village', 'industrial'], {
      metro: makeTrackPoint(0, -29),
      'paschim-nadi': makeTrackPoint(-148, -32),
      sorshebagan: makeTrackPoint(-192, -74),
      village: makeTrackPoint(-190, -172),
      industrial: makeTrackPoint(-190, 148),
    }),
    local: makeDef('local', locPts, ['metro', 'howrah-east', 'coastal', 'sagartat-beach', 'damodar-bandar'], {
      metro: makeTrackPoint(0, -37),
      'howrah-east': makeTrackPoint(152, -29),
      coastal: makeTrackPoint(180, 157),
      'sagartat-beach': makeTrackPoint(48, 190),
      'damodar-bandar': makeTrackPoint(-48, 190),
    }),
    goods: makeDef('goods', goodsPts, ['industrial', 'damodar-bandar', 'paschim-nadi', 'sorshebagan', 'village'], {
      industrial: makeTrackPoint(-190, 157),
      'damodar-bandar': makeTrackPoint(-48, 181),
      'paschim-nadi': makeTrackPoint(-148, -23),
      sorshebagan: makeTrackPoint(-188, -74),
      village: makeTrackPoint(-190, -167),
    }),
    heritage: makeDef('heritage', herPts, ['howrah-east', 'pahadpur-foothill', 'hill'], {
      'howrah-east': makeTrackPoint(152, -34),
      'pahadpur-foothill': makeTrackPoint(150, -114),
      hill: makeTrackPoint(195, -196),
    }),
  };
}

/**
 * Highway spline routes crossing all 5 water bridges and connecting all 5 distant cities.
 */
export function getHighwayCurves(): THREE.CatmullRomCurve3[] {
  const toRoad = (coords: Array<[number, number]>) =>
    new THREE.CatmullRomCurve3(
      coords.map(([x, z]) => new THREE.Vector3(x, groundHeightAt(x, z) + 0.08, z)),
      false,
      'catmullrom',
      0.32
    );

  return [
    // East Highway: Metro -> Bridge #1 -> Howrah East -> Split to Hill & Coast
    toRoad([
      [0, 14],
      [32, -8],
      [58, -16],
      [94, -16], // Over Bridge #1
      [126, -16],
      [152, -8],
    ]),
    // Hill Ghat Highway: Howrah East -> Bridge #5 (Stone Gorge Bridge) -> Pahadpur Ridge
    toRoad([
      [152, -8],
      [142, -55],
      [130, -106],
      [90, -106], // Over Bridge #5
      [54, -106],
      [48, -90],
      [128, -96],
      [154, -128],
      [195, -158],
    ]),
    // Coastal Sea-Bridge Highway: Howrah East -> Bridge #3 (Samudrapur Sea Viaduct) -> Samudrapur Town
    toRoad([
      [152, -8],
      [165, 38],
      [165, 82],
      [165, 110], // Over Bridge #3
      [165, 138],
      [195, 186],
    ]),
    // West Highway: Metro -> Bridge #2 (Ganga West) -> Paschim Nadi -> Sorshebagan -> Village
    toRoad([
      [0, 14],
      [-34, -8],
      [-62, -22],
      [-94, -22], // Over Bridge #2
      [-126, -22],
      [-148, -12],
      [-182, -74],
      [-190, -135],
    ]),
    // Industrial Canal Highway: Paschim Nadi -> Bridge #4 (Damodar Canal) -> Industrial Zone
    toRoad([
      [-148, -12],
      [-165, 28],
      [-165, 54],
      [-165, 82], // Over Bridge #4
      [-165, 112],
      [-190, 186],
    ]),
    // Southern Express Highway: Industrial -> Damodar Bandar -> Sagartat Beach -> Samudrapur
    toRoad([
      [-190, 186],
      [-120, 174],
      [-48, 170],
      [48, 170],
      [125, 176],
      [195, 186],
    ]),
  ];
}
