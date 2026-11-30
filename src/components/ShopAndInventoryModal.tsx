import { useState } from 'react';
import { Backpack, Check, Coins, Fish, ShoppingBag, Sparkles, X } from 'lucide-react';
import { SHOP_ITEMS } from '../shared/catalog.ts';
import type { FishCatch, PlayerProfile, ShopItem } from '../shared/types.ts';

interface Props {
  initialTab?: 'shop' | 'wardrobe' | 'fish';
  profile: PlayerProfile;
  onBuyOrEquip: (itemId: string) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

const CATEGORY_LABELS: Record<ShopItem['category'], string> = {
  top: 'Parte Superior',
  bottom: 'Parte Inferior',
  accessory: 'Acessório',
  hair: 'Cabelo',
  emblem: 'Emblema',
};

const FISH_RARITY_CARD: Record<FishCatch['rarity'], string> = {
  Comum: 'border-slate-200 bg-slate-50/70',
  Incomum: 'border-emerald-300 bg-emerald-50/60',
  Raro: 'border-sky-300 bg-sky-50/70',
  Lendário: 'border-amber-400 bg-amber-50/80',
};

export function ShopAndInventoryModal({
  initialTab = 'shop',
  profile,
  onBuyOrEquip,
  onClose,
}: Props) {
  const [tab, setTab] = useState<'shop' | 'wardrobe' | 'fish'>(initialTab);
  const [filter, setFilter] = useState<'all' | 'clothes' | 'accessory'>('all');
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleAction = async (itemId: string) => {
    const res = await onBuyOrEquip(itemId);
    if (res.ok) {
      setFeedback('Item equipado com sucesso!');
    } else {
      setFeedback(res.error || 'Não foi possível concluir a compra.');
    }
    setTimeout(() => setFeedback(null), 2200);
  };

  const ownedShopItems = SHOP_ITEMS.filter((item) => profile.ownedItems.includes(item.id));
  const filteredShopItems = SHOP_ITEMS.filter((item) => {
    if (filter === 'clothes') return item.category === 'top' || item.category === 'bottom';
    if (filter === 'accessory') return item.category === 'accessory';
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-6">
      <div className="hud-pop w-full max-w-3xl bg-white rounded-3xl shadow-2xl border-2 border-emerald-200 overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-emerald-500 to-teal-600 text-white">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-6 h-6" />
            <div>
              <h2 className="text-xl font-bold font-display">Loja & Inventário</h2>
              <div className="text-xs text-emerald-100 font-mono-num flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-amber-300" />
                Saldo: {profile.coins} moedas
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-4 pb-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setTab('shop')}
              className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 cursor-pointer ${
                tab === 'shop' ? 'bg-emerald-500 text-white shadow-sm' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              Loja ({SHOP_ITEMS.length})
            </button>
            <button
              onClick={() => setTab('wardrobe')}
              className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 cursor-pointer ${
                tab === 'wardrobe' ? 'bg-emerald-500 text-white shadow-sm' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Backpack className="w-4 h-4" />
              Roupas ({ownedShopItems.length})
            </button>
            <button
              onClick={() => setTab('fish')}
              className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 cursor-pointer ${
                tab === 'fish' ? 'bg-emerald-500 text-white shadow-sm' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Fish className="w-4 h-4" />
              Peixes ({profile.fishInventory.length})
            </button>
          </div>
          {feedback && (
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
              {feedback}
            </span>
          )}
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {tab === 'shop' && (
            <>
              <div className="flex items-center gap-2">
                {(
                  [
                    { id: 'all', label: 'Tudo' },
                    { id: 'clothes', label: 'Roupas' },
                    { id: 'accessory', label: 'Acessórios' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border ${
                      filter === f.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {filteredShopItems.map((item) => {
                  const owned = profile.ownedItems.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-2xl border-2 border-slate-200 bg-white flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-12 h-12 rounded-2xl shrink-0 border-2 border-black/10 shadow-sm"
                          style={{ backgroundColor: item.previewColor }}
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-emerald-700">
                            {CATEGORY_LABELS[item.category]}
                          </div>
                          <div className="font-bold text-slate-900 text-sm truncate">{item.name}</div>
                          <p className="text-xs text-slate-500 line-clamp-2">{item.description}</p>
                        </div>
                      </div>
                      <button
                        onClick={() => handleAction(item.id)}
                        className={`game-btn px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer flex items-center gap-1 ${
                          owned
                            ? 'bg-sky-500 text-white shadow-[0_3px_0_#0369a1]'
                            : profile.coins >= item.price
                            ? 'bg-amber-500 text-white shadow-[0_3px_0_#b45309]'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {owned ? (
                          <>
                            <Check className="w-3.5 h-3.5" /> Equipar
                          </>
                        ) : (
                          <span className="font-mono-num">{item.price} moedas</span>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'wardrobe' && (
            <div className="space-y-3">
              {ownedShopItems.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-sm">
                  Você ainda não comprou itens da loja. Participe de minijogos ou pesque para ganhar moedas!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {ownedShopItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-2xl border-2 border-slate-200 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-10 h-10 rounded-xl border border-black/10"
                          style={{ backgroundColor: item.previewColor }}
                        />
                        <div>
                          <div className="font-bold text-sm text-slate-900">{item.name}</div>
                          <div className="text-[11px] text-slate-500">{CATEGORY_LABELS[item.category]}</div>
                        </div>
                      </div>
                      <button
                        onClick={() => handleAction(item.id)}
                        className="game-btn px-3.5 py-1.5 rounded-xl bg-sky-500 text-white text-xs font-bold cursor-pointer shadow-[0_3px_0_#0369a1]"
                      >
                        Equipar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'fish' && (
            <div>
              {profile.fishInventory.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-sm">
                  Seu balde de pesca está vazio! Vá até o Rio na ilha para pescar.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {profile.fishInventory.map((f) => (
                    <div
                      key={f.id}
                      className={`p-3.5 rounded-2xl border-2 flex items-center justify-between ${FISH_RARITY_CARD[f.rarity]}`}
                    >
                      <div>
                        <div className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                          {f.rarity === 'Lendário' && <Sparkles className="w-3.5 h-3.5 text-amber-500" />}
                          {f.name}
                        </div>
                        <div className="text-xs text-slate-600 font-mono-num">
                          {f.rarity} · {f.weightKg} kg
                        </div>
                      </div>
                      <span className="text-xs font-mono-num font-bold text-amber-700">
                        +{f.valueCoins} moedas
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
