import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FrontWarsEngine } from '../game/engine';
import { drawCanvasFlag } from '../game/flags';
import { BIOME_DEFS, calculateBuildingSynergy, formatCompactNumber } from '../game/rules';
import {
  BiomeType,
  BuildingType,
  BuildingViewMode,
  NukeType,
  ProvinceInfo,
  TerrainType,
} from '../game/types';
import { ArrowsRenderer } from '../three/arrows';
import {
  detectSoftwareGl,
  gridToWorldX,
  gridToWorldZ,
  sampleGroundHeight,
  WORLD_SCALE,
  worldToGridX,
  worldToGridZ,
} from '../three/glProbe';
import { ModelsRenderer } from '../three/models';
import { TerrainRenderer } from '../three/terrain';

export type ActiveTool =
  | { kind: 'none' }
  | { kind: 'build'; building: BuildingType }
  | { kind: 'nuke'; nuke: NukeType };

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  yaw: number;
  pitch: number;
}

interface MapCanvas3DProps {
  engineRef: React.MutableRefObject<FrontWarsEngine>;
  activeToolRef: React.MutableRefObject<ActiveTool>;
  buildingViewModeRef: React.MutableRefObject<BuildingViewMode>;
  minimapCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  cameraRef: React.MutableRefObject<CameraState>;
  onMapLeftClick: (gx: number, gy: number) => void;
  onMapRightClick: (gx: number, gy: number, clientX: number, clientY: number) => void;
  onHudTick: () => void;
  onHoverProvinceChange?: (info: ProvinceInfo | null, gx?: number, gy?: number) => void;
}

function drawCrispText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fillColor: string,
  outlineColor = 'rgba(7, 11, 28, 0.94)'
) {
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = outlineColor;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fillColor;
  ctx.fillText(text, x, y);
}

export const MapCanvas3D: React.FC<MapCanvas3DProps> = ({
  engineRef,
  activeToolRef,
  buildingViewModeRef,
  minimapCanvasRef,
  cameraRef,
  onMapLeftClick,
  onMapRightClick,
  onHudTick,
  onHoverProvinceChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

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
    const container = containerRef.current;
    const glCanvas = webglCanvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    if (!container || !glCanvas || !overlayCanvas) return;

    const overlayCtx = overlayCanvas.getContext('2d');
    if (!overlayCtx) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        antialias: window.innerWidth >= 768,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      return;
    }

    const rawGl = renderer.getContext();
    const isSoftwareGl = detectSoftwareGl(rawGl);
    const getDpr = () =>
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.25 : 1.75);

    renderer.setPixelRatio(getDpr());
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#061529');
    scene.fog = new THREE.FogExp2('#071830', 0.0021);

    const camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.8, 950);

    // Procedural studio/horizon IBL via RoomEnvironment (zero external .hdr files)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const hemiLight = new THREE.HemisphereLight('#93c5fd', '#0f172a', 0.92);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff7ed', 1.48);
    sunLight.position.set(85, 130, 72);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 15;
      sunLight.shadow.camera.far = 380;
      const sc = 130;
      sunLight.shadow.camera.left = -sc;
      sunLight.shadow.camera.right = sc;
      sunLight.shadow.camera.top = sc;
      sunLight.shadow.camera.bottom = -sc;
    }
    scene.add(sunLight);

    const terrainRenderer = new TerrainRenderer();
    const modelsRenderer = new ModelsRenderer();
    const arrowsRenderer = new ArrowsRenderer();
    scene.add(terrainRenderer.group);
    scene.add(modelsRenderer.group);
    scene.add(arrowsRenderer.group);

    // Selection/Placement cursor ring in 3D space
    const cursorRingGeom = new THREE.RingGeometry(0.65, 0.95, 28);
    cursorRingGeom.rotateX(-Math.PI / 2);
    const cursorRingMat = new THREE.MeshBasicMaterial({
      color: '#4ade80',
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cursorRingMesh = new THREE.Mesh(cursorRingGeom, cursorRingMat);
    cursorRingMesh.visible = false;
    cursorRingMesh.renderOrder = 5;
    scene.add(cursorRingMesh);

    // Offscreen minimap downsample staging canvas
    const offscreen = document.createElement('canvas');
    offscreen.width = engineRef.current.gridW;
    offscreen.height = engineRef.current.gridH;
    const offCtx = offscreen.getContext('2d');
    let offImageData: ImageData | null = offCtx
      ? offCtx.createImageData(offscreen.width, offscreen.height)
      : null;

    let cssW = 1280;
    let cssH = 720;
    let lastCssW = 0;
    let lastCssH = 0;
    let lastDpr = 0;
    let contextLost = false;

    const handleResize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = getDpr();
      const rw = Math.max(1, Math.round(rect.width));
      const rh = Math.max(1, Math.round(rect.height));
      if (rw === lastCssW && rh === lastCssH && dpr === lastDpr) return;

      lastCssW = rw;
      lastCssH = rh;
      lastDpr = dpr;
      cssW = rw;
      cssH = rh;

      renderer?.setPixelRatio(dpr);
      renderer?.setSize(rw, rh, false);

      overlayCanvas.width = Math.max(1, Math.floor(rw * dpr));
      overlayCanvas.height = Math.max(1, Math.floor(rh * dpr));

      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();

      const gW = engineRef.current.gridW;
      const gH = engineRef.current.gridH;
      if (cameraRef.current.zoom <= 0) {
        cameraRef.current.zoom = Math.min(rw / gW, rh / gH) * 1.42;
        cameraRef.current.x = gW / 2;
        cameraRef.current.y = gH / 2;
        if (!Number.isFinite(cameraRef.current.pitch) || cameraRef.current.pitch <= 0) {
          cameraRef.current.pitch = 0.56;
        }
        if (!Number.isFinite(cameraRef.current.yaw)) {
          cameraRef.current.yaw = 0;
        }
      }
    };
    handleResize();

    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Camera distance helper from zoom
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(44 * 0.5));
    const computeCamDistance = (zoom: number, heightPx: number) => {
      const safeZoom = Math.max(0.25, zoom);
      const visWorldH = (heightPx * WORLD_SCALE) / safeZoom;
      return Math.max(7, Math.min(340, visWorldH / (2 * tanHalfFov)));
    };

    const smoothedCam: CameraState = { ...cameraRef.current };
    const syncThreeCamera = (instant = false) => {
      const eng = engineRef.current;
      const tgt = cameraRef.current;
      const factor = instant ? 1 : 0.24;
      smoothedCam.x += (tgt.x - smoothedCam.x) * factor;
      smoothedCam.y += (tgt.y - smoothedCam.y) * factor;
      smoothedCam.zoom += (tgt.zoom - smoothedCam.zoom) * factor;
      smoothedCam.yaw += (tgt.yaw - smoothedCam.yaw) * factor;
      smoothedCam.pitch += (tgt.pitch - smoothedCam.pitch) * factor;

      const tx = gridToWorldX(smoothedCam.x, eng.gridW);
      const tz = gridToWorldZ(smoothedCam.y, eng.gridH);
      const ty = 0.2;

      const dist = computeCamDistance(smoothedCam.zoom, cssH);
      const horiz = dist * Math.sin(smoothedCam.pitch);
      const vert = dist * Math.cos(smoothedCam.pitch);

      const shake = eng.screenShake * eng.screenShake * 1.2;
      const sx = shake > 0.01 ? (Math.random() - 0.5) * shake : 0;
      const sz = shake > 0.01 ? (Math.random() - 0.5) * shake : 0;

      camera.position.set(
        tx + Math.sin(smoothedCam.yaw) * horiz + sx,
        ty + vert,
        tz + Math.cos(smoothedCam.yaw) * horiz + sz
      );
      camera.lookAt(tx, ty, tz);
      camera.updateMatrixWorld();
      return dist;
    };

    // Ultra-fast ray-height intersection against displaced 3D terrain (0.005ms)
    const raycaster = new THREE.Raycaster();
    const ndcVec = new THREE.Vector2();
    const hitVec = new THREE.Vector3();
    const planeMid = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.35);

    const screenToGrid = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      const eng = engineRef.current;
      const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      ndcVec.set(nx, ny);
      raycaster.setFromCamera(ndcVec, camera);

      const ray = raycaster.ray;
      if (!ray.intersectPlane(planeMid, hitVec)) {
        return { gx: -1, gy: -1, inside: false };
      }

      // Refine ray intersection over mountain relief with quick binary steps
      const tMid = camera.position.distanceTo(hitVec);
      const tMin = Math.max(1, tMid - 22);
      const tMax = tMid + 22;
      let tBest = tMid;
      const steps = 14;
      for (let i = 0; i <= steps; i++) {
        const t = tMin + ((tMax - tMin) * i) / steps;
        hitVec.copy(ray.origin).addScaledVector(ray.direction, t);
        const gx = worldToGridX(hitVec.x, eng.gridW);
        const gy = worldToGridZ(hitVec.z, eng.gridH);
        if (gx >= 0 && gx < eng.gridW && gy >= 0 && gy < eng.gridH) {
          const gh = sampleGroundHeight(eng.map, gx, gy);
          if (hitVec.y <= gh) {
            const tPrev = tMin + ((tMax - tMin) * Math.max(0, i - 1)) / steps;
            let lo = tPrev;
            let hi = t;
            for (let b = 0; b < 4; b++) {
              const mid = (lo + hi) * 0.5;
              hitVec.copy(ray.origin).addScaledVector(ray.direction, mid);
              const mgx = worldToGridX(hitVec.x, eng.gridW);
              const mgy = worldToGridZ(hitVec.z, eng.gridH);
              const mgh = sampleGroundHeight(eng.map, mgx, mgy);
              if (hitVec.y <= mgh) hi = mid;
              else lo = mid;
            }
            tBest = (lo + hi) * 0.5;
            break;
          }
        }
      }

      hitVec.copy(ray.origin).addScaledVector(ray.direction, tBest);
      const finalGx = Math.floor(worldToGridX(hitVec.x, eng.gridW));
      const finalGy = Math.floor(worldToGridZ(hitVec.z, eng.gridH));
      return {
        gx: finalGx,
        gy: finalGy,
        inside: finalGx >= 0 && finalGx < eng.gridW && finalGy >= 0 && finalGy < eng.gridH,
      };
    };

    // Pointer / Touch / Orbit / Pan Controls
    const activePointers = new Map<number, { x: number; y: number }>();
    let dragMode: 'none' | 'pan' | 'orbit' = 'none';
    let dragMoved = false;
    let suppressContextMenu = false;
    let downButton = 0;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let lastPinchDist = 0;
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

    const panCameraByScreenDelta = (dx: number, dy: number) => {
      const cam = cameraRef.current;
      const eng = engineRef.current;
      const panFactor = 1 / Math.max(0.25, cam.zoom);
      const cosY = Math.cos(cam.yaw);
      const sinY = Math.sin(cam.yaw);
      const pitchScale = 1 / Math.max(0.32, Math.cos(cam.pitch * 0.8));
      const stepRight = -dx * panFactor;
      const stepForward = -dy * panFactor * pitchScale;

      const worldDx = stepRight * cosY - stepForward * sinY;
      const worldDy = stepRight * sinY + stepForward * cosY;

      cam.x = Math.max(0, Math.min(eng.gridW, cam.x + worldDx));
      cam.y = Math.max(0, Math.min(eng.gridH, cam.y + worldDy));
    };

    const onPointerDown = (e: PointerEvent) => {
      lastPointerTypeRef.current = e.pointerType || 'mouse';
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        container.setPointerCapture(e.pointerId);
      } catch {}

      if (activePointers.size === 2) {
        clearLongPress();
        dragMoved = true;
        dragMode = 'none';
        const pts = Array.from(activePointers.values());
        lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        lastX = (pts[0].x + pts[1].x) * 0.5;
        lastY = (pts[0].y + pts[1].y) * 0.5;
        return;
      }

      if (activePointers.size === 1) {
        downButton = e.button;
        downX = e.clientX;
        downY = e.clientY;
        lastX = e.clientX;
        lastY = e.clientY;
        dragMoved = false;
        suppressContextMenu = false;
        longPressFired = false;

        if (e.button === 2 || e.button === 1 || (e.button === 0 && e.shiftKey)) {
          dragMode = 'orbit';
        } else if (e.button === 0) {
          dragMode = 'pan';
        }

        if (e.pointerType === 'touch') {
          clearLongPress();
          const cx = e.clientX;
          const cy = e.clientY;
          const rect = container.getBoundingClientRect();
          touchHoldStart = performance.now();
          touchHoldScreenX = cx - rect.left;
          touchHoldScreenY = cy - rect.top;
          longPressTimer = window.setTimeout(() => {
            longPressTimer = null;
            touchHoldStart = 0;
            if (!dragMoved && activePointers.size === 1) {
              longPressFired = true;
              dragMode = 'none';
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
        const cam = cameraRef.current;
        const eng = engineRef.current;

        if (lastPinchDist > 0) {
          const factor = dist / lastPinchDist;
          const minZoom = Math.min(cssW / eng.gridW, cssH / eng.gridH) * 0.72;
          cam.zoom = Math.max(minZoom, Math.min(34, cam.zoom * factor));
        }
        panCameraByScreenDelta(midX - lastX, midY - lastY);
        lastPinchDist = dist;
        lastX = midX;
        lastY = midY;
        return;
      }

      if (dragMode === 'none') return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) {
        dragMoved = true;
        if (dragMode === 'orbit' && downButton === 2) {
          suppressContextMenu = true;
        }
        clearLongPress();
      }
      if (dragMoved) {
        if (dragMode === 'pan') {
          panCameraByScreenDelta(dx, dy);
        } else if (dragMode === 'orbit') {
          const cam = cameraRef.current;
          cam.yaw -= dx * 0.0065;
          cam.pitch = Math.max(0.14, Math.min(1.06, cam.pitch + dy * 0.0055));
        }
      }
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      clearLongPress();
      const hadSingle = activePointers.size === 1;
      activePointers.delete(e.pointerId);
      try {
        container.releasePointerCapture(e.pointerId);
      } catch {}
      if (activePointers.size === 1) {
        const rem = Array.from(activePointers.values())[0];
        lastX = rem.x;
        lastY = rem.y;
        dragMode = 'pan';
      } else {
        dragMode = 'none';
      }

      if (hadSingle && !dragMoved && !longPressFired && downButton === 0) {
        const g = screenToGrid(e.clientX, e.clientY);
        if (g.inside) {
          callbacksRef.current.onMapLeftClick(g.gx, g.gy);
        }
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      clearLongPress();
      activePointers.delete(e.pointerId);
      dragMode = 'none';
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      if (suppressContextMenu) {
        suppressContextMenu = false;
        return;
      }
      const g = screenToGrid(e.clientX, e.clientY);
      if (g.inside) {
        callbacksRef.current.onMapRightClick(g.gx, g.gy, e.clientX, e.clientY);
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const eng = engineRef.current;
      const cam = cameraRef.current;
      const before = screenToGrid(e.clientX, e.clientY);
      const factor = e.deltaY < 0 ? 1.18 : 0.85;
      const minZoom = Math.min(cssW / eng.gridW, cssH / eng.gridH) * 0.72;
      const prevZoom = cam.zoom;
      cam.zoom = Math.max(minZoom, Math.min(34, cam.zoom * factor));

      if (before.inside && Math.abs(cam.zoom - prevZoom) > 0.001) {
        const pull = e.deltaY < 0 ? 0.16 : -0.1;
        cam.x = Math.max(0, Math.min(eng.gridW, cam.x + (before.gx - cam.x) * pull));
        cam.y = Math.max(0, Math.min(eng.gridH, cam.y + (before.gy - cam.y) * pull));
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      keysHeldRef.current.add(k);
      if (k === 'r' && !e.ctrlKey && !e.metaKey) {
        cameraRef.current.yaw = 0;
        cameraRef.current.pitch = 0.56;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.key.toLowerCase());
    };
    const clearHeld = () => keysHeldRef.current.clear();

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };

    container.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerup', onPointerUp);
    container.addEventListener('pointercancel', onPointerCancel);
    container.addEventListener('contextmenu', onContextMenu);
    container.addEventListener('wheel', onWheel, { passive: false });
    glCanvas.addEventListener('webglcontextlost', onContextLost);
    glCanvas.addEventListener('webglcontextrestored', onContextRestored);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeld);

    const projVec = new THREE.Vector3();
    const projectWorldToScreen = (wx: number, wy: number, wz: number) => {
      projVec.set(wx, wy, wz);
      projVec.project(camera);
      return {
        x: (projVec.x * 0.5 + 0.5) * cssW,
        y: (-projVec.y * 0.5 + 0.5) * cssH,
        visible: projVec.z >= -1 && projVec.z <= 1,
      };
    };

    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;
    let miniTimer = 0.2;
    let lastMiniPixelVersion = -1;
    let lastMiniCamX = -1;
    let lastMiniCamY = -1;
    let lastMiniCamZoom = -1;
    let lastHoverProvId = -1;
    let lastHoverProvOwner = -1;
    let lastHoverGx = -1;
    let lastHoverGy = -1;
    let lastSwDrawMs = 0;

    const renderFrame = (now: number) => {
      const rawDt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const elapsedSec = now * 0.001;
      const engine = engineRef.current;
      const gW = engine.gridW;
      const gH = engine.gridH;

      // Keyboard smooth pan & 3D orbit
      const keys = keysHeldRef.current;
      const panSpeed = 165 / Math.max(1, cameraRef.current.zoom * 0.25);
      let kdx = 0;
      let kdy = 0;
      if (keys.has('w') || keys.has('arrowup')) kdy += panSpeed * rawDt * 60;
      if (keys.has('s') || keys.has('arrowdown')) kdy -= panSpeed * rawDt * 60;
      if (keys.has('a') || keys.has('arrowleft')) kdx += panSpeed * rawDt * 60;
      if (keys.has('d') || keys.has('arrowright')) kdx -= panSpeed * rawDt * 60;
      if (kdx !== 0 || kdy !== 0) {
        panCameraByScreenDelta(kdx, kdy);
      }
      if (keys.has('q')) cameraRef.current.yaw += 1.45 * rawDt;
      if (keys.has('e')) cameraRef.current.yaw -= 1.45 * rawDt;

      engine.step(rawDt);

      let hudJustTicked = false;
      hudTimer += rawDt;
      if (hudTimer >= 0.24) {
        hudTimer = 0;
        hudJustTicked = true;
        callbacksRef.current.onHudTick();
      }

      const hoverNow = hoverGridRef.current;
      const hoverProvCb = callbacksRef.current.onHoverProvinceChange;
      if (hoverProvCb) {
        const hoverDisabled = lastPointerTypeRef.current === 'touch' || window.innerWidth < 768;
        if (hoverDisabled || (engine.phase !== 'playing' && engine.phase !== 'spawning')) {
          if (lastHoverProvId !== 0) {
            lastHoverProvId = 0;
            lastHoverProvOwner = 0;
            hoverProvCb(null);
          }
        } else {
          const safeHoverInside =
            hoverNow.inside && hoverNow.gx >= 0 && hoverNow.gx < gW && hoverNow.gy >= 0 && hoverNow.gy < gH;
          const pId = safeHoverInside ? engine.provinceGrid[hoverNow.gy * gW + hoverNow.gx] : 0;
          const pOwner = safeHoverInside ? engine.ownerGrid[hoverNow.gy * gW + hoverNow.gx] : 0;
          if (
            pId !== lastHoverProvId ||
            (pId > 0 && (hudJustTicked || pOwner !== lastHoverProvOwner || hoverNow.gx !== lastHoverGx || hoverNow.gy !== lastHoverGy))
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

      // Software WebGL frame pacing (80ms gap + fenceSync) while rendering identical scene
      const shouldDraw3D = !contextLost && renderer && (!isSoftwareGl || now - lastSwDrawMs >= 80);
      if (shouldDraw3D && renderer) {
        if (isSoftwareGl) lastSwDrawMs = now;
        const camDist = syncThreeCamera(lastSwDrawMs === 0);

        terrainRenderer.update(engine, now, elapsedSec);
        modelsRenderer.update(engine, elapsedSec, camDist);
        arrowsRenderer.update(engine, elapsedSec, camDist);

        // Update 3D Cursor Ring during Spawn / Build / Nuke
        const tool = activeToolRef.current;
        if (
          hoverNow.inside &&
          hoverNow.gx >= 0 &&
          hoverNow.gx < gW &&
          hoverNow.gy >= 0 &&
          hoverNow.gy < gH &&
          (engine.phase === 'spawning' || tool.kind !== 'none')
        ) {
          const wx = gridToWorldX(hoverNow.gx, gW);
          const wz = gridToWorldZ(hoverNow.gy, gH);
          const gy = sampleGroundHeight(engine.map, hoverNow.gx, hoverNow.gy);
          cursorRingMesh.position.set(wx, Math.max(0.12, gy + 0.16), wz);
          if (engine.phase === 'spawning') {
            const valid =
              engine.map.terrain[hoverNow.gy * gW + hoverNow.gx] >= TerrainType.Plains &&
              engine.ownerGrid[hoverNow.gy * gW + hoverNow.gx] === 0;
            cursorRingMat.color.set(valid ? '#22c55e' : '#ef4444');
            cursorRingMesh.scale.set(2.2, 1, 2.2);
          } else if (tool.kind === 'build') {
            const chk = engine.canBuildAt(1, tool.building, hoverNow.gx, hoverNow.gy);
            cursorRingMat.color.set(chk.ok ? '#4ade80' : '#f87171');
            cursorRingMesh.scale.set(2.0, 1, 2.0);
          } else if (tool.kind === 'nuke') {
            cursorRingMat.color.set('#ef4444');
            const rad = tool.nuke === 'hydrogen' ? 3.2 : 1.9;
            cursorRingMesh.scale.set(rad, 1, rad);
          }
          cursorRingMesh.visible = true;
        } else {
          cursorRingMesh.visible = false;
        }

        renderer.render(scene, camera);

        if (isSoftwareGl && rawGl && 'fenceSync' in rawGl && typeof rawGl.fenceSync === 'function') {
          const gl2 = rawGl as WebGL2RenderingContext;
          const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl2.flush();
          if (sync) gl2.deleteSync(sync);
        }

        // Render Crisp 2D Projected HUD Overlay atop 3D WebGL
        const dpr = getDpr();
        overlayCtx.save();
        overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
        overlayCtx.scale(dpr, dpr);

        const cam = cameraRef.current;

        // 1. Nation Labels & Flags projected from 3D world centers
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

          overlayCtx.textAlign = 'center';
          overlayCtx.textBaseline = 'middle';
          const placedLabels: Array<{ x: number; y: number }> = [];
          const maxLabels = cssW < 640 ? 18 : engine.nations.length > 120 ? 38 : 58;
          let labelsDrawn = 0;

          for (let i = 0; i < engine.nations.length; i++) {
            const n = engine.nations[i];
            if (!n.alive || n.tilesCount < 5) continue;
            const wx = gridToWorldX(n.centroidX, gW);
            const wz = gridToWorldZ(n.centroidY, gH);
            const wy = sampleGroundHeight(engine.map, n.centroidX, n.centroidY) + 1.1;
            const pt = projectWorldToScreen(wx, wy, wz);
            if (!pt.visible || pt.x < -70 || pt.x > cssW + 70 || pt.y < 36 || pt.y > cssH - 40) continue;

            const size = Math.round(Math.max(8.5, Math.min(16, Math.sqrt(n.tilesCount) * 0.35 * (cam.zoom * 0.28))));
            if (size < 8.5 && !n.isPlayer && n.id !== topId) continue;
            if (!n.isPlayer && n.id !== topId && labelsDrawn >= maxLabels) continue;

            let collides = false;
            if (!n.isPlayer && n.id !== topId) {
              for (let p = 0; p < placedLabels.length; p++) {
                const pl = placedLabels[p];
                if (Math.abs(pl.x - pt.x) < 54 && Math.abs(pl.y - pt.y) < 22) {
                  collides = true;
                  break;
                }
              }
            }
            if (collides) continue;
            placedLabels.push({ x: pt.x, y: pt.y });
            labelsDrawn++;

            const titleY = pt.y - 6;
            if (n.isPlayer || n.id === topId || size >= 9) {
              const fw = Math.max(12, Math.round(size * 1.3));
              const fh = Math.max(8, Math.round(fw * 0.65));
              drawCanvasFlag(overlayCtx, n.flagId, n.color.hex, pt.x - fw / 2, titleY - fh - 7, fw, fh);
            }

            overlayCtx.font = `700 ${size}px "Barlow Condensed", sans-serif`;
            const prefix = n.id === topId ? '👑 ' : n.vassalOf === 1 ? '🛡 ' : '';
            drawCrispText(
              overlayCtx,
              `${prefix}${n.name}`,
              pt.x,
              titleY,
              n.isPlayer ? '#fef08a' : n.vassalOf === 1 ? '#86efac' : '#f8fafc'
            );

            overlayCtx.font = `700 ${Math.max(8, Math.round(size * 0.78))}px "JetBrains Mono", monospace`;
            drawCrispText(overlayCtx, formatCompactNumber(n.troops), pt.x, pt.y + 8, '#e2e8f0');
          }

          // Capital City Names
          if (cam.zoom >= 1.35) {
            overlayCtx.textBaseline = 'top';
            let capsDrawn = 0;
            const maxCaps = cssW < 640 ? 10 : 28;
            for (let i = 0; i < engine.nations.length && capsDrawn < maxCaps; i++) {
              const n = engine.nations[i];
              if (!n.alive || n.capitalX < 0 || n.capitalY < 0 || !n.capitalName) continue;
              if (!n.isPlayer && cam.zoom < 1.8 && n.id !== topId) continue;
              const wx = gridToWorldX(n.capitalX, gW);
              const wz = gridToWorldZ(n.capitalY, gH);
              const wy = sampleGroundHeight(engine.map, n.capitalX, n.capitalY) + 0.15;
              const pt = projectWorldToScreen(wx, wy, wz);
              if (!pt.visible || pt.x < 10 || pt.x > cssW - 10 || pt.y < 48 || pt.y > cssH - 48) continue;
              capsDrawn++;
              overlayCtx.font = n.isPlayer
                ? '700 11px "Plus Jakarta Sans", sans-serif'
                : '600 10px "Plus Jakarta Sans", sans-serif';
              drawCrispText(overlayCtx, `★ ${n.capitalName}`, pt.x, pt.y + 9, n.isPlayer ? '#fde047' : '#fcd34d');
            }
          }
        }

        // 2. Decluttered On-Arrow Combat Telemetry Badges + Off-Screen War Cues
        if (engine.phase === 'playing') {
          const placedBadges: Array<{ x: number; y: number; w: number; h: number }> = [];
          let offscreenCueIdx = 0;

          for (let wi = 0; wi < engine.attacks.length; wi++) {
            const w = engine.attacks[wi];
            if (w.troopsRemaining <= 20) continue;
            const isPlayerInvolved = w.attackerId === 1 || w.targetId === 1;
            if (!isPlayerInvolved && cam.zoom < 1.65) continue;

            const ox = w.arrowOriginX ?? w.originX ?? w.targetX;
            const oy = w.arrowOriginY ?? w.originY ?? w.targetY;
            const tx = w.arrowTipX ?? w.targetX;
            const ty = w.arrowTipY ?? w.targetY;
            const mx = w.arrowMidX ?? (ox + tx) * 0.5;
            const my = w.arrowMidY ?? (oy + ty) * 0.5;

            const wx = gridToWorldX(mx, gW);
            const wz = gridToWorldZ(my, gH);
            const wy = sampleGroundHeight(engine.map, mx, my) + 2.1;
            const pt = projectWorldToScreen(wx, wy, wz);

            const defNation = w.targetId > 0 ? engine.getNation(w.targetId) : undefined;
            const atkNation = engine.getNation(w.attackerId);
            const enemyNation = w.attackerId === 1 ? defNation : atkNation;
            const enemyNameRaw = enemyNation?.name ?? 'Wilayah Bebas';
            const enemyShort = enemyNameRaw.length > 13 ? `${enemyNameRaw.slice(0, 12)}…` : enemyNameRaw;

            const ourTroops =
              w.attackerId === 1
                ? Math.round(w.troopsRemaining)
                : Math.round(w.defenderCommittedTroops ?? w.interceptedCounterTroops ?? 0);
            const enemyTroops =
              w.attackerId === 1
                ? Math.round(w.defenderCommittedTroops ?? w.interceptedCounterTroops ?? 0)
                : Math.round(w.troopsRemaining);

            const onScreen = pt.visible && pt.x >= 20 && pt.x <= cssW - 20 && pt.y >= 54 && pt.y <= cssH - 60;
            if (!onScreen) {
              if (isPlayerInvolved && offscreenCueIdx < 2) {
                offscreenCueIdx++;
                const dirX = pt.visible ? pt.x - cssW * 0.5 : -(pt.x - cssW * 0.5);
                const dirY = pt.visible ? pt.y - cssH * 0.5 : -(pt.y - cssH * 0.5);
                const ang = Math.atan2(dirY, dirX);
                const ex = Math.max(78, Math.min(cssW - 78, cssW * 0.5 + Math.cos(ang) * (cssW * 0.42)));
                const ey = Math.max(76, Math.min(cssH - 76, cssH * 0.5 + Math.sin(ang) * (cssH * 0.36)));
                const cue = `⚔ ${formatCompactNumber(ourTroops)} vs ${formatCompactNumber(enemyTroops)}`;
                overlayCtx.font = '700 10px "JetBrains Mono", monospace';
                const cw = overlayCtx.measureText(cue).width + 22;
                const px = Math.max(8, Math.min(cssW - cw - 8, ex - cw * 0.5));
                overlayCtx.fillStyle = 'rgba(11, 18, 36, 0.92)';
                overlayCtx.fillRect(px, ey - 10, cw, 20);
                overlayCtx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
                overlayCtx.lineWidth = 1;
                overlayCtx.strokeRect(px, ey - 10, cw, 20);
                overlayCtx.fillStyle = '#f8fafc';
                overlayCtx.textAlign = 'center';
                overlayCtx.textBaseline = 'middle';
                overlayCtx.fillText(cue, px + cw * 0.5, ey);
              }
              continue;
            }

            if (isPlayerInvolved) {
              const headline =
                w.attackerId === 1
                  ? `⚔ Kita ${formatCompactNumber(ourTroops)} vs ${enemyShort} ${formatCompactNumber(enemyTroops)}`
                  : `🛡 Kita ${formatCompactNumber(ourTroops)} vs ${enemyShort} ${formatCompactNumber(enemyTroops)}`;
              const tilesCap = w.tilesCaptured ?? 0;
              const ourLoss = Math.round(w.attackerLosses ?? 0);
              const defLoss = Math.round(w.defenderLosses ?? 0);
              const subLine = `+${tilesCap} petak · Gugur ${formatCompactNumber(ourLoss)} / ${formatCompactNumber(defLoss)}`;

              const bMask = w.blockerMask ?? 0;
              let primaryBlocker = '';
              if (bMask & 2) primaryBlocker = 'Bunker Baja';
              else if (bMask & 4) primaryBlocker = 'Artileri';
              else if (bMask & 1) primaryBlocker = 'Benteng';
              else if (bMask & 16) primaryBlocker = 'Ibu Kota';
              else if (bMask & 32) primaryBlocker = 'Pegunungan';
              else if (bMask & 128) primaryBlocker = 'Suplai Jauh';

              const isCompact = cssW < 640;
              overlayCtx.font = isCompact ? '700 9.5px "JetBrains Mono", monospace' : '700 10px "JetBrains Mono", monospace';
              const wHead = overlayCtx.measureText(headline).width;
              overlayCtx.font = '600 8.5px "JetBrains Mono", monospace';
              const wSub = overlayCtx.measureText(subLine).width;
              const blockerLine = primaryBlocker ? `⚠ ${primaryBlocker}` : '';
              const pw = Math.min(isCompact ? 216 : 258, Math.max(wHead, wSub, 110) + 14);
              const ph = blockerLine ? 40 : 30;

              let px = Math.max(8, Math.min(cssW - pw - 8, pt.x - pw * 0.5));
              let py = Math.max(54, Math.min(cssH - ph - 58, pt.y - ph - 16));

              // Resolve badge collisions cleanly so multiple front cards never overlap
              for (let tries = 0; tries < 5; tries++) {
                let hit = false;
                for (let b = 0; b < placedBadges.length; b++) {
                  const box = placedBadges[b];
                  if (px < box.x + box.w + 4 && px + pw + 4 > box.x && py < box.y + box.h + 4 && py + ph + 4 > box.y) {
                    py = Math.max(54, box.y - ph - 6);
                    hit = true;
                  }
                }
                if (!hit) break;
              }
              placedBadges.push({ x: px, y: py, w: pw, h: ph });

              overlayCtx.beginPath();
              overlayCtx.moveTo(pt.x, pt.y);
              overlayCtx.lineTo(px + pw * 0.5, py + ph);
              overlayCtx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
              overlayCtx.lineWidth = 1.2;
              overlayCtx.stroke();

              overlayCtx.fillStyle = 'rgba(9, 15, 31, 0.92)';
              overlayCtx.fillRect(px, py, pw, ph);
              overlayCtx.strokeStyle = w.attackerId === 1 ? 'rgba(239, 68, 68, 0.92)' : 'rgba(245, 158, 11, 0.92)';
              overlayCtx.lineWidth = 1.1;
              overlayCtx.strokeRect(px, py, pw, ph);

              overlayCtx.fillStyle = '#f8fafc';
              overlayCtx.textAlign = 'center';
              overlayCtx.textBaseline = 'top';
              overlayCtx.font = isCompact ? '700 9.5px "JetBrains Mono", monospace' : '700 10px "JetBrains Mono", monospace';
              overlayCtx.fillText(headline, px + pw * 0.5, py + 3, pw - 10);

              const totalClash = Math.max(1, ourTroops + enemyTroops);
              const ourShare = Math.max(0.08, Math.min(0.92, ourTroops / totalClash));
              overlayCtx.fillStyle = '#38bdf8';
              overlayCtx.fillRect(px + 5, py + 15, (pw - 10) * ourShare, 2.5);
              overlayCtx.fillStyle = '#f43f5e';
              overlayCtx.fillRect(px + 5 + (pw - 10) * ourShare, py + 15, (pw - 10) * (1 - ourShare), 2.5);

              overlayCtx.fillStyle = '#cbd5e1';
              overlayCtx.font = '600 8.5px "JetBrains Mono", monospace';
              overlayCtx.fillText(subLine, px + pw * 0.5, py + 19, pw - 10);

              if (blockerLine) {
                overlayCtx.fillStyle = '#fcd34d';
                overlayCtx.fillText(blockerLine, px + pw * 0.5, py + 29, pw - 10);
              }
            } else if (placedBadges.length < 8) {
              const label = `⚔ ${formatCompactNumber(ourTroops)} vs ${formatCompactNumber(enemyTroops)}`;
              overlayCtx.font = '700 9px "JetBrains Mono", monospace';
              const pw = overlayCtx.measureText(label).width + 10;
              const ph = 15;
              const px = Math.max(8, Math.min(cssW - pw - 8, pt.x - pw * 0.5));
              const py = Math.max(54, Math.min(cssH - ph - 58, pt.y - ph * 0.5));
              placedBadges.push({ x: px, y: py, w: pw, h: ph });
              overlayCtx.fillStyle = 'rgba(11, 18, 36, 0.88)';
              overlayCtx.fillRect(px, py, pw, ph);
              overlayCtx.strokeStyle = 'rgba(239, 68, 68, 0.78)';
              overlayCtx.lineWidth = 1;
              overlayCtx.strokeRect(px, py, pw, ph);
              overlayCtx.fillStyle = '#f8fafc';
              overlayCtx.textAlign = 'center';
              overlayCtx.textBaseline = 'middle';
              overlayCtx.fillText(label, px + pw * 0.5, py + ph * 0.5);
            }
          }
        }

        // 3. Build placement regional bonus floating tooltip
        if (
          hoverNow.inside &&
          hoverNow.gx >= 0 &&
          hoverNow.gx < gW &&
          hoverNow.gy >= 0 &&
          hoverNow.gy < gH &&
          tool.kind === 'build'
        ) {
          const idx = hoverNow.gy * gW + hoverNow.gx;
          const check = engine.canBuildAt(1, tool.building, hoverNow.gx, hoverNow.gy);
          const biome = engine.getTileBiome(hoverNow.gx, hoverNow.gy);
          const biomeInfo = BIOME_DEFS[biome] ?? BIOME_DEFS[BiomeType.Fertile];
          const syn = calculateBuildingSynergy({
            buildingType: tool.building,
            biome,
            terrain: engine.map.terrain[idx] as TerrainType,
            resource: engine.getTileResource(hoverNow.gx, hoverNow.gy),
            isCoast: engine.map.isCoast[idx] === 1,
            mapId: engine.config.mapId,
            nx: hoverNow.gx / gW,
            ny: hoverNow.gy / gH,
          });
          const label = check.ok
            ? syn.bonusPct > 0
              ? `${syn.shortTag} · +${syn.bonusPct}% ✓`
              : `${biomeInfo.name} · 100% ✓`
            : check.reason ?? biomeInfo.name;

          const wx = gridToWorldX(hoverNow.gx, gW);
          const wz = gridToWorldZ(hoverNow.gy, gH);
          const wy = sampleGroundHeight(engine.map, hoverNow.gx, hoverNow.gy) + 0.6;
          const pt = projectWorldToScreen(wx, wy, wz);
          if (pt.visible) {
            overlayCtx.font = '600 11px "Plus Jakarta Sans", sans-serif';
            const tw = overlayCtx.measureText(label).width;
            const bx = Math.min(cssW - tw - 18, Math.max(8, pt.x + 12));
            const by = Math.max(52, pt.y - 24);
            overlayCtx.fillStyle = 'rgba(13, 25, 44, 0.94)';
            overlayCtx.fillRect(bx, by, tw + 12, 20);
            overlayCtx.strokeStyle = check.ok ? 'rgba(74, 222, 128, 0.7)' : 'rgba(248, 113, 113, 0.7)';
            overlayCtx.lineWidth = 1;
            overlayCtx.strokeRect(bx, by, tw + 12, 20);
            overlayCtx.fillStyle = check.ok ? '#bbf7d0' : '#fecaca';
            overlayCtx.textAlign = 'left';
            overlayCtx.textBaseline = 'middle';
            overlayCtx.fillText(label, bx + 6, by + 10);
          }
        }

        // Mobile long-press ring
        if (touchHoldStart > 0 && !dragMoved) {
          const el = now - touchHoldStart;
          if (el > 110) {
            const prog = Math.min(1, (el - 110) / 290);
            overlayCtx.beginPath();
            overlayCtx.arc(touchHoldScreenX, touchHoldScreenY, 24, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
            overlayCtx.strokeStyle = 'rgba(56, 189, 248, 0.88)';
            overlayCtx.lineWidth = 3;
            overlayCtx.stroke();
          }
        }

        overlayCtx.restore();
      }

      // Throttled Minimap Canvas Sync
      miniTimer += rawDt;
      const mini = minimapCanvasRef.current;
      const camNow = cameraRef.current;
      if (
        mini &&
        offCtx &&
        miniTimer >= 0.22 &&
        (lastMiniPixelVersion !== engine.pixelVersion ||
          lastMiniCamX !== camNow.x ||
          lastMiniCamY !== camNow.y ||
          lastMiniCamZoom !== camNow.zoom)
      ) {
        miniTimer = 0;
        if (offscreen.width !== gW || offscreen.height !== gH) {
          offscreen.width = gW;
          offscreen.height = gH;
          offImageData = offCtx.createImageData(gW, gH);
          lastMiniPixelVersion = -1;
        }
        if (offImageData && lastMiniPixelVersion !== engine.pixelVersion) {
          offImageData.data.set(engine.rgbaBuffer);
          offCtx.putImageData(offImageData, 0, 0);
        }
        const mCtx = mini.getContext('2d');
        if (mCtx) {
          mCtx.imageSmoothingEnabled = false;
          mCtx.drawImage(offscreen, 0, 0, mini.width, mini.height);
          const scaleX = mini.width / gW;
          const scaleY = mini.height / gH;
          const player = engine.getPlayer();
          if (player && player.alive && player.capitalX >= 0 && player.capitalY >= 0) {
            const mcx = player.capitalX * scaleX;
            const mcy = player.capitalY * scaleY;
            mCtx.fillStyle = '#fde047';
            mCtx.fillRect(mcx - 2, mcy - 2, 4, 4);
          }
          const visW = cssW / Math.max(0.25, camNow.zoom);
          const visH = cssH / Math.max(0.25, camNow.zoom);
          const vx = (camNow.x - visW / 2) * scaleX;
          const vy = (camNow.y - visH / 2) * scaleY;
          mCtx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
          mCtx.lineWidth = 1.2;
          mCtx.strokeRect(vx, vy, visW * scaleX, visH * scaleY);

          lastMiniPixelVersion = engine.pixelVersion;
          lastMiniCamX = camNow.x;
          lastMiniCamY = camNow.y;
          lastMiniCamZoom = camNow.zoom;
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      clearLongPress();
      cancelAnimationFrame(rafId);
      ro.disconnect();
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('pointercancel', onPointerCancel);
      container.removeEventListener('contextmenu', onContextMenu);
      container.removeEventListener('wheel', onWheel);
      glCanvas.removeEventListener('webglcontextlost', onContextLost);
      glCanvas.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeld);

      cursorRingGeom.dispose();
      cursorRingMat.dispose();
      terrainRenderer.dispose();
      modelsRenderer.dispose();
      arrowsRenderer.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer?.dispose();
    };
  }, [engineRef, activeToolRef, buildingViewModeRef, minimapCanvasRef, cameraRef]);

  return (
    <div
      ref={containerRef}
      data-testid="game-map-3d"
      className="relative w-full h-full cursor-pointer touch-none select-none overflow-hidden"
    >
      <canvas ref={webglCanvasRef} data-testid="game-canvas" className="block w-full h-full" />
      <canvas
        ref={overlayCanvasRef}
        className="pointer-events-none absolute inset-0 block w-full h-full"
      />
    </div>
  );
};
