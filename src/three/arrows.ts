import * as THREE from 'three';
import type { FrontWarsEngine } from '../game/engine';
import { gridToWorldX, gridToWorldZ, sampleGroundHeight } from './glProbe';

const MAX_ARROWS = 32;
const SEGMENTS = 26;
const VERTS_PER_RIBBON = (SEGMENTS + 1) * 2;
const MAX_MISSILE_ARCS = 16;
const ARC_POINTS = 20;

interface ArrowSlot {
  ribbonMesh: THREE.Mesh;
  ribbonPos: Float32Array;
  ribbonMat: THREE.ShaderMaterial;
  headMesh: THREE.Mesh;
  headMat: THREE.MeshBasicMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
}

function createRibbonGeometry(): { geom: THREE.BufferGeometry; pos: Float32Array } {
  const pos = new Float32Array(VERTS_PER_RIBBON * 3);
  const uv = new Float32Array(VERTS_PER_RIBBON * 2);
  const indices: number[] = [];

  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS;
    uv[i * 4 + 0] = t;
    uv[i * 4 + 1] = 0;
    uv[i * 4 + 2] = t;
    uv[i * 4 + 3] = 1;

    if (i < SEGMENTS) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geom.setAttribute('position', posAttr);
  geom.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geom.setIndex(indices);
  return { geom, pos };
}

function createArrowShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#ef4444') },
      uCoreColor: { value: new THREE.Color('#fecaca') },
      uOpacity: { value: 0.92 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uCoreColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float edge = abs(vUv.y - 0.5) * 2.0;
        float chevronDist = abs(vUv.y - 0.5) * 1.15;
        float phase = fract(vUv.x * 4.5 - uTime * 2.1 - chevronDist);
        float chevron = smoothstep(0.68, 0.94, phase) * (1.0 - smoothstep(0.94, 1.0, phase));
        float tipFade = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
        float rimGlow = smoothstep(0.76, 0.98, edge);
        vec3 col = mix(uColor, uCoreColor, chevron * 0.85 + rimGlow * 0.45);
        float alpha = uOpacity * tipFade * (0.72 + chevron * 0.28);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createSpearheadGeometry(): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(0.62, 1.45, 4);
  g.rotateX(Math.PI / 2);
  g.rotateZ(Math.PI / 4);
  g.scale(1.1, 0.42, 1.0);
  g.computeVertexNormals();
  return g;
}

export class ArrowsRenderer {
  public readonly group = new THREE.Group();
  private readonly slots: ArrowSlot[] = [];
  private readonly missileArcs: THREE.Line[] = [];
  private readonly headGeom: THREE.BufferGeometry;
  private readonly ringGeom: THREE.BufferGeometry;

  private readonly p0 = new THREE.Vector3();
  private readonly p1 = new THREE.Vector3();
  private readonly p2 = new THREE.Vector3();
  private readonly prevPt = new THREE.Vector3();
  private readonly currPt = new THREE.Vector3();

  constructor() {
    this.headGeom = createSpearheadGeometry();
    this.ringGeom = new THREE.RingGeometry(0.45, 0.72, 24);
    this.ringGeom.rotateX(-Math.PI / 2);

    for (let i = 0; i < MAX_ARROWS; i++) {
      const { geom, pos } = createRibbonGeometry();
      const ribbonMat = createArrowShaderMaterial();
      const ribbonMesh = new THREE.Mesh(geom, ribbonMat);
      ribbonMesh.frustumCulled = false;
      ribbonMesh.visible = false;
      ribbonMesh.renderOrder = 3;

      const headMat = new THREE.MeshBasicMaterial({
        color: '#ef4444',
        transparent: true,
        opacity: 0.96,
      });
      const headMesh = new THREE.Mesh(this.headGeom, headMat);
      headMesh.frustumCulled = false;
      headMesh.visible = false;
      headMesh.renderOrder = 4;

      const ringMat = new THREE.MeshBasicMaterial({
        color: '#fca5a5',
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(this.ringGeom, ringMat);
      ringMesh.frustumCulled = false;
      ringMesh.visible = false;
      ringMesh.renderOrder = 2;

      this.group.add(ribbonMesh, headMesh, ringMesh);
      this.slots.push({ ribbonMesh, ribbonPos: pos, ribbonMat, headMesh, headMat, ringMesh, ringMat });
    }

    for (let i = 0; i < MAX_MISSILE_ARCS; i++) {
      const positions = new Float32Array(ARC_POINTS * 3);
      const geom = new THREE.BufferGeometry();
      const attr = new THREE.BufferAttribute(positions, 3);
      attr.setUsage(THREE.DynamicDrawUsage);
      geom.setAttribute('position', attr);
      const mat = new THREE.LineBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.75 });
      const line = new THREE.Line(geom, mat);
      line.frustumCulled = false;
      line.visible = false;
      this.group.add(line);
      this.missileArcs.push(line);
    }
  }

  public update(engine: FrontWarsEngine, elapsedSec: number, camDist: number) {
    const gw = engine.gridW;
    const gh = engine.gridH;
    const widthScale = Math.max(0.7, Math.min(2.1, camDist * 0.014));

    // Prioritize player-involved battles first, then largest ongoing fronts
    let used = 0;
    const renderWave = (
      ox: number,
      oy: number,
      mx: number,
      my: number,
      tx: number,
      ty: number,
      isPlayerInvolved: boolean,
      troops: number,
      targetOwnerId: number
    ) => {
      if (used >= MAX_ARROWS) return;
      const slot = this.slots[used++];

      const wx0 = gridToWorldX(ox, gw);
      const wz0 = gridToWorldZ(oy, gh);
      const wx1 = gridToWorldX(mx, gw);
      const wz1 = gridToWorldZ(my, gh);
      const wx2 = gridToWorldX(tx, gw);
      const wz2 = gridToWorldZ(ty, gh);

      const h0 = sampleGroundHeight(engine.map, ox, oy);
      const h1 = sampleGroundHeight(engine.map, mx, my);
      const h2 = sampleGroundHeight(engine.map, tx, ty);
      const span = Math.hypot(wx2 - wx0, wz2 - wz0);
      const archLift = Math.min(4.2, Math.max(0.85, span * 0.22));
      const baseLift = 0.42;

      this.p0.set(wx0, Math.max(0.35, h0 + baseLift), wz0);
      this.p1.set(wx1, Math.max(h0, h1, h2) + baseLift + archLift, wz1);
      this.p2.set(wx2, Math.max(0.4, h2 + baseLift), wz2);

      const arrowWidth = (isPlayerInvolved ? 0.56 : 0.42) * widthScale * Math.min(1.35, 0.85 + troops / 25_000);
      const pos = slot.ribbonPos;

      for (let s = 0; s <= SEGMENTS; s++) {
        const t = s / SEGMENTS;
        const omt = 1 - t;
        // Quadratic Bezier evaluated directly into zero-GC vector
        const cx = omt * omt * this.p0.x + 2 * omt * t * this.p1.x + t * t * this.p2.x;
        const cy = omt * omt * this.p0.y + 2 * omt * t * this.p1.y + t * t * this.p2.y;
        const cz = omt * omt * this.p0.z + 2 * omt * t * this.p1.z + t * t * this.p2.z;
        this.currPt.set(cx, cy, cz);

        // Analytic tangent of quadratic Bezier: 2*(1-t)*(P1-P0) + 2*t*(P2-P1)
        const dx = 2 * omt * (this.p1.x - this.p0.x) + 2 * t * (this.p2.x - this.p1.x);
        const dz = 2 * omt * (this.p1.z - this.p0.z) + 2 * t * (this.p2.z - this.p1.z);
        const lenXZ = Math.max(0.001, Math.hypot(dx, dz));
        const perpX = -dz / lenXZ;
        const perpZ = dx / lenXZ;

        // Taper smoothly at origin & just before spearhead collar
        const profile = 0.55 + 0.55 * Math.sin(Math.min(1, t * 1.05) * Math.PI * 0.82);
        const hw = arrowWidth * profile;

        const base = s * 6;
        pos[base + 0] = cx - perpX * hw;
        pos[base + 1] = cy;
        pos[base + 2] = cz - perpZ * hw;
        pos[base + 3] = cx + perpX * hw;
        pos[base + 4] = cy;
        pos[base + 5] = cz + perpZ * hw;

        if (s === SEGMENTS - 1) {
          this.prevPt.copy(this.currPt);
        }
      }

      const posAttr = slot.ribbonMesh.geometry.attributes.position as THREE.BufferAttribute;
      posAttr.needsUpdate = true;

      // Red tactical combat arrow with glowing pale-crimson chevrons; violet-orange if AI vs AI
      const isPlayerAttack = isPlayerInvolved && targetOwnerId !== 1;
      const isAttackingPlayer = isPlayerInvolved && targetOwnerId === 1;
      if (isPlayerAttack) {
        slot.ribbonMat.uniforms.uColor.value.set('#ef4444');
        slot.ribbonMat.uniforms.uCoreColor.value.set('#fef08a');
        slot.headMat.color.set('#dc2626');
        slot.ringMat.color.set('#f87171');
      } else if (isAttackingPlayer) {
        slot.ribbonMat.uniforms.uColor.value.set('#e11d48');
        slot.ribbonMat.uniforms.uCoreColor.value.set('#fecdd3');
        slot.headMat.color.set('#be123c');
        slot.ringMat.color.set('#fb7185');
      } else {
        slot.ribbonMat.uniforms.uColor.value.set('#dc2626');
        slot.ribbonMat.uniforms.uCoreColor.value.set('#fed7aa');
        slot.headMat.color.set('#b91c1c');
        slot.ringMat.color.set('#f87171');
      }

      slot.ribbonMat.uniforms.uTime.value = elapsedSec;
      slot.ribbonMat.uniforms.uOpacity.value = isPlayerInvolved ? 0.94 : 0.72;
      slot.ribbonMesh.visible = true;

      // Position & orient 3D Spearhead cone along final curve tangent
      slot.headMesh.position.copy(this.p2);
      slot.headMesh.lookAt(
        this.p2.x + (this.p2.x - this.prevPt.x),
        this.p2.y + (this.p2.y - this.prevPt.y) * 0.45,
        this.p2.z + (this.p2.z - this.prevPt.z)
      );
      const hs = Math.max(0.85, widthScale * (isPlayerInvolved ? 1.25 : 0.92));
      slot.headMesh.scale.set(hs, hs, hs);
      slot.headMesh.visible = true;

      // Pulsing target ring at tip
      const pulse = 0.85 + Math.sin(elapsedSec * 5.2 + used) * 0.22;
      slot.ringMesh.position.set(this.p2.x, Math.max(0.25, h2 + 0.14), this.p2.z);
      slot.ringMesh.scale.set(pulse * hs, pulse * hs, pulse * hs);
      slot.ringMesh.visible = isPlayerInvolved;
    };

    for (let i = 0; i < engine.attacks.length && used < MAX_ARROWS; i++) {
      const w = engine.attacks[i];
      if (w.troopsRemaining <= 20) continue;
      if (w.attackerId !== 1 && w.targetId !== 1) continue;
      const ox = w.arrowOriginX ?? w.originX ?? w.targetX;
      const oy = w.arrowOriginY ?? w.originY ?? w.targetY;
      const tx = w.arrowTipX ?? w.targetX;
      const ty = w.arrowTipY ?? w.targetY;
      const mx = w.arrowMidX ?? (ox + tx) * 0.5;
      const my = w.arrowMidY ?? (oy + ty) * 0.5;
      renderWave(ox, oy, mx, my, tx, ty, true, w.troopsRemaining, w.targetId);
    }

    for (let i = 0; i < engine.attacks.length && used < MAX_ARROWS; i++) {
      const w = engine.attacks[i];
      if (w.troopsRemaining <= 120 || w.attackerId === 1 || w.targetId === 1) continue;
      const ox = w.arrowOriginX ?? w.originX ?? w.targetX;
      const oy = w.arrowOriginY ?? w.originY ?? w.targetY;
      const tx = w.arrowTipX ?? w.targetX;
      const ty = w.arrowTipY ?? w.targetY;
      const mx = w.arrowMidX ?? (ox + tx) * 0.5;
      const my = w.arrowMidY ?? (oy + ty) * 0.5;
      renderWave(ox, oy, mx, my, tx, ty, false, w.troopsRemaining, w.targetId);
    }

    for (let i = used; i < MAX_ARROWS; i++) {
      this.slots[i].ribbonMesh.visible = false;
      this.slots[i].headMesh.visible = false;
      this.slots[i].ringMesh.visible = false;
    }

    // Missile trajectory arcs
    let mArcUsed = 0;
    for (let i = 0; i < engine.missiles.length && mArcUsed < MAX_MISSILE_ARCS; i++) {
      const m = engine.missiles[i];
      const line = this.missileArcs[mArcUsed++];
      const posAttr = line.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const sx = gridToWorldX(m.startX, gw);
      const sz = gridToWorldZ(m.startY, gh);
      const ex = gridToWorldX(m.targetX, gw);
      const ez = gridToWorldZ(m.targetY, gh);
      const peak = m.kind === 'sam_interceptor' ? 5.0 : m.kind === 'mirv' || m.kind === 'hydrogen' ? 18.0 : 12.0;

      for (let k = 0; k < ARC_POINTS; k++) {
        const t = k / (ARC_POINTS - 1);
        const gx = m.startX + (m.targetX - m.startX) * t;
        const gy = m.startY + (m.targetY - m.startY) * t;
        const ghSample = sampleGroundHeight(engine.map, gx, gy);
        arr[k * 3 + 0] = sx + (ex - sx) * t;
        arr[k * 3 + 1] = ghSample + Math.sin(t * Math.PI) * peak + 0.5;
        arr[k * 3 + 2] = sz + (ez - sz) * t;
      }
      posAttr.needsUpdate = true;
      (line.material as THREE.LineBasicMaterial).color.set(
        m.kind === 'sam_interceptor' ? '#38bdf8' : m.kind === 'atom' || m.kind === 'hydrogen' ? '#ef4444' : '#f97316'
      );
      line.visible = true;
    }
    for (let i = mArcUsed; i < MAX_MISSILE_ARCS; i++) {
      this.missileArcs[i].visible = false;
    }
  }

  public dispose() {
    this.headGeom.dispose();
    this.ringGeom.dispose();
    for (const slot of this.slots) {
      slot.ribbonMesh.geometry.dispose();
      slot.ribbonMat.dispose();
      slot.headMat.dispose();
      slot.ringMat.dispose();
    }
    for (const line of this.missileArcs) {
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    }
  }
}
