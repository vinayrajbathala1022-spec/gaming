import * as THREE from 'three';

/**
 * True-Scale Previous CBIT Campus Waypoints (~330m x 450m campus):
 * Matches the exact coordinates from the previous real-scale CBIT campus map
 * (NE Main Gate at X=120, Z=-196; sunken Main Ground at -1.15m; 4-story
 * Block-A and B-Block along West Avenue with 2.0m elevated ground floors & 4.2m ceilings).
 */
export const HORROR_SPAWN_POINTS = [
  {
    id: 'block-b-front',
    label: 'Block-A & B View',
    position: [-66, 0, 14],
    yaw: Math.PI / 2,
    pitch: 0.08,
  },
  {
    id: 'main-gate',
    label: 'Main Gate',
    position: [120, 0, -190],
    yaw: Math.PI,
    pitch: 0.0,
  },
  {
    id: 'b-block-ground',
    label: 'B-Block Ground',
    position: [-100, 2.0, 51],
    yaw: Math.PI,
    pitch: -0.02,
  },
  {
    id: 'b-block-classroom',
    label: 'B-Block Classroom',
    position: [-91.0, 2.0, 39.8],
    yaw: 0,
    pitch: -0.03,
  },
  {
    id: 'b-block-f3',
    label: 'B-Block 3rd Floor',
    position: [-100, 2.0 + 4.2 * 3, 46],
    yaw: Math.PI,
    pitch: -0.02,
  },
  {
    id: 'block-a-ground',
    label: 'Block-A Ground',
    position: [-100, 2.0, -49],
    yaw: 0,
    pitch: -0.02,
  },
  {
    id: 'main-ground',
    label: 'Main Ground (-1.15m)',
    position: [24, -1.15, 10],
    yaw: Math.PI / 2.2,
    pitch: 0.04,
  },
  {
    id: 'basketball',
    label: 'Basketball Court',
    position: [72, 0, -130],
    yaw: 0,
    pitch: -0.02,
  },
  {
    id: 'canteen',
    label: 'NW Canteen',
    position: [-86, 0, -130],
    yaw: Math.PI / 2,
    pitch: 0.0,
  },
  {
    id: 'second-ground',
    label: 'Second Ground Park',
    position: [64, 0, 158],
    yaw: 0.6,
    pitch: 0.0,
  },
];

export class HorrorPhysics {
  constructor() {
    this.walls = [];
    this.surfaces = [];
    this.zones = [];
    this.baseElevationZones = [];
    this.worldBounds = {
      minX: -165,
      maxX: 165,
      minZ: -225,
      maxZ: 225,
    };
  }

  addBaseElevationZone(zone) {
    this.baseElevationZones.push({
      minX: Math.min(zone.minX, zone.maxX),
      maxX: Math.max(zone.minX, zone.maxX),
      minZ: Math.min(zone.minZ, zone.maxZ),
      maxZ: Math.max(zone.minZ, zone.maxZ),
      elevationY: zone.elevationY,
    });
  }

  getBaseGroundHeight(x, z) {
    for (let i = this.baseElevationZones.length - 1; i >= 0; i--) {
      const zDef = this.baseElevationZones[i];
      if (x >= zDef.minX && x <= zDef.maxX && z >= zDef.minZ && z <= zDef.maxZ) {
        return zDef.elevationY;
      }
    }
    return 0;
  }

  addWall(minX, maxX, minZ, maxZ, minY = -3, maxY = 28, id = null) {
    this.walls.push({
      id,
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      minY,
      maxY,
    });
  }

  removeWallById(id) {
    if (!id) return;
    for (let i = this.walls.length - 1; i >= 0; i--) {
      if (this.walls[i].id === id) {
        this.walls.splice(i, 1);
      }
    }
  }

  addFlatSurface(minX, maxX, minZ, maxZ, y) {
    this.surfaces.push({
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      baseY: y,
    });
  }

  addRampSurface(minX, maxX, minZ, maxZ, slopeAxis, startCoord, endCoord, startY, endY) {
    this.surfaces.push({
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      baseY: Math.min(startY, endY),
      slopeAxis,
      startCoord,
      endCoord,
      startY,
      endY,
    });
  }

  addZone(zone) {
    this.zones.push(zone);
  }

  resolveFloorHeight(x, z, currentFootY) {
    let bestY = this.getBaseGroundHeight(x, z);
    const maxStepUp = 1.25;

    for (let i = 0; i < this.surfaces.length; i++) {
      const s = this.surfaces[i];
      if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;

      let surfaceY = s.baseY;
      if (s.slopeAxis) {
        const coord = s.slopeAxis === 'x' ? x : z;
        const denom = s.endCoord - s.startCoord;
        const t = denom === 0 ? 0 : THREE.MathUtils.clamp((coord - s.startCoord) / denom, 0, 1);
        surfaceY = s.startY + (s.endY - s.startY) * t;
      }

      if (surfaceY <= currentFootY + maxStepUp && surfaceY > bestY) {
        bestY = surfaceY;
      }
    }

    return bestY;
  }

  resolveHorizontalCollision(pos, footY, radius = 0.38, playerHeight = 1.66) {
    const playerMinY = footY + 0.36;
    const playerMaxY = footY + playerHeight;

    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < this.walls.length; i++) {
        const w = this.walls[i];
        if (playerMaxY <= w.minY || playerMinY >= w.maxY) continue;

        const closestX = THREE.MathUtils.clamp(pos.x, w.minX, w.maxX);
        const closestZ = THREE.MathUtils.clamp(pos.z, w.minZ, w.maxZ);
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            const leftPen = Math.abs(pos.x - w.minX);
            const rightPen = Math.abs(w.maxX - pos.x);
            const topPen = Math.abs(pos.z - w.minZ);
            const botPen = Math.abs(w.maxZ - pos.z);
            const m = Math.min(leftPen, rightPen, topPen, botPen);
            if (m === leftPen) pos.x = w.minX - radius;
            else if (m === rightPen) pos.x = w.maxX + radius;
            else if (m === topPen) pos.z = w.minZ - radius;
            else pos.z = w.maxZ + radius;
          }
        }
      }
    }

    pos.x = THREE.MathUtils.clamp(pos.x, this.worldBounds.minX, this.worldBounds.maxX);
    pos.z = THREE.MathUtils.clamp(pos.z, this.worldBounds.minZ, this.worldBounds.maxZ);
  }

  isIndoors(x, footY, z) {
    if (
      footY >= 1.75 &&
      x >= -116.5 &&
      x <= -83.5 &&
      ((z >= -92.5 && z <= -5.5) || (z >= 5.5 && z <= 96.5))
    ) {
      return true;
    }
    return false;
  }

  getLocationLabel(x, footY, z) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const zDef = this.zones[i];
      if (x < zDef.minX || x > zDef.maxX || z < zDef.minZ || z > zDef.maxZ) continue;
      if (zDef.minY !== undefined && footY < zDef.minY) continue;
      if (zDef.maxY !== undefined && footY > zDef.maxY) continue;
      return zDef.label;
    }
    return 'CBIT Midnight Campus Grounds';
  }
}
