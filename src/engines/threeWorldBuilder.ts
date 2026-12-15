import * as THREE from 'three';
import type { ExtractedTerrainData } from '../utils/imageProcessing';
import type { WorldItem } from '../types/world';

export const TERRAIN_SIZE = 160;
export const PLAYABLE_RADIUS = 58;

export interface PortalEntry {
  world: WorldItem;
  position: THREE.Vector3;
  group: THREE.Group;
  frameMesh: THREE.Mesh;
  hitProxy: THREE.Mesh;
}

export interface BuiltThreeWorld {
  root: THREE.Group;
  groundHeightAt: (x: number, z: number) => number;
  portals: PortalEntry[];
  beaconCrystal: THREE.Mesh;
  pulseRing: THREE.Mesh;
  particlePoints: THREE.Points;
  particleBasePositions: Float32Array;
  skyMaterial: THREE.MeshBasicMaterial;
  disposables: Array<{ dispose: () => void }>;
}

/**
 * Generates a subtle tileable micro-grain bump texture on an HTML5 canvas
 * so close-up terrain surfaces have tactile PBR roughness detail with zero
 * external asset fetches.
 */
function createMicroGrainTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 110 + Math.floor(Math.random() * 65);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return tex;
}

/**
 * Generates a soft radial contact shadow disc texture for grounded props.
 */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.58)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Builds a seamless mirrored panoramic sky texture from the uploaded image
 * blended smoothly into an atmospheric zenith gradient.
 */
function createPanoramicSkyTexture(
  sourceImg: HTMLImageElement,
  skyRgb: [number, number, number],
  horizonRgb: [number, number, number],
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base atmospheric vertical gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  const skyCss = `rgb(${Math.round(skyRgb[0] * 170 + 18)}, ${Math.round(skyRgb[1] * 170 + 22)}, ${Math.round(skyRgb[2] * 195 + 32)})`;
  const horCss = `rgb(${Math.round(horizonRgb[0] * 215 + 20)}, ${Math.round(horizonRgb[1] * 215 + 20)}, ${Math.round(horizonRgb[2] * 215 + 20)})`;
  grad.addColorStop(0, '#0c1220');
  grad.addColorStop(0.28, skyCss);
  grad.addColorStop(0.56, horCss);
  grad.addColorStop(1, '#12151c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Mirror-tile the uploaded image around the horizon band for zero seam lines
  ctx.save();
  ctx.globalAlpha = 0.72;
  const bandY = h * 0.16;
  const bandH = h * 0.48;
  ctx.drawImage(sourceImg, 0, 0, sourceImg.naturalWidth, sourceImg.naturalHeight * 0.78, 0, bandY, w / 2, bandH);
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(sourceImg, 0, 0, sourceImg.naturalWidth, sourceImg.naturalHeight * 0.78, 0, bandY, w / 2, bandH);
  ctx.restore();

  // Soft zenith and lower-horizon vignette blend
  const topFade = ctx.createLinearGradient(0, 0, 0, h * 0.36);
  topFade.addColorStop(0, 'rgba(11,15,24,0.95)');
  topFade.addColorStop(1, 'rgba(11,15,24,0)');
  ctx.fillStyle = topFade;
  ctx.fillRect(0, 0, w, h * 0.36);

  const botFade = ctx.createLinearGradient(0, h * 0.56, 0, h);
  botFade.addColorStop(0, 'rgba(15,18,24,0)');
  botFade.addColorStop(0.5, 'rgba(15,18,24,0.85)');
  botFade.addColorStop(1, 'rgba(11,13,17,1)');
  ctx.fillStyle = botFade;
  ctx.fillRect(0, h * 0.56, w, h * 0.44);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Builds a composite 6-part weathered basalt & brushed bronze Vista Cairn
 * anchored cleanly at bottom-center y = 0.
 */
function buildVistaCairn(
  stoneMat: THREE.MeshStandardMaterial,
  bronzeMat: THREE.MeshStandardMaterial,
  crystalMat: THREE.MeshStandardMaterial,
  shadowTex: THREE.CanvasTexture,
  disposables: Array<{ dispose: () => void }>,
): { group: THREE.Group; crystal: THREE.Mesh } {
  const group = new THREE.Group();

  // Contact shadow disc
  const shadowGeo = new THREE.PlaneGeometry(4.4, 4.4);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.48,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  // 1. Stepped octagonal base plinth
  const baseGeo = new THREE.CylinderGeometry(1.15, 1.45, 0.45, 8);
  const base = new THREE.Mesh(baseGeo, stoneMat);
  base.position.y = 0.225;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // 2. Tapered fluted obelisk pedestal
  const pedGeo = new THREE.CylinderGeometry(0.46, 0.72, 1.55, 8);
  const ped = new THREE.Mesh(pedGeo, stoneMat);
  ped.position.y = 0.45 + 0.775;
  ped.castShadow = true;
  ped.receiveShadow = true;
  group.add(ped);

  // 3. Brushed bronze collar ring
  const collarGeo = new THREE.TorusGeometry(0.55, 0.07, 12, 24);
  const collar = new THREE.Mesh(collarGeo, bronzeMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.98;
  group.add(collar);

  // 4. Outer meridian compass ring
  const ringGeo = new THREE.TorusGeometry(0.82, 0.045, 12, 36);
  const ring = new THREE.Mesh(ringGeo, bronzeMat);
  ring.position.y = 2.85;
  ring.rotation.y = Math.PI / 5;
  ring.castShadow = true;
  group.add(ring);

  // 5. Inner tilted gimbal ring
  const innerRingGeo = new THREE.TorusGeometry(0.62, 0.03, 10, 28);
  const innerRing = new THREE.Mesh(innerRingGeo, bronzeMat);
  innerRing.position.y = 2.85;
  innerRing.rotation.set(Math.PI / 3, Math.PI / 6, 0);
  group.add(innerRing);

  // 6. Floating emissive orientation crystal
  const crystalGeo = new THREE.OctahedronGeometry(0.32, 0);
  const crystal = new THREE.Mesh(crystalGeo, crystalMat);
  crystal.position.y = 2.85;
  crystal.castShadow = true;
  group.add(crystal);

  disposables.push(shadowGeo, shadowMat, baseGeo, pedGeo, collarGeo, ringGeo, innerRingGeo, crystalGeo);
  return { group, crystal };
}

/**
 * Builds a composite 7-part Waypoint Portal Monolith displaying another
 * uploaded/starter world image so players can walk between multiple worlds.
 */
function buildWaypointPortal(
  targetWorld: WorldItem,
  stoneMat: THREE.MeshStandardMaterial,
  bronzeMat: THREE.MeshStandardMaterial,
  shadowTex: THREE.CanvasTexture,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): { group: THREE.Group; frameMesh: THREE.Mesh; hitProxy: THREE.Mesh } {
  const group = new THREE.Group();

  // Contact shadow
  const shadowGeo = new THREE.PlaneGeometry(7.2, 4.6);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.5,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  // 1. Stepped stone threshold slab
  const slabGeo = new THREE.BoxGeometry(5.6, 0.42, 2.1);
  const slab = new THREE.Mesh(slabGeo, stoneMat);
  slab.position.y = 0.21;
  slab.castShadow = true;
  slab.receiveShadow = true;
  group.add(slab);

  // 2 & 3. Twin beveled stone pillars (ExtrudeGeometry for crisp architectural bevels)
  const pillarShape = new THREE.Shape();
  pillarShape.moveTo(-0.34, 0);
  pillarShape.lineTo(0.34, 0);
  pillarShape.lineTo(0.26, 4.1);
  pillarShape.lineTo(-0.26, 4.1);
  pillarShape.closePath();

  const pillarGeo = new THREE.ExtrudeGeometry(pillarShape, {
    depth: 0.65,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  pillarGeo.center();

  const leftPillar = new THREE.Mesh(pillarGeo, stoneMat);
  leftPillar.position.set(-2.15, 2.45, 0);
  leftPillar.castShadow = true;
  leftPillar.receiveShadow = true;
  group.add(leftPillar);

  const rightPillar = new THREE.Mesh(pillarGeo, stoneMat);
  rightPillar.position.set(2.15, 2.45, 0);
  rightPillar.castShadow = true;
  rightPillar.receiveShadow = true;
  group.add(rightPillar);

  // 4. Carved crown lintel beam
  const lintelGeo = new THREE.BoxGeometry(5.35, 0.58, 1.05);
  const lintel = new THREE.Mesh(lintelGeo, stoneMat);
  lintel.position.set(0, 4.72, 0);
  lintel.castShadow = true;
  lintel.receiveShadow = true;
  group.add(lintel);

  // 5. Brushed bronze inner portal surround
  const trimGeo = new THREE.BoxGeometry(3.88, 2.48, 0.22);
  const trim = new THREE.Mesh(trimGeo, bronzeMat);
  trim.position.set(0, 2.6, 0);
  group.add(trim);

  // 6. Luminous 16:9 portal window showing the destination world image
  const loader = new THREE.TextureLoader();
  const portalTex = loader.load(targetWorld.previewUrl);
  portalTex.colorSpace = THREE.SRGBColorSpace;
  portalTex.anisotropy = maxAnisotropy;

  const portalGeo = new THREE.PlaneGeometry(3.62, 2.18);
  const portalMat = new THREE.MeshStandardMaterial({
    map: portalTex,
    emissiveMap: portalTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.62,
    roughness: 0.2,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const frameMesh = new THREE.Mesh(portalGeo, portalMat);
  frameMesh.position.set(0, 2.6, 0.14);
  group.add(frameMesh);

  // Backface portal display so walking behind it also looks crisp
  const backMesh = new THREE.Mesh(portalGeo, portalMat);
  backMesh.position.set(0, 2.6, -0.14);
  backMesh.rotation.y = Math.PI;
  group.add(backMesh);

  // 7. Crown bronze accent keystone
  const keystoneGeo = new THREE.OctahedronGeometry(0.28, 0);
  const keystone = new THREE.Mesh(keystoneGeo, bronzeMat);
  keystone.position.set(0, 5.18, 0);
  group.add(keystone);

  // Invisible simplified proxy box on Layer 1 for zero-overhead raycast click selection
  const proxyGeo = new THREE.BoxGeometry(4.6, 4.8, 1.4);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitProxy = new THREE.Mesh(proxyGeo, proxyMat);
  hitProxy.position.set(0, 2.6, 0);
  hitProxy.layers.set(1);
  hitProxy.userData = { worldId: targetWorld.id, worldTitle: targetWorld.title };
  group.add(hitProxy);

  disposables.push(
    shadowGeo,
    shadowMat,
    slabGeo,
    pillarGeo,
    lintelGeo,
    trimGeo,
    portalTex,
    portalGeo,
    portalMat,
    keystoneGeo,
    proxyGeo,
    proxyMat,
  );

  return { group, frameMesh, hitProxy };
}

export async function buildImageThreeWorld(
  activeWorld: WorldItem,
  otherWorlds: WorldItem[],
  terrainData: ExtractedTerrainData,
  maxAnisotropy: number,
): Promise<BuiltThreeWorld> {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();

  // Load high-resolution image element for terrain & panoramic sky textures
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load world image for 3D scene.'));
    el.src = activeWorld.previewUrl;
  });

  const { gridSize, heights, skyColor, horizonColor, groundColor, accentColor } = terrainData;

  const groundHeightAt = (x: number, z: number): number => {
    const u = THREE.MathUtils.clamp((x / TERRAIN_SIZE) + 0.5, 0, 1) * (gridSize - 1);
    const v = THREE.MathUtils.clamp((z / TERRAIN_SIZE) + 0.5, 0, 1) * (gridSize - 1);
    const x0 = Math.floor(u);
    const z0 = Math.floor(v);
    const x1 = Math.min(gridSize - 1, x0 + 1);
    const z1 = Math.min(gridSize - 1, z0 + 1);
    const fx = u - x0;
    const fz = v - z0;

    const h00 = heights[z0 * gridSize + x0];
    const h10 = heights[z0 * gridSize + x1];
    const h01 = heights[z1 * gridSize + x0];
    const h11 = heights[z1 * gridSize + x1];

    const h0 = h00 * (1 - fx) + h10 * fx;
    const h1 = h01 * (1 - fx) + h11 * fx;
    return h0 * (1 - fz) + h1 * fz;
  };

  // 1. Displaced PBR Terrain draped in uploaded image + procedural micro-bump
  const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, gridSize - 1, gridSize - 1);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const gx = i % gridSize;
    const gz = Math.floor(i / gridSize);
    posAttr.setY(i, heights[gz * gridSize + gx]);
  }
  terrainGeo.computeVertexNormals();

  const terrainAlbedo = new THREE.Texture(img);
  terrainAlbedo.needsUpdate = true;
  terrainAlbedo.colorSpace = THREE.SRGBColorSpace;
  terrainAlbedo.anisotropy = maxAnisotropy;
  terrainAlbedo.wrapS = THREE.MirroredRepeatWrapping;
  terrainAlbedo.wrapT = THREE.MirroredRepeatWrapping;

  const microBump = createMicroGrainTexture();
  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainAlbedo,
    bumpMap: microBump,
    bumpScale: 0.22,
    roughness: 0.88,
    metalness: 0.04,
  });

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);
  disposables.push(terrainGeo, terrainAlbedo, microBump, terrainMat);

  // 2. Seamless Panoramic Sky Dome
  const skyTex = createPanoramicSkyTexture(img, skyColor, horizonColor);
  const skyGeo = new THREE.SphereGeometry(210, 40, 24);
  const skyMaterial = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
    fog: false,
    color: new THREE.Color(0xffffff),
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMaterial);
  skyMesh.position.y = -12;
  root.add(skyMesh);
  disposables.push(skyTex, skyGeo, skyMaterial);

  // Shared calibrated PBR materials (varied roughness & metalness >= 0.25 delta)
  const stoneTint = new THREE.Color(
    0.16 + groundColor[0] * 0.28,
    0.16 + groundColor[1] * 0.28,
    0.18 + groundColor[2] * 0.28,
  );
  const stoneMat = new THREE.MeshStandardMaterial({
    color: stoneTint,
    bumpMap: microBump,
    bumpScale: 0.14,
    roughness: 0.86,
    metalness: 0.06,
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xc89b52),
    roughness: 0.26,
    metalness: 0.88,
  });

  const crystalColor = new THREE.Color(
    Math.max(0.35, accentColor[0]),
    Math.max(0.35, accentColor[1]),
    Math.max(0.35, accentColor[2]),
  );
  const crystalMat = new THREE.MeshStandardMaterial({
    color: crystalColor,
    emissive: crystalColor,
    emissiveIntensity: 1.35,
    roughness: 0.16,
    metalness: 0.25,
  });

  const shadowTex = createContactShadowTexture();
  disposables.push(stoneMat, bronzeMat, crystalMat, shadowTex);

  // 3. Central Vista Compass Cairn (offset forward-left of spawn so initial framing is cinematic)
  const cairn = buildVistaCairn(stoneMat, bronzeMat, crystalMat, shadowTex, disposables);
  const cairnX = -5.5;
  const cairnZ = -11.5;
  cairn.group.position.set(cairnX, groundHeightAt(cairnX, cairnZ) - 0.08, cairnZ);
  root.add(cairn.group);

  // 4. Multi-Image Waypoint Portals for all other worlds in library
  const portals: PortalEntry[] = [];
  const portalTargets = otherWorlds.slice(0, 6);
  portalTargets.forEach((world, idx) => {
    const angle = -Math.PI * 0.72 + (idx / Math.max(1, portalTargets.length - 1 || 1)) * (Math.PI * 0.65);
    const radius = 19 + (idx % 2) * 7;
    const px = Math.cos(angle) * radius;
    const pz = Math.sin(angle) * radius;
    const py = groundHeightAt(px, pz) - 0.12;

    const built = buildWaypointPortal(world, stoneMat, bronzeMat, shadowTex, maxAnisotropy, disposables);
    built.group.position.set(px, py, pz);
    built.group.lookAt(0, py + 1.5, 4);
    root.add(built.group);

    portals.push({
      world,
      position: new THREE.Vector3(px, py + 2, pz),
      group: built.group,
      frameMesh: built.frameMesh,
      hitProxy: built.hitProxy,
    });
  });

  // 5. Instanced Sculpted Terrain Boulders (64 instances, grounded, per-instance tint & scale variation)
  const rockGeo = new THREE.DodecahedronGeometry(1.15, 1);
  // Subtle organic squash/faceted displacement
  const rPos = rockGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rPos.count; i++) {
    const vx = rPos.getX(i);
    const vy = rPos.getY(i);
    const vz = rPos.getZ(i);
    const n = 0.84 + 0.3 * Math.abs(Math.sin(vx * 3.1 + vz * 2.3));
    rPos.setXYZ(i, vx * n, vy * 0.74 * n + 0.55, vz * n);
  }
  rockGeo.computeVertexNormals();

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    bumpMap: microBump,
    bumpScale: 0.16,
    roughness: 0.9,
    metalness: 0.05,
  });

  const ROCK_COUNT = 64;
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const instColor = new THREE.Color();
  for (let i = 0; i < ROCK_COUNT; i++) {
    const seed = i * 1.6180339;
    const dist = 10 + ((i * 7.31) % 48);
    const theta = seed * Math.PI * 2;
    const rx = Math.cos(theta) * dist;
    const rz = Math.sin(theta) * dist;
    const ry = groundHeightAt(rx, rz) - 0.18;

    const sx = 0.65 + ((i * 0.37) % 1.45);
    const sy = 0.55 + ((i * 0.53) % 1.25);
    const sz = 0.65 + ((i * 0.29) % 1.35);

    dummy.position.set(rx, ry, rz);
    dummy.rotation.set(((i % 5) - 2) * 0.08, theta, ((i % 3) - 1) * 0.06);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(i, dummy.matrix);

    const shade = 0.75 + ((i * 0.19) % 0.35);
    instColor.setRGB(
      THREE.MathUtils.clamp((0.2 + groundColor[0] * 0.36) * shade, 0.08, 0.85),
      THREE.MathUtils.clamp((0.2 + groundColor[1] * 0.36) * shade, 0.08, 0.85),
      THREE.MathUtils.clamp((0.21 + groundColor[2] * 0.36) * shade, 0.08, 0.85),
    );
    rockMesh.setColorAt(i, instColor);
  }
  rockMesh.instanceMatrix.needsUpdate = true;
  if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;
  rockMesh.computeBoundingSphere();
  root.add(rockMesh);
  disposables.push(rockGeo, rockMat);

  // 6. Instanced Outer Ridge Standing Stones / Spire Landmarks (42 instances framing the horizon)
  const spireGeo = new THREE.ConeGeometry(1.1, 6.2, 6);
  spireGeo.translate(0, 3.0, 0);
  const spireMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.08,
  });
  const SPIRE_COUNT = 42;
  const spireMesh = new THREE.InstancedMesh(spireGeo, spireMat, SPIRE_COUNT);
  spireMesh.castShadow = true;
  spireMesh.receiveShadow = true;
  for (let i = 0; i < SPIRE_COUNT; i++) {
    const theta = (i / SPIRE_COUNT) * Math.PI * 2 + (i % 3) * 0.08;
    const dist = 42 + ((i * 5.7) % 24);
    const sx = Math.cos(theta) * dist;
    const sz = Math.sin(theta) * dist;
    const sy = groundHeightAt(sx, sz) - 0.35;
    const scaleH = 0.85 + ((i * 0.43) % 1.6);
    const scaleW = 0.8 + ((i * 0.27) % 1.2);
    dummy.position.set(sx, sy, sz);
    dummy.rotation.set(0, theta * 1.7, ((i % 5) - 2) * 0.04);
    dummy.scale.set(scaleW, scaleH, scaleW);
    dummy.updateMatrix();
    spireMesh.setMatrixAt(i, dummy.matrix);

    const tone = 0.68 + ((i * 0.23) % 0.36);
    instColor.setRGB(
      THREE.MathUtils.clamp((0.15 + groundColor[0] * 0.3) * tone, 0.06, 0.7),
      THREE.MathUtils.clamp((0.17 + groundColor[1] * 0.32) * tone, 0.06, 0.7),
      THREE.MathUtils.clamp((0.18 + groundColor[2] * 0.3) * tone, 0.06, 0.7),
    );
    spireMesh.setColorAt(i, instColor);
  }
  spireMesh.instanceMatrix.needsUpdate = true;
  if (spireMesh.instanceColor) spireMesh.instanceColor.needsUpdate = true;
  spireMesh.computeBoundingSphere();
  root.add(spireMesh);
  disposables.push(spireGeo, spireMat);

  // 7. Dynamic Expanding Pulse Ring (triggered by Live World Event #4)
  const pulseGeo = new THREE.RingGeometry(0.8, 1.35, 48);
  pulseGeo.rotateX(-Math.PI / 2);
  const pulseMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const pulseRing = new THREE.Mesh(pulseGeo, pulseMat);
  pulseRing.position.set(0, 0.4, 0);
  root.add(pulseRing);
  disposables.push(pulseGeo, pulseMat);

  // 8. Atmospheric Particle Field (dust motes / storm rain / twilight embers)
  const PARTICLE_COUNT = 440;
  const particleBasePositions = new Float32Array(PARTICLE_COUNT * 3);
  const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const px = (Math.random() - 0.5) * 95;
    const pz = (Math.random() - 0.5) * 95;
    const py = groundHeightAt(px, pz) + 0.8 + Math.random() * 19;
    particleBasePositions[i * 3] = px;
    particleBasePositions[i * 3 + 1] = py;
    particleBasePositions[i * 3 + 2] = pz;
    particlePositions[i * 3] = px;
    particlePositions[i * 3 + 1] = py;
    particlePositions[i * 3 + 2] = pz;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  const particleMat = new THREE.PointsMaterial({
    color: 0xfde68a,
    size: 0.24,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const particlePoints = new THREE.Points(particleGeo, particleMat);
  particlePoints.frustumCulled = false;
  root.add(particlePoints);
  disposables.push(particleGeo, particleMat);

  return {
    root,
    groundHeightAt,
    portals,
    beaconCrystal: cairn.crystal,
    pulseRing,
    particlePoints,
    particleBasePositions,
    skyMaterial,
    disposables,
  };
}
