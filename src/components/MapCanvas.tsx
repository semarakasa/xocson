import React, { useEffect, useRef } from 'react';
import { FrontWarsEngine } from '../game/engine';
import { drawCanvasFlag } from '../game/flags';
import {
  BUILDING_PIXEL_SPRITES,
  CAPITAL_CROWN_SPRITE,
  PixelSpriteSpec,
  ZOMBIE_SKULL_SPRITE,
} from '../game/pixelSprites';
import { BIOME_DEFS, calculateBuildingSynergy, CAPITAL_AURA_RADIUS, formatCompactNumber } from '../game/rules';
import {
  BiomeType,
  BuildingType,
  BuildingViewMode,
  Nation,
  NukeType,
  ProvinceInfo,
  ResourceType,
  TerrainType,
} from '../game/types';

function drawCrispText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fillColor: string,
  outlineColor = 'rgba(7, 11, 28, 0.96)'
) {
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = 3.2;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fillColor;
  ctx.fillText(text, x, y);
}

const TEXT_WIDTH_CACHE = new Map<string, number>();
const MICRO_CAP_SCRATCH = new Float32Array(2048);
const BUILDING_SPRITE_CACHE = new Map<string, HTMLCanvasElement>();
const CAPITAL_SPRITE_CACHE = new Map<string, HTMLCanvasElement>();
const PLACED_BADGES_XYWH = new Float32Array(64 * 4);
const LABEL_CANDIDATES_SCRATCH: Nation[] = [];
const PLACED_LABELS_XY = new Float32Array(128 * 2);
const PLACED_CAP_LABELS_XY = new Float32Array(128 * 2);
const PLAYER_WAVES_SCRATCH: FrontWarsEngine['attacks'] = [];
const BOT_WAVES_SCRATCH: FrontWarsEngine['attacks'] = [];
const DRAWN_WAVES_SCRATCH: FrontWarsEngine['attacks'] = [];
const EMPTY_DASH: number[] = [];
const ARROW_DASH = [5, 7];
const DASH_3_3 = [3, 3];
const DASH_4_3 = [4, 3];
const DASH_4_4 = [4, 4];
const DASH_5_4 = [5, 4];
const INFANTRY_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [2.4, 0],
  [-2.2, -3.0],
  [-2.2, 3.0],
];

function blitPixelMatrix(
  ctx: CanvasRenderingContext2D,
  spec: PixelSpriteSpec,
  offsetX: number,
  offsetY: number,
  pxScale: number
) {
  for (let y = 0; y < spec.rows.length; y++) {
    const row = spec.rows[y];
    for (let x = 0; x < row.length; x++) {
      const col = spec.palette[row[x]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(offsetX + x * pxScale, offsetY + y * pxScale, pxScale, pxScale);
    }
  }
}

function getBuildingSprite(type: BuildingType, ownerColor: string, isPlayer: boolean): HTMLCanvasElement {
  const key = `8bit|${type}|${ownerColor}|${isPlayer ? 1 : 0}`;
  const cached = BUILDING_SPRITE_CACHE.get(key);
  if (cached) return cached;

  const size = 32;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    // Crisp 8-bit square pixel plaque with nation border
    ctx.fillStyle = 'rgba(9, 17, 34, 0.82)';
    ctx.fillRect(2, 2, size - 4, size - 4);
    ctx.strokeStyle = ownerColor;
    ctx.lineWidth = isPlayer ? 2 : 1.5;
    ctx.strokeRect(2, 2, size - 4, size - 4);

    const spec = BUILDING_PIXEL_SPRITES[type] ?? BUILDING_PIXEL_SPRITES.city;
    blitPixelMatrix(ctx, spec, 4, 4, 2);
  }
  if (BUILDING_SPRITE_CACHE.size > 600) BUILDING_SPRITE_CACHE.clear();
  BUILDING_SPRITE_CACHE.set(key, c);
  return c;
}

function getCapitalSprite(ownerColor: string, isPlayer: boolean, isZombie = false): HTMLCanvasElement {
  const key = `8bit-cap|${ownerColor}|${isPlayer ? 1 : 0}|${isZombie ? 1 : 0}`;
  const cached = CAPITAL_SPRITE_CACHE.get(key);
  if (cached) return cached;

  const size = 36;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    if (isPlayer) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
      ctx.fillRect(2, 2, size - 4, size - 4);
    }
    ctx.fillStyle = '#091122';
    ctx.fillRect(4, 4, size - 8, size - 8);
    ctx.strokeStyle = isZombie ? '#84cc16' : isPlayer ? '#fbbf24' : ownerColor;
    ctx.lineWidth = isPlayer ? 2.5 : 2;
    ctx.strokeRect(4, 4, size - 8, size - 8);

    const spec = isZombie ? ZOMBIE_SKULL_SPRITE : CAPITAL_CROWN_SPRITE;
    blitPixelMatrix(ctx, spec, 6, 6, 2);
  }
  if (CAPITAL_SPRITE_CACHE.size > 512) CAPITAL_SPRITE_CACHE.clear();
  CAPITAL_SPRITE_CACHE.set(key, c);
  return c;
}

function measureTextCached(ctx: CanvasRenderingContext2D, text: string, font: string): number {
  const key = `${font}\0${text}`;
  const cached = TEXT_WIDTH_CACHE.get(key);
  if (cached !== undefined) return cached;
  ctx.font = font;
  const w = ctx.measureText(text).width;
  if (TEXT_WIDTH_CACHE.size > 500) TEXT_WIDTH_CACHE.clear();
  TEXT_WIDTH_CACHE.set(key, w);
  return w;
}

export type ActiveTool =
  | { kind: 'none' }
  | { kind: 'build'; building: BuildingType }
  | { kind: 'nuke'; nuke: NukeType }
  | { kind: 'pick_puppet' };

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

interface MapCanvasProps {
  engineRef: React.MutableRefObject<FrontWarsEngine>;
  activeToolRef: React.MutableRefObject<ActiveTool>;
  buildingViewModeRef: React.MutableRefObject<BuildingViewMode>;
  minimapCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  cameraRef: React.MutableRefObject<CameraState>;
  pinnedProvinceIdRef?: React.MutableRefObject<number>;
  puppetSelectedIdsRef?: React.MutableRefObject<Set<number>>;
  onMapLeftClick: (gx: number, gy: number) => void;
  onMapRightClick: (gx: number, gy: number, clientX: number, clientY: number) => void;
  onHudTick: () => void;
  onHoverProvinceChange?: (info: ProvinceInfo | null, gx?: number, gy?: number) => void;
}

export const MapCanvas: React.FC<MapCanvasProps> = ({
  engineRef,
  activeToolRef,
  buildingViewModeRef,
  minimapCanvasRef,
  cameraRef,
  pinnedProvinceIdRef,
  puppetSelectedIdsRef,
  onMapLeftClick,
  onMapRightClick,
  onHudTick,
  onHoverProvinceChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const imageDataRef = useRef<ImageData | null>(null);
  const hoverGridRef = useRef<{ gx: number; gy: number; inside: boolean }>({
    gx: -1,
    gy: -1,
    inside: false,
  });
  const keysHeldRef = useRef<Set<string>>(new Set());
  const lastPointerTypeRef = useRef<string>('mouse');

  const callbacksRef = useRef({ onMapLeftClick, onMapRightClick, onHudTick, onHoverProvinceChange });
  callbacksRef.current = { onMapLeftClick, onMapRightClick, onHudTick, onHoverProvinceChange };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const offscreen = document.createElement('canvas');
    const initW = engineRef.current.gridW;
    const initH = engineRef.current.gridH;
    offscreen.width = initW;
    offscreen.height = initH;
    const offCtx = offscreen.getContext('2d', { alpha: false });
    if (!offCtx) return;
    offscreenRef.current = offscreen;
    imageDataRef.current = offCtx.createImageData(initW, initH);

    const getDpr = () => Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1 : 1.15);

    let forceRedrawOnResize = true;
    let lastCssW = 0;
    let lastCssH = 0;
    let lastDpr = 0;

    const fitCamera = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = getDpr();
      const cssWRounded = Math.round(rect.width);
      const cssHRounded = Math.round(rect.height);
      if (cssWRounded === lastCssW && cssHRounded === lastCssH && dpr === lastDpr) {
        return;
      }
      lastCssW = cssWRounded;
      lastCssH = cssHRounded;
      lastDpr = dpr;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      forceRedrawOnResize = true;

      const gW = engineRef.current.gridW;
      const gH = engineRef.current.gridH;
      if (cameraRef.current.zoom <= 0) {
        const fitZoom = Math.min(rect.width / gW, rect.height / gH) * 0.96;
        cameraRef.current.zoom = fitZoom;
        cameraRef.current.x = gW / 2;
        cameraRef.current.y = gH / 2;
      }
    };
    fitCamera();

    const ro = new ResizeObserver(fitCamera);
    ro.observe(canvas);

    const screenToGrid = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const cam = cameraRef.current;
      const gW = engineRef.current.gridW;
      const gH = engineRef.current.gridH;
      const gx = (sx - rect.width / 2) / cam.zoom + cam.x;
      const gy = (sy - rect.height / 2) / cam.zoom + cam.y;
      return {
        gx: Math.floor(gx),
        gy: Math.floor(gy),
        inside: gx >= 0 && gx < gW && gy >= 0 && gy < gH,
      };
    };

    const activePointers = new Map<number, { x: number; y: number }>();
    let isPanning = false;
    let panMoved = false;
    let downX = 0;
    let downY = 0;
    let lastPanX = 0;
    let lastPanY = 0;
    let downButton = 0;
    let lastPinchDist = 0;
    let lastPinchMidX = 0;
    let lastPinchMidY = 0;
    let longPressTimer: number | null = null;
    let longPressFired = false;
    let touchHoldStart = 0;
    let touchHoldScreenX = 0;
    let touchHoldScreenY = 0;

    const clearLongPress = () => {
      touchHoldStart = 0;
      if (longPressTimer !== null) {
        window.clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      lastPointerTypeRef.current = e.pointerType || 'mouse';
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}

      if (activePointers.size === 2) {
        clearLongPress();
        panMoved = true;
        isPanning = false;
        const pts = Array.from(activePointers.values());
        lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        lastPinchMidX = (pts[0].x + pts[1].x) * 0.5;
        lastPinchMidY = (pts[0].y + pts[1].y) * 0.5;
        return;
      }

      if (activePointers.size === 1) {
        downButton = e.button;
        downX = e.clientX;
        downY = e.clientY;
        lastPanX = e.clientX;
        lastPanY = e.clientY;
        panMoved = false;
        longPressFired = false;
        if (e.button === 0 || e.button === 1) {
          isPanning = true;
        }
        if (e.pointerType === 'touch') {
          clearLongPress();
          const cx = e.clientX;
          const cy = e.clientY;
          const rect = canvas.getBoundingClientRect();
          touchHoldStart = performance.now();
          touchHoldScreenX = cx - rect.left;
          touchHoldScreenY = cy - rect.top;
          longPressTimer = window.setTimeout(() => {
            longPressTimer = null;
            touchHoldStart = 0;
            if (!panMoved && activePointers.size === 1) {
              longPressFired = true;
              isPanning = false;
              const g = screenToGrid(cx, cy);
              if (g.inside) {
                callbacksRef.current.onMapRightClick(g.gx, g.gy, cx, cy);
              }
            }
          }, 400);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      lastPointerTypeRef.current = e.pointerType || 'mouse';
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      hoverGridRef.current = screenToGrid(e.clientX, e.clientY);

      if (activePointers.size === 2) {
        clearLongPress();
        const pts = Array.from(activePointers.values());
        const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        const rect = canvas.getBoundingClientRect();
        const cam = cameraRef.current;

        const worldBeforeX = (lastPinchMidX - rect.left - rect.width / 2) / cam.zoom + cam.x;
        const worldBeforeY = (lastPinchMidY - rect.top - rect.height / 2) / cam.zoom + cam.y;

        const gW = engineRef.current.gridW;
        const gH = engineRef.current.gridH;
        if (lastPinchDist > 0) {
          const factor = dist / lastPinchDist;
          const minZoom = Math.min(rect.width / gW, rect.height / gH) * 0.72;
          const maxZoom = 34;
          cam.zoom = Math.max(minZoom, Math.min(maxZoom, cam.zoom * factor));
        }

        cam.x = Math.max(0, Math.min(gW, worldBeforeX - (midX - rect.left - rect.width / 2) / cam.zoom));
        cam.y = Math.max(0, Math.min(gH, worldBeforeY - (midY - rect.top - rect.height / 2) / cam.zoom));

        lastPinchDist = dist;
        lastPinchMidX = midX;
        lastPinchMidY = midY;
        return;
      }

      if (!isPanning) return;
      const dx = e.clientX - lastPanX;
      const dy = e.clientY - lastPanY;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) {
        panMoved = true;
        clearLongPress();
      }
      if (panMoved) {
        const cam = cameraRef.current;
        const gW = engineRef.current.gridW;
        const gH = engineRef.current.gridH;
        cam.x = Math.max(0, Math.min(gW, cam.x - dx / cam.zoom));
        cam.y = Math.max(0, Math.min(gH, cam.y - dy / cam.zoom));
      }
      lastPanX = e.clientX;
      lastPanY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      clearLongPress();
      const hadSingle = activePointers.size === 1;
      activePointers.delete(e.pointerId);
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {}
      if (activePointers.size === 1) {
        const rem = Array.from(activePointers.values())[0];
        lastPanX = rem.x;
        lastPanY = rem.y;
        isPanning = true;
      } else {
        isPanning = false;
      }

      if (hadSingle && !panMoved && !longPressFired && downButton === 0) {
        const g = screenToGrid(e.clientX, e.clientY);
        if (g.inside) {
          callbacksRef.current.onMapLeftClick(g.gx, g.gy);
        }
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      clearLongPress();
      activePointers.delete(e.pointerId);
      isPanning = false;
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      const g = screenToGrid(e.clientX, e.clientY);
      if (g.inside) {
        callbacksRef.current.onMapRightClick(g.gx, g.gy, e.clientX, e.clientY);
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const cam = cameraRef.current;
      const worldBeforeX = (sx - rect.width / 2) / cam.zoom + cam.x;
      const worldBeforeY = (sy - rect.height / 2) / cam.zoom + cam.y;

      const factor = e.deltaY < 0 ? 1.18 : 0.85;
      const gW = engineRef.current.gridW;
      const gH = engineRef.current.gridH;
      const minZoom = Math.min(rect.width / gW, rect.height / gH) * 0.72;
      const maxZoom = 34;
      cam.zoom = Math.max(minZoom, Math.min(maxZoom, cam.zoom * factor));

      cam.x = Math.max(0, Math.min(gW, worldBeforeX - (sx - rect.width / 2) / cam.zoom));
      cam.y = Math.max(0, Math.min(gH, worldBeforeY - (sy - rect.height / 2) / cam.zoom));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      keysHeldRef.current.add(k);
      if (k === 'r' && !e.ctrlKey && !e.metaKey) {
        const player = engineRef.current.getPlayer();
        const cam = cameraRef.current;
        if (player && player.alive) {
          cam.x = player.centroidX;
          cam.y = player.centroidY;
          cam.zoom = Math.max(cam.zoom, 3.6);
        } else {
          cam.zoom = 0;
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.key.toLowerCase());
    };
    const clearHeld = () => keysHeldRef.current.clear();

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeld);

    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;
    let lastPixelVersion = -1;
    let lastDrawnPixelVersion = -1;
    let lastDrawnCamX = -1;
    let lastDrawnCamY = -1;
    let lastDrawnCamZoom = -1;
    let lastDrawnHideBorders = engineRef.current.hideBorders;
    let lastDrawnOverlayMode = engineRef.current.mapOverlayMode;
    let lastDrawnPhase = engineRef.current.phase;
    let lastDrawnHoverKey = '';
    let lastDrawnToolKey = '';
    let lastDrawnBuildingView: BuildingViewMode = buildingViewModeRef.current;
    let lastMiniPixelVersion = -1;
    let lastMiniCamX = -1;
    let lastMiniCamY = -1;
    let lastMiniCamZoom = -1;
    let miniTimer = 0.2;
    let pixelUploadTimer = 0.05;
    let lastHoverProvId = -1;
    let lastHoverProvOwner = -1;
    let lastHoverGx = -1;
    let lastHoverGy = -1;
    let cachedVisualProvId = -1;
    let cachedVisualProvInfo: ProvinceInfo | null = null;
    let lastDrawMs = 0;
    let lastRenderAt = 0;
    let emaFrameGap = 0.016;
    let compositorCooldownFrames = 0;
    const miniBgCanvas = document.createElement('canvas');
    const miniBgCtx = miniBgCanvas.getContext('2d');
    let lastMiniBgPixelVersion = -1;
    let miniBgTimer = 10;

    const renderFrame = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(renderFrame);
        return;
      }
      const actualFrameDt = Math.min(Math.max(0.001, (now - lastTime) / 1000), 0.25);
      emaFrameGap = emaFrameGap * 0.85 + actualFrameDt * 0.15;
      if (actualFrameDt > 0.085) compositorCooldownFrames = 2;
      const rawDt = Math.min(actualFrameDt, 0.05);
      lastTime = now;

      const engine = engineRef.current;
      const gW = engine.gridW;
      const gH = engine.gridH;
      const isSimRunning = engine.phase === 'playing' || engine.phase === 'spawning';

      if (offscreen.width !== gW || offscreen.height !== gH) {
        offscreen.width = gW;
        offscreen.height = gH;
        imageDataRef.current = offCtx.createImageData(gW, gH);
        lastPixelVersion = -1;
        lastMiniPixelVersion = -1;
        forceRedrawOnResize = true;
      }

      const keys = keysHeldRef.current;
      const panSpeed = 160 / Math.max(1, cameraRef.current.zoom * 0.25);
      if (keys.has('w') || keys.has('arrowup')) {
        cameraRef.current.y = Math.max(0, cameraRef.current.y - panSpeed * rawDt);
      }
      if (keys.has('s') || keys.has('arrowdown')) {
        cameraRef.current.y = Math.min(gH, cameraRef.current.y + panSpeed * rawDt);
      }
      if (keys.has('a') || keys.has('arrowleft')) {
        cameraRef.current.x = Math.max(0, cameraRef.current.x - panSpeed * rawDt);
      }
      if (keys.has('d') || keys.has('arrowright')) {
        cameraRef.current.x = Math.min(gW, cameraRef.current.x + panSpeed * rawDt);
      }

      engine.step(rawDt);

      let hudJustTicked = false;
      if (isSimRunning) {
        hudTimer += rawDt;
        const hudInterval = gW * gH >= 5_000_000 || engine.nations.length > 250 ? 0.38 : 0.28;
        if (hudTimer >= hudInterval) {
          hudTimer = 0;
          hudJustTicked = true;
          callbacksRef.current.onHudTick();
        }
      }

      const hoverNow = hoverGridRef.current;
      const hoverProvCb = callbacksRef.current.onHoverProvinceChange;
      if (hoverProvCb) {
        const hoverDisabled = lastPointerTypeRef.current === 'touch' || window.innerWidth < 768;
        if (hoverDisabled || (engine.phase !== 'playing' && engine.phase !== 'spawning')) {
          if (lastHoverProvId > 0) {
            lastHoverProvId = 0;
            lastHoverProvOwner = 0;
            hoverProvCb(null);
          }
        } else {
          const safeHoverInside = hoverNow.inside && hoverNow.gx >= 0 && hoverNow.gx < gW && hoverNow.gy >= 0 && hoverNow.gy < gH;
          const pId = safeHoverInside ? engine.provinceGrid[hoverNow.gy * gW + hoverNow.gx] : 0;
          const pOwner = safeHoverInside ? engine.ownerGrid[hoverNow.gy * gW + hoverNow.gx] : 0;
          const enemyMoved =
            pId > 0 &&
            pOwner !== engine.localPlayerId &&
            Math.abs(hoverNow.gx - lastHoverGx) + Math.abs(hoverNow.gy - lastHoverGy) >= 5;
          if (
            pId !== lastHoverProvId ||
            (pId > 0 && (hudJustTicked || pOwner !== lastHoverProvOwner || enemyMoved))
          ) {
            lastHoverProvId = pId;
            lastHoverProvOwner = pOwner;
            lastHoverGx = hoverNow.gx;
            lastHoverGy = hoverNow.gy;
            hoverProvCb(
              pId > 0 ? engine.getProvinceInfo(hoverNow.gx, hoverNow.gy) : null,
              safeHoverInside ? hoverNow.gx : undefined,
              safeHoverInside ? hoverNow.gy : undefined
            );
          }
        }
      }

      const dpr = getDpr();
      const cssW = canvas.width / dpr;
      const cssH = canvas.height / dpr;
      const cam = cameraRef.current;
      if (cam.zoom <= 0 && cssW > 0 && cssH > 0) {
        cam.zoom = Math.min(cssW / gW, cssH / gH) * 0.96;
        cam.x = gW / 2;
        cam.y = gH / 2;
      }

      const hover = hoverGridRef.current;
      const hoverInsideBounds = hover.inside && hover.gx >= 0 && hover.gx < gW && hover.gy >= 0 && hover.gy < gH;
      const tool = activeToolRef.current;
      const hoverProvId =
        hoverInsideBounds && engine.phase === 'playing' && cam.zoom >= 1.65
          ? engine.provinceGrid[hover.gy * gW + hover.gx]
          : 0;
      const hoverKey =
        engine.phase === 'spawning' || tool.kind !== 'none'
          ? `${hoverInsideBounds ? 1 : 0}:${hover.gx},${hover.gy}`
          : hoverProvId > 0
            ? `p:${hoverProvId}`
            : '';
      const toolKey =
        tool.kind === 'none'
          ? 'none'
          : tool.kind === 'build'
            ? `b:${tool.building}`
            : tool.kind === 'nuke'
              ? `n:${tool.nuke}`
              : `puppet:${puppetSelectedIdsRef?.current.size ?? 0}:${pinnedProvinceIdRef?.current ?? 0}`;

      let hasEnemyAttackLines = false;
      if (isSimRunning) {
        for (let ai = 0; ai < engine.attacks.length; ai++) {
          if (engine.attacks[ai].troopsRemaining > 20) {
            hasEnemyAttackLines = true;
            break;
          }
        }
      }
      const hasActiveAnimations =
        touchHoldStart > 0 ||
        (isSimRunning &&
          (engine.screenShake > 0.01 ||
            engine.effects.length > 0 ||
            engine.missiles.length > 0 ||
            hasEnemyAttackLines ||
            engine.combatUnits.length > 0 ||
            engine.navalUnits.length > 0));

      const bViewMode = buildingViewModeRef.current;
      const sceneDirty =
        forceRedrawOnResize ||
        hasActiveAnimations ||
        lastDrawnPixelVersion !== engine.pixelVersion ||
        lastDrawnCamX !== cam.x ||
        lastDrawnCamY !== cam.y ||
        lastDrawnCamZoom !== cam.zoom ||
        lastDrawnHideBorders !== engine.hideBorders ||
        lastDrawnOverlayMode !== engine.mapOverlayMode ||
        lastDrawnPhase !== engine.phase ||
        lastDrawnHoverKey !== hoverKey ||
        lastDrawnToolKey !== toolKey ||
        lastDrawnBuildingView !== bViewMode;

      // Fast 64x64 dirty-chunk vs area-optimal rect upload (prevents 4M full uploads on scattered wars)
      pixelUploadTimer += rawDt;
      const isUltraDense = gW * gH >= 3_500_000 || engine.nations.length > 300;
      const minPixelInterval =
        engine.nations.length > 350
          ? lastDrawMs > 18
            ? 0.11
            : 0.072
          : isUltraDense
            ? lastDrawMs > 15
              ? 0.075
              : 0.044
            : 0.028;
      const shouldUploadPixels =
        lastPixelVersion !== engine.pixelVersion &&
        (lastPixelVersion === -1 ||
          engine.phase !== 'playing' ||
          (engine.nations.length <= 150 && gW * gH < 3_000_000) ||
          pixelUploadTimer >= minPixelInterval);
      if (shouldUploadPixels) {
        pixelUploadTimer = 0;
        const imgData = imageDataRef.current!;
        const dirty = engine.consumeDirtyChunks();
        if (!dirty || dirty.full) {
          imgData.data.set(engine.rgbaBuffer);
          offCtx.putImageData(imgData, 0, 0);
        } else {
          const mergedArea = dirty.w * dirty.h;
          const chunksArea = dirty.chunks.length * 4096;
          if (dirty.chunks.length > 160 && mergedArea > gW * gH * 0.72) {
            imgData.data.set(engine.rgbaBuffer);
            offCtx.putImageData(imgData, 0, 0);
          } else if (
            dirty.chunks.length > 120 ||
            (dirty.chunks.length > 40 && mergedArea <= chunksArea * 1.45)
          ) {
            const src = engine.rgbaBuffer;
            const dst = imgData.data;
            const spanBytes = dirty.w * 4;
            for (let r = 0; r < dirty.h; r++) {
              const off = ((dirty.minY + r) * gW + dirty.minX) * 4;
              dst.set(src.subarray(off, off + spanBytes), off);
            }
            offCtx.putImageData(imgData, 0, 0, dirty.minX, dirty.minY, dirty.w, dirty.h);
          } else {
            const src = engine.rgbaBuffer;
            const dst = imgData.data;
            for (let ci = 0; ci < dirty.chunks.length; ci++) {
              const c = dirty.chunks[ci];
              const spanBytes = c.w * 4;
              for (let r = 0; r < c.h; r++) {
                const off = ((c.y + r) * gW + c.x) * 4;
                dst.set(src.subarray(off, off + spanBytes), off);
              }
              offCtx.putImageData(imgData, 0, 0, c.x, c.y, c.w, c.h);
            }
          }
        }
        lastPixelVersion = engine.pixelVersion;
      }

      const cameraMoved =
        forceRedrawOnResize ||
        lastDrawnCamX !== cam.x ||
        lastDrawnCamY !== cam.y ||
        lastDrawnCamZoom !== cam.zoom ||
        activePointers.size > 0 ||
        keys.size > 0;
      const paceInterval =
        compositorCooldownFrames > 0 || emaFrameGap > 0.04
          ? 34
          : lastDrawMs > 14 || engine.nations.length > 420
            ? 30
            : 0;
      if (!sceneDirty || (!cameraMoved && paceInterval > 0 && now - lastRenderAt < paceInterval)) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }
      if (compositorCooldownFrames > 0) compositorCooldownFrames--;
      const drawStart = performance.now();
      lastRenderAt = now;

      forceRedrawOnResize = false;
      lastDrawnPixelVersion = engine.pixelVersion;
      lastDrawnCamX = cam.x;
      lastDrawnCamY = cam.y;
      lastDrawnCamZoom = cam.zoom;
      lastDrawnHideBorders = engine.hideBorders;
      lastDrawnOverlayMode = engine.mapOverlayMode;
      lastDrawnPhase = engine.phase;
      lastDrawnHoverKey = hoverKey;
      lastDrawnToolKey = toolKey;
      lastDrawnBuildingView = bViewMode;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#0d2c52';
      ctx.fillRect(0, 0, cssW, cssH);

      const shake = engine.screenShake * engine.screenShake * 10;
      const shakeX = shake > 0.1 ? (Math.random() - 0.5) * shake : 0;
      const shakeY = shake > 0.1 ? (Math.random() - 0.5) * shake : 0;

      const viewLeft = cssW / 2 - cam.x * cam.zoom + shakeX;
      const viewTop = cssH / 2 - cam.y * cam.zoom + shakeY;

      ctx.imageSmoothingEnabled = false;
      const invZoom = 1 / cam.zoom;
      const sx0 = Math.max(0, Math.floor(-viewLeft * invZoom));
      const sy0 = Math.max(0, Math.floor(-viewTop * invZoom));
      const sx1 = Math.min(gW, Math.ceil((cssW - viewLeft) * invZoom));
      const sy1 = Math.min(gH, Math.ceil((cssH - viewTop) * invZoom));
      const sw = sx1 - sx0;
      const sh = sy1 - sy0;
      if (sw > 0 && sh > 0) {
        ctx.drawImage(
          offscreen,
          sx0,
          sy0,
          sw,
          sh,
          viewLeft + sx0 * cam.zoom,
          viewTop + sy0 * cam.zoom,
          sw * cam.zoom,
          sh * cam.zoom
        );
      }
      ctx.imageSmoothingEnabled = true;

      const toScreenX = (gx: number) => viewLeft + (gx + 0.5) * cam.zoom;
      const toScreenY = (gy: number) => viewTop + (gy + 0.5) * cam.zoom;
      const cullPad80 = 80 * invZoom;
      const cullPad40 = 40 * invZoom;
      const cullPad24 = 24 * invZoom;
      const gX0_80 = sx0 - cullPad80;
      const gX1_80 = sx1 + cullPad80;
      const gY0_80 = sy0 - cullPad80;
      const gY1_80 = sy1 + cullPad80;
      const gX0_40 = sx0 - cullPad40;
      const gX1_40 = sx1 + cullPad40;
      const gY0_40 = sy0 - cullPad40;
      const gY1_40 = sy1 + cullPad40;
      const gX0_24 = sx0 - cullPad24;
      const gX1_24 = sx1 + cullPad24;
      const gY0_24 = sy0 - cullPad24;
      const gY1_24 = sy1 + cullPad24;

      const localPid = engine.localPlayerId;
      // Show tactical range rings ONLY when zoomed in or actively placing buildings (never clutter normal combat view!)
      const showRings =
        bViewMode !== 'hidden' &&
        (tool.kind === 'build' ||
          (bViewMode === 'detailed' && cam.zoom >= 2.2) ||
          cam.zoom >= 3.1);
      if (showRings) {
        for (let bi = 0; bi < engine.buildings.length; bi++) {
          const b = engine.buildings[bi];
          if (b.ownerId !== localPid && bViewMode !== 'detailed' && cam.zoom < 3.4) continue;
          if (b.x < gX0_80 || b.x > gX1_80 || b.y < gY0_80 || b.y > gY1_80) continue;
          if (
            b.type !== 'defense' &&
            b.type !== 'bunker' &&
            b.type !== 'radar' &&
            b.type !== 'sam' &&
            b.type !== 'artillery'
          ) {
            continue;
          }
          const sx = toScreenX(b.x);
          const sy = toScreenY(b.y);
          if (b.type === 'defense') {
            ctx.beginPath();
            ctx.arc(sx, sy, 14 * cam.zoom, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
            ctx.lineWidth = 1;
            ctx.stroke();
          } else if (b.type === 'bunker') {
            ctx.beginPath();
            ctx.arc(sx, sy, 16 * cam.zoom, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.14)';
            ctx.lineWidth = 1;
            ctx.stroke();
          } else if (b.type === 'radar') {
            ctx.beginPath();
            ctx.arc(sx, sy, 24 * cam.zoom, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.15)';
            ctx.setLineDash(DASH_3_3);
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.setLineDash(EMPTY_DASH);
          } else if (b.type === 'artillery') {
            ctx.beginPath();
            ctx.arc(sx, sy, 28 * cam.zoom, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(251, 146, 60, 0.16)';
            ctx.setLineDash(DASH_4_3);
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.setLineDash(EMPTY_DASH);
          } else if (b.type === 'sam') {
            ctx.beginPath();
            ctx.arc(sx, sy, 38 * cam.zoom, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(52, 211, 153, 0.13)';
            ctx.setLineDash(DASH_4_4);
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.setLineDash(EMPTY_DASH);
          }
        }
      }

      // Draw Realistic 2D Top-Down Naval Ships (FrontWars Style)
      for (let ni = 0; ni < engine.navalUnits.length; ni++) {
        const u = engine.navalUnits[ni];
        if (u.x < gX0_40 || u.x > gX1_40 || u.y < gY0_40 || u.y > gY1_40) continue;
        const sx = toScreenX(u.x);
        const sy = toScreenY(u.y);
        const nation = engine.getNation(u.ownerId);
        const col = nation?.color.hex ?? '#ffffff';
        const angle = Math.atan2(u.vy, u.vx);
        const detailedShip = u.ownerId === localPid || cam.zoom >= 0.75;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(angle);
        const scale = Math.max(0.82, Math.min(1.65, cam.zoom * 0.21));
        ctx.scale(scale, scale);

        if (detailedShip) {
          // V-shaped ocean foam wake
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-6, -1.6);
          ctx.lineTo(-12.5, -4.2);
          ctx.moveTo(-6, 1.6);
          ctx.lineTo(-12.5, 4.2);
          ctx.stroke();
        }

        if (u.kind === 'warship') {
          ctx.fillStyle = '#334155';
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(10, 0);
          ctx.quadraticCurveTo(5.5, -3.3, -7.5, -2.8);
          ctx.lineTo(-8.5, 2.8);
          ctx.quadraticCurveTo(5.5, 3.3, 10, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          if (detailedShip) {
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(-3.8, -1.6, 4.4, 3.2);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-5.2, -1.0, 1.4, 2.0);
            ctx.fillStyle = col;
            ctx.fillRect(3.2, -1.2, 2.3, 2.4);
            ctx.fillRect(-6.8, -1.0, 1.8, 2.0);
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(5.0, 0);
            ctx.lineTo(8.5, 0);
            ctx.moveTo(-6.8, 0);
            ctx.lineTo(-9.2, 0);
            ctx.stroke();
          }
        } else if (u.kind === 'trade') {
          ctx.fillStyle = '#78350f';
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(8, 0);
          ctx.lineTo(4.8, -2.8);
          ctx.lineTo(-7.2, -2.8);
          ctx.lineTo(-7.2, 2.8);
          ctx.lineTo(4.8, 2.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          if (detailedShip) {
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(-1.8, -1.8, 2.2, 3.6);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(1.0, -1.8, 2.2, 3.6);
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(-5.8, -1.7, 2.2, 3.4);
          }
        } else {
          ctx.fillStyle = '#1e293b';
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(8, -2.1);
          ctx.lineTo(8, 2.1);
          ctx.lineTo(-5.8, 3.0);
          ctx.lineTo(-7.5, 1.8);
          ctx.lineTo(-7.5, -1.8);
          ctx.lineTo(-5.8, -3.0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          if (detailedShip) {
            ctx.fillStyle = col;
            ctx.fillRect(-2.8, -1.8, 7.6, 3.6);
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(5.6, -1.6, 1.8, 3.2);
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(-5.8, -1.5, 2.1, 3.0);
          }
        }
        ctx.restore();
      }

      // Draw 8-Bit Buildings cleanly (Non-intrusive LOD: zero clutter at world zoom)
      const isDetailedZoom = bViewMode === 'detailed' || cam.zoom >= 2.25 || tool.kind === 'build';
      const drawBuildings = bViewMode !== 'hidden' || tool.kind === 'build';
      if (drawBuildings && engine.buildings.length > 0) {
        if (!isDetailedZoom && bViewMode === 'compact') {
          ctx.globalAlpha = 0.74;
        }
        ctx.imageSmoothingEnabled = false;
        for (let bi = 0; bi < engine.buildings.length; bi++) {
          const b = engine.buildings[bi];
          if (bViewMode === 'hidden' && b.ownerId !== localPid) continue;
          if (b.x < gX0_24 || b.x > gX1_24 || b.y < gY0_24 || b.y > gY1_24) continue;
          const sx = toScreenX(b.x);
          const sy = toScreenY(b.y);

          const isCriticalThreat =
            b.type === 'silo' ||
            b.type === 'sam' ||
            b.type === 'port' ||
            b.type === 'shipyard' ||
            b.type === 'airbase';

          if (!isDetailedZoom && bViewMode === 'compact') {
            if (b.ownerId !== localPid && !isCriticalThreat) {
              continue;
            }
            const dotR = b.ownerId === localPid ? Math.max(2.0, Math.min(3.2, cam.zoom * 1.1)) : Math.max(1.6, Math.min(2.4, cam.zoom * 0.9));
            const fillCol =
              b.type === 'silo'
                ? '#f87171'
                : b.type === 'sam'
                  ? '#34d399'
                  : b.type === 'port' || b.type === 'shipyard'
                    ? '#38bdf8'
                    : b.type === 'airbase'
                      ? '#c4b5fd'
                      : b.type === 'arsenal'
                        ? '#fb7185'
                        : b.type === 'hospital'
                          ? '#f472b6'
                          : b.type === 'powerplant' || b.type === 'granary' || b.type === 'market'
                            ? '#facc15'
                            : b.type === 'defense' || b.type === 'bunker'
                              ? '#93c5fd'
                              : b.type === 'court' || b.type === 'monument' || b.type === 'spy_hq'
                                ? '#a855f7'
                                : b.type === 'bank' || b.type === 'factory' || b.type === 'refinery'
                                  ? '#fbbf24'
                                  : '#e2e8f0';

            ctx.fillStyle = fillCol;
            ctx.fillRect(Math.round(sx - dotR), Math.round(sy - dotR), Math.round(dotR * 2), Math.round(dotR * 2));
            if (b.ownerId === localPid) {
              ctx.strokeStyle = 'rgba(9, 17, 34, 0.85)';
              ctx.lineWidth = 0.8;
              ctx.strokeRect(Math.round(sx - dotR), Math.round(sy - dotR), Math.round(dotR * 2), Math.round(dotR * 2));
            }
            continue;
          }

          // Zoomed-in or Detailed mode: cached 8-bit pixel sprite blit
          const nation = engine.getNation(b.ownerId);
          const r = Math.max(3.2, Math.min(7.5, cam.zoom * 0.72));
          const sprite = getBuildingSprite(b.type, nation?.color.hex ?? '#cbd5e1', b.ownerId === localPid);
          const drawSize = Math.round(r * 2.8);
          ctx.globalAlpha = 0.94;
          ctx.drawImage(sprite, Math.round(sx - drawSize * 0.5), Math.round(sy - drawSize * 0.5), drawSize, drawSize);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.globalAlpha = 1;
      }

      // Draw Capital Cities (Ibu Kota) — 8-bit crown crests up close, fast micro-dots at wide zoom
      if (engine.phase !== 'title') {
        const useMicroCapitals = engine.nations.length > 120 && cam.zoom < 1.85;
        let microCapCount = 0;
        ctx.imageSmoothingEnabled = false;
        for (let i = 0; i < engine.nations.length; i++) {
          const n = engine.nations[i];
          if (!n.alive || n.capitalX < 0 || n.capitalY < 0) continue;
          if (n.capitalX < gX0_40 || n.capitalX > gX1_40 || n.capitalY < gY0_40 || n.capitalY > gY1_40) continue;
          const isMe = n.id === localPid;
          const sx = toScreenX(n.capitalX);
          const sy = toScreenY(n.capitalY);

          if (!isMe && !n.isZombie && (useMicroCapitals || (cam.zoom < 1.15 && n.tilesCount < 90))) {
            if (cam.zoom >= 0.65 && microCapCount < 1024) {
              const base = microCapCount * 2;
              MICRO_CAP_SCRATCH[base] = sx;
              MICRO_CAP_SCRATCH[base + 1] = sy;
              microCapCount++;
            }
            continue;
          }

          if ((isMe && (cam.zoom >= 1.85 || tool.kind === 'build')) || cam.zoom >= 3.2) {
            ctx.beginPath();
            ctx.arc(sx, sy, CAPITAL_AURA_RADIUS * cam.zoom, 0, Math.PI * 2);
            ctx.strokeStyle = isMe
              ? 'rgba(251, 191, 36, 0.2)'
              : 'rgba(251, 191, 36, 0.09)';
            ctx.setLineDash(DASH_3_3);
            ctx.lineWidth = 0.9;
            ctx.stroke();
            ctx.setLineDash(EMPTY_DASH);
          }

          const r = isMe
            ? Math.max(5.0, Math.min(11.5, cam.zoom * 1.1))
            : Math.max(3.2, Math.min(8.5, cam.zoom * 0.82));
          const capSprite = getCapitalSprite(n.color.hex, isMe, !!n.isZombie);
          const capDrawSize = Math.round(r * 3.1);
          ctx.drawImage(capSprite, Math.round(sx - capDrawSize * 0.5), Math.round(sy - capDrawSize * 0.5), capDrawSize, capDrawSize);
        }
        ctx.imageSmoothingEnabled = true;
        if (microCapCount > 0) {
          ctx.fillStyle = '#091122';
          for (let mc = 0; mc < microCapCount; mc++) {
            const base = mc * 2;
            ctx.fillRect(MICRO_CAP_SCRATCH[base] - 2, MICRO_CAP_SCRATCH[base + 1] - 2, 4, 4);
          }
          ctx.fillStyle = '#fde047';
          for (let mc = 0; mc < microCapCount; mc++) {
            const base = mc * 2;
            ctx.fillRect(MICRO_CAP_SCRATCH[base] - 1, MICRO_CAP_SCRATCH[base + 1] - 1, 2, 2);
          }
        }
      }

      // Draw Strictly 2D Top-Down Realistic Military Units (Infantry, Tank, Artillery, Helicopter, Bomber)
      const skipTinyAiInfantry = engine.nations.length > 80 && cam.zoom < 1.05;
      const allowDetailedAiUnits = cam.zoom >= 0.9 || engine.nations.length <= 80;
      for (let i = 0; i < engine.combatUnits.length; i++) {
        const u = engine.combatUnits[i];
        if (skipTinyAiInfantry && u.kind === 'infantry' && u.ownerId !== localPid) continue;
        if (u.x < gX0_40 || u.x > gX1_40 || u.y < gY0_40 || u.y > gY1_40) continue;
        const sx = toScreenX(u.x);
        const sy = toScreenY(u.y);
        const nation = engine.getNation(u.ownerId);
        const col = nation?.color.hex ?? '#f8fafc';
        const angle = Math.atan2(u.vy, u.vx);
        const scale = Math.max(0.85, Math.min(1.65, cam.zoom * 0.22));
        const detailedUnit = allowDetailedAiUnits || u.ownerId === localPid;

        ctx.save();
        ctx.translate(sx, sy);

        if (u.kind === 'infantry') {
          ctx.rotate(angle);
          ctx.scale(scale, scale);
          for (let sIdx = 0; sIdx < INFANTRY_OFFSETS.length; sIdx++) {
            const [ox, oy] = INFANTRY_OFFSETS[sIdx];
            ctx.fillStyle = col;
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.ellipse(ox, oy, 1.55, 2.05, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 0.95;
            ctx.beginPath();
            ctx.moveTo(ox + 0.8, oy + 0.6);
            ctx.lineTo(ox + 4.3, oy + 0.3);
            ctx.stroke();
            ctx.fillStyle = '#334155';
            ctx.beginPath();
            ctx.arc(ox + 0.3, oy, 1.15, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (u.kind === 'artillery') {
          ctx.rotate(angle);
          ctx.scale(scale, scale);
          if (detailedUnit) {
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-2.5, -1.5);
            ctx.lineTo(-7.2, -4.4);
            ctx.moveTo(-2.5, 1.5);
            ctx.lineTo(-7.2, 4.4);
            ctx.stroke();
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-3.6, -4.5, 6.2, 2.0);
            ctx.fillRect(-3.6, 2.5, 6.2, 2.0);
            ctx.fillStyle = '#475569';
            ctx.fillRect(-3.2, -2.3, 5.2, 4.6);
          } else {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-3.8, -3.6, 5.8, 7.2);
          }
          ctx.fillStyle = col;
          ctx.fillRect(0.6, -3.2, 1.9, 6.4);
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-1.5, 0);
          ctx.lineTo(9.4, 0);
          ctx.stroke();
          if (detailedUnit) {
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(8.8, -1.1, 1.5, 2.2);
          }
        } else if (u.kind === 'tank') {
          ctx.rotate(angle);
          ctx.scale(scale, scale);
          if (detailedUnit) {
            ctx.fillStyle = 'rgba(203, 213, 225, 0.24)';
            ctx.beginPath();
            ctx.arc(-8.5, -2, 2.1, 0, Math.PI * 2);
            ctx.arc(-8.5, 2, 2.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-6.5, -4.4, 13, 2.2);
            ctx.fillRect(-6.5, 2.2, 13, 2.2);
          }
          ctx.fillStyle = '#334155';
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.2;
          ctx.fillRect(-5.5, -2.8, 11, 5.6);
          ctx.strokeRect(-5.5, -2.8, 11, 5.6);
          if (detailedUnit) {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(-0.5, 0, 2.4, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(1.5, 0);
          ctx.lineTo(8.5, 0);
          ctx.stroke();
        } else if (u.kind === 'helicopter') {
          if (detailedUnit) {
            ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
            ctx.beginPath();
            ctx.ellipse(4, 7, 5 * scale, 2.6 * scale, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.save();
          ctx.rotate(angle);
          ctx.scale(scale, scale);
          if (detailedUnit) {
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(-8, 0);
            ctx.lineTo(0, 0);
            ctx.moveTo(-8, -2.2);
            ctx.lineTo(-8, 2.2);
            ctx.stroke();
          }
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.ellipse(1.5, 0, 4.6, 2.2, 0, 0, Math.PI * 2);
          ctx.fill();
          if (detailedUnit) {
            ctx.fillStyle = '#bae6fd';
            ctx.beginPath();
            ctx.ellipse(3.8, 0, 2.1, 1.3, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          const rotorAngle = now * 0.026 + u.id;
          const rLen = 8.2 * scale;
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.8)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(rotorAngle) * rLen, Math.sin(rotorAngle) * rLen);
          ctx.lineTo(-Math.cos(rotorAngle) * rLen, -Math.sin(rotorAngle) * rLen);
          if (detailedUnit) {
            ctx.moveTo(Math.cos(rotorAngle + Math.PI / 2) * rLen, Math.sin(rotorAngle + Math.PI / 2) * rLen);
            ctx.lineTo(-Math.cos(rotorAngle + Math.PI / 2) * rLen, -Math.sin(rotorAngle + Math.PI / 2) * rLen);
          }
          ctx.stroke();
        } else {
          if (detailedUnit) {
            ctx.fillStyle = 'rgba(2, 6, 23, 0.32)';
            ctx.beginPath();
            ctx.ellipse(6, 10, 6 * scale, 4 * scale, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.rotate(angle);
          ctx.scale(scale * 1.12, scale * 1.12);
          if (detailedUnit) {
            ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(-5, -2.5);
            ctx.lineTo(-14, -2.5);
            ctx.moveTo(-5, 2.5);
            ctx.lineTo(-14, 2.5);
            ctx.stroke();
          }
          ctx.fillStyle = '#1e293b';
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(9, 0);
          ctx.lineTo(-4.5, -7.8);
          ctx.lineTo(-6.5, -5.5);
          ctx.lineTo(-4, 0);
          ctx.lineTo(-6.5, 5.5);
          ctx.lineTo(-4.5, 7.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        ctx.restore();
      }

      // Draw Missiles & Contrails
      for (const m of engine.missiles) {
        const sx = toScreenX(m.startX);
        const sy = toScreenY(m.startY);
        const mx = toScreenX(m.x);
        const my = toScreenY(m.y);
        ctx.strokeStyle =
          m.kind === 'sam_interceptor' ? 'rgba(56, 189, 248, 0.75)' : 'rgba(248, 113, 113, 0.75)';
        ctx.lineWidth = m.kind === 'sam_interceptor' ? 1.4 : 2.1;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(mx, my);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(mx, my, m.kind === 'hydrogen' ? 4.5 : 3.2, 0, Math.PI * 2);
        ctx.fillStyle = m.kind === 'sam_interceptor' ? '#38bdf8' : '#fef08a';
        ctx.fill();
      }

      // Compact 2D Tactical Attack Arrows + Ultra-Small Micro Cross & Battle Pill
      if (isSimRunning && engine.attacks.length > 0) {
        const isCompactScreen = cssW < 640;
        const dashOffset = -(now * 0.042) % 12;
        const playerWaves = PLAYER_WAVES_SCRATCH;
        const botWaves = BOT_WAVES_SCRATCH;
        const drawnWaves = DRAWN_WAVES_SCRATCH;
        playerWaves.length = 0;
        botWaves.length = 0;
        drawnWaves.length = 0;
        let placedBadgesCount = 0;
        const maxPlayerWaves = isCompactScreen ? 4 : 6;
        const maxBotWaves = isCompactScreen ? 4 : 6;
        const maxDrawnWaves = isCompactScreen ? 6 : 10;
        const maxPlayerBadges = isCompactScreen ? 2 : 3;
        const maxBotBadges = isCompactScreen ? 0 : 3;
        let playerBadgesDrawn = 0;
        let botBadgesDrawn = 0;
        for (let i = 0; i < engine.attacks.length; i++) {
          const w = engine.attacks[i];
          if (w.targetId <= 0 || w.troopsRemaining <= 20) continue;
          if (w.attackerId === localPid || w.targetId === localPid) {
            if (playerWaves.length < maxPlayerWaves) playerWaves.push(w);
          } else if (w.troopsRemaining > 120 && botWaves.length < maxBotWaves) {
            botWaves.push(w);
          }
        }
        for (let i = 0; i < playerWaves.length && drawnWaves.length < maxDrawnWaves; i++) drawnWaves.push(playerWaves[i]);
        for (let i = 0; i < botWaves.length && drawnWaves.length < maxDrawnWaves; i++) drawnWaves.push(botWaves[i]);
        let offscreenCueIdx = 0;
        const maxOffscreenCues = isCompactScreen ? 1 : 2;
        const microBadgeFont = isCompactScreen
          ? '700 8px "JetBrains Mono", monospace'
          : '700 8.5px "JetBrains Mono", monospace';

        for (let i = 0; i < drawnWaves.length; i++) {
          const w = drawnWaves[i];
          const atk = engine.getNation(w.attackerId);
          const def = engine.getNation(w.targetId);
          const isPlayerInvolved = w.attackerId === localPid || w.targetId === localPid;
          const isAttackingPlayer = isPlayerInvolved && w.targetId === localPid;

          const worldOx = w.arrowOriginX ?? w.originX ?? atk?.centroidX ?? w.targetX;
          const worldOy = w.arrowOriginY ?? w.originY ?? atk?.centroidY ?? w.targetY;
          const worldTx = w.arrowTipX ?? w.targetX;
          const worldTy = w.arrowTipY ?? w.targetY;
          const worldMx = w.arrowMidX ?? (worldOx + worldTx) * 0.5;
          const worldMy = w.arrowMidY ?? (worldOy + worldTy) * 0.5;

          const ox = toScreenX(worldOx);
          const oy = toScreenY(worldOy);
          let tx = toScreenX(worldTx);
          let ty = toScreenY(worldTy);
          let mx = toScreenX(worldMx);
          let my = toScreenY(worldMy);

          let len = Math.hypot(tx - ox, ty - oy);
          const maxScreenLen = isPlayerInvolved ? (isCompactScreen ? 36 : 44) : (isCompactScreen ? 22 : 28);
          const minScreenLen = isPlayerInvolved ? 12 : 9;
          if (len < 1) {
            const dx = w.arrowDirX ?? 1;
            const dy = w.arrowDirY ?? 0;
            tx = ox + dx * minScreenLen;
            ty = oy + dy * minScreenLen;
            mx = ox + dx * (minScreenLen * 0.5);
            my = oy + dy * (minScreenLen * 0.5);
            len = minScreenLen;
          } else if (len < minScreenLen || len > maxScreenLen) {
            const clampedLen = len < minScreenLen ? minScreenLen : maxScreenLen;
            const s = clampedLen / len;
            tx = ox + (tx - ox) * s;
            ty = oy + (ty - oy) * s;
            mx = ox + (mx - ox) * s;
            my = oy + (my - oy) * s;
            len = clampedLen;
          }

          const curveMidX = 0.25 * ox + 0.5 * mx + 0.25 * tx;
          const curveMidY = 0.25 * oy + 0.5 * my + 0.25 * ty;

          const ourTroops =
            w.attackerId === localPid
              ? Math.round(w.troopsRemaining)
              : Math.round(w.defenderCommittedTroops ?? (def ? def.troops * 0.25 : 0));
          const enemyTroops =
            w.attackerId === localPid
              ? Math.round(w.defenderCommittedTroops ?? (def ? def.troops * 0.25 : 0))
              : Math.round(w.troopsRemaining);

          const isOffScreen =
            Math.max(ox, tx, curveMidX) < -60 ||
            Math.min(ox, tx, curveMidX) > cssW + 60 ||
            Math.max(oy, ty, curveMidY) < -60 ||
            Math.min(oy, ty, curveMidY) > cssH + 60;

          if (isOffScreen) {
            if (isPlayerInvolved && offscreenCueIdx < maxOffscreenCues) {
              offscreenCueIdx++;
              const cx = (ox + tx) * 0.5;
              const cy = (oy + ty) * 0.5;
              const edgeAng = Math.atan2(cy - cssH * 0.5, cx - cssW * 0.5);
              const cueText = `${w.attackerId === localPid ? '⚔' : '🛡'} ${formatCompactNumber(ourTroops)}-${formatCompactNumber(enemyTroops)}`;
              ctx.font = microBadgeFont;
              const tw = measureTextCached(ctx, cueText, microBadgeFont);
              const pw = tw + 12;
              const ph = 13;
              const marginX = pw * 0.5 + 8;
              const marginY = ph * 0.5 + 42;
              const ex = Math.max(marginX, Math.min(cssW - marginX, cssW * 0.5 + Math.cos(edgeAng) * (cssW * 0.45)));
              const ey = Math.max(marginY, Math.min(cssH - marginY - 8, cssH * 0.5 + Math.sin(edgeAng) * (cssH * 0.43)));
              const px = ex - pw * 0.5;
              const py = ey - ph * 0.5;

              ctx.fillStyle = 'rgba(9, 15, 30, 0.86)';
              ctx.fillRect(px, py, pw, ph);
              ctx.strokeStyle = 'rgba(239, 68, 68, 0.78)';
              ctx.lineWidth = 0.8;
              ctx.strokeRect(px, py, pw, ph);

              ctx.fillStyle = '#f8fafc';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(cueText, ex, ey + 0.5);
            }
            continue;
          }

          const endTanX = tx - mx;
          const endTanY = ty - my;
          const endAngle =
            Math.hypot(endTanX, endTanY) > 0.5
              ? Math.atan2(endTanY, endTanX)
              : Math.atan2(ty - oy, tx - ox);

          const baseShaftW = isPlayerInvolved ? 1.7 : 1.05;
          const mainColor = isAttackingPlayer ? '#e11d48' : '#ef4444';
          const coreColor = isAttackingPlayer ? '#fecdd3' : '#fef08a';

          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          // Ultra-thin dark halo
          ctx.strokeStyle = 'rgba(10, 14, 28, 0.78)';
          ctx.lineWidth = baseShaftW + 1.0;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.quadraticCurveTo(mx, my, tx, ty);
          ctx.stroke();

          // Sleek micro ribbon
          ctx.strokeStyle = isPlayerInvolved ? 'rgba(239, 68, 68, 0.88)' : 'rgba(220, 38, 38, 0.56)';
          ctx.lineWidth = baseShaftW;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.quadraticCurveTo(mx, my, tx, ty);
          ctx.stroke();

          // Subtle animated flow dash (hoisted dash array, zero GC)
          ctx.strokeStyle = coreColor;
          ctx.lineWidth = isPlayerInvolved ? 0.85 : 0.55;
          ctx.globalAlpha = isPlayerInvolved ? 0.82 : 0.45;
          ctx.setLineDash(ARROW_DASH);
          ctx.lineDashOffset = dashOffset;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.quadraticCurveTo(mx, my, tx, ty);
          ctx.stroke();
          ctx.setLineDash(EMPTY_DASH);
          ctx.globalAlpha = 1;

          // Tiny origin dot
          ctx.fillStyle = isPlayerInvolved ? '#fca5a5' : '#ef4444';
          ctx.beginPath();
          ctx.arc(ox, oy, isPlayerInvolved ? 1.3 : 0.9, 0, Math.PI * 2);
          ctx.fill();

          // Razor-small spearhead
          ctx.save();
          ctx.translate(tx, ty);
          ctx.rotate(endAngle);
          ctx.fillStyle = mainColor;
          ctx.strokeStyle = '#091122';
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(2.4, 0);
          ctx.lineTo(-4.1, -2.3);
          ctx.lineTo(-2.7, 0);
          ctx.lineTo(-4.1, 2.3);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // Ultra-small precision attack cross + hairline pulse ring (player battles only)
          if (isPlayerInvolved) {
            const crossLen = 2.6;
            ctx.strokeStyle = 'rgba(254, 202, 202, 0.82)';
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(tx - crossLen, ty);
            ctx.lineTo(tx + crossLen, ty);
            ctx.moveTo(tx, ty - crossLen);
            ctx.lineTo(tx, ty + crossLen);
            ctx.stroke();

            const pulseR = 2.2 + ((now * 0.006) % 1.8);
            ctx.beginPath();
            ctx.arc(tx, ty, pulseR, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }

          if (isPlayerInvolved && playerBadgesDrawn < maxPlayerBadges) {
            playerBadgesDrawn++;
            const badgeText =
              w.attackerId === localPid
                ? `⚔ ${formatCompactNumber(ourTroops)}-${formatCompactNumber(enemyTroops)}`
                : `🛡 ${formatCompactNumber(ourTroops)}-${formatCompactNumber(enemyTroops)}`;
            ctx.font = microBadgeFont;
            const tw = measureTextCached(ctx, badgeText, microBadgeFont);
            const pw = Math.min(isCompactScreen ? 104 : 126, Math.max(54, tw + 8));
            const ph = 13;
            const px = Math.max(6, Math.min(cssW - pw - 6, curveMidX - pw * 0.5));
            let py = Math.max(42, Math.min(cssH - ph - 44, curveMidY > 82 ? curveMidY - ph - 5 : curveMidY + 5));

            for (let tries = 0; tries < 4; tries++) {
              let hit = false;
              for (let b = 0; b < placedBadgesCount; b++) {
                const bi = b * 4;
                const bx = PLACED_BADGES_XYWH[bi];
                const by = PLACED_BADGES_XYWH[bi + 1];
                const bw = PLACED_BADGES_XYWH[bi + 2];
                const bh = PLACED_BADGES_XYWH[bi + 3];
                if (px < bx + bw + 3 && px + pw + 3 > bx && py < by + bh + 3 && py + ph + 3 > by) {
                  py = Math.max(42, by - ph - 3);
                  hit = true;
                }
              }
              if (!hit) break;
            }
            if (placedBadgesCount < 64) {
              const bi = placedBadgesCount * 4;
              PLACED_BADGES_XYWH[bi] = px;
              PLACED_BADGES_XYWH[bi + 1] = py;
              PLACED_BADGES_XYWH[bi + 2] = pw;
              PLACED_BADGES_XYWH[bi + 3] = ph;
              placedBadgesCount++;
            }

            ctx.fillStyle = 'rgba(9, 15, 30, 0.84)';
            ctx.fillRect(px, py, pw, ph);
            ctx.strokeStyle = w.attackerId === localPid ? 'rgba(239, 68, 68, 0.78)' : 'rgba(245, 158, 11, 0.78)';
            ctx.lineWidth = 0.75;
            ctx.strokeRect(px, py, pw, ph);

            const totalClash = Math.max(1, ourTroops + enemyTroops);
            const ourShare = Math.max(0.08, Math.min(0.92, ourTroops / totalClash));
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(px + 1, py + ph - 2, (pw - 2) * ourShare, 1.4);
            ctx.fillStyle = '#f43f5e';
            ctx.fillRect(px + 1 + (pw - 2) * ourShare, py + ph - 2, (pw - 2) * (1 - ourShare), 1.4);

            ctx.fillStyle = '#f8fafc';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(badgeText, px + pw * 0.5, py + 5.5, pw - 5);
          } else if (!isPlayerInvolved && cam.zoom >= 2.2 && botBadgesDrawn < maxBotBadges) {
            botBadgesDrawn++;
            const label = `${formatCompactNumber(ourTroops)}-${formatCompactNumber(enemyTroops)}`;
            const botBadgeFont = '700 7.5px "JetBrains Mono", monospace';
            ctx.font = botBadgeFont;
            const tw = measureTextCached(ctx, label, botBadgeFont);
            const pw = tw + 6;
            const ph = 11;
            const px = Math.max(6, Math.min(cssW - pw - 6, curveMidX - pw * 0.5));
            const py = Math.max(42, Math.min(cssH - ph - 44, curveMidY - ph * 0.5));
            if (placedBadgesCount < 64) {
              const bi = placedBadgesCount * 4;
              PLACED_BADGES_XYWH[bi] = px;
              PLACED_BADGES_XYWH[bi + 1] = py;
              PLACED_BADGES_XYWH[bi + 2] = pw;
              PLACED_BADGES_XYWH[bi + 3] = ph;
              placedBadgesCount++;
            }

            ctx.fillStyle = 'rgba(9, 15, 30, 0.76)';
            ctx.fillRect(px, py, pw, ph);
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
            ctx.lineWidth = 0.65;
            ctx.strokeRect(px, py, pw, ph);

            ctx.fillStyle = '#e2e8f0';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, px + pw * 0.5, py + ph * 0.5 + 0.5);
          }
        }
      }

      // Draw Visual Effects
      for (const ef of engine.effects) {
        const t = ef.age / ef.duration;
        const sx = toScreenX(ef.x);
        const sy = toScreenY(ef.y);
        if ((ef.kind === 'cannon' || ef.kind === 'artillery_shell') && ef.tx !== undefined && ef.ty !== undefined) {
          const ex = toScreenX(ef.tx);
          const ey = toScreenY(ef.ty);
          ctx.strokeStyle =
            ef.kind === 'artillery_shell'
              ? `rgba(251, 146, 60, ${1 - t})`
              : `rgba(251, 191, 36, ${1 - t})`;
          ctx.lineWidth = ef.kind === 'artillery_shell' ? 2.0 : 1.6;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          if (ef.kind === 'artillery_shell') {
            ctx.fillStyle = `rgba(254, 215, 170, ${1 - t})`;
            ctx.beginPath();
            ctx.arc(ex, ey, Math.max(2, 3.2 * (1 - t)), 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (ef.kind === 'shockwave' || ef.kind === 'intercept' || ef.kind === 'capture_spark') {
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(4, ef.radius * cam.zoom * t), 0, Math.PI * 2);
          ctx.strokeStyle = ef.color;
          ctx.globalAlpha = 1 - t;
          ctx.lineWidth = ef.kind === 'capture_spark' ? 3 : 2.5;
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (ef.kind === 'explosion' || ef.kind === 'airstrike') {
          const rad = Math.max(6, ef.radius * cam.zoom * (0.35 + t * 0.65));
          const fade = 1 - t;
          ctx.fillStyle = `rgba(249, 115, 22, ${0.42 * fade})`;
          ctx.beginPath();
          ctx.arc(sx, sy, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(254, 240, 138, ${0.9 * fade})`;
          ctx.beginPath();
          ctx.arc(sx, sy, rad * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw Nation Territory Labels (Flag + Name + Vassal/Alliance indicator + Troop Count)
      if (!engine.hideBorders && engine.phase !== 'title') {
        let topId = -1;
        let topTiles = -1;
        for (let i = 0; i < engine.nations.length; i++) {
          const n = engine.nations[i];
          if (n.alive && n.tilesCount > topTiles) {
            topTiles = n.tilesCount;
            topId = n.id;
          }
        }

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        let lastFont = '';

        let labelsDrawn = 0;
        const isLowZoom = cam.zoom < 1.35;
        const isVeryLowZoom = cam.zoom < 1.0;
        const maxLabels =
          cssW < 640
            ? isVeryLowZoom
              ? 4
              : isLowZoom
                ? 8
                : 18
            : isVeryLowZoom
              ? 7
              : isLowZoom
                ? 16
                : engine.nations.length > 120
                  ? 42
                  : 56;

        // Sort visible candidates by priority (Player > Top Empire > Largest tilesCount) using hoisted scratch array (zero GC)
        const visibleCandidates = LABEL_CANDIDATES_SCRATCH;
        visibleCandidates.length = 0;
        for (let i = 0; i < engine.nations.length; i++) {
          const n = engine.nations[i];
          if (!n.alive || n.tilesCount < 5) continue;
          if (n.centroidX < gX0_80 || n.centroidX > gX1_80 || n.centroidY < gY0_40 || n.centroidY > gY1_40) continue;
          visibleCandidates.push(n);
        }
        visibleCandidates.sort((a, b) => {
          if (a.isPlayer !== b.isPlayer) return a.isPlayer ? -1 : 1;
          if ((a.id === topId) !== (b.id === topId)) return a.id === topId ? -1 : 1;
          return b.tilesCount - a.tilesCount;
        });

        let placedLabelsCount = 0;
        for (let i = 0; i < visibleCandidates.length; i++) {
          const n = visibleCandidates[i];
          const sx = toScreenX(n.centroidX);
          const sy = toScreenY(n.centroidY);

          const size = Math.round(
            Math.max(8, Math.min(18, Math.sqrt(n.tilesCount) * 0.4 * (cam.zoom * 0.3)))
          );
          if (!n.isPlayer && n.id !== topId) {
            if (isVeryLowZoom && n.tilesCount < 900) continue;
            if (isLowZoom && n.tilesCount < 220) continue;
            if (size < 8.5 || labelsDrawn >= maxLabels) continue;
          }

          // Lift nation label cleanly above capital crest if centroid coincides with capital
          let labelAnchorY = sy;
          if (n.capitalX >= 0 && n.capitalY >= 0) {
            const capSx = toScreenX(n.capitalX);
            const capSy = toScreenY(n.capitalY);
            const capDist = Math.hypot(capSx - sx, capSy - sy);
            if (capDist < 22) {
              const capR = n.isPlayer
                ? Math.max(5.5, Math.min(12.5, cam.zoom * 1.15))
                : Math.max(3.2, Math.min(9.5, cam.zoom * 0.88));
              labelAnchorY = capSy - capR - Math.max(12, size * 0.95);
            }
          }

          // Full decluttering collision check for ALL nation counts (covers flag + name + troop count)
          const minGapX = Math.max(isLowZoom ? 68 : 54, Math.min(115, n.name.length * size * 0.56));
          const minGapY = Math.max(isLowZoom ? 34 : 26, size * 3.1 + 10);
          if (!n.isPlayer && n.id !== topId) {
            let collides = false;
            for (let p = 0; p < placedLabelsCount; p++) {
              const pi = p * 2;
              if (Math.abs(PLACED_LABELS_XY[pi] - sx) < minGapX && Math.abs(PLACED_LABELS_XY[pi + 1] - labelAnchorY) < minGapY) {
                collides = true;
                break;
              }
            }
            if (collides) continue;
          }
          if (placedLabelsCount < 128) {
            const pi = placedLabelsCount * 2;
            PLACED_LABELS_XY[pi] = sx;
            PLACED_LABELS_XY[pi + 1] = labelAnchorY;
            placedLabelsCount++;
          }
          labelsDrawn++;

          const titleY = labelAnchorY - Math.max(5.5, size * 0.42);
          const showFlag = n.isPlayer || (!isVeryLowZoom && (n.id === topId || (cam.zoom >= 1.15 && size >= 10)));
          if (showFlag) {
            const fw = Math.max(11, Math.round(size * 1.35));
            const fh = Math.max(7, Math.round(fw * 0.66));
            const flagBottom = titleY - Math.max(6, size * 0.62);
            drawCanvasFlag(ctx, n.flagId, n.color.hex, sx - fw / 2, flagBottom - fh, fw, fh);
          }

          const titleFont = `700 ${size}px "Barlow Condensed", sans-serif`;
          if (lastFont !== titleFont) {
            ctx.font = titleFont;
            lastFont = titleFont;
          }
          const prefix =
            n.isZombie
              ? '☣ '
              : n.id === topId && !isVeryLowZoom
                ? '👑 '
                : n.vassalOf === localPid && !isLowZoom
                  ? '🛡 '
                  : n.vassalOf !== null
                    ? '⛓ '
                    : n.traitorUntil > engine.simTime
                      ? '☠ '
                      : '';
          const title = `${prefix}${n.name}`;
          const titleColor = n.isZombie
            ? '#a3e635'
            : n.id === localPid
              ? '#fef08a'
              : n.vassalOf === localPid
                ? '#86efac'
                : '#f8fafc';
          drawCrispText(ctx, title, sx, titleY, titleColor);

          const numSize = Math.max(8, Math.round(size * 0.76));
          const numFont = `700 ${numSize}px "JetBrains Mono", monospace`;
          if (lastFont !== numFont) {
            ctx.font = numFont;
            lastFont = numFont;
          }
          const numY = labelAnchorY + Math.max(6.5, size * 0.66);
          const troopLabel = formatCompactNumber(n.troops);
          drawCrispText(ctx, troopLabel, sx, numY, '#e2e8f0');
        }

        // Draw Capital City Name Badges cleanly below the capital crest
        let capLabelsDrawn = 0;
        const maxCapLabels = cssW < 640 ? (cam.zoom >= 2.2 ? 18 : 10) : cam.zoom >= 2.2 ? 42 : 20;
        let placedCapCount = 0;
        const playerNation = engine.getPlayer();
        if (playerNation && playerNation.alive && playerNation.capitalX >= 0) {
          PLACED_CAP_LABELS_XY[0] = toScreenX(playerNation.capitalX);
          PLACED_CAP_LABELS_XY[1] = toScreenY(playerNation.capitalY);
          placedCapCount = 1;
        }
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';

        for (let i = 0; i < engine.nations.length; i++) {
          const n = engine.nations[i];
          if (!n.alive || n.capitalX < 0 || n.capitalY < 0 || !n.capitalName) continue;
          const isMe = n.id === localPid;
          if (!isMe && cam.zoom < 1.65) continue;
          if (isMe && cam.zoom < 1.35) continue;
          if (!isMe && n.id !== topId && capLabelsDrawn >= maxCapLabels) continue;
          if (n.capitalX < gX0_80 || n.capitalX > gX1_80 || n.capitalY < gY0_40 || n.capitalY > gY1_40) continue;

          const capSx = toScreenX(n.capitalX);
          const capSy = toScreenY(n.capitalY);

          if (!isMe) {
            let collides = false;
            for (let p = 0; p < placedCapCount; p++) {
              const pi = p * 2;
              if (Math.abs(PLACED_CAP_LABELS_XY[pi] - capSx) < 62 && Math.abs(PLACED_CAP_LABELS_XY[pi + 1] - capSy) < 22) {
                collides = true;
                break;
              }
            }
            if (collides) continue;
            if (placedCapCount < 128) {
              const pi = placedCapCount * 2;
              PLACED_CAP_LABELS_XY[pi] = capSx;
              PLACED_CAP_LABELS_XY[pi + 1] = capSy;
              placedCapCount++;
            }
          }

          capLabelsDrawn++;
          const r = isMe
            ? Math.max(5.5, Math.min(12.5, cam.zoom * 1.15))
            : Math.max(3.2, Math.min(9.5, cam.zoom * 0.88));
          const capFontSize = isMe
            ? Math.max(10, Math.min(13, Math.round(8.5 + cam.zoom * 1.0)))
            : Math.max(9, Math.min(12, Math.round(7.5 + cam.zoom * 0.9)));
          const capFont = `600 ${capFontSize}px "Plus Jakarta Sans", sans-serif`;
          if (lastFont !== capFont) {
            ctx.font = capFont;
            lastFont = capFont;
          }

          const labelY = capSy + r + 4.5;
          const capText = n.isZombie ? `☣ ${n.capitalName}` : `★ ${n.capitalName}`;
          drawCrispText(ctx, capText, capSx, labelY, n.isZombie ? '#a3e635' : isMe ? '#fde047' : '#fcd34d', 'rgba(7, 11, 28, 0.95)');
        }
      }

      if (hoverInsideBounds) {
        const hx = toScreenX(hover.gx);
        const hy = toScreenY(hover.gy);
        if (engine.phase === 'spawning') {
          const valid =
            engine.map.terrain[hover.gy * gW + hover.gx] >= TerrainType.Plains &&
            engine.ownerGrid[hover.gy * gW + hover.gx] === 0;
          ctx.beginPath();
          ctx.arc(hx, hy, 2.8 * cam.zoom, 0, Math.PI * 2);
          ctx.strokeStyle = valid ? '#22c55e' : '#ef4444';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (activeToolRef.current.kind === 'build') {
          const check = engine.canBuildAt(localPid, activeToolRef.current.building, hover.gx, hover.gy);
          const idx = hover.gy * gW + hover.gx;
          const biome = engine.getTileBiome(hover.gx, hover.gy);
          const terrain = engine.map.terrain[idx] as TerrainType;
          const resource = engine.getTileResource(hover.gx, hover.gy);
          const isCoast = engine.map.isCoast[idx] === 1;
          const biomeInfo = BIOME_DEFS[biome] ?? BIOME_DEFS[BiomeType.Fertile];
          const syn = calculateBuildingSynergy({
            buildingType: activeToolRef.current.building,
            biome,
            terrain,
            resource,
            isCoast,
            mapId: engine.config.mapId,
            nx: hover.gx / gW,
            ny: hover.gy / gH,
          });

          ctx.beginPath();
          ctx.arc(hx, hy, Math.max(5, 2.4 * cam.zoom), 0, Math.PI * 2);
          ctx.fillStyle = check.ok
            ? syn.bonusPct >= 45
              ? 'rgba(250, 204, 21, 0.42)'
              : 'rgba(34, 197, 94, 0.35)'
            : 'rgba(239, 68, 68, 0.35)';
          ctx.fill();
          ctx.strokeStyle = check.ok ? (syn.bonusPct >= 45 ? '#fde047' : '#4ade80') : '#f87171';
          ctx.lineWidth = 2;
          ctx.stroke();

          const label = check.ok
            ? syn.bonusPct > 0
              ? `${syn.shortTag} · +${syn.bonusPct}% (${syn.totalEfficiencyPct}%) ✓`
              : `${biomeInfo.name} · 100% ✓`
            : check.reason ?? biomeInfo.name;
          const tipFont = '600 11px "Plus Jakarta Sans", sans-serif';
          ctx.font = tipFont;
          const tw = measureTextCached(ctx, label, tipFont);
          const bx = Math.min(cssW - tw - 18, Math.max(8, hx + 12));
          const by = Math.max(24, hy - 22);
          ctx.fillStyle = 'rgba(13, 25, 44, 0.94)';
          ctx.fillRect(bx, by, tw + 12, 20);
          ctx.strokeStyle = check.ok
            ? syn.bonusPct >= 45
              ? 'rgba(250, 204, 21, 0.85)'
              : 'rgba(74, 222, 128, 0.6)'
            : 'rgba(248, 113, 113, 0.6)';
          ctx.lineWidth = 1;
          ctx.strokeRect(bx, by, tw + 12, 20);
          ctx.fillStyle = check.ok ? (syn.bonusPct >= 45 ? '#fef08a' : '#bbf7d0') : '#fecaca';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, bx + 6, by + 10);
        } else if (activeToolRef.current.kind === 'nuke') {
          const r = activeToolRef.current.nuke === 'hydrogen' ? 26 : 15;
          ctx.beginPath();
          ctx.arc(hx, hy, r * cam.zoom, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
          ctx.fill();
          ctx.strokeStyle = '#ef4444';
          ctx.setLineDash(DASH_5_4);
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.setLineDash(EMPTY_DASH);
        } else if (activeToolRef.current.kind === 'pick_puppet') {
          const pId = engine.provinceGrid[hover.gy * gW + hover.gx];
          const pOwner = engine.ownerGrid[hover.gy * gW + hover.gx];
          const player = engine.getPlayer();
          const capProvId =
            player && player.capitalX >= 0 && player.capitalY >= 0
              ? engine.provinceGrid[player.capitalY * gW + player.capitalX]
              : 0;
          const isValid = pId > 0 && pOwner === localPid && pId !== capProvId;
          ctx.beginPath();
          ctx.arc(hx, hy, Math.max(6, 2.6 * cam.zoom), 0, Math.PI * 2);
          ctx.fillStyle = isValid ? 'rgba(139, 92, 246, 0.24)' : 'rgba(239, 68, 68, 0.18)';
          ctx.fill();
          ctx.strokeStyle = isValid ? '#c4b5fd' : '#f87171';
          ctx.setLineDash(DASH_4_3);
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.setLineDash(EMPTY_DASH);
        } else if (engine.phase === 'playing' && cam.zoom >= 1.65 && hoverProvId > 0) {
          if (hoverProvId !== cachedVisualProvId || hudJustTicked) {
            cachedVisualProvId = hoverProvId;
            cachedVisualProvInfo = engine.getProvinceInfo(hover.gx, hover.gy);
          }
          const prov = cachedVisualProvInfo;
          if (prov) {
            const pcx = toScreenX(prov.centerX);
            const pcy = toScreenY(prov.centerY);
            const pRad = Math.max(8, Math.sqrt(prov.tileCount) * 0.52 * cam.zoom);
            ctx.beginPath();
            ctx.arc(pcx, pcy, pRad, 0, Math.PI * 2);
            ctx.strokeStyle =
              prov.ownerId === localPid ? 'rgba(250, 204, 21, 0.42)' : 'rgba(148, 163, 184, 0.35)';
            ctx.setLineDash(DASH_3_3);
            ctx.lineWidth = 1.25;
            ctx.stroke();
            ctx.setLineDash(EMPTY_DASH);
          }
        }
      }

      // Highlight provinces selected on-map for Puppet Nation creation (zero-GC typed lookup)
      const puppetSet = puppetSelectedIdsRef?.current;
      if (engine.phase === 'playing' && activeToolRef.current.kind === 'pick_puppet' && puppetSet && puppetSet.size > 0) {
        puppetSet.forEach((pId) => {
          if (pId <= 0 || pId > engine.map.provinceCount) return;
          const pcx = toScreenX(engine.map.provinceCenterX[pId] ?? 0);
          const pcy = toScreenY(engine.map.provinceCenterY[pId] ?? 0);
          const pRad = Math.max(10, Math.sqrt(engine.map.provinceTileCount[pId] ?? 25) * 0.58 * cam.zoom);
          if (pcx + pRad < -20 || pcx - pRad > cssW + 20 || pcy + pRad < -20 || pcy - pRad > cssH + 20) return;
          ctx.beginPath();
          ctx.arc(pcx, pcy, pRad, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(139, 92, 246, 0.36)';
          ctx.fill();
          ctx.strokeStyle = '#ddd6fe';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✓', pcx, pcy);
        });
      }

      // Draw crisp gold selection highlight around currently pinned province
      const pinnedId = pinnedProvinceIdRef?.current ?? 0;
      if (engine.phase === 'playing' && pinnedId > 0 && pinnedId <= engine.map.provinceCount && activeToolRef.current.kind !== 'pick_puppet') {
        const pcx = toScreenX(engine.map.provinceCenterX[pinnedId] ?? 0);
        const pcy = toScreenY(engine.map.provinceCenterY[pinnedId] ?? 0);
        const pRad = Math.max(10, Math.sqrt(engine.map.provinceTileCount[pinnedId] ?? 25) * 0.56 * cam.zoom);
        ctx.beginPath();
        ctx.arc(pcx, pcy, pRad, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }

      // Mobile touch long-press radial charge ring feedback
      if (touchHoldStart > 0 && !panMoved) {
        const elapsed = now - touchHoldStart;
        if (elapsed > 110) {
          const prog = Math.min(1, (elapsed - 110) / 290);
          ctx.beginPath();
          ctx.arc(touchHoldScreenX, touchHoldScreenY, 24, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      }

      ctx.restore();

      miniTimer += rawDt;
      miniBgTimer += rawDt;
      const mini = minimapCanvasRef.current;
      const minMiniInterval = engine.nations.length > 300 || gW * gH >= 3_500_000 ? 0.5 : 0.25;
      const minMiniBgInterval = engine.nations.length > 300 || gW * gH >= 3_500_000 ? 1.35 : 0.55;
      const forceFirstMini = lastMiniBgPixelVersion === -1 || lastMiniPixelVersion === -1;
      if (
        mini &&
        mini.offsetWidth > 0 &&
        (forceFirstMini || miniTimer >= minMiniInterval) &&
        (forceFirstMini ||
          lastMiniPixelVersion !== lastPixelVersion ||
          lastMiniCamX !== cam.x ||
          lastMiniCamY !== cam.y ||
          lastMiniCamZoom !== cam.zoom)
      ) {
        miniTimer = 0;
        const mCtx = mini.getContext('2d');
        if (mCtx) {
          if (
            miniBgCtx &&
            (lastMiniBgPixelVersion === -1 ||
              miniBgCanvas.width !== mini.width ||
              miniBgCanvas.height !== mini.height ||
              (lastMiniBgPixelVersion !== lastPixelVersion && miniBgTimer >= minMiniBgInterval))
          ) {
            if (miniBgCanvas.width !== mini.width) miniBgCanvas.width = mini.width;
            if (miniBgCanvas.height !== mini.height) miniBgCanvas.height = mini.height;
            miniBgCtx.imageSmoothingEnabled = false;
            miniBgCtx.drawImage(offscreen, 0, 0, mini.width, mini.height);
            lastMiniBgPixelVersion = lastPixelVersion;
            miniBgTimer = 0;
          }
          mCtx.imageSmoothingEnabled = false;
          if (miniBgCtx && lastMiniBgPixelVersion !== -1) {
            mCtx.drawImage(miniBgCanvas, 0, 0);
          } else {
            mCtx.drawImage(offscreen, 0, 0, mini.width, mini.height);
          }

          const scaleX = mini.width / gW;
          const scaleY = mini.height / gH;
          const player = engine.getPlayer();
          if (player && player.alive && player.capitalX >= 0 && player.capitalY >= 0) {
            const mcx = player.capitalX * scaleX;
            const mcy = player.capitalY * scaleY;
            mCtx.fillStyle = '#fde047';
            mCtx.strokeStyle = '#091122';
            mCtx.lineWidth = 1;
            mCtx.beginPath();
            mCtx.moveTo(mcx, mcy - 3.5);
            mCtx.lineTo(mcx + 3.5, mcy);
            mCtx.lineTo(mcx, mcy + 3.5);
            mCtx.lineTo(mcx - 3.5, mcy);
            mCtx.closePath();
            mCtx.fill();
            mCtx.stroke();
          }

          const visW = cssW / cam.zoom;
          const visH = cssH / cam.zoom;
          const vx = (cam.x - visW / 2) * scaleX;
          const vy = (cam.y - visH / 2) * scaleY;
          mCtx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          mCtx.lineWidth = 1.2;
          mCtx.strokeRect(vx, vy, visW * scaleX, visH * scaleY);

          lastMiniPixelVersion = lastPixelVersion;
          lastMiniCamX = cam.x;
          lastMiniCamY = cam.y;
          lastMiniCamZoom = cam.zoom;
        }
      }

      lastDrawMs = performance.now() - drawStart;
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      clearLongPress();
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeld);
    };
  }, [engineRef, activeToolRef, buildingViewModeRef, minimapCanvasRef, cameraRef]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="game-canvas"
      className="block w-full h-full cursor-pointer touch-none"
    />
  );
};
