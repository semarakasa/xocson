import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FrontWarsEngine } from '../game/engine';
import type { BuildingType } from '../game/types';
import { gridToWorldX, gridToWorldZ, sampleGroundHeight } from './glProbe';

const MAX_CAPITALS = 768;
const MAX_BUILDINGS_PER_POOL = 512;
const MAX_UNITS_PER_POOL = 192;
const MAX_SHIPS_PER_POOL = 192;
const MAX_MISSILES = 64;
const MAX_EFFECT_RINGS = 120;

type BuildingArchetype = 'urban' | 'industry' | 'fortress' | 'tech' | 'naval' | 'air_silo';

function getBuildingArchetype(t: BuildingType): BuildingArchetype {
  switch (t) {
    case 'city':
    case 'bank':
    case 'embassy':
    case 'hospital':
      return 'urban';
    case 'defense':
    case 'bunker':
    case 'arsenal':
      return 'fortress';
    case 'radar':
    case 'sam':
    case 'artillery':
    case 'intel':
      return 'tech';
    case 'port':
    case 'shipyard':
      return 'naval';
    case 'airbase':
    case 'silo':
      return 'air_silo';
    default:
      return 'industry';
  }
}

function buildPart(geom: THREE.BufferGeometry, tx = 0, ty = 0, tz = 0, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry {
  const g = geom.index ? geom.toNonIndexed() : geom.clone();
  if (rx !== 0) g.rotateX(rx);
  if (ry !== 0) g.rotateY(ry);
  if (rz !== 0) g.rotateZ(rz);
  g.translate(tx, ty, tz);
  g.computeVertexNormals();
  return g;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  merged.computeBoundingSphere();
  return merged;
}

function createCapitalGeometry(): THREE.BufferGeometry {
  return mergeParts([
    buildPart(new THREE.CylinderGeometry(0.62, 0.78, 0.28, 8), 0, 0.14, 0),
    buildPart(new THREE.BoxGeometry(0.64, 0.72, 0.64), 0, 0.62, 0),
    buildPart(new THREE.CylinderGeometry(0.22, 0.3, 0.65, 8), 0, 1.25, 0),
    buildPart(new THREE.ConeGeometry(0.24, 0.55, 8), 0, 1.82, 0),
  ]);
}

function createCrownRingGeometry(): THREE.BufferGeometry {
  const g = new THREE.TorusGeometry(0.68, 0.08, 8, 20);
  g.rotateX(Math.PI / 2);
  return g;
}

function createArchetypeGeometry(arch: BuildingArchetype): THREE.BufferGeometry {
  switch (arch) {
    case 'urban':
      return mergeParts([
        buildPart(new THREE.BoxGeometry(0.64, 0.16, 0.64), 0, 0.08, 0),
        buildPart(new THREE.BoxGeometry(0.26, 0.75, 0.26), -0.14, 0.52, -0.1),
        buildPart(new THREE.BoxGeometry(0.22, 0.52, 0.22), 0.16, 0.4, 0.12),
        buildPart(new THREE.BoxGeometry(0.2, 0.36, 0.2), -0.12, 0.32, 0.18),
      ]);
    case 'fortress':
      return mergeParts([
        buildPart(new THREE.CylinderGeometry(0.56, 0.68, 0.3, 6), 0, 0.15, 0),
        buildPart(new THREE.BoxGeometry(0.52, 0.42, 0.52), 0, 0.46, 0),
        buildPart(new THREE.CylinderGeometry(0.18, 0.22, 0.28, 6), 0, 0.76, 0),
      ]);
    case 'tech':
      return mergeParts([
        buildPart(new THREE.BoxGeometry(0.56, 0.22, 0.56), 0, 0.11, 0),
        buildPart(new THREE.CylinderGeometry(0.1, 0.16, 0.55, 8), 0, 0.48, 0),
        buildPart(new THREE.ConeGeometry(0.32, 0.22, 10), 0.06, 0.82, 0, 0.5, 0, -0.4),
      ]);
    case 'naval':
      return mergeParts([
        buildPart(new THREE.BoxGeometry(0.75, 0.16, 0.36), 0, 0.08, 0),
        buildPart(new THREE.BoxGeometry(0.26, 0.42, 0.26), -0.16, 0.34, 0),
        buildPart(new THREE.BoxGeometry(0.08, 0.56, 0.08), 0.18, 0.44, 0),
      ]);
    case 'air_silo':
      return mergeParts([
        buildPart(new THREE.CylinderGeometry(0.54, 0.62, 0.18, 12), 0, 0.09, 0),
        buildPart(new THREE.BoxGeometry(0.68, 0.28, 0.4), 0, 0.3, 0),
        buildPart(new THREE.CylinderGeometry(0.12, 0.14, 0.62, 8), 0.18, 0.5, 0),
      ]);
    default: // industry
      return mergeParts([
        buildPart(new THREE.BoxGeometry(0.68, 0.32, 0.5), 0, 0.16, 0),
        buildPart(new THREE.CylinderGeometry(0.09, 0.11, 0.68, 8), -0.18, 0.58, -0.1),
        buildPart(new THREE.CylinderGeometry(0.09, 0.11, 0.56, 8), 0.1, 0.52, -0.1),
      ]);
  }
}

function createInfantryGeometry(): THREE.BufferGeometry {
  return mergeParts([
    buildPart(new THREE.CapsuleGeometry(0.11, 0.24, 4, 6), 0, 0.22, 0.18),
    buildPart(new THREE.CapsuleGeometry(0.11, 0.22, 4, 6), -0.2, 0.2, -0.14),
    buildPart(new THREE.CapsuleGeometry(0.11, 0.22, 4, 6), 0.2, 0.2, -0.14),
  ]);
}

function createTankGeometry(): THREE.BufferGeometry {
  return mergeParts([
    buildPart(new THREE.BoxGeometry(0.48, 0.22, 0.72), 0, 0.15, 0),
    buildPart(new THREE.CylinderGeometry(0.2, 0.24, 0.18, 8), 0, 0.34, -0.04),
    buildPart(new THREE.CylinderGeometry(0.045, 0.045, 0.58, 6), 0, 0.35, 0.36, Math.PI / 2, 0, 0),
  ]);
}

function createArtilleryGeometry(): THREE.BufferGeometry {
  return mergeParts([
    buildPart(new THREE.BoxGeometry(0.42, 0.18, 0.56), 0, 0.12, -0.05),
    buildPart(new THREE.CylinderGeometry(0.05, 0.06, 0.74, 6), 0, 0.38, 0.22, Math.PI / 3, 0, 0),
  ]);
}

function createHeliGeometry(): THREE.BufferGeometry {
  return mergeParts([
    buildPart(new THREE.CapsuleGeometry(0.14, 0.42, 4, 8), 0, 0, 0, Math.PI / 2, 0, 0),
    buildPart(new THREE.BoxGeometry(0.07, 0.09, 0.52), 0, 0.02, -0.42),
    buildPart(new THREE.BoxGeometry(1.05, 0.03, 0.1), 0, 0.2, 0.05),
    buildPart(new THREE.BoxGeometry(0.1, 0.03, 1.05), 0, 0.2, 0.05),
  ]);
}

function createBomberGeometry(): THREE.BufferGeometry {
  return mergeParts([
    buildPart(new THREE.ConeGeometry(0.15, 0.85, 6), 0, 0, 0.1, Math.PI / 2, 0, 0),
    buildPart(new THREE.BoxGeometry(1.15, 0.05, 0.32), 0, 0, -0.04),
    buildPart(new THREE.BoxGeometry(0.42, 0.04, 0.18), 0, 0.04, -0.36),
    buildPart(new THREE.BoxGeometry(0.05, 0.24, 0.2), 0, 0.12, -0.35),
  ]);
}

function createShipGeometry(kind: 'transport' | 'warship' | 'trade'): THREE.BufferGeometry {
  if (kind === 'warship') {
    return mergeParts([
      buildPart(new THREE.BoxGeometry(0.28, 0.16, 0.96), 0, 0.08, 0),
      buildPart(new THREE.ConeGeometry(0.16, 0.32, 4), 0, 0.09, 0.58, Math.PI / 2, Math.PI / 4, 0),
      buildPart(new THREE.BoxGeometry(0.18, 0.24, 0.3), 0, 0.26, -0.08),
      buildPart(new THREE.CylinderGeometry(0.025, 0.03, 0.42, 6), 0, 0.5, -0.1),
    ]);
  }
  if (kind === 'trade') {
    return mergeParts([
      buildPart(new THREE.BoxGeometry(0.32, 0.15, 0.88), 0, 0.08, 0),
      buildPart(new THREE.BoxGeometry(0.22, 0.16, 0.26), 0, 0.22, 0.12),
      buildPart(new THREE.BoxGeometry(0.22, 0.24, 0.2), 0, 0.26, -0.25),
    ]);
  }
  return mergeParts([
    buildPart(new THREE.BoxGeometry(0.36, 0.18, 0.92), 0, 0.09, 0),
    buildPart(new THREE.BoxGeometry(0.24, 0.26, 0.22), 0, 0.28, -0.22),
  ]);
}

function createMissileGeometry(): THREE.BufferGeometry {
  return mergeParts([
    buildPart(new THREE.CylinderGeometry(0.08, 0.09, 0.72, 8), 0, 0, 0, Math.PI / 2, 0, 0),
    buildPart(new THREE.ConeGeometry(0.09, 0.28, 8), 0, 0, 0.48, Math.PI / 2, 0, 0),
  ]);
}

export class ModelsRenderer {
  public readonly group = new THREE.Group();

  private capitalMesh: THREE.InstancedMesh;
  private crownMesh: THREE.InstancedMesh;
  private buildingMeshes: Record<BuildingArchetype, THREE.InstancedMesh>;
  private unitMeshes: Record<'infantry' | 'tank' | 'artillery' | 'helicopter' | 'bomber', THREE.InstancedMesh>;
  private shipMeshes: Record<'transport' | 'warship' | 'trade', THREE.InstancedMesh>;
  private missileMesh: THREE.InstancedMesh;
  private effectMesh: THREE.InstancedMesh;

  private readonly dummy = new THREE.Object3D();
  private readonly tmpColor = new THREE.Color();
  private readonly goldColor = new THREE.Color('#fbbf24');

  constructor() {
    const capMat = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.35 });
    this.capitalMesh = this.makeInstanced(createCapitalGeometry(), capMat, MAX_CAPITALS);

    const crownMat = new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#f59e0b',
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.7,
    });
    this.crownMesh = this.makeInstanced(createCrownRingGeometry(), crownMat, MAX_CAPITALS);

    const bMat = () => new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.25 });
    this.buildingMeshes = {
      urban: this.makeInstanced(createArchetypeGeometry('urban'), bMat(), MAX_BUILDINGS_PER_POOL),
      industry: this.makeInstanced(createArchetypeGeometry('industry'), bMat(), MAX_BUILDINGS_PER_POOL),
      fortress: this.makeInstanced(createArchetypeGeometry('fortress'), bMat(), MAX_BUILDINGS_PER_POOL),
      tech: this.makeInstanced(createArchetypeGeometry('tech'), bMat(), MAX_BUILDINGS_PER_POOL),
      naval: this.makeInstanced(createArchetypeGeometry('naval'), bMat(), MAX_BUILDINGS_PER_POOL),
      air_silo: this.makeInstanced(createArchetypeGeometry('air_silo'), bMat(), MAX_BUILDINGS_PER_POOL),
    };

    const uMat = () => new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.35 });
    this.unitMeshes = {
      infantry: this.makeInstanced(createInfantryGeometry(), uMat(), MAX_UNITS_PER_POOL),
      tank: this.makeInstanced(createTankGeometry(), uMat(), MAX_UNITS_PER_POOL),
      artillery: this.makeInstanced(createArtilleryGeometry(), uMat(), MAX_UNITS_PER_POOL),
      helicopter: this.makeInstanced(createHeliGeometry(), uMat(), MAX_UNITS_PER_POOL),
      bomber: this.makeInstanced(createBomberGeometry(), uMat(), MAX_UNITS_PER_POOL),
    };

    const sMat = () => new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.4 });
    this.shipMeshes = {
      transport: this.makeInstanced(createShipGeometry('transport'), sMat(), MAX_SHIPS_PER_POOL),
      warship: this.makeInstanced(createShipGeometry('warship'), sMat(), MAX_SHIPS_PER_POOL),
      trade: this.makeInstanced(createShipGeometry('trade'), sMat(), MAX_SHIPS_PER_POOL),
    };

    const mMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#ef4444',
      emissiveIntensity: 0.9,
      roughness: 0.3,
    });
    this.missileMesh = this.makeInstanced(createMissileGeometry(), mMat, MAX_MISSILES);

    const eGeom = new THREE.TorusGeometry(0.9, 0.14, 6, 24);
    eGeom.rotateX(Math.PI / 2);
    const eMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.85,
    });
    this.effectMesh = this.makeInstanced(eGeom, eMat, MAX_EFFECT_RINGS);
  }

  private makeInstanced(geom: THREE.BufferGeometry, mat: THREE.Material, count: number): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geom, mat, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }

  public update(engine: FrontWarsEngine, elapsedSec: number, camDist: number) {
    const gw = engine.gridW;
    const gh = engine.gridH;
    const unitScale = Math.max(0.75, Math.min(1.85, camDist * 0.015));

    // 1. Capitals & Crowns
    let capCount = 0;
    let crownCount = 0;
    for (let i = 0; i < engine.nations.length && capCount < MAX_CAPITALS; i++) {
      const n = engine.nations[i];
      if (!n.alive || n.capitalX < 0 || n.capitalY < 0) continue;
      const wx = gridToWorldX(n.capitalX, gw);
      const wz = gridToWorldZ(n.capitalY, gh);
      const gy = sampleGroundHeight(engine.map, n.capitalX, n.capitalY);
      const s = n.isPlayer ? 1.45 * unitScale : 1.08 * unitScale;

      this.dummy.position.set(wx, gy, wz);
      this.dummy.rotation.set(0, n.id * 0.5, 0);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.capitalMesh.setMatrixAt(capCount, this.dummy.matrix);
      this.tmpColor.set(n.color.hex);
      this.capitalMesh.setColorAt(capCount, n.isPlayer ? this.tmpColor.lerp(this.goldColor, 0.3) : this.tmpColor);
      capCount++;

      if (n.isPlayer || n.tilesCount > 140) {
        this.dummy.position.set(wx, gy + (1.9 + Math.sin(elapsedSec * 2.8 + n.id) * 0.14) * s, wz);
        this.dummy.rotation.set(0, elapsedSec * 1.1, 0);
        this.dummy.scale.set(s * 0.9, s * 0.9, s * 0.9);
        this.dummy.updateMatrix();
        this.crownMesh.setMatrixAt(crownCount, this.dummy.matrix);
        crownCount++;
      }
    }
    this.capitalMesh.count = capCount;
    this.capitalMesh.instanceMatrix.needsUpdate = true;
    if (this.capitalMesh.instanceColor) this.capitalMesh.instanceColor.needsUpdate = true;
    this.crownMesh.count = crownCount;
    this.crownMesh.instanceMatrix.needsUpdate = true;

    // 2. Buildings grouped into 6 crisp procedural silhouettes
    const bCounts: Record<BuildingArchetype, number> = {
      urban: 0,
      industry: 0,
      fortress: 0,
      tech: 0,
      naval: 0,
      air_silo: 0,
    };
    for (let i = 0; i < engine.buildings.length; i++) {
      const b = engine.buildings[i];
      if (b.hp <= 0) continue;
      const arch = getBuildingArchetype(b.type);
      const cIdx = bCounts[arch];
      if (cIdx >= MAX_BUILDINGS_PER_POOL) continue;

      const wx = gridToWorldX(b.x, gw);
      const wz = gridToWorldZ(b.y, gh);
      const gy = sampleGroundHeight(engine.map, b.x, b.y);
      const owner = engine.getNation(b.ownerId);
      const bScale = (b.ownerId === 1 ? 1.1 : 0.92) * unitScale;

      this.dummy.position.set(wx, gy, wz);
      this.dummy.rotation.set(0, (b.id % 4) * (Math.PI * 0.5), 0);
      this.dummy.scale.set(bScale, bScale, bScale);
      this.dummy.updateMatrix();

      const mesh = this.buildingMeshes[arch];
      mesh.setMatrixAt(cIdx, this.dummy.matrix);
      const archColor =
        arch === 'urban'
          ? '#eab308'
          : arch === 'industry'
            ? '#f97316'
            : arch === 'fortress'
              ? '#94a3b8'
              : arch === 'naval'
                ? '#38bdf8'
                : arch === 'air_silo'
                  ? '#e11d48'
                  : '#818cf8';
      this.tmpColor.set(archColor);
      if (owner) {
        this.tmpColor.lerp(new THREE.Color(owner.color.hex), 0.42);
      }
      mesh.setColorAt(cIdx, this.tmpColor);
      bCounts[arch] = cIdx + 1;
    }
    for (const arch of Object.keys(bCounts) as BuildingArchetype[]) {
      const mesh = this.buildingMeshes[arch];
      mesh.count = bCounts[arch];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    // 3. Ground & Air Combat Units
    const uCounts = { infantry: 0, tank: 0, artillery: 0, helicopter: 0, bomber: 0 };
    for (let i = 0; i < engine.combatUnits.length; i++) {
      const u = engine.combatUnits[i];
      if (u.hp <= 0) continue;
      const cIdx = uCounts[u.kind];
      if (cIdx >= MAX_UNITS_PER_POOL) continue;

      const wx = gridToWorldX(u.x, gw);
      const wz = gridToWorldZ(u.y, gh);
      const gy = sampleGroundHeight(engine.map, u.x, u.y);
      const cruiseLift =
        u.kind === 'bomber'
          ? 3.8
          : u.kind === 'helicopter'
            ? 2.4 + Math.sin(elapsedSec * 7 + u.id) * 0.16
            : 0.02;
      const yaw = Math.atan2(u.vx, u.vy);
      const s = 1.25 * unitScale;

      this.dummy.position.set(wx, gy + cruiseLift, wz);
      this.dummy.rotation.set(0, yaw, 0);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();

      const mesh = this.unitMeshes[u.kind];
      mesh.setMatrixAt(cIdx, this.dummy.matrix);
      const owner = engine.getNation(u.ownerId);
      this.tmpColor.set(owner?.color.hex ?? '#38bdf8');
      mesh.setColorAt(cIdx, this.tmpColor);
      uCounts[u.kind] = cIdx + 1;
    }
    for (const kind of Object.keys(uCounts) as Array<keyof typeof uCounts>) {
      const mesh = this.unitMeshes[kind];
      mesh.count = uCounts[kind];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    // 4. Naval Ships
    const sCounts = { transport: 0, warship: 0, trade: 0 };
    for (let i = 0; i < engine.navalUnits.length; i++) {
      const u = engine.navalUnits[i];
      if (u.hp <= 0) continue;
      const cIdx = sCounts[u.kind];
      if (cIdx >= MAX_SHIPS_PER_POOL) continue;

      const wx = gridToWorldX(u.x, gw);
      const wz = gridToWorldZ(u.y, gh);
      const yaw = Math.atan2(u.vx, u.vy);
      const bob = Math.sin(elapsedSec * 2.4 + u.id) * 0.04;
      const s = 1.35 * unitScale;

      this.dummy.position.set(wx, 0.04 + bob, wz);
      this.dummy.rotation.set(0, yaw, 0);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();

      const mesh = this.shipMeshes[u.kind];
      mesh.setMatrixAt(cIdx, this.dummy.matrix);
      const owner = engine.getNation(u.ownerId);
      this.tmpColor.set(owner?.color.hex ?? '#e2e8f0');
      mesh.setColorAt(cIdx, this.tmpColor);
      sCounts[u.kind] = cIdx + 1;
    }
    for (const kind of Object.keys(sCounts) as Array<keyof typeof sCounts>) {
      const mesh = this.shipMeshes[kind];
      mesh.count = sCounts[kind];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    // 5. Missiles & Nukes (Ballistic 3D arcs)
    let mCount = 0;
    for (let i = 0; i < engine.missiles.length && mCount < MAX_MISSILES; i++) {
      const m = engine.missiles[i];
      const wx = gridToWorldX(m.x, gw);
      const wz = gridToWorldZ(m.y, gh);
      const arcPeak = m.kind === 'sam_interceptor' ? 5.0 : m.kind === 'mirv' || m.kind === 'hydrogen' ? 18.0 : 12.0;
      const arcY = sampleGroundHeight(engine.map, m.x, m.y) + Math.sin(m.progress * Math.PI) * arcPeak + 0.5;
      const dx = m.targetX - m.startX;
      const dz = m.targetY - m.startY;
      const yaw = Math.atan2(dx, dz);
      const pitch = -Math.cos(m.progress * Math.PI) * 0.75;
      const s = 1.6 * unitScale;

      this.dummy.position.set(wx, arcY, wz);
      this.dummy.rotation.set(pitch, yaw, 0);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.missileMesh.setMatrixAt(mCount, this.dummy.matrix);
      mCount++;
    }
    this.missileMesh.count = mCount;
    this.missileMesh.instanceMatrix.needsUpdate = true;

    // 6. 3D Visual Effect Rings
    let eCount = 0;
    for (let i = 0; i < engine.effects.length && eCount < MAX_EFFECT_RINGS; i++) {
      const ef = engine.effects[i];
      const t = Math.max(0, Math.min(1, ef.age / Math.max(0.05, ef.duration)));
      const wx = gridToWorldX(ef.x, gw);
      const wz = gridToWorldZ(ef.y, gh);
      const gy = sampleGroundHeight(engine.map, ef.x, ef.y) + 0.2;
      const r = Math.max(0.35, ef.radius * 0.14 * (0.35 + t * 0.85));

      this.dummy.position.set(wx, gy, wz);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(r, 1 - t * 0.5, r);
      this.dummy.updateMatrix();
      this.effectMesh.setMatrixAt(eCount, this.dummy.matrix);
      this.tmpColor.set(ef.color);
      this.effectMesh.setColorAt(eCount, this.tmpColor);
      eCount++;
    }
    this.effectMesh.count = eCount;
    this.effectMesh.instanceMatrix.needsUpdate = true;
    if (this.effectMesh.instanceColor) this.effectMesh.instanceColor.needsUpdate = true;
  }

  public dispose() {
    this.capitalMesh.geometry.dispose();
    (this.capitalMesh.material as THREE.Material).dispose();
    this.crownMesh.geometry.dispose();
    (this.crownMesh.material as THREE.Material).dispose();
    for (const m of Object.values(this.buildingMeshes)) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    for (const m of Object.values(this.unitMeshes)) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    for (const m of Object.values(this.shipMeshes)) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.missileMesh.geometry.dispose();
    (this.missileMesh.material as THREE.Material).dispose();
    this.effectMesh.geometry.dispose();
    (this.effectMesh.material as THREE.Material).dispose();
  }
}
