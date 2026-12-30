import type { GeneratedMap } from '../game/maps';
import { TerrainType } from '../game/types';

export const WORLD_SCALE = 0.1;

export function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext | null): boolean {
  if (!gl) return false;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '');
      if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer)) {
        return true;
      }
    }
    const fallbackRenderer = String(gl.getParameter(gl.RENDERER) ?? '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(fallbackRenderer);
  } catch {
    return false;
  }
}

export async function afterDraw(gl: WebGLRenderingContext | WebGL2RenderingContext | null, isSoftwareGl: boolean) {
  if (!isSoftwareGl || !gl) return;
  if ('fenceSync' in gl && typeof gl.fenceSync === 'function') {
    const gl2 = gl as WebGL2RenderingContext;
    const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl2.flush();
    if (sync) {
      gl2.deleteSync(sync);
    }
  } else {
    gl.finish();
  }
  await new Promise<void>((r) => setTimeout(r, 80));
}

export function gridToWorldX(gx: number, gridW: number): number {
  return (gx - gridW * 0.5) * WORLD_SCALE;
}

export function gridToWorldZ(gy: number, gridH: number): number {
  return (gy - gridH * 0.5) * WORLD_SCALE;
}

export function worldToGridX(wx: number, gridW: number): number {
  return wx / WORLD_SCALE + gridW * 0.5;
}

export function worldToGridZ(wz: number, gridH: number): number {
  return wz / WORLD_SCALE + gridH * 0.5;
}

export function terrainHeightFromRaw(elevation: number, terrain: TerrainType): number {
  if (terrain === TerrainType.DeepWater) {
    return -0.55;
  }
  if (terrain === TerrainType.CoastalWater) {
    return -0.14;
  }
  if (terrain === TerrainType.Plains) {
    return 0.16 + Math.max(0, elevation - 0.32) * 2.1;
  }
  if (terrain === TerrainType.Highlands) {
    return 0.8 + Math.max(0, elevation - 0.55) * 6.2;
  }
  // Mountain
  return 2.25 + Math.max(0, elevation - 0.76) * 14.5;
}

export function sampleGroundHeight(map: GeneratedMap, gx: number, gy: number): number {
  const x0 = Math.max(0, Math.min(map.width - 1, Math.floor(gx)));
  const y0 = Math.max(0, Math.min(map.height - 1, Math.floor(gy)));
  const x1 = Math.min(map.width - 1, x0 + 1);
  const y1 = Math.min(map.height - 1, y0 + 1);
  const fx = Math.max(0, Math.min(1, gx - x0));
  const fy = Math.max(0, Math.min(1, gy - y0));

  const i00 = y0 * map.width + x0;
  const i10 = y0 * map.width + x1;
  const i01 = y1 * map.width + x0;
  const i11 = y1 * map.width + x1;

  const h00 = terrainHeightFromRaw(map.elevation[i00], map.terrain[i00] as TerrainType);
  const h10 = terrainHeightFromRaw(map.elevation[i10], map.terrain[i10] as TerrainType);
  const h01 = terrainHeightFromRaw(map.elevation[i01], map.terrain[i01] as TerrainType);
  const h11 = terrainHeightFromRaw(map.elevation[i11], map.terrain[i11] as TerrainType);

  const hx0 = h00 * (1 - fx) + h10 * fx;
  const hx1 = h01 * (1 - fx) + h11 * fx;
  return hx0 * (1 - fy) + hx1 * fy;
}
