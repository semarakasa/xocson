import { generateProvinces, ProvinceLayerData } from './provinces';
import { BiomeType, getMapDimensions, MapId, ResourceType, TerrainType } from './types';
import { WORLD_EXACT_H, WORLD_EXACT_RLE_B64, WORLD_EXACT_W } from './worldMapData';

export interface GeneratedMap extends ProvinceLayerData {
  id: MapId;
  name: string;
  width: number;
  height: number;
  terrain: Uint8Array; // TerrainType
  biome: Uint8Array; // BiomeType
  resource: Uint8Array; // ResourceType
  elevation: Float32Array; // 0..1
  totalLandTiles: number;
  isCoast: Uint8Array; // 1 if land cell touches water
  baseTerrainRgba: Uint8ClampedArray; // OpenFront-style cartographic terrain + bathymetry
}

export const MAP_OPTIONS: Array<{ id: MapId; name: string; desc: string; fantasy?: boolean }> = [
  { id: 'world', name: 'Peta Dunia Khusus', desc: 'Dunia nyata 30.000 provinsi dengan iklim & SDA asli' },
  {
    id: 'aetheria',
    name: 'Kepulauan Aetheria',
    desc: 'Fantasi · Kepulauan vulkanik, laguna & selat strategis',
    fantasy: true,
  },
  {
    id: 'eldoria',
    name: 'Benua Kembar Eldoria',
    desc: 'Fantasi · Dua benua purba & lembah sungai subur',
    fantasy: true,
  },
  {
    id: 'europe',
    name: 'Lembah Nordia & Fjorden',
    desc: 'Fantasi · Semenanjung gletser, fjord & laut pedalaman',
    fantasy: true,
  },
  {
    id: 'nusantara',
    name: 'Kepulauan Tropika Mistis',
    desc: 'Fantasi · Zamrud khatulistiwa & selat niaga rempah',
    fantasy: true,
  },
  {
    id: 'americas',
    name: 'Dunia Baru Aurelia',
    desc: 'Fantasi · Rimba tropis, ngarai & pegunungan panjang',
    fantasy: true,
  },
  {
    id: 'east_asia',
    name: 'Kekaisaran Solaria Timur',
    desc: 'Fantasi · Gurun emas, delta sungai & busur pulau',
    fantasy: true,
  },
  {
    id: 'pangaea',
    name: 'Superbenua Pangea Purba',
    desc: 'Fantasi · Daratan raksasa, palung & danau pedalaman',
    fantasy: true,
  },
];

export function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoiseTables(seed: number) {
  const rng = createRng(seed);
  const perm = new Uint8Array(512);
  const vals = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    perm[i] = i;
    vals[i] = rng();
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = perm[i];
    perm[i] = perm[j];
    perm[j] = tmp;
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  return { perm, vals };
}

function sampleFbm(
  perm: Uint8Array,
  vals: Float32Array,
  x: number,
  y: number,
  octaves: number
): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const fx = x * freq;
    const fy = y * freq;
    const ix = fx >= 0 ? fx | 0 : Math.floor(fx);
    const iy = fy >= 0 ? fy | 0 : Math.floor(fy);
    const xi = ix & 255;
    const yi = iy & 255;
    const tx = fx - ix;
    const ty = fy - iy;
    const xf = tx * tx * (3 - 2 * tx);
    const yf = ty * ty * (3 - 2 * ty);
    const p0 = perm[xi];
    const p1 = perm[xi + 1];
    const v00 = vals[perm[p0 + yi]];
    const v10 = vals[perm[p1 + yi]];
    const v01 = vals[perm[p0 + yi + 1]];
    const v11 = vals[perm[p1 + yi + 1]];
    const top = v00 + (v10 - v00) * xf;
    const bot = v01 + (v11 - v01) * xf;
    sum += amp * (top + (bot - top) * yf);
    norm += amp;
    amp *= 0.5;
    freq *= 2.07;
  }
  return sum / norm;
}

const EXP_LUT_SIZE = 1024;
const EXP_LUT_MAX_D2 = 3.6;
const EXP_LUT_SCALE = (EXP_LUT_SIZE - 1) / EXP_LUT_MAX_D2;
const EXP_LUT = new Float32Array(EXP_LUT_SIZE);
for (let i = 0; i < EXP_LUT_SIZE; i++) {
  EXP_LUT[i] = Math.exp(-(i / EXP_LUT_SCALE) * 1.48);
}

interface Blob {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  weight: number;
  rot?: number;
}

interface PreparedBlob {
  cx: number;
  cy: number;
  invRx2: number;
  invRy2: number;
  weight: number;
  cos: number;
  sin: number;
  hasRot: boolean;
  boundX: number;
  boundY: number;
}

function prepareBlobs(blobs: Blob[]): PreparedBlob[] {
  return blobs.map((b) => {
    const hasRot = !!b.rot;
    const cos = hasRot ? Math.cos(b.rot!) : 1;
    const sin = hasRot ? Math.sin(b.rot!) : 0;
    const maxR = Math.max(b.rx, b.ry) * 1.92;
    return {
      cx: b.cx,
      cy: b.cy,
      invRx2: 1 / (b.rx * b.rx),
      invRy2: 1 / (b.ry * b.ry),
      weight: b.weight,
      cos,
      sin,
      hasRot,
      boundX: hasRot ? maxR : b.rx * 1.92,
      boundY: hasRot ? maxR : b.ry * 1.92,
    };
  });
}

function evalBlobsFast(nx: number, ny: number, blobs: PreparedBlob[]): number {
  let h = 0;
  for (let i = 0; i < blobs.length; i++) {
    const b = blobs[i];
    let dx = nx - b.cx;
    if (dx > b.boundX || dx < -b.boundX) continue;
    let dy = ny - b.cy;
    if (dy > b.boundY || dy < -b.boundY) continue;
    if (b.hasRot) {
      const rx = dx * b.cos - dy * b.sin;
      const ry = dx * b.sin + dy * b.cos;
      dx = rx;
      dy = ry;
    }
    const d2 = dx * dx * b.invRx2 + dy * dy * b.invRy2;
    if (d2 < EXP_LUT_MAX_D2) {
      h += b.weight * EXP_LUT[(d2 * EXP_LUT_SCALE) | 0];
    }
  }
  return h;
}

// FrontWars Fantasy Map 1: Kepulauan Aetheria (ring of mythic islands, central Citadel & narrow straits)
const AETHERIA_BLOBS: Blob[] = [
  // Central Dragon Citadel Island
  { cx: 0.5, cy: 0.5, rx: 0.145, ry: 0.155, weight: 1.04 },
  { cx: 0.5, cy: 0.5, rx: 0.042, ry: 0.045, weight: -0.62 }, // Inner mystic caldera lake
  // Northern Frosthaven Crescent
  { cx: 0.34, cy: 0.21, rx: 0.14, ry: 0.088, weight: 0.94, rot: -0.25 },
  { cx: 0.62, cy: 0.2, rx: 0.16, ry: 0.092, weight: 0.96, rot: 0.22 },
  // Western Emerald Archipelago & Reefs
  { cx: 0.18, cy: 0.44, rx: 0.11, ry: 0.16, weight: 0.94, rot: 0.15 },
  { cx: 0.22, cy: 0.72, rx: 0.125, ry: 0.11, weight: 0.9, rot: -0.3 },
  // Eastern Sunstone Reach
  { cx: 0.81, cy: 0.43, rx: 0.115, ry: 0.165, weight: 0.95, rot: -0.18 },
  { cx: 0.78, cy: 0.73, rx: 0.12, ry: 0.105, weight: 0.9, rot: 0.32 },
  // Southern Crown Atoll & Twin Bridges
  { cx: 0.49, cy: 0.82, rx: 0.165, ry: 0.085, weight: 0.93 },
  { cx: 0.36, cy: 0.48, rx: 0.045, ry: 0.032, weight: 0.76 }, // West strait stepping island
  { cx: 0.64, cy: 0.51, rx: 0.045, ry: 0.034, weight: 0.76 }, // East strait stepping island
  { cx: 0.5, cy: 0.31, rx: 0.035, ry: 0.045, weight: 0.74 }, // North gate island
];

// FrontWars Fantasy Map 2: Kerajaan Eldoria (Twin Fantasy Continents + Dragon Spine + Kraken Channel)
const ELDORIA_BLOBS: Blob[] = [
  // Western Continent: Sylvan & Highlands
  { cx: 0.24, cy: 0.28, rx: 0.16, ry: 0.17, weight: 0.98, rot: -0.15 },
  { cx: 0.2, cy: 0.56, rx: 0.145, ry: 0.18, weight: 0.96, rot: 0.2 },
  { cx: 0.31, cy: 0.78, rx: 0.135, ry: 0.115, weight: 0.92, rot: -0.25 },
  { cx: 0.15, cy: 0.44, rx: 0.055, ry: 0.06, weight: -0.58 }, // Moonbay carve
  // Land Bridge North + Kraken Strait Isles
  { cx: 0.49, cy: 0.22, rx: 0.125, ry: 0.052, weight: 0.84, rot: 0.05 }, // Northern Dragon Bridge
  { cx: 0.48, cy: 0.54, rx: 0.055, ry: 0.065, weight: 0.84 }, // Kraken's Eye Isle
  { cx: 0.52, cy: 0.78, rx: 0.078, ry: 0.05, weight: 0.8 }, // Southern Corsair Isles
  // Eastern Continent: Sunfire Empire & Imperial Plains
  { cx: 0.74, cy: 0.26, rx: 0.165, ry: 0.155, weight: 0.98, rot: 0.18 },
  { cx: 0.77, cy: 0.54, rx: 0.155, ry: 0.17, weight: 0.97, rot: -0.12 },
  { cx: 0.72, cy: 0.8, rx: 0.14, ry: 0.11, weight: 0.93 },
  { cx: 0.83, cy: 0.42, rx: 0.05, ry: 0.045, weight: -0.55 }, // Inland Rift Sea
];

const EUROPE_BLOBS: Blob[] = [
  { cx: 0.145, cy: 0.72, rx: 0.088, ry: 0.095, weight: 0.96 },
  { cx: 0.31, cy: 0.54, rx: 0.105, ry: 0.112, weight: 0.96 },
  { cx: 0.44, cy: 0.48, rx: 0.115, ry: 0.11, weight: 0.96 },
  { cx: 0.59, cy: 0.46, rx: 0.125, ry: 0.135, weight: 0.98 },
  { cx: 0.21, cy: 0.33, rx: 0.045, ry: 0.086, weight: 0.88, rot: -0.18 },
  { cx: 0.13, cy: 0.34, rx: 0.023, ry: 0.036, weight: 0.8 },
  { cx: 0.43, cy: 0.165, rx: 0.105, ry: 0.095, weight: 0.9, rot: 0.34 },
  { cx: 0.61, cy: 0.175, rx: 0.075, ry: 0.088, weight: 0.88 },
  { cx: 0.485, cy: 0.275, rx: 0.055, ry: 0.055, weight: -0.58 },
  { cx: 0.465, cy: 0.72, rx: 0.03, ry: 0.115, weight: 0.88, rot: -0.36 },
  { cx: 0.62, cy: 0.69, rx: 0.078, ry: 0.098, weight: 0.9 },
  { cx: 0.79, cy: 0.39, rx: 0.17, ry: 0.23, weight: 0.98 },
  { cx: 0.84, cy: 0.78, rx: 0.118, ry: 0.072, weight: 0.88 },
  { cx: 0.72, cy: 0.64, rx: 0.072, ry: 0.046, weight: -0.62 },
  { cx: 0.46, cy: 0.835, rx: 0.27, ry: 0.074, weight: -0.65 },
  { cx: 0.3, cy: 0.945, rx: 0.26, ry: 0.068, weight: 0.88 },
];

const NUSANTARA_BLOBS: Blob[] = [
  { cx: 0.125, cy: 0.31, rx: 0.04, ry: 0.068, weight: 0.92, rot: -0.62 },
  { cx: 0.195, cy: 0.46, rx: 0.048, ry: 0.088, weight: 0.95, rot: -0.55 },
  { cx: 0.27, cy: 0.59, rx: 0.042, ry: 0.064, weight: 0.9, rot: -0.45 },
  { cx: 0.24, cy: 0.21, rx: 0.048, ry: 0.12, weight: 0.92, rot: -0.15 },
  { cx: 0.31, cy: 0.08, rx: 0.135, ry: 0.08, weight: 0.94 },
  { cx: 0.37, cy: 0.705, rx: 0.082, ry: 0.025, weight: 0.92, rot: 0.08 },
  { cx: 0.47, cy: 0.725, rx: 0.022, ry: 0.015, weight: 0.76 },
  { cx: 0.53, cy: 0.735, rx: 0.032, ry: 0.014, weight: 0.74 },
  { cx: 0.62, cy: 0.745, rx: 0.034, ry: 0.015, weight: 0.76, rot: -0.25 },
  { cx: 0.465, cy: 0.43, rx: 0.086, ry: 0.115, weight: 0.98, rot: 0.15 },
  { cx: 0.53, cy: 0.35, rx: 0.045, ry: 0.055, weight: 0.88 },
  { cx: 0.625, cy: 0.45, rx: 0.03, ry: 0.085, weight: 0.88, rot: 0.1 },
  { cx: 0.675, cy: 0.39, rx: 0.046, ry: 0.016, weight: 0.82 },
  { cx: 0.67, cy: 0.5, rx: 0.036, ry: 0.022, weight: 0.8, rot: 0.4 },
  { cx: 0.745, cy: 0.41, rx: 0.02, ry: 0.035, weight: 0.76 },
  { cx: 0.755, cy: 0.55, rx: 0.028, ry: 0.018, weight: 0.74 },
  { cx: 0.845, cy: 0.54, rx: 0.046, ry: 0.048, weight: 0.88 },
  { cx: 0.925, cy: 0.6, rx: 0.088, ry: 0.068, weight: 0.96, rot: 0.25 },
  { cx: 0.655, cy: 0.145, rx: 0.026, ry: 0.065, weight: 0.86, rot: -0.1 },
  { cx: 0.675, cy: 0.25, rx: 0.035, ry: 0.03, weight: 0.78 },
  { cx: 0.695, cy: 0.31, rx: 0.032, ry: 0.036, weight: 0.84 },
  { cx: 0.77, cy: 0.92, rx: 0.16, ry: 0.078, weight: 0.94 },
];

const AMERICAS_BLOBS: Blob[] = [
  { cx: 0.16, cy: 0.15, rx: 0.095, ry: 0.055, weight: 0.88 },
  { cx: 0.34, cy: 0.22, rx: 0.165, ry: 0.095, weight: 0.96 },
  { cx: 0.41, cy: 0.18, rx: 0.045, ry: 0.05, weight: -0.6 },
  { cx: 0.35, cy: 0.35, rx: 0.145, ry: 0.082, weight: 0.98 },
  { cx: 0.43, cy: 0.425, rx: 0.018, ry: 0.036, weight: 0.75 },
  { cx: 0.36, cy: 0.44, rx: 0.048, ry: 0.034, weight: -0.5 },
  { cx: 0.31, cy: 0.45, rx: 0.052, ry: 0.055, weight: 0.88, rot: -0.45 },
  { cx: 0.41, cy: 0.515, rx: 0.036, ry: 0.025, weight: 0.78, rot: -0.5 },
  { cx: 0.49, cy: 0.475, rx: 0.042, ry: 0.016, weight: 0.72 },
  { cx: 0.54, cy: 0.09, rx: 0.075, ry: 0.085, weight: 0.9, rot: 0.2 },
  { cx: 0.575, cy: 0.635, rx: 0.095, ry: 0.085, weight: 0.96 },
  { cx: 0.675, cy: 0.695, rx: 0.095, ry: 0.105, weight: 0.98, rot: -0.2 },
  { cx: 0.6, cy: 0.835, rx: 0.055, ry: 0.115, weight: 0.94, rot: 0.12 },
  { cx: 0.58, cy: 0.935, rx: 0.024, ry: 0.052, weight: 0.82 },
];

const EAST_ASIA_BLOBS: Blob[] = [
  { cx: 0.26, cy: 0.2, rx: 0.22, ry: 0.16, weight: 0.96 },
  { cx: 0.56, cy: 0.18, rx: 0.18, ry: 0.12, weight: 0.92 },
  { cx: 0.28, cy: 0.48, rx: 0.22, ry: 0.19, weight: 0.98 },
  { cx: 0.52, cy: 0.36, rx: 0.085, ry: 0.095, weight: 0.9 },
  { cx: 0.595, cy: 0.47, rx: 0.03, ry: 0.068, weight: 0.86, rot: 0.15 },
  { cx: 0.56, cy: 0.46, rx: 0.026, ry: 0.04, weight: -0.46 },
  { cx: 0.73, cy: 0.46, rx: 0.032, ry: 0.115, weight: 0.88, rot: 0.52 },
  { cx: 0.785, cy: 0.33, rx: 0.03, ry: 0.042, weight: 0.84 },
  { cx: 0.51, cy: 0.66, rx: 0.018, ry: 0.032, weight: 0.8 },
  { cx: 0.25, cy: 0.78, rx: 0.115, ry: 0.14, weight: 0.95 },
  { cx: 0.555, cy: 0.82, rx: 0.042, ry: 0.095, weight: 0.86, rot: -0.1 },
];

function classifyBiome(
  mapId: MapId,
  t: TerrainType,
  nx: number,
  ny: number,
  rawMoisture: number,
  rawTempNoise: number
): BiomeType {
  if (t <= TerrainType.CoastalWater) return BiomeType.Ocean;
  if (t === TerrainType.Mountain) return BiomeType.Mountain;
  if (t === TerrainType.Highlands) return BiomeType.Highland;

  // Stretch FBM from ~[0.35,0.65] to full [0,1] range for rich natural climate variation
  const moisture = Math.max(0, Math.min(1, (rawMoisture - 0.5) * 2.5 + 0.5));
  const tempNoise = Math.max(0, Math.min(1, (rawTempNoise - 0.5) * 2.5 + 0.5));

  // Continent-scale organic curving latitude/longitude (zero straight stripes!)
  const coastWave = Math.sin(nx * 13.0 + ny * 4.5) * 0.032 + Math.cos(nx * 21.0 - ny * 6.0) * 0.018;
  const wNy = ny + (tempNoise - 0.5) * 0.14 + (moisture - 0.5) * 0.06 + coastWave;
  const wNx = nx + (moisture - 0.5) * 0.1 + (tempNoise - 0.5) * 0.05;

  if (mapId === 'world') {
    if (wNy < 0.21 || wNy > 0.84) {
      return BiomeType.Tundra;
    }
    // Elliptical Sahara/Arabia, Gobi/Central Asia, Australian Outback, Sonora arid zones
    const dSahara = Math.hypot((wNx - 0.53) / 0.135, (wNy - 0.375) / 0.088);
    const dGobi = Math.hypot((wNx - 0.72) / 0.105, (wNy - 0.315) / 0.064);
    const dOutback = Math.hypot((wNx - 0.835) / 0.075, (wNy - 0.71) / 0.068);
    const dSonora = Math.hypot((wNx - 0.19) / 0.065, (wNy - 0.385) / 0.062);
    if (
      (dSahara < 1.0 || dGobi < 1.0 || dOutback < 1.0 || dSonora < 1.0) &&
      moisture < 0.72
    ) {
      return BiomeType.Desert;
    }
    // Indonesia & Maritime SE Asia: volcanic fertile islands (Java/Sumatra/Bali) + tropical rainforests (Borneo/Papua)
    if (wNx > 0.76 && wNx < 0.91 && wNy > 0.50 && wNy < 0.64) {
      if (wNy > 0.56 || moisture < 0.62) return BiomeType.Fertile;
      return BiomeType.Forest;
    }
    // Tropical rainforests (Amazon, Congo, SE Asia)
    if (wNy > 0.44 && wNy < 0.64 && moisture > 0.48) {
      return BiomeType.Forest;
    }
    if (wNy < 0.28 && tempNoise < 0.52) {
      return BiomeType.Forest; // Boreal taiga
    }
    return moisture > 0.68 ? BiomeType.Forest : BiomeType.Fertile;
  }

  if (mapId === 'nusantara') {
    // Volcanic fertile arc (Sumatra barat, Jawa, Bali, Sulawesi selatan) & tropical spice rainforests (Borneo, Papua)
    if (ny > 0.64 || moisture < 0.57) return BiomeType.Fertile;
    return BiomeType.Forest;
  }
  if (mapId === 'europe') {
    if (wNy < 0.23) return BiomeType.Tundra;
    if (wNy > 0.76 && moisture < 0.58) return BiomeType.Desert;
    if (moisture > 0.62) return BiomeType.Forest;
    return BiomeType.Fertile;
  }
  if (mapId === 'americas') {
    if (wNy < 0.2 || wNy > 0.91) return BiomeType.Tundra;
    if (wNy > 0.55 && wNy < 0.75 && moisture > 0.46) return BiomeType.Forest;
    if (Math.hypot((wNx - 0.24) / 0.13, (wNy - 0.42) / 0.075) < 1 && moisture < 0.52) {
      return BiomeType.Desert;
    }
    return BiomeType.Fertile;
  }
  if (mapId === 'east_asia') {
    if (wNy < 0.17) return BiomeType.Tundra;
    if (Math.hypot((wNx - 0.25) / 0.19, (wNy - 0.32) / 0.11) < 1 && moisture < 0.56) {
      return BiomeType.Desert;
    }
    if (wNy > 0.68 && moisture > 0.48) return BiomeType.Forest;
    return BiomeType.Fertile;
  }
  if (mapId === 'aetheria') {
    if (wNy < 0.20) return BiomeType.Tundra;
    if (Math.hypot((wNx - 0.8) / 0.16, (wNy - 0.7) / 0.16) < 1 && moisture < 0.62) {
      return BiomeType.Desert;
    }
    if (moisture > 0.56) return BiomeType.Forest;
    return BiomeType.Fertile;
  }
  if (mapId === 'eldoria') {
    if (wNy < 0.19) return BiomeType.Tundra;
    if (Math.hypot((wNx - 0.74) / 0.19, (wNy - 0.7) / 0.17) < 1 && moisture < 0.62) {
      return BiomeType.Desert;
    }
    if (wNx < 0.44 && wNy > 0.44 && moisture > 0.46) return BiomeType.Forest;
    return BiomeType.Fertile;
  }
  // Pangaea
  if (wNy < 0.16 || wNy > 0.85) return BiomeType.Tundra;
  if (moisture < 0.32) return BiomeType.Desert;
  if (moisture > 0.62) return BiomeType.Forest;
  return BiomeType.Fertile;
}

function classifyRealWorldResource(
  mapId: MapId,
  t: TerrainType,
  bm: BiomeType,
  nx: number,
  ny: number,
  el: number,
  isCoastFlag: number,
  rawResNoise: number
): ResourceType {
  if (t <= TerrainType.CoastalWater) return ResourceType.None;
  const rn = Math.max(0, Math.min(1, (rawResNoise - 0.5) * 2.4 + 0.5));
  const waveX = nx + (rn - 0.5) * 0.035;
  const waveY = ny + (rn - 0.5) * 0.03;

  if (mapId === 'world') {
    // 1. Indonesia & Maritime SE Asia (ultra-rich real-world geography: volcanic Java, Malaka trade strait, Borneo/Sumatra oil, Sulawesi/Papua nickel & gold, Maluku spice)
    if (nx >= 0.76 && nx <= 0.91 && ny >= 0.49 && ny <= 0.64) {
      if (isCoastFlag === 1 && nx <= 0.81 && ny <= 0.57) return ResourceType.MaritimeStrait; // Selat Malaka
      if (ny >= 0.57 && nx <= 0.86) return ResourceType.VolcanicFertile; // Jawa, Bali, Nusa Tenggara, Lampung
      if (nx >= 0.84 && ny >= 0.53 && ny <= 0.61) {
        return rn > 0.44 ? ResourceType.Minerals : ResourceType.TimberSpice; // Sulawesi Nikel, Maluku Rempah & Papua Emas/Tembaga
      }
      if (rn < 0.38) return ResourceType.Energy; // Minyak & Batu Bara Sumatra/Kalimantan Timur
      if (rn < 0.7) return ResourceType.TimberSpice; // Kayu & Rempah Tropis
      return ResourceType.VolcanicFertile;
    }
    // 2. Middle East / Persian Gulf & Nile Delta
    if (waveX >= 0.55 && waveX <= 0.67 && waveY >= 0.31 && waveY <= 0.45) {
      if (waveX <= 0.575 && waveY >= 0.35 && waveY <= 0.40) return ResourceType.VolcanicFertile; // Lembah Nil
      if (isCoastFlag === 1 && waveX >= 0.61 && waveY >= 0.38) return ResourceType.MaritimeStrait; // Selat Hormuz
      if (rn > 0.22) return ResourceType.Energy; // Minyak & Gas Timur Tengah
    }
    // 3. Europe & Mediterranean
    if (waveX >= 0.44 && waveX <= 0.62 && waveY >= 0.14 && waveY <= 0.31) {
      if (isCoastFlag === 1 && (waveX <= 0.50 || waveY >= 0.26)) return ResourceType.MaritimeStrait; // Inggris, Gibraltar, Mediterania
      if (bm === BiomeType.Highland || t === TerrainType.Mountain || waveY < 0.21) {
        return rn > 0.45 ? ResourceType.Minerals : ResourceType.TimberSpice; // Ruhr, Alpen, Skandinavia
      }
      if (waveX >= 0.50 && waveX <= 0.55 && waveY <= 0.22) return ResourceType.Energy; // Laut Utara / Silesia
      if (bm === BiomeType.Fertile && rn > 0.34) return ResourceType.VolcanicFertile;
    }
    // 4. East & South Asia
    if (waveX >= 0.66 && waveX <= 0.89 && waveY >= 0.23 && waveY <= 0.48) {
      if (isCoastFlag === 1 && waveX >= 0.82) return ResourceType.MaritimeStrait; // Selat Korea & Jepang
      if (bm === BiomeType.Fertile && rn > 0.32) return ResourceType.VolcanicFertile; // Gangga, Yangtze, Sungai Kuning
      if (waveY <= 0.30 && rn > 0.35) return ResourceType.Energy; // Manchuria, Daqing, Siberia
      if (bm === BiomeType.Highland || t === TerrainType.Mountain) return ResourceType.Minerals;
    }
    // 5. North & South America
    if (waveX <= 0.42) {
      if (waveY >= 0.43 && waveY <= 0.53 && isCoastFlag === 1) return ResourceType.MaritimeStrait; // Panama & Karibia
      if (waveX >= 0.26 && waveX <= 0.35 && waveY >= 0.49 && waveY <= 0.68) {
        return rn > 0.46 ? ResourceType.TimberSpice : ResourceType.Minerals; // Amazon & Andes
      }
      if ((waveY <= 0.24 || (waveX >= 0.18 && waveX <= 0.29 && waveY >= 0.34 && waveY <= 0.43)) && rn > 0.35) {
        return ResourceType.Energy; // Alaska, Texas, Teluk Meksiko
      }
      if (bm === BiomeType.Highland || t === TerrainType.Mountain) return ResourceType.Minerals;
      if (bm === BiomeType.Fertile && rn > 0.42) return ResourceType.VolcanicFertile;
    }
    // 6. Africa
    if (waveX >= 0.43 && waveX <= 0.62 && waveY > 0.32 && waveY <= 0.72) {
      if (waveY >= 0.61 || (waveX >= 0.50 && waveX <= 0.57 && waveY >= 0.50 && waveY <= 0.60)) {
        return rn > 0.4 ? ResourceType.Minerals : ResourceType.TimberSpice; // Katanga, Afsel, Kongo
      }
      if (waveX <= 0.52 && waveY >= 0.35 && waveY <= 0.48 && rn > 0.45) return ResourceType.Energy; // Nigeria, Libya, Aljazair
      if (bm === BiomeType.Fertile && rn > 0.45) return ResourceType.VolcanicFertile;
    }
    // 7. Australia
    if (waveX >= 0.80 && waveY >= 0.65) {
      if (waveX <= 0.87 && rn > 0.3) return ResourceType.Minerals; // Pilbara Besi & Litium
      if (bm === BiomeType.Fertile || isCoastFlag === 1) return ResourceType.VolcanicFertile;
    }
    // Global Russia/Siberia energy & timber belt
    if (waveX >= 0.62 && waveY < 0.24) {
      return rn > 0.48 ? ResourceType.Energy : ResourceType.TimberSpice;
    }
  } else if (mapId === 'nusantara') {
    // Peta Nusantara Raya: setiap pulau mencerminkan kekayaan SDA aslinya!
    if (isCoastFlag === 1 && nx < 0.34 && ny < 0.55) return ResourceType.MaritimeStrait; // Selat Malaka & Singapura
    if (ny >= 0.65 && nx >= 0.26 && nx <= 0.66) return ResourceType.VolcanicFertile; // Jawa, Bali, Lombok vulkanik subur
    if (nx >= 0.10 && nx <= 0.32 && ny >= 0.28 && ny <= 0.64) {
      return rn > 0.46 ? ResourceType.Energy : rn > 0.2 ? ResourceType.VolcanicFertile : ResourceType.TimberSpice; // Sumatra: minyak, batubara & vulkanik
    }
    if (nx >= 0.38 && nx <= 0.56 && ny >= 0.30 && ny <= 0.56) {
      return rn > 0.48 ? ResourceType.Energy : ResourceType.TimberSpice; // Kalimantan: batubara, migas & rimba
    }
    if (nx >= 0.57 && nx <= 0.71 && ny >= 0.34 && ny <= 0.56) {
      return rn > 0.32 ? ResourceType.Minerals : ResourceType.TimberSpice; // Sulawesi: nikel & rempah
    }
    if (nx >= 0.72 && nx <= 0.82 && ny >= 0.36 && ny <= 0.58) return ResourceType.TimberSpice; // Kepulauan Rempah Maluku
    if (nx >= 0.82) return rn > 0.28 ? ResourceType.Minerals : ResourceType.Energy; // Papua: emas, tembaga & LNG
    if (bm === BiomeType.Fertile && rn > 0.45) return ResourceType.VolcanicFertile;
    return ResourceType.TimberSpice;
  } else if (mapId === 'europe') {
    if (isCoastFlag === 1 && (nx < 0.30 || ny > 0.72)) return ResourceType.MaritimeStrait;
    if (nx >= 0.26 && nx <= 0.44 && ny >= 0.24 && ny <= 0.42) return ResourceType.Energy; // Laut Utara
    if (bm === BiomeType.Highland || ny < 0.26) return rn > 0.45 ? ResourceType.Minerals : ResourceType.TimberSpice;
    if (bm === BiomeType.Fertile && rn > 0.38) return ResourceType.VolcanicFertile;
  } else if (mapId === 'americas') {
    if (isCoastFlag === 1 && ny >= 0.42 && ny <= 0.55) return ResourceType.MaritimeStrait;
    if (nx <= 0.44 && ny >= 0.30 && ny <= 0.45 && rn > 0.4) return ResourceType.Energy; // Texas/Teluk
    if (nx >= 0.52 && ny >= 0.58 && ny <= 0.78) return rn > 0.48 ? ResourceType.TimberSpice : ResourceType.Minerals;
    if (bm === BiomeType.Highland) return ResourceType.Minerals;
    if (bm === BiomeType.Fertile && rn > 0.4) return ResourceType.VolcanicFertile;
  } else if (mapId === 'east_asia') {
    if (isCoastFlag === 1 && nx >= 0.55) return ResourceType.MaritimeStrait;
    if (ny <= 0.34 && rn > 0.42) return ResourceType.Energy;
    if (bm === BiomeType.Highland) return ResourceType.Minerals;
    if (bm === BiomeType.Fertile && rn > 0.34) return ResourceType.VolcanicFertile;
    if (bm === BiomeType.Forest) return ResourceType.TimberSpice;
  } else {
    // Fantasy & Pangaea: strategic resource belts
    if (isCoastFlag === 1 && rn > 0.68) return ResourceType.MaritimeStrait;
    if (bm === BiomeType.Highland || (t === TerrainType.Mountain && rn > 0.3)) return ResourceType.Minerals;
    if (bm === BiomeType.Desert && rn > 0.38) return ResourceType.Energy;
    if (bm === BiomeType.Forest && rn > 0.36) return ResourceType.TimberSpice;
    if (bm === BiomeType.Fertile && rn > 0.48) return ResourceType.VolcanicFertile;
  }

  // Natural elevation & biome fallback for subtle regional richness everywhere
  if (bm === BiomeType.Highland && el > 0.72) return ResourceType.Minerals;
  if (bm === BiomeType.Forest && rn > 0.72) return ResourceType.TimberSpice;
  if (bm === BiomeType.Fertile && rn > 0.78) return ResourceType.VolcanicFertile;
  return ResourceType.None;
}

function renderOpenFrontPixel(
  t: TerrainType,
  biome: BiomeType,
  el: number,
  shade: number,
  mottle: number,
  isCoastFlag: number,
  res: ResourceType = ResourceType.None
): [number, number, number] {
  if (t <= TerrainType.CoastalWater) {
    // Realistic multi-band bathymetry: abyssal navy -> mid cerulean -> bright turquoise coastal shelf
    const shelf = Math.max(0, Math.min(1, (el - 0.07) / 0.275));
    const glow = shelf * shelf * (1.22 - 0.22 * shelf);
    const surf = el > 0.315 ? (el - 0.315) / 0.032 : 0;
    const trench = el < 0.14 ? (0.14 - el) * 38 : 0;
    const r = 8 + glow * 42 + surf * 32 + mottle * (0.08 + glow * 0.22) - trench * 0.45;
    const g = 34 + glow * 86 + surf * 42 + mottle * (0.1 + glow * 0.28) - trench * 0.6;
    const b = 72 + glow * 96 + surf * 24 + mottle * (0.12 + glow * 0.32) - trench * 0.7;
    return [
      r < 0 ? 0 : r > 255 ? 255 : r | 0,
      g < 0 ? 0 : g > 255 ? 255 : g | 0,
      b < 0 ? 0 : b > 255 ? 255 : b | 0,
    ];
  }

  let baseR = 112;
  let baseG = 162;
  let baseB = 92;

  switch (biome) {
    case BiomeType.Fertile: {
      // Elevation-aware lush meadow -> sunlit river valley grass
      const hMix = Math.max(0, Math.min(1, (el - 0.36) / 0.34));
      baseR = 96 + hMix * 28;
      baseG = 158 - hMix * 4;
      baseB = 78 + hMix * 16;
      break;
    }
    case BiomeType.Forest: {
      const hMix = Math.max(0, Math.min(1, (el - 0.36) / 0.34));
      baseR = 46 + hMix * 16;
      baseG = 108 + hMix * 12;
      baseB = 58 + hMix * 10;
      break;
    }
    case BiomeType.Desert: {
      // Textured warm dune bands
      const dune = Math.max(0, Math.min(1, (el - 0.36) / 0.34));
      baseR = 204 + dune * 18;
      baseG = 176 + dune * 12;
      baseB = 112 + dune * 10;
      break;
    }
    case BiomeType.Tundra: {
      const frost = Math.max(0, Math.min(1, (el - 0.4) / 0.32));
      baseR = 186 + frost * 30;
      baseG = 208 + frost * 24;
      baseB = 222 + frost * 20;
      break;
    }
    case BiomeType.Highland: {
      const rock = Math.max(0, Math.min(1, (el - 0.7) / 0.16));
      baseR = 138 - rock * 14;
      baseG = 128 - rock * 12;
      baseB = 98 + rock * 6;
      break;
    }
    case BiomeType.Mountain: {
      // Crisp alpine ridge & high snow caps
      const snow = el > 0.905 ? 82 : el > 0.87 ? 48 : el > 0.84 ? 18 : 0;
      baseR = 112 + snow;
      baseG = 120 + snow;
      baseB = 134 + snow;
      break;
    }
  }

  // Subtle cartographic undertone for natural wealth deposits
  if (res === ResourceType.VolcanicFertile) {
    baseR += 1;
    baseG += 6;
    baseB -= 3;
  } else if (res === ResourceType.Energy) {
    baseR += 4;
    baseG -= 2;
    baseB -= 5;
  } else if (res === ResourceType.Minerals) {
    baseR += 4;
    baseG += 2;
    baseB += 6;
  } else if (res === ResourceType.TimberSpice) {
    baseR -= 3;
    baseG += 5;
    baseB += 1;
  } else if (res === ResourceType.MaritimeStrait) {
    baseR += 4;
    baseG += 6;
    baseB += 6;
  }

  // Soft elevation contour + crisp NW hillshade + sandy shoreline blending
  const contour = ((el * 28) % 1) < 0.08 && el > 0.42 ? -4 : 0;
  const coastEdge = isCoastFlag === 1 ? (biome === BiomeType.Tundra ? 14 : -5) : 0;
  const r = baseR + mottle * 0.76 + shade * 1.12 + coastEdge + contour;
  const g = baseG + mottle * 0.70 + shade * 1.05 + coastEdge + contour;
  const b = baseB + mottle * 0.62 + shade * 0.96 + coastEdge + contour;

  return [
    r < 0 ? 0 : r > 255 ? 255 : r | 0,
    g < 0 ? 0 : g > 255 ? 255 : g | 0,
    b < 0 ? 0 : b > 255 ? 255 : b | 0,
  ];
}

function decodeRleWorldMaskScaled(
  detailPerm: Uint8Array,
  detailVals: Float32Array,
  w: number,
  h: number
): {
  terrain: Uint8Array;
  elevation: Float32Array;
} {
  const srcW = WORLD_EXACT_W;
  const srcH = WORLD_EXACT_H;
  const srcTotal = srcW * srcH;
  const srcVals = new Uint8Array(srcTotal);

  let bytes: Uint8Array;
  if (typeof Buffer !== 'undefined') {
    bytes = Buffer.from(WORLD_EXACT_RLE_B64, 'base64');
  } else {
    const bin = atob(WORLD_EXACT_RLE_B64);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  }

  let out = 0;
  for (let i = 0; i < bytes.length && out < srcTotal; i++) {
    const b = bytes[i];
    const run = b >> 3;
    const v = b & 7;
    for (let r = 0; r < run && out < srcTotal; r++) {
      srcVals[out++] = v;
    }
  }

  // Convert discrete RLE classes into continuous elevation heightmap for smooth HD bilinear upscaling
  const srcEl = new Float32Array(srcTotal);
  for (let i = 0; i < srcTotal; i++) {
    const v = srcVals[i];
    srcEl[i] =
      v === 0 ? 0.11 : v === 1 ? 0.28 : v === 2 ? 0.8 : v === 4 ? 0.57 : 0.44;
  }

  const total = w * h;
  const terrain = new Uint8Array(total);
  const elevation = new Float32Array(total);
  const invW = 1 / w;
  const invH = 1 / h;

  for (let y = 0; y < h; y++) {
    const fy = (y * (srcH - 1)) / (h - 1);
    const y0 = fy | 0;
    const y1 = y0 < srcH - 1 ? y0 + 1 : y0;
    const ty = fy - y0;
    const row0 = y0 * srcW;
    const row1 = y1 * srcW;
    const dstRow = y * w;
    const ny = y * invH;

    for (let x = 0; x < w; x++) {
      const fx = (x * (srcW - 1)) / (w - 1);
      const x0 = fx | 0;
      const x1 = x0 < srcW - 1 ? x0 + 1 : x0;
      const tx = fx - x0;

      // Nearest discrete water/land class guard so critical straits (Malacca, Suez, Gibraltar) never seal
      const nearestSrc = srcVals[(Math.round(fy) * srcW) + Math.round(fx)];

      // Bilinear height interpolation for crisp, anti-aliased 1.6M HD continents & natural relief
      const e00 = srcEl[row0 + x0];
      const e10 = srcEl[row0 + x1];
      const e01 = srcEl[row1 + x0];
      const e11 = srcEl[row1 + x1];
      const top = e00 + (e10 - e00) * tx;
      const bot = e01 + (e11 - e01) * tx;
      let el = top + (bot - top) * ty;

      // Subtle organic micro-relief so 1.6M HD terrain has realistic natural texture & peaks
      const micro = sampleFbm(detailPerm, detailVals, x * invW * 24, ny * 15, 2) - 0.5;
      el = Math.max(0.04, Math.min(0.99, el + micro * 0.085));

      const idx = dstRow + x;
      elevation[idx] = el;

      if (nearestSrc <= 1 && el < 0.355) {
        terrain[idx] = el < 0.215 ? TerrainType.DeepWater : TerrainType.CoastalWater;
      } else if (el < 0.225) {
        terrain[idx] = TerrainType.DeepWater;
      } else if (el < 0.345) {
        terrain[idx] = TerrainType.CoastalWater;
      } else if (el >= 0.855 || (nearestSrc === 2 && el >= 0.835)) {
        terrain[idx] = TerrainType.Mountain;
      } else if (el >= 0.705 || nearestSrc === 2) {
        terrain[idx] = TerrainType.Highlands;
      } else {
        terrain[idx] = TerrainType.Plains;
      }
    }
  }
  return { terrain, elevation };
}

const mapCache = new Map<string, GeneratedMap>();

export function generateMap(mapId: MapId, seed = 4201): GeneratedMap {
  const cacheKey = `${mapId}:${seed}`;
  const cached = mapCache.get(cacheKey);
  if (cached) return cached;

  const dims = getMapDimensions(mapId);
  const w = dims.width;
  const h = dims.height;
  const invW = 1 / w;
  const invH = 1 / h;
  const baseTerrainRgba = new Uint8ClampedArray(w * h * 4);
  const isCoast = new Uint8Array(w * h);
  const biome = new Uint8Array(w * h);
  const resource = new Uint8Array(w * h);

  const moistureNoise = makeNoiseTables(seed + 5107);
  const tempNoiseTbl = makeNoiseTables(seed + 8311);
  const mottleNoise = makeNoiseTables(seed + 1123);
  const resourceNoise = makeNoiseTables(seed + 9419);

  if (mapId === 'world') {
    const { terrain, elevation } = decodeRleWorldMaskScaled(mottleNoise.perm, mottleNoise.vals, w, h);
    let totalLandTiles = 0;

    for (let y = 0; y < h; y++) {
      const ny = y * invH;
      const rowBase = y * w;
      for (let x = 0; x < w; x++) {
        const idx = rowBase + x;
        const t = terrain[idx] as TerrainType;
        if (t >= TerrainType.Plains) {
          totalLandTiles++;
          if (
            x > 0 &&
            x < w - 1 &&
            y > 0 &&
            y < h - 1 &&
            (terrain[idx - 1] <= TerrainType.CoastalWater ||
              terrain[idx + 1] <= TerrainType.CoastalWater ||
              terrain[idx - w] <= TerrainType.CoastalWater ||
              terrain[idx + w] <= TerrainType.CoastalWater)
          ) {
            isCoast[idx] = 1;
          }
        }

        const nx = x * invW;
        const moist = sampleFbm(moistureNoise.perm, moistureNoise.vals, nx * 9.5, ny * 6.2, 2);
        const tempN = sampleFbm(tempNoiseTbl.perm, tempNoiseTbl.vals, nx * 7.5, ny * 5.0, 2);
        const resN = sampleFbm(resourceNoise.perm, resourceNoise.vals, nx * 10.5, ny * 7.0, 2);
        const bm = classifyBiome('world', t, nx, ny, moist, tempN);
        const el = elevation[idx];
        const res = classifyRealWorldResource('world', t, bm, nx, ny, el, isCoast[idx], resN);
        biome[idx] = bm;
        resource[idx] = res;

        const elL = x > 0 ? elevation[idx - 1] : el;
        const elR = x < w - 1 ? elevation[idx + 1] : el;
        const elU = y > 0 ? elevation[idx - w] : el;
        const elD = y < h - 1 ? elevation[idx + w] : el;
        const shade = (elL - elR + (elU - elD)) * 112;
        const mottle = (sampleFbm(mottleNoise.perm, mottleNoise.vals, nx * 18, ny * 11.5, 2) - 0.5) * 22;
        const riverTrace =
          t === TerrainType.Plains && el < 0.49
            ? Math.abs(sampleFbm(moistureNoise.perm, moistureNoise.vals, nx * 7.2 + 3.1, ny * 5.2 + 8.7, 2) - 0.5) * 2
            : 1;

        const [rawR, rawG, rawB] = renderOpenFrontPixel(t, bm, el, shade, mottle, isCoast[idx], res);
        const rMix = riverTrace < 0.022 ? (1 - riverTrace / 0.022) * 0.55 : 0;
        const pIdx = idx * 4;
        baseTerrainRgba[pIdx] = rMix > 0 ? Math.round(rawR * (1 - rMix) + 34 * rMix) : rawR;
        baseTerrainRgba[pIdx + 1] = rMix > 0 ? Math.round(rawG * (1 - rMix) + 98 * rMix) : rawG;
        baseTerrainRgba[pIdx + 2] = rMix > 0 ? Math.round(rawB * (1 - rMix) + 158 * rMix) : rawB;
        baseTerrainRgba[pIdx + 3] = 255;
      }
    }

    const provData = generateProvinces(terrain, biome, isCoast, totalLandTiles, seed, 30000, resource, w, h);
    const result: GeneratedMap = {
      id: 'world',
      name: 'Peta Dunia Khusus',
      width: w,
      height: h,
      terrain,
      biome,
      resource,
      elevation,
      totalLandTiles,
      isCoast,
      baseTerrainRgba,
      ...provData,
    };
    if (mapCache.size >= 1) {
      mapCache.clear();
    }
    mapCache.set(cacheKey, result);
    return result;
  }

  const terrain = new Uint8Array(w * h);
  const elevation = new Float32Array(w * h);

  const noise1 = makeNoiseTables(seed + mapId.length * 97);
  const noise2 = makeNoiseTables(seed + 7919);
  const warpNoise = makeNoiseTables(seed + 3571);

  const pangaeaBlobs: Blob[] = [
    { cx: 0.5, cy: 0.5, rx: 0.34, ry: 0.35, weight: 0.98 },
    { cx: 0.25, cy: 0.33, rx: 0.16, ry: 0.17, weight: 0.8 },
    { cx: 0.74, cy: 0.34, rx: 0.16, ry: 0.18, weight: 0.8 },
    { cx: 0.3, cy: 0.7, rx: 0.15, ry: 0.15, weight: 0.76 },
    { cx: 0.7, cy: 0.7, rx: 0.16, ry: 0.15, weight: 0.78 },
    { cx: 0.51, cy: 0.52, rx: 0.072, ry: 0.068, weight: -0.74 },
  ];

  const rawBlobs =
    mapId === 'aetheria'
      ? AETHERIA_BLOBS
      : mapId === 'eldoria'
        ? ELDORIA_BLOBS
        : mapId === 'europe'
          ? EUROPE_BLOBS
          : mapId === 'nusantara'
            ? NUSANTARA_BLOBS
            : mapId === 'americas'
              ? AMERICAS_BLOBS
              : mapId === 'east_asia'
                ? EAST_ASIA_BLOBS
                : pangaeaBlobs;
  const blobs = prepareBlobs(rawBlobs);

  let totalLandTiles = 0;

  for (let y = 0; y < h; y++) {
    const ny = y * invH;
    const edgeY = ny < 0.5 ? ny : 1 - ny;
    const edgeFadeY = edgeY < 0.036 ? edgeY / 0.036 : 1;
    const rowBase = y * w;

    for (let x = 0; x < w; x++) {
      const nx = x * invW;
      const edgeX = nx < 0.5 ? nx : 1 - nx;
      const edgeFadeX = edgeX < 0.022 ? edgeX / 0.022 : 1;

      // Multi-scale domain warp: macro tectonic bend + coastal fjord/peninsula irregularity
      const wxMacro = (sampleFbm(warpNoise.perm, warpNoise.vals, nx * 4.5, ny * 3.0, 2) - 0.5) * 0.052;
      const wyMacro = (sampleFbm(warpNoise.perm, warpNoise.vals, nx * 4.5 + 17.3, ny * 3.0 + 9.1, 2) - 0.5) * 0.052;
      const wxFine = (sampleFbm(noise1.perm, noise1.vals, nx * 16.0, ny * 10.5, 2) - 0.5) * 0.018;
      const wyFine = (sampleFbm(noise1.perm, noise1.vals, nx * 16.0 + 5.7, ny * 10.5 + 11.4, 2) - 0.5) * 0.018;

      const rawBase = evalBlobsFast(nx + wxMacro + wxFine, ny + wyMacro + wyFine, blobs);
      const base = rawBase > 0.76 ? 0.76 + (rawBase - 0.76) * 0.26 : rawBase;
      const detail = sampleFbm(noise1.perm, noise1.vals, nx * 20.0, ny * 12.5, 3);
      const ridgeRaw = Math.abs(sampleFbm(noise2.perm, noise2.vals, nx * 13.5 + wxMacro * 2, ny * 8.8 + wyMacro * 2, 3) - 0.5) * 2;
      const mountainRidge = ridgeRaw < 0.28 ? Math.pow(1 - ridgeRaw / 0.28, 1.45) : 0;

      // Natural river/rift valley carving inside broad interior lowlands
      const riverBand = Math.abs(sampleFbm(noise2.perm, noise2.vals, nx * 6.5 + 4.1, ny * 4.2 + 7.9, 2) - 0.5) * 2;
      const riverCarve = riverBand < 0.055 && base > 0.58 ? (1 - riverBand / 0.055) * 0.075 : 0;

      const fade = edgeFadeX < edgeFadeY ? edgeFadeX : edgeFadeY;
      let heightVal = (base * 0.76 + detail * 0.34 - 0.105 - riverCarve) * fade;
      if (heightVal > 0.49) {
        heightVal += mountainRidge * 0.31;
      }

      const idx = rowBase + x;
      const clamped = heightVal < 0 ? 0 : heightVal > 1 ? 1 : heightVal;
      elevation[idx] = clamped;

      if (clamped < 0.235) {
        terrain[idx] = TerrainType.DeepWater;
      } else if (clamped < 0.342) {
        terrain[idx] = TerrainType.CoastalWater;
      } else if (clamped < 0.72) {
        terrain[idx] = TerrainType.Plains;
        totalLandTiles++;
      } else if (clamped < 0.855) {
        terrain[idx] = TerrainType.Highlands;
        totalLandTiles++;
      } else {
        terrain[idx] = TerrainType.Mountain;
        totalLandTiles++;
      }
    }
  }

  for (let y = 0; y < h; y++) {
    const ny = y * invH;
    const rowBase = y * w;
    for (let x = 0; x < w; x++) {
      const idx = rowBase + x;
      const nx = x * invW;
      const t = terrain[idx] as TerrainType;
      const el = elevation[idx];

      if (t >= TerrainType.Plains && x > 0 && x < w - 1 && y > 0 && y < h - 1) {
        if (
          terrain[idx - 1] <= TerrainType.CoastalWater ||
          terrain[idx + 1] <= TerrainType.CoastalWater ||
          terrain[idx - w] <= TerrainType.CoastalWater ||
          terrain[idx + w] <= TerrainType.CoastalWater
        ) {
          isCoast[idx] = 1;
        }
      }

      const moist = sampleFbm(moistureNoise.perm, moistureNoise.vals, nx * 9.5, ny * 6.2, 2);
      const tempN = sampleFbm(tempNoiseTbl.perm, tempNoiseTbl.vals, nx * 7.5, ny * 5.0, 2);
      const resN = sampleFbm(resourceNoise.perm, resourceNoise.vals, nx * 10.5, ny * 7.0, 2);
      const bm = classifyBiome(mapId, t, nx, ny, moist, tempN);
      const res = classifyRealWorldResource(mapId, t, bm, nx, ny, el, isCoast[idx], resN);
      biome[idx] = bm;
      resource[idx] = res;

      const elL = x > 0 ? elevation[idx - 1] : el;
      const elR = x < w - 1 ? elevation[idx + 1] : el;
      const elU = y > 0 ? elevation[idx - w] : el;
      const elD = y < h - 1 ? elevation[idx + w] : el;
      const shade = (elL - elR + (elU - elD)) * 116;
      const mottle = (sampleFbm(mottleNoise.perm, mottleNoise.vals, nx * 18.5, ny * 11.5, 2) - 0.5) * 22;
      const riverTrace =
        t === TerrainType.Plains && el < 0.5
          ? Math.abs(sampleFbm(moistureNoise.perm, moistureNoise.vals, nx * 6.8 + 4.1, ny * 4.5 + 7.9, 2) - 0.5) * 2
          : 1;

      const [rawR, rawG, rawB] = renderOpenFrontPixel(t, bm, el, shade, mottle, isCoast[idx], res);
      const rMix = riverTrace < 0.024 ? (1 - riverTrace / 0.024) * 0.58 : 0;
      const pIdx = idx * 4;
      baseTerrainRgba[pIdx] = rMix > 0 ? Math.round(rawR * (1 - rMix) + 34 * rMix) : rawR;
      baseTerrainRgba[pIdx + 1] = rMix > 0 ? Math.round(rawG * (1 - rMix) + 98 * rMix) : rawG;
      baseTerrainRgba[pIdx + 2] = rMix > 0 ? Math.round(rawB * (1 - rMix) + 158 * rMix) : rawB;
      baseTerrainRgba[pIdx + 3] = 255;
    }
  }

  const provData = generateProvinces(terrain, biome, isCoast, totalLandTiles, seed, 30000, resource, w, h);
  const meta = MAP_OPTIONS.find((m) => m.id === mapId) ?? MAP_OPTIONS[0];
  const result: GeneratedMap = {
    id: mapId,
    name: meta.name,
    width: w,
    height: h,
    terrain,
    biome,
    resource,
    elevation,
    totalLandTiles,
    isCoast,
    baseTerrainRgba,
    ...provData,
  };
  if (mapCache.size >= 1) {
    mapCache.clear();
  }
  mapCache.set(cacheKey, result);
  return result;
}
