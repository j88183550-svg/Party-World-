import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Code2,
  Coins,
  Compass,
  Crown,
  DoorOpen,
  Eye,
  EyeOff,
  Fish,
  Gamepad2,
  Hand,
  MessageCircle,
  Music,
  Palette,
  Send,
  Settings,
  ShoppingBag,
  Sparkles,
  Trophy,
  User,
} from 'lucide-react';
import { CharacterCreatorModal } from './components/CharacterCreatorModal.tsx';
import { FishingPanel } from './components/FishingPanel.tsx';
import { MainMenuOverlay } from './components/MainMenuOverlay.tsx';
import { MinigamesModal } from './components/MinigamesModal.tsx';
import { MobileControls } from './components/MobileControls.tsx';
import { PaintingModal } from './components/PaintingModal.tsx';
import { RoomsAndFriendsModal } from './components/RoomsAndFriendsModal.tsx';
import { SettingsAndStudioModal } from './components/SettingsAndStudioModal.tsx';
import { ShopAndInventoryModal } from './components/ShopAndInventoryModal.tsx';
import { PartyWorldEngine, type ContextPrompt, type ProjectedLabel } from './game/PartyWorldEngine.ts';
import { soundEngine } from './game/sound.ts';
import { CHARACTER_PRESETS, ISLAND_ZONES, MINIGAMES, xpForLevel } from './shared/catalog.ts';
import type {
  AnimationState,
  AvatarConfig,
  ChatMessage,
  FishCatch,
  FriendEntry,
  GameSettings,
  IslandZone,
  MinigameId,
  MinigameStatePayload,
  PaintingRecord,
  PlayerProfile,
  RemotePlayerState,
  RoomInvite,
  RoomSummary,
} from './shared/types.ts';

function getOrCreatePlayerId(): string {
  const key = 'party_world_player_id';
  let id = localStorage.getItem(key);
  if (!id) {
    id = `pw_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    localStorage.setItem(key, id);
  }
  return id;
}

type ModalType =
  | null
  | 'creator'
  | 'rooms'
  | 'minigames'
  | 'painting'
  | 'shop'
  | 'settings'
  | 'studio';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PartyWorldEngine | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const playerIdRef = useRef<string>(getOrCreatePlayerId());

  const [inMenu, setInMenu] = useState(true);
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [fishingOpen, setFishingOpen] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [chatOpen, setChatOpen] = useState(true);
  const [teleportOpen, setTeleportOpen] = useState(false);

  const [profile, setProfile] = useState<PlayerProfile>({
    id: playerIdRef.current,
    name: 'Explorador',
    level: 1,
    xp: 0,
    coins: 180,
    avatar: CHARACTER_PRESETS[0].avatar,
    ownedItems: ['leo_star', 'maya_bow'],
    fishInventory: [],
    friends: [],
    discoveredSecrets: [],
    stats: {
      matchesPlayed: 0,
      wins: 0,
      teamWins: 0,
      bestStreak: 0,
      currentStreak: 0,
      totalMinigameCoins: 0,
    },
    matchHistory: [],
  });

  const [settings, setSettings] = useState<GameSettings>(() => ({
    sfxEnabled: true,
    graphicsQuality: 'high',
    cameraSensitivity: 1,
    showMobileControls: typeof window !== 'undefined' && window.innerWidth < 768,
  }));

  const [currentRoom, setCurrentRoom] = useState<RoomSummary | null>(null);
  const [roomPlayers, setRoomPlayers] = useState<RemotePlayerState[]>([]);
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [paintings, setPaintings] = useState<PaintingRecord[]>([]);
  const [minigameState, setMinigameState] = useState<MinigameStatePayload | null>(null);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [contextPrompt, setContextPrompt] = useState<ContextPrompt>(null);
  const [currentZone, setCurrentZone] = useState<IslandZone>('plaza');
  const [toast, setToast] = useState<string | null>(null);
  const [coinDelta, setCoinDelta] = useState<number | null>(null);
  const prevCoinsRef = useRef<number | null>(null);
  const [pendingInvite, setPendingInvite] = useState<RoomInvite | null>(null);

  useEffect(() => {
    if (prevCoinsRef.current !== null && profile.coins > prevCoinsRef.current) {
      const diff = profile.coins - prevCoinsRef.current;
      setCoinDelta(diff);
      const t = window.setTimeout(() => setCoinDelta(null), 1800);
      prevCoinsRef.current = profile.coins;
      return () => window.clearTimeout(t);
    }
    prevCoinsRef.current = profile.coins;
  }, [profile.coins]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  const sendWs = useCallback((type: string, payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, payload }));
    }
  }, []);

  // Load initial profile + paintings + friends
  useEffect(() => {
    const pid = playerIdRef.current;
    fetch(`/api/profile/${encodeURIComponent(pid)}`)
      .then((r) => r.json())
      .then((data: { profile: PlayerProfile }) => {
        if (data.profile) {
          setProfile(data.profile);
          engineRef.current?.setLocalIdentity(data.profile.id, data.profile.name, data.profile.level);
          engineRef.current?.updateLocalAvatar(data.profile.avatar);
        }
      })
      .catch(() => {});

    fetch(`/api/friends/${encodeURIComponent(pid)}`)
      .then((r) => r.json())
      .then((data: { friends: FriendEntry[] }) => {
        if (data.friends) setFriends(data.friends);
      })
      .catch(() => {});
  }, []);

  // Mount Three.js World Engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new PartyWorldEngine(mount, profile.avatar, {
      onMoveSync: (state) => {
        sendWs('move', state);
      },
      onPromptChange: (prompt) => {
        setContextPrompt(prompt);
      },
      onZoneChange: (zone) => {
        setCurrentZone(zone);
      },
      onLabelsUpdate: (nextLabels) => {
        setLabels(nextLabels);
      },
      onMinigameAction: (action, targetId, checkpointIndex) => {
        sendWs('minigame_action', { action, targetId, checkpointIndex });
      },
      onSecretDiscovered: async (secretId) => {
        const res = await fetch('/api/secret/discover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playerId: playerIdRef.current, secretId }),
        });
        const data = await res.json();
        if (data.profile) setProfile(data.profile);
        if (data.isNew) {
          soundEngine.playVictory();
          showToast('Você descobriu a Gruta Secreta dos Cristais! +75 moedas e +45 XP!');
        }
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // WebSocket Real-Time Multiplayer Connection
  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(
        `${proto}//${window.location.host}/ws?playerId=${encodeURIComponent(playerIdRef.current)}`
      );
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as { type: string; payload: any };
          switch (msg.type) {
            case 'room_joined':
              setCurrentRoom(msg.payload.room);
              setRoomPlayers(msg.payload.players || []);
              setChatMessages(msg.payload.chat || []);
              setMinigameState(msg.payload.minigame || null);
              setPaintings(msg.payload.paintings || []);
              engineRef.current?.syncRoomPlayers(msg.payload.players || []);
              engineRef.current?.updateGallery(msg.payload.paintings || []);
              engineRef.current?.setMinigameState(msg.payload.minigame);
              break;
            case 'room_updated':
              setCurrentRoom(msg.payload);
              break;
            case 'player_joined':
              setRoomPlayers((prev) => {
                if (prev.some((p) => p.id === msg.payload.id)) return prev;
                return [...prev, msg.payload];
              });
              engineRef.current?.upsertRemotePlayer(msg.payload);
              break;
            case 'player_updated':
              setRoomPlayers((prev) =>
                prev.map((p) => (p.id === msg.payload.id ? msg.payload : p))
              );
              engineRef.current?.upsertRemotePlayer(msg.payload);
              break;
            case 'player_left':
              setRoomPlayers((prev) => prev.filter((p) => p.id !== msg.payload.playerId));
              engineRef.current?.removeRemotePlayer(msg.payload.playerId);
              break;
            case 'player_moved':
              engineRef.current?.applyRemoteMove(msg.payload);
              break;
            case 'chat_message':
              setChatMessages((prev) => [...prev.slice(-40), msg.payload]);
              engineRef.current?.showChatBubble(msg.payload.senderId, msg.payload.text);
              break;
            case 'gallery_updated':
              setPaintings(msg.payload || []);
              engineRef.current?.updateGallery(msg.payload || []);
              break;
            case 'minigame_state':
              setMinigameState(msg.payload);
              engineRef.current?.setMinigameState(msg.payload);
              if (msg.payload?.phase === 'countdown') {
                soundEngine.playCountdown(msg.payload.countdownSec <= 1);
              }
              break;
            case 'profile_updated':
              setProfile(msg.payload);
              engineRef.current?.setLocalIdentity(msg.payload.id, msg.payload.name, msg.payload.level);
              break;
            case 'room_invite':
              setPendingInvite(msg.payload);
              break;
            case 'kicked':
            case 'error':
              showToast(msg.payload.message);
              break;
          }
        } catch {
          // ignore malformed packets
        }
      };

      ws.onclose = () => {
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [showToast]);

  // Keyboard shortcuts for contextual interactions (F fish, E paint/portal)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (inMenu || activeModal) return;
      if (document.activeElement?.tagName === 'INPUT') return;

      if (e.code === 'KeyF' && contextPrompt?.type === 'fish') {
        setFishingOpen(true);
      } else if (e.code === 'KeyE') {
        if (contextPrompt?.type === 'paint') setActiveModal('painting');
        else if (contextPrompt?.type === 'portal') setActiveModal('minigames');
      } else if (e.code === 'KeyH') {
        setHudHidden((h) => !h);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inMenu, activeModal, contextPrompt]);

  const handlePlay = () => {
    soundEngine.playClick();
    setInMenu(false);
    engineRef.current?.setMenuOrbitMode(false);
  };

  const handleSaveProfile = async (name: string, avatar: AvatarConfig) => {
    const res = await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: playerIdRef.current, name, avatar }),
    });
    const data = await res.json();
    if (data.profile) {
      setProfile(data.profile);
      engineRef.current?.setLocalIdentity(data.profile.id, data.profile.name, data.profile.level);
      engineRef.current?.updateLocalAvatar(data.profile.avatar);
      sendWs('profile_updated', {});
      showToast('Personagem salvo!');
    }
    setActiveModal(null);
  };

  const handleBuyOrEquip = async (itemId: string) => {
    const res = await fetch('/api/shop/buy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: playerIdRef.current, itemId }),
    });
    const data = await res.json();
    if (data.profile) {
      setProfile(data.profile);
      engineRef.current?.updateLocalAvatar(data.profile.avatar);
      sendWs('profile_updated', {});
    }
    return { ok: Boolean(data.ok), error: data.error };
  };

  const handleCatchFish = async (): Promise<FishCatch | null> => {
    const res = await fetch('/api/fishing/catch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: playerIdRef.current }),
    });
    const data = await res.json();
    if (data.profile) setProfile(data.profile);
    return data.fish || null;
  };

  const handleSavePainting = async (title: string, dataUrl: string, shared: boolean) => {
    const res = await fetch('/api/paintings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: playerIdRef.current, title, dataUrl, shared }),
    });
    const data = await res.json();
    if (data.profile) setProfile(data.profile);
    if (data.painting) {
      setPaintings((prev) => [data.painting, ...prev]);
      showToast('Pintura salva na galeria! +15 moedas');
    }
  };

  const handleLikePainting = async (id: string) => {
    const res = await fetch(`/api/paintings/${encodeURIComponent(id)}/like`, { method: 'POST' });
    const data = await res.json();
    if (data.painting) {
      setPaintings((prev) => prev.map((p) => (p.id === id ? data.painting : p)));
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    sendWs('chat', { text: chatInput });
    setChatInput('');
  };

  const triggerEmote = (anim: AnimationState) => {
    soundEngine.playClick();
    engineRef.current?.playEmote(anim, anim === 'sit' || anim === 'dance' ? 6000 : 2400);
  };

  const xpNeeded = xpForLevel(profile.level);
  const xpPercent = Math.min(100, Math.round((profile.xp / xpNeeded) * 100));
  const isHost = currentRoom?.hostId === profile.id;
  const currentZoneLabel = ISLAND_ZONES.find((z) => z.id === currentZone)?.label || 'Arena de Minijogo';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-sky-300">
      {/* Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Projected 3D Player Nameplates & Chat Bubbles */}
      {!inMenu && !hudHidden && (
        <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
          {labels.map((lbl) => (
            <div
              key={lbl.id}
              style={{ transform: `translate(${lbl.x}px, ${lbl.y}px) translate(-50%, -100%)` }}
              className="absolute top-0 left-0 flex flex-col items-center gap-1"
            >
              {lbl.chatText && (
                <div className="max-w-[180px] px-2.5 py-1 rounded-xl bg-white text-slate-900 text-xs font-semibold shadow-md border border-sky-200 text-center break-words">
                  {lbl.chatText}
                </div>
              )}
              <div className="px-2.5 py-0.5 rounded-lg bg-slate-950/75 text-white text-[11px] font-bold flex items-center gap-1 whitespace-nowrap">
                {lbl.isHost && <Crown className="w-3 h-3 text-amber-400" />}
                <span>{lbl.name}</span>
                <span className="text-sky-300 font-mono-num">Nv.{lbl.level}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Main Menu */}
      {inMenu && (
        <MainMenuOverlay
          profile={profile}
          onlineCount={roomPlayers.length || 1}
          onPlay={handlePlay}
          onOpenCreator={() => setActiveModal('creator')}
          onOpenRooms={() => setActiveModal('rooms')}
          onOpenStudioKit={() => setActiveModal('studio')}
        />
      )}

      {/* In-Game HUD */}
      {!inMenu && (
        <>
          {/* Top-Left Player Status Card */}
          {!hudHidden && (
            <div className="fixed top-4 left-4 z-20 flex flex-col gap-1.5">
              <div className="relative bg-white/95 rounded-2xl shadow-[0_5px_0_rgba(14,116,144,0.2),0_12px_22px_rgba(15,23,42,0.16)] border-2 border-sky-200 px-4 py-2.5 flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-display font-bold text-lg shadow-inner border border-black/10 shrink-0"
                  style={{ backgroundColor: profile.avatar.topColor }}
                >
                  {profile.name[0]?.toUpperCase()}
                </div>
                <div className="min-w-[140px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-sm text-slate-900 truncate max-w-[115px]">
                      {profile.name}
                    </span>
                    <span className="text-xs font-mono-num font-bold text-sky-600">
                      Nv. {profile.level}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden my-1">
                    <div
                      className="h-full bg-gradient-to-r from-sky-400 to-indigo-500 transition-all duration-300"
                      style={{ width: `${xpPercent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono-num">
                    <span className="font-bold text-amber-600 flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5" />
                      {profile.coins}
                    </span>
                    <span className="text-slate-500 truncate max-w-[140px]">
                      {currentRoom?.code || 'PARTY1'} · {currentZoneLabel}
                    </span>
                  </div>
                </div>

                {coinDelta !== null && (
                  <div className="coin-delta pointer-events-none absolute -bottom-6 left-16 px-2.5 py-0.5 rounded-lg bg-amber-400 text-slate-950 font-mono-num text-xs font-extrabold shadow">
                    +{coinDelta} moedas
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Top-Right Compact Game Menu Bar */}
          <div className="fixed top-4 right-4 z-20 flex flex-wrap items-center justify-end gap-2">
            {!hudHidden && (
              <>
                <button
                  onClick={() => setActiveModal('minigames')}
                  className="game-btn px-3.5 py-2.5 rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 text-white font-bold text-xs shadow-[0_4px_0_#c2410c,0_8px_16px_rgba(0,0,0,0.2)] flex items-center gap-1.5 cursor-pointer"
                >
                  <Gamepad2 className="w-4 h-4" />
                  <span className="hidden sm:inline">Minijogos</span>
                </button>
                <button
                  onClick={() => setActiveModal('rooms')}
                  className="game-btn px-3.5 py-2.5 rounded-2xl bg-white/95 text-slate-800 font-bold text-xs shadow-[0_4px_0_#cbd5e1] border border-sky-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <DoorOpen className="w-4 h-4 text-sky-500" />
                  <span className="hidden sm:inline">Salas ({roomPlayers.length})</span>
                </button>
                <button
                  onClick={() => setActiveModal('creator')}
                  className="game-btn px-3.5 py-2.5 rounded-2xl bg-white/95 text-slate-800 font-bold text-xs shadow-[0_4px_0_#cbd5e1] border border-sky-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <User className="w-4 h-4 text-indigo-500" />
                  <span className="hidden sm:inline">Avatar</span>
                </button>
                <button
                  onClick={() => setActiveModal('shop')}
                  className="game-btn px-3.5 py-2.5 rounded-2xl bg-white/95 text-slate-800 font-bold text-xs shadow-[0_4px_0_#cbd5e1] border border-sky-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4 text-emerald-500" />
                  <span className="hidden sm:inline">Loja</span>
                </button>
                <button
                  onClick={() => setActiveModal('studio')}
                  className="game-btn px-3 py-2.5 rounded-2xl bg-slate-900 text-white font-bold text-xs shadow-[0_4px_0_#020617] flex items-center gap-1.5 cursor-pointer"
                  title="Scripts Blender & Roblox"
                >
                  <Code2 className="w-4 h-4 text-sky-400" />
                </button>
                <button
                  onClick={() => setActiveModal('settings')}
                  className="game-btn p-2.5 rounded-2xl bg-white/95 text-slate-700 shadow-[0_4px_0_#cbd5e1] border border-sky-200 cursor-pointer"
                  title="Configurações"
                >
                  <Settings className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              onClick={() => setHudHidden((h) => !h)}
              className="game-btn p-2.5 rounded-2xl bg-slate-900/90 text-white shadow-lg cursor-pointer"
              title={hudHidden ? 'Mostrar Interface (H)' : 'Ocultar Interface (H)'}
            >
              {hudHidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>
          </div>

          {/* Minigame Live Match Overlay */}
          {minigameState && minigameState.phase !== 'lobby' && (
            <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-none">
              {minigameState.phase === 'countdown' && (
                <div className="hud-pop px-8 py-4 rounded-3xl bg-slate-950/90 text-white text-center shadow-2xl border-2 border-amber-400">
                  {minigameState.isRandomSelection && (
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-300 mb-0.5">
                      Roleta Aleatória Sorteou:
                    </div>
                  )}
                  <div className="text-sm font-bold text-amber-300">
                    {MINIGAMES.find((m) => m.id === minigameState.minigameId)?.title}
                  </div>
                  <div className="font-display text-5xl font-bold text-white">
                    {minigameState.countdownSec}
                  </div>
                  {minigameState.statusBanner && (
                    <div className="text-xs text-slate-200 mt-1">{minigameState.statusBanner}</div>
                  )}
                </div>
              )}

              {minigameState.phase === 'playing' && (
                <div className="flex flex-col items-center gap-1.5">
                  <div className="px-5 py-2.5 rounded-2xl bg-slate-950/90 text-white shadow-xl border border-slate-700 flex items-center gap-4">
                    <span className="font-display font-bold text-sm text-amber-300">
                      {MINIGAMES.find((m) => m.id === minigameState.minigameId)?.title}
                    </span>
                    <span className="font-mono-num font-bold text-base">
                      {minigameState.timeRemainingSec}s
                    </span>
                    <span className="font-mono-num text-xs text-emerald-300">
                      Pontos: {minigameState.scores[profile.id] || 0}
                    </span>
                  </div>

                  {/* Mode-specific tactical HUD */}
                  {minigameState.minigameId === 'floor_lava' && (
                    <div className="px-4 py-1.5 rounded-xl bg-orange-950/90 text-orange-100 border border-orange-500/60 text-xs font-bold flex items-center gap-3">
                      <span>Lava: {minigameState.lavaLevel.toFixed(1)}m / 16.1m</span>
                      {minigameState.eliminatedIds.includes(profile.id) && (
                        <span className="text-rose-300">Eliminado!</span>
                      )}
                    </div>
                  )}

                  {minigameState.minigameId === 'sky_race' && (
                    <div className="px-4 py-1.5 rounded-xl bg-sky-950/90 text-sky-100 border border-sky-400/60 text-xs font-bold">
                      Checkpoints: {minigameState.checkpoints[profile.id] || 0} / 3
                    </div>
                  )}

                  {minigameState.minigameId === 'color_chaos' && minigameState.targetColor && (
                    <div className="px-4 py-1.5 rounded-xl bg-slate-950/95 text-white border border-slate-600 text-xs font-bold flex items-center gap-2.5 shadow-lg">
                      <span
                        className="w-4 h-4 rounded-md border border-white/80 shrink-0"
                        style={{ backgroundColor: minigameState.targetColor }}
                      />
                      <span>
                        Cor Segura: <strong>{minigameState.targetColorLabel}</strong>
                      </span>
                      <span className="font-mono-num text-amber-300">
                        {minigameState.colorPhase === 'drop'
                          ? 'CAINDO!'
                          : `${minigameState.colorRoundSec}s`}
                      </span>
                    </div>
                  )}

                  {minigameState.minigameId === 'treasure_island' && (
                    <div className="px-4 py-1.5 rounded-xl bg-amber-950/90 text-amber-100 border border-amber-500/60 text-xs font-bold">
                      Tesouros no mapa: {minigameState.activeTreasures.length}
                    </div>
                  )}

                  {minigameState.minigameId === 'bomb_tag' && (
                    <div
                      className={`px-4 py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-3 ${
                        minigameState.bombHolderId === profile.id
                          ? 'bg-rose-600 text-white border-rose-300 animate-pulse'
                          : 'bg-slate-950/90 text-slate-100 border-slate-600'
                      }`}
                    >
                      <span>
                        {minigameState.bombHolderId === profile.id
                          ? 'VOCÊ ESTÁ COM A BOMBA!'
                          : `Com a bomba: ${
                              roomPlayers.find((p) => p.id === minigameState.bombHolderId)?.name ||
                              'Jogador'
                            }`}
                      </span>
                      <span className="font-mono-num text-amber-200">
                        Pavio: {minigameState.bombFuseSec}s
                      </span>
                    </div>
                  )}

                  {minigameState.minigameId === 'party_builder' && (
                    <div className="px-4 py-1.5 rounded-xl bg-emerald-950/90 text-emerald-100 border border-emerald-400/60 text-xs font-bold flex items-center gap-3">
                      <span>
                        {minigameState.builderBlueprintTitle}:{' '}
                        {minigameState.builderPlacedIndices.length}/{minigameState.builderTargetCount}
                      </span>
                      {minigameState.builderHeldColors[profile.id] && (
                        <span className="flex items-center gap-1.5 text-amber-300">
                          <span
                            className="w-3 h-3 rounded-sm border border-white"
                            style={{ backgroundColor: minigameState.builderHeldColors[profile.id]! }}
                          />
                          Leve ao pedestal central!
                        </span>
                      )}
                    </div>
                  )}

                  {minigameState.statusBanner && (
                    <div className="px-3.5 py-1 rounded-xl bg-slate-900/85 text-amber-200 text-[11px] font-semibold">
                      {minigameState.statusBanner}
                    </div>
                  )}
                </div>
              )}

              {minigameState.phase === 'results' && (
                <div className="hud-pop w-80 p-4 rounded-3xl bg-white shadow-2xl border-2 border-amber-300 pointer-events-auto">
                  <div className="flex items-center justify-center gap-2 text-amber-600 font-display font-bold text-lg mb-1">
                    <Trophy className="w-5 h-5" />
                    Resultado da Partida
                  </div>
                  {minigameState.results.some((r) => r.isTeamWin) && (
                    <div className="text-center text-xs font-bold text-emerald-600 mb-2">
                      Vitória Cooperativa da Equipe!
                    </div>
                  )}
                  <div className="space-y-1.5 mt-2">
                    {minigameState.results.map((r) => (
                      <div
                        key={r.playerId}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 text-xs font-bold"
                      >
                        <span className="text-slate-900">
                          #{r.rank} {r.name}
                        </span>
                        <span className="font-mono-num text-amber-600">
                          +{r.coinsEarned} moedas · +{r.xpEarned} XP
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Contextual Interactive Prompt */}
          {!hudHidden && contextPrompt && !fishingOpen && (
            <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-20">
              <button
                onClick={() => {
                  if (contextPrompt.type === 'fish') setFishingOpen(true);
                  else if (contextPrompt.type === 'paint') setActiveModal('painting');
                  else if (contextPrompt.type === 'portal') setActiveModal('minigames');
                }}
                className="hud-pop game-btn px-5 py-2.5 rounded-2xl bg-slate-950/95 text-white font-bold text-sm shadow-[0_5px_0_#92400e,0_14px_24px_rgba(0,0,0,0.3)] border-2 border-amber-400 flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-400" />
                {contextPrompt.label}
              </button>
            </div>
          )}

          {/* Bottom-Left Social Chat */}
          {!hudHidden && (
            <div className="fixed bottom-4 left-4 z-20 w-72 sm:w-80 hidden md:flex flex-col">
              <button
                onClick={() => setChatOpen((o) => !o)}
                className="self-start mb-1 px-3 py-1 rounded-xl bg-slate-950/80 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5 text-sky-400" />
                Chat da Sala
                {chatOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              </button>
              {chatOpen && (
                <div className="bg-slate-950/80 rounded-2xl border border-slate-700/80 p-2.5 shadow-xl flex flex-col gap-2">
                  <div className="max-h-32 overflow-y-auto space-y-1 text-xs pr-1">
                    {chatMessages.map((m) => (
                      <div key={m.id} className={m.system ? 'text-amber-300 font-semibold' : 'text-white/95'}>
                        {!m.system && <strong className="text-sky-300">{m.senderName}: </strong>}
                        <span>{m.text}</span>
                      </div>
                    ))}
                  </div>
                  {/* 1-click quick phrases */}
                  <div className="flex flex-wrap gap-1">
                    {['Oi!', 'Vamos jogar!', 'Bora pescar!', 'GG!'].map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => sendWs('chat', { text: phrase })}
                        className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-sky-200 cursor-pointer"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>
                  <form onSubmit={handleSendChat} className="flex gap-1.5">
                    <input
                      type="text"
                      maxLength={140}
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Escreva uma mensagem..."
                      className="flex-1 px-3 py-1.5 rounded-xl bg-white/15 text-white placeholder-white/50 text-xs focus:outline-none focus:bg-white/25"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1.5 rounded-xl bg-sky-500 text-white cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* Bottom-Center Action, Emote & Teleport Dock */}
          {!hudHidden && (
            <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2">
              {teleportOpen && (
                <div className="hud-pop bg-white rounded-2xl shadow-2xl border-2 border-sky-200 p-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2 max-w-lg">
                  {ISLAND_ZONES.map((z) => {
                    const active = currentZone === z.id;
                    const hint: Record<IslandZone, string> = {
                      plaza: 'Fonte, lojas e praça central',
                      river: 'Cais de madeira e pescaria',
                      painting: 'Ateliê e galeria de quadros',
                      portal: 'Acesso aos 6 minijogos',
                      grotto: 'Caverna secreta com baú',
                      minigame: 'Arenas suspensas nas nuvens',
                    };
                    return (
                      <button
                        key={z.id}
                        onClick={() => {
                          engineRef.current?.teleportToZone(z.id);
                          setTeleportOpen(false);
                        }}
                        className={`text-left px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                          active
                            ? 'bg-sky-500 text-white border-sky-600'
                            : 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-100'
                        }`}
                      >
                        <div>{z.label}</div>
                        <div className={`text-[10px] font-normal truncate ${active ? 'text-sky-100' : 'text-slate-500'}`}>
                          {hint[z.id]}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="bg-white/95 rounded-2xl shadow-[0_5px_0_rgba(14,116,144,0.2),0_12px_24px_rgba(15,23,42,0.18)] border-2 border-sky-200 px-2.5 py-2 flex items-center gap-1.5">
                <button
                  onClick={() => triggerEmote('wave')}
                  className="game-btn px-3 py-2 rounded-xl hover:bg-sky-50 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  title="Acenar"
                >
                  <Hand className="w-4 h-4 text-amber-500" />
                  <span className="hidden sm:inline">Acenar</span>
                </button>
                <button
                  onClick={() => triggerEmote('dance')}
                  className="game-btn px-3 py-2 rounded-xl hover:bg-sky-50 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  title="Dançar"
                >
                  <Music className="w-4 h-4 text-pink-500" />
                  <span className="hidden sm:inline">Dançar</span>
                </button>
                <button
                  onClick={() => triggerEmote('sit')}
                  className="game-btn px-3 py-2 rounded-xl hover:bg-sky-50 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Sentar
                </button>
                <button
                  onClick={() => triggerEmote('celebrate')}
                  className="game-btn px-3 py-2 rounded-xl hover:bg-sky-50 text-slate-700 text-xs font-bold hidden sm:block cursor-pointer"
                >
                  Comemorar
                </button>

                <div className="w-px h-6 bg-slate-200 mx-0.5" />

                <button
                  onClick={() => {
                    engineRef.current?.teleportToZone('river');
                    setFishingOpen(true);
                  }}
                  className="game-btn px-3 py-2 rounded-xl bg-cyan-50 hover:bg-cyan-100 text-cyan-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Fish className="w-4 h-4" />
                  <span className="hidden sm:inline">Pescar</span>
                </button>
                <button
                  onClick={() => {
                    engineRef.current?.setToolAnimation('paint');
                    setActiveModal('painting');
                  }}
                  className="game-btn px-3 py-2 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Palette className="w-4 h-4" />
                  <span className="hidden sm:inline">Pintar</span>
                </button>
                <button
                  onClick={() => setTeleportOpen((t) => !t)}
                  className="game-btn px-3.5 py-2 rounded-xl bg-gradient-to-b from-sky-400 to-sky-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shadow-[0_3px_0_#0369a1]"
                >
                  <Compass className="w-4 h-4" />
                  <span>Mapa</span>
                </button>
              </div>
            </div>
          )}

          {/* Mobile Virtual Joystick */}
          {settings.showMobileControls && !hudHidden && (
            <MobileControls
              onMove={(x, y) => engineRef.current?.setJoystick(x, y)}
              onJump={() => engineRef.current?.triggerJump()}
            />
          )}
        </>
      )}

      {/* Fishing Overlay Panel */}
      {fishingOpen && !inMenu && (
        <FishingPanel
          onStartCast={() => engineRef.current?.setToolAnimation('fish')}
          onCatchRoll={handleCatchFish}
          onStopFishing={() => {
            engineRef.current?.setToolAnimation(null);
            setFishingOpen(false);
          }}
        />
      )}

      {/* Friend Room Invite Toast */}
      {pendingInvite && (
        <div className="hud-pop fixed top-20 right-4 z-50 w-72 bg-white rounded-2xl shadow-2xl border-2 border-amber-300 p-4">
          <div className="text-xs font-bold text-amber-600 mb-1">Convite de Sala!</div>
          <p className="text-sm font-bold text-slate-900 mb-3">
            {pendingInvite.fromName} convidou você para <strong>{pendingInvite.roomName}</strong>
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => {
                sendWs('join_room', { code: pendingInvite.roomCode });
                setPendingInvite(null);
              }}
              className="flex-1 py-2 rounded-xl bg-emerald-500 text-white text-xs font-bold cursor-pointer"
            >
              Aceitar
            </button>
            <button
              onClick={() => setPendingInvite(null)}
              className="px-3 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold cursor-pointer"
            >
              Depois
            </button>
          </div>
        </div>
      )}

      {/* System Toast */}
      {toast && (
        <div className="hud-pop fixed top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-2xl bg-slate-950/95 text-white text-sm font-bold shadow-xl border border-amber-400/50">
          {toast}
        </div>
      )}

      {/* Modals */}
      {activeModal === 'creator' && (
        <CharacterCreatorModal
          initialName={profile.name}
          initialAvatar={profile.avatar}
          onSave={handleSaveProfile}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'rooms' && (
        <RoomsAndFriendsModal
          playerId={profile.id}
          currentRoom={currentRoom}
          roomPlayers={roomPlayers}
          friends={friends}
          onRefreshRooms={async () => {
            const res = await fetch('/api/rooms');
            const data = await res.json();
            return data.rooms || [];
          }}
          onCreateRoom={(name, isPublic, maxPlayers) =>
            sendWs('create_room', { name, isPublic, maxPlayers })
          }
          onJoinRoom={(code) => sendWs('join_room', { code })}
          onKickPlayer={(targetId) => sendWs('kick_player', { targetId })}
          onAddFriend={async (friendId) => {
            const res = await fetch('/api/friends/add', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ playerId: profile.id, friendId }),
            });
            const data = await res.json();
            if (data.friends) setFriends(data.friends);
            showToast('Amigo adicionado!');
          }}
          onInviteFriend={(targetId) => {
            sendWs('send_invite', { targetId });
            showToast('Convite enviado!');
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'minigames' && (
        <MinigamesModal
          isHost={isHost}
          playerCount={roomPlayers.length}
          activePhase={minigameState?.phase || 'lobby'}
          profile={profile}
          onStartMinigame={(id: MinigameId | 'random') => sendWs('minigame_start', { minigameId: id })}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'painting' && (
        <PaintingModal
          paintings={paintings}
          onSavePainting={handleSavePainting}
          onLikePainting={handleLikePainting}
          onClose={() => {
            engineRef.current?.setToolAnimation(null);
            setActiveModal(null);
          }}
        />
      )}

      {activeModal === 'shop' && (
        <ShopAndInventoryModal
          profile={profile}
          onBuyOrEquip={handleBuyOrEquip}
          onClose={() => setActiveModal(null)}
        />
      )}

      {(activeModal === 'settings' || activeModal === 'studio') && (
        <SettingsAndStudioModal
          initialTab={activeModal === 'studio' ? 'studio' : 'settings'}
          settings={settings}
          onUpdateSettings={(next) => {
            setSettings(next);
            engineRef.current?.updateSettings(next);
          }}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}
