import * as THREE from 'three';
import type { FrontWarsEngine } from '../game/engine';
import { sampleGroundHeight, WORLD_SCALE } from './glProbe';

export class TerrainRenderer {
  public readonly group = new THREE.Group();
  public terrainMesh: THREE.Mesh | null = null;
  public waterMesh: THREE.Mesh | null = null;
  public skirtMesh: THREE.Mesh | null = null;
  private texture: THREE.DataTexture | null = null;
  private lastPixelVersion = -1;
  private lastSyncTime = 0;
  private lastGridW = 0;
  private lastGridH = 0;
  private lastMapSeed = -1;
  private lastMapId = '';

  public readonly waterUniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color('#061a33') },
    uShallowColor: { value: new THREE.Color('#0c4a6e') },
  };

  public syncMapGeometry(engine: FrontWarsEngine) {
    const needsRebuild =
      !this.terrainMesh ||
      this.lastGridW !== engine.gridW ||
      this.lastGridH !== engine.gridH ||
      this.lastMapSeed !== (engine.config.mapSeed ?? 0) ||
      this.lastMapId !== engine.config.mapId;

    if (!needsRebuild) return;

    this.dispose();

    this.lastGridW = engine.gridW;
    this.lastGridH = engine.gridH;
    this.lastMapSeed = engine.config.mapSeed ?? 0;
    this.lastMapId = engine.config.mapId;
    this.lastPixelVersion = -1;

    const worldW = engine.gridW * WORLD_SCALE;
    const worldH = engine.gridH * WORLD_SCALE;

    const segX = Math.min(280, Math.max(96, Math.round(engine.gridW / 8)));
    const segY = Math.min(150, Math.max(64, Math.round(engine.gridH / 8)));

    const geom = new THREE.PlaneGeometry(worldW, worldH, segX, segY);
    geom.rotateX(-Math.PI / 2);

    // Flip UV Y once so v=0 samples top row (North, gy=0) with zero CPU texture-flip overhead
    const uvAttr = geom.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setY(i, 1 - uvAttr.getY(i));
    }
    uvAttr.needsUpdate = true;

    const posAttr = geom.attributes.position as THREE.BufferAttribute;
    const halfW = worldW * 0.5;
    const halfH = worldH * 0.5;
    for (let i = 0; i < posAttr.count; i++) {
      const wx = posAttr.getX(i);
      const wz = posAttr.getZ(i);
      const gx = ((wx + halfW) / worldW) * (engine.gridW - 1);
      const gy = ((wz + halfH) / worldH) * (engine.gridH - 1);
      const h = sampleGroundHeight(engine.map, gx, gy);
      posAttr.setY(i, h);
    }
    posAttr.needsUpdate = true;
    geom.computeVertexNormals();

    this.texture = new THREE.DataTexture(
      engine.rgbaBuffer,
      engine.gridW,
      engine.gridH,
      THREE.RGBAFormat,
      THREE.UnsignedByteType
    );
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.flipY = false;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.texture.needsUpdate = true;

    const mat = new THREE.MeshStandardMaterial({
      map: this.texture,
      roughness: 0.85,
      metalness: 0.05,
    });

    this.terrainMesh = new THREE.Mesh(geom, mat);
    this.terrainMesh.receiveShadow = true;
    this.group.add(this.terrainMesh);

    // Sleek animated translucent water plane
    const waterGeom = new THREE.PlaneGeometry(worldW * 1.18, worldH * 1.18, 1, 1);
    waterGeom.rotateX(-Math.PI / 2);
    const waterMat = new THREE.ShaderMaterial({
      uniforms: this.waterUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vWorldUv;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldUv = wp.xz * 0.085;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        varying vec2 vWorldUv;
        void main() {
          float w1 = sin(vWorldUv.x * 2.4 + uTime * 1.15) * cos(vWorldUv.y * 2.1 - uTime * 0.9);
          float w2 = sin((vWorldUv.x + vWorldUv.y) * 3.7 - uTime * 1.45);
          float ripple = (w1 + w2) * 0.5;
          vec3 col = mix(uDeepColor, uShallowColor, clamp(0.45 + ripple * 0.25, 0.0, 1.0));
          float glint = smoothstep(0.68, 0.95, ripple) * 0.12;
          gl_FragColor = vec4(col + vec3(0.25, 0.55, 0.85) * glint, 0.34);
        }
      `,
    });
    this.waterMesh = new THREE.Mesh(waterGeom, waterMat);
    this.waterMesh.position.y = -0.02;
    this.group.add(this.waterMesh);

    // Crisp tabletop base frame beneath the map
    const skirtGeom = new THREE.BoxGeometry(worldW + 1.2, 2.2, worldH + 1.2);
    const skirtMat = new THREE.MeshStandardMaterial({
      color: '#0b1220',
      roughness: 0.9,
      metalness: 0.15,
    });
    this.skirtMesh = new THREE.Mesh(skirtGeom, skirtMat);
    this.skirtMesh.position.y = -1.72;
    this.group.add(this.skirtMesh);
  }

  public update(engine: FrontWarsEngine, nowMs: number, elapsedSec: number) {
    this.syncMapGeometry(engine);
    this.waterUniforms.uTime.value = elapsedSec;

    if (this.texture && engine.pixelVersion !== this.lastPixelVersion && nowMs - this.lastSyncTime >= 45) {
      this.texture.needsUpdate = true;
      this.lastPixelVersion = engine.pixelVersion;
      this.lastSyncTime = nowMs;
    }
  }

  public dispose() {
    if (this.terrainMesh) {
      this.terrainMesh.geometry.dispose();
      (this.terrainMesh.material as THREE.Material).dispose();
      this.group.remove(this.terrainMesh);
      this.terrainMesh = null;
    }
    if (this.waterMesh) {
      this.waterMesh.geometry.dispose();
      (this.waterMesh.material as THREE.Material).dispose();
      this.group.remove(this.waterMesh);
      this.waterMesh = null;
    }
    if (this.skirtMesh) {
      this.skirtMesh.geometry.dispose();
      (this.skirtMesh.material as THREE.Material).dispose();
      this.group.remove(this.skirtMesh);
      this.skirtMesh = null;
    }
    if (this.texture) {
      this.texture.dispose();
      this.texture = null;
    }
  }
}
