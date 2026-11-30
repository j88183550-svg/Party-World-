import { useEffect, useRef, useState } from 'react';
import { Brush, Eraser, Heart, PaintBucket, Palette, Share2, Sun, Trash2, Undo2, X } from 'lucide-react';
import type { PaintingRecord } from '../shared/types.ts';

interface Props {
  paintings: PaintingRecord[];
  onSavePainting: (title: string, dataUrl: string, shared: boolean) => Promise<void>;
  onLikePainting: (id: string) => Promise<void>;
  onClose: () => void;
}

const PALETTE = [
  '#1E293B', '#EF4444', '#F97316', '#FACC15', '#22C55E',
  '#06B6D4', '#3B82F6', '#8B5CF6', '#EC4899', '#FFFFFF',
];

export function PaintingModal({ paintings, onSavePainting, onLikePainting, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tab, setTab] = useState<'draw' | 'gallery'>('draw');
  const [color, setColor] = useState('#3B82F6');
  const [brushSize, setBrushSize] = useState(8);
  const [eraser, setEraser] = useState(false);
  const [title, setTitle] = useState('Pôr do Sol na Ilha');
  const [sharePublic, setSharePublic] = useState(true);
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const drawingRef = useRef(false);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);

  const pushSnapshot = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      setHistory((prev) => [...prev.slice(-14), canvas.toDataURL('image/png')]);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHistory([canvas.toDataURL('image/png')]);
  }, []);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    drawingRef.current = true;
    const pos = getCoords(e);
    lastPosRef.current = pos;
    drawSegment(pos, pos);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPosRef.current) return;
    const pos = getCoords(e);
    drawSegment(lastPosRef.current, pos);
    lastPosRef.current = pos;
  };

  const handleUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPosRef.current = null;
    pushSnapshot();
  };

  const drawSegment = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = eraser ? '#FFFFFF' : color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  };

  const handleUndo = () => {
    if (history.length <= 1) return;
    const nextHist = history.slice(0, -1);
    setHistory(nextHist);
    const img = new Image();
    img.onload = () => {
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) ctx.drawImage(img, 0, 0);
    };
    img.src = nextHist[nextHist.length - 1];
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    pushSnapshot();
  };

  const handleFillColor = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    pushSnapshot();
  };

  const handleSunsetBackdrop = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#38BDF8');
    grad.addColorStop(0.55, '#F9A8D4');
    grad.addColorStop(1, '#FDE047');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(canvas.width * 0.5, canvas.height * 0.52, 48, 0, Math.PI * 2);
    ctx.fill();
    pushSnapshot();
  };

  const handlePublish = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setSaving(true);
    await onSavePainting(title, canvas.toDataURL('image/png'), sharePublic);
    setSaving(false);
    setTab('gallery');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-6">
      <div className="hud-pop w-full max-w-4xl bg-white rounded-3xl shadow-2xl border-2 border-pink-200 overflow-hidden flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white">
          <div className="flex items-center gap-2.5">
            <Palette className="w-6 h-6" />
            <h2 className="text-xl font-bold font-display">Ateliê de Pintura</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab('draw')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                tab === 'draw' ? 'bg-white text-pink-600 shadow-sm' : 'bg-white/20 text-white'
              }`}
            >
              Pintar Tela
            </button>
            <button
              onClick={() => setTab('gallery')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                tab === 'gallery' ? 'bg-white text-pink-600 shadow-sm' : 'bg-white/20 text-white'
              }`}
            >
              Galeria da Ilha ({paintings.length})
            </button>
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto">
          {tab === 'draw' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8">
                <canvas
                  ref={canvasRef}
                  width={560}
                  height={400}
                  onPointerDown={handleDown}
                  onPointerMove={handleMove}
                  onPointerUp={handleUp}
                  onPointerLeave={handleUp}
                  className="w-full aspect-[560/400] rounded-2xl border-2 border-slate-200 shadow-inner bg-white cursor-crosshair touch-none"
                />
              </div>

              <div className="lg:col-span-4 flex flex-col justify-between gap-4">
                <div className="space-y-3.5">
                  <div>
                    <span className="block text-xs font-bold text-slate-600 mb-2">Paleta de Cores</span>
                    <div className="grid grid-cols-5 gap-2">
                      {PALETTE.map((c) => (
                        <button
                          key={c}
                          onClick={() => {
                            setColor(c);
                            setEraser(false);
                          }}
                          style={{ backgroundColor: c }}
                          className={`h-9 rounded-xl border-2 cursor-pointer transition-transform ${
                            !eraser && color === c ? 'border-pink-500 scale-105 shadow-sm' : 'border-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-bold text-slate-600 mb-1.5">
                      <span>Tamanho do Pincel</span>
                      <span className="font-mono-num">{brushSize}px</span>
                    </div>
                    <div className="flex items-center gap-2 mb-2">
                      {[4, 10, 18, 26].map((sz) => (
                        <button
                          key={sz}
                          onClick={() => setBrushSize(sz)}
                          className={`flex-1 py-1.5 rounded-lg border flex items-center justify-center cursor-pointer ${
                            brushSize === sz ? 'border-pink-500 bg-pink-50' : 'border-slate-200 bg-slate-50'
                          }`}
                          title={`${sz}px`}
                        >
                          <span
                            className="rounded-full bg-slate-800 block"
                            style={{ width: Math.min(18, sz * 0.7), height: Math.min(18, sz * 0.7) }}
                          />
                        </button>
                      ))}
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={30}
                      value={brushSize}
                      onChange={(e) => setBrushSize(Number(e.target.value))}
                      className="w-full accent-pink-500"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => setEraser(!eraser)}
                      className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 border cursor-pointer ${
                        eraser
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {eraser ? <Eraser className="w-3.5 h-3.5" /> : <Brush className="w-3.5 h-3.5" />}
                      {eraser ? 'Borracha' : 'Pincel'}
                    </button>
                    <button
                      onClick={handleUndo}
                      className="py-2 rounded-xl text-xs font-bold bg-slate-50 border border-slate-200 text-slate-700 flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      Desfazer
                    </button>
                    <button
                      onClick={handleClear}
                      className="py-2 rounded-xl text-xs font-bold bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Limpar
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={handleFillColor}
                      className="py-2 rounded-xl text-xs font-bold bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <PaintBucket className="w-3.5 h-3.5" />
                      Preencher Fundo
                    </button>
                    <button
                      onClick={handleSunsetBackdrop}
                      className="py-2 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Sun className="w-3.5 h-3.5" />
                      Céu da Ilha
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Título da Obra</label>
                    <input
                      type="text"
                      maxLength={32}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-900"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sharePublic}
                      onChange={(e) => setSharePublic(e.target.checked)}
                      className="accent-pink-500 w-4 h-4"
                    />
                    Exibir nos cavaletes da ilha
                  </label>
                </div>

                <button
                  disabled={saving}
                  onClick={handlePublish}
                  className="game-btn w-full py-3 rounded-2xl bg-gradient-to-b from-pink-500 to-rose-600 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-[0_4px_0_#be123c]"
                >
                  <Share2 className="w-4 h-4" />
                  {saving ? 'Salvando...' : 'Salvar e Ganhar +15 Moedas'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {paintings.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-sm flex flex-col"
                >
                  <img
                    src={p.dataUrl}
                    alt={p.title}
                    className="w-full aspect-[4/3] object-cover bg-slate-50 border-b border-slate-100"
                  />
                  <div className="p-3 flex items-center justify-between">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 truncate">{p.title}</div>
                      <div className="text-xs text-slate-500">por {p.authorName}</div>
                    </div>
                    <button
                      onClick={() => onLikePainting(p.id)}
                      className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Heart className="w-3.5 h-3.5 fill-rose-500" />
                      <span className="font-mono-num">{p.likes}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
