import { useEffect, useRef, useState } from 'react';
import { Fish, Sparkles, Waves, X } from 'lucide-react';
import { soundEngine } from '../game/sound.ts';
import type { FishCatch } from '../shared/types.ts';

interface Props {
  onStartCast: () => void;
  onCatchRoll: () => Promise<FishCatch | null>;
  onStopFishing: () => void;
}

const RARITY_STYLES: Record<FishCatch['rarity'], string> = {
  Comum: 'bg-slate-50 border-slate-200 text-slate-700',
  Incomum: 'bg-emerald-50 border-emerald-300 text-emerald-800',
  Raro: 'bg-sky-50 border-sky-300 text-sky-800',
  Lendário: 'bg-amber-50 border-amber-400 text-amber-800',
};

export function FishingPanel({ onStartCast, onCatchRoll, onStopFishing }: Props) {
  const [stage, setStage] = useState<'ready' | 'waiting' | 'bite' | 'caught'>('ready');
  const [lastCatch, setLastCatch] = useState<FishCatch | null>(null);
  const [perfectHook, setPerfectHook] = useState(false);
  const [biteProgress, setBiteProgress] = useState(100);
  const [cursorPos, setCursorPos] = useState(50);
  const cursorRef = useRef(50);
  const timerRef = useRef<number | null>(null);
  const biteIntervalRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (biteIntervalRef.current) window.clearInterval(biteIntervalRef.current);
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const castLine = () => {
    clearTimers();
    soundEngine.playSplash();
    onStartCast();
    setStage('waiting');
    setLastCatch(null);
    setPerfectHook(false);

    const delay = 1300 + Math.random() * 1700;
    timerRef.current = window.setTimeout(() => {
      setStage('bite');
      setBiteProgress(100);
      soundEngine.playTone(760, 0.14, 'triangle', 0.14);

      const started = performance.now();
      biteIntervalRef.current = window.setInterval(() => {
        const elapsed = performance.now() - started;
        const pct = Math.max(0, 100 - (elapsed / 2900) * 100);
        const osc = 50 + Math.sin(elapsed * 0.0085) * 44;
        cursorRef.current = osc;
        setCursorPos(osc);
        setBiteProgress(pct);
        if (pct <= 0) {
          clearTimers();
          setStage('ready');
        }
      }, 24);
    }, delay);
  };

  const reelIn = async () => {
    if (stage !== 'bite') return;
    clearTimers();
    const inSweetSpot = cursorRef.current >= 36 && cursorRef.current <= 64;
    setPerfectHook(inSweetSpot);
    const caught = await onCatchRoll();
    if (caught) {
      soundEngine.playVictory();
      setLastCatch(caught);
      setStage('caught');
    } else {
      setStage('ready');
    }
  };

  return (
    <div className="hud-pop fixed bottom-24 left-1/2 -translate-x-1/2 z-40 w-[92vw] max-w-sm bg-white rounded-3xl shadow-[0_8px_0_rgba(6,182,212,0.28),0_20px_36px_rgba(15,23,42,0.28)] border-2 border-cyan-300 p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-b from-cyan-400 to-sky-600 text-white flex items-center justify-center shadow">
            <Fish className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-bold text-slate-900 text-base leading-tight">Pescaria no Rio</h3>
            <p className="text-xs text-slate-500">Acerte a zona dourada ao fisgar!</p>
          </div>
        </div>
        <button
          onClick={() => {
            clearTimers();
            onStopFishing();
          }}
          className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4 text-slate-600" />
        </button>
      </div>

      {stage === 'ready' && (
        <button
          onClick={castLine}
          className="game-btn w-full py-3 rounded-2xl bg-gradient-to-b from-cyan-400 to-sky-600 text-white font-display font-bold text-base cursor-pointer shadow-[0_4px_0_#0369a1]"
        >
          Lançar Linha na Água
        </button>
      )}

      {stage === 'waiting' && (
        <div className="py-3.5 px-3 text-center text-sm font-bold text-sky-800 bg-sky-50 border border-sky-200 rounded-2xl flex items-center justify-center gap-2">
          <Waves className="w-4 h-4 text-sky-500" />
          Observando a boia na água...
        </div>
      )}

      {stage === 'bite' && (
        <div className="space-y-3">
          {/* Tension sweet-spot bar */}
          <div className="space-y-1">
            <div className="relative w-full h-5 bg-slate-200 rounded-full overflow-hidden border border-slate-300">
              <div
                className="absolute top-0 bottom-0 bg-amber-300/80 border-x-2 border-amber-500"
                style={{ left: '36%', width: '28%' }}
              />
              <div
                className="absolute top-0.5 bottom-0.5 w-2.5 -ml-1.5 rounded-full bg-slate-900 shadow"
                style={{ left: `${cursorPos}%` }}
              />
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-rose-500"
                style={{ width: `${biteProgress}%` }}
              />
            </div>
          </div>

          <button
            onClick={reelIn}
            className="game-btn w-full py-3 rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 text-white font-display text-base font-bold cursor-pointer shadow-[0_4px_0_#c2410c]"
          >
            FISGOU! Puxar Agora!
          </button>
        </div>
      )}

      {stage === 'caught' && lastCatch && (
        <div className="space-y-3">
          <div className={`p-3.5 rounded-2xl border-2 text-center ${RARITY_STYLES[lastCatch.rarity]}`}>
            <div className="text-xs font-extrabold flex items-center justify-center gap-1 mb-0.5">
              <Sparkles className="w-3.5 h-3.5" />
              {perfectHook ? 'FISGADA PERFEITA! · ' : ''}
              {lastCatch.rarity} · {lastCatch.weightKg} kg
            </div>
            <div className="font-display font-bold text-xl text-slate-900">{lastCatch.name}</div>
            <div className="text-xs font-mono-num font-bold text-amber-600 mt-1">
              +{lastCatch.valueCoins} moedas e +18 XP!
            </div>
          </div>
          <button
            onClick={castLine}
            className="game-btn w-full py-2.5 rounded-xl bg-gradient-to-b from-cyan-400 to-sky-600 text-white font-bold text-sm cursor-pointer shadow-[0_3px_0_#0369a1]"
          >
            Pescar Novamente
          </button>
        </div>
      )}
    </div>
  );
}
