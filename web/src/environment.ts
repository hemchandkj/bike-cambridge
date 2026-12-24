import * as THREE from 'three';
import type { MaterialLibrary } from './textures';
import type { GraphEdge, WorldGraph } from './types';

export type TimeOfDay = 'morning' | 'golden' | 'dusk';

interface LightingPreset {
  label: string;
  zenith: number;
  horizon: number;
  ground: number;
  fog: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunOffset: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  exposure: number;
  windowGlow: number;
  lampGlow: number;
}

const PRESETS: Record<TimeOfDay, LightingPreset> = {
  morning: {
    label: 'Morning',
    zenith: 0x3b82c4,
    horizon: 0xdbeeff,
    ground: 0xb9c7d4,
    fog: 0xd5e8f8,
    fogDensity: 0.0014,
    sunColor: 0xfff8eb,
    sunIntensity: 1.75,
    sunOffset: [95, 135, 65],
    hemiSky: 0xdff0ff,
    hemiGround: 0x6b705c,
    hemiIntensity: 0.9,
    exposure: 1.06,
    windowGlow: 0.04,
    lampGlow: 0.1,
  },
  golden: {
    label: 'Golden Hour',
    zenith: 0x2c4f82,
    horizon: 0xf7b277,
    ground: 0x876a56,
    fog: 0xeec49c,
    fogDensity: 0.0018,
    sunColor: 0xffb86c,
    sunIntensity: 2.05,
    sunOffset: [-130, 58, 70],
    hemiSky: 0xffd7ad,
    hemiGround: 0x574c45,
    hemiIntensity: 0.72,
    exposure: 1.02,
    windowGlow: 0.35,
    lampGlow: 1.4,
  },
  dusk: {
    label: 'Dusk',
    zenith: 0x0b152b,
    horizon: 0x2f3e66,
    ground: 0x161b29,
    fog: 0x1e2942,
    fogDensity: 0.0022,
    sunColor: 0x88a8e8,
    sunIntensity: 0.55,
    sunOffset: [-100, 75, -80],
    hemiSky: 0x3b4f7a,
    hemiGround: 0x1e222e,
    hemiIntensity: 0.48,
    exposure: 0.96,
    windowGlow: 1.35,
    lampGlow: 4.2,
  },
};

interface DirEdge {
  fromKey: string;
  toKey: string;
  points: [number, number][];
  cumDist: number[];
  totalLen: number;
  width: number;
  isBusRoad: boolean;
}

interface TrafficAgent {
  group: THREE.Group;
  edge: DirEdge;
  dist: number;
  speed: number;
  laneOffset: number;
  wheels: THREE.Object3D[];
}

function makeSeededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class CambridgeEnvironment {
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private lib: MaterialLibrary;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget | null = null;

  private skyDome!: THREE.Mesh;
  private skyMat!: THREE.ShaderMaterial;
  private lampBulbMat!: THREE.MeshStandardMaterial;
  private busWindowMat!: THREE.MeshStandardMaterial;

  private currentMode: TimeOfDay = 'golden';
  private sunOffset = new THREE.Vector3(95, 135, 65);

  private adjacency = new Map<string, DirEdge[]>();
  private busAdjacency = new Map<string, DirEdge[]>();
  private agents: TrafficAgent[] = [];
  private rng = makeSeededRand(2026);

  constructor(
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    graph: WorldGraph,
    lib: MaterialLibrary,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
  ) {
    this.scene = scene;
    this.renderer = renderer;
    this.lib = lib;
    this.sunLight = sunLight;
    this.hemiLight = hemiLight;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.pmrem.compileEquirectangularShader();

    this.buildSkyDome();
    this.buildStreetFurniture(graph.edges);
    this.buildTraffic(graph.edges);
    this.setTimeOfDay('golden');
  }

  public getTimeOfDay(): TimeOfDay {
    return this.currentMode;
  }

  public getTimeLabel(): string {
    return PRESETS[this.currentMode].label;
  }

  public cycleTimeOfDay(): TimeOfDay {
    const order: TimeOfDay[] = ['morning', 'golden', 'dusk'];
    const next = order[(order.indexOf(this.currentMode) + 1) % order.length];
    this.setTimeOfDay(next);
    return next;
  }

  public setTimeOfDay(mode: TimeOfDay): void {
    this.currentMode = mode;
    const p = PRESETS[mode];

    this.sunOffset.set(p.sunOffset[0], p.sunOffset[1], p.sunOffset[2]);
    const sunDir = this.sunOffset.clone().normalize();

    this.skyMat.uniforms.uZenith.value.setHex(p.zenith);
    this.skyMat.uniforms.uHorizon.value.setHex(p.horizon);
    this.skyMat.uniforms.uGround.value.setHex(p.ground);
    this.skyMat.uniforms.uSunDir.value.copy(sunDir);
    this.skyMat.uniforms.uSunColor.value.setHex(p.sunColor);

    this.scene.background = new THREE.Color(p.fog);
    this.scene.fog = new THREE.FogExp2(p.fog, p.fogDensity);

    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;
    this.renderer.toneMappingExposure = p.exposure;

    this.lib.setNightGlow(p.windowGlow);
    this.lampBulbMat.emissiveIntensity = p.lampGlow;
    this.busWindowMat.emissiveIntensity = p.windowGlow * 0.9;

    this.rebuildSkyEnvironmentMap(p);
  }

  private buildSkyDome(): void {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenith: { value: new THREE.Color(0x3b82c4) },
        uHorizon: { value: new THREE.Color(0xdbeeff) },
        uGround: { value: new THREE.Color(0xb9c7d4) },
        uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.3).normalize() },
        uSunColor: { value: new THREE.Color(0xfff4e0) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        varying vec3 vDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.58))
            : mix(uHorizon, uGround, clamp(-h * 3.0, 0.0, 1.0));

          // Soft British sky clouds
          if (h > 0.04) {
            vec2 cloudUV = d.xz / (h + 0.22) * 1.45;
            float n = fbm(cloudUV + vec2(2.3, -1.1));
            float cloudMask = smoothstep(0.48, 0.78, n) * smoothstep(0.04, 0.28, h);
            vec3 cloudCol = mix(uHorizon, vec3(1.0), 0.55) * mix(vec3(1.0), uSunColor, 0.35);
            col = mix(col, cloudCol, cloudMask * 0.48);
          }

          // Sun halo & disc
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunDot, 22.0) * 0.28;
          col += uSunColor * smoothstep(0.9985, 0.9996, sunDot) * 1.4;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(950, 32, 20), this.skyMat);
    this.skyDome.renderOrder = -1;
    this.scene.add(this.skyDome);
  }

  private rebuildSkyEnvironmentMap(p: LightingPreset): void {
    const envScene = new THREE.Scene();
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(12, 16, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {
          uTop: { value: new THREE.Color(p.zenith) },
          uMid: { value: new THREE.Color(p.horizon) },
          uBot: { value: new THREE.Color(p.ground) },
        },
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uBot; varying vec3 vP;
          void main(){
            vec3 c = vP.y >= 0.0 ? mix(uMid, uTop, pow(vP.y, 0.6)) : mix(uMid, uBot, clamp(-vP.y*2.0,0.0,1.0));
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    );
    envScene.add(sphere);

    if (this.envRT) this.envRT.dispose();
    this.envRT = this.pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this.envRT.texture;
    sphere.geometry.dispose();
    (sphere.material as THREE.Material).dispose();
  }

  private buildStreetFurniture(edges: GraphEdge[]): void {
    // Spatial hash of road sample points to keep props off cross-streets
    const roadCells = new Map<string, [number, number, number][]>();
    const cellKey = (x: number, z: number) => `${Math.floor(x / 16)},${Math.floor(z / 16)}`;

    for (const e of edges) {
      const halfW = Math.max(1.2, e.width * 0.5);
      for (let i = 0; i < e.points.length - 1; i++) {
        const [ax, az] = e.points[i];
        const [bx, bz] = e.points[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const steps = Math.max(1, Math.ceil(len / 5));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const x = ax + (bx - ax) * t;
          const z = az + (bz - az) * t;
          const k = cellKey(x, z);
          let arr = roadCells.get(k);
          if (!arr) {
            arr = [];
            roadCells.set(k, arr);
          }
          arr.push([x, z, halfW]);
        }
      }
    }

    const isClearOfRoads = (x: number, z: number, extraMargin: number): boolean => {
      const cx = Math.floor(x / 16);
      const cz = Math.floor(z / 16);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const pts = roadCells.get(`${cx + dx},${cz + dz}`);
          if (!pts) continue;
          for (let i = 0; i < pts.length; i++) {
            const [rx, rz, halfW] = pts[i];
            const minD = halfW + extraMargin;
            const ddx = x - rx;
            const ddz = z - rz;
            if (ddx * ddx + ddz * ddz < minD * minD) return false;
          }
        }
      }
      return true;
    };

    const usedLampGrid = new Set<string>();
    const usedTreeGrid = new Set<string>();
    const lampPositions: [number, number][] = [];
    const treeSpecs: { x: number; z: number; scale: number; willow: boolean }[] = [];
    const bollardPositions: [number, number][] = [];

    for (const e of edges) {
      const pts = e.points;
      if (pts.length < 2) continue;

      const isMainStreet =
        e.surface === 'road_asphalt' ||
        e.surface === 'road_cobble' ||
        e.highway === 'pedestrian';
      const isGreenCorridor =
        e.surface === 'footway' ||
        e.surface === 'cycleway' ||
        e.name.toLowerCase().includes('queen') ||
        e.name.toLowerCase().includes('backs') ||
        e.name.toLowerCase().includes('garret') ||
        e.name.toLowerCase().includes('silver') ||
        e.name.toLowerCase().includes('trinity');

      let distSinceLamp = this.rng() * 14;
      let distSinceTree = this.rng() * 10;
      let distSinceBollard = 0;

      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i];
        const [bx, bz] = pts[i + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const segLen = Math.hypot(dx, dz);
        if (segLen < 1.5) continue;

        // Perpendicular unit vector
        const nx = -dz / segLen;
        const nz = dx / segLen;

        // Streetlamps along roads every ~26m
        if (isMainStreet) {
          let d = 26 - distSinceLamp;
          while (d < segLen) {
            const t = d / segLen;
            const side = lampPositions.length % 2 === 0 ? 1 : -1;
            const offset = e.width * 0.5 + 0.55;
            const lx = ax + dx * t + nx * offset * side;
            const lz = az + dz * t + nz * offset * side;
            const gk = `${Math.floor(lx / 18)},${Math.floor(lz / 18)}`;
            if (!usedLampGrid.has(gk) && isClearOfRoads(lx, lz, 0.2)) {
              usedLampGrid.add(gk);
              lampPositions.push([lx, lz]);
            }
            d += 26;
          }
          distSinceLamp = (distSinceLamp + segLen) % 26;
        }

        // Cambridge stone/iron bollards on narrow historic streets
        const lowerName = e.name.toLowerCase();
        if (
          e.surface === 'road_cobble' ||
          lowerName.includes("king's parade") ||
          lowerName.includes('trinity') ||
          lowerName.includes('senate house')
        ) {
          let d = 9 - distSinceBollard;
          while (d < segLen) {
            const t = d / segLen;
            const offset = e.width * 0.5 + 0.22;
            for (const side of [-1, 1]) {
              const bxPos = ax + dx * t + nx * offset * side;
              const bzPos = az + dz * t + nz * offset * side;
              if (isClearOfRoads(bxPos, bzPos, 0.05)) {
                bollardPositions.push([bxPos, bzPos]);
              }
            }
            d += 9;
          }
          distSinceBollard = (distSinceBollard + segLen) % 9;
        }

        // Trees along Backs, river paths, and wider avenues
        if (isGreenCorridor) {
          let d = 17 - distSinceTree;
          while (d < segLen) {
            const t = d / segLen;
            const side = this.rng() > 0.5 ? 1 : -1;
            const offset = e.width * 0.5 + 2.6 + this.rng() * 3.0;
            const tx = ax + dx * t + nx * offset * side;
            const tz = az + dz * t + nz * offset * side;
            const gk = `${Math.floor(tx / 13)},${Math.floor(tz / 13)}`;
            if (!usedTreeGrid.has(gk) && isClearOfRoads(tx, tz, 1.3)) {
              usedTreeGrid.add(gk);
              // Trees west of Great St Mary's (near River Cam / Backs) lean toward weeping willows
              const isNearCam = tx < -60 && tx > -320;
              treeSpecs.push({
                x: tx,
                z: tz,
                scale: 0.78 + this.rng() * 0.65,
                willow: isNearCam && this.rng() > 0.35,
              });
            }
            d += 17;
          }
          distSinceTree = (distSinceTree + segLen) % 17;
        }
      }
    }

    this.createInstancedLamps(lampPositions);
    this.createInstancedTrees(treeSpecs);
    this.createInstancedBollards(bollardPositions);
  }

  private createInstancedLamps(positions: [number, number][]): void {
    const count = positions.length;
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x1d232a,
      roughness: 0.5,
      metalness: 0.75,
    });
    this.lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d1,
      emissive: new THREE.Color(0xffbe6b),
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });

    if (count === 0) return;

    const postGeo = new THREE.CylinderGeometry(0.055, 0.11, 4.4, 7);
    postGeo.translate(0, 2.2, 0);
    const bulbGeo = new THREE.OctahedronGeometry(0.22, 0);
    bulbGeo.translate(0, 4.55, 0);

    const posts = new THREE.InstancedMesh(postGeo, postMat, count);
    const bulbs = new THREE.InstancedMesh(bulbGeo, this.lampBulbMat, count);
    posts.castShadow = true;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      dummy.position.set(positions[i][0], 0.12, positions[i][1]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);
      bulbs.setMatrixAt(i, dummy.matrix);
    }

    this.scene.add(posts, bulbs);
  }

  private createInstancedTrees(
    specs: { x: number; z: number; scale: number; willow: boolean }[],
  ): void {
    const count = specs.length;
    if (count === 0) return;

    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 3.0, 6);
    trunkGeo.translate(0, 1.5, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.95 });

    const crownGeo = new THREE.DodecahedronGeometry(2.1, 1);
    crownGeo.translate(0, 4.3, 0);
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      flatShading: true,
    });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);
    trunks.castShadow = true;
    crowns.castShadow = true;
    crowns.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const oakPalette = [0x3d6b35, 0x4b7d3c, 0x355e2f, 0x588642];
    const willowPalette = [0x678f48, 0x769c51, 0x5c8541];

    for (let i = 0; i < count; i++) {
      const s = specs[i];
      dummy.position.set(s.x, 0.08, s.z);
      dummy.rotation.set(0, this.rng() * Math.PI * 2, 0);
      dummy.scale.set(s.scale, s.scale, s.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      // Weeping willows have wider, drooping canopies
      dummy.scale.set(
        s.scale * (s.willow ? 1.25 : 0.95),
        s.scale * (s.willow ? 1.15 : 1.05),
        s.scale * (s.willow ? 1.25 : 0.95),
      );
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);

      const pal = s.willow ? willowPalette : oakPalette;
      color.setHex(pal[Math.floor(this.rng() * pal.length)]);
      crowns.setColorAt(i, color);
    }

    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    this.scene.add(trunks, crowns);
  }

  private createInstancedBollards(positions: [number, number][]): void {
    const count = positions.length;
    if (count === 0) return;

    const geo = new THREE.CylinderGeometry(0.09, 0.11, 0.85, 8);
    geo.translate(0, 0.425, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x2a2f36,
      roughness: 0.6,
      metalness: 0.45,
    });

    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.castShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      dummy.position.set(positions[i][0], 0.12, positions[i][1]);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    this.scene.add(mesh);
  }

  private buildTraffic(edges: GraphEdge[]): void {
    const nodeKey = (pt: [number, number]) => `${Math.round(pt[0])},${Math.round(pt[1])}`;

    const addDirected = (pts: [number, number][], width: number, isBusRoad: boolean) => {
      const cumDist: number[] = [0];
      let total = 0;
      for (let i = 1; i < pts.length; i++) {
        total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        cumDist.push(total);
      }
      if (total < 14) return;
      const de: DirEdge = {
        fromKey: nodeKey(pts[0]),
        toKey: nodeKey(pts[pts.length - 1]),
        points: pts,
        cumDist,
        totalLen: total,
        width,
        isBusRoad,
      };
      const list = this.adjacency.get(de.fromKey) || [];
      list.push(de);
      this.adjacency.set(de.fromKey, list);

      if (isBusRoad) {
        const bList = this.busAdjacency.get(de.fromKey) || [];
        bList.push(de);
        this.busAdjacency.set(de.fromKey, bList);
      }
    };

    const allBikeEdges: DirEdge[] = [];
    const allBusEdges: DirEdge[] = [];

    for (const e of edges) {
      if (e.points.length < 2) continue;
      if (e.surface === 'footway' && e.highway !== 'pedestrian') continue;
      const isBusRoad = e.surface === 'road_asphalt' && e.width >= 5.6;

      addDirected(e.points, e.width, isBusRoad);
      if (!e.oneway || e.cycleContraflow) {
        addDirected([...e.points].reverse(), e.width, !e.oneway && isBusRoad);
      }
    }

    for (const list of this.adjacency.values()) {
      for (const de of list) allBikeEdges.push(de);
    }
    for (const list of this.busAdjacency.values()) {
      for (const de of list) allBusEdges.push(de);
    }

    this.busWindowMat = new THREE.MeshStandardMaterial({
      color: 0x26384a,
      emissive: new THREE.Color(0xffe1a8),
      emissiveIntensity: 0.3,
      roughness: 0.2,
      metalness: 0.4,
    });

    // Spawn 28 Cambridge student cyclists
    const jacketColors = [0x1d4ed8, 0xb91c1c, 0x0f766e, 0xd97706, 0x4338ca, 0x334155, 0x15803d];
    const bikeCount = Math.min(28, allBikeEdges.length);
    for (let i = 0; i < bikeCount; i++) {
      const edge = allBikeEdges[Math.floor(this.rng() * allBikeEdges.length)];
      const jacket = jacketColors[i % jacketColors.length];
      const { group, wheels } = this.createNpcCyclist(jacket);
      this.scene.add(group);
      this.agents.push({
        group,
        edge,
        dist: this.rng() * edge.totalLen,
        speed: 3.6 + this.rng() * 2.4,
        laneOffset: Math.min(1.6, edge.width * 0.28),
        wheels,
      });
    }

    // Spawn 5 iconic Cambridge double-decker buses on main asphalt roads
    const busColors = [0xb91c1c, 0x0e7490, 0x1d4ed8];
    const busCount = Math.min(5, allBusEdges.length);
    for (let i = 0; i < busCount; i++) {
      const edge = allBusEdges[Math.floor(this.rng() * allBusEdges.length)];
      const { group, wheels } = this.createDoubleDeckerBus(busColors[i % busColors.length]);
      this.scene.add(group);
      this.agents.push({
        group,
        edge,
        dist: this.rng() * edge.totalLen,
        speed: 5.2 + this.rng() * 1.6,
        laneOffset: Math.min(1.8, edge.width * 0.24),
        wheels,
      });
    }
  }

  private createNpcCyclist(jacketHex: number): { group: THREE.Group; wheels: THREE.Object3D[] } {
    const group = new THREE.Group();
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.4 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: jacketHex, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6be9a, roughness: 0.8 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });

    const wheelGeo = new THREE.TorusGeometry(0.32, 0.035, 6, 14);
    wheelGeo.rotateY(Math.PI / 2);

    const rearW = new THREE.Mesh(wheelGeo, tireMat);
    rearW.position.set(0, 0.32, -0.48);
    const frontW = new THREE.Mesh(wheelGeo, tireMat);
    frontW.position.set(0, 0.32, 0.48);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.85), frameMat);
    frame.position.set(0, 0.62, 0);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.54, 0.22), jacketMat);
    torso.position.set(0, 1.24, -0.05);
    torso.rotation.x = 0.25;
    torso.castShadow = true;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), skinMat);
    head.position.set(0, 1.64, 0.04);
    head.castShadow = true;

    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 0.2), pantsMat);
    legs.position.set(0, 0.78, -0.1);

    group.add(rearW, frontW, frame, torso, head, legs);
    return { group, wheels: [rearW, frontW] };
  }

  private createDoubleDeckerBus(bodyHex: number): { group: THREE.Group; wheels: THREE.Object3D[] } {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: bodyHex,
      roughness: 0.38,
      metalness: 0.25,
    });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf5f0e1, roughness: 0.5 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfff8db,
      emissive: new THREE.Color(0xffe8a3),
      emissiveIntensity: 2.2,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 3.85, 8.6), bodyMat);
    body.position.set(0, 2.35, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.39, 0.28, 8.64), creamMat);
    stripe.position.set(0, 2.25, 0);
    group.add(stripe);

    // Lower & upper deck window bands
    const lowerWin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 7.8), this.busWindowMat);
    lowerWin.position.set(0, 1.55, 0.05);
    const upperWin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 8.1), this.busWindowMat);
    upperWin.position.set(0, 3.3, 0.05);
    group.add(lowerWin, upperWin);

    // Front headlights (+Z)
    for (const sx of [-0.82, 0.82]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.08), headlightMat);
      hl.position.set(sx, 0.95, 4.32);
      group.add(hl);
    }

    const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.28, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheels: THREE.Object3D[] = [];
    for (const wz of [-2.6, 2.6]) {
      for (const wx of [-1.12, 1.12]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.position.set(wx, 0.46, wz);
        group.add(w);
        wheels.push(w);
      }
    }

    return { group, wheels };
  }

  private sampleEdge(edge: DirEdge, dist: number): { x: number; z: number; heading: number } {
    const cum = edge.cumDist;
    let idx = 0;
    while (idx < cum.length - 2 && cum[idx + 1] < dist) {
      idx++;
    }
    const segStart = cum[idx];
    const segEnd = cum[idx + 1];
    const t = segEnd > segStart ? (dist - segStart) / (segEnd - segStart) : 0;
    const [ax, az] = edge.points[idx];
    const [bx, bz] = edge.points[idx + 1];
    return {
      x: ax + (bx - ax) * t,
      z: az + (bz - az) * t,
      heading: Math.atan2(bx - ax, bz - az),
    };
  }

  public update(dt: number, playerX: number, playerZ: number): void {
    // Keep sky dome & shadow-casting sun anchored around cyclist
    this.skyDome.position.set(playerX, 0, playerZ);
    this.sunLight.position.set(
      playerX + this.sunOffset.x,
      this.sunOffset.y,
      playerZ + this.sunOffset.z,
    );
    this.sunLight.target.position.set(playerX, 0, playerZ);

    // Subtle River Cam water ripple drift
    this.lib.waterTexture.offset.x = (this.lib.waterTexture.offset.x + dt * 0.04) % 1;
    this.lib.waterTexture.offset.y = (this.lib.waterTexture.offset.y + dt * 0.02) % 1;

    // Advance AI cyclists and buses along the road graph
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      a.dist += a.speed * dt;

      if (a.dist >= a.edge.totalLen) {
        const map = a.edge.isBusRoad && a.wheels.length === 4 ? this.busAdjacency : this.adjacency;
        const nextCandidates = map.get(a.edge.toKey) || [];
        const nonUTurn = nextCandidates.filter((c) => c.toKey !== a.edge.fromKey);
        const pool = nonUTurn.length > 0 ? nonUTurn : nextCandidates;

        if (pool.length > 0) {
          a.edge = pool[Math.floor(this.rng() * pool.length)];
          a.dist = 0;
        } else {
          a.dist = 0;
        }
      }

      const pose = this.sampleEdge(a.edge, a.dist);
      // UK left-hand offset: Left vector for forward (sin h, cos h) is (cos h, -sin h)
      const ox = Math.cos(pose.heading) * a.laneOffset;
      const oz = -Math.sin(pose.heading) * a.laneOffset;

      a.group.position.set(pose.x + ox, 0.12, pose.z + oz);
      a.group.rotation.y = pose.heading;

      const spin = (a.speed * dt) / 0.36;
      for (let w = 0; w < a.wheels.length; w++) {
        a.wheels[w].rotation.x += spin;
      }
    }
  }
}