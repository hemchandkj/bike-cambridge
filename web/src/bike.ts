import * as THREE from 'three';

export class CambridgeBike {
  public group = new THREE.Group();
  private leanGroup = new THREE.Group();
  private frontAssembly = new THREE.Group();
  private riderGroup = new THREE.Group();
  private frontWheel!: THREE.Mesh;
  private rearWheel!: THREE.Mesh;
  private leftLegPivot = new THREE.Group();
  private rightLegPivot = new THREE.Group();

  private headlightBeam!: THREE.SpotLight;
  private headlightBulbMat!: THREE.MeshStandardMaterial;
  private taillightMat!: THREE.MeshStandardMaterial;

  public x = 0;
  public z = 0;
  public heading = 0; // radians; +sin(h) on X, +cos(h) on Z
  public speed = 0;   // m/s
  public steerAngle = 0;
  public leanAngle = 0;

  private keys = new Set<string>();
  private audioCtx: AudioContext | null = null;
  private cobblePhase = 0;
  private pedalPhase = 0;
  public rumbleOffset = 0;

  constructor() {
    this.group.add(this.leanGroup);
    this.buildBikeMesh();
    this.buildRiderMesh();
    this.bindInput();
  }

  private buildBikeMesh(): void {
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1b4d3e, // classic British racing green
      roughness: 0.32,
      metalness: 0.5,
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      roughness: 0.22,
      metalness: 0.85,
    });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.8 });
    const basketMat = new THREE.MeshStandardMaterial({ color: 0xb68d5c, roughness: 0.9 });

    const wheelGeo = new THREE.TorusGeometry(0.34, 0.04, 10, 24);
    wheelGeo.rotateY(Math.PI / 2);

    this.rearWheel = new THREE.Mesh(wheelGeo, tireMat);
    this.rearWheel.position.set(0, 0.34, -0.52);
    this.rearWheel.castShadow = true;
    this.leanGroup.add(this.rearWheel);

    const tube = (len: number, r = 0.022) =>
      new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), frameMat);

    const seatTube = tube(0.56);
    seatTube.position.set(0, 0.62, -0.18);
    seatTube.rotation.x = -0.22;
    this.leanGroup.add(seatTube);

    const topTube = tube(0.56);
    topTube.position.set(0, 0.82, 0.08);
    topTube.rotation.x = Math.PI / 2;
    this.leanGroup.add(topTube);

    const downTube = tube(0.66);
    downTube.position.set(0, 0.56, 0.12);
    downTube.rotation.x = 0.88;
    this.leanGroup.add(downTube);

    const rearStay = tube(0.52, 0.016);
    rearStay.position.set(0, 0.56, -0.35);
    rearStay.rotation.x = 0.72;
    this.leanGroup.add(rearStay);

    // Saddle
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.26), leatherMat);
    saddle.position.set(0, 0.94, -0.22);
    this.leanGroup.add(saddle);

    // Rear red bike light
    this.taillightMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: new THREE.Color(0xff2222),
      emissiveIntensity: 0.4,
    });
    const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.05), this.taillightMat);
    taillight.position.set(0, 0.76, -0.44);
    this.leanGroup.add(taillight);

    // Front steering assembly (fork + wheel + handlebars + basket + headlight)
    this.frontAssembly.position.set(0, 0, 0.42);
    this.leanGroup.add(this.frontAssembly);

    this.frontWheel = new THREE.Mesh(wheelGeo, tireMat);
    this.frontWheel.position.set(0, 0.34, 0.1);
    this.frontWheel.castShadow = true;
    this.frontAssembly.add(this.frontWheel);

    const headTube = tube(0.62);
    headTube.position.set(0, 0.68, 0.02);
    headTube.rotation.x = -0.22;
    this.frontAssembly.add(headTube);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.58, 8), metalMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.0, -0.02);
    this.frontAssembly.add(handlebar);

    // Classic Cambridge wicker basket
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.22), basketMat);
    basket.position.set(0, 0.86, 0.14);
    basket.castShadow = true;
    this.frontAssembly.add(basket);

    // Front LED bike lamp + ground spotlight beam (illuminates streets at dusk)
    this.headlightBulbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xfff1c9),
      emissiveIntensity: 0.3,
    });
    const lampBulb = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 10), this.headlightBulbMat);
    lampBulb.rotation.x = Math.PI / 2;
    lampBulb.position.set(0, 0.99, 0.08);
    this.frontAssembly.add(lampBulb);

    this.headlightBeam = new THREE.SpotLight(0xfff1cc, 0, 38, Math.PI / 5, 0.55, 1.4);
    this.headlightBeam.position.set(0, 1.0, 0.14);
    this.headlightBeam.target.position.set(0, 0.0, 11.0);
    this.frontAssembly.add(this.headlightBeam);
    this.frontAssembly.add(this.headlightBeam.target);
  }

  private buildRiderMesh(): void {
    const coatMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 });
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0x8fd3c8, roughness: 0.9 }); // Cambridge blue accent
    const jeansMat = new THREE.MeshStandardMaterial({ color: 0x263242, roughness: 0.9 });
    const bagMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xdcb48f, roughness: 0.78 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.45 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.85 });

    // Torso leaned slightly forward toward the handlebars
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.52, 0.22), coatMat);
    torso.position.set(0, 1.24, -0.14);
    torso.rotation.x = 0.28;
    torso.castShadow = true;
    this.riderGroup.add(torso);

    // Backpack
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.14), bagMat);
    backpack.position.set(0, 1.26, -0.3);
    backpack.rotation.x = 0.28;
    backpack.castShadow = true;
    this.riderGroup.add(backpack);

    // Scarf around collar
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.045, 8, 16), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 1.5, -0.05);
    this.riderGroup.add(scarf);

    // Head + helmet
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 10), skinMat);
    head.position.set(0, 1.64, -0.02);
    head.castShadow = true;
    this.riderGroup.add(head);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.138, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      helmetMat,
    );
    helmet.position.set(0, 1.66, -0.02);
    helmet.castShadow = true;
    this.riderGroup.add(helmet);

    // Arms reaching forward to grips
    const armGeo = new THREE.CylinderGeometry(0.048, 0.04, 0.58, 8);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(armGeo, coatMat);
      arm.position.set(side * 0.21, 1.24, 0.14);
      arm.rotation.x = -1.02;
      arm.rotation.z = side * 0.1;
      arm.castShadow = true;
      this.riderGroup.add(arm);
    }

    // Animated pedaling legs
    const legGeo = new THREE.CylinderGeometry(0.062, 0.05, 0.56, 8);
    legGeo.translate(0, -0.26, 0);
    const shoeGeo = new THREE.BoxGeometry(0.1, 0.07, 0.22);

    const makeLeg = (pivot: THREE.Group, side: number) => {
      pivot.position.set(side * 0.12, 0.96, -0.18);
      const leg = new THREE.Mesh(legGeo, jeansMat);
      leg.castShadow = true;
      const shoe = new THREE.Mesh(shoeGeo, shoeMat);
      shoe.position.set(0, -0.55, 0.06);
      pivot.add(leg, shoe);
      this.riderGroup.add(pivot);
    };

    makeLeg(this.leftLegPivot, -1);
    makeLeg(this.rightLegPivot, 1);

    this.leanGroup.add(this.riderGroup);
  }

  public setFirstPerson(isFirstPerson: boolean): void {
    this.riderGroup.visible = !isFirstPerson;
  }

  public setLightsOn(enabled: boolean): void {
    this.headlightBeam.intensity = enabled ? 22 : 0;
    this.headlightBulbMat.emissiveIntensity = enabled ? 4.5 : 0.3;
    this.taillightMat.emissiveIntensity = enabled ? 3.5 : 0.4;
  }

  private bindInput(): void {
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
      this.keys.add(e.code);
      if ((e.code === 'Space' || e.code === 'KeyB') && !e.repeat) {
        e.preventDefault();
        this.ringBell();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });
  }

  ringBell(): void {
    try {
      if (!this.audioCtx) {
        this.audioCtx = new AudioContext();
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
      const now = this.audioCtx.currentTime;
      [0, 0.13].forEach((offset) => {
        if (!this.audioCtx) return;
        [2480, 3720].forEach((freq, idx) => {
          if (!this.audioCtx) return;
          const osc = this.audioCtx.createOscillator();
          const gain = this.audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + offset);
          gain.gain.setValueAtTime(idx === 0 ? 0.16 : 0.07, now + offset);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.45);
          osc.connect(gain);
          gain.connect(this.audioCtx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.46);
        });
      });
    } catch {
      // Ignore if audio is blocked before gesture
    }
  }

  setPose(x: number, z: number, heading: number): void {
    this.x = x;
    this.z = z;
    this.heading = heading;
    this.speed = 0;
    this.steerAngle = 0;
    this.leanAngle = 0;
    this.syncTransform();
  }

  applyCollision(resolvedX: number, resolvedZ: number, hit: boolean): void {
    this.x = resolvedX;
    this.z = resolvedZ;
    if (hit) {
      this.speed *= 0.35;
    }
    this.syncTransform();
  }

  update(dt: number, isCobble: boolean): void {
    const forward = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const brake = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    const maxSpeed = sprint ? 11.5 : 7.6;
    const accel = sprint ? 7.2 : 4.8;
    const drag = isCobble ? 1.55 : 0.95;

    if (forward) {
      this.speed += accel * dt;
    } else if (brake) {
      if (this.speed > 0.2) {
        this.speed -= 10.5 * dt;
      } else {
        this.speed -= 2.4 * dt;
      }
    } else {
      const sign = Math.sign(this.speed);
      const nextMag = Math.max(0, Math.abs(this.speed) - drag * dt);
      this.speed = sign * nextMag;
    }

    this.speed = Math.max(-2.2, Math.min(maxSpeed, this.speed));

    const steerInput = (left ? 1 : 0) - (right ? 1 : 0);
    const maxSteer = 0.58 / (1 + Math.abs(this.speed) * 0.09);
    const targetSteer = steerInput * maxSteer;
    this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, dt * 10);

    const wheelbase = 1.04;
    if (Math.abs(this.speed) > 0.05) {
      this.heading += (this.speed / wheelbase) * Math.tan(this.steerAngle) * dt;
    }

    this.x += Math.sin(this.heading) * this.speed * dt;
    this.z += Math.cos(this.heading) * this.speed * dt;

    const targetLean = -this.steerAngle * Math.min(1, Math.abs(this.speed) / 5.5) * 0.55;
    this.leanAngle += (targetLean - this.leanAngle) * Math.min(1, dt * 8);

    const wheelSpin = (this.speed * dt) / 0.34;
    this.frontWheel.rotation.x += wheelSpin;
    this.rearWheel.rotation.x += wheelSpin;

    // Pedaling leg animation when actively pedaling
    if (forward && this.speed > 0.2) {
      this.pedalPhase += dt * (3.5 + this.speed * 0.85);
      this.leftLegPivot.rotation.x = Math.sin(this.pedalPhase) * 0.5 - 0.15;
      this.rightLegPivot.rotation.x = -Math.sin(this.pedalPhase) * 0.5 - 0.15;
    } else {
      this.leftLegPivot.rotation.x *= 0.9;
      this.rightLegPivot.rotation.x *= 0.9;
    }

    if (isCobble && Math.abs(this.speed) > 0.8) {
      this.cobblePhase += dt * Math.abs(this.speed) * 14;
      this.rumbleOffset = Math.sin(this.cobblePhase) * 0.018 * Math.min(1, Math.abs(this.speed) / 5);
    } else {
      this.rumbleOffset *= 0.85;
    }

    this.syncTransform();
  }

  private syncTransform(): void {
    this.group.position.set(this.x, 0.12 + Math.max(0, this.rumbleOffset), this.z);
    this.group.rotation.y = this.heading;
    this.leanGroup.rotation.z = this.leanAngle;
    this.frontAssembly.rotation.y = this.steerAngle;
  }
}