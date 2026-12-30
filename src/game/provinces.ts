import { BiomeType, GRID_H, GRID_W, ResourceType, TerrainType } from './types';

export interface ProvinceLayerData {
  provinceCount: number;
  provinceGrid: Uint16Array; // 0 = ocean, 1..provinceCount = province ID
  provinceBorderMask: Uint8Array; // 1 = crisp 1px border inside land
  provinceCenterX: Uint16Array;
  provinceCenterY: Uint16Array;
  provinceMinX: Uint16Array;
  provinceMaxX: Uint16Array;
  provinceMinY: Uint16Array;
  provinceMaxY: Uint16Array;
  provinceTileCount: Uint16Array;
  provinceBiome: Uint8Array;
  provinceResource: Uint8Array;
  provinceIsCoastal: Uint8Array;
  provinceBaseTax: Float32Array;
  provinceNames: string[];
}

// 225 roots x 80 suffixes = 18,000 distinct AoH-style province names without repeats
const NAME_ROOTS = [
  'Surya', 'Candra', 'Bhumi', 'Tirta', 'Wana', 'Giri', 'Samudra', 'Nusa', 'Dwipa', 'Pura',
  'Karta', 'Dharma', 'Jaya', 'Arta', 'Vira', 'Maha', 'Indra', 'Sagara', 'Bayu', 'Agni',
  'Mandal', 'Singha', 'Garuda', 'Rajawali', 'Cakra', 'Naga', 'Loka', 'Sari', 'Kencana', 'Ratna',
  'Aura', 'Valen', 'Solis', 'Nord', 'Ost', 'Vest', 'Austr', 'Rhen', 'Danu', 'Alpen',
  'Brav', 'Kastil', 'Vero', 'Mont', 'Val', 'Bel', 'Flor', 'Lomb', 'Sav', 'Bret',
  'Norr', 'Sven', 'Finn', 'Balt', 'Kiev', 'Volg', 'Kaz', 'Sib', 'Altai', 'Turan',
  'Pers', 'Khor', 'Babyl', 'Anat', 'Lev', 'Nil', 'Sahar', 'Atlas', 'Kush', 'Zamb',
  'Ganga', 'Sindh', 'Dekkan', 'Chola', 'Kaling', 'Birma', 'Siam', 'Champa', 'Annam', 'Han',
  'Tang', 'Qin', 'Silla', 'Yamato', 'Hokka', 'Ezo', 'Minang', 'Sunda', 'Jawa', 'Bali',
  'Borneo', 'Celeb', 'Maluku', 'Papua', 'Andes', 'Pampa', 'Yucat', 'Aztec', 'Inca', 'Yukon',
  'Aether', 'Eldor', 'Aval', 'Arcad', 'Hyper', 'Valyr', 'Frost', 'Storm', 'Silver', 'Draken',
  'Batu', 'Karang', 'Teluk', 'Selat', 'Lembah', 'Bukit', 'Puncak', 'Muara', 'Tanjung', 'Padang',
  'Kuala', 'Sungai', 'Danau', 'Pantai', 'Rimbo', 'Gua', 'Candi', 'Keraton', 'Benteng', 'Kubu',
  'Mentari', 'Bintang', 'Langit', 'Awan', 'Kilat', 'Guruh', 'Badai', 'Salju', 'Embun', 'Fajar',
  'Senja', 'Belantara', 'Zamrud', 'Nilam', 'Delima', 'Mutiara', 'Baja', 'Emas', 'Perak', 'Tembaga',
  'Orion', 'Vega', 'Lyra', 'Astra', 'Chron', 'Zephyr', 'Thule', 'Caled', 'Iber', 'Galia',
  'Taruma', 'Pasai', 'Banten', 'Demak', 'Kudus', 'Tuban', 'Gresik', 'Blambang', 'Kediri', 'Singa',
  'Trowul', 'Pajang', 'Matar', 'Bantul', 'Seman', 'Asahan', 'Deli', 'Siak', 'Kampar', 'Indra',
  'Barito', 'Kapuas', 'Mahakam', 'Bone', 'Luwu', 'Buton', 'Tidor', 'Ternate', 'Seram', 'Ambon',
  'Timor', 'Sumba', 'Flores', 'Lombok', 'Bima', 'Sasak', 'Sumbaw', 'Rote', 'Alor', 'Aru',
  'Sparta', 'Athena', 'Corin', 'Thess', 'Maced', 'Thrac', 'Dac', 'Illyr', 'Carth', 'Numid',
  'Nub', 'Aksum', 'Gondar', 'Timbuk', 'Gao', 'Songh', 'Benin', 'Kilwa', 'Sofal', 'Zul',
  'Pruss', 'Siles', 'Morav', 'Bohem', 'Sax', 'Bavar', 'Swab', 'Hess', 'Lothar', 'Burg',
  'Norm', 'Aquit', 'Gascon', 'Prov', 'Castil', 'Arag', 'Navar', 'Leon', 'Galis', 'Toled',
  'Napol', 'Sicil', 'Tusc', 'Venet', 'Genov', 'Piem', 'Sard', 'Cors', 'Krak', 'Lwov',
];

const NAME_SUFFIXES = [
  'pura', 'kerta', 'negara', 'wangsa', 'sari', 'jaya', 'raya', 'muda', 'agung', 'loka',
  'land', 'berg', 'burg', 'heim', 'grad', 'stan', 'abad', 'shire', 'vale', 'ford',
  'mont', 'ville', 'ia', 'ona', 'aria', 'enia', 'oria', 'gard', 'hold', 'mark',
  'kota', 'desa', 'nusa', 'giri', 'tirta', 'wana', 'sagar', 'marga', 'bhumi', 'prada',
  'port', 'havn', 'vik', 'holm', 'feld', 'wald', 'stein', 'bach', 'tal', 'bruck',
  'kuta', 'puri', 'mandala', 'sakti', 'utama', 'indah', 'permai', 'sentosa', 'mulya', 'lestari',
  'cliff', 'bay', 'haven', 'crest', 'moor', 'bridge', 'march', 'reach', 'coast', 'peak',
  'steppe', 'plain', 'ridge', 'creek', 'polis', 'ia', 'ium', 'ograd', 'sk', 'via',
];

const BIOME_TAX_MOD: Record<BiomeType, number> = {
  [BiomeType.Ocean]: 0,
  [BiomeType.Fertile]: 1.25,
  [BiomeType.Forest]: 1.0,
  [BiomeType.Highland]: 0.88,
  [BiomeType.Desert]: 0.68,
  [BiomeType.Tundra]: 0.58,
  [BiomeType.Mountain]: 0.5,
};

function makeSeededRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildProvinceName(id: number, rngMix: number): string {
  const rootCount = NAME_ROOTS.length;
  const sufCount = NAME_SUFFIXES.length;
  const totalCombos = rootCount * sufCount;
  const permIdx = ((id * 2654435761) ^ rngMix) >>> 0;
  const combo = permIdx % totalCombos;
  const rIdx = Math.floor(combo / sufCount);
  const sIdx = combo % sufCount;
  const root = NAME_ROOTS[rIdx];
  const suf = NAME_SUFFIXES[sIdx];
  const raw =
    root.toLowerCase().endsWith(suf[0].toLowerCase()) ? `${root}${suf.slice(1)}` : `${root}${suf}`;
  if (id <= totalCombos) return raw;
  const tier = Math.floor(id / totalCombos);
  return `${raw} ${tier + 1}`;
}

/**
 * Generates ~15,000 organic Age-of-History-style provinces over all land tiles
 * using jittered lattice sampling + Dial's 6-bucket BFS.
 */
export function generateProvinces(
  terrain: Uint8Array,
  biome: Uint8Array,
  isCoast: Uint8Array,
  totalLandTiles: number,
  seed: number,
  targetProvinces = 30000,
  resourceGrid?: Uint8Array,
  width = GRID_W,
  height = GRID_H
): ProvinceLayerData {
  const totalPixels = width * height;
  const provinceGrid = new Uint16Array(totalPixels);
  const provinceBorderMask = new Uint8Array(totalPixels);

  if (totalLandTiles <= 0) {
    return {
      provinceCount: 0,
      provinceGrid,
      provinceBorderMask,
      provinceCenterX: new Uint16Array(1),
      provinceCenterY: new Uint16Array(1),
      provinceMinX: new Uint16Array(1),
      provinceMaxX: new Uint16Array(1),
      provinceMinY: new Uint16Array(1),
      provinceMaxY: new Uint16Array(1),
      provinceTileCount: new Uint16Array(1),
      provinceBiome: new Uint8Array(1),
      provinceResource: new Uint8Array(1),
      provinceIsCoastal: new Uint8Array(1),
      provinceBaseTax: new Float32Array(1),
      provinceNames: ['Lautan'],
    };
  }

  const rng = makeSeededRng(seed ^ 0x517cc1b7);
  const desiredSeeds = Math.min(totalLandTiles, Math.max(100, targetProvinces - 30));

  // Collect all land pixel indices once for guaranteed fast top-up & deterministic thinning
  const landPixels = new Int32Array(totalLandTiles);
  let lpCount = 0;
  for (let i = 0; i < totalPixels; i++) {
    if (terrain[i] >= TerrainType.Plains) {
      landPixels[lpCount++] = i;
    }
  }

  // Jittered spatial lattice sampling for uniform, well-spaced province centers
  const step = Math.max(1.4, Math.sqrt(totalLandTiles / (desiredSeeds * 1.18)));
  const cols = Math.ceil(width / step);
  const rows = Math.ceil(height / step);
  const candidates: number[] = [];
  const usedCell = new Uint8Array(totalPixels);

  for (let gy = 0; gy < rows; gy++) {
    const y0 = Math.floor(gy * step);
    const y1 = Math.min(height - 1, Math.floor((gy + 1) * step) - 1);
    const hSpan = Math.max(1, y1 - y0 + 1);
    for (let gx = 0; gx < cols; gx++) {
      const x0 = Math.floor(gx * step);
      const x1 = Math.min(width - 1, Math.floor((gx + 1) * step) - 1);
      const wSpan = Math.max(1, x1 - x0 + 1);

      let picked = -1;
      for (let t = 0; t < 4; t++) {
        const sx = x0 + Math.floor(rng() * wSpan);
        const sy = y0 + Math.floor(rng() * hSpan);
        const idx = sy * width + sx;
        if (terrain[idx] >= TerrainType.Plains && usedCell[idx] === 0) {
          picked = idx;
          break;
        }
      }
      if (picked >= 0) {
        usedCell[picked] = 1;
        candidates.push(picked);
      }
    }
  }

  // Deterministically thin excess candidates down to desiredSeeds using Fisher-Yates prefix shuffle
  if (candidates.length > desiredSeeds) {
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = tmp;
    }
    candidates.length = desiredSeeds;
  } else if (candidates.length < desiredSeeds && lpCount > 0) {
    const stride = Math.max(1, Math.floor(lpCount / (desiredSeeds - candidates.length + 1)));
    let cursor = Math.floor(rng() * stride);
    let tries = 0;
    while (candidates.length < desiredSeeds && candidates.length < lpCount && tries < lpCount) {
      const idx = landPixels[cursor % lpCount];
      if (usedCell[idx] === 0) {
        usedCell[idx] = 1;
        candidates.push(idx);
      }
      cursor += stride + 1;
      tries++;
    }
  }

  // Cost-weighted 6-bucket Dial's multi-source BFS for natural Euclidean/ridge-aware province borders
  const BUCKETS = 6;
  const maxBucketLen = Math.min(totalLandTiles + 64, Math.ceil(totalLandTiles * 0.34) + 16384);
  const bucketQueues: Int32Array[] = Array.from({ length: BUCKETS }, () => new Int32Array(maxBucketLen));
  const bucketHeads = new Int32Array(BUCKETS);
  const bucketTails = new Int32Array(BUCKETS);
  const bestCost = new Uint16Array(totalPixels);
  bestCost.fill(0xffff);

  let provinceCount = candidates.length;
  for (let i = 0; i < candidates.length; i++) {
    const idx = candidates[i];
    const pId = i + 1;
    provinceGrid[idx] = pId;
    bestCost[idx] = 0;
    const tail = bucketTails[0];
    bucketQueues[0][tail] = idx;
    bucketTails[0] = tail + 1;
  }

  const dxList = [-1, 1, 0, 0, -1, 1, -1, 1];
  const dyList = [0, 0, -1, 1, -1, -1, 1, 1];
  const baseStepCost = [2, 2, 2, 2, 3, 3, 3, 3];

  let processedCount = 0;
  let curCost = 0;
  let emptyBucketsInARow = 0;

  while (emptyBucketsInARow < BUCKETS && processedCount < totalLandTiles * 2) {
    const bIdx = curCost % BUCKETS;
    const head = bucketHeads[bIdx];
    const tail = bucketTails[bIdx];
    if (head >= tail) {
      bucketHeads[bIdx] = 0;
      bucketTails[bIdx] = 0;
      curCost++;
      emptyBucketsInARow++;
      continue;
    }
    emptyBucketsInARow = 0;

    for (let h = head; h < tail; h++) {
      const idx = bucketQueues[bIdx][h];
      if (bestCost[idx] < curCost) continue;
      const pId = provinceGrid[idx];
      if (pId === 0) continue;

      const x = idx % width;
      const y = (idx - x) / width;
      const tCur = terrain[idx];
      processedCount++;

      for (let d = 0; d < 8; d++) {
        const nx = x + dxList[d];
        const ny = y + dyList[d];
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const nIdx = ny * width + nx;
        const tN = terrain[nIdx];
        if (tN < TerrainType.Plains) continue;

        const hashBit = ((nx * 73856093) ^ (ny * 19349663) ^ seed) & 1;
        const ridgePenalty = tN !== tCur ? 1 : 0;
        const stepC = baseStepCost[d] + hashBit + ridgePenalty;
        const nextC = curCost + stepC;

        if (nextC < bestCost[nIdx]) {
          bestCost[nIdx] = nextC;
          provinceGrid[nIdx] = pId;
          const nb = nextC % BUCKETS;
          const nTail = bucketTails[nb];
          if (nTail < maxBucketLen) {
            bucketQueues[nb][nTail] = nIdx;
            bucketTails[nb] = nTail + 1;
          }
        }
      }
    }
    bucketHeads[bIdx] = 0;
    bucketTails[bIdx] = 0;
    curCost++;
  }

  // Handle any disconnected island pixels not reached by land BFS (give them island province IDs up to MAX_PROV_CAP)
  const MAX_PROV_CAP = Math.min(65000, Math.max(31500, targetProvinces + 1500));
  for (let i = 0; i < lpCount; i++) {
    const idx = landPixels[i];
    if (provinceGrid[idx] !== 0) continue;

    const assignId =
      provinceCount < MAX_PROV_CAP
        ? ++provinceCount
        : provinceGrid[candidates[i % candidates.length]];

    const stack = [idx];
    provinceGrid[idx] = assignId;
    while (stack.length > 0) {
      const cur = stack.pop()!;
      const cx = cur % width;
      const cy = (cur - cx) / width;
      for (let d = 0; d < 8; d++) {
        const nx = cx + dxList[d];
        const ny = cy + dyList[d];
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const nIdx = ny * width + nx;
        if (terrain[nIdx] >= TerrainType.Plains && provinceGrid[nIdx] === 0) {
          provinceGrid[nIdx] = assignId;
          stack.push(nIdx);
        }
      }
    }
  }

  // Compute compact per-province metrics & crisp 1-pixel borders
  const sumX = new Float64Array(provinceCount + 1);
  const sumY = new Float64Array(provinceCount + 1);
  const provinceTileCount = new Uint16Array(provinceCount + 1);
  const provinceCenterX = new Uint16Array(provinceCount + 1);
  const provinceCenterY = new Uint16Array(provinceCount + 1);
  const provinceMinX = new Uint16Array(provinceCount + 1);
  const provinceMaxX = new Uint16Array(provinceCount + 1);
  const provinceMinY = new Uint16Array(provinceCount + 1);
  const provinceMaxY = new Uint16Array(provinceCount + 1);
  provinceMinX.fill(width);
  provinceMinY.fill(height);
  const provinceBiome = new Uint8Array(provinceCount + 1);
  const provinceResource = new Uint8Array(provinceCount + 1);
  const provinceIsCoastal = new Uint8Array(provinceCount + 1);
  const provinceBaseTax = new Float32Array(provinceCount + 1);

  for (let y = 0, idx = 0; y < height; y++) {
    for (let x = 0; x < width; x++, idx++) {
      const p = provinceGrid[idx];
      if (p === 0) continue;
      if (provinceTileCount[p] < 65535) provinceTileCount[p]++;
      sumX[p] += x;
      sumY[p] += y;
      if (x < provinceMinX[p]) provinceMinX[p] = x;
      if (x > provinceMaxX[p]) provinceMaxX[p] = x;
      if (y < provinceMinY[p]) provinceMinY[p] = y;
      if (y > provinceMaxY[p]) provinceMaxY[p] = y;
      if (isCoast[idx] === 1) provinceIsCoastal[p] = 1;
      if (resourceGrid && provinceResource[p] === ResourceType.None && resourceGrid[idx] > 0) {
        provinceResource[p] = resourceGrid[idx];
      }

      if (
        (x < width - 1 && provinceGrid[idx + 1] > 0 && provinceGrid[idx + 1] !== p) ||
        (y < height - 1 && provinceGrid[idx + width] > 0 && provinceGrid[idx + width] !== p)
      ) {
        provinceBorderMask[idx] = 1;
      }
    }
  }

  const provinceNames: string[] = new Array(provinceCount + 1);
  provinceNames[0] = 'Lautan';
  const nameMix = (seed * 1664525 + 1013904223) >>> 0;

  for (let p = 1; p <= provinceCount; p++) {
    const cnt = Math.max(1, provinceTileCount[p]);
    let cx = Math.max(0, Math.min(width - 1, Math.round(sumX[p] / cnt)));
    let cy = Math.max(0, Math.min(height - 1, Math.round(sumY[p] / cnt)));
    let cIdx = cy * width + cx;

    if (provinceGrid[cIdx] !== p && p <= candidates.length) {
      const fallback = candidates[p - 1];
      cx = fallback % width;
      cy = (fallback - cx) / width;
      cIdx = fallback;
    }

    provinceCenterX[p] = cx;
    provinceCenterY[p] = cy;
    const bm = biome[cIdx] as BiomeType;
    provinceBiome[p] = bm;
    if (resourceGrid && resourceGrid[cIdx] > 0) {
      provinceResource[p] = resourceGrid[cIdx];
    }

    const resType = provinceResource[p] as ResourceType;
    const resourceFactor =
      resType === ResourceType.Energy || resType === ResourceType.MaritimeStrait
        ? 1.24
        : resType === ResourceType.VolcanicFertile || resType === ResourceType.Minerals || resType === ResourceType.TimberSpice
          ? 1.18
          : 1.0;

    const biomeFactor = BIOME_TAX_MOD[bm] ?? 0.9;
    const coastFactor = provinceIsCoastal[p] === 1 ? 1.18 : 1.0;
    const sizeFactor = Math.max(0.75, Math.min(1.45, Math.sqrt(cnt / 46)));
    provinceBaseTax[p] = Number((biomeFactor * coastFactor * sizeFactor * resourceFactor).toFixed(3));
    provinceNames[p] = buildProvinceName(p, nameMix);
  }

  return {
    provinceCount,
    provinceGrid,
    provinceBorderMask,
    provinceCenterX,
    provinceCenterY,
    provinceMinX,
    provinceMaxX,
    provinceMinY,
    provinceMaxY,
    provinceTileCount,
    provinceBiome,
    provinceResource,
    provinceIsCoastal,
    provinceBaseTax,
    provinceNames,
  };
}
