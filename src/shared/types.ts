export type AnimationState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'wave'
  | 'dance'
  | 'sit'
  | 'fish'
  | 'paint'
  | 'celebrate';

export type FacialExpression =
  | 'neutral'
  | 'happy'
  | 'surprised'
  | 'angry'
  | 'sad'
  | 'curious';

export type HairStyle =
  | 'curly_tuft'
  | 'long_wavy'
  | 'fluffy_bob'
  | 'curly_mop'
  | 'cap_tuft'
  | 'side_waves';

export type TopStyle = 'hoodie' | 'tee' | 'jacket';
export type TopEmblem = 'star' | 'crown' | 'bow' | 'diamond' | 'none';
export type BottomStyle = 'baggy_cargo' | 'wide_sweats' | 'pleated_skirt';
export type AccessoryType =
  | 'none'
  | 'headphones_neck'
  | 'headphones_head'
  | 'cap_backwards'
  | 'star_clip'
  | 'backpack';

export interface AvatarConfig {
  basePreset: string;
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  topStyle: TopStyle;
  topColor: string;
  topEmblem: TopEmblem;
  bottomStyle: BottomStyle;
  bottomColor: string;
  shoeColor: string;
  accessory: AccessoryType;
  expression: FacialExpression;
}

export type IslandZone =
  | 'plaza'
  | 'river'
  | 'painting'
  | 'grotto'
  | 'portal'
  | 'minigame';

export type MinigameId =
  | 'floor_lava'
  | 'sky_race'
  | 'color_chaos'
  | 'treasure_island'
  | 'bomb_tag'
  | 'party_builder';

export interface FishCatch {
  id: string;
  speciesId: string;
  name: string;
  rarity: 'Comum' | 'Incomum' | 'Raro' | 'Lendário';
  weightKg: number;
  valueCoins: number;
  caughtAt: number;
}

export interface PaintingRecord {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  dataUrl: string;
  shared: boolean;
  likes: number;
  createdAt: number;
}

export interface FriendEntry {
  id: string;
  name: string;
  online: boolean;
  roomCode?: string;
}

export interface MatchHistoryEntry {
  id: string;
  minigameId: MinigameId;
  title: string;
  rank: number;
  score: number;
  coinsEarned: number;
  isWin: boolean;
  playedAt: number;
}

export interface PlayerStats {
  matchesPlayed: number;
  wins: number;
  teamWins: number;
  bestStreak: number;
  currentStreak: number;
  totalMinigameCoins: number;
}

export interface PlayerProfile {
  id: string;
  name: string;
  level: number;
  xp: number;
  coins: number;
  avatar: AvatarConfig;
  ownedItems: string[];
  fishInventory: FishCatch[];
  friends: string[];
  discoveredSecrets: string[];
  stats: PlayerStats;
  matchHistory: MatchHistoryEntry[];
}

export interface RemotePlayerState {
  id: string;
  name: string;
  level: number;
  avatar: AvatarConfig;
  x: number;
  y: number;
  z: number;
  rotY: number;
  anim: AnimationState;
  zone: IslandZone;
  isHost: boolean;
  chatText?: string;
  chatUntil?: number;
}

export interface RoomSummary {
  id: string;
  name: string;
  code: string;
  isPublic: boolean;
  hostId: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  minigamePhase: 'lobby' | 'countdown' | 'playing' | 'results';
  activeMinigame: MinigameId | null;
}

export interface TreasureSpawn {
  id: string;
  x: number;
  y: number;
  z: number;
  rarity: 'common' | 'rare' | 'chest';
  points: number;
}

export interface BuilderSupplyBlock {
  id: string;
  x: number;
  y: number;
  z: number;
  color: string;
}

export interface MinigameStatePayload {
  phase: 'lobby' | 'countdown' | 'playing' | 'results';
  minigameId: MinigameId | null;
  isRandomSelection?: boolean;
  countdownSec: number;
  timeRemainingSec: number;
  roundNumber: number;
  statusBanner?: string;
  scores: Record<string, number>;
  eliminatedIds: string[];
  finishedIds: string[];
  // Floor Is Lava
  lavaLevel: number;
  vanishedTileIds: number[];
  warningTileIds: number[];
  // Sky Race
  checkpoints: Record<string, number>;
  // Color Chaos
  targetColor: string | null;
  targetColorLabel: string | null;
  colorPhase: 'announce' | 'drop' | 'safe';
  colorRoundSec: number;
  // Treasure Island
  activeTreasures: TreasureSpawn[];
  // Bomb Tag
  bombHolderId: string | null;
  bombFuseSec: number;
  bombMaxFuseSec: number;
  bombDefusePad: { x: number; y: number; z: number } | null;
  // Party Builder
  builderBlueprintId: 'tower' | 'bridge' | 'castle';
  builderBlueprintTitle: string;
  builderTargetCount: number;
  builderPlacedIndices: number[];
  builderHeldColors: Record<string, string | null>;
  builderSupplies: BuilderSupplyBlock[];
  // Results
  results: Array<{
    playerId: string;
    name: string;
    rank: number;
    score: number;
    coinsEarned: number;
    xpEarned: number;
    isTeamWin?: boolean;
  }>;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface RoomInvite {
  id: string;
  fromId: string;
  fromName: string;
  roomCode: string;
  roomName: string;
}

export interface ShopItem {
  id: string;
  name: string;
  category: 'hair' | 'top' | 'bottom' | 'accessory' | 'emblem';
  price: number;
  description: string;
  previewColor: string;
  applyPatch: Partial<AvatarConfig>;
}

export interface GameSettings {
  sfxEnabled: boolean;
  graphicsQuality: 'high' | 'medium';
  cameraSensitivity: number;
  showMobileControls: boolean;
}
