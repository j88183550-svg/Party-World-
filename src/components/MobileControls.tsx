import { useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';

interface Props {
  onMove: (x: number, y: number) => void;
  onJump: () => void;
}

export function MobileControls({ onMove, onJump }: Props) {
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointer = useRef<number | null>(null);

  const updateFromPointer = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, dy / maxR);
  };

  const reset = () => {
    activePointer.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div className="fixed inset-x-0 bottom-24 z-30 flex items-end justify-between px-5 pointer-events-none">
      <div
        ref={padRef}
        onPointerDown={(e) => {
          activePointer.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointer.current === e.pointerId) {
            updateFromPointer(e.clientX, e.clientY);
          }
        }}
        onPointerUp={reset}
        onPointerCancel={reset}
        className="w-28 h-28 rounded-full bg-slate-900/45 border-2 border-white/30 relative flex items-center justify-center pointer-events-auto touch-none"
      >
        <div
          className="w-12 h-12 rounded-full bg-white/90 shadow-lg"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      <button
        onPointerDown={(e) => {
          e.preventDefault();
          onJump();
        }}
        className="w-20 h-20 rounded-full bg-amber-500 active:bg-amber-600 text-white font-display font-bold shadow-xl border-4 border-white/50 flex flex-col items-center justify-center pointer-events-auto touch-none cursor-pointer"
      >
        <ArrowUp className="w-6 h-6" />
        <span className="text-xs">Pular</span>
      </button>
    </div>
  );
}
