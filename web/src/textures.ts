import * as THREE from 'three';

export interface MaterialLibrary {
  materials: Record<string, THREE.MeshStandardMaterial>;
  roofMaterial: THREE.MeshStandardMaterial;
  waterTexture: THREE.CanvasTexture;
  setNightGlow: (intensity: number) => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  return [c, ctx];
}

function toTexture(canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random helper so facades stay consistent
function rand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildFacadeMaterial(
  style: 'limestone' | 'brick' | 'modern',
): THREE.MeshStandardMaterial {
  const size = 512;
  const [colC, col] = makeCanvas(size, size);
  const [bumpC, bump] = makeCanvas(size, size);
  const [emC, em] = makeCanvas(size, size);
  const rnd = rand(style === 'limestone' ? 101 : style === 'brick' ? 202 : 303);

  em.fillStyle = '#000000';
  em.fillRect(0, 0, size, size);
  bump.fillStyle = '#808080';
  bump.fillRect(0, 0, size, size);

  if (style === 'limestone') {
    // Warm Ketton / Ancaster Cambridge limestone ashlar blocks
    col.fillStyle = '#d9c8a7';
    col.fillRect(0, 0, size, size);

    const rows = 32;
    const rowH = size / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const cols = 8;
      const offset = (r % 2) * (size / cols / 2);
      for (let c = -1; c <= cols; c++) {
        const x = c * (size / cols) + offset;
        const v = Math.floor((rnd() - 0.5) * 18);
        col.fillStyle = `rgb(${217 + v}, ${200 + v}, ${166 + Math.floor(v * 0.8)})`;
        col.fillRect(x + 1, y + 1, size / cols - 2, rowH - 2);
      }
      // Subtle mortar groove
      col.fillStyle = 'rgba(110, 96, 74, 0.25)';
      col.fillRect(0, y, size, 1.5);
      bump.fillStyle = '#555555';
      bump.fillRect(0, y, size, 2);
    }

    // 4 storeys x 4 bays of arched Cambridge college windows
    const storeys = 4;
    const bays = 4;
    const stH = size / storeys;
    const bayW = size / bays;

    for (let s = 0; s < storeys; s++) {
      const baseY = s * stH;
      // Stone string course between floors
      col.fillStyle = '#e7dac0';
      col.fillRect(0, baseY + stH - 8, size, 6);
      col.fillStyle = 'rgba(80, 68, 50, 0.35)';
      col.fillRect(0, baseY + stH - 2, size, 2);
      bump.fillStyle = '#c8c8c8';
      bump.fillRect(0, baseY + stH - 8, size, 6);

      for (let b = 0; b < bays; b++) {
        const wx = b * bayW + bayW * 0.24;
        const wy = baseY + stH * 0.16;
        const ww = bayW * 0.52;
        const wh = stH * 0.62;

        // Stone window surround
        col.fillStyle = '#ece1cb';
        col.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
        bump.fillStyle = '#b0b0b0';
        bump.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);

        // Recessed glass pane with sky-to-interior gradient
        const grad = col.createLinearGradient(wx, wy, wx, wy + wh);
        grad.addColorStop(0, '#3a5068');
        grad.addColorStop(0.55, '#253344');
        grad.addColorStop(1, '#1a2430');
        col.fillStyle = grad;
        col.fillRect(wx, wy, ww, wh);
        bump.fillStyle = '#2a2a2a';
        bump.fillRect(wx, wy, ww, wh);

        // Warm lit study windows at dusk (~42% lit)
        if (rnd() < 0.42) {
          const warm = rnd() > 0.5 ? '#ffcf7d' : '#ffdca3';
          em.fillStyle = warm;
          em.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        }

        // Stone mullions (vertical + transom)
        col.fillStyle = '#ded0b4';
        col.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
        col.fillRect(wx, wy + wh * 0.45 - 2, ww, 4);
        em.fillStyle = '#000000';
        em.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
        em.fillRect(wx, wy + wh * 0.45 - 2, ww, 4);

        // Projecting sill
        col.fillStyle = '#f0e6d2';
        col.fillRect(wx - 6, wy + wh + 2, ww + 12, 5);
      }
    }
  } else if (style === 'brick') {
    // Cambridgeshire pale gault & warm ochre Victorian brick
    col.fillStyle = '#b99b7c';
    col.fillRect(0, 0, size, size);

    const rows = 48;
    const rowH = size / rows;
    const cols = 16;
    const colW = size / cols;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = (r % 2) * (colW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * colW + offset;
        const v = Math.floor((rnd() - 0.5) * 26);
        col.fillStyle = `rgb(${186 + v}, ${152 + Math.floor(v * 0.85)}, ${120 + Math.floor(v * 0.7)})`;
        col.fillRect(x + 1, y + 1, colW - 2, rowH - 1.5);
      }
      bump.fillStyle = '#606060';
      bump.fillRect(0, y, size, 1.5);
    }

    // 4 storeys x 4 bays of white-framed Georgian sash windows
    const storeys = 4;
    const bays = 4;
    const stH = size / storeys;
    const bayW = size / bays;

    for (let s = 0; s < storeys; s++) {
      const baseY = s * stH;
      // Subtle pale stone band
      col.fillStyle = '#dfd5c3';
      col.fillRect(0, baseY + stH - 5, size, 4);

      for (let b = 0; b < bays; b++) {
        const wx = b * bayW + bayW * 0.25;
        const wy = baseY + stH * 0.18;
        const ww = bayW * 0.5;
        const wh = stH * 0.6;

        // Stone lintel
        col.fillStyle = '#e5dccb';
        col.fillRect(wx - 4, wy - 7, ww + 8, 7);

        // White painted timber sash frame
        col.fillStyle = '#f3f1ec';
        col.fillRect(wx - 2, wy, ww + 4, wh);
        bump.fillStyle = '#b8b8b8';
        bump.fillRect(wx - 2, wy, ww + 4, wh);

        // Dark glass
        const grad = col.createLinearGradient(wx, wy, wx, wy + wh);
        grad.addColorStop(0, '#36495d');
        grad.addColorStop(1, '#18212c');
        col.fillStyle = grad;
        col.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
        bump.fillStyle = '#252525';
        bump.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);

        if (rnd() < 0.38) {
          em.fillStyle = rnd() > 0.4 ? '#ffcf80' : '#ffe3b3';
          em.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);
        }

        // Glazing bars (sash grid)
        col.fillStyle = '#f3f1ec';
        col.fillRect(wx, wy + wh * 0.5 - 1.5, ww, 3);
        col.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
        em.fillStyle = '#000000';
        em.fillRect(wx, wy + wh * 0.5 - 1.5, ww, 3);
        em.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);

        // White sill
        col.fillStyle = '#e8e2d5';
        col.fillRect(wx - 5, wy + wh, ww + 10, 5);
      }
    }
  } else {
    // Modern university/lab curtain-wall glass facade
    col.fillStyle = '#536270';
    col.fillRect(0, 0, size, size);

    const storeys = 4;
    const bays = 6;
    const stH = size / storeys;
    const bayW = size / bays;
    for (let s = 0; s < storeys; s++) {
      const y = s * stH;
      // Spandrel concrete/metal floor band
      col.fillStyle = '#8b959e';
      col.fillRect(0, y + stH * 0.78, size, stH * 0.22);
      bump.fillStyle = '#b4b4b4';
      bump.fillRect(0, y + stH * 0.78, size, stH * 0.22);

      for (let b = 0; b < bays; b++) {
        const x = b * bayW;
        const grad = col.createLinearGradient(x, y, x, y + stH * 0.78);
        grad.addColorStop(0, '#6283a1');
        grad.addColorStop(0.6, '#394f64');
        grad.addColorStop(1, '#263646');
        col.fillStyle = grad;
        col.fillRect(x + 3, y + 3, bayW - 6, stH * 0.72);
        bump.fillStyle = '#404040';
        bump.fillRect(x + 3, y + 3, bayW - 6, stH * 0.72);

        if (rnd() < 0.35) {
          em.fillStyle = '#d9edff';
          em.fillRect(x + 4, y + 6, bayW - 8, stH * 0.66);
        }
      }
    }
  }

  return new THREE.MeshStandardMaterial({
    map: toTexture(colC, true),
    bumpMap: toTexture(bumpC, false),
    bumpScale: style === 'modern' ? 0.08 : 0.16,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: toTexture(emC, true),
    emissiveIntensity: 0.04,
    roughness: style === 'modern' ? 0.28 : 0.84,
    metalness: style === 'modern' ? 0.35 : 0.04,
  });
}

function buildSlateRoofMaterial(): THREE.MeshStandardMaterial {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [b, bctx] = makeCanvas(size, size);
  const rnd = rand(404);

  ctx.fillStyle = '#424952';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 8;
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let k = -1; k <= cols; k++) {
      const v = Math.floor((rnd() - 0.5) * 18);
      ctx.fillStyle = `rgb(${66 + v}, ${73 + v}, ${82 + v})`;
      ctx.fillRect(k * cw + off + 1, r * rh + 1, cw - 2, rh - 2);
      bctx.fillStyle = `rgb(${115 + v}, ${115 + v}, ${115 + v})`;
      bctx.fillRect(k * cw + off + 1, r * rh + 1, cw - 2, rh - 2);
    }
  }

  return new THREE.MeshStandardMaterial({
    map: toTexture(c, true),
    bumpMap: toTexture(b, false),
    bumpScale: 0.1,
    roughness: 0.82,
    metalness: 0.08,
  });
}

function buildCobbleMaterial(): THREE.MeshStandardMaterial {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [b, bctx] = makeCanvas(size, size);
  const rnd = rand(505);

  ctx.fillStyle = '#4f4941';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#282828';
  bctx.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 10;
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let k = -1; k <= cols; k++) {
      const x = k * cw + off + 2;
      const y = r * rh + 2;
      const w = cw - 4;
      const h = rh - 4;
      const warm = Math.floor((rnd() - 0.5) * 32);
      ctx.fillStyle = `rgb(${140 + warm}, ${130 + warm}, ${114 + Math.floor(warm * 0.8)})`;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 5);
      ctx.fill();

      const bv = 175 + Math.floor((rnd() - 0.5) * 45);
      bctx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      bctx.beginPath();
      bctx.roundRect(x + 1, y + 1, w - 2, h - 2, 4);
      bctx.fill();
    }
  }

  return new THREE.MeshStandardMaterial({
    map: toTexture(c, true),
    bumpMap: toTexture(b, false),
    bumpScale: 0.14,
    roughness: 0.85,
    metalness: 0.05,
  });
}

function buildAsphaltMaterial(baseHex: string, seed: number): THREE.MeshStandardMaterial {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [b, bctx] = makeCanvas(size, size);
  const rnd = rand(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6500; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const s = 1 + rnd() * 2;
    const light = rnd() > 0.5;
    ctx.fillStyle = light ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, y, s, s);
    bctx.fillStyle = light ? '#9a9a9a' : '#646464';
    bctx.fillRect(x, y, s, s);
  }

  return new THREE.MeshStandardMaterial({
    map: toTexture(c, true),
    bumpMap: toTexture(b, false),
    bumpScale: 0.05,
    roughness: 0.88,
    metalness: 0.02,
  });
}

function buildPavingMaterial(): THREE.MeshStandardMaterial {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [b, bctx] = makeCanvas(size, size);
  const rnd = rand(606);

  ctx.fillStyle = '#9a9386';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#484848';
  bctx.fillRect(0, 0, size, size);

  const rows = 6;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let k = -1; k <= cols; k++) {
      const v = Math.floor((rnd() - 0.5) * 16);
      ctx.fillStyle = `rgb(${182 + v}, ${175 + v}, ${160 + v})`;
      ctx.fillRect(k * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
      bctx.fillStyle = '#b0b0b0';
      bctx.fillRect(k * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
    }
  }

  return new THREE.MeshStandardMaterial({
    map: toTexture(c, true),
    bumpMap: toTexture(b, false),
    bumpScale: 0.06,
    roughness: 0.9,
  });
}

function buildGrassMaterial(): THREE.MeshStandardMaterial {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const rnd = rand(707);

  // Classic striped Cambridge college lawn
  const stripes = 8;
  const sw = size / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#4d7c3f' : '#588948';
    ctx.fillRect(i * sw, 0, sw, size);
  }
  for (let i = 0; i < 12000; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(130, 175, 95, 0.16)' : 'rgba(38, 70, 30, 0.16)';
    ctx.fillRect(x, y, 2, 3);
  }

  return new THREE.MeshStandardMaterial({
    map: toTexture(c, true),
    roughness: 0.95,
    metalness: 0.0,
  });
}

function buildWaterMaterial(): {
  material: THREE.MeshStandardMaterial;
  texture: THREE.CanvasTexture;
} {
  const size = 256;
  const [b, bctx] = makeCanvas(size, size);
  const rnd = rand(808);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 400; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const w = 14 + rnd() * 34;
    const h = 2 + rnd() * 3;
    bctx.fillStyle = rnd() > 0.5 ? 'rgba(220,220,220,0.35)' : 'rgba(55,55,55,0.35)';
    bctx.fillRect(x, y, w, h);
  }

  const bumpTex = toTexture(b, false);
  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#235c63'),
    bumpMap: bumpTex,
    bumpScale: 0.08,
    roughness: 0.14,
    metalness: 0.32,
  });
  return { material, texture: bumpTex };
}

export function createCambridgeMaterials(): MaterialLibrary {
  const limestone = buildFacadeMaterial('limestone');
  const brick = buildFacadeMaterial('brick');
  const modern = buildFacadeMaterial('modern');
  const roofMaterial = buildSlateRoofMaterial();
  const cobble = buildCobbleMaterial();
  const asphalt = buildAsphaltMaterial('#34383e', 901);
  const cycleway = buildAsphaltMaterial('#454b54', 902);
  const footway = buildPavingMaterial();
  const grass = buildGrassMaterial();
  const water = buildWaterMaterial();

  const materials: Record<string, THREE.MeshStandardMaterial> = {
    building_limestone: limestone,
    building_brick: brick,
    building_modern: modern,
    road_cobble: cobble,
    road_asphalt: asphalt,
    cycleway,
    footway,
    park_grass: grass,
    water_cam: water.material,
  };

  return {
    materials,
    roofMaterial,
    waterTexture: water.texture,
    setNightGlow(intensity: number) {
      limestone.emissiveIntensity = intensity;
      brick.emissiveIntensity = intensity * 0.95;
      modern.emissiveIntensity = intensity * 0.85;
    },
  };
}