import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function finalizeColorTex(canvas, maxAniso, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function createNormalFromCanvas(source, strength, repeatX = 1, repeatY = 1) {
  const w = source.width;
  const h = source.height;
  const srcData = source.getContext('2d').getImageData(0, 0, w, h).data;
  const [outC, outCtx] = makeCanvas(w, h);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x, y) => {
    const xx = (x + w) % w;
    const yy = (y + h) % h;
    return srcData[(yy * w + xx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);

  const tex = new THREE.CanvasTexture(outC);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function buildProceduralTextures(maxAniso) {
  const disposables = [];

  // 1. Midnight Wet Asphalt + Normal Map
  const [asphC, asphCtx] = makeCanvas(512, 512);
  const [asphH, asphHCtx] = makeCanvas(256, 256);
  asphCtx.fillStyle = '#2d2f33';
  asphCtx.fillRect(0, 0, 512, 512);
  asphHCtx.fillStyle = '#808080';
  asphHCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 22000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 30 + Math.floor(Math.random() * 40);
    asphCtx.fillStyle = `rgba(${v},${v + 1},${v + 3},0.6)`;
    asphCtx.fillRect(x, y, 2, 2);
    if (i < 10000) {
      const hv = 88 + Math.floor(Math.random() * 82);
      asphHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      asphHCtx.fillRect(x * 0.5, y * 0.5, 2, 2);
    }
  }
  // Subtle road cracks
  asphCtx.strokeStyle = 'rgba(12,14,17,0.55)';
  asphCtx.lineWidth = 1.4;
  for (let c = 0; c < 8; c++) {
    let cx = 50 + Math.random() * 412;
    let cy = Math.random() * 512;
    asphCtx.beginPath();
    asphCtx.moveTo(cx, cy);
    for (let s = 0; s < 8; s++) {
      cx += (Math.random() - 0.5) * 34;
      cy += 14 + Math.random() * 24;
      asphCtx.lineTo(cx, cy);
    }
    asphCtx.stroke();
  }
  // Dashed faded centerline
  asphCtx.fillStyle = 'rgba(195,196,192,0.58)';
  asphCtx.fillRect(250, 34, 12, 148);
  asphCtx.fillRect(250, 290, 12, 148);
  asphCtx.fillStyle = 'rgba(175,175,168,0.34)';
  asphCtx.fillRect(26, 0, 7, 512);
  asphCtx.fillRect(479, 0, 7, 512);

  const asphalt = finalizeColorTex(asphC, maxAniso, 1, 24);
  const asphaltNormal = createNormalFromCanvas(asphH, 2.2, 2, 48);
  disposables.push(asphalt, asphaltNormal);

  // 2. Weathered Poured Concrete + Normal Map
  const [conC, conCtx] = makeCanvas(512, 512);
  const [conH, conHCtx] = makeCanvas(256, 256);
  conCtx.fillStyle = '#6c6d6a';
  conCtx.fillRect(0, 0, 512, 512);
  conHCtx.fillStyle = '#808080';
  conHCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 86 + Math.floor(Math.random() * 44);
    conCtx.fillStyle = `rgba(${v},${v},${v - 3},0.35)`;
    conCtx.fillRect(x, y, 2, 2);
    if (i < 9000) {
      const hv = 104 + Math.floor(Math.random() * 48);
      conHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      conHCtx.fillRect(x * 0.5, y * 0.5, 2, 2);
    }
  }
  // Concrete slab expansion seams
  conCtx.strokeStyle = 'rgba(28,30,32,0.45)';
  conCtx.lineWidth = 2;
  conCtx.strokeRect(2, 2, 252, 252);
  conCtx.strokeRect(256, 2, 254, 252);
  conCtx.strokeRect(2, 256, 252, 254);
  conCtx.strokeRect(256, 256, 254, 254);
  const concrete = finalizeColorTex(conC, maxAniso, 2, 2);
  const concreteNormal = createNormalFromCanvas(conH, 1.7, 2, 2);
  disposables.push(concrete, concreteNormal);

  // 3. Glossy Dark-Grey & Black Checkerboard Corridor Granite Floor
  const [corC, corCtx] = makeCanvas(512, 512);
  const [corH, corHCtx] = makeCanvas(512, 512);
  const [corR, corRCtx] = makeCanvas(512, 512);
  corCtx.fillStyle = '#181b1e';
  corCtx.fillRect(0, 0, 512, 512);
  corHCtx.fillStyle = '#404040';
  corHCtx.fillRect(0, 0, 512, 512);
  corRCtx.fillStyle = '#a8a8a8';
  corRCtx.fillRect(0, 0, 512, 512);

  const tile = 64;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const isDarkBorder = c === 0 || c === 7;
      const isCheckerBlack = (r + c) % 2 === 0 && c >= 2 && c <= 5;
      const isBlack = isDarkBorder || isCheckerBlack;
      const base = isBlack ? 26 + ((r * 7 + c * 5) % 10) : 78 + ((r * 9 + c * 11) % 14);
      corCtx.fillStyle = `rgb(${base},${base + 2},${base + 5})`;
      corCtx.fillRect(c * tile + 2, r * tile + 2, tile - 3, tile - 3);
      corHCtx.fillStyle = '#dcdcdc';
      corHCtx.fillRect(c * tile + 2, r * tile + 2, tile - 3, tile - 3);
      // Mirror-like polished granite tile face (very low roughness = strong flashlight reflections)
      corRCtx.fillStyle = isBlack ? '#222222' : '#2e2e2e';
      corRCtx.fillRect(c * tile + 2, r * tile + 2, tile - 3, tile - 3);
    }
  }
  // Fine granite mineral speckles
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    corCtx.fillStyle = Math.random() < 0.45 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
    corCtx.fillRect(x, y, 2, 2);
  }
  const corridor_floor = finalizeColorTex(corC, maxAniso, 1, 14);
  const corridorNormal = createNormalFromCanvas(corH, 1.5, 1, 14);
  const corridorRoughness = new THREE.CanvasTexture(corR);
  corridorRoughness.wrapS = THREE.RepeatWrapping;
  corridorRoughness.wrapT = THREE.RepeatWrapping;
  corridorRoughness.repeat.set(1, 14);
  disposables.push(corridor_floor, corridorNormal, corridorRoughness);

  // 4. Damp Midnight Ground Turf + Normal Map
  const [gndC, gndCtx] = makeCanvas(512, 512);
  const [gndH, gndHCtx] = makeCanvas(256, 256);
  gndCtx.fillStyle = '#25331d';
  gndCtx.fillRect(0, 0, 512, 512);
  gndHCtx.fillStyle = '#808080';
  gndHCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 95; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    const rad = 18 + Math.random() * 68;
    const isMud = Math.random() < 0.35;
    const g = gndCtx.createRadialGradient(gx, gy, 2, gx, gy, rad);
    g.addColorStop(0, isMud ? 'rgba(66,54,36,0.38)' : 'rgba(24,46,20,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    gndCtx.fillStyle = g;
    gndCtx.beginPath();
    gndCtx.arc(gx, gy, rad, 0, Math.PI * 2);
    gndCtx.fill();
  }
  for (let i = 0; i < 20000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const s = 26 + Math.floor(Math.random() * 34);
    gndCtx.fillStyle = `rgba(${s},${s + 16},${Math.floor(s * 0.6)},0.48)`;
    gndCtx.fillRect(x, y, 2, 3);
    if (i < 9500) {
      const hv = 95 + Math.floor(Math.random() * 70);
      gndHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      gndHCtx.fillRect(x * 0.5, y * 0.5, 2, 2);
    }
  }
  const ground = finalizeColorTex(gndC, maxAniso, 16, 18);
  const groundNormal = createNormalFromCanvas(gndH, 1.5, 16, 18);
  disposables.push(ground, groundNormal);

  // 5. Damp-Stained College Wall Plaster + Normal Map
  const [plC, plCtx] = makeCanvas(512, 512);
  const [plH, plHCtx] = makeCanvas(256, 256);
  plCtx.fillStyle = '#c8c4ba';
  plCtx.fillRect(0, 0, 512, 512);
  plHCtx.fillStyle = '#808080';
  plHCtx.fillRect(0, 0, 256, 256);
  // Water dampness near floor & ceiling
  const damp = plCtx.createLinearGradient(0, 0, 0, 512);
  damp.addColorStop(0.0, 'rgba(34,38,34,0.32)');
  damp.addColorStop(0.14, 'rgba(0,0,0,0)');
  damp.addColorStop(0.84, 'rgba(0,0,0,0)');
  damp.addColorStop(1.0, 'rgba(38,34,28,0.4)');
  plCtx.fillStyle = damp;
  plCtx.fillRect(0, 0, 512, 512);
  for (let s = 0; s < 42; s++) {
    const sx = Math.random() * 512;
    const sw = 5 + Math.random() * 18;
    const sh = 80 + Math.random() * 260;
    const sg = plCtx.createLinearGradient(0, 0, 0, sh);
    sg.addColorStop(0, 'rgba(42,44,38,0.18)');
    sg.addColorStop(1, 'rgba(42,44,38,0)');
    plCtx.fillStyle = sg;
    plCtx.fillRect(sx, 0, sw, sh);
  }
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 165 + Math.floor(Math.random() * 44);
    plCtx.fillStyle = `rgba(${v},${v - 2},${v - 6},0.25)`;
    plCtx.fillRect(x, y, 2, 2);
    if (i < 9000) {
      const hv = 108 + Math.floor(Math.random() * 42);
      plHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      plHCtx.fillRect(x * 0.5, y * 0.5, 2, 2);
    }
  }
  const wall_plaster = finalizeColorTex(plC, maxAniso, 2, 1);
  const wallPlasterNormal = createNormalFromCanvas(plH, 1.45, 5, 2);
  disposables.push(wall_plaster, wallPlasterNormal);

  // 6. Yellow & Black Scuffed Campus Curbs
  const [curbC, curbCtx] = makeCanvas(256, 64);
  for (let i = 0; i < 4; i++) {
    curbCtx.fillStyle = i % 2 === 0 ? '#c4981d' : '#1b1d21';
    curbCtx.fillRect(i * 64, 0, 64, 64);
  }
  for (let i = 0; i < 1400; i++) {
    curbCtx.fillStyle = `rgba(38,34,28,${Math.random() * 0.35})`;
    curbCtx.fillRect(Math.random() * 256, Math.random() * 64, 4, 2);
  }
  const curb = finalizeColorTex(curbC, maxAniso, 48, 1);
  disposables.push(curb);

  // 7. Basketball Court Markings
  const [bbC, bbCtx] = makeCanvas(512, 1024);
  bbCtx.fillStyle = '#5c3128';
  bbCtx.fillRect(0, 0, 512, 1024);
  bbCtx.fillStyle = '#2b4a34';
  bbCtx.fillRect(34, 42, 444, 940);
  bbCtx.strokeStyle = 'rgba(225,228,220,0.78)';
  bbCtx.lineWidth = 6;
  bbCtx.strokeRect(34, 42, 444, 940);
  bbCtx.beginPath();
  bbCtx.moveTo(34, 512);
  bbCtx.lineTo(478, 512);
  bbCtx.stroke();
  bbCtx.beginPath();
  bbCtx.arc(256, 512, 58, 0, Math.PI * 2);
  bbCtx.stroke();
  [
    { y: 42, dir: 1 },
    { y: 982, dir: -1 },
  ].forEach(({ y, dir }) => {
    bbCtx.fillStyle = '#6f3c2b';
    bbCtx.fillRect(184, dir > 0 ? y : y - 165, 144, 165);
    bbCtx.strokeRect(184, dir > 0 ? y : y - 165, 144, 165);
    bbCtx.beginPath();
    bbCtx.arc(256, y + dir * 165, 52, 0, Math.PI * 2);
    bbCtx.stroke();
    bbCtx.beginPath();
    bbCtx.arc(
      256,
      y + dir * 48,
      182,
      dir > 0 ? 0.14 : Math.PI + 0.14,
      dir > 0 ? Math.PI - 0.14 : Math.PI * 2 - 0.14,
    );
    bbCtx.stroke();
  });
  const basketballCourt = finalizeColorTex(bbC, maxAniso, 1, 1);
  basketballCourt.wrapS = THREE.ClampToEdgeWrapping;
  basketballCourt.wrapT = THREE.ClampToEdgeWrapping;
  disposables.push(basketballCourt);

  // 8. Wood Desk & Splintered Barricade Plank
  const [woodC, woodCtx] = makeCanvas(256, 256);
  woodCtx.fillStyle = '#754624';
  woodCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const wave = Math.sin(y * 0.14) * 14 + Math.sin(y * 0.44) * 6 + (Math.random() - 0.5) * 8;
    woodCtx.fillStyle = `rgb(${Math.round(115 + wave)},${Math.round(69 + wave * 0.6)},${Math.round(36 + wave * 0.35)})`;
    woodCtx.fillRect(0, y, 256, 1);
  }
  const wood = finalizeColorTex(woodC, maxAniso, 1, 1);
  disposables.push(wood);

  // 9. Dusty Classroom Chalkboard
  const [cbC, cbCtx] = makeCanvas(512, 256);
  cbCtx.fillStyle = '#9b9a92';
  cbCtx.fillRect(0, 0, 512, 256);
  cbCtx.fillStyle = '#15312b';
  cbCtx.fillRect(10, 10, 492, 236);
  for (let i = 0; i < 90; i++) {
    cbCtx.fillStyle = 'rgba(215,230,225,0.03)';
    cbCtx.beginPath();
    cbCtx.ellipse(
      55 + Math.random() * 400,
      36 + Math.random() * 180,
      28 + Math.random() * 64,
      10 + Math.random() * 24,
      0,
      0,
      Math.PI * 2,
    );
    cbCtx.fill();
  }
  cbCtx.fillStyle = 'rgba(220,232,226,0.45)';
  cbCtx.font = '600 18px monospace';
  cbCtx.fillText('LAB EXAM — DO NOT ENTER AFTER 22:00', 32, 64);
  cbCtx.font = '15px monospace';
  cbCtx.fillText('BLOCK-B FLOOR 03 · POWER FAULT CHECK', 32, 108);
  const chalkboard = finalizeColorTex(cbC, maxAniso, 1, 1);
  chalkboard.wrapS = THREE.ClampToEdgeWrapping;
  chalkboard.wrapT = THREE.ClampToEdgeWrapping;
  disposables.push(chalkboard);

  // 10. Main Gate CBIT Signboard
  const [gateC, gateCtx] = makeCanvas(1024, 192);
  gateCtx.fillStyle = '#3c1315';
  gateCtx.fillRect(0, 0, 1024, 192);
  gateCtx.strokeStyle = '#c89e4b';
  gateCtx.lineWidth = 6;
  gateCtx.strokeRect(10, 10, 1004, 172);
  gateCtx.fillStyle = '#e5e0d4';
  gateCtx.textAlign = 'center';
  gateCtx.font = '700 42px sans-serif';
  gateCtx.fillText('CHAITANYA BHARATHI INSTITUTE OF TECHNOLOGY', 512, 90);
  gateCtx.fillStyle = '#c9a354';
  gateCtx.font = '600 23px sans-serif';
  gateCtx.fillText('VIDYA NAGAR · PRODDATUR · MAIN GATE', 512, 142);
  const gateSign = finalizeColorTex(gateC, maxAniso, 1, 1);
  gateSign.wrapS = THREE.ClampToEdgeWrapping;
  gateSign.wrapT = THREE.ClampToEdgeWrapping;
  disposables.push(gateSign);

  // 11. Realistic Flashlight Lens Projection Map (hot core + realistic halo ring)
  const [flC, flCtx] = makeCanvas(256, 256);
  const flGrad = flCtx.createRadialGradient(128, 128, 4, 128, 128, 126);
  flGrad.addColorStop(0.0, 'rgba(255,252,244,1.0)');
  flGrad.addColorStop(0.24, 'rgba(255,248,236,0.92)');
  flGrad.addColorStop(0.55, 'rgba(220,232,248,0.42)');
  flGrad.addColorStop(0.78, 'rgba(180,205,235,0.22)');
  flGrad.addColorStop(0.86, 'rgba(210,228,248,0.28)');
  flGrad.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  flCtx.fillStyle = flGrad;
  flCtx.fillRect(0, 0, 256, 256);
  const flashlightMap = new THREE.CanvasTexture(flC);
  flashlightMap.colorSpace = THREE.SRGBColorSpace;
  disposables.push(flashlightMap);

  return {
    asphalt,
    asphaltNormal,
    concrete,
    concreteNormal,
    corridor_floor,
    corridorNormal,
    corridorRoughness,
    ground,
    groundNormal,
    wall_plaster,
    wallPlasterNormal,
    curb,
    basketballCourt,
    wood,
    chalkboard,
    gateSign,
    flashlightMap,
    disposables,
  };
}

function loadTextureAsync(loader, url, maxAniso, repeatX, repeatY, isColor = true) {
  return new Promise((resolve) => {
    loader.load(
      url,
      (tex) => {
        if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
        tex.anisotropy = maxAniso;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      () => resolve(null),
    );
  });
}

function loadGlbAsync(loader, url) {
  return new Promise((resolve) => {
    loader.load(
      url,
      (gltf) => resolve(gltf.scene),
      undefined,
      () => resolve(null),
    );
  });
}

/**
 * Queries `/api/horror-assets` to discover which texture folders/files exist in
 * `public/textures/` and which `.glb` models exist in `public/models/`.
 * Automatically loads found PBR maps (diffuse, normal, roughness) & GLB models,
 * falling back seamlessly to procedural PBR assets with zero 404 console errors.
 */
export async function loadHorrorCampusAssets(maxAniso) {
  const textures = buildProceduralTextures(maxAniso);
  const report = {
    foundTextures: [],
    foundModels: [],
    missingTextures: ['asphalt', 'concrete', 'corridor_floor', 'ground', 'wall_plaster'],
    missingModels: ['pine_tree.glb', 'pistol.glb', 'shotgun.glb'],
  };

  let manifest = { textures: {}, models: {} };
  try {
    const resp = await fetch('/api/horror-assets');
    if (resp.ok) {
      const ct = resp.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        manifest = await resp.json();
      }
    }
  } catch {
    // Fallback cleanly to procedural assets
  }

  const texLoader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();

  const repeatMap = {
    asphalt: [1, 28],
    concrete: [2, 2],
    corridor_floor: [1, 16],
    ground: [16, 20],
    wall_plaster: [2, 1],
  };

  const normalKeyMap = {
    asphalt: 'asphaltNormal',
    concrete: 'concreteNormal',
    corridor_floor: 'corridorNormal',
    ground: 'groundNormal',
    wall_plaster: 'wallPlasterNormal',
  };

  const texPromises = Object.entries(manifest.textures || {}).map(async ([key, slot]) => {
    if (!slot) return;
    const mapUrl = typeof slot === 'string' ? slot : slot.map;
    const normalUrl = typeof slot === 'string' ? null : slot.normalMap;
    const roughUrl = typeof slot === 'string' ? null : slot.roughnessMap;
    const [rx, ry] = repeatMap[key] || [1, 1];

    if (mapUrl) {
      const loaded = await loadTextureAsync(texLoader, mapUrl, maxAniso, rx, ry, true);
      if (loaded) {
        textures[key] = loaded;
        textures.disposables.push(loaded);
        report.foundTextures.push(mapUrl);
        report.missingTextures = report.missingTextures.filter((k) => k !== key);
      }
    }
    if (normalUrl && normalKeyMap[key]) {
      const loadedN = await loadTextureAsync(texLoader, normalUrl, maxAniso, rx, ry, false);
      if (loadedN) {
        textures[normalKeyMap[key]] = loadedN;
        textures.disposables.push(loadedN);
      }
    }
    if (roughUrl && key === 'corridor_floor') {
      const loadedR = await loadTextureAsync(texLoader, roughUrl, maxAniso, rx, ry, false);
      if (loadedR) {
        textures.corridorRoughness = loadedR;
        textures.disposables.push(loadedR);
      }
    }
  });

  const models = {
    pineTreeScene: null,
    pistolScene: null,
    shotgunScene: null,
  };

  const modelKeys = [
    ['pine_tree.glb', 'pineTreeScene'],
    ['pistol.glb', 'pistolScene'],
    ['shotgun.glb', 'shotgunScene'],
  ];

  const modelPromises = modelKeys.map(async ([file, prop]) => {
    const url = manifest.models?.[file];
    if (!url) return;
    const scene = await loadGlbAsync(gltfLoader, url);
    if (scene) {
      models[prop] = scene;
      report.foundModels.push(url);
      report.missingModels = report.missingModels.filter((m) => m !== file);
    }
  });

  await Promise.all([...texPromises, ...modelPromises]);

  return { textures, models, report };
}
