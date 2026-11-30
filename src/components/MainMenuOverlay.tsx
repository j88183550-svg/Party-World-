import { Code2, Coins, DoorOpen, Gamepad2, Palette, Play, Sparkles, Users } from 'lucide-react';
import type { PlayerProfile } from '../shared/types.ts';

interface Props {
  profile: PlayerProfile;
  onlineCount: number;
  onPlay: () => void;
  onOpenCreator: () => void;
  onOpenRooms: () => void;
  onOpenStudioKit: () => void;
}

export function MainMenuOverlay({
  profile,
  onlineCount,
  onPlay,
  onOpenCreator,
  onOpenRooms,
  onOpenStudioKit,
}: Props) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-between p-5 sm:p-7 pointer-events-none bg-gradient-to-b from-sky-950/30 via-transparent to-sky-950/55">
      {/* Top Bar */}
      <div className="w-full max-w-6xl flex items-center justify-between gap-3 pointer-events-auto">
        <div className="bg-white/95 px-4 py-2.5 rounded-2xl shadow-[0_6px_0_rgba(14,116,144,0.22),0_12px_24px_rgba(15,23,42,0.18)] border-2 border-sky-200 flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-display font-bold text-lg shadow-inner border border-black/10"
            style={{ backgroundColor: profile.avatar.topColor }}
          >
            {profile.name[0]?.toUpperCase()}
          </div>
          <div>
            <div className="text-sm font-extrabold text-slate-900 leading-tight">{profile.name}</div>
            <div className="text-xs text-slate-500 font-mono-num flex items-center gap-2 mt-0.5">
              <span className="text-sky-600 font-bold">Nv. {profile.level}</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-600 font-bold flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" />
                {profile.coins}
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={onOpenStudioKit}
          className="game-btn bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold shadow-[0_4px_0_#020617,0_10px_20px_rgba(0,0,0,0.25)] border border-slate-700 flex items-center gap-2 cursor-pointer"
        >
          <Code2 className="w-4 h-4 text-sky-400" />
          <span>Blender & Roblox Kit</span>
        </button>
      </div>

      {/* Center Hero Crest & Actions */}
      <div className="flex flex-col items-center text-center max-w-2xl pointer-events-auto my-auto px-2">
        <div className="flex items-center gap-2 text-xs font-extrabold tracking-widest uppercase text-amber-200 drop-shadow-[0_2px_4px_rgba(15,23,42,0.85)] mb-2">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>Universo Social 3D Multiplayer</span>
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
        </div>

        <h1 className="font-display text-5xl sm:text-7xl md:text-8xl font-bold text-white tracking-tight drop-shadow-[0_6px_0_#0369a1] mb-3 select-none">
          Party World
        </h1>

        <p className="text-white text-sm sm:text-lg font-semibold drop-shadow-[0_2px_6px_rgba(15,23,42,0.75)] mb-6 max-w-lg leading-relaxed">
          Explore a ilha celeste com seus amigos, pesque peixes lendários no rio, pinte telas na galeria e dispute minijogos!
        </p>

        {/* Clean feature summary strip (unboxed text, zero pill clutter) */}
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs sm:text-sm font-bold text-sky-50 drop-shadow-[0_2px_4px_rgba(15,23,42,0.8)] mb-7">
          <span className="flex items-center gap-1.5">
            <Gamepad2 className="w-4 h-4 text-amber-300" />6 Minijogos
          </span>
          <span aria-hidden="true" className="text-white/40">•</span>
          <span className="flex items-center gap-1.5">
            <Palette className="w-4 h-4 text-pink-300" />
            Ateliê & Galeria
          </span>
          <span aria-hidden="true" className="text-white/40">•</span>
          <span className="flex items-center gap-1.5">
            <Users className="w-4 h-4 text-emerald-300" />
            Salas Públicas & Privadas
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3.5 w-full sm:w-auto">
          <button
            onClick={onPlay}
            className="game-btn w-full sm:w-auto px-10 py-4 rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 text-white font-display text-xl font-bold shadow-[0_6px_0_#c2410c,0_16px_28px_rgba(0,0,0,0.34)] border-2 border-amber-200/70 flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <Play className="w-6 h-6 fill-white" />
            Jogar Agora
          </button>

          <button
            onClick={onOpenCreator}
            className="game-btn w-full sm:w-auto px-6 py-4 rounded-2xl bg-white text-slate-900 font-display text-lg font-bold shadow-[0_6px_0_#cbd5e1,0_14px_22px_rgba(0,0,0,0.22)] border-2 border-sky-100 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-5 h-5 text-pink-500" />
            Personalizar
          </button>

          <button
            onClick={onOpenRooms}
            className="game-btn w-full sm:w-auto px-6 py-4 rounded-2xl bg-gradient-to-b from-sky-400 to-sky-600 text-white font-display text-lg font-bold shadow-[0_6px_0_#0369a1,0_14px_22px_rgba(0,0,0,0.22)] border-2 border-sky-300/60 flex items-center justify-center gap-2 cursor-pointer"
          >
            <DoorOpen className="w-5 h-5" />
            Salas
          </button>
        </div>
      </div>

      {/* Bottom Controls Hint */}
      <div className="bg-slate-950/80 text-white/95 px-5 py-2.5 rounded-2xl text-xs font-medium flex flex-wrap items-center justify-center gap-3 sm:gap-4 border border-slate-700/80 shadow-lg">
        <span className="flex items-center gap-1.5 font-bold text-emerald-300">
          <Users className="w-3.5 h-3.5" />
          <span className="font-mono-num">{onlineCount}</span> online na sala
        </span>
        <span aria-hidden="true" className="text-white/30">|</span>
        <span className="text-slate-200">
          <strong className="text-white">WASD</strong> andar · <strong className="text-white">Shift</strong> correr · <strong className="text-white">Espaço</strong> pular · <strong className="text-white">Mouse</strong> girar câmera
        </span>
      </div>
    </div>
  );
}
