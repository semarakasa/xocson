import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Brain,
  CloudSnow,
  Coins,
  Globe2,
  Handshake,
  ShieldAlert,
  Sparkles,
  Sun,
  Swords,
  X,
} from 'lucide-react';
import { computeCovertOpPreview } from '../game/geopolitics';
import {
  computeHistoricalEra,
  CORPS_UNIT_DEFS,
  CorpsDivision,
  CorpsUnitType,
  DEFAULT_CORPS_DIVISIONS,
  DEFAULT_UNIT_COMPOSITION,
  HISTORICAL_ERAS,
  HistoricalEraId,
  pickContextualStrategistAdvice,
  STRATEGIST_DOCTRINES,
  StrategistId,
  UnitComposition,
} from '../game/grandStrategy';
import { formatCompactNumber, SEASON_DEFS } from '../game/rules';
import { GameSnapshot } from '../game/types';

interface IntelCoachModalProps {
  snapshot: GameSnapshot;
  onClose: () => void;
  onFundRebellion?: (targetId: number) => void;
  onSabotageBuilding?: (targetId: number) => void;
  onStealResearch?: (targetId: number) => void;
  onUnderminePuppet?: (targetId: number) => void;
  onSetStrategistDoctrine?: (id: StrategistId) => void;
  onSetUnitComposition?: (comp: UnitComposition) => void;
  onSetCorpsDivisions?: (divisions: CorpsDivision[]) => void;
}

export const IntelCoachModal: React.FC<IntelCoachModalProps> = ({
  snapshot,
  onClose,
  onFundRebellion,
  onSabotageBuilding,
  onStealResearch,
  onUnderminePuppet,
  onSetStrategistDoctrine,
  onSetUnitComposition,
  onSetCorpsDivisions,
}) => {
  const { intel } = snapshot;
  const seasonDef = SEASON_DEFS[snapshot.season];
  const rivalTargets = snapshot.leaderboard.filter((e) => !e.isPlayer && e.alive && !e.isZombie);
  const [targetId, setTargetId] = useState<number>(() => rivalTargets[0]?.id ?? 0);
  const activeTarget = rivalTargets.find((e) => e.id === targetId) ?? rivalTargets[0] ?? null;
  const playerGold = snapshot.player?.gold ?? 0;
  const histEra = computeHistoricalEra({
    year: snapshot.year,
    simTime: snapshot.simTime,
    techsCount: snapshot.unlockedTechs.length,
    buildingsTotal: snapshot.player?.buildingsTotal ?? 0,
    provincesCount: snapshot.player?.provincesCount ?? 0,
  });
  const activeStrategistId = (snapshot.strategistId as StrategistId | undefined) ?? 'napoleon';
  const advice = pickContextualStrategistAdvice(snapshot);
  const unitComp: UnitComposition = {
    ...DEFAULT_UNIT_COMPOSITION,
    ...(snapshot.unitComposition as Partial<UnitComposition> | undefined),
  };
  const corpsDivs: CorpsDivision[] =
    (snapshot.corpsDivisions as CorpsDivision[] | undefined) ?? DEFAULT_CORPS_DIVISIONS;
  const curEraOrder = HISTORICAL_ERAS.findIndex((e) => e.id === histEra.era.id);

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto bg-[#050c17]/80 flex items-center justify-center p-2.5 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        data-testid="intel-coach-modal"
        aria-label="Kecerdasan Geopolitik IQ & EQ"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88dvh] rounded-2xl bg-[#0d192c] border border-cyan-400/50 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-700/70">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-wide flex items-center gap-2">
              <Brain className="w-5 h-5 text-cyan-400" />
              PENILAIAN IQ &amp; EQ GEOPOLITIK · TAHUN {snapshot.year}
            </h2>
            <p className="text-[11px] text-slate-300">
              Evaluasi strategi nyata, ketahanan krisis musim, sejarah dunia &amp; kecerdasan emosional diplomasi.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup panel kecerdasan"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 sm:p-4 overflow-y-auto space-y-3">
          {/* IQ & EQ Score Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-[#081526] border border-cyan-500/45 p-3">
              <div className="text-[10.5px] font-bold uppercase text-cyan-300 flex items-center justify-between">
                <span>Skor IQ Strategis</span>
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <div className="font-mono-num text-2xl font-extrabold text-white mt-1">
                {intel.iqScore}
              </div>
              <div className="text-[10.5px] text-slate-400 mt-0.5">
                Riset, efisiensi bangunan &amp; manajemen pajak
              </div>
            </div>

            <div className="rounded-xl bg-[#081526] border border-emerald-500/45 p-3">
              <div className="text-[10.5px] font-bold uppercase text-emerald-300 flex items-center justify-between">
                <span>Skor EQ Diplomasi</span>
                <Handshake className="w-3.5 h-3.5" />
              </div>
              <div className="font-mono-num text-2xl font-extrabold text-white mt-1">
                {intel.eqScore}
              </div>
              <div className="text-[10.5px] text-slate-400 mt-0.5">
                Stabilitas rakyat, kontrol AE &amp; aliansi koalisi
              </div>
            </div>

            <div className="rounded-xl bg-[#081526] border border-amber-500/45 p-3">
              <div className="text-[10.5px] font-bold uppercase text-amber-300">Peringkat Negara</div>
              <div className="text-sm font-bold text-amber-200 mt-1.5 leading-snug">
                {intel.overallGrade}
              </div>
              <div className="flex items-center gap-2 mt-1.5 text-[10px] font-mono-num text-slate-300">
                <span className="flex items-center gap-0.5">
                  <Swords className="w-3 h-3 text-rose-400" />
                  {intel.tacticalEfficiencyPct}%
                </span>
                <span className="flex items-center gap-0.5">
                  <Coins className="w-3 h-3 text-amber-300" />
                  ROI {intel.economicRoiPct}%
                </span>
                <span>Dip {intel.diplomaticIndex}</span>
              </div>
            </div>
          </div>

          {/* Active Strategic Advice & Historical Lesson */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-sky-950/35 border border-sky-500/45 p-3 space-y-1">
              <div className="text-xs font-bold text-sky-200 flex items-center gap-1.5">
                <Brain className="w-4 h-4 text-sky-400" />
                {intel.activeInsightTitle}
              </div>
              <p className="text-[11.5px] text-slate-200 leading-relaxed">
                {intel.activeInsightBody}
              </p>
            </div>

            <div className="rounded-xl bg-amber-950/30 border border-amber-500/45 p-3 space-y-1">
              <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-amber-400" />
                Referensi Sejarah Dunia
              </div>
              <p className="text-[11.5px] text-slate-200 leading-relaxed">
                {intel.historyLesson}
              </p>
            </div>
          </div>

          {/* Current Season + Zombie Alert + Active World Events */}
          <div className="rounded-xl bg-[#081526] border border-slate-700/75 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {snapshot.season === 'winter' ? (
                  <CloudSnow className="w-4 h-4 text-sky-300" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-300" />
                )}
                <span className="text-xs font-bold text-white">
                  Musim Aktif: {snapshot.seasonName}
                </span>
              </div>
              <span className="font-mono-num text-[10.5px] text-cyan-300 font-semibold">
                Ganti musim dalam {snapshot.seasonRemainingSec}d
              </span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">{seasonDef.desc}</p>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num pt-1 border-t border-slate-800/70">
              <span className={snapshot.globalTension >= 60 ? 'text-rose-400 font-bold' : 'text-amber-300'}>
                Ketegangan Dunia: {snapshot.globalTension}%
              </span>
              <span className={snapshot.warExhaustion >= 40 ? 'text-rose-400 font-bold' : 'text-sky-300'}>
                Kelelahan Perang: {snapshot.warExhaustion}%
              </span>
              {snapshot.coalitionActive && snapshot.coalitionTargetName && (
                <span className="text-emerald-300 font-bold">
                  Koalisi vs {snapshot.coalitionTargetName}
                </span>
              )}
            </div>

            {snapshot.zombieWarningActive && (
              <div className="rounded-lg bg-lime-950/55 border border-lime-500/60 p-2.5 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-lime-400 shrink-0 mt-0.5" />
                <div className="text-[11px] text-lime-100 leading-snug">
                  <strong className="text-lime-300">Wabah Horde Zombie Aktif!</strong> Horde tidak bisa diajak berdamai/aliansi. Gunakan <strong>Benteng, Artileri, dan RS Medan</strong> untuk membendung penyebaran infeksi.
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-800 space-y-1.5">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Globe2 className="w-3.5 h-3.5 text-amber-300" />
                Peristiwa Sejarah &amp; Krisis Dunia Berlangsung ({snapshot.activeWorldEvents.length})
              </div>
              {snapshot.activeWorldEvents.length === 0 ? (
                <p className="text-[11px] text-slate-400">
                  Dunia relatif tenang saat ini. Gunakan momentum untuk membangun Lumbung Pangan, Bursa Dagang, Mahkamah, dan Biro Sandi.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {snapshot.activeWorldEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className={`rounded-lg border p-2.5 text-[11px] space-y-1 ${
                        ev.kind === 'boom'
                          ? 'bg-emerald-950/35 border-emerald-500/45'
                          : 'bg-rose-950/35 border-rose-500/45'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-bold text-white">
                        <span className="flex items-center gap-1 truncate">
                          <AlertTriangle className="w-3 h-3 text-amber-300 shrink-0" />
                          {ev.title}
                        </span>
                        <span className="font-mono-num text-[10px] text-amber-300 shrink-0">
                          {Math.ceil(ev.remainingSec)}d
                        </span>
                      </div>
                      <p className="text-[10.5px] text-slate-300 leading-snug">{ev.desc}</p>
                      <div className="text-[10px] font-mono-num text-sky-300">
                        Dampak Eko: {Math.round(ev.economyMult * 100)}% · Wilayah: {ev.regionHint}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          {/* Compact Covert Operations & Proxy War Panel */}
          {activeTarget && (
            <div className="rounded-xl bg-[#081526] border border-violet-500/45 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-violet-200 uppercase">
                  Operasi Rahasia &amp; Perang Proxy
                </span>
                <select
                  value={activeTarget.id}
                  onChange={(e) => setTargetId(Number(e.target.value))}
                  aria-label="Pilih target operasi intelijen"
                  className="h-7 px-2 rounded bg-[#0d192c] border border-slate-600 text-[11px] text-white"
                >
                  {rivalTargets.slice(0, 30).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} {t.vassalOf ? '(Boneka)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(
                  [
                    {
                      kind: 'fund_rebels' as const,
                      short: 'Danai Pemberontak',
                      run: () => onFundRebellion?.(activeTarget.id),
                      disabled: false,
                    },
                    {
                      kind: 'sabotage_building' as const,
                      short: 'Sabotase Bangunan',
                      run: () => onSabotageBuilding?.(activeTarget.id),
                      disabled: false,
                    },
                    {
                      kind: 'steal_rp' as const,
                      short: 'Curi Riset (RP)',
                      run: () => onStealResearch?.(activeTarget.id),
                      disabled: false,
                    },
                    {
                      kind: 'undermine_puppet' as const,
                      short: 'Hasut Boneka',
                      run: () => onUnderminePuppet?.(activeTarget.id),
                      disabled: !activeTarget.vassalOf || activeTarget.vassalOf === snapshot.localPlayerId,
                    },
                  ]
                ).map((op) => {
                  const prev = computeCovertOpPreview({
                    kind: op.kind,
                    hasSpyHq: snapshot.hasSpyHq,
                    hasIntelBuilding: snapshot.hasIntelBuilding,
                    hasCovertTech: snapshot.hasCovertTech,
                    targetStability: 60,
                  });
                  const cantAfford = playerGold < prev.cost;
                  return (
                    <button
                      key={op.kind}
                      type="button"
                      disabled={op.disabled || cantAfford}
                      onClick={op.run}
                      className="p-2 rounded-lg bg-[#0d192c] hover:bg-[#172b47] disabled:opacity-45 border border-slate-700 text-left cursor-pointer disabled:cursor-not-allowed space-y-0.5"
                    >
                      <div className="text-[10.5px] font-bold text-white leading-tight">{op.short}</div>
                      <div className="text-[9.5px] font-mono-num text-amber-300">
                        {formatCompactNumber(prev.cost)}
                      </div>
                      <div className="text-[9px] font-mono-num text-slate-400">
                        Sukses {prev.successPct}% · Risiko {prev.detectPct}%
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="text-[10px] text-slate-400">
                Ketahuan memicu penurunan relasi &amp; <span className="text-rose-300 font-semibold">Casus Belli</span>. Bangun Biro Sandi/Intel untuk bonus sukses &amp; kamuflase.
              </div>
            </div>
          )}

          {/* B. Era Sejarah & Pelajaran Edukatif */}
          <div className="rounded-xl bg-[#081526] border border-amber-500/45 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-amber-200 uppercase">
                Era Sejarah: {histEra.era.name} ({histEra.era.yearRange})
              </div>
              <span className="text-[10px] font-mono-num text-emerald-300">
                Bonus Eko +{histEra.era.economyBonusPct}% · Riset +{histEra.era.researchBonusPct}%
              </span>
            </div>
            <div className="text-[11px] font-semibold text-white">{histEra.era.eventTitle}</div>
            <p className="text-[10px] text-slate-300 leading-snug">{histEra.era.eventSummary}</p>
            <p className="text-[10px] text-sky-300 italic">Pelajaran: {histEra.era.lesson}</p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 pt-1">
              {HISTORICAL_ERAS.map((e, idx) => (
                <div
                  key={e.id}
                  className={`px-1.5 py-1 rounded text-center text-[9px] font-bold border ${
                    e.id === histEra.era.id
                      ? 'bg-amber-600/35 border-amber-400 text-amber-100'
                      : idx < curEraOrder
                        ? 'bg-emerald-950/45 border-emerald-500/40 text-emerald-300'
                        : 'bg-[#0d192c] border-slate-700/70 text-slate-500'
                  }`}
                >
                  {e.shortName}
                </div>
              ))}
            </div>
          </div>

          {/* C. Prinsip & Doktrin Tokoh Sejarah */}
          <div className="rounded-xl bg-[#081526] border border-emerald-500/40 p-3 space-y-2">
            <div className="text-xs font-bold text-emerald-200 uppercase">
              Doktrin &amp; Nasihat Tokoh Sejarah
            </div>
            <div className="rounded-lg bg-[#0d192c] border border-amber-500/35 p-2 text-[10.5px] space-y-0.5">
              <div className="font-bold text-amber-300">
                Saran Saat Ini — {advice.strategist.name}: {advice.strategist.quote}
              </div>
              <div className="text-slate-200">{advice.advice}</div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-1.5">
              {STRATEGIST_DOCTRINES.map((st) => {
                const active = activeStrategistId === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onSetStrategistDoctrine?.(st.id)}
                    className={`p-2 rounded-lg border text-left cursor-pointer transition-colors space-y-0.5 ${
                      active
                        ? 'bg-emerald-950/55 border-emerald-400 text-white'
                        : 'bg-[#0d192c] hover:bg-[#172b47] border-slate-700 text-slate-200'
                    }`}
                  >
                    <div className="text-[10px] font-bold truncate">{st.name}</div>
                    <div className="text-[8.5px] text-amber-300 leading-tight">{st.principle}</div>
                    <div className="text-[8.5px] text-emerald-300 leading-tight">{st.bonusSummary}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* C. Komposisi Unit & Pembagian Korps/Front */}
          <div className="rounded-xl bg-[#081526] border border-sky-500/40 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-sky-200 uppercase">
                Komposisi Unit ({histEra.era.shortName}) &amp; Pembagian Korps
              </span>
              <span className="text-[9.5px] text-slate-400">
                Tombak &gt; Kavaleri · Artileri &gt; Benteng · Logistik tekan attrition
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(Object.keys(CORPS_UNIT_DEFS) as CorpsUnitType[]).map((uId) => {
                const u = CORPS_UNIT_DEFS[uId];
                const uEraOrder = HISTORICAL_ERAS.findIndex((e) => e.id === u.minEra);
                const locked = curEraOrder < uEraOrder;
                const val = unitComp[uId] ?? 0;
                return (
                  <div key={uId} className="rounded-lg bg-[#0d192c] border border-slate-700/70 p-2 space-y-1">
                    <div className="flex items-center justify-between gap-1 text-[9.5px]">
                      <span className={`font-bold truncate ${locked ? 'text-slate-500' : 'text-white'}`}>
                        {u.labelByEra[histEra.era.id as HistoricalEraId]}
                      </span>
                      <span className="font-mono-num text-amber-300 font-bold">{val}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={60}
                      step={2}
                      disabled={locked}
                      value={val}
                      onChange={(e) => {
                        const next = { ...unitComp, [uId]: Number(e.target.value) };
                        onSetUnitComposition?.(next);
                      }}
                      className="w-full h-1 accent-sky-400 disabled:opacity-35 cursor-pointer"
                    />
                    <div className="text-[8.5px] text-slate-400 leading-tight">
                      {locked ? `Era ${u.minEra}` : u.role}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1 border-t border-slate-800">
              {corpsDivs.map((d, idx) => (
                <div key={d.id} className="rounded bg-[#0d192c] border border-slate-700/70 p-1.5 text-[9.5px] space-y-0.5">
                  <div className="flex items-center justify-between font-bold text-white">
                    <span className="truncate">{d.name}</span>
                    <span className="font-mono-num text-sky-300">{d.sharePct}%</span>
                  </div>
                  <div className="text-[8.5px] text-slate-400 font-mono-num">
                    Moral {d.moralePct}% · Dis {d.disciplinePct}% · Lelah {d.exhaustionPct}%
                  </div>
                  <select
                    value={d.mission}
                    onChange={(e) => {
                      const next = corpsDivs.map((item, i) =>
                        i === idx ? { ...item, mission: e.target.value as CorpsDivision['mission'] } : item
                      );
                      onSetCorpsDivisions?.(next);
                    }}
                    className="w-full h-6 px-1 rounded bg-[#081526] border border-slate-600 text-[9px] text-white"
                  >
                    <option value="serang">Serang</option>
                    <option value="bertahan">Bertahan</option>
                    <option value="kepung">Kepung</option>
                    <option value="cadangan">Cadangan</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
