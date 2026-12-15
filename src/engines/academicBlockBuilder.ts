import * as THREE from 'three';
import type { AcademicBlockSpec } from './campusConfig';
import type { CampusPhysics } from './campusCollision';
import type { CampusTextureSet } from './campusTextures';

export interface AcademicBlockBuildResult {
  group: THREE.Group;
  ceilingFans: THREE.Group[];
  emissiveFixtures: THREE.MeshStandardMaterial[];
  interiorLights: THREE.PointLight[];
}

function floorLabel(f: number): string {
  if (f === 0) return 'Ground Floor';
  if (f === 1) return '1st Floor';
  if (f === 2) return '2nd Floor';
  return `${f}rd Floor`;
}

function makeBlockSignTexture(blockName: string, subtitle: string, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4e191b';
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = '#e8c476';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 100);
  ctx.fillStyle = '#faf7f2';
  ctx.textAlign = 'center';
  ctx.font = '700 36px sans-serif';
  ctx.fillText(blockName.toUpperCase(), 256, 54);
  ctx.fillStyle = '#f2cf84';
  ctx.font = '600 18px sans-serif';
  ctx.fillText(subtitle, 256, 86);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Builds a realistic, full-scale, 4-story walkable CBIT academic building
 * (Ground, 1st, 2nd & 3rd Floors) matching the uploaded floor blueprint
 * (central granite corridor, 5 classrooms on East, 4 classrooms + central
 * switchback granite staircase on West) and architectural photographs.
 */
export function buildAcademicBlock(
  spec: AcademicBlockSpec,
  textures: CampusTextureSet,
  physics: CampusPhysics,
  disposables: Array<{ dispose: () => void }>,
  maxAniso = 4,
): AcademicBlockBuildResult {
  const group = new THREE.Group();
  const ceilingFans: THREE.Group[] = [];
  const emissiveFixtures: THREE.MeshStandardMaterial[] = [];
  const interiorLights: THREE.PointLight[] = [];

  const { xWest, xEast, zNorth, zSouth, baseElevationY: baseY, floors, floorHeight } = spec;
  const widthX = xEast - xWest; // 32m
  const lengthZ = zSouth - zNorth; // 86–90m
  const xMid = (xWest + xEast) * 0.5; // -100
  const zMid = (zNorth + zSouth) * 0.5;
  const corHalfW = 2.4; // 4.8m wide grand corridor
  const corWest = xMid - corHalfW;
  const corEast = xMid + corHalfW;
  const totalH = floors * floorHeight;

  const isMaroon = spec.facadeStyle === 'cream-maroon';

  // PBR Materials (weathered concrete plaster + normal maps + glossy granite)
  const extPrimaryMat = new THREE.MeshStandardMaterial({
    color: isMaroon ? 0xe7dcc6 : 0xebe6db,
    map: textures.weatheredPlaster,
    normalMap: textures.plasterNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.84,
    metalness: 0.02,
  });
  const extAccentMat = new THREE.MeshStandardMaterial({
    color: isMaroon ? 0x863732 : 0xd4ccbd,
    map: textures.weatheredPlaster,
    normalMap: textures.plasterNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.8,
    metalness: 0.03,
  });
  const extTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd9d3c6,
    roughness: 0.72,
    metalness: 0.04,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x626569,
    normalMap: textures.plasterNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.88,
  });
  const intWallMat = new THREE.MeshStandardMaterial({
    color: 0xf0eee8,
    map: textures.weatheredPlaster,
    normalMap: textures.plasterNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.86,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xe6e4de,
    roughness: 0.92,
  });
  const skirtingMat = new THREE.MeshStandardMaterial({
    color: 0x262b30,
    roughness: 0.24,
    metalness: 0.12,
  });
  const corridorFloorMat = new THREE.MeshPhysicalMaterial({
    map: textures.corridorFloor,
    normalMap: textures.corridorNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: textures.corridorRoughness,
    roughness: 0.42,
    metalness: 0.05,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
  });
  const classroomFloorMat = new THREE.MeshPhysicalMaterial({
    map: textures.classroomFloor,
    normalMap: textures.corridorNormal,
    normalScale: new THREE.Vector2(0.3, 0.3),
    roughness: 0.38,
    metalness: 0.04,
    clearcoat: 0.42,
    clearcoatRoughness: 0.26,
  });
  const stairTreadMat = new THREE.MeshPhysicalMaterial({
    color: 0x737980,
    roughness: 0.32,
    metalness: 0.06,
    clearcoat: 0.52,
    clearcoatRoughness: 0.22,
  });
  const stairEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x1e2226,
    roughness: 0.28,
    metalness: 0.1,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd0d6dc,
    roughness: 0.22,
    metalness: 0.88,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e2329,
    roughness: 0.44,
    metalness: 0.72,
  });
  const woodDoorMat = new THREE.MeshStandardMaterial({
    map: textures.woodDesk,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    color: 0xc58f5b,
    roughness: 0.52,
  });
  const woodDeskMat = new THREE.MeshPhysicalMaterial({
    map: textures.woodDesk,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.38,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28,
  });
  const turquoiseTransomMat = new THREE.MeshPhysicalMaterial({
    color: 0x4caea9,
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.72,
  });
  const extGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b6384,
    roughness: 0.08,
    metalness: 0.22,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.44,
  });
  const curtainGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1c3d5e,
    roughness: 0.06,
    metalness: 0.38,
    clearcoat: 1.0,
    envMapIntensity: 1.5,
  });
  const frostedGlassMat = new THREE.MeshStandardMaterial({
    color: 0xe6f2fa,
    emissive: 0xcfe4f5,
    emissiveIntensity: 0.48,
    roughness: 0.28,
  });
  const curtainFabricMat = new THREE.MeshStandardMaterial({
    color: 0x99bddb,
    roughness: 0.88,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
  });
  const chalkboardMat = new THREE.MeshStandardMaterial({
    map: textures.chalkboard,
    roughness: 0.78,
  });
  const tubeLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf4f9ff,
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    map: textures.solarPanel,
    roughness: 0.22,
    metalness: 0.45,
  });
  const corridorSignMat = new THREE.MeshStandardMaterial({
    map: textures.corridorSign,
    roughness: 0.45,
  });
  const noticeMat = new THREE.MeshStandardMaterial({
    map: textures.noticeBoard,
    roughness: 0.5,
  });
  const thinkGreenMat = new THREE.MeshStandardMaterial({
    map: textures.thinkGreenSign,
    roughness: 0.48,
  });
  const blockSignTex = makeBlockSignTexture(
    spec.name,
    spec.shortCode === 'A' ? 'ACADEMIC WING · CSE / ADMIN' : 'ENGINEERING WING · 3 FLOORS + GROUND',
    maxAniso,
  );
  const blockSignMat = new THREE.MeshStandardMaterial({
    map: blockSignTex,
    roughness: 0.42,
  });

  emissiveFixtures.push(tubeLightMat);
  disposables.push(
    extPrimaryMat,
    extAccentMat,
    extTrimMat,
    plinthMat,
    intWallMat,
    ceilingMat,
    skirtingMat,
    corridorFloorMat,
    classroomFloorMat,
    stairTreadMat,
    stairEdgeMat,
    steelMat,
    darkMetalMat,
    woodDoorMat,
    woodDeskMat,
    turquoiseTransomMat,
    extGlassMat,
    curtainGlassMat,
    frostedGlassMat,
    curtainFabricMat,
    chalkboardMat,
    tubeLightMat,
    solarMat,
    corridorSignMat,
    noticeMat,
    thinkGreenMat,
    blockSignTex,
    blockSignMat,
  );

  // Helper for simple structural boxes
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
    group.add(mesh);
    return mesh;
  };

  // =========================================================================
  // 1. RAISED CONCRETE PLINTH + GRAND EAST ENTRANCE PORTICO & GRANITE STEPS
  // =========================================================================
  addBox(widthX + 0.6, baseY, lengthZ + 0.6, xMid, baseY * 0.5, zMid, plinthMat, false, true);

  // Portico apron jutting out onto West Avenue side (+X)
  const porticoW = 5.4;
  const porticoZSpan = 12.0;
  addBox(
    porticoW,
    baseY,
    porticoZSpan,
    xEast + porticoW * 0.5,
    baseY * 0.5,
    zMid,
    plinthMat,
    false,
    true,
  );
  physics.addFlatSurface(xEast, xEast + porticoW, zMid - porticoZSpan * 0.5, zMid + porticoZSpan * 0.5, baseY);

  // 4 sculpted granite entry steps descending from portico (xEast + porticoW) to road apron
  const entryStepCount = 4;
  const stepRun = 0.42;
  for (let s = 0; s < entryStepCount; s++) {
    const stepH = baseY * (1 - (s + 1) / (entryStepCount + 1));
    addBox(
      stepRun,
      stepH,
      porticoZSpan - 0.6,
      xEast + porticoW + stepRun * (s + 0.5),
      stepH * 0.5,
      zMid,
      stairTreadMat,
      false,
      true,
    );
  }
  physics.addRampSurface(
    xEast + porticoW,
    xEast + porticoW + entryStepCount * stepRun + 0.4,
    zMid - porticoZSpan * 0.5,
    zMid + porticoZSpan * 0.5,
    'x',
    xEast + porticoW + entryStepCount * stepRun + 0.35,
    xEast + porticoW,
    0,
    baseY,
  );

  // Portico grand columns & overhead canopy slab + Block nameplate
  const porticoRoofY = baseY + floorHeight + 0.3;
  addBox(porticoW + 0.8, 0.55, porticoZSpan + 1.0, xEast + porticoW * 0.5 + 0.2, porticoRoofY, zMid, extAccentMat, true, true);
  addBox(porticoW + 1.1, 0.22, porticoZSpan + 1.3, xEast + porticoW * 0.5 + 0.2, porticoRoofY + 0.35, zMid, extTrimMat, true, true);
  [-porticoZSpan * 0.42, -porticoZSpan * 0.16, porticoZSpan * 0.16, porticoZSpan * 0.42].forEach((dz) => {
    addBox(0.58, floorHeight + 0.15, 0.58, xEast + porticoW - 0.45, baseY + floorHeight * 0.5, zMid + dz, extPrimaryMat, true, true);
    physics.addWall(
      xEast + porticoW - 0.8,
      xEast + porticoW - 0.1,
      zMid + dz - 0.35,
      zMid + dz + 0.35,
      baseY,
      baseY + floorHeight,
    );
  });
  // Block nameplate on portico front fascia
  const signPlaneG = new THREE.PlaneGeometry(5.6, 1.2);
  disposables.push(signPlaneG);
  const signMesh = new THREE.Mesh(signPlaneG, blockSignMat);
  signMesh.position.set(xEast + porticoW + 0.65, porticoRoofY + 0.92, zMid);
  signMesh.rotation.y = Math.PI / 2;
  group.add(signMesh);

  // =========================================================================
  // 2. MONUMENTAL FACADE ARCHITECTURAL MASSING (Towers, Cornices, Glass Bay)
  // =========================================================================
  // Corner architectural towers (maroon for Block-B, clean stone for Block-A)
  const cornerW = 2.2;
  const cornerD = 4.6;
  const towerH = totalH + 1.45;
  [
    [xEast - 0.2, zNorth + cornerD * 0.5],
    [xEast - 0.2, zSouth - cornerD * 0.5],
    [xWest + 0.2, zNorth + cornerD * 0.5],
    [xWest + 0.2, zSouth - cornerD * 0.5],
  ].forEach(([cx, cz]) => {
    addBox(cornerW, towerH, cornerD, cx, baseY + towerH * 0.5, cz, extAccentMat, true, true);
    // Horizontal recessed reveal bands on corner towers
    for (let f = 1; f <= floors; f++) {
      addBox(cornerW + 0.18, 0.22, cornerD + 0.18, cx, baseY + f * floorHeight, cz, extTrimMat, false, true);
    }
  });

  // Central reflective curtain-glass architectural feature above portico (matches Screenshot 133227)
  const glassBayZ = 7.4;
  const glassBayH = (floors - 1) * floorHeight + 0.6;
  const glassBayY = baseY + floorHeight + glassBayH * 0.5 + 0.2;
  addBox(0.9, glassBayH + 0.8, glassBayZ + 1.4, xEast + 0.25, glassBayY, zMid, extAccentMat, true, true);
  addBox(0.32, glassBayH, glassBayZ, xEast + 0.62, glassBayY, zMid, curtainGlassMat, false, true);
  // Crisp metallic curtain-wall mullions
  for (let m = -2; m <= 2; m++) {
    addBox(0.1, glassBayH, 0.08, xEast + 0.78, glassBayY, zMid + m * (glassBayZ / 5), steelMat, false, false);
  }
  for (let f = 1; f < floors; f++) {
    addBox(0.12, 0.1, glassBayZ, xEast + 0.78, baseY + f * floorHeight + 1.6, zMid, steelMat, false, false);
  }

  // Rooftop slab, decorative parapet, central curved crown, & photovoltaic solar arrays
  const roofY = baseY + totalH;
  addBox(widthX + 0.8, 0.34, lengthZ + 0.8, xMid, roofY + 0.17, zMid, plinthMat, true, true);
  // Perimeter parapets
  addBox(0.45, 1.15, lengthZ + 0.4, xEast - 0.1, roofY + 0.75, zMid, extPrimaryMat, true, true);
  addBox(0.45, 1.15, lengthZ + 0.4, xWest + 0.1, roofY + 0.75, zMid, extPrimaryMat, true, true);
  addBox(widthX + 0.4, 1.15, 0.45, xMid, roofY + 0.75, zNorth + 0.1, extPrimaryMat, true, true);
  addBox(widthX + 0.4, 1.15, 0.45, xMid, roofY + 0.75, zSouth - 0.1, extPrimaryMat, true, true);
  // Decorative top crown over central portico bay
  addBox(1.2, 2.2, 11.2, xEast - 0.1, roofY + 1.65, zMid, extAccentMat, true, true);
  addBox(1.5, 0.28, 12.2, xEast - 0.1, roofY + 2.8, zMid, extTrimMat, true, true);

  // Rooftop stair bulkhead & water tank
  addBox(10.5, 3.2, 10.2, xWest + 6.8, roofY + 1.75, zMid, extPrimaryMat, true, true);
  addBox(11.1, 0.3, 10.8, xWest + 6.8, roofY + 3.45, zMid, extAccentMat, true, true);

  // Rooftop solar photovoltaic arrays (clearly visible from aerial/angled approaches)
  for (let row = 0; row < 4; row++) {
    const sz = zNorth + 12 + row * ((lengthZ - 24) / 3);
    if (Math.abs(sz - zMid) < 9) continue;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.12, 4.6), solarMat);
    disposables.push(panel.geometry);
    panel.position.set(xMid + 3.5, roofY + 1.05, sz);
    panel.rotation.x = 0.24;
    panel.castShadow = true;
    group.add(panel);
  }

  // =========================================================================
  // 3. BAY LAYOUT & SHARED INSTANCED FURNITURE MATRICES (72 Classrooms!)
  // =========================================================================
  // 5 bays along lengthZ: East has 5 classrooms; West has 4 classrooms + central bay (index 2) = Switchback Staircase!
  const bayCount = 5;
  const bayLen = lengthZ / bayCount;
  const stairBayIdx = 2;
  const stairZMin = zNorth + stairBayIdx * bayLen;
  const stairZMax = stairZMin + bayLen;
  const stairMidZ = (stairZMin + stairZMax) * 0.5;

  // Collect transforms for instanced classroom furniture so all 36 rooms render in ~8 draw calls!
  const deskTopMatrices: THREE.Matrix4[] = [];
  const deskShelfMatrices: THREE.Matrix4[] = [];
  const benchSeatMatrices: THREE.Matrix4[] = [];
  const benchBackMatrices: THREE.Matrix4[] = [];
  const deskFrameMatrices: THREE.Matrix4[] = [];
  const curtainMatrices: THREE.Matrix4[] = [];
  const windowBarMatrices: THREE.Matrix4[] = [];
  const chajjaMatrices: THREE.Matrix4[] = [];
  const tempObj = new THREE.Object3D();

  const pushMatrix = (arr: THREE.Matrix4[], x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1) => {
    tempObj.position.set(x, y, z);
    tempObj.rotation.set(0, ry, 0);
    tempObj.scale.set(sx, sy, sz);
    tempObj.updateMatrix();
    arr.push(tempObj.matrix.clone());
  };

  // Helper to populate one authentic college dual desk-bench (open steel frame + honey teak)
  const addDualDesk = (cx: number, floorY: number, cz: number, facingNorth: boolean) => {
    const dir = facingNorth ? 1 : -1; // dir = +1 means desk is at -Z (North), student sits at +Z facing -Z
    // Honey-teak desk top (y = 0.76)
    pushMatrix(deskTopMatrices, cx, floorY + 0.76, cz - 0.16 * dir);
    // Under-desk metal book shelf (y = 0.56)
    pushMatrix(deskShelfMatrices, cx, floorY + 0.56, cz - 0.16 * dir);
    // Honey-teak bench seat (y = 0.45)
    pushMatrix(benchSeatMatrices, cx, floorY + 0.45, cz + 0.28 * dir);
    // Honey-teak backrest rail (y = 0.75)
    pushMatrix(benchBackMatrices, cx, floorY + 0.75, cz + 0.42 * dir);

    // Slim black steel open legs (left & right sides)
    [-0.62, 0.62].forEach((lx) => {
      // Front desk vertical leg
      pushMatrix(deskFrameMatrices, cx + lx, floorY + 0.38, cz - 0.32 * dir, 0, 0.032, 0.76, 0.032);
      // Rear desk vertical leg
      pushMatrix(deskFrameMatrices, cx + lx, floorY + 0.38, cz, 0, 0.032, 0.76, 0.032);
      // Bench rear vertical leg + backrest upright
      pushMatrix(deskFrameMatrices, cx + lx, floorY + 0.38, cz + 0.42 * dir, 0, 0.032, 0.76, 0.032);
      // Bottom floor runner bar joining desk & bench
      pushMatrix(deskFrameMatrices, cx + lx, floorY + 0.03, cz + 0.05 * dir, 0, 0.032, 0.032, 0.78);
      // Bench seat horizontal support
      pushMatrix(deskFrameMatrices, cx + lx, floorY + 0.43, cz + 0.28 * dir, 0, 0.032, 0.032, 0.32);
    });
    // Crossbar footrest
    pushMatrix(deskFrameMatrices, cx, floorY + 0.18, cz - 0.16 * dir, 0, 1.24, 0.028, 0.028);
  };

  // Helper to build a spinning 3-blade ceiling fan
  const addCeilingFan = (x: number, ceilingY: number, z: number) => {
    const fanGroup = new THREE.Group();
    fanGroup.position.set(x, ceilingY, z);
    const rodG = new THREE.CylinderGeometry(0.022, 0.022, 0.52, 6);
    const hubG = new THREE.CylinderGeometry(0.11, 0.12, 0.08, 12);
    const bladeG = new THREE.BoxGeometry(0.62, 0.014, 0.11);
    disposables.push(rodG, hubG, bladeG);

    const rod = new THREE.Mesh(rodG, darkMetalMat);
    rod.position.y = -0.26;
    fanGroup.add(rod);

    const rotor = new THREE.Group();
    rotor.position.y = -0.52;
    const hub = new THREE.Mesh(hubG, extTrimMat);
    rotor.add(hub);

    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2;
      const blade = new THREE.Mesh(bladeG, extTrimMat);
      blade.position.set(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36);
      blade.rotation.y = -a;
      rotor.add(blade);
    }
    fanGroup.add(rotor);
    fanGroup.userData.rotor = rotor;
    group.add(fanGroup);
    ceilingFans.push(fanGroup);
  };

  // =========================================================================
  // 4. BUILD ALL 4 WALKABLE FLOORS (GROUND, 1ST, 2ND, 3RD FLOOR)
  // =========================================================================
  const wallT = 0.24;
  const doorW = 1.55;
  const doorH = 2.35;

  for (let f = 0; f < floors; f++) {
    const floorY = baseY + f * floorHeight;
    const ceilY = floorY + floorHeight - 0.22;
    const fLabel = floorLabel(f);

    // Floor Slab: Corridor glossy granite + East/West Classroom stone tiles
    addBox(corHalfW * 2, 0.24, lengthZ, xMid, floorY - 0.12, zMid, corridorFloorMat, false, true);
    // East classroom wing floor slab
    addBox(xEast - corEast, 0.24, lengthZ, (corEast + xEast) * 0.5, floorY - 0.12, zMid, classroomFloorMat, false, true);
    // West classroom wing floor slabs (skip stairwell opening on floors >= 1 so player climbs up cleanly!)
    const westWingW = corWest - xWest;
    const westWingCX = (xWest + corWest) * 0.5;
    if (f === 0) {
      addBox(westWingW, 0.24, lengthZ, westWingCX, floorY - 0.12, zMid, classroomFloorMat, false, true);
    } else {
      const northLen = stairZMin - zNorth;
      const southLen = zSouth - stairZMax;
      addBox(westWingW, 0.24, northLen, westWingCX, floorY - 0.12, zNorth + northLen * 0.5, classroomFloorMat, false, true);
      addBox(westWingW, 0.24, southLen, westWingCX, floorY - 0.12, stairZMax + southLen * 0.5, classroomFloorMat, false, true);
    }

    // Ceiling Slab (for floors 0..floors-1)
    addBox(corHalfW * 2, 0.22, lengthZ, xMid, ceilY + 0.11, zMid, ceilingMat, false, false);
    addBox(xEast - corEast, 0.22, lengthZ, (corEast + xEast) * 0.5, ceilY + 0.11, zMid, ceilingMat, false, false);
    if (f === floors - 1) {
      addBox(westWingW, 0.22, lengthZ, westWingCX, ceilY + 0.11, zMid, ceilingMat, false, false);
    } else {
      const northLen = stairZMin - zNorth;
      const southLen = zSouth - stairZMax;
      addBox(westWingW, 0.22, northLen, westWingCX, ceilY + 0.11, zNorth + northLen * 0.5, ceilingMat, false, false);
      addBox(westWingW, 0.22, southLen, westWingCX, ceilY + 0.11, stairZMax + southLen * 0.5, ceilingMat, false, false);
    }

    // Walkable Floor Physics Surfaces for this floor
    physics.addFlatSurface(corWest, corEast, zNorth + 0.3, zSouth - 0.3, floorY);
    physics.addFlatSurface(corEast, xEast - 0.3, zNorth + 0.3, zSouth - 0.3, floorY);
    if (f === 0) {
      physics.addFlatSurface(xWest + 0.3, corWest, zNorth + 0.3, zSouth - 0.3, floorY);
    } else {
      physics.addFlatSurface(xWest + 0.3, corWest, zNorth + 0.3, stairZMin - 0.1, floorY);
      physics.addFlatSurface(xWest + 0.3, corWest, stairZMax + 0.1, zSouth - 0.3, floorY);
    }

    // Zone labels for corridor
    physics.addZone({
      id: `${spec.id}-f${f}-corridor`,
      label: `${spec.name} · ${fLabel} · Corridor`,
      minX: corWest - 0.4,
      maxX: corEast + 0.4,
      minZ: zNorth,
      maxZ: zSouth,
      minY: floorY - 0.6,
      maxY: floorY + floorHeight - 0.8,
    });

    // Dark granite corridor skirting strips along both corridor walls
    addBox(0.06, 0.18, lengthZ, corWest + 0.14, floorY + 0.09, zMid, skirtingMat, false, true);
    addBox(0.06, 0.18, lengthZ, corEast - 0.14, floorY + 0.09, zMid, skirtingMat, false, true);

    // End-of-corridor North & South bright daylight windows + walls (matches corridor1 photo!)
    [zNorth, zSouth].forEach((endZ) => {
      const sign = endZ === zNorth ? 1 : -1;
      // Full solid end walls on East & West wings
      addBox(xEast - corEast, floorHeight, wallT, (corEast + xEast) * 0.5, floorY + floorHeight * 0.5, endZ, extPrimaryMat, true, true);
      addBox(westWingW, floorHeight, wallT, westWingCX, floorY + floorHeight * 0.5, endZ, extPrimaryMat, true, true);
      // Corridor end window bay (low parapet + bright frosted glass + upper header)
      addBox(corHalfW * 2, 1.05, wallT, xMid, floorY + 0.525, endZ, extPrimaryMat, false, true);
      addBox(corHalfW * 2, floorHeight - 3.05, wallT, xMid, floorY + 3.05 + (floorHeight - 3.05) * 0.5, endZ, extPrimaryMat, false, true);
      addBox(corHalfW * 2 - 0.5, 2.0, 0.08, xMid, floorY + 2.05, endZ, frostedGlassMat, false, false);
      // Security grille bars at corridor end
      for (let g = -2; g <= 2; g++) {
        addBox(0.035, 2.0, 0.035, xMid + g * 0.85, floorY + 2.05, endZ + sign * 0.08, darkMetalMat, false, false);
      }
      physics.addWall(xWest, xEast, endZ - 0.22, endZ + 0.22, floorY, floorY + floorHeight);
    });

    // Corridor fluorescent ceiling tubes + interior point lights (every 10m)
    const tubeCount = 7;
    for (let t = 0; t < tubeCount; t++) {
      const tz = zNorth + 7 + (t / (tubeCount - 1)) * (lengthZ - 14);
      addBox(1.35, 0.055, 0.09, xMid, ceilY - 0.03, tz, tubeLightMat, false, false);
      if (t % 2 === 1 && (f === 0 || f === floors - 1 || f === 1)) {
        const pt = new THREE.PointLight(0xf6f9ff, 1.05, 19, 1.7);
        pt.position.set(xMid, ceilY - 0.35, tz);
        group.add(pt);
        interiorLights.push(pt);
      }
    }

    // Overhead Maroon Directional Sign hanging in corridor near stairwell (Steps_ground_floor photo!)
    const signG = new THREE.BoxGeometry(3.6, 0.58, 0.07);
    disposables.push(signG);
    const dirSign = new THREE.Mesh(signG, corridorSignMat);
    dirSign.position.set(xMid, ceilY - 0.58, stairZMin - 1.2);
    group.add(dirSign);

    // Framed Vision/Mission noticeboard & THINK GREEN plaque in corridor
    const nbG = new THREE.PlaneGeometry(1.7, 1.1);
    const tgG = new THREE.PlaneGeometry(0.7, 0.45);
    disposables.push(nbG, tgG);
    const nbMesh = new THREE.Mesh(nbG, noticeMat);
    nbMesh.position.set(corEast - 0.15, floorY + 1.65, zMid - 10.5);
    nbMesh.rotation.y = -Math.PI / 2;
    group.add(nbMesh);

    const tgMesh = new THREE.Mesh(tgG, thinkGreenMat);
    tgMesh.position.set(corWest + 0.15, floorY + 1.55, stairZMax + 1.8);
    tgMesh.rotation.y = Math.PI / 2;
    group.add(tgMesh);

    // =========================================================================
    // 5. BUILD EAST & WEST CLASSROOM BAYS + EXTERIOR RECESSED WINDOWS
    // =========================================================================
    for (let b = 0; b < bayCount; b++) {
      const bz0 = zNorth + b * bayLen;
      const bz1 = bz0 + bayLen;
      const bMidZ = (bz0 + bz1) * 0.5;

      // Partition wall between bays (except North wall of bay 0 which is exterior)
      if (b > 0) {
        // East wing partition
        addBox(xEast - corEast, floorHeight, wallT, (corEast + xEast) * 0.5, floorY + floorHeight * 0.5, bz0, intWallMat, false, true);
        physics.addWall(corEast, xEast, bz0 - 0.16, bz0 + 0.16, floorY, floorY + floorHeight);
        // West wing partition
        addBox(westWingW, floorHeight, wallT, westWingCX, floorY + floorHeight * 0.5, bz0, intWallMat, false, true);
        physics.addWall(xWest, corWest, bz0 - 0.16, bz0 + 0.16, floorY, floorY + floorHeight);
      }

      // --- EAST SIDE BAY ---
      // On Ground Floor central bay (b === 2), create wide East Lobby Entrance passage from portico straight into corridor!
      const isEastMainEntry = f === 0 && b === stairBayIdx;
      if (isEastMainEntry) {
        // Open foyer vestibule connecting portico to central corridor
        const lobbyHalfW = 3.2;
        const nStub = bMidZ - lobbyHalfW - bz0;
        const sStub = bz1 - (bMidZ + lobbyHalfW);
        // East facade wall flanking wide main entrance
        addBox(0.32, floorHeight, nStub, xEast - 0.16, floorY + floorHeight * 0.5, bz0 + nStub * 0.5, extPrimaryMat, true, true);
        addBox(0.32, floorHeight, sStub, xEast - 0.16, floorY + floorHeight * 0.5, bz1 - sStub * 0.5, extPrimaryMat, true, true);
        addBox(0.32, floorHeight - 3.0, lobbyHalfW * 2, xEast - 0.16, floorY + 3.0 + (floorHeight - 3.0) * 0.5, bMidZ, extPrimaryMat, true, true);
        physics.addWall(xEast - 0.35, xEast + 0.1, bz0, bMidZ - lobbyHalfW, floorY, floorY + floorHeight);
        physics.addWall(xEast - 0.35, xEast + 0.1, bMidZ + lobbyHalfW, bz1, floorY, floorY + floorHeight);

        // Corridor side open arch into foyer
        addBox(wallT, floorHeight, nStub, corEast, floorY + floorHeight * 0.5, bz0 + nStub * 0.5, intWallMat, false, true);
        addBox(wallT, floorHeight, sStub, corEast, floorY + floorHeight * 0.5, bz1 - sStub * 0.5, intWallMat, false, true);
        addBox(wallT, floorHeight - 3.0, lobbyHalfW * 2, corEast, floorY + 3.0 + (floorHeight - 3.0) * 0.5, bMidZ, intWallMat, false, true);
        physics.addWall(corEast - 0.15, corEast + 0.15, bz0, bMidZ - lobbyHalfW, floorY, floorY + floorHeight);
        physics.addWall(corEast - 0.15, corEast + 0.15, bMidZ + lobbyHalfW, bz1, floorY, floorY + floorHeight);

        // Polished granite foyer floor strip
        addBox(xEast - corEast, 0.04, lobbyHalfW * 2.2, (corEast + xEast) * 0.5, floorY + 0.01, bMidZ, corridorFloorMat, false, true);

        physics.addZone({
          id: `${spec.id}-f0-lobby`,
          label: `${spec.name} · Main Entrance Lobby`,
          minX: corEast,
          maxX: xEast + porticoW,
          minZ: bz0,
          maxZ: bz1,
          minY: floorY - 0.6,
          maxY: floorY + floorHeight - 0.6,
        });
      } else {
        // Full Classroom on East Wing!
        const roomNum = `${spec.shortCode}-${f === 0 ? 'G' : f}0${b + 1}`;
        buildClassroomBay({
          side: 'east',
          floorIndex: f,
          floorY,
          ceilY,
          bz0,
          bz1,
          roomNum,
          corWallX: corEast,
          extWallX: xEast,
        });
      }

      // --- WEST SIDE BAY ---
      if (b === stairBayIdx) {
        // Central Switchback Staircase Bay on West side (built once per floor below!)
        // Build recessed frosted stairwell daylight window on West exterior wall
        addBox(0.32, 1.0, bayLen, xWest + 0.16, floorY + 0.5, bMidZ, extPrimaryMat, true, true);
        addBox(0.32, 0.55, bayLen, xWest + 0.16, floorY + floorHeight - 0.275, bMidZ, extPrimaryMat, true, true);
        addBox(0.1, floorHeight - 1.55, bayLen - 2.0, xWest + 0.18, floorY + 1.0 + (floorHeight - 1.55) * 0.5, bMidZ, frostedGlassMat, false, false);
        addBox(0.32, floorHeight, 1.0, xWest + 0.16, floorY + floorHeight * 0.5, bz0 + 0.5, extPrimaryMat, true, true);
        addBox(0.32, floorHeight, 1.0, xWest + 0.16, floorY + floorHeight * 0.5, bz1 - 0.5, extPrimaryMat, true, true);
        physics.addWall(xWest - 0.15, xWest + 0.35, bz0, bz1, floorY, floorY + floorHeight);

        // Open stairwell entry on Corridor West wall (with upper header & wrought-iron gate parked open)
        addBox(wallT, floorHeight - 2.9, bayLen, corWest, floorY + 2.9 + (floorHeight - 2.9) * 0.5, bMidZ, intWallMat, false, true);
        // Dark wrought-iron security gate leaf open on North side of stairwell opening (Steps1 photo!)
        addBox(0.06, 2.55, 1.3, corWest - 0.2, floorY + 1.28, bz0 + 0.8, darkMetalMat, false, false);

        // Stairwell safety railing on upper floors (blocks falling into lower well from corridor except stair flight entries)
        if (f > 0) {
          // Guardrail along stairwell center divider between the two flights
          addBox(0.14, 1.05, 0.35, corWest - 0.1, floorY + 0.525, stairMidZ, extTrimMat, false, false);
        }
      } else {
        const roomIdx = b < stairBayIdx ? b + 6 : b + 5;
        const roomNum = `${spec.shortCode}-${f === 0 ? 'G' : f}0${roomIdx}`;
        buildClassroomBay({
          side: 'west',
          floorIndex: f,
          floorY,
          ceilY,
          bz0,
          bz1,
          roomNum,
          corWallX: corWest,
          extWallX: xWest,
        });
      }
    }

    // =========================================================================
    // 6. BUILD WALKABLE SWITCHBACK GRANITE STAIRCASE (f -> f + 1)
    // =========================================================================
    if (f < floors - 1) {
      const nextFloorY = floorY + floorHeight;
      const midY = floorY + floorHeight * 0.5;
      const landingXMin = xWest + 0.4;
      const landingXMax = xWest + 4.4;
      const flightXStart = corWest - 0.15;
      const flightXEnd = landingXMax;
      const flightLenX = flightXStart - flightXEnd; // ~8.0m smooth gentle climb!
      const halfBayW = bayLen * 0.5 - 0.45;
      const stepsPerFlight = 12;

      // Mid-landing granite slab (West end of stairwell bay)
      addBox(
        landingXMax - landingXMin,
        0.26,
        bayLen - 0.3,
        (landingXMin + landingXMax) * 0.5,
        midY - 0.13,
        stairMidZ,
        stairTreadMat,
        true,
        true,
      );
      physics.addFlatSurface(landingXMin, landingXMax + 0.2, stairZMin + 0.15, stairZMax - 0.15, midY);

      // Central dividing low masonry wall between UP and DOWN flights
      addBox(
        flightLenX,
        1.1,
        0.24,
        (flightXStart + flightXEnd) * 0.5,
        midY,
        stairMidZ,
        intWallMat,
        false,
        true,
      );
      physics.addWall(flightXEnd, flightXStart, stairMidZ - 0.22, stairMidZ + 0.22, floorY, nextFloorY);

      // Lower Flight (South half: z ∈ [stairMidZ + 0.18, stairZMax - 0.18], climbs West from floorY -> midY)
      const lowerZCenter = stairMidZ + 0.18 + halfBayW * 0.5;
      const stepDx = flightLenX / stepsPerFlight;
      const stepDy = (midY - floorY) / stepsPerFlight;
      for (let s = 0; s < stepsPerFlight; s++) {
        const sx = flightXStart - (s + 0.5) * stepDx;
        const sy = floorY + (s + 1) * stepDy;
        addBox(stepDx + 0.04, stepDy + 0.18, halfBayW, sx, sy - (stepDy + 0.18) * 0.5, lowerZCenter, stairTreadMat, false, true);
        // Dark granite nosing strip on each tread edge (Steps_ground_floor photo!)
        addBox(0.07, 0.025, halfBayW, sx + stepDx * 0.45, sy + 0.005, lowerZCenter, stairEdgeMat, false, false);
      }
      physics.addRampSurface(
        flightXEnd - 0.15,
        flightXStart + 0.25,
        stairMidZ + 0.15,
        stairZMax - 0.15,
        'x',
        flightXStart,
        flightXEnd,
        floorY,
        midY,
      );

      // Upper Flight (North half: z ∈ [stairZMin + 0.18, stairMidZ - 0.18], climbs East from midY -> nextFloorY)
      const upperZCenter = stairZMin + 0.18 + halfBayW * 0.5;
      for (let s = 0; s < stepsPerFlight; s++) {
        const sx = flightXEnd + (s + 0.5) * stepDx;
        const sy = midY + (s + 1) * stepDy;
        addBox(stepDx + 0.04, stepDy + 0.18, halfBayW, sx, sy - (stepDy + 0.18) * 0.5, upperZCenter, stairTreadMat, false, true);
        addBox(0.07, 0.025, halfBayW, sx - stepDx * 0.45, sy + 0.005, upperZCenter, stairEdgeMat, false, false);
      }
      physics.addRampSurface(
        flightXEnd - 0.15,
        flightXStart + 0.25,
        stairZMin + 0.15,
        stairMidZ - 0.15,
        'x',
        flightXEnd,
        flightXStart,
        midY,
        nextFloorY,
      );

      // Tubular Stainless Steel Handrails along both flights (Steps1 photo!)
      const railLen = Math.hypot(flightLenX, midY - floorY);
      const railAngle = Math.atan2(midY - floorY, flightLenX);
      const railGeom = new THREE.CylinderGeometry(0.032, 0.032, railLen, 8);
      disposables.push(railGeom);

      // Lower flight handrail
      const lowerRail = new THREE.Mesh(railGeom, steelMat);
      lowerRail.position.set((flightXStart + flightXEnd) * 0.5, (floorY + midY) * 0.5 + 0.96, stairMidZ + 0.26);
      lowerRail.rotation.z = Math.PI / 2 - railAngle;
      group.add(lowerRail);

      // Upper flight handrail
      const upperRail = new THREE.Mesh(railGeom, steelMat);
      upperRail.position.set((flightXStart + flightXEnd) * 0.5, (midY + nextFloorY) * 0.5 + 0.96, stairMidZ - 0.26);
      upperRail.rotation.z = Math.PI / 2 + railAngle;
      group.add(upperRail);

      physics.addZone({
        id: `${spec.id}-stair-${f}`,
        label: `${spec.name} · Stairwell (${fLabel} → ${floorLabel(f + 1)})`,
        minX: xWest,
        maxX: corWest,
        minZ: stairZMin,
        maxZ: stairZMax,
        minY: floorY - 0.4,
        maxY: nextFloorY - 0.3,
      });
    }
  }

  // Helper function inside buildAcademicBlock to build one complete architectural classroom
  function buildClassroomBay(opts: {
    side: 'east' | 'west';
    floorIndex: number;
    floorY: number;
    ceilY: number;
    bz0: number;
    bz1: number;
    roomNum: string;
    corWallX: number;
    extWallX: number;
  }) {
    const { side, floorIndex, floorY, ceilY, bz0, bz1, roomNum, corWallX, extWallX } = opts;
    const bayLength = bz1 - bz0;
    const isEast = side === 'east';
    const roomMinX = isEast ? corWallX + 0.2 : extWallX + 0.35;
    const roomMaxX = isEast ? extWallX - 0.35 : corWallX - 0.2;
    const roomCenterX = (roomMinX + roomMaxX) * 0.5;
    const roomCenterZ = (bz0 + bz1) * 0.5;
    const fLabel = floorLabel(floorIndex);

    // 1. Corridor-side wall with open doorway + wooden door ajar + turquoise upper transom + upper ventilation windows
    const doorZ = bz0 + 3.2; // Doorway near front (North) of classroom
    const seg1Len = doorZ - doorW * 0.5 - bz0;
    const seg2Len = bz1 - (doorZ + doorW * 0.5);

    addBox(wallT, floorHeight, seg1Len, corWallX, floorY + floorHeight * 0.5, bz0 + seg1Len * 0.5, intWallMat, false, true);
    // Corridor wall with recessed upper transom ventilation openings (corridor1 photo!)
    addBox(wallT, 2.75, seg2Len, corWallX, floorY + 1.375, bz1 - seg2Len * 0.5, intWallMat, false, true);
    addBox(wallT, floorHeight - 3.55, seg2Len, corWallX, floorY + 3.55 + (floorHeight - 3.55) * 0.5, bz1 - seg2Len * 0.5, intWallMat, false, true);
    // Mullion piers inside the upper ventilation ribbon
    for (let v = 0; v < 3; v++) {
      const vz = doorZ + doorW * 0.5 + ((v + 0.5) / 3) * seg2Len;
      addBox(wallT, 0.82, 0.55, corWallX, floorY + 3.16, vz, intWallMat, false, true);
    }

    // Header above doorway + signature turquoise transom glass
    addBox(wallT, floorHeight - 2.95, doorW, corWallX, floorY + 2.95 + (floorHeight - 2.95) * 0.5, doorZ, intWallMat, false, true);
    addBox(0.08, 0.56, doorW - 0.08, corWallX, floorY + doorH + 0.3, doorZ, turquoiseTransomMat, false, false);

    // Wooden door leaf propped open inward into classroom so player walks straight in!
    const doorPivotX = isEast ? corWallX + 0.62 : corWallX - 0.62;
    addBox(1.12, doorH - 0.06, 0.06, doorPivotX, floorY + (doorH - 0.06) * 0.5, doorZ - doorW * 0.45, woodDoorMat, false, true);

    // Wall colliders flanking the open doorway
    physics.addWall(corWallX - 0.16, corWallX + 0.16, bz0, doorZ - doorW * 0.5, floorY, floorY + floorHeight);
    physics.addWall(corWallX - 0.16, corWallX + 0.16, doorZ + doorW * 0.5, bz1, floorY, floorY + floorHeight);

    // 2. Exterior facade wall with 3 large recessed windows + security bars + sunshade chajjas + pale-blue curtains!
    const winCount = 3;
    const winW = 2.6;
    const winH = 1.75;
    const sillH = 0.96;
    const extDir = isEast ? 1 : -1;

    // Lower spandrel wall & upper header lintel band
    addBox(0.32, sillH, bayLength, extWallX - extDir * 0.16, floorY + sillH * 0.5, roomCenterZ, extPrimaryMat, true, true);
    const upperH = floorHeight - (sillH + winH);
    addBox(0.32, upperH, bayLength, extWallX - extDir * 0.16, floorY + sillH + winH + upperH * 0.5, roomCenterZ, extPrimaryMat, true, true);

    // Vertical masonry piers between the 3 recessed windows
    const pitchZ = bayLength / winCount;
    for (let w = 0; w <= winCount; w++) {
      const pierZ = bz0 + w * pitchZ;
      const pierWidth = w === 0 || w === winCount ? 1.15 : pitchZ - winW;
      const pz = w === 0 ? bz0 + pierWidth * 0.5 : w === winCount ? bz1 - pierWidth * 0.5 : pierZ;
      addBox(0.32, winH, pierWidth, extWallX - extDir * 0.16, floorY + sillH + winH * 0.5, pz, extPrimaryMat, true, true);
    }

    // Window glass, chajja overhangs, iron grille bars, and draped pale-blue curtains (clasroom2 photo!)
    for (let w = 0; w < winCount; w++) {
      const wz = bz0 + (w + 0.5) * pitchZ;
      // Recessed reflective glass
      addBox(0.06, winH, winW, extWallX - extDir * 0.24, floorY + sillH + winH * 0.5, wz, extGlassMat, false, false);
      // Exterior projecting concrete sunshade chajja (collected into InstancedMesh!)
      pushMatrix(chajjaMatrices, extWallX + extDir * 0.3, floorY + sillH + winH + 0.08, wz, 0, 0.65, 0.12, winW + 0.45);
      // 3 vertical security iron bars per window
      [-0.75, 0, 0.75].forEach((barOff) => {
        pushMatrix(windowBarMatrices, extWallX - extDir * 0.16, floorY + sillH + winH * 0.5, wz + barOff, 0, 0.025, winH, 0.025);
      });
      // Draped pale-blue translucent classroom curtain on one side of window (clasroom2 photo!)
      pushMatrix(curtainMatrices, extWallX - extDir * 0.36, floorY + sillH + winH * 0.5 - 0.06, wz + 0.68, 0, 0.06, winH + 0.28, 1.05);
    }

    // Exterior solid collider
    physics.addWall(extWallX - 0.35, extWallX + 0.15, bz0, bz1, floorY, floorY + floorHeight);

    // 3. Classroom interior architectural details: dark granite skirting, teacher dais, green chalkboard, lectern
    addBox(roomMaxX - roomMinX, 0.16, 0.06, roomCenterX, floorY + 0.08, bz0 + 0.15, skirtingMat, false, true);
    addBox(roomMaxX - roomMinX, 0.16, 0.06, roomCenterX, floorY + 0.08, bz1 - 0.15, skirtingMat, false, true);

    // Raised concrete teacher dais along North wall (classroom1 photo!)
    addBox(roomMaxX - roomMinX - 1.2, 0.18, 2.0, roomCenterX, floorY + 0.09, bz0 + 1.25, plinthMat, false, true);
    addBox(roomMaxX - roomMinX - 1.2, 0.04, 0.12, roomCenterX, floorY + 0.17, bz0 + 2.22, stairEdgeMat, false, false);

    // Large Green Chalkboard mounted on North front wall
    addBox(4.6, 1.48, 0.07, roomCenterX, floorY + 1.88, bz0 + 0.18, chalkboardMat, false, false);

    // Open-frame Teacher Lectern on dais
    addBox(0.88, 0.04, 0.58, roomCenterX - 1.5, floorY + 1.12, bz0 + 1.45, woodDeskMat, false, true);
    pushMatrix(deskFrameMatrices, roomCenterX - 1.9, floorY + 0.64, bz0 + 1.2, 0, 0.032, 0.94, 0.032);
    pushMatrix(deskFrameMatrices, roomCenterX - 1.1, floorY + 0.64, bz0 + 1.2, 0, 0.032, 0.94, 0.032);
    pushMatrix(deskFrameMatrices, roomCenterX - 1.9, floorY + 0.64, bz0 + 1.7, 0, 0.032, 0.94, 0.032);
    pushMatrix(deskFrameMatrices, roomCenterX - 1.1, floorY + 0.64, bz0 + 1.7, 0, 0.032, 0.94, 0.032);

    // Classroom fluorescent lights (2 rows) & spinning 3-blade ceiling fans
    addBox(1.3, 0.05, 0.08, roomCenterX, ceilY - 0.03, bz0 + 4.8, tubeLightMat, false, false);
    addBox(1.3, 0.05, 0.08, roomCenterX, ceilY - 0.03, bz1 - 4.8, tubeLightMat, false, false);

    // Put spinning fans in Ground & 3rd floor classrooms (and 1 per room on middle floors)
    addCeilingFan(roomCenterX, ceilY, bz0 + 5.8);
    if (floorIndex === 0 || floorIndex === floors - 1) {
      addCeilingFan(roomCenterX, ceilY, bz1 - 5.2);
    }

    // 4. 3 Columns × 5 Rows of Authentic Open-Frame Honey-Teak College Dual Desks (classroom1 & clasroom2!)
    // Leaves a generous open rear aisle (z ∈ [bz1 - 3.2, bz1 - 0.5]) and front teaching space (z ∈ [bz0 + 2.4, bz0 + 4.4])
    const colXs = [roomCenterX - 3.6, roomCenterX, roomCenterX + 3.6];
    const rowCount = 5;
    const rowStartZ = bz0 + 4.8;
    const rowStepZ = 1.95;
    for (let r = 0; r < rowCount; r++) {
      const rz = rowStartZ + r * rowStepZ;
      for (let c = 0; c < colXs.length; c++) {
        addDualDesk(colXs[c], floorY, rz, true);
      }
    }

    // Register classroom zone for HUD readout
    physics.addZone({
      id: `${spec.id}-${roomNum}`,
      label: `${spec.name} · ${fLabel} · Classroom ${roomNum}`,
      minX: roomMinX,
      maxX: roomMaxX,
      minZ: bz0,
      maxZ: bz1,
      minY: floorY - 0.5,
      maxY: floorY + floorHeight - 0.6,
    });
  }

  // =========================================================================
  // 7. COMMIT ALL INSTANCED FURNITURE & FACADE DETAILS TO SCENE
  // =========================================================================
  const buildInstanced = (
    geom: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: THREE.Matrix4[],
    castShadow = false,
    receiveShadow = true,
  ) => {
    if (matrices.length === 0) return;
    disposables.push(geom);
    const inst = new THREE.InstancedMesh(geom, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      inst.setMatrixAt(i, matrices[i]);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = castShadow;
    inst.receiveShadow = receiveShadow;
    group.add(inst);
  };

  buildInstanced(new THREE.BoxGeometry(1.42, 0.036, 0.44), woodDeskMat, deskTopMatrices, false, true);
  buildInstanced(new THREE.BoxGeometry(1.32, 0.02, 0.32), darkMetalMat, deskShelfMatrices, false, false);
  buildInstanced(new THREE.BoxGeometry(1.42, 0.032, 0.28), woodDeskMat, benchSeatMatrices, false, true);
  buildInstanced(new THREE.BoxGeometry(1.42, 0.14, 0.028), woodDeskMat, benchBackMatrices, false, true);
  buildInstanced(new THREE.BoxGeometry(1, 1, 1), darkMetalMat, deskFrameMatrices, false, false);
  buildInstanced(new THREE.BoxGeometry(1, 1, 1), curtainFabricMat, curtainMatrices, false, false);
  buildInstanced(new THREE.BoxGeometry(1, 1, 1), darkMetalMat, windowBarMatrices, false, false);
  buildInstanced(new THREE.BoxGeometry(1, 1, 1), extTrimMat, chajjaMatrices, true, true);

  return { group, ceilingFans, emissiveFixtures, interiorLights };
}
