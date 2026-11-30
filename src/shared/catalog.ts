import type { AvatarConfig, IslandZone, MinigameId, ShopItem } from './types.ts';

export interface CharacterPreset {
  id: string;
  name: string;
  tagline: string;
  avatar: AvatarConfig;
}

export const CHARACTER_PRESETS: CharacterPreset[] = [
  {
    id: 'leo_star',
    name: 'Leo',
    tagline: 'Moletom Estrela & Calça Cargo',
    avatar: {
      basePreset: 'leo_star',
      skinColor: '#FFE0C6',
      hairStyle: 'curly_tuft',
      hairColor: '#66402B',
      topStyle: 'hoodie',
      topColor: '#1E222D',
      topEmblem: 'star',
      bottomStyle: 'baggy_cargo',
      bottomColor: '#232834',
      shoeColor: '#FFFFFF',
      accessory: 'none',
      expression: 'neutral',
    },
  },
  {
    id: 'maya_bow',
    name: 'Maya',
    tagline: 'Saia Rosa Pastel & Presilha Estrela',
    avatar: {
      basePreset: 'maya_bow',
      skinColor: '#FFE6D2',
      hairStyle: 'long_wavy',
      hairColor: '#563322',
      topStyle: 'tee',
      topColor: '#FFFFFF',
      topEmblem: 'bow',
      bottomStyle: 'pleated_skirt',
      bottomColor: '#F9A8D4',
      shoeColor: '#F472B6',
      accessory: 'star_clip',
      expression: 'neutral',
    },
  },
  {
    id: 'noah_crown',
    name: 'Noah',
    tagline: 'Moletom Azul Céu & Cabelo Dourado',
    avatar: {
      basePreset: 'noah_crown',
      skinColor: '#FFE4CC',
      hairStyle: 'fluffy_bob',
      hairColor: '#F6D48A',
      topStyle: 'hoodie',
      topColor: '#7CC4FA',
      topEmblem: 'crown',
      bottomStyle: 'baggy_cargo',
      bottomColor: '#1F2430',
      shoeColor: '#FFFFFF',
      accessory: 'none',
      expression: 'neutral',
    },
  },
  {
    id: 'chloe_beats',
    name: 'Chloe',
    tagline: 'Fones Brancos & Calça Larga',
    avatar: {
      basePreset: 'chloe_beats',
      skinColor: '#FFDEC4',
      hairStyle: 'side_waves',
      hairColor: '#AE7650',
      topStyle: 'hoodie',
      topColor: '#222632',
      topEmblem: 'none',
      bottomStyle: 'wide_sweats',
      bottomColor: '#E2E8F0',
      shoeColor: '#FFFFFF',
      accessory: 'headphones_head',
      expression: 'curious',
    },
  },
  {
    id: 'kai_cap',
    name: 'Kai',
    tagline: 'Boné Invertido & Camiseta Estrela',
    avatar: {
      basePreset: 'kai_cap',
      skinColor: '#F4C9A4',
      hairStyle: 'cap_tuft',
      hairColor: '#72482E',
      topStyle: 'tee',
      topColor: '#FFFFFF',
      topEmblem: 'star',
      bottomStyle: 'baggy_cargo',
      bottomColor: '#262B38',
      shoeColor: '#FFFFFF',
      accessory: 'cap_backwards',
      expression: 'neutral',
    },
  },
  {
    id: 'theo_dj',
    name: 'Theo',
    tagline: 'Fones no Pescoço & Cabelo Cacheado',
    avatar: {
      basePreset: 'theo_dj',
      skinColor: '#FFE0C6',
      hairStyle: 'curly_mop',
      hairColor: '#36282A',
      topStyle: 'hoodie',
      topColor: '#242936',
      topEmblem: 'diamond',
      bottomStyle: 'baggy_cargo',
      bottomColor: '#2E3444',
      shoeColor: '#FFFFFF',
      accessory: 'headphones_neck',
      expression: 'curious',
    },
  },
];

export const SKIN_TONES = [
  '#FDE5D4',
  '#FAD4B8',
  '#EBB994',
  '#D49A72',
  '#A66E4E',
  '#71442D',
];

export const HAIR_COLORS = [
  '#2C2224',
  '#4F3021',
  '#7B4B2F',
  '#A16E4B',
  '#F3D08A',
  '#F472B6',
  '#60A5FA',
  '#34D399',
];

export const CLOTH_COLORS = [
  '#1E222D',
  '#7CC4FA',
  '#F472B6',
  '#34D399',
  '#FBBF24',
  '#FB7185',
  '#A78BFA',
  '#FFFDF7',
  '#E2E8F0',
];

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: 'hoodie_sky_crown',
    name: 'Moletom Coroa Celeste',
    category: 'top',
    price: 80,
    description: 'Moletom oversized azul-céu com emblema de coroa.',
    previewColor: '#7CC4FA',
    applyPatch: { topStyle: 'hoodie', topColor: '#7CC4FA', topEmblem: 'crown' },
  },
  {
    id: 'hoodie_coral_star',
    name: 'Moletom Coral Estrela',
    category: 'top',
    price: 110,
    description: 'Moletom vibrante coral com estrela bordada.',
    previewColor: '#FB7185',
    applyPatch: { topStyle: 'hoodie', topColor: '#FB7185', topEmblem: 'star' },
  },
  {
    id: 'jacket_mint',
    name: 'Jaqueta Menta Urbana',
    category: 'top',
    price: 140,
    description: 'Jaqueta leve estilizada com corte moderno.',
    previewColor: '#34D399',
    applyPatch: { topStyle: 'jacket', topColor: '#34D399', topEmblem: 'diamond' },
  },
  {
    id: 'skirt_pastel_pink',
    name: 'Saia Pregueada Rosa',
    category: 'bottom',
    price: 90,
    description: 'Saia estilizada clássica com pregas suaves.',
    previewColor: '#F9A8D4',
    applyPatch: { bottomStyle: 'pleated_skirt', bottomColor: '#F9A8D4' },
  },
  {
    id: 'sweats_cloud',
    name: 'Calça Nuvem Conforto',
    category: 'bottom',
    price: 95,
    description: 'Calça larga macia perfeita para explorar a ilha.',
    previewColor: '#E2E8F0',
    applyPatch: { bottomStyle: 'wide_sweats', bottomColor: '#E2E8F0' },
  },
  {
    id: 'acc_headphones_head',
    name: 'Headset Studio Branco',
    category: 'accessory',
    price: 150,
    description: 'Fones acolchoados para curtir a ilha com estilo.',
    previewColor: '#F8FAFC',
    applyPatch: { accessory: 'headphones_head' },
  },
  {
    id: 'acc_headphones_neck',
    name: 'Fones DJ no Pescoço',
    category: 'accessory',
    price: 130,
    description: 'Visual descolado com fones apoiados no pescoço.',
    previewColor: '#334155',
    applyPatch: { accessory: 'headphones_neck' },
  },
  {
    id: 'acc_cap_backwards',
    name: 'Boné Invertido Clássico',
    category: 'accessory',
    price: 120,
    description: 'Boné virado para trás com ajuste esportivo.',
    previewColor: '#38BDF8',
    applyPatch: { accessory: 'cap_backwards', hairStyle: 'cap_tuft' },
  },
  {
    id: 'acc_star_clip',
    name: 'Presilha Estrela Brilhante',
    category: 'accessory',
    price: 60,
    description: 'Detalhe delicado em formato de estrela no cabelo.',
    previewColor: '#FDE047',
    applyPatch: { accessory: 'star_clip' },
  },
  {
    id: 'acc_backpack',
    name: 'Mochila Aventureiro',
    category: 'accessory',
    price: 175,
    description: 'Mochila compacta para guardar tesouros da ilha.',
    previewColor: '#F59E0B',
    applyPatch: { accessory: 'backpack' },
  },
];

export interface FishSpeciesDef {
  id: string;
  name: string;
  rarity: 'Comum' | 'Incomum' | 'Raro' | 'Lendário';
  color: string;
  baseCoins: number;
  minKg: number;
  maxKg: number;
  chanceWeight: number;
}

export const FISH_SPECIES: FishSpeciesDef[] = [
  {
    id: 'carp_sky',
    name: 'Carpa Celeste',
    rarity: 'Comum',
    color: '#38BDF8',
    baseCoins: 18,
    minKg: 0.6,
    maxKg: 2.1,
    chanceWeight: 42,
  },
  {
    id: 'tetra_coral',
    name: 'Tetra Coral',
    rarity: 'Comum',
    color: '#FB7185',
    baseCoins: 22,
    minKg: 0.3,
    maxKg: 1.2,
    chanceWeight: 32,
  },
  {
    id: 'perch_mint',
    name: 'Perca Esmeralda',
    rarity: 'Incomum',
    color: '#34D399',
    baseCoins: 40,
    minKg: 1.2,
    maxKg: 3.8,
    chanceWeight: 16,
  },
  {
    id: 'koi_sunset',
    name: 'Koi Pôr-do-Sol',
    rarity: 'Raro',
    color: '#F59E0B',
    baseCoins: 85,
    minKg: 2.0,
    maxKg: 5.5,
    chanceWeight: 7,
  },
  {
    id: 'angel_prism',
    name: 'Peixe-Anjo Prisma',
    rarity: 'Raro',
    color: '#A78BFA',
    baseCoins: 110,
    minKg: 1.4,
    maxKg: 3.9,
    chanceWeight: 2,
  },
  {
    id: 'dragon_cloud',
    name: 'Dragão das Nuvens',
    rarity: 'Lendário',
    color: '#FACC15',
    baseCoins: 250,
    minKg: 6.5,
    maxKg: 14.0,
    chanceWeight: 1,
  },
];

export interface MinigameDef {
  id: MinigameId;
  title: string;
  subtitle: string;
  rules: string;
  durationSec: number;
  rewardWin: number;
  rewardParticipate: number;
  isCooperative?: boolean;
  accentColor: string;
  spawnPos: { x: number; y: number; z: number };
}

export const COLOR_CHAOS_COLORS = [
  { id: 'coral', label: 'Vermelho Coral', hex: '#FB7185' },
  { id: 'sky', label: 'Azul Celeste', hex: '#38BDF8' },
  { id: 'sun', label: 'Amarelo Sol', hex: '#FACC15' },
  { id: 'mint', label: 'Verde Menta', hex: '#34D399' },
] as const;

export const BUILDER_BLUEPRINTS: Array<{
  id: 'tower' | 'bridge' | 'castle';
  title: string;
  slots: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; color: string }>;
}> = [
  {
    id: 'tower',
    title: 'Torre Arco-Íris',
    slots: [
      { x: -115, y: 12.6, z: 75, sx: 3.4, sy: 1.2, sz: 3.4, color: '#FB7185' },
      { x: -115, y: 13.8, z: 75, sx: 3.0, sy: 1.2, sz: 3.0, color: '#F97316' },
      { x: -115, y: 15.0, z: 75, sx: 2.6, sy: 1.2, sz: 2.6, color: '#FACC15' },
      { x: -115, y: 16.2, z: 75, sx: 2.2, sy: 1.2, sz: 2.2, color: '#34D399' },
      { x: -115, y: 17.4, z: 75, sx: 1.8, sy: 1.2, sz: 1.8, color: '#38BDF8' },
      { x: -115, y: 18.6, z: 75, sx: 1.4, sy: 1.3, sz: 1.4, color: '#A78BFA' },
    ],
  },
  {
    id: 'bridge',
    title: 'Ponte Celeste',
    slots: [
      { x: -120, y: 12.6, z: 75, sx: 2.2, sy: 1.2, sz: 2.8, color: '#38BDF8' },
      { x: -117.5, y: 13.1, z: 75, sx: 2.4, sy: 0.9, sz: 2.8, color: '#7DD3FC' },
      { x: -115, y: 13.5, z: 75, sx: 2.4, sy: 0.9, sz: 2.8, color: '#FACC15' },
      { x: -112.5, y: 13.1, z: 75, sx: 2.4, sy: 0.9, sz: 2.8, color: '#7DD3FC' },
      { x: -110, y: 12.6, z: 75, sx: 2.2, sy: 1.2, sz: 2.8, color: '#38BDF8' },
      { x: -115, y: 14.5, z: 75, sx: 1.6, sy: 1.0, sz: 2.8, color: '#F472B6' },
    ],
  },
  {
    id: 'castle',
    title: 'Castelo da Festa',
    slots: [
      { x: -117.2, y: 12.8, z: 73, sx: 1.9, sy: 1.6, sz: 1.9, color: '#F472B6' },
      { x: -112.8, y: 12.8, z: 73, sx: 1.9, sy: 1.6, sz: 1.9, color: '#F472B6' },
      { x: -117.2, y: 12.8, z: 77, sx: 1.9, sy: 1.6, sz: 1.9, color: '#A78BFA' },
      { x: -112.8, y: 12.8, z: 77, sx: 1.9, sy: 1.6, sz: 1.9, color: '#A78BFA' },
      { x: -115, y: 12.8, z: 75, sx: 2.6, sy: 1.6, sz: 2.6, color: '#38BDF8' },
      { x: -115, y: 14.3, z: 75, sx: 2.0, sy: 1.4, sz: 2.0, color: '#FACC15' },
    ],
  },
];

export const MINIGAMES: MinigameDef[] = [
  {
    id: 'floor_lava',
    title: 'Floor Is Lava',
    subtitle: 'Escale plataformas antes que a lava suba!',
    rules: 'A lava sobe continuamente na caldeira vulcânica. Salte pelas plataformas móveis e fuja dos pisos que piscam e desaparecem!',
    durationSec: 50,
    rewardWin: 110,
    rewardParticipate: 35,
    accentColor: '#F97316',
    spawnPos: { x: 115, y: 12.6, z: -70 },
  },
  {
    id: 'sky_race',
    title: 'Sky Race',
    subtitle: 'Pista nas nuvens com rampas e propulsores!',
    rules: 'Atravessa rampas, painéis turbo, obstáculos giratórios e checkpoints até cruzar o arco de chegada.',
    durationSec: 65,
    rewardWin: 120,
    rewardParticipate: 38,
    accentColor: '#0EA5E9',
    spawnPos: { x: 115, y: 12.4, z: 0 },
  },
  {
    id: 'color_chaos',
    title: 'Color Chaos',
    subtitle: 'Corra para a cor certa antes que tudo caia!',
    rules: 'Fique atento à cor anunciada em cada rodada cada vez mais rápida. Quem não estiver na cor segura cai nas nuvens!',
    durationSec: 55,
    rewardWin: 115,
    rewardParticipate: 35,
    accentColor: '#EC4899',
    spawnPos: { x: 115, y: 12.4, z: 75 },
  },
  {
    id: 'treasure_island',
    title: 'Treasure Island',
    subtitle: 'Explore ruínas, cavernas e baús secretos!',
    rules: 'Explore a ilha tropical escondida entre palmeiras, ruínas e caverna de cristal coletando moedas, gemas raras e baús!',
    durationSec: 55,
    rewardWin: 115,
    rewardParticipate: 38,
    accentColor: '#EAB308',
    spawnPos: { x: -115, y: 12.4, z: -60 },
  },
  {
    id: 'bomb_tag',
    title: 'Bomb Tag',
    subtitle: 'Passe a bomba cartunesca antes do estouro!',
    rules: 'Aproxime-se de outro jogador (ou do painel desarmador quando jogar sozinho) para passar a bomba antes que o pavio acabe!',
    durationSec: 50,
    rewardWin: 120,
    rewardParticipate: 36,
    accentColor: '#EF4444',
    spawnPos: { x: -115, y: 12.4, z: 0 },
  },
  {
    id: 'party_builder',
    title: 'Party Builder',
    subtitle: 'Construam estruturas juntos antes do tempo!',
    rules: 'Pegue blocos coloridos nas caixas ao redor e leve até o pedestal central para completar torres, pontes e castelos em equipe!',
    durationSec: 60,
    rewardWin: 105,
    rewardParticipate: 40,
    isCooperative: true,
    accentColor: '#10B981',
    spawnPos: { x: -115, y: 12.4, z: 85 },
  },
];

export const ISLAND_ZONES: Array<{
  id: IslandZone;
  label: string;
  pos: { x: number; y: number; z: number };
}> = [
  { id: 'plaza', label: 'Praça Central', pos: { x: 0, y: 0.2, z: 4 } },
  { id: 'river', label: 'Rio & Pesca', pos: { x: -16, y: 0.2, z: 12 } },
  { id: 'painting', label: 'Ateliê de Pintura', pos: { x: 18, y: 0.2, z: 10 } },
  { id: 'portal', label: 'Portal dos Minijogos', pos: { x: 0, y: 0.2, z: -22 } },
  { id: 'grotto', label: 'Gruta Secreta', pos: { x: 26, y: 1.6, z: -24 } },
];

export function xpForLevel(level: number): number {
  return 100 + (level - 1) * 65;
}
