import type { Landmark, RoadQueryResult, WorldGraph } from './types';

export class GameHUD {
  private streetEl: HTMLElement;
  private surfaceEl: HTMLElement;
  private speedEl: HTMLElement;
  private camBtn: HTMLButtonElement;
  private timeBtn: HTMLButtonElement;
  private minimapCanvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private graph: WorldGraph;

  constructor(
    graph: WorldGraph,
    initialTimeLabel: string,
    onTeleport: (landmark: Landmark) => void,
    onToggleCamera: () => string,
    onCycleTime: () => string,
  ) {
    this.graph = graph;

    const root = document.createElement('div');
    root.className = 'hud';
    root.innerHTML = `
      <div class="hud-row">
        <div class="panel">
          <div class="street-name" id="hud-street">Loading Cambridge...</div>
          <span class="surface-badge" id="hud-surface">Tarmac</span>
        </div>
        <div class="panel controls-top">
          <select id="hud-teleport" aria-label="Teleport to landmark"></select>
          <button id="hud-time" type="button">${initialTimeLabel} (T)</button>
          <button id="hud-cam" type="button">View: Chase (C)</button>
        </div>
      </div>
      <div class="hud-row bottom">
        <div class="panel">
          <div>
            <span class="speed-readout" id="hud-speed">0</span>
            <span class="speed-unit">km/h</span>
          </div>
          <div class="key-hints">WASD / Arrows: Ride · Shift: Sprint · Space/B: Bell · C: View · T: Lighting</div>
        </div>
        <div class="panel minimap-wrap">
          <canvas id="minimap" width="170" height="170"></canvas>
        </div>
      </div>
    `;
    document.body.appendChild(root);

    this.streetEl = root.querySelector('#hud-street') as HTMLElement;
    this.surfaceEl = root.querySelector('#hud-surface') as HTMLElement;
    this.speedEl = root.querySelector('#hud-speed') as HTMLElement;
    this.camBtn = root.querySelector('#hud-cam') as HTMLButtonElement;
    this.timeBtn = root.querySelector('#hud-time') as HTMLButtonElement;
    this.minimapCanvas = root.querySelector('#minimap') as HTMLCanvasElement;
    this.ctx = this.minimapCanvas.getContext('2d') as CanvasRenderingContext2D;

    const select = root.querySelector('#hud-teleport') as HTMLSelectElement;
    for (const lm of graph.landmarks) {
      const opt = document.createElement('option');
      opt.value = lm.name;
      opt.textContent = lm.name;
      select.appendChild(opt);
    }
    select.addEventListener('change', () => {
      const target = graph.landmarks.find((l) => l.name === select.value);
      if (target) onTeleport(target);
      select.blur();
    });

    this.camBtn.addEventListener('click', () => {
      this.setCameraLabel(onToggleCamera());
      this.camBtn.blur();
    });

    this.timeBtn.addEventListener('click', () => {
      this.setTimeLabel(onCycleTime());
      this.timeBtn.blur();
    });
  }

  setCameraLabel(label: string): void {
    this.camBtn.textContent = `View: ${label} (C)`;
  }

  setTimeLabel(label: string): void {
    this.timeBtn.textContent = `${label} (T)`;
  }

  update(speedMs: number, road: RoadQueryResult, playerX: number, playerZ: number, heading: number): void {
    const kmh = Math.round(Math.abs(speedMs) * 3.6);
    this.speedEl.textContent = String(kmh);
    this.streetEl.textContent = road.distance < 35 ? road.streetName : 'College Grounds';

    if (road.isCobble && road.distance < 20) {
      this.surfaceEl.textContent = 'Cobblestones';
      this.surfaceEl.className = 'surface-badge cobble';
    } else if (road.surface === 'cycleway') {
      this.surfaceEl.textContent = 'Cycleway';
      this.surfaceEl.className = 'surface-badge';
    } else if (road.surface === 'footway') {
      this.surfaceEl.textContent = 'Footpath';
      this.surfaceEl.className = 'surface-badge';
    } else {
      this.surfaceEl.textContent = 'Tarmac';
      this.surfaceEl.className = 'surface-badge';
    }

    this.drawMinimap(playerX, playerZ, heading);
  }

  private drawMinimap(px: number, pz: number, heading: number): void {
    const ctx = this.ctx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const scale = 0.24;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2, h / 2);

    ctx.lineWidth = 1.4;
    for (const edge of this.graph.edges) {
      const pts = edge.points;
      if (pts.length < 2) continue;
      const dx0 = pts[0][0] - px;
      const dz0 = pts[0][1] - pz;
      if (Math.abs(dx0) > 450 && Math.abs(dz0) > 450) continue;

      ctx.strokeStyle = edge.surface === 'road_asphalt' ? '#94a3b8' : '#475569';
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const mx = (pts[i][0] - px) * scale;
        const my = (pts[i][1] - pz) * scale;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      }
      ctx.stroke();
    }

    ctx.fillStyle = '#f59e0b';
    for (const lm of this.graph.landmarks) {
      const mx = (lm.x - px) * scale;
      const my = (lm.z - pz) * scale;
      if (Math.abs(mx) > w / 2 || Math.abs(my) > h / 2) continue;
      ctx.beginPath();
      ctx.arc(mx, my, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(-heading + Math.PI);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}