import * as THREE from 'three';
import type { MinigameId, PaintingRecord } from '../shared/types.ts';
import { createWorldMaterialLibrary, type WorldMaterialLibrary } from './worldMaterials.ts';
import {
  createBlossomOrOakTree,
  createOrnateBench,
  createPortalMonument,
  createSculptedChest,
  createSculptedFish,
  createSculptedPalmTree,
  createSculptedRock,
  createStreetLantern,
  createStylizedCottage,
} from './worldProps.ts';

export interface PlatformBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
  radius?: number;
  centerX?: number;
  centerZ?: number;
  slope?: { axis: 'x' | 'z'; yAtMin: number; yAtMax: number };
  isMoving?: boolean;
  isBoostPad?: boolean;
  isBouncePad?: boolean;
  checkpointIdx?: number;
  lavaTileId?: number;
  colorChaosHex?: string;
  isFinish?: MinigameId;
  mesh?: THREE.Object3D;
}

export interface SweeperBar {
  pivot: THREE.Group;
  centerX: number;
  centerZ: number;
  y: number;
  length: number;
  speed: number;
}

export interface MovingPlatform {
  collider: PlatformBox;
  mesh: THREE.Group;
  baseX: number;
  baseZ: number;
  ampX: number;
  ampZ: number;
  halfW: number;
  halfD: number;
  speed: number;
  phase: number;
}

export interface ColorChaosTileRef {
  group: THREE.Group;
  hex: string;
  baseY: number;
  mat: THREE.MeshStandardMaterial;
}

export interface LavaTileRef {
  group: THREE.Group;
  tileId: number;
  mat: THREE.MeshStandardMaterial;
}

export interface IslandWorld {
  group: THREE.Group;
  mats: WorldMaterialLibrary;
  platforms: PlatformBox[];
  movingPlatforms: MovingPlatform[];
  sweepers: SweeperBar[];
  lavaMesh: THREE.Mesh;
  lavaTiles: LavaTileRef[];
  colorChaosTiles: ColorChaosTileRef[];
  colorBeaconMat: THREE.MeshStandardMaterial;
  treasureMeshes: Map<string, THREE.Group>;
  supplyMeshes: Map<string, THREE.Group>;
  bombMesh: THREE.Group;
  bombSparkMesh: THREE.Mesh;
  defusePadMesh: THREE.Group;
  easelPlanes: THREE.Mesh[];
  palmCanopies: THREE.Group[];
  palmFronds: THREE.Group[];
  cloudGroups: Array<{ group: THREE.Group; baseY: number; phase: number }>;
  waterfallMesh: THREE.Mesh;
  riverMesh: THREE.Mesh;
  fountainJet: THREE.Mesh;
  portalOuterRing: THREE.Mesh;
  portalInnerRing: THREE.Mesh;
  secretChest: THREE.Group;
  fishActors: Array<{ group: THREE.Group; phase: number; speed: number; laneX: number }>;
  butterflies: Array<{ group: THREE.Group; cx: number; cz: number; phase: number; radius: number }>;
  update: (
    elapsed: number,
    dt: number,
    opts?: {
      lavaLevel?: number;
      vanishedTileIds?: number[];
      warningTileIds?: number[];
      targetColor?: string | null;
      colorPhase?: 'announce' | 'drop' | 'safe';
      defusePad?: { x: number; y: number; z: number } | null;
    }
  ) => void;
  updateGalleryTextures: (paintings: PaintingRecord[]) => void;
  syncTreasures: (treasures: Array<{ id: string; x: number; y: number; z: number; rarity: 'common' | 'rare' | 'chest' }>) => void;
  syncBuilder: (opts: {
    active: boolean;
    blueprintId: 'tower' | 'bridge' | 'castle';
    placedIndices: number[];
    supplies: Array<{ id: string; x: number; y: number; z: number; color: string }>;
  }) => void;
  dispose: () => void;
}

export function buildIslandWorld(maxAnisotropy: number): IslandWorld {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const mats = createWorldMaterialLibrary(maxAnisotropy);
  const platforms: PlatformBox[] = [];
  const movingPlatforms: MovingPlatform[] = [];
  const sweepers: SweeperBar[] = [];
  const lavaTiles: LavaTileRef[] = [];
  const colorChaosTiles: ColorChaosTileRef[] = [];
  const treasureMeshes = new Map<string, THREE.Group>();
  const supplyMeshes = new Map<string, THREE.Group>();
  const easelPlanes: THREE.Mesh[] = [];
  const palmCanopies: THREE.Group[] = [];
  const palmFronds: THREE.Group[] = [];
  const cloudGroups: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  const fishActors: Array<{ group: THREE.Group; phase: number; speed: number; laneX: number }> = [];
  const butterflies: Array<{ group: THREE.Group; cx: number; cz: number; phase: number; radius: number }> = [];

  // -------------------------------------------------------------------------
  // 1. Sculpted Floating Sky Island Base, Cliff Spires, Satellite Islets & Clouds
  // -------------------------------------------------------------------------
  const islandTopGeo = track(new THREE.CylinderGeometry(35.4, 34.0, 2.2, 64, 1));
  const topPos = islandTopGeo.attributes.position;
  for (let i = 0; i < topPos.count; i++) {
    const x = topPos.getX(i);
    const y = topPos.getY(i);
    const z = topPos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 28) {
      const ang = Math.atan2(z, x);
      const organic = 1 + 0.045 * Math.sin(ang * 7) + 0.025 * Math.cos(ang * 13);
      topPos.setXYZ(i, x * organic, y, z * organic);
    }
  }
  islandTopGeo.computeVertexNormals();
  const islandTop = new THREE.Mesh(islandTopGeo, mats.grassMat);
  islandTop.position.set(0, -1.1, 0);
  islandTop.receiveShadow = true;
  group.add(islandTop);

  // Sculpted faceted rocky cliff underside with hanging rock spires
  const cliffGeo = track(new THREE.CylinderGeometry(33.8, 18.0, 9.2, 28, 3));
  const cPos = cliffGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const x = cPos.getX(i);
    const y = cPos.getY(i);
    const z = cPos.getZ(i);
    const ang = Math.atan2(z, x);
    const jag = 1 + 0.09 * Math.sin(ang * 9 + y * 0.6) + 0.05 * Math.cos(ang * 5);
    cPos.setXYZ(i, x * jag, y, z * jag);
  }
  cliffGeo.computeVertexNormals();
  const cliffUpper = new THREE.Mesh(cliffGeo, mats.cliffMat);
  cliffUpper.position.set(0, -6.5, 0);
  group.add(cliffUpper);

  const cliffTipGeo = track(new THREE.ConeGeometry(18.5, 13.5, 18));
  cliffTipGeo.rotateX(Math.PI);
  const cliffTip = new THREE.Mesh(cliffTipGeo, mats.cliffDarkMat);
  cliffTip.position.set(0, -17.4, 0);
  group.add(cliffTip);

  // Hanging underside cliff stalactite spires
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.35;
    const rad = 16 + (i % 2) * 5;
    const spire = new THREE.Mesh(
      track(new THREE.ConeGeometry(3.2 + (i % 3) * 0.9, 8.5 + (i % 2) * 3.5, 7)),
      i % 2 === 0 ? mats.cliffMat : mats.cliffDarkMat
    );
    spire.rotation.x = Math.PI;
    spire.position.set(Math.cos(a) * rad, -10.5 - (i % 2) * 2.0, Math.sin(a) * rad);
    group.add(spire);
  }

  // Distant Floating Horizon Islets (adds rich world depth)
  const satelliteCoords: Array<[number, number, number, number]> = [
    [-58, -4, -36, 7.5],
    [58, 2, -40, 8.2],
    [-54, -2, 46, 6.8],
    [54, -5, 44, 7.2],
  ];
  for (const [sx, sy, sz, sr] of satelliteCoords) {
    const sat = new THREE.Group();
    sat.position.set(sx, sy, sz);
    const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(sr, sr * 0.85, 1.4, 16)), mats.meadowAccentMat);
    cap.receiveShadow = true;
    sat.add(cap);
    const base = new THREE.Mesh(track(new THREE.ConeGeometry(sr * 0.86, sr * 1.35, 10)), mats.cliffMat);
    base.rotation.x = Math.PI;
    base.position.y = -sr * 0.72;
    sat.add(base);
    const miniTree = createBlossomOrOakTree(mats, track, sx > 0, 0.85);
    miniTree.group.position.y = 0.7;
    sat.add(miniTree.group);
    group.add(sat);
  }

  // Soft Drifting Volumetric Cloud Clusters
  const cloudPositions: Array<[number, number, number, number]> = [
    [-42, -9, -20, 1.5], [42, -11, -14, 1.6], [-28, -13, 38, 1.7],
    [32, -10, 36, 1.4], [0, -17, -46, 1.9], [52, 4, -52, 1.3],
    [-56, 6, 42, 1.5], [0, -19, 46, 1.6], [46, 8, 12, 1.2], [-48, 3, -44, 1.3],
  ];
  cloudPositions.forEach(([cx, cy, cz, sc], idx) => {
    const cGroup = new THREE.Group();
    cGroup.position.set(cx, cy, cz);
    cGroup.scale.setScalar(sc);
    for (let i = 0; i < 5; i++) {
      const puff = new THREE.Mesh(track(new THREE.SphereGeometry(2.6 + (i % 2) * 0.9, 14, 10)), mats.cloudMat);
      puff.scale.set(1.2, 0.72, 1.0);
      puff.position.set((i - 2) * 2.0, (i % 2) * 0.55, ((i * 2) % 3) - 1);
      cGroup.add(puff);
    }
    group.add(cGroup);
    cloudGroups.push({ group: cGroup, baseY: cy, phase: idx * 0.8 });
  });

  // -------------------------------------------------------------------------
  // 2. Central Mosaic Plaza, 3-Tier Fountain, Kerb Paths, Benches & Streetlamps
  // -------------------------------------------------------------------------
  const plazaFloor = new THREE.Mesh(track(new THREE.CylinderGeometry(11.8, 12.1, 0.16, 48)), mats.plazaMat);
  plazaFloor.position.set(0, 0.05, 2);
  plazaFloor.receiveShadow = true;
  group.add(plazaFloor);

  const plazaTrim = new THREE.Mesh(track(new THREE.TorusGeometry(11.9, 0.22, 8, 48)), mats.stoneMat);
  plazaTrim.rotation.x = Math.PI / 2;
  plazaTrim.position.set(0, 0.12, 2);
  group.add(plazaTrim);

  // Bordered Cobble Walkways radiating from Plaza
  const addPath = (x: number, z: number, w: number, d: number) => {
    const p = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.12, d)), mats.cobbleMat);
    p.position.set(x, 0.03, z);
    p.receiveShadow = true;
    group.add(p);

    // Low stone border curbs along the longer axis
    if (d > w) {
      for (const sx of [-w * 0.5 - 0.15, w * 0.5 + 0.15]) {
        const curb = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.18, d)), mats.stoneMat);
        curb.position.set(x + sx, 0.06, z);
        curb.receiveShadow = true;
        group.add(curb);
      }
    } else {
      for (const sz of [-d * 0.5 - 0.15, d * 0.5 + 0.15]) {
        const curb = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.18, 0.28)), mats.stoneMat);
        curb.position.set(x, 0.06, z + sz);
        curb.receiveShadow = true;
        group.add(curb);
      }
    }
  };
  addPath(0, -13.5, 4.6, 16); // to Minigames Portal
  addPath(-8.5, 2, 9.5, 3.6); // to River Bridge 1
  addPath(11.5, 7, 11.5, 3.6); // to Painting Studio

  // 3-Tier Marble & Brass Fountain (x=0, z=-1)
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(0, 0.10, -1);

  const fRim = new THREE.Mesh(track(new THREE.TorusGeometry(3.45, 0.34, 12, 32)), mats.marbleMat);
  fRim.rotation.x = Math.PI / 2;
  fRim.position.y = 0.55;
  fRim.castShadow = true;
  fRim.receiveShadow = true;
  fountainGroup.add(fRim);

  const fBase = new THREE.Mesh(track(new THREE.CylinderGeometry(3.5, 3.8, 0.65, 32)), mats.stoneMat);
  fBase.position.y = 0.32;
  fBase.castShadow = true;
  fBase.receiveShadow = true;
  fountainGroup.add(fBase);

  const fWater = new THREE.Mesh(track(new THREE.CylinderGeometry(3.25, 3.25, 0.14, 28)), mats.waterMat);
  fWater.position.y = 0.62;
  fountainGroup.add(fWater);

  const fPillar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.85, 2.0, 16)), mats.marbleMat);
  fPillar.position.y = 1.25;
  fPillar.castShadow = true;
  fountainGroup.add(fPillar);

  const fBowl1 = new THREE.Mesh(track(new THREE.CylinderGeometry(1.75, 0.9, 0.42, 24)), mats.marbleMat);
  fBowl1.position.y = 1.98;
  fBowl1.castShadow = true;
  fountainGroup.add(fBowl1);

  const fBowl2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.95, 0.5, 0.32, 20)), mats.brassMat);
  fBowl2.position.y = 2.65;
  fBowl2.castShadow = true;
  fountainGroup.add(fBowl2);

  const fountainJet = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.48, 1.55, 16)),
    track(
      new THREE.MeshStandardMaterial({
        color: '#7DD3FC',
        emissive: '#38BDF8',
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.78,
        roughness: 0.12,
      })
    )
  );
  fountainJet.position.y = 3.45;
  fountainGroup.add(fountainJet);
  group.add(fountainGroup);
  platforms.push({ id: 'fountain', minX: -3.2, maxX: 3.2, minZ: -4.2, maxZ: 2.2, topY: 0.78 });

  // Ornate Perimeter Benches (placed cleanly along Plaza edge, never blocking paths)
  const benchSpecs: Array<[number, number, number]> = [
    [-7.6, -5.8, Math.PI * 0.25],
    [7.6, -5.8, -Math.PI * 0.25],
    [7.6, 9.6, -Math.PI * 0.75],
    [-7.6, 9.6, Math.PI * 0.75],
  ];
  for (const [bx, bz, rot] of benchSpecs) {
    const bench = createOrnateBench(mats, track);
    bench.position.set(bx, 0.11, bz);
    bench.rotation.y = rot;
    group.add(bench);
  }

  // Glowing Wrought-Iron Streetlamps along Plaza & Walkways
  const lampSpecs: Array<[number, number, number]> = [
    [-3.4, -8.5, 0],
    [3.4, -8.5, Math.PI],
    [-3.4, -18.0, 0],
    [3.4, -18.0, Math.PI],
    [-9.5, -1.2, Math.PI * 0.5],
    [9.8, 3.8, -Math.PI * 0.5],
  ];
  for (const [lx, lz, rot] of lampSpecs) {
    const lamp = createStreetLantern(mats, track);
    lamp.position.set(lx, 0.05, lz);
    lamp.rotation.y = rot;
    group.add(lamp);
  }

  // -------------------------------------------------------------------------
  // 3. Sculpted River, Waterfall, Foam Crest, Arched Bridges, Pier & Sculpted Fish
  // -------------------------------------------------------------------------
  const riverMesh = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 0.22, 48)), mats.waterMat);
  riverMesh.position.set(-16.5, -0.22, 8);
  group.add(riverMesh);

  // Riverbank stones, reeds & lily pads along both shores
  for (let i = 0; i < 16; i++) {
    const rz = -12 + i * 2.8;
    const rx = i % 2 === 0 ? -12.9 : -20.1;
    const rock = createSculptedRock(mats, track, 0.55 + (i % 3) * 0.2, i % 2 === 0);
    rock.position.set(rx, -0.02, rz);
    group.add(rock);

    if (i % 3 === 0) {
      const lily = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.48, 0.48, 0.05, 14, 1, false, 0.2, Math.PI * 1.85)),
        mats.leafMat
      );
      lily.position.set(-18.2 + (i % 2) * 3.4, -0.09, rz + 0.8);
      group.add(lily);
    }
  }

  // Waterfall pouring off the south cliff + top foam lip
  const waterfallMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(7.2, 22)), mats.waterfallMat);
  waterfallMesh.position.set(-16.5, -11.2, 31.85);
  waterfallMesh.rotation.x = 0.06;
  group.add(waterfallMesh);

  for (let i = 0; i < 5; i++) {
    const foam = new THREE.Mesh(track(new THREE.SphereGeometry(0.95, 10, 8)), mats.foamMat);
    foam.scale.set(1.35, 0.55, 0.9);
    foam.position.set(-19.2 + i * 1.35, -0.15, 31.7);
    group.add(foam);
  }

  // Expanded Wooden Fishing Pier (covers x=-16.5..-10.5 so 'river' teleport lands on dry dock!)
  const pierGroup = new THREE.Group();
  pierGroup.position.set(-13.6, 0.20, 12);
  const pierDeck = new THREE.Mesh(track(new THREE.BoxGeometry(6.2, 0.28, 4.6)), mats.woodMat);
  pierDeck.castShadow = true;
  pierDeck.receiveShadow = true;
  pierGroup.add(pierDeck);

  // Pier pilings, lantern post & wooden fishing crate
  for (const px of [-2.8, 0, 2.8]) {
    for (const pz of [-2.0, 2.0]) {
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.18, 1.3, 10)), mats.darkWoodMat);
      post.position.set(px, -0.25, pz);
      pierGroup.add(post);
    }
  }
  const pierCrate = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 0.65, 0.75)), mats.woodMat);
  pierCrate.position.set(2.1, 0.45, -1.6);
  pierCrate.castShadow = true;
  pierGroup.add(pierCrate);

  const pierLantern = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.14, 0.28, 8)), mats.lanternGlowMat);
  pierLantern.position.set(-2.8, 0.62, -2.0);
  pierGroup.add(pierLantern);

  group.add(pierGroup);
  platforms.push({ id: 'fishing_pier', minX: -16.8, maxX: -10.4, minZ: 9.6, maxZ: 14.4, topY: 0.34 });

  // Arched Wooden Plank Bridges spanning over the river
  const addArchedBridge = (zPos: number) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(-16.5, 0.22, zPos);

    // Individual arched plank slats
    const plankCount = 11;
    for (let i = 0; i < plankCount; i++) {
      const t = i / (plankCount - 1);
      const px = -4.6 + t * 9.2;
      const archY = Math.sin(t * Math.PI) * 0.42;
      const plank = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.16, 3.6)), mats.woodMat);
      plank.position.set(px, archY, 0);
      plank.rotation.z = Math.cos(t * Math.PI) * 0.13;
      plank.castShadow = true;
      plank.receiveShadow = true;
      bGroup.add(plank);
    }

    for (const rz of [-1.68, 1.68]) {
      const railCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4.5, 0.92, rz),
        new THREE.Vector3(0, 1.32, rz),
        new THREE.Vector3(4.5, 0.92, rz),
      ]);
      const rail = new THREE.Mesh(track(new THREE.TubeGeometry(railCurve, 16, 0.08, 8, false)), mats.darkWoodMat);
      bGroup.add(rail);

      for (const px of [-4.4, -1.5, 1.5, 4.4]) {
        const t = (px + 4.6) / 9.2;
        const postY = Math.sin(t * Math.PI) * 0.42;
        const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.10, 0.12, 1.0, 8)), mats.darkWoodMat);
        post.position.set(px, postY + 0.48, rz);
        bGroup.add(post);
      }
    }
    group.add(bGroup);
    platforms.push({
      id: `bridge_${zPos}`,
      minX: -21.3,
      maxX: -11.7,
      minZ: zPos - 1.85,
      maxZ: zPos + 1.85,
      topY: 0.48,
    });
  };
  addArchedBridge(2);
  addArchedBridge(19);

  // Sculpted Swimming Fish in the River
  const fishColors = ['#38BDF8', '#FB7185', '#FBBF24', '#34D399', '#A78BFA', '#F97316'];
  for (let i = 0; i < 8; i++) {
    const fGroup = createSculptedFish(fishColors[i % fishColors.length], track);
    const laneX = -18.8 + (i % 4) * 1.4;
    fGroup.position.set(laneX, -0.34, -4 + i * 4.2);
    group.add(fGroup);
    fishActors.push({ group: fGroup, phase: i * 0.95, speed: 0.75 + (i % 3) * 0.22, laneX });
  }

  // -------------------------------------------------------------------------
  // 4. Stylized Pastel Cottages, Boutique, Art Cafe Patio & Fishing Cabin
  // -------------------------------------------------------------------------
  const boutique = createStylizedCottage(mats, track, {
    wallColor: '#FFF7ED',
    roofColor: '#FB7185',
    awningColor: '#F43F5E',
    signText: 'BOUTIQUE',
  });
  boutique.position.set(-10.5, 0, -14.5);
  boutique.rotation.y = Math.PI * 0.18;
  group.add(boutique);

  const artCafe = createStylizedCottage(mats, track, {
    wallColor: '#F0FDF4',
    roofColor: '#0EA5E9',
    awningColor: '#38BDF8',
    signText: 'ATELIE CAFE',
  });
  artCafe.position.set(13.5, 0, -12.5);
  artCafe.rotation.y = -Math.PI * 0.22;
  group.add(artCafe);

  const fishingCabin = createStylizedCottage(mats, track, {
    wallColor: '#FEFCE8',
    roofColor: '#F59E0B',
    awningColor: '#F97316',
    signText: 'PESCA',
  });
  fishingCabin.position.set(-25.8, 0, 8.5);
  fishingCabin.rotation.y = Math.PI * 0.5;
  group.add(fishingCabin);

  // Bistro Patio Table & Striped Umbrella outside Art Cafe
  const patio = new THREE.Group();
  patio.position.set(11.0, 0.05, -6.8);
  const tablePole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.12, 0.85, 10)), mats.ironMat);
  tablePole.position.y = 0.42;
  patio.add(tablePole);
  const tableTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.95, 0.95, 0.09, 20)), mats.marbleMat);
  tableTop.position.y = 0.86;
  tableTop.castShadow = true;
  patio.add(tableTop);
  const umbrellaPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 8)), mats.woodMat);
  umbrellaPole.position.y = 1.95;
  patio.add(umbrellaPole);
  const umbrellaCanopy = new THREE.Mesh(
    track(new THREE.ConeGeometry(1.75, 0.72, 10)),
    mats.createAwningMaterial('#FB7185')
  );
  umbrellaCanopy.position.y = 2.95;
  umbrellaCanopy.castShadow = true;
  patio.add(umbrellaCanopy);
  group.add(patio);

  // -------------------------------------------------------------------------
  // 5. Sculpted Palms, Blossom/Oak Trees, Wildflowers & Butterflies
  // -------------------------------------------------------------------------
  const palmCoords: Array<[number, number, number, number]> = [
    [-9.5, 16.5, 1.0, 0.55],
    [-25.5, -4.5, 1.12, -0.65],
    [-27.2, 21.0, 0.95, 0.55],
    [10.2, 21.5, 1.06, -0.5],
    [25.5, 18.5, 0.94, 0.6],
    [26.0, -4.5, 1.1, -0.55],
    [-19.5, -21.5, 1.0, 0.5],
    [12.5, -23.5, 1.06, -0.45],
    [4.0, 25.0, 0.96, 0.4],
    [-6.5, -24.5, 0.92, -0.4],
  ];
  for (const [px, pz, ps, lean] of palmCoords) {
    const { group: palm, canopy, fronds } = createSculptedPalmTree(mats, track, ps, lean, 0.2);
    palm.position.set(px, 0, pz);
    group.add(palm);
    palmCanopies.push(canopy);
    palmFronds.push(...fronds);
  }

  // Blossom & Lush Oak Trees framing island quadrants
  const treeCoords: Array<[number, number, boolean, number]> = [
    [-25, -14, true, 1.05],
    [23, 2, true, 1.0],
    [-8, 26, false, 1.1],
    [19, 23, true, 0.95],
    [-28, 16, false, 1.0],
    [8, -28, true, 0.95],
  ];
  for (const [tx, tz, isBlossom, sc] of treeCoords) {
    const { group: tGroup, crown } = createBlossomOrOakTree(mats, track, isBlossom, sc);
    tGroup.position.set(tx, 0, tz);
    group.add(tGroup);
    palmCanopies.push(crown);
  }

  // Multi-petal Wildflower Clusters + Mossy Rocks
  const flowerColors = ['#F472B6', '#FACC15', '#A78BFA', '#FB7185', '#38BDF8'];
  for (let i = 0; i < 32; i++) {
    const ang = i * 0.69;
    const rad = 13.2 + (i % 5) * 3.8;
    const fx = Math.cos(ang) * rad;
    const fz = Math.sin(ang) * rad;
    if (fx > -21 && fx < -12) continue;
    const fGroup = new THREE.Group();
    fGroup.position.set(fx, 0, fz);

    const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.04, 0.36, 6)), mats.leafMat);
    stem.position.y = 0.18;
    fGroup.add(stem);

    const petalMat = track(new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length], roughness: 0.55 }));
    const blossom = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.22, 0)), petalMat);
    blossom.scale.set(1.2, 0.55, 1.2);
    blossom.position.y = 0.36;
    fGroup.add(blossom);

    const center = new THREE.Mesh(track(new THREE.SphereGeometry(0.09, 6, 6)), mats.brassMat);
    center.position.y = 0.42;
    fGroup.add(center);

    group.add(fGroup);
  }

  // Animated Ambient Butterflies circling flower zones
  for (let b = 0; b < 6; b++) {
    const bGroup = new THREE.Group();
    const wingMat = track(
      new THREE.MeshStandardMaterial({
        color: b % 2 === 0 ? '#FDE047' : '#F472B6',
        emissive: b % 2 === 0 ? '#F59E0B' : '#EC4899',
        emissiveIntensity: 0.35,
        side: THREE.DoubleSide,
      })
    );
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(track(new THREE.CircleGeometry(0.14, 8)), wingMat);
      wing.position.x = s * 0.1;
      wing.rotation.x = Math.PI / 2;
      bGroup.add(wing);
    }
    const cx = b % 2 === 0 ? 11 : -7;
    const cz = b * 3 - 5;
    bGroup.position.set(cx, 1.5, cz);
    group.add(bGroup);
    butterflies.push({ group: bGroup, cx, cz, phase: b * 1.4, radius: 2.2 + (b % 3) * 0.8 });
  }

  // -------------------------------------------------------------------------
  // 6. Painting Studio Pergola & Sculpted A-Frame Easels (x=19, z=10)
  // -------------------------------------------------------------------------
  const galleryGroup = new THREE.Group();
  galleryGroup.position.set(19, 0, 10);

  const galleryDeck = new THREE.Mesh(track(new THREE.BoxGeometry(10.4, 0.22, 9.4)), mats.woodMat);
  galleryDeck.position.y = 0.09;
  galleryDeck.receiveShadow = true;
  galleryGroup.add(galleryDeck);

  // Pergola corner pillars & overhead beams
  for (const px of [-4.6, 4.6]) {
    for (const pz of [-4.1, 4.1]) {
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.20, 3.6, 10)), mats.darkWoodMat);
      post.position.set(px, 1.9, pz);
      post.castShadow = true;
      galleryGroup.add(post);
    }
  }
  for (let b = -3.8; b <= 3.9; b += 1.9) {
    const beam = new THREE.Mesh(track(new THREE.BoxGeometry(9.8, 0.18, 0.22)), mats.darkWoodMat);
    beam.position.set(0, 3.7, b);
    beam.castShadow = true;
    galleryGroup.add(beam);
  }
  // Glowing warm pergola fairy bulbs
  for (let l = -3.6; l <= 3.6; l += 1.8) {
    const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.12, 8, 8)), mats.lanternGlowMat);
    bulb.position.set(l, 3.5, 4.1);
    galleryGroup.add(bulb);
  }

  // Paint buckets & brush jar on deck corner
  const bucketColors = ['#EF4444', '#38BDF8', '#FACC15'];
  bucketColors.forEach((bc, idx) => {
    const bucket = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.24, 0.20, 0.38, 12)),
      track(new THREE.MeshStandardMaterial({ color: bc, roughness: 0.4 }))
    );
    bucket.position.set(-3.6 + idx * 0.65, 0.39, -2.9);
    bucket.castShadow = true;
    galleryGroup.add(bucket);
  });

  group.add(galleryGroup);
  platforms.push({ id: 'painting_deck', minX: 13.8, maxX: 24.2, minZ: 5.3, maxZ: 14.7, topY: 0.20 });

  for (let i = 0; i < 3; i++) {
    const easel = new THREE.Group();
    easel.position.set(16.4 + i * 2.6, 0.20, 12.6);
    easel.rotation.y = -0.32 + i * 0.18;

    const legL = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 2.35, 0.11)), mats.darkWoodMat);
    legL.position.set(-0.55, 1.12, 0);
    legL.rotation.z = 0.08;
    easel.add(legL);

    const legR = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 2.35, 0.11)), mats.darkWoodMat);
    legR.position.set(0.55, 1.12, 0);
    legR.rotation.z = -0.08;
    easel.add(legR);

    const tray = new THREE.Mesh(track(new THREE.BoxGeometry(1.85, 0.12, 0.28)), mats.woodMat);
    tray.position.set(0, 0.85, 0.12);
    easel.add(tray);

    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, 1.38, 0.1)), mats.woodMat);
    frame.position.set(0, 1.56, 0.08);
    frame.castShadow = true;
    easel.add(frame);

    const clasp = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.14, 0.14)), mats.brassMat);
    clasp.position.set(0, 2.26, 0.09);
    easel.add(clasp);

    const canvasMat = track(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.45 }));
    const canvasPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(1.56, 1.16)), canvasMat);
    canvasPlane.position.set(0, 1.56, 0.145);
    easel.add(canvasPlane);
    easelPlanes.push(canvasPlane);
    group.add(easel);
  }

  // -------------------------------------------------------------------------
  // 7. Grand Minigames Celestial Portal Monument (x=0, z=-24)
  // -------------------------------------------------------------------------
  const portal = createPortalMonument(mats, track);
  portal.group.position.set(0, 0, -24);
  group.add(portal.group);
  platforms.push({ id: 'portal_dais', minX: -4.2, maxX: 4.2, minZ: -28.2, maxZ: -19.8, topY: 0.62 });

  // Golden Trophy & Champions Pedestal beside Portal
  const trophyMon = new THREE.Group();
  trophyMon.position.set(6.2, 0.05, -22.5);
  trophyMon.rotation.y = -0.35;
  const tBase = new THREE.Mesh(track(new THREE.CylinderGeometry(1.15, 1.35, 0.75, 14)), mats.marbleMat);
  tBase.position.y = 0.375;
  tBase.castShadow = true;
  trophyMon.add(tBase);
  const tCupStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.32, 0.7, 12)), mats.brassMat);
  tCupStem.position.y = 1.1;
  trophyMon.add(tCupStem);
  const tCupBowl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.25, 0.75, 16)), mats.brassMat);
  tCupBowl.position.y = 1.65;
  tCupBowl.castShadow = true;
  trophyMon.add(tCupBowl);
  for (const s of [-1, 1]) {
    const handle = new THREE.Mesh(track(new THREE.TorusGeometry(0.26, 0.06, 8, 12, Math.PI)), mats.brassMat);
    handle.position.set(s * 0.52, 1.68, 0);
    handle.rotation.z = s * -Math.PI * 0.5;
    trophyMon.add(handle);
  }
  const tSign = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.1, 0.65, 0.14)),
    mats.createSignMaterial('CAMPEOES', '#F59E0B', '#FFFFFF')
  );
  tSign.position.set(0, 2.55, 0);
  trophyMon.add(tSign);
  group.add(trophyMon);

  // -------------------------------------------------------------------------
  // 8. Secret Crystal Grotto, Stepping Stones & Treasure Chest (x=22..30, z=-20..-28)
  // -------------------------------------------------------------------------
  const stones = [
    [19.5, -14.5, 0.5],
    [22.0, -17.5, 0.9],
    [24.5, -20.5, 1.25],
  ];
  for (const [sx, sz, sy] of stones) {
    const st = new THREE.Mesh(track(new THREE.CylinderGeometry(1.32, 1.55, 0.54, 14)), mats.stoneMat);
    st.position.set(sx, sy - 0.27, sz);
    st.receiveShadow = true;
    st.castShadow = true;
    group.add(st);
    platforms.push({ id: `step_${sx}`, minX: sx - 1.32, maxX: sx + 1.32, minZ: sz - 1.32, maxZ: sz + 1.32, topY: sy });
  }

  const grottoPlat = new THREE.Mesh(track(new THREE.CylinderGeometry(4.6, 3.9, 1.45, 20)), mats.stoneMat);
  grottoPlat.position.set(26, 0.8, -24);
  grottoPlat.receiveShadow = true;
  group.add(grottoPlat);
  platforms.push({ id: 'grotto', minX: 21.8, maxX: 30.2, minZ: -28.2, maxZ: -19.8, topY: 1.5 });

  for (let i = 0; i < 6; i++) {
    const cry = new THREE.Mesh(track(new THREE.ConeGeometry(0.46, 1.85 + (i % 3) * 0.75, 6)), mats.crystalMat);
    cry.position.set(23.6 + i * 0.92, 2.25, -26.8 + (i % 2) * 0.9);
    cry.rotation.z = (i - 2.5) * 0.16;
    cry.castShadow = true;
    group.add(cry);
  }

  const secretChest = createSculptedChest(mats, track);
  secretChest.position.set(26.5, 1.52, -24);
  group.add(secretChest);

  // -------------------------------------------------------------------------
  // 9. Six Brand-New Sky Minigame Realms (y >= 12)
  // -------------------------------------------------------------------------

  // === MINIGAME 1: FLOOR IS LAVA (Caldera centered at 115, 12, -70) ===
  const lavaCaldera = new THREE.Group();
  lavaCaldera.position.set(115, 12, -70);
  group.add(lavaCaldera);

  const obsidianMat = track(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85, flatShading: true }));
  const basaltMat = track(new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.9, flatShading: true }));

  // Outer volcanic crater rim ring
  const calderaRim = new THREE.Mesh(track(new THREE.TorusGeometry(20.5, 2.2, 10, 32)), obsidianMat);
  calderaRim.rotation.x = Math.PI / 2;
  calderaRim.position.y = -0.2;
  lavaCaldera.add(calderaRim);

  const calderaUnder = new THREE.Mesh(track(new THREE.ConeGeometry(22, 14, 18)), basaltMat);
  calderaUnder.rotation.x = Math.PI;
  calderaUnder.position.y = -8.5;
  lavaCaldera.add(calderaUnder);

  // Rising animated molten lava disc
  const lavaMesh = new THREE.Mesh(track(new THREE.CircleGeometry(20.2, 36)), mats.lavaShaderMat);
  lavaMesh.rotation.x = -Math.PI / 2;
  lavaMesh.position.set(115, 11.1, -70);
  group.add(lavaMesh);

  // Spawn hub rock (115, 12, -70)
  const lavaHub = new THREE.Mesh(track(new THREE.CylinderGeometry(3.6, 4.1, 1.4, 14)), obsidianMat);
  lavaHub.position.set(115, 11.3, -70);
  lavaHub.receiveShadow = true;
  group.add(lavaHub);
  platforms.push({
    id: 'lava_hub',
    minX: 111.4,
    maxX: 118.6,
    minZ: -73.6,
    maxZ: -66.4,
    topY: 12.0,
    radius: 3.6,
    centerX: 115,
    centerZ: -70,
  });

  // Static escalating rock spires up to y=16.5
  const lavaPlatforms: Array<[number, number, number, number, string]> = [
    [122, 12.6, -70, 2.5, '#64748B'],
    [108, 12.8, -70, 2.5, '#64748B'],
    [115, 13.3, -62, 2.4, '#475569'],
    [115, 13.6, -78, 2.4, '#475569'],
    [124, 14.5, -77, 2.3, '#F97316'],
    [106, 14.9, -63, 2.3, '#F97316'],
    [124, 15.6, -62, 2.2, '#FB923C'],
    [106, 16.0, -78, 2.2, '#FB923C'],
    [115, 16.5, -70, 2.3, '#FACC15'], // High sanctuary crown above max lava (16.1)
  ];
  lavaPlatforms.forEach(([lx, ly, lz, lr, col], idx) => {
    const plat = new THREE.Mesh(
      track(new THREE.CylinderGeometry(lr, lr * 0.85, 1.0, 10)),
      track(new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }))
    );
    plat.position.set(lx, ly - 0.5, lz);
    plat.castShadow = true;
    plat.receiveShadow = true;
    group.add(plat);
    platforms.push({
      id: `lava_plat_${idx}`,
      minX: lx - lr,
      maxX: lx + lr,
      minZ: lz - lr,
      maxZ: lz + lr,
      topY: ly,
      radius: lr,
      centerX: lx,
      centerZ: lz,
    });
  });

  // 6 Disappearing Lava Tiles (warn -> vanish -> restore)
  const vanishCoords: Array<[number, number, number]> = [
    [119.5, 13.2, -64.5],
    [110.5, 13.4, -64.5],
    [119.5, 13.8, -75.5],
    [110.5, 14.0, -75.5],
    [119.5, 15.4, -70.0],
    [110.5, 15.6, -70.0],
  ];
  vanishCoords.forEach(([vx, vy, vz], tileId) => {
    const vGroup = new THREE.Group();
    vGroup.position.set(vx, vy - 0.35, vz);
    const vMat = track(
      new THREE.MeshStandardMaterial({
        color: '#FBBF24',
        emissive: '#B45309',
        emissiveIntensity: 0.2,
        roughness: 0.4,
      })
    );
    const slab = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.7, 3.2)), vMat);
    slab.castShadow = true;
    slab.receiveShadow = true;
    vGroup.add(slab);
    group.add(vGroup);
    lavaTiles.push({ group: vGroup, tileId, mat: vMat });
    platforms.push({
      id: `lava_vanish_${tileId}`,
      minX: vx - 1.6,
      maxX: vx + 1.6,
      minZ: vz - 1.6,
      maxZ: vz + 1.6,
      topY: vy,
      lavaTileId: tileId,
      mesh: vGroup,
    });
  });

  // 2 Moving platforms in Floor Is Lava
  const addMovingBlock = (
    id: string,
    bx: number,
    by: number,
    bz: number,
    w: number,
    d: number,
    ampX: number,
    ampZ: number,
    speed: number,
    phase: number,
    colorHex: string
  ) => {
    const mGroup = new THREE.Group();
    mGroup.position.set(bx, by - 0.4, bz);
    const body = new THREE.Mesh(
      track(new THREE.BoxGeometry(w, 0.8, d)),
      track(new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4 }))
    );
    body.castShadow = true;
    body.receiveShadow = true;
    mGroup.add(body);
    const trim = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.16, 0.14, d + 0.16)), mats.brassMat);
    trim.position.y = 0.35;
    mGroup.add(trim);
    group.add(mGroup);

    const collider: PlatformBox = {
      id,
      minX: bx - w * 0.5,
      maxX: bx + w * 0.5,
      minZ: bz - d * 0.5,
      maxZ: bz + d * 0.5,
      topY: by,
      isMoving: true,
      mesh: mGroup,
    };
    platforms.push(collider);
    movingPlatforms.push({
      collider,
      mesh: mGroup,
      baseX: bx,
      baseZ: bz,
      ampX,
      ampZ,
      halfW: w * 0.5,
      halfD: d * 0.5,
      speed,
      phase,
    });
  };

  addMovingBlock('lava_mov_1', 115, 14.8, -65.5, 3.4, 3.4, 4.2, 0, 1.35, 0, '#FB7185');
  addMovingBlock('lava_mov_2', 115, 15.8, -74.5, 3.4, 3.4, 4.2, 0, 1.35, Math.PI, '#38BDF8');

  // === MINIGAME 2: SKY RACE (Cloud Track from x=115..196, z=0) ===
  const cloudDeckMat = track(new THREE.MeshStandardMaterial({ color: '#E0F2FE', roughness: 0.45 }));
  const trackMintMat = track(new THREE.MeshStandardMaterial({ color: '#7DD3FC', roughness: 0.4 }));

  // Start Cloud Deck
  const raceStart = new THREE.Mesh(track(new THREE.BoxGeometry(11, 1.2, 9.6)), cloudDeckMat);
  raceStart.position.set(116.5, 11.4, 0);
  raceStart.receiveShadow = true;
  group.add(raceStart);
  platforms.push({ id: 'race_start', minX: 111, maxX: 122, minZ: -4.8, maxZ: 4.8, topY: 12.0 });

  // Boost Pad 1
  const boost1 = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.16, 4.6)), mats.boostPadMat);
  boost1.position.set(124, 12.02, 0);
  group.add(boost1);
  platforms.push({ id: 'race_boost_1', minX: 121.9, maxX: 126.1, minZ: -2.4, maxZ: 2.4, topY: 12.1, isBoostPad: true });

  // Sloped Ramp 1 (126..135 climbs from y=12.0 to y=14.2)
  const ramp1Len = Math.hypot(9, 2.2);
  const ramp1Mesh = new THREE.Mesh(track(new THREE.BoxGeometry(ramp1Len, 0.7, 7.2)), trackMintMat);
  ramp1Mesh.position.set(130.5, 12.75, 0);
  ramp1Mesh.rotation.z = Math.atan2(2.2, 9);
  ramp1Mesh.receiveShadow = true;
  group.add(ramp1Mesh);
  platforms.push({
    id: 'race_ramp_1',
    minX: 126,
    maxX: 135,
    minZ: -3.6,
    maxZ: 3.6,
    topY: 14.2,
    slope: { axis: 'x', yAtMin: 12.0, yAtMax: 14.2 },
  });

  // Helper to build glowing Checkpoint Gate Arch
  const addCheckpointGate = (xPos: number, yPos: number, cpIdx: number) => {
    for (const sz of [-3.8, 3.8]) {
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.22, 3.6, 10)), mats.brassMat);
      post.position.set(xPos, yPos + 1.8, sz);
      group.add(post);
    }
    const arch = new THREE.Mesh(
      track(new THREE.TorusGeometry(3.8, 0.2, 8, 24, Math.PI)),
      track(new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#0284C7', emissiveIntensity: 0.7 }))
    );
    arch.rotation.y = Math.PI / 2;
    arch.position.set(xPos, yPos + 1.8, 0);
    group.add(arch);
    platforms.push({
      id: `race_cp_${cpIdx}`,
      minX: xPos - 1.6,
      maxX: xPos + 1.6,
      minZ: -4.2,
      maxZ: 4.2,
      topY: yPos + 0.04,
      checkpointIdx: cpIdx,
    });
  };

  // Checkpoint 1 Platform
  const cp1Deck = new THREE.Mesh(track(new THREE.BoxGeometry(8.5, 1.1, 8.6)), cloudDeckMat);
  cp1Deck.position.set(139.2, 13.65, 0);
  cp1Deck.receiveShadow = true;
  group.add(cp1Deck);
  platforms.push({ id: 'race_cp1_deck', minX: 135, maxX: 143.4, minZ: -4.3, maxZ: 4.3, topY: 14.2 });
  addCheckpointGate(139, 14.2, 1);

  // Moving Cloud Bridge 1
  addMovingBlock('race_mov_1', 146.5, 14.2, 0, 4.4, 4.4, 0, 3.0, 1.6, 0, '#34D399');

  // Sweeper Gauntlet + Checkpoint 2
  const swDeck = new THREE.Mesh(track(new THREE.BoxGeometry(14.5, 1.1, 9.2)), cloudDeckMat);
  swDeck.position.set(157.2, 13.65, 0);
  swDeck.receiveShadow = true;
  group.add(swDeck);
  platforms.push({ id: 'race_sw_deck', minX: 150, maxX: 164.5, minZ: -4.6, maxZ: 4.6, topY: 14.2 });
  addCheckpointGate(162, 14.2, 2);

  for (let i = 0; i < 2; i++) {
    const sx = 153.5 + i * 5.2;
    const pivot = new THREE.Group();
    pivot.position.set(sx, 14.75, 0);
    const pole = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.45, 0.52, 1.4, 12)),
      track(new THREE.MeshStandardMaterial({ color: '#FB7185', roughness: 0.35 }))
    );
    pivot.add(pole);
    const bar = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.24, 7.6, 6, 12)),
      track(new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.3 }))
    );
    bar.rotation.x = Math.PI / 2;
    pivot.add(bar);
    group.add(pivot);
    sweepers.push({ pivot, centerX: sx, centerZ: 0, y: 14.8, length: 4.0, speed: (i % 2 === 0 ? 1 : -1) * 2.1 });
  }

  // Boost Pad 2 + Ramp 2
  const boost2 = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.16, 4.6)), mats.boostPadMat);
  boost2.position.set(166.5, 14.22, 0);
  group.add(boost2);
  platforms.push({ id: 'race_boost_2', minX: 164.4, maxX: 168.6, minZ: -2.4, maxZ: 2.4, topY: 14.3, isBoostPad: true });

  const ramp2Len = Math.hypot(7, 1.2);
  const ramp2Mesh = new THREE.Mesh(track(new THREE.BoxGeometry(ramp2Len, 0.7, 6.4)), trackMintMat);
  ramp2Mesh.position.set(172, 14.45, 0);
  ramp2Mesh.rotation.z = Math.atan2(1.2, 7);
  group.add(ramp2Mesh);
  platforms.push({
    id: 'race_ramp_2',
    minX: 168.5,
    maxX: 175.5,
    minZ: -3.2,
    maxZ: 3.2,
    topY: 15.4,
    slope: { axis: 'x', yAtMin: 14.2, yAtMax: 15.4 },
  });

  // Checkpoint 3 Deck
  const cp3Deck = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 1.1, 8.2)), cloudDeckMat);
  cp3Deck.position.set(178.9, 14.85, 0);
  group.add(cp3Deck);
  platforms.push({ id: 'race_cp3_deck', minX: 175.5, maxX: 182.3, minZ: -4.1, maxZ: 4.1, topY: 15.4 });
  addCheckpointGate(179, 15.4, 3);

  // Moving Cloud Bridge 2
  addMovingBlock('race_mov_2', 185.5, 15.4, 0, 4.4, 4.4, 0, 2.8, 1.85, Math.PI, '#A78BFA');

  // Grand Checkered Finish Arch
  const raceFinishDeck = new THREE.Mesh(track(new THREE.BoxGeometry(8.5, 1.2, 10)), mats.checkerMat);
  raceFinishDeck.position.set(193.2, 14.8, 0);
  raceFinishDeck.receiveShadow = true;
  group.add(raceFinishDeck);
  for (const fz of [-4.4, 4.4]) {
    const fPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.28, 4.8, 12)), mats.brassMat);
    fPost.position.set(192.5, 17.8, fz);
    group.add(fPost);
  }
  const fArchBanner = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 1.2, 9.6)), mats.checkerMat);
  fArchBanner.position.set(192.5, 19.6, 0);
  group.add(fArchBanner);
  platforms.push({
    id: 'race_finish',
    minX: 189.0,
    maxX: 197.5,
    minZ: -5.0,
    maxZ: 5.0,
    topY: 15.4,
    isFinish: 'sky_race',
  });

  // === MINIGAME 3: COLOR CHAOS (16 Varied Platforms at 115, 12, 75) ===
  const chaosPalette = ['#FB7185', '#38BDF8', '#FACC15', '#34D399'];
  const chaosSizes: Array<[number, number]> = [
    [5.2, 5.2], [4.6, 5.4], [5.4, 4.6], [4.8, 4.8],
  ];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const hex = chaosPalette[(row + col) % 4]; // Balanced 4x4 Latin square
      const [tw, td] = chaosSizes[(row * 2 + col) % chaosSizes.length];
      const cx = 106 + col * 6.0;
      const cz = 66 + row * 6.0;

      const tileGroup = new THREE.Group();
      tileGroup.position.set(cx, 11.55, cz);
      const tMat = track(
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.35,
          emissive: hex,
          emissiveIntensity: 0.08,
        })
      );
      const block = new THREE.Mesh(track(new THREE.BoxGeometry(tw, 0.9, td)), tMat);
      block.castShadow = true;
      block.receiveShadow = true;
      tileGroup.add(block);

      const border = new THREE.Mesh(track(new THREE.BoxGeometry(tw + 0.14, 0.14, td + 0.14)), mats.marbleMat);
      border.position.y = -0.35;
      tileGroup.add(border);

      group.add(tileGroup);
      colorChaosTiles.push({ group: tileGroup, hex, baseY: 11.55, mat: tMat });
      platforms.push({
        id: `chaos_${row}_${col}`,
        minX: cx - tw * 0.5,
        maxX: cx + tw * 0.5,
        minZ: cz - td * 0.5,
        maxZ: cz + td * 0.5,
        topY: 12.0,
        colorChaosHex: hex,
        mesh: tileGroup,
      });
    }
  }

  // Floating 3D Color Beacon Crystal above Color Chaos arena
  const colorBeaconMat = track(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: '#38BDF8',
      emissiveIntensity: 0.85,
      roughness: 0.18,
    })
  );
  const colorBeacon = new THREE.Mesh(track(new THREE.OctahedronGeometry(1.75, 0)), colorBeaconMat);
  colorBeacon.position.set(115, 19.2, 75);
  group.add(colorBeacon);

  // === MINIGAME 4: TREASURE ISLAND (-115, 12, -70) ===
  const tIsland = new THREE.Group();
  tIsland.position.set(-115, 12, -70);
  group.add(tIsland);

  const sandBase = new THREE.Mesh(track(new THREE.CylinderGeometry(20.5, 18.8, 1.6, 36)), mats.sandMat);
  sandBase.position.y = -0.8;
  sandBase.receiveShadow = true;
  tIsland.add(sandBase);

  const tCliff = new THREE.Mesh(track(new THREE.ConeGeometry(19, 12, 16)), mats.cliffMat);
  tCliff.rotation.x = Math.PI;
  tCliff.position.y = -7.6;
  tIsland.add(tCliff);

  // Walkable circular sandy cove
  platforms.push({
    id: 'treasure_cove',
    minX: -135.5,
    maxX: -94.5,
    minZ: -90.5,
    maxZ: -49.5,
    topY: 12.0,
    radius: 20.4,
    centerX: -115,
    centerZ: -70,
  });

  // Tropical palm trees around Treasure Island
  const tPalms: Array<[number, number, number]> = [
    [-124, -60, 0.5], [-104, -58, -0.5], [-126, -80, 0.45], [-106, -82, -0.4], [-115, -54, 0.3],
  ];
  for (const [px, pz, lean] of tPalms) {
    const p = createSculptedPalmTree(mats, track, 0.95, lean, 0.2);
    p.group.position.set(px, 12.0, pz);
    group.add(p.group);
    palmCanopies.push(p.canopy);
    palmFronds.push(...p.fronds);
  }

  // Ancient Stone Ruins (centered at -115, 12, -85)
  const ruinDeck = new THREE.Mesh(track(new THREE.BoxGeometry(12, 1.0, 6)), mats.ruinStoneMat);
  ruinDeck.position.set(-115, 12.5, -85);
  ruinDeck.receiveShadow = true;
  group.add(ruinDeck);
  platforms.push({ id: 'treasure_ruins', minX: -121, maxX: -109, minZ: -88, maxZ: -82, topY: 13.0 });
  for (const rx of [-119.5, -110.5]) {
    const pillar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.48, 0.58, 3.6, 8)), mats.ruinStoneMat);
    pillar.position.set(rx, 14.8, -87);
    group.add(pillar);
  }
  const ruinLintel = new THREE.Mesh(track(new THREE.BoxGeometry(10.2, 0.65, 1.1)), mats.ruinStoneMat);
  ruinLintel.position.set(-115, 16.7, -87);
  group.add(ruinLintel);

  // Crystal Cave (-129, 12, -72)
  const caveFloor = new THREE.Mesh(track(new THREE.CylinderGeometry(5.2, 5.5, 0.8, 12)), mats.ruinStoneMat);
  caveFloor.position.set(-128.5, 12.4, -72.5);
  group.add(caveFloor);
  platforms.push({ id: 'treasure_cave', minX: -133.5, maxX: -123.5, minZ: -77.5, maxZ: -67.5, topY: 12.8 });
  const caveDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(5.0, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    mats.cliffDarkMat
  );
  caveDome.position.set(-130, 12.6, -72);
  group.add(caveDome);
  for (let i = 0; i < 4; i++) {
    const cry = new THREE.Mesh(track(new THREE.ConeGeometry(0.38, 1.6, 6)), mats.crystalMat);
    cry.position.set(-131 + i * 1.1, 13.4, -74.5 + (i % 2) * 4);
    group.add(cry);
  }

  // Boardwalk Ramp + Cliff Lookout (-109..-98.5, z=-73..-67)
  const bWalkLen = Math.hypot(6.0, 2.6);
  const bWalk = new THREE.Mesh(track(new THREE.BoxGeometry(bWalkLen, 0.45, 4.0)), mats.woodMat);
  bWalk.position.set(-106, 13.1, -70);
  bWalk.rotation.z = Math.atan2(2.6, 6.0);
  group.add(bWalk);
  platforms.push({
    id: 'treasure_boardwalk',
    minX: -109,
    maxX: -103,
    minZ: -72,
    maxZ: -68,
    topY: 14.6,
    slope: { axis: 'x', yAtMin: 12.0, yAtMax: 14.6 },
  });
  const cliffLookout = new THREE.Mesh(track(new THREE.BoxGeometry(5.2, 2.8, 6.2)), mats.cliffMat);
  cliffLookout.position.set(-101, 13.2, -70);
  group.add(cliffLookout);
  platforms.push({ id: 'treasure_lookout', minX: -103.6, maxX: -98.4, minZ: -73.1, maxZ: -66.9, topY: 14.6 });

  // === MINIGAME 5: BOMB TAG (Bumper Arena at -115, 12, 0) ===
  const bombArena = new THREE.Mesh(
    track(new THREE.CylinderGeometry(17.5, 16.5, 1.2, 36)),
    track(new THREE.MeshStandardMaterial({ color: '#FEF3C7', roughness: 0.55 }))
  );
  bombArena.position.set(-115, 11.4, 0);
  bombArena.receiveShadow = true;
  group.add(bombArena);

  const bombBorder = new THREE.Mesh(track(new THREE.TorusGeometry(17.3, 0.35, 10, 42)), mats.checkerMat);
  bombBorder.rotation.x = Math.PI / 2;
  bombBorder.position.set(-115, 12.15, 0);
  group.add(bombBorder);

  platforms.push({
    id: 'bomb_arena',
    minX: -132.5,
    maxX: -97.5,
    minZ: -17.5,
    maxZ: 17.5,
    topY: 12.0,
    radius: 17.4,
    centerX: -115,
    centerZ: 0,
  });

  // 4 Bouncy Springs + Decorative Obstacle Pillars
  const bounceSpots: Array<[number, number, string]> = [
    [-123, -8, '#FB7185'],
    [-107, -8, '#38BDF8'],
    [-123, 8, '#34D399'],
    [-107, 8, '#A78BFA'],
  ];
  for (const [bx, bz, col] of bounceSpots) {
    const pad = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.65, 1.8, 0.36, 18)),
      track(new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.25, roughness: 0.3 }))
    );
    pad.position.set(bx, 12.18, bz);
    group.add(pad);
    platforms.push({
      id: `bomb_bounce_${bx}_${bz}`,
      minX: bx - 1.6,
      maxX: bx + 1.6,
      minZ: bz - 1.6,
      maxZ: bz + 1.6,
      topY: 12.36,
      radius: 1.6,
      centerX: bx,
      centerZ: bz,
      isBouncePad: true,
    });
  }

  // Central decorative bumper arch
  for (const bz of [-4.5, 4.5]) {
    const bumper = new THREE.Mesh(track(new THREE.CylinderGeometry(1.1, 1.3, 1.8, 12)), mats.brassMat);
    bumper.position.set(-115, 12.9, bz);
    group.add(bumper);
  }

  // 3D Cartoon Bomb attached above active holder's head
  const bombMesh = new THREE.Group();
  bombMesh.visible = false;
  const bombBody = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.46, 16, 12)),
    track(new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.25, metalness: 0.35 }))
  );
  bombMesh.add(bombBody);
  const bombCollar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.18, 0.16, 10)), mats.brassMat);
  bombCollar.position.y = 0.44;
  bombMesh.add(bombCollar);
  const bombFuse = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.04, 0.28, 8)), mats.woodMat);
  bombFuse.position.set(0.06, 0.58, 0);
  bombFuse.rotation.z = -0.35;
  bombMesh.add(bombFuse);
  const bombSparkMesh = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.15, 0)),
    track(new THREE.MeshStandardMaterial({ color: '#FACC15', emissive: '#EF4444', emissiveIntensity: 1.4 }))
  );
  bombSparkMesh.position.set(0.14, 0.71, 0);
  bombMesh.add(bombSparkMesh);
  group.add(bombMesh);

  // Solo Defuse Pad Ring
  const defusePadMesh = new THREE.Group();
  defusePadMesh.visible = false;
  const dRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(1.5, 0.16, 10, 24)),
    track(new THREE.MeshStandardMaterial({ color: '#10B981', emissive: '#059669', emissiveIntensity: 0.9 }))
  );
  dRing.rotation.x = Math.PI / 2;
  dRing.position.y = 0.15;
  defusePadMesh.add(dRing);
  const dBeam = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.2, 1.2, 3.2, 16, 1, true)),
    track(new THREE.MeshStandardMaterial({ color: '#34D399', transparent: true, opacity: 0.24, side: THREE.DoubleSide }))
  );
  dBeam.position.y = 1.6;
  defusePadMesh.add(dBeam);
  group.add(defusePadMesh);

  // === MINIGAME 6: PARTY BUILDER (Workshop at -115, 12, 75) ===
  const builderDeck = new THREE.Mesh(
    track(new THREE.CylinderGeometry(18.5, 17.5, 1.2, 36)),
    mats.woodMat
  );
  builderDeck.position.set(-115, 11.4, 75);
  builderDeck.receiveShadow = true;
  group.add(builderDeck);

  const builderPedestal = new THREE.Mesh(
    track(new THREE.CylinderGeometry(4.6, 5.0, 0.24, 24)),
    mats.plazaMat
  );
  builderPedestal.position.set(-115, 12.1, 75);
  group.add(builderPedestal);

  platforms.push({
    id: 'builder_arena',
    minX: -133.5,
    maxX: -96.5,
    minZ: 56.5,
    maxZ: 93.5,
    topY: 12.0,
    radius: 18.4,
    centerX: -115,
    centerZ: 75,
  });

  // 4 Supply Crate Stations matching SUPPLY_STATIONS in server/rooms.ts
  const supplyStations: Array<[number, number, string]> = [
    [-125, 65, '#FB7185'],
    [-105, 65, '#38BDF8'],
    [-125, 85, '#FACC15'],
    [-105, 85, '#34D399'],
  ];
  for (const [sx, sz, col] of supplyStations) {
    const pad = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.8, 0.22, 2.8)),
      track(new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }))
    );
    pad.position.set(sx, 12.11, sz);
    group.add(pad);
  }

  // Dynamic Builder Blueprint Group (rebuilt only when blueprint/placed count changes)
  const builderStructureGroup = new THREE.Group();
  group.add(builderStructureGroup);
  let lastBuilderKey = '';

  // Treasure geometries & materials
  const tCoinGeo = track(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 16));
  const tCoinMat = track(new THREE.MeshStandardMaterial({ color: '#FACC15', emissive: '#CA8A04', emissiveIntensity: 0.4, metalness: 0.8, roughness: 0.2 }));
  const tGemGeo = track(new THREE.OctahedronGeometry(0.62, 0));
  const tGemMat = track(new THREE.MeshPhysicalMaterial({ color: '#38BDF8', emissive: '#0284C7', emissiveIntensity: 0.55, roughness: 0.1, clearcoat: 0.9 }));
  const supBoxGeo = track(new THREE.BoxGeometry(1.1, 1.1, 1.1));

  // -------------------------------------------------------------------------
  // Update, Gallery & Minigame Sync Helpers
  // -------------------------------------------------------------------------
  const texLoader = new THREE.TextureLoader();

  const updateGalleryTextures = (paintings: PaintingRecord[]) => {
    const shared = paintings.filter((p) => p.shared).slice(0, 3);
    easelPlanes.forEach((plane, idx) => {
      const record = shared[idx];
      if (!record) return;
      texLoader.load(record.dataUrl, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        const mat = plane.material as THREE.MeshStandardMaterial;
        mat.map = tex;
        mat.needsUpdate = true;
      });
    });
  };

  const syncTreasures = (
    treasures: Array<{ id: string; x: number; y: number; z: number; rarity: 'common' | 'rare' | 'chest' }>
  ) => {
    const activeIds = new Set(treasures.map((t) => t.id));
    for (const [tid, mesh] of treasureMeshes.entries()) {
      if (!activeIds.has(tid)) {
        group.remove(mesh);
        treasureMeshes.delete(tid);
      }
    }
    for (const t of treasures) {
      if (!treasureMeshes.has(t.id)) {
        const tg = new THREE.Group();
        tg.position.set(t.x, t.y, t.z);
        if (t.rarity === 'chest') {
          const chest = createSculptedChest(mats, track);
          chest.scale.setScalar(0.82);
          tg.add(chest);
        } else if (t.rarity === 'rare') {
          const gem = new THREE.Mesh(tGemGeo, tGemMat);
          gem.position.y = 0.45;
          tg.add(gem);
        } else {
          const coin = new THREE.Mesh(tCoinGeo, tCoinMat);
          coin.rotation.z = Math.PI / 2;
          coin.position.y = 0.4;
          tg.add(coin);
        }
        group.add(tg);
        treasureMeshes.set(t.id, tg);
      }
    }
  };

  const BLUEPRINT_SLOTS: Record<
    'tower' | 'bridge' | 'castle',
    Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; color: string }>
  > = {
    tower: [
      { x: -115, y: 12.6, z: 75, sx: 3.4, sy: 1.2, sz: 3.4, color: '#FB7185' },
      { x: -115, y: 13.8, z: 75, sx: 3.0, sy: 1.2, sz: 3.0, color: '#F97316' },
      { x: -115, y: 15.0, z: 75, sx: 2.6, sy: 1.2, sz: 2.6, color: '#FACC15' },
      { x: -115, y: 16.2, z: 75, sx: 2.2, sy: 1.2, sz: 2.2, color: '#34D399' },
      { x: -115, y: 17.4, z: 75, sx: 1.8, sy: 1.2, sz: 1.8, color: '#38BDF8' },
      { x: -115, y: 18.6, z: 75, sx: 1.4, sy: 1.3, sz: 1.4, color: '#A78BFA' },
    ],
    bridge: [
      { x: -120, y: 12.6, z: 75, sx: 2.2, sy: 1.2, sz: 2.8, color: '#38BDF8' },
      { x: -117.5, y: 13.1, z: 75, sx: 2.4, sy: 0.9, sz: 2.8, color: '#7DD3FC' },
      { x: -115, y: 13.5, z: 75, sx: 2.4, sy: 0.9, sz: 2.8, color: '#FACC15' },
      { x: -112.5, y: 13.1, z: 75, sx: 2.4, sy: 0.9, sz: 2.8, color: '#7DD3FC' },
      { x: -110, y: 12.6, z: 75, sx: 2.2, sy: 1.2, sz: 2.8, color: '#38BDF8' },
      { x: -115, y: 14.5, z: 75, sx: 1.6, sy: 1.0, sz: 2.8, color: '#F472B6' },
    ],
    castle: [
      { x: -117.2, y: 12.8, z: 73, sx: 1.9, sy: 1.6, sz: 1.9, color: '#F472B6' },
      { x: -112.8, y: 12.8, z: 73, sx: 1.9, sy: 1.6, sz: 1.9, color: '#F472B6' },
      { x: -117.2, y: 12.8, z: 77, sx: 1.9, sy: 1.6, sz: 1.9, color: '#A78BFA' },
      { x: -112.8, y: 12.8, z: 77, sx: 1.9, sy: 1.6, sz: 1.9, color: '#A78BFA' },
      { x: -115, y: 12.8, z: 75, sx: 2.6, sy: 1.6, sz: 2.6, color: '#38BDF8' },
      { x: -115, y: 14.3, z: 75, sx: 2.0, sy: 1.4, sz: 2.0, color: '#FACC15' },
    ],
  };

  const syncBuilder = (opts: {
    active: boolean;
    blueprintId: 'tower' | 'bridge' | 'castle';
    placedIndices: number[];
    supplies: Array<{ id: string; x: number; y: number; z: number; color: string }>;
  }) => {
    const activeSupplyIds = new Set(opts.active ? opts.supplies.map((s) => s.id) : []);
    for (const [sid, mesh] of supplyMeshes.entries()) {
      if (!activeSupplyIds.has(sid)) {
        group.remove(mesh);
        supplyMeshes.delete(sid);
      }
    }
    if (opts.active) {
      for (const s of opts.supplies) {
        if (!supplyMeshes.has(s.id)) {
          const sg = new THREE.Group();
          const bMat = new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.35 });
          const box = new THREE.Mesh(supBoxGeo, bMat);
          box.castShadow = true;
          sg.add(box);
          sg.position.set(s.x, s.y + 0.35, s.z);
          group.add(sg);
          supplyMeshes.set(s.id, sg);
        }
      }
    }

    const key = opts.active ? `${opts.blueprintId}:${opts.placedIndices.join(',')}` : 'inactive';
    if (key === lastBuilderKey) return;
    lastBuilderKey = key;

    while (builderStructureGroup.children.length > 0) {
      const child = builderStructureGroup.children.pop() as THREE.Mesh;
      child.geometry.dispose();
      if (child.material !== mats.hologramMat && !Array.isArray(child.material)) {
        child.material.dispose();
      }
    }

    if (!opts.active) return;
    const slots = BLUEPRINT_SLOTS[opts.blueprintId] || BLUEPRINT_SLOTS.tower;
    slots.forEach((slot, idx) => {
      const isPlaced = opts.placedIndices.includes(idx);
      const geo = new THREE.BoxGeometry(slot.sx, slot.sy, slot.sz);
      const mat = isPlaced
        ? new THREE.MeshStandardMaterial({ color: slot.color, roughness: 0.35 })
        : mats.hologramMat;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(slot.x, slot.y, slot.z);
      mesh.castShadow = isPlaced;
      builderStructureGroup.add(mesh);
    });
  };

  const update = (
    elapsed: number,
    dt: number,
    opts?: {
      lavaLevel?: number;
      vanishedTileIds?: number[];
      warningTileIds?: number[];
      targetColor?: string | null;
      colorPhase?: 'announce' | 'drop' | 'safe';
      defusePad?: { x: number; y: number; z: number } | null;
    }
  ) => {
    mats.waterTex.offset.y = -elapsed * 0.45;
    mats.waterfallTex.offset.y = -elapsed * 1.2;
    mats.boostPadTex.offset.x = -elapsed * 1.8;
    mats.lavaShaderMat.uniforms.uTime.value = elapsed;

    fountainJet.scale.y = 0.92 + Math.sin(elapsed * 5.2) * 0.14;
    portal.outerRing.rotation.z = elapsed * 1.05;
    portal.innerRing.rotation.z = -elapsed * 1.45;
    portal.vortexMat.uniforms.uTime.value = elapsed;

    secretChest.position.y = 1.52 + Math.sin(elapsed * 2.2) * 0.06;

    for (const c of cloudGroups) {
      c.group.position.y = c.baseY + Math.sin(elapsed * 0.45 + c.phase) * 0.45;
    }

    palmCanopies.forEach((canopy, i) => {
      canopy.rotation.z = Math.sin(elapsed * 1.3 + i) * 0.045;
      canopy.rotation.x = Math.cos(elapsed * 1.05 + i * 0.7) * 0.035;
    });
    palmFronds.forEach((frond, i) => {
      frond.rotation.x = Math.sin(elapsed * 2.3 + i * 0.65) * 0.07;
    });

    for (const b of butterflies) {
      const t = elapsed * 1.4 + b.phase;
      b.group.position.x = b.cx + Math.cos(t) * b.radius;
      b.group.position.z = b.cz + Math.sin(t * 0.85) * b.radius;
      b.group.position.y = 1.4 + Math.sin(t * 2.5) * 0.35;
      b.group.rotation.y = -t;
      const flap = Math.sin(elapsed * 16 + b.phase) * 0.55;
      if (b.group.children[0]) b.group.children[0].rotation.z = flap;
      if (b.group.children[1]) b.group.children[1].rotation.z = -flap;
    }

    fishActors.forEach((fish) => {
      const t = elapsed * fish.speed + fish.phase;
      fish.group.position.z = 8 + Math.sin(t * 0.4) * 14;
      fish.group.position.x = fish.laneX + Math.cos(t * 0.9) * 0.85;
      fish.group.rotation.y = Math.cos(t * 0.4) > 0 ? 0 : Math.PI;
      fish.group.rotation.z = Math.sin(elapsed * 7 + fish.phase) * 0.08;
    });

    sweepers.forEach((sw) => {
      sw.pivot.rotation.y += sw.speed * dt;
    });

    movingPlatforms.forEach((mp) => {
      const nx = mp.baseX + Math.sin(elapsed * mp.speed + mp.phase) * mp.ampX;
      const nz = mp.baseZ + Math.sin(elapsed * mp.speed + mp.phase) * mp.ampZ;
      mp.mesh.position.x = nx;
      mp.mesh.position.z = nz;
      mp.collider.minX = nx - mp.halfW;
      mp.collider.maxX = nx + mp.halfW;
      mp.collider.minZ = nz - mp.halfD;
      mp.collider.maxZ = nz + mp.halfD;
    });

    // Floor Is Lava updates
    const targetLavaY = opts?.lavaLevel ?? 11.1;
    lavaMesh.position.y = THREE.MathUtils.lerp(lavaMesh.position.y, targetLavaY, Math.min(1, dt * 4));
    const vanished = opts?.vanishedTileIds || [];
    const warning = opts?.warningTileIds || [];
    for (const lt of lavaTiles) {
      const isGone = vanished.includes(lt.tileId);
      const isWarn = warning.includes(lt.tileId);
      lt.group.visible = !isGone;
      if (isWarn) {
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 18);
        lt.mat.emissive.set('#EF4444');
        lt.mat.emissiveIntensity = 0.4 + pulse * 0.9;
      } else {
        lt.mat.emissive.set('#B45309');
        lt.mat.emissiveIntensity = 0.15;
      }
    }

    // Color Chaos tiles & Beacon updates
    colorBeacon.rotation.y += dt * 1.4;
    const tCol = opts?.targetColor;
    const cPhase = opts?.colorPhase || 'safe';
    if (tCol) {
      colorBeaconMat.color.set(tCol);
      colorBeaconMat.emissive.set(tCol);
    } else {
      colorBeaconMat.color.set('#FFFFFF');
      colorBeaconMat.emissive.set('#38BDF8');
    }

    for (const tile of colorChaosTiles) {
      const matches = !tCol || tile.hex === tCol;
      const shouldDrop = cPhase === 'drop' && !matches;
      const targetY = shouldDrop ? tile.baseY - 6.5 : tile.baseY;
      tile.group.position.y = THREE.MathUtils.lerp(tile.group.position.y, targetY, Math.min(1, dt * 9));
      tile.group.visible = tile.group.position.y > tile.baseY - 5.2;
      if (cPhase === 'announce' && !matches) {
        tile.mat.emissiveIntensity = 0.04;
      } else {
        tile.mat.emissiveIntensity = matches && tCol ? 0.35 : 0.08;
      }
    }

    // Rotate active Treasures & Supply blocks
    for (const tg of treasureMeshes.values()) {
      tg.rotation.y += dt * 2.2;
    }
    for (const sg of supplyMeshes.values()) {
      sg.rotation.y += dt * 1.8;
    }

    // Bomb Tag defuse pad & spark pulse
    if (opts?.defusePad) {
      defusePadMesh.visible = true;
      defusePadMesh.position.set(opts.defusePad.x, 12.0, opts.defusePad.z);
      defusePadMesh.rotation.y += dt * 2.5;
    } else {
      defusePadMesh.visible = false;
    }
    if (bombMesh.visible) {
      bombSparkMesh.scale.setScalar(0.85 + Math.sin(elapsed * 22) * 0.35);
    }
  };

  return {
    group,
    mats,
    platforms,
    movingPlatforms,
    sweepers,
    lavaMesh,
    lavaTiles,
    colorChaosTiles,
    colorBeaconMat,
    treasureMeshes,
    supplyMeshes,
    bombMesh,
    bombSparkMesh,
    defusePadMesh,
    easelPlanes,
    palmCanopies,
    palmFronds,
    cloudGroups,
    waterfallMesh,
    riverMesh,
    fountainJet,
    portalOuterRing: portal.outerRing,
    portalInnerRing: portal.innerRing,
    secretChest,
    fishActors,
    butterflies,
    update,
    updateGalleryTextures,
    syncTreasures,
    syncBuilder,
    dispose: () => {
      mats.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
