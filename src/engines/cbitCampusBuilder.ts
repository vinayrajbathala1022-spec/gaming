import * as THREE from 'three';
import { CampusPhysics } from './campusCollision';
import {
  ACADEMIC_BLOCKS,
  CAMPUS_ELEVATION_ZONES,
  CAMPUS_ROADS,
  CAMPUS_SCALE,
} from './campusConfig';
import { createCampusTextures } from './campusTextures';
import { buildAcademicBlock } from './academicBlockBuilder';

export interface BuiltCampusWorld {
  root: THREE.Group;
  physics: CampusPhysics;
  ceilingFans: THREE.Group[];
  nightLightMeshes: THREE.MeshStandardMaterial[];
  nightPointLights: THREE.PointLight[];
  particlePoints: THREE.Points;
  particleBasePositions: Float32Array;
  disposables: Array<{ dispose: () => void }>;
}

/**
 * Builds the full true-scale (~330m x 450m) Chaitanya Bharathi Institute of
 * Technology (CBIT) 3D campus with:
 * - Lowered (-1.15m) Main Sports Ground with concrete retaining walls & 4 access stairways
 * - Full-length tree-lined asphalt avenues with yellow-black curbs & street lamps
 * - Both Block-A (ivory, 4 floors) and Block-B (cream & maroon, 4 floors) fully walkable inside
 * - Realistic branching furrowed-bark neem/rain trees with alpha-cutout leaf cards (zero blob trees)
 * - Main Gate, Basketball Court, Canteen Complex, South Block, & Second Ground Circular Park
 */
export function buildCbitCampusWorld(maxAniso: number): BuiltCampusWorld {
  const root = new THREE.Group();
  const physics = new CampusPhysics();
  physics.setWorldBounds(CAMPUS_SCALE.worldBounds);

  const disposables: Array<{ dispose: () => void }> = [];
  const ceilingFans: THREE.Group[] = [];
  const nightLightMeshes: THREE.MeshStandardMaterial[] = [];
  const nightPointLights: THREE.PointLight[] = [];

  const textures = createCampusTextures(maxAniso);
  disposables.push(...textures.disposables);

  // Register modular elevation / depth zones (sunken grounds, terraces) into physics
  CAMPUS_ELEVATION_ZONES.forEach((ez) => {
    physics.addBaseElevationZone({
      minX: ez.minX,
      maxX: ez.maxX,
      minZ: ez.minZ,
      maxZ: ez.maxZ,
      elevationY: ez.elevationY,
    });
  });

  // =========================================================================
  // SHARED PBR MATERIALS
  // =========================================================================
  const earthMat = new THREE.MeshStandardMaterial({
    color: 0x7b6b52,
    normalMap: textures.turfNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.96,
  });
  const turfMat = new THREE.MeshStandardMaterial({
    map: textures.turf,
    normalMap: textures.turfNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.94,
  });
  const parkTurfMat = new THREE.MeshStandardMaterial({
    map: textures.turf,
    normalMap: textures.turfNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0x86a66a,
    roughness: 0.92,
  });
  const asphaltNS = new THREE.MeshStandardMaterial({
    map: textures.asphalt,
    normalMap: textures.asphaltNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.86,
    metalness: 0.04,
  });
  const asphaltEWTexture = textures.asphalt.clone();
  asphaltEWTexture.needsUpdate = true;
  asphaltEWTexture.rotation = Math.PI / 2;
  asphaltEWTexture.center.set(0.5, 0.5);
  asphaltEWTexture.repeat.set(1, 20);
  const asphaltEW = new THREE.MeshStandardMaterial({
    map: asphaltEWTexture,
    normalMap: textures.asphaltNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.86,
    metalness: 0.04,
  });
  const plainAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0x57524c,
    normalMap: textures.asphaltNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.88,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    map: textures.curb,
    roughness: 0.78,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xc5bfb3,
    map: textures.weatheredPlaster,
    normalMap: textures.plasterNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.88,
  });
  const retainingWallMat = new THREE.MeshStandardMaterial({
    color: 0x8f897e,
    map: textures.weatheredPlaster,
    normalMap: textures.plasterNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.92,
  });
  const whitePaintMat = new THREE.MeshStandardMaterial({
    color: 0xf0ede6,
    map: textures.weatheredPlaster,
    normalMap: textures.plasterNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.82,
  });
  const maroonMat = new THREE.MeshStandardMaterial({
    color: 0x7c2d2a,
    map: textures.weatheredPlaster,
    normalMap: textures.plasterNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.78,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xe6dac4,
    map: textures.weatheredPlaster,
    normalMap: textures.plasterNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.84,
  });
  const redRoofMat = new THREE.MeshStandardMaterial({
    color: 0x9b3e30,
    roughness: 0.74,
    metalness: 0.14,
  });
  const mintRoofMat = new THREE.MeshStandardMaterial({
    color: 0x6ea89c,
    roughness: 0.65,
    metalness: 0.22,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x242930,
    roughness: 0.46,
    metalness: 0.74,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd3d8de,
    roughness: 0.26,
    metalness: 0.82,
  });
  const greenFenceMat = new THREE.MeshStandardMaterial({
    color: 0x2f5f3c,
    roughness: 0.58,
    metalness: 0.35,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });
  const busYellowMat = new THREE.MeshStandardMaterial({
    color: 0xe2a91e,
    roughness: 0.36,
    metalness: 0.22,
  });
  const busGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b2c3d,
    roughness: 0.1,
    metalness: 0.3,
    clearcoat: 0.9,
  });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff5da,
    emissive: 0xffc66e,
    emissiveIntensity: 0.3,
    roughness: 0.25,
  });
  nightLightMeshes.push(lampGlowMat);

  disposables.push(
    earthMat,
    turfMat,
    parkTurfMat,
    asphaltNS,
    asphaltEWTexture,
    asphaltEW,
    plainAsphaltMat,
    curbMat,
    concreteMat,
    retainingWallMat,
    whitePaintMat,
    maroonMat,
    creamMat,
    redRoofMat,
    mintRoofMat,
    darkMetalMat,
    steelMat,
    greenFenceMat,
    busYellowMat,
    busGlassMat,
    lampGlowMat,
  );

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    castShadow = true,
    receiveShadow = true,
  ): THREE.Mesh => {
    const geom = new THREE.BoxGeometry(w, h, d);
    disposables.push(geom);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    root.add(mesh);
    return mesh;
  };

  // =========================================================================
  // 1. TRUE-SCALE CAMPUS BASE GROUND + SUNKEN MAIN SPORTS GROUND (-1.15m)
  // =========================================================================
  const sunken = CAMPUS_ELEVATION_ZONES[0]; // minX:-54, maxX:102, minZ:-96, maxZ:92, elevationY:-1.15
  const outerSpan = 360;
  const groundY = -0.05;

  // Build 4 surrounding base terrain quads leaving an exact open basin for the sunken sports ground!
  const addFlatGroundRect = (minX: number, maxX: number, minZ: number, maxZ: number, y: number, mat: THREE.Material) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const geom = new THREE.PlaneGeometry(w, d);
    disposables.push(geom);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((minX + maxX) * 0.5, y, (minZ + maxZ) * 0.5);
    mesh.receiveShadow = true;
    root.add(mesh);
  };

  // North, South, West, East surrounding campus earth slabs
  addFlatGroundRect(-outerSpan, outerSpan, -outerSpan, sunken.minZ, groundY, earthMat);
  addFlatGroundRect(-outerSpan, outerSpan, sunken.maxZ, outerSpan, groundY, earthMat);
  addFlatGroundRect(-outerSpan, sunken.minX, sunken.minZ, sunken.maxZ, groundY, earthMat);
  addFlatGroundRect(sunken.maxX, outerSpan, sunken.minZ, sunken.maxZ, groundY, earthMat);

  // Lowered Main Sports Ground Turf Basin (y = -1.15m — authentic sunken ground depth!)
  addFlatGroundRect(sunken.minX, sunken.maxX, sunken.minZ, sunken.maxZ, sunken.elevationY, turfMat);

  // Subtle mowed pitch strip & chalk field lines inside sunken Main Sports Ground
  const groundCX = (sunken.minX + sunken.maxX) * 0.5; // 24
  const groundCZ = (sunken.minZ + sunken.maxZ) * 0.5; // -2
  addBox(122, 0.025, 0.25, groundCX, sunken.elevationY + 0.015, sunken.minZ + 18, whitePaintMat, false, true);
  addBox(122, 0.025, 0.25, groundCX, sunken.elevationY + 0.015, sunken.maxZ - 18, whitePaintMat, false, true);
  addBox(0.25, 0.025, 152, groundCX - 61, sunken.elevationY + 0.015, groundCZ, whitePaintMat, false, true);
  addBox(0.25, 0.025, 152, groundCX + 61, sunken.elevationY + 0.015, groundCZ, whitePaintMat, false, true);
  addBox(122, 0.025, 0.25, groundCX, sunken.elevationY + 0.015, groundCZ, whitePaintMat, false, true);
  // Central clay cricket pitch strip
  addBox(3.4, 0.03, 22, groundCX, sunken.elevationY + 0.018, groundCZ, earthMat, false, true);

  // Football Goalposts at North & South ends of Main Sports Ground
  [sunken.minZ + 18, sunken.maxZ - 18].forEach((gz) => {
    addBox(0.14, 2.5, 0.14, groundCX - 3.8, sunken.elevationY + 1.25, gz, whitePaintMat, true, false);
    addBox(0.14, 2.5, 0.14, groundCX + 3.8, sunken.elevationY + 1.25, gz, whitePaintMat, true, false);
    addBox(7.74, 0.14, 0.14, groundCX, sunken.elevationY + 2.5, gz, whitePaintMat, true, false);
  });

  // Concrete Retaining Walls around the Sunken Main Ground with 4 wide 12m Concrete Access Stairways!
  const retWallH = Math.abs(sunken.elevationY) + 0.35; // rises 0.35m above campus road as a crisp curb parapet
  const retWallY = sunken.elevationY + retWallH * 0.5;
  const stairOpeningHalf = 6.0; // 12m wide stairs on each side

  // Helper to build a retaining wall with a centered 12m stair opening & walkable steps down into the sunken ground
  const buildRetainingEdge = (axis: 'north' | 'south' | 'west' | 'east') => {
    const stepCount = 6;
    const stairDepth = 3.2;
    if (axis === 'west' || axis === 'east') {
      const wx = axis === 'west' ? sunken.minX : sunken.maxX;
      const inwardDir = axis === 'west' ? 1 : -1;
      const nLen = groundCZ - stairOpeningHalf - sunken.minZ;
      const sLen = sunken.maxZ - (groundCZ + stairOpeningHalf);

      addBox(0.6, retWallH, nLen, wx, retWallY, sunken.minZ + nLen * 0.5, retainingWallMat, true, true);
      addBox(0.6, retWallH, sLen, wx, retWallY, sunken.maxZ - sLen * 0.5, retainingWallMat, true, true);
      // Coping stone cap
      addBox(0.75, 0.12, nLen, wx, 0.38, sunken.minZ + nLen * 0.5, concreteMat, false, true);
      addBox(0.75, 0.12, sLen, wx, 0.38, sunken.maxZ - sLen * 0.5, concreteMat, false, true);

      // Walkable concrete steps descending from road level (y = 0) into sunken ground (y = -1.15)
      for (let s = 0; s < stepCount; s++) {
        const t = (s + 0.5) / stepCount;
        const stepTop = THREE.MathUtils.lerp(0, sunken.elevationY, (s + 1) / stepCount);
        const stepH = Math.max(0.14, stepTop - sunken.elevationY + 0.12);
        addBox(
          stairDepth / stepCount + 0.05,
          stepH,
          stairOpeningHalf * 2,
          wx + inwardDir * (t * stairDepth),
          sunken.elevationY + stepH * 0.5,
          groundCZ,
          concreteMat,
          false,
          true,
        );
      }
      physics.addRampSurface(
        Math.min(wx - inwardDir * 0.6, wx + inwardDir * (stairDepth + 0.3)),
        Math.max(wx - inwardDir * 0.6, wx + inwardDir * (stairDepth + 0.3)),
        groundCZ - stairOpeningHalf,
        groundCZ + stairOpeningHalf,
        'x',
        wx,
        wx + inwardDir * stairDepth,
        0,
        sunken.elevationY,
      );
    } else {
      const wz = axis === 'north' ? sunken.minZ : sunken.maxZ;
      const inwardDir = axis === 'north' ? 1 : -1;
      const wLen = groundCX - stairOpeningHalf - sunken.minX;
      const eLen = sunken.maxX - (groundCX + stairOpeningHalf);

      addBox(wLen, retWallH, 0.6, sunken.minX + wLen * 0.5, retWallY, wz, retainingWallMat, true, true);
      addBox(eLen, retWallH, 0.6, sunken.maxX - eLen * 0.5, retWallY, wz, retainingWallMat, true, true);
      addBox(wLen, 0.12, 0.75, sunken.minX + wLen * 0.5, 0.38, wz, concreteMat, false, true);
      addBox(eLen, 0.12, 0.75, sunken.maxX - eLen * 0.5, 0.38, wz, concreteMat, false, true);

      for (let s = 0; s < stepCount; s++) {
        const t = (s + 0.5) / stepCount;
        const stepTop = THREE.MathUtils.lerp(0, sunken.elevationY, (s + 1) / stepCount);
        const stepH = Math.max(0.14, stepTop - sunken.elevationY + 0.12);
        addBox(
          stairOpeningHalf * 2,
          stepH,
          stairDepth / stepCount + 0.05,
          groundCX,
          sunken.elevationY + stepH * 0.5,
          wz + inwardDir * (t * stairDepth),
          concreteMat,
          false,
          true,
        );
      }
      physics.addRampSurface(
        groundCX - stairOpeningHalf,
        groundCX + stairOpeningHalf,
        Math.min(wz - inwardDir * 0.6, wz + inwardDir * (stairDepth + 0.3)),
        Math.max(wz - inwardDir * 0.6, wz + inwardDir * (stairDepth + 0.3)),
        'z',
        wz,
        wz + inwardDir * stairDepth,
        0,
        sunken.elevationY,
      );
    }
  };

  buildRetainingEdge('west');
  buildRetainingEdge('east');
  buildRetainingEdge('north');
  buildRetainingEdge('south');

  physics.addZone({
    id: 'main-sports-ground',
    label: 'Main Sports Ground (-1.15m Lowered Field)',
    minX: sunken.minX,
    maxX: sunken.maxX,
    minZ: sunken.minZ,
    maxZ: sunken.maxZ,
  });

  // White Concrete Viewing Stage & White Steel Pergola on West Bank overlooking Main Ground (Screenshot 133227!)
  const stageX = sunken.minX - 6.2;
  const stageZ = 18;
  addBox(8.6, 0.95, 16.5, stageX, 0.475, stageZ, whitePaintMat, true, true);
  addBox(1.8, 0.5, 6.2, stageX - 4.8, 0.25, stageZ, concreteMat, false, true);
  physics.addFlatSurface(stageX - 4.3, stageX + 4.3, stageZ - 8.2, stageZ + 8.2, 0.95);
  physics.addRampSurface(stageX - 6.0, stageX - 4.3, stageZ - 3.1, stageZ + 3.1, 'x', stageX - 5.8, stageX - 4.3, 0, 0.95);
  // White steel pergola columns & slatted overhead trellis
  [-7.4, -2.5, 2.5, 7.4].forEach((dz) => {
    [-3.4, 3.4].forEach((dx) => {
      addBox(0.24, 3.8, 0.24, stageX + dx, 0.95 + 1.9, stageZ + dz, whitePaintMat, true, false);
    });
  });
  addBox(7.6, 0.22, 16.0, stageX, 4.85, stageZ, whitePaintMat, true, true);
  for (let b = -6; b <= 6; b++) {
    addBox(7.8, 0.14, 0.12, stageX, 5.0, stageZ + b * 1.2, steelMat, false, false);
  }

  // =========================================================================
  // 2. FULL TRUE-SCALE CAMPUS ASPHALT AVENUE NETWORK & CURBS
  // =========================================================================
  const rw = CAMPUS_ROADS.roadWidth; // 9.2m wide avenues!
  const roadY = 0.015;

  const addRoadNS = (x: number, zMin: number, zMax: number, withCurbs = true) => {
    const len = zMax - zMin;
    const cz = (zMin + zMax) * 0.5;
    const geom = new THREE.PlaneGeometry(rw, len);
    disposables.push(geom);
    const mesh = new THREE.Mesh(geom, asphaltNS);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, roadY, cz);
    mesh.receiveShadow = true;
    root.add(mesh);

    if (withCurbs) {
      addBox(0.32, 0.2, len, x - rw * 0.5 - 0.16, 0.1, cz, curbMat, false, true);
      addBox(0.32, 0.2, len, x + rw * 0.5 + 0.16, 0.1, cz, curbMat, false, true);
    }
  };

  const addRoadEW = (z: number, xMin: number, xMax: number, withCurbs = true) => {
    const len = xMax - xMin;
    const cx = (xMin + xMax) * 0.5;
    const geom = new THREE.PlaneGeometry(len, rw);
    disposables.push(geom);
    const mesh = new THREE.Mesh(geom, asphaltEW);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(cx, roadY + 0.004, z);
    mesh.receiveShadow = true;
    root.add(mesh);

    if (withCurbs) {
      addBox(len, 0.2, 0.32, cx, 0.1, z - rw * 0.5 - 0.16, curbMat, false, true);
      addBox(len, 0.2, 0.32, cx, 0.1, z + rw * 0.5 + 0.16, curbMat, false, true);
    }
  };

  // Main Outer Highway (North boundary)
  addRoadEW(CAMPUS_ROADS.highwayZ, -175, 175, false);
  // East Avenue (Main Gate at Z=-196 all the way South to Second Ground at Z=178 = 374m!)
  addRoadNS(CAMPUS_ROADS.eastAvenueX, CAMPUS_ROADS.highwayZ, 178, true);
  // West Avenue (Running directly in front of Block-A and Block-B = 315m!)
  addRoadNS(CAMPUS_ROADS.westAvenueX, -155, 160, true);
  // North Crossroad (Connecting East Avenue -> Basketball -> Main Ground North -> Canteen -> West Avenue)
  addRoadEW(CAMPUS_ROADS.northCrossroadZ, -135, CAMPUS_ROADS.eastAvenueX + rw * 0.5, true);
  // South Crossroad (Connecting East Avenue -> Second Ground -> Main Ground South -> Block-B / South Block)
  addRoadEW(CAMPUS_ROADS.southCrossroadZ, -135, CAMPUS_ROADS.eastAvenueX + rw * 0.5, true);

  // Clean intersection pads (no curb overlap across junctions)
  [
    [CAMPUS_ROADS.eastAvenueX, CAMPUS_ROADS.northCrossroadZ],
    [CAMPUS_ROADS.eastAvenueX, CAMPUS_ROADS.southCrossroadZ],
    [CAMPUS_ROADS.westAvenueX, CAMPUS_ROADS.northCrossroadZ],
    [CAMPUS_ROADS.westAvenueX, CAMPUS_ROADS.southCrossroadZ],
  ].forEach(([ix, iz]) => {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(rw + 1.2, rw + 1.2), plainAsphaltMat);
    disposables.push(pad.geometry);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(ix, roadY + 0.01, iz);
    pad.receiveShadow = true;
    root.add(pad);
  });

  // Paved Portico Forecourts connecting West Avenue (-72) straight into Block-A & Block-B entrances (-84)
  ACADEMIC_BLOCKS.forEach((blk) => {
    const midZ = (blk.zNorth + blk.zSouth) * 0.5;
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(14, 24), plainAsphaltMat);
    disposables.push(apron.geometry);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(-78, roadY + 0.008, midZ);
    apron.receiveShadow = true;
    root.add(apron);
  });

  // Road zone labels
  physics.addZone({
    id: 'east-avenue',
    label: 'East Avenue · Main Gate Road',
    minX: CAMPUS_ROADS.eastAvenueX - 7,
    maxX: CAMPUS_ROADS.eastAvenueX + 7,
    minZ: -195,
    maxZ: 175,
  });
  physics.addZone({
    id: 'west-avenue',
    label: 'West Avenue · Academic Frontage',
    minX: CAMPUS_ROADS.westAvenueX - 7,
    maxX: CAMPUS_ROADS.westAvenueX + 7,
    minZ: -140,
    maxZ: 145,
  });
  physics.addZone({
    id: 'north-crossroad',
    label: 'North Campus Crossroad',
    minX: -125,
    maxX: 115,
    minZ: CAMPUS_ROADS.northCrossroadZ - 7,
    maxZ: CAMPUS_ROADS.northCrossroadZ + 7,
  });
  physics.addZone({
    id: 'south-crossroad',
    label: 'South Campus Crossroad',
    minX: -125,
    maxX: 115,
    minZ: CAMPUS_ROADS.southCrossroadZ - 7,
    maxZ: CAMPUS_ROADS.southCrossroadZ + 7,
  });

  // =========================================================================
  // 3. BUILD BOTH FULL-SCALE WALKABLE 4-FLOOR ACADEMIC BLOCKS (A & B)
  // =========================================================================
  ACADEMIC_BLOCKS.forEach((blockSpec) => {
    const builtBlock = buildAcademicBlock(blockSpec, textures, physics, disposables, maxAniso);
    root.add(builtBlock.group);
    ceilingFans.push(...builtBlock.ceilingFans);
    nightLightMeshes.push(...builtBlock.emissiveFixtures);
    nightPointLights.push(...builtBlock.interiorLights);
  });

  // =========================================================================
  // 4. MONUMENTAL MAIN GATE (NE) + COMPOUND PERIMETER WALL + SECURITY CABIN
  // =========================================================================
  const gateX = CAMPUS_ROADS.eastAvenueX; // 120
  const gateZ = -196;
  // Twin stone & maroon gate pylons
  addBox(1.8, 7.2, 1.8, gateX - 6.8, 3.6, gateZ, creamMat, true, true);
  addBox(1.8, 7.2, 1.8, gateX + 6.8, 3.6, gateZ, creamMat, true, true);
  addBox(2.1, 0.6, 2.1, gateX - 6.8, 7.3, gateZ, maroonMat, true, true);
  addBox(2.1, 0.6, 2.1, gateX + 6.8, 7.3, gateZ, maroonMat, true, true);
  // Overhead CBIT Arch Beam & Illuminated Signboard
  addBox(16.2, 2.2, 1.1, gateX, 6.8, gateZ, maroonMat, true, true);
  const gateSignG = new THREE.PlaneGeometry(14.8, 1.9);
  disposables.push(gateSignG);
  const gateSignMat = new THREE.MeshStandardMaterial({ map: textures.gateSign, roughness: 0.4 });
  disposables.push(gateSignMat);
  const signFront = new THREE.Mesh(gateSignG, gateSignMat);
  signFront.position.set(gateX, 6.8, gateZ - 0.58);
  signFront.rotation.y = Math.PI;
  root.add(signFront);
  const signBack = new THREE.Mesh(gateSignG, gateSignMat);
  signBack.position.set(gateX, 6.8, gateZ + 0.58);
  root.add(signBack);

  // Open wrought-iron gate leaves
  addBox(0.14, 2.9, 4.6, gateX - 5.9, 1.45, gateZ + 2.5, darkMetalMat, true, false);
  addBox(0.14, 2.9, 4.6, gateX + 5.9, 1.45, gateZ + 2.5, darkMetalMat, true, false);

  // Security Guard Cabin beside Main Gate
  addBox(4.4, 3.2, 3.8, gateX - 10.6, 1.6, gateZ + 3.2, creamMat, true, true);
  addBox(5.2, 0.25, 4.6, gateX - 10.6, 3.3, gateZ + 3.2, maroonMat, true, true);
  addBox(2.2, 1.2, 0.1, gateX - 10.6, 1.9, gateZ + 1.28, busGlassMat, false, false);
  physics.addWall(gateX - 13.0, gateX - 8.2, gateZ + 1.0, gateZ + 5.4, 0, 4);

  // North compound perimeter boundary wall along highway
  addBox(265, 2.4, 0.45, -18, 1.2, gateZ, creamMat, true, true);
  addBox(42, 2.4, 0.45, gateX + 29, 1.2, gateZ, creamMat, true, true);
  physics.addWall(-155, gateX - 6.0, gateZ - 0.5, gateZ + 0.5, 0, 3);
  physics.addWall(gateX + 6.0, 165, gateZ - 0.5, gateZ + 0.5, 0, 3);

  physics.addZone({
    id: 'main-gate-zone',
    label: 'CBIT Main Entrance Gate',
    minX: gateX - 16,
    maxX: gateX + 16,
    minZ: gateZ - 10,
    maxZ: gateZ + 18,
  });

  // =========================================================================
  // 5. BASKETBALL COURT & NORTH SPORTS COMPLEX (NE)
  // =========================================================================
  const bbX = 72;
  const bbZ = -152;
  const bbMat = new THREE.MeshStandardMaterial({
    map: textures.basketballCourt,
    roughness: 0.72,
  });
  disposables.push(bbMat);
  const bbPlane = new THREE.Mesh(new THREE.PlaneGeometry(18, 32), bbMat);
  disposables.push(bbPlane.geometry);
  bbPlane.rotation.x = -Math.PI / 2;
  bbPlane.position.set(bbX, 0.03, bbZ);
  bbPlane.receiveShadow = true;
  root.add(bbPlane);

  // Dual Basketball Hoops with Backboards & Orange Rims
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe65319, roughness: 0.35, metalness: 0.6 });
  disposables.push(rimMat);
  [-15.2, 15.2].forEach((dz) => {
    const dir = dz > 0 ? -1 : 1;
    addBox(0.24, 3.8, 0.24, bbX, 1.9, bbZ + dz, darkMetalMat, true, false);
    addBox(0.2, 0.2, 1.6, bbX, 3.6, bbZ + dz + dir * 0.75, darkMetalMat, true, false);
    addBox(1.85, 1.12, 0.09, bbX, 3.45, bbZ + dz + dir * 1.5, whitePaintMat, true, false);
    const rimG = new THREE.TorusGeometry(0.26, 0.03, 8, 20);
    disposables.push(rimG);
    const rim = new THREE.Mesh(rimG, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(bbX, 3.05, bbZ + dz + dir * 1.82);
    root.add(rim);
  });

  // Concrete Spectator Steps along West side of Basketball Court
  for (let s = 0; s < 4; s++) {
    addBox(0.85, 0.42 * (s + 1), 24, bbX - 11.2 - s * 0.85, 0.21 * (s + 1), bbZ, concreteMat, true, true);
  }
  physics.addZone({
    id: 'basketball-court',
    label: 'Basketball Court & North Sports Area',
    minX: bbX - 16,
    maxX: bbX + 14,
    minZ: bbZ - 20,
    maxZ: bbZ + 20,
  });

  // =========================================================================
  // 6. CANTEEN COMPLEX (NW — Dual Building: Kitchen Hall + Mint Dining Pavilion)
  // =========================================================================
  const canX = -102;
  const canZ = -152;
  // Main Red-Roofed Canteen Kitchen Building
  addBox(24, 5.2, 15, canX, 2.6, canZ - 8, creamMat, true, true);
  addBox(25.4, 0.35, 16.4, canX, 5.35, canZ - 8, maroonMat, true, true);
  // Sloped terracotta gable roof
  const roofPitchG = new THREE.ConeGeometry(15.2, 3.4, 4);
  disposables.push(roofPitchG);
  const roofPitch = new THREE.Mesh(roofPitchG, redRoofMat);
  roofPitch.position.set(canX, 7.1, canZ - 8);
  roofPitch.rotation.y = Math.PI / 4;
  roofPitch.scale.set(1.3, 1, 0.82);
  roofPitch.castShadow = true;
  root.add(roofPitch);
  // Serving counter windows
  addBox(12, 1.4, 0.16, canX, 1.9, canZ - 0.42, busGlassMat, false, false);
  physics.addWall(canX - 12.2, canX + 12.2, canZ - 15.8, canZ - 0.2, 0, 6);

  // Adjacent Open-Air Mint-Roofed Dining Pavilion (Walkable underneath!)
  addBox(26, 0.35, 16, canX + 2, 0.175, canZ + 12, concreteMat, false, true);
  physics.addFlatSurface(canX - 11, canX + 15, canZ + 4, canZ + 20, 0.35);
  addBox(27.2, 0.35, 17.2, canX + 2, 4.45, canZ + 12, mintRoofMat, true, true);
  [-10, -2, 6, 14].forEach((dx) => {
    [5, 19].forEach((dz) => {
      addBox(0.32, 4.1, 0.32, canX + dx, 2.4, canZ + dz, steelMat, true, false);
    });
  });
  // Concrete dining tables inside Canteen Pavilion
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const tx = canX - 7 + c * 6;
      const tz = canZ + 8.5 + r * 7;
      addBox(2.4, 0.1, 1.0, tx, 1.12, tz, concreteMat, true, true);
      addBox(2.4, 0.08, 0.42, tx, 0.78, tz - 0.85, concreteMat, false, true);
      addBox(2.4, 0.08, 0.42, tx, 0.78, tz + 0.85, concreteMat, false, true);
    }
  }
  physics.addZone({
    id: 'canteen-zone',
    label: 'Campus Canteen & Dining Pavilion',
    minX: canX - 16,
    maxX: canX + 20,
    minZ: canZ - 18,
    maxZ: canZ + 24,
  });

  // =========================================================================
  // 7. SOUTH BLOCK COMPLEX (SW) & SECOND GROUND CIRCULAR ORNAMENTAL PARK (SE)
  // =========================================================================
  const sbX = -96;
  const sbZ = 152;
  addBox(54, 13.5, 24, sbX, 6.75, sbZ, creamMat, true, true);
  addBox(55.2, 1.2, 25.2, sbX, 13.9, sbZ, maroonMat, true, true);
  for (let f = 0; f < 3; f++) {
    for (let w = -5; w <= 5; w++) {
      addBox(3.1, 1.65, 0.25, sbX + w * 4.4, 2.2 + f * 4.1, sbZ - 12.05, busGlassMat, false, false);
      addBox(3.6, 0.14, 0.65, sbX + w * 4.4, 3.12 + f * 4.1, sbZ - 12.3, concreteMat, true, true);
    }
  }
  physics.addWall(sbX - 27.5, sbX + 27.5, sbZ - 12.5, sbZ + 12.5, 0, 15);
  physics.addZone({
    id: 'south-block-zone',
    label: 'South Academic & Workshop Block',
    minX: sbX - 32,
    maxX: sbX + 32,
    minZ: sbZ - 20,
    maxZ: sbZ + 20,
  });

  // Second Ground Ornamental Park (SE: x ∈ [20, 108], z ∈ [122, 198])
  const pX = 64;
  const pZ = 160;
  addFlatGroundRect(20, 108, 122, 198, 0.02, parkTurfMat);
  // Central Circular Stone Plaza & Radial Walkways (matches topview satellite!)
  const plazaG = new THREE.CylinderGeometry(14, 14.4, 0.14, 36);
  disposables.push(plazaG);
  const plazaMesh = new THREE.Mesh(plazaG, concreteMat);
  plazaMesh.position.set(pX, 0.07, pZ);
  plazaMesh.receiveShadow = true;
  root.add(plazaMesh);
  // Central ornamental fountain planter ring
  const ringG = new THREE.TorusGeometry(4.2, 0.45, 10, 28);
  disposables.push(ringG);
  const ringMesh = new THREE.Mesh(ringG, maroonMat);
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.set(pX, 0.45, pZ);
  ringMesh.castShadow = true;
  root.add(ringMesh);
  // Cross radial stone walkways through Second Ground
  addBox(86, 0.08, 3.6, pX, 0.04, pZ, concreteMat, false, true);
  addBox(3.6, 0.08, 74, pX, 0.04, pZ, concreteMat, false, true);
  physics.addZone({
    id: 'second-ground-park',
    label: 'Second Ground · Ornamental Park',
    minX: 18,
    maxX: 110,
    minZ: 120,
    maxZ: 200,
  });

  // =========================================================================
  // 8. REAL-SCALE CAMPUS BUSES & GREEN PERIMETER ROAD FENCING
  // =========================================================================
  // Parked yellow CBIT college buses along East Avenue parking shoulder (immediate human-scale cue!)
  [-156, -138, -120].forEach((bz) => {
    const bx = CAMPUS_ROADS.eastAvenueX + 10.5;
    addBox(2.6, 2.5, 10.6, bx, 1.85, bz, busYellowMat, true, true);
    addBox(2.66, 0.95, 8.8, bx, 2.25, bz, busGlassMat, false, false);
    addBox(2.4, 0.25, 10.2, bx, 3.2, bz, whitePaintMat, true, true);
    // 4 wheels
    [-1.2, 1.2].forEach((wx) => {
      [-3.4, 3.4].forEach((wz) => {
        const wheelG = new THREE.CylinderGeometry(0.52, 0.52, 0.34, 14);
        disposables.push(wheelG);
        const w = new THREE.Mesh(wheelG, darkMetalMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(bx + wx, 0.52, bz + wz);
        w.castShadow = true;
        root.add(w);
      });
    });
    physics.addWall(bx - 1.5, bx + 1.5, bz - 5.5, bz + 5.5, 0, 3.5);
  });

  // Green chain-link roadside perimeter fence along East Avenue (roadview photo!)
  addBox(0.08, 1.8, 175, CAMPUS_ROADS.eastAvenueX - 6.5, 0.9, -6, greenFenceMat, false, false);
  for (let fz = -92; fz <= 80; fz += 12) {
    addBox(0.1, 1.9, 0.1, CAMPUS_ROADS.eastAvenueX - 6.5, 0.95, fz, darkMetalMat, false, false);
  }

  // =========================================================================
  // 9. AVENUE STREET LAMPS (Glow Warm Amber at Sunset & Evening Campus!)
  // =========================================================================
  const lampPositions: Array<[number, number, number]> = [];
  for (let lz = -180; lz <= 155; lz += 28) {
    lampPositions.push([CAMPUS_ROADS.eastAvenueX - 5.6, lz, 1]);
    if (lz >= -105 && lz <= 105) {
      lampPositions.push([CAMPUS_ROADS.westAvenueX + 5.6, lz, -1]);
    }
  }
  const poleG = new THREE.CylinderGeometry(0.08, 0.13, 6.8, 8);
  const armG = new THREE.BoxGeometry(1.4, 0.08, 0.08);
  const bulbG = new THREE.BoxGeometry(0.65, 0.12, 0.28);
  disposables.push(poleG, armG, bulbG);

  lampPositions.forEach(([lx, lz, dir], idx) => {
    const pole = new THREE.Mesh(poleG, darkMetalMat);
    pole.position.set(lx, 3.4, lz);
    pole.castShadow = true;
    root.add(pole);

    const arm = new THREE.Mesh(armG, darkMetalMat);
    arm.position.set(lx + dir * 0.65, 6.75, lz);
    root.add(arm);

    const bulb = new THREE.Mesh(bulbG, lampGlowMat);
    bulb.position.set(lx + dir * 1.15, 6.66, lz);
    root.add(bulb);

    // Real warm point lights on select avenue lamps (activates during Golden Hour & Evening)
    if (idx % 3 === 0) {
      const pt = new THREE.PointLight(0xffcb80, 0.0, 28, 1.6);
      pt.position.set(lx + dir * 1.15, 6.3, lz);
      root.add(pt);
      nightPointLights.push(pt);
    }
  });

  // =========================================================================
  // 10. PHOTOREALISTIC BRANCHING NEEM & RAIN TREES (ALPHA-CUTOUT LEAF CARDS!)
  // =========================================================================
  // Collect ~155 realistic campus tree positions (zero clipping with roads/buildings)
  const treeSpecs: Array<{ x: number; z: number; scale: number; seed: number }> = [];
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Tree-lined East Avenue (both sides — matches roadview_b24589d2.jpg!)
  for (let tz = -188; tz <= 165; tz += 14.5) {
    if (Math.abs(tz - CAMPUS_ROADS.northCrossroadZ) < 9 || Math.abs(tz - CAMPUS_ROADS.southCrossroadZ) < 9) continue;
    treeSpecs.push({ x: CAMPUS_ROADS.eastAvenueX + 7.2 + rand() * 2.5, z: tz, scale: 0.92 + rand() * 0.45, seed: rand() * 10 });
    if (tz < -100 || tz > 96) {
      treeSpecs.push({ x: CAMPUS_ROADS.eastAvenueX - 7.5 - rand() * 2.0, z: tz + 5, scale: 0.88 + rand() * 0.42, seed: rand() * 10 });
    }
  }
  // Tree-lined West Avenue & Academic frontage shade trees
  for (let tz = -132; tz <= 135; tz += 16) {
    if (Math.abs(tz - CAMPUS_ROADS.northCrossroadZ) < 9 || Math.abs(tz - CAMPUS_ROADS.southCrossroadZ) < 9) continue;
    if (tz > -6 && tz < 32) continue; // Keep viewing stage & Block-A/B front clear
    treeSpecs.push({ x: CAMPUS_ROADS.westAvenueX + 8.0 + rand() * 2.5, z: tz, scale: 0.9 + rand() * 0.4, seed: rand() * 10 });
  }
  // North & South Crossroad avenues
  for (let tx = -56; tx <= 104; tx += 15.5) {
    treeSpecs.push({ x: tx, z: CAMPUS_ROADS.northCrossroadZ - 7.5 - rand() * 2, scale: 0.86 + rand() * 0.4, seed: rand() * 10 });
    treeSpecs.push({ x: tx, z: CAMPUS_ROADS.southCrossroadZ + 7.5 + rand() * 2, scale: 0.86 + rand() * 0.4, seed: rand() * 10 });
  }
  // Second Ground Ornamental Park perimeter & shade grove
  for (let i = 0; i < 22; i++) {
    const angle = (i / 22) * Math.PI * 2;
    const rad = 26 + rand() * 14;
    const tx = pX + Math.cos(angle) * rad;
    const tz = pZ + Math.sin(angle) * rad;
    if (Math.abs(tx - pX) > 4.5 && Math.abs(tz - pZ) > 4.5) {
      treeSpecs.push({ x: tx, z: tz, scale: 0.9 + rand() * 0.48, seed: rand() * 10 });
    }
  }
  // Canteen shade grove & rear Western campus woodland backdrop
  for (let i = 0; i < 24; i++) {
    treeSpecs.push({
      x: -134 - rand() * 22,
      z: -165 + i * 14.5 + (rand() - 0.5) * 4,
      scale: 1.0 + rand() * 0.55,
      seed: rand() * 10,
    });
  }

  // Materials for realistic branching trees
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.bark,
    normalMap: textures.barkNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.94,
  });
  const leafCardMat = new THREE.MeshStandardMaterial({
    map: textures.leafCluster,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.82,
    metalness: 0.0,
  });
  const shadowDecalMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  disposables.push(barkMat, leafCardMat, shadowDecalMat);

  const trunkG = new THREE.CylinderGeometry(0.17, 0.34, 4.4, 8);
  const branchG = new THREE.CylinderGeometry(0.07, 0.16, 2.9, 6);
  const leafPlaneG = new THREE.PlaneGeometry(4.6, 4.6);
  const shadowPlaneG = new THREE.PlaneGeometry(7.2, 7.2);
  disposables.push(trunkG, branchG, leafPlaneG, shadowPlaneG);

  const trunkInst = new THREE.InstancedMesh(trunkG, barkMat, treeSpecs.length);
  const branchInst = new THREE.InstancedMesh(branchG, barkMat, treeSpecs.length * 3);
  const cardsPerTree = 7;
  const leafInst = new THREE.InstancedMesh(leafPlaneG, leafCardMat, treeSpecs.length * cardsPerTree);
  const shadowInst = new THREE.InstancedMesh(shadowPlaneG, shadowDecalMat, treeSpecs.length);

  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;
  branchInst.castShadow = true;
  leafInst.castShadow = true;
  leafInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const leafColor = new THREE.Color();
  let bIdx = 0;
  let lIdx = 0;

  treeSpecs.forEach((t, i) => {
    const s = t.scale;
    const baseY = physics.getBaseGroundHeight(t.x, t.z);

    // Main furrowed trunk with natural slight lean
    dummy.position.set(t.x, baseY + 2.15 * s, t.z);
    dummy.rotation.set((Math.sin(t.seed) * 0.06), t.seed, Math.cos(t.seed) * 0.06);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    // Soft dappled ground contact shadow
    dummy.position.set(t.x, baseY + 0.04, t.z);
    dummy.rotation.set(-Math.PI / 2, t.seed, 0);
    dummy.scale.set(s, s, 1);
    dummy.updateMatrix();
    shadowInst.setMatrixAt(i, dummy.matrix);

    // 3 forked primary limbs radiating upward from trunk crown
    for (let b = 0; b < 3; b++) {
      const a = t.seed + (b / 3) * Math.PI * 2;
      const tilt = 0.56 + (b % 2) * 0.14;
      dummy.position.set(
        t.x + Math.cos(a) * 0.72 * s,
        baseY + 4.45 * s,
        t.z + Math.sin(a) * 0.72 * s,
      );
      dummy.rotation.set(Math.sin(a) * tilt, a, -Math.cos(a) * tilt);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      branchInst.setMatrixAt(bIdx++, dummy.matrix);
    }

    // 7 intersecting tilted compound-leaf canopy cards per tree (creates airy, organic 3D neem canopy!)
    const crownCenterY = baseY + 6.1 * s;
    for (let c = 0; c < cardsPerTree; c++) {
      const ca = t.seed + (c / cardsPerTree) * Math.PI * 2;
      const isCrownCap = c === cardsPerTree - 1;
      const rOff = isCrownCap ? 0.1 : (0.9 + (c % 2) * 0.7) * s;
      const yOff = isCrownCap ? 1.15 * s : ((c % 3) - 1) * 0.65 * s;

      dummy.position.set(
        t.x + Math.cos(ca) * rOff,
        crownCenterY + yOff,
        t.z + Math.sin(ca) * rOff,
      );
      if (isCrownCap) {
        dummy.rotation.set(Math.PI / 2 + 0.18, ca, 0.15);
      } else {
        dummy.rotation.set(0.38 + (c % 2) * 0.35, ca + 0.6, (c % 3 - 1) * 0.25);
      }
      const cardS = s * (0.85 + (c % 3) * 0.14);
      dummy.scale.set(cardS, cardS, cardS);
      dummy.updateMatrix();
      leafInst.setMatrixAt(lIdx, dummy.matrix);

      // Natural warm olive-to-emerald neem foliage tint variation
      const hue = 0.27 + ((t.seed * 0.013 + c * 0.007) % 0.05);
      const sat = 0.36 + (c % 2) * 0.08;
      const lit = 0.44 + (isCrownCap ? 0.09 : (c % 3) * 0.04);
      leafColor.setHSL(hue, sat, lit);
      leafInst.setColorAt(lIdx, leafColor);
      lIdx++;
    }
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  branchInst.instanceMatrix.needsUpdate = true;
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  shadowInst.instanceMatrix.needsUpdate = true;

  root.add(trunkInst, branchInst, leafInst, shadowInst);

  // =========================================================================
  // 11. ATMOSPHERIC PARTICLES (SUNLIGHT MOTES / MONSOON RAIN)
  // =========================================================================
  const particleCount = 1100;
  const positions = new Float32Array(particleCount * 3);
  const basePositions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    const px = (Math.random() - 0.5) * 320;
    const py = 0.8 + Math.random() * 24;
    const pz = (Math.random() - 0.5) * 410;
    positions[i * 3] = px;
    positions[i * 3 + 1] = py;
    positions[i * 3 + 2] = pz;
    basePositions[i * 3] = px;
    basePositions[i * 3 + 1] = py;
    basePositions[i * 3 + 2] = pz;
  }
  const pGeom = new THREE.BufferGeometry();
  pGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xfef9c3,
    size: 0.16,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  disposables.push(pGeom, pMat);
  const particlePoints = new THREE.Points(pGeom, pMat);
  root.add(particlePoints);

  return {
    root,
    physics,
    ceilingFans,
    nightLightMeshes,
    nightPointLights,
    particlePoints,
    particleBasePositions: basePositions,
    disposables,
  };
}
