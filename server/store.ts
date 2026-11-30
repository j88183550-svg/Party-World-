import fs from 'fs';
import path from 'path';
import { CHARACTER_PRESETS, FISH_SPECIES, SHOP_ITEMS, xpForLevel } from '../src/shared/catalog.ts';
import type {
  AvatarConfig,
  FishCatch,
  MatchHistoryEntry,
  MinigameId,
  PaintingRecord,
  PlayerProfile,
  PlayerStats,
} from '../src/shared/types.ts';

interface DatabaseSchema {
  profiles: Record<string, PlayerProfile>;
  paintings: PaintingRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'partyworld-db.json');

const BAD_WORDS = ['idiota', 'burro', 'palavrao', 'spam', 'hack'];

export function sanitizeText(input: string, maxLen = 120): string {
  let clean = String(input || '').replace(/[<>]/g, '').trim().slice(0, maxLen);
  for (const word of BAD_WORDS) {
    const regex = new RegExp(word, 'gi');
    clean = clean.replace(regex, '***');
  }
  return clean;
}

function defaultStats(): PlayerStats {
  return {
    matchesPlayed: 0,
    wins: 0,
    teamWins: 0,
    bestStreak: 0,
    currentStreak: 0,
    totalMinigameCoins: 0,
  };
}

function createStarterPaintings(): PaintingRecord[] {
  const svg1 = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="192"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#7dd3fc"/><stop offset="100%" stop-color="#fef08a"/></linearGradient></defs><rect width="256" height="192" fill="url(#g)"/><circle cx="195" cy="52" r="24" fill="#fde047"/><path d="M0 140 Q64 115 128 140 T256 135 L256 192 L0 192 Z" fill="#4ade80"/><path d="M75 135 Q128 100 180 135 Z" fill="#38bdf8"/></svg>`;
  const svg2 = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="192"><rect width="256" height="192" fill="#fdf2f8"/><circle cx="128" cy="96" r="56" fill="#f9a8d4"/><circle cx="108" cy="86" r="8" fill="#1e293b"/><circle cx="148" cy="86" r="8" fill="#1e293b"/><path d="M108 114 Q128 130 148 114" stroke="#1e293b" stroke-width="6" fill="none" stroke-linecap="round"/></svg>`;
  return [
    {
      id: 'starter_island',
      authorId: 'system_artist',
      authorName: 'Maya',
      title: 'Cachoeira do Sol',
      dataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(svg1)}`,
      shared: true,
      likes: 12,
      createdAt: Date.now() - 86400000,
    },
    {
      id: 'starter_smile',
      authorId: 'system_artist',
      authorName: 'Leo',
      title: 'Amigo Feliz',
      dataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(svg2)}`,
      shared: true,
      likes: 9,
      createdAt: Date.now() - 43200000,
    },
  ];
}

class GameStore {
  private db: DatabaseSchema;

  constructor() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        this.db = JSON.parse(raw) as DatabaseSchema;
        if (!this.db.profiles) this.db.profiles = {};
        if (!this.db.paintings) this.db.paintings = createStarterPaintings();
      } catch {
        this.db = { profiles: {}, paintings: createStarterPaintings() };
      }
    } else {
      this.db = { profiles: {}, paintings: createStarterPaintings() };
      this.save();
    }
  }

  private save(): void {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.db, null, 2), 'utf-8');
    } catch (err) {
      console.error('Erro ao salvar banco Party World:', err);
    }
  }

  private ensureProfileFields(profile: PlayerProfile): PlayerProfile {
    if (!profile.stats) profile.stats = defaultStats();
    if (!Array.isArray(profile.matchHistory)) profile.matchHistory = [];
    if (!Array.isArray(profile.discoveredSecrets)) profile.discoveredSecrets = [];
    if (!Array.isArray(profile.friends)) profile.friends = [];
    if (!Array.isArray(profile.fishInventory)) profile.fishInventory = [];
    if (!Array.isArray(profile.ownedItems)) profile.ownedItems = [];
    return profile;
  }

  getOrCreateProfile(playerId: string, preferredName?: string): PlayerProfile {
    const id = sanitizeText(playerId, 48) || `player_${Date.now()}`;
    if (!this.db.profiles[id]) {
      const preset = CHARACTER_PRESETS[0].avatar;
      this.db.profiles[id] = {
        id,
        name: sanitizeText(preferredName || `Explorador_${id.slice(-4)}`, 20),
        level: 1,
        xp: 0,
        coins: 180,
        avatar: { ...preset },
        ownedItems: ['leo_star', 'maya_bow', 'noah_crown', 'chloe_beats'],
        fishInventory: [],
        friends: [],
        discoveredSecrets: [],
        stats: defaultStats(),
        matchHistory: [],
      };
      this.save();
    }
    return this.ensureProfileFields(this.db.profiles[id]);
  }

  updateProfile(playerId: string, patch: { name?: string; avatar?: AvatarConfig }): PlayerProfile {
    const profile = this.getOrCreateProfile(playerId);
    if (patch.name) {
      const cleanName = sanitizeText(patch.name, 20);
      if (cleanName.length >= 2) profile.name = cleanName;
    }
    if (patch.avatar) {
      profile.avatar = { ...profile.avatar, ...patch.avatar };
    }
    this.save();
    return profile;
  }

  grantReward(playerId: string, coins: number, xp: number): PlayerProfile {
    const profile = this.getOrCreateProfile(playerId);
    profile.coins += Math.max(0, Math.round(coins));
    profile.xp += Math.max(0, Math.round(xp));
    while (profile.xp >= xpForLevel(profile.level)) {
      profile.xp -= xpForLevel(profile.level);
      profile.level += 1;
    }
    this.save();
    return profile;
  }

  recordMinigameOutcome(
    playerId: string,
    opts: {
      minigameId: MinigameId;
      title: string;
      rank: number;
      score: number;
      coinsEarned: number;
      xpEarned: number;
      isWin: boolean;
      isTeamWin?: boolean;
    }
  ): PlayerProfile {
    const profile = this.grantReward(playerId, opts.coinsEarned, opts.xpEarned);
    profile.stats.matchesPlayed += 1;
    profile.stats.totalMinigameCoins += Math.max(0, Math.round(opts.coinsEarned));
    if (opts.isWin) {
      profile.stats.wins += 1;
      profile.stats.currentStreak += 1;
      if (profile.stats.currentStreak > profile.stats.bestStreak) {
        profile.stats.bestStreak = profile.stats.currentStreak;
      }
    } else {
      profile.stats.currentStreak = 0;
    }
    if (opts.isTeamWin) {
      profile.stats.teamWins += 1;
    }

    const entry: MatchHistoryEntry = {
      id: `mh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      minigameId: opts.minigameId,
      title: opts.title,
      rank: opts.rank,
      score: opts.score,
      coinsEarned: opts.coinsEarned,
      isWin: opts.isWin,
      playedAt: Date.now(),
    };
    profile.matchHistory.unshift(entry);
    if (profile.matchHistory.length > 20) {
      profile.matchHistory = profile.matchHistory.slice(0, 20);
    }
    this.save();
    return profile;
  }

  buyShopItem(playerId: string, itemId: string): { ok: boolean; error?: string; profile: PlayerProfile } {
    const profile = this.getOrCreateProfile(playerId);
    const item = SHOP_ITEMS.find((s) => s.id === itemId);
    if (!item) {
      return { ok: false, error: 'Item não encontrado.', profile };
    }
    if (profile.ownedItems.includes(item.id)) {
      profile.avatar = { ...profile.avatar, ...item.applyPatch };
      this.save();
      return { ok: true, profile };
    }
    if (profile.coins < item.price) {
      return { ok: false, error: 'Moedas insuficientes!', profile };
    }
    profile.coins -= item.price;
    profile.ownedItems.push(item.id);
    profile.avatar = { ...profile.avatar, ...item.applyPatch };
    this.save();
    return { ok: true, profile };
  }

  rollAndSaveFish(playerId: string): { fish: FishCatch; profile: PlayerProfile } {
    const totalWeight = FISH_SPECIES.reduce((acc, s) => acc + s.chanceWeight, 0);
    let roll = Math.random() * totalWeight;
    let chosen = FISH_SPECIES[0];
    for (const species of FISH_SPECIES) {
      roll -= species.chanceWeight;
      if (roll <= 0) {
        chosen = species;
        break;
      }
    }
    const weightKg = Number(
      (chosen.minKg + Math.random() * (chosen.maxKg - chosen.minKg)).toFixed(2)
    );
    const fish: FishCatch = {
      id: `fish_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      speciesId: chosen.id,
      name: chosen.name,
      rarity: chosen.rarity,
      weightKg,
      valueCoins: Math.round(chosen.baseCoins + weightKg * 4),
      caughtAt: Date.now(),
    };
    const profile = this.getOrCreateProfile(playerId);
    profile.fishInventory.unshift(fish);
    if (profile.fishInventory.length > 60) {
      profile.fishInventory = profile.fishInventory.slice(0, 60);
    }
    this.grantReward(playerId, fish.valueCoins, 18);
    return { fish, profile };
  }

  addFriend(playerId: string, friendId: string): PlayerProfile {
    const profile = this.getOrCreateProfile(playerId);
    const other = this.db.profiles[friendId];
    if (other && friendId !== playerId && !profile.friends.includes(friendId)) {
      profile.friends.push(friendId);
      if (!other.friends.includes(playerId)) {
        other.friends.push(playerId);
      }
      this.save();
    }
    return profile;
  }

  discoverSecret(playerId: string, secretId: string): { isNew: boolean; profile: PlayerProfile } {
    const profile = this.getOrCreateProfile(playerId);
    if (profile.discoveredSecrets.includes(secretId)) {
      return { isNew: false, profile };
    }
    profile.discoveredSecrets.push(secretId);
    this.grantReward(playerId, 75, 45);
    return { isNew: true, profile };
  }

  getPaintings(playerId?: string): PaintingRecord[] {
    return this.db.paintings
      .filter((p) => p.shared || (playerId && p.authorId === playerId))
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 24);
  }

  savePainting(
    playerId: string,
    title: string,
    dataUrl: string,
    shared: boolean
  ): { ok: boolean; error?: string; painting?: PaintingRecord } {
    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      return { ok: false, error: 'Imagem inválida.' };
    }
    if (dataUrl.length > 450_000) {
      return { ok: false, error: 'Pintura excede o limite de tamanho.' };
    }
    const profile = this.getOrCreateProfile(playerId);
    const cleanTitle = sanitizeText(title || 'Obra na Ilha', 32) || 'Obra na Ilha';
    const painting: PaintingRecord = {
      id: `paint_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      authorId: playerId,
      authorName: profile.name,
      title: cleanTitle,
      dataUrl,
      shared: Boolean(shared),
      likes: 0,
      createdAt: Date.now(),
    };
    this.db.paintings.unshift(painting);
    if (this.db.paintings.length > 80) {
      this.db.paintings = this.db.paintings.slice(0, 80);
    }
    this.grantReward(playerId, 15, 20);
    return { ok: true, painting };
  }

  likePainting(paintingId: string): PaintingRecord | null {
    const target = this.db.paintings.find((p) => p.id === paintingId);
    if (!target) return null;
    target.likes += 1;
    this.save();
    return target;
  }

  getFriendsDetails(playerId: string, onlineLookup: Map<string, string>): Array<{
    id: string;
    name: string;
    online: boolean;
    roomCode?: string;
  }> {
    const profile = this.getOrCreateProfile(playerId);
    return profile.friends
      .map((fid) => {
        const fp = this.db.profiles[fid];
        if (!fp) return null;
        return {
          id: fid,
          name: fp.name,
          online: onlineLookup.has(fid),
          roomCode: onlineLookup.get(fid),
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }
}

export const gameStore = new GameStore();
