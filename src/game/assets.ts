import { CutInType } from './artwork';

export interface GameAssets {
  bgSite: HTMLImageElement | null;
  sova: HTMLCanvasElement | null;
  sovaPlant: HTMLCanvasElement | null;
  brimstone: HTMLCanvasElement | null;
  reyna: HTMLCanvasElement | null;
  spike: HTMLCanvasElement | null;
  cutIns: Record<CutInType, HTMLImageElement | null>;
  shockIconUrl: string;
  loaded: boolean;
}

export function createEmptyAssets(): GameAssets {
  return {
    bgSite: null,
    sova: null,
    sovaPlant: null,
    brimstone: null,
    reyna: null,
    spike: null,
    cutIns: {
      sova_smug: null,
      sova_shock: null,
      ally_rage: null,
      ally_tk: null,
      brim_taunt: null,
      brim_fried: null,
    },
    shockIconUrl: './assets/fx_shock_bolt.jpg',
    loaded: false,
  };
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
 * Prepares a character sprite onto a tight-cropped Canvas:
 * - If the image already has real alpha transparency (from Codex image_gen), preserves alpha 100% intact!
 * - If the image has a solid white background, flood-fills exterior white from edges so inner white fur stays intact!
 */
function prepareSprite(img: HTMLImageElement, maxSize = 620): HTMLCanvasElement {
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

  // Check if corners already have transparency (native RGBA transparent asset)
  const cornerAlphaSum =
    d[3] +
    d[(w - 1) * 4 + 3] +
    d[((h - 1) * w) * 4 + 3] +
    d[(h * w - 1) * 4 + 3];
  const alreadyTransparent = cornerAlphaSum < 80;

  if (!alreadyTransparent) {
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const isNearWhite = (idx: number): boolean => {
      const p = idx * 4;
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      return r > 224 && g > 224 && b > 224 && Math.max(r, g, b) - Math.min(r, g, b) < 28;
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

    // Soft edge fringe cleanup
    const alphaCopy = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) alphaCopy[i] = d[i * 4 + 3];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (alphaCopy[idx] === 0) continue;
        const touchesTrans =
          alphaCopy[idx - 1] === 0 ||
          alphaCopy[idx + 1] === 0 ||
          alphaCopy[idx - w] === 0 ||
          alphaCopy[idx + w] === 0;
        if (!touchesTrans) continue;
        const p = idx * 4;
        const lum = (d[p] + d[p + 1] + d[p + 2]) / 3;
        if (lum > 200) {
          d[p + 3] = 0;
        } else if (lum > 165) {
          d[p + 3] = Math.round(d[p + 3] * 0.5);
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  // Tight-trim transparent margins so feet align cleanly on GROUND_Y
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 24) {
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
  const assets = createEmptyAssets();

  const results = await Promise.allSettled([
    loadImage('./assets/bg_site.jpg'),
    loadImage('./assets/char_sova_faithful.webp'),
    loadImage('./assets/char_sova_plant_faithful.webp'),
    loadImage('./assets/char_brimstone_faithful.webp'),
    loadImage('./assets/char_reyna_cover.webp'),
    loadImage('./assets/obj_spike.jpg'),
    loadImage('./assets/cutin_sova_smug.webp'),
    loadImage('./assets/cutin_sova_shock.webp'),
    loadImage('./assets/cutin_ally_rage.webp'),
    loadImage('./assets/cutin_brim_taunt.webp'),
    loadImage('./assets/cutin_brim_fried.webp'),
  ]);

  if (results[0].status === 'fulfilled') assets.bgSite = results[0].value;
  if (results[1].status === 'fulfilled') assets.sova = prepareSprite(results[1].value, 600);
  if (results[2].status === 'fulfilled') assets.sovaPlant = prepareSprite(results[2].value, 600);
  if (results[3].status === 'fulfilled') assets.brimstone = prepareSprite(results[3].value, 600);
  if (results[4].status === 'fulfilled') assets.reyna = prepareSprite(results[4].value, 580);
  if (results[5].status === 'fulfilled') assets.spike = prepareSprite(results[5].value, 320);

  if (results[6].status === 'fulfilled') assets.cutIns.sova_smug = results[6].value;
  if (results[7].status === 'fulfilled') assets.cutIns.sova_shock = results[7].value;
  if (results[8].status === 'fulfilled') {
    assets.cutIns.ally_rage = results[8].value;
    assets.cutIns.ally_tk = results[8].value;
  }
  if (results[9].status === 'fulfilled') assets.cutIns.brim_taunt = results[9].value;
  if (results[10].status === 'fulfilled') assets.cutIns.brim_fried = results[10].value;

  assets.loaded = true;
  return assets;
}
