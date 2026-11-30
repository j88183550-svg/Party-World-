import * as THREE from 'three';

const OUTLINE_VERTEX_SHADER = /* glsl */ `
  attribute vec3 smoothNormal;
  uniform float uOutlineWidth;
  void main() {
    vec3 n = length(smoothNormal) > 0.0001 ? normalize(smoothNormal) : normalize(normal);
    vec3 displaced = position + n * uOutlineWidth;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const OUTLINE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uOutlineColor;
  void main() {
    gl_FragColor = vec4(uOutlineColor, 1.0);
  }
`;

/**
 * Computes position-welded smooth vertex normals into `smoothNormal`.
 * Eliminates seam splits on UV borders and ExtrudeGeometry bevels when
 * rendering inverted-hull (BackSide) cartoon ink outlines.
 */
export function ensureSmoothOutlineNormals(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (geo.getAttribute('smoothNormal')) return geo;

  if (!geo.getAttribute('normal')) {
    geo.computeVertexNormals();
  }

  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  const accum = new Map<string, THREE.Vector3>();

  for (let i = 0; i < pos.count; i++) {
    const kx = Math.round(pos.getX(i) * 5000);
    const ky = Math.round(pos.getY(i) * 5000);
    const kz = Math.round(pos.getZ(i) * 5000);
    const key = `${kx}_${ky}_${kz}`;
    let vec = accum.get(key);
    if (!vec) {
      vec = new THREE.Vector3();
      accum.set(key, vec);
    }
    vec.x += norm.getX(i);
    vec.y += norm.getY(i);
    vec.z += norm.getZ(i);
  }

  const smoothArr = new Float32Array(pos.count * 3);
  const tmp = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const kx = Math.round(pos.getX(i) * 5000);
    const ky = Math.round(pos.getY(i) * 5000);
    const kz = Math.round(pos.getZ(i) * 5000);
    const vec = accum.get(`${kx}_${ky}_${kz}`);
    if (vec && vec.lengthSq() > 1e-8) {
      tmp.copy(vec).normalize();
    } else {
      tmp.set(norm.getX(i), norm.getY(i), norm.getZ(i)).normalize();
    }
    smoothArr[i * 3] = tmp.x;
    smoothArr[i * 3 + 1] = tmp.y;
    smoothArr[i * 3 + 2] = tmp.z;
  }

  geo.setAttribute('smoothNormal', new THREE.BufferAttribute(smoothArr, 3));
  return geo;
}

export function createCartoonOutlineMaterial(
  outlineWidth = 0.014,
  outlineColor = '#2A1D1B'
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uOutlineWidth: { value: outlineWidth },
      uOutlineColor: { value: new THREE.Color(outlineColor) },
    },
    vertexShader: OUTLINE_VERTEX_SHADER,
    fragmentShader: OUTLINE_FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: true,
  });
}

export function attachCartoonOutline(
  targetMesh: THREE.Mesh,
  material: THREE.Material
): THREE.Mesh {
  ensureSmoothOutlineNormals(targetMesh.geometry);
  const outlineMesh = new THREE.Mesh(targetMesh.geometry, material);
  outlineMesh.castShadow = false;
  outlineMesh.receiveShadow = false;
  targetMesh.add(outlineMesh);
  return outlineMesh;
}

/**
 * Smooth organic tapered tube along a 3D Catmull-Rom curve for plush Bimble hair tufts & locks.
 */
export function createTaperedHairLockGeometry(
  points: THREE.Vector3[],
  radii: number[],
  tubularSegments = 20,
  radialSegments = 14,
  flattenRatio = 0.72
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const p = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    curve.getPointAt(u, p);

    const scaledIdx = u * (radii.length - 1);
    const i0 = Math.floor(scaledIdx);
    const i1 = Math.min(radii.length - 1, i0 + 1);
    const frac = scaledIdx - i0;
    const rad = THREE.MathUtils.lerp(radii[i0], radii[i1], frac);

    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      normal.copy(N).multiplyScalar(cos * rad);
      binormal.copy(B).multiplyScalar(sin * rad * flattenRatio);

      positions.push(
        p.x + normal.x + binormal.x,
        p.y + normal.y + binormal.y,
        p.z + normal.z + binormal.z
      );
      uvs.push(j / radialSegments, u);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * (radialSegments + 1) + j;
      const b = (i + 1) * (radialSegments + 1) + j;
      const c = (i + 1) * (radialSegments + 1) + (j + 1);
      const d = i * (radialSegments + 1) + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const startCenterIdx = positions.length / 3;
  const pStart = curve.getPointAt(0);
  positions.push(pStart.x, pStart.y, pStart.z);
  uvs.push(0.5, 0);
  for (let j = 0; j < radialSegments; j++) {
    indices.push(startCenterIdx, j + 1, j);
  }

  const endCenterIdx = positions.length / 3;
  const pEnd = curve.getPointAt(1);
  positions.push(pEnd.x, pEnd.y, pEnd.z);
  uvs.push(0.5, 1);
  const lastRingOffset = tubularSegments * (radialSegments + 1);
  for (let j = 0; j < radialSegments; j++) {
    indices.push(endCenterIdx, lastRingOffset + j, lastRingOffset + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Compact plush Bimble torso (hoodies, tees, jackets).
 */
export function createSculptedGarmentTorsoGeometry(
  height = 0.40,
  widthBottom = 0.27,
  widthMid = 0.25,
  widthTop = 0.20,
  depthScale = 0.76
): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -height * 0.5),
    new THREE.Vector2(widthBottom * 0.88, -height * 0.48),
    new THREE.Vector2(widthBottom * 1.02, -height * 0.36),
    new THREE.Vector2(widthBottom * 1.03, -height * 0.16),
    new THREE.Vector2(widthMid, 0.02),
    new THREE.Vector2(widthTop * 1.02, height * 0.30),
    new THREE.Vector2(widthTop * 0.82, height * 0.46),
    new THREE.Vector2(widthTop * 0.44, height * 0.5),
    new THREE.Vector2(0.01, height * 0.5),
  ];
  const geo = new THREE.LatheGeometry(profile, 28);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    const sqFactor = 1.0 + 0.055 * Math.cos(4 * angle);
    const bellyForward = z > 0 ? 1.04 : 0.98;
    pos.setXYZ(i, x * sqFactor, y, z * depthScale * sqFactor * bellyForward);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Plush draped hoodie hood resting smoothly behind shoulders (visible in "In-Game!").
 */
export function createPlushHoodGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.19, -0.02);
  shape.quadraticCurveTo(-0.23, -0.14, -0.14, -0.21);
  shape.quadraticCurveTo(0.0, -0.25, 0.14, -0.21);
  shape.quadraticCurveTo(0.23, -0.14, 0.19, -0.02);
  shape.quadraticCurveTo(0.13, 0.05, 0.0, 0.04);
  shape.quadraticCurveTo(-0.13, 0.05, -0.19, -0.02);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.10,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.translate(0, 0, -0.05);
  geo.rotateX(0.42);
  geo.computeVertexNormals();
  return geo;
}

function applyBimbleHeadSculpt(geo: THREE.BufferGeometry, radius: number): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Smooth rounded Bimble marshmallow head (not overly wide so cute ears peek cleanly!)
    x *= 1.12;
    y *= 0.92;
    z *= 0.96;

    // Gentle chubby cheeks in lower half
    if (y < 0 && y > -radius * 0.78) {
      const cheekT = Math.sin(((-y) / (radius * 0.78)) * Math.PI);
      x *= 1 + cheekT * 0.065;
      if (z > 0) z *= 1 + cheekT * 0.045;
    }

    // Softly flattened front face plane for clean cartoon sticker readability
    if (z > radius * 0.56) {
      z = radius * 0.56 + (z - radius * 0.56) * 0.80;
    }

    if (y < -radius * 0.70) {
      y = -radius * 0.70 + (y + radius * 0.70) * 0.76;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createSculptedHeadGeometry(radius = 0.42): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, 34, 24);
  return applyBimbleHeadSculpt(geo, radius);
}

export function createSculptedFacePatchGeometry(radius = 0.424): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(
    radius,
    26,
    20,
    Math.PI * 0.15,
    Math.PI * 0.70,
    Math.PI * 0.16,
    Math.PI * 0.68
  );
  applyBimbleHeadSculpt(geo, radius);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const fx = pos.getX(i);
    const fy = pos.getY(i);
    const u = THREE.MathUtils.clamp(0.5 + fx / 0.92, 0.01, 0.99);
    const v = THREE.MathUtils.clamp(0.5 + fy / 0.76, 0.01, 0.99);
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Continuous flared Bimble wide-leg pant geometry draping cleanly over sneaker top.
 */
export function createFlaredPantLegGeometry(
  topRadius = 0.112,
  bottomRadius = 0.185,
  height = 0.23,
  withStackFold = false
): THREE.BufferGeometry {
  const segs = 22;
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -height * 0.5),
    new THREE.Vector2(bottomRadius * 0.96, -height * 0.49),
    new THREE.Vector2(bottomRadius, -height * 0.32),
  ];

  if (withStackFold) {
    profile.push(new THREE.Vector2(bottomRadius * 0.91, -height * 0.10));
    profile.push(new THREE.Vector2(THREE.MathUtils.lerp(topRadius, bottomRadius, 0.42), height * 0.18));
  } else {
    profile.push(new THREE.Vector2(THREE.MathUtils.lerp(topRadius, bottomRadius, 0.52), 0));
  }

  profile.push(new THREE.Vector2(topRadius, height * 0.48));
  profile.push(new THREE.Vector2(0.01, height * 0.5));

  const geo = new THREE.LatheGeometry(profile, segs);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    pos.setXYZ(i, x * 1.08, y, z * 0.96);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth A-line pleated skirt (gentle pleats so BackSide outlines stay crisp and artifact-free).
 */
export function createPleatedSkirtGeometry(
  topRadius = 0.21,
  bottomRadius = 0.34,
  height = 0.22,
  pleats = 14
): THREE.BufferGeometry {
  const radialSegs = pleats * 4;
  const heightSegs = 6;
  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, height, radialSegs, heightSegs, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = (height * 0.5 - y) / height;
    const ang = Math.atan2(z, x);
    const pleatWave = Math.sin(ang * pleats) * 0.010 * t;
    const flare = 1 + pleatWave / Math.max(0.14, Math.hypot(x, z));
    pos.setXYZ(i, x * flare, y, z * flare);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Low-profile sleek rounded Bimble sneaker upper (tucks cleanly under wide pant cuffs).
 */
export function createSneakerUpperGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.10, 0.0);
  shape.lineTo(0.115, 0.0);
  shape.quadraticCurveTo(0.155, 0.012, 0.13, 0.042);
  shape.quadraticCurveTo(0.07, 0.06, 0.0, 0.072);
  shape.lineTo(-0.075, 0.075);
  shape.quadraticCurveTo(-0.11, 0.055, -0.10, 0.0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.125,
    bevelEnabled: true,
    bevelThickness: 0.030,
    bevelSize: 0.022,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.translate(0, 0, -0.0625);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function createSneakerSoleGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.105, 0.0);
  shape.lineTo(0.13, 0.0);
  shape.quadraticCurveTo(0.175, 0.014, 0.155, 0.032);
  shape.lineTo(-0.115, 0.032);
  shape.quadraticCurveTo(-0.13, 0.015, -0.105, 0.0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.016,
    bevelSegments: 4,
    curveSegments: 12,
  });
  geo.translate(0, 0, -0.07);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}
