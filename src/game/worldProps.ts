import * as THREE from 'three';
import type { WorldMaterialLibrary } from './worldMaterials.ts';

type TrackFn = <T extends { dispose: () => void }>(item: T) => T;

function createPalmFrondGeometry(): THREE.BufferGeometry {
  // Feathered curved palm leaf blade arched gracefully along +X
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.85, 0.36, 1.9, 0.24);
  shape.quadraticCurveTo(2.45, 0.12, 2.85, 0.0);
  shape.quadraticCurveTo(2.45, -0.12, 1.9, -0.24);
  shape.quadraticCurveTo(0.85, -0.36, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.03,
    bevelEnabled: false,
    curveSegments: 10,
  });
  geo.rotateX(Math.PI / 2);

  // Bend frond downward in a graceful tropical droop
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const droop = -0.11 * x * x + 0.18 * x;
    const vFold = Math.abs(z) * 0.24;
    pos.setXYZ(i, x, y + droop - vFold, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createSculptedPalmTree(
  mats: WorldMaterialLibrary,
  track: TrackFn,
  scale = 1,
  leanX = 0.65,
  leanZ = 0.25
): { group: THREE.Group; canopy: THREE.Group; fronds: THREE.Group[] } {
  const tree = new THREE.Group();
  tree.scale.setScalar(scale);

  // Curved organic trunk via CatmullRomCurve3 + tapered rings
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.25, 1.4, leanZ * 0.2),
    new THREE.Vector3(leanX * 0.72, 3.1, leanZ * 0.65),
    new THREE.Vector3(leanX, 4.95, leanZ),
  ]);
  const trunkGeo = track(new THREE.TubeGeometry(curve, 16, 0.22, 10, false));
  // Taper trunk upward
  const pos = trunkGeo.attributes.position;
  const center = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, pos.getY(i) / 4.95));
    curve.getPointAt(t, center);
    const factor = 1.25 - t * 0.45 + Math.sin(t * Math.PI * 12) * 0.05;
    pos.setXYZ(
      i,
      center.x + (pos.getX(i) - center.x) * factor,
      pos.getY(i),
      center.z + (pos.getZ(i) - center.z) * factor
    );
  }
  trunkGeo.computeVertexNormals();

  const trunk = new THREE.Mesh(trunkGeo, mats.trunkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  // Crown canopy + coconuts + 8 arched feathered fronds
  const canopy = new THREE.Group();
  canopy.position.set(leanX, 4.92, leanZ);
  tree.add(canopy);

  const coconutMat = track(new THREE.MeshStandardMaterial({ color: '#5C3419', roughness: 0.85 }));
  for (let c = 0; c < 3; c++) {
    const ca = (c / 3) * Math.PI * 2 + 0.4;
    const nut = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 10, 8)), coconutMat);
    nut.scale.set(1, 1.15, 1);
    nut.position.set(Math.cos(ca) * 0.22, -0.14, Math.sin(ca) * 0.22);
    nut.castShadow = true;
    canopy.add(nut);
  }

  const frondGeo = track(createPalmFrondGeometry());
  const fronds: THREE.Group[] = [];
  for (let f = 0; f < 8; f++) {
    const ang = (f / 8) * Math.PI * 2 + (f % 2) * 0.14;
    const fPivot = new THREE.Group();
    fPivot.rotation.y = ang;
    fPivot.rotation.z = f % 2 === 0 ? 0.14 : -0.05;

    const frond = new THREE.Mesh(frondGeo, mats.leafMat);
    frond.castShadow = true;
    fPivot.add(frond);
    canopy.add(fPivot);
    fronds.push(fPivot);
  }

  return { group: tree, canopy, fronds };
}

export function createBlossomOrOakTree(
  mats: WorldMaterialLibrary,
  track: TrackFn,
  isBlossom: boolean,
  scale = 1
): { group: THREE.Group; crown: THREE.Group } {
  const tree = new THREE.Group();
  tree.scale.setScalar(scale);

  // Main flared trunk + 2 upper fork branches
  const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.38, 2.3, 10)), mats.trunkMat);
  trunk.position.y = 1.15;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  for (const s of [-1, 1]) {
    const branch = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.18, 1.35, 8)), mats.trunkMat);
    branch.position.set(s * 0.48, 2.35, s * 0.14);
    branch.rotation.z = s * -0.52;
    branch.castShadow = true;
    tree.add(branch);
  }

  const crown = new THREE.Group();
  crown.position.y = 3.1;
  tree.add(crown);

  const foliageMat = isBlossom ? mats.blossomMat : mats.leafMat;
  const puffs: Array<[number, number, number, number]> = [
    [0, 0.55, 0, 1.35],
    [-0.95, 0.05, 0.25, 0.98],
    [0.95, 0.1, -0.2, 0.95],
    [0.15, 0.15, 0.9, 0.92],
    [-0.2, 0.15, -0.88, 0.9],
  ];
  for (const [px, py, pz, pr] of puffs) {
    const lobe = new THREE.Mesh(track(new THREE.IcosahedronGeometry(pr, 2)), foliageMat);
    lobe.scale.set(1.08, 0.82, 1.05);
    lobe.position.set(px, py, pz);
    lobe.castShadow = true;
    lobe.receiveShadow = true;
    crown.add(lobe);
  }

  return { group: tree, crown };
}

export function createOrnateBench(mats: WorldMaterialLibrary, track: TrackFn): THREE.Group {
  const bench = new THREE.Group();

  // Wrought-iron end frames & scrolled armrests
  for (const sx of [-0.92, 0.92]) {
    const legFront = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.06, 0.46, 8)), mats.ironMat);
    legFront.position.set(sx, 0.23, 0.26);
    legFront.castShadow = true;
    bench.add(legFront);

    const legBack = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.06, 0.94, 8)), mats.ironMat);
    legBack.position.set(sx, 0.47, -0.28);
    legBack.rotation.x = -0.14;
    legBack.castShadow = true;
    bench.add(legBack);

    const arm = new THREE.Mesh(track(new THREE.TorusGeometry(0.24, 0.038, 8, 14, Math.PI)), mats.ironMat);
    arm.rotation.y = Math.PI / 2;
    arm.position.set(sx, 0.56, 0.0);
    bench.add(arm);
  }

  // Slatted wooden seat planks (3 curved slats)
  for (let i = 0; i < 3; i++) {
    const plank = new THREE.Mesh(track(new THREE.BoxGeometry(2.15, 0.07, 0.19)), mats.woodMat);
    plank.position.set(0, 0.46, -0.16 + i * 0.21);
    plank.castShadow = true;
    plank.receiveShadow = true;
    bench.add(plank);
  }

  // Slatted backrest planks (2 angled slats)
  for (let i = 0; i < 2; i++) {
    const slat = new THREE.Mesh(track(new THREE.BoxGeometry(2.15, 0.18, 0.065)), mats.woodMat);
    slat.position.set(0, 0.72 + i * 0.22, -0.28 - i * 0.03);
    slat.rotation.x = -0.14;
    slat.castShadow = true;
    bench.add(slat);
  }

  return bench;
}

export function createStreetLantern(mats: WorldMaterialLibrary, track: TrackFn): THREE.Group {
  const lamp = new THREE.Group();

  const plinth = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.30, 0.36, 10)), mats.ironMat);
  plinth.position.y = 0.18;
  plinth.castShadow = true;
  lamp.add(plinth);

  const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.13, 3.1, 10)), mats.ironMat);
  post.position.y = 1.9;
  post.castShadow = true;
  lamp.add(post);

  const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.12, 0.03, 8, 14)), mats.brassMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 3.35;
  lamp.add(ring);

  // Scrolled overhanging arm
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 3.35, 0),
    new THREE.Vector3(0.26, 3.62, 0),
    new THREE.Vector3(0.60, 3.45, 0),
  ]);
  const arm = new THREE.Mesh(track(new THREE.TubeGeometry(armCurve, 12, 0.045, 8, false)), mats.ironMat);
  lamp.add(arm);

  // Hanging lantern head
  const cap = new THREE.Mesh(track(new THREE.ConeGeometry(0.28, 0.24, 6)), mats.ironMat);
  cap.position.set(0.60, 3.28, 0);
  lamp.add(cap);

  const bulb = new THREE.Mesh(track(new THREE.CylinderGeometry(0.17, 0.13, 0.34, 6)), mats.lanternGlowMat);
  bulb.position.set(0.60, 3.04, 0);
  lamp.add(bulb);

  const baseCup = new THREE.Mesh(track(new THREE.ConeGeometry(0.15, 0.14, 6)), mats.brassMat);
  baseCup.rotation.x = Math.PI;
  baseCup.position.set(0.60, 2.82, 0);
  lamp.add(baseCup);

  return lamp;
}

export function createStylizedCottage(
  mats: WorldMaterialLibrary,
  track: TrackFn,
  opts: { wallColor: string; roofColor: string; awningColor: string; signText: string }
): THREE.Group {
  const house = new THREE.Group();

  const wallMat = track(new THREE.MeshStandardMaterial({ color: opts.wallColor, roughness: 0.78 }));
  const roofMat = track(new THREE.MeshStandardMaterial({ color: opts.roofColor, roughness: 0.58 }));
  const awningMat = mats.createAwningMaterial(opts.awningColor);
  const signMat = mats.createSignMaterial(opts.signText, opts.roofColor);

  // Stone foundation plinth
  const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(5.8, 0.55, 5.0)), mats.stoneMat);
  plinth.position.y = 0.275;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  house.add(plinth);

  // Main cottage walls
  const body = new THREE.Mesh(track(new THREE.BoxGeometry(5.4, 3.4, 4.6)), wallMat);
  body.position.y = 2.25;
  body.castShadow = true;
  body.receiveShadow = true;
  house.add(body);

  // Timber corner beams
  for (const bx of [-2.68, 2.68]) {
    for (const bz of [-2.28, 2.28]) {
      const beam = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 3.45, 0.24)), mats.darkWoodMat);
      beam.position.set(bx, 2.25, bz);
      beam.castShadow = true;
      house.add(beam);
    }
  }

  // Beveled Extruded Gable Roof with Overhang
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-3.2, 0);
  roofShape.lineTo(0, 2.25);
  roofShape.lineTo(3.2, 0);
  roofShape.lineTo(2.75, -0.25);
  roofShape.lineTo(0, 1.72);
  roofShape.lineTo(-2.75, -0.25);
  roofShape.closePath();

  const roofGeo = track(
    new THREE.ExtrudeGeometry(roofShape, {
      depth: 5.4,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.08,
      bevelSegments: 2,
    })
  );
  roofGeo.translate(0, 0, -2.7);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 3.92;
  roof.castShadow = true;
  house.add(roof);

  // Gable attic fill triangles front & back
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.7, 0);
  gableShape.lineTo(0, 1.85);
  gableShape.lineTo(2.7, 0);
  gableShape.closePath();
  const gableGeo = track(new THREE.ExtrudeGeometry(gableShape, { depth: 4.56, bevelEnabled: false }));
  gableGeo.translate(0, 0, -2.28);
  const gable = new THREE.Mesh(gableGeo, wallMat);
  gable.position.y = 3.92;
  house.add(gable);

  // Stone Chimney
  const chimney = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 1.7, 0.72)), mats.stoneMat);
  chimney.position.set(1.75, 5.15, -0.9);
  chimney.castShadow = true;
  house.add(chimney);

  // Arched Wooden Door + Brass Handle + Step
  const step = new THREE.Mesh(track(new THREE.BoxGeometry(1.7, 0.24, 0.75)), mats.stoneMat);
  step.position.set(0, 0.12, 2.65);
  house.add(step);

  const door = new THREE.Mesh(track(new THREE.BoxGeometry(1.22, 2.05, 0.18)), mats.darkWoodMat);
  door.position.set(0, 1.56, 2.34);
  house.add(door);

  const knob = new THREE.Mesh(track(new THREE.SphereGeometry(0.08, 8, 8)), mats.brassMat);
  knob.position.set(0.42, 1.48, 2.46);
  house.add(knob);

  // Striped Shop Awning
  const awning = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 0.12, 1.25)), awningMat);
  awning.position.set(0, 2.86, 2.88);
  awning.rotation.x = 0.28;
  awning.castShadow = true;
  house.add(awning);

  // Painted Shop Signboard above awning
  const sign = new THREE.Mesh(track(new THREE.BoxGeometry(2.7, 0.85, 0.12)), signMat);
  sign.position.set(0, 3.72, 2.42);
  house.add(sign);

  // Glowing Shuttered Windows + Flower Boxes
  for (const wx of [-1.72, 1.72]) {
    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(1.06, 1.06, 0.14)), mats.darkWoodMat);
    frame.position.set(wx, 2.22, 2.32);
    house.add(frame);

    const glass = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 0.84, 0.17)), mats.lanternGlowMat);
    glass.position.set(wx, 2.22, 2.34);
    house.add(glass);

    const box = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 0.26, 0.36)), mats.woodMat);
    box.position.set(wx, 1.56, 2.46);
    house.add(box);
  }

  return house;
}

export function createSculptedFish(colorHex: string, track: TrackFn): THREE.Group {
  const fish = new THREE.Group();
  const bodyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: colorHex,
      roughness: 0.28,
      metalness: 0.1,
      clearcoat: 0.8,
    })
  );
  const finMat = track(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.35,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    })
  );

  // Sculpted streamlined fish body via LatheGeometry
  const pts = [
    new THREE.Vector2(0.01, -0.34),
    new THREE.Vector2(0.11, -0.18),
    new THREE.Vector2(0.20, 0.02),
    new THREE.Vector2(0.17, 0.18),
    new THREE.Vector2(0.08, 0.30),
    new THREE.Vector2(0.01, 0.34),
  ];
  const bodyGeo = track(new THREE.LatheGeometry(pts, 14));
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.scale.set(0.72, 1.0, 1.0);
  fish.add(body);

  // Forked tail fin
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(-0.24, 0.20);
  tailShape.lineTo(-0.14, 0);
  tailShape.lineTo(-0.24, -0.20);
  tailShape.closePath();
  const tail = new THREE.Mesh(
    track(new THREE.ExtrudeGeometry(tailShape, { depth: 0.02, bevelEnabled: false })),
    finMat
  );
  tail.rotation.y = Math.PI / 2;
  tail.position.set(0.01, 0, -0.30);
  fish.add(tail);

  // Dorsal fin
  const dorsal = new THREE.Mesh(track(new THREE.ConeGeometry(0.12, 0.22, 4)), finMat);
  dorsal.scale.set(0.25, 1, 1.4);
  dorsal.rotation.x = -0.45;
  dorsal.position.set(0, 0.20, -0.04);
  fish.add(dorsal);

  // Glossy eyes
  const eyeMat = track(new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.1 }));
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.036, 8, 8)), eyeMat);
    eye.position.set(sx * 0.095, 0.05, 0.22);
    fish.add(eye);
  }

  return fish;
}

export function createSculptedChest(mats: WorldMaterialLibrary, track: TrackFn): THREE.Group {
  const chest = new THREE.Group();

  const base = new THREE.Mesh(track(new THREE.BoxGeometry(1.25, 0.56, 0.85)), mats.darkWoodMat);
  base.position.y = 0.28;
  base.castShadow = true;
  chest.add(base);

  const lid = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.425, 0.425, 1.25, 14, 1, false, 0, Math.PI)),
    mats.woodMat
  );
  lid.rotation.z = Math.PI / 2;
  lid.rotation.y = Math.PI / 2;
  lid.position.y = 0.56;
  lid.castShadow = true;
  chest.add(lid);

  for (const sx of [-0.46, 0.46]) {
    const strap = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.62, 0.90)), mats.brassMat);
    strap.position.set(sx, 0.30, 0);
    chest.add(strap);
  }

  const lock = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.26, 0.12)), mats.brassMat);
  lock.position.set(0, 0.50, 0.44);
  chest.add(lock);

  const gem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.16, 0)), mats.crystalMat);
  gem.position.set(0, 1.15, 0);
  chest.add(gem);

  return chest;
}

export function createPortalMonument(
  mats: WorldMaterialLibrary,
  track: TrackFn
): { group: THREE.Group; outerRing: THREE.Mesh; innerRing: THREE.Mesh; vortexMat: THREE.ShaderMaterial } {
  const portal = new THREE.Group();

  // Stepped marble dais
  const dais1 = new THREE.Mesh(track(new THREE.CylinderGeometry(5.0, 5.4, 0.34, 24)), mats.stoneMat);
  dais1.position.y = 0.17;
  dais1.receiveShadow = true;
  portal.add(dais1);

  const dais2 = new THREE.Mesh(track(new THREE.CylinderGeometry(4.1, 4.4, 0.28, 24)), mats.marbleMat);
  dais2.position.y = 0.48;
  dais2.receiveShadow = true;
  portal.add(dais2);

  // Twin carved rune columns + crystal finials
  for (const sx of [-3.3, 3.3]) {
    const baseCol = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 0.7, 1.3)), mats.stoneMat);
    baseCol.position.set(sx, 0.95, 0);
    baseCol.castShadow = true;
    portal.add(baseCol);

    const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.48, 0.56, 2.3, 12)), mats.marbleMat);
    col.position.set(sx, 2.35, 0);
    col.castShadow = true;
    portal.add(col);

    const cap = new THREE.Mesh(track(new THREE.BoxGeometry(1.2, 0.32, 1.2)), mats.brassMat);
    cap.position.set(sx, 3.55, 0);
    portal.add(cap);

    const orb = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.38, 0)), mats.crystalMat);
    orb.position.set(sx, 4.18, 0);
    portal.add(orb);
  }

  // Grand golden celestial arch
  const arch = new THREE.Mesh(track(new THREE.TorusGeometry(3.3, 0.44, 14, 32, Math.PI)), mats.brassMat);
  arch.position.y = 3.55;
  arch.castShadow = true;
  portal.add(arch);

  const outerRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(2.55, 0.14, 12, 32)),
    track(
      new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        emissive: '#0284C7',
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    )
  );
  outerRing.position.y = 3.25;
  portal.add(outerRing);

  const innerRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(2.12, 0.10, 10, 28)),
    track(
      new THREE.MeshStandardMaterial({
        color: '#FDE047',
        emissive: '#F59E0B',
        emissiveIntensity: 0.75,
        roughness: 0.2,
      })
    )
  );
  innerRing.position.y = 3.25;
  portal.add(innerRing);

  // Swirling celestial portal vortex shader disc
  const vortexMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float a = atan(p.y, p.x);
          float swirl = sin(a * 5.0 - r * 9.0 + uTime * 3.4) * 0.5 + 0.5;
          float core = smoothstep(1.0, 0.15, r);
          vec3 col = mix(vec3(0.05, 0.65, 0.95), vec3(0.75, 0.52, 0.99), swirl);
          col += vec3(1.0, 0.95, 0.75) * smoothstep(0.45, 0.0, r) * 0.7;
          float alpha = smoothstep(1.0, 0.78, r) * (0.48 + 0.35 * swirl) * core + smoothstep(0.35, 0.0, r) * 0.4;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
        }
      `,
    })
  );

  const vortex = new THREE.Mesh(track(new THREE.CircleGeometry(2.35, 32)), vortexMat);
  vortex.position.y = 3.25;
  portal.add(vortex);

  return { group: portal, outerRing, innerRing, vortexMat };
}

export function createSculptedRock(
  mats: WorldMaterialLibrary,
  track: TrackFn,
  radius = 0.85,
  dark = false
): THREE.Mesh {
  const geo = track(new THREE.DodecahedronGeometry(radius, 1));
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 1 + 0.18 * Math.sin(x * 4.3 + z * 3.1) * Math.cos(y * 3.7);
    pos.setXYZ(i, x * n * 1.15, Math.max(-radius * 0.35, y * n * 0.72), z * n);
  }
  geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, dark ? mats.cliffDarkMat : mats.cliffMat);
  rock.castShadow = true;
  rock.receiveShadow = true;
  return rock;
}
