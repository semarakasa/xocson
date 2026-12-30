import React, { useState } from 'react';
import {
  Award,
  Check,
  Coins,
  Landmark,
  Scale,
  Shield,
  Star,
  Sword,
  Target,
  UserCheck,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import {
  ADVISOR_DEFS,
  DEFAULT_NATION_LAWS,
  formatCompactNumber,
  GENERAL_SPEC_DEFS,
  getPromoteGeneralCost,
  getRecruitGeneralCost,
  LAW_CATEGORY_LABELS,
  LAW_DEFS,
  LEGACY_DEFS,
  TAX_POLICY_DEFS,
} from '../game/rules';
import {
  computeFactionStatus,
  computeGovTransitionImpact,
  FACTION_LABELS,
  HISTORICAL_ERAS,
  HISTORICAL_GOV_DEFS,
  HistoricalEraId,
  HistoricalGovId,
} from '../game/grandStrategy';
import {
  AdvisorRole,
  GameSnapshot,
  GeneralSpec,
  GovernmentType,
  LawCategory,
  LegacyId,
  NationalLawId,
  TaxPolicy,
} from '../game/types';

interface CourtModalProps {
  snapshot: GameSnapshot;
  onClose: () => void;
  onSetGovernment: (gov: GovernmentType) => void;
  onSetHistoricalGovernment?: (govId: HistoricalGovId) => void;
  onEnactLaw: (lawId: NationalLawId) => void;
  onHireAdvisor: (role: AdvisorRole) => void;
  onRecruitGeneral: (spec: GeneralSpec) => void;
  onPromoteGeneral: (generalId: number) => void;
  onUnlockLegacy: (legacyId: LegacyId) => void;
  onSelectTaxPolicy: (policy: TaxPolicy) => void;
  onInvestEconomy: () => void;
  onCounterIntel?: () => void;
  onClaimMission?: (missionId: string) => void;
  onToggleSubsidy?: (kind: 'food' | 'energy', enabled: boolean) => void;
  onTakeLoan?: () => void;
  onRepayLoan?: () => void;
}

type CourtTab = 'gov_laws' | 'advisors_generals' | 'budget' | 'legacies_missions';

const LAW_CATEGORIES: LawCategory[] = ['economy', 'military', 'admin', 'research'];
const GENERAL_SPECS: GeneralSpec[] = ['attack', 'defense', 'siege', 'logistics'];
const TAX_ORDER: TaxPolicy[] = ['low', 'balanced', 'high'];

export const CourtModal: React.FC<CourtModalProps> = ({
  snapshot,
  onClose,
  onSetGovernment,
  onSetHistoricalGovernment,
  onEnactLaw,
  onHireAdvisor,
  onRecruitGeneral,
  onPromoteGeneral,
  onUnlockLegacy,
  onSelectTaxPolicy,
  onInvestEconomy,
  onCounterIntel,
  onClaimMission,
  onToggleSubsidy,
  onTakeLoan,
  onRepayLoan,
}) => {
  const [activeTab, setActiveTab] = useState<CourtTab>('gov_laws');
  const player = snapshot.player;
  if (!player) return null;

  const { budget } = snapshot;
  const recruitCost = getRecruitGeneralCost(snapshot.generals.length);

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto bg-[#050c17]/78 flex items-center justify-center p-2.5 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        data-testid="court-modal"
        aria-label="Pemerintahan, Hukum, Jenderal & Anggaran"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[86dvh] rounded-2xl bg-[#0d192c] border border-emerald-400/45 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-700/70">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-wide flex items-center gap-2 truncate">
              <Landmark className="w-5 h-5 text-emerald-400 shrink-0" />
              DEWAN NEGARA, HUKUM &amp; ANGGARAN
            </h2>
            <p className="text-[11px] text-slate-300 flex flex-wrap items-center gap-x-2">
              <span>
                Kas:{' '}
                <strong className="font-mono-num text-amber-300">
                  {formatCompactNumber(player.gold)}
                </strong>
              </span>
              <span>·</span>
              <span>
                Saldo:{' '}
                <strong
                  className={`font-mono-num ${
                    budget.netGold >= 0 ? 'text-emerald-300' : 'text-rose-400'
                  }`}
                >
                  {budget.netGold >= 0 ? '+' : ''}
                  {formatCompactNumber(budget.netGold)}/d
                </strong>
              </span>
              <span>·</span>
              <span>
                AE:{' '}
                <strong
                  className={`font-mono-num ${
                    snapshot.aggressiveExpansion > 35 ? 'text-rose-400' : 'text-sky-300'
                  }`}
                >
                  {snapshot.aggressiveExpansion}
                </strong>
              </span>
              <span>·</span>
              <span>
                Lelah:{' '}
                <strong
                  className={`font-mono-num ${
                    snapshot.warExhaustion >= 40 ? 'text-rose-400' : 'text-amber-200'
                  }`}
                >
                  {snapshot.warExhaustion}%
                </strong>
              </span>
              <span>·</span>
              <span>
                Tegang:{' '}
                <strong
                  className={`font-mono-num ${
                    snapshot.globalTension >= 60 ? 'text-rose-400' : 'text-emerald-300'
                  }`}
                >
                  {snapshot.globalTension}%
                </strong>
              </span>
            </p>
          </div>
          {onCounterIntel && (
            <button
              type="button"
              data-testid="btn-counter-intel"
              disabled={player.gold < 40_000}
              onClick={onCounterIntel}
              title="Kontra-Intelijen (40K): Stabilitas +12%, Kelelahan Perang -22%, redam kerusuhan"
              className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-800 hover:bg-cyan-700 disabled:bg-slate-800 disabled:text-slate-500 text-white text-[10.5px] font-bold cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5" />
              Kontra-Intel (40K)
            </button>
          )}
          <button
            type="button"
            aria-label="Tutup pemerintahan"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile Counter-Intel Quick Action Strip */}
        {onCounterIntel && (
          <div className="sm:hidden px-3 pt-2">
            <button
              type="button"
              disabled={player.gold < 40_000}
              onClick={onCounterIntel}
              className="w-full min-h-[38px] rounded-lg bg-cyan-800 hover:bg-cyan-700 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              Kontra-Intelijen (40K) · +12% Stab · -22% Lelah
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="grid grid-cols-4 sm:flex sm:items-center gap-1 sm:gap-1.5 px-3 sm:px-4 py-2 border-b border-slate-800">
          {(
            [
              { id: 'gov_laws', label: 'Pemerintahan & Hukum', short: 'Hukum', icon: Scale },
              { id: 'advisors_generals', label: `Penasihat & Jenderal (${snapshot.generals.length}/3)`, short: `Staf (${snapshot.generals.length}/3)`, icon: Sword },
              { id: 'budget', label: 'Anggaran Negara', short: 'Anggaran', icon: Wallet },
              { id: 'legacies_missions', label: 'Warisan & Misi', short: 'Misi', icon: Award },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`court-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[36px] sm:min-h-0 px-1.5 sm:px-3 py-1.5 rounded-lg text-[10.5px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#12233c] text-slate-300 hover:bg-[#1b3459]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.short}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="p-3 sm:p-4 overflow-y-auto space-y-4">
          {activeTab === 'gov_laws' && (
            <>
              <section>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    12 Sistem Pemerintahan Sejarah &amp; Faksi
                  </h3>
                  <div className="flex items-center gap-2 text-[10px] font-mono-num">
                    {(snapshot.govTransitionRemainingSec ?? 0) > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-900/60 border border-amber-500/50 text-amber-200 font-bold">
                        Transisi {snapshot.govTransitionRemainingSec}d
                      </span>
                    )}
                    <span
                      className={`px-1.5 py-0.5 rounded border font-bold ${
                        (snapshot.revolutionRiskPct ?? 0) >= 65
                          ? 'bg-rose-950 border-rose-500 text-rose-200'
                          : (snapshot.revolutionRiskPct ?? 0) >= 35
                            ? 'bg-amber-950 border-amber-500/60 text-amber-200'
                            : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                      }`}
                    >
                      Risiko Revolusi: {snapshot.revolutionRiskPct ?? 0}% ({snapshot.revolutionStatus ?? 'Aman'})
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {HISTORICAL_GOV_DEFS.map((hg) => {
                    const activeGovId = (snapshot.historicalGovId as HistoricalGovId | undefined) ?? 'feudalism';
                    const active = activeGovId === hg.id;
                    const impact = computeGovTransitionImpact(activeGovId, hg.id, player.stability);
                    const canAfford = player.gold >= hg.switchCost;
                    const curEraOrder = ['medieval', 'renaissance', 'enlightenment', 'industrial', 'modern', 'information'].indexOf(
                      (snapshot.historicalEraId as HistoricalEraId | undefined) ?? 'medieval'
                    );
                    const reqEraOrder = ['medieval', 'renaissance', 'enlightenment', 'industrial', 'modern', 'information'].indexOf(hg.minEra);
                    const locked = !active && curEraOrder < reqEraOrder;
                    return (
                      <div
                        key={hg.id}
                        className={`rounded-lg border p-2 flex flex-col justify-between gap-1.5 ${
                          active
                            ? 'bg-emerald-950/45 border-emerald-400'
                            : 'bg-[#091527] border-slate-700/75'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="text-[11px] font-bold text-white flex items-center justify-between gap-1">
                            <span className="truncate">{hg.name}</span>
                            {active && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                          </div>
                          <p className="text-[9.5px] text-emerald-300 leading-tight">{hg.strengths}</p>
                          <p className="text-[9.5px] text-rose-300/90 leading-tight">{hg.weaknesses}</p>
                          <div className="text-[9px] text-slate-400">
                            Pro: {hg.preferredFactions.map((f) => FACTION_LABELS[f]).join(', ') || '-'}
                          </div>
                          {!active && !locked && (
                            <div className="text-[9px] text-amber-300/90 font-mono-num">
                              Risiko kudeta {impact.coupRiskPct}% · Transisi {impact.transitionSec}d
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={active || locked || !canAfford}
                          onClick={() =>
                            onSetHistoricalGovernment
                              ? onSetHistoricalGovernment(hg.id)
                              : onSetGovernment(hg.mappedCoreType)
                          }
                          className="w-full py-1 px-2 rounded bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-800 disabled:text-slate-500 text-white text-[9.5px] font-bold font-mono-num cursor-pointer disabled:cursor-not-allowed"
                        >
                          {active
                            ? 'Aktif'
                            : locked
                              ? `Era ${HISTORICAL_ERAS.find((e) => e.id === hg.minEra)?.shortName ?? hg.minEra}`
                              : !canAfford
                                ? `Kurang (${formatCompactNumber(hg.switchCost)})`
                                : `Transisi (${formatCompactNumber(hg.switchCost)})`}
                        </button>
                      </div>
                    );
                  })}
                </div>
                {/* Dynamic 5-Faction Loyalty & Influence Bars */}
                <div className="mt-2.5 pt-2.5 border-t border-slate-700/70 space-y-1.5" data-testid="faction-bars">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    <span>Pengaruh &amp; Loyalitas 5 Faksi Negara</span>
                    <span className="font-mono-num text-[9px] text-slate-400">
                      Berdasarkan Pemerintahan, Pajak &amp; Inflasi
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-1.5">
                    {computeFactionStatus({
                      govId: (snapshot.historicalGovId as HistoricalGovId | undefined) ?? 'feudalism',
                      taxPolicy: snapshot.taxPolicy ?? 'balanced',
                      stability: player.stability,
                      publicApproval: snapshot.publicApproval ?? 75,
                      inflationPct: snapshot.inflationPct ?? 2,
                      warExhaustion: snapshot.warExhaustion ?? 0,
                    }).map((f) => (
                      <div
                        key={f.id}
                        className="rounded-lg bg-[#081322] border border-slate-700/65 p-1.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-1 text-[9.5px] font-bold">
                          <span className={f.preferred ? 'text-emerald-300' : f.opposed ? 'text-rose-300' : 'text-slate-200'}>
                            {f.label}
                          </span>
                          <span className="font-mono-num text-[9px] text-slate-400">
                            {f.influencePct}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-200 ${
                              f.loyaltyPct >= 65
                                ? 'bg-emerald-400'
                                : f.loyaltyPct >= 38
                                  ? 'bg-amber-400'
                                  : 'bg-rose-500'
                            }`}
                            style={{ width: `${f.loyaltyPct}%` }}
                          />
                        </div>
                        <div className="text-[8.5px] font-mono-num text-slate-400 flex justify-between">
                          <span>Loyal {f.loyaltyPct}%</span>
                          <span>{f.preferred ? 'Pro' : f.opposed ? 'Kontra' : 'Netral'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section>
                <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300 mb-2">
                  Undang-Undang Nasional (4 Pilar Negara)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {LAW_CATEGORIES.map((cat) => {
                    const activeLawId = snapshot.laws[cat] ?? DEFAULT_NATION_LAWS[cat];
                    const categoryLaws = LAW_DEFS.filter((l) => l.category === cat);
                    return (
                      <div
                        key={cat}
                        className="rounded-xl border border-slate-700/75 bg-[#091527] p-3 space-y-2"
                      >
                        <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                          {LAW_CATEGORY_LABELS[cat]}
                        </div>
                        <div className="space-y-1.5">
                          {categoryLaws.map((law) => {
                            const isActive = activeLawId === law.id;
                            const actualCost = snapshot.simTime < 10 ? 0 : law.cost;
                            return (
                              <div
                                key={law.id}
                                className={`rounded-lg border p-2 flex items-center justify-between gap-2 ${
                                  isActive
                                    ? 'bg-sky-950/50 border-sky-400'
                                    : 'bg-[#0c1b32] border-slate-700/60'
                                }`}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                                    <span>{law.name}</span>
                                    {isActive && <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                                  </div>
                                  <p className="text-[10px] text-slate-300 leading-snug mt-0.5">
                                    {law.summary}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  data-testid={`law-${law.id}`}
                                  disabled={isActive || player.gold < actualCost}
                                  onClick={() => onEnactLaw(law.id)}
                                  className="px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 disabled:bg-slate-800 disabled:text-slate-400 text-white text-[10px] font-bold font-mono-num shrink-0 cursor-pointer disabled:cursor-not-allowed"
                                >
                                  {isActive
                                    ? 'Berlaku'
                                    : actualCost === 0
                                      ? 'Gratis'
                                      : `${formatCompactNumber(actualCost)}`}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {activeTab === 'advisors_generals' && (
            <>
              <section>
                <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300 mb-2">
                  Dewan Penasihat Negara (Level 1–3)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  {(Object.keys(ADVISOR_DEFS) as AdvisorRole[]).map((role) => {
                    const aDef = ADVISOR_DEFS[role];
                    const current = snapshot.advisors[role];
                    const lv = current?.level ?? 0;
                    const nextLv = lv + 1;
                    const hireCost = Math.round(
                      aDef.baseHireCost * (nextLv === 1 ? 1 : nextLv === 2 ? 1.8 : 2.9)
                    );
                    return (
                      <div
                        key={role}
                        className="rounded-xl border border-slate-700/75 bg-[#091527] p-2.5 flex flex-col justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-white flex items-center gap-1">
                              <UserCheck className="w-3.5 h-3.5 text-sky-400" />
                              {aDef.title}
                            </span>
                            <span className="font-mono-num text-[10px] text-amber-300 font-bold">
                              Lv.{lv}/3
                            </span>
                          </div>
                          {current && (
                            <div className="text-[10px] text-sky-300 font-semibold mt-0.5">
                              {current.name}
                            </div>
                          )}
                          <p className="text-[10px] text-slate-300 mt-1">{aDef.effectPerLevel}</p>
                        </div>
                        <button
                          type="button"
                          data-testid={`hire-advisor-${role}`}
                          disabled={lv >= 3 || player.gold < hireCost}
                          onClick={() => onHireAdvisor(role)}
                          className="w-full py-1 px-2 rounded bg-sky-700 hover:bg-sky-600 disabled:bg-slate-800 disabled:text-slate-400 text-white text-[10px] font-bold font-mono-num cursor-pointer disabled:cursor-not-allowed"
                        >
                          {lv >= 3
                            ? 'Maksimal (Lv.3)'
                            : `${lv === 0 ? 'Lantik' : 'Promosi'} (${formatCompactNumber(hireCost)})`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    Korps Jenderal Medan Perang ({snapshot.generals.length}/3 Aktif)
                  </h3>
                  <span className="text-[10.5px] font-mono-num text-slate-300">
                    Biaya Rekrut Berikutnya:{' '}
                    <strong className="text-amber-300">
                      {snapshot.generals.length >= 3 ? 'Penuh' : `${formatCompactNumber(recruitCost)} Emas`}
                    </strong>
                  </span>
                </div>

                {snapshot.generals.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {snapshot.generals.map((gen) => {
                      const specDef = GENERAL_SPEC_DEFS[gen.spec];
                      const promoCost = getPromoteGeneralCost(gen.level);
                      return (
                        <div
                          key={gen.id}
                          className="rounded-xl border border-amber-400/50 bg-amber-950/25 p-2.5 flex flex-col justify-between gap-2"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-white truncate">{gen.name}</span>
                              <span className="flex items-center gap-0.5 text-amber-300 shrink-0">
                                {Array.from({ length: gen.level }).map((_, idx) => (
                                  <Star key={idx} className="w-3 h-3 fill-amber-300" />
                                ))}
                              </span>
                            </div>
                            <div className="text-[10px] text-sky-300 font-semibold">
                              {specDef?.title ?? gen.spec} (Lv.{gen.level}/3)
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-1 text-[9.5px] font-mono-num">
                              <span className="px-1.5 py-0.5 rounded bg-rose-950/80 text-rose-200 border border-rose-500/40">
                                +{gen.attackBonusPct}% Serang
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-blue-950/80 text-blue-200 border border-blue-500/40">
                                +{gen.defenseBonusPct}% Tahan
                              </span>
                              {gen.speedBonusPct > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-950/80 text-emerald-200 border border-emerald-500/40">
                                  +{gen.speedBonusPct}% Gerak
                                </span>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            data-testid={`promote-gen-${gen.id}`}
                            disabled={gen.level >= 3 || player.gold < promoCost}
                            onClick={() => onPromoteGeneral(gen.id)}
                            className="w-full py-1 px-2 rounded bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-bold text-[10px] font-mono-num cursor-pointer disabled:cursor-not-allowed"
                          >
                            {gen.level >= 3
                              ? 'Bintang 3 (Maks)'
                              : `Promosi Lv.${gen.level + 1} (${formatCompactNumber(promoCost)})`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {snapshot.generals.length < 3 && (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    {GENERAL_SPECS.map((spec) => {
                      const def = GENERAL_SPEC_DEFS[spec];
                      return (
                        <div
                          key={spec}
                          className="rounded-xl border border-slate-700/75 bg-[#091527] p-2.5 flex flex-col justify-between gap-2"
                        >
                          <div>
                            <div className="text-xs font-bold text-white flex items-center gap-1">
                              {spec === 'attack' ? (
                                <Sword className="w-3.5 h-3.5 text-rose-400" />
                              ) : spec === 'defense' ? (
                                <Shield className="w-3.5 h-3.5 text-sky-400" />
                              ) : (
                                <Target className="w-3.5 h-3.5 text-amber-400" />
                              )}
                              <span>{def.title}</span>
                            </div>
                            <p className="text-[10px] text-slate-300 mt-1 leading-snug">{def.desc}</p>
                            <div className="mt-1 text-[9.5px] font-mono-num text-emerald-300">
                              +{def.baseAttackPct}% Atk · +{def.baseDefensePct}% Def
                              {def.baseSpeedPct > 0 ? ` · +${def.baseSpeedPct}% Spd` : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            data-testid={`recruit-gen-${spec}`}
                            disabled={player.gold < recruitCost}
                            onClick={() => onRecruitGeneral(spec)}
                            className="w-full py-1 px-2 rounded bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-800 disabled:text-slate-400 text-white text-[10px] font-bold font-mono-num flex items-center justify-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <UserPlus className="w-3 h-3" />
                            Rekrut ({formatCompactNumber(recruitCost)})
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}

          {activeTab === 'budget' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Income */}
                <div className="rounded-xl border border-emerald-500/40 bg-[#091527] p-3 space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-700/70 pb-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                      Pendapatan Negara (Per Detik)
                    </span>
                    <span className="font-mono-num text-sm font-bold text-emerald-300">
                      +{formatCompactNumber(budget.grossGold)}/d
                    </span>
                  </div>
                  <div className="space-y-1.5 text-xs font-mono-num">
                    <div className="flex justify-between">
                      <span className="text-slate-300 font-sans">Pajak Rakyat &amp; Ibu Kota</span>
                      <span className="text-emerald-200">+{formatCompactNumber(budget.taxGold)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-300 font-sans">Pajak Provinsi ({player.provincesCount ?? 0} prov)</span>
                      <span className="text-sky-300">+{formatCompactNumber(budget.provinceGold)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-300 font-sans">Produksi Industri, Bank &amp; Kilang</span>
                      <span className="text-amber-300">+{formatCompactNumber(budget.productionGold)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-300 font-sans">Perdagangan &amp; Pelabuhan</span>
                      <span className="text-cyan-300">+{formatCompactNumber(budget.tradeGold)}</span>
                    </div>
                  </div>
                </div>

                {/* Expenses */}
                <div className="rounded-xl border border-rose-500/40 bg-[#091527] p-3 space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-700/70 pb-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-rose-300">
                      Belanja &amp; Perawatan Negara
                    </span>
                    <span className="font-mono-num text-sm font-bold text-rose-300">
                      -{formatCompactNumber(
                        budget.armyUpkeep +
                          budget.buildingUpkeep +
                          budget.fleetUpkeep +
                          budget.warUpkeep +
                          budget.courtUpkeep
                      )}
                      /d
                    </span>
                  </div>
                  <div className="space-y-1.5 text-xs font-mono-num">
                    <div className="flex justify-between">
                      <span className="text-slate-300 font-sans">Gaji &amp; Logistik Tentara</span>
                      <span className="text-rose-200">-{formatCompactNumber(budget.armyUpkeep)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-300 font-sans">Perawatan 28 Jenis Bangunan</span>
                      <span className="text-rose-200">-{formatCompactNumber(budget.buildingUpkeep)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-300 font-sans">Armada Laut &amp; Kapal Perang</span>
                      <span className="text-rose-200">-{formatCompactNumber(budget.fleetUpkeep)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-300 font-sans">Operasi Perang Aktif</span>
                      <span className="text-rose-200">-{formatCompactNumber(budget.warUpkeep)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-300 font-sans">Dewan Penasihat &amp; Jenderal</span>
                      <span className="text-rose-200">-{formatCompactNumber(budget.courtUpkeep)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Net Balance + Tax Policy + Invest Economy */}
              <div className="rounded-xl border border-slate-700/80 bg-[#091527] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    Saldo Kas Bersih Per Detik
                  </div>
                  <div
                    className={`font-mono-num text-xl font-bold ${
                      budget.netGold >= 0 ? 'text-emerald-300' : 'text-rose-400'
                    }`}
                  >
                    {budget.netGold >= 0 ? '+' : ''}
                    {formatCompactNumber(budget.netGold)} Emas/d
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 rounded-lg bg-[#0d192c] border border-slate-700 p-1">
                    {TAX_ORDER.map((pol) => {
                      const def = TAX_POLICY_DEFS[pol];
                      const active = snapshot.taxPolicy === pol;
                      return (
                        <button
                          key={pol}
                          type="button"
                          onClick={() => onSelectTaxPolicy(pol)}
                          className={`px-2 py-1 rounded text-[10.5px] font-bold cursor-pointer ${
                            active
                              ? 'bg-emerald-600 text-white'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          Pajak {def.name}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    disabled={player.gold < snapshot.investCost}
                    onClick={onInvestEconomy}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-bold text-xs font-mono-num flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Coins className="w-3.5 h-3.5" />
                    Investasi Dev Lv.{snapshot.economyDevLevel} ({formatCompactNumber(snapshot.investCost)})
                  </button>
                </div>

                {/* Realistic Supply Chain, Subsidies, Debt, Inflation & Public Approval */}
                <div className="pt-2.5 border-t border-slate-700/70 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                  <div className="rounded-lg bg-[#0d192c] border border-slate-700/70 p-2.5 space-y-1.5">
                    <div className="font-bold text-sky-300 text-[10.5px] uppercase flex items-center justify-between">
                      <span>Rantai Pasok SDA &amp; Logistik</span>
                      <span className="font-mono-num text-amber-300">
                        Efis {Math.round(snapshot.supplyChain.economyEfficiencyMult * 100)}%
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 font-mono-num text-[10px]">
                      <div className="rounded bg-[#081526] p-1.5 text-center border border-slate-800">
                        <div className="text-slate-400">Pangan</div>
                        <div className={snapshot.supplyChain.foodBalancePct < 75 ? 'text-rose-400 font-bold' : 'text-emerald-300 font-bold'}>
                          {snapshot.supplyChain.foodBalancePct}%
                        </div>
                      </div>
                      <div className="rounded bg-[#081526] p-1.5 text-center border border-slate-800">
                        <div className="text-slate-400">Energi</div>
                        <div className={snapshot.supplyChain.energyBalancePct < 75 ? 'text-rose-400 font-bold' : 'text-amber-300 font-bold'}>
                          {snapshot.supplyChain.energyBalancePct}%
                        </div>
                      </div>
                      <div className="rounded bg-[#081526] p-1.5 text-center border border-slate-800">
                        <div className="text-slate-400">Logistik</div>
                        <div className="text-cyan-300 font-bold">{snapshot.supplyChain.logisticsPct}%</div>
                      </div>
                    </div>
                    {snapshot.supplyChain.shortageWarning && (
                      <div className="text-[10px] text-rose-300 bg-rose-950/40 border border-rose-500/40 rounded px-2 py-1">
                        {snapshot.supplyChain.shortageWarning}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleSubsidy?.('food', !snapshot.foodSubsidy)}
                        className={`py-1 px-2 rounded border text-[10px] font-bold cursor-pointer ${
                          snapshot.foodSubsidy ? 'bg-emerald-900/60 border-emerald-400 text-emerald-100' : 'bg-[#081526] border-slate-700 text-slate-300'
                        }`}
                      >
                        Subsidi Pangan {snapshot.foodSubsidy ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleSubsidy?.('energy', !snapshot.energySubsidy)}
                        className={`py-1 px-2 rounded border text-[10px] font-bold cursor-pointer ${
                          snapshot.energySubsidy ? 'bg-amber-900/60 border-amber-400 text-amber-100' : 'bg-[#081526] border-slate-700 text-slate-300'
                        }`}
                      >
                        Subsidi Energi {snapshot.energySubsidy ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-lg bg-[#0d192c] border border-slate-700/70 p-2.5 space-y-1.5">
                    <div className="font-bold text-amber-300 text-[10.5px] uppercase flex items-center justify-between">
                      <span>Utang, Inflasi &amp; Opini Publik</span>
                      {snapshot.strikeActive && (
                        <span className="text-rose-400 text-[9.5px] font-bold">MOGOK!</span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 font-mono-num text-[10px]">
                      <div className="rounded bg-[#081526] p-1.5 border border-slate-800">
                        <div className="text-slate-400">Inflasi Harga</div>
                        <div className={snapshot.inflationPct > 12 ? 'text-rose-400 font-bold' : snapshot.inflationPct > 6 ? 'text-amber-300 font-bold' : 'text-emerald-300 font-bold'}>
                          {snapshot.inflationPct.toFixed(1)}%
                        </div>
                      </div>
                      <div className="rounded bg-[#081526] p-1.5 border border-slate-800">
                        <div className="text-slate-400">Opini Publik</div>
                        <div className={snapshot.publicApproval < 35 ? 'text-rose-400 font-bold' : 'text-sky-300 font-bold'}>
                          {snapshot.publicApproval}%
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-300">
                      <span>Utang: {formatCompactNumber(snapshot.nationalDebt)} / {formatCompactNumber(snapshot.maxDebtAllowed)}</span>
                      <span className="text-rose-300">Bunga -{formatCompactNumber(snapshot.debtInterestPerSec)}/d</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={snapshot.nationalDebt + 100_000 > snapshot.maxDebtAllowed}
                        onClick={() => onTakeLoan?.()}
                        className="py-1 px-2 rounded bg-sky-700 hover:bg-sky-600 disabled:bg-slate-800 disabled:text-slate-500 text-white text-[10px] font-bold cursor-pointer disabled:cursor-not-allowed"
                      >
                        Pinjam +100K
                      </button>
                      <button
                        type="button"
                        disabled={snapshot.nationalDebt <= 0 || player.gold < Math.min(snapshot.nationalDebt, 100_000)}
                        onClick={() => onRepayLoan?.()}
                        className="py-1 px-2 rounded bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-800 disabled:text-slate-500 text-white text-[10px] font-bold cursor-pointer disabled:cursor-not-allowed"
                      >
                        Bayar -100K
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'legacies_missions' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <section>
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
                  Warisan &amp; Keunggulan Peradaban
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {LEGACY_DEFS.map((def) => {
                    const lId = def.id;
                    const unlocked = snapshot.legacies.includes(lId);
                    return (
                      <div
                        key={lId}
                        className={`rounded-xl border p-2.5 flex flex-col justify-between gap-1.5 ${
                          unlocked
                            ? 'bg-amber-950/35 border-amber-400/65'
                            : 'bg-[#091527] border-slate-700/75'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold text-white flex items-center gap-1">
                            <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span className="truncate">{def.name}</span>
                          </div>
                          <p className="text-[10px] text-slate-300 mt-0.5 leading-snug">
                            {def.summary}
                          </p>
                        </div>
                        <button
                          type="button"
                          data-testid={`unlock-legacy-${lId}`}
                          disabled={unlocked || player.gold < def.cost}
                          onClick={() => onUnlockLegacy(lId)}
                          className="w-full py-1 px-2 rounded bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-bold text-[10px] font-mono-num cursor-pointer disabled:cursor-not-allowed"
                        >
                          {unlocked ? 'Terbuka ✓' : `${formatCompactNumber(def.cost)} Emas`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section>
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300 mb-2">
                  Misi Strategis &amp; Latihan Taktik
                </h3>
                <div className="space-y-2">
                  {snapshot.missions.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-xl border p-2.5 ${
                        m.completed
                          ? 'bg-emerald-950/35 border-emerald-500/50'
                          : 'bg-[#091527] border-slate-700/75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold text-white">
                        <span>{m.title}</span>
                        {m.completed && !m.claimed && onClaimMission ? (
                          <button
                            type="button"
                            data-testid={`claim-mission-${m.id}`}
                            onClick={() => onClaimMission(m.id)}
                            className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            Klaim {m.rewardLabel}
                          </button>
                        ) : (
                          <span className="font-mono-num text-[10.5px] text-amber-300 whitespace-nowrap">
                            {m.claimed ? 'Diklaim ✓' : `${m.progressPct}%`} · {m.rewardLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5">{m.desc}</p>
                      <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden mt-1.5">
                        <div
                          className="h-full bg-indigo-400 transition-all duration-150"
                          style={{ width: `${m.progressPct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
