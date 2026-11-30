import * as THREE from 'three';
import type { FacialExpression, TopEmblem } from '../shared/types.ts';

let sharedToonGradient: THREE.DataTexture | null = null;
let sharedFabricBump: THREE.CanvasTexture | null = null;
let sharedHairNormal: THREE.CanvasTexture | null = null;

/**
 * Soft 4-step warm cel-shading gradient map for MeshToonMaterial.
 * Shadow floor stays around 64% brightness so dark hoodies remain rich
 * charcoal and skin tones stay creamy rather than turning muddy gray.
 */
export function getToonGradientMap(): THREE.DataTexture {
  if (sharedToonGradient) return sharedToonGradient;
  const tones = new Uint8Array([206, 255]);
  const tex = new THREE.DataTexture(tones, 2, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedToonGradient = tex;
  return tex;
}

export function getFabricBumpTexture(): THREE.CanvasTexture {
  if (sharedFabricBump) return sharedFabricBump;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);

  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      ctx.fillStyle = alt ? '#8d8d8d' : '#747474';
      ctx.fillRect(x, y, 3, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  sharedFabricBump = tex;
  return tex;
}

export function getHairStrandBumpTexture(): THREE.CanvasTexture {
  if (sharedHairNormal) return sharedHairNormal;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  sharedHairNormal = tex;
  return tex;
}

/**
 * Bimble-style clean face overlay:
 * - Solid dark-espresso vertical capsule pill eyes (#231716), zero sparkle dots
 * - Soft peachy-coral oval cheek blush (zero hash-mark lines, zero nose dot)
 * - Exact 6 Expressions from the reference sheet
 */
export function createHighResFaceTexture(
  _skinColor: string,
  expression: FacialExpression,
  isBlinking = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 512);

  // Soft oval coral-pink cheek blush
  const drawSoftOvalBlush = (cx: number, cy: number) => {
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 40);
    grad.addColorStop(0, 'rgba(244, 124, 118, 0.52)');
    grad.addColorStop(0.65, 'rgba(244, 124, 118, 0.24)');
    grad.addColorStop(1, 'rgba(244, 124, 118, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 38, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawSoftOvalBlush(138, 336);
  drawSoftOvalBlush(374, 336);

  const ink = '#231716';
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawPillEye = (cx: number, cy: number, h = 70, w = 28, tilt = 0) => {
    if (isBlinking) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 20, 0.14 * Math.PI, 0.86 * Math.PI);
      ctx.stroke();
      return;
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, w / 2);
    ctx.fill();
    ctx.restore();
  };

  const drawBrow = (x1: number, y1: number, x2: number, y2: number, curveY = -6, width = 9) => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + curveY, x2, y2);
    ctx.stroke();
  };

  if (expression === 'happy') {
    if (isBlinking) {
      drawPillEye(192, 290, 68, 28);
      drawPillEye(320, 290, 68, 28);
    } else {
      // Joyful upward curved arc eyes matching Expressions box #2
      ctx.strokeStyle = ink;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(192, 300, 24, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(320, 300, 24, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
    }

    // Sweet small happy smile
    ctx.strokeStyle = ink;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.arc(256, 330, 16, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
  } else if (expression === 'surprised') {
    // Slightly lifted pill eyes + raised short brows + cute coral open 'o' mouth
    drawPillEye(192, 284, 72, 29);
    drawPillEye(320, 284, 72, 29);
    drawBrow(170, 224, 210, 218, -8, 8.5);
    drawBrow(302, 218, 342, 224, -8, 8.5);

    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.ellipse(256, 352, 13, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 7;
    ctx.stroke();
  } else if (expression === 'angry') {
    // Bold furrowed brows (\ /) + pill eyes + cute grumpy inverted-U mouth
    drawPillEye(192, 292, 60, 28);
    drawPillEye(320, 292, 60, 28);
    drawBrow(164, 232, 218, 258, 2, 10);
    drawBrow(348, 232, 294, 258, 2, 10);

    ctx.strokeStyle = ink;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(234, 354);
    ctx.quadraticCurveTo(256, 336, 278, 354);
    ctx.stroke();
  } else if (expression === 'sad') {
    // Droopy worried brows + sky-blue waterfall cartoon tears + tiny wobble mouth
    drawPillEye(192, 288, 60, 27);
    drawPillEye(320, 288, 60, 27);
    drawBrow(164, 254, 214, 234, -5, 8.5);
    drawBrow(348, 254, 298, 234, -5, 8.5);

    // Waterfall tear ribbons flowing down cheeks
    const drawTearStream = (tx: number) => {
      ctx.fillStyle = '#60A5FA';
      ctx.beginPath();
      ctx.roundRect(tx - 11, 314, 22, 54, 10);
      ctx.fill();
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.roundRect(tx - 4, 318, 8, 44, 4);
      ctx.fill();
    };
    drawTearStream(190);
    drawTearStream(322);

    ctx.strokeStyle = ink;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(238, 354);
    ctx.quadraticCurveTo(256, 340, 274, 354);
    ctx.stroke();
  } else if (expression === 'curious') {
    // Asymmetric curious brows + clean pill eyes
    drawPillEye(192, 288, 68, 28);
    drawPillEye(320, 288, 64, 27);
    drawBrow(168, 232, 212, 236, -4, 8);
    drawBrow(300, 228, 342, 220, -8, 8);

    // Subtle tiny curious mouth
    ctx.strokeStyle = ink;
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(246, 346);
    ctx.quadraticCurveTo(258, 351, 268, 344);
    ctx.stroke();
  } else {
    // Classic clean Bimble 'neutral' expression (vertical pill eyes + soft oval blush)
    drawPillEye(192, 290, 70, 28);
    drawPillEye(320, 290, 70, 28);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function isLightHex(hex: string): boolean {
  const c = new THREE.Color(hex);
  const lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
  return lum > 0.72;
}

/**
 * Sheet-accurate chest emblems:
 * - star: Leo's crisp white hollow star on dark hoodies (or warm pastel gold star on white tees)
 * - crown: Noah's crisp white crown + tiny warm golden heart accent
 * - bow: Maya's pastel pink ribbon bow
 * - diamond: Theo's crisp white hollow diamond
 */
export function createEmbroideredEmblemTexture(
  emblem: TopEmblem,
  bgColor: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);

  const lightBg = isLightHex(bgColor);

  const drawStarPath = (outerR: number, innerR: number) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const x = 128 + Math.cos(a) * r;
      const y = 128 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  if (emblem === 'star') {
    if (lightBg) {
      drawStarPath(72, 34);
      ctx.fillStyle = '#FDE68A';
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#FCD34D';
      ctx.lineJoin = 'round';
      ctx.stroke();
    } else {
      // Leo's iconic bold white hollow star on dark hoodie
      drawStarPath(74, 34);
      ctx.fillStyle = bgColor;
      ctx.fill();
      ctx.lineWidth = 22;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  } else if (emblem === 'crown') {
    // Noah's white 3-point crown + tiny golden heart accent
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(64, 168);
    ctx.lineTo(52, 98);
    ctx.lineTo(94, 128);
    ctx.lineTo(124, 78);
    ctx.lineTo(154, 128);
    ctx.lineTo(194, 98);
    ctx.lineTo(182, 168);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Small warm gold heart next to crown
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(202, 102, 11, 0, Math.PI * 2);
    ctx.arc(220, 102, 11, 0, Math.PI * 2);
    ctx.moveTo(191, 106);
    ctx.lineTo(211, 128);
    ctx.lineTo(231, 106);
    ctx.fill();
    ctx.restore();
  } else if (emblem === 'bow') {
    // Maya's cute pastel pink ribbon bow
    ctx.save();
    ctx.fillStyle = '#FBCFE8';
    ctx.strokeStyle = '#F472B6';
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.ellipse(86, 124, 40, 25, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(170, 124, 40, 25, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ribbon tails
    ctx.beginPath();
    ctx.moveTo(118, 134);
    ctx.lineTo(96, 174);
    ctx.moveTo(138, 134);
    ctx.lineTo(160, 174);
    ctx.stroke();

    // Center knot
    ctx.fillStyle = '#F9A8D4';
    ctx.beginPath();
    ctx.arc(128, 124, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (emblem === 'diamond') {
    // Theo's crisp white hollow diamond
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(128, 56);
    ctx.lineTo(192, 128);
    ctx.lineTo(128, 200);
    ctx.lineTo(64, 128);
    ctx.closePath();
    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.lineWidth = 20;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
