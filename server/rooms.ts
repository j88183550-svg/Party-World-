import { WebSocket } from 'ws';
import {
  BUILDER_BLUEPRINTS,
  COLOR_CHAOS_COLORS,
  ISLAND_ZONES,
  MINIGAMES,
} from '../src/shared/catalog.ts';
import type {
  AnimationState,
  BuilderSupplyBlock,
  ChatMessage,
  IslandZone,
  MinigameId,
  MinigameStatePayload,
  RemotePlayerState,
  RoomSummary,
  TreasureSpawn,
} from '../src/shared/types.ts';
import { gameStore, sanitizeText } from './store.ts';

interface ConnectedClient {
  ws: WebSocket;
  playerId: string;
  roomCode: string;
  state: RemotePlayerState;
}

interface RoomInstance {
  id: string;
  name: string;
  code: string;
  isPublic: boolean;
  hostId: string;
  maxPlayers: number;
  clients: Map<string, ConnectedClient>;
  chatHistory: ChatMessage[];
  minigame: MinigameStatePayload;
  tickTimer?: NodeJS.Timeout;
  // Per-match transient server state
  lavaTick: number;
  lavaVanishQueue: Array<{ tileId: number; phase: 'warn' | 'gone'; ticksLeft: number }>;
  lastBombPassAt: number;
  builderCompletedCount: number;
  builderBlueprintIdx: number;
}

// Curated scenic spots across Treasure Island (centered at x=-115, z=-70)
const TREASURE_SPOTS: Array<{ x: number; y: number; z: number; rarity: 'common' | 'rare' | 'chest' }> = [
  { x: -115, y: 12.6, z: -72, rarity: 'common' },
  { x: -124, y: 12.6, z: -64, rarity: 'common' },
  { x: -106, y: 12.6, z: -66, rarity: 'common' },
  { x: -122, y: 12.6, z: -80, rarity: 'rare' },
  { x: -105, y: 12.6, z: -78, rarity: 'common' },
  { x: -118, y: 13.3, z: -85, rarity: 'rare' }, // Ruins arch
  { x: -112, y: 13.3, z: -85, rarity: 'chest' }, // Ruins secret chest
  { x: -129, y: 13.1, z: -72, rarity: 'chest' }, // Crystal cave interior
  { x: -127, y: 12.8, z: -75, rarity: 'rare' }, // Crystal cave entrance
  { x: -101, y: 14.9, z: -70, rarity: 'chest' }, // Cliff lookout top
  { x: -104, y: 13.6, z: -68, rarity: 'rare' }, // Boardwalk ramp mid
  { x: -115, y: 12.6, z: -56, rarity: 'common' }, // Palm cove shore
  { x: -120, y: 12.6, z: -58, rarity: 'common' },
  { x: -109, y: 12.6, z: -58, rarity: 'rare' },
];

const SUPPLY_STATIONS = [
  { x: -125, y: 12.6, z: 65 },
  { x: -105, y: 12.6, z: 65 },
  { x: -125, y: 12.6, z: 85 },
  { x: -105, y: 12.6, z: 85 },
];

const BOMB_DEFUSE_SPOTS = [
  { x: -124, y: 12.5, z: -9 },
  { x: -106, y: 12.5, z: -9 },
  { x: -124, y: 12.5, z: 9 },
  { x: -106, y: 12.5, z: 9 },
  { x: -115, y: 12.5, z: -12 },
  { x: -115, y: 12.5, z: 12 },
];

function createEmptyMinigameState(): MinigameStatePayload {
  return {
    phase: 'lobby',
    minigameId: null,
    isRandomSelection: false,
    countdownSec: 0,
    timeRemainingSec: 0,
    roundNumber: 1,
    statusBanner: undefined,
    scores: {},
    eliminatedIds: [],
    finishedIds: [],
    lavaLevel: 11.1,
    vanishedTileIds: [],
    warningTileIds: [],
    checkpoints: {},
    targetColor: null,
    targetColorLabel: null,
    colorPhase: 'safe',
    colorRoundSec: 0,
    activeTreasures: [],
    bombHolderId: null,
    bombFuseSec: 0,
    bombMaxFuseSec: 10,
    bombDefusePad: null,
    builderBlueprintId: 'tower',
    builderBlueprintTitle: BUILDER_BLUEPRINTS[0].title,
    builderTargetCount: BUILDER_BLUEPRINTS[0].slots.length,
    builderPlacedIndices: [],
    builderHeldColors: {},
    builderSupplies: [],
    results: [],
  };
}

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export class RoomManager {
  private rooms = new Map<string, RoomInstance>();
  private clientsByPlayerId = new Map<string, ConnectedClient>();

  constructor() {
    this.createRoomInternal('Ilha Principal #1', true, 18, '', 'PARTY1');
    this.createRoomInternal('Praça da Pesca & Arte', true, 12, '', 'PESCA2');
  }

  private createRoomInternal(
    name: string,
    isPublic: boolean,
    maxPlayers: number,
    hostId: string,
    forcedCode?: string
  ): RoomInstance {
    let code = forcedCode || makeRoomCode();
    while (this.rooms.has(code)) {
      code = makeRoomCode();
    }
    const room: RoomInstance = {
      id: `room_${Date.now()}_${code}`,
      name: sanitizeText(name, 28) || `Sala ${code}`,
      code,
      isPublic,
      hostId,
      maxPlayers: Math.max(2, Math.min(20, maxPlayers || 16)),
      clients: new Map(),
      chatHistory: [
        {
          id: `sys_${Date.now()}`,
          senderId: 'system',
          senderName: 'Party World',
          text: `Bem-vindo à sala ${name} (${code})!`,
          timestamp: Date.now(),
          system: true,
        },
      ],
      minigame: createEmptyMinigameState(),
      lavaTick: 0,
      lavaVanishQueue: [],
      lastBombPassAt: 0,
      builderCompletedCount: 0,
      builderBlueprintIdx: 0,
    };
    this.rooms.set(code, room);
    return room;
  }

  getOnlineMap(): Map<string, string> {
    const map = new Map<string, string>();
    for (const [pid, client] of this.clientsByPlayerId.entries()) {
      map.set(pid, client.roomCode);
    }
    return map;
  }

  getPublicRooms(): RoomSummary[] {
    const list: RoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (room.isPublic) {
        const hostClient = room.clients.get(room.hostId);
        list.push({
          id: room.id,
          name: room.name,
          code: room.code,
          isPublic: room.isPublic,
          hostId: room.hostId,
          hostName: hostClient?.state.name || 'Servidor',
          playerCount: room.clients.size,
          maxPlayers: room.maxPlayers,
          minigamePhase: room.minigame.phase,
          activeMinigame: room.minigame.minigameId,
        });
      }
    }
    return list;
  }

  private send(ws: WebSocket, type: string, payload: unknown): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type, payload }));
    }
  }

  private broadcastRoom(room: RoomInstance, type: string, payload: unknown, excludeId?: string): void {
    const msg = JSON.stringify({ type, payload });
    for (const [pid, client] of room.clients.entries()) {
      if (pid !== excludeId && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(msg);
      }
    }
  }

  private getRoomSummary(room: RoomInstance): RoomSummary {
    const hostClient = room.clients.get(room.hostId);
    return {
      id: room.id,
      name: room.name,
      code: room.code,
      isPublic: room.isPublic,
      hostId: room.hostId,
      hostName: hostClient?.state.name || 'Servidor',
      playerCount: room.clients.size,
      maxPlayers: room.maxPlayers,
      minigamePhase: room.minigame.phase,
      activeMinigame: room.minigame.minigameId,
    };
  }

  joinRoom(ws: WebSocket, playerId: string, requestedCode: string): void {
    const code = (requestedCode || 'PARTY1').toUpperCase().trim();
    const targetRoom = this.rooms.get(code);
    if (!targetRoom) {
      this.send(ws, 'error', { message: `Sala "${code}" não encontrada.` });
      return;
    }
    if (targetRoom.clients.size >= targetRoom.maxPlayers && !targetRoom.clients.has(playerId)) {
      this.send(ws, 'error', { message: `A sala "${targetRoom.name}" está lotada.` });
      return;
    }

    this.removePlayerFromCurrentRoom(playerId);

    const profile = gameStore.getOrCreateProfile(playerId);
    if (!targetRoom.hostId || !targetRoom.clients.has(targetRoom.hostId)) {
      targetRoom.hostId = playerId;
    }

    const spawn = ISLAND_ZONES[0].pos;
    const state: RemotePlayerState = {
      id: playerId,
      name: profile.name,
      level: profile.level,
      avatar: profile.avatar,
      x: spawn.x + (Math.random() - 0.5) * 4,
      y: spawn.y,
      z: spawn.z + (Math.random() - 0.5) * 4,
      rotY: 0,
      anim: 'idle',
      zone: 'plaza',
      isHost: targetRoom.hostId === playerId,
    };

    const client: ConnectedClient = { ws, playerId, roomCode: targetRoom.code, state };
    targetRoom.clients.set(playerId, client);
    this.clientsByPlayerId.set(playerId, client);

    this.send(ws, 'room_joined', {
      room: this.getRoomSummary(targetRoom),
      players: Array.from(targetRoom.clients.values()).map((c) => c.state),
      chat: targetRoom.chatHistory.slice(-30),
      minigame: targetRoom.minigame,
      paintings: gameStore.getPaintings(playerId),
    });

    this.broadcastRoom(targetRoom, 'player_joined', state, playerId);
    this.broadcastRoom(targetRoom, 'room_updated', this.getRoomSummary(targetRoom));
  }

  createRoom(
    ws: WebSocket,
    playerId: string,
    opts: { name: string; isPublic: boolean; maxPlayers: number }
  ): void {
    const room = this.createRoomInternal(opts.name, opts.isPublic, opts.maxPlayers, playerId);
    this.joinRoom(ws, playerId, room.code);
  }

  removePlayerFromCurrentRoom(playerId: string): void {
    const existing = this.clientsByPlayerId.get(playerId);
    if (!existing) return;
    const room = this.rooms.get(existing.roomCode);
    this.clientsByPlayerId.delete(playerId);
    if (!room) return;

    room.clients.delete(playerId);
    this.broadcastRoom(room, 'player_left', { playerId });

    // If bomb holder left mid-game, reassign bomb cleanly
    if (room.minigame.phase === 'playing' && room.minigame.minigameId === 'bomb_tag' && room.minigame.bombHolderId === playerId) {
      const nextHolder = Array.from(room.clients.keys()).find((id) => !room.minigame.eliminatedIds.includes(id)) || null;
      room.minigame.bombHolderId = nextHolder;
      room.minigame.bombFuseSec = 10;
      this.broadcastRoom(room, 'minigame_state', room.minigame);
    }

    if (room.hostId === playerId && room.clients.size > 0) {
      const nextHost = room.clients.values().next().value as ConnectedClient;
      room.hostId = nextHost.playerId;
      nextHost.state.isHost = true;
      this.broadcastRoom(room, 'player_updated', nextHost.state);
    }

    if (room.clients.size === 0 && room.code !== 'PARTY1' && room.code !== 'PESCA2') {
      if (room.tickTimer) clearInterval(room.tickTimer);
      this.rooms.delete(room.code);
    } else {
      this.broadcastRoom(room, 'room_updated', this.getRoomSummary(room));
    }
  }

  handleMove(
    playerId: string,
    data: { x: number; y: number; z: number; rotY: number; anim: AnimationState; zone: IslandZone }
  ): void {
    const client = this.clientsByPlayerId.get(playerId);
    if (!client) return;
    const room = this.rooms.get(client.roomCode);
    if (!room) return;

    client.state.x = Math.max(-240, Math.min(240, Number(data.x) || 0));
    client.state.y = Math.max(-20, Math.min(80, Number(data.y) || 0));
    client.state.z = Math.max(-240, Math.min(240, Number(data.z) || 0));
    client.state.rotY = Number(data.rotY) || 0;
    client.state.anim = data.anim || 'idle';
    client.state.zone = data.zone || 'plaza';

    // Server-side Bomb Tag proximity transfer check (for snappy multiplayer tag!)
    const mg = room.minigame;
    if (
      mg.phase === 'playing' &&
      mg.minigameId === 'bomb_tag' &&
      mg.bombHolderId === playerId &&
      Date.now() - room.lastBombPassAt > 1100
    ) {
      for (const [otherId, otherClient] of room.clients.entries()) {
        if (otherId === playerId || mg.eliminatedIds.includes(otherId)) continue;
        const dist = Math.hypot(
          client.state.x - otherClient.state.x,
          client.state.z - otherClient.state.z
        );
        if (dist < 2.2 && Math.abs(client.state.y - otherClient.state.y) < 2.0) {
          room.lastBombPassAt = Date.now();
          mg.bombHolderId = otherId;
          mg.scores[playerId] = (mg.scores[playerId] || 0) + 20;
          mg.statusBanner = `${client.state.name} passou a bomba para ${otherClient.state.name}!`;
          this.broadcastRoom(room, 'minigame_state', mg);
          break;
        }
      }
    }

    this.broadcastRoom(room, 'player_moved', {
      id: playerId,
      x: client.state.x,
      y: client.state.y,
      z: client.state.z,
      rotY: client.state.rotY,
      anim: client.state.anim,
      zone: client.state.zone,
    }, playerId);
  }

  handleProfileSync(playerId: string): void {
    const client = this.clientsByPlayerId.get(playerId);
    if (!client) return;
    const room = this.rooms.get(client.roomCode);
    if (!room) return;
    const profile = gameStore.getOrCreateProfile(playerId);
    client.state.name = profile.name;
    client.state.level = profile.level;
    client.state.avatar = profile.avatar;
    this.broadcastRoom(room, 'player_updated', client.state);
  }

  handleChat(playerId: string, rawText: string): void {
    const client = this.clientsByPlayerId.get(playerId);
    if (!client) return;
    const room = this.rooms.get(client.roomCode);
    if (!room) return;
    const text = sanitizeText(rawText, 140);
    if (!text) return;

    const msg: ChatMessage = {
      id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: playerId,
      senderName: client.state.name,
      text,
      timestamp: Date.now(),
    };
    room.chatHistory.push(msg);
    if (room.chatHistory.length > 50) room.chatHistory.shift();

    client.state.chatText = text;
    client.state.chatUntil = Date.now() + 5000;
    this.broadcastRoom(room, 'chat_message', msg);
  }

  handleKickPlayer(hostPlayerId: string, targetPlayerId: string): void {
    const client = this.clientsByPlayerId.get(hostPlayerId);
    if (!client) return;
    const room = this.rooms.get(client.roomCode);
    if (!room || room.hostId !== hostPlayerId || hostPlayerId === targetPlayerId) return;
    const target = room.clients.get(targetPlayerId);
    if (!target) return;

    this.send(target.ws, 'kicked', { message: 'O anfitrião moveu você para a Ilha Principal.' });
    this.joinRoom(target.ws, targetPlayerId, 'PARTY1');
  }

  handleSendInvite(fromPlayerId: string, targetPlayerId: string): void {
    const fromClient = this.clientsByPlayerId.get(fromPlayerId);
    const targetClient = this.clientsByPlayerId.get(targetPlayerId);
    if (!fromClient || !targetClient) return;
    const room = this.rooms.get(fromClient.roomCode);
    if (!room) return;

    this.send(targetClient.ws, 'room_invite', {
      id: `inv_${Date.now()}`,
      fromId: fromPlayerId,
      fromName: fromClient.state.name,
      roomCode: room.code,
      roomName: room.name,
    });
  }

  broadcastGalleryUpdate(): void {
    for (const room of this.rooms.values()) {
      this.broadcastRoom(room, 'gallery_updated', gameStore.getPaintings());
    }
  }

  // -------------------------------------------------------------------------
  // Sistema Central de Minijogos Multiplayer (6 Jogos Novos)
  // -------------------------------------------------------------------------

  startMinigame(requesterId: string, requestedId: MinigameId | 'random'): void {
    const client = this.clientsByPlayerId.get(requesterId);
    if (!client) return;
    const room = this.rooms.get(client.roomCode);
    if (!room) return;
    if (room.hostId !== requesterId && room.clients.size > 1) {
      this.send(client.ws, 'error', { message: 'Apenas o anfitrião da sala pode iniciar o minijogo.' });
      return;
    }
    if (room.minigame.phase !== 'lobby') return;

    const isRandom = requestedId === 'random';
    const def = isRandom
      ? MINIGAMES[Math.floor(Math.random() * MINIGAMES.length)]
      : MINIGAMES.find((m) => m.id === requestedId);
    if (!def) return;

    if (room.tickTimer) clearInterval(room.tickTimer);

    const scores: Record<string, number> = {};
    const checkpoints: Record<string, number> = {};
    const builderHeldColors: Record<string, string | null> = {};
    for (const pid of room.clients.keys()) {
      scores[pid] = 0;
      checkpoints[pid] = 0;
      builderHeldColors[pid] = null;
    }

    const baseState = createEmptyMinigameState();
    baseState.phase = 'countdown';
    baseState.minigameId = def.id;
    baseState.isRandomSelection = isRandom;
    baseState.countdownSec = 3;
    baseState.timeRemainingSec = def.durationSec;
    baseState.scores = scores;
    baseState.checkpoints = checkpoints;
    baseState.builderHeldColors = builderHeldColors;

    room.lavaTick = 0;
    room.lavaVanishQueue = [];
    room.lastBombPassAt = Date.now();
    room.builderCompletedCount = 0;
    room.builderBlueprintIdx = 0;

    if (def.id === 'floor_lava') {
      baseState.statusBanner = 'Prepare-se para escalar antes da lava subir!';
    } else if (def.id === 'sky_race') {
      baseState.statusBanner = 'Passe pelos 3 checkpoints e cruze a chegada!';
    } else if (def.id === 'color_chaos') {
      const firstColor = COLOR_CHAOS_COLORS[Math.floor(Math.random() * COLOR_CHAOS_COLORS.length)];
      baseState.targetColor = firstColor.hex;
      baseState.targetColorLabel = firstColor.label;
      baseState.colorPhase = 'announce';
      baseState.colorRoundSec = 5;
      baseState.statusBanner = `Cor da rodada: ${firstColor.label}!`;
    } else if (def.id === 'treasure_island') {
      baseState.activeTreasures = this.spawnTreasureBatch(11);
      baseState.statusBanner = 'Explore ruínas, cavernas e palmeiras!';
    } else if (def.id === 'bomb_tag') {
      const pids = Array.from(room.clients.keys());
      const picked = pids[Math.floor(Math.random() * pids.length)] || null;
      baseState.bombHolderId = picked;
      baseState.bombFuseSec = 10;
      baseState.bombMaxFuseSec = 10;
      baseState.bombDefusePad = pids.length <= 1 ? this.pickDefusePad() : null;
      baseState.statusBanner = pids.length <= 1
        ? 'Corra até o painel verde para desarmar a bomba!'
        : `${room.clients.get(picked || '')?.state.name || 'Alguém'} começou com a bomba!`;
    } else if (def.id === 'party_builder') {
      const bp = BUILDER_BLUEPRINTS[0];
      baseState.builderBlueprintId = bp.id;
      baseState.builderBlueprintTitle = bp.title;
      baseState.builderTargetCount = bp.slots.length;
      baseState.builderPlacedIndices = [];
      baseState.builderSupplies = this.spawnBuilderSupplies();
      baseState.statusBanner = `Objetivo da equipe: ${bp.title}!`;
    }

    room.minigame = baseState;
    this.broadcastRoom(room, 'minigame_state', room.minigame);

    room.tickTimer = setInterval(() => {
      this.tickRoomMinigame(room, def);
    }, 1000);
  }

  private spawnTreasureBatch(targetCount: number, existing: TreasureSpawn[] = []): TreasureSpawn[] {
    const result = [...existing];
    const usedCoords = new Set(result.map((t) => `${t.x},${t.z}`));
    const shuffled = [...TREASURE_SPOTS].sort(() => Math.random() - 0.5);

    for (const spot of shuffled) {
      if (result.length >= targetCount) break;
      const key = `${spot.x},${spot.z}`;
      if (usedCoords.has(key)) continue;
      usedCoords.add(key);
      const pts = spot.rarity === 'chest' ? 50 : spot.rarity === 'rare' ? 25 : 10;
      result.push({
        id: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        x: spot.x,
        y: spot.y,
        z: spot.z,
        rarity: spot.rarity,
        points: pts,
      });
    }
    return result;
  }

  private spawnBuilderSupplies(): BuilderSupplyBlock[] {
    const palette = ['#FB7185', '#38BDF8', '#FACC15', '#34D399'];
    return SUPPLY_STATIONS.map((pos, idx) => ({
      id: `sup_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      color: palette[idx % palette.length],
    }));
  }

  private pickDefusePad(): { x: number; y: number; z: number } {
    return BOMB_DEFUSE_SPOTS[Math.floor(Math.random() * BOMB_DEFUSE_SPOTS.length)];
  }

  private tickRoomMinigame(room: RoomInstance, def: (typeof MINIGAMES)[number]): void {
    const mg = room.minigame;

    if (mg.phase === 'countdown') {
      mg.countdownSec -= 1;
      if (mg.countdownSec <= 0) {
        mg.phase = 'playing';
      }
      this.broadcastRoom(room, 'minigame_state', mg);
      return;
    }

    if (mg.phase !== 'playing') return;

    mg.timeRemainingSec -= 1;

    // 1. FLOOR IS LAVA
    if (mg.minigameId === 'floor_lava') {
      room.lavaTick += 1;
      mg.lavaLevel = Number(Math.min(16.1, mg.lavaLevel + 0.115).toFixed(2));

      // Progress warning -> vanished -> restored cycle for 6 disappearing tiles
      const nextQueue: typeof room.lavaVanishQueue = [];
      for (const item of room.lavaVanishQueue) {
        item.ticksLeft -= 1;
        if (item.ticksLeft <= 0) {
          if (item.phase === 'warn') {
            nextQueue.push({ tileId: item.tileId, phase: 'gone', ticksLeft: 4 });
          }
        } else {
          nextQueue.push(item);
        }
      }
      if (room.lavaTick % 3 === 0 && nextQueue.length < 3) {
        const busy = new Set(nextQueue.map((q) => q.tileId));
        const available = [0, 1, 2, 3, 4, 5].filter((id) => !busy.has(id));
        if (available.length > 0) {
          const pick = available[Math.floor(Math.random() * available.length)];
          nextQueue.push({ tileId: pick, phase: 'warn', ticksLeft: 2 });
        }
      }
      room.lavaVanishQueue = nextQueue;
      mg.warningTileIds = nextQueue.filter((q) => q.phase === 'warn').map((q) => q.tileId);
      mg.vanishedTileIds = nextQueue.filter((q) => q.phase === 'gone').map((q) => q.tileId);
      mg.statusBanner = `Lava em ${mg.lavaLevel.toFixed(1)}m — suba para as plataformas altas!`;

      for (const pid of room.clients.keys()) {
        if (!mg.eliminatedIds.includes(pid)) {
          mg.scores[pid] = (mg.scores[pid] || 0) + 12;
        }
      }
    }

    // 2. COLOR CHAOS
    if (mg.minigameId === 'color_chaos') {
      mg.colorRoundSec -= 1;
      if (mg.colorPhase === 'announce') {
        if (mg.colorRoundSec <= 0) {
          mg.colorPhase = 'drop';
          mg.colorRoundSec = 2;
          mg.statusBanner = `Somente ${mg.targetColorLabel} é segura agora!`;
        }
      } else if (mg.colorPhase === 'drop') {
        if (mg.colorRoundSec <= 0) {
          mg.colorPhase = 'safe';
          mg.colorRoundSec = 1;
          mg.roundNumber += 1;
          mg.statusBanner = 'Plataformas restauradas! Prepare-se...';
          for (const pid of room.clients.keys()) {
            if (!mg.eliminatedIds.includes(pid)) {
              mg.scores[pid] = (mg.scores[pid] || 0) + 20;
            }
          }
        }
      } else if (mg.colorPhase === 'safe') {
        if (mg.colorRoundSec <= 0) {
          const nextCol = COLOR_CHAOS_COLORS[Math.floor(Math.random() * COLOR_CHAOS_COLORS.length)];
          mg.targetColor = nextCol.hex;
          mg.targetColorLabel = nextCol.label;
          mg.colorPhase = 'announce';
          mg.colorRoundSec = Math.max(2, 6 - mg.roundNumber);
          mg.statusBanner = `Rodada ${mg.roundNumber}: corra para ${nextCol.label}!`;
        }
      }

      for (const pid of room.clients.keys()) {
        if (!mg.eliminatedIds.includes(pid)) {
          mg.scores[pid] = (mg.scores[pid] || 0) + 5;
        }
      }
    }

    // 3. TREASURE ISLAND
    if (mg.minigameId === 'treasure_island') {
      if (mg.activeTreasures.length < 8) {
        mg.activeTreasures = this.spawnTreasureBatch(11, mg.activeTreasures);
      }
    }

    // 4. BOMB TAG
    if (mg.minigameId === 'bomb_tag') {
      mg.bombFuseSec -= 1;
      if (mg.bombFuseSec <= 0) {
        const unluckyId = mg.bombHolderId;
        if (unluckyId && !mg.eliminatedIds.includes(unluckyId)) {
          mg.eliminatedIds.push(unluckyId);
          const unluckyName = room.clients.get(unluckyId)?.state.name || 'Jogador';
          mg.statusBanner = `POW! ${unluckyName} foi atingido pelo confete da bomba!`;
        }
        const survivorsAfter = Array.from(room.clients.keys()).filter(
          (pid) => !mg.eliminatedIds.includes(pid)
        );
        for (const sid of survivorsAfter) {
          mg.scores[sid] = (mg.scores[sid] || 0) + 35;
        }
        if (survivorsAfter.length > 1 || (room.clients.size === 1 && survivorsAfter.length === 1)) {
          mg.roundNumber += 1;
          mg.bombHolderId = survivorsAfter[Math.floor(Math.random() * survivorsAfter.length)];
          mg.bombFuseSec = Math.max(6, 11 - mg.roundNumber);
          mg.bombMaxFuseSec = mg.bombFuseSec;
          if (room.clients.size <= 1) mg.bombDefusePad = this.pickDefusePad();
        } else {
          mg.bombHolderId = null;
        }
      } else {
        for (const pid of room.clients.keys()) {
          if (!mg.eliminatedIds.includes(pid) && pid !== mg.bombHolderId) {
            mg.scores[pid] = (mg.scores[pid] || 0) + 6;
          }
        }
      }
    }

    // 5. PARTY BUILDER
    if (mg.minigameId === 'party_builder') {
      if (mg.builderSupplies.length < 4) {
        mg.builderSupplies = this.spawnBuilderSupplies();
      }
    }

    const activeSurvivors = Array.from(room.clients.keys()).filter(
      (pid) => !mg.eliminatedIds.includes(pid)
    );

    const isSurvivalMode =
      mg.minigameId === 'floor_lava' ||
      mg.minigameId === 'color_chaos' ||
      mg.minigameId === 'bomb_tag';

    const survivalEnded =
      isSurvivalMode &&
      ((room.clients.size > 1 && activeSurvivors.length <= 1) ||
        (room.clients.size === 1 && activeSurvivors.length === 0));

    const raceEnded =
      mg.minigameId === 'sky_race' &&
      room.clients.size > 0 &&
      mg.finishedIds.length >= room.clients.size;

    if (mg.timeRemainingSec <= 0 || survivalEnded || raceEnded) {
      this.finishMinigame(room, def);
    } else {
      this.broadcastRoom(room, 'minigame_state', mg);
    }
  }

  handleMinigameAction(
    playerId: string,
    payload: {
      action:
        | 'finish_race'
        | 'checkpoint'
        | 'eliminated'
        | 'collect_treasure'
        | 'pass_bomb'
        | 'defuse_bomb'
        | 'pickup_block'
        | 'place_block';
      targetId?: string;
      checkpointIndex?: number;
    }
  ): void {
    const client = this.clientsByPlayerId.get(playerId);
    if (!client) return;
    const room = this.rooms.get(client.roomCode);
    if (!room || room.minigame.phase !== 'playing') return;

    const mg = room.minigame;

    if (payload.action === 'eliminated') {
      if (!mg.eliminatedIds.includes(playerId)) {
        mg.eliminatedIds.push(playerId);
        this.broadcastRoom(room, 'minigame_state', mg);
      }
      return;
    }

    if (payload.action === 'checkpoint' && mg.minigameId === 'sky_race') {
      const cp = Math.max(0, Math.min(3, Number(payload.checkpointIndex) || 0));
      const prev = mg.checkpoints[playerId] || 0;
      if (cp > prev) {
        mg.checkpoints[playerId] = cp;
        mg.scores[playerId] = (mg.scores[playerId] || 0) + 45;
        this.broadcastRoom(room, 'minigame_state', mg);
      }
      return;
    }

    if (payload.action === 'finish_race' && mg.minigameId === 'sky_race') {
      if (!mg.finishedIds.includes(playerId)) {
        mg.finishedIds.push(playerId);
        const placeBonus = Math.max(120, 480 - (mg.finishedIds.length - 1) * 90);
        mg.scores[playerId] = (mg.scores[playerId] || 0) + placeBonus + mg.timeRemainingSec * 5;
        mg.statusBanner = `${client.state.name} cruzou a linha de chegada em #${mg.finishedIds.length}!`;
        this.broadcastRoom(room, 'minigame_state', mg);
      }
      return;
    }

    if (payload.action === 'collect_treasure' && mg.minigameId === 'treasure_island' && payload.targetId) {
      const idx = mg.activeTreasures.findIndex((t) => t.id === payload.targetId);
      if (idx !== -1) {
        const [item] = mg.activeTreasures.splice(idx, 1);
        mg.scores[playerId] = (mg.scores[playerId] || 0) + item.points;
        if (item.rarity === 'chest') {
          mg.statusBanner = `${client.state.name} abriu um Baú Secreto (+${item.points} pts)!`;
        }
        this.broadcastRoom(room, 'minigame_state', mg);
      }
      return;
    }

    if (payload.action === 'pass_bomb' && mg.minigameId === 'bomb_tag' && payload.targetId) {
      if (mg.bombHolderId === playerId && Date.now() - room.lastBombPassAt > 900) {
        const target = room.clients.get(payload.targetId);
        if (target && !mg.eliminatedIds.includes(payload.targetId)) {
          const dist = Math.hypot(client.state.x - target.state.x, client.state.z - target.state.z);
          if (dist < 3.4) {
            room.lastBombPassAt = Date.now();
            mg.bombHolderId = payload.targetId;
            mg.scores[playerId] = (mg.scores[playerId] || 0) + 20;
            mg.statusBanner = `${client.state.name} passou a bomba para ${target.state.name}!`;
            this.broadcastRoom(room, 'minigame_state', mg);
          }
        }
      }
      return;
    }

    if (payload.action === 'defuse_bomb' && mg.minigameId === 'bomb_tag') {
      if (mg.bombHolderId === playerId && mg.bombDefusePad) {
        const dist = Math.hypot(client.state.x - mg.bombDefusePad.x, client.state.z - mg.bombDefusePad.z);
        if (dist < 2.8) {
          mg.scores[playerId] = (mg.scores[playerId] || 0) + 30;
          mg.roundNumber += 1;
          mg.bombFuseSec = Math.max(6, 11 - Math.floor(mg.roundNumber / 2));
          mg.bombMaxFuseSec = mg.bombFuseSec;
          mg.bombDefusePad = this.pickDefusePad();
          mg.statusBanner = `Bomba desarmada! Rodada ${mg.roundNumber} — novo painel apareceu!`;
          this.broadcastRoom(room, 'minigame_state', mg);
        }
      }
      return;
    }

    if (payload.action === 'pickup_block' && mg.minigameId === 'party_builder' && payload.targetId) {
      if (mg.builderHeldColors[playerId]) return;
      const idx = mg.builderSupplies.findIndex((s) => s.id === payload.targetId);
      if (idx !== -1) {
        const [blk] = mg.builderSupplies.splice(idx, 1);
        mg.builderHeldColors[playerId] = blk.color;
        this.broadcastRoom(room, 'minigame_state', mg);
      }
      return;
    }

    if (payload.action === 'place_block' && mg.minigameId === 'party_builder') {
      if (!mg.builderHeldColors[playerId]) return;
      if (mg.builderPlacedIndices.length < mg.builderTargetCount) {
        mg.builderHeldColors[playerId] = null;
        mg.builderPlacedIndices.push(mg.builderPlacedIndices.length);
        mg.scores[playerId] = (mg.scores[playerId] || 0) + 25;

        if (mg.builderPlacedIndices.length >= mg.builderTargetCount) {
          room.builderCompletedCount += 1;
          room.builderBlueprintIdx = (room.builderBlueprintIdx + 1) % BUILDER_BLUEPRINTS.length;
          const nextBp = BUILDER_BLUEPRINTS[room.builderBlueprintIdx];

          for (const pid of room.clients.keys()) {
            mg.scores[pid] = (mg.scores[pid] || 0) + 60;
          }

          mg.roundNumber += 1;
          mg.builderBlueprintId = nextBp.id;
          mg.builderBlueprintTitle = nextBp.title;
          mg.builderTargetCount = nextBp.slots.length;
          mg.builderPlacedIndices = [];
          mg.statusBanner = `Estrutura concluída! Próximo objetivo: ${nextBp.title}!`;
        }
        this.broadcastRoom(room, 'minigame_state', mg);
      }
    }
  }

  private finishMinigame(room: RoomInstance, def: (typeof MINIGAMES)[number]): void {
    if (room.tickTimer) {
      clearInterval(room.tickTimer);
      room.tickTimer = undefined;
    }

    const mg = room.minigame;
    mg.phase = 'results';

    const entries = Array.from(room.clients.values()).map((client) => ({
      playerId: client.playerId,
      name: client.state.name,
      score: mg.scores[client.playerId] || 0,
      survived: !mg.eliminatedIds.includes(client.playerId),
    }));

    entries.sort((a, b) => {
      if (def.id === 'floor_lava' || def.id === 'color_chaos' || def.id === 'bomb_tag') {
        if (a.survived !== b.survived) return a.survived ? -1 : 1;
      }
      return b.score - a.score;
    });

    const isCoopSuccess = def.isCooperative && room.builderCompletedCount > 0;

    mg.results = entries.map((e, idx) => {
      const isWinner = isCoopSuccess || (idx === 0 && (e.score > 0 || entries.length === 1));
      const coinsEarned = isCoopSuccess
        ? def.rewardWin + Math.min(40, (room.builderCompletedCount - 1) * 20)
        : isWinner
        ? def.rewardWin
        : def.rewardParticipate;
      const xpEarned = isWinner ? 65 : 28;

      const updatedProfile = gameStore.recordMinigameOutcome(e.playerId, {
        minigameId: def.id,
        title: def.title,
        rank: idx + 1,
        score: e.score,
        coinsEarned,
        xpEarned,
        isWin: isWinner,
        isTeamWin: isCoopSuccess,
      });

      const targetClient = room.clients.get(e.playerId);
      if (targetClient) {
        targetClient.state.level = updatedProfile.level;
        this.send(targetClient.ws, 'profile_updated', updatedProfile);
      }
      return {
        playerId: e.playerId,
        name: e.name,
        rank: idx + 1,
        score: e.score,
        coinsEarned,
        xpEarned,
        isTeamWin: isCoopSuccess,
      };
    });

    this.broadcastRoom(room, 'minigame_state', mg);

    setTimeout(() => {
      room.minigame = createEmptyMinigameState();
      this.broadcastRoom(room, 'minigame_state', room.minigame);
    }, 6000);
  }
}

export const roomManager = new RoomManager();
