import React from 'react';
import {
  Coins,
  Crown,
  Flame,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import {
  checkBuildingEligibility,
  computeProvinceDemographics,
  HistoricalEraId,
} from '../game/grandStrategy';
import {
  BUILDING_DEFS,
  formatCompactNumber,
  getBuildingCost,
  getBuildingTextForEra,
  RESOURCE_DEFS,
} from '../game/rules';
import { BuildingType, ProvinceInfo, ResourceType, TaxPolicy } from '../game/types';
import { PixelBuildingIcon } from './PixelBuildingIcon';

interface ProvinceCardProps {
  province: ProvinceInfo;
  localPlayerId?: number;
  playerGold: number;
  buildingsCount: Record<BuildingType, number>;
  currentEra?: HistoricalEraId;
  nationTroopRatio?: number;
  taxPolicy?: TaxPolicy;
  inflationPct?: number;
  onClose: () => void;
  onInvestEconomy: (provinceId: number) => void;
  onInvestManpower: (provinceId: number) => void;
  onFortify: (provinceId: number) => void;
  onAssimilate: (provinceId: number) => void;
  onBuildInProvince: (type: BuildingType, provinceId: number) => void;
  onRelocateCapital?: (provinceId: number) => void;
  onOpenPuppetCreator?: () => void;
  onQuickPuppetFromProvince?: (provinceId: number) => void;
  onScorchProvince?: (provinceId: number) => void;
}

const QUICK_BUILD_TYPES: BuildingType[] = [
  'city',
  'farm',
  'granary',
  'bank',
  'market',
  'factory',
  'barracks',
  'university',
  'court',
  'monument',
  'defense',
  'port',
];

export const ProvinceCard: React.FC<ProvinceCardProps> = ({
  province,
  localPlayerId = 1,
  playerGold,
  buildingsCount,
  currentEra = 'medieval',
  nationTroopRatio = 0.25,
  taxPolicy = 'balanced',
  inflationPct = 2,
  onClose,
  onInvestEconomy,
  onInvestManpower,
  onFortify,
  onAssimilate,
  onBuildInProvince,
  onRelocateCapital,
  onOpenPuppetCreator,
  onQuickPuppetFromProvince,
  onScorchProvince,
}) => {
  const [provTab, setProvTab] = React.useState<'manage' | 'demo'>('manage');
  const isOwnedByPlayer = province.ownerId === localPlayerId;
  const slotsFull = province.buildingsInProvince >= province.maxSlots;
  const quickCandidates = province.isCoastal
    ? QUICK_BUILD_TYPES
    : QUICK_BUILD_TYPES.filter((t) => t !== 'port');
  const relocateCooldown = Math.max(0, Math.ceil(province.capitalRelocateCooldown ?? 0));
  const demo = computeProvinceDemographics({
    province,
    ownerName: province.ownerName || 'Netral',
    era: currentEra,
    nationTroopRatio,
    taxPolicy,
    inflationPct,
  });

  return (
    <section
      data-testid="province-card"
      aria-label={`Panel Provinsi ${province.name}`}
      className="fixed bottom-[34px] inset-x-1 sm:bottom-auto sm:top-[58px] sm:left-2 sm:right-auto sm:w-[258px] max-w-none sm:max-w-[90vw] max-h-[33dvh] sm:max-h-[68dvh] overflow-y-auto z-30 pointer-events-auto rounded-md bg-[#0a121f]/94 border border-amber-500/35 shadow-xl p-1.5 text-[9px] sm:text-[9.5px] text-slate-100 space-y-1"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-1.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 min-w-0 flex-wrap">
            <span
              className="w-2 h-2 rounded-full border border-white/70 shrink-0"
              style={{ backgroundColor: province.ownerColorHex }}
            />
            <h3 className="font-display text-[11px] sm:text-xs font-bold text-white tracking-wide truncate max-w-[125px]">
              {province.name}
            </h3>
            {province.isCapitalProvince && (
              <span className="px-1 py-0 rounded bg-amber-500/20 border border-amber-400/60 text-[7.5px] font-bold text-amber-300 flex items-center gap-0.5 shrink-0">
                <Star className="w-2 h-2 fill-amber-400 text-amber-400" />
                Ibu
              </span>
            )}
            <span className="px-1 py-0 rounded bg-[#142742] border border-slate-600/50 text-[8px] font-semibold text-sky-200 shrink-0">
              {isOwnedByPlayer
                ? `Milikmu (${province.playerSharePct}%)`
                : province.ownerId > 0
                  ? `${province.ownerName} (${province.ownerSharePct}%)`
                  : 'Bebas'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0 mt-0.5 text-[8.5px] text-slate-300 font-mono-num leading-tight">
            <span className="text-emerald-300 font-semibold">
              {province.terrainName}
              {province.defenseBonusPct > 0 ? ` (+${province.defenseBonusPct}%)` : ''}
            </span>
            <span className="text-amber-300">x{province.baseTax.toFixed(1)}</span>
            {province.provinceIncomePerSec > 0 && (
              <span className="text-emerald-300 font-bold">
                +{formatCompactNumber(province.provinceIncomePerSec)}/d
              </span>
            )}
            {province.seasonalModPct !== 0 && (
              <span
                className={`font-bold ${
                  province.seasonalModPct > 0 ? 'text-emerald-300' : 'text-rose-400'
                }`}
              >
                Msm {province.seasonalModPct > 0 ? `+${province.seasonalModPct}%` : `${province.seasonalModPct}%`}
              </span>
            )}
            <span className="text-sky-200 flex items-center gap-0.5">
              <Users className="w-2 h-2 text-sky-400" />
              {formatCompactNumber(province.population)}
            </span>
            {province.resource !== ResourceType.None && (
              <span
                className="font-semibold"
                style={{ color: RESOURCE_DEFS[province.resource]?.accentHex ?? '#a3e635' }}
              >
                {province.resourceName}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          data-testid="prov-close"
          aria-label="Tutup panel provinsi"
          onClick={onClose}
          className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <X className="w-3 h-3" />
        </button>
      </div>

      {/* Core / Assimilation & Unrest Meter */}
      <div className="rounded bg-[#081222] border border-slate-700/70 px-1.5 py-1 space-y-0.5">
        <div className="flex items-center justify-between gap-1.5 text-[8.5px]">
          <div className="flex items-center gap-1.5 font-mono-num">
            <span className="text-emerald-300 font-bold">
              Inti: {province.assimilatedPct}%
            </span>
            <span
              className={`font-bold ${
                province.unrestPct >= 35
                  ? 'text-rose-400'
                  : province.unrestPct > 0
                    ? 'text-amber-300'
                    : 'text-slate-400'
              }`}
            >
              Rusuh: {province.unrestPct}%
            </span>
          </div>
          {isOwnedByPlayer && province.unrestPct > 0 && (
            <button
              type="button"
              data-testid="prov-assimilate"
              disabled={playerGold < province.assimilateCost}
              onClick={() => onAssimilate(province.id)}
              className="px-1.5 py-0.5 rounded bg-teal-600 hover:bg-teal-500 disabled:opacity-45 text-white font-bold text-[8px] font-mono-num cursor-pointer disabled:cursor-not-allowed flex items-center gap-0.5 shrink-0"
            >
              <Sparkles className="w-2 h-2" />
              Asim ({formatCompactNumber(province.assimilateCost)})
            </button>
          )}
        </div>
        <div className="w-full h-1 rounded-full bg-slate-800 overflow-hidden flex">
          <div
            className="h-full bg-emerald-400 transition-all duration-150"
            style={{ width: `${province.assimilatedPct}%` }}
          />
          {province.unrestPct > 0 && (
            <div
              className="h-full bg-amber-500 transition-all duration-150"
              style={{ width: `${province.unrestPct}%` }}
            />
          )}
        </div>
      </div>

      {/* Compact Tab Switcher: Kelola vs Demografi Penduduk */}
      <div className="grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={() => setProvTab('manage')}
          className={`py-0.5 rounded text-[8.5px] font-bold cursor-pointer transition-colors ${
            provTab === 'manage'
              ? 'bg-amber-600 text-slate-950'
              : 'bg-[#081222] text-slate-300 border border-slate-700/70'
          }`}
        >
          Kelola &amp; Bangun
        </button>
        <button
          type="button"
          data-testid="prov-tab-demo"
          onClick={() => setProvTab('demo')}
          className={`py-0.5 rounded text-[8.5px] font-bold cursor-pointer transition-colors ${
            provTab === 'demo'
              ? 'bg-sky-600 text-white'
              : 'bg-[#081222] text-slate-300 border border-slate-700/70'
          }`}
        >
          Demografi &amp; Kerja
        </button>
      </div>

      {provTab === 'demo' && (
        <div className="rounded-lg bg-[#081222] border border-sky-500/35 p-2 space-y-1.5 text-[10px]">
          <div className="grid grid-cols-3 gap-1 font-mono-num text-center">
            <div className="rounded bg-[#0d192c] p-1">
              <div className="text-[8.5px] text-slate-400">Penduduk</div>
              <div className="text-white font-bold">{formatCompactNumber(demo.totalPopulation)}</div>
            </div>
            <div className="rounded bg-[#0d192c] p-1">
              <div className="text-[8.5px] text-slate-400">Tumbuh</div>
              <div className={demo.growthPct >= 0 ? 'text-emerald-300 font-bold' : 'text-rose-400 font-bold'}>
                {demo.growthPct >= 0 ? `+${demo.growthPct}%` : `${demo.growthPct}%`}
              </div>
            </div>
            <div className="rounded bg-[#0d192c] p-1">
              <div className="text-[8.5px] text-slate-400">Urban</div>
              <div className="text-sky-300 font-bold">{demo.urbanizationPct}%</div>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-1 space-y-0.5 font-mono-num">
            <div className="text-[9px] text-amber-300 font-sans font-bold uppercase">Tenaga Kerja</div>
            <div className="flex justify-between"><span className="text-slate-300 font-sans">Pertanian</span><span className="text-emerald-300">{formatCompactNumber(demo.agriWorkers)}</span></div>
            <div className="flex justify-between"><span className="text-slate-300 font-sans">Industri</span><span className="text-amber-200">{formatCompactNumber(demo.industryWorkers)}</span></div>
            <div className="flex justify-between"><span className="text-slate-300 font-sans">Jasa</span><span className="text-sky-300">{formatCompactNumber(demo.serviceWorkers)}</span></div>
            <div className="flex justify-between"><span className="text-slate-300 font-sans">Pengangguran</span><span className="text-slate-400">{formatCompactNumber(demo.unemployed)}</span></div>
            <div className="flex justify-between">
              <span className="text-rose-300 font-sans">Direkrut Tentara</span>
              <span className="text-rose-300 font-bold">{formatCompactNumber(demo.recruitedSoldiers)} (-{demo.taxPenaltyFromDraftPct}% pjk)</span>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-1 grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono-num">
            <div className="flex justify-between"><span className="text-slate-400 font-sans">Literasi</span><span className="text-sky-300">{demo.literacyPct}%</span></div>
            <div className="flex justify-between"><span className="text-slate-400 font-sans">Kesehatan</span><span className="text-emerald-300">{demo.healthPct}%</span></div>
            <div className="flex justify-between"><span className="text-slate-400 font-sans">Kepuasan</span><span className={demo.approvalPct < 45 ? 'text-rose-400' : 'text-amber-200'}>{demo.approvalPct}%</span></div>
            <div className="flex justify-between"><span className="text-slate-400 font-sans">Stabilitas</span><span className="text-emerald-200">{demo.stabilityPct}%</span></div>
          </div>

          <div className="border-t border-slate-800 pt-1 text-[9.5px] text-slate-300 space-y-0.5">
            <div><strong className="text-amber-200">Budaya:</strong> {demo.majorityCulture} (min: {demo.minorityCulture})</div>
            <div><strong className="text-sky-200">Agama:</strong> {demo.majorityReligion} (min: {demo.minorityReligion})</div>
          </div>
        </div>
      )}

      {/* Provincial Investments & Capital/Puppet Actions */}
      {isOwnedByPlayer && provTab === 'manage' && (
        <>
          <div className="rounded bg-[#081222] border border-slate-700/70 p-1.5 space-y-1">
            <div className="flex items-center justify-between text-[8.5px] gap-1">
              <span className="font-bold text-slate-300 uppercase tracking-wider">
                Pengembangan
              </span>
              <span className="font-mono-num text-amber-200 font-semibold truncate">
                E{province.economyLevel} · R{province.manpowerLevel} · B{province.fortLevel}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                data-testid="prov-invest-eco"
                disabled={playerGold < province.investEconomyCost}
                onClick={() => onInvestEconomy(province.id)}
                className="py-0.5 px-1 rounded bg-emerald-700 hover:bg-emerald-600 disabled:opacity-45 text-white font-bold text-[8.5px] font-mono-num cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-0.5"
              >
                <Coins className="w-2.5 h-2.5 shrink-0" />
                +{formatCompactNumber(province.investEconomyCost)}
              </button>
              <button
                type="button"
                data-testid="prov-invest-manpower"
                disabled={playerGold < province.investManpowerCost}
                onClick={() => onInvestManpower(province.id)}
                className="py-0.5 px-1 rounded bg-sky-700 hover:bg-sky-600 disabled:opacity-45 text-white font-bold text-[8.5px] font-mono-num cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-0.5"
              >
                <Users className="w-2.5 h-2.5 shrink-0" />
                +{formatCompactNumber(province.investManpowerCost)}
              </button>
              <button
                type="button"
                data-testid="prov-fortify"
                disabled={playerGold < province.fortifyCost || province.fortLevel >= 5}
                onClick={() => onFortify(province.id)}
                className="py-0.5 px-1 rounded bg-amber-700 hover:bg-amber-600 disabled:opacity-45 text-white font-bold text-[8.5px] font-mono-num cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-0.5"
              >
                <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                {province.fortLevel >= 5
                  ? 'Maks'
                  : `+${formatCompactNumber(province.fortifyCost)}`}
              </button>
            </div>

            {(onRelocateCapital || onOpenPuppetCreator || onQuickPuppetFromProvince || onScorchProvince) && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 pt-1 border-t border-slate-800/80">
                {onRelocateCapital && (
                  <button
                    type="button"
                    data-testid="prov-relocate-capital"
                    disabled={Boolean(province.isCapitalProvince) || relocateCooldown > 0}
                    onClick={() => onRelocateCapital(province.id)}
                    title="Pindahkan Ibu Kota ke provinsi ini (jeda 6 menit untuk memindahkannya lagi)"
                    className="py-0.5 px-1 rounded bg-amber-600/90 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-[8.5px] cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-0.5"
                  >
                    <Star className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">
                      {province.isCapitalProvince
                        ? 'Ibu Kota'
                        : relocateCooldown > 0
                          ? `${Math.floor(relocateCooldown / 60)}:${String(relocateCooldown % 60).padStart(2, '0')}`
                          : 'Ibu Kota'}
                    </span>
                  </button>
                )}
                {(onQuickPuppetFromProvince || onOpenPuppetCreator) && (
                  <button
                    type="button"
                    data-testid="prov-open-puppet"
                    onClick={() => {
                      if (onQuickPuppetFromProvince && !province.isCapitalProvince) {
                        onQuickPuppetFromProvince(province.id);
                      } else if (onOpenPuppetCreator) {
                        onOpenPuppetCreator();
                      }
                    }}
                    title="Pilih langsung di peta untuk menciptakan Negara Boneka"
                    className="py-0.5 px-1 rounded bg-violet-700 hover:bg-violet-600 text-white font-bold text-[8.5px] cursor-pointer flex items-center justify-center gap-0.5"
                  >
                    <Crown className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">Boneka</span>
                  </button>
                )}
                {onScorchProvince && !province.isCapitalProvince && (
                  <button
                    type="button"
                    data-testid="prov-scorch"
                    disabled={Boolean(province.isScorched)}
                    onClick={() => onScorchProvince(province.id)}
                    title="Bumi Hangus: +1 Benteng darurat selama 90d, korbankan 1 Lv Ekonomi lokal"
                    className="col-span-2 sm:col-span-1 py-0.5 px-1 rounded bg-orange-800 hover:bg-orange-700 disabled:bg-slate-800 disabled:text-amber-400 text-white font-bold text-[8.5px] cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-0.5"
                  >
                    <Flame className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">
                      {province.isScorched ? 'Terbakar' : 'Hangus'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Building Slots + 8-Bit 1-Click Direct Build */}
          <div className="rounded bg-[#081222] border border-slate-700/70 p-1.5 space-y-1">
            <div className="flex flex-col gap-0 text-[8.5px]">
              <span className="font-bold text-slate-300 uppercase tracking-wider">
                Slot Bangunan ({province.buildingsInProvince}/{province.maxSlots})
              </span>
              <span className="text-[8px] text-amber-300/95 leading-snug whitespace-normal break-words">
                Sinergi: {province.bestBuildingsHint}
              </span>
            </div>

            <div className="flex items-center gap-1 flex-wrap">
              {Array.from({ length: province.maxSlots }).map((_, idx) => {
                const bType = province.provinceBuildings[idx];
                return (
                  <span
                    key={idx}
                    className={`px-1 py-0.5 rounded border text-[8px] font-semibold flex items-center gap-0.5 ${
                      bType
                        ? 'bg-[#122642] border-sky-500/50 text-white'
                        : 'bg-[#060e1a] border-slate-700/80 text-slate-500'
                    }`}
                  >
                    {bType ? (
                      <>
                        <PixelBuildingIcon type={bType} className="w-2.5 h-2.5 shrink-0" />
                        {BUILDING_DEFS[bType].shortName}
                      </>
                    ) : (
                      'Kosong'
                    )}
                  </span>
                );
              })}
            </div>

            <div className="pt-1 border-t border-slate-800/80">
              <div className="text-[8px] text-slate-400 mb-0.5 flex items-center justify-between">
                <span>Bangun 1-Klik:</span>
                {slotsFull && (
                  <span className="text-amber-300 font-semibold flex items-center gap-0.5">
                    <Flame className="w-2 h-2" />
                    Penuh (+Eko)
                  </span>
                )}
              </div>
              <div className="grid grid-cols-4 gap-0.5">
                {quickCandidates.map((type) => {
                  const def = BUILDING_DEFS[type];
                  const cost = getBuildingCost(type, buildingsCount[type]);
                  const elig = checkBuildingEligibility({
                    type,
                    currentEra,
                    isCoastal: province.isCoastal,
                    biome: province.biome,
                    terrain: province.terrainType,
                    resource: province.resource,
                  });
                  const disabled = slotsFull || playerGold < cost || !elig.ok;
                  const titleText = !elig.ok
                    ? `${def.name}: ${elig.reason}`
                    : slotsFull
                      ? 'Slot provinsi penuh (+Eko untuk membuka slot baru)'
                      : playerGold < cost
                        ? `Kas tidak cukup (butuh ${formatCompactNumber(cost)})`
                        : `${def.name}: ${getBuildingTextForEra(type, currentEra).desc}`;
                  return (
                    <button
                      key={type}
                      type="button"
                      data-testid={`prov-build-${type}`}
                      disabled={disabled}
                      onClick={() => onBuildInProvince(type, province.id)}
                      title={titleText}
                      className="px-0.5 py-0.5 rounded bg-[#12233c] hover:bg-[#1b3459] border border-slate-600/50 disabled:opacity-40 disabled:cursor-not-allowed flex flex-col items-center text-center cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-0.5 text-[7.5px] font-bold text-white truncate max-w-full">
                        <PixelBuildingIcon type={type} className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">{def.shortName}</span>
                      </div>
                      <span className={`font-mono-num text-[7.5px] leading-tight ${!elig.ok ? 'text-rose-400' : 'text-amber-300'}`}>
                        {!elig.ok ? 'Kunci' : formatCompactNumber(cost)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
};
