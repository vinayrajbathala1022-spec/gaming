import * as THREE from 'three';

export interface CampusTextureSet {
  asphalt: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  curb: THREE.CanvasTexture;
  turf: THREE.CanvasTexture;
  turfNormal: THREE.CanvasTexture;
  basketballCourt: THREE.CanvasTexture;
  corridorFloor: THREE.CanvasTexture;
  corridorNormal: THREE.CanvasTexture;
  corridorRoughness: THREE.CanvasTexture;
  classroomFloor: THREE.CanvasTexture;
  woodDesk: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  chalkboard: THREE.CanvasTexture;
  solarPanel: THREE.CanvasTexture;
  weatheredPlaster: THREE.CanvasTexture;
  plasterNormal: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  barkNormal: THREE.CanvasTexture;
  leafCluster: THREE.CanvasTexture;
  gateSign: THREE.CanvasTexture;
  corridorSign: THREE.CanvasTexture;
  noticeBoard: THREE.CanvasTexture;
  thinkGreenSign: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  disposables: THREE.Texture[];
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

/**
 * Converts a grayscale height canvas into a true tangent-space RGB normal map
 * (linear NoColorSpace) using a Sobel kernel so flat geometry gains crisp
 * photorealistic surface relief under directional sunlight.
 */
function createNormalFromCanvas(
  source: HTMLCanvasElement,
  strength: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const w = source.width;
  const h = source.height;
  const srcCtx = source.getContext('2d')!;
  const srcData = srcCtx.getImageData(0, 0, w, h).data;

  const [outC, outCtx] = makeCanvas(w, h);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number) => {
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

export function createCampusTextures(maxAniso: number): CampusTextureSet {
  const disposables: THREE.Texture[] = [];

  // 1. Sun-Baked Campus Asphalt with Aggregate Grain, Hairline Cracks, Tire Tracks & Dashed Lines
  const [asphC, asphCtx] = makeCanvas(512, 512);
  const [asphH, asphHCtx] = makeCanvas(256, 256);
  asphCtx.fillStyle = '#5c564f';
  asphCtx.fillRect(0, 0, 512, 512);
  asphHCtx.fillStyle = '#808080';
  asphHCtx.fillRect(0, 0, 256, 256);

  // Subtle dusty shoulder drift + darker tire wear lanes
  const wear = asphCtx.createLinearGradient(0, 0, 512, 0);
  wear.addColorStop(0.0, 'rgba(162,134,98,0.42)');
  wear.addColorStop(0.16, 'rgba(136,118,95,0.12)');
  wear.addColorStop(0.32, 'rgba(38,36,34,0.14)');
  wear.addColorStop(0.5, 'rgba(0,0,0,0)');
  wear.addColorStop(0.68, 'rgba(38,36,34,0.14)');
  wear.addColorStop(0.84, 'rgba(136,118,95,0.12)');
  wear.addColorStop(1.0, 'rgba(162,134,98,0.42)');
  asphCtx.fillStyle = wear;
  asphCtx.fillRect(0, 0, 512, 512);

  // Fine mineral gravel aggregate
  for (let i = 0; i < 24000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 64 + Math.floor(Math.random() * 54);
    asphCtx.fillStyle = `rgba(${v + 8},${v + 2},${v - 4},0.55)`;
    asphCtx.fillRect(x, y, 2, 2);
    if (i < 12000) {
      const hv = 90 + Math.floor(Math.random() * 78);
      asphHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      asphHCtx.fillRect(x * 0.5, y * 0.5, 1.5, 1.5);
    }
  }
  // Subtle natural asphalt micro-cracks
  asphCtx.strokeStyle = 'rgba(32,29,26,0.34)';
  asphCtx.lineWidth = 1.2;
  for (let c = 0; c < 6; c++) {
    let cx = 60 + Math.random() * 390;
    let cy = Math.random() * 512;
    asphCtx.beginPath();
    asphCtx.moveTo(cx, cy);
    for (let s = 0; s < 8; s++) {
      cx += (Math.random() - 0.5) * 32;
      cy += 12 + Math.random() * 24;
      asphCtx.lineTo(cx, cy);
    }
    asphCtx.stroke();
  }
  // Slightly weathered painted dashed road markings (matches roadview_b24589d2.jpg)
  asphCtx.fillStyle = 'rgba(240,236,225,0.82)';
  asphCtx.fillRect(250, 36, 12, 148);
  asphCtx.fillRect(250, 292, 12, 148);
  asphCtx.fillStyle = 'rgba(232,228,216,0.46)';
  asphCtx.fillRect(28, 0, 7, 512);
  asphCtx.fillRect(477, 0, 7, 512);

  const asphalt = finalizeColorTex(asphC, maxAniso, 1, 28);
  asphalt.wrapS = THREE.RepeatWrapping;
  asphalt.wrapT = THREE.RepeatWrapping;
  const asphaltNormal = createNormalFromCanvas(asphH, 2.2, 2, 56);
  disposables.push(asphalt, asphaltNormal);

  // 2. Scuffed Yellow & Black Concrete Campus Curbs
  const [curbC, curbCtx] = makeCanvas(256, 64);
  for (let i = 0; i < 4; i++) {
    curbCtx.fillStyle = i % 2 === 0 ? '#dfb026' : '#23262a';
    curbCtx.fillRect(i * 64, 0, 64, 64);
  }
  // Realistic dusty tire scuffs & weathering
  for (let i = 0; i < 1200; i++) {
    curbCtx.fillStyle = `rgba(110,96,78,${Math.random() * 0.28})`;
    curbCtx.fillRect(Math.random() * 256, Math.random() * 64, 4, 2);
  }
  const curb = finalizeColorTex(curbC, maxAniso, 56, 1);
  curb.wrapS = THREE.RepeatWrapping;
  curb.wrapT = THREE.RepeatWrapping;
  disposables.push(curb);

  // 3. Natural Sun-Dappled Sports Ground Turf + Subtle Dry Soil Patches
  const [turfC, turfCtx] = makeCanvas(512, 512);
  const [turfH, turfHCtx] = makeCanvas(256, 256);
  turfCtx.fillStyle = '#4f6b36';
  turfCtx.fillRect(0, 0, 512, 512);
  turfHCtx.fillStyle = '#808080';
  turfHCtx.fillRect(0, 0, 256, 256);
  // Organic dry-earth & lush-grass variation blobs
  for (let i = 0; i < 85; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    const r = 18 + Math.random() * 62;
    const isDry = Math.random() < 0.34;
    const g = turfCtx.createRadialGradient(gx, gy, 2, gx, gy, r);
    g.addColorStop(0, isDry ? 'rgba(136,112,72,0.34)' : 'rgba(62,98,42,0.3)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    turfCtx.fillStyle = g;
    turfCtx.beginPath();
    turfCtx.arc(gx, gy, r, 0, Math.PI * 2);
    turfCtx.fill();
  }
  // Fine grass blade noise
  for (let i = 0; i < 20000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 52 + Math.floor(Math.random() * 55);
    turfCtx.fillStyle = `rgba(${shade},${shade + 32},${Math.floor(shade * 0.55)},0.42)`;
    turfCtx.fillRect(x, y, 2, 3);
    if (i < 10000) {
      const hv = 95 + Math.floor(Math.random() * 68);
      turfHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      turfHCtx.fillRect(x * 0.5, y * 0.5, 2, 2);
    }
  }
  const turf = finalizeColorTex(turfC, maxAniso, 16, 20);
  turf.wrapS = THREE.RepeatWrapping;
  turf.wrapT = THREE.RepeatWrapping;
  const turfNormal = createNormalFromCanvas(turfH, 1.4, 16, 20);
  disposables.push(turf, turfNormal);

  // 4. Regulation Basketball Court Surface
  const [bbC, bbCtx] = makeCanvas(512, 1024);
  bbCtx.fillStyle = '#a45746';
  bbCtx.fillRect(0, 0, 512, 1024);
  bbCtx.fillStyle = '#477854';
  bbCtx.fillRect(34, 42, 444, 940);
  for (let i = 0; i < 6500; i++) {
    bbCtx.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`;
    bbCtx.fillRect(Math.random() * 512, Math.random() * 1024, 2, 2);
  }
  bbCtx.strokeStyle = '#f2f3ee';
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
    bbCtx.fillStyle = '#bd6546';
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
  const basketballCourt = finalizeColorTex(bbC, maxAniso);
  disposables.push(basketballCourt);

  // 5. Reflective Polished Granite Corridor Floor + Tile Joint Normal Map + Roughness Map
  const [corC, corCtx] = makeCanvas(512, 512);
  const [corH, corHCtx] = makeCanvas(512, 512);
  const [corR, corRCtx] = makeCanvas(512, 512);
  corCtx.fillStyle = '#484c50';
  corCtx.fillRect(0, 0, 512, 512);
  corHCtx.fillStyle = '#505050';
  corHCtx.fillRect(0, 0, 512, 512);
  corRCtx.fillStyle = '#909090';
  corRCtx.fillRect(0, 0, 512, 512);

  const tile = 64;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const shade = 98 + ((r * 7 + c * 13) % 16);
      corCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      corCtx.fillRect(c * tile + 2, r * tile + 2, tile - 3, tile - 3);
      corHCtx.fillStyle = '#d8d8d8';
      corHCtx.fillRect(c * tile + 2, r * tile + 2, tile - 3, tile - 3);
      // Glossy granite surface (low roughness) with rougher grout seams
      corRCtx.fillStyle = '#2d2d2d';
      corRCtx.fillRect(c * tile + 2, r * tile + 2, tile - 3, tile - 3);
    }
  }
  // Dark black-granite border bands & checkerboard center diamonds (corridor1 photo!)
  corCtx.fillStyle = '#212428';
  corCtx.fillRect(28, 0, 28, 512);
  corCtx.fillRect(456, 0, 28, 512);
  const darkBlocks: Array<[number, number]> = [
    [3, 2],
    [4, 3],
    [3, 4],
    [2, 3],
    [3, 6],
    [4, 5],
    [2, 5],
  ];
  darkBlocks.forEach(([cx, cy]) => {
    corCtx.fillRect(cx * tile + 2, cy * tile + 2, tile - 3, tile - 3);
  });
  // Subtle mineral speckles across polished granite
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    corCtx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
    corCtx.fillRect(x, y, 2, 2);
  }
  const corridorFloor = finalizeColorTex(corC, maxAniso, 1, 16);
  corridorFloor.wrapS = THREE.RepeatWrapping;
  corridorFloor.wrapT = THREE.RepeatWrapping;
  const corridorNormal = createNormalFromCanvas(corH, 1.5, 1, 16);
  const corridorRoughness = new THREE.CanvasTexture(corR);
  corridorRoughness.wrapS = THREE.RepeatWrapping;
  corridorRoughness.wrapT = THREE.RepeatWrapping;
  corridorRoughness.repeat.set(1, 16);
  disposables.push(corridorFloor, corridorNormal, corridorRoughness);

  // 6. Classroom Polished Stone Tile Floor
  const [clsC, clsCtx] = makeCanvas(256, 256);
  clsCtx.fillStyle = '#4c5054';
  clsCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const s = 104 + ((r * 5 + c * 11) % 14);
      clsCtx.fillStyle = `rgb(${s},${s + 2},${s + 4})`;
      clsCtx.fillRect(c * 64 + 1.5, r * 64 + 1.5, 61, 61);
    }
  }
  for (let i = 0; i < 2400; i++) {
    clsCtx.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`;
    clsCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const classroomFloor = finalizeColorTex(clsC, maxAniso, 5, 5);
  classroomFloor.wrapS = THREE.RepeatWrapping;
  classroomFloor.wrapT = THREE.RepeatWrapping;
  disposables.push(classroomFloor);

  // 7. Rich Honey-Teak Classroom Desk Wood Grain + Normal Map
  const [woodC, woodCtx] = makeCanvas(256, 256);
  const [woodH, woodHCtx] = makeCanvas(256, 256);
  woodCtx.fillStyle = '#a45f2e';
  woodCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const wave =
      Math.sin(y * 0.13) * 14 +
      Math.sin(y * 0.41) * 5 +
      (Math.random() - 0.5) * 6;
    woodCtx.fillStyle = `rgb(${Math.round(164 + wave)},${Math.round(95 + wave * 0.62)},${Math.round(46 + wave * 0.34)})`;
    woodCtx.fillRect(0, y, 256, 1);
    const hv = Math.round(128 + wave * 2.2);
    woodHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    woodHCtx.fillRect(0, y, 256, 1);
  }
  const woodDesk = finalizeColorTex(woodC, maxAniso);
  const woodNormal = createNormalFromCanvas(woodH, 0.9, 1, 1);
  disposables.push(woodDesk, woodNormal);

  // 8. Dark Green Ceramic Classroom Chalkboard
  const [cbC, cbCtx] = makeCanvas(512, 256);
  cbCtx.fillStyle = '#d4d3cb';
  cbCtx.fillRect(0, 0, 512, 256);
  cbCtx.fillStyle = '#1b473f';
  cbCtx.fillRect(10, 10, 492, 236);
  for (let i = 0; i < 85; i++) {
    cbCtx.fillStyle = 'rgba(230,245,240,0.032)';
    cbCtx.beginPath();
    cbCtx.ellipse(
      55 + Math.random() * 400,
      36 + Math.random() * 180,
      28 + Math.random() * 60,
      10 + Math.random() * 24,
      0,
      0,
      Math.PI * 2,
    );
    cbCtx.fill();
  }
  cbCtx.fillStyle = 'rgba(238,246,242,0.62)';
  cbCtx.font = '600 17px sans-serif';
  cbCtx.fillText('DATA STRUCTURES & ALGORITHMS — UNIT III', 32, 52);
  cbCtx.font = '14px monospace';
  cbCtx.fillText('T(n) = 2T(n/2) + O(n)  =>  O(n log n)', 32, 92);
  cbCtx.fillText('Graph Traversal: BFS / DFS  |  Dijkstra', 32, 122);
  const chalkboard = finalizeColorTex(cbC, maxAniso);
  disposables.push(chalkboard);

  // 9. Rooftop Photovoltaic Solar Panel Array
  const [solC, solCtx] = makeCanvas(256, 256);
  solCtx.fillStyle = '#cfd7e0';
  solCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 4; c++) {
      solCtx.fillStyle = '#132544';
      solCtx.fillRect(c * 64 + 3, r * 42 + 3, 58, 36);
      solCtx.strokeStyle = 'rgba(170,205,245,0.28)';
      solCtx.lineWidth = 1;
      solCtx.strokeRect(c * 64 + 3, r * 42 + 3, 58, 36);
    }
  }
  const solarPanel = finalizeColorTex(solC, maxAniso, 3, 4);
  solarPanel.wrapS = THREE.RepeatWrapping;
  solarPanel.wrapT = THREE.RepeatWrapping;
  disposables.push(solarPanel);

  // 10. Weathered Concrete Plaster Albedo + Stucco Normal Map (eliminates plastic-toy walls!)
  const [plC, plCtx] = makeCanvas(512, 512);
  const [plH, plHCtx] = makeCanvas(256, 256);
  plCtx.fillStyle = '#f2f0ea';
  plCtx.fillRect(0, 0, 512, 512);
  plHCtx.fillStyle = '#808080';
  plHCtx.fillRect(0, 0, 256, 256);
  // Subtle vertical rainwater streaks & top/bottom ambient darkening
  const plasterAO = plCtx.createLinearGradient(0, 0, 0, 512);
  plasterAO.addColorStop(0.0, 'rgba(65,60,52,0.14)');
  plasterAO.addColorStop(0.12, 'rgba(0,0,0,0)');
  plasterAO.addColorStop(0.88, 'rgba(0,0,0,0)');
  plasterAO.addColorStop(1.0, 'rgba(72,62,48,0.18)');
  plCtx.fillStyle = plasterAO;
  plCtx.fillRect(0, 0, 512, 512);
  for (let s = 0; s < 35; s++) {
    const sx = Math.random() * 512;
    const sw = 4 + Math.random() * 14;
    const sh = 60 + Math.random() * 240;
    const sg = plCtx.createLinearGradient(0, 0, 0, sh);
    sg.addColorStop(0, 'rgba(75,70,62,0.09)');
    sg.addColorStop(1, 'rgba(75,70,62,0)');
    plCtx.fillStyle = sg;
    plCtx.fillRect(sx, 0, sw, sh);
  }
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 225 + Math.floor(Math.random() * 28);
    plCtx.fillStyle = `rgba(${v},${v - 2},${v - 6},0.22)`;
    plCtx.fillRect(x, y, 2, 2);
    if (i < 9000) {
      const hv = 112 + Math.floor(Math.random() * 34);
      plHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      plHCtx.fillRect(x * 0.5, y * 0.5, 2, 2);
    }
  }
  const weatheredPlaster = finalizeColorTex(plC, maxAniso, 2, 1);
  weatheredPlaster.wrapS = THREE.RepeatWrapping;
  weatheredPlaster.wrapT = THREE.RepeatWrapping;
  const plasterNormal = createNormalFromCanvas(plH, 1.35, 6, 3);
  disposables.push(weatheredPlaster, plasterNormal);

  // 11. Natural Furrowed Tree Bark Albedo + Normal Map
  const [bkC, bkCtx] = makeCanvas(256, 256);
  const [bkH, bkHCtx] = makeCanvas(256, 256);
  bkCtx.fillStyle = '#534335';
  bkCtx.fillRect(0, 0, 256, 256);
  bkHCtx.fillStyle = '#707070';
  bkHCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 3) {
    const ridge = Math.sin(x * 0.25) * 18 + (Math.random() - 0.5) * 16;
    bkCtx.fillStyle = `rgb(${Math.round(78 + ridge)},${Math.round(64 + ridge * 0.8)},${Math.round(50 + ridge * 0.65)})`;
    bkCtx.fillRect(x, 0, 3, 256);
    const hv = Math.round(128 + ridge * 2.6);
    bkHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    bkHCtx.fillRect(x, 0, 3, 256);
  }
  const bark = finalizeColorTex(bkC, maxAniso, 2, 3);
  bark.wrapS = THREE.RepeatWrapping;
  bark.wrapT = THREE.RepeatWrapping;
  const barkNormal = createNormalFromCanvas(bkH, 2.4, 2, 3);
  disposables.push(bark, barkNormal);

  // 12. Alpha-Cutout Compound Neem / Rain-Tree Leaf Cluster Card (ZERO polygon blobs!)
  const [lfC, lfCtx] = makeCanvas(512, 512);
  lfCtx.clearRect(0, 0, 512, 512);
  // Draw radiating twigs and hundreds of serrated compound neem leaflets
  for (let b = 0; b < 14; b++) {
    const angle = (b / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
    const len = 145 + Math.random() * 80;
    const endX = 256 + Math.cos(angle) * len;
    const endY = 256 + Math.sin(angle) * len;

    lfCtx.strokeStyle = '#3d3326';
    lfCtx.lineWidth = 4;
    lfCtx.beginPath();
    lfCtx.moveTo(256, 256);
    lfCtx.lineTo(endX, endY);
    lfCtx.stroke();

    const pairs = 9;
    for (let p = 1; p <= pairs; p++) {
      const t = p / pairs;
      const bx = 256 + Math.cos(angle) * len * t;
      const by = 256 + Math.sin(angle) * len * t;
      const leafLen = (1 - t * 0.35) * 44;
      const leafW = leafLen * 0.34;
      [-1, 1].forEach((side) => {
        const la = angle + side * 0.85 + (Math.random() - 0.5) * 0.25;
        lfCtx.save();
        lfCtx.translate(bx, by);
        lfCtx.rotate(la);
        const greenShift = Math.floor((Math.random() - 0.5) * 28);
        lfCtx.fillStyle = `rgb(${48 + greenShift},${96 + greenShift},${42 + Math.floor(greenShift * 0.6)})`;
        lfCtx.beginPath();
        lfCtx.ellipse(leafLen * 0.5, 0, leafLen * 0.55, leafW, 0, 0, Math.PI * 2);
        lfCtx.fill();
        lfCtx.restore();
      });
    }
  }
  // Dense inner foliage clusters for natural volume
  for (let i = 0; i < 120; i++) {
    const r = Math.random() * 145;
    const a = Math.random() * Math.PI * 2;
    const lx = 256 + Math.cos(a) * r;
    const ly = 256 + Math.sin(a) * r;
    const g = Math.floor((Math.random() - 0.5) * 32);
    lfCtx.save();
    lfCtx.translate(lx, ly);
    lfCtx.rotate(Math.random() * Math.PI);
    lfCtx.fillStyle = `rgb(${54 + g},${106 + g},${45 + Math.floor(g * 0.5)})`;
    lfCtx.beginPath();
    lfCtx.ellipse(0, 0, 18 + Math.random() * 14, 7 + Math.random() * 5, 0, 0, Math.PI * 2);
    lfCtx.fill();
    lfCtx.restore();
  }
  const leafCluster = finalizeColorTex(lfC, maxAniso);
  disposables.push(leafCluster);

  // 13. Authentic Campus Signage
  const [gateC, gateCtx] = makeCanvas(1024, 192);
  gateCtx.fillStyle = '#4e191b';
  gateCtx.fillRect(0, 0, 1024, 192);
  gateCtx.strokeStyle = '#e5b85c';
  gateCtx.lineWidth = 6;
  gateCtx.strokeRect(10, 10, 1004, 172);
  gateCtx.fillStyle = '#faf7f0';
  gateCtx.textAlign = 'center';
  gateCtx.font = '700 44px sans-serif';
  gateCtx.fillText('CHAITANYA BHARATHI INSTITUTE OF TECHNOLOGY', 512, 92);
  gateCtx.fillStyle = '#f2c86b';
  gateCtx.font = '600 24px sans-serif';
  gateCtx.fillText('VIDYA NAGAR · PRODDATUR · MAIN CAMPUS', 512, 142);
  const gateSign = finalizeColorTex(gateC, maxAniso);
  disposables.push(gateSign);

  const [csC, csCtx] = makeCanvas(1024, 160);
  csCtx.fillStyle = '#461519';
  csCtx.fillRect(0, 0, 1024, 160);
  csCtx.strokeStyle = 'rgba(255,255,255,0.22)';
  csCtx.lineWidth = 4;
  csCtx.strokeRect(8, 8, 1008, 144);
  csCtx.fillStyle = '#f3f1ed';
  csCtx.font = '700 28px sans-serif';
  csCtx.fillText('PRINCIPAL CHAMBER, ADMINISTRATIVE OFFICE', 34, 52);
  csCtx.fillText('MECHANICAL HOD & STAFF ROOM, EM & PS LAB', 34, 94);
  csCtx.fillText('CLASS ROOMS — GROUND, 1ST, 2ND & 3RD FLOORS', 34, 136);
  const corridorSign = finalizeColorTex(csC, maxAniso);
  disposables.push(corridorSign);

  const [nbC, nbCtx] = makeCanvas(512, 320);
  nbCtx.fillStyle = '#f5f6f8';
  nbCtx.fillRect(0, 0, 512, 320);
  nbCtx.fillStyle = '#7c1d24';
  nbCtx.fillRect(0, 0, 512, 52);
  nbCtx.fillStyle = '#ffffff';
  nbCtx.font = '700 22px sans-serif';
  nbCtx.fillText('VISION & MISSION — DEPARTMENT NOTICE', 24, 34);
  nbCtx.fillStyle = '#2c323b';
  nbCtx.font = '600 17px sans-serif';
  nbCtx.fillText('Vision', 26, 94);
  nbCtx.fillStyle = '#525b68';
  nbCtx.font = '14px sans-serif';
  nbCtx.fillText('To impart quality technical education and foster innovation,', 26, 122);
  nbCtx.fillText('research, and ethical leadership in engineering.', 26, 144);
  nbCtx.fillStyle = '#2c323b';
  nbCtx.font = '600 17px sans-serif';
  nbCtx.fillText('Mission', 26, 194);
  nbCtx.fillStyle = '#525b68';
  nbCtx.font = '14px sans-serif';
  nbCtx.fillText('• Hands-on laboratories and project-based learning', 26, 224);
  nbCtx.fillText('• Industry readiness and sustainable community impact', 26, 248);
  nbCtx.strokeStyle = '#cbd5e1';
  nbCtx.lineWidth = 6;
  nbCtx.strokeRect(3, 3, 506, 314);
  const noticeBoard = finalizeColorTex(nbC, maxAniso);
  disposables.push(noticeBoard);

  const [tgC, tgCtx] = makeCanvas(256, 160);
  tgCtx.fillStyle = '#eef2ee';
  tgCtx.fillRect(0, 0, 256, 160);
  tgCtx.fillStyle = '#1b6e3a';
  tgCtx.fillRect(10, 12, 236, 46);
  tgCtx.fillStyle = '#ffffff';
  tgCtx.font = '700 24px sans-serif';
  tgCtx.textAlign = 'center';
  tgCtx.fillText('THINK GREEN', 128, 43);
  tgCtx.fillStyle = '#1f2937';
  tgCtx.font = '600 14px sans-serif';
  tgCtx.fillText('TURN OFF LIGHTS & FANS', 128, 92);
  tgCtx.fillText('WHEN LEAVING CLASSROOM', 128, 118);
  const thinkGreenSign = finalizeColorTex(tgC, maxAniso);
  disposables.push(thinkGreenSign);

  const [shC, shCtx] = makeCanvas(128, 128);
  const shGrad = shCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.48)');
  shGrad.addColorStop(0.55, 'rgba(0,0,0,0.2)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shC);
  disposables.push(contactShadow);

  return {
    asphalt,
    asphaltNormal,
    curb,
    turf,
    turfNormal,
    basketballCourt,
    corridorFloor,
    corridorNormal,
    corridorRoughness,
    classroomFloor,
    woodDesk,
    woodNormal,
    chalkboard,
    solarPanel,
    weatheredPlaster,
    plasterNormal,
    bark,
    barkNormal,
    leafCluster,
    gateSign,
    corridorSign,
    noticeBoard,
    thinkGreenSign,
    contactShadow,
    disposables,
  };
}
