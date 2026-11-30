import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ISLAND_ZONES, MINIGAMES } from '../shared/catalog.ts';
import type {
  AnimationState,
  AvatarConfig,
  GameSettings,
  IslandZone,
  MinigameStatePayload,
  PaintingRecord,
  RemotePlayerState,
} from '../shared/types.ts';
import { updateCharacterAnimation } from './characterAnimator.ts';
import { buildStylizedCharacter, type CharacterRig } from './characterBuilder.ts';
import { buildIslandWorld, type IslandWorld } from './islandBuilder.ts';
import { ParticleSystem } from './particles.ts';
import { soundEngine } from './sound.ts';
import { createSkyDomeMesh } from './worldMaterials.ts';

export interface ProjectedLabel {
  id: string;
  name: string;
  level: number;
  isHost: boolean;
  x: number;
  y: number;
  chatText?: string;
}

export type ContextPrompt =
  | { type: 'fish'; label: string }
  | { type: 'paint'; label: string }
  | { type: 'portal'; label: string }
  | { type: 'grotto'; label: string }
  | null;

export interface EngineCallbacks {
  onMoveSync: (state: {
    x: number;
    y: number;
    z: number;
    rotY: number;
    anim: AnimationState;
    zone: IslandZone;
  }) => void;
  onPromptChange: (prompt: ContextPrompt) => void;
  onZoneChange: (zone: IslandZone) => void;
  onLabelsUpdate: (labels: ProjectedLabel[]) => void;
  onMinigameAction: (
    action:
      | 'finish_race'
      | 'checkpoint'
      | 'eliminated'
      | 'collect_treasure'
      | 'pass_bomb'
      | 'defuse_bomb'
      | 'pickup_block'
      | 'place_block',
    targetId?: string,
    checkpointIndex?: number
  ) => void;
  onSecretDiscovered: (secretId: string) => void;
}

interface RemoteActor {
  state: RemotePlayerState;
  rig: CharacterRig;
  targetPos: THREE.Vector3;
  targetRotY: number;
}

const _vec3 = new THREE.Vector3();
const _camOffset = new THREE.Vector3();
const _camTarget = new THREE.Vector3();

export class PartyWorldEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private skyDome: THREE.Mesh;
  private particles: ParticleSystem;
  private world: IslandWorld;
  private callbacks: EngineCallbacks;

  private localRig: CharacterRig;
  private localPos = new THREE.Vector3(0, 0.2, 5);
  private localVel = new THREE.Vector3(0, 0, 0);
  private localRotY = Math.PI;
  private onGround = true;
  private landingSquash = 1;
  private turnLean = 0;
  private footstepTimer = 0;
  private currentZone: IslandZone = 'plaza';
  private emoteOverride: { anim: AnimationState; until: number } | null = null;
  private activeToolAnim: AnimationState | null = null;

  private remoteActors = new Map<string, RemoteActor>();
  private minigameState: MinigameStatePayload | null = null;
  private localPlayerId = 'local';
  private localName = 'Explorador';
  private localLevel = 1;

  // Camera orbit state
  private camYaw = 0;
  private camPitch = 0.42;
  private camDist = 9.5;
  private isDraggingCam = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Input state
  private keys: Record<string, boolean> = {};
  private joystickVec = new THREE.Vector2(0, 0);
  private settings: GameSettings = {
    sfxEnabled: true,
    graphicsQuality: 'high',
    cameraSensitivity: 1,
    showMobileControls: false,
  };

  private isMenuOrbitMode = true;
  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private lastSyncSent = 0;
  private lastPromptKey = '';
  private secretTriggered = false;
  private finishedSent = false;
  private eliminatedSent = false;
  private highestCheckpoint = 0;
  private lastActionAt = 0;
  private lastBoostAt = 0;
  private lastBounceAt = 0;
  private carriedBlockMesh: THREE.Mesh;

  constructor(
    container: HTMLElement,
    initialAvatar: AvatarConfig,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color('#BFE8FF');
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2('#C6ECFF', 0.0034);

    // Custom atmospheric sky dome with sunlit horizon and warm sun halo
    this.skyDome = createSkyDomeMesh();
    this.scene.add(this.skyDome);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(54, w / h, 0.1, 450);

    // Warm/cool outdoor daylight rig + budgeted landmark accent lights
    const hemi = new THREE.HemisphereLight('#E0F2FE', '#6EE7B7', 0.92);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF5E4', 1.55);
    sun.position.set(30, 48, 24);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(this.isSoftwareGl ? 512 : 2048, this.isSoftwareGl ? 512 : 2048);
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 145;
    sun.shadow.camera.left = -46;
    sun.shadow.camera.right = 46;
    sun.shadow.camera.top = 46;
    sun.shadow.camera.bottom = -46;
    sun.shadow.bias = -0.00045;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);
    this.sunLight = sun;

    const rimLight = new THREE.DirectionalLight('#BAE6FD', 0.56);
    rimLight.position.set(-28, 20, -32);
    this.scene.add(rimLight);

    // 3 non-shadow-casting accent point lights for landmarks
    const fountainGlow = new THREE.PointLight('#7DD3FC', 1.6, 12, 2);
    fountainGlow.position.set(0, 3.6, -1);
    this.scene.add(fountainGlow);

    const portalGlow = new THREE.PointLight('#38BDF8', 2.2, 14, 2);
    portalGlow.position.set(0, 3.5, -24);
    this.scene.add(portalGlow);

    const grottoGlow = new THREE.PointLight('#C084FC', 2.5, 13, 2);
    grottoGlow.position.set(26.5, 3.0, -24);
    this.scene.add(grottoGlow);

    // Build Island & Minigame Arenas
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.world = buildIslandWorld(maxAniso);
    this.scene.add(this.world.group);

    // Pooled GPU Particle System (fountain spray, waterfall mist, fireflies, dust & bursts)
    this.particles = new ParticleSystem();
    this.scene.add(this.particles.points);

    // Local Player Character
    this.localRig = buildStylizedCharacter(initialAvatar);
    this.localRig.root.position.copy(this.localPos);
    this.scene.add(this.localRig.root);

    // Carried Party Builder block indicator above player head
    this.carriedBlockMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.85, 0.85),
      new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.35 })
    );
    this.carriedBlockMesh.visible = false;
    this.carriedBlockMesh.castShadow = true;
    this.scene.add(this.carriedBlockMesh);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: true });
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
      return;
    }
    this.keys[e.code] = true;
    if (e.code === 'Space' && this.onGround && !this.isMenuOrbitMode) {
      this.triggerJump();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.isDraggingCam = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isDraggingCam) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    const sens = 0.0055 * this.settings.cameraSensitivity;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, 0.12, 1.15);
  };

  private handlePointerUp = () => {
    this.isDraggingCam = false;
  };

  private handleWheel = (e: WheelEvent) => {
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.006, 4.5, 19);
  };

  // -------------------------------------------------------------------------
  // Public Control API
  // -------------------------------------------------------------------------

  setMenuOrbitMode(enabled: boolean): void {
    this.isMenuOrbitMode = enabled;
  }

  setLocalIdentity(id: string, name: string, level: number): void {
    this.localPlayerId = id;
    this.localName = name;
    this.localLevel = level;
  }

  updateLocalAvatar(avatar: AvatarConfig): void {
    const pos = this.localRig.root.position.clone();
    const rot = this.localRig.root.rotation.y;
    this.scene.remove(this.localRig.root);
    this.localRig.dispose();

    this.localRig = buildStylizedCharacter(avatar);
    this.localRig.root.position.copy(pos);
    this.localRig.root.rotation.y = rot;
    this.scene.add(this.localRig.root);
  }

  updateSettings(settings: GameSettings): void {
    this.settings = settings;
    soundEngine.enabled = settings.sfxEnabled;
    if (!this.isSoftwareGl) {
      this.renderer.setPixelRatio(
        settings.graphicsQuality === 'high' ? Math.min(window.devicePixelRatio, 2) : 1
      );
      const shadows = settings.graphicsQuality === 'high';
      this.renderer.shadowMap.enabled = shadows;
      this.sunLight.castShadow = shadows;
    }
  }

  setJoystick(x: number, y: number): void {
    this.joystickVec.set(x, y);
  }

  triggerJump(): void {
    if (this.onGround && !this.isMenuOrbitMode) {
      this.localVel.y = 9.4;
      this.onGround = false;
      this.landingSquash = 1.14;
      this.activeToolAnim = null;
      this.emoteOverride = null;
      this.particles.emitDust(this.localPos.x, this.localPos.y, this.localPos.z);
      soundEngine.playJump();
    }
  }

  playEmote(anim: AnimationState, durationMs = 2600): void {
    this.emoteOverride = { anim, until: performance.now() + durationMs };
  }

  setToolAnimation(anim: AnimationState | null): void {
    this.activeToolAnim = anim;
  }

  teleportToZone(zone: IslandZone): void {
    const target = ISLAND_ZONES.find((z) => z.id === zone);
    if (!target) return;
    this.localPos.set(target.pos.x, target.pos.y + 0.5, target.pos.z);
    this.localVel.set(0, 0, 0);
    this.activeToolAnim = null;
    this.emoteOverride = null;
  }

  teleportToPosition(x: number, y: number, z: number): void {
    this.localPos.set(x, y + 0.4, z);
    this.localVel.set(0, 0, 0);
    this.activeToolAnim = null;
  }

  updateGallery(paintings: PaintingRecord[]): void {
    this.world.updateGalleryTextures(paintings);
  }

  setMinigameState(mg: MinigameStatePayload): void {
    const prev = this.minigameState;
    const prevPhase = prev?.phase;
    const prevMgId = prev?.minigameId;
    this.minigameState = mg;

    this.world.syncTreasures(
      mg.phase === 'playing' && mg.minigameId === 'treasure_island' ? mg.activeTreasures : []
    );
    this.world.syncBuilder({
      active: mg.phase === 'playing' && mg.minigameId === 'party_builder',
      blueprintId: mg.builderBlueprintId,
      placedIndices: mg.builderPlacedIndices,
      supplies: mg.builderSupplies,
    });

    if (mg.phase === 'playing') {
      if (mg.minigameId === 'color_chaos' && mg.colorPhase === 'announce' && mg.colorRoundSec <= 2 && mg.colorRoundSec > 0) {
        if (prev?.colorRoundSec !== mg.colorRoundSec) soundEngine.playWarningBeep();
      }
      if (mg.minigameId === 'bomb_tag') {
        if (prev?.bombHolderId && mg.bombHolderId && prev.bombHolderId !== mg.bombHolderId) {
          soundEngine.playBombPass();
        }
        if (mg.bombFuseSec <= 3 && mg.bombFuseSec > 0 && prev?.bombFuseSec !== mg.bombFuseSec) {
          soundEngine.playWarningBeep();
        }
        if (prev && mg.eliminatedIds.length > prev.eliminatedIds.length) {
          soundEngine.playCartoonPoof();
          const newOutId = mg.eliminatedIds[mg.eliminatedIds.length - 1];
          const pos =
            newOutId === this.localPlayerId
              ? this.localPos
              : this.remoteActors.get(newOutId)?.rig.root.position;
          if (pos) {
            this.particles.emitBurst(pos.x, pos.y + 1.2, pos.z, '#FACC15', 18, 4.5);
            this.particles.emitBurst(pos.x, pos.y + 1.2, pos.z, '#FB7185', 16, 4.5);
          }
          if (newOutId === this.localPlayerId && !this.eliminatedSent) {
            this.eliminatedSent = true;
            this.teleportToZone('plaza');
          }
        }
      }
      if (mg.minigameId === 'party_builder' && prev) {
        if (mg.roundNumber > prev.roundNumber) {
          soundEngine.playVictory();
          this.particles.emitBurst(-115, 14.5, 75, '#34D399', 24, 5.2);
          this.particles.emitBurst(-115, 14.5, 75, '#FACC15', 20, 4.8);
        }
      }
    }

    if (mg.phase === 'countdown' && prevPhase !== 'countdown' && mg.minigameId) {
      const def = MINIGAMES.find((m) => m.id === mg.minigameId);
      if (def) {
        this.finishedSent = false;
        this.eliminatedSent = false;
        this.highestCheckpoint = 0;
        this.teleportToPosition(
          def.spawnPos.x + (Math.random() - 0.5) * 2.4,
          def.spawnPos.y,
          def.spawnPos.z + (Math.random() - 0.5) * 2.4
        );
      }
    }

    if (mg.phase === 'lobby' && prevPhase === 'results' && prevMgId) {
      this.teleportToZone('plaza');
    }
  }

  // Remote players sync
  syncRoomPlayers(players: RemotePlayerState[]): void {
    const incomingIds = new Set<string>();
    for (const p of players) {
      if (p.id === this.localPlayerId) continue;
      incomingIds.add(p.id);
      this.upsertRemotePlayer(p);
    }
    for (const [id, actor] of this.remoteActors.entries()) {
      if (!incomingIds.has(id)) {
        this.scene.remove(actor.rig.root);
        actor.rig.dispose();
        this.remoteActors.delete(id);
      }
    }
  }

  upsertRemotePlayer(p: RemotePlayerState): void {
    if (p.id === this.localPlayerId) return;
    const existing = this.remoteActors.get(p.id);
    if (!existing) {
      const rig = buildStylizedCharacter(p.avatar);
      rig.root.position.set(p.x, p.y, p.z);
      rig.root.rotation.y = p.rotY;
      this.scene.add(rig.root);
      this.remoteActors.set(p.id, {
        state: p,
        rig,
        targetPos: new THREE.Vector3(p.x, p.y, p.z),
        targetRotY: p.rotY,
      });
    } else {
      const avatarChanged = JSON.stringify(existing.state.avatar) !== JSON.stringify(p.avatar);
      existing.state = { ...existing.state, ...p };
      existing.targetPos.set(p.x, p.y, p.z);
      existing.targetRotY = p.rotY;
      if (avatarChanged) {
        this.scene.remove(existing.rig.root);
        existing.rig.dispose();
        existing.rig = buildStylizedCharacter(p.avatar);
        existing.rig.root.position.copy(existing.targetPos);
        this.scene.add(existing.rig.root);
      }
    }
  }

  removeRemotePlayer(playerId: string): void {
    const actor = this.remoteActors.get(playerId);
    if (actor) {
      this.scene.remove(actor.rig.root);
      actor.rig.dispose();
      this.remoteActors.delete(playerId);
    }
  }

  applyRemoteMove(data: {
    id: string;
    x: number;
    y: number;
    z: number;
    rotY: number;
    anim: AnimationState;
    zone: IslandZone;
  }): void {
    if (data.id === this.localPlayerId) return;
    const actor = this.remoteActors.get(data.id);
    if (!actor) return;
    actor.targetPos.set(data.x, data.y, data.z);
    actor.targetRotY = data.rotY;
    actor.state.anim = data.anim;
    actor.state.zone = data.zone;
  }

  showChatBubble(playerId: string, text: string): void {
    const actor = this.remoteActors.get(playerId);
    if (actor) {
      actor.state.chatText = text;
      actor.state.chatUntil = Date.now() + 5500;
    }
  }

  // -------------------------------------------------------------------------
  // Physics, Collision & Main Loop
  // -------------------------------------------------------------------------

  private sampleGroundHeight(
    x: number,
    z: number,
    currentY: number
  ): {
    y: number;
    finish?: string;
    isBoostPad?: boolean;
    isBouncePad?: boolean;
    checkpointIdx?: number;
  } {
    let highest = -999;
    let finish: string | undefined;
    let isBoostPad = false;
    let isBouncePad = false;
    let checkpointIdx: number | undefined;

    // Main circular floating island surface (excluding river trench unless on bridge)
    const distSq = x * x + z * z;
    if (distSq <= 34.4 * 34.4 && currentY >= -2.5) {
      const inRiverChannel = x > -20.0 && x < -13.0 && z > -16 && z < 34;
      highest = inRiverChannel ? -0.45 : 0;
    }

    const mg = this.minigameState;
    const vanished = mg?.vanishedTileIds || [];
    const chaosDropping = mg?.minigameId === 'color_chaos' && mg.colorPhase === 'drop' && Boolean(mg.targetColor);

    for (const p of this.world.platforms) {
      if (p.lavaTileId !== undefined && vanished.includes(p.lavaTileId)) {
        continue;
      }
      if (chaosDropping && p.colorChaosHex && p.colorChaosHex !== mg?.targetColor) {
        continue;
      }

      let inside = false;
      if (p.radius !== undefined && p.centerX !== undefined && p.centerZ !== undefined) {
        inside = Math.hypot(x - p.centerX, z - p.centerZ) <= p.radius;
      } else {
        inside = x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ;
      }

      if (!inside) continue;

      let surfaceY = p.topY;
      if (p.slope) {
        const t =
          p.slope.axis === 'x'
            ? THREE.MathUtils.clamp((x - p.minX) / Math.max(0.001, p.maxX - p.minX), 0, 1)
            : THREE.MathUtils.clamp((z - p.minZ) / Math.max(0.001, p.maxZ - p.minZ), 0, 1);
        surfaceY = p.slope.yAtMin + (p.slope.yAtMax - p.slope.yAtMin) * t;
      }

      if (currentY >= surfaceY - 1.45 && surfaceY > highest) {
        highest = surfaceY;
        finish = p.isFinish;
        isBoostPad = Boolean(p.isBoostPad);
        isBouncePad = Boolean(p.isBouncePad);
        checkpointIdx = p.checkpointIdx;
      }
    }

    return { y: highest, finish, isBoostPad, isBouncePad, checkpointIdx };
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.elapsedTime;

      this.stepSimulation(dt, elapsed);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 60);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepSimulation(dt: number, elapsed: number): void {
    const mg = this.minigameState;
    this.world.update(elapsed, dt, {
      lavaLevel: mg?.minigameId === 'floor_lava' ? mg.lavaLevel : 11.1,
      vanishedTileIds: mg?.vanishedTileIds,
      warningTileIds: mg?.warningTileIds,
      targetColor: mg?.minigameId === 'color_chaos' ? mg.targetColor : null,
      colorPhase: mg?.colorPhase,
      defusePad: mg?.minigameId === 'bomb_tag' && mg.phase === 'playing' ? mg.bombDefusePad : null,
    });
    this.particles.update(dt, elapsed, this.isMenuOrbitMode);

    let localAnim: AnimationState = 'idle';

    if (this.isMenuOrbitMode) {
      // Gentle scenic camera showcasing the character and sunny plaza behind them
      const angle = Math.sin(elapsed * 0.35) * 0.55;
      this.camera.position.set(
        this.localPos.x + Math.sin(angle) * 4.8,
        this.localPos.y + 2.2,
        this.localPos.z + Math.cos(angle) * 4.8
      );
      this.camera.lookAt(this.localPos.x, this.localPos.y + 1.1, this.localPos.z);
      this.localRig.root.position.copy(this.localPos);
      this.localRig.root.rotation.set(0, 0, 0);
      this.localRig.root.scale.set(1, 1, 1);
      updateCharacterAnimation(this.localRig, 'wave', elapsed, dt);
    } else {
      // Input movement vector relative to camera yaw
      let moveX = (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) - (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);
      let moveZ = (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0) - (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0);

      if (Math.abs(this.joystickVec.x) > 0.08 || Math.abs(this.joystickVec.y) > 0.08) {
        moveX = this.joystickVec.x;
        moveZ = this.joystickVec.y;
      }

      const len = Math.hypot(moveX, moveZ);
      const isFrozenCountdown = mg?.phase === 'countdown';
      const isSprinting = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
      const maxSpeed = isSprinting ? 10.5 : 6.8;

      let targetLean = 0;
      if (len > 0.01 && !isFrozenCountdown) {
        moveX /= len;
        moveZ /= len;
        const sin = Math.sin(this.camYaw);
        const cos = Math.cos(this.camYaw);
        const worldDirX = moveX * cos + moveZ * sin;
        const worldDirZ = -moveX * sin + moveZ * cos;

        this.localVel.x = THREE.MathUtils.damp(this.localVel.x, worldDirX * maxSpeed, 14, dt);
        this.localVel.z = THREE.MathUtils.damp(this.localVel.z, worldDirZ * maxSpeed, 14, dt);

        const targetAngle = Math.atan2(worldDirX, worldDirZ);
        let diff = targetAngle - this.localRotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.localRotY += diff * Math.min(1, dt * 12);
        targetLean = THREE.MathUtils.clamp(-diff * 0.22, -0.14, 0.14);

        this.activeToolAnim = null;
        this.emoteOverride = null;
      } else {
        this.localVel.x = THREE.MathUtils.damp(this.localVel.x, 0, 14, dt);
        this.localVel.z = THREE.MathUtils.damp(this.localVel.z, 0, 14, dt);
      }
      this.turnLean = THREE.MathUtils.damp(this.turnLean, targetLean, 10, dt);

      // Gravity
      this.localVel.y -= 23 * dt;
      this.localPos.x += this.localVel.x * dt;
      this.localPos.z += this.localVel.z * dt;
      this.localPos.y += this.localVel.y * dt;

      // Sweeper obstacle collision in Sky Race
      if (mg?.minigameId === 'sky_race') {
        for (const sw of this.world.sweepers) {
          const dx = this.localPos.x - sw.centerX;
          const dz = this.localPos.z - sw.centerZ;
          const d = Math.hypot(dx, dz);
          if (d < sw.length && Math.abs(this.localPos.y - sw.y) < 1.1) {
            const angle = sw.pivot.rotation.y;
            const barDirX = Math.sin(angle);
            const barDirZ = Math.cos(angle);
            const perpDist = Math.abs(dx * barDirZ - dz * barDirX);
            if (perpDist < 0.65) {
              this.localVel.x = -6.5;
              this.localVel.y = 5.5;
              this.onGround = false;
              this.particles.emitBurst(this.localPos.x, this.localPos.y + 0.8, this.localPos.z, '#FB7185', 10, 3.0);
            }
          }
        }
      }

      const wasOnGround = this.onGround;
      const impactVelY = this.localVel.y;
      const ground = this.sampleGroundHeight(this.localPos.x, this.localPos.z, this.localPos.y);
      const nowMs = performance.now();

      if (ground.y > -900 && this.localPos.y <= ground.y && this.localVel.y <= 0) {
        this.localPos.y = ground.y;
        this.localVel.y = 0;
        this.onGround = true;

        if (!wasOnGround && impactVelY < -3.5) {
          this.landingSquash = THREE.MathUtils.clamp(1 + impactVelY * 0.022, 0.76, 0.94);
          this.particles.emitBurst(this.localPos.x, this.localPos.y + 0.05, this.localPos.z, '#F8FAFC', 8, 2.2);
          soundEngine.playTone(135, 0.06, 'sine', 0.06);
        }

        // Boost Pad impulse
        if (ground.isBoostPad && nowMs - this.lastBoostAt > 480) {
          this.lastBoostAt = nowMs;
          this.localVel.x = 17.5;
          this.localVel.y = 3.2;
          this.onGround = false;
          this.particles.emitBurst(this.localPos.x, this.localPos.y + 0.6, this.localPos.z, '#38BDF8', 14, 3.8);
          soundEngine.playBoost();
        }

        // Bounce Pad launch in Bomb Tag
        if (ground.isBouncePad && nowMs - this.lastBounceAt > 420) {
          this.lastBounceAt = nowMs;
          this.localVel.y = 14.5;
          this.onGround = false;
          this.landingSquash = 1.2;
          this.particles.emitBurst(this.localPos.x, this.localPos.y + 0.3, this.localPos.z, '#F472B6', 14, 3.8);
          soundEngine.playBoost();
        }

        // Sky Race checkpoints
        if (
          mg?.phase === 'playing' &&
          mg.minigameId === 'sky_race' &&
          ground.checkpointIdx &&
          ground.checkpointIdx > this.highestCheckpoint
        ) {
          this.highestCheckpoint = ground.checkpointIdx;
          soundEngine.playCheckpoint();
          this.particles.emitBurst(this.localPos.x, this.localPos.y + 1.4, this.localPos.z, '#38BDF8', 14, 3.6);
          this.callbacks.onMinigameAction('checkpoint', undefined, ground.checkpointIdx);
        }

        // Sky Race finish
        if (ground.finish === 'sky_race' && mg?.phase === 'playing' && !this.finishedSent) {
          this.finishedSent = true;
          this.particles.emitBurst(this.localPos.x, this.localPos.y + 1.4, this.localPos.z, '#FACC15', 20, 4.8);
          this.particles.emitBurst(this.localPos.x, this.localPos.y + 1.4, this.localPos.z, '#F472B6', 16, 4.4);
          soundEngine.playVictory();
          this.callbacks.onMinigameAction('finish_race');
        }
      } else if (this.localPos.y > ground.y + 0.08) {
        this.onGround = false;
      }

      // 1. Floor Is Lava rising magma check
      if (
        mg?.phase === 'playing' &&
        mg.minigameId === 'floor_lava' &&
        !this.eliminatedSent &&
        this.localPos.y < mg.lavaLevel - 0.1
      ) {
        this.eliminatedSent = true;
        soundEngine.playCartoonPoof();
        this.particles.emitBurst(this.localPos.x, mg.lavaLevel + 0.5, this.localPos.z, '#F97316', 18, 4.2);
        this.callbacks.onMinigameAction('eliminated');
        this.teleportToZone('plaza');
      }

      // 2. Treasure Island pickup check
      if (mg?.phase === 'playing' && mg.minigameId === 'treasure_island' && nowMs - this.lastActionAt > 140) {
        for (const t of mg.activeTreasures) {
          const d = Math.hypot(this.localPos.x - t.x, this.localPos.z - t.z);
          if (d < 1.65 && Math.abs(this.localPos.y + 0.7 - t.y) < 2.0) {
            this.lastActionAt = nowMs;
            const burstCol = t.rarity === 'chest' ? '#A78BFA' : t.rarity === 'rare' ? '#38BDF8' : '#FACC15';
            this.particles.emitBurst(t.x, t.y + 0.6, t.z, burstCol, 16, 4.0);
            if (t.rarity === 'chest') soundEngine.playTreasureChest();
            else soundEngine.playCoin();
            this.callbacks.onMinigameAction('collect_treasure', t.id);
            break;
          }
        }
      }

      // 3. Bomb Tag pass & solo defuse check + 3D Bomb positioning
      if ((mg?.phase === 'playing' || mg?.phase === 'countdown') && mg.minigameId === 'bomb_tag' && mg.bombHolderId) {
        const holderPos =
          mg.bombHolderId === this.localPlayerId
            ? this.localPos
            : this.remoteActors.get(mg.bombHolderId)?.rig.root.position;
        if (holderPos) {
          this.world.bombMesh.visible = true;
          this.world.bombMesh.position.set(
            holderPos.x,
            holderPos.y + 2.55 + Math.sin(elapsed * 8) * 0.08,
            holderPos.z
          );
          this.world.bombMesh.rotation.y += dt * 3;
        } else {
          this.world.bombMesh.visible = false;
        }

        if (mg.phase === 'playing' && mg.bombHolderId === this.localPlayerId && nowMs - this.lastActionAt > 450) {
          if (mg.bombDefusePad) {
            const dPad = Math.hypot(this.localPos.x - mg.bombDefusePad.x, this.localPos.z - mg.bombDefusePad.z);
            if (dPad < 2.2) {
              this.lastActionAt = nowMs;
              soundEngine.playBombPass();
              this.particles.emitBurst(mg.bombDefusePad.x, 12.8, mg.bombDefusePad.z, '#10B981', 16, 4.0);
              this.callbacks.onMinigameAction('defuse_bomb');
            }
          }
          for (const [aid, actor] of this.remoteActors.entries()) {
            if (mg.eliminatedIds.includes(aid)) continue;
            const dist = Math.hypot(this.localPos.x - actor.rig.root.position.x, this.localPos.z - actor.rig.root.position.z);
            if (dist < 2.3) {
              this.lastActionAt = nowMs;
              this.callbacks.onMinigameAction('pass_bomb', aid);
              break;
            }
          }
        }
      } else {
        this.world.bombMesh.visible = false;
      }

      // 4. Party Builder pickup & snap-place + overhead carried block visual
      const heldColor = mg?.phase === 'playing' && mg.minigameId === 'party_builder' ? mg.builderHeldColors[this.localPlayerId] : null;
      if (heldColor) {
        this.carriedBlockMesh.visible = true;
        (this.carriedBlockMesh.material as THREE.MeshStandardMaterial).color.set(heldColor);
        this.carriedBlockMesh.position.set(this.localPos.x, this.localPos.y + 2.45 + Math.sin(elapsed * 5) * 0.06, this.localPos.z);
        this.carriedBlockMesh.rotation.y += dt * 1.8;
      } else {
        this.carriedBlockMesh.visible = false;
      }

      if (mg?.phase === 'playing' && mg.minigameId === 'party_builder' && nowMs - this.lastActionAt > 260) {
        if (!heldColor) {
          for (const sup of mg.builderSupplies) {
            if (Math.hypot(this.localPos.x - sup.x, this.localPos.z - sup.z) < 1.95) {
              this.lastActionAt = nowMs;
              soundEngine.playCoin();
              this.particles.emitBurst(sup.x, sup.y + 0.5, sup.z, sup.color, 12, 3.2);
              this.callbacks.onMinigameAction('pickup_block', sup.id);
              break;
            }
          }
        } else {
          const dCenter = Math.hypot(this.localPos.x + 115, this.localPos.z - 75);
          if (dCenter < 3.8) {
            this.lastActionAt = nowMs;
            soundEngine.playBuildSnap();
            this.particles.emitBurst(-115, 13.5, 75, heldColor, 16, 4.2);
            this.callbacks.onMinigameAction('place_block');
          }
        }
      }

      // Respawn / Elimination if fallen off the floating sky island or minigame track
      if (this.localPos.y < -14) {
        if (mg?.phase === 'playing' && mg.minigameId) {
          if (
            (mg.minigameId === 'floor_lava' || mg.minigameId === 'color_chaos' || mg.minigameId === 'bomb_tag') &&
            !this.eliminatedSent
          ) {
            this.eliminatedSent = true;
            soundEngine.playCartoonPoof();
            this.callbacks.onMinigameAction('eliminated');
            this.teleportToZone('plaza');
          } else {
            const def = MINIGAMES.find((m) => m.id === mg.minigameId);
            if (def) {
              if (mg.minigameId === 'sky_race' && this.highestCheckpoint > 0) {
                const cpX = this.highestCheckpoint === 1 ? 139 : this.highestCheckpoint === 2 ? 162 : 179;
                const cpY = this.highestCheckpoint === 3 ? 15.6 : 14.4;
                this.teleportToPosition(cpX, cpY, 0);
              } else {
                this.teleportToPosition(def.spawnPos.x, def.spawnPos.y, def.spawnPos.z);
              }
            }
          }
        } else {
          this.teleportToZone('plaza');
        }
      }

      // Determine current animation state
      const horizSpeed = Math.hypot(this.localVel.x, this.localVel.z);
      if (!this.onGround) {
        localAnim = this.localVel.y > 0.5 ? 'jump' : 'fall';
      } else if (horizSpeed > 7.5) {
        localAnim = 'run';
        this.footstepTimer += dt;
        if (this.footstepTimer >= 0.16) {
          this.footstepTimer = 0;
          this.particles.emitDust(this.localPos.x, this.localPos.y, this.localPos.z);
        }
      } else if (horizSpeed > 0.6) {
        localAnim = 'walk';
      } else if (this.activeToolAnim) {
        localAnim = this.activeToolAnim;
      } else if (this.emoteOverride && performance.now() < this.emoteOverride.until) {
        localAnim = this.emoteOverride.anim;
      } else {
        localAnim = 'idle';
      }

      // Smooth landing squash-and-stretch + turning lean
      this.landingSquash = THREE.MathUtils.damp(this.landingSquash, 1, 14, dt);
      const xzStretch = 1 + (1 - this.landingSquash) * 0.45;
      this.localRig.root.position.copy(this.localPos);
      this.localRig.root.rotation.y = this.localRotY;
      this.localRig.root.rotation.z = this.turnLean;
      this.localRig.root.scale.set(xzStretch, this.landingSquash, xzStretch);
      updateCharacterAnimation(this.localRig, localAnim, elapsed, dt);

      // Subtle sprint FOV kick + smooth third-person damped follow camera
      const targetFov = horizSpeed > 7.5 ? 58.5 : 54;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
        this.camera.updateProjectionMatrix();
      }

      const horizDist = Math.cos(this.camPitch) * this.camDist;
      const vertDist = Math.sin(this.camPitch) * this.camDist;
      _camOffset.set(
        Math.sin(this.camYaw) * horizDist,
        vertDist + 1.5,
        Math.cos(this.camYaw) * horizDist
      );
      _vec3.copy(this.localPos).add(_camOffset);
      this.camera.position.lerp(_vec3, 1 - Math.exp(-10 * dt));
      _camTarget.set(this.localPos.x, this.localPos.y + 1.4, this.localPos.z);
      this.camera.lookAt(_camTarget);

      // Context prompts & zone detection
      this.evaluateZonesAndPrompts();

      // Network movement sync (~15Hz)
      const now = performance.now();
      if (now - this.lastSyncSent > 66) {
        this.lastSyncSent = now;
        this.callbacks.onMoveSync({
          x: Number(this.localPos.x.toFixed(2)),
          y: Number(this.localPos.y.toFixed(2)),
          z: Number(this.localPos.z.toFixed(2)),
          rotY: Number(this.localRotY.toFixed(2)),
          anim: localAnim,
          zone: this.currentZone,
        });
      }
    }

    // Update remote players smoothly + project nameplates (zero GC)
    const labels: ProjectedLabel[] = [];
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    for (const actor of this.remoteActors.values()) {
      actor.rig.root.position.lerp(actor.targetPos, 1 - Math.exp(-12 * dt));
      let rDiff = actor.targetRotY - actor.rig.root.rotation.y;
      while (rDiff > Math.PI) rDiff -= Math.PI * 2;
      while (rDiff < -Math.PI) rDiff += Math.PI * 2;
      actor.rig.root.rotation.y += rDiff * Math.min(1, dt * 12);
      updateCharacterAnimation(actor.rig, actor.state.anim, elapsed, dt);

      _vec3.copy(actor.rig.root.position);
      _vec3.y += 2.02;
      _vec3.project(this.camera);
      if (_vec3.z < 1) {
        const sx = ((_vec3.x + 1) / 2) * width;
        const sy = ((-_vec3.y + 1) / 2) * height;
        const activeChat =
          actor.state.chatText && actor.state.chatUntil && Date.now() < actor.state.chatUntil
            ? actor.state.chatText
            : undefined;
        labels.push({
          id: actor.state.id,
          name: actor.state.name,
          level: actor.state.level,
          isHost: actor.state.isHost,
          x: sx,
          y: sy,
          chatText: activeChat,
        });
      }
    }

    if (!this.isMenuOrbitMode) {
      this.callbacks.onLabelsUpdate(labels);
    }
  }

  private evaluateZonesAndPrompts(): void {
    const x = this.localPos.x;
    const z = this.localPos.z;
    const y = this.localPos.y;

    let zone: IslandZone = 'plaza';
    if (y > 8) zone = 'minigame';
    else if (x < -9 && z > -6 && z < 26) zone = 'river';
    else if (x > 13 && z > 4 && z < 16) zone = 'painting';
    else if (x > 21 && z < -18) zone = 'grotto';
    else if (Math.abs(x) < 6 && z < -18) zone = 'portal';

    if (zone !== this.currentZone) {
      this.currentZone = zone;
      this.callbacks.onZoneChange(zone);
    }

    // Secret Grotto Chest Discovery
    if (!this.secretTriggered && Math.hypot(x - 26.5, z + 24) < 3.2 && y > 1.0) {
      this.secretTriggered = true;
      this.particles.emitBurst(26.5, 2.2, -24, '#C084FC', 18, 4.2);
      this.particles.emitBurst(26.5, 2.2, -24, '#FACC15', 14, 3.8);
      this.callbacks.onSecretDiscovered('crystal_grotto');
    }

    let prompt: ContextPrompt = null;
    if (y < 5) {
      if (Math.hypot(x + 12.2, z - 12) < 4.5 || (x < -10.5 && x > -22 && z > -4 && z < 26)) {
        prompt = { type: 'fish', label: 'Pescar no Rio (F)' };
      } else if (Math.hypot(x - 19, z - 11.5) < 5.2) {
        prompt = { type: 'paint', label: 'Pintar no Ateliê (E)' };
      } else if (Math.hypot(x, z + 24) < 4.5) {
        prompt = { type: 'portal', label: 'Portal dos Minijogos (E)' };
      } else if (Math.hypot(x - 26.5, z + 24) < 3.8) {
        prompt = { type: 'grotto', label: 'Gruta Secreta dos Cristais' };
      }
    }

    const key = prompt ? `${prompt.type}:${prompt.label}` : '';
    if (key !== this.lastPromptKey) {
      this.lastPromptKey = key;
      this.callbacks.onPromptChange(prompt);
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);

    this.carriedBlockMesh.geometry.dispose();
    (this.carriedBlockMesh.material as THREE.Material).dispose();
    this.localRig.dispose();
    for (const actor of this.remoteActors.values()) {
      actor.rig.dispose();
    }
    this.particles.dispose();
    this.skyDome.geometry.dispose();
    (this.skyDome.material as THREE.Material).dispose();
    this.world.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
