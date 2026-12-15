import * as THREE from 'three';
import { HorrorPhysics } from './horrorPhysics.js';
import { buildHorrorAcademicBlock } from './academicBlockBuilder.js';

/**
 * Redraws the exact true-scale previous CBIT Campus blueprint (~330m x 450m,
 * 1 unit = 1 meter) in the midnight horror atmosphere:
 * - Sunken Central Main Sports Ground (-1.15m basin: X ∈ [-54, 102], Z ∈ [-96, 92])
 *   with concrete retaining walls, 4 wide concrete access stairways & West viewing pergola stage
 * - Full true-scale road grid (East Avenue X=120, West Avenue X=-72, North Z=-112, South Z=108)
 *   with yellow-black curbs, green roadside fencing, and parked CBIT college buses
 * - Walkable 4-story Block-A (86m) & B-Block (90m) elevated 2.0m with wide concrete steps,
 *   4.2m ceilings, glossy checkerboard corridors, split dog-leg stairs, 72 furnished classrooms,
 *   4 flickering fluorescent tubes, shootable glass windows, and breakable wooden door planks
 * - North Main Gate + Guard Cabin (NE), Basketball Court (NE), NW Canteen Complex,
 *   South Academic Block (SW), Second Ground Circular Park (SE), and 520+ instanced pine trees
 */
export function buildHorrorCampusWorld({ textures, models, maxAniso }) {
  const root = new THREE.Group();
  const physics = new HorrorPhysics();
  const disposables = [];
  const destructibles = [];
  const bounceTargets = [];
  const ceilingFans = [];
  const flickerLights = [];

  // Register sunken Main Sports Ground (-1.15m) elevation zone
  const sunken = {
    minX: -54,
    maxX: 102,
    minZ: -96,
    maxZ: 92,
    elevationY: -1.15,
  };
  physics.addBaseElevationZone(sunken);

  // Shared Midnight PBR Materials
  const outerGroundMat = new THREE.MeshStandardMaterial({
    color: 0x3b4034,
    map: textures.ground,
    normalMap: textures.groundNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.96,
  });
  const mainGroundMat = new THREE.MeshStandardMaterial({
    color: 0x4b5c3e,
    map: textures.ground,
    normalMap: textures.groundNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.94,
  });
  const parkTurfMat = new THREE.MeshStandardMaterial({
    color: 0x425938,
    map: textures.ground,
    normalMap: textures.groundNormal,
    roughness: 0.94,
  });
  const asphaltNS = new THREE.MeshStandardMaterial({
    map: textures.asphalt,
    normalMap: textures.asphaltNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.72,
    metalness: 0.08,
  });
  const asphaltEWTex = textures.asphalt.clone();
  asphaltEWTex.needsUpdate = true;
  asphaltEWTex.rotation = Math.PI / 2;
  asphaltEWTex.center.set(0.5, 0.5);
  asphaltEWTex.repeat.set(1, 24);
  const asphaltEW = new THREE.MeshStandardMaterial({
    map: asphaltEWTex,
    normalMap: textures.asphaltNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.72,
    metalness: 0.08,
  });
  const plainAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0x2c2f34,
    normalMap: textures.asphaltNormal,
    roughness: 0.74,
    metalness: 0.08,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    map: textures.curb,
    roughness: 0.82,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x80827d,
    map: textures.concrete,
    normalMap: textures.concreteNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.9,
  });
  const retainingWallMat = new THREE.MeshStandardMaterial({
    color: 0x626460,
    map: textures.concrete,
    normalMap: textures.concreteNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.93,
  });
  const wallPlasterMat = new THREE.MeshStandardMaterial({
    color: 0xc2bdae,
    map: textures.wall_plaster,
    normalMap: textures.wallPlasterNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.86,
  });
  const maroonMat = new THREE.MeshStandardMaterial({
    color: 0x5d2321,
    map: textures.wall_plaster,
    roughness: 0.82,
  });
  const redRoofMat = new THREE.MeshStandardMaterial({
    color: 0x6f2d24,
    roughness: 0.78,
  });
  const mintRoofMat = new THREE.MeshStandardMaterial({
    color: 0x456b64,
    roughness: 0.7,
    metalness: 0.18,
  });
  const whitePaintMat = new THREE.MeshStandardMaterial({
    color: 0xd0cec8,
    roughness: 0.84,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1d2228,
    roughness: 0.45,
    metalness: 0.76,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xb6bec6,
    roughness: 0.28,
    metalness: 0.85,
  });
  const greenFenceMat = new THREE.MeshStandardMaterial({
    color: 0x264830,
    roughness: 0.62,
    metalness: 0.3,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const busYellowMat = new THREE.MeshStandardMaterial({
    color: 0xa87d16,
    roughness: 0.42,
    metalness: 0.24,
  });
  const darkGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x263c50,
    roughness: 0.12,
    metalness: 0.25,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.56,
  });
  const gateSignMat = new THREE.MeshStandardMaterial({
    map: textures.gateSign,
    roughness: 0.48,
  });
  const bbMat = new THREE.MeshStandardMaterial({
    map: textures.basketballCourt,
    roughness: 0.78,
  });

  disposables.push(
    outerGroundMat,
    mainGroundMat,
    parkTurfMat,
    asphaltNS,
    asphaltEWTex,
    asphaltEW,
    plainAsphaltMat,
    curbMat,
    concreteMat,
    retainingWallMat,
    wallPlasterMat,
    maroonMat,
    redRoofMat,
    mintRoofMat,
    whitePaintMat,
    darkMetalMat,
    steelMat,
    greenFenceMat,
    busYellowMat,
    darkGlassMat,
    gateSignMat,
    bbMat,
  );

  const addBox = (
    w,
    h,
    d,
    x,
    y,
    z,
    mat,
    castShadow = true,
    receiveShadow = true,
    registerBounce = true,
  ) => {
    const geom = new THREE.BoxGeometry(w, h, d);
    disposables.push(geom);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    root.add(mesh);
    if (registerBounce) bounceTargets.push(mesh);
    return mesh;
  };

  const addFlatGroundRect = (minX, maxX, minZ, maxZ, y, mat) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const geom = new THREE.PlaneGeometry(w, d);
    disposables.push(geom);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((minX + maxX) * 0.5, y, (minZ + maxZ) * 0.5);
    mesh.receiveShadow = true;
    root.add(mesh);
    bounceTargets.push(mesh);
    return mesh;
  };

  // =========================================================================
  // 1. TRUE-SCALE CAMPUS BASE GROUND + SUNKEN MAIN SPORTS GROUND (-1.15m)
  // =========================================================================
  const outerSpan = 360;
  const groundY = -0.05;

  // 4 surrounding ground quads leaving the sunken Main Sports Ground basin cleanly open!
  addFlatGroundRect(-outerSpan, outerSpan, -outerSpan, sunken.minZ, groundY, outerGroundMat);
  addFlatGroundRect(-outerSpan, outerSpan, sunken.maxZ, outerSpan, groundY, outerGroundMat);
  addFlatGroundRect(-outerSpan, sunken.minX, sunken.minZ, sunken.maxZ, groundY, outerGroundMat);
  addFlatGroundRect(sunken.maxX, outerSpan, sunken.minZ, sunken.maxZ, groundY, outerGroundMat);

  // Lowered Main Sports Ground Turf Basin (y = -1.15m)
  addFlatGroundRect(sunken.minX, sunken.maxX, sunken.minZ, sunken.maxZ, sunken.elevationY, mainGroundMat);

  const groundCX = (sunken.minX + sunken.maxX) * 0.5; // 24
  const groundCZ = (sunken.minZ + sunken.maxZ) * 0.5; // -2

  // Faded pitch markings, clay cricket pitch strip & goalposts
  addBox(122, 0.025, 0.25, groundCX, sunken.elevationY + 0.015, sunken.minZ + 18, whitePaintMat, false, true, false);
  addBox(122, 0.025, 0.25, groundCX, sunken.elevationY + 0.015, sunken.maxZ - 18, whitePaintMat, false, true, false);
  addBox(0.25, 0.025, 152, groundCX - 61, sunken.elevationY + 0.015, groundCZ, whitePaintMat, false, true, false);
  addBox(0.25, 0.025, 152, groundCX + 61, sunken.elevationY + 0.015, groundCZ, whitePaintMat, false, true, false);
  addBox(122, 0.025, 0.25, groundCX, sunken.elevationY + 0.015, groundCZ, whitePaintMat, false, true, false);
  addBox(3.4, 0.03, 22, groundCX, sunken.elevationY + 0.018, groundCZ, outerGroundMat, false, true, false);

  [sunken.minZ + 18, sunken.maxZ - 18].forEach((gz) => {
    addBox(0.14, 2.5, 0.14, groundCX - 3.8, sunken.elevationY + 1.25, gz, whitePaintMat, true, false, false);
    addBox(0.14, 2.5, 0.14, groundCX + 3.8, sunken.elevationY + 1.25, gz, whitePaintMat, true, false, false);
    addBox(7.74, 0.14, 0.14, groundCX, sunken.elevationY + 2.5, gz, whitePaintMat, true, false, false);
  });

  // Concrete Retaining Walls around Sunken Main Ground + 4 Wide 12m Access Stairways
  const retWallH = Math.abs(sunken.elevationY) + 0.35;
  const retWallY = sunken.elevationY + retWallH * 0.5;
  const stairOpeningHalf = 6.0;

  const buildRetainingEdge = (axis) => {
    const stepCount = 6;
    const stairDepth = 3.2;
    if (axis === 'west' || axis === 'east') {
      const wx = axis === 'west' ? sunken.minX : sunken.maxX;
      const inwardDir = axis === 'west' ? 1 : -1;
      const nLen = groundCZ - stairOpeningHalf - sunken.minZ;
      const sLen = sunken.maxZ - (groundCZ + stairOpeningHalf);

      addBox(0.6, retWallH, nLen, wx, retWallY, sunken.minZ + nLen * 0.5, retainingWallMat, true, true);
      addBox(0.6, retWallH, sLen, wx, retWallY, sunken.maxZ - sLen * 0.5, retainingWallMat, true, true);
      addBox(0.75, 0.12, nLen, wx, 0.38, sunken.minZ + nLen * 0.5, concreteMat, false, true, false);
      addBox(0.75, 0.12, sLen, wx, 0.38, sunken.maxZ - sLen * 0.5, concreteMat, false, true, false);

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
      addBox(wLen, 0.12, 0.75, sunken.minX + wLen * 0.5, 0.38, wz, concreteMat, false, true, false);
      addBox(eLen, 0.12, 0.75, sunken.maxX - eLen * 0.5, 0.38, wz, concreteMat, false, true, false);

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
    label: 'Main Sports Ground (-1.15m Lowered Basin)',
    minX: sunken.minX,
    maxX: sunken.maxX,
    minZ: sunken.minZ,
    maxZ: sunken.maxZ,
  });

  // White Concrete Viewing Stage & Steel Pergola on West Bank overlooking Main Ground
  const stageX = sunken.minX - 6.2; // -60.2
  const stageZ = 18;
  addBox(8.6, 0.95, 16.5, stageX, 0.475, stageZ, whitePaintMat, true, true);
  addBox(1.8, 0.5, 6.2, stageX - 4.8, 0.25, stageZ, concreteMat, false, true);
  physics.addFlatSurface(stageX - 4.3, stageX + 4.3, stageZ - 8.2, stageZ + 8.2, 0.95);
  physics.addRampSurface(stageX - 6.0, stageX - 4.3, stageZ - 3.1, stageZ + 3.1, 'x', stageX - 5.8, stageX - 4.3, 0, 0.95);
  [-7.4, -2.5, 2.5, 7.4].forEach((dz) => {
    [-3.4, 3.4].forEach((dx) => {
      addBox(0.24, 3.8, 0.24, stageX + dx, 0.95 + 1.9, stageZ + dz, whitePaintMat, true, false);
    });
  });
  addBox(7.6, 0.22, 16.0, stageX, 4.85, stageZ, whitePaintMat, true, true);
  for (let b = -6; b <= 6; b++) {
    addBox(7.8, 0.14, 0.12, stageX, 5.0, stageZ + b * 1.2, steelMat, false, false, false);
  }

  // South Stage along South Rim of Main Sports Ground
  const sStageX = groundCX;
  const sStageZ = sunken.maxZ + 6.5;
  addBox(18, 1.0, 8.0, sStageX, 0.5, sStageZ, concreteMat, true, true);
  physics.addFlatSurface(sStageX - 9, sStageX + 9, sStageZ - 4, sStageZ + 4, 1.0);
  physics.addRampSurface(sStageX - 3.2, sStageX + 3.2, sStageZ + 4, sStageZ + 6.4, 'z', sStageZ + 6.2, sStageZ + 4, 0, 1.0);
  [-7.5, 0, 7.5].forEach((dx) => {
    addBox(0.26, 3.6, 0.26, sStageX + dx, 2.8, sStageZ + 3.2, whitePaintMat, true, false);
    addBox(0.26, 3.6, 0.26, sStageX + dx, 2.8, sStageZ - 3.2, whitePaintMat, true, false);
  });
  addBox(17.4, 0.24, 7.2, sStageX, 4.7, sStageZ, whitePaintMat, true, true);

  // =========================================================================
  // 2. TRUE-SCALE CAMPUS ASPHALT AVENUE NETWORK & YELLOW-BLACK CURBS
  // =========================================================================
  const eastAveX = 120;
  const westAveX = -72;
  const northCrossZ = -112;
  const southCrossZ = 108;
  const highwayZ = -210;
  const rw = 9.2;
  const roadY = 0.02;

  const addRoadNS = (x, zMin, zMax, withCurbs = true) => {
    const len = zMax - zMin;
    const cz = (zMin + zMax) * 0.5;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(rw, len), asphaltNS);
    disposables.push(mesh.geometry);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, roadY, cz);
    mesh.receiveShadow = true;
    root.add(mesh);
    bounceTargets.push(mesh);
    if (withCurbs) {
      addBox(0.32, 0.2, len, x - rw * 0.5 - 0.16, 0.1, cz, curbMat, false, true, false);
      addBox(0.32, 0.2, len, x + rw * 0.5 + 0.16, 0.1, cz, curbMat, false, true, false);
    }
  };

  const addRoadEW = (z, xMin, xMax, withCurbs = true) => {
    const len = xMax - xMin;
    const cx = (xMin + xMax) * 0.5;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, rw), asphaltEW);
    disposables.push(mesh.geometry);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(cx, roadY + 0.004, z);
    mesh.receiveShadow = true;
    root.add(mesh);
    bounceTargets.push(mesh);
    if (withCurbs) {
      addBox(len, 0.2, 0.32, cx, 0.1, z - rw * 0.5 - 0.16, curbMat, false, true, false);
      addBox(len, 0.2, 0.32, cx, 0.1, z + rw * 0.5 + 0.16, curbMat, false, true, false);
    }
  };

  addRoadEW(highwayZ, -175, 175, false);
  addRoadNS(eastAveX, highwayZ, 178, true);
  addRoadNS(westAveX, -155, 160, true);
  addRoadEW(northCrossZ, -135, eastAveX + rw * 0.5, true);
  addRoadEW(southCrossZ, -135, eastAveX + rw * 0.5, true);

  [
    [eastAveX, northCrossZ],
    [eastAveX, southCrossZ],
    [westAveX, northCrossZ],
    [westAveX, southCrossZ],
  ].forEach(([ix, iz]) => {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(rw + 1.2, rw + 1.2), plainAsphaltMat);
    disposables.push(pad.geometry);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(ix, roadY + 0.01, iz);
    pad.receiveShadow = true;
    root.add(pad);
  });

  // Paved Portico Forecourts connecting West Avenue (-72) straight into Block-A & B-Block steps
  [-49, 51].forEach((midZ) => {
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(14, 24), plainAsphaltMat);
    disposables.push(apron.geometry);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(-78, roadY + 0.008, midZ);
    apron.receiveShadow = true;
    root.add(apron);
  });

  physics.addZone({ id: 'east-ave', label: 'East Avenue · Main Gate Road', minX: eastAveX - 7, maxX: eastAveX + 7, minZ: -195, maxZ: 175 });
  physics.addZone({ id: 'west-ave', label: 'West Avenue · Academic Frontage', minX: westAveX - 7, maxX: westAveX + 7, minZ: -140, maxZ: 145 });
  physics.addZone({ id: 'north-rd', label: 'North Campus Crossroad', minX: -125, maxX: 115, minZ: northCrossZ - 7, maxZ: northCrossZ + 7 });
  physics.addZone({ id: 'south-rd', label: 'South Campus Crossroad', minX: -125, maxX: 115, minZ: southCrossZ - 7, maxZ: southCrossZ + 7 });

  // =========================================================================
  // 3. WALKABLE 4-STORY BLOCK-A (86m) & B-BLOCK (90m) — EXACT PREVIOUS SCALE
  // =========================================================================
  const blockSpecs = [
    {
      id: 'block-a',
      name: 'Block-A',
      shortCode: 'A',
      xWest: -116,
      xEast: -84,
      zNorth: -92,
      zSouth: -6,
      baseY: 2.0,
      floors: 4,
      floorHeight: 4.2,
      isMaroon: false,
    },
    {
      id: 'b-block',
      name: 'B-Block',
      shortCode: 'B',
      xWest: -116,
      xEast: -84,
      zNorth: 6,
      zSouth: 96,
      baseY: 2.0,
      floors: 4,
      floorHeight: 4.2,
      isMaroon: true,
    },
  ];

  blockSpecs.forEach((spec) => {
    const built = buildHorrorAcademicBlock({
      spec,
      textures,
      physics,
      destructibles,
      bounceTargets,
      disposables,
      maxAniso,
    });
    root.add(built.group);
    ceilingFans.push(...built.ceilingFans);
    flickerLights.push(...built.flickerLights);
  });

  // =========================================================================
  // 4. NORTH MAIN GATE (NE, X=120, Z=-196) + GUARD CABIN + PERIMETER WALL
  // =========================================================================
  const gateX = eastAveX;
  const gateZ = -196;
  addBox(1.8, 7.2, 1.8, gateX - 6.8, 3.6, gateZ, wallPlasterMat, true, true);
  addBox(1.8, 7.2, 1.8, gateX + 6.8, 3.6, gateZ, wallPlasterMat, true, true);
  addBox(2.1, 0.6, 2.1, gateX - 6.8, 7.3, gateZ, maroonMat, true, true);
  addBox(2.1, 0.6, 2.1, gateX + 6.8, 7.3, gateZ, maroonMat, true, true);
  addBox(16.2, 2.2, 1.1, gateX, 6.8, gateZ, maroonMat, true, true);

  const gSignG = new THREE.PlaneGeometry(14.8, 1.9);
  disposables.push(gSignG);
  const gs1 = new THREE.Mesh(gSignG, gateSignMat);
  gs1.position.set(gateX, 6.8, gateZ - 0.58);
  gs1.rotation.y = Math.PI;
  root.add(gs1);
  const gs2 = new THREE.Mesh(gSignG, gateSignMat);
  gs2.position.set(gateX, 6.8, gateZ + 0.58);
  root.add(gs2);

  addBox(0.14, 2.9, 4.6, gateX - 5.9, 1.45, gateZ + 2.5, darkMetalMat, true, false);
  addBox(0.14, 2.9, 4.6, gateX + 5.9, 1.45, gateZ + 2.5, darkMetalMat, true, false);

  // Security Guard Cabin beside Main Gate (lonely dim warm bulb + shootable glass window!)
  const cabX = gateX - 10.6;
  const cabZ = gateZ + 3.2;
  addBox(4.4, 3.2, 3.8, cabX, 1.6, cabZ, wallPlasterMat, true, true);
  addBox(5.2, 0.26, 4.6, cabX, 3.3, cabZ, maroonMat, true, true);
  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 0.06), darkGlassMat);
  disposables.push(cabGlass.geometry);
  cabGlass.position.set(cabX, 1.9, cabZ - 1.92);
  cabGlass.userData.destructible = { type: 'glass', hp: 1, broken: false, size: [2.2, 1.2, 0.06], normalAxis: 'z' };
  root.add(cabGlass);
  destructibles.push(cabGlass);
  physics.addWall(cabX - 2.3, cabX + 2.3, cabZ - 2.0, cabZ + 2.0, 0, 3.6);

  const gateBulb = new THREE.PointLight(0xffb45c, 2.0, 18, 1.8);
  gateBulb.position.set(cabX + 2.6, 3.0, cabZ);
  root.add(gateBulb);

  // North compound boundary wall
  addBox(265, 2.4, 0.45, -18, 1.2, gateZ, wallPlasterMat, true, true);
  addBox(42, 2.4, 0.45, gateX + 29, 1.2, gateZ, wallPlasterMat, true, true);
  physics.addWall(-155, gateX - 6.0, gateZ - 0.5, gateZ + 0.5, 0, 3);
  physics.addWall(gateX + 6.0, 165, gateZ - 0.5, gateZ + 0.5, 0, 3);
  physics.addZone({ id: 'main-gate', label: 'CBIT Main Entrance Gate & Guard Cabin', minX: gateX - 16, maxX: gateX + 16, minZ: gateZ - 10, maxZ: gateZ + 18 });

  // =========================================================================
  // 5. BASKETBALL COURT & NORTH SPORTS COMPLEX (NE, X=72, Z=-152)
  // =========================================================================
  const bbX = 72;
  const bbZ = -152;
  const bbMesh = new THREE.Mesh(new THREE.PlaneGeometry(18, 32), bbMat);
  disposables.push(bbMesh.geometry);
  bbMesh.rotation.x = -Math.PI / 2;
  bbMesh.position.set(bbX, 0.03, bbZ);
  bbMesh.receiveShadow = true;
  root.add(bbMesh);
  bounceTargets.push(bbMesh);

  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc84b18, roughness: 0.4, metalness: 0.65 });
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
  for (let s = 0; s < 4; s++) {
    addBox(0.85, 0.42 * (s + 1), 24, bbX - 11.2 - s * 0.85, 0.21 * (s + 1), bbZ, concreteMat, true, true);
  }
  physics.addZone({ id: 'basketball', label: 'Basketball Court & North Sports Area', minX: bbX - 16, maxX: bbX + 14, minZ: bbZ - 20, maxZ: bbZ + 20 });

  // =========================================================================
  // 6. NW CANTEEN COMPLEX (X=-102, Z=-152 — KITCHEN + OPEN DINING PAVILION)
  // =========================================================================
  const canX = -102;
  const canZ = -152;
  addBox(24, 5.2, 15, canX, 2.6, canZ - 8, wallPlasterMat, true, true);
  addBox(25.4, 0.35, 16.4, canX, 5.35, canZ - 8, maroonMat, true, true);
  const roofConeG = new THREE.ConeGeometry(15.2, 3.4, 4);
  disposables.push(roofConeG);
  const roofCone = new THREE.Mesh(roofConeG, redRoofMat);
  roofCone.position.set(canX, 7.1, canZ - 8);
  roofCone.rotation.y = Math.PI / 4;
  roofCone.scale.set(1.3, 1, 0.82);
  roofCone.castShadow = true;
  root.add(roofCone);
  physics.addWall(canX - 12.2, canX + 12.2, canZ - 15.8, canZ - 0.2, 0, 6);

  addBox(26, 0.35, 16, canX + 2, 0.175, canZ + 12, concreteMat, false, true);
  physics.addFlatSurface(canX - 11, canX + 15, canZ + 4, canZ + 20, 0.35);
  addBox(27.2, 0.35, 17.2, canX + 2, 4.45, canZ + 12, mintRoofMat, true, true);
  [-10, -2, 6, 14].forEach((dx) => {
    [5, 19].forEach((dz) => {
      addBox(0.32, 4.1, 0.32, canX + dx, 2.4, canZ + dz, steelMat, true, false);
    });
  });
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const tx = canX - 7 + c * 6;
      const tz = canZ + 8.5 + r * 7;
      addBox(2.4, 0.1, 1.0, tx, 1.12, tz, concreteMat, true, true);
      addBox(2.4, 0.08, 0.42, tx, 0.78, tz - 0.85, concreteMat, false, true);
      addBox(2.4, 0.08, 0.42, tx, 0.78, tz + 0.85, concreteMat, false, true);
    }
  }
  physics.addZone({ id: 'canteen', label: 'NW Campus Canteen & Dining Pavilion', minX: canX - 16, maxX: canX + 20, minZ: canZ - 18, maxZ: canZ + 24 });

  // =========================================================================
  // 7. SOUTH ACADEMIC WING (SW) & SECOND GROUND CIRCULAR PARK (SE)
  // =========================================================================
  const sbX = -96;
  const sbZ = 152;
  addBox(54, 13.5, 24, sbX, 6.75, sbZ, wallPlasterMat, true, true);
  addBox(55.2, 1.2, 25.2, sbX, 13.9, sbZ, maroonMat, true, true);
  for (let f = 0; f < 3; f++) {
    for (let w = -5; w <= 5; w++) {
      addBox(3.1, 1.65, 0.25, sbX + w * 4.4, 2.2 + f * 4.1, sbZ - 12.05, darkGlassMat, false, false, false);
      addBox(3.6, 0.14, 0.65, sbX + w * 4.4, 3.12 + f * 4.1, sbZ - 12.3, concreteMat, true, true, false);
    }
  }
  physics.addWall(sbX - 27.5, sbX + 27.5, sbZ - 12.5, sbZ + 12.5, 0, 15);
  physics.addZone({ id: 'south-block', label: 'South Academic & Workshop Wing', minX: sbX - 32, maxX: sbX + 32, minZ: sbZ - 20, maxZ: sbZ + 20 });

  // Second Ground Ornamental Circular Park (SE: X ∈ [20, 108], Z ∈ [122, 198])
  const pX = 64;
  const pZ = 160;
  addFlatGroundRect(20, 108, 122, 198, 0.02, parkTurfMat);
  const plazaG = new THREE.CylinderGeometry(14, 14.4, 0.14, 36);
  disposables.push(plazaG);
  const plaza = new THREE.Mesh(plazaG, concreteMat);
  plaza.position.set(pX, 0.07, pZ);
  plaza.receiveShadow = true;
  root.add(plaza);
  bounceTargets.push(plaza);

  const ringG = new THREE.TorusGeometry(4.2, 0.45, 10, 28);
  disposables.push(ringG);
  const ringMesh = new THREE.Mesh(ringG, maroonMat);
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.set(pX, 0.45, pZ);
  ringMesh.castShadow = true;
  root.add(ringMesh);
  addBox(86, 0.08, 3.6, pX, 0.04, pZ, concreteMat, false, true);
  addBox(3.6, 0.08, 74, pX, 0.04, pZ, concreteMat, false, true);
  physics.addZone({ id: 'second-ground', label: 'Second Ground · SE Circular Garden', minX: 18, maxX: 110, minZ: 120, maxZ: 200 });

  // =========================================================================
  // 8. PARKED CBIT COLLEGE BUSES & GREEN ROADSIDE FENCING
  // =========================================================================
  [-156, -138, -120].forEach((bz) => {
    const bx = eastAveX + 10.5;
    addBox(2.6, 2.5, 10.6, bx, 1.85, bz, busYellowMat, true, true);
    addBox(2.66, 0.95, 8.8, bx, 2.25, bz, darkGlassMat, false, false, false);
    addBox(2.4, 0.25, 10.2, bx, 3.2, bz, whitePaintMat, true, true, false);
    [-1.2, 1.2].forEach((wx) => {
      [-3.4, 3.4].forEach((wz) => {
        const wg = new THREE.CylinderGeometry(0.52, 0.52, 0.34, 12);
        disposables.push(wg);
        const w = new THREE.Mesh(wg, darkMetalMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(bx + wx, 0.52, bz + wz);
        root.add(w);
      });
    });
    physics.addWall(bx - 1.5, bx + 1.5, bz - 5.5, bz + 5.5, 0, 3.5);
  });

  addBox(0.08, 1.8, 175, eastAveX - 6.5, 0.9, -6, greenFenceMat, false, false, false);
  for (let fz = -92; fz <= 80; fz += 12) {
    addBox(0.1, 1.9, 0.1, eastAveX - 6.5, 0.95, fz, darkMetalMat, false, false, false);
  }

  // =========================================================================
  // 9. 520+ INSTANCED PINE TREES SURROUNDING FULL TRUE-SCALE PERIMETER
  // =========================================================================
  const treePositions = [];
  let seed = 42069;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // West Dense Midnight Woods directly behind Block-A & B-Block (160 trees: every window looks into dark pines!)
  for (let i = 0; i < 160; i++) {
    const x = -121 - rand() * 58;
    const z = -205 + (i / 160) * 410 + (rand() - 0.5) * 6;
    treePositions.push({ x, z, scale: 0.95 + rand() * 0.78, rot: rand() * Math.PI * 2 });
  }
  // East Dense Midnight Woods beyond East Avenue (140 trees)
  for (let i = 0; i < 140; i++) {
    const x = 134 + rand() * 54;
    const z = -205 + (i / 140) * 410 + (rand() - 0.5) * 6;
    treePositions.push({ x, z, scale: 0.92 + rand() * 0.72, rot: rand() * Math.PI * 2 });
  }
  // North Woods beyond Highway (100 trees)
  for (let i = 0; i < 100; i++) {
    const x = -165 + (i / 100) * 330 + (rand() - 0.5) * 6;
    const z = -222 - rand() * 44;
    treePositions.push({ x, z, scale: 0.95 + rand() * 0.74, rot: rand() * Math.PI * 2 });
  }
  // South Woods beyond South Block & Second Ground (100 trees)
  for (let i = 0; i < 100; i++) {
    const x = -165 + (i / 100) * 330 + (rand() - 0.5) * 6;
    const z = 204 + rand() * 46;
    treePositions.push({ x, z, scale: 0.95 + rand() * 0.74, rot: rand() * Math.PI * 2 });
  }
  // Avenue & Second Ground Circular Park Shade Pines (48 trees -> 548 total!)
  for (let tz = -184; tz <= 165; tz += 22) {
    if (Math.abs(tz - northCrossZ) < 10 || Math.abs(tz - southCrossZ) < 10) continue;
    treePositions.push({ x: eastAveX + 7.6 + rand() * 2.2, z: tz, scale: 0.88 + rand() * 0.4, rot: rand() * Math.PI * 2 });
  }
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const rad = 25 + rand() * 12;
    const tx = pX + Math.cos(ang) * rad;
    const tz = pZ + Math.sin(ang) * rad;
    if (Math.abs(tx - pX) > 4.5 && Math.abs(tz - pZ) > 4.5) {
      treePositions.push({ x: tx, z: tz, scale: 0.88 + rand() * 0.45, rot: rand() * Math.PI * 2 });
    }
  }

  const dummy = new THREE.Object3D();
  const pineTint = new THREE.Color();

  if (models.pineTreeScene) {
    models.pineTreeScene.updateMatrixWorld(true);
    const glbBox = new THREE.Box3().setFromObject(models.pineTreeScene);
    const glbHeight = Math.max(0.1, glbBox.max.y - glbBox.min.y);
    const normScale = 11.2 / glbHeight;
    const baseOffsetY = -glbBox.min.y * normScale;

    models.pineTreeScene.traverse((child) => {
      if (!child.isMesh) return;
      const inst = new THREE.InstancedMesh(child.geometry, child.material, treePositions.length);
      inst.castShadow = false;
      inst.receiveShadow = true;
      for (let i = 0; i < treePositions.length; i++) {
        const t = treePositions[i];
        const gy = physics.getBaseGroundHeight(t.x, t.z);
        dummy.position.set(t.x, gy + baseOffsetY * t.scale, t.z);
        dummy.rotation.set(0, t.rot, 0);
        dummy.scale.setScalar(normScale * t.scale);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      root.add(inst);
    });
  } else {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.96 });
    const needleMat = new THREE.MeshStandardMaterial({ color: 0x1a301e, roughness: 0.9, flatShading: true });
    disposables.push(trunkMat, needleMat);

    const trunkG = new THREE.CylinderGeometry(0.15, 0.36, 4.4, 7);
    trunkG.translate(0, 2.2, 0);
    const tier1G = new THREE.ConeGeometry(2.65, 4.4, 7);
    tier1G.translate(0, 4.3, 0);
    const tier2G = new THREE.ConeGeometry(2.15, 4.0, 7);
    tier2G.translate(0, 6.7, 0);
    const tier3G = new THREE.ConeGeometry(1.6, 3.4, 7);
    tier3G.translate(0, 8.9, 0);
    const tier4G = new THREE.ConeGeometry(0.95, 2.6, 6);
    tier4G.translate(0, 10.8, 0);
    disposables.push(trunkG, tier1G, tier2G, tier3G, tier4G);

    const count = treePositions.length;
    const trunkInst = new THREE.InstancedMesh(trunkG, trunkMat, count);
    const t1Inst = new THREE.InstancedMesh(tier1G, needleMat, count);
    const t2Inst = new THREE.InstancedMesh(tier2G, needleMat, count);
    const t3Inst = new THREE.InstancedMesh(tier3G, needleMat, count);
    const t4Inst = new THREE.InstancedMesh(tier4G, needleMat, count);

    for (let i = 0; i < count; i++) {
      const t = treePositions[i];
      const gy = physics.getBaseGroundHeight(t.x, t.z);
      dummy.position.set(t.x, gy, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.scale, t.scale * (0.94 + (i % 5) * 0.05), t.scale);
      dummy.updateMatrix();

      trunkInst.setMatrixAt(i, dummy.matrix);
      t1Inst.setMatrixAt(i, dummy.matrix);
      t2Inst.setMatrixAt(i, dummy.matrix);
      t3Inst.setMatrixAt(i, dummy.matrix);
      t4Inst.setMatrixAt(i, dummy.matrix);

      const shade = 0.78 + ((i * 19) % 35) * 0.01;
      pineTint.setRGB(shade * 0.85, shade, shade * 0.88);
      t1Inst.setColorAt(i, pineTint);
      t2Inst.setColorAt(i, pineTint);
      t3Inst.setColorAt(i, pineTint);
      t4Inst.setColorAt(i, pineTint);
    }

    [trunkInst, t1Inst, t2Inst, t3Inst, t4Inst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.receiveShadow = true;
      root.add(inst);
    });
  }

  return {
    root,
    physics,
    destructibles,
    bounceTargets,
    ceilingFans,
    flickerLights,
    treeCount: treePositions.length,
    disposables,
  };
}
