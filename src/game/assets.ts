export interface GameAssets {
  bgSite: HTMLImageElement | null;
  sova: HTMLCanvasElement | null;
  sovaPlant: HTMLCanvasElement | null;
  brimstone: HTMLCanvasElement | null;
  ally: HTMLCanvasElement | null;
  spike: HTMLCanvasElement | null;
  shockIconUrl: string;
  loaded: boolean;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

/**
 * Flood-fills pure white exterior background starting from all 4 image edges
 * so inner white clothing/highlights on characters stay 100% intact.
 */
function stripExteriorWhite(img: HTMLImageElement, maxSize = 512): HTMLCanvasElement {
  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isNearWhite = (idx: number): boolean => {
    const p = idx * 4;
    const r = d[p];
    const g = d[p + 1];
    const b = d[p + 2];
    return r > 226 && g > 226 && b > 226 && Math.max(r, g, b) - Math.min(r, g, b) < 26;
  };

  const enqueue = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    if (!isNearWhite(idx)) return;
    visited[idx] = 1;
    queue[tail++] = idx;
  };

  for (let x = 0; x < w; x++) {
    enqueue(x, 0);
    enqueue(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    enqueue(0, y);
    enqueue(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    d[idx * 4 + 3] = 0;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) enqueue(x - 1, y);
    if (x < w - 1) enqueue(x + 1, y);
    if (y > 0) enqueue(x, y - 1);
    if (y < h - 1) enqueue(x, y + 1);
  }

  // Soft feather pass for 1px fringe bordering transparent background
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (d[p + 3] === 0) continue;
      if (
        d[(idx - 1) * 4 + 3] === 0 ||
        d[(idx + 1) * 4 + 3] === 0 ||
        d[(idx - w) * 4 + 3] === 0 ||
        d[(idx + w) * 4 + 3] === 0
      ) {
        const lum = (d[p] + d[p + 1] + d[p + 2]) / 3;
        if (lum > 205) {
          d[p + 3] = Math.round(((245 - Math.min(245, lum)) / 40) * 255);
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Trim empty transparent margins so sprites align cleanly on ground
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return canvas;
  const tw = maxX - minX + 1;
  const th = maxY - minY + 1;
  const trimmed = document.createElement('canvas');
  trimmed.width = tw;
  trimmed.height = th;
  trimmed.getContext('2d')!.drawImage(canvas, minX, minY, tw, th, 0, 0, tw, th);
  return trimmed;
}

export async function loadGameAssets(): Promise<GameAssets> {
  const assets: GameAssets = {
    bgSite: null,
    sova: null,
    sovaPlant: null,
    brimstone: null,
    ally: null,
    spike: null,
    shockIconUrl: './assets/fx_shock_bolt.jpg',
    loaded: false,
  };

  const results = await Promise.allSettled([
    loadImage('./assets/bg_site.jpg'),
    loadImage('./assets/char_sova.jpg'),
    loadImage('./assets/char_sova_plant.jpg'),
    loadImage('./assets/char_brimstone.jpg'),
    loadImage('./assets/char_ally.jpg'),
    loadImage('./assets/obj_spike.jpg'),
  ]);

  if (results[0].status === 'fulfilled') assets.bgSite = results[0].value;
  if (results[1].status === 'fulfilled') assets.sova = stripExteriorWhite(results[1].value, 480);
  if (results[2].status === 'fulfilled') assets.sovaPlant = stripExteriorWhite(results[2].value, 480);
  if (results[3].status === 'fulfilled') assets.brimstone = stripExteriorWhite(results[3].value, 480);
  if (results[4].status === 'fulfilled') assets.ally = stripExteriorWhite(results[4].value, 440);
  if (results[5].status === 'fulfilled') assets.spike = stripExteriorWhite(results[5].value, 300);

  assets.loaded = true;
  return assets;
}
