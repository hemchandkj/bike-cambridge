import './style.css';
import * as THREE from 'three';
import { createCambridgeMaterials } from './textures';
import { WorldLoader } from './worldLoader';
import { CambridgeEnvironment } from './environment';
import { CambridgeBike } from './bike';
import { GameHUD } from './hud';

async function start(): Promise<void> {
  const container = document.getElementById('app') as HTMLElement;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    1200,
  );

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.domElement.className = 'webgl';
  container.appendChild(renderer.domElement);

  const hemiLight = new THREE.HemisphereLight(0xf0f7ff, 0x6b705c, 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff4e0, 1.75);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 420;
  const d = 135;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Subtle Cambridge pavement base under the entire map
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(8000, 8000),
    new THREE.MeshStandardMaterial({ color: 0xa69f92, roughness: 0.96 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  scene.add(ground);

  const materials = createCambridgeMaterials();
  const world = new WorldLoader(scene, materials);
  await world.init();

  const env = new CambridgeEnvironment(scene, renderer, world.graph, materials, sunLight, hemiLight);

  const bike = new CambridgeBike();
  bike.setLightsOn(env.getTimeOfDay() === 'dusk');
  scene.add(bike.group);

  // Snap cleanly onto King's Parade / nearest drivable street
  const spawn = world.queryNearestRoad(0, 0, true);
  bike.setPose(spawn.x, spawn.z, spawn.heading);
  world.updateStreaming(bike.x, bike.z);

  const snapCameraBehindBike = () => {
    camera.position.set(
      bike.x - Math.sin(bike.heading) * 5.0,
      2.65,
      bike.z - Math.cos(bike.heading) * 5.0,
    );
  };
  snapCameraBehindBike();

  let firstPerson = false;
  const toggleCamera = (): string => {
    firstPerson = !firstPerson;
    bike.setFirstPerson(firstPerson);
    return firstPerson ? 'Handlebar' : 'Chase';
  };

  const cycleTime = (): string => {
    const mode = env.cycleTimeOfDay();
    bike.setLightsOn(mode === 'dusk');
    return env.getTimeLabel();
  };

  const hud = new GameHUD(
    world.graph,
    env.getTimeLabel(),
    (lm) => {
      const snapped = world.queryNearestRoad(lm.x, lm.z, true);
      bike.setPose(snapped.x, snapped.z, snapped.heading);
      world.updateStreaming(bike.x, bike.z);
      snapCameraBehindBike();
    },
    toggleCamera,
    cycleTime,
  );

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
    if (e.code === 'KeyC' && !e.repeat) {
      hud.setCameraLabel(toggleCamera());
    } else if (e.code === 'KeyT' && !e.repeat) {
      hud.setTimeLabel(cycleTime());
    }
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const clock = new THREE.Clock();
  const camTargetPos = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  let hudAccum = 0;
  let currentRoad = spawn;

  function animate(): void {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    bike.update(dt, currentRoad.isCobble);

    // Prevent riding through buildings
    const collision = world.resolveWallCollision(bike.x, bike.z, 0.72);
    if (collision.hit) {
      bike.applyCollision(collision.x, collision.z, true);
    }

    world.updateStreaming(bike.x, bike.z);
    env.update(dt, bike.x, bike.z);

    const sinH = Math.sin(bike.heading);
    const cosH = Math.cos(bike.heading);

    if (firstPerson) {
      camera.position.set(
        bike.x - sinH * 0.05,
        1.56 + bike.rumbleOffset * 1.4,
        bike.z - cosH * 0.05,
      );
      lookTarget.set(bike.x + sinH * 22, 1.38, bike.z + cosH * 22);
      camera.lookAt(lookTarget);
    } else {
      camTargetPos.set(
        bike.x - sinH * 4.8,
        2.6 + bike.rumbleOffset,
        bike.z - cosH * 4.8,
      );
      camera.position.lerp(camTargetPos, Math.min(1, dt * 8));
      lookTarget.set(bike.x + sinH * 8, 1.35, bike.z + cosH * 8);
      camera.lookAt(lookTarget);
    }

    hudAccum += dt;
    if (hudAccum >= 0.08) {
      hudAccum = 0;
      currentRoad = world.queryNearestRoad(bike.x, bike.z, false);
      hud.update(bike.speed, currentRoad, bike.x, bike.z, bike.heading);
    }

    renderer.render(scene, camera);
  }

  animate();
}

start().catch((err) => {
  console.error(err);
  const app = document.getElementById('app');
  if (app) app.innerHTML = `<pre style="padding:24px;color:#b91c1c">${String(err)}</pre>`;
});