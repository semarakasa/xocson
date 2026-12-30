import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  Info,
  Search,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Skull,
  Star,
} from 'lucide-react';
import { FLAG_DEFS, FlagCategory } from '../game/flags';
import { MAP_OPTIONS } from '../game/maps';
import {
  NATION_PALETTE,
  pickRandomPlayerIdentity,
  resolveCapitalName,
  TRAIT_DEFS,
  VICTORY_MODE_DEFS,
} from '../game/rules';
import {
  Difficulty,
  GameConfig,
  MapId,
  NationTrait,
  VictoryMode,
  WorldCrisisMode,
} from '../game/types';
import { FlagIcon } from './FlagIcon';
import { AboutModal, HowToPlayModal } from './InfoModals';

interface TitleScreenProps {
  config: GameConfig;
  onChangeConfig: (next: GameConfig) => void;
  onStart: () => void;
  isInstallable: boolean;
  onInstall: () => void;
}

const TRAIT_ORDER: NationTrait[] = ['balanced', 'maritime', 'industrial', 'militarist', 'diplomat'];
const VICTORY_ORDER: VictoryMode[] = ['classic', 'blitz', 'total'];

const FLAG_CATEGORIES: Array<{ id: 'all' | FlagCategory; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'modern', label: 'Modern' },
  { id: 'historical', label: 'Sejarah' },
  { id: 'classic', label: 'Klasik' },
];

const CRISIS_MODES: Array<{ id: WorldCrisisMode; label: string; desc: string }> = [
  {
    id: 'historical_plus_zombie',
    label: 'Sejarah + Zombie',
    desc: 'Wabah & sejarah dunia + serbuan Zombie ekstrem',
  },
  {
    id: 'pure_historical',
    label: 'Sejarah Murni',
    desc: 'Krisis ekonomi, musim & peristiwa sejarah nyata',
  },
  {
    id: 'zombie_apocalypse',
    label: 'Kiamat Zombie',
    desc: 'Serbuan Horde Zombie tak masuk akal lebih cepat',
  },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  config,
  onChangeConfig,
  onStart,
  isInstallable,
  onInstall,
}) => {
  const [flagCat, setFlagCat] = useState<'all' | FlagCategory>('all');
  const [flagSearch, setFlagSearch] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart]);

  const activeColor = NATION_PALETTE[config.playerColorIndex % NATION_PALETTE.length];
  const resolvedCapital =
    config.playerCapitalName !== undefined
      ? config.playerCapitalName
      : resolveCapitalName(config.playerName);
  const selectedTrait = config.playerTrait ?? 'balanced';
  const selectedVictory = config.victoryMode ?? 'classic';
  const selectedCrisis = config.crisisMode ?? 'historical_plus_zombie';
  const isWorldSelected = config.mapId === 'world';

  const filteredFlags = useMemo(() => {
    const q = flagSearch.trim().toLowerCase();
    return FLAG_DEFS.filter((f) => {
      if (flagCat !== 'all' && f.category !== flagCat) return false;
      if (!q) return true;
      return f.name.toLowerCase().includes(q) || f.id.toLowerCase().includes(q);
    });
  }, [flagCat, flagSearch]);

  const handleRandomizeIdentity = () => {
    const rand = pickRandomPlayerIdentity(config.playerName);
    onChangeConfig({
      ...config,
      playerName: rand.playerName,
      playerCapitalName: rand.playerCapitalName,
      playerColorIndex: rand.playerColorIndex,
      playerFlagId: rand.playerFlagId,
    });
  };

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto touch-pan-y overscroll-contain bg-[#081526]/78 p-2.5 sm:p-5">
      <div className="min-h-full flex flex-col items-center justify-between gap-2.5">
        <div className="w-full flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 min-h-[34px]">
          <div
            data-testid="offline-mode-badge"
            className="flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-lg bg-[#0d192c]/90 border border-emerald-500/40 text-[10.5px] sm:text-[11px] font-semibold"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-emerald-200 whitespace-nowrap">
              Mode Offline<span className="hidden sm:inline"> · Tanpa Internet · Langsung Main</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="lobby-how-to-play"
              onClick={() => setGuideOpen(true)}
              className="min-h-[34px] sm:min-h-0 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0d192c]/95 border border-sky-500/45 text-[11px] font-semibold text-sky-200 hover:bg-[#172c4b] transition-colors whitespace-nowrap cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-sky-400" />
              <span>Cara Main</span>
            </button>
            <button
              type="button"
              data-testid="lobby-about-btn"
              onClick={() => setAboutOpen(true)}
              className="min-h-[34px] sm:min-h-0 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0d192c]/95 border border-emerald-500/45 text-[11px] font-semibold text-emerald-200 hover:bg-[#172c4b] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Info className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Tentang &amp; Kredit</span>
              <span className="sm:hidden">v1.0</span>
            </button>
            {isInstallable && (
              <button
                type="button"
                onClick={onInstall}
                className="min-h-[34px] sm:min-h-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0d192c] border border-slate-500/50 text-[11px] font-medium text-slate-200 hover:bg-[#172c4b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden sm:inline">Pasang Aplikasi Offline</span>
                <span className="sm:hidden">Pasang</span>
              </button>
            )}
          </div>
        </div>

        {/* Center Command Lobby Card */}
        <main className="w-full max-w-4xl rounded-xl bg-[#0d192c]/95 border border-slate-500/40 shadow-2xl p-3.5 sm:p-4">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center mb-2">
            <svg
              viewBox="0 0 260 52"
              className="w-52 sm:w-60 h-auto"
              aria-label="XOCSON Grand Strategy 8-Bit"
            >
              <g transform="translate(8, 2)">
                <polygon
                  points="24,2 44,13 44,35 24,46 4,35 4,13"
                  fill="#102542"
                  stroke={activeColor.hex}
                  strokeWidth="3"
                />
                <path
                  d="M24 12 L28 21 L38 21 L30 27 L33 36 L24 30 L15 36 L18 27 L10 21 L20 21 Z"
                  fill="#38bdf8"
                />
              </g>
              <text
                x="68"
                y="39"
                fill="#f8fafc"
                fontFamily="'Barlow Condensed', sans-serif"
                fontWeight="800"
                fontSize="38"
                letterSpacing="2.5"
              >
                XOCSON
              </text>
            </svg>
            <p className="text-[10px] sm:text-[11px] font-semibold tracking-wider text-slate-400 uppercase mt-0.5 leading-snug">
              GRAND STRATEGY · 8-BIT · 30.000 PROVINSI · 6.000.000 PIKSEL REALISTIS
            </p>
          </div>

          {/* Nation Name + Capital City Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
            <div>
              <label
                htmlFor="nation-name"
                className="block text-xs font-semibold text-slate-300 mb-1"
              >
                Nama Negara
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="nation-name"
                  type="text"
                  maxLength={24}
                  value={config.playerName}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    const prevAutoCap = resolveCapitalName(config.playerName);
                    const shouldAutoUpdateCap =
                      !config.playerCapitalName || config.playerCapitalName === prevAutoCap;
                    onChangeConfig({
                      ...config,
                      playerName: nextName,
                      playerCapitalName: shouldAutoUpdateCap
                        ? resolveCapitalName(nextName)
                        : config.playerCapitalName,
                    });
                  }}
                  placeholder="Nama Negara Acak"
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#081526] border border-slate-600/60 text-sm text-white focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  data-testid="randomize-identity"
                  onClick={handleRandomizeIdentity}
                  title="Acak Nama, Ibu Kota, Warna & Bendera (250+ Negara)"
                  aria-label="Acak Identitas Negara"
                  className="px-2.5 py-2 rounded-lg bg-[#142742] hover:bg-[#1c365c] border border-slate-600/60 text-sky-300 text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Acak
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="capital-name"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-1"
              >
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                Nama Ibu Kota
              </label>
              <input
                id="capital-name"
                type="text"
                maxLength={22}
                value={resolvedCapital}
                onChange={(e) =>
                  onChangeConfig({ ...config, playerCapitalName: e.target.value })
                }
                placeholder="Ibu Kota Negara"
                className="w-full px-3 py-2 rounded-lg bg-[#081526] border border-slate-600/60 text-sm text-amber-200 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* Color Swatches + Searchable Categorized 137+ Flag Picker */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-3">
            <div className="sm:col-span-4">
              <span className="block text-xs font-semibold text-slate-300 mb-1">
                Warna Wilayah
              </span>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {NATION_PALETTE.slice(0, 12).map((c, idx) => {
                  const selected = config.playerColorIndex === idx;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      aria-label={`Pilih warna ${c.name}`}
                      title={c.name}
                      onClick={() => onChangeConfig({ ...config, playerColorIndex: idx })}
                      className={`w-7 h-7 rounded-md border-2 transition-transform cursor-pointer ${
                        selected ? 'border-white scale-110' : 'border-slate-700 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                <span className="text-xs font-semibold text-slate-300">
                  Pilih Bendera ({FLAG_DEFS.length} Dunia &amp; Sejarah)
                </span>
                <div className="flex items-center gap-1">
                  {FLAG_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      data-testid={`flag-cat-${cat.id}`}
                      onClick={() => setFlagCat(cat.id)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                        flagCat === cat.id
                          ? 'bg-sky-600 text-white'
                          : 'bg-[#081526] text-slate-400 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="relative mb-1.5">
                <Search className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  data-testid="flag-search"
                  value={flagSearch}
                  onChange={(e) => setFlagSearch(e.target.value)}
                  placeholder="Cari bendera negara modern atau kekaisaran kuno (Majapahit, Romawi, Ottoman...)"
                  className="w-full h-7 pl-7 pr-2.5 rounded-md bg-[#081526] border border-slate-700/80 text-[11px] text-white focus:outline-none focus:border-sky-400"
                />
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-10 gap-1 max-h-20 overflow-y-auto p-1 rounded-lg bg-[#081526]/70 border border-slate-700/60">
                {filteredFlags.map((f) => {
                  const selected = config.playerFlagId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      title={f.name}
                      aria-label={`Pilih bendera ${f.name}`}
                      onClick={() => onChangeConfig({ ...config, playerFlagId: f.id })}
                      className={`p-1 rounded-md border flex items-center justify-center transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#183459] border-sky-400 scale-105 shadow-md'
                          : 'bg-[#081526]/90 border-slate-700/70 hover:border-slate-500'
                      }`}
                    >
                      <FlagIcon
                        flagId={f.id}
                        colorHex={activeColor.hex}
                        className="w-7 h-4.5 rounded-[2px]"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Nation Trait Selector */}
          <div className="mb-3">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-semibold text-slate-300">
                Karakteristik Negara
              </span>
              <span className="text-[11px] text-amber-300 font-medium truncate">
                {TRAIT_DEFS[selectedTrait].desc}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {TRAIT_ORDER.map((tId) => {
                const def = TRAIT_DEFS[tId];
                const active = selectedTrait === tId;
                return (
                  <button
                    key={tId}
                    type="button"
                    data-testid={`trait-${tId}`}
                    onClick={() => onChangeConfig({ ...config, playerTrait: tId })}
                    className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#183459] border-amber-400 text-white'
                        : 'bg-[#081526]/90 border-slate-700/70 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="text-xs font-bold whitespace-nowrap truncate">{def.name}</div>
                    <div className="text-[10px] text-slate-400 leading-snug mt-0.5 line-clamp-2">
                      {def.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Map Selector (4M World + 7 Maps at 2.8M, all 15,000 Provinces) */}
          <div className="mb-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold text-slate-300">
                Pilih Peta Pertempuran
              </span>
              <span className="font-mono-num text-[11px] text-sky-300">
                3000×2000 · 6.000.000 Piksel HD · 30.000 Provinsi
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {MAP_OPTIONS.map((m) => {
                const active = config.mapId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`map-${m.id}`}
                    onClick={() => onChangeConfig({ ...config, mapId: m.id as MapId })}
                    className={`min-h-[44px] px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#183459] border-sky-400 text-white'
                        : 'bg-[#081526]/90 border-slate-700/70 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold leading-tight whitespace-nowrap truncate">
                        {m.name}
                      </span>
                      <span className="font-mono-num text-[9.5px] text-sky-300 shrink-0">
                        6MP
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5 leading-snug whitespace-normal">
                      {m.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Victory Mode + Crisis Mode + Seed Peta */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-3">
            <div className="sm:col-span-5">
              <span className="block text-xs font-semibold text-slate-300 mb-1">
                Target Kemenangan Wilayah
              </span>
              <div className="grid grid-cols-3 gap-1">
                {VICTORY_ORDER.map((vId) => {
                  const def = VICTORY_MODE_DEFS[vId];
                  const active = selectedVictory === vId;
                  return (
                    <button
                      key={vId}
                      type="button"
                      data-testid={`victory-${vId}`}
                      onClick={() => onChangeConfig({ ...config, victoryMode: vId })}
                      className={`px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#183459] border-emerald-400 text-white'
                          : 'bg-[#081526]/90 border-slate-700/70 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-[11px] font-bold whitespace-nowrap">{def.label}</div>
                      <div className="text-[9.5px] text-slate-400 leading-snug whitespace-normal">{def.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-5">
              <span className="flex items-center gap-1 text-xs font-semibold text-slate-300 mb-1">
                <Skull className="w-3.5 h-3.5 text-lime-400" />
                Krisis Dunia &amp; Zombie
              </span>
              <div className="grid grid-cols-3 gap-1">
                {CRISIS_MODES.map((cm) => {
                  const active = selectedCrisis === cm.id;
                  return (
                    <button
                      key={cm.id}
                      type="button"
                      data-testid={`crisis-${cm.id}`}
                      title={cm.desc}
                      onClick={() => onChangeConfig({ ...config, crisisMode: cm.id })}
                      className={`px-1.5 py-1.5 rounded-lg border text-center transition-colors cursor-pointer flex items-center justify-center ${
                        active
                          ? 'bg-lime-950/80 border-lime-400 text-lime-100'
                          : 'bg-[#081526]/90 border-slate-700/70 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <span className="text-[10px] font-bold leading-tight whitespace-normal">{cm.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="map-seed-input" className="block text-xs font-semibold text-slate-300 mb-1">
                Seed Peta
              </label>
              <div className="flex items-center gap-1">
                <input
                  id="map-seed-input"
                  type="number"
                  min={0}
                  max={999999999}
                  value={config.mapSeed && config.mapSeed > 0 ? config.mapSeed : ''}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    onChangeConfig({
                      ...config,
                      mapSeed: Number.isFinite(val) && val > 0 ? val : 0,
                    });
                  }}
                  placeholder="Acak"
                  className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-[#081526] border border-slate-600/60 text-xs font-mono-num text-white focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig({
                      ...config,
                      mapSeed: Math.floor(1000 + Math.random() * 899999),
                    })
                  }
                  className="px-2 py-1.5 rounded-lg bg-[#142742] hover:bg-[#1c365c] border border-slate-600/60 text-sky-300 text-xs font-semibold cursor-pointer shrink-0"
                >
                  Acak
                </button>
              </div>
            </div>
          </div>

          {/* Difficulty (including Mode Manusia 300%) + Bot Count */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-4">
            <div className="sm:col-span-7">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-semibold text-slate-300">
                  Tingkat Kecerdasan AI
                </span>
                {config.difficulty === 'human_mode' && (
                  <span className="text-[10px] font-bold text-rose-300 flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" />
                    300% Agresif &amp; Adu Domba!
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1 p-1 rounded-lg bg-[#081526] border border-slate-700/70">
                {(
                  [
                    { id: 'casual', label: 'Santai 72%' },
                    { id: 'standard', label: 'Standar 96%' },
                    { id: 'brutal', label: 'Brutal 125%' },
                    { id: 'sangat_sulit', label: 'Sulit 144%' },
                    { id: 'human_mode', label: 'Manusia 300%' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    data-testid={`difficulty-${d.id}`}
                    onClick={() => onChangeConfig({ ...config, difficulty: d.id as Difficulty })}
                    className={`min-h-[36px] sm:min-h-0 py-1.5 px-1 rounded-md text-[10px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      config.difficulty === d.id
                        ? d.id === 'human_mode'
                          ? 'bg-gradient-to-r from-rose-700 to-amber-600 text-white font-bold'
                          : d.id === 'sangat_sulit'
                            ? 'bg-rose-600 text-white'
                            : 'bg-sky-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-5">
              <span className="block text-xs font-semibold text-slate-300 mb-1">
                Jumlah Negara Lawan (Maks 700 Bot)
              </span>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1 p-1 rounded-lg bg-[#081526] border border-slate-700/70">
                {[24, 48, 96, 150, 300, 500, 600, 700].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => onChangeConfig({ ...config, botCount: cnt })}
                    className={`min-h-[36px] sm:min-h-0 py-1.5 rounded-md text-[10.5px] font-semibold font-mono-num transition-colors whitespace-nowrap cursor-pointer ${
                      config.botCount === cnt
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {cnt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Primary Action */}
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="w-full py-3 px-6 rounded-lg bg-sky-600 hover:bg-sky-500 active:bg-sky-700 text-white font-display text-xl font-bold tracking-wider uppercase transition-colors shadow-lg cursor-pointer"
          >
            Mulai Pertempuran
          </button>
        </main>

        {/* Bottom flat control hints */}
        <p className="text-[11px] sm:text-xs text-slate-400 text-center pb-1">
          XOCSON v1.0 · Ketuk/Klik Serang · Drag Geser · Gulir/Cubit Zoom · [P] Jeda &amp; Backup · [R] Pusatkan
        </p>
      </div>
      <HowToPlayModal open={guideOpen} onClose={() => setGuideOpen(false)} />
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
};
