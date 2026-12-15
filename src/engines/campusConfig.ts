import type { CampusSpawnPoint } from './campusCollision';

/**
 * Modular, upgradable campus site blueprint in real-world meters (1 unit = 1m).
 * Update dimensions, elevationY (height/depth), floors, or add new blocks here
 * whenever more detailed architectural blueprints are provided.
 */
export interface ElevationZoneSpec {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Positive = raised terrace, negative = sunken ground (e.g. lowered sports field) */
  elevationY: number;
}

export interface AcademicBlockSpec {
  id: string;
  name: string;
  shortCode: string;
  xWest: number;
  xEast: number;
  zNorth: number;
  zSouth: number;
  baseElevationY: number;
  floors: number; // 4 = Ground, 1st, 2nd, 3rd Floor
  floorHeight: number;
  facadeStyle: 'ivory-modern' | 'cream-maroon';
  walkableInterior: boolean;
}

export const CAMPUS_SCALE = {
  /** Real-world human walking & jogging speeds (meters/second) */
  walkSpeedMps: 2.35,
  sprintSpeedMps: 6.4,
  eyeHeightM: 1.68,
  worldBounds: {
    minX: -165,
    maxX: 165,
    minZ: -225,
    maxZ: 225,
  },
} as const;

export const CAMPUS_ROADS = {
  eastAvenueX: 120,
  westAvenueX: -72,
  northCrossroadZ: -112,
  southCrossroadZ: 108,
  highwayZ: -210,
  roadWidth: 9.2,
} as const;

/**
 * Elevation & Depth zones — supports sunken grounds ("ground down") and raised
 * terraces so future height/depth blueprints plug directly into physics & meshes.
 */
export const CAMPUS_ELEVATION_ZONES: ElevationZoneSpec[] = [
  {
    id: 'main-ground-sunken',
    label: 'Main Sports Ground (Lowered Basin)',
    minX: -54,
    maxX: 102,
    minZ: -96,
    maxZ: 92,
    elevationY: -1.15,
  },
];

/**
 * Full-scale walkable academic buildings:
 * - Block-A (North Wing, Ivory architectural facade, 4 walkable floors)
 * - Block-B (Second Building / South Wing, Cream & Maroon facade, 4 walkable floors up to 3rd Floor)
 */
export const ACADEMIC_BLOCKS: AcademicBlockSpec[] = [
  {
    id: 'block-a',
    name: 'Block-A',
    shortCode: 'A',
    xWest: -116,
    xEast: -84,
    zNorth: -92,
    zSouth: -6,
    baseElevationY: 0.55,
    floors: 4,
    floorHeight: 4.1,
    facadeStyle: 'ivory-modern',
    walkableInterior: true,
  },
  {
    id: 'block-b',
    name: 'Block-B',
    shortCode: 'B',
    xWest: -116,
    xEast: -84,
    zNorth: 6,
    zSouth: 96,
    baseElevationY: 0.55,
    floors: 4,
    floorHeight: 4.1,
    facadeStyle: 'cream-maroon',
    walkableInterior: true,
  },
];

/**
 * Named campus waypoints matching real-world scale (~380m walk from Main Gate
 * to Block-B 3rd Floor classroom).
 */
export const REAL_SCALE_SPAWN_POINTS: CampusSpawnPoint[] = [
  {
    id: 'main-gate',
    label: 'Main Gate',
    position: [120, 0, -190],
    yaw: 0.08,
    pitch: -0.01,
  },
  {
    id: 'block-b-front',
    label: 'Block-A & B View',
    position: [-54, 0, 12],
    yaw: Math.PI / 2,
    pitch: 0.05,
  },
  {
    id: 'block-b-corridor',
    label: 'Block-B Ground',
    position: [-100, 0.55, 51],
    yaw: Math.PI,
    pitch: -0.02,
  },
  {
    id: 'block-b-classroom',
    label: 'Classroom',
    position: [-91.0, 0.55, 39.8],
    yaw: 0,
    pitch: -0.04,
  },
  {
    id: 'block-b-floor3',
    label: 'Block-B 3rd Floor',
    position: [-100, 0.55 + 4.1 * 3, 46],
    yaw: Math.PI,
    pitch: -0.02,
  },
  {
    id: 'block-a-corridor',
    label: 'Block-A Ground',
    position: [-100, 0.55, -49],
    yaw: 0,
    pitch: -0.02,
  },
  {
    id: 'main-ground',
    label: 'Main Ground',
    position: [24, -1.15, 10],
    yaw: Math.PI / 2.2,
    pitch: 0.03,
  },
  {
    id: 'basketball',
    label: 'Basketball',
    position: [74, 0, -132],
    yaw: 0,
    pitch: -0.02,
  },
  {
    id: 'canteen',
    label: 'Canteen',
    position: [-86, 0, -130],
    yaw: Math.PI / 2,
    pitch: 0.0,
  },
  {
    id: 'second-ground',
    label: 'Second Ground',
    position: [66, 0, 158],
    yaw: 0.6,
    pitch: -0.01,
  },
];
