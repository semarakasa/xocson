import React, { useEffect, useMemo, useState } from 'react';
import { Anchor, Check, Crown, MapPin, Search, Shuffle, X } from 'lucide-react';
import { FLAG_DEFS, FlagId } from '../game/flags';
import { BUILDING_DEFS, formatCompactNumber, getBuildingCost, NATION_PALETTE, PLAYER_RANDOM_NAMES } from '../game/rules';
import { computePuppetBuildSplit, PUPPET_MANDATE_DEFS } from '../game/geopolitics';
import { BuildingType, ManagedPuppetSummary, PuppetMandate, PuppetSubsidyMode } from '../game/types';
import { FlagIcon } from './FlagIcon';
import { PixelBuildingIcon } from './PixelBuildingIcon';

export interface PuppetProvinceOption {
  id: number;
  name: string;
  tileCount: number;
  baseTax: number;
  isCoastal: boolean;
}

interface PuppetCreatorModalProps {
  provinces: PuppetProvinceOption[];
  playerName: string;
  playerTotalTiles: number;
  playerGold?: number;
  managedPuppets?: ManagedPuppetSummary[];
  initialSelectedIds?: number[];
  onStartMapPick?: (currentIds: number[]) => void;
  onClose: () => void;
  onCreatePuppet: (
    provinceIds: number[],
    puppetName: string,
    flagId: FlagId,
    colorIndex: number
  ) => void;
  onUpdatePuppetPolicy?: (
    puppetId: number,
    patch: {
      mandate?: PuppetMandate;
      tributePct?: number;
      sdaSharePct?: number;
      militaryAccess?: boolean;
      forceJoinWar?: boolean;
      forceEmbargo?: boolean;
    }
  ) => void;
  onOrderPuppetBuild?: (
    puppetId: number,
    buildingType: BuildingType,
    provinceId: number,
    subsidyMode: PuppetSubsidyMode
  ) => { ok: boolean; reason?: string };
}

const ALL_BUILD_TYPES = Object.keys(BUILDING_DEFS) as BuildingType[];
const MANDATE_ORDER: PuppetMandate[] = ['economy', 'military', 'research', 'defense'];

export const PuppetCreatorModal: React.FC<PuppetCreatorModalProps> = ({
  provinces,
  playerName,
  playerTotalTiles,
  playerGold = 0,
  managedPuppets = [],
  initialSelectedIds,
  onStartMapPick,
  onClose,
  onCreatePuppet,
  onUpdatePuppetPolicy,
  onOrderPuppetBuild,
}) => {
  const [tab, setTab] = useState<'create' | 'manage'>(() =>
    managedPuppets.length > 0 && (!initialSelectedIds || initialSelectedIds.length === 0) ? 'create' : 'create'
  );
  const [selectedPuppetId, setSelectedPuppetId] = useState<number>(() => managedPuppets[0]?.id ?? -1);
  const [orderBuilding, setOrderBuilding] = useState<BuildingType>('refinery');
  const [orderProvinceId, setOrderProvinceId] = useState<number>(0);
  const [subsidyMode, setSubsidyMode] = useState<PuppetSubsidyMode>('subsidy50');
  const [orderFeedback, setOrderFeedback] = useState<string | null>(null);
  const activePuppet = managedPuppets.find((p) => p.id === selectedPuppetId) ?? managedPuppets[0] ?? null;
  const [selectedIds, setSelectedIds] = useState<number[]>(() => {
    if (initialSelectedIds && initialSelectedIds.length > 0) return [...initialSelectedIds];
    return provinces.length > 0 && provinces[0].tileCount >= 4 && playerTotalTiles - provinces[0].tileCount >= 6
      ? [provinces[0].id]
      : [];
  });
  useEffect(() => {
    if (initialSelectedIds) {
      setSelectedIds([...initialSelectedIds]);
    }
  }, [initialSelectedIds]);
  const [puppetName, setPuppetName] = useState<string>(() => {
    if (initialSelectedIds && initialSelectedIds.length > 0) {
      const first = provinces.find((p) => p.id === initialSelectedIds[0]);
      if (first) return `Adipati ${first.name}`;
    }
    return provinces.length > 0 ? `Adipati ${provinces[0].name}` : 'Negara Boneka Baru';
  });
  const [flagId, setFlagId] = useState<FlagId>('crown');
  const [colorIndex, setColorIndex] = useState<number>(3);
  const [provSearch, setProvSearch] = useState('');
  const [flagSearch, setFlagSearch] = useState('');

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedTiles = useMemo(
    () => provinces.reduce((acc, p) => (selectedSet.has(p.id) ? acc + p.tileCount : acc), 0),
    [provinces, selectedSet]
  );
  const selectedTax = useMemo(
    () => provinces.reduce((acc, p) => (selectedSet.has(p.id) ? acc + p.baseTax : acc), 0),
    [provinces, selectedSet]
  );
  const remainingTiles = Math.max(0, playerTotalTiles - selectedTiles);
  const canCreate = selectedIds.length > 0 && selectedTiles >= 4 && remainingTiles >= 6;

  const filteredProvinces = useMemo(() => {
    const q = provSearch.trim().toLowerCase();
    if (!q) return provinces.slice(0, 120);
    return provinces.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 120);
  }, [provinces, provSearch]);

  const filteredFlags = useMemo(() => {
    const q = flagSearch.trim().toLowerCase();
    if (!q) return FLAG_DEFS.slice(0, 36);
    return FLAG_DEFS.filter(
      (f) => f.name.toLowerCase().includes(q) || f.id.toLowerCase().includes(q)
    ).slice(0, 36);
  }, [flagSearch]);

  const toggleProvince = (p: PuppetProvinceOption) => {
    setSelectedIds((prev) => {
      if (prev.includes(p.id)) return prev.filter((id) => id !== p.id);
      return [...prev, p.id];
    });
  };

  const handleRandomName = () => {
    const idx = Math.floor(Math.random() * PLAYER_RANDOM_NAMES.length);
    const chosen = PLAYER_RANDOM_NAMES[idx] ?? 'Adipati Nusantara';
    setPuppetName(`Boneka ${chosen}`);
  };

  const chosenColor = NATION_PALETTE[colorIndex % NATION_PALETTE.length];

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto bg-[#050c17]/80 flex items-center justify-center p-2.5 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        data-testid="puppet-creator-modal"
        aria-label="Ciptakan Negara Boneka"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88dvh] rounded-2xl bg-[#0d192c] border border-violet-400/55 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-700/70">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-wide flex items-center gap-2">
              <Crown className="w-5 h-5 text-violet-400" />
              CIPTAKAN NEGARA BONEKA
            </h2>
            <p className="text-[11px] text-slate-300">
              Lepaskan provinsi pilihanmu menjadi negara bawahan setia di bawah kendali {playerName}.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup pencipta boneka"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 px-3 sm:px-4 pt-2.5 border-b border-slate-800 bg-[#081322]">
          <button
            type="button"
            data-testid="puppet-tab-create"
            onClick={() => setTab('create')}
            className={`px-3 py-1.5 rounded-t-lg text-xs font-bold cursor-pointer border-b-2 ${
              tab === 'create'
                ? 'bg-[#0d192c] border-violet-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Ciptakan Boneka
          </button>
          <button
            type="button"
            data-testid="puppet-tab-manage"
            onClick={() => setTab('manage')}
            className={`px-3 py-1.5 rounded-t-lg text-xs font-bold cursor-pointer border-b-2 ${
              tab === 'manage'
                ? 'bg-[#0d192c] border-amber-400 text-amber-200'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Kelola Boneka ({managedPuppets.length})
          </button>
        </div>

        {tab === 'manage' ? (
          <div className="p-3 sm:p-4 overflow-y-auto space-y-3">
            {managedPuppets.length === 0 ? (
              <div className="rounded-xl bg-[#081526] border border-slate-700/70 p-6 text-center text-xs text-slate-300">
                Belum ada negara boneka. Buat di tab <strong className="text-violet-300">Ciptakan Boneka</strong> atau vasalisasi lawan lewat Diplomasi / Perjanjian Damai.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {managedPuppets.map((mp) => (
                    <button
                      key={mp.id}
                      type="button"
                      onClick={() => {
                        setSelectedPuppetId(mp.id);
                        setOrderProvinceId(mp.provinces[0]?.id ?? 0);
                        setOrderFeedback(null);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                        activePuppet?.id === mp.id
                          ? 'bg-violet-900/60 border-violet-400 text-white'
                          : 'bg-[#081526] border-slate-700 text-slate-300'
                      }`}
                    >
                      <FlagIcon flagId={mp.flagId} colorHex={mp.hex} className="w-4 h-2.5 rounded-[1px]" />
                      <span className="truncate max-w-[120px]">{mp.name}</span>
                      <span className={`font-mono-num text-[10px] ${mp.loyalty < 35 ? 'text-rose-400' : 'text-emerald-300'}`}>
                        {mp.loyalty}%
                      </span>
                    </button>
                  ))}
                </div>

                {activePuppet && (() => {
                  const chosenDef = BUILDING_DEFS[orderBuilding];
                  const baseCost = getBuildingCost(orderBuilding, 0);
                  const split = computePuppetBuildSplit(baseCost, orderBuilding, subsidyMode);
                  const provId = orderProvinceId || activePuppet.provinces[0]?.id || 0;
                  const blockReason =
                    split.playerCost > playerGold
                      ? 'Kas tidak cukup'
                      : split.puppetCost > activePuppet.gold
                        ? `Kas ${activePuppet.name} tidak cukup`
                        : subsidyMode === 'puppet' && activePuppet.loyalty < 35
                          ? 'Loyalitas boneka terlalu rendah'
                          : null;

                  return (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
                      {/* Left: Policy, Mandate & Loyalty */}
                      <div className="md:col-span-6 rounded-xl bg-[#081526] border border-slate-700/75 p-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <FlagIcon flagId={activePuppet.flagId} colorHex={activePuppet.hex} className="w-6 h-4 rounded-[1px]" />
                            <div className="min-w-0">
                              <div className="font-bold text-white truncate">{activePuppet.name}</div>
                              <div className="text-[10px] font-mono-num text-slate-400">
                                Kas {formatCompactNumber(activePuppet.gold)} · {formatCompactNumber(activePuppet.troops)} pas · {activePuppet.provinces.length} prov · {activePuppet.tilesCount} petak
                              </div>
                            </div>
                          </div>
                          <span className={`font-mono-num font-bold text-xs px-2 py-0.5 rounded border ${
                            activePuppet.loyalty < 30
                              ? 'bg-rose-950/70 border-rose-500/60 text-rose-300'
                              : activePuppet.loyalty < 55
                                ? 'bg-amber-950/60 border-amber-500/60 text-amber-300'
                                : 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300'
                          }`}>
                            Loyal {activePuppet.loyalty}%
                          </span>
                        </div>

                        <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full ${activePuppet.loyalty < 30 ? 'bg-rose-500' : activePuppet.loyalty < 55 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                            style={{ width: `${Math.max(4, activePuppet.loyalty)}%` }}
                          />
                        </div>
                        {activePuppet.loyalty < 35 && (
                          <div className="text-[10.5px] text-rose-300 bg-rose-950/40 border border-rose-500/40 rounded px-2 py-1">
                            Peringatan: Loyalitas rendah! Boneka bisa menolak perintah, memberontak, atau meminta bantuan rival.
                          </div>
                        )}

                        <div>
                          <div className="text-[10.5px] font-bold text-slate-300 mb-1">Mandat Fokus AI</div>
                          <div className="grid grid-cols-2 gap-1">
                            {MANDATE_ORDER.map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => onUpdatePuppetPolicy?.(activePuppet.id, { mandate: m })}
                                className={`px-2 py-1.5 rounded border text-[10.5px] font-bold cursor-pointer ${
                                  activePuppet.mandate === m
                                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                                    : 'bg-[#0d192c] border-slate-700 text-slate-300'
                                }`}
                              >
                                {PUPPET_MANDATE_DEFS[m].label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5 pt-1 border-t border-slate-800">
                          <div className="flex items-center justify-between gap-2 text-[10.5px]">
                            <span className="text-slate-300">Upeti Emas</span>
                            <div className="flex gap-1">
                              {[0, 10, 20, 35, 50].map((v) => (
                                <button
                                  key={v}
                                  type="button"
                                  onClick={() => onUpdatePuppetPolicy?.(activePuppet.id, { tributePct: v })}
                                  className={`px-1.5 py-0.5 rounded font-mono-num text-[10px] font-bold cursor-pointer ${
                                    activePuppet.tributePct === v ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                                  }`}
                                >
                                  {v}%
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[10.5px]">
                            <span className="text-slate-300">Bagi Hasil SDA</span>
                            <div className="flex gap-1">
                              {[0, 10, 20, 30, 40].map((v) => (
                                <button
                                  key={v}
                                  type="button"
                                  onClick={() => onUpdatePuppetPolicy?.(activePuppet.id, { sdaSharePct: v })}
                                  className={`px-1.5 py-0.5 rounded font-mono-num text-[10px] font-bold cursor-pointer ${
                                    activePuppet.sdaSharePct === v ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                                  }`}
                                >
                                  {v}%
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-1 pt-1 border-t border-slate-800">
                          <button
                            type="button"
                            onClick={() => onUpdatePuppetPolicy?.(activePuppet.id, { militaryAccess: !activePuppet.militaryAccess })}
                            className={`px-1.5 py-1.5 rounded border text-[9.5px] font-bold cursor-pointer ${
                              activePuppet.militaryAccess ? 'bg-sky-900/60 border-sky-400 text-sky-100' : 'bg-slate-900 border-slate-700 text-slate-400'
                            }`}
                          >
                            Akses Militer {activePuppet.militaryAccess ? 'ON' : 'OFF'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdatePuppetPolicy?.(activePuppet.id, { forceJoinWar: !activePuppet.forceJoinWar })}
                            className={`px-1.5 py-1.5 rounded border text-[9.5px] font-bold cursor-pointer ${
                              activePuppet.forceJoinWar ? 'bg-rose-900/60 border-rose-400 text-rose-100' : 'bg-slate-900 border-slate-700 text-slate-400'
                            }`}
                          >
                            Wajib Perang {activePuppet.forceJoinWar ? 'ON' : 'OFF'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdatePuppetPolicy?.(activePuppet.id, { forceEmbargo: !activePuppet.forceEmbargo })}
                            className={`px-1.5 py-1.5 rounded border text-[9.5px] font-bold cursor-pointer ${
                              activePuppet.forceEmbargo ? 'bg-amber-900/60 border-amber-400 text-amber-100' : 'bg-slate-900 border-slate-700 text-slate-400'
                            }`}
                          >
                            Embargo Musuh {activePuppet.forceEmbargo ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>

                      {/* Right: Direct 28-Building Instruction */}
                      <div className="md:col-span-6 rounded-xl bg-[#081526] border border-slate-700/75 p-3 space-y-2.5">
                        <div className="font-bold text-amber-200 flex items-center justify-between">
                          <span>Instruksi Pembangunan Spesifik</span>
                          <span className="font-mono-num text-[10px] text-slate-400">{activePuppet.buildingsCount} berdiri</span>
                        </div>

                        <div className="grid grid-cols-1 gap-1.5">
                          <label className="text-[10.5px] text-slate-300">
                            Pilih Bangunan (28 tipe 8-bit)
                            <div className="flex items-center gap-2 mt-1">
                              <div className="w-8 h-8 rounded bg-[#0d192c] border border-slate-700 flex items-center justify-center shrink-0">
                                <PixelBuildingIcon type={orderBuilding} className="w-5.5 h-5.5 shrink-0" />
                              </div>
                              <select
                                value={orderBuilding}
                                onChange={(e) => setOrderBuilding(e.target.value as BuildingType)}
                                className="flex-1 min-w-0 h-8 px-2 rounded bg-[#0d192c] border border-slate-600 text-xs text-white"
                              >
                                {ALL_BUILD_TYPES.map((bt) => (
                                  <option key={bt} value={bt}>
                                    {BUILDING_DEFS[bt].name} ({formatCompactNumber(getBuildingCost(bt, 0))})
                                  </option>
                                ))}
                              </select>
                            </div>
                          </label>

                          <label className="text-[10.5px] text-slate-300">
                            Provinsi Target
                            <select
                              value={provId}
                              onChange={(e) => setOrderProvinceId(Number(e.target.value))}
                              className="w-full h-8 mt-1 px-2 rounded bg-[#0d192c] border border-slate-600 text-xs text-white"
                            >
                              {activePuppet.provinces.length === 0 ? (
                                <option value={0}>Ibu Kota Boneka</option>
                              ) : (
                                activePuppet.provinces.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name} {p.isCoastal ? '(Pesisir)' : ''}
                                  </option>
                                ))
                              )}
                            </select>
                          </label>
                        </div>

                        <div>
                          <div className="text-[10.5px] text-slate-300 mb-1">Skema Biaya</div>
                          <div className="grid grid-cols-3 gap-1">
                            {(
                              [
                                { id: 'puppet', label: 'Kas Boneka', sub: `0 / ${formatCompactNumber(baseCost)}` },
                                { id: 'subsidy50', label: 'Subsidi 50%', sub: `${formatCompactNumber(Math.round(baseCost * 0.5))} / 50%` },
                                { id: 'subsidy100', label: 'Subsidi 100%', sub: `${formatCompactNumber(baseCost)} / 0` },
                              ] as const
                            ).map((sm) => (
                              <button
                                key={sm.id}
                                type="button"
                                onClick={() => setSubsidyMode(sm.id)}
                                className={`p-1.5 rounded border text-center cursor-pointer ${
                                  subsidyMode === sm.id
                                    ? 'bg-emerald-900/50 border-emerald-400 text-white'
                                    : 'bg-[#0d192c] border-slate-700 text-slate-300'
                                }`}
                              >
                                <div className="text-[10px] font-bold">{sm.label}</div>
                                <div className="text-[9px] font-mono-num text-amber-300">{sm.sub}</div>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="rounded bg-[#0d192c] border border-slate-800 p-2 text-[10px] text-slate-300 flex items-center justify-between">
                          <span>Dampak Loyalitas:</span>
                          <span className={`font-mono-num font-bold ${split.loyaltyDelta >= 0 ? 'text-emerald-300' : 'text-rose-400'}`}>
                            {split.loyaltyDelta >= 0 ? `+${split.loyaltyDelta}%` : `${split.loyaltyDelta}%`}
                          </span>
                        </div>

                        {blockReason && (
                          <div className="text-[10.5px] text-rose-300 font-semibold">
                            Alasan: {blockReason}
                          </div>
                        )}
                        {orderFeedback && (
                          <div className="text-[10.5px] text-amber-200 font-semibold">{orderFeedback}</div>
                        )}

                        <button
                          type="button"
                          data-testid="puppet-order-build-btn"
                          disabled={!!blockReason || !onOrderPuppetBuild}
                          onClick={() => {
                            if (!onOrderPuppetBuild) return;
                            const res = onOrderPuppetBuild(activePuppet.id, orderBuilding, provId, subsidyMode);
                            setOrderFeedback(
                              res.ok
                                ? `Berhasil! ${chosenDef.shortName} dibangun di ${activePuppet.name}.`
                                : res.reason ?? 'Perintah gagal.'
                            );
                          }}
                          className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-xs cursor-pointer disabled:cursor-not-allowed"
                        >
                          Perintahkan Bangun {chosenDef.shortName}
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        ) : (
        <div className="p-3 sm:p-4 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-3.5">
          {/* Province Picker */}
          <div className="md:col-span-6 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-200">
                Pilih Provinsi ({provinces.length} tersedia)
              </span>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-[11px] font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
                >
                  Kosongkan
                </button>
              )}
            </div>

            {onStartMapPick && (
              <button
                type="button"
                data-testid="puppet-pick-on-map"
                onClick={() => onStartMapPick(selectedIds)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-violet-700/90 hover:bg-violet-600 border border-violet-300/60 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <MapPin className="w-4 h-4 text-amber-300 shrink-0" />
                Klik / Ketuk Provinsi Langsung di Peta
              </button>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={provSearch}
                onChange={(e) => setProvSearch(e.target.value)}
                placeholder="Cari nama provinsi..."
                className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-[#081526] border border-slate-600/60 text-xs text-white focus:outline-none focus:border-violet-400"
              />
            </div>

            <div className="max-h-60 overflow-y-auto rounded-lg bg-[#081526] border border-slate-700/70 divide-y divide-slate-800/80">
              {filteredProvinces.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  Belum ada provinsi non-ibu kota yang bisa dilepas. Taklukkan wilayah dulu.
                </div>
              ) : (
                filteredProvinces.map((p) => {
                  const active = selectedSet.has(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      data-testid={`puppet-prov-${p.id}`}
                      onClick={() => toggleProvince(p)}
                      className={`w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left text-xs cursor-pointer transition-colors ${
                        active ? 'bg-violet-900/50 text-white' : 'hover:bg-[#11223a] text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-violet-500 border-violet-300 text-white'
                              : 'border-slate-600 bg-[#0c1b30]'
                          }`}
                        >
                          {active && <Check className="w-3 h-3" />}
                        </span>
                        <span className="font-semibold truncate">{p.name}</span>
                        {p.isCoastal && <Anchor className="w-3 h-3 text-cyan-300 shrink-0" />}
                      </div>
                      <span className="font-mono-num text-[10.5px] text-slate-300 shrink-0">
                        {p.tileCount} petak · Pjk {p.baseTax}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="rounded-lg bg-[#081222] border border-slate-700/70 p-2 text-[10.5px] font-mono-num flex items-center justify-between gap-2">
              <span className={selectedTiles >= 4 ? 'text-emerald-300' : 'text-amber-300'}>
                Boneka: {selectedIds.length} prov ({selectedTiles} petak, min 4)
              </span>
              <span className={remainingTiles >= 6 ? 'text-sky-300' : 'text-rose-400'}>
                Sisa Induk: {remainingTiles} petak (min 6)
              </span>
            </div>
          </div>

          {/* Customization */}
          <div className="md:col-span-6 flex flex-col gap-3">
            <div>
              <label htmlFor="puppet-name-input" className="block text-xs font-bold text-slate-200 mb-1">
                Nama Negara Boneka
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="puppet-name-input"
                  type="text"
                  maxLength={24}
                  value={puppetName}
                  onChange={(e) => setPuppetName(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#081526] border border-slate-600/60 text-xs text-white focus:outline-none focus:border-violet-400"
                />
                <button
                  type="button"
                  onClick={handleRandomName}
                  className="px-2.5 py-2 rounded-lg bg-[#142742] hover:bg-[#1d395e] border border-slate-600/60 text-sky-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Acak
                </button>
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-200 mb-1">Warna Wilayah</span>
              <div className="flex flex-wrap gap-1.5">
                {NATION_PALETTE.slice(0, 12).map((c, idx) => (
                  <button
                    key={c.name}
                    type="button"
                    title={c.name}
                    onClick={() => setColorIndex(idx)}
                    className={`w-6 h-6 rounded border-2 cursor-pointer transition-transform ${
                      colorIndex === idx ? 'border-white scale-110' : 'border-slate-700'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-bold text-slate-200">Bendera Boneka</span>
                <input
                  type="text"
                  value={flagSearch}
                  onChange={(e) => setFlagSearch(e.target.value)}
                  placeholder="Cari bendera..."
                  className="w-36 h-6 px-2 rounded bg-[#081526] border border-slate-700 text-[10.5px] text-white focus:outline-none focus:border-violet-400"
                />
              </div>
              <div className="grid grid-cols-6 gap-1 max-h-28 overflow-y-auto p-1 rounded-lg bg-[#081526] border border-slate-700/70">
                {filteredFlags.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    title={f.name}
                    onClick={() => setFlagId(f.id)}
                    className={`p-1 rounded border flex items-center justify-center cursor-pointer ${
                      flagId === f.id
                        ? 'bg-[#1a345a] border-violet-400'
                        : 'border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <FlagIcon flagId={f.id} colorHex={chosenColor.hex} className="w-7 h-4 rounded-[1px]" />
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-lg bg-violet-950/35 border border-violet-500/40 p-2.5 text-[11px] text-slate-200 space-y-1">
              <div className="flex items-center justify-between font-bold text-violet-200">
                <span>Ringkasan Negara Bawahan</span>
                <span className="font-mono-num text-amber-300">Pajak Dasar: {selectedTax}</span>
              </div>
              <p className="text-[10.5px] text-slate-300 leading-snug">
                Negara boneka otomatis menjadi sekutu abadi, menyetor upeti pajak, dan dapat diperintah menyerang musuh atau dianeksasi kembali kapan saja.
              </p>
            </div>

            <button
              type="button"
              data-testid="confirm-create-puppet"
              disabled={!canCreate}
              onClick={() => {
                onCreatePuppet(selectedIds, puppetName, flagId, colorIndex);
                onClose();
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-display text-base font-bold tracking-wide uppercase cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              Ciptakan Negara Boneka
            </button>
          </div>
        </div>
        )}
      </div>
    </div>
  );
};
