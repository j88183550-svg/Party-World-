import { useEffect, useState } from 'react';
import { Code2, Copy, Download, Settings, Volume2, VolumeX, X } from 'lucide-react';
import type { GameSettings } from '../shared/types.ts';

interface StudioFile {
  path: string;
  category: 'blender' | 'roblox';
  language: string;
  content: string;
}

interface Props {
  initialTab?: 'settings' | 'studio';
  settings: GameSettings;
  onUpdateSettings: (s: GameSettings) => void;
  onClose: () => void;
}

export function SettingsAndStudioModal({
  initialTab = 'settings',
  settings,
  onUpdateSettings,
  onClose,
}: Props) {
  const [tab, setTab] = useState<'settings' | 'studio'>(initialTab);
  const [files, setFiles] = useState<StudioFile[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/studio-kit')
      .then((r) => r.json())
      .then((data: { files: StudioFile[] }) => {
        setFiles(data.files || []);
        if (data.files?.length > 0) {
          setSelectedPath(data.files[0].path);
        }
      })
      .catch(() => {});
  }, []);

  const activeFile = files.find((f) => f.path === selectedPath);

  const downloadFile = (file: StudioFile) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.path.split('/').pop() || 'script.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-6">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl border-2 border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            {tab === 'settings' ? <Settings className="w-6 h-6 text-sky-400" /> : <Code2 className="w-6 h-6 text-sky-400" />}
            <h2 className="text-xl font-bold font-display">
              {tab === 'settings' ? 'Configurações do Jogo' : 'Studio Kit: Blender & Roblox Luau'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab('settings')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                tab === 'settings' ? 'bg-sky-500 text-white' : 'bg-white/10 text-slate-200'
              }`}
            >
              Configurações
            </button>
            <button
              onClick={() => setTab('studio')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                tab === 'studio' ? 'bg-sky-500 text-white' : 'bg-white/10 text-slate-200'
              }`}
            >
              Blender & Roblox Kit ({files.length})
            </button>
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto">
          {tab === 'settings' ? (
            <div className="max-w-lg mx-auto space-y-5 py-2">
              <div className="p-4 rounded-2xl border border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {settings.sfxEnabled ? (
                    <Volume2 className="w-5 h-5 text-emerald-500" />
                  ) : (
                    <VolumeX className="w-5 h-5 text-slate-400" />
                  )}
                  <div>
                    <div className="font-bold text-sm text-slate-900">Efeitos Sonoros</div>
                    <div className="text-xs text-slate-500">Sons de pulo, moedas, pesca e vitória</div>
                  </div>
                </div>
                <button
                  onClick={() => onUpdateSettings({ ...settings, sfxEnabled: !settings.sfxEnabled })}
                  className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    settings.sfxEnabled ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {settings.sfxEnabled ? 'Ativado' : 'Mudo'}
                </button>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="font-bold text-sm text-slate-900">Qualidade Gráfica 3D</div>
                  <div className="text-xs text-slate-500">Sombras dinâmicas e resolução do canvas</div>
                </div>
                <div className="flex gap-1.5">
                  {(['high', 'medium'] as const).map((q) => (
                    <button
                      key={q}
                      onClick={() => onUpdateSettings({ ...settings, graphicsQuality: q })}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                        settings.graphicsQuality === q
                          ? 'bg-sky-500 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {q === 'high' ? 'Alta' : 'Otimizada'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200">
                <div className="flex justify-between text-sm font-bold text-slate-900 mb-2">
                  <span>Sensibilidade da Câmera</span>
                  <span className="font-mono-num text-sky-600">{settings.cameraSensitivity.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.1}
                  value={settings.cameraSensitivity}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, cameraSensitivity: Number(e.target.value) })
                  }
                  className="w-full accent-sky-500"
                />
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="font-bold text-sm text-slate-900">Controles Touch na Tela</div>
                  <div className="text-xs text-slate-500">Joystick virtual e botão de pulo para celular</div>
                </div>
                <button
                  onClick={() =>
                    onUpdateSettings({ ...settings, showMobileControls: !settings.showMobileControls })
                  }
                  className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    settings.showMobileControls ? 'bg-sky-500 text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {settings.showMobileControls ? 'Visível' : 'Automático'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-4 space-y-2">
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 leading-relaxed">
                  <strong>Transparência Técnica:</strong> Este servidor web não possui o binário do Blender instalado para gerar arquivos <code>.fbx</code> automaticamente. Abaixo estão os scripts reais criados no projeto para executar no <strong>Blender</strong> e importar no <strong>Roblox Studio</strong>.
                </div>

                {files.map((f) => (
                  <button
                    key={f.path}
                    onClick={() => setSelectedPath(f.path)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      selectedPath === f.path
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="truncate">{f.path.split('/').pop()}</div>
                    <div className="text-[11px] opacity-70 truncate">{f.path}</div>
                  </button>
                ))}
              </div>

              <div className="md:col-span-8 flex flex-col">
                {activeFile && (
                  <>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono-num text-xs font-bold text-slate-600">
                        {activeFile.path}
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            navigator.clipboard?.writeText(activeFile.content).catch(() => {});
                            setCopied(true);
                            setTimeout(() => setCopied(false), 1600);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          {copied ? 'Copiado!' : 'Copiar'}
                        </button>
                        <button
                          onClick={() => downloadFile(activeFile)}
                          className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Baixar
                        </button>
                      </div>
                    </div>
                    <pre className="p-4 rounded-2xl bg-slate-950 text-slate-100 text-xs font-mono-num overflow-auto max-h-[55vh] leading-relaxed">
                      {activeFile.content}
                    </pre>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
