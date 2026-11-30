import * as THREE from 'three';
import type { AvatarConfig, FacialExpression } from '../shared/types.ts';
import {
  createEmbroideredEmblemTexture,
  createHighResFaceTexture,
  getToonGradientMap,
} from './proceduralMaterials.ts';
import {
  attachCartoonOutline,
  createCartoonOutlineMaterial,
  createFlaredPantLegGeometry,
  createPleatedSkirtGeometry,
  createPlushHoodGeometry,
  createSculptedFacePatchGeometry,
  createSculptedGarmentTorsoGeometry,
  createSculptedHeadGeometry,
  createSneakerSoleGeometry,
  createSneakerUpperGeometry,
  createTaperedHairLockGeometry,
} from './sculptedGeometry.ts';

export interface CharacterRig {
  root: THREE.Group;
  pelvisPivot: THREE.Group;
  torsoPivot: THREE.Group;
  headGroup: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftFoot: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightFoot: THREE.Group;
  fishingRodGroup: THREE.Group;
  paintBrushGroup: THREE.Group;
  baseExpression: FacialExpression;
  setExpression: (expr: FacialExpression, blinking: boolean) => void;
  dispose: () => void;
}

function makeStarShape(outerR = 0.075, innerR = 0.036): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

function deriveTrimColor(hex: string): THREE.Color {
  const c = new THREE.Color(hex);
  const lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
  if (lum < 0.08) {
    return c.clone().lerp(new THREE.Color('#3B4254'), 0.20);
  }
  return c.clone().multiplyScalar(0.92);
}

export function buildStylizedCharacter(config: AvatarConfig): CharacterRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const toonGrad = getToonGradientMap();

  // Clean espresso-ink cartoon outlines matching the "In-Game!" 3D screenshot
  const outlineMain = track(createCartoonOutlineMaterial(0.016, '#2A1D1B'));
  const outlineDetail = track(createCartoonOutlineMaterial(0.011, '#2A1D1B'));

  const makeToonMat = (color: string | THREE.Color) =>
    track(
      new THREE.MeshToonMaterial({
        color,
        gradientMap: toonGrad,
      })
    );

  const skinMat = makeToonMat(config.skinColor);
  // Lift near-black espresso hair slightly so toon shading & outline still separate cleanly
  const hairCol = new THREE.Color(config.hairColor);
  if (0.299 * hairCol.r + 0.587 * hairCol.g + 0.114 * hairCol.b < 0.045) {
    hairCol.lerp(new THREE.Color('#473533'), 0.25);
  }
  const hairMat = makeToonMat(hairCol);
  const topMat = makeToonMat(config.topColor);
  const topTrimMat = makeToonMat(deriveTrimColor(config.topColor));
  const bottomMat = makeToonMat(config.bottomColor);
  const bottomTrimMat = makeToonMat(deriveTrimColor(config.bottomColor));
  const shoeUpperMat = makeToonMat(config.shoeColor);
  const shoeSoleMat = makeToonMat('#FFFFFF');
  const laceMat = makeToonMat('#F8FAFC');

  const addOutlined = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    outlineMat: THREE.Material | null = outlineMain,
    castShadow = true
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    if (outlineMat) {
      attachCartoonOutline(mesh, outlineMat);
    }
    parent.add(mesh);
    return mesh;
  };

  const root = new THREE.Group();

  // Soft contact shadow disk at feet
  const shadowGeo = track(new THREE.CircleGeometry(0.45, 24));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x1e1b24,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  root.add(contactShadow);

  // -------------------------------------------------------------------------
  // Pelvis & Compact Chibi Torso Hierarchy
  // -------------------------------------------------------------------------
  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, 0.43, 0);
  root.add(pelvisPivot);

  const pelvisMesh = addOutlined(
    pelvisPivot,
    track(new THREE.SphereGeometry(0.21, 20, 14)),
    config.bottomStyle === 'pleated_skirt' ? topMat : bottomMat,
    null
  );
  pelvisMesh.scale.set(1.16, 0.65, 0.86);
  pelvisMesh.position.y = 0.01;

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.03, 0);
  pelvisPivot.add(torsoPivot);

  const torsoGeo = track(
    createSculptedGarmentTorsoGeometry(
      0.40,
      config.topStyle === 'hoodie' ? 0.275 : 0.245,
      0.25,
      0.20,
      0.76
    )
  );
  const torsoMesh = addOutlined(torsoPivot, torsoGeo, topMat, outlineMain);
  torsoMesh.position.y = 0.19;

  if (config.topStyle === 'hoodie') {
    const waistHem = addOutlined(
      torsoPivot,
      track(new THREE.TorusGeometry(0.24, 0.032, 10, 24)),
      topTrimMat,
      null
    );
    waistHem.rotation.x = Math.PI / 2;
    waistHem.scale.set(1.1, 0.82, 1);
    waistHem.position.y = 0.02;

    const collar = addOutlined(
      torsoPivot,
      track(new THREE.TorusGeometry(0.165, 0.044, 12, 24)),
      topMat,
      outlineDetail
    );
    collar.rotation.x = Math.PI / 2 + 0.22;
    collar.position.set(0, 0.39, -0.015);

    const backHood = addOutlined(
      torsoPivot,
      track(createPlushHoodGeometry()),
      topMat,
      outlineMain
    );
    backHood.position.set(0, 0.34, -0.17);

    // Kangaroo pocket (clean shading without distracting inner outline)
    const pocketShape = new THREE.Shape();
    pocketShape.moveTo(-0.15, -0.045);
    pocketShape.lineTo(0.15, -0.045);
    pocketShape.lineTo(0.12, 0.05);
    pocketShape.quadraticCurveTo(0, 0.068, -0.12, 0.05);
    pocketShape.closePath();
    const pocketGeo = track(
      new THREE.ExtrudeGeometry(pocketShape, {
        depth: 0.026,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.010,
        bevelSegments: 3,
      })
    );
    const pocketMesh = addOutlined(torsoPivot, pocketGeo, topTrimMat, null);
    pocketMesh.position.set(0, 0.088, 0.19);
  } else if (config.topStyle === 'tee') {
    const crewNeck = addOutlined(
      torsoPivot,
      track(new THREE.TorusGeometry(0.145, 0.026, 10, 22)),
      topTrimMat,
      null
    );
    crewNeck.rotation.x = Math.PI / 2 + 0.16;
    crewNeck.position.set(0, 0.375, 0.01);
  } else if (config.topStyle === 'jacket') {
    const innerTee = addOutlined(
      torsoPivot,
      track(new THREE.CylinderGeometry(0.14, 0.15, 0.34, 16)),
      laceMat,
      null
    );
    innerTee.scale.set(0.75, 1, 0.55);
    innerTee.position.set(0, 0.20, 0.125);

    const collar = addOutlined(
      torsoPivot,
      track(new THREE.TorusGeometry(0.175, 0.044, 10, 22, Math.PI * 1.4)),
      topTrimMat,
      outlineDetail
    );
    collar.rotation.x = Math.PI / 2 + 0.2;
    collar.rotation.z = -Math.PI * 0.2;
    collar.position.set(0, 0.375, -0.015);

    for (const side of [-1, 1]) {
      const lapel = addOutlined(
        torsoPivot,
        track(new THREE.CapsuleGeometry(0.028, 0.26, 6, 8)),
        topTrimMat,
        null
      );
      lapel.position.set(side * 0.085, 0.20, 0.195);
      lapel.rotation.z = side * -0.06;
    }
  }

  // Chest Emblem positioned cleanly outside torso chest surface (zero clipping!)
  if (config.topEmblem !== 'none') {
    const emblemTex = track(createEmbroideredEmblemTexture(config.topEmblem, config.topColor));
    const emblemMat = track(
      new THREE.MeshBasicMaterial({
        map: emblemTex,
        transparent: true,
        alphaTest: 0.05,
        polygonOffset: true,
        polygonOffsetFactor: -3,
      })
    );
    const emblemPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(0.15, 0.15)), emblemMat);
    emblemPlane.position.set(0, 0.22, 0.245);
    emblemPlane.rotation.x = -0.08;
    torsoPivot.add(emblemPlane);
  }

  // -------------------------------------------------------------------------
  // Giant Expressive Marshmallow Head + Cute Visible Ears + Clean Face
  // -------------------------------------------------------------------------
  const neckMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.10, 0.12, 0.10, 14)), skinMat);
  neckMesh.position.set(0, 0.38, 0);
  torsoPivot.add(neckMesh);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.37, 0);
  torsoPivot.add(headGroup);

  const headGeo = track(createSculptedHeadGeometry(0.42));
  const headMesh = addOutlined(headGroup, headGeo, skinMat, outlineMain);
  headMesh.position.y = 0.34;

  // Cute rounded side ears peeking cleanly past cheeks
  for (const side of [-1, 1]) {
    const ear = addOutlined(
      headGroup,
      track(new THREE.SphereGeometry(0.078, 14, 12)),
      skinMat,
      outlineDetail
    );
    ear.scale.set(0.62, 0.96, 0.72);
    ear.position.set(side * 0.482, 0.295, 0.0);
    ear.rotation.z = side * -0.14;
  }

  const faceCache = new Map<string, THREE.CanvasTexture>();
  const getFaceTex = (expr: FacialExpression, blink: boolean): THREE.CanvasTexture => {
    const key = `${expr}_${blink ? 'b' : 'o'}`;
    let tex = faceCache.get(key);
    if (!tex) {
      tex = track(createHighResFaceTexture(config.skinColor, expr, blink));
      faceCache.set(key, tex);
    }
    return tex;
  };

  const faceGeo = track(createSculptedFacePatchGeometry(0.424));
  const faceMat = track(
    new THREE.MeshBasicMaterial({
      map: getFaceTex(config.expression, false),
      transparent: true,
      alphaTest: 0.02,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );

  const faceShell = new THREE.Mesh(faceGeo, faceMat);
  faceShell.position.y = 0.34;
  headGroup.add(faceShell);

  let currentExpr = config.expression;
  let currentBlink = false;
  const setExpression = (expr: FacialExpression, blinking: boolean) => {
    if (expr === currentExpr && blinking === currentBlink) return;
    currentExpr = expr;
    currentBlink = blinking;
    faceMat.map = getFaceTex(expr, blinking);
    faceMat.needsUpdate = true;
  };

  // -------------------------------------------------------------------------
  // Plush Sculpted Bimble Hairstyles (Zero inner forehead black slashes!)
  // -------------------------------------------------------------------------
  const hairGroup = new THREE.Group();
  hairGroup.position.y = 0.34;
  headGroup.add(hairGroup);

  const addLock = (
    pts: Array<[number, number, number]>,
    radii: number[],
    flatten = 0.72,
    outline: THREE.Material | null = outlineMain
  ) => {
    const vectors = pts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const geo = track(createTaperedHairLockGeometry(vectors, radii, 18, 12, flatten));
    return addOutlined(hairGroup, geo, hairMat, outline);
  };

  const addHairDome = (
    scale: [number, number, number] = [1.13, 0.93, 0.96],
    offset: [number, number, number] = [0, 0.055, -0.068]
  ) => {
    const cap = addOutlined(
      hairGroup,
      track(new THREE.SphereGeometry(0.435, 28, 20)),
      hairMat,
      outlineMain
    );
    cap.scale.set(...scale);
    cap.position.set(...offset);
    return cap;
  };

  const addHairPuff = (
    x: number,
    y: number,
    z: number,
    r: number,
    scale: [number, number, number] = [1, 1, 1],
    outline: THREE.Material | null = outlineMain
  ) => {
    const puff = addOutlined(
      hairGroup,
      track(new THREE.SphereGeometry(r, 16, 12)),
      hairMat,
      outline
    );
    puff.scale.set(...scale);
    puff.position.set(x, y, z);
    return puff;
  };

  if (config.hairStyle === 'curly_tuft') {
    // Leo (#1): Soft plush chestnut dome + smooth seamless bangs + natural swept curls
    addHairDome([1.14, 0.94, 0.96], [0, 0.055, -0.068]);

    // Seamless overlapping front bangs (no inner outline slashes!)
    addLock([[0.0, 0.36, 0.14], [-0.14, 0.30, 0.34], [-0.26, 0.16, 0.37], [-0.34, 0.10, 0.30]], [0.12, 0.14, 0.11, 0.06], 0.68, null);
    addLock([[0.0, 0.38, 0.14], [0.0, 0.31, 0.36], [-0.03, 0.17, 0.39], [-0.08, 0.11, 0.35]], [0.13, 0.15, 0.12, 0.065], 0.68, null);
    addLock([[0.03, 0.36, 0.14], [0.16, 0.29, 0.34], [0.27, 0.16, 0.36], [0.34, 0.10, 0.29]], [0.12, 0.14, 0.11, 0.06], 0.68, null);

    // Swept tousled side waves curving gracefully up/out along temples (not round bear ears!)
    for (const s of [-1, 1]) {
      addLock(
        [[s * 0.28, 0.26, 0.06], [s * 0.46, 0.24, 0.04], [s * 0.59, 0.30, -0.02]],
        [0.11, 0.12, 0.045],
        0.65,
        outlineMain
      );
      addLock(
        [[s * 0.34, 0.15, 0.02], [s * 0.49, 0.10, -0.03], [s * 0.54, 0.04, -0.08]],
        [0.10, 0.11, 0.045],
        0.65,
        outlineMain
      );
    }

    // Fluffy crown curls
    addHairPuff(-0.08, 0.43, 0.02, 0.135, [1.1, 0.9, 1.0], outlineMain);
    addHairPuff(0.10, 0.44, -0.02, 0.125, [1.1, 0.95, 0.95], outlineMain);

    // Rounded nape back hair tufts (seen clearly from behind in "In-Game!")
    for (const cx of [-0.22, 0, 0.22]) {
      addHairPuff(cx, -0.08, -0.37, 0.16, [1.05, 1.15, 0.95], outlineMain);
    }
  } else if (config.hairStyle === 'fluffy_bob') {
    // Noah (#3): Blonde messy-parted fluffy bangs + natural tousled side curls
    addHairDome([1.14, 0.94, 0.96], [0, 0.055, -0.065]);

    addLock([[-0.06, 0.37, 0.14], [-0.20, 0.29, 0.34], [-0.33, 0.15, 0.36], [-0.39, 0.08, 0.28]], [0.12, 0.14, 0.11, 0.06], 0.68, null);
    addLock([[0.04, 0.38, 0.14], [0.02, 0.28, 0.37], [-0.03, 0.15, 0.40], [-0.06, 0.10, 0.35]], [0.11, 0.12, 0.09, 0.055], 0.68, null);
    addLock([[0.06, 0.37, 0.14], [0.22, 0.29, 0.34], [0.33, 0.15, 0.36], [0.39, 0.08, 0.27]], [0.12, 0.14, 0.11, 0.06], 0.68, null);

    // Natural tousled side curls framing cheeks
    for (const s of [-1, 1]) {
      addLock(
        [[s * 0.32, 0.25, 0.05], [s * 0.48, 0.19, 0.03], [s * 0.54, 0.10, -0.02]],
        [0.11, 0.12, 0.045],
        0.65,
        outlineMain
      );
      addHairPuff(s * 0.43, 0.03, -0.04, 0.11, [1.0, 0.95, 0.9], outlineMain);
    }
    addHairPuff(-0.10, 0.43, 0.0, 0.15, [1.15, 0.95, 1.0], outlineMain);
    addHairPuff(0.12, 0.43, 0.02, 0.14, [1.1, 0.9, 1.0], outlineMain);

    for (const cx of [-0.22, 0, 0.22]) {
      addHairPuff(cx, -0.06, -0.37, 0.155, [1.05, 1.1, 0.95], outlineMain);
    }
  } else if (config.hairStyle === 'long_wavy' || config.hairStyle === 'side_waves') {
    // Maya (#2) & Chloe (#6): Smooth parted curtain bangs + lush bouncy flared waves!
    const isChloe = config.hairStyle === 'side_waves';
    const flare = isChloe ? 1.14 : 1.06;

    addHairDome([1.15, 0.95, 0.98], [0, 0.058, -0.065]);

    // Smooth parted curtain bangs (zero black slashes on forehead!)
    for (const s of [-1, 1]) {
      addLock(
        [
          [0, 0.39, 0.14],
          [s * 0.18, 0.31, 0.35],
          [s * 0.36, 0.13, 0.34],
          [s * 0.45, -0.06, 0.20],
        ],
        [0.11, 0.14, 0.13, 0.075],
        0.65,
        null
      );

      // Lush wavy side-shoulder hair silhouette (thick billowing locks + soft lower flare puffs)
      addLock(
        [
          [s * 0.33, 0.20, -0.02],
          [s * 0.48 * flare, -0.04, -0.06],
          [s * 0.47 * flare, -0.32, -0.10],
          [s * 0.54 * flare, -0.56, -0.08],
          [s * 0.44 * flare, -0.74, -0.14],
        ],
        [0.15, 0.18, 0.19, 0.19, 0.09],
        0.72,
        outlineMain
      );

      // Extra bouncy bottom wave curl puff framing shoulders
      addHairPuff(s * 0.48 * flare, -0.58, -0.12, 0.17, [1.15, 1.15, 0.85], outlineMain);
      addHairPuff(s * 0.36 * flare, -0.72, -0.22, 0.15, [1.1, 1.0, 0.85], outlineMain);
    }

    // Thick continuous back hair cape
    for (const cx of [-0.18, 0, 0.18]) {
      addLock(
        [
          [cx, 0.20, -0.28],
          [cx * 1.1, -0.08, -0.43],
          [cx * 1.15, -0.38, -0.40],
          [cx * 1.18, -0.64, -0.42],
          [cx * 1.05, -0.78, -0.36],
        ],
        [0.17, 0.20, 0.20, 0.19, 0.10],
        0.72,
        outlineMain
      );
    }
  } else if (config.hairStyle === 'curly_mop') {
    // Theo (#4): Plush scalloped curly cloud dome (forehead curls cleanly above eyes)
    addHairDome([1.16, 0.96, 0.98], [0, 0.068, -0.055]);

    const curlPuffs: Array<[number, number, number, number]> = [
      [-0.24, 0.28, 0.28, 0.135],
      [-0.08, 0.31, 0.32, 0.14],
      [0.10, 0.31, 0.32, 0.14],
      [0.25, 0.27, 0.28, 0.135],
      [-0.20, 0.42, 0.08, 0.155],
      [0.0, 0.45, 0.06, 0.165],
      [0.20, 0.42, 0.08, 0.155],
      [-0.16, 0.43, -0.14, 0.16],
      [0.16, 0.43, -0.14, 0.16],
      [-0.47, 0.21, 0.08, 0.145],
      [0.47, 0.21, 0.08, 0.145],
      [-0.48, 0.05, 0.0, 0.135],
      [0.48, 0.05, 0.0, 0.135],
      [-0.45, 0.13, -0.18, 0.15],
      [0.45, 0.13, -0.18, 0.15],
      [-0.25, -0.06, -0.38, 0.16],
      [0.0, -0.10, -0.41, 0.17],
      [0.25, -0.06, -0.38, 0.16],
    ];

    for (const [px, py, pz, pr] of curlPuffs) {
      addHairPuff(px, py, pz, pr, [1, 1, 1], outlineMain);
    }
  } else if (config.hairStyle === 'cap_tuft') {
    // Kai (#5): Continuous fluffy bangs & side puffs tucked cleanly beneath the backwards cap rim
    addHairDome([1.03, 0.60, 0.85], [0, -0.04, -0.08]);

    // Continuous overlapping brow fringe kept strictly below the white cap rim (y <= 0.19 in hairGroup)
    addLock(
      [[-0.04, 0.19, 0.24], [-0.18, 0.16, 0.37], [-0.30, 0.11, 0.35], [-0.39, 0.05, 0.25]],
      [0.115, 0.125, 0.105, 0.06],
      0.66,
      null
    );
    addLock(
      [[0.0, 0.20, 0.25], [0.0, 0.17, 0.39], [-0.02, 0.12, 0.40], [-0.06, 0.08, 0.35]],
      [0.125, 0.135, 0.11, 0.06],
      0.66,
      null
    );
    addLock(
      [[0.04, 0.19, 0.24], [0.18, 0.16, 0.37], [0.30, 0.11, 0.35], [0.39, 0.05, 0.25]],
      [0.115, 0.125, 0.105, 0.06],
      0.66,
      null
    );

    // Swept side curls & soft back puffs peeking cleanly below the cap
    for (const s of [-1, 1]) {
      addLock(
        [[s * 0.30, 0.12, 0.08], [s * 0.46, 0.09, 0.04], [s * 0.54, 0.02, -0.04]],
        [0.10, 0.11, 0.05],
        0.66,
        outlineMain
      );
      addHairPuff(s * 0.38, -0.03, -0.24, 0.13, [1.05, 0.95, 0.95], outlineMain);
    }
    addHairPuff(0.0, -0.06, -0.36, 0.145, [1.1, 0.95, 0.9], outlineMain);
  }

  // -------------------------------------------------------------------------
  // Bimble Signature Accessories
  // -------------------------------------------------------------------------
  const accWhiteMat = makeToonMat('#FFFFFF');
  const accPadMat = makeToonMat('#E2E8F0');
  const accSlateMat = makeToonMat('#334155');

  if (config.accessory === 'headphones_head') {
    // Chloe (#6): Crisp plush white headband arcing cleanly OUTSIDE the hair dome + oversized white earcups
    const bandGeo = track(
      createTaperedHairLockGeometry(
        [
          new THREE.Vector3(-0.52, 0.32, 0.02),
          new THREE.Vector3(-0.48, 0.69, 0.0),
          new THREE.Vector3(0, 0.86, -0.01),
          new THREE.Vector3(0.48, 0.69, 0.0),
          new THREE.Vector3(0.52, 0.32, 0.02),
        ],
        [0.042, 0.052, 0.058, 0.052, 0.042],
        24,
        12,
        0.55
      )
    );
    addOutlined(headGroup, bandGeo, accWhiteMat, outlineMain);

    for (const side of [-1, 1]) {
      const cushion = addOutlined(
        headGroup,
        track(new THREE.TorusGeometry(0.125, 0.04, 10, 22)),
        accPadMat,
        null
      );
      cushion.rotation.y = Math.PI / 2;
      cushion.position.set(side * 0.495, 0.31, 0.03);

      // Oversized puffy circular marshmallow earcup clearly outside hair!
      const earcup = addOutlined(
        headGroup,
        track(new THREE.SphereGeometry(0.165, 20, 16)),
        accWhiteMat,
        outlineMain
      );
      earcup.scale.set(0.56, 1.0, 1.0);
      earcup.position.set(side * 0.55, 0.31, 0.03);
    }
  } else if (config.accessory === 'headphones_neck') {
    // Theo (#4): Chunky dark-slate headphones clearly visible around hoodie collar
    const neckBand = addOutlined(
      torsoPivot,
      track(new THREE.TorusGeometry(0.235, 0.038, 12, 24, Math.PI * 1.45)),
      accSlateMat,
      outlineDetail
    );
    neckBand.rotation.x = Math.PI / 2 + 0.30;
    neckBand.rotation.z = -Math.PI * 0.22;
    neckBand.position.set(0, 0.365, 0.035);

    for (const side of [-1, 1]) {
      const cup = addOutlined(
        torsoPivot,
        track(new THREE.SphereGeometry(0.098, 16, 12)),
        accSlateMat,
        outlineDetail
      );
      cup.scale.set(0.68, 1.0, 1.0);
      cup.position.set(side * 0.22, 0.315, 0.155);
    }
  } else if (config.accessory === 'cap_backwards') {
    // Kai (#5): White backwards snapback resting snugly above the bangs, dark arch on front, visor at back-left
    const capCrown = addOutlined(
      headGroup,
      track(new THREE.SphereGeometry(0.474, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.49)),
      accWhiteMat,
      outlineMain
    );
    capCrown.scale.set(1.14, 0.90, 1.0);
    capCrown.position.set(0, 0.46, -0.025);
    capCrown.rotation.x = -0.22;

    // Front snapback arch opening (parented to capCrown so it conforms to the exact cap curvature)
    const archBorder = new THREE.Mesh(
      track(
        new THREE.SphereGeometry(
          0.476,
          18,
          12,
          Math.PI / 2 - 0.30,
          0.60,
          Math.PI * 0.23,
          Math.PI * 0.22
        )
      ),
      makeToonMat('#2A1D1B')
    );
    capCrown.add(archBorder);

    const archFill = new THREE.Mesh(
      track(
        new THREE.SphereGeometry(
          0.478,
          18,
          12,
          Math.PI / 2 - 0.26,
          0.52,
          Math.PI * 0.255,
          Math.PI * 0.195
        )
      ),
      accSlateMat
    );
    capCrown.add(archFill);

    // Crisp white strap bar along the bottom edge of the snapback arch
    const strapBand = new THREE.Mesh(
      track(
        new THREE.SphereGeometry(
          0.480,
          18,
          6,
          Math.PI / 2 - 0.30,
          0.60,
          Math.PI * 0.445,
          Math.PI * 0.045
        )
      ),
      accWhiteMat
    );
    capCrown.add(strapBand);

    const topButton = addOutlined(
      headGroup,
      track(new THREE.SphereGeometry(0.038, 10, 8)),
      accSlateMat,
      outlineDetail
    );
    topButton.position.set(0, 0.875, -0.115);

    // Wide rounded backwards visor angled slightly to peek cleanly on the back/side
    const brim = addOutlined(
      headGroup,
      track(new THREE.CylinderGeometry(0.42, 0.44, 0.045, 24, 1, false, -1.06, 2.12)),
      accSlateMat,
      outlineDetail
    );
    brim.position.set(-0.08, 0.37, -0.36);
    brim.rotation.y = Math.PI - 0.34;
    brim.rotation.x = -0.16;
  } else if (config.accessory === 'star_clip') {
    // Maya (#2): Prominent pastel pink & white 5-point star hair clip
    const starPinkMat = makeToonMat('#F9A8D4');
    const outerStarGeo = track(
      new THREE.ExtrudeGeometry(makeStarShape(0.105, 0.05), {
        depth: 0.022,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 2,
      })
    );
    const clip = addOutlined(headGroup, outerStarGeo, starPinkMat, outlineDetail);
    clip.position.set(0.26, 0.48, 0.38);
    clip.rotation.set(-0.22, 0.46, -0.18);

    const innerStarGeo = track(
      new THREE.ExtrudeGeometry(makeStarShape(0.06, 0.028), {
        depth: 0.014,
        bevelEnabled: false,
      })
    );
    const innerStar = new THREE.Mesh(innerStarGeo, accWhiteMat);
    innerStar.position.z = 0.023;
    clip.add(innerStar);
  } else if (config.accessory === 'backpack') {
    const packMat = makeToonMat('#F59E0B');
    const packAccentMat = makeToonMat('#D97706');

    const packShape = new THREE.Shape();
    const px = -0.17;
    const py = -0.17;
    const pw = 0.34;
    const ph = 0.34;
    const pr = 0.08;
    packShape.moveTo(px + pr, py);
    packShape.lineTo(px + pw - pr, py);
    packShape.quadraticCurveTo(px + pw, py, px + pw, py + pr);
    packShape.lineTo(px + pw, py + ph - pr);
    packShape.quadraticCurveTo(px + pw, py + ph, px + pw - pr, py + ph);
    packShape.lineTo(px + pr, py + ph);
    packShape.quadraticCurveTo(px, py + ph, px, py + ph - pr);
    packShape.lineTo(px, py + pr);
    packShape.quadraticCurveTo(px, py, px + pr, py);
    const packGeo = track(
      new THREE.ExtrudeGeometry(packShape, {
        depth: 0.14,
        bevelEnabled: true,
        bevelThickness: 0.032,
        bevelSize: 0.028,
        bevelSegments: 3,
      })
    );
    const packBody = addOutlined(torsoPivot, packGeo, packMat, outlineMain);
    packBody.position.set(0, 0.20, -0.33);

    const frontPouch = addOutlined(
      torsoPivot,
      track(new THREE.BoxGeometry(0.22, 0.14, 0.06)),
      packAccentMat,
      outlineDetail
    );
    frontPouch.position.set(0, 0.14, -0.37);
  }

  // -------------------------------------------------------------------------
  // Stubby Plush Bimble Arms + Rounded Mitten Hands
  // -------------------------------------------------------------------------
  const createArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.245, 0.305, 0);
    torsoPivot.add(shoulder);

    const isShortSleeve = config.topStyle === 'tee';

    if (isShortSleeve) {
      const upperArm = addOutlined(
        shoulder,
        track(new THREE.CylinderGeometry(0.082, 0.102, 0.14, 16)),
        topMat,
        outlineDetail
      );
      upperArm.position.y = -0.06;
    } else {
      const upperArm = addOutlined(
        shoulder,
        track(new THREE.CapsuleGeometry(0.092, 0.08, 10, 14)),
        topMat,
        outlineDetail
      );
      upperArm.position.y = -0.06;
    }

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.12, 0);
    shoulder.add(elbow);

    const forearmMat = isShortSleeve ? skinMat : topMat;
    const forearmRadius = isShortSleeve ? 0.062 : 0.086;
    const forearm = addOutlined(
      elbow,
      track(new THREE.CapsuleGeometry(forearmRadius, 0.075, 10, 14)),
      forearmMat,
      outlineDetail
    );
    forearm.position.y = -0.055;

    if (!isShortSleeve) {
      const cuff = addOutlined(
        elbow,
        track(new THREE.TorusGeometry(0.076, 0.02, 8, 16)),
        topTrimMat,
        null
      );
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.115;
    }

    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.148, 0);
    elbow.add(handGroup);

    const palm = addOutlined(
      handGroup,
      track(new THREE.SphereGeometry(0.068, 14, 12)),
      skinMat,
      outlineDetail
    );
    palm.scale.set(0.95, 1.05, 0.9);

    const thumb = addOutlined(
      handGroup,
      track(new THREE.CapsuleGeometry(0.02, 0.025, 6, 8)),
      skinMat,
      null
    );
    thumb.position.set(-side * 0.048, 0.012, 0.038);
    thumb.rotation.set(0.35, 0, side * 0.5);

    return { shoulder, elbow, handGroup };
  };

  const leftArm = createArm(-1);
  const rightArm = createArm(1);

  // Fishing Rod attached to right hand
  const fishingRodGroup = new THREE.Group();
  fishingRodGroup.position.set(0, -0.02, 0.04);
  fishingRodGroup.visible = false;
  const rodCork = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.024, 0.026, 0.22, 10)),
    makeToonMat('#D97706')
  );
  rodCork.rotation.x = Math.PI / 2.6;
  rodCork.position.set(0, 0.04, 0.08);
  fishingRodGroup.add(rodCork);

  const rodShaft = new THREE.Mesh(
    track(
      createTaperedHairLockGeometry(
        [new THREE.Vector3(0, 0.06, 0.14), new THREE.Vector3(0, 0.34, 0.72), new THREE.Vector3(0, 0.44, 1.32)],
        [0.018, 0.012, 0.006],
        14,
        8,
        1.0
      )
    ),
    makeToonMat('#78350F')
  );
  fishingRodGroup.add(rodShaft);

  const bobber = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.055, 12, 10)),
    makeToonMat('#EF4444')
  );
  bobber.position.set(0, -0.18, 1.32);
  fishingRodGroup.add(bobber);
  rightArm.handGroup.add(fishingRodGroup);

  // Wooden Paintbrush attached to right hand
  const paintBrushGroup = new THREE.Group();
  paintBrushGroup.position.set(0, -0.01, 0.04);
  paintBrushGroup.visible = false;
  const brushHandle = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.016, 0.022, 0.38, 10)),
    makeToonMat('#B45309')
  );
  brushHandle.rotation.x = Math.PI / 2;
  brushHandle.position.z = 0.16;
  paintBrushGroup.add(brushHandle);
  const ferrule = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.023, 0.023, 0.07, 10)),
    accSlateMat
  );
  ferrule.rotation.x = Math.PI / 2;
  ferrule.position.z = 0.36;
  paintBrushGroup.add(ferrule);
  const bristles = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.032, 0.09, 10)),
    makeToonMat('#EC4899')
  );
  bristles.rotation.x = Math.PI / 2;
  bristles.position.z = 0.44;
  paintBrushGroup.add(bristles);
  rightArm.handGroup.add(paintBrushGroup);

  // -------------------------------------------------------------------------
  // Wide-Leg Flared Bimble Pants / Pleated Skirt & Sleek Low Sneakers
  // -------------------------------------------------------------------------
  if (config.bottomStyle === 'pleated_skirt') {
    const skirtGeo = track(createPleatedSkirtGeometry(0.21, 0.34, 0.21, 14));
    const skirtMesh = addOutlined(pelvisPivot, skirtGeo, bottomMat, outlineDetail);
    skirtMesh.position.set(0, -0.025, 0);
  }

  const sneakerUpperGeo = track(createSneakerUpperGeometry());
  const sneakerSoleGeo = track(createSneakerSoleGeometry());

  const createLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.145, -0.02, 0);
    hip.rotation.z = side * 0.055;
    pelvisPivot.add(hip);

    const isSkirt = config.bottomStyle === 'pleated_skirt';
    const isWide = config.bottomStyle === 'wide_sweats';

    if (isSkirt) {
      const thigh = addOutlined(
        hip,
        track(new THREE.CapsuleGeometry(0.068, 0.08, 8, 12)),
        skinMat,
        outlineDetail
      );
      thigh.position.y = -0.08;
    } else {
      const thigh = addOutlined(
        hip,
        track(createFlaredPantLegGeometry(0.112, isWide ? 0.145 : 0.135, 0.18, false)),
        bottomMat,
        outlineMain
      );
      thigh.position.y = -0.085;
    }

    const knee = new THREE.Group();
    knee.position.set(0, -0.17, 0);
    hip.add(knee);

    if (isSkirt) {
      const calf = addOutlined(
        knee,
        track(new THREE.CapsuleGeometry(0.062, 0.08, 8, 12)),
        skinMat,
        outlineDetail
      );
      calf.position.y = -0.075;

      const sock = addOutlined(
        knee,
        track(new THREE.CylinderGeometry(0.068, 0.068, 0.065, 14)),
        shoeSoleMat,
        null
      );
      sock.position.y = -0.12;
    } else {
      // Wide-leg trousers flaring smoothly down over sneaker top
      const calf = addOutlined(
        knee,
        track(createFlaredPantLegGeometry(isWide ? 0.142 : 0.132, isWide ? 0.195 : 0.182, 0.23, true)),
        bottomMat,
        outlineMain
      );
      calf.position.y = -0.095;

      if (config.bottomStyle === 'baggy_cargo') {
        const pocket = addOutlined(
          knee,
          track(new THREE.BoxGeometry(0.048, 0.10, 0.10)),
          bottomTrimMat,
          null
        );
        pocket.position.set(side * 0.14, 0.02, 0.0);
      }
    }

    // Foot + Sleek Low-Profile Rounded Sneaker with natural toe-out
    const foot = new THREE.Group();
    foot.position.set(0, -0.16, 0);
    foot.rotation.y = side * 0.15;
    knee.add(foot);

    const sole = addOutlined(foot, sneakerSoleGeo, shoeSoleMat, outlineMain);
    sole.position.set(0, -0.064, 0.032);

    const upper = addOutlined(foot, sneakerUpperGeo, shoeUpperMat, outlineDetail);
    upper.position.set(0, -0.04, 0.032);

    for (let l = 0; l < 2; l++) {
      const lace = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.011, 0.074, 4, 8)), laceMat);
      lace.rotation.z = Math.PI / 2;
      lace.rotation.y = (l % 2 === 0 ? 1 : -1) * 0.2;
      lace.position.set(0, 0.04 - l * 0.015, 0.058 + l * 0.03);
      foot.add(lace);
    }

    return { hip, knee, foot };
  };

  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);

  return {
    root,
    pelvisPivot,
    torsoPivot,
    headGroup,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftFoot: leftLeg.foot,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightFoot: rightLeg.foot,
    fishingRodGroup,
    paintBrushGroup,
    baseExpression: config.expression,
    setExpression,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
