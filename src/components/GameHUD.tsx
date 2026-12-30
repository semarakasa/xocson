import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  Ban,
  BarChart3,
  BookOpen,
  Brain,
  ChevronDown,
  ChevronUp,
  CloudSnow,
  Coins,
  Cpu,
  Crown,
  Eye,
  EyeOff,
  FastForward,
  Flame,
  Flag,
  Globe,
  Hammer,
  Handshake,
  HelpCircle,
  Info,
  Landmark,
  Layers,
  MapPin,
  Menu,
  Pause,
  Radiation,
  RotateCcw,
  Route,
  Scale,
  ScrollText,
  Search,
  Shield,
  ShieldCheck,
  Skull,
  Sparkles,
  Star,
  Sun,
  Sword,
  Swords,
  Trophy,
  Unlock,
  Users,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FlagId } from '../game/flags';
import {
  ALL_DECREE_IDS,
  computeMultiPeaceCost,
  computeUltimatumChance,
  EXTENDED_DECREE_DEFS,
} from '../game/geopolitics';
import {
  checkBuildingEligibility,
  CorpsDivision,
  getDoctrineStrategistQuote,
  HISTORICAL_ERAS,
  HISTORICAL_GOV_DEFS,
  HistoricalEraId,
  HistoricalGovId,
  MAP_OVERLAY_LEGENDS,
  StrategistId,
  UnitComposition,
} from '../game/grandStrategy';
import {
  BUILDING_DEFS,
  BUILDING_SYNERGY_HINTS,
  DECREE_DEFS,
  DOCTRINE_DEFS,
  ERA_DEFS,
  formatCompactNumber,
  getBuildingCost,
  getBuildingTextForEra,
  getDoctrineDescForEra,
  getTechBranchLabelForEra,
  getUnitModeLabelForEra,
  NUKE_DEFS,
  RESOURCE_DEFS,
  SEASON_DEFS,
  TAX_POLICY_DEFS,
  TECH_DEFS,
  TRAIT_DEFS,
} from '../game/rules';
import { AboutModal, HowToPlayModal } from './InfoModals';
import {
  AdvisorRole,
  AttackUnitMode,
  BattleOddsPreview,
  BuildingCategory,
  BuildingType,
  BuildingViewMode,
  DecreeId,
  GameSnapshot,
  GeneralSpec,
  GovernmentType,
  LeaderboardEntry,
  LegacyId,
  MapOverlayMode,
  MilitaryDoctrine,
  NationalLawId,
  NationLedgerEntry,
  NukeType,
  PeaceTerms,
  ProvinceInfo,
  PuppetMandate,
  PuppetSubsidyMode,
  ResourceType,
  SpeedMultiplier,
  TaxPolicy,
  TechId,
} from '../game/types';
import { CourtModal } from './CourtModal';
import { FlagIcon } from './FlagIcon';
import { IntelCoachModal } from './IntelCoachModal';
import { ActiveTool } from './MapCanvas';
import { PixelBuildingIcon } from './PixelBuildingIcon';
import { ProvinceCard } from './ProvinceCard';
import { PuppetCreatorModal, PuppetProvinceOption } from './PuppetCreatorModal';

interface GameHUDProps {
  snapshot: GameSnapshot;
  hoveredProvince?: ProvinceInfo | null;
  pinnedProvince?: ProvinceInfo | null;
  battleOdds?: BattleOddsPreview | null;
  activeTool: ActiveTool;
  buildingViewMode: BuildingViewMode;
  hideBorders: boolean;
  muted: boolean;
  speedMultiplier: SpeedMultiplier;
  isOnlineRoom?: boolean;
  roomCode?: string;
  ownedProvincesForPuppet?: PuppetProvinceOption[];
  minimapCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  onSelectTool: (tool: ActiveTool) => void;
  onSelectUnitMode: (mode: AttackUnitMode) => void;
  onSelectDoctrine: (doctrine: MilitaryDoctrine) => void;
  onSelectTaxPolicy: (policy: TaxPolicy) => void;
  onInvestEconomy: () => void;
  onRefreshLedger: () => void;
  onChangeAttackRatio: (ratio: number) => void;
  onChangeTroopRatio: (ratio: number) => void;
  onToggleBuildingView: () => void;
  onToggleBorders: () => void;
  onToggleMute: () => void;
  onToggleSpeed: () => void;
  onPause: () => void;
  onAutoSpawn: () => void;
  onPanToGrid: (gx: number, gy: number, minZoom?: number) => void;
  onZoomStep: (factor: number) => void;
  onResetCamera: () => void;
  onToggleAlliance: (targetId: number, currentlyAlly: boolean) => void;
  onToggleTradePact: (targetId: number, currentlyHasTrade: boolean) => void;
  onFormCommonwealth: (targetId: number) => void;
  onVassalize: (targetId: number) => void;
  onReleaseVassal: (targetId: number) => void;
  onAnnexVassal: (targetId: number) => void;
  onCommandVassalAttack: (vassalId: number, targetId: number) => void;
  onContractProxyAttack: (mercenaryId: number, targetId: number) => void;
  getProxyAttackCost: (mercenaryId: number, targetId: number) => number;
  onProposeTruce: (targetId: number) => void;
  onSendAid: (targetId: number, kind: 'gold' | 'troops') => void;
  onFundRebellion: (targetId: number) => void;
  onSendUltimatum: (targetId: number) => void;
  onSetMapOverlay: (mode: MapOverlayMode) => void;
  onToggleAutoCommand: () => void;
  onUnlockTech: (techId: TechId) => void;
  onActivateDecree: (decreeId: DecreeId) => void;
  onSetGovernment: (gov: GovernmentType) => void;
  onEnactLaw: (lawId: NationalLawId) => void;
  onHireAdvisor: (role: AdvisorRole) => void;
  onRecruitGeneral: (spec: GeneralSpec) => void;
  onPromoteGeneral: (generalId: number) => void;
  onUnlockLegacy: (legacyId: LegacyId) => void;
  onClosePinnedProvince: () => void;
  onInvestProvinceEconomy: (provinceId: number) => void;
  onInvestProvinceManpower: (provinceId: number) => void;
  onFortifyProvince: (provinceId: number) => void;
  onAssimilateProvince: (provinceId: number) => void;
  onBuildInProvince: (type: BuildingType, provinceId: number) => void;
  onRelocateCapital?: (provinceId: number) => void;
  onCreatePuppet?: (
    provinceIds: number[],
    puppetName: string,
    flagId: FlagId,
    colorIndex: number
  ) => void;
  onProposeNap: (targetId: number) => void;
  onDiplomaticAction: (targetId: number, action: 'improve' | 'insult') => void;
  onNegotiatePeace: (targetId: number, terms: PeaceTerms) => void;
  onToggleMilitaryAccess?: (targetId: number) => void;
  onToggleGuarantee?: (targetId: number) => void;
  onToggleEmbargo?: (targetId: number) => void;
  onFabricateClaim?: (targetId: number) => void;
  onDemandVassalTribute?: (targetId: number) => void;
  onPuppetOpenChange?: (open: boolean) => void;
  puppetSelectedIds?: number[];
  onChangePuppetSelectedIds?: (ids: number[]) => void;
  onSabotageEconomy?: (targetId: number) => void;
  onStealResearch?: (targetId: number) => void;
  onCounterIntel?: () => void;
  onScorchProvince?: (provinceId: number) => void;
  onFormCoalition?: (targetId: number) => void;
  onClaimMission?: (missionId: string) => void;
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
  onToggleSubsidy?: (kind: 'food' | 'energy', enabled: boolean) => void;
  onTakeLoan?: () => void;
  onRepayLoan?: () => void;
  onToggleDefensePact?: (targetId: number) => void;
  onToggleFreeTariff?: (targetId: number) => void;
  onToggleSupportIndep?: (targetId: number) => void;
  onSendUltimatumDemand?: (targetId: number, demand: 'territory' | 'tribute' | 'vassal') => void;
  onSabotageBuilding?: (targetId: number) => void;
  onUnderminePuppet?: (targetId: number) => void;
  onSetHistoricalGovernment?: (govId: HistoricalGovId) => void;
  onSetStrategistDoctrine?: (id: StrategistId) => void;
  onSetUnitComposition?: (comp: UnitComposition) => void;
  onSetCorpsDivisions?: (divisions: CorpsDivision[]) => void;
}

const BUILDING_ORDER: BuildingType[] = [
  'city',
  'farm',
  'granary',
  'market',
  'bank',
  'factory',
  'refinery',
  'powerplant',
  'university',
  'court',
  'monument',
  'spy_hq',
  'barracks',
  'academy',
  'arsenal',
  'airbase',
  'hospital',
  'defense',
  'bunker',
  'logistics',
  'artillery',
  'intel',
  'port',
  'shipyard',
  'radar',
  'sam',
  'silo',
  'embassy',
];

const DOCTRINES_ORDER: MilitaryDoctrine[] = ['balanced', 'blitzkrieg', 'trench', 'attrition'];
const TAX_POLICIES_ORDER: TaxPolicy[] = ['low', 'balanced', 'high'];
type LedgerSortKey =
  | 'powerScore'
  | 'population'
  | 'troops'
  | 'tilesCount'
  | 'goldPerSec'
  | 'buildingsTotal'
  | 'stability';

const LEDGER_SORT_TABS: Array<{ id: LedgerSortKey; label: string }> = [
  { id: 'powerScore', label: 'Terkuat' },
  { id: 'population', label: 'Populasi' },
  { id: 'troops', label: 'Pasukan' },
  { id: 'tilesCount', label: 'Wilayah' },
  { id: 'goldPerSec', label: 'Ekonomi' },
  { id: 'buildingsTotal', label: 'Bangunan' },
  { id: 'stability', label: 'Stabilitas' },
];

const CATEGORY_TABS: Array<{ id: 'semua' | BuildingCategory; label: string }> = [
  { id: 'semua', label: 'Semua' },
  { id: 'ekonomi', label: 'Ekonomi' },
  { id: 'militer', label: 'Militer' },
  { id: 'maritim', label: 'Maritim' },
  { id: 'strategis', label: 'Strategis' },
];

const CATEGORY_LABELS: Record<BuildingCategory, { label: string; colorClass: string }> = {
  ekonomi: { label: 'Ekonomi', colorClass: 'text-emerald-300 bg-emerald-950/80 border-emerald-500/40' },
  militer: { label: 'Militer', colorClass: 'text-rose-300 bg-rose-950/80 border-rose-500/40' },
  maritim: { label: 'Maritim', colorClass: 'text-cyan-300 bg-cyan-950/80 border-cyan-500/40' },
  strategis: { label: 'Strategis', colorClass: 'text-violet-300 bg-violet-950/80 border-violet-500/40' },
};

const NUKE_ORDER: NukeType[] = ['atom', 'hydrogen', 'mirv'];
const UNIT_MODES: AttackUnitMode[] = ['combined', 'tank', 'helicopter', 'bomber'];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function getRelationColorClass(rel: number): string {
  if (rel >= 40) return 'text-emerald-300';
  if (rel >= 12) return 'text-sky-300';
  if (rel > -15) return 'text-slate-300';
  if (rel > -45) return 'text-amber-300';
  return 'text-rose-400';
}

function getRelationBarColor(rel: number): string {
  if (rel >= 40) return '#10b981';
  if (rel >= 12) return '#38bdf8';
  if (rel > -15) return '#94a3b8';
  if (rel > -45) return '#f59e0b';
  return '#f43f5e';
}

export const GameHUD: React.FC<GameHUDProps> = ({
  snapshot,
  hoveredProvince,
  pinnedProvince,
  battleOdds,
  activeTool,
  buildingViewMode,
  hideBorders,
  muted,
  speedMultiplier,
  isOnlineRoom = false,
  roomCode = '',
  ownedProvincesForPuppet = [],
  minimapCanvasRef,
  onSelectTool,
  onSelectUnitMode,
  onSelectDoctrine,
  onSelectTaxPolicy,
  onInvestEconomy,
  onRefreshLedger,
  onChangeAttackRatio,
  onChangeTroopRatio,
  onToggleBuildingView,
  onToggleBorders,
  onToggleMute,
  onToggleSpeed,
  onPause,
  onAutoSpawn,
  onPanToGrid,
  onZoomStep,
  onResetCamera,
  onToggleAlliance,
  onToggleTradePact,
  onFormCommonwealth,
  onVassalize,
  onReleaseVassal,
  onAnnexVassal,
  onCommandVassalAttack,
  onContractProxyAttack,
  getProxyAttackCost,
  onProposeTruce,
  onSendAid,
  onFundRebellion,
  onSendUltimatum,
  onSetMapOverlay,
  onToggleAutoCommand,
  onUnlockTech,
  onActivateDecree,
  onSetGovernment,
  onEnactLaw,
  onHireAdvisor,
  onRecruitGeneral,
  onPromoteGeneral,
  onUnlockLegacy,
  onClosePinnedProvince,
  onInvestProvinceEconomy,
  onInvestProvinceManpower,
  onFortifyProvince,
  onAssimilateProvince,
  onBuildInProvince,
  onRelocateCapital,
  onCreatePuppet,
  onProposeNap,
  onDiplomaticAction,
  onNegotiatePeace,
  onToggleMilitaryAccess,
  onToggleGuarantee,
  onToggleEmbargo,
  onFabricateClaim,
  onDemandVassalTribute,
  onPuppetOpenChange,
  puppetSelectedIds = [],
  onChangePuppetSelectedIds,
  onSabotageEconomy,
  onStealResearch,
  onCounterIntel,
  onScorchProvince,
  onFormCoalition,
  onClaimMission,
  onUpdatePuppetPolicy,
  onOrderPuppetBuild,
  onToggleSubsidy,
  onTakeLoan,
  onRepayLoan,
  onToggleDefensePact,
  onToggleFreeTariff,
  onToggleSupportIndep,
  onSendUltimatumDemand,
  onSabotageBuilding,
  onUnderminePuppet,
  onSetHistoricalGovernment,
  onSetStrategistDoctrine,
  onSetUnitComposition,
  onSetCorpsDivisions,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileBoardOpen, setMobileBoardOpen] = useState(false);
  const [mobileSlidersOpen, setMobileSlidersOpen] = useState(false);
  const [mobileBuildOpen, setMobileBuildOpen] = useState(false);
  const [desktopBoardOpen, setDesktopBoardOpen] = useState(false);
  const [desktopDockOpen, setDesktopDockOpen] = useState(false);
  const [desktopStrategyOpen, setDesktopStrategyOpen] = useState(false);
  const [buildGuideOpen, setBuildGuideOpen] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [techOpen, setTechOpen] = useState(false);
  const [decreeOpen, setDecreeOpen] = useState(false);
  const [courtOpen, setCourtOpen] = useState(false);
  const [warModalOpen, setWarModalOpen] = useState(false);
  const [puppetOpen, setPuppetOpen] = useState(false);
  const [intelOpen, setIntelOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [peaceDemandProvs, setPeaceDemandProvs] = useState(1);
  const [peaceReparations, setPeaceReparations] = useState(true);
  const [peaceHumiliate, setPeaceHumiliate] = useState(false);
  const [peaceVassalize, setPeaceVassalize] = useState(false);
  const [peaceDmz, setPeaceDmz] = useState(false);
  const [peaceReturnAlly, setPeaceReturnAlly] = useState(false);
  const [ultimatumDemand, setUltimatumDemand] = useState<'territory' | 'tribute' | 'vassal'>('tribute');
  const [ledgerSort, setLedgerSort] = useState<LedgerSortKey>('powerScore');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [buildCategory, setBuildCategory] = useState<'semua' | BuildingCategory>('semua');
  const [hoveredBuilding, setHoveredBuilding] = useState<BuildingType | null>(null);
  const [selectedNationId, setSelectedNationId] = useState<number | null>(null);
  const [vassalTargetId, setVassalTargetId] = useState<number | ''>('');
  const [proxyTargetId, setProxyTargetId] = useState<number | ''>('');
  const diplomacyDrawerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (selectedNationId !== null && diplomacyDrawerRef.current) {
      diplomacyDrawerRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedNationId]);

  useEffect(() => {
    if (
      !buildGuideOpen &&
      !ledgerOpen &&
      !techOpen &&
      !decreeOpen &&
      !courtOpen &&
      !warModalOpen &&
      !puppetOpen &&
      !intelOpen
    )
      return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setBuildGuideOpen(false);
        setLedgerOpen(false);
        setTechOpen(false);
        setDecreeOpen(false);
        setCourtOpen(false);
        setWarModalOpen(false);
        setPuppetOpen(false);
        setIntelOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [buildGuideOpen, ledgerOpen, techOpen, decreeOpen, courtOpen, warModalOpen, puppetOpen, intelOpen]);

  useEffect(() => {
    onPuppetOpenChange?.(puppetOpen);
  }, [puppetOpen, onPuppetOpenChange]);

  useEffect(() => {
    if (!ledgerOpen) return;
    const timer = window.setInterval(() => {
      onRefreshLedger();
    }, 1100);
    return () => window.clearInterval(timer);
  }, [ledgerOpen, onRefreshLedger]);

  const sortedLedger = useMemo(() => {
    if (!ledgerOpen) return [];
    const q = ledgerSearch.trim().toLowerCase();
    const list = q
      ? snapshot.ledger.filter(
          (item) =>
            item.name.toLowerCase().includes(q) || item.capitalName.toLowerCase().includes(q)
        )
      : [...snapshot.ledger];
    list.sort((a: NationLedgerEntry, b: NationLedgerEntry) => b[ledgerSort] - a[ledgerSort]);
    return list;
  }, [ledgerOpen, snapshot.ledger, ledgerSort, ledgerSearch]);

  const playerLedgerRank = useMemo(() => {
    if (!ledgerOpen) return null;
    const entry = snapshot.ledger.find((n) => n.isPlayer);
    return entry?.rank ?? null;
  }, [ledgerOpen, snapshot.ledger]);

  const { player, playerFleet } = snapshot;
  if (!player) return null;

  const attackPct = Math.round(player.attackRatio * 100);
  const troopPct = Math.round(player.troopRatio * 100);
  const troopsToSend = Math.round(player.troops * player.attackRatio);

  const grossRate = player.grossGoldPerSec ?? Math.max(0, player.goldPerSec);
  const provGoldRate = player.provinceGoldPerSec ?? 0;
  const upkeepRate = player.upkeepPerSec ?? 0;
  const netRate = player.goldPerSec;
  const tradePartners = player.tradePartnersCount ?? 0;

  const selectedEntry: LeaderboardEntry | null =
    selectedNationId !== null
      ? snapshot.leaderboard.find((e) => e.id === selectedNationId) ?? null
      : null;

  const inspectedBuilding: BuildingType | null =
    hoveredBuilding ?? (activeTool.kind === 'build' ? activeTool.building : null);

  const filteredBuildings =
    buildCategory === 'semua'
      ? BUILDING_ORDER
      : BUILDING_ORDER.filter((t) => BUILDING_DEFS[t].category === buildCategory);

  const buildingViewLabel =
    buildingViewMode === 'compact'
      ? 'Ringkas'
      : buildingViewMode === 'detailed'
        ? 'Penuh'
        : 'Sembunyi';

  const vassalEligibleTargets = selectedEntry
    ? snapshot.leaderboard.filter(
        (n) =>
          n.alive &&
          !n.isPlayer &&
          n.id !== selectedEntry.id &&
          !n.isAlly &&
          n.vassalOf !== snapshot.localPlayerId
      )
    : [];
  const effectiveVassalTargetId =
    vassalTargetId !== '' && vassalEligibleTargets.some((n) => n.id === vassalTargetId)
      ? vassalTargetId
      : (vassalEligibleTargets[0]?.id ?? null);

  const proxyEligibleTargets = selectedEntry
    ? snapshot.leaderboard.filter(
        (n) => n.alive && !n.isPlayer && n.id !== selectedEntry.id && n.vassalOf !== selectedEntry.id
      )
    : [];
  const effectiveProxyTargetId =
    proxyTargetId !== '' && proxyEligibleTargets.some((n) => n.id === proxyTargetId)
      ? proxyTargetId
      : (proxyEligibleTargets[0]?.id ?? null);
  const computedProxyCost =
    selectedEntry && effectiveProxyTargetId !== null
      ? getProxyAttackCost(selectedEntry.id, effectiveProxyTargetId)
      : selectedEntry?.proxyAttackCost ?? 80_000;

  const handleMinimapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    onPanToGrid(nx * snapshot.mapWidth, ny * snapshot.mapHeight);
  };

  const renderBuildingIcon = (type: BuildingType, sizeClass = 'w-3.5 h-3.5') => {
    return <PixelBuildingIcon type={type} className={sizeClass} />;
  };

  const speedLabel = `${speedMultiplier}x`;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none p-0.5 sm:p-1 flex flex-col justify-between gap-0.5">
      {/* ULTRA-SLIM UNIFIED TOP BAR (Desktop & Mobile) */}
      <div className="flex flex-col gap-0.5">
        <header
          aria-label="Status Negara"
          className="pointer-events-auto w-full rounded bg-[#0a121f]/90 border border-amber-500/30 shadow-md px-1 py-0.5 sm:px-2 sm:py-0.5 flex items-center justify-between gap-1 sm:gap-1.5 min-h-[32px] sm:min-h-[28px]"
        >
          {/* Left: Flag + Identity + Key Resources */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 overflow-x-auto no-scrollbar">
            {/* Flag + Name + Capital */}
            <button
              type="button"
              disabled={player.capitalX < 0}
              onClick={() => {
                if (player.capitalX >= 0) onPanToGrid(player.capitalX, player.capitalY, 2.4);
              }}
              data-testid="hud-capital"
              title={`Ibu Kota: ${player.capitalName} · Klik untuk sorot`}
              className="flex items-center gap-1 min-w-0 shrink-0 cursor-pointer disabled:cursor-default pr-1 sm:pr-2 border-r border-slate-700/70"
            >
              <FlagIcon
                flagId={player.flagId}
                colorHex={player.color.hex}
                className="w-4.5 h-3 sm:w-5.5 sm:h-3.5 rounded-[2px] border border-amber-300/60 shrink-0"
              />
              <div className="hidden sm:flex flex-col items-start leading-none min-w-0 max-w-[116px]">
                <span className="font-display text-[11px] font-bold tracking-wide text-white truncate max-w-full">
                  {player.name}
                </span>
                <span className="text-[8px] font-mono-num text-amber-300 flex items-center gap-0.5 truncate max-w-full">
                  <Star className={`w-2 h-2 shrink-0 ${player.capitalX >= 0 ? 'fill-amber-400 text-amber-400' : 'text-rose-400'}`} />
                  <span className="truncate">
                    {player.capitalX >= 0
                      ? player.capitalName
                      : snapshot.phase === 'spawning'
                        ? 'Pilih Titik Awal'
                        : `Runtuh ${Math.max(1, Math.ceil(player.capitalRelocateCooldown ?? 0))}d`}
                  </span>
                </span>
              </div>
            </button>

            {/* Primary Numeric Counters (Tabular, Zero Wrap) */}
            <div className="flex items-center gap-1.5 sm:gap-2 text-[9px] sm:text-[9.5px] font-mono-num whitespace-nowrap shrink-0">
              <div className="flex items-center gap-0.5" title="Pasukan Siap Tempur">
                <Sword className="w-2.5 h-2.5 text-rose-400 shrink-0" />
                <span data-testid="hud-troops" className="font-bold text-white">
                  {formatCompactNumber(player.troops)}
                </span>
              </div>

              <div className="hidden lg:flex items-center gap-1" title="Pekerja Produktif">
                <Users className="w-3 h-3 text-sky-400 shrink-0" />
                <span className="font-semibold text-slate-200">
                  {formatCompactNumber(player.workers)}
                </span>
              </div>

              <div className="flex items-center gap-1" title={`Kas Negara · Kotor +${formatCompactNumber(grossRate)}/d · Rawat -${formatCompactNumber(upkeepRate)}/d`}>
                <Coins className="w-3 h-3 text-amber-400 shrink-0" />
                <span data-testid="hud-gold" className="font-bold text-amber-300">
                  {formatCompactNumber(player.gold)}
                </span>
                <span
                  data-testid="hud-net-gold"
                  className={`hidden sm:inline text-[10px] font-bold ${
                    netRate >= 0 ? 'text-emerald-300' : 'text-rose-400'
                  }`}
                >
                  ({netRate >= 0 ? '+' : ''}{formatCompactNumber(netRate)})
                </span>
              </div>

              <div className="hidden md:flex items-center gap-1 text-slate-200" data-testid="hud-population" title={`Populasi ${formatCompactNumber(snapshot.playerPopTotal)}/${formatCompactNumber(snapshot.playerPopMax)}`}>
                <span className="text-[10px] text-slate-400">Wil</span>
                <span className="font-bold text-amber-300">
                  {snapshot.playerLandPct > 0 && snapshot.playerLandPct < 0.1
                    ? snapshot.playerLandPct.toFixed(3)
                    : snapshot.playerLandPct > 0 && snapshot.playerLandPct < 1
                      ? snapshot.playerLandPct.toFixed(2)
                      : snapshot.playerLandPct.toFixed(1)}%
                </span>
                <span className="text-slate-600">·</span>
                <span data-testid="hud-provinces" className="text-sky-300 font-semibold">
                  {player.provincesCount ?? 0} prov
                </span>
                <span className="text-slate-600">·</span>
                <span className={player.stability < 45 ? 'text-rose-400 font-bold' : 'text-emerald-300'}>
                  {Math.round(player.stability)}%
                </span>
              </div>

              <div className="hidden xl:flex items-center gap-1.5 text-[10px]" title={`Armada ${playerFleet.activeShips}/${playerFleet.maxShips}`}>
                <span data-testid="hud-fleet" className="flex items-center gap-0.5 text-cyan-300">
                  <Anchor className="w-3 h-3" />
                  {playerFleet.activeShips}/{playerFleet.maxShips}
                </span>
                <span className="text-slate-600">·</span>
                <button
                  type="button"
                  data-testid="hud-era-badge"
                  onClick={() => {
                    setTechOpen(true);
                    setDecreeOpen(false);
                    setLedgerOpen(false);
                    setBuildGuideOpen(false);
                  }}
                  className="text-indigo-200 hover:text-white font-semibold cursor-pointer"
                >
                  {(HISTORICAL_ERAS.find((e) => e.id === snapshot.historicalEraId)?.shortName ?? 'Medieval')} · {Math.floor(snapshot.researchPoints)}RP
                </button>
              </div>

              {/* Compact Mobile Year */}
              <div className="sm:hidden flex items-center gap-1 text-[10px] text-cyan-300 font-semibold pl-1.5 border-l border-slate-700/70">
                <span>{snapshot.year}</span>
              </div>
            </div>
          </div>

          {/* Center-Right (Desktop): Year · Season · Tension */}
          <div className="hidden lg:flex items-center gap-1.5 text-[10.5px] font-mono-num text-slate-200 shrink-0 px-2 border-x border-slate-700/60">
            {snapshot.season === 'winter' ? (
              <CloudSnow className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            )}
            <span className="font-bold text-white">{snapshot.year}</span>
            <span className="text-slate-500">·</span>
            <span className={snapshot.season === 'winter' ? 'text-sky-300' : snapshot.season === 'summer' ? 'text-amber-300' : 'text-emerald-300'}>
              {SEASON_DEFS[snapshot.season]?.shortName ?? snapshot.seasonName} ({snapshot.seasonRemainingSec}d)
            </span>
            {snapshot.warExhaustion >= 25 && (
              <>
                <span className="text-slate-500">·</span>
                <span className="text-rose-400 font-bold">Lelah {snapshot.warExhaustion}%</span>
              </>
            )}
            {snapshot.zombieWarningActive && (
              <>
                <span className="text-slate-500">·</span>
                <span className="text-lime-300 font-bold flex items-center gap-0.5">
                  <Skull className="w-3 h-3" />
                  Zombie
                </span>
              </>
            )}
            {isOnlineRoom && roomCode && (
              <>
                <span className="text-slate-500">·</span>
                <span className="text-emerald-300 flex items-center gap-0.5">
                  <Globe className="w-3 h-3" />
                  {roomCode}
                </span>
              </>
            )}
          </div>

          {/* Right: Speed / Pause / Mobile Menu Trigger (always visible) */}
          <div className="flex items-center gap-1 sm:gap-0.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleSpeed();
              }}
              aria-label={`Kecepatan ${speedLabel}`}
              title="Ubah Kecepatan (0.25x / 0.5x / 1x / 2x)"
              className={`h-[28px] sm:h-[21px] px-1.5 sm:px-1.5 rounded border text-[9.5px] sm:text-[9px] font-mono-num font-bold flex items-center gap-0.5 cursor-pointer transition-colors ${
                speedMultiplier === 2
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : speedMultiplier < 1
                    ? 'bg-emerald-600 text-white border-emerald-400'
                    : 'bg-[#122033] border-slate-600/50 text-slate-100 hover:bg-[#1a2e4a]'
              }`}
            >
              <FastForward className="w-2.5 h-2.5" />
              {speedLabel}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Jeda Permainan [P]"
              title="Jeda & Simpan Offline [P]"
              className="h-[28px] w-[28px] sm:h-[21px] sm:w-[21px] rounded bg-[#122033] border border-slate-600/50 text-slate-100 hover:bg-[#1a2e4a] flex items-center justify-center cursor-pointer"
            >
              <Pause className="w-3 h-3 sm:w-2.5 sm:h-2.5" />
            </button>

            <button
              type="button"
              data-testid="mobile-menu-btn"
              onClick={() => {
                setMobileMenuOpen((v) => !v);
                setMobileBoardOpen(false);
                setMobileBuildOpen(false);
                setMobileSlidersOpen(false);
              }}
              aria-label="Menu Negara"
              className={`sm:hidden h-[28px] w-[28px] rounded border text-[9px] font-bold flex items-center justify-center cursor-pointer ${
                mobileMenuOpen
                  ? 'bg-amber-500 border-amber-300 text-slate-950'
                  : 'bg-[#122033] border-amber-500/45 text-amber-200'
              }`}
            >
              <Menu className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Mobile Slide-Down Command Menu Drawer (Ultra-Compact) */}
        {mobileMenuOpen && (
          <div
            data-testid="mobile-command-menu"
            className="sm:hidden pointer-events-auto rounded bg-[#0a121f]/95 border border-amber-500/35 shadow-xl p-1.5 space-y-1 max-h-[72dvh] overflow-y-auto touch-pan-y overscroll-contain"
          >
            <div className="flex items-center justify-between gap-1.5 text-[8px] font-mono-num text-slate-300 pb-0.5 border-b border-slate-800 whitespace-nowrap">
              <span className="truncate min-w-0">
                {player.name} · {snapshot.playerLandPct.toFixed(1)}% · {player.provincesCount ?? 0} prov
              </span>
              <span className={`shrink-0 ${player.stability < 45 ? 'text-rose-400 font-bold' : 'text-emerald-300'}`}>
                Stab {Math.round(player.stability)}% · Lelah {snapshot.warExhaustion}%
              </span>
            </div>

            <div className="grid grid-cols-5 gap-0.5">
              {(
                [
                  { id: 'political', label: 'POL' },
                  { id: 'resource', label: 'SDA' },
                  { id: 'diplomatic', label: 'DIP' },
                  { id: 'development', label: 'EKO' },
                  { id: 'season', label: 'MSM' },
                ] as const
              ).map((ov) => (
                <button
                  key={ov.id}
                  type="button"
                  onClick={() => {
                    onSetMapOverlay(ov.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`h-[30px] rounded text-[9.5px] font-mono-num font-bold cursor-pointer ${
                    snapshot.mapOverlayMode === ov.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#122033] text-slate-200 border border-slate-700/70'
                  }`}
                >
                  {ov.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-1">
              {[
                { label: 'Negara', icon: Landmark, cls: 'text-emerald-300', onClick: () => setCourtOpen(true) },
                { label: `Damai(${snapshot.activeWars.length})`, icon: Scale, cls: snapshot.activeWars.length > 0 ? 'text-rose-300' : 'text-slate-200', onClick: () => setWarModalOpen(true) },
                { label: `Riset ${snapshot.unlockedTechs.length}`, icon: Cpu, cls: 'text-indigo-300', onClick: () => setTechOpen(true) },
                { label: 'Dekrit', icon: ScrollText, cls: 'text-amber-300', onClick: () => setDecreeOpen(true) },
                { label: 'Boneka', icon: Crown, cls: 'text-violet-300', onClick: () => setPuppetOpen(true) },
                { label: 'Rank', icon: Trophy, cls: 'text-amber-300', onClick: () => setMobileBoardOpen(true) },
                { label: 'Data', icon: BarChart3, cls: 'text-sky-300', onClick: () => { onRefreshLedger(); setLedgerOpen(true); } },
                { label: `IQ ${snapshot.intel.iqScore}`, icon: Brain, cls: 'text-cyan-300', onClick: () => setIntelOpen(true) },
                { label: '28 Info', icon: HelpCircle, cls: 'text-emerald-300', onClick: () => setBuildGuideOpen(true) },
                { label: 'Cara Main', icon: BookOpen, cls: 'text-sky-300', onClick: () => setGuideOpen(true) },
                { label: 'Tentang', icon: Info, cls: 'text-emerald-300', onClick: () => setAboutOpen(true) },
                { label: hideBorders ? 'Batas: Off' : 'Batas: On', icon: hideBorders ? EyeOff : Eye, cls: 'text-slate-200', onClick: () => onToggleBorders() },
                { label: buildingViewLabel, icon: Layers, cls: 'text-slate-200', onClick: () => onToggleBuildingView() },
                { label: muted ? 'Bisukan' : 'Suara', icon: muted ? VolumeX : Volume2, cls: muted ? 'text-rose-300' : 'text-slate-200', onClick: () => onToggleMute() },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      item.onClick();
                      setMobileMenuOpen(false);
                    }}
                    className={`min-h-[34px] px-1 rounded bg-[#122033] border border-slate-700/70 ${item.cls} text-[9.5px] font-bold flex items-center justify-center gap-0.5 cursor-pointer`}
                  >
                    <Icon className="w-3 h-3 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Capital Collapse Warning (Compact Strip Only When Playing) */}
        {snapshot.phase === 'playing' && player.capitalX < 0 && (player.capitalRelocateCooldown ?? 0) > 0 && (
          <div
            data-testid="capital-collapse-banner"
            className="pointer-events-none mx-auto px-2 py-0.5 rounded bg-rose-950/90 border border-rose-500/50 text-[9.5px] text-rose-100 font-semibold flex items-center gap-1.5"
          >
            <AlertTriangle className="w-3 h-3 text-rose-400 shrink-0" />
            <span>Ibu Kota Runtuh · Pulih {Math.max(1, Math.ceil(player.capitalRelocateCooldown ?? 0))}d</span>
          </div>
        )}

        {/* Desktop Sub-Row: Left Spawn/Tool Banner + Right Action Strip & Overlay Switcher */}
        <div className="flex items-start justify-between gap-2">
          <div className="hidden md:flex flex-col items-start gap-1 flex-1 min-w-0">
            {snapshot.phase === 'spawning' && (
              <div className="pointer-events-auto flex items-center gap-3 px-4 py-2 rounded-lg bg-amber-500/95 text-slate-950 shadow-lg">
                <span className="text-xs font-bold">
                  Pilih titik awal di daratan ({Math.max(1, Math.ceil(snapshot.spawnTimer))}s)
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAutoSpawn();
                  }}
                  className="px-2.5 py-1 rounded bg-slate-950 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  Spawn Otomatis
                </button>
              </div>
            )}

            {activeTool.kind !== 'none' && activeTool.kind !== 'pick_puppet' && snapshot.phase === 'playing' && (
              <div className="pointer-events-auto flex items-center gap-2.5 px-3 py-1 rounded-md bg-[#0a121f]/95 border border-amber-400/70 text-xs text-white shadow-lg">
                <span className="font-semibold">
                  {activeTool.kind === 'build'
                    ? `Bangun ${BUILDING_DEFS[activeTool.building].name} — Klik wilayah sendiri`
                    : `Target ${NUKE_DEFS[activeTool.nuke].name} — Klik target di peta`}
                </span>
                <button
                  type="button"
                  onClick={() => onSelectTool({ kind: 'none' })}
                  className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-[11px] font-semibold cursor-pointer"
                >
                  Batal [Esc]
                </button>
              </div>
            )}

            {(snapshot.phase === 'spawning'
              ? snapshot.events.slice(0, 1)
              : snapshot.events.filter((ev) => snapshot.simTime - ev.time < 4.5).slice(0, 1)
            ).map((ev) => (
              <div
                key={ev.id}
                data-testid="hud-event-toast"
                className={`pointer-events-none px-2.5 py-1 rounded text-[10px] font-medium shadow max-w-[min(92vw,420px)] whitespace-normal leading-snug ${
                  ev.tone === 'nuke'
                    ? 'bg-rose-950/92 border border-rose-500/50 text-rose-100'
                    : ev.tone === 'crisis'
                      ? 'bg-lime-950/92 border border-lime-400/55 text-lime-100'
                      : ev.tone === 'alliance'
                        ? 'bg-emerald-950/92 border border-emerald-500/45 text-emerald-100'
                        : ev.tone === 'war'
                          ? 'bg-amber-950/92 border border-amber-500/45 text-amber-100'
                          : 'bg-[#0a121f]/88 border border-slate-600/45 text-slate-200'
                }`}
              >
                {ev.text}
              </div>
            ))}
          </div>

          {/* Pinned Province Card (Desktop & Mobile) */}
          {pinnedProvince &&
            activeTool.kind !== 'pick_puppet' &&
            !courtOpen &&
            !ledgerOpen &&
            !techOpen &&
            !decreeOpen &&
            !warModalOpen &&
            !buildGuideOpen &&
            !puppetOpen &&
            !intelOpen && (
              <ProvinceCard
                province={pinnedProvince}
                localPlayerId={snapshot.localPlayerId}
                playerGold={player.gold}
                buildingsCount={snapshot.buildingsCount}
                currentEra={(snapshot.historicalEraId as HistoricalEraId | undefined) ?? 'medieval'}
                nationTroopRatio={player.troopRatio}
                taxPolicy={snapshot.taxPolicy}
                inflationPct={snapshot.inflationPct}
                onClose={onClosePinnedProvince}
                onInvestEconomy={onInvestProvinceEconomy}
                onInvestManpower={onInvestProvinceManpower}
                onFortify={onFortifyProvince}
                onAssimilate={onAssimilateProvince}
                onBuildInProvince={onBuildInProvince}
                onRelocateCapital={onRelocateCapital}
                onScorchProvince={onScorchProvince}
                onQuickPuppetFromProvince={(pId) => {
                  onClosePinnedProvince();
                  onChangePuppetSelectedIds?.([pId]);
                  onSelectTool({ kind: 'pick_puppet' });
                }}
                onOpenPuppetCreator={() => {
                  onClosePinnedProvince();
                  setPuppetOpen(true);
                }}
              />
            )}

          {/* Hover Province Inspector (Desktop, compact below top bar) */}
          {hoveredProvince &&
            activeTool.kind !== 'pick_puppet' &&
            (!pinnedProvince || hoveredProvince.id !== pinnedProvince.id) &&
            !courtOpen &&
            !ledgerOpen &&
            !techOpen &&
            !decreeOpen &&
            !warModalOpen &&
            !buildGuideOpen &&
            !puppetOpen &&
            !intelOpen && (
            <div className="fixed top-[56px] left-1/2 -translate-x-1/2 hidden md:flex justify-center pointer-events-none z-20">
              <div
                data-testid="province-inspector"
                className="pointer-events-auto flex flex-col gap-0 px-1.5 py-0.5 rounded bg-[#0a121f]/88 border border-amber-500/30 text-[8px] text-slate-200 shadow max-w-[min(86vw,30rem)]"
              >
                <div className="flex flex-nowrap items-center justify-center gap-x-1 whitespace-nowrap overflow-hidden">
                  <span
                    className="w-1.5 h-1.5 rounded-full border border-white/60 shrink-0"
                    style={{ backgroundColor: hoveredProvince.ownerColorHex }}
                  />
                  <span className="font-bold text-white truncate max-w-[110px]">
                    {hoveredProvince.name}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="font-semibold text-sky-300 truncate max-w-[100px]">
                    {hoveredProvince.ownerId === snapshot.localPlayerId
                      ? `Milikmu (${hoveredProvince.playerSharePct}%)`
                      : hoveredProvince.ownerId > 0
                        ? `${hoveredProvince.ownerName} (${hoveredProvince.ownerSharePct}%)`
                        : 'Bebas'}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="text-emerald-300 font-semibold">
                    {hoveredProvince.terrainName}
                    {hoveredProvince.defenseBonusPct > 0 ? ` +${hoveredProvince.defenseBonusPct}%` : ''}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="text-amber-300 font-mono-num">
                    x{hoveredProvince.baseTax.toFixed(1)}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span data-testid="province-population" className="text-sky-200 font-mono-num">
                    {formatCompactNumber(hoveredProvince.population)}
                  </span>
                  {hoveredProvince.resource !== ResourceType.None && (
                    <span
                      data-testid="province-resource"
                      className="font-semibold truncate max-w-[95px]"
                      style={{
                        color: RESOURCE_DEFS[hoveredProvince.resource]?.accentHex ?? '#a3e635',
                      }}
                    >
                      · {hoveredProvince.resourceName}
                    </span>
                  )}
                </div>

                {battleOdds && hoveredProvince.ownerId !== snapshot.localPlayerId && (
                  <div
                    data-testid="battle-odds-strip"
                    className="flex items-center justify-center gap-1.5 pt-0.5 border-t border-slate-700/50 text-[8.5px]"
                  >
                    <span
                      className={`font-bold font-mono-num whitespace-nowrap ${
                        battleOdds.winChancePct >= 62
                          ? 'text-emerald-300'
                          : battleOdds.winChancePct <= 42
                            ? 'text-rose-400'
                            : 'text-amber-300'
                      }`}
                    >
                      ⚔ {battleOdds.winChancePct}% ({battleOdds.advantageLabel})
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Top-Right (Desktop Only): Sleek Utility Strip + Collapsible Leaderboard */}
          <div className="flex flex-col items-end gap-0.5 shrink-0">
            <div className="hidden sm:flex pointer-events-auto items-center gap-0.5 rounded bg-[#0a121f]/90 border border-amber-500/30 p-0.5 shadow-md">
              {/* POL | SDA | DIP | EKO | MSM Map Overlay Switcher */}
              <div
                role="group"
                aria-label="Mode Tampilan Peta"
                className="flex items-center pr-0.5 mr-0.5 border-r border-slate-700/70"
              >
              {(
                [
                  { id: 'political', label: 'POL', title: 'Peta Politik Negara' },
                  { id: 'resource', label: 'SDA', title: 'Peta Sumber Daya Alam & Bioma' },
                  { id: 'diplomatic', label: 'DIP', title: 'Peta Hubungan Diplomatik (Sekutu/Musuh)' },
                  { id: 'development', label: 'EKO', title: 'Peta Pengembangan, Pajak & Kerusuhan Provinsi' },
                  { id: 'season', label: 'MSM', title: 'Peta Musim & Resesi Iklim Dunia' },
                ] as const
              ).map((ov) => (
                <button
                  key={ov.id}
                  type="button"
                  data-testid={`overlay-${ov.id}`}
                  title={ov.title}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSetMapOverlay(ov.id);
                  }}
                  className={`h-[18px] px-1 rounded text-[8px] font-mono-num font-bold cursor-pointer transition-colors ${
                    snapshot.mapOverlayMode === ov.id
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {ov.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid="open-court-modal"
              onClick={(e) => {
                e.currentTarget.blur();
                const next = !courtOpen;
                if (next) {
                  setTechOpen(false);
                  setDecreeOpen(false);
                  setLedgerOpen(false);
                  setBuildGuideOpen(false);
                  setWarModalOpen(false);
                  setSelectedNationId(null);
                }
                setCourtOpen(next);
              }}
              aria-label="Pemerintahan & Penasihat"
              title="Pemerintahan, Penasihat, Warisan Negara & Misi Strategis"
              className={`h-[20px] px-1.5 rounded border text-[8.5px] font-semibold flex items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                courtOpen
                  ? 'bg-emerald-600 border-emerald-300 text-white'
                  : 'bg-[#0d192c]/82 border-slate-500/35 text-emerald-300 hover:bg-[#162a45]'
              }`}
            >
              <Landmark className="w-2.5 h-2.5" />
              <span className="hidden md:inline max-w-[92px] truncate">
                {HISTORICAL_GOV_DEFS.find((g) => g.id === snapshot.historicalGovId)?.shortName ?? 'Pemerintahan'}
              </span>
            </button>

            <button
              type="button"
              data-testid="open-war-modal"
              onClick={(e) => {
                e.currentTarget.blur();
                const next = !warModalOpen;
                if (next) {
                  setTechOpen(false);
                  setDecreeOpen(false);
                  setLedgerOpen(false);
                  setBuildGuideOpen(false);
                  setCourtOpen(false);
                }
                setWarModalOpen(next);
              }}
              aria-label="Skor Perang & Perjanjian Damai"
              title="Skor Perang Aktif & Meja Perundingan Damai"
              className={`h-[20px] px-1.5 rounded border text-[8.5px] font-semibold flex items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                warModalOpen
                  ? 'bg-rose-600 border-rose-300 text-white'
                  : snapshot.activeWars.length > 0
                    ? 'bg-rose-950/90 border-rose-400/70 text-rose-200 hover:bg-rose-900'
                    : 'bg-[#0d192c]/82 border-slate-500/35 text-slate-300 hover:bg-[#162a45]'
              }`}
            >
              <Scale className="w-2.5 h-2.5" />
              <span className="hidden md:inline">Damai</span>
              {snapshot.activeWars.length > 0 && (
                <span className="font-mono-num text-[8px] font-bold text-amber-300">
                  {snapshot.activeWars.length}
                </span>
              )}
            </button>

            <button
              type="button"
              data-testid="open-tech-modal"
              onClick={(e) => {
                e.currentTarget.blur();
                const next = !techOpen;
                if (next) {
                  setDecreeOpen(false);
                  setLedgerOpen(false);
                  setBuildGuideOpen(false);
                  setCourtOpen(false);
                  setWarModalOpen(false);
                }
                setTechOpen(next);
              }}
              aria-label="Riset Teknologi Nasional"
              title={`Riset Teknologi (${snapshot.unlockedTechs.length}/${TECH_DEFS.length}) · ${Math.floor(snapshot.researchPoints)} RP`}
              className={`h-[20px] px-1.5 rounded border text-[8.5px] font-semibold flex items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                techOpen
                  ? 'bg-indigo-600 border-indigo-300 text-white'
                  : 'bg-[#0d192c]/82 border-slate-500/35 text-indigo-300 hover:bg-[#162a45]'
              }`}
            >
              <Cpu className="w-2.5 h-2.5" />
              <span className="hidden md:inline">Riset</span>
              <span className="font-mono-num text-[8px] text-amber-300">
                {snapshot.unlockedTechs.length}/{TECH_DEFS.length}
              </span>
            </button>

            <button
              type="button"
              data-testid="open-decree-modal"
              onClick={() => {
                const next = !decreeOpen;
                if (next) {
                  setTechOpen(false);
                  setLedgerOpen(false);
                  setBuildGuideOpen(false);
                  setCourtOpen(false);
                  setWarModalOpen(false);
                }
                setDecreeOpen(next);
              }}
              aria-label="Dekrit Nasional"
              title="Terbitkan Dekrit Nasional Sementara (Mobilisasi, Stabilitas, Obligasi Perang)"
              className={`h-[20px] px-1.5 rounded border text-[8.5px] font-semibold flex items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                decreeOpen || Object.values(snapshot.activeDecrees).some((v) => (v ?? 0) > 0)
                  ? 'bg-amber-600 border-amber-300 text-slate-950'
                  : 'bg-[#0d192c]/82 border-slate-500/35 text-amber-300 hover:bg-[#162a45]'
              }`}
            >
              <ScrollText className="w-2.5 h-2.5" />
              <span className="hidden md:inline">Dekrit</span>
            </button>

            <button
              type="button"
              data-testid="reset-camera"
              onClick={(e) => {
                e.currentTarget.blur();
                onResetCamera();
              }}
              aria-label="Pusatkan Kamera"
              title="Pusatkan Kamera ke Negara [R]"
              className="hidden sm:flex w-[20px] h-[20px] rounded bg-[#0d192c]/82 border border-slate-500/35 text-slate-200 hover:bg-[#162a45] items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 640) {
                  setMobileBoardOpen((v) => !v);
                  setMobileBuildOpen(false);
                  setMobileSlidersOpen(false);
                } else {
                  setDesktopBoardOpen((v) => !v);
                }
              }}
              aria-label="Papan Peringkat & Diplomasi"
              title="Tampilkan / Sembunyikan Peringkat & Diplomasi"
              className={`h-[20px] w-[20px] rounded border flex items-center justify-center cursor-pointer transition-colors ${
                mobileBoardOpen
                  ? 'bg-amber-500/90 border-amber-300 text-slate-950'
                  : 'bg-[#0d192c]/82 border-slate-500/35 text-amber-300 hover:bg-[#162a45]'
              } ${
                desktopBoardOpen
                  ? 'sm:bg-amber-500/90 sm:border-amber-300 sm:text-slate-950'
                  : 'sm:bg-[#0d192c]/82 sm:border-slate-500/35 sm:text-amber-300 sm:hover:bg-[#162a45]'
              }`}
            >
              <Trophy className="w-2.5 h-2.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleBuildingView();
              }}
              data-testid="toggle-building-view"
              aria-label={`Tampilan Bangunan Peta: ${buildingViewLabel} [V]`}
              title={`Tampilan Bangunan: ${buildingViewLabel} [V]`}
              className={`h-[20px] px-1 rounded border text-[8.5px] font-semibold flex items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                buildingViewMode === 'hidden'
                  ? 'bg-amber-600/90 border-amber-400 text-white'
                  : buildingViewMode === 'detailed'
                    ? 'bg-sky-700 border-sky-400 text-white'
                    : 'bg-[#0d192c]/82 border-slate-500/35 text-slate-200 hover:bg-[#162a45]'
              }`}
            >
              <Layers className="w-2.5 h-2.5" />
              <span className="hidden lg:inline">{buildingViewLabel}</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                const next = !ledgerOpen;
                if (next) {
                  setBuildGuideOpen(false);
                  setTechOpen(false);
                  setDecreeOpen(false);
                  onRefreshLedger();
                }
                setLedgerOpen(next);
              }}
              data-testid="open-world-ledger"
              aria-label="Data Negara Dunia"
              title={`Data Lengkap ${snapshot.aliveNationsCount ?? snapshot.ledger.length} Negara Hidup (Peringkat, Populasi, Pasukan, Ekonomi, Doktrin)`}
              className={`h-[20px] px-1 rounded border text-[8.5px] font-semibold flex items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                ledgerOpen
                  ? 'bg-sky-600 border-sky-300 text-white'
                  : 'bg-[#0d192c]/82 border-slate-500/35 text-sky-300 hover:bg-[#162a45]'
              }`}
            >
              <BarChart3 className="w-2.5 h-2.5" />
              <span className="hidden lg:inline">Data</span>
            </button>
            <button
              type="button"
              data-testid="open-intel-modal"
              onClick={(e) => {
                e.currentTarget.blur();
                const next = !intelOpen;
                if (next) {
                  setTechOpen(false);
                  setDecreeOpen(false);
                  setLedgerOpen(false);
                  setBuildGuideOpen(false);
                  setCourtOpen(false);
                  setWarModalOpen(false);
                  setPuppetOpen(false);
                }
                setIntelOpen(next);
              }}
              aria-label="Kecerdasan IQ & EQ Geopolitik"
              title={`IQ ${snapshot.intel.iqScore} · EQ ${snapshot.intel.eqScore} · Musim ${snapshot.seasonName}`}
              className={`h-[20px] px-1 rounded border text-[8.5px] font-semibold flex items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                intelOpen || snapshot.zombieWarningActive
                  ? 'bg-cyan-700 border-cyan-300 text-white'
                  : 'bg-[#0d192c]/82 border-slate-500/35 text-cyan-300 hover:bg-[#162a45]'
              }`}
            >
              <Brain className="w-2.5 h-2.5" />
              <span className="hidden lg:inline font-mono-num">IQ {snapshot.intel.iqScore}</span>
            </button>

            <button
              type="button"
              data-testid="open-puppet-modal"
              onClick={(e) => {
                e.currentTarget.blur();
                const next = !puppetOpen;
                if (next) {
                  setTechOpen(false);
                  setDecreeOpen(false);
                  setLedgerOpen(false);
                  setBuildGuideOpen(false);
                  setCourtOpen(false);
                  setWarModalOpen(false);
                  setIntelOpen(false);
                }
                setPuppetOpen(next);
              }}
              aria-label="Ciptakan Negara Boneka"
              title="Ciptakan Negara Boneka & Atur Provinsi Bawahannya"
              className={`h-[20px] px-1 rounded border text-[8.5px] font-semibold flex items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                puppetOpen
                  ? 'bg-violet-600 border-violet-300 text-white'
                  : 'bg-[#0d192c]/82 border-slate-500/35 text-violet-300 hover:bg-[#162a45]'
              }`}
            >
              <Crown className="w-2.5 h-2.5" />
              <span className="hidden lg:inline">Boneka</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setBuildGuideOpen((v) => {
                  const next = !v;
                  if (next) {
                    setLedgerOpen(false);
                    setTechOpen(false);
                    setDecreeOpen(false);
                  }
                  return next;
                });
              }}
              data-testid="open-building-guide"
              aria-label="Panduan Kegunaan 28 Bangunan"
              title="Panduan 28 Bangunan 8-Bit & Kegunaannya"
              className={`h-[20px] px-1 rounded border text-[8.5px] font-semibold flex items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                buildGuideOpen
                  ? 'bg-emerald-600 border-emerald-300 text-white'
                  : 'bg-[#0d192c]/82 border-slate-500/35 text-emerald-300 hover:bg-[#162a45]'
              }`}
            >
              <HelpCircle className="w-2.5 h-2.5" />
              <span className="hidden lg:inline">Info</span>
            </button>
            <button
              type="button"
              data-testid="open-how-to-play"
              onClick={(e) => {
                e.currentTarget.blur();
                setGuideOpen(true);
              }}
              aria-label="Cara Main XOCSON"
              title="Cara Main (4 Langkah)"
              className="h-[20px] w-[20px] rounded border border-sky-500/35 bg-[#0d192c]/82 text-sky-300 hover:bg-[#162a45] flex items-center justify-center cursor-pointer transition-colors"
            >
              <BookOpen className="w-2.5 h-2.5" />
            </button>
            <button
              type="button"
              data-testid="open-about-credits"
              onClick={(e) => {
                e.currentTarget.blur();
                setAboutOpen(true);
              }}
              aria-label="Tentang & Kredit v1.0"
              title="Tentang & Kredit (v1.0)"
              className="h-[20px] w-[20px] rounded border border-emerald-500/35 bg-[#0d192c]/82 text-emerald-300 hover:bg-[#162a45] flex items-center justify-center cursor-pointer transition-colors"
            >
              <Info className="w-2.5 h-2.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleBorders();
              }}
              aria-label="Sembunyikan Batas Wilayah [Spasi]"
              title="Sembunyikan / Tampilkan Batas [Spasi]"
              className={`h-[20px] w-[20px] rounded border flex items-center justify-center cursor-pointer transition-colors ${
                hideBorders
                  ? 'bg-sky-600 border-sky-400 text-white'
                  : 'bg-[#0d192c]/82 border-slate-500/35 text-slate-200 hover:bg-[#162a45]'
              }`}
            >
              {hideBorders ? <EyeOff className="w-2.5 h-2.5" /> : <Eye className="w-2.5 h-2.5" />}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Nyalakan Suara [M]' : 'Matikan Suara [M]'}
              title="Suara [M]"
              className="hidden sm:flex w-[20px] h-[20px] rounded bg-[#0d192c]/82 border border-slate-500/35 text-slate-200 hover:bg-[#162a45] items-center justify-center cursor-pointer"
            >
              {muted ? <VolumeX className="w-2.5 h-2.5 text-rose-400" /> : <Volume2 className="w-2.5 h-2.5" />}
            </button>
          </div>

          <section
            aria-label="Papan Peringkat"
            className={`${
              mobileBoardOpen
                ? 'fixed inset-x-2 top-[56px] z-30 block max-h-[64dvh] overflow-y-auto'
                : desktopBoardOpen
                  ? 'hidden sm:block sm:max-h-[44dvh] sm:overflow-y-auto'
                  : 'hidden'
            } sm:static pointer-events-auto sm:w-56 rounded-lg bg-[#0a121f]/95 border border-amber-500/40 shadow-2xl px-2 py-1.5`}
          >
            <div className="flex items-center justify-between text-[9.5px] font-bold text-slate-400 uppercase pb-1 mb-1 border-b border-slate-700/60">
              <span>Kekuasaan · Diplomasi</span>
              <div className="flex items-center gap-1.5">
                <span>Wilayah</span>
                {mobileBoardOpen && (
                  <button
                    type="button"
                    aria-label="Tutup papan diplomasi"
                    onClick={() => setMobileBoardOpen(false)}
                    className="sm:hidden p-0.5 rounded bg-slate-800 text-slate-200 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            <ul className="space-y-0.5">
              {snapshot.leaderboard.map((entry, idx) => (
                <li
                  key={entry.id}
                  className={`flex items-center justify-between gap-1 text-[10.5px] py-0.5 px-1 rounded ${
                    entry.isPlayer
                      ? 'bg-sky-900/45 text-white font-semibold'
                      : selectedNationId === entry.id
                        ? 'bg-slate-700/80 text-white'
                        : 'text-slate-200 hover:bg-slate-800/60'
                  } ${!entry.alive ? 'opacity-45 line-through' : ''}`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (!entry.isPlayer && entry.alive) {
                        setSelectedNationId((prev) => (prev === entry.id ? null : entry.id));
                      } else if (entry.centroidX >= 0) {
                        onPanToGrid(entry.centroidX, entry.centroidY);
                      }
                    }}
                    className="flex items-center gap-1 min-w-0 flex-1 text-left cursor-pointer min-h-[26px] sm:min-h-0"
                  >
                    <span className="font-mono-num text-[10px] text-slate-400 w-3.5 shrink-0">
                      {idx === 0 ? '👑' : idx + 1}
                    </span>
                    <FlagIcon
                      flagId={entry.flagId}
                      colorHex={entry.hex}
                      className="w-4 h-2.5 rounded-[1px] border border-white/40 shrink-0"
                    />
                    <span className="truncate">{entry.name}</span>
                    {entry.vassalOf === snapshot.localPlayerId && (
                      <Crown className="w-3 h-3 text-emerald-400 shrink-0" aria-label="Boneka" />
                    )}
                    {entry.commonwealthId !== null && (
                      <Landmark className="w-3 h-3 text-cyan-300 shrink-0" aria-label="Persemakmuran" />
                    )}
                    {entry.isAlly && (
                      <Handshake className="w-3 h-3 text-sky-400 shrink-0" aria-label="Sekutu" />
                    )}
                    {entry.hasTradePact && (
                      <Coins className="w-3 h-3 text-amber-300 shrink-0" aria-label="Pakta Dagang" />
                    )}
                    {entry.isAtWarWithPlayer && (
                      <Swords className="w-3 h-3 text-rose-400 shrink-0" aria-label="Perang" />
                    )}
                    {entry.isTraitor && (
                      <Skull className="w-3 h-3 text-rose-500 shrink-0" aria-label="Pengkhianat" />
                    )}
                  </button>

                  <span className="font-mono-num text-[11px] font-semibold w-11 text-right shrink-0">
                    {entry.landPct.toFixed(1)}%
                  </span>
                </li>
              ))}
            </ul>

            {/* Nation Interaction & Living Diplomacy Drawer */}
            {selectedEntry && !selectedEntry.isPlayer && selectedEntry.alive && (
              <div
                ref={diplomacyDrawerRef}
                data-testid="diplomacy-drawer"
                className="mt-2.5 pt-2.5 border-t border-slate-700/80 text-[11px] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <FlagIcon
                      flagId={selectedEntry.flagId}
                      colorHex={selectedEntry.hex}
                      className="w-4 h-2.5 rounded-[1px] border border-white/50 shrink-0"
                    />
                    <span className="font-bold text-white text-xs truncate">{selectedEntry.name}</span>
                  </div>
                  <button
                    type="button"
                    aria-label="Tutup panel diplomasi"
                    onClick={() => setSelectedNationId(null)}
                    className="p-1 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Capital + Bilateral Relation Meter */}
                <div className="rounded-lg bg-[#081526]/90 border border-slate-700/60 p-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="flex items-center gap-1 text-amber-200 font-semibold truncate">
                      <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                      {selectedEntry.capitalName}
                    </span>
                    <span className="font-mono-num text-slate-300 shrink-0">
                      Pasukan {formatCompactNumber(selectedEntry.troops)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-slate-400">Relasi Diplomatik:</span>
                    <span className={`font-bold ${getRelationColorClass(selectedEntry.relationToPlayer)}`}>
                      {selectedEntry.relationLabel} ({selectedEntry.relationToPlayer > 0 ? '+' : ''}
                      {selectedEntry.relationToPlayer})
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full transition-all duration-150"
                      style={{
                        width: `${Math.max(4, ((selectedEntry.relationToPlayer + 100) / 200) * 100)}%`,
                        backgroundColor: getRelationBarColor(selectedEntry.relationToPlayer),
                      }}
                    />
                  </div>
                </div>

                {/* Primary Diplomatic Actions */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedEntry.capitalX >= 0) {
                        onPanToGrid(selectedEntry.capitalX, selectedEntry.capitalY, 2.4);
                      } else if (selectedEntry.centroidX >= 0) {
                        onPanToGrid(selectedEntry.centroidX, selectedEntry.centroidY, 2.0);
                      }
                      setMobileBoardOpen(false);
                    }}
                    className="min-h-[36px] sm:min-h-[30px] flex items-center justify-center gap-1 py-1 px-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer"
                  >
                    <MapPin className="w-3 h-3 text-sky-400" />
                    Sorot Peta
                  </button>

                  <button
                    type="button"
                    data-testid="btn-trade-pact"
                    onClick={() => onToggleTradePact(selectedEntry.id, selectedEntry.hasTradePact)}
                    className={`min-h-[36px] sm:min-h-[30px] flex items-center justify-center gap-1 py-1 px-1.5 rounded font-semibold cursor-pointer ${
                      selectedEntry.hasTradePact
                        ? 'bg-amber-800 hover:bg-amber-700 text-white'
                        : 'bg-teal-700 hover:bg-teal-600 text-white'
                    }`}
                  >
                    <Coins className="w-3 h-3" />
                    {selectedEntry.hasTradePact ? 'Putus Dagang' : 'Pakta Dagang'}
                  </button>

                  {selectedEntry.vassalOf === 1 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onAnnexVassal(selectedEntry.id)}
                        className="min-h-[36px] sm:min-h-[30px] flex items-center justify-center gap-1 py-1 px-1.5 rounded bg-amber-700 hover:bg-amber-600 text-white font-semibold cursor-pointer"
                      >
                        <Crown className="w-3 h-3" />
                        Aneksasi
                      </button>
                      <button
                        type="button"
                        onClick={() => onFormCommonwealth(selectedEntry.id)}
                        className="min-h-[36px] sm:min-h-[30px] flex items-center justify-center gap-1 py-1 px-1.5 rounded bg-cyan-700 hover:bg-cyan-600 text-white font-semibold cursor-pointer"
                      >
                        <Landmark className="w-3 h-3" />
                        Blok +15%
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendAid(selectedEntry.id, 'gold')}
                        className="min-h-[36px] sm:min-h-[30px] flex items-center justify-center gap-1 py-1 px-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold cursor-pointer"
                      >
                        <Coins className="w-3 h-3" />
                        +100K Emas
                      </button>
                      <button
                        type="button"
                        onClick={() => onReleaseVassal(selectedEntry.id)}
                        className="min-h-[36px] sm:min-h-[30px] flex items-center justify-center gap-1 py-1 px-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 font-semibold cursor-pointer"
                      >
                        <Unlock className="w-3 h-3" />
                        Bebaskan
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onToggleAlliance(selectedEntry.id, selectedEntry.isAlly)}
                        className={`min-h-[36px] sm:min-h-[30px] flex items-center justify-center gap-1 py-1 px-1.5 rounded font-semibold cursor-pointer ${
                          selectedEntry.isAlly
                            ? 'bg-rose-800 hover:bg-rose-700 text-white'
                            : 'bg-emerald-700 hover:bg-emerald-600 text-white'
                        }`}
                      >
                        <Handshake className="w-3 h-3" />
                        {selectedEntry.isAlly ? 'Putus' : 'Aliansi'}
                      </button>
                      {!selectedEntry.isAlly ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onVassalize(selectedEntry.id)}
                            className="min-h-[36px] sm:min-h-[30px] flex items-center justify-center gap-1 py-1 px-1.5 rounded bg-violet-700 hover:bg-violet-600 text-white font-semibold cursor-pointer"
                          >
                            <Crown className="w-3 h-3" />
                            Jadikan Boneka
                          </button>
                          <button
                            type="button"
                            data-testid="btn-nap-pact"
                            disabled={selectedEntry.hasNap}
                            onClick={() => onProposeNap(selectedEntry.id)}
                            className="min-h-[32px] sm:min-h-[26px] flex items-center justify-center gap-1 py-0.5 px-1.5 rounded bg-indigo-800 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold cursor-pointer text-[10px]"
                          >
                            <Shield className="w-3 h-3" />
                            {selectedEntry.hasNap ? 'NAP Aktif' : 'Pakta NAP'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onProposeTruce(selectedEntry.id)}
                            className="min-h-[32px] sm:min-h-[26px] flex items-center justify-center gap-1 py-0.5 px-1.5 rounded bg-sky-800 hover:bg-sky-700 text-white font-semibold cursor-pointer text-[10px]"
                          >
                            <Flag className="w-3 h-3" />
                            Damai (60K)
                          </button>
                          <button
                            type="button"
                            onClick={() => onDiplomaticAction(selectedEntry.id, 'improve')}
                            className="min-h-[30px] sm:min-h-[26px] flex items-center justify-center gap-1 py-0.5 px-1.5 rounded bg-emerald-800 hover:bg-emerald-700 text-white font-semibold cursor-pointer text-[10px]"
                          >
                            +Relasi (18K)
                          </button>
                          <button
                            type="button"
                            onClick={() => onDiplomaticAction(selectedEntry.id, 'insult')}
                            className="min-h-[30px] sm:min-h-[26px] flex items-center justify-center gap-1 py-0.5 px-1.5 rounded bg-rose-900 hover:bg-rose-800 text-white font-semibold cursor-pointer text-[10px]"
                          >
                            Hina (-20)
                          </button>
                          {onToggleDefensePact && (
                            <button
                              type="button"
                              data-testid="btn-defense-pact"
                              onClick={() => onToggleDefensePact(selectedEntry.id)}
                              className={`min-h-[30px] sm:min-h-[26px] flex items-center justify-center gap-1 py-0.5 px-1.5 rounded font-semibold cursor-pointer text-[10px] ${
                                selectedEntry.hasDefensePact
                                  ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                                  : 'bg-slate-800 hover:bg-slate-700 text-emerald-200 border border-emerald-500/35'
                              }`}
                            >
                              <ShieldCheck className="w-3 h-3" />
                              {selectedEntry.hasDefensePact ? 'Pakta Pert. ✓' : 'Pakta Pert.'}
                            </button>
                          )}
                          {onToggleFreeTariff && (
                            <button
                              type="button"
                              data-testid="btn-free-tariff"
                              onClick={() => onToggleFreeTariff(selectedEntry.id)}
                              className={`min-h-[30px] sm:min-h-[26px] flex items-center justify-center gap-1 py-0.5 px-1.5 rounded font-semibold cursor-pointer text-[10px] ${
                                selectedEntry.hasFreeTariff
                                  ? 'bg-cyan-700 hover:bg-cyan-600 text-white'
                                  : 'bg-slate-800 hover:bg-slate-700 text-cyan-200 border border-cyan-500/35'
                              }`}
                            >
                              <Coins className="w-3 h-3" />
                              {selectedEntry.hasFreeTariff ? 'Bebas Tarif ✓' : 'Bebas Tarif'}
                            </button>
                          )}
                          {(selectedEntry.vassalOf ?? 0) > 0 && selectedEntry.vassalOf !== 1 && (
                            <>
                              {onToggleSupportIndep && (
                                <button
                                  type="button"
                                  data-testid="btn-support-indep"
                                  onClick={() => onToggleSupportIndep(selectedEntry.id)}
                                  className={`min-h-[30px] sm:min-h-[26px] flex items-center justify-center gap-1 py-0.5 px-1.5 rounded font-semibold cursor-pointer text-[10px] ${
                                    selectedEntry.isSupportingIndep
                                      ? 'bg-violet-700 hover:bg-violet-600 text-white'
                                      : 'bg-slate-800 hover:bg-slate-700 text-violet-200 border border-violet-500/40'
                                  }`}
                                >
                                  {selectedEntry.isSupportingIndep ? 'Dukung Merdeka ✓' : 'Dukung Merdeka'}
                                </button>
                              )}
                              {onUnderminePuppet && (
                                <button
                                  type="button"
                                  data-testid="btn-undermine-puppet"
                                  disabled={player.gold < 50_000}
                                  onClick={() => onUnderminePuppet(selectedEntry.id)}
                                  title={player.gold < 50_000 ? 'Kas tidak cukup' : 'Turunkan loyalitas boneka lawan (50K)'}
                                  className="min-h-[30px] sm:min-h-[26px] flex items-center justify-center gap-1 py-0.5 px-1.5 rounded bg-purple-900 hover:bg-purple-800 disabled:opacity-45 text-white font-semibold cursor-pointer text-[10px]"
                                >
                                  Hasut Boneka (50K)
                                </button>
                              )}
                            </>
                          )}
                          {(() => {
                            const preview = computeUltimatumChance({
                              senderTroops: player.troops,
                              targetTroops: selectedEntry.troops,
                              targetStability: 55,
                              targetAlliesCount: selectedEntry.isAlly ? 0 : 1,
                              demandKind: ultimatumDemand,
                            });
                            return (
                              <div className="col-span-2 flex items-center gap-1">
                                <select
                                  value={ultimatumDemand}
                                  onChange={(e) => setUltimatumDemand(e.target.value as 'territory' | 'tribute' | 'vassal')}
                                  className="h-[32px] sm:h-[26px] px-1 rounded bg-[#081526] border border-rose-500/40 text-[9.5px] text-white shrink-0"
                                >
                                  <option value="tribute">Upeti</option>
                                  <option value="territory">Wilayah</option>
                                  <option value="vassal">Vasal</option>
                                </select>
                                <button
                                  type="button"
                                  data-testid="btn-ultimatum"
                                  disabled={selectedEntry.hasTruce || player.gold < 30_000}
                                  onClick={() =>
                                    onSendUltimatumDemand
                                      ? onSendUltimatumDemand(selectedEntry.id, ultimatumDemand)
                                      : onSendUltimatum(selectedEntry.id)
                                  }
                                  title={
                                    selectedEntry.hasTruce
                                      ? 'Masih ada gencatan senjata'
                                      : player.gold < 30_000
                                        ? 'Kas tidak cukup'
                                        : `Peluang diterima: ${preview.chancePct}% (${preview.label})`
                                  }
                                  className="flex-1 min-h-[32px] sm:min-h-[26px] flex items-center justify-center gap-1 py-0.5 px-1.5 rounded bg-rose-700 hover:bg-rose-600 disabled:opacity-45 text-white font-semibold cursor-pointer text-[9.5px]"
                                >
                                  <Swords className="w-3 h-3 text-amber-200 shrink-0" />
                                  <span className="truncate">Ultimatum 30K ({preview.chancePct}%)</span>
                                </button>
                              </div>
                            );
                          })()}
                          <button
                            type="button"
                            data-testid="btn-fund-rebellion"
                            disabled={player.gold < 120_000}
                            onClick={() => onFundRebellion(selectedEntry.id)}
                            title="Danai agen rahasia untuk memicu pemberontakan bersenjata (120K Emas)"
                            className="col-span-2 min-h-[34px] sm:min-h-[26px] flex items-center justify-center gap-1 py-0.5 px-1.5 rounded bg-orange-700 hover:bg-orange-600 disabled:opacity-45 text-white font-semibold cursor-pointer text-[10px]"
                          >
                            <Flame className="w-3 h-3 text-amber-200" />
                            Hasut Pemberontakan (120K)
                          </button>
                          {onSabotageEconomy && (
                            <button
                              type="button"
                              data-testid="btn-sabotage-eco"
                              disabled={player.gold < 45_000}
                              onClick={() => onSabotageEconomy(selectedEntry.id)}
                              title="Sabotase Ekonomi (45K): kuras kas & turunkan stabilitas target"
                              className="min-h-[34px] sm:min-h-[26px] flex items-center justify-center gap-1 py-0.5 px-1.5 rounded bg-amber-800 hover:bg-amber-700 disabled:opacity-45 text-white font-semibold cursor-pointer text-[10px]"
                            >
                              Sabotase (45K)
                            </button>
                          )}
                          {onStealResearch && !selectedEntry.isZombie && (
                            <button
                              type="button"
                              data-testid="btn-steal-rp"
                              disabled={player.gold < 55_000}
                              onClick={() => onStealResearch(selectedEntry.id)}
                              title="Curi Riset (55K): curi poin RP dari negara lawan"
                              className="min-h-[34px] sm:min-h-[26px] flex items-center justify-center gap-1 py-0.5 px-1.5 rounded bg-cyan-800 hover:bg-cyan-700 disabled:opacity-45 text-white font-semibold cursor-pointer text-[10px]"
                            >
                              Curi RP (55K)
                            </button>
                          )}
                          {onFormCoalition && (
                            <button
                              type="button"
                              data-testid="btn-form-coalition"
                              disabled={player.gold < 70_000}
                              onClick={() => onFormCoalition(selectedEntry.id)}
                              title="Galang Koalisi Pertahanan (70K): ajak hingga 3 negara bersekutu melawan ancaman ini"
                              className="col-span-2 min-h-[34px] sm:min-h-[26px] flex items-center justify-center gap-1 py-0.5 px-1.5 rounded bg-indigo-700 hover:bg-indigo-600 disabled:opacity-45 text-white font-semibold cursor-pointer text-[10px]"
                            >
                              Galang Koalisi Melawan (70K)
                            </button>
                          )}
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onFormCommonwealth(selectedEntry.id)}
                            className="min-h-[36px] sm:min-h-[30px] flex items-center justify-center gap-1 py-1 px-1.5 rounded bg-cyan-700 hover:bg-cyan-600 text-white font-semibold cursor-pointer"
                          >
                            <Landmark className="w-3 h-3" />
                            Blok +15%
                          </button>
                          <button
                            type="button"
                            onClick={() => onSendAid(selectedEntry.id, 'troops')}
                            className="col-span-2 min-h-[36px] sm:min-h-[30px] flex items-center justify-center gap-1 py-1 px-1.5 rounded bg-sky-700 hover:bg-sky-600 text-white font-semibold cursor-pointer"
                          >
                            <Swords className="w-3 h-3" />
                            Kirim Bantuan Pasukan
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>

                {/* Puppet War Command (when selected nation is Player's Vassal/Boneka) */}
                {selectedEntry.vassalOf === 1 && vassalEligibleTargets.length > 0 && (
                  <div className="rounded-lg bg-violet-950/55 border border-violet-500/40 p-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-bold text-violet-200 uppercase">
                      <span>Perintah Negara Boneka</span>
                      {selectedEntry.vassalAttackCooldown > 0 && (
                        <span className="font-mono-num text-amber-300">
                          {Math.ceil(selectedEntry.vassalAttackCooldown)}d
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label="Pilih target serangan negara boneka"
                        value={effectiveVassalTargetId ?? ''}
                        onChange={(e) => setVassalTargetId(Number(e.target.value))}
                        className="flex-1 min-w-0 h-8 sm:h-7 px-1.5 rounded bg-[#081526] border border-slate-600 text-[11px] text-white"
                      >
                        {vassalEligibleTargets.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.landPct.toFixed(1)}%)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={
                          effectiveVassalTargetId === null || selectedEntry.vassalAttackCooldown > 0
                        }
                        onClick={() => {
                          if (effectiveVassalTargetId !== null) {
                            onCommandVassalAttack(selectedEntry.id, effectiveVassalTargetId);
                          }
                        }}
                        className="h-8 sm:h-7 px-2.5 rounded bg-rose-700 hover:bg-rose-600 disabled:opacity-50 text-white font-bold text-[10.5px] whitespace-nowrap cursor-pointer"
                      >
                        Suruh Serang
                      </button>
                    </div>
                  </div>
                )}

                {/* Proxy Attack Contract (Hire / Pay Gold for Another Nation to Attack a Chosen Target) */}
                {!selectedEntry.isAtWarWithPlayer && proxyEligibleTargets.length > 0 && (
                  <div className="rounded-lg bg-amber-950/45 border border-amber-500/40 p-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-bold text-amber-200 uppercase">
                      <span>Kontrak Serang Negara Lain</span>
                      <span className="font-mono-num text-amber-300">
                        {formatCompactNumber(computedProxyCost)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label="Pilih target kontrak serangan"
                        value={effectiveProxyTargetId ?? ''}
                        onChange={(e) => setProxyTargetId(Number(e.target.value))}
                        className="flex-1 min-w-0 h-8 sm:h-7 px-1.5 rounded bg-[#081526] border border-slate-600 text-[11px] text-white"
                      >
                        {proxyEligibleTargets.map((t) => (
                          <option key={t.id} value={t.id}>
                            Target: {t.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        data-testid="btn-proxy-attack"
                        disabled={
                          effectiveProxyTargetId === null || player.gold < computedProxyCost
                        }
                        onClick={() => {
                          if (effectiveProxyTargetId !== null) {
                            onContractProxyAttack(selectedEntry.id, effectiveProxyTargetId);
                          }
                        }}
                        className="h-8 sm:h-7 px-2.5 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-45 text-slate-950 font-bold text-[10.5px] whitespace-nowrap cursor-pointer"
                      >
                        Bayar Serang
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
          </div>
        </div>
      </div>

      {/* BUILDING PURPOSE GUIDE MODAL (19 BUILDINGS EXPLAINED CLEARLY) */}
      {buildGuideOpen && (
        <div
          className="fixed inset-0 z-40 pointer-events-auto bg-[#050c17]/75 flex items-center justify-center p-2 sm:p-6"
          onClick={() => setBuildGuideOpen(false)}
        >
          <div
            role="dialog"
            aria-label="Panduan Kegunaan 28 Bangunan"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[88dvh] rounded-2xl bg-[#0d192c] border border-slate-500/50 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-700/70">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-xl font-bold text-white tracking-wide leading-tight">
                  PANDUAN 28 BANGUNAN 8-BIT &amp; BONUS WILAYAH SDA
                </h2>
                <p className="text-[10.5px] sm:text-[11px] text-slate-400 leading-snug">
                  Harga bangunan dibatasi wajar (maks 4,2× harga dasar) agar stabil hingga akhir permainan. Saat menjarah musuh, 75% bangunan tetap hidup; jika Ibu Kota jatuh, 75% hancur.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup panduan bangunan"
                onClick={() => setBuildGuideOpen(false)}
                className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 px-3 sm:px-4 py-2 border-b border-slate-800 overflow-x-auto no-scrollbar touch-pan-x">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBuildCategory(tab.id)}
                  className={`min-h-[34px] sm:min-h-0 px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    buildCategory === tab.id
                      ? 'bg-sky-600 text-white'
                      : 'bg-[#12233c] text-slate-300 hover:bg-[#1a3357]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-2.5 sm:p-4 overflow-y-auto touch-pan-y overscroll-contain grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredBuildings.map((type) => {
                const def = BUILDING_DEFS[type];
                const cat = CATEGORY_LABELS[def.category];
                const cost = getBuildingCost(type, snapshot.buildingsCount[type]);
                const canAfford = player.gold >= cost;
                const activeEraId = (snapshot.historicalEraId as HistoricalEraId | undefined) ?? 'medieval';
                const eraElig = checkBuildingEligibility({
                  type,
                  currentEra: activeEraId,
                  isCoastal: true,
                  biome: 1,
                  terrain: 2,
                  resource: 2,
                });
                const isLockedByEra = !eraElig.ok && !!eraElig.reason?.startsWith('Terkunci');

                return (
                  <div
                    key={type}
                    data-testid={`guide-building-${type}`}
                    className={`rounded-xl p-3 flex flex-col justify-between gap-2 border ${
                      isLockedByEra
                        ? 'bg-[#070f1d] border-slate-800/80 opacity-80'
                        : 'bg-[#091527] border-slate-700/70'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-[#142742] border border-slate-600/60 flex items-center justify-center shrink-0">
                            {renderBuildingIcon(type, 'w-4 h-4')}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white flex items-center gap-1.5">
                              <span className="truncate">{def.name}</span>
                              <span className="text-[10px] font-mono-num text-slate-400">
                                [{def.hotkey}]
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1 mt-0.5">
                              <span
                                className={`inline-block px-1.5 py-0.2 rounded border text-[9.5px] font-semibold ${cat.colorClass}`}
                              >
                                {cat.label}
                              </span>
                              {isLockedByEra && (
                                <span
                                  data-testid={`guide-locked-${type}`}
                                  className="inline-block px-1.5 py-0.2 rounded border border-amber-500/50 bg-amber-950/60 text-amber-300 text-[9px] font-bold"
                                >
                                  Terkunci
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right font-mono-num shrink-0">
                          <div className={`text-xs font-bold ${canAfford && !isLockedByEra ? 'text-amber-300' : 'text-slate-500'}`}>
                            {formatCompactNumber(cost)} Emas
                          </div>
                          <div className="text-[10px] text-rose-300/90">
                            Rawat -{formatCompactNumber(def.upkeepPerSec)}/d
                          </div>
                        </div>
                      </div>

                      <p className="text-[11.5px] text-slate-200 leading-relaxed mt-1.5">
                        {getBuildingTextForEra(type, activeEraId).purposeSummary}
                      </p>
                      <p className="text-[10.5px] text-amber-300/95 font-medium mt-1">
                        Bonus SDA: {BUILDING_SYNERGY_HINTS[type]}
                      </p>
                      {isLockedByEra && (
                        <p className="text-[10px] text-amber-200/90 font-semibold mt-1">
                          {eraElig.reason}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                      <span className="text-[10px] text-sky-300/90 truncate">
                        Lahan: {def.biomeNote}
                      </span>
                      <button
                        type="button"
                        disabled={isLockedByEra}
                        onClick={() => {
                          if (isLockedByEra) return;
                          onSelectTool({ kind: 'build', building: type });
                          setBuildGuideOpen(false);
                        }}
                        className="px-2.5 py-1 rounded-md bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer disabled:cursor-not-allowed shrink-0"
                      >
                        {isLockedByEra ? 'Terkunci' : 'Pilih Bangun'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* WORLD & NATION LEDGER MODAL */}
      {ledgerOpen && (
        <div
          className="fixed inset-0 z-40 pointer-events-auto bg-[#050c17]/78 flex items-center justify-center p-2 sm:p-5"
          onClick={() => setLedgerOpen(false)}
        >
          <div
            role="dialog"
            data-testid="world-ledger-modal"
            aria-label="Data Lengkap Negara Dunia"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[88dvh] rounded-2xl bg-[#0d192c] border border-slate-500/50 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-700/70">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-xl font-bold text-white tracking-wide flex items-center gap-1.5 leading-tight">
                  <BarChart3 className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400 shrink-0" />
                  <span className="truncate">DATA LENGKAP NEGARA DUNIA</span>
                </h2>
                <p className="text-[10.5px] sm:text-[11px] text-slate-400 leading-snug">
                  {snapshot.ledger.length} negara aktif · Peringkat kekuatanmu:{' '}
                  <span className="text-amber-300 font-bold">
                    {playerLedgerRank ? `#${playerLedgerRank}` : '—'}
                  </span>{' '}
                  · Klik baris negara untuk menyorot posisinya di peta
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup data negara"
                onClick={() => setLedgerOpen(false)}
                className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 sm:px-4 py-2 border-b border-slate-800">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar touch-pan-x">
                {LEDGER_SORT_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`ledger-sort-${tab.id}`}
                    onClick={() => setLedgerSort(tab.id)}
                    className={`min-h-[34px] sm:min-h-0 px-2.5 py-1.5 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      ledgerSort === tab.id
                        ? 'bg-sky-600 text-white'
                        : 'bg-[#12233c] text-slate-300 hover:bg-[#1a3357]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="relative sm:w-56 shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={ledgerSearch}
                  onChange={(e) => setLedgerSearch(e.target.value)}
                  placeholder="Cari negara / ibu kota..."
                  aria-label="Cari negara di ledger"
                  className="w-full h-9 sm:h-8 pl-8 pr-2.5 rounded-lg bg-[#081526] border border-slate-600/60 text-xs text-white focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>

            <div className="overflow-auto flex-1 touch-pan-x touch-pan-y overscroll-contain">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="sticky top-0 bg-[#091527] border-b border-slate-700/80 text-[10px] uppercase text-slate-400 z-10">
                  <tr>
                    <th className="py-2 pl-3 pr-1.5 font-bold">#</th>
                    <th className="py-2 px-2 font-bold">Negara & Ibu Kota</th>
                    <th className="py-2 px-2 font-bold text-right">Kekuatan</th>
                    <th className="py-2 px-2 font-bold text-right">Populasi (%D)</th>
                    <th className="py-2 px-2 font-bold text-right">Pasukan</th>
                    <th className="py-2 px-2 font-bold text-right">Wilayah</th>
                    <th className="py-2 px-2 font-bold text-right">Ekonomi/d</th>
                    <th className="py-2 px-2 font-bold text-right">Era · Tech · Dev</th>
                    <th className="py-2 px-2 font-bold text-right">Stab</th>
                    <th className="py-2 pl-2 pr-3 font-bold">Doktrin & Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {sortedLedger.slice(0, 200).map((row, idx) => (
                    <tr
                      key={row.id}
                      onClick={() => {
                        if (row.centroidX >= 0) {
                          onPanToGrid(row.centroidX, row.centroidY, 2.0);
                        }
                        setLedgerOpen(false);
                      }}
                      className={`cursor-pointer transition-colors ${
                        row.isPlayer
                          ? 'bg-sky-900/35 hover:bg-sky-900/55 text-white'
                          : 'hover:bg-[#132642] text-slate-200'
                      }`}
                    >
                      <td className="py-2 pl-3 pr-1.5 font-mono-num text-slate-400">
                        {idx === 0 ? '👑' : idx + 1}
                      </td>
                      <td className="py-2 px-2">
                        <div className="flex items-center gap-2 min-w-[140px]">
                          <FlagIcon
                            flagId={row.flagId}
                            colorHex={row.hex}
                            className="w-5 h-3 rounded-[2px] border border-white/50 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate max-w-[160px]">
                              {row.name}
                            </div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-1 truncate">
                              {row.capitalIntact ? (
                                <span className="text-amber-300">★ {row.capitalName}</span>
                              ) : (
                                <span className="text-rose-400 font-semibold">
                                  Ibu Kota Runtuh ({row.capitalRebuildRemaining}d)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono-num font-bold text-amber-300">
                        {formatCompactNumber(row.powerScore)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-num">
                        <div>{formatCompactNumber(row.population)}</div>
                        <div className="text-[9.5px] text-sky-300/90">{row.popPctWorld.toFixed(1)}% Dunia</div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono-num text-rose-300 font-semibold">
                        {formatCompactNumber(row.troops)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-num">
                        <span className="text-sky-300 font-semibold">{row.landPct.toFixed(1)}%</span>
                        <span className="text-[9.5px] text-slate-400 ml-1">
                          ({row.provincesCount} prov)
                        </span>
                      </td>
                      <td
                        className={`py-2 px-2 text-right font-mono-num font-semibold ${
                          row.goldPerSec >= 0 ? 'text-emerald-300' : 'text-rose-400'
                        }`}
                      >
                        {row.goldPerSec >= 0 ? '+' : ''}
                        {formatCompactNumber(row.goldPerSec)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-num text-slate-200 whitespace-nowrap">
                        <div className="text-indigo-200 font-semibold">
                          {ERA_DEFS[row.eraStage]?.name ?? 'Agraris'}
                        </div>
                        <div className="text-[9.5px] text-slate-400">
                          T{row.techCount}/12 · Dev.{row.economyDevLevel} · {row.buildingsTotal}B
                        </div>
                      </td>
                      <td
                        className={`py-2 px-2 text-right font-mono-num font-semibold ${
                          row.stability < 45 ? 'text-rose-400' : 'text-emerald-300'
                        }`}
                      >
                        {row.stability}%
                      </td>
                      <td className="py-2 pl-2 pr-3">
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <span className="px-1.5 py-0.5 rounded bg-[#142742] border border-slate-600/60 text-[9.5px] text-sky-200 font-semibold">
                            {DOCTRINE_DEFS[row.doctrine]?.shortName ?? 'Seimbang'}
                          </span>
                          {!row.isPlayer && (
                            <span
                              className={`text-[9.5px] font-semibold ${
                                row.isAtWarWithPlayer
                                  ? 'text-rose-400'
                                  : row.isAlly
                                    ? 'text-emerald-300'
                                    : 'text-slate-400'
                              }`}
                            >
                              {row.relationLabel}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {sortedLedger.length === 0 && (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-slate-400">
                        Tidak ada negara yang cocok dengan pencarian &ldquo;{ledgerSearch}&rdquo;.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              {sortedLedger.length > 200 && (
                <div className="px-4 py-2 text-[10.5px] text-slate-400 bg-[#081526] border-t border-slate-800 text-center">
                  Menampilkan 200 teratas dari {sortedLedger.length} negara. Gunakan kotak pencarian untuk negara tertentu.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TECH RESEARCH TREE MODAL (12 TECHS ACROSS 4 BRANCHES) */}
      {techOpen && (
        <div
          className="fixed inset-0 z-40 pointer-events-auto bg-[#050c17]/78 flex items-center justify-center p-2.5 sm:p-5"
          onClick={() => setTechOpen(false)}
        >
          <div
            role="dialog"
            data-testid="tech-modal"
            aria-label="Riset Teknologi Nasional"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[86dvh] rounded-2xl bg-[#0d192c] border border-indigo-400/50 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-700/70">
              <div>
                <h2 className="font-display text-xl font-bold text-white tracking-wide flex items-center gap-2">
                  <Cpu className="w-5 h-5 text-indigo-400" />
                  RISET TEKNOLOGI NASIONAL · ERA {snapshot.eraName.toUpperCase()}
                </h2>
                <p className="text-[11px] text-slate-300">
                  Poin Riset:{' '}
                  <span className="font-mono-num font-bold text-cyan-300">
                    {Math.floor(snapshot.researchPoints)} RP
                  </span>{' '}
                  (+{snapshot.researchPerSec.toFixed(1)}/d dari Universitas & Akademi) · Terbuka:{' '}
                  <span className="text-amber-300 font-bold">
                    {snapshot.unlockedTechs.length}/{TECH_DEFS.length}
                  </span>
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup riset teknologi"
                onClick={() => setTechOpen(false)}
                className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 sm:p-4 overflow-y-auto touch-pan-y overscroll-contain grid grid-cols-1 md:grid-cols-2 gap-3">
              {(
                [
                  { id: 'ekonomi', accent: 'text-emerald-300 border-emerald-500/40' },
                  { id: 'militer', accent: 'text-rose-300 border-rose-500/40' },
                  { id: 'pertahanan', accent: 'text-sky-300 border-sky-500/40' },
                  { id: 'geopolitik', accent: 'text-amber-300 border-amber-500/40' },
                ] as const
              ).map((branch) => {
                const branchTitle = getTechBranchLabelForEra(
                  branch.id,
                  snapshot.historicalEraId ?? 'medieval'
                );
                const techs = TECH_DEFS.filter((t) => t.branch === branch.id).sort((a, b) => a.tier - b.tier);
                return (
                  <div
                    key={branch.id}
                    className={`rounded-xl bg-[#091527] border ${branch.accent.split(' ')[1]} p-3 space-y-2`}
                  >
                    <h3 className={`text-xs font-bold uppercase tracking-wider ${branch.accent.split(' ')[0]}`}>
                      {branchTitle}
                    </h3>
                    <div className="space-y-2">
                      {techs.map((tech) => {
                        const unlocked = snapshot.unlockedTechs.includes(tech.id);
                        const prereqMet = !tech.prereq || snapshot.unlockedTechs.includes(tech.prereq);
                        const canAfford = snapshot.researchPoints >= tech.costRp;
                        return (
                          <div
                            key={tech.id}
                            className={`rounded-lg border p-2.5 flex items-start justify-between gap-2.5 ${
                              unlocked
                                ? 'bg-emerald-950/35 border-emerald-500/55'
                                : prereqMet
                                  ? 'bg-[#102138] border-slate-600/60'
                                  : 'bg-[#07111e] border-slate-800/80 opacity-75'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                                <span className="px-1.5 py-0.2 rounded bg-slate-800 text-[9.5px] font-mono-num text-slate-300">
                                  T{tech.tier}
                                </span>
                                <span className="truncate">{tech.name}</span>
                              </div>
                              <div className="text-[10.5px] font-semibold text-amber-300 mt-0.5">
                                {tech.effectLabel}
                              </div>
                              <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{tech.desc}</p>
                            </div>
                            <div className="shrink-0 flex flex-col items-end gap-1">
                              {unlocked ? (
                                <span className="px-2 py-1 rounded bg-emerald-600/90 text-white text-[10px] font-bold">
                                  Terbuka
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  data-testid={`unlock-tech-${tech.id}`}
                                  disabled={!prereqMet || !canAfford}
                                  onClick={() => onUnlockTech(tech.id)}
                                  className="min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-[10.5px] font-mono-num font-bold cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                                >
                                  {prereqMet ? `Riset (${tech.costRp} RP)` : 'Kunci T' + (tech.tier - 1)}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* NATIONAL DECREES MODAL (3 TIMED DECREES) */}
      {decreeOpen && (
        <div
          className="fixed inset-0 z-40 pointer-events-auto bg-[#050c17]/78 flex items-center justify-center p-2.5 sm:p-5"
          onClick={() => setDecreeOpen(false)}
        >
          <div
            role="dialog"
            data-testid="decree-modal"
            aria-label="Dekrit Nasional"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88dvh] rounded-2xl bg-[#0d192c] border border-amber-400/50 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-700/70">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-xl font-bold text-white tracking-wide flex items-center gap-1.5 leading-tight">
                  <ScrollText className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 shrink-0" />
                  <span className="truncate">DEKRIT NASIONAL SEMENTARA</span>
                </h2>
                <p className="text-[10.5px] sm:text-[11px] text-slate-300 leading-snug">
                  Kas Negara:{' '}
                  <span className="font-mono-num font-bold text-amber-300">
                    {formatCompactNumber(player.gold)} Emas
                  </span>{' '}
                  · Aktifkan mandat strategis berdurasi untuk membalikkan arah perang atau ekonomi.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup dekrit nasional"
                onClick={() => setDecreeOpen(false)}
                className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 sm:p-3.5 flex-1 overflow-y-auto touch-pan-y overscroll-contain grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ALL_DECREE_IDS.map((dId) => {
                const def = DECREE_DEFS[dId];
                const ext = EXTENDED_DECREE_DEFS[dId];
                const rem = snapshot.activeDecrees[dId] ?? 0;
                const active = rem > 0;
                const canAfford = player.gold >= def.cost;
                return (
                  <div
                    key={dId}
                    className={`rounded-lg border p-2.5 flex flex-col justify-between gap-2 ${
                      active
                        ? 'bg-amber-950/35 border-amber-400/70'
                        : 'bg-[#091527] border-slate-700/75'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-white truncate">{def.name}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9px] font-mono-num text-slate-300 shrink-0">
                          {active ? `Aktif ${Math.ceil(rem)}d` : `${def.durationSec}d`}
                        </span>
                      </div>
                      <p className="text-[10px] text-emerald-300 mt-1 leading-snug">{ext.pros}</p>
                      <p className="text-[10px] text-rose-300/90 mt-0.5 leading-snug">{ext.cons}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
                      {!active && !canAfford ? (
                        <span className="text-[9.5px] text-rose-400 font-semibold">Kas tidak cukup</span>
                      ) : (
                        <span className="text-[9.5px] text-slate-400 font-mono-num">
                          Biaya {formatCompactNumber(def.cost)}
                        </span>
                      )}
                      <button
                        type="button"
                        data-testid={`decree-btn-${dId}`}
                        disabled={active || !canAfford}
                        onClick={() => onActivateDecree(dId)}
                        className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-[10.5px] font-mono-num cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        {active ? `${Math.ceil(rem)}d` : 'Terapkan'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* PEMERINTAHAN, HUKUM, PENASIHAT, JENDERAL & ANGGARAN MODAL */}
      {courtOpen && (
        <CourtModal
          snapshot={snapshot}
          onClose={() => setCourtOpen(false)}
          onSetGovernment={onSetGovernment}
          onEnactLaw={onEnactLaw}
          onHireAdvisor={onHireAdvisor}
          onRecruitGeneral={onRecruitGeneral}
          onPromoteGeneral={onPromoteGeneral}
          onUnlockLegacy={onUnlockLegacy}
          onSelectTaxPolicy={onSelectTaxPolicy}
          onInvestEconomy={onInvestEconomy}
          onCounterIntel={onCounterIntel}
          onClaimMission={onClaimMission}
          onToggleSubsidy={onToggleSubsidy}
          onTakeLoan={onTakeLoan}
          onRepayLoan={onRepayLoan}
          onSetHistoricalGovernment={onSetHistoricalGovernment}
        />
      )}

      {/* PUPPET NATION CREATOR & MANAGEMENT MODAL */}
      {puppetOpen && onCreatePuppet && (
        <PuppetCreatorModal
          provinces={ownedProvincesForPuppet}
          playerName={player.name}
          playerTotalTiles={player.tilesCount}
          playerGold={player.gold}
          managedPuppets={snapshot.managedPuppets}
          initialSelectedIds={puppetSelectedIds}
          onStartMapPick={(currentIds) => {
            onChangePuppetSelectedIds?.(currentIds);
            setPuppetOpen(false);
            onSelectTool({ kind: 'pick_puppet' });
          }}
          onClose={() => setPuppetOpen(false)}
          onCreatePuppet={(ids, name, flag, colorIdx) => {
            onCreatePuppet(ids, name, flag, colorIdx);
            onChangePuppetSelectedIds?.([]);
            onSelectTool({ kind: 'none' });
          }}
          onUpdatePuppetPolicy={onUpdatePuppetPolicy}
          onOrderPuppetBuild={onOrderPuppetBuild}
        />
      )}

      {/* IQ & EQ GEOPOLITICAL INTEL & CRISIS COACH MODAL */}
      {intelOpen && (
        <IntelCoachModal
          snapshot={snapshot}
          onClose={() => setIntelOpen(false)}
          onFundRebellion={onFundRebellion}
          onSabotageBuilding={onSabotageBuilding}
          onStealResearch={onStealResearch}
          onUnderminePuppet={onUnderminePuppet}
          onSetStrategistDoctrine={onSetStrategistDoctrine}
          onSetUnitComposition={onSetUnitComposition}
          onSetCorpsDivisions={onSetCorpsDivisions}
        />
      )}

      {/* SKOR PERANG & MEJA PERJANJIAN DAMAI MODAL */}
      {warModalOpen && (
        <div
          className="fixed inset-0 z-40 pointer-events-auto bg-[#050c17]/78 flex items-center justify-center p-2.5 sm:p-5"
          onClick={() => setWarModalOpen(false)}
        >
          <div
            role="dialog"
            data-testid="war-peace-modal"
            aria-label="Skor Perang & Perjanjian Damai"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[84dvh] rounded-2xl bg-[#0d192c] border border-rose-400/50 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-700/70">
              <div>
                <h2 className="font-display text-xl font-bold text-white tracking-wide flex items-center gap-2">
                  <Scale className="w-5 h-5 text-rose-400" />
                  SKOR PERANG &amp; PERJANJIAN DAMAI
                </h2>
                <p className="text-[11px] text-slate-300">
                  Ajukan tuntutan wilayah provinsi, pampasan perang, atau vasalisasi sesuai Skor Perang (%).
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup meja damai"
                onClick={() => setWarModalOpen(false)}
                className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 sm:p-4 overflow-y-auto touch-pan-y overscroll-contain space-y-3">
              {snapshot.activeWars.length === 0 ? (
                <div className="rounded-xl bg-[#091527] border border-slate-700/75 p-6 text-center text-sm text-slate-300">
                  Tidak ada perang aktif saat ini. Serang negara lawan di peta untuk memulai kampanye militer!
                </div>
              ) : (
                snapshot.activeWars.map((war) => {
                  const peaceEval = computeMultiPeaceCost({
                    warscore: war.warscore,
                    demandProvinces: peaceDemandProvs,
                    warReparations: peaceReparations,
                    vassalize: peaceVassalize,
                    humiliate: peaceHumiliate,
                    dmz: peaceDmz,
                    returnAllyTerritory: peaceReturnAlly,
                  });
                  const demandCost = peaceEval.totalCost;
                  const canEnforce = peaceEval.canEnforce;
                  return (
                    <div
                      key={war.enemyId}
                      className="rounded-xl bg-[#091527] border border-slate-700/75 p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full border border-white/60"
                            style={{ backgroundColor: war.enemyColor }}
                          />
                          <span className="font-bold text-white text-sm">{war.enemyName}</span>
                        </div>
                        <span
                          className={`font-mono-num text-xs font-bold ${
                            war.warscore >= 0 ? 'text-emerald-300' : 'text-rose-400'
                          }`}
                        >
                          Skor Perang: {war.warscore > 0 ? `+${war.warscore}%` : `${war.warscore}%`}
                        </span>
                      </div>

                      <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden flex">
                        <div
                          className="h-full bg-emerald-500 transition-all"
                          style={{ width: `${Math.max(6, Math.min(94, ((war.warscore + 100) / 200) * 100))}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[10.5px] font-mono-num text-slate-300">
                        <span>Wilayah Lawan: {war.enemyTiles}p</span>
                        <span>Korban Kita: {formatCompactNumber(war.playerCasualties)}</span>
                        <span>Korban Musuh: {formatCompactNumber(war.enemyCasualties)}</span>
                      </div>

                      <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="flex items-center gap-1 text-slate-200">
                            <span>Tuntut Wilayah:</span>
                            <select
                              value={peaceDemandProvs}
                              onChange={(e) => setPeaceDemandProvs(Number(e.target.value))}
                              className="h-7 px-1.5 rounded bg-[#081526] border border-slate-600 text-xs text-white"
                            >
                              {[0, 1, 2, 3, 4].map((v) => (
                                <option key={v} value={v}>
                                  {v} Prov
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="flex items-center gap-1 cursor-pointer text-slate-200">
                            <input
                              type="checkbox"
                              checked={peaceReparations}
                              onChange={(e) => setPeaceReparations(e.target.checked)}
                            />
                            Pampasan 15%
                          </label>
                          <label className="flex items-center gap-1 cursor-pointer text-slate-200">
                            <input
                              type="checkbox"
                              checked={peaceHumiliate}
                              onChange={(e) => setPeaceHumiliate(e.target.checked)}
                            />
                            Hina (-Stab)
                          </label>
                          <label className="flex items-center gap-1 cursor-pointer text-slate-200">
                            <input
                              type="checkbox"
                              checked={peaceVassalize}
                              onChange={(e) => setPeaceVassalize(e.target.checked)}
                            />
                            Jadikan Boneka
                          </label>
                          <label className="flex items-center gap-1 cursor-pointer text-slate-200">
                            <input
                              type="checkbox"
                              checked={peaceDmz}
                              onChange={(e) => setPeaceDmz(e.target.checked)}
                            />
                            DMZ (+12%)
                          </label>
                          <label className="flex items-center gap-1 cursor-pointer text-slate-200">
                            <input
                              type="checkbox"
                              checked={peaceReturnAlly}
                              onChange={(e) => setPeaceReturnAlly(e.target.checked)}
                            />
                            Wil. Sekutu (+10%)
                          </label>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onNegotiatePeace(war.enemyId, { demandProvinces: 0, warReparations: false })}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs cursor-pointer"
                          >
                            Damai Putih
                          </button>
                          <button
                            type="button"
                            data-testid={`sign-peace-${war.enemyId}`}
                            disabled={!canEnforce}
                            onClick={() =>
                              onNegotiatePeace(war.enemyId, {
                                demandProvinces: peaceDemandProvs,
                                warReparations: peaceReparations,
                                humiliate: peaceHumiliate,
                                vassalize: peaceVassalize,
                                dmz: peaceDmz,
                                returnAllyTerritory: peaceReturnAlly,
                              })
                            }
                            title={!canEnforce ? 'Skor perang tidak cukup untuk syarat ini' : `AE +${peaceEval.aeGain}`}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-xs cursor-pointer disabled:cursor-not-allowed"
                          >
                            Ajukan Syarat ({demandCost}% Skor)
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM-CORNER RECENTER & ZOOM BUTTONS */}
      <div
        className={`sm:hidden fixed right-1.5 pointer-events-auto flex flex-col gap-1 transition-all ${
          mobileSlidersOpen || mobileBuildOpen || mobileMenuOpen || mobileBoardOpen
            ? 'hidden'
            : activeTool.kind === 'pick_puppet'
              ? 'bottom-[146px]'
              : 'bottom-[48px]'
        }`}
      >
        <button
          type="button"
          onClick={onResetCamera}
          aria-label="Pusatkan Kamera"
          className="w-8 h-8 rounded bg-[#0d192c]/82 border border-slate-500/45 text-cyan-300 flex items-center justify-center shadow cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onZoomStep(1.32)}
          aria-label="Perbesar Peta"
          className="w-8 h-8 rounded bg-[#0d192c]/82 border border-slate-500/45 text-slate-100 flex items-center justify-center shadow cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onZoomStep(0.76)}
          aria-label="Perkecil Peta"
          className="w-8 h-8 rounded bg-[#0d192c]/82 border border-slate-500/45 text-slate-100 flex items-center justify-center shadow cursor-pointer"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* MOBILE COLLAPSIBLE CONSTRUCTION SHEET */}
      {mobileBuildOpen && (
        <section
          aria-label="Menu Konstruksi Mobile"
          className="sm:hidden fixed inset-x-1 bottom-[42px] z-30 pointer-events-auto rounded-lg bg-[#0a121f]/96 border border-slate-500/45 shadow-xl max-h-[46dvh] flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-700/70">
            <span className="text-[10.5px] font-bold text-white flex items-center gap-1">
              <Hammer className="w-3 h-3 text-sky-400" />
              Konstruksi &amp; Senjata
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleBuildingView}
                className="min-h-[30px] px-2 py-0.5 rounded bg-[#142742] border border-slate-600/60 text-[9.5px] font-semibold text-sky-300 cursor-pointer"
              >
                Peta: {buildingViewLabel}
              </button>
              <button
                type="button"
                aria-label="Tutup menu bangun"
                onClick={() => setMobileBuildOpen(false)}
                className="w-8 h-8 rounded bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 px-2 py-1.5 border-b border-slate-800 overflow-x-auto no-scrollbar touch-pan-x">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBuildCategory(tab.id)}
                className={`min-h-[30px] px-2.5 py-1 rounded text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                  buildCategory === tab.id
                    ? 'bg-sky-600 text-white'
                    : 'bg-[#12233c] text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-2 overflow-y-auto touch-pan-y overscroll-contain space-y-1.5">
            {snapshot.siloCount > 0 && (
              <div className="grid grid-cols-3 gap-1 pb-1 border-b border-slate-800">
                {NUKE_ORDER.map((nType) => {
                  const def = NUKE_DEFS[nType];
                  const canAfford = player.gold >= def.cost;
                  const isSelected = activeTool.kind === 'nuke' && activeTool.nuke === nType;
                  return (
                    <button
                      key={nType}
                      type="button"
                      onClick={() => {
                        onSelectTool(isSelected ? { kind: 'none' } : { kind: 'nuke', nuke: nType });
                        setMobileBuildOpen(false);
                      }}
                      className={`flex flex-col items-center justify-center px-1 py-0.5 rounded border text-[8.5px] font-bold cursor-pointer ${
                        isSelected
                          ? 'bg-rose-700 border-rose-300 text-white'
                          : canAfford
                            ? 'bg-rose-950/80 border-rose-700/60 text-rose-100'
                            : 'bg-[#081322] border-slate-800 text-slate-500'
                      }`}
                    >
                      <span className="flex items-center gap-0.5">
                        <Radiation className="w-2.5 h-2.5 text-rose-400" />
                        {def.shortName}
                      </span>
                      <span className="font-mono-num text-amber-300">{formatCompactNumber(def.cost)}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {filteredBuildings.map((type) => {
              const def = BUILDING_DEFS[type];
              const cost = getBuildingCost(type, snapshot.buildingsCount[type]);
              const canAfford = player.gold >= cost;
              const activeEraId = (snapshot.historicalEraId as HistoricalEraId | undefined) ?? 'medieval';
              const eraElig = checkBuildingEligibility({
                type,
                currentEra: activeEraId,
                isCoastal: pinnedProvince ? pinnedProvince.isCoastal : true,
                biome: pinnedProvince ? pinnedProvince.biome : 1,
                terrain: pinnedProvince ? pinnedProvince.terrainType : 2,
                resource: pinnedProvince ? pinnedProvince.resource : 2,
              });
              const isLockedByEra = !eraElig.ok && !!eraElig.reason?.startsWith('Terkunci');
              const isSelected = activeTool.kind === 'build' && activeTool.building === type;

              return (
                <button
                  key={type}
                  type="button"
                  disabled={isLockedByEra}
                  onClick={() => {
                    onSelectTool(isSelected ? { kind: 'none' } : { kind: 'build', building: type });
                    setMobileBuildOpen(false);
                  }}
                  className={`w-full text-left px-1.5 py-1 rounded border flex items-start gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors ${
                    isSelected
                      ? 'bg-sky-700/85 border-sky-300 text-white'
                      : isLockedByEra
                        ? 'bg-[#070f1b]/90 border-rose-900/45 text-slate-500 opacity-55'
                        : canAfford
                          ? 'bg-[#12233c] border-slate-600/60 text-slate-100'
                          : 'bg-[#081322] border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="w-6 h-6 rounded bg-[#091527] border border-slate-600/60 flex items-center justify-center shrink-0 mt-0.5">
                    {renderBuildingIcon(type, 'w-3 h-3')}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[9.5px] font-bold text-white truncate">{def.name}</span>
                      <span
                        className={`font-mono-num text-[8.5px] font-bold shrink-0 ${
                          isLockedByEra ? 'text-rose-400' : canAfford ? 'text-amber-300' : 'text-slate-500'
                        }`}
                      >
                        {isLockedByEra ? 'Kunci' : `${formatCompactNumber(cost)} · -${formatCompactNumber(def.upkeepPerSec)}/d`}
                      </span>
                    </div>
                    <p className="text-[9px] text-slate-300 leading-tight mt-0.5">
                      {isLockedByEra ? eraElig.reason : getBuildingTextForEra(type, activeEraId).purposeSummary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* BOTTOM STACK (mobile banners & puppet map-picker dock cleanly above bottom bar) */}
      <div className="flex flex-col gap-1.5">
        {/* Interactive Click/Tap-on-Map Puppet Selection Dock (Desktop + Mobile) */}
        {activeTool.kind === 'pick_puppet' && snapshot.phase === 'playing' && (() => {
          const selSet = new Set(puppetSelectedIds);
          const selTiles = ownedProvincesForPuppet.reduce(
            (acc, p) => (selSet.has(p.id) ? acc + p.tileCount : acc),
            0
          );
          const remTiles = Math.max(0, player.tilesCount - selTiles);
          const ok = puppetSelectedIds.length > 0 && selTiles >= 4 && remTiles >= 6;
          return (
            <div
              data-testid="puppet-pick-dock"
              className="pointer-events-auto mx-auto w-[min(96vw,520px)] rounded-lg bg-[#140f2d]/94 border border-violet-400/70 shadow-2xl px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[10.5px] sm:text-xs text-white"
            >
              <div className="min-w-0">
                <div className="font-bold text-violet-200 flex items-center gap-1">
                  <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>Pilih Provinsi Boneka</span>
                </div>
                <div className="text-[9.5px] sm:text-[10.5px] font-mono-num text-slate-200">
                  {puppetSelectedIds.length} prov ({selTiles} petak, min 4) · Sisa: <strong className={remTiles >= 6 ? 'text-emerald-300' : 'text-rose-400'}>{remTiles} petak</strong>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {puppetSelectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onChangePuppetSelectedIds?.([])}
                    className="min-h-[36px] px-2.5 rounded-md bg-slate-800 hover:bg-slate-700 text-rose-200 font-semibold text-[11px] cursor-pointer"
                  >
                    Kosongkan
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onSelectTool({ kind: 'none' });
                  }}
                  className="min-h-[36px] px-2.5 rounded-md bg-slate-700 hover:bg-slate-600 text-slate-100 font-semibold text-[11px] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  data-testid="puppet-pick-done"
                  disabled={!ok}
                  onClick={() => {
                    onSelectTool({ kind: 'none' });
                    setPuppetOpen(true);
                  }}
                  className="min-h-[36px] px-3 rounded-md bg-violet-600 hover:bg-violet-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-[11px] cursor-pointer disabled:cursor-not-allowed"
                >
                  Lanjut ({puppetSelectedIds.length})
                </button>
              </div>
            </div>
          );
        })()}

        <div className="md:hidden flex flex-col items-center gap-1 pr-8">
          {snapshot.phase === 'spawning' && (
            <div className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-amber-500/95 text-slate-950 shadow">
              <span className="text-[10px] font-bold">
                Titik awal ({Math.max(1, Math.ceil(snapshot.spawnTimer))}s)
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAutoSpawn();
                }}
                className="px-1.5 py-0.5 rounded bg-slate-950 text-white text-[9.5px] font-semibold cursor-pointer"
              >
                Auto
              </button>
            </div>
          )}
          {activeTool.kind !== 'none' && activeTool.kind !== 'pick_puppet' && snapshot.phase === 'playing' && (
            <div className="pointer-events-auto flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#0a121f]/92 border border-amber-400/60 text-[9.5px] text-white shadow">
              <span className="font-semibold truncate max-w-[180px]">
                {activeTool.kind === 'build'
                  ? BUILDING_DEFS[activeTool.building].shortName
                  : NUKE_DEFS[activeTool.nuke].shortName}
              </span>
              <button
                type="button"
                onClick={() => onSelectTool({ kind: 'none' })}
                className="px-1.5 py-0.5 rounded bg-slate-700 text-[9px] font-bold cursor-pointer"
              >
                Batal
              </button>
            </div>
          )}
        </div>

        {/* Compact Map Overlay Legend (SDA, DIP, EKO, MSM) */}
        {snapshot.phase === 'playing' &&
          snapshot.mapOverlayMode !== 'political' &&
          MAP_OVERLAY_LEGENDS[snapshot.mapOverlayMode] && (
            <div
              data-testid="map-overlay-legend"
              className="pointer-events-none fixed top-[32px] right-1 sm:top-[58px] sm:right-2 z-20 max-w-[min(90vw,240px)] rounded bg-[#0a121f]/90 border border-slate-600/55 px-1.5 py-0.5 shadow-md flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[7.5px] sm:text-[8px] text-slate-200"
            >
              <span className="font-bold text-amber-300 uppercase tracking-wide shrink-0 w-full sm:w-auto">
                {MAP_OVERLAY_LEGENDS[snapshot.mapOverlayMode].title}:
              </span>
              {MAP_OVERLAY_LEGENDS[snapshot.mapOverlayMode].items.map((item) => (
                <span key={item.label} className="flex items-center gap-0.5 whitespace-nowrap">
                  <span
                    className="inline-block w-2 h-2 rounded-[1px] border border-white/25 shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
          )}

        {/* BOTTOM ROW */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-1.5 sm:gap-2">
        {/* Bottom-Left: Slim Mobile Thumb Dock + Collapsible Desktop Strategy Dock */}
        <section
          aria-label="Kontrol Rasio & Unit Serangan"
          className={`pointer-events-auto rounded bg-[#0d192c]/86 border border-slate-500/35 shadow-md p-0.5 sm:p-1 w-full ${
            desktopStrategyOpen ? 'sm:w-[172px]' : 'sm:w-auto'
          }`}
        >
          {!desktopStrategyOpen && (
            <button
              type="button"
              onClick={() => setDesktopStrategyOpen(true)}
              className="hidden sm:flex items-center gap-1 px-1.5 py-0.5 text-[8.5px] font-bold text-slate-200 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <Sword className="w-2.5 h-2.5 text-rose-400" />
              <span>{attackPct}%</span>
              <span className="text-slate-500">·</span>
              <span className="text-emerald-300">Dev.{snapshot.economyDevLevel}</span>
              <ChevronUp className="w-2.5 h-2.5 text-slate-400" />
            </button>
          )}
          <div className="hidden sm:flex items-center justify-between gap-1 mb-0.5">
            {desktopStrategyOpen && (
              <>
                <span className="text-[8px] font-bold uppercase tracking-wider text-slate-400">
                  Komando &amp; Pajak
                </span>
                <button
                  type="button"
                  aria-label="Perkecil panel komando"
                  onClick={() => setDesktopStrategyOpen(false)}
                  className="p-0.5 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  <ChevronDown className="w-2.5 h-2.5" />
                </button>
              </>
            )}
          </div>
          {/* Mobile Bottom Strip (4 finger-friendly controls, map stays spacious!) */}
          <div className="sm:hidden flex items-center justify-between gap-1">
            <button
              type="button"
              data-testid="mobile-ratio-btn"
              onClick={() => {
                setMobileSlidersOpen((v) => !v);
                setMobileBuildOpen(false);
                setMobileBoardOpen(false);
                setMobileMenuOpen(false);
              }}
              className={`min-h-[34px] flex-1 px-2 rounded border text-[10px] font-mono-num font-bold flex items-center justify-center gap-1 cursor-pointer ${
                mobileSlidersOpen
                  ? 'bg-rose-600 border-rose-300 text-white'
                  : 'bg-[#142742]/92 border-slate-600/50 text-rose-200'
              }`}
            >
              <Sword className="w-3 h-3 shrink-0" />
              <span>{attackPct}%</span>
              {mobileSlidersOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={onToggleAutoCommand}
              aria-label="Mode Komando Otomatis"
              className={`min-h-[34px] px-2.5 rounded border text-[10px] font-bold flex items-center justify-center cursor-pointer shrink-0 ${
                snapshot.autoCommand
                  ? 'bg-emerald-600 border-emerald-300 text-white'
                  : 'bg-[#142742]/92 border-slate-600/50 text-slate-300'
              }`}
            >
              Auto
            </button>
            <button
              type="button"
              data-testid="mobile-build-btn"
              onClick={() => {
                setMobileBuildOpen((v) => !v);
                setMobileSlidersOpen(false);
                setMobileBoardOpen(false);
                setMobileMenuOpen(false);
              }}
              className={`min-h-[34px] px-2.5 rounded border text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer shrink-0 ${
                mobileBuildOpen || activeTool.kind !== 'none'
                  ? 'bg-sky-600 border-sky-300 text-white'
                  : 'bg-[#142742]/92 border-slate-600/50 text-sky-300'
              }`}
            >
              <Hammer className="w-3 h-3" />
              {activeTool.kind === 'build' ? BUILDING_DEFS[activeTool.building].shortName : 'Bangun'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileSlidersOpen((v) => !v);
                setMobileBuildOpen(false);
                setMobileBoardOpen(false);
                setMobileMenuOpen(false);
              }}
              aria-label="Atur Unit & Rasio Pasukan"
              className={`min-h-[34px] px-2 rounded border text-[10px] font-semibold flex items-center justify-center gap-0.5 cursor-pointer shrink-0 ${
                mobileSlidersOpen
                  ? 'bg-amber-600 border-amber-300 text-white'
                  : 'bg-[#142742]/92 border-slate-600/50 text-slate-200'
              }`}
            >
              {getUnitModeLabelForEra(snapshot.unitMode, snapshot.historicalEraId ?? 'medieval').shortName}
            </button>
          </div>

          <div className={`${mobileSlidersOpen ? 'grid mt-1 max-h-[44dvh] overflow-y-auto touch-pan-y overscroll-contain' : 'hidden'} ${desktopStrategyOpen ? 'sm:grid' : 'sm:hidden'} grid-cols-1 gap-0.5`}>
            <div>
              <div className="flex items-center justify-between text-[8.5px] mb-0">
                <label htmlFor="attack-ratio-slider" className="font-semibold text-slate-200">
                  Serangan
                </label>
                <span className="font-mono-num font-bold text-rose-300">
                  {attackPct}% ({formatCompactNumber(troopsToSend)})
                </span>
              </div>
              <input
                id="attack-ratio-slider"
                type="range"
                min={1}
                max={100}
                value={attackPct}
                onChange={(e) => onChangeAttackRatio(Number(e.target.value) / 100)}
                className="fw-slider w-full bg-gradient-to-r from-sky-700 via-amber-500 to-rose-600"
              />
              <div className="grid grid-cols-5 gap-0.5 mt-0.5">
                {[10, 25, 50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => onChangeAttackRatio(pct / 100)}
                    className={`py-0.5 rounded text-[7.5px] font-mono-num font-bold cursor-pointer transition-colors ${
                      attackPct === pct
                        ? 'bg-rose-600 text-white'
                        : 'bg-[#142742] text-slate-300 hover:bg-[#1d395e]'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[8.5px] mb-0">
                <label htmlFor="troop-ratio-slider" className="font-semibold text-slate-200">
                  Pasukan / Kerja
                </label>
                <span className="font-mono-num font-bold text-sky-300">
                  {troopPct}/{100 - troopPct}
                </span>
              </div>
              <input
                id="troop-ratio-slider"
                type="range"
                min={5}
                max={95}
                value={troopPct}
                onChange={(e) => onChangeTroopRatio(Number(e.target.value) / 100)}
                className="fw-slider w-full bg-gradient-to-r from-amber-500 to-sky-500"
              />
            </div>

            {/* Attack Unit Mode Selector */}
            <div className="pt-0.5 border-t border-slate-700/60">
              <div className="grid grid-cols-4 gap-0.5">
                {UNIT_MODES.map((m) => {
                  const eraId = snapshot.historicalEraId ?? 'medieval';
                  const eraDef = getUnitModeLabelForEra(m, eraId);
                  const active = snapshot.unitMode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={eraDef.locked}
                      title={eraDef.locked ? `Terkunci — butuh ${eraDef.reqEraLabel}` : `${eraDef.name}: ${eraDef.desc}`}
                      onClick={() => onSelectUnitMode(m)}
                      className={`py-0.5 px-0.5 rounded text-[7px] font-bold flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap truncate ${
                        active
                          ? 'bg-sky-600 text-white'
                          : 'bg-[#142742] text-slate-300 hover:bg-[#1d395e]'
                      }`}
                    >
                      {eraDef.locked ? `🔒${eraDef.shortName}` : eraDef.shortName}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Military Doctrine Selector */}
            <div className="pt-0.5 border-t border-slate-700/60">
              <div className="flex items-center justify-between text-[7.5px] text-slate-400 mb-0.5">
                <span>Doktrin</span>
                <span className="text-amber-300 font-semibold truncate max-w-[95px]">
                  {DOCTRINE_DEFS[snapshot.playerDoctrine]?.shortName}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-0.5">
                {DOCTRINES_ORDER.map((doc) => {
                  const def = DOCTRINE_DEFS[doc];
                  const active = snapshot.playerDoctrine === doc;
                  return (
                    <button
                      key={doc}
                      type="button"
                      data-testid={`doctrine-${doc}`}
                      title={`${def.name}: ${getDoctrineDescForEra(doc, snapshot.historicalEraId ?? 'medieval')}`}
                      onClick={() => onSelectDoctrine(doc)}
                      className={`py-0.5 px-0.5 rounded text-[7px] font-bold flex items-center justify-center cursor-pointer transition-colors whitespace-nowrap truncate ${
                        active
                          ? 'bg-amber-600 text-slate-950'
                          : 'bg-[#142742] text-slate-300 hover:bg-[#1d395e]'
                      }`}
                    >
                      {def.shortName}
                    </button>
                  );
                })}
              </div>
              {(() => {
                const advice = getDoctrineStrategistQuote(snapshot.playerDoctrine);
                return (
                  <div className="mt-0.5 rounded bg-[#081322] border border-amber-500/20 px-1 py-0.5 text-[7.5px] leading-tight">
                    <div className="font-bold text-amber-300">{advice.name}:</div>
                    <div className="italic text-slate-200">&ldquo;{advice.quote}&rdquo;</div>
                  </div>
                );
              })()}
            </div>

            {/* Tax Policy & Economy Investment */}
            <div className="pt-0.5 border-t border-slate-700/60 space-y-0.5">
              <div className="flex items-center justify-between text-[7.5px] text-slate-400">
                <span>Pajak</span>
                <span className="text-emerald-300 font-semibold truncate max-w-[110px]">
                  {TAX_POLICY_DEFS[snapshot.taxPolicy]?.name} ({Math.round((TAX_POLICY_DEFS[snapshot.taxPolicy]?.taxMult ?? 1) * 100)}%)
                </span>
              </div>
              <div className="grid grid-cols-3 gap-0.5">
                {TAX_POLICIES_ORDER.map((pol) => {
                  const def = TAX_POLICY_DEFS[pol];
                  const active = snapshot.taxPolicy === pol;
                  return (
                    <button
                      key={pol}
                      type="button"
                      data-testid={`tax-${pol}`}
                      title={`${def.name}: ${def.desc}`}
                      onClick={() => onSelectTaxPolicy(pol)}
                      className={`py-0.5 px-0.5 rounded text-[7.5px] font-bold flex items-center justify-center cursor-pointer transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#142742] text-slate-300 hover:bg-[#1d395e]'
                      }`}
                    >
                      {def.name}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                data-testid="invest-economy-btn"
                disabled={player.gold < snapshot.investCost}
                onClick={onInvestEconomy}
                title="Investasi Ekonomi Permanen: +6% hasil pajak, +4.5K kapasitas populasi, +3% stabilitas"
                className="w-full py-0.5 px-1.5 rounded border border-amber-500/45 bg-amber-950/55 hover:bg-amber-900/70 disabled:opacity-45 disabled:cursor-not-allowed text-[8px] font-bold text-amber-200 flex items-center justify-between cursor-pointer transition-colors"
              >
                <span>Dev Lv.{snapshot.economyDevLevel}</span>
                <span className="font-mono-num text-amber-300">
                  {formatCompactNumber(snapshot.investCost)}
                </span>
              </button>
            </div>

            {/* Auto-Command Mode Toggle */}
            <div className="pt-0.5 border-t border-slate-700/60">
              <button
                type="button"
                data-testid="toggle-auto-command"
                onClick={onToggleAutoCommand}
                title="Jika aktif, Panglima AI otomatis membangun infrastruktur, memperluas perbatasan, dan menjaga pertahanan"
                className={`w-full py-0.5 px-1.5 rounded border text-[8px] font-bold flex items-center justify-between cursor-pointer transition-colors ${
                  snapshot.autoCommand
                    ? 'bg-emerald-700/90 border-emerald-400 text-white'
                    : 'bg-[#142742] border-slate-600/60 text-slate-300 hover:bg-[#1d395e]'
                }`}
              >
                <span>Auto</span>
                <span className="font-mono-num">
                  {snapshot.autoCommand ? 'AKTIF' : 'MANUAL'}
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* Bottom-Right (Desktop): Compact Collapsible Construction Dock + Compact Minimap */}
        <div className="hidden sm:flex items-end gap-1 min-w-0">
          {!desktopDockOpen ? (
            <button
              type="button"
              onClick={() => setDesktopDockOpen(true)}
              className="pointer-events-auto h-[22px] px-2 rounded bg-[#0d192c]/88 border border-slate-500/40 text-sky-300 hover:bg-[#142742] text-[8.5px] font-bold flex items-center gap-1 shadow cursor-pointer"
            >
              <Hammer className="w-2.5 h-2.5" />
              Bangun
            </button>
          ) : (
            <section
              aria-label="Konstruksi dan Senjata"
              className="pointer-events-auto rounded bg-[#0d192c]/86 border border-slate-500/35 shadow-lg p-1 w-auto overflow-hidden max-w-[500px]"
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <div className="flex items-center gap-0.5">
                  {CATEGORY_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setBuildCategory(tab.id)}
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer transition-colors ${
                        buildCategory === tab.id
                          ? 'bg-sky-600 text-white'
                          : 'bg-[#12233c] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBuildGuideOpen(true)}
                    className="text-[9px] font-semibold text-emerald-300 hover:text-emerald-200 flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                  >
                    <HelpCircle className="w-2.5 h-2.5" />
                    Info
                  </button>
                  <button
                    type="button"
                    aria-label="Perkecil dok konstruksi"
                    onClick={() => setDesktopDockOpen(false)}
                    className="p-0.5 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 cursor-pointer"
                  >
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {inspectedBuilding && (
                <div
                  data-testid="building-inspector"
                  className="mb-1 px-2 py-1 rounded bg-[#081526]/90 border border-slate-700/70 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 text-[10px] font-bold text-white">
                      {renderBuildingIcon(inspectedBuilding, 'w-3 h-3')}
                      <span>{BUILDING_DEFS[inspectedBuilding].name}</span>
                      <span className="text-[9px] text-amber-300/95 font-medium truncate">
                        · {BUILDING_SYNERGY_HINTS[inspectedBuilding]}
                      </span>
                    </div>
                    <p className="text-[9.5px] text-slate-300 leading-tight line-clamp-1">
                      {getBuildingTextForEra(inspectedBuilding, snapshot.historicalEraId ?? 'medieval').purposeSummary}
                    </p>
                  </div>
                  <div className="text-right font-mono-num text-[9.5px] shrink-0">
                    <span className="text-amber-300 font-bold">
                      {formatCompactNumber(
                        getBuildingCost(inspectedBuilding, snapshot.buildingsCount[inspectedBuilding])
                      )}
                    </span>{' '}
                    <span className="text-rose-300/90">
                      (-{formatCompactNumber(BUILDING_DEFS[inspectedBuilding].upkeepPerSec)}/d)
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-8 lg:grid-cols-12 gap-0.5">
                {filteredBuildings.map((type) => {
                  const def = BUILDING_DEFS[type];
                  const cost = getBuildingCost(type, snapshot.buildingsCount[type]);
                  const canAfford = player.gold >= cost;
                  const activeEraId = (snapshot.historicalEraId as HistoricalEraId | undefined) ?? 'medieval';
                  const eraElig = checkBuildingEligibility({
                    type,
                    currentEra: activeEraId,
                    isCoastal: pinnedProvince ? pinnedProvince.isCoastal : true,
                    biome: pinnedProvince ? pinnedProvince.biome : 1,
                    terrain: pinnedProvince ? pinnedProvince.terrainType : 2,
                    resource: pinnedProvince ? pinnedProvince.resource : 2,
                  });
                  const isLockedByEra = !eraElig.ok && !!eraElig.reason?.startsWith('Terkunci');
                  const isSelected = activeTool.kind === 'build' && activeTool.building === type;

                  return (
                    <button
                      key={type}
                      type="button"
                      disabled={isLockedByEra}
                      onMouseEnter={() => setHoveredBuilding(type)}
                      onMouseLeave={() => setHoveredBuilding((prev) => (prev === type ? null : prev))}
                      onFocus={() => setHoveredBuilding(type)}
                      onClick={() =>
                        onSelectTool(isSelected ? { kind: 'none' } : { kind: 'build', building: type })
                      }
                      title={
                        isLockedByEra
                          ? `${def.name}: ${eraElig.reason}`
                          : `${def.name} [${def.hotkey}] — ${getBuildingTextForEra(type, activeEraId).purposeSummary}`
                      }
                      className={`flex flex-col items-center px-0.5 py-0.5 rounded border text-center cursor-pointer disabled:cursor-not-allowed transition-colors min-w-[34px] ${
                        isSelected
                          ? 'bg-sky-700/85 border-sky-300 text-white'
                          : isLockedByEra
                            ? 'bg-[#070f1b]/90 border-rose-900/45 text-slate-500 opacity-55'
                            : canAfford
                              ? 'bg-[#12233c]/90 border-slate-600/50 text-slate-100 hover:bg-[#1a3357]'
                              : 'bg-[#081322]/90 border-slate-800 text-slate-500'
                      }`}
                    >
                      <div className="flex items-center gap-0.5">
                        {renderBuildingIcon(type, 'w-2.5 h-2.5')}
                        <span className="font-sans font-bold text-[7.5px] text-slate-400">
                          {def.hotkey}
                        </span>
                      </div>
                      <span className="text-[7.5px] font-bold leading-tight whitespace-nowrap truncate max-w-[40px]">
                        {def.shortName}
                      </span>
                      <span
                        className={`font-mono-num text-[7.5px] leading-tight ${
                          isLockedByEra ? 'text-rose-400' : canAfford ? 'text-amber-300' : 'text-slate-500'
                        }`}
                      >
                        {isLockedByEra ? 'Kunci' : formatCompactNumber(cost)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {snapshot.siloCount > 0 && (
                <div className="grid grid-cols-3 gap-1 mt-1 pt-1 border-t border-slate-700/70">
                  {NUKE_ORDER.map((nType) => {
                    const def = NUKE_DEFS[nType];
                    const canAfford = player.gold >= def.cost;
                    const isSelected = activeTool.kind === 'nuke' && activeTool.nuke === nType;
                    return (
                      <button
                        key={nType}
                        type="button"
                        onClick={() =>
                          onSelectTool(isSelected ? { kind: 'none' } : { kind: 'nuke', nuke: nType })
                        }
                        title={`${def.name} [${def.hotkey}] — ${def.desc}`}
                        className={`flex items-center justify-between gap-1 px-1.5 py-0.5 rounded border text-[9px] font-bold cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-rose-700 border-rose-300 text-white'
                            : canAfford
                              ? 'bg-rose-950/80 border-rose-700/60 text-rose-100 hover:bg-rose-900'
                              : 'bg-[#081322] border-slate-800 text-slate-500'
                        }`}
                      >
                        <span className="flex items-center gap-0.5 whitespace-nowrap">
                          <Radiation className="w-2.5 h-2.5 text-rose-400" />
                          {def.shortName}
                        </span>
                        <span className="font-mono-num text-amber-300">
                          {formatCompactNumber(def.cost)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Compact Tactical Minimap matching dynamic aspect ratio */}
          <div className="hidden md:block pointer-events-auto rounded bg-[#0d192c]/88 border border-slate-500/40 p-0.5 shadow-lg shrink-0">
            <canvas
              ref={minimapCanvasRef}
              width={116}
              height={Math.round((116 * snapshot.mapHeight) / Math.max(1, snapshot.mapWidth))}
              onClick={handleMinimapClick}
              aria-label="Peta Mini Taktis"
              className="block rounded-[2px] cursor-pointer"
            />
          </div>
        </div>
        </div>
      </div>
      <HowToPlayModal open={guideOpen} onClose={() => setGuideOpen(false)} />
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
};
