import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import type { MaterialLibrary } from './textures';
import type { ChunkEntry, RoadQueryResult, WorldGraph, WorldManifest } from './types';

const KNOWN_COBBLE_STREETS = [
  "king's parade",
  'trinity lane',
  'senate house passage',
  'senate house hill',
  'garret hostel lane',
  "st edward's passage",
  'free school lane',
  'rose crescent',
  'green street',
];

const GROUND_UV_SCALE: Record<string, number> = {
  road_cobble: 2.6,
  road_asphalt: 5.0,
  cycleway: 4.5,
  footway: 3.2,
  park_grass: 20.0,
  water_cam: 10.0,
};

const FACADE_UV_SCALE: Record<string, [number, number]> = {
  building_limestone: [11.2, 13.6], // 4 bays x 4 storeys
  building_brick: [10.0, 12.0],
  building_modern: [15.0, 14.0],
};

interface WallSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
}

export class WorldLoader {
  private scene: THREE.Scene;
  private lib: MaterialLibrary;
  private gltfLoader: GLTFLoader;
  private chunkIndex = new Map<string, ChunkEntry>();
  private loaded = new Map<string, THREE.Group>();
  private chunkWalls = new Map<string, WallSegment[]>();
  private loading = new Set<string>();
  private lastCenterKey = '';

  public manifest!: WorldManifest;
  public graph!: WorldGraph;

  constructor(scene: THREE.Scene, lib: MaterialLibrary) {
    this.scene = scene;
    this.lib = lib;
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(dracoLoader);
  }

  async init(): Promise<void> {
    const [mRes, gRes] = await Promise.all([
      fetch('/world/manifest.json'),
      fetch('/world/graph.json'),
    ]);
    if (!mRes.ok || !gRes.ok) {
      throw new Error('Could not load /world/manifest.json or /world/graph.json');
    }
    this.manifest = (await mRes.json()) as WorldManifest;
    this.graph = (await gRes.json()) as WorldGraph;

    for (const chunk of this.manifest.chunks) {
      this.chunkIndex.set(`${chunk.cx},${chunk.cz}`, chunk);
    }
  }

  updateStreaming(playerX: number, playerZ: number): void {
    const size = this.manifest.chunkSize;
    const cx = Math.floor(playerX / size);
    const cz = Math.floor(playerZ / size);
    const centerKey = `${cx},${cz}`;

    if (centerKey === this.lastCenterKey) return;
    this.lastCenterKey = centerKey;

    const loadRadius = 2; // 5x5 chunks around cyclist
    const keepRadius = 3;

    for (let dx = -loadRadius; dx <= loadRadius; dx++) {
      for (let dz = -loadRadius; dz <= loadRadius; dz++) {
        const key = `${cx + dx},${cz + dz}`;
        const entry = this.chunkIndex.get(key);
        if (entry && !this.loaded.has(key) && !this.loading.has(key)) {
          this.loadChunk(key, entry);
        }
      }
    }

    for (const [key, group] of this.loaded.entries()) {
      const [kx, kz] = key.split(',').map(Number);
      if (Math.abs(kx - cx) > keepRadius || Math.abs(kz - cz) > keepRadius) {
        this.scene.remove(group);
        group.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();
          }
        });
        this.loaded.delete(key);
        this.chunkWalls.delete(key);
      }
    }
  }

  private detectLayerName(mesh: THREE.Mesh): string {
    const candidates: string[] = [mesh.name || ''];
    if (mesh.parent?.name) candidates.push(mesh.parent.name);
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      for (const m of mat) if (m.name) candidates.push(m.name);
    } else if (mat?.name) {
      candidates.push(mat.name);
    }

    const joined = candidates.join(' ').toLowerCase();
    for (const key of Object.keys(this.lib.materials)) {
      if (joined.includes(key)) return key;
    }
    if (joined.includes('building')) return 'building_limestone';
    return 'road_asphalt';
  }

  private loadChunk(key: string, entry: ChunkEntry): void {
    this.loading.add(key);
    this.gltfLoader.load(
      `/world/${entry.file}`,
      (gltf) => {
        gltf.scene.updateMatrixWorld(true);
        const chunkGroup = new THREE.Group();
        const walls: WallSegment[] = [];

        const roofPos: number[] = [];
        const roofNorm: number[] = [];
        const roofUv: number[] = [];

        gltf.scene.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return;
          const layer = this.detectLayerName(child);
          const worldGeom = child.geometry.clone();
          worldGeom.applyMatrix4(child.matrixWorld);
          const nonIdx = worldGeom.index ? worldGeom.toNonIndexed() : worldGeom;
          if (nonIdx !== worldGeom) worldGeom.dispose();

          if (layer.startsWith('building')) {
            const [tileW, tileH] = FACADE_UV_SCALE[layer] || [11.2, 13.6];
            const wallGeom = this.splitBuildingGeometry(
              nonIdx,
              tileW,
              tileH,
              roofPos,
              roofNorm,
              roofUv,
              walls,
            );
            nonIdx.dispose();

            if (wallGeom) {
              const wallMesh = new THREE.Mesh(wallGeom, this.lib.materials[layer]);
              wallMesh.castShadow = true;
              wallMesh.receiveShadow = true;
              chunkGroup.add(wallMesh);
            }
          } else {
            const tile = GROUND_UV_SCALE[layer] ?? 5.0;
            this.applyPlanarUVs(nonIdx, tile);
            nonIdx.computeVertexNormals();
            const mat = this.lib.materials[layer] || this.lib.materials.road_asphalt;
            const groundMesh = new THREE.Mesh(nonIdx, mat);
            groundMesh.receiveShadow = true;
            chunkGroup.add(groundMesh);
          }
        });

        // One batched slate roof mesh per chunk
        if (roofPos.length > 0) {
          const roofGeom = new THREE.BufferGeometry();
          roofGeom.setAttribute('position', new THREE.Float32BufferAttribute(roofPos, 3));
          roofGeom.setAttribute('normal', new THREE.Float32BufferAttribute(roofNorm, 3));
          roofGeom.setAttribute('uv', new THREE.Float32BufferAttribute(roofUv, 2));
          const roofMesh = new THREE.Mesh(roofGeom, this.lib.roofMaterial);
          roofMesh.castShadow = true;
          roofMesh.receiveShadow = true;
          chunkGroup.add(roofMesh);
        }

        // Free raw glTF geometries
        gltf.scene.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();
          }
        });

        this.scene.add(chunkGroup);
        this.loaded.set(key, chunkGroup);
        this.chunkWalls.set(key, walls);
        this.loading.delete(key);
      },
      undefined,
      (err) => {
        console.error(`Failed loading ${entry.file}:`, err);
        this.loading.delete(key);
      },
    );
  }

  private applyPlanarUVs(geom: THREE.BufferGeometry, tileMeters: number): void {
    const pos = geom.getAttribute('position');
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = pos.getX(i) / tileMeters;
      uvs[i * 2 + 1] = pos.getZ(i) / tileMeters;
    }
    geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }

  private splitBuildingGeometry(
    geom: THREE.BufferGeometry,
    tileW: number,
    tileH: number,
    roofPos: number[],
    roofNorm: number[],
    roofUv: number[],
    wallsOut: WallSegment[],
  ): THREE.BufferGeometry | null {
    const pos = geom.getAttribute('position');
    const wallPos: number[] = [];
    const wallNorm: number[] = [];
    const wallUv: number[] = [];

    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const ab = new THREE.Vector3();
    const ac = new THREE.Vector3();
    const n = new THREE.Vector3();

    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i);
      b.fromBufferAttribute(pos, i + 1);
      c.fromBufferAttribute(pos, i + 2);

      ab.subVectors(b, a);
      ac.subVectors(c, a);
      n.crossVectors(ab, ac);
      const len = n.length();
      if (len < 1e-6) continue;
      n.divideScalar(len);

      if (Math.abs(n.y) > 0.65) {
        // Horizontal cap: add top roofs to the slate roof mesh (skip buried y=0 undersides)
        if (n.y > 0 && (a.y > 0.4 || b.y > 0.4 || c.y > 0.4)) {
          roofPos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
          roofNorm.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
          roofUv.push(a.x / 7.5, a.z / 7.5, b.x / 7.5, b.z / 7.5, c.x / 7.5, c.z / 7.5);
        }
      } else {
        // Vertical wall: project horizontal axis along the wall tangent for zero-stretch windows
        const hLen = Math.hypot(n.x, n.z) || 1;
        const tx = -n.z / hLen;
        const tz = n.x / hLen;

        wallPos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
        wallNorm.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
        wallUv.push(
          (a.x * tx + a.z * tz) / tileW,
          a.y / tileH,
          (b.x * tx + b.z * tz) / tileW,
          b.y / tileH,
          (c.x * tx + c.z * tz) / tileW,
          c.y / tileH,
        );

        // Slice vertical walls at rider height (y = 1.0m) for collision detection
        const seg = this.sliceTriangleAtY(a, b, c, 1.0);
        if (seg) wallsOut.push(seg);
      }
    }

    if (wallPos.length === 0) return null;
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(wallNorm, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(wallUv, 2));
    return out;
  }

  private sliceTriangleAtY(
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    yPlane: number,
  ): WallSegment | null {
    const pts: [number, number][] = [];
    const edges: [THREE.Vector3, THREE.Vector3][] = [
      [a, b],
      [b, c],
      [c, a],
    ];

    for (const [p1, p2] of edges) {
      if ((p1.y <= yPlane && p2.y > yPlane) || (p2.y <= yPlane && p1.y > yPlane)) {
        const t = (yPlane - p1.y) / (p2.y - p1.y);
        pts.push([p1.x + t * (p2.x - p1.x), p1.z + t * (p2.z - p1.z)]);
      }
    }

    if (pts.length !== 2) return null;
    const dx = pts[1][0] - pts[0][0];
    const dz = pts[1][1] - pts[0][1];
    if (dx * dx + dz * dz < 0.02) return null;

    return { ax: pts[0][0], az: pts[0][1], bx: pts[1][0], bz: pts[1][1] };
  }

  resolveWallCollision(
    x: number,
    z: number,
    radius = 0.75,
  ): { x: number; z: number; hit: boolean } {
    const size = this.manifest.chunkSize;
    const cx = Math.floor(x / size);
    const cz = Math.floor(z / size);

    let px = x;
    let pz = z;
    let hit = false;
    const rSq = radius * radius;

    for (let iter = 0; iter < 2; iter++) {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const walls = this.chunkWalls.get(`${cx + dx},${cz + dz}`);
          if (!walls) continue;
          for (let i = 0; i < walls.length; i++) {
            const w = walls[i];
            const abx = w.bx - w.ax;
            const abz = w.bz - w.az;
            const lenSq = abx * abx + abz * abz;
            if (lenSq < 1e-6) continue;

            let t = ((px - w.ax) * abx + (pz - w.az) * abz) / lenSq;
            t = Math.max(0, Math.min(1, t));
            const closestX = w.ax + t * abx;
            const closestZ = w.az + t * abz;

            const vx = px - closestX;
            const vz = pz - closestZ;
            const distSq = vx * vx + vz * vz;

            if (distSq < rSq && distSq > 1e-8) {
              const dist = Math.sqrt(distSq);
              const push = radius - dist;
              px += (vx / dist) * push;
              pz += (vz / dist) * push;
              hit = true;
            }
          }
        }
      }
    }

    return { x: px, z: pz, hit };
  }

  queryNearestRoad(x: number, z: number, preferRoad = false): RoadQueryResult {
    const search = (roadsOnly: boolean): RoadQueryResult => {
      let bestDistSq = Infinity;
      let bestX = x;
      let bestZ = z;
      let bestHeading = 0;
      let bestName = 'Central Cambridge';
      let bestSurface = 'road_asphalt';

      for (const edge of this.graph.edges) {
        if (
          roadsOnly &&
          edge.surface === 'footway' &&
          edge.highway !== 'pedestrian' &&
          !edge.name
        ) {
          continue;
        }
        const pts = edge.points;
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, az] = pts[i];
          const [bx, bz] = pts[i + 1];
          const abx = bx - ax;
          const abz = bz - az;
          const lenSq = abx * abx + abz * abz;
          if (lenSq < 1e-6) continue;

          let t = ((x - ax) * abx + (z - az) * abz) / lenSq;
          t = Math.max(0, Math.min(1, t));
          const px = ax + t * abx;
          const pz = az + t * abz;
          const dx = x - px;
          const dz = z - pz;
          const distSq = dx * dx + dz * dz;

          if (distSq < bestDistSq) {
            bestDistSq = distSq;
            bestX = px;
            bestZ = pz;
            bestHeading = Math.atan2(abx, abz);
            bestName = edge.name || this.labelForHighway(edge.highway);
            bestSurface = edge.surface;
          }
        }
      }

      const lowerName = bestName.toLowerCase();
      const isCobble =
        bestSurface === 'road_cobble' ||
        KNOWN_COBBLE_STREETS.some((s) => lowerName.includes(s));

      return {
        x: bestX,
        z: bestZ,
        heading: bestHeading,
        distance: Math.sqrt(bestDistSq),
        streetName: bestName,
        surface: isCobble ? 'road_cobble' : bestSurface,
        isCobble,
      };
    };

    if (preferRoad) {
      const roadMatch = search(true);
      if (roadMatch.distance < 90) return roadMatch;
    }
    return search(false);
  }

  private labelForHighway(hw: string): string {
    if (hw === 'cycleway') return 'Cycle Path';
    if (hw === 'footway' || hw === 'path') return 'College Path';
    if (hw === 'pedestrian') return 'Pedestrian Street';
    return 'Cambridge Street';
  }
}