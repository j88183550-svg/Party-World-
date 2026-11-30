import { useEffect, useState } from 'react';
import {
  Copy,
  Crown,
  DoorOpen,
  Lock,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { FriendEntry, RemotePlayerState, RoomSummary } from '../shared/types.ts';

interface Props {
  playerId: string;
  currentRoom: RoomSummary | null;
  roomPlayers: RemotePlayerState[];
  friends: FriendEntry[];
  onRefreshRooms: () => Promise<RoomSummary[]>;
  onCreateRoom: (name: string, isPublic: boolean, maxPlayers: number) => void;
  onJoinRoom: (code: string) => void;
  onKickPlayer: (targetId: string) => void;
  onAddFriend: (friendId: string) => void;
  onInviteFriend: (friendId: string) => void;
  onClose: () => void;
}

export function RoomsAndFriendsModal({
  playerId,
  currentRoom,
  roomPlayers,
  friends,
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
  onKickPlayer,
  onAddFriend,
  onInviteFriend,
  onClose,
}: Props) {
  const [tab, setTab] = useState<'rooms' | 'create' | 'players' | 'friends'>('rooms');
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([]);
  const [joinCode, setJoinCode] = useState('');
  const [roomName, setRoomName] = useState('Minha Festa na Ilha');
  const [isPublic, setIsPublic] = useState(true);
  const [maxPlayers, setMaxPlayers] = useState(12);
  const [copied, setCopied] = useState(false);

  const loadRooms = async () => {
    const list = await onRefreshRooms();
    setPublicRooms(list);
  };

  useEffect(() => {
    loadRooms();
  }, []);

  const isHost = currentRoom?.hostId === playerId;
  const friendIdSet = new Set(friends.map((f) => f.id));

  const copyCode = () => {
    if (!currentRoom) return;
    navigator.clipboard?.writeText(currentRoom.code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-6">
      <div className="hud-pop w-full max-w-3xl bg-white rounded-3xl shadow-2xl border-2 border-sky-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-sky-500 to-cyan-600 text-white">
          <div className="flex items-center gap-2.5">
            <DoorOpen className="w-6 h-6" />
            <div>
              <h2 className="text-xl font-bold font-display">Salas & Amigos</h2>
              {currentRoom && (
                <div className="text-xs text-sky-100 flex items-center gap-2">
                  <span>Sala atual: {currentRoom.name}</span>
                  <span>·</span>
                  <span className="font-mono-num font-bold">{currentRoom.code}</span>
                </div>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-4 flex flex-wrap gap-2 border-b border-slate-100 pb-3">
          {[
            { id: 'rooms', label: 'Salas Públicas' },
            { id: 'create', label: 'Criar Sala' },
            { id: 'players', label: `Jogadores (${roomPlayers.length})` },
            { id: 'friends', label: `Amigos (${friends.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-4 py-2 rounded-xl text-sm font-bold cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4">
          {tab === 'rooms' && (
            <>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  maxLength={10}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Código da sala privada (ex: PARTY1)"
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 font-mono-num font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
                <button
                  onClick={() => {
                    if (joinCode.trim()) onJoinRoom(joinCode.trim());
                  }}
                  className="game-btn px-5 py-2.5 rounded-xl bg-sky-500 text-white font-bold text-sm cursor-pointer shadow-[0_3px_0_#0369a1]"
                >
                  Entrar por Código
                </button>
                <button
                  onClick={loadRooms}
                  title="Atualizar lista"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer flex items-center justify-center"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {publicRooms.map((room) => {
                  const isCurrent = currentRoom?.code === room.code;
                  return (
                    <div
                      key={room.code}
                      className={`p-4 rounded-2xl border-2 flex items-center justify-between gap-3 ${
                        isCurrent ? 'border-emerald-400 bg-emerald-50/70' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">{room.name}</div>
                        <div className="text-xs text-slate-500 font-mono-num">
                          Código {room.code} · {room.playerCount}/{room.maxPlayers} jogadores
                        </div>
                      </div>
                      <button
                        disabled={isCurrent}
                        onClick={() => onJoinRoom(room.code)}
                        className={`game-btn px-4 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer ${
                          isCurrent
                            ? 'bg-emerald-500 text-white opacity-85 cursor-default'
                            : 'bg-sky-500 hover:bg-sky-600 text-white shadow-[0_3px_0_#0369a1]'
                        }`}
                      >
                        {isCurrent ? 'Atual' : 'Entrar'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'create' && (
            <div className="space-y-4 max-w-md mx-auto py-2">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Nome da Sala</label>
                <input
                  type="text"
                  maxLength={28}
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Privacidade</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setIsPublic(true)}
                    className={`p-3 rounded-xl border-2 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer ${
                      isPublic ? 'border-sky-500 bg-sky-50 text-sky-700' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    Sala Pública
                  </button>
                  <button
                    onClick={() => setIsPublic(false)}
                    className={`p-3 rounded-xl border-2 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer ${
                      !isPublic ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <Lock className="w-4 h-4" />
                    Privada (Código)
                  </button>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-600 mb-1">
                  <span>Limite de Jogadores</span>
                  <span className="font-mono-num text-sky-600">{maxPlayers} jogadores</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={20}
                  value={maxPlayers}
                  onChange={(e) => setMaxPlayers(Number(e.target.value))}
                  className="w-full accent-sky-500"
                />
              </div>

              <button
                onClick={() => {
                  onCreateRoom(roomName.trim() || 'Nova Sala', isPublic, maxPlayers);
                  setTab('players');
                }}
                className="game-btn w-full py-3 rounded-xl bg-gradient-to-b from-emerald-400 to-teal-600 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-[0_4px_0_#0f766e]"
              >
                <Plus className="w-4 h-4" />
                Criar e Entrar como Anfitrião
              </button>
            </div>
          )}

          {tab === 'players' && (
            <div className="space-y-3">
              {currentRoom && (
                <div className="p-3.5 rounded-2xl bg-sky-50 border-2 border-sky-200 flex items-center justify-between">
                  <div className="text-sm font-bold text-slate-800">
                    Código de Convite: <span className="font-mono-num text-sky-600">{currentRoom.code}</span>
                  </div>
                  <button
                    onClick={copyCode}
                    className="game-btn px-3.5 py-1.5 rounded-lg bg-white border border-sky-200 text-xs font-bold text-sky-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copied ? 'Copiado!' : 'Copiar Código'}
                  </button>
                </div>
              )}

              <div className="space-y-2">
                {roomPlayers.map((p) => {
                  const isMe = p.id === playerId;
                  const alreadyFriend = friendIdSet.has(p.id);
                  return (
                    <div
                      key={p.id}
                      className="p-3 rounded-2xl border border-slate-200 flex items-center justify-between gap-3 bg-white"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-display font-bold border border-black/10"
                          style={{ backgroundColor: p.avatar.topColor }}
                        >
                          {p.name[0]?.toUpperCase()}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 flex items-center gap-1.5 text-sm">
                            <span>{p.name}</span>
                            {isMe && <span className="text-xs text-sky-600">(Você)</span>}
                            {p.isHost && <Crown className="w-4 h-4 text-amber-500" />}
                          </div>
                          <div className="text-xs text-slate-500 font-mono-num">
                            Nível {p.level} · Zona: {p.zone}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {!isMe && !alreadyFriend && (
                          <button
                            onClick={() => onAddFriend(p.id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            Amigo
                          </button>
                        )}
                        {!isMe && isHost && (
                          <button
                            onClick={() => onKickPlayer(p.id)}
                            className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Remover
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'friends' && (
            <div className="space-y-2.5">
              {friends.length === 0 ? (
                <div className="text-center py-8 text-slate-500 text-sm">
                  Adicione outros jogadores na aba <strong>Jogadores</strong> para vê-los aqui e enviar convites!
                </div>
              ) : (
                friends.map((f) => (
                  <div
                    key={f.id}
                    className="p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{f.name}</div>
                      <div className="text-xs text-slate-500">
                        {f.online ? `Online na sala ${f.roomCode}` : 'Offline'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {f.online && f.roomCode && f.roomCode !== currentRoom?.code && (
                        <button
                          onClick={() => onJoinRoom(f.roomCode!)}
                          className="px-3 py-1.5 rounded-lg bg-sky-500 text-white text-xs font-bold cursor-pointer"
                        >
                          Seguir
                        </button>
                      )}
                      {f.online && (
                        <button
                          onClick={() => onInviteFriend(f.id)}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Convidar
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
