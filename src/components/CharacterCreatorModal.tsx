import { useState } from 'react';
import { Check, Smile, Sparkles, UserCheck, X } from 'lucide-react';
import {
  CHARACTER_PRESETS,
  CLOTH_COLORS,
  HAIR_COLORS,
  SKIN_TONES,
} from '../shared/catalog.ts';
import type {
  AccessoryType,
  AnimationState,
  AvatarConfig,
  BottomStyle,
  FacialExpression,
  HairStyle,
  TopEmblem,
  TopStyle,
} from '../shared/types.ts';
import { CharacterPreview3D } from './CharacterPreview3D.tsx';

interface Props {
  initialName: string;
  initialAvatar: AvatarConfig;
  onSave: (name: string, avatar: AvatarConfig) => void;
  onClose: () => void;
}

const HAIR_OPTIONS: Array<{ id: HairStyle; label: string }> = [
  { id: 'curly_tuft', label: 'Franja Bagunçada' },
  { id: 'long_wavy', label: 'Longo Ondulado' },
  { id: 'fluffy_bob', label: 'Fofo Dourado' },
  { id: 'curly_mop', label: 'Cacheado Cheio' },
  { id: 'cap_tuft', label: 'Franja para Boné' },
  { id: 'side_waves', label: 'Ondas Laterais' },
];

const EXPRESSION_OPTIONS: Array<{ id: FacialExpression; label: string }> = [
  { id: 'happy', label: 'Feliz' },
  { id: 'neutral', label: 'Clássico' },
  { id: 'curious', label: 'Curioso' },
  { id: 'surprised', label: 'Surpreso' },
  { id: 'angry', label: 'Bravo' },
  { id: 'sad', label: 'Manhoso' },
];

const ACCESSORY_OPTIONS: Array<{ id: AccessoryType; label: string }> = [
  { id: 'none', label: 'Nenhum' },
  { id: 'headphones_head', label: 'Fones na Cabeça' },
  { id: 'headphones_neck', label: 'Fones no Pescoço' },
  { id: 'cap_backwards', label: 'Boné Invertido' },
  { id: 'star_clip', label: 'Presilha Estrela' },
  { id: 'backpack', label: 'Mochila' },
];

export function CharacterCreatorModal({ initialName, initialAvatar, onSave, onClose }: Props) {
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState<AvatarConfig>(initialAvatar);
  const [tab, setTab] = useState<'presets' | 'style' | 'face'>('presets');
  const [previewAnim, setPreviewAnim] = useState<AnimationState>('idle');

  const patch = (p: Partial<AvatarConfig>) => setAvatar((prev) => ({ ...prev, ...p }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-6">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl border-2 border-sky-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-sky-500 to-indigo-500 text-white">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-6 h-6" />
            <h2 className="text-xl sm:text-2xl font-bold font-display">Criar Personagem</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 p-5 overflow-y-auto">
          {/* Left Preview Column */}
          <div className="md:col-span-5 flex flex-col gap-3">
            <CharacterPreview3D avatar={avatar} previewAnim={previewAnim} />

            <div className="flex flex-wrap gap-1.5 justify-center">
              {(['idle', 'wave', 'sit', 'dance', 'celebrate'] as AnimationState[]).map((anim) => (
                <button
                  key={anim}
                  onClick={() => setPreviewAnim(anim)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                    previewAnim === anim
                      ? 'bg-sky-500 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {anim === 'idle'
                    ? 'Parado'
                    : anim === 'wave'
                    ? 'Acenar'
                    : anim === 'sit'
                    ? 'Sentado'
                    : anim === 'dance'
                    ? 'Dançar'
                    : 'Comemorar'}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Nome do Jogador
              </label>
              <input
                type="text"
                maxLength={20}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu apelido..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
            </div>
          </div>

          {/* Right Customization Tabs */}
          <div className="md:col-span-7 flex flex-col gap-4">
            <div className="flex gap-1.5 p-1 bg-slate-100 rounded-xl">
              {[
                { id: 'presets', label: 'Personagens-Base' },
                { id: 'style', label: 'Cabelo & Roupas' },
                { id: 'face', label: 'Rosto & Acessórios' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id as typeof tab)}
                  className={`flex-1 py-2 px-3 rounded-lg text-sm font-bold cursor-pointer transition-colors ${
                    tab === t.id
                      ? 'bg-white text-sky-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === 'presets' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CHARACTER_PRESETS.map((preset) => {
                  const active = avatar.basePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      onClick={() => setAvatar({ ...preset.avatar })}
                      className={`text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer flex items-center gap-3 ${
                        active
                          ? 'border-sky-500 bg-sky-50'
                          : 'border-slate-200 hover:border-sky-300 bg-white'
                      }`}
                    >
                      <div
                        className="w-11 h-11 rounded-xl shrink-0 border border-black/10 flex items-center justify-center font-display font-bold text-white shadow-sm"
                        style={{ backgroundColor: preset.avatar.topColor }}
                      >
                        {preset.name[0]}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{preset.name}</span>
                          {active && <Check className="w-4 h-4 text-sky-600" />}
                        </div>
                        <p className="text-xs text-slate-500 truncate">{preset.tagline}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'style' && (
              <div className="space-y-4">
                <div>
                  <span className="block text-xs font-bold text-slate-600 mb-1.5">Estilo de Cabelo</span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {HAIR_OPTIONS.map((h) => (
                      <button
                        key={h.id}
                        onClick={() => patch({ hairStyle: h.id })}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                          avatar.hairStyle === h.id
                            ? 'bg-sky-500 text-white border-sky-500'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold text-slate-600 mb-1.5">Cor do Cabelo</span>
                  <div className="flex flex-wrap gap-2">
                    {HAIR_COLORS.map((c) => (
                      <button
                        key={c}
                        onClick={() => patch({ hairColor: c })}
                        style={{ backgroundColor: c }}
                        className={`w-8 h-8 rounded-full border-2 cursor-pointer ${
                          avatar.hairColor === c ? 'border-sky-500 scale-110' : 'border-white shadow'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="block text-xs font-bold text-slate-600 mb-1.5">Blusa / Moletom</span>
                    <div className="flex gap-1.5 mb-2">
                      {(
                        [
                          { id: 'hoodie', label: 'Moletom' },
                          { id: 'tee', label: 'Camiseta' },
                          { id: 'jacket', label: 'Jaqueta' },
                        ] as Array<{ id: TopStyle; label: string }>
                      ).map((st) => (
                        <button
                          key={st.id}
                          onClick={() => patch({ topStyle: st.id })}
                          className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            avatar.topStyle === st.id
                              ? 'bg-indigo-500 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {CLOTH_COLORS.map((c) => (
                        <button
                          key={c}
                          onClick={() => patch({ topColor: c })}
                          style={{ backgroundColor: c }}
                          className={`w-7 h-7 rounded-lg border-2 cursor-pointer ${
                            avatar.topColor === c ? 'border-sky-500 scale-110' : 'border-slate-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-bold text-slate-600 mb-1.5">Calça / Saia</span>
                    <div className="flex gap-1.5 mb-2">
                      {(
                        [
                          { id: 'baggy_cargo', label: 'Cargo' },
                          { id: 'wide_sweats', label: 'Larga' },
                          { id: 'pleated_skirt', label: 'Saia' },
                        ] as Array<{ id: BottomStyle; label: string }>
                      ).map((bt) => (
                        <button
                          key={bt.id}
                          onClick={() => patch({ bottomStyle: bt.id })}
                          className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            avatar.bottomStyle === bt.id
                              ? 'bg-pink-500 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {bt.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {CLOTH_COLORS.map((c) => (
                        <button
                          key={c}
                          onClick={() => patch({ bottomColor: c })}
                          style={{ backgroundColor: c }}
                          className={`w-7 h-7 rounded-lg border-2 cursor-pointer ${
                            avatar.bottomColor === c ? 'border-pink-500 scale-110' : 'border-slate-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'face' && (
              <div className="space-y-4">
                <div>
                  <span className="block text-xs font-bold text-slate-600 mb-1.5">Tom de Pele</span>
                  <div className="flex flex-wrap gap-2">
                    {SKIN_TONES.map((c) => (
                      <button
                        key={c}
                        onClick={() => patch({ skinColor: c })}
                        style={{ backgroundColor: c }}
                        className={`w-8 h-8 rounded-full border-2 cursor-pointer ${
                          avatar.skinColor === c ? 'border-sky-500 scale-110' : 'border-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold text-slate-600 mb-1.5 flex items-center gap-1">
                    <Smile className="w-3.5 h-3.5" /> Expressão Facial
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {EXPRESSION_OPTIONS.map((ex) => (
                      <button
                        key={ex.id}
                        onClick={() => patch({ expression: ex.id })}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                          avatar.expression === ex.id
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {ex.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold text-slate-600 mb-1.5">Estampa da Roupa</span>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'star', label: 'Estrela' },
                        { id: 'crown', label: 'Coroa' },
                        { id: 'bow', label: 'Laço' },
                        { id: 'diamond', label: 'Diamante' },
                        { id: 'none', label: 'Lisa' },
                      ] as Array<{ id: TopEmblem; label: string }>
                    ).map((em) => (
                      <button
                        key={em.id}
                        onClick={() => patch({ topEmblem: em.id })}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                          avatar.topEmblem === em.id
                            ? 'bg-sky-500 text-white border-sky-500'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {em.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold text-slate-600 mb-1.5">Acessório</span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {ACCESSORY_OPTIONS.map((ac) => (
                      <button
                        key={ac.id}
                        onClick={() => patch({ accessory: ac.id })}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                          avatar.accessory === ac.id
                            ? 'bg-indigo-500 text-white border-indigo-500'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {ac.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            onClick={() => onSave(name.trim() || 'Explorador', avatar)}
            className="game-btn px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-emerald-500 to-teal-500 shadow-lg shadow-emerald-500/25 flex items-center gap-2 cursor-pointer"
          >
            <UserCheck className="w-4 h-4" />
            Salvar Personagem
          </button>
        </div>
      </div>
    </div>
  );
}
