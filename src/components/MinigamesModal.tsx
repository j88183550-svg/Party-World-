import { useState } from 'react';
import {
  Award,
  Bomb,
  Compass,
  Crown,
  Flame,
  Gamepad2,
  Hammer,
  History,
  Palette,
  Play,
  Shuffle,
  Trophy,
  Users,
  Wind,
  X,
} from 'lucide-react';
import { MINIGAMES } from '../shared/catalog.ts';
import type { MinigameId, PlayerProfile } from '../shared/types.ts';

interface Props {
  isHost: boolean;
  playerCount: number;
  activePhase: string;
  profile: PlayerProfile;
  onStartMinigame: (id: MinigameId | 'random') => void;
  onClose: () => void;
}

const ICONS: Record<MinigameId, typeof Flame> = {
  floor_lava: Flame,
  sky_race: Wind,
  color_chaos: Palette,
  treasure_island: Compass,
  bomb_tag: Bomb,
  party_builder: Hammer,
};

export function MinigamesModal({
  isHost,
  playerCount,
  activePhase,
  profile,
  onStartMinigame,
  onClose,
}: Props) {
  const [tab, setTab] = useState<'games' | 'stats'>('games');
  const canStart = (isHost || playerCount <= 1) && activePhase === 'lobby';
  const stats = profile.stats;
  const history = profile.matchHistory || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-6">
      <div className="hud-pop w-full max-w-4xl bg-white rounded-3xl shadow-2xl border-2 border-amber-200 overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white">
          <div className="flex items-center gap-3">
            <Gamepad2 className="w-6 h-6" />
            <div>
              <h2 className="text-xl font-bold font-display">Portal dos Minijogos</h2>
              <p className="text-xs text-amber-100">
                6 experiências multiplayer inéditas com recompensas em moedas, XP e troféus!
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex bg-black/20 p-1 rounded-xl text-xs font-bold">
              <button
                onClick={() => setTab('games')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                  tab === 'games' ? 'bg-white text-orange-600' : 'text-white/90 hover:text-white'
                }`}
              >
                Arenas (6)
              </button>
              <button
                onClick={() => setTab('stats')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors flex items-center gap-1 ${
                  tab === 'stats' ? 'bg-white text-orange-600' : 'text-white/90 hover:text-white'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                Histórico
              </button>
            </div>
            <button
              onClick={onClose}
              className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {tab === 'games' ? (
            <>
              {!canStart ? (
                <div className="p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-200 text-amber-900 text-xs font-bold flex items-center gap-2">
                  <Crown className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    {activePhase !== 'lobby'
                      ? 'Já existe uma partida em andamento nesta sala.'
                      : 'Apenas o anfitrião da sala pode iniciar o minijogo para o grupo.'}
                  </span>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-sky-600 to-cyan-500 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-100">
                      <Shuffle className="w-4 h-4" />
                      Modo Roleta de Festa · {playerCount} na sala
                    </div>
                    <div className="font-display font-bold text-lg">
                      Escolha Aleatória Surpresa!
                    </div>
                    <p className="text-xs text-sky-100">
                      Sorteie automaticamente um dos 6 minijogos e teleporte toda a sala.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      onStartMinigame('random');
                      onClose();
                    }}
                    className="game-btn px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow-[0_3px_0_#b45309] flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                  >
                    <Shuffle className="w-4 h-4" />
                    Sortear Minijogo
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {MINIGAMES.map((mg) => {
                  const Icon = ICONS[mg.id];
                  return (
                    <div
                      key={mg.id}
                      className="p-4 rounded-2xl border-2 border-slate-200 bg-white flex flex-col justify-between gap-3 hover:border-amber-300 transition-colors"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2.5">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-11 h-11 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0"
                              style={{ backgroundColor: mg.accentColor }}
                            >
                              <Icon className="w-5 h-5" />
                            </div>
                            <div>
                              <h3 className="font-display font-bold text-slate-900 text-base leading-tight">
                                {mg.title}
                              </h3>
                              <p className="text-xs text-slate-500 font-medium">{mg.subtitle}</p>
                            </div>
                          </div>
                        </div>
                        {mg.isCooperative && (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 mb-2 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                            <Users className="w-3 h-3" />
                            Cooperativo em Equipe
                          </div>
                        )}
                        <p className="text-xs text-slate-600 leading-relaxed mb-2">{mg.rules}</p>
                      </div>

                      <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
                        <div className="text-[11px] font-mono-num text-slate-600">
                          <div>
                            Vitória <strong className="text-amber-600">+{mg.rewardWin}</strong>
                          </div>
                          <div>
                            Participar <strong className="text-emerald-600">+{mg.rewardParticipate}</strong>
                          </div>
                        </div>
                        <button
                          disabled={!canStart}
                          onClick={() => {
                            onStartMinigame(mg.id);
                            onClose();
                          }}
                          className={`game-btn px-3.5 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 ${
                            canStart
                              ? 'bg-gradient-to-b from-amber-400 to-orange-500 cursor-pointer shadow-[0_3px_0_#c2410c]'
                              : 'bg-slate-300 cursor-not-allowed'
                          }`}
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                          Jogar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200">
                  <div className="text-xs font-bold text-sky-700">Partidas</div>
                  <div className="font-display text-2xl font-bold text-slate-900 font-mono-num">
                    {stats.matchesPlayed}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
                  <div className="text-xs font-bold text-amber-700">Vitórias</div>
                  <div className="font-display text-2xl font-bold text-slate-900 font-mono-num">
                    {stats.wins}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <div className="text-xs font-bold text-emerald-700">Vitórias Coop</div>
                  <div className="font-display text-2xl font-bold text-slate-900 font-mono-num">
                    {stats.teamWins}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200">
                  <div className="text-xs font-bold text-rose-700">Melhor Sequência</div>
                  <div className="font-display text-2xl font-bold text-slate-900 font-mono-num">
                    {stats.bestStreak}x
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border-2 border-slate-200 overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <History className="w-4 h-4 text-amber-500" />
                    Últimas Partidas ({history.length})
                  </span>
                  <span className="text-xs font-mono-num font-bold text-amber-600">
                    Total ganho: +{stats.totalMinigameCoins} moedas
                  </span>
                </div>
                {history.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    Você ainda não concluiu nenhum minijogo. Entre em uma arena para registrar suas conquistas!
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                    {history.map((h) => (
                      <div key={h.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2.5">
                          <Award
                            className={`w-4 h-4 ${h.isWin ? 'text-amber-500' : 'text-slate-400'}`}
                          />
                          <div>
                            <div className="font-bold text-slate-900">{h.title}</div>
                            <div className="text-[11px] text-slate-500">
                              Posição #{h.rank} · {h.score} pts
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono-num">
                          <div className="font-bold text-amber-600">+{h.coinsEarned} moedas</div>
                          <div className="text-[10px] text-slate-400">
                            {new Date(h.playedAt).toLocaleTimeString('pt-BR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
