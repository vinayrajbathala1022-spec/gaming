export interface GenieImagePayload {
  base64Jpeg: string;
  byteSize: number;
  width: number;
  height: number;
}

export interface ExtractedTerrainData {
  gridSize: number;
  heights: Float32Array;
  skyColor: [number, number, number];
  horizonColor: [number, number, number];
  groundColor: [number, number, number];
  accentColor: [number, number, number];
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image for world generation.'));
    img.src = src;
  });
}

function drawCover16x9(img: HTMLImageElement, targetW: number, targetH: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  const srcAspect = img.naturalWidth / img.naturalHeight;
  const dstAspect = targetW / targetH;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (srcAspect > dstAspect) {
    sw = img.naturalHeight * dstAspect;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / dstAspect;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
  return canvas;
}

/**
 * Center-crops any user image to 16:9 and compresses it cleanly under 44 KB
 * raw JPEG bytes so the complete Genie 4 `world_setup` JSON packet stays well
 * within the 64 KB WebRTC DataChannel limit.
 */
export async function prepareImageForGenie(sourceUrl: string): Promise<GenieImagePayload> {
  const img = await loadImageElement(sourceUrl);
  const attempts: Array<{ w: number; h: number; q: number }> = [
    { w: 640, h: 360, q: 0.72 },
    { w: 640, h: 360, q: 0.56 },
    { w: 512, h: 288, q: 0.62 },
    { w: 512, h: 288, q: 0.46 },
    { w: 416, h: 234, q: 0.52 },
  ];

  const MAX_RAW_BYTES = 44000;

  for (const attempt of attempts) {
    const canvas = drawCover16x9(img, attempt.w, attempt.h);
    const dataUrl = canvas.toDataURL('image/jpeg', attempt.q);
    const base64Jpeg = dataUrl.split(',')[1] || '';
    const byteSize = Math.floor((base64Jpeg.length * 3) / 4);
    if (byteSize <= MAX_RAW_BYTES) {
      return { base64Jpeg, byteSize, width: attempt.w, height: attempt.h };
    }
  }

  const fallbackCanvas = drawCover16x9(img, 384, 216);
  const dataUrl = fallbackCanvas.toDataURL('image/jpeg', 0.42);
  const base64Jpeg = dataUrl.split(',')[1] || '';
  return {
    base64Jpeg,
    byteSize: Math.floor((base64Jpeg.length * 3) / 4),
    width: 384,
    height: 216,
  };
}

/**
 * Samples luminance & color bands from an uploaded image to reconstruct a
 * smooth navigable Three.js 3D terrain heightfield + matched sky/horizon/ground
 * PBR palette.
 */
export async function extractTerrainAndPalette(
  sourceUrl: string,
  gridSize = 96,
): Promise<ExtractedTerrainData> {
  const img = await loadImageElement(sourceUrl);
  const canvas = document.createElement('canvas');
  canvas.width = gridSize;
  canvas.height = gridSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  ctx.drawImage(img, 0, 0, gridSize, gridSize);
  const { data } = ctx.getImageData(0, 0, gridSize, gridSize);

  const rawHeights = new Float32Array(gridSize * gridSize);
  let skyR = 0, skyG = 0, skyB = 0, skyCount = 0;
  let horR = 0, horG = 0, horB = 0, horCount = 0;
  let grdR = 0, grdG = 0, grdB = 0, grdCount = 0;

  let bestSat = -1;
  let accR = 245, accG = 158, accB = 11;

  for (let y = 0; y < gridSize; y++) {
    const ny = y / (gridSize - 1);
    for (let x = 0; x < gridSize; x++) {
      const idx = (y * gridSize + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      // Blend luminance relief with subtle procedural waves & natural outer rim ridges
      const nx = (x / (gridSize - 1)) * 2 - 1;
      const nz = (y / (gridSize - 1)) * 2 - 1;
      const distFromCenter = Math.hypot(nx, nz);

      // Keep the central player spawn path gently undulating, elevate outer perimeter ridges
      const spawnFlatten = Math.min(1, Math.max(0.18, (distFromCenter - 0.12) * 1.4));
      const perimeterRidge = Math.pow(Math.max(0, distFromCenter - 0.68) / 0.52, 2.2) * 11.5;
      const macroWave =
        Math.sin(nx * 3.1) * Math.cos(nz * 2.7) * 1.4 +
        Math.sin((nx + nz) * 5.2) * 0.45;

      rawHeights[y * gridSize + x] = (lum * 5.2 + macroWave) * spawnFlatten + perimeterRidge;

      if (ny < 0.28) {
        skyR += r; skyG += g; skyB += b; skyCount++;
      } else if (ny < 0.56) {
        horR += r; horG += g; horB += b; horCount++;
      } else {
        grdR += r; grdG += g; grdB += b; grdCount++;
      }

      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 35 ? (maxC - minC) / maxC : 0;
      if (sat > bestSat && maxC > 85) {
        bestSat = sat;
        accR = r;
        accG = g;
        accB = b;
      }
    }
  }

  // Two-pass 3x3 box blur for smooth, walkable terrain normals
  let heights = rawHeights;
  for (let pass = 0; pass < 2; pass++) {
    const next = new Float32Array(gridSize * gridSize);
    for (let y = 0; y < gridSize; y++) {
      for (let x = 0; x < gridSize; x++) {
        let sum = 0;
        let count = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= gridSize) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= gridSize) continue;
            sum += heights[yy * gridSize + xx];
            count++;
          }
        }
        next[y * gridSize + x] = sum / count;
      }
    }
    heights = next;
  }

  return {
    gridSize,
    heights,
    skyColor: [skyR / Math.max(1, skyCount) / 255, skyG / Math.max(1, skyCount) / 255, skyB / Math.max(1, skyCount) / 255],
    horizonColor: [horR / Math.max(1, horCount) / 255, horG / Math.max(1, horCount) / 255, horB / Math.max(1, horCount) / 255],
    groundColor: [grdR / Math.max(1, grdCount) / 255, grdG / Math.max(1, grdCount) / 255, grdB / Math.max(1, grdCount) / 255],
    accentColor: [accR / 255, accG / 255, accB / 255],
  };
}
