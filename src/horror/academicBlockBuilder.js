import * as THREE from 'three';

function floorLabel(f) {
  if (f === 0) return 'Ground Floor';
  if (f === 1) return '1st Floor';
  if (f === 2) return '2nd Floor';
  return `${f}rd Floor`;
}

function makeBlockPlaqueTexture(title, subtitle, maxAniso) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#381315';
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = '#b49456';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 100);
  ctx.fillStyle = '#e5e0d5';
  ctx.textAlign = 'center';
  ctx.font = '700 38px sans-serif';
  ctx.fillText(title, 256, 54);
  ctx.fillStyle = '#cbb079';
  ctx.font = '600 18px monospace';
  ctx.fillText(subtitle, 256, 86);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Builds a complete, walkable 4-story midnight horror academic block
 * (`B-Block` or `Block-A`):
 * - Ground floor elevated 2.0m above terrain with wide concrete entrance steps
 * - 4.2m floor-to-floor ceiling height (4 full floors -> 36 classrooms per block, 72 total)
 * - Glossy dark-grey & black checkerboard granite corridor floor catching flashlight reflections
 * - Split dog-leg staircases connecting Ground -> 1st -> 2nd -> 3rd Floors
 * - 2 flickering fluorescent tube lights per block (4 total across campus)
 * - Shootable/shattering glass windows + shootable wooden door planks across barricaded rooms
 */
export function buildHorrorAcademicBlock({
  spec,
  textures,
  physics,
  destructibles,
  bounceTargets,
  disposables,
  maxAniso,
}) {
  const group = new THREE.Group();
  const ceilingFans = [];
  const flickerLights = [];
  const barricadedDoorways = new Map(); // doorwayId -> remaining plank count

  const {
    id,
    name,
    shortCode,
    xWest,
    xEast,
    zNorth,
    zSouth,
    baseY = 2.0,
    floors = 4,
    floorHeight = 4.2,
    isMaroon = false,
  } = spec;

  const widthX = xEast - xWest; // 30m
  const lengthZ = zSouth - zNorth; // 60m
  const xMid = (xWest + xEast) * 0.5;
  const zMid = (zNorth + zSouth) * 0.5;
  const corHalfW = 2.3; // 4.6m corridor
  const corWest = xMid - corHalfW;
  const corEast = xMid + corHalfW;
  const totalH = floors * floorHeight; // 16.8m

  // PBR Horror Materials
  const extWallMat = new THREE.MeshStandardMaterial({
    color: isMaroon ? 0xcac0ae : 0xd0ccc2,
    map: textures.wall_plaster,
    normalMap: textures.wallPlasterNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.88,
    metalness: 0.03,
  });
  const extAccentMat = new THREE.MeshStandardMaterial({
    color: isMaroon ? 0x5c2421 : 0x99958c,
    map: textures.wall_plaster,
    normalMap: textures.wallPlasterNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.84,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x7a7b78,
    map: textures.concrete,
    normalMap: textures.concreteNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.9,
  });
  const intWallMat = new THREE.MeshStandardMaterial({
    color: 0xbcbab2,
    map: textures.wall_plaster,
    normalMap: textures.wallPlasterNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.86,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x969590,
    roughness: 0.94,
  });
  const skirtingMat = new THREE.MeshStandardMaterial({
    color: 0x16191d,
    roughness: 0.22,
    metalness: 0.14,
  });
  // Glossy dark-grey & black checkerboard granite corridor floor (strong clearcoat flashlight sheen!)
  const corridorFloorMat = new THREE.MeshPhysicalMaterial({
    map: textures.corridor_floor,
    normalMap: textures.corridorNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughnessMap: textures.corridorRoughness,
    roughness: 0.28,
    metalness: 0.08,
    clearcoat: 0.88,
    clearcoatRoughness: 0.11,
    envMapIntensity: 0.95,
  });
  const classroomFloorMat = new THREE.MeshPhysicalMaterial({
    color: 0x565a5e,
    map: textures.concrete,
    normalMap: textures.concreteNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.44,
    clearcoat: 0.38,
    clearcoatRoughness: 0.28,
  });
  const stairTreadMat = new THREE.MeshPhysicalMaterial({
    color: 0x5b6066,
    map: textures.concrete,
    roughness: 0.36,
    clearcoat: 0.46,
    clearcoatRoughness: 0.24,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xbec5cc,
    roughness: 0.26,
    metalness: 0.86,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1c2026,
    roughness: 0.48,
    metalness: 0.72,
  });
  const woodDeskMat = new THREE.MeshStandardMaterial({
    map: textures.wood,
    roughness: 0.56,
  });
  const plankWoodMat = new THREE.MeshStandardMaterial({
    map: textures.wood,
    color: 0xb68b5a,
    roughness: 0.82,
  });
  const chalkboardMat = new THREE.MeshStandardMaterial({
    map: textures.chalkboard,
    roughness: 0.8,
  });
  const deadTubeMat = new THREE.MeshStandardMaterial({
    color: 0x626b73,
    roughness: 0.4,
  });
  const shootableGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x4b708f,
    roughness: 0.1,
    metalness: 0.12,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
  });
  const plaqueTex = makeBlockPlaqueTexture(
    name.toUpperCase(),
    isMaroon ? 'FOUR FLOORS · CLASSROOMS & LABS' : 'ACADEMIC BLOCK · ADMIN & CLASSROOMS',
    maxAniso,
  );
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: plaqueTex,
    roughness: 0.45,
  });

  disposables.push(
    extWallMat,
    extAccentMat,
    concreteMat,
    intWallMat,
    ceilingMat,
    skirtingMat,
    corridorFloorMat,
    classroomFloorMat,
    stairTreadMat,
    steelMat,
    darkMetalMat,
    woodDeskMat,
    plankWoodMat,
    chalkboardMat,
    deadTubeMat,
    shootableGlassMat,
    plaqueTex,
    plaqueMat,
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
    group.add(mesh);
    if (registerBounce) bounceTargets.push(mesh);
    return mesh;
  };

  const addShootableGlass = (w, h, d, x, y, z, normalAxis) => {
    const geom = new THREE.BoxGeometry(w, h, d);
    disposables.push(geom);
    const mesh = new THREE.Mesh(geom, shootableGlassMat);
    mesh.position.set(x, y, z);
    mesh.userData.destructible = {
      type: 'glass',
      hp: 1,
      broken: false,
      size: [w, h, d],
      normalAxis,
    };
    group.add(mesh);
    destructibles.push(mesh);
    return mesh;
  };

  const addShootablePlank = (w, h, d, x, y, z, rotX, doorwayId) => {
    const geom = new THREE.BoxGeometry(w, h, d);
    disposables.push(geom);
    const mesh = new THREE.Mesh(geom, plankWoodMat);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rotX;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.destructible = {
      type: 'plank',
      hp: 2,
      broken: false,
      doorwayId,
      barricadeMap: barricadedDoorways,
      size: [w, h, d],
    };
    group.add(mesh);
    destructibles.push(mesh);
    bounceTargets.push(mesh);
    return mesh;
  };

  // =========================================================================
  // 1. ELEVATED 2.0m CONCRETE PLINTH + WIDE CONCRETE ENTRANCE STEPS
  // =========================================================================
  addBox(widthX + 0.6, baseY, lengthZ + 0.6, xMid, baseY * 0.5, zMid, concreteMat, false, true);

  // Monumental East entrance portico landing at y = 2.0m
  const porticoW = 4.6;
  const porticoSpanZ = 10.6;
  addBox(porticoW, baseY, porticoSpanZ, xEast + porticoW * 0.5, baseY * 0.5, zMid, concreteMat, true, true);
  physics.addFlatSurface(xEast, xEast + porticoW, zMid - porticoSpanZ * 0.5, zMid + porticoSpanZ * 0.5, baseY);

  // 12 wide concrete entrance steps rising smoothly from y = 0 to y = 2.0m!
  const stepCount = 12;
  const totalStepRun = 5.4;
  const stepRun = totalStepRun / stepCount;
  const stepsStartX = xEast + porticoW + totalStepRun; // terrain level (y = 0)
  const stepsEndX = xEast + porticoW; // portico top (y = 2.0)

  for (let s = 0; s < stepCount; s++) {
    const stepTop = ((s + 1) / stepCount) * baseY;
    const sx = stepsStartX - (s + 0.5) * stepRun;
    addBox(stepRun + 0.04, stepTop, porticoSpanZ - 1.0, sx, stepTop * 0.5, zMid, concreteMat, false, true);
  }
  // Cheek walls flanking the wide concrete entrance stairs
  [-porticoSpanZ * 0.5 + 0.28, porticoSpanZ * 0.5 - 0.28].forEach((dz) => {
    addBox(totalStepRun + 0.3, 1.35, 0.55, (stepsStartX + stepsEndX) * 0.5, 0.675, zMid + dz, concreteMat, true, true);
    physics.addWall(stepsEndX, stepsStartX, zMid + dz - 0.35, zMid + dz + 0.35, 0, 2.5);
  });
  physics.addRampSurface(
    stepsEndX - 0.2,
    stepsStartX + 0.3,
    zMid - porticoSpanZ * 0.5 + 0.55,
    zMid + porticoSpanZ * 0.5 - 0.55,
    'x',
    stepsStartX,
    stepsEndX,
    0,
    baseY,
  );

  // Portico columns, concrete canopy, and illuminated block plaque
  const canopyY = baseY + floorHeight + 0.2;
  addBox(porticoW + 0.6, 0.52, porticoSpanZ + 0.8, xEast + porticoW * 0.5 + 0.1, canopyY, zMid, extAccentMat, true, true);
  [-porticoSpanZ * 0.42, -porticoSpanZ * 0.16, porticoSpanZ * 0.16, porticoSpanZ * 0.42].forEach((dz) => {
    addBox(0.54, floorHeight + 0.2, 0.54, xEast + porticoW - 0.35, baseY + floorHeight * 0.5, zMid + dz, extWallMat, true, true);
    physics.addWall(
      xEast + porticoW - 0.68,
      xEast + porticoW - 0.02,
      zMid + dz - 0.32,
      zMid + dz + 0.32,
      baseY,
      baseY + floorHeight,
    );
  });
  const plaqueG = new THREE.PlaneGeometry(5.2, 1.15);
  disposables.push(plaqueG);
  const plaqueMesh = new THREE.Mesh(plaqueG, plaqueMat);
  plaqueMesh.position.set(xEast + porticoW + 0.45, canopyY + 0.85, zMid);
  plaqueMesh.rotation.y = Math.PI / 2;
  group.add(plaqueMesh);

  // Corner architectural towers & rooftop parapet
  const roofY = baseY + totalH;
  addBox(widthX + 0.6, 0.36, lengthZ + 0.6, xMid, roofY + 0.18, zMid, concreteMat, true, true, false);
  addBox(0.45, 1.2, lengthZ + 0.4, xEast - 0.1, roofY + 0.8, zMid, extWallMat, false, true, false);
  addBox(0.45, 1.2, lengthZ + 0.4, xWest + 0.1, roofY + 0.8, zMid, extWallMat, false, true, false);
  addBox(widthX + 0.4, 1.2, 0.45, xMid, roofY + 0.8, zNorth + 0.1, extWallMat, false, true, false);
  addBox(widthX + 0.4, 1.2, 0.45, xMid, roofY + 0.8, zSouth - 0.1, extWallMat, false, true, false);
  [
    [xEast - 0.1, zNorth + 2.0],
    [xEast - 0.1, zSouth - 2.0],
    [xWest + 0.1, zNorth + 2.0],
    [xWest + 0.1, zSouth - 2.0],
  ].forEach(([cx, cz]) => {
    addBox(1.8, totalH + 1.5, 4.0, cx, baseY + (totalH + 1.5) * 0.5, cz, extAccentMat, true, true, false);
  });

  // =========================================================================
  // 2. INSTANCED CLASSROOM BENCHES & ARCHITECTURAL DETAILS (36 Rooms / Block)
  // =========================================================================
  const bayCount = 5;
  const bayLen = lengthZ / bayCount; // 12m per classroom bay
  const stairBayIdx = 2;
  const stairZMin = zNorth + stairBayIdx * bayLen;
  const stairZMax = stairZMin + bayLen;
  const stairMidZ = (stairZMin + stairZMax) * 0.5;

  const benchTopMats = [];
  const benchSeatMats = [];
  const benchLegMats = [];
  const chajjaMats = [];
  const dummy = new THREE.Object3D();

  const pushMat = (arr, x, y, z, sx = 1, sy = 1, sz = 1) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    arr.push(dummy.matrix.clone());
  };

  const addBench = (cx, floorY, cz) => {
    pushMat(benchTopMats, cx, floorY + 0.76, cz - 0.16);
    pushMat(benchSeatMats, cx, floorY + 0.45, cz + 0.28);
    [-0.58, 0.58].forEach((lx) => {
      pushMat(benchLegMats, cx + lx, floorY + 0.38, cz - 0.3, 0.032, 0.76, 0.032);
      pushMat(benchLegMats, cx + lx, floorY + 0.38, cz + 0.02, 0.032, 0.76, 0.032);
      pushMat(benchLegMats, cx + lx, floorY + 0.22, cz + 0.38, 0.032, 0.45, 0.032);
      pushMat(benchLegMats, cx + lx, floorY + 0.03, cz + 0.04, 0.032, 0.032, 0.72);
    });
  };

  const fanRodG = new THREE.CylinderGeometry(0.022, 0.022, 0.56, 6);
  const fanHubG = new THREE.CylinderGeometry(0.11, 0.12, 0.08, 10);
  const fanBladeG = new THREE.BoxGeometry(0.62, 0.015, 0.11);
  disposables.push(fanRodG, fanHubG, fanBladeG);

  const addCeilingFan = (x, ceilingY, z) => {
    const fanGroup = new THREE.Group();
    fanGroup.position.set(x, ceilingY, z);
    const rod = new THREE.Mesh(fanRodG, darkMetalMat);
    rod.position.y = -0.28;
    fanGroup.add(rod);

    const rotor = new THREE.Group();
    rotor.position.y = -0.56;
    rotor.add(new THREE.Mesh(fanHubG, steelMat));
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2;
      const blade = new THREE.Mesh(fanBladeG, steelMat);
      blade.position.set(Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35);
      blade.rotation.y = -a;
      rotor.add(blade);
    }
    fanGroup.add(rotor);
    fanGroup.userData.rotor = rotor;
    fanGroup.userData.speed = 0.7 + Math.random() * 1.4; // Slow eerie creaking rotation
    group.add(fanGroup);
    ceilingFans.push(fanGroup);
  };

  // =========================================================================
  // 3. BUILD ALL 4 WALKABLE FLOORS (4.2m CEILINGS, CHECKERBOARD CORRIDORS)
  // =========================================================================
  const wallT = 0.24;
  const doorW = 1.5;
  const doorH = 2.38;

  for (let f = 0; f < floors; f++) {
    const floorY = baseY + f * floorHeight;
    const ceilY = floorY + floorHeight - 0.22;
    const fLabel = floorLabel(f);

    // Glossy checkerboard corridor floor slab
    addBox(corHalfW * 2, 0.24, lengthZ, xMid, floorY - 0.12, zMid, corridorFloorMat, false, true);
    // East classroom wing slab
    addBox(xEast - corEast, 0.24, lengthZ, (corEast + xEast) * 0.5, floorY - 0.12, zMid, classroomFloorMat, false, true);
    // West classroom wing slabs (open stairwell bay on floors >= 1)
    const westW = corWest - xWest;
    const westCX = (xWest + corWest) * 0.5;
    if (f === 0) {
      addBox(westW, 0.24, lengthZ, westCX, floorY - 0.12, zMid, classroomFloorMat, false, true);
    } else {
      const nLen = stairZMin - zNorth;
      const sLen = zSouth - stairZMax;
      addBox(westW, 0.24, nLen, westCX, floorY - 0.12, zNorth + nLen * 0.5, classroomFloorMat, false, true);
      addBox(westW, 0.24, sLen, westCX, floorY - 0.12, stairZMax + sLen * 0.5, classroomFloorMat, false, true);
    }

    // Ceiling slabs
    addBox(corHalfW * 2, 0.22, lengthZ, xMid, ceilY + 0.11, zMid, ceilingMat, false, false, false);
    addBox(xEast - corEast, 0.22, lengthZ, (corEast + xEast) * 0.5, ceilY + 0.11, zMid, ceilingMat, false, false, false);
    if (f === floors - 1) {
      addBox(westW, 0.22, lengthZ, westCX, ceilY + 0.11, zMid, ceilingMat, false, false, false);
    } else {
      const nLen = stairZMin - zNorth;
      const sLen = zSouth - stairZMax;
      addBox(westW, 0.22, nLen, westCX, ceilY + 0.11, zNorth + nLen * 0.5, ceilingMat, false, false, false);
      addBox(westW, 0.22, sLen, westCX, ceilY + 0.11, stairZMax + sLen * 0.5, ceilingMat, false, false, false);
    }

    // Walkable physics floor surfaces
    physics.addFlatSurface(corWest, corEast, zNorth + 0.25, zSouth - 0.25, floorY);
    physics.addFlatSurface(corEast, xEast - 0.25, zNorth + 0.25, zSouth - 0.25, floorY);
    if (f === 0) {
      physics.addFlatSurface(xWest + 0.25, corWest, zNorth + 0.25, zSouth - 0.25, floorY);
    } else {
      physics.addFlatSurface(xWest + 0.25, corWest, zNorth + 0.25, stairZMin - 0.1, floorY);
      physics.addFlatSurface(xWest + 0.25, corWest, stairZMax + 0.1, zSouth - 0.25, floorY);
    }

    physics.addZone({
      id: `${id}-f${f}-corridor`,
      label: `${name} · ${fLabel} · Corridor`,
      minX: corWest - 0.3,
      maxX: corEast + 0.3,
      minZ: zNorth,
      maxZ: zSouth,
      minY: floorY - 0.5,
      maxY: floorY + floorHeight - 0.8,
    });

    // Corridor dark skirting
    addBox(0.06, 0.18, lengthZ, corWest + 0.14, floorY + 0.09, zMid, skirtingMat, false, true, false);
    addBox(0.06, 0.18, lengthZ, corEast - 0.14, floorY + 0.09, zMid, skirtingMat, false, true, false);

    // North & South End Walls with Shootable End-of-Corridor Glass Windows!
    [zNorth, zSouth].forEach((endZ) => {
      addBox(xEast - corEast, floorHeight, wallT, (corEast + xEast) * 0.5, floorY + floorHeight * 0.5, endZ, extWallMat, true, true);
      addBox(westW, floorHeight, wallT, westCX, floorY + floorHeight * 0.5, endZ, extWallMat, true, true);
      addBox(corHalfW * 2, 1.05, wallT, xMid, floorY + 0.525, endZ, extWallMat, false, true);
      addBox(corHalfW * 2, floorHeight - 3.15, wallT, xMid, floorY + 3.15 + (floorHeight - 3.15) * 0.5, endZ, extWallMat, false, true);
      // Shootable corridor end window looking into the midnight pines!
      addShootableGlass(corHalfW * 2 - 0.45, 2.1, 0.06, xMid, floorY + 2.1, endZ, 'z');
      physics.addWall(xWest, xEast, endZ - 0.2, endZ + 0.2, floorY, floorY + floorHeight);
    });

    // Ceiling fluorescent fixtures: 2 flickering real PointLights per block (4 total across B-Block & Block-A!)
    const isFlickerFloor = f === 0 || f === 2;
    const tubeZs = [zNorth + 14, zMid, zSouth - 14];
    tubeZs.forEach((tz, tIdx) => {
      const isFlickerTube = isFlickerFloor && ((f === 0 && tIdx === 1) || (f === 2 && tIdx === 0));
      if (isFlickerTube) {
        const emMat = new THREE.MeshStandardMaterial({
          color: 0xdff2ff,
          emissive: 0xcbe8ff,
          emissiveIntensity: 2.2,
          roughness: 0.2,
        });
        disposables.push(emMat);
        const tube = addBox(1.4, 0.06, 0.1, xMid, ceilY - 0.03, tz, emMat, false, false, false);
        const pt = new THREE.PointLight(0xcbe8ff, 3.8, 22, 1.65);
        pt.position.set(xMid, ceilY - 0.35, tz);
        group.add(pt);
        flickerLights.push({
          light: pt,
          material: emMat,
          worldPos: new THREE.Vector3(xMid, ceilY - 0.35, tz),
          baseIntensity: 3.8,
          phase: Math.random() * 100,
          nextGlitch: 0.5 + Math.random() * 2.5,
          glitchTimer: 0,
          currentFactor: 1,
          mesh: tube,
        });
      } else {
        // Dead / unpowered fluorescent casing
        addBox(1.4, 0.06, 0.1, xMid, ceilY - 0.03, tz, deadTubeMat, false, false, false);
      }
    });

    // =========================================================================
    // 4. CLASSROOM BAYS (5 EAST + 4 WEST + CENTRAL WEST SPLIT DOG-LEG STAIRS)
    // =========================================================================
    for (let b = 0; b < bayCount; b++) {
      const bz0 = zNorth + b * bayLen;
      const bz1 = bz0 + bayLen;
      const bMidZ = (bz0 + bz1) * 0.5;

      if (b > 0) {
        addBox(xEast - corEast, floorHeight, wallT, (corEast + xEast) * 0.5, floorY + floorHeight * 0.5, bz0, intWallMat, false, true);
        physics.addWall(corEast, xEast, bz0 - 0.15, bz0 + 0.15, floorY, floorY + floorHeight);
        addBox(westW, floorHeight, wallT, westCX, floorY + floorHeight * 0.5, bz0, intWallMat, false, true);
        physics.addWall(xWest, corWest, bz0 - 0.15, bz0 + 0.15, floorY, floorY + floorHeight);
      }

      // --- EAST BAY ---
      const isMainEntryLobby = f === 0 && b === stairBayIdx;
      if (isMainEntryLobby) {
        const lobbyHalfW = 3.0;
        const nStub = bMidZ - lobbyHalfW - bz0;
        const sStub = bz1 - (bMidZ + lobbyHalfW);
        addBox(0.3, floorHeight, nStub, xEast - 0.15, floorY + floorHeight * 0.5, bz0 + nStub * 0.5, extWallMat, true, true);
        addBox(0.3, floorHeight, sStub, xEast - 0.15, floorY + floorHeight * 0.5, bz1 - sStub * 0.5, extWallMat, true, true);
        addBox(0.3, floorHeight - 3.0, lobbyHalfW * 2, xEast - 0.15, floorY + 3.0 + (floorHeight - 3.0) * 0.5, bMidZ, extWallMat, true, true);
        physics.addWall(xEast - 0.35, xEast + 0.1, bz0, bMidZ - lobbyHalfW, floorY, floorY + floorHeight);
        physics.addWall(xEast - 0.35, xEast + 0.1, bMidZ + lobbyHalfW, bz1, floorY, floorY + floorHeight);

        addBox(wallT, floorHeight, nStub, corEast, floorY + floorHeight * 0.5, bz0 + nStub * 0.5, intWallMat, false, true);
        addBox(wallT, floorHeight, sStub, corEast, floorY + floorHeight * 0.5, bz1 - sStub * 0.5, intWallMat, false, true);
        addBox(wallT, floorHeight - 3.0, lobbyHalfW * 2, corEast, floorY + 3.0 + (floorHeight - 3.0) * 0.5, bMidZ, intWallMat, false, true);
        physics.addWall(corEast - 0.15, corEast + 0.15, bz0, bMidZ - lobbyHalfW, floorY, floorY + floorHeight);
        physics.addWall(corEast - 0.15, corEast + 0.15, bMidZ + lobbyHalfW, bz1, floorY, floorY + floorHeight);

        addBox(xEast - corEast, 0.04, lobbyHalfW * 2.1, (corEast + xEast) * 0.5, floorY + 0.01, bMidZ, corridorFloorMat, false, true);
        physics.addZone({
          id: `${id}-lobby`,
          label: `${name} · Main Entrance Lobby`,
          minX: corEast,
          maxX: xEast + porticoW,
          minZ: bz0,
          maxZ: bz1,
          minY: floorY - 0.5,
          maxY: floorY + floorHeight - 0.6,
        });
      } else {
        const roomNum = `${shortCode}-${f === 0 ? 'G' : f}0${b + 1}`;
        // Barricade 2 eerie classrooms per floor with shootable wooden planks!
        const isBarricaded = (b === 1 && f % 2 === 0) || (b === 3 && f % 2 === 1);
        buildClassroom({
          side: 'east',
          floorIndex: f,
          floorY,
          ceilY,
          bz0,
          bz1,
          roomNum,
          corWallX: corEast,
          extWallX: xEast,
          barricaded: isBarricaded,
        });
      }

      // --- WEST BAY ---
      if (b === stairBayIdx) {
        // Huge shootable stairwell window on West wall overlooking dark pine forest!
        addBox(0.3, 1.0, bayLen, xWest + 0.15, floorY + 0.5, bMidZ, extWallMat, true, true);
        addBox(0.3, 0.65, bayLen, xWest + 0.15, floorY + floorHeight - 0.325, bMidZ, extWallMat, true, true);
        addBox(0.3, floorHeight, 1.1, xWest + 0.15, floorY + floorHeight * 0.5, bz0 + 0.55, extWallMat, true, true);
        addBox(0.3, floorHeight, 1.1, xWest + 0.15, floorY + floorHeight * 0.5, bz1 - 0.55, extWallMat, true, true);
        addShootableGlass(0.06, floorHeight - 1.65, bayLen - 2.2, xWest + 0.16, floorY + 1.0 + (floorHeight - 1.65) * 0.5, bMidZ, 'x');
        physics.addWall(xWest - 0.15, xWest + 0.35, bz0, bz1, floorY, floorY + floorHeight);

        // Open stairwell arch on corridor West wall
        addBox(wallT, floorHeight - 3.0, bayLen, corWest, floorY + 3.0 + (floorHeight - 3.0) * 0.5, bMidZ, intWallMat, false, true);
      } else {
        const roomIdx = b < stairBayIdx ? b + 6 : b + 5;
        const roomNum = `${shortCode}-${f === 0 ? 'G' : f}0${roomIdx}`;
        const isBarricaded = b === 0 && f === 0;
        buildClassroom({
          side: 'west',
          floorIndex: f,
          floorY,
          ceilY,
          bz0,
          bz1,
          roomNum,
          corWallX: corWest,
          extWallX: xWest,
          barricaded: isBarricaded,
        });
      }
    }

    // =========================================================================
    // 5. SPLIT DOG-LEG STAIRCASE CONNECTING FLOOR f -> f + 1
    // =========================================================================
    if (f < floors - 1) {
      const nextY = floorY + floorHeight;
      const midY = floorY + floorHeight * 0.5;
      const landXMin = xWest + 0.35;
      const landXMax = xWest + 4.0;
      const fXStart = corWest - 0.15;
      const fXEnd = landXMax;
      const runX = fXStart - fXEnd; // ~8.5m
      const halfBayW = bayLen * 0.5 - 0.36;
      const stepsPerFlight = 12;

      // Mid-landing slab
      addBox(landXMax - landXMin, 0.26, bayLen - 0.3, (landXMin + landXMax) * 0.5, midY - 0.13, stairMidZ, stairTreadMat, true, true);
      physics.addFlatSurface(landXMin, landXMax + 0.2, stairZMin + 0.15, stairZMax - 0.15, midY);

      // Central spine wall separating lower & upper dog-leg flights
      addBox(runX, 1.1, 0.24, (fXStart + fXEnd) * 0.5, midY, stairMidZ, intWallMat, false, true);
      physics.addWall(fXEnd, fXStart, stairMidZ - 0.2, stairMidZ + 0.2, floorY, nextY);

      const dx = runX / stepsPerFlight;
      const dy = (midY - floorY) / stepsPerFlight;

      // Lower flight (South side: climbs West from floorY -> midY)
      const lowerZ = stairMidZ + 0.16 + halfBayW * 0.5;
      for (let s = 0; s < stepsPerFlight; s++) {
        const sx = fXStart - (s + 0.5) * dx;
        const sy = floorY + (s + 1) * dy;
        addBox(dx + 0.04, dy + 0.18, halfBayW, sx, sy - (dy + 0.18) * 0.5, lowerZ, stairTreadMat, false, true);
      }
      physics.addRampSurface(
        fXEnd - 0.15,
        fXStart + 0.25,
        stairMidZ + 0.14,
        stairZMax - 0.14,
        'x',
        fXStart,
        fXEnd,
        floorY,
        midY,
      );

      // Upper flight (North side: climbs East from midY -> nextY)
      const upperZ = stairZMin + 0.16 + halfBayW * 0.5;
      for (let s = 0; s < stepsPerFlight; s++) {
        const sx = fXEnd + (s + 0.5) * dx;
        const sy = midY + (s + 1) * dy;
        addBox(dx + 0.04, dy + 0.18, halfBayW, sx, sy - (dy + 0.18) * 0.5, upperZ, stairTreadMat, false, true);
      }
      physics.addRampSurface(
        fXEnd - 0.15,
        fXStart + 0.25,
        stairZMin + 0.14,
        stairMidZ - 0.14,
        'x',
        fXEnd,
        fXStart,
        midY,
        nextY,
      );

      // Tubular Stainless Handrails
      const railLen = Math.hypot(runX, midY - floorY);
      const railAng = Math.atan2(midY - floorY, runX);
      const railG = new THREE.CylinderGeometry(0.032, 0.032, railLen, 8);
      disposables.push(railG);
      const r1 = new THREE.Mesh(railG, steelMat);
      r1.position.set((fXStart + fXEnd) * 0.5, (floorY + midY) * 0.5 + 0.96, stairMidZ + 0.24);
      r1.rotation.z = Math.PI / 2 - railAng;
      group.add(r1);

      const r2 = new THREE.Mesh(railG, steelMat);
      r2.position.set((fXStart + fXEnd) * 0.5, (midY + nextY) * 0.5 + 0.96, stairMidZ - 0.24);
      r2.rotation.z = Math.PI / 2 + railAng;
      group.add(r2);

      physics.addZone({
        id: `${id}-stair-${f}`,
        label: `${name} · Stairwell (${fLabel} → ${floorLabel(f + 1)})`,
        minX: xWest,
        maxX: corWest,
        minZ: stairZMin,
        maxZ: stairZMax,
        minY: floorY - 0.4,
        maxY: nextY - 0.3,
      });
    }
  }

  function buildClassroom({
    side,
    floorIndex,
    floorY,
    ceilY,
    bz0,
    bz1,
    roomNum,
    corWallX,
    extWallX,
    barricaded,
  }) {
    const isEast = side === 'east';
    const roomMinX = isEast ? corWallX + 0.2 : extWallX + 0.32;
    const roomMaxX = isEast ? extWallX - 0.32 : corWallX - 0.2;
    const roomCX = (roomMinX + roomMaxX) * 0.5;
    const roomCZ = (bz0 + bz1) * 0.5;
    const extDir = isEast ? 1 : -1;
    const bayL = bz1 - bz0;

    // 1. Corridor wall + doorway
    const doorZ = bz0 + 2.6;
    const seg1 = doorZ - doorW * 0.5 - bz0;
    const seg2 = bz1 - (doorZ + doorW * 0.5);
    addBox(wallT, floorHeight, seg1, corWallX, floorY + floorHeight * 0.5, bz0 + seg1 * 0.5, intWallMat, false, true);
    addBox(wallT, floorHeight, seg2, corWallX, floorY + floorHeight * 0.5, bz1 - seg2 * 0.5, intWallMat, false, true);
    addBox(wallT, floorHeight - doorH, doorW, corWallX, floorY + doorH + (floorHeight - doorH) * 0.5, doorZ, intWallMat, false, true);
    // Open wooden door leaf ajar inside classroom
    const doorPivotX = isEast ? corWallX + 0.56 : corWallX - 0.56;
    addBox(1.06, doorH - 0.05, 0.06, doorPivotX, floorY + (doorH - 0.05) * 0.5, doorZ - doorW * 0.46, woodDeskMat, false, true);

    physics.addWall(corWallX - 0.16, corWallX + 0.16, bz0, doorZ - doorW * 0.5, floorY, floorY + floorHeight);
    physics.addWall(corWallX - 0.16, corWallX + 0.16, doorZ + doorW * 0.5, bz1, floorY, floorY + floorHeight);

    // Optional shootable wooden barricade planks across creepy classroom doorway!
    if (barricaded) {
      const doorwayId = `${id}-barricade-${roomNum}`;
      barricadedDoorways.set(doorwayId, 3);
      physics.addWall(
        corWallX - 0.18,
        corWallX + 0.18,
        doorZ - doorW * 0.5,
        doorZ + doorW * 0.5,
        floorY,
        floorY + doorH,
        doorwayId,
      );
      const plankX = isEast ? corWallX - 0.16 : corWallX + 0.16;
      [0.72, 1.32, 1.9].forEach((py, idx) => {
        const tilt = idx === 1 ? -0.09 : idx === 2 ? 0.07 : 0.05;
        addShootablePlank(0.06, 0.18, doorW + 0.34, plankX, floorY + py, doorZ, tilt, doorwayId);
      });
    }

    // 2. Exterior facade wall with 2 wide shootable glass windows looking into midnight pine woods!
    const winCount = 2;
    const winW = 2.8;
    const winH = 1.82;
    const sillH = 0.98;
    addBox(0.3, sillH, bayL, extWallX - extDir * 0.15, floorY + sillH * 0.5, roomCZ, extWallMat, true, true);
    const upperH = floorHeight - (sillH + winH);
    addBox(0.3, upperH, bayL, extWallX - extDir * 0.15, floorY + sillH + winH + upperH * 0.5, roomCZ, extWallMat, true, true);

    const pitchZ = bayL / winCount;
    for (let w = 0; w <= winCount; w++) {
      const pw = w === 0 || w === winCount ? 1.0 : pitchZ - winW;
      const pz = w === 0 ? bz0 + pw * 0.5 : w === winCount ? bz1 - pw * 0.5 : bz0 + w * pitchZ;
      addBox(0.3, winH, pw, extWallX - extDir * 0.15, floorY + sillH + winH * 0.5, pz, extWallMat, true, true);
    }

    for (let w = 0; w < winCount; w++) {
      const wz = bz0 + (w + 0.5) * pitchZ;
      // Shootable / shattering glass pane
      addShootableGlass(0.05, winH, winW, extWallX - extDir * 0.22, floorY + sillH + winH * 0.5, wz, 'x');
      // Exterior concrete window lintel chajja
      pushMat(chajjaMats, extWallX + extDir * 0.28, floorY + sillH + winH + 0.08, wz, 0.6, 0.12, winW + 0.4);
    }
    physics.addWall(extWallX - 0.34, extWallX + 0.15, bz0, bz1, floorY, floorY + floorHeight);

    // 3. Classroom furnishings: dais, chalkboard, slow ceiling fan, 3x4 instanced dual benches!
    addBox(roomMaxX - roomMinX - 0.8, 0.18, 1.8, roomCX, floorY + 0.09, bz0 + 1.15, concreteMat, false, true);
    addBox(4.4, 1.45, 0.07, roomCX, floorY + 1.9, bz0 + 0.18, chalkboardMat, false, false, false);
    addCeilingFan(roomCX, ceilY, roomCZ);

    const cols = [roomCX - 3.2, roomCX, roomCX + 3.2];
    for (let r = 0; r < 4; r++) {
      const rz = bz0 + 4.1 + r * 1.85;
      for (let c = 0; c < cols.length; c++) {
        addBench(cols[c], floorY, rz);
      }
    }

    physics.addZone({
      id: `${id}-${roomNum}`,
      label: `${name} · ${floorLabel(floorIndex)} · Room ${roomNum}`,
      minX: roomMinX,
      maxX: roomMaxX,
      minZ: bz0,
      maxZ: bz1,
      minY: floorY - 0.4,
      maxY: floorY + floorHeight - 0.6,
    });
  }

  // Commit instanced classroom furniture & window chajjas
  const commitInst = (geom, mat, matrices, castShadow = false) => {
    if (matrices.length === 0) return;
    disposables.push(geom);
    const inst = new THREE.InstancedMesh(geom, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      inst.setMatrixAt(i, matrices[i]);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.castShadow = castShadow;
    inst.receiveShadow = true;
    group.add(inst);
    bounceTargets.push(inst);
  };

  commitInst(new THREE.BoxGeometry(1.36, 0.036, 0.42), woodDeskMat, benchTopMats, false);
  commitInst(new THREE.BoxGeometry(1.36, 0.032, 0.28), woodDeskMat, benchSeatMats, false);
  commitInst(new THREE.BoxGeometry(1, 1, 1), darkMetalMat, benchLegMats, false);
  commitInst(new THREE.BoxGeometry(1, 1, 1), concreteMat, chajjaMats, true);

  return { group, ceilingFans, flickerLights };
}
