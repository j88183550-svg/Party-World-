import * as THREE from 'three';

export interface WorldMaterialLibrary {
  grassMat: THREE.MeshStandardMaterial;
  meadowAccentMat: THREE.MeshStandardMaterial;
  cliffMat: THREE.MeshStandardMaterial;
  cliffDarkMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  marbleMat: THREE.MeshStandardMaterial;
  plazaMat: THREE.MeshStandardMaterial;
  cobbleMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  darkWoodMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  cloudMat: THREE.MeshStandardMaterial;
  trunkMat: THREE.MeshStandardMaterial;
  leafMat: THREE.MeshStandardMaterial;
  blossomMat: THREE.MeshStandardMaterial;
  waterMat: THREE.MeshPhysicalMaterial;
  waterfallMat: THREE.MeshStandardMaterial;
  waterTex: THREE.CanvasTexture;
  waterfallTex: THREE.CanvasTexture;
  foamMat: THREE.MeshStandardMaterial;
  lanternGlowMat: THREE.MeshStandardMaterial;
  crystalMat: THREE.MeshPhysicalMaterial;
  checkerMat: THREE.MeshStandardMaterial;
  sandMat: THREE.MeshStandardMaterial;
  ruinStoneMat: THREE.MeshStandardMaterial;
  boostPadMat: THREE.MeshStandardMaterial;
  boostPadTex: THREE.CanvasTexture;
  hologramMat: THREE.MeshStandardMaterial;
  lavaShaderMat: THREE.ShaderMaterial;
  createSignMaterial: (title: string, bgHex: string, textHex?: string) => THREE.MeshStandardMaterial;
  createAwningMaterial: (stripeHex: string) => THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function createGrassMeadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#5FD068';
  ctx.fillRect(0, 0, 512, 512);

  // Soft sunlit meadow patches
  const patches = ['#6EE076', '#4FC35B', '#7AE87E', '#57C962'];
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = patches[i % patches.length];
    ctx.globalAlpha = 0.28;
    const x = (i * 137.5) % 512;
    const y = (i * 89.3) % 512;
    const r = 18 + (i % 5) * 10;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.35;
  // Tiny grass blade flecks
  ctx.strokeStyle = '#38A145';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 260; i++) {
    const x = (i * 73) % 512;
    const y = (i * 113) % 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 3) - 1) * 3, y - 7);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCobbleTexture(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, 512, 512);

  const colors = ['#F1F5F9', '#E2E8F0', '#EDE9E4', '#E0F2FE', '#F8FAFC'];
  const rows = 8;
  const cols = 8;
  const cellW = 512 / cols;
  const cellH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const ox = (r % 2) * (cellW * 0.5);
      const x = (col * cellW + ox) % 512;
      const y = r * cellH + 4;
      const w = cellW - 8;
      const h = cellH - 8;

      ctx.fillStyle = colors[(r * 5 + col * 3) % colors.length];
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.fill();

      // Subtle highlight edge
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();

      bctx.fillStyle = '#D8D8D8';
      bctx.beginPath();
      bctx.roundRect(x, y, w, h, 10);
      bctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 4);
  map.colorSpace = THREE.SRGBColorSpace;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(4, 4);

  return { map, bump };
}

function createPlazaMosaicTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;

  // Outer warm sandstone border ring
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fill();

  // Concentric geometric tile rings
  const ringColors = ['#FEF3C7', '#E0F2FE', '#F1F5F9', '#BAE6FD'];
  const radii = [232, 206, 178, 134];
  radii.forEach((rad, idx) => {
    ctx.fillStyle = ringColors[idx];
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 3;
    ctx.stroke();
  });

  // 16 radial stone grooves
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 80, cy + Math.sin(a) * 80);
    ctx.lineTo(cx + Math.cos(a) * 244, cy + Math.sin(a) * 244);
    ctx.stroke();
  }

  // Central golden sun compass star
  ctx.fillStyle = '#FBBF24';
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? 116 : 62;
    const a = (i * Math.PI) / 8;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodGrainTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#BA7A4D';
  ctx.fillRect(0, 0, 256, 256);

  for (let p = 0; p < 4; p++) {
    const y = p * 64;
    ctx.fillStyle = p % 2 === 0 ? '#C28254' : '#B07044';
    ctx.fillRect(0, y, 256, 61);
    ctx.fillStyle = '#7C4828';
    ctx.fillRect(0, y + 61, 256, 3);

    ctx.strokeStyle = 'rgba(105, 56, 26, 0.24)';
    ctx.lineWidth = 1.6;
    for (let g = 0; g < 6; g++) {
      const gy = y + 8 + g * 9;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(85, gy + (g % 2 === 0 ? 4 : -4), 170, gy + (g % 2 === 0 ? -4 : 4), 256, gy);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWaterTexture(isWaterfall = false): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  if (isWaterfall) {
    grad.addColorStop(0, '#7DD3FC');
    grad.addColorStop(0.5, '#38BDF8');
    grad.addColorStop(1, '#BAE6FD');
  } else {
    grad.addColorStop(0, '#22D3EE');
    grad.addColorStop(0.5, '#0EA5E9');
    grad.addColorStop(1, '#38BDF8');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Stylized foam ribbons & caustics
  for (let i = 0; i < 36; i++) {
    const x = (i * 47) % 240;
    const y = (i * 29) % 240;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(224,242,254,0.28)';
    ctx.beginPath();
    ctx.roundRect(x, y, isWaterfall ? 14 : 18, isWaterfall ? 56 : 36, 9);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckerTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#FFFFFF' : '#0F172A';
      ctx.fillRect(x * 32, y * 32, 32, 32);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSandTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 16; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(245, 158, 11, 0.16)' : 'rgba(255, 251, 235, 0.32)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, i * 16);
    ctx.bezierCurveTo(64, i * 16 + 7, 192, i * 16 - 7, 256, i * 16);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBoostChevronTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#0369A1';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3; i++) {
    const x = 40 + i * 76;
    ctx.strokeStyle = i === 2 ? '#FEF08A' : '#38BDF8';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 24, 52);
    ctx.lineTo(x + 26, 128);
    ctx.lineTo(x - 24, 204);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLavaShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(p.x * 0.45 + uTime * 2.1) * 0.12 + cos(p.y * 0.45 + uTime * 1.7) * 0.12;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vec2 p = vUv * 7.5;
        float w1 = sin(p.x * 1.8 + uTime * 1.6) * cos(p.y * 1.6 - uTime * 1.2);
        float w2 = sin((p.x + p.y) * 2.7 - uTime * 2.3);
        float heat = clamp(0.5 + 0.35 * w1 + 0.25 * w2, 0.0, 1.0);
        vec3 crust = vec3(0.58, 0.09, 0.04);
        vec3 magma = vec3(0.98, 0.32, 0.05);
        vec3 core = vec3(1.0, 0.88, 0.26);
        vec3 col = mix(crust, magma, smoothstep(0.18, 0.62, heat));
        col = mix(col, core, smoothstep(0.65, 0.96, heat));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function createSkyDomeMesh(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(280, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#2589E6') },
      midColor: { value: new THREE.Color('#7AD7F9') },
      horizonColor: { value: new THREE.Color('#DCF4FF') },
      sunDir: { value: new THREE.Vector3(28, 46, 24).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPos;
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, -0.2, 1.0);
        vec3 sky = mix(horizonColor, midColor, smoothstep(-0.05, 0.35, h));
        sky = mix(sky, topColor, smoothstep(0.30, 0.95, h));
        float sunGlow = pow(max(dot(dir, sunDir), 0.0), 18.0);
        sky += vec3(1.0, 0.95, 0.78) * sunGlow * 0.45;
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

export function createWorldMaterialLibrary(maxAnisotropy: number): WorldMaterialLibrary {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const grassTex = track(createGrassMeadowTexture());
  grassTex.anisotropy = maxAnisotropy;

  const cobbleMaps = createCobbleTexture();
  track(cobbleMaps.map);
  track(cobbleMaps.bump);
  cobbleMaps.map.anisotropy = maxAnisotropy;

  const plazaTex = track(createPlazaMosaicTexture());
  plazaTex.anisotropy = maxAnisotropy;

  const woodTex = track(createWoodGrainTexture());
  woodTex.anisotropy = maxAnisotropy;

  const waterTex = track(createWaterTexture(false));
  waterTex.repeat.set(1.4, 5);
  waterTex.anisotropy = maxAnisotropy;

  const waterfallTex = track(createWaterTexture(true));
  waterfallTex.repeat.set(1.5, 3.2);
  waterfallTex.anisotropy = maxAnisotropy;

  const checkerTex = track(createCheckerTexture());
  checkerTex.anisotropy = maxAnisotropy;

  const sandTex = track(createSandTexture());
  sandTex.anisotropy = maxAnisotropy;

  const boostPadTex = track(createBoostChevronTexture());
  boostPadTex.anisotropy = maxAnisotropy;

  const grassMat = track(
    new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.86,
      metalness: 0.0,
    })
  );

  const meadowAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: '#48BB59',
      roughness: 0.88,
    })
  );

  const cliffMat = track(
    new THREE.MeshStandardMaterial({
      color: '#D59C6F',
      roughness: 0.92,
      flatShading: true,
    })
  );

  const cliffDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: '#AD754C',
      roughness: 0.94,
      flatShading: true,
    })
  );

  const stoneMat = track(
    new THREE.MeshStandardMaterial({
      color: '#E2E8F0',
      roughness: 0.68,
      metalness: 0.04,
    })
  );

  const marbleMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#F8FAFC',
      roughness: 0.34,
      metalness: 0.05,
      clearcoat: 0.25,
    })
  );

  const plazaMat = track(
    new THREE.MeshStandardMaterial({
      map: plazaTex,
      roughness: 0.62,
      metalness: 0.05,
    })
  );

  const cobbleMat = track(
    new THREE.MeshStandardMaterial({
      map: cobbleMaps.map,
      bumpMap: cobbleMaps.bump,
      bumpScale: 0.04,
      roughness: 0.72,
    })
  );

  const woodMat = track(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.72,
      metalness: 0.02,
    })
  );

  const darkWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: '#6E3F22',
      roughness: 0.78,
    })
  );

  const ironMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1E293B',
      roughness: 0.38,
      metalness: 0.78,
    })
  );

  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      roughness: 0.26,
      metalness: 0.82,
    })
  );

  const cloudMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      roughness: 0.85,
      sheen: 0.35,
      sheenColor: new THREE.Color('#E0F2FE'),
    })
  );

  const trunkMat = track(
    new THREE.MeshStandardMaterial({
      color: '#9A5F2C',
      roughness: 0.88,
    })
  );

  const leafMat = track(
    new THREE.MeshStandardMaterial({
      color: '#22C55E',
      roughness: 0.62,
      side: THREE.DoubleSide,
    })
  );

  const blossomMat = track(
    new THREE.MeshStandardMaterial({
      color: '#F9A8D4',
      roughness: 0.68,
    })
  );

  const waterMat = track(
    new THREE.MeshPhysicalMaterial({
      map: waterTex,
      roughness: 0.12,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.1,
      transparent: true,
      opacity: 0.86,
    })
  );

  const waterfallMat = track(
    new THREE.MeshStandardMaterial({
      map: waterfallTex,
      roughness: 0.18,
      emissive: '#38BDF8',
      emissiveIntensity: 0.18,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
    })
  );

  const foamMat = track(
    new THREE.MeshStandardMaterial({
      color: '#F0F9FF',
      roughness: 0.45,
      transparent: true,
      opacity: 0.78,
    })
  );

  const lanternGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: '#FEF3C7',
      emissive: '#FBBF24',
      emissiveIntensity: 1.35,
      roughness: 0.2,
    })
  );

  const crystalMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#C084FC',
      emissive: '#9333EA',
      emissiveIntensity: 0.55,
      roughness: 0.12,
      metalness: 0.12,
      clearcoat: 0.9,
    })
  );

  const checkerMat = track(
    new THREE.MeshStandardMaterial({
      map: checkerTex,
      roughness: 0.45,
    })
  );

  const sandMat = track(
    new THREE.MeshStandardMaterial({
      map: sandTex,
      roughness: 0.88,
    })
  );

  const ruinStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: '#94A3B8',
      roughness: 0.86,
      flatShading: true,
    })
  );

  const boostPadMat = track(
    new THREE.MeshStandardMaterial({
      map: boostPadTex,
      emissive: '#0EA5E9',
      emissiveIntensity: 0.55,
      roughness: 0.25,
    })
  );

  const hologramMat = track(
    new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0EA5E9',
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.34,
      roughness: 0.2,
    })
  );

  const lavaShaderMat = track(createLavaShaderMaterial());

  const createSignMaterial = (title: string, bgHex: string, textHex = '#FFFFFF') => {
    const [c, ctx] = makeCanvas(256, 96);
    ctx.fillStyle = bgHex;
    ctx.beginPath();
    ctx.roundRect(4, 4, 248, 88, 16);
    ctx.fill();
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = textHex;
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 128, 49);

    const tex = track(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }));
  };

  const createAwningMaterial = (stripeHex: string) => {
    const [c, ctx] = makeCanvas(256, 128);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? stripeHex : '#FFFDF7';
      ctx.fillRect(i * 32, 0, 32, 128);
    }
    const tex = track(new THREE.CanvasTexture(c));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, side: THREE.DoubleSide }));
  };

  return {
    grassMat,
    meadowAccentMat,
    cliffMat,
    cliffDarkMat,
    stoneMat,
    marbleMat,
    plazaMat,
    cobbleMat,
    woodMat,
    darkWoodMat,
    ironMat,
    brassMat,
    cloudMat,
    trunkMat,
    leafMat,
    blossomMat,
    waterMat,
    waterfallMat,
    waterTex,
    waterfallTex,
    foamMat,
    lanternGlowMat,
    crystalMat,
    checkerMat,
    sandMat,
    ruinStoneMat,
    boostPadMat,
    boostPadTex,
    hologramMat,
    lavaShaderMat,
    createSignMaterial,
    createAwningMaterial,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
