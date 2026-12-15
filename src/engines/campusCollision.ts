import * as THREE from 'three';

export interface WallCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export interface WalkSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Either flat elevation or a linear ramp along X or Z (used for stairs, ramps & sunken ground access steps) */
  baseY: number;
  slopeAxis?: 'x' | 'z';
  startCoord?: number;
  endCoord?: number;
  startY?: number;
  endY?: number;
}

export interface ElevationZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  elevationY: number;
}

export interface CampusZone {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

export interface CampusSpawnPoint {
  id: string;
  label: string;
  position: [number, number, number];
  yaw: number;
  pitch?: number;
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export class CampusPhysics {
  public readonly walls: WallCollider[] = [];
  public readonly surfaces: WalkSurface[] = [];
  public readonly zones: CampusZone[] = [];
  public readonly baseElevationZones: ElevationZone[] = [];
  public worldBounds: WorldBounds = {
    minX: -165,
    maxX: 165,
    minZ: -225,
    maxZ: 225,
  };

  public setWorldBounds(bounds: WorldBounds): void {
    this.worldBounds = { ...bounds };
  }

  public addBaseElevationZone(zone: ElevationZone): void {
    this.baseElevationZones.push({
      minX: Math.min(zone.minX, zone.maxX),
      maxX: Math.max(zone.minX, zone.maxX),
      minZ: Math.min(zone.minZ, zone.maxZ),
      maxZ: Math.max(zone.minZ, zone.maxZ),
      elevationY: zone.elevationY,
    });
  }

  public addWall(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    minY = -3,
    maxY = 26,
  ): void {
    this.walls.push({
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      minY,
      maxY,
    });
  }

  public addFlatSurface(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    y: number,
  ): void {
    this.surfaces.push({
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      baseY: y,
    });
  }

  public addRampSurface(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    slopeAxis: 'x' | 'z',
    startCoord: number,
    endCoord: number,
    startY: number,
    endY: number,
  ): void {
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

  public addZone(zone: CampusZone): void {
    this.zones.push(zone);
  }

  /**
   * Returns the natural terrain elevation at (x, z) — 0 on roads/campus grade,
   * or negative/positive inside sunken grounds and raised terraces.
   */
  public getBaseGroundHeight(x: number, z: number): number {
    for (let i = this.baseElevationZones.length - 1; i >= 0; i--) {
      const zDef = this.baseElevationZones[i];
      if (x >= zDef.minX && x <= zDef.maxX && z >= zDef.minZ && z <= zDef.maxZ) {
        return zDef.elevationY;
      }
    }
    return 0;
  }

  /**
   * Resolves the highest reachable walkable floor, stair ramp, or lowered ground
   * under (x, z) given the player's current foot height `currentFootY`.
   */
  public resolveFloorHeight(x: number, z: number, currentFootY: number): number {
    let bestY = this.getBaseGroundHeight(x, z);
    const maxStepUp = 1.15;

    for (let i = 0; i < this.surfaces.length; i++) {
      const s = this.surfaces[i];
      if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;

      let surfaceY = s.baseY;
      if (
        s.slopeAxis &&
        s.startCoord !== undefined &&
        s.endCoord !== undefined &&
        s.startY !== undefined &&
        s.endY !== undefined
      ) {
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

  /**
   * Smooth horizontal circle-vs-AABB wall sliding at the player's current
   * vertical span `[footY + 0.38, footY + 1.66]`.
   */
  public resolveHorizontalCollision(pos: THREE.Vector3, footY: number, radius = 0.42): void {
    const playerMinY = footY + 0.38;
    const playerMaxY = footY + 1.66;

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

  public getLocationLabel(x: number, footY: number, z: number): string {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const zDef = this.zones[i];
      if (x < zDef.minX || x > zDef.maxX || z < zDef.minZ || z > zDef.maxZ) continue;
      if (zDef.minY !== undefined && footY < zDef.minY) continue;
      if (zDef.maxY !== undefined && footY > zDef.maxY) continue;
      return zDef.label;
    }
    return 'CBIT Campus Grounds';
  }
}
