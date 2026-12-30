import { sfx } from '../audio/sfx';
import { assignBotFlag } from './flags';
import {
  computeCovertOpPreview,
  computeInflationDeltaPerSec,
  computeInflationEconomyMult,
  computePublicApprovalTarget,
  computePuppetBuildSplit,
  computePuppetLoyaltyTarget,
  computeSupplyChainMetrics,
  computeUltimatumChance,
  EXTENDED_DECREE_DEFS,
  PUPPET_MANDATE_DEFS,
  shouldPuppetRefuseOrder,
} from './geopolitics';
import {
  computeGovTransitionImpact,
  computeHistoricalEra,
  CorpsDivision,
  DEFAULT_CORPS_DIVISIONS,
  DEFAULT_UNIT_COMPOSITION,
  evaluateRevolutionRisk,
  HISTORICAL_GOV_DEFS,
  HistoricalEraId,
  HistoricalGovId,
  STRATEGIST_DOCTRINES,
  StrategistId,
  UnitComposition,
} from './grandStrategy';
import { createRng, GeneratedMap, generateMap } from './maps';
import {
  ADVISOR_DEFS,
  BOT_NATION_NAMES,
  BUILDING_DEFS,
  calculateAttackClash,
  calculateBuildingSynergy,
  calculateCapitalPlunder,
  calculateEconomyRates,
  calculateFleetCap,
  calculateMaxPop,
  calculateNationPowerScore,
  calculateProxyAttackCost,
  calculateTileCaptureCost,
  canBuildInBiome,
  CAPITAL_AURA_RADIUS,
  checkMatchOutcome,
  COMMONWEALTH_PREFIXES,
  computeEraState,
  computeIntelMetrics,
  computeLawModifiers,
  DECREE_DEFS,
  DEFAULT_NATION_LAWS,
  DOCTRINE_DEFS,
  ERA_DEFS,
  GENERAL_SPEC_DEFS,
  getBuildingCost,
  getDifficultyMultiplier,
  getInvestEconomyCost,
  getPromoteGeneralCost,
  getProvinceAssimilateCost,
  getProvinceBestBuildingsHint,
  getProvinceMaxSlots,
  getProvinceUpgradeCost,
  getRecruitGeneralCost,
  getRelationTierLabel,
  getSeasonalBiomeModifier,
  getTerrainDefenseMultiplier,
  getTerrainLabel,
  getVictoryTargetPct,
  GOVERNMENT_DEFS,
  LAW_DEF_BY_ID,
  LEGACY_DEFS,
  NATION_PALETTE,
  NUKE_DEFS,
  resolveCapitalName,
  RESOURCE_DEFS,
  SEASON_DEFS,
  SEASON_ORDER,
  TAX_POLICY_DEFS,
  TECH_DEFS,
  TRAIT_DEFS,
  UNIT_MODE_DEFS,
  WORLD_HISTORY_EVENTS,
} from './rules';
import {
  ActiveBattleInfo,
  ActiveWorldEvent,
  AdvisorRole,
  AdvisorState,
  AttackUnitMode,
  AttackWave,
  BattleOddsPreview,
  BiomeType,
  BudgetBreakdown,
  Building,
  BuildingType,
  CAPITAL_RELOCATE_COOLDOWN_SEC,
  CombatUnit,
  CombatUnitKind,
  DecreeId,
  EraStage,
  FleetStats,
  GameConfig,
  GameEvent,
  GamePhase,
  GameSnapshot,
  GeneralSpec,
  GovernmentType,
  LawCategory,
  LeaderboardEntry,
  LegacyId,
  ManagedPuppetSummary,
  MapOverlayMode,
  MilitaryDoctrine,
  Missile,
  Nation,
  NationGeneral,
  NationalLawId,
  NationLedgerEntry,
  NationTrait,
  NavalUnit,
  NukeType,
  PeaceTerms,
  ProvinceInfo,
  PuppetMandate,
  PuppetSubsidyMode,
  ResourceType,
  SaveSlotSummary,
  SeasonStage,
  SpeedMultiplier,
  StrategicMission,
  TaxPolicy,
  TechId,
  TerrainType,
  VisualEffect,
  WarSummary,
  WorldCrisisMode,
} from './types';
import type { FlagId } from './flags';

const EMPTY_BUILDINGS_COUNT = (): Record<BuildingType, number> => ({
  city: 0,
  port: 0,
  shipyard: 0,
  defense: 0,
  bunker: 0,
  factory: 0,
  refinery: 0,
  silo: 0,
  sam: 0,
  farm: 0,
  academy: 0,
  bank: 0,
  barracks: 0,
  university: 0,
  radar: 0,
  embassy: 0,
  logistics: 0,
  artillery: 0,
  intel: 0,
  airbase: 0,
  arsenal: 0,
  hospital: 0,
  powerplant: 0,
  granary: 0,
  court: 0,
  market: 0,
  monument: 0,
  spy_hq: 0,
});

const MAX_NATION_SLOTS = 1024;
const NATION_SHIFT = 10; // 1 << 10 === 1024
const MAX_COMBAT_UNITS = 220;
const CHUNK_SIZE = 64;
const NAV_SCALE = 4;
const SAVE_KEY_PREFIX = 'xocson_save_v1_slot_';

// Module-level hoisted constants for zero-GC naval pathfinding & steering
const ASTAR_DIRS: ReadonlyArray<readonly [number, number, number]> = [
  [-1, 0, 1.0],
  [1, 0, 1.0],
  [0, -1, 1.0],
  [0, 1, 1.0],
  [-1, -1, 1.414],
  [1, -1, 1.414],
  [-1, 1, 1.414],
  [1, 1, 1.414],
];
const STEER_ANGLES: readonly number[] = [
  0.42, -0.42, 0.85, -0.85, 1.3, -1.3, 1.75, -1.75, 2.25, -2.25, 2.75, -2.75, Math.PI,
];

const BLOCKER_DEFENSE = 1;
const BLOCKER_BUNKER = 2;
const BLOCKER_ARTILLERY = 4;
const BLOCKER_RADAR = 8;
const BLOCKER_CAPITAL = 16;
const BLOCKER_TERRAIN = 32;
const BLOCKER_DOCTRINE = 64;
const BLOCKER_SUPPLY = 128;

const TECH_BIT_INDEX: Record<TechId, number> = {} as Record<TechId, number>;
for (let i = 0; i < TECH_DEFS.length; i++) {
  TECH_BIT_INDEX[TECH_DEFS[i].id] = i;
}

export class FrontWarsEngine {
  public config: GameConfig;
  public map: GeneratedMap;
  public gridW = 3000;
  public gridH = 2000;
  public phase: GamePhase = 'title';
  public simTime = 0;
  public spawnTimer = 10.0;
  public hideBorders = false;
  public unitMode: AttackUnitMode = 'combined';
  public mapOverlayMode: MapOverlayMode = 'political';
  public autoCommand = false;
  public activeMapSeed = 4201;
  public localPlayerId = 1;
  public humanNationIds = new Set<number>([1]);
  public year = 1444;
  public season: SeasonStage = 'spring';
  public seasonTimer = 0;
  public activeWorldEvents: ActiveWorldEvent[] = [];

  public ownerGrid!: Uint16Array;
  public lastTakenFromGrid!: Uint16Array;
  public falloutGrid!: Float32Array;
  public rgbaBuffer!: Uint8ClampedArray;
  public pixelsDirty = true;
  public pixelVersion = 1;

  public nations: Nation[] = [];
  public buildings: Building[] = [];
  public attacks: AttackWave[] = [];
  public combatUnits: CombatUnit[] = [];
  public navalUnits: NavalUnit[] = [];
  public missiles: Missile[] = [];
  public effects: VisualEffect[] = [];
  public events: GameEvent[] = [];

  public screenShake = 0;
  public peakLandPct = 0;
  public nationsConquered = 0;
  public winnerName: string | null = null;
  public winnerColor: string | null = null;

  private rng = createRng(9001);
  private nextId = 1;
  private centroidTimer = 0;
  private autoCommandTimer = 0;
  private aiHostility = new Map<string, number>();
  private nationById: (Nation | undefined)[] = [];
  private allyMatrix = new Uint8Array(MAX_NATION_SLOTS * MAX_NATION_SLOTS);
  private truceMatrix = new Float32Array(MAX_NATION_SLOTS * MAX_NATION_SLOTS);
  private relationMatrix = new Int8Array(MAX_NATION_SLOTS * MAX_NATION_SLOTS);
  private tradeMatrix = new Uint8Array(MAX_NATION_SLOTS * MAX_NATION_SLOTS);
  private napMatrix = new Uint8Array(MAX_NATION_SLOTS * MAX_NATION_SLOTS);
  private militaryAccessMatrix = new Uint8Array(MAX_NATION_SLOTS * MAX_NATION_SLOTS);
  private guaranteeMatrix = new Uint8Array(MAX_NATION_SLOTS * MAX_NATION_SLOTS);
  private embargoMatrix = new Uint8Array(MAX_NATION_SLOTS * MAX_NATION_SLOTS);
  private claimMatrix = new Uint8Array(MAX_NATION_SLOTS * MAX_NATION_SLOTS);
  private defensePactMatrix = new Uint8Array(MAX_NATION_SLOTS * MAX_NATION_SLOTS);
  private freeTariffMatrix = new Uint8Array(MAX_NATION_SLOTS * MAX_NATION_SLOTS);
  private supportIndepMatrix = new Uint8Array(MAX_NATION_SLOTS * MAX_NATION_SLOTS);
  private lastPlayerSpawnSimTime = -999;
  private geoPolicyTimer = 0;
  private lastAnnouncedHistoricalEraId: HistoricalEraId = 'medieval';
  private lastRevolutionSimTime = -999;
  private tributeCooldown = new Float32Array(MAX_NATION_SLOTS);
  private vassalCommandCooldown = new Float32Array(MAX_NATION_SLOTS);
  private warDamageMap = new Map<
    number,
    { aLosses: number; bLosses: number; aTiles: number; bTiles: number; capCapturedBy: number }
  >();
  private scratchStamp!: Int32Array;
  private visitStampId = 1;
  private activeFalloutCells = new Set<number>();
  private claimedAmbitions = new Set<string>();
  private scorchedProvinces = new Map<number, number>();
  private coalitionTargetId: number | null = null;
  private coalitionUntil = 0;

  // Pre-allocated zero-GC per-nation buffers for 60 FPS @ 4M px & 700 bots
  private bMinX = new Int16Array(MAX_NATION_SLOTS);
  private bMaxX = new Int16Array(MAX_NATION_SLOTS);
  private bMinY = new Int16Array(MAX_NATION_SLOTS);
  private bMaxY = new Int16Array(MAX_NATION_SLOTS);
  private bShadowMinX = new Int16Array(MAX_NATION_SLOTS);
  private bShadowMaxX = new Int16Array(MAX_NATION_SLOTS);
  private bShadowMinY = new Int16Array(MAX_NATION_SLOTS);
  private bShadowMaxY = new Int16Array(MAX_NATION_SLOTS);
  private bRefreshActive = false;
  private bRefreshRow = 0;
  private nationSumX = new Float64Array(MAX_NATION_SLOTS);
  private nationSumY = new Float64Array(MAX_NATION_SLOTS);
  private cityCounts = new Uint16Array(MAX_NATION_SLOTS);
  private factoryCounts = new Uint16Array(MAX_NATION_SLOTS);
  private farmCounts = new Uint16Array(MAX_NATION_SLOTS);
  private bankCounts = new Uint16Array(MAX_NATION_SLOTS);
  private barracksCounts = new Uint16Array(MAX_NATION_SLOTS);
  private refineryCounts = new Uint16Array(MAX_NATION_SLOTS);
  private portCounts = new Uint16Array(MAX_NATION_SLOTS);
  private shipyardCounts = new Uint16Array(MAX_NATION_SLOTS);
  private academyCounts = new Uint16Array(MAX_NATION_SLOTS);
  private universityCounts = new Uint16Array(MAX_NATION_SLOTS);
  private embassyCounts = new Uint16Array(MAX_NATION_SLOTS);
  private defenseCounts = new Uint16Array(MAX_NATION_SLOTS);
  private bunkerCounts = new Uint16Array(MAX_NATION_SLOTS);
  private radarCounts = new Uint16Array(MAX_NATION_SLOTS);
  private samCounts = new Uint16Array(MAX_NATION_SLOTS);
  private siloCounts = new Uint16Array(MAX_NATION_SLOTS);
  private logisticsCounts = new Uint16Array(MAX_NATION_SLOTS);
  private artilleryCounts = new Uint16Array(MAX_NATION_SLOTS);
  private intelCounts = new Uint16Array(MAX_NATION_SLOTS);
  private airbaseCounts = new Uint16Array(MAX_NATION_SLOTS);
  private arsenalCounts = new Uint16Array(MAX_NATION_SLOTS);
  private hospitalCounts = new Uint16Array(MAX_NATION_SLOTS);
  private powerplantCounts = new Uint16Array(MAX_NATION_SLOTS);
  private granaryCounts = new Uint16Array(MAX_NATION_SLOTS);
  private courtCounts = new Uint16Array(MAX_NATION_SLOTS);
  private marketCounts = new Uint16Array(MAX_NATION_SLOTS);
  private monumentCounts = new Uint16Array(MAX_NATION_SLOTS);
  private spyHqCounts = new Uint16Array(MAX_NATION_SLOTS);
  private totalBuildingCounts = new Uint16Array(MAX_NATION_SLOTS);
  private cityEffSums = new Float32Array(MAX_NATION_SLOTS);
  private factoryEffSums = new Float32Array(MAX_NATION_SLOTS);
  private farmEffSums = new Float32Array(MAX_NATION_SLOTS);
  private bankEffSums = new Float32Array(MAX_NATION_SLOTS);
  private barracksEffSums = new Float32Array(MAX_NATION_SLOTS);
  private refineryEffSums = new Float32Array(MAX_NATION_SLOTS);
  private academyEffSums = new Float32Array(MAX_NATION_SLOTS);
  private universityEffSums = new Float32Array(MAX_NATION_SLOTS);
  private embassyEffSums = new Float32Array(MAX_NATION_SLOTS);
  private logisticsEffSums = new Float32Array(MAX_NATION_SLOTS);
  private intelEffSums = new Float32Array(MAX_NATION_SLOTS);
  private arsenalEffSums = new Float32Array(MAX_NATION_SLOTS);
  private hospitalEffSums = new Float32Array(MAX_NATION_SLOTS);
  private powerplantEffSums = new Float32Array(MAX_NATION_SLOTS);
  private granaryEffSums = new Float32Array(MAX_NATION_SLOTS);
  private courtEffSums = new Float32Array(MAX_NATION_SLOTS);
  private marketEffSums = new Float32Array(MAX_NATION_SLOTS);
  private monumentEffSums = new Float32Array(MAX_NATION_SLOTS);
  private spyHqEffSums = new Float32Array(MAX_NATION_SLOTS);
  private synergyPctSums = new Float32Array(MAX_NATION_SLOTS);
  private synergyBuildingCounts = new Uint16Array(MAX_NATION_SLOTS);
  private tradeCounts = new Uint16Array(MAX_NATION_SLOTS);
  private embargoCounts = new Uint16Array(MAX_NATION_SLOTS);
  private activeWarsCounts = new Uint16Array(MAX_NATION_SLOTS);
  private coastTilesCounts = new Uint32Array(MAX_NATION_SLOTS);
  private activeShipsByOwner = new Uint16Array(MAX_NATION_SLOTS);
  private warshipsByOwner = new Uint16Array(MAX_NATION_SLOTS);
  private bboxRefreshTimer = 0;
  private cachedLedger: NationLedgerEntry[] = [];
  private cachedSaveSlots: SaveSlotSummary[] | null = null;
  private nationTechMask = new Uint32Array(MAX_NATION_SLOTS);
  private nationTechLen = new Uint8Array(MAX_NATION_SLOTS);
  private econRatesTimer = 0;
  private econRatesDirty = true;
  private tradeMatrixDirty = true;
  private econSliceIdx = 0;
  private nationGrossGoldRate = new Float64Array(MAX_NATION_SLOTS);
  private nationUpkeepRate = new Float64Array(MAX_NATION_SLOTS);
  private nationTroopsRate = new Float64Array(MAX_NATION_SLOTS);
  private nationWorkersRate = new Float64Array(MAX_NATION_SLOTS);
  private nationProvinceGoldRate = new Float64Array(MAX_NATION_SLOTS);
  private nationRpRate = new Float32Array(MAX_NATION_SLOTS);
  private nationSeasonEconMult = new Float32Array(MAX_NATION_SLOTS).fill(1);
  private worldEconEventMult = 1.0;
  private worldPopEventMult = 1.0;
  private nextWorldEventAt = 24;
  private nextZombieOutbreakAt = 70;
  private zombieTriggeredCount = 0;
  private zombiePulseTimer = 0;
  private nextAduDombaAt = 22;
  private nationLawEconMult = new Float32Array(MAX_NATION_SLOTS).fill(1);
  private nationLawRecruitMult = new Float32Array(MAX_NATION_SLOTS).fill(1);
  private nationLawUpkeepMult = new Float32Array(MAX_NATION_SLOTS).fill(1);
  private nationLawResearchMult = new Float32Array(MAX_NATION_SLOTS).fill(1);
  private nationLawAtkMult = new Float32Array(MAX_NATION_SLOTS).fill(1);
  private nationLawDefMult = new Float32Array(MAX_NATION_SLOTS).fill(1);
  private nationLawUnrestDecay = new Float32Array(MAX_NATION_SLOTS);
  private nationGenAtkMult = new Float32Array(MAX_NATION_SLOTS).fill(1);
  private nationGenDefMult = new Float32Array(MAX_NATION_SLOTS).fill(1);
  private nationGenSpeedMult = new Float32Array(MAX_NATION_SLOTS).fill(1);
  private unrestDecayCursor = 1;
  private playerBudgetScratch: BudgetBreakdown = {
    taxGold: 0,
    provinceGold: 0,
    productionGold: 0,
    tradeGold: 0,
    grossGold: 0,
    armyUpkeep: 0,
    buildingUpkeep: 0,
    fleetUpkeep: 0,
    warUpkeep: 0,
    courtUpkeep: 0,
    netGold: 0,
  };
  private econParamsScratch = {
    maxPop: 0,
    troops: 0,
    workers: 0,
    troopRatio: 0.5,
    citiesCount: 0,
    factoriesCount: 0,
    farmsCount: 0,
    academiesCount: 0,
    banksCount: 0,
    barracksCount: 0,
    universitiesCount: 0,
    refineriesCount: 0,
    embassiesCount: 0,
    logisticsCount: 0,
    artilleryCount: 0,
    intelCount: 0,
    airbasesCount: 0,
    arsenalsCount: 0,
    hospitalsCount: 0,
    powerplantsCount: 0,
    granariesCount: 0,
    courtsCount: 0,
    marketsCount: 0,
    monumentsCount: 0,
    spyHqsCount: 0,
    effectiveCitiesCount: 0,
    effectiveFactoriesCount: 0,
    effectiveFarmsCount: 0,
    effectiveAcademiesCount: 0,
    effectiveBanksCount: 0,
    effectiveBarracksCount: 0,
    effectiveUniversitiesCount: 0,
    effectiveRefineriesCount: 0,
    effectiveEmbassiesCount: 0,
    effectiveLogisticsCount: 0,
    effectiveIntelCount: 0,
    effectiveArsenalsCount: 0,
    effectiveHospitalsCount: 0,
    effectivePowerplantsCount: 0,
    effectiveGranariesCount: 0,
    effectiveCourtsCount: 0,
    effectiveMarketsCount: 0,
    effectiveSpyHqsCount: 0,
    portsCount: 0,
    shipyardsCount: 0,
    defenseCount: 0,
    bunkersCount: 0,
    radarsCount: 0,
    samCount: 0,
    siloCount: 0,
    activeShipsCount: 0,
    warshipsCount: 0,
    tradePartnersCount: 0,
    activeWarsCount: 0,
    provincesCount: 0,
    provinceTaxSum: 0,
    stability: 100,
    hasIntactCapital: true,
    commonwealthBonus: false,
    doctrine: 'balanced' as MilitaryDoctrine,
    taxPolicy: 'balanced' as TaxPolicy,
    economyDevLevel: 0,
    difficultyMultiplier: 1,
  };

  // Dynamic ~10,000-province layer state (mutable per match so cached GeneratedMap stays pure)
  public provinceGrid!: Uint16Array;
  public provinceBorderMask!: Uint8Array;
  private provinceTileCount!: Uint16Array;
  private provinceMinX!: Uint16Array;
  private provinceMaxX!: Uint16Array;
  private provinceMinY!: Uint16Array;
  private provinceMaxY!: Uint16Array;
  private provinceCenterX!: Uint16Array;
  private provinceCenterY!: Uint16Array;
  private provinceController!: Uint16Array;
  private provinceLastTouchTime!: Float32Array;
  private provinceTouchSeq!: Uint32Array;
  private provinceCheckedSeq!: Uint32Array;
  private tileTouchSeq = 1;
  private provinceDirtyFlag!: Uint8Array;
  private provinceEconomyLv!: Uint8Array;
  private provinceManpowerLv!: Uint8Array;
  private provinceFortLv!: Uint8Array;
  private provinceUnrest!: Uint8Array;
  private dirtyProvinceQueue: number[] = [];
  private remainingDirtyScratch: number[] = [];
  private provinceUpdateTimer = 0;
  private tradeCountsTimer = 0;
  private nationProvincesCount = new Uint16Array(MAX_NATION_SLOTS);
  private nationProvinceTaxSum = new Float64Array(MAX_NATION_SLOTS);
  private provOwnerSeenIds: number[] = [];
  private provOwnerTileCounts = new Uint16Array(MAX_NATION_SLOTS);
  private aiIncomingByTarget: (AttackWave | undefined)[] = [];
  private aiHasAttack = new Uint8Array(MAX_NATION_SLOTS);
  private mutualClashBucket = new Map<number, AttackWave[]>();
  private clashBucketPool: AttackWave[][] = [];
  private aiThinkCursor = 0;
  private recentBattles: Array<ActiveBattleInfo & { expiresAt: number }> = [];

  // Reusable zero-GC per-frame attack/economy scratch structures
  private defenseByOwnerBuf: Building[][] = Array.from({ length: MAX_NATION_SLOTS }, () => []);
  private radarByOwnerBuf: Building[][] = Array.from({ length: MAX_NATION_SLOTS }, () => []);
  private bunkerByOwnerBuf: Building[][] = Array.from({ length: MAX_NATION_SLOTS }, () => []);
  private artilleryByOwnerBuf: Building[][] = Array.from({ length: MAX_NATION_SLOTS }, () => []);
  private ownerBuildingsBuf: Building[][] = Array.from({ length: MAX_NATION_SLOTS }, () => []);
  private dirtyBuildingOwners: number[] = [];
  private dirtyBuildingOwnerStamp = new Int32Array(MAX_NATION_SLOTS);
  private buildingStampSeq = 1;
  private dirtyRadarOwners: number[] = [];
  private portsScratch: Building[] = [];
  private handledBuildingIds = new Set<number>();
  private destroyedBuildingIds = new Set<number>();
  private aliveNationIdsScratch: number[] = [];

  private lastAiNukeTime = -999;
  private lastRevolutionTime = 12;
  private buildingCaptureCycle = 0;

  // Coarse ocean A* navigation & sea basin connectivity (zero ship land-clipping!)
  private navW = 600;
  private navH = 313;
  private navCells = 600 * 313;
  private navPassable!: Uint8Array;
  private navWaterX!: Int16Array;
  private navWaterY!: Int16Array;
  private waterRegionGrid!: Uint16Array;
  private waterRegionSizes!: Int32Array;
  private navG!: Float32Array;
  private navParent!: Int32Array;
  private navSeenStamp!: Int32Array;
  private navClosedStamp!: Int32Array;
  private navStampId = 1;
  private navHeapIdx!: Int32Array;
  private navHeapF!: Float32Array;

  // 64x64 chunk + dirty rectangle tracking for ultra-fast 2M/3M-px canvas updates
  private chunkCols = 38;
  private chunkRows = 20;
  private dirtyFull = true;
  private dirtyChunks!: Uint8Array;
  private dirtyMinX = 0;
  private dirtyMaxX = 2399;
  private dirtyMinY = 0;
  private dirtyMaxY = 1249;

  constructor(config: GameConfig, previewSeed = 4201) {
    this.config = { ...config };
    this.activeMapSeed = config.mapSeed && config.mapSeed > 0 ? config.mapSeed >>> 0 : previewSeed;
    this.map = generateMap(config.mapId, this.activeMapSeed);
    this.resizeEngineBuffers(this.map.width, this.map.height, true);
    this.initProvinceState();
    this.initNavGrid();
    this.rebuildTerrainPixels();
  }

  private resizeEngineBuffers(w: number, h: number, force = false) {
    if (!force && this.gridW === w && this.gridH === h && this.ownerGrid) {
      return;
    }
    this.gridW = w;
    this.gridH = h;
    const total = w * h;
    this.chunkCols = Math.ceil(w / CHUNK_SIZE);
    this.chunkRows = Math.ceil(h / CHUNK_SIZE);
    this.navW = Math.ceil(w / NAV_SCALE);
    this.navH = Math.ceil(h / NAV_SCALE);
    this.navCells = this.navW * this.navH;

    this.ownerGrid = new Uint16Array(total);
    this.lastTakenFromGrid = new Uint16Array(total);
    this.falloutGrid = new Float32Array(total);
    this.rgbaBuffer = new Uint8ClampedArray(total * 4);
    this.scratchStamp = new Int32Array(total);
    this.dirtyChunks = new Uint8Array(this.chunkCols * this.chunkRows);

    this.navPassable = new Uint8Array(this.navCells);
    this.navWaterX = new Int16Array(this.navCells);
    this.navWaterY = new Int16Array(this.navCells);
    this.waterRegionGrid = new Uint16Array(this.navCells);
    this.waterRegionSizes = new Int32Array(this.navCells);
    this.navG = new Float32Array(this.navCells);
    this.navParent = new Int32Array(this.navCells);
    this.navSeenStamp = new Int32Array(this.navCells);
    this.navClosedStamp = new Int32Array(this.navCells);
    this.navHeapIdx = new Int32Array(this.navCells);
    this.navHeapF = new Float32Array(this.navCells);
    this.navStampId = 1;
    this.visitStampId = 1;
    this.dirtyMaxX = w - 1;
    this.dirtyMaxY = h - 1;
  }

  private syncTechMask(nation: Nation) {
    if (nation.id <= 0 || nation.id >= MAX_NATION_SLOTS) return;
    const techs = nation.unlockedTechs;
    let mask = 0;
    if (techs) {
      for (let i = 0; i < techs.length; i++) {
        const bit = TECH_BIT_INDEX[techs[i]];
        if (bit !== undefined) mask |= 1 << bit;
      }
      this.nationTechLen[nation.id] = techs.length;
    } else {
      this.nationTechLen[nation.id] = 0;
    }
    this.nationTechMask[nation.id] = mask;
  }

  public hasTech(nation: Nation | undefined, techId: TechId): boolean {
    if (!nation?.unlockedTechs) return false;
    const nid = nation.id;
    if (nid > 0 && nid < MAX_NATION_SLOTS) {
      if (this.nationTechLen[nid] !== nation.unlockedTechs.length) {
        this.syncTechMask(nation);
      }
      const bit = TECH_BIT_INDEX[techId];
      return bit !== undefined && (this.nationTechMask[nid] & (1 << bit)) !== 0;
    }
    return nation.unlockedTechs.includes(techId);
  }

  private getTraitDef(nation?: Nation) {
    const t: NationTrait = nation?.trait ?? (nation?.isPlayer ? this.config.playerTrait : undefined) ?? 'balanced';
    return TRAIT_DEFS[t] ?? TRAIT_DEFS.balanced;
  }

  private isDecreeActive(nation: Nation | undefined, decreeId: DecreeId): boolean {
    if (!nation?.activeDecrees) return false;
    return (nation.activeDecrees[decreeId] ?? 0) > 0;
  }

  public setMapOverlayMode(mode: MapOverlayMode) {
    if (this.mapOverlayMode === mode) return;
    this.mapOverlayMode = mode;
    this.rebuildTerrainPixels();
  }

  public setAutoCommand(enabled: boolean) {
    this.autoCommand = enabled;
    this.pushEvent(
      enabled
        ? 'Komando Otomatis aktif: pasukan akan memperluas perbatasan secara taktis.'
        : 'Komando Otomatis dimatikan.',
      'info'
    );
  }

  public unlockTech(nationId: number, techId: TechId): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return false;
    const def = TECH_DEFS.find((t) => t.id === techId);
    if (!def) return false;
    if (!nation.unlockedTechs) nation.unlockedTechs = [];
    if (this.hasTech(nation, techId)) return false;
    if (def.prereq && !this.hasTech(nation, def.prereq)) {
      if (nation.isPlayer) this.pushEvent(`Pelajari teknologi prasyarat terlebih dahulu!`, 'info');
      return false;
    }
    const rp = nation.researchPoints ?? 0;
    if (rp < def.costRp) {
      if (nation.isPlayer) this.pushEvent(`Poin Riset belum cukup (butuh ${def.costRp} RP).`, 'info');
      return false;
    }
    nation.researchPoints = rp - def.costRp;
    nation.unlockedTechs = [...nation.unlockedTechs, techId];
    this.syncTechMask(nation);
    this.econRatesDirty = true;
    const era = computeEraState(
      this.simTime,
      nation.unlockedTechs.length,
      nation.buildingsTotal ?? 0,
      nation.provincesCount ?? 0
    );
    const techsLen = nation.unlockedTechs.length;
    if (this.year < 1530 && techsLen < 1) {
      nation.eraStage = 'agrarian';
      nation.eraProgressPct = Math.min(99, era.progressPct);
    } else if (this.year < 1790 && techsLen < 3 && (era.stage === 'modern' || era.stage === 'atomic')) {
      nation.eraStage = 'industrial';
      nation.eraProgressPct = Math.min(99, era.progressPct);
    } else {
      nation.eraStage = era.stage;
      nation.eraProgressPct = era.progressPct;
    }
    if (nation.isPlayer) {
      sfx.playBuild();
      this.pushEvent(`Riset selesai: ${def.name} (${def.effectLabel})!`, 'alliance');
    }
    return true;
  }

  public activateDecree(nationId: number, decreeId: DecreeId): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return false;
    const def = DECREE_DEFS[decreeId];
    const ext = EXTENDED_DECREE_DEFS[decreeId];
    if (!def) return false;
    if (!nation.activeDecrees) nation.activeDecrees = {};
    if ((nation.activeDecrees[decreeId] ?? 0) > 0) {
      if (nation.isPlayer) this.pushEvent(`Dekrit ${def.name} masih aktif!`, 'info');
      return false;
    }
    if (nation.gold < def.cost) {
      if (nation.isPlayer) {
        this.pushEvent(`Kas tidak cukup untuk ${def.name} (butuh ${Math.round(def.cost / 1000)}K).`, 'info');
      }
      return false;
    }
    nation.gold -= def.cost;
    nation.activeDecrees = { ...nation.activeDecrees, [decreeId]: def.durationSec };
    this.econRatesDirty = true;
    if (decreeId === 'stability') {
      nation.stability = Math.min(100, nation.stability + 18);
      nation.publicApproval = Math.min(100, (nation.publicApproval ?? 75) + 10);
    } else if (decreeId === 'war_bonds') {
      nation.stability = Math.max(5, nation.stability - 4);
      nation.inflationPct = Math.min(60, (nation.inflationPct ?? 2) + 5);
      nation.publicApproval = Math.max(5, (nation.publicApproval ?? 75) - 6);
    } else if (ext) {
      if (ext.stabilityDelta) {
        nation.stability = Math.max(5, Math.min(100, nation.stability + ext.stabilityDelta));
      }
      if (ext.inflationDelta) {
        nation.inflationPct = Math.max(0, Math.min(60, (nation.inflationPct ?? 2) + ext.inflationDelta));
      }
      if (ext.approvalDelta) {
        nation.publicApproval = Math.max(5, Math.min(100, (nation.publicApproval ?? 75) + ext.approvalDelta));
      }
      if (decreeId === 'civil_emergency' || decreeId === 'regional_autonomy') {
        nation.strikeUntil = 0;
      }
    }
    if (nation.isPlayer) {
      sfx.playBuild();
      this.pushEvent(`Dekrit "${def.name}" disahkan (${def.durationSec}d)!`, 'alliance');
    }
    return true;
  }

  public setPlayerTaxPolicy(policy: TaxPolicy): boolean {
    const player = this.getPlayer();
    if (!player || !player.alive) return false;
    if (player.taxPolicy === policy) return true;
    const def = TAX_POLICY_DEFS[policy];
    if (!def) return false;
    player.taxPolicy = policy;
    this.econRatesDirty = true;
    sfx.playBuild();
    this.pushEvent(`Kebijakan Pajak diubah ke ${def.name} (${def.desc}).`, 'info');
    return true;
  }

  public investEconomy(nationId: number): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return false;
    const currentDev = nation.economyDevLevel ?? 0;
    const cost = getInvestEconomyCost(currentDev, nation.tilesCount);
    if (nation.gold < cost) {
      if (nation.isPlayer) {
        this.pushEvent(`Emas kurang untuk Investasi Ekonomi (butuh ${Math.round(cost / 1000)}K).`, 'info');
      }
      return false;
    }
    nation.gold -= cost;
    nation.economyDevLevel = currentDev + 1;
    nation.stability = Math.min(100, nation.stability + 3);
    nation.maxPop += 4500;
    this.econRatesDirty = true;
    if (nation.isPlayer) {
      sfx.playBuild();
      this.pushEvent(
        `Investasi Ekonomi Lv.${nation.economyDevLevel} selesai (+6% pajak, +4.5K Kapasitas Populasi)!`,
        'alliance'
      );
    }
    return true;
  }

  public setGovernment(nationId: number, gov: GovernmentType): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return false;
    const def = GOVERNMENT_DEFS[gov];
    if (!def) return false;
    if ((nation.government ?? 'republic') === gov) return true;
    const cost = this.simTime < 15 ? 0 : def.switchCost;
    if (nation.gold < cost) {
      if (nation.isPlayer) {
        this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk reformasi menjadi ${def.name}.`, 'info');
      }
      return false;
    }
    nation.gold -= cost;
    nation.government = gov;
    this.econRatesDirty = true;
    if (nation.isPlayer) {
      sfx.playBuild();
      this.pushEvent(`Bentuk Pemerintahan diubah ke ${def.name}!`, 'alliance');
    }
    return true;
  }

  public hireAdvisor(nationId: number, role: AdvisorRole): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return false;
    const def = ADVISOR_DEFS[role];
    if (!def) return false;
    if (!nation.advisors) nation.advisors = {};
    const cur = nation.advisors[role];
    const nextLv = cur ? cur.level + 1 : 1;
    if (nextLv > 3) {
      if (nation.isPlayer) this.pushEvent(`${def.title} sudah mencapai Level Maksimal (Lv.3).`, 'info');
      return false;
    }
    const cost = Math.round(def.baseHireCost * (nextLv === 1 ? 1 : nextLv === 2 ? 1.8 : 2.9));
    if (nation.gold < cost) {
      if (nation.isPlayer) {
        this.pushEvent(`Emas kurang untuk melantik ${def.title} Lv.${nextLv} (butuh ${Math.round(cost / 1000)}K).`, 'info');
      }
      return false;
    }
    nation.gold -= cost;
    const advisorName = cur?.name ?? def.names[(nationId + def.role.length) % def.names.length];
    nation.advisors = {
      ...nation.advisors,
      [role]: { role, level: nextLv, name: advisorName },
    };
    this.econRatesDirty = true;
    if (nation.isPlayer) {
      sfx.playBuild();
      this.pushEvent(`${def.title} "${advisorName}" dilantik ke Lv.${nextLv}!`, 'alliance');
    }
    return true;
  }

  public unlockLegacy(nationId: number, legacyId: LegacyId): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return false;
    const def = LEGACY_DEFS.find((l) => l.id === legacyId);
    if (!def) return false;
    if (!nation.legacies) nation.legacies = [];
    if (nation.legacies.includes(legacyId)) return false;
    if (nation.gold < def.cost) {
      if (nation.isPlayer) {
        this.pushEvent(`Butuh ${Math.round(def.cost / 1000)}K emas untuk Warisan "${def.name}".`, 'info');
      }
      return false;
    }
    nation.gold -= def.cost;
    nation.legacies = [...nation.legacies, legacyId];
    this.econRatesDirty = true;
    if (nation.isPlayer) {
      sfx.playBuild();
      this.pushEvent(`Warisan Negara aktif: ${def.name} (${def.summary})!`, 'alliance');
    }
    return true;
  }

  public investProvinceEconomy(nationId: number, gx: number, gy: number): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return false;
    if (gx < 0 || gx >= this.gridW || gy < 0 || gy >= this.gridH) return false;
    const pId = this.provinceGrid[gy * this.gridW + gx];
    if (pId <= 0 || pId > this.map.provinceCount) return false;
    const ctrl = this.provinceController[pId];
    const tileOwner = this.ownerGrid[gy * this.gridW + gx];
    if (ctrl !== nationId && tileOwner !== nationId) {
      if (nation.isPlayer) this.pushEvent('Provinsi ini belum dikuasai sepenuhnya oleh negaramu!', 'info');
      return false;
    }
    const lv = this.provinceEconomyLv[pId] ?? 0;
    if (lv >= 8) {
      if (nation.isPlayer) this.pushEvent('Ekonomi provinsi ini sudah Level Maksimal!', 'info');
      return false;
    }
    const cost = getProvinceUpgradeCost('economy', lv, this.map.provinceBaseTax[pId]);
    if (nation.gold < cost) {
      if (nation.isPlayer) this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk Investasi Provinsi.`, 'info');
      return false;
    }
    nation.gold -= cost;
    this.provinceEconomyLv[pId] = lv + 1;
    this.provinceUnrest[pId] = Math.max(0, (this.provinceUnrest[pId] ?? 0) - 8);
    if (ctrl === nationId && nationId < MAX_NATION_SLOTS) {
      this.nationProvinceTaxSum[nationId] += 1.45;
    }
    if (nation.isPlayer) {
      sfx.playBuild();
      const pName = this.map.provinceNames[pId] ?? `Provinsi ${pId}`;
      this.pushEvent(`Ekonomi ${pName} naik ke Lv.${lv + 1} (+Pajak & +Stabilitas)!`, 'alliance');
    }
    return true;
  }

  public investProvinceManpower(nationId: number, gx: number, gy: number): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return false;
    if (gx < 0 || gx >= this.gridW || gy < 0 || gy >= this.gridH) return false;
    const pId = this.provinceGrid[gy * this.gridW + gx];
    if (pId <= 0 || pId > this.map.provinceCount) return false;
    const ctrl = this.provinceController[pId];
    const tileOwner = this.ownerGrid[gy * this.gridW + gx];
    if (ctrl !== nationId && tileOwner !== nationId) {
      if (nation.isPlayer) this.pushEvent('Provinsi ini belum dikuasai oleh negaramu!', 'info');
      return false;
    }
    const lv = this.provinceManpowerLv[pId] ?? 0;
    if (lv >= 8) {
      if (nation.isPlayer) this.pushEvent('Rekrutmen provinsi ini sudah Level Maksimal!', 'info');
      return false;
    }
    const cost = getProvinceUpgradeCost('manpower', lv, this.map.provinceBaseTax[pId]);
    if (nation.gold < cost) {
      if (nation.isPlayer) this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk Rekrutmen Provinsi.`, 'info');
      return false;
    }
    nation.gold -= cost;
    this.provinceManpowerLv[pId] = lv + 1;
    nation.maxPop += 3_200;
    nation.troops = Math.min(nation.maxPop * 1.15, nation.troops + 1_100);
    if (nation.isPlayer) {
      sfx.playBuild();
      const pName = this.map.provinceNames[pId] ?? `Provinsi ${pId}`;
      this.pushEvent(`Basis Rekrutmen ${pName} Lv.${lv + 1} selesai (+1.1K Pasukan & +3.2K Populasi)!`, 'alliance');
    }
    return true;
  }

  public fortifyProvince(nationId: number, gx: number, gy: number): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return false;
    if (gx < 0 || gx >= this.gridW || gy < 0 || gy >= this.gridH) return false;
    const pId = this.provinceGrid[gy * this.gridW + gx];
    if (pId <= 0 || pId > this.map.provinceCount) return false;
    const ctrl = this.provinceController[pId];
    const tileOwner = this.ownerGrid[gy * this.gridW + gx];
    if (ctrl !== nationId && tileOwner !== nationId) {
      if (nation.isPlayer) this.pushEvent('Harus menguasai provinsi untuk membentenginya!', 'info');
      return false;
    }
    const lv = this.provinceFortLv[pId] ?? 0;
    if (lv >= 5) {
      if (nation.isPlayer) this.pushEvent('Benteng provinsi sudah Level Maksimal (Lv.5)!', 'info');
      return false;
    }
    const cost = getProvinceUpgradeCost('fort', lv, this.map.provinceBaseTax[pId]);
    if (nation.gold < cost) {
      if (nation.isPlayer) this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk Benteng Provinsi.`, 'info');
      return false;
    }
    nation.gold -= cost;
    this.provinceFortLv[pId] = lv + 1;
    if (nation.isPlayer) {
      sfx.playBuild();
      const pName = this.map.provinceNames[pId] ?? `Provinsi ${pId}`;
      this.pushEvent(`Benteng Provinsi ${pName} Lv.${lv + 1} berdiri (+${(lv + 1) * 18}% Pertahanan)!`, 'alliance');
    }
    return true;
  }

  public assimilateProvince(nationId: number, gx: number, gy: number): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return false;
    if (gx < 0 || gx >= this.gridW || gy < 0 || gy >= this.gridH) return false;
    const pId = this.provinceGrid[gy * this.gridW + gx];
    if (pId <= 0 || pId > this.map.provinceCount) return false;
    const ctrl = this.provinceController[pId];
    const tileOwner = this.ownerGrid[gy * this.gridW + gx];
    if (ctrl !== nationId && tileOwner !== nationId) {
      if (nation.isPlayer) this.pushEvent('Provinsi belum dikuasai oleh negaramu!', 'info');
      return false;
    }
    const curUnrest = this.provinceUnrest[pId] ?? 0;
    if (curUnrest <= 0) {
      if (nation.isPlayer) this.pushEvent('Provinsi ini sudah terasimilasi penuh (100% Inti).', 'info');
      return false;
    }
    const cost = getProvinceAssimilateCost(curUnrest, this.map.provinceBaseTax[pId]);
    if (nation.gold < cost) {
      if (nation.isPlayer) {
        this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk Asimilasi Provinsi.`, 'info');
      }
      return false;
    }
    nation.gold -= cost;
    this.provinceUnrest[pId] = 0;
    nation.stability = Math.min(100, nation.stability + 1.5);
    this.econRatesDirty = true;
    if (this.mapOverlayMode === 'development') {
      this.rebuildTerrainPixels();
    }
    if (nation.isPlayer) {
      sfx.playBuild();
      const pName = this.map.provinceNames[pId] ?? `Provinsi ${pId}`;
      this.pushEvent(`Asimilasi ${pName} selesai — menjadi Provinsi Inti (100% stabil)!`, 'alliance');
    }
    return true;
  }

  public buildInProvince(nationId: number, type: BuildingType, provinceId: number): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return false;
    if (provinceId <= 0 || provinceId > this.map.provinceCount) return false;

    const x0 = this.provinceMinX[provinceId];
    const x1 = this.provinceMaxX[provinceId];
    const y0 = this.provinceMinY[provinceId];
    const y1 = this.provinceMaxY[provinceId];
    let existingInProv = 0;
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (b.x >= x0 && b.x <= x1 && b.y >= y0 && b.y <= y1) {
        if (this.provinceGrid[b.y * this.gridW + b.x] === provinceId) existingInProv++;
      }
    }
    const econLv = this.provinceEconomyLv?.[provinceId] ?? 0;
    const maxSlots = getProvinceMaxSlots(econLv, this.map.provinceBaseTax[provinceId]);
    if (existingInProv >= maxSlots) {
      if (nation.isPlayer) {
        this.pushEvent(
          `Slot bangunan provinsi penuh (${existingInProv}/${maxSlots}). Naikkan Ekonomi Provinsi untuk membuka slot baru!`,
          'info'
        );
      }
      return false;
    }

    let bestX = -1;
    let bestY = -1;
    let bestScore = -1;
    let lastReason = 'Tidak ada petak yang memenuhi syarat di provinsi ini';

    for (let y = y0; y <= y1; y++) {
      const row = y * this.gridW;
      for (let x = x0; x <= x1; x++) {
        const idx = row + x;
        if (this.provinceGrid[idx] !== provinceId || this.ownerGrid[idx] !== nationId) continue;
        const chk = this.canBuildAt(nationId, type, x, y, 3);
        if (!chk.ok) {
          if (chk.reason) lastReason = chk.reason;
          continue;
        }
        const syn = calculateBuildingSynergy({
          buildingType: type,
          biome: this.map.biome[idx] as BiomeType,
          terrain: this.map.terrain[idx] as TerrainType,
          resource: this.map.resource[idx] as ResourceType,
          isCoast: this.map.isCoast[idx] === 1,
          mapId: this.config.mapId,
          nx: x / this.gridW,
          ny: y / this.gridH,
        });
        const cx = this.provinceCenterX[provinceId] ?? x;
        const cy = this.provinceCenterY[provinceId] ?? y;
        const centerDist = Math.abs(x - cx) + Math.abs(y - cy);
        const score = syn.totalEfficiencyPct * 10 - centerDist * 0.1;
        if (score > bestScore) {
          bestScore = score;
          bestX = x;
          bestY = y;
        }
      }
    }

    if (bestX < 0 || bestY < 0) {
      if (nation.isPlayer) this.pushEvent(lastReason, 'info');
      return false;
    }

    return this.placeBuilding(nationId, type, bestX, bestY, 3);
  }

  public enactLaw(nationId: number, lawId: NationalLawId): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return false;
    const def = LAW_DEF_BY_ID[lawId];
    if (!def) return false;
    if (!nation.laws) nation.laws = { ...DEFAULT_NATION_LAWS };
    if (nation.laws[def.category] === lawId) return true;
    const cost = this.simTime < 10 ? 0 : def.cost;
    if (nation.gold < cost) {
      if (nation.isPlayer) {
        this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk mengesahkan ${def.name}.`, 'info');
      }
      return false;
    }
    nation.gold -= cost;
    nation.laws = { ...nation.laws, [def.category]: lawId };
    this.econRatesDirty = true;
    if (nation.isPlayer) {
      sfx.playBuild();
      this.pushEvent(`Hukum Nasional disahkan: ${def.name} (${def.summary})!`, 'alliance');
    }
    return true;
  }

  public recruitGeneral(nationId: number, spec: GeneralSpec = 'attack'): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return false;
    if (!nation.generals) nation.generals = [];
    if (nation.generals.length >= 3) {
      if (nation.isPlayer) this.pushEvent('Maksimal 3 Jenderal Aktif per negara! Promosikan jenderal yang ada.', 'info');
      return false;
    }
    const def = GENERAL_SPEC_DEFS[spec];
    if (!def) return false;
    const cost = getRecruitGeneralCost(nation.generals.length);
    if (nation.gold < cost) {
      if (nation.isPlayer) {
        this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk merekrut ${def.title}.`, 'info');
      }
      return false;
    }
    nation.gold -= cost;
    const usedNames = new Set(nation.generals.map((g) => g.name));
    const genName = def.names.find((nm) => !usedNames.has(nm)) ?? `${def.title} #${nation.generals.length + 1}`;
    const newGen: NationGeneral = {
      id: this.getId(),
      name: genName,
      spec,
      level: 1,
      attackBonusPct: def.baseAttackPct,
      defenseBonusPct: def.baseDefensePct,
      speedBonusPct: def.baseSpeedPct,
    };
    nation.generals = [...nation.generals, newGen];
    this.econRatesDirty = true;
    if (nation.isPlayer) {
      sfx.playBuild();
      this.pushEvent(`Jenderal ${genName} (${def.title} Lv.1) dilantik memimpin medan perang!`, 'alliance');
    }
    return true;
  }

  public promoteGeneral(nationId: number, generalId: number): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive || !nation.generals) return false;
    const idx = nation.generals.findIndex((g) => g.id === generalId);
    if (idx < 0) return false;
    const cur = nation.generals[idx];
    if (cur.level >= 3) {
      if (nation.isPlayer) this.pushEvent(`Jenderal ${cur.name} sudah Bintang 3 (Maksimal).`, 'info');
      return false;
    }
    const cost = getPromoteGeneralCost(cur.level);
    if (nation.gold < cost) {
      if (nation.isPlayer) {
        this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk promosi ${cur.name}.`, 'info');
      }
      return false;
    }
    nation.gold -= cost;
    const def = GENERAL_SPEC_DEFS[cur.spec];
    const nextLv = cur.level + 1;
    const promoted: NationGeneral = {
      ...cur,
      level: nextLv,
      attackBonusPct: Math.round(def.baseAttackPct * (1 + (nextLv - 1) * 0.55)),
      defenseBonusPct: Math.round(def.baseDefensePct * (1 + (nextLv - 1) * 0.55)),
      speedBonusPct: Math.round(def.baseSpeedPct * (1 + (nextLv - 1) * 0.5)),
    };
    nation.generals = nation.generals.map((g, i) => (i === idx ? promoted : g));
    this.econRatesDirty = true;
    if (nation.isPlayer) {
      sfx.playBuild();
      this.pushEvent(`Jenderal ${cur.name} dipromosikan menjadi Bintang ${nextLv}!`, 'alliance');
    }
    return true;
  }

  public sendUltimatum(fromId: number, toId: number): boolean {
    const from = this.getNation(fromId);
    const to = this.getNation(toId);
    if (!from || !to || !from.alive || !to.alive || fromId === toId) return false;
    if (this.areDiplomaticFriends(fromId, toId) || this.getTruceRemaining(fromId, toId) > 0) {
      if (from.isPlayer) this.pushEvent('Tidak bisa mengirim Ultimatum ke sekutu atau saat gencatan senjata!', 'info');
      return false;
    }
    const cost = 30_000;
    if (from.gold < cost) {
      if (from.isPlayer) this.pushEvent('Butuh 30K emas untuk mengirim Ultimatum Diplomatik.', 'info');
      return false;
    }
    from.gold -= cost;
    this.adjustRelation(fromId, toId, -45);
    const overwhelminglyStrong = from.troops >= to.troops * 2.1 && from.tilesCount >= to.tilesCount * 1.8;

    if (!to.isPlayer && overwhelminglyStrong && to.tilesCount <= Math.max(85, from.tilesCount * 0.45)) {
      to.vassalOf = fromId;
      this.truceMatrix[(fromId << NATION_SHIFT) | toId] = this.simTime + 45;
      this.truceMatrix[(toId << NATION_SHIFT) | fromId] = this.simTime + 45;
      from.aggressiveExpansion = Math.min(100, (from.aggressiveExpansion ?? 0) + 9);
      if (from.isPlayer) {
        sfx.playAlliance();
        this.pushEvent(
          `Ultimatum berhasil! ${to.name} gentar melihat kekuatanmu dan menyerah menjadi Negara Boneka!`,
          'alliance'
        );
      }
      return true;
    }

    // Rejected ultimatum triggers open hostility / border skirmish
    this.aiHostility.set(fromId < toId ? `${fromId}-${toId}` : `${toId}-${fromId}`, this.simTime);
    from.aggressiveExpansion = Math.min(100, (from.aggressiveExpansion ?? 0) + 4);
    if (from.isPlayer) {
      this.pushEvent(
        `${to.name} menolak Ultimatum! Kekuatanmu belum cukup mutlak (>2.1x pasukan) — status Perang Terbuka!`,
        'war'
      );
    }
    return true;
  }

  private runLengthEncode(arr: Uint16Array): number[] {
    const out: number[] = [];
    if (arr.length === 0) return out;
    let cur = arr[0];
    let count = 1;
    for (let i = 1; i < arr.length; i++) {
      if (arr[i] === cur) {
        count++;
      } else {
        out.push(cur, count);
        cur = arr[i];
        count = 1;
      }
    }
    out.push(cur, count);
    return out;
  }

  private runLengthDecode(rle: number[], target: Uint16Array) {
    let idx = 0;
    for (let i = 0; i + 1 < rle.length && idx < target.length; i += 2) {
      const val = rle[i];
      const end = Math.min(target.length, idx + rle[i + 1]);
      target.fill(val, idx, end);
      idx = end;
    }
  }

  public getSaveSlotSummaries(): SaveSlotSummary[] {
    if (this.cachedSaveSlots) return this.cachedSaveSlots;
    const slots: SaveSlotSummary[] = [];
    for (let s = 1; s <= 3; s++) {
      if (typeof localStorage === 'undefined') {
        slots.push({ slot: s, occupied: false });
        continue;
      }
      try {
        const raw = localStorage.getItem(`${SAVE_KEY_PREFIX}${s}`);
        if (!raw) {
          slots.push({ slot: s, occupied: false });
        } else {
          const parsed = JSON.parse(raw);
          slots.push({
            slot: s,
            occupied: true,
            playerName: parsed.playerName ?? 'Negara',
            mapId: parsed.config?.mapId ?? 'world',
            simTime: parsed.simTime ?? 0,
            landPct: parsed.playerLandPct ?? 0,
            savedAt: parsed.savedAt ?? Date.now(),
          });
        }
      } catch {
        slots.push({ slot: s, occupied: false });
      }
    }
    this.cachedSaveSlots = slots;
    return slots;
  }

  private buildSavePayload() {
    const player = this.getPlayer();
    if (!player) return null;
    const alliesPairs: number[] = [];
    const relEntries: number[] = [];
    const tradePairs: number[] = [];
    const truceEntries: number[] = [];
    const ids = this.nations.filter((n) => n.alive).map((n) => n.id);
    for (let i = 0; i < ids.length; i++) {
      const a = ids[i];
      const base = a << NATION_SHIFT;
      for (let j = i + 1; j < ids.length; j++) {
        const b = ids[j];
        const k = base | b;
        if (this.allyMatrix[k] === 1) alliesPairs.push(a, b);
        if (this.tradeMatrix[k] === 1) tradePairs.push(a, b);
        if (this.relationMatrix[k] !== 0) relEntries.push(a, b, this.relationMatrix[k]);
        if (this.truceMatrix[k] > this.simTime) truceEntries.push(a, b, this.truceMatrix[k]);
      }
    }

    return {
      v: 1,
      savedAt: Date.now(),
      playerName: player.name,
      playerLandPct: this.map.totalLandTiles > 0 ? (player.tilesCount / this.map.totalLandTiles) * 100 : 0,
      config: this.config,
      mapSeed: this.activeMapSeed,
      simTime: this.simTime,
      year: this.year,
      season: this.season,
      nextId: this.nextId,
      nationsConquered: this.nationsConquered,
      peakLandPct: this.peakLandPct,
      unitMode: this.unitMode,
      mapOverlayMode: this.mapOverlayMode,
      autoCommand: this.autoCommand,
      nations: this.nations,
      buildings: this.buildings,
      provUpgrades: (() => {
        const out: number[] = [];
        const pCount = this.map.provinceCount;
        for (let p = 1; p <= pCount; p++) {
          const e = this.provinceEconomyLv[p] ?? 0;
          const m = this.provinceManpowerLv[p] ?? 0;
          const f = this.provinceFortLv[p] ?? 0;
          const u = this.provinceUnrest[p] ?? 0;
          if (e > 0 || m > 0 || f > 0 || u > 0) {
            out.push(p, e, m, f, u);
          }
        }
        return out;
      })(),
      ownerRle: this.runLengthEncode(this.ownerGrid),
      alliesPairs,
      tradePairs,
      relEntries,
      truceEntries,
    };
  }

  public exportSaveJson(): string | null {
    try {
      const payload = this.buildSavePayload();
      if (!payload) return null;
      return JSON.stringify(payload);
    } catch {
      return null;
    }
  }

  public importSaveJson(raw: string): boolean {
    try {
      const data = JSON.parse(raw);
      return this.applySavePayload(data, 'Backup JSON berhasil dimuat!');
    } catch {
      return false;
    }
  }

  public saveToSlot(slot: 1 | 2 | 3): boolean {
    if (typeof localStorage === 'undefined') return false;
    try {
      const payload = this.buildSavePayload();
      if (!payload) return false;
      localStorage.setItem(`${SAVE_KEY_PREFIX}${slot}`, JSON.stringify(payload));
      this.cachedSaveSlots = null;
      this.pushEvent(`Permainan disimpan ke Slot #${slot}.`, 'alliance');
      return true;
    } catch {
      this.pushEvent(`Gagal menyimpan ke Slot #${slot}.`, 'war');
      return false;
    }
  }

  public loadFromSlot(slot: 1 | 2 | 3): boolean {
    if (typeof localStorage === 'undefined') return false;
    try {
      const raw = localStorage.getItem(`${SAVE_KEY_PREFIX}${slot}`);
      if (!raw) return false;
      const data = JSON.parse(raw);
      return this.applySavePayload(data, `Slot #${slot} berhasil dimuat!`);
    } catch {
      return false;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private applySavePayload(data: any, toastText: string): boolean {
    try {
      if (!data || !data.config || !Array.isArray(data.ownerRle)) return false;

      this.config = { ...data.config };
      this.activeMapSeed = data.mapSeed ?? 4201;
      this.rng = createRng(this.activeMapSeed);
      this.map = generateMap(this.config.mapId, this.activeMapSeed);
      this.resizeEngineBuffers(this.map.width, this.map.height);

      this.ownerGrid.fill(0);
      this.lastTakenFromGrid.fill(0);
      this.falloutGrid.fill(0);
      this.runLengthDecode(data.ownerRle, this.ownerGrid);

      this.nations = (data.nations ?? []).map((n: Nation) => ({
        ...n,
        taxPolicy: n.taxPolicy ?? 'balanced',
        economyDevLevel: n.economyDevLevel ?? 0,
        popGrowthPerSec: n.popGrowthPerSec ?? 0,
        government: n.government ?? 'republic',
        advisors: n.advisors ?? {},
        laws: n.laws ?? { ...DEFAULT_NATION_LAWS },
        generals: n.generals ?? [],
        legacies: n.legacies ?? [],
        aggressiveExpansion: n.aggressiveExpansion ?? 0,
      }));
      this.nationById = [];
      this.nationTechMask.fill(0);
      this.nationTechLen.fill(0);
      for (const n of this.nations) {
        this.nationById[n.id] = n;
        this.syncTechMask(n);
      }
      this.cachedSaveSlots = null;
      this.econRatesDirty = true;
      this.econRatesTimer = 0;
      this.buildings = data.buildings ?? [];
      this.attacks = [];
      this.combatUnits = [];
      this.navalUnits = [];
      this.missiles = [];
      this.effects = [];
      this.events = [];
      this.recentBattles = [];
      this.warDamageMap.clear();
      this.activeFalloutCells.clear();

      this.allyMatrix.fill(0);
      this.tradeMatrix.fill(0);
      this.napMatrix.fill(0);
      this.militaryAccessMatrix.fill(0);
      this.guaranteeMatrix.fill(0);
      this.embargoMatrix.fill(0);
      this.claimMatrix.fill(0);
      this.defensePactMatrix.fill(0);
      this.freeTariffMatrix.fill(0);
      this.supportIndepMatrix.fill(0);
      this.tributeCooldown.fill(0);
      this.relationMatrix.fill(0);
      this.truceMatrix.fill(0);
      const ap = data.alliesPairs ?? [];
      for (let i = 0; i + 1 < ap.length; i += 2) {
        this.allyMatrix[(ap[i] << NATION_SHIFT) | ap[i + 1]] = 1;
        this.allyMatrix[(ap[i + 1] << NATION_SHIFT) | ap[i]] = 1;
      }
      const tp = data.tradePairs ?? [];
      for (let i = 0; i + 1 < tp.length; i += 2) {
        this.tradeMatrix[(tp[i] << NATION_SHIFT) | tp[i + 1]] = 1;
        this.tradeMatrix[(tp[i + 1] << NATION_SHIFT) | tp[i]] = 1;
      }
      this.tradeMatrixDirty = true;
      const re = data.relEntries ?? [];
      for (let i = 0; i + 2 < re.length; i += 3) {
        this.relationMatrix[(re[i] << NATION_SHIFT) | re[i + 1]] = re[i + 2];
        this.relationMatrix[(re[i + 1] << NATION_SHIFT) | re[i]] = re[i + 2];
      }
      const te = data.truceEntries ?? [];
      for (let i = 0; i + 2 < te.length; i += 3) {
        this.truceMatrix[(te[i] << NATION_SHIFT) | te[i + 1]] = te[i + 2];
        this.truceMatrix[(te[i + 1] << NATION_SHIFT) | te[i]] = te[i + 2];
      }

      this.localPlayerId = this.config.localPlayerId ?? 1;
      this.humanNationIds = new Set<number>([this.localPlayerId]);
      for (const n of this.nations) {
        if (n.isPlayer) this.humanNationIds.add(n.id);
      }
      this.simTime = data.simTime ?? 0;
      this.year = 1444 + Math.floor(this.simTime / 168);
      this.season = SEASON_ORDER[Math.floor((this.simTime % 168) / 42) % 4];
      this.seasonTimer = this.simTime % 42;
      this.activeWorldEvents = [];
      this.nextWorldEventAt = this.simTime + 28;
      this.nextZombieOutbreakAt = this.simTime + 72;
      this.nextId = data.nextId ?? 100;
      this.nationsConquered = data.nationsConquered ?? 0;
      this.peakLandPct = data.peakLandPct ?? 0;
      this.unitMode = data.unitMode ?? 'combined';
      this.mapOverlayMode = data.mapOverlayMode ?? 'political';
      this.autoCommand = !!data.autoCommand;
      this.phase = 'playing';
      this.initProvinceState();
      const pu = data.provUpgrades;
      if (Array.isArray(pu)) {
        for (let i = 0; i + 4 < pu.length; i += 5) {
          const pId = pu[i];
          if (pId > 0 && pId <= this.map.provinceCount) {
            this.provinceEconomyLv[pId] = pu[i + 1] ?? 0;
            this.provinceManpowerLv[pId] = pu[i + 2] ?? 0;
            this.provinceFortLv[pId] = pu[i + 3] ?? 0;
            this.provinceUnrest[pId] = pu[i + 4] ?? 0;
          }
        }
      }
      this.initNavGrid();
      this.refreshTightBoundingBoxes();
      this.updateDynamicProvinces(true);
      this.rebuildTerrainPixels();
      this.pushEvent(toastText, 'alliance');
      return true;
    } catch {
      return false;
    }
  }

  public consumeDirtyRect(): { full: boolean; x: number; y: number; w: number; h: number } | null {
    if (this.dirtyFull) {
      this.dirtyFull = false;
      this.dirtyChunks.fill(0);
      this.dirtyMinX = this.gridW;
      this.dirtyMaxX = -1;
      this.dirtyMinY = this.gridH;
      this.dirtyMaxY = -1;
      return { full: true, x: 0, y: 0, w: this.gridW, h: this.gridH };
    }
    if (this.dirtyMaxX < this.dirtyMinX || this.dirtyMaxY < this.dirtyMinY) {
      return null;
    }
    const x = Math.max(0, this.dirtyMinX);
    const y = Math.max(0, this.dirtyMinY);
    const w = Math.min(this.gridW - x, this.dirtyMaxX - x + 1);
    const h = Math.min(this.gridH - y, this.dirtyMaxY - y + 1);
    this.dirtyChunks.fill(0);
    this.dirtyMinX = this.gridW;
    this.dirtyMaxX = -1;
    this.dirtyMinY = this.gridH;
    this.dirtyMaxY = -1;
    return { full: false, x, y, w, h };
  }

  public consumeDirtyChunks(): {
    full: boolean;
    chunks: Array<{ x: number; y: number; w: number; h: number }>;
    minX: number;
    minY: number;
    w: number;
    h: number;
  } | null {
    if (this.dirtyFull) {
      this.dirtyFull = false;
      this.dirtyChunks.fill(0);
      this.dirtyMinX = this.gridW;
      this.dirtyMaxX = -1;
      this.dirtyMinY = this.gridH;
      this.dirtyMaxY = -1;
      return { full: true, chunks: [], minX: 0, minY: 0, w: this.gridW, h: this.gridH };
    }
    if (this.dirtyMaxX < this.dirtyMinX || this.dirtyMaxY < this.dirtyMinY) {
      return null;
    }
    const minX = Math.max(0, this.dirtyMinX);
    const minY = Math.max(0, this.dirtyMinY);
    const rectW = Math.min(this.gridW - minX, this.dirtyMaxX - minX + 1);
    const rectH = Math.min(this.gridH - minY, this.dirtyMaxY - minY + 1);
    const chunks: Array<{ x: number; y: number; w: number; h: number }> = [];
    const cMinX = Math.max(0, minX >> 6);
    const cMaxX = Math.min(this.chunkCols - 1, this.dirtyMaxX >> 6);
    const cMinY = Math.max(0, minY >> 6);
    const cMaxY = Math.min(this.chunkRows - 1, this.dirtyMaxY >> 6);
    for (let cy = cMinY; cy <= cMaxY; cy++) {
      const rowOff = cy * this.chunkCols;
      const py = cy * CHUNK_SIZE;
      const ph = Math.min(CHUNK_SIZE, this.gridH - py);
      for (let cx = cMinX; cx <= cMaxX; cx++) {
        if (this.dirtyChunks[rowOff + cx] === 1) {
          this.dirtyChunks[rowOff + cx] = 0;
          const px = cx * CHUNK_SIZE;
          chunks.push({
            x: px,
            y: py,
            w: Math.min(CHUNK_SIZE, this.gridW - px),
            h: ph,
          });
        }
      }
    }
    this.dirtyMinX = this.gridW;
    this.dirtyMaxX = -1;
    this.dirtyMinY = this.gridH;
    this.dirtyMaxY = -1;
    return chunks.length > 0 ? { full: false, chunks, minX, minY, w: rectW, h: rectH } : null;
  }

  private markPixelDirty(x: number, y: number) {
    if (this.dirtyFull) return;
    if (x < this.dirtyMinX) this.dirtyMinX = x;
    if (x > this.dirtyMaxX) this.dirtyMaxX = x;
    if (y < this.dirtyMinY) this.dirtyMinY = y;
    if (y > this.dirtyMaxY) this.dirtyMaxY = y;
    this.dirtyChunks[(y >> 6) * this.chunkCols + (x >> 6)] = 1;
  }

  private initNavGrid() {
    this.navPassable.fill(0);
    this.waterRegionGrid.fill(0);
    this.waterRegionSizes.fill(0);
    const terrain = this.map.terrain;

    for (let ny = 0; ny < this.navH; ny++) {
      const gy0 = ny * NAV_SCALE;
      const gy1 = Math.min(this.gridH, gy0 + NAV_SCALE);
      for (let nx = 0; nx < this.navW; nx++) {
        const gx0 = nx * NAV_SCALE;
        const gx1 = Math.min(this.gridW, gx0 + NAV_SCALE);
        let waterCount = 0;
        let bestX = -1;
        let bestY = -1;
        let bestCenterDist = 999;
        const midX = (gx0 + gx1 - 1) * 0.5;
        const midY = (gy0 + gy1 - 1) * 0.5;
        for (let gy = gy0; gy < gy1; gy++) {
          const row = gy * this.gridW;
          for (let gx = gx0; gx < gx1; gx++) {
            if (terrain[row + gx] <= TerrainType.CoastalWater) {
              waterCount++;
              const cd = Math.abs(gx - midX) + Math.abs(gy - midY);
              if (cd < bestCenterDist) {
                bestCenterDist = cd;
                bestX = gx;
                bestY = gy;
              }
            }
          }
        }
        const ci = ny * this.navW + nx;
        if (waterCount >= 2 && bestX >= 0) {
          this.navPassable[ci] = 1;
          this.navWaterX[ci] = bestX;
          this.navWaterY[ci] = bestY;
        } else {
          this.navWaterX[ci] = -1;
          this.navWaterY[ci] = -1;
        }
      }
    }

    // Flood-fill 4-connected ocean basins into waterRegionGrid
    let regionId = 0;
    const bfsQ = this.navHeapIdx; // borrow preallocated Int32Array during init
    for (let i = 0; i < this.navCells; i++) {
      if (this.navPassable[i] !== 1 || this.waterRegionGrid[i] !== 0) continue;
      if (regionId >= 65000) break;
      regionId++;
      this.waterRegionGrid[i] = regionId;
      let head = 0;
      let tail = 0;
      bfsQ[tail++] = i;
      while (head < tail) {
        const cur = bfsQ[head++];
        this.waterRegionSizes[regionId]++;
        const cx = cur % this.navW;
        const cy = (cur - cx) / this.navW;
        if (cx > 0) {
          const ni = cur - 1;
          if (this.navPassable[ni] === 1 && this.waterRegionGrid[ni] === 0) {
            this.waterRegionGrid[ni] = regionId;
            bfsQ[tail++] = ni;
          }
        }
        if (cx < this.navW - 1) {
          const ni = cur + 1;
          if (this.navPassable[ni] === 1 && this.waterRegionGrid[ni] === 0) {
            this.waterRegionGrid[ni] = regionId;
            bfsQ[tail++] = ni;
          }
        }
        if (cy > 0) {
          const ni = cur - this.navW;
          if (this.navPassable[ni] === 1 && this.waterRegionGrid[ni] === 0) {
            this.waterRegionGrid[ni] = regionId;
            bfsQ[tail++] = ni;
          }
        }
        if (cy < this.navH - 1) {
          const ni = cur + this.navW;
          if (this.navPassable[ni] === 1 && this.waterRegionGrid[ni] === 0) {
            this.waterRegionGrid[ni] = regionId;
            bfsQ[tail++] = ni;
          }
        }
      }
    }
  }

  private getWaterRegionAt(gx: number, gy: number): number {
    const nx = Math.max(0, Math.min(this.navW - 1, Math.floor(gx / NAV_SCALE)));
    const ny = Math.max(0, Math.min(this.navH - 1, Math.floor(gy / NAV_SCALE)));
    const direct = this.waterRegionGrid[ny * this.navW + nx];
    if (direct > 0) return direct;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = nx + dx;
        const ty = ny + dy;
        if (tx >= 0 && tx < this.navW && ty >= 0 && ty < this.navH) {
          const reg = this.waterRegionGrid[ty * this.navW + tx];
          if (reg > 0) return reg;
        }
      }
    }
    return 0;
  }

  private findAdjacentWater(
    gx: number,
    gy: number,
    targetX?: number,
    targetY?: number,
    requiredRegionId = 0,
    maxRadius = 10
  ): { x: number; y: number; regionId: number } | null {
    const cx = Math.max(0, Math.min(this.gridW - 1, Math.round(gx)));
    const cy = Math.max(0, Math.min(this.gridH - 1, Math.round(gy)));
    const terrain = this.map.terrain;

    if (terrain[cy * this.gridW + cx] <= TerrainType.CoastalWater) {
      const reg = this.getWaterRegionAt(cx, cy);
      if (reg > 0 && (requiredRegionId === 0 || reg === requiredRegionId)) {
        return { x: cx, y: cy, regionId: reg };
      }
    }

    let bestX = -1;
    let bestY = -1;
    let bestReg = 0;
    let bestScore = Infinity;

    for (let r = 1; r <= maxRadius; r++) {
      for (let dy = -r; dy <= r; dy++) {
        const y = cy + dy;
        if (y < 0 || y >= this.gridH) continue;
        const row = y * this.gridW;
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = cx + dx;
          if (x < 0 || x >= this.gridW) continue;
          if (terrain[row + x] > TerrainType.CoastalWater) continue;
          const reg = this.getWaterRegionAt(x, y);
          if (reg === 0) continue;
          if (requiredRegionId !== 0 && reg !== requiredRegionId) continue;

          const regBonus = Math.min(30, (this.waterRegionSizes[reg] ?? 0) * 0.05);
          const distTarget =
            targetX !== undefined && targetY !== undefined
              ? Math.hypot(x - targetX, y - targetY) * 0.25
              : 0;
          const score = r * 4 + distTarget - regBonus;
          if (score < bestScore) {
            bestScore = score;
            bestX = x;
            bestY = y;
            bestReg = reg;
          }
        }
      }
      if (bestX >= 0 && r >= 2) break;
    }

    return bestX >= 0 ? { x: bestX, y: bestY, regionId: bestReg } : null;
  }

  private isLineAllWater(x0: number, y0: number, x1: number, y1: number): boolean {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(2, Math.ceil(dist * 1.1));
    const terrain = this.map.terrain;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = Math.max(0, Math.min(this.gridW - 1, Math.round(x0 + (x1 - x0) * t)));
      const y = Math.max(0, Math.min(this.gridH - 1, Math.round(y0 + (y1 - y0) * t)));
      if (terrain[y * this.gridW + x] > TerrainType.CoastalWater) {
        return false;
      }
    }
    return true;
  }

  private findWaterPath(
    startX: number,
    startY: number,
    goalX: number,
    goalY: number
  ): Array<{ x: number; y: number }> | null {
    const sWater = this.findAdjacentWater(startX, startY, goalX, goalY, 0, 8);
    if (!sWater) return null;
    const gWater = this.findAdjacentWater(goalX, goalY, sWater.x, sWater.y, sWater.regionId, 12);
    if (!gWater) return null;

    if (this.isLineAllWater(sWater.x, sWater.y, gWater.x, gWater.y)) {
      return [{ x: gWater.x, y: gWater.y }];
    }

    const sNx = Math.max(0, Math.min(this.navW - 1, Math.floor(sWater.x / NAV_SCALE)));
    const sNy = Math.max(0, Math.min(this.navH - 1, Math.floor(sWater.y / NAV_SCALE)));
    const gNx = Math.max(0, Math.min(this.navW - 1, Math.floor(gWater.x / NAV_SCALE)));
    const gNy = Math.max(0, Math.min(this.navH - 1, Math.floor(gWater.y / NAV_SCALE)));

    let startCell = sNy * this.navW + sNx;
    let goalCell = gNy * this.navW + gNx;
    if (this.navPassable[startCell] !== 1) {
      let foundStart = false;
      for (let r = 1; r <= 3 && !foundStart; r++) {
        for (let dy = -r; dy <= r && !foundStart; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const tx = sNx + dx;
            const ty = sNy + dy;
            if (tx >= 0 && tx < this.navW && ty >= 0 && ty < this.navH) {
              const ci = ty * this.navW + tx;
              if (this.navPassable[ci] === 1 && this.waterRegionGrid[ci] === sWater.regionId) {
                startCell = ci;
                foundStart = true;
                break;
              }
            }
          }
        }
      }
      if (!foundStart) {
        for (let r = 1; r <= 2 && !foundStart; r++) {
          for (let dy = -r; dy <= r && !foundStart; dy++) {
            for (let dx = -r; dx <= r; dx++) {
              const tx = sNx + dx;
              const ty = sNy + dy;
              if (tx >= 0 && tx < this.navW && ty >= 0 && ty < this.navH) {
                const ci = ty * this.navW + tx;
                if (this.navPassable[ci] === 1) {
                  startCell = ci;
                  foundStart = true;
                  break;
                }
              }
            }
          }
        }
      }
    }
    if (this.navPassable[goalCell] !== 1) {
      let foundGoal = false;
      for (let r = 1; r <= 3 && !foundGoal; r++) {
        for (let dy = -r; dy <= r && !foundGoal; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const tx = gNx + dx;
            const ty = gNy + dy;
            if (tx >= 0 && tx < this.navW && ty >= 0 && ty < this.navH) {
              const ci = ty * this.navW + tx;
              if (this.navPassable[ci] === 1 && this.waterRegionGrid[ci] === gWater.regionId) {
                goalCell = ci;
                foundGoal = true;
                break;
              }
            }
          }
        }
      }
      if (!foundGoal) {
        for (let r = 1; r <= 2 && !foundGoal; r++) {
          for (let dy = -r; dy <= r && !foundGoal; dy++) {
            for (let dx = -r; dx <= r; dx++) {
              const tx = gNx + dx;
              const ty = gNy + dy;
              if (tx >= 0 && tx < this.navW && ty >= 0 && ty < this.navH) {
                const ci = ty * this.navW + tx;
                if (this.navPassable[ci] === 1) {
                  goalCell = ci;
                  foundGoal = true;
                  break;
                }
              }
            }
          }
        }
      }
    }
    if (this.navPassable[startCell] !== 1 || this.navPassable[goalCell] !== 1) return null;

    const stamp = ++this.navStampId;
    if (stamp >= 2_000_000_000) {
      this.navSeenStamp.fill(0);
      this.navClosedStamp.fill(0);
      this.navStampId = 1;
    }
    const curStamp = this.navStampId;

    let heapSize = 0;
    const pushHeap = (cellIdx: number, fVal: number) => {
      let i = heapSize++;
      this.navHeapIdx[i] = cellIdx;
      this.navHeapF[i] = fVal;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (this.navHeapF[p] <= this.navHeapF[i]) break;
        const tmpIdx = this.navHeapIdx[p];
        const tmpF = this.navHeapF[p];
        this.navHeapIdx[p] = this.navHeapIdx[i];
        this.navHeapF[p] = this.navHeapF[i];
        this.navHeapIdx[i] = tmpIdx;
        this.navHeapF[i] = tmpF;
        i = p;
      }
    };
    const popHeap = (): number => {
      const top = this.navHeapIdx[0];
      heapSize--;
      if (heapSize > 0) {
        this.navHeapIdx[0] = this.navHeapIdx[heapSize];
        this.navHeapF[0] = this.navHeapF[heapSize];
        let i = 0;
        while (true) {
          const l = (i << 1) + 1;
          const r = l + 1;
          let smallest = i;
          if (l < heapSize && this.navHeapF[l] < this.navHeapF[smallest]) smallest = l;
          if (r < heapSize && this.navHeapF[r] < this.navHeapF[smallest]) smallest = r;
          if (smallest === i) break;
          const tmpIdx = this.navHeapIdx[i];
          const tmpF = this.navHeapF[i];
          this.navHeapIdx[i] = this.navHeapIdx[smallest];
          this.navHeapF[i] = this.navHeapF[smallest];
          this.navHeapIdx[smallest] = tmpIdx;
          this.navHeapF[smallest] = tmpF;
          i = smallest;
        }
      }
      return top;
    };

    const gGoalX = goalCell % this.navW;
    const gGoalY = (goalCell - gGoalX) / this.navW;
    this.navSeenStamp[startCell] = curStamp;
    this.navG[startCell] = 0;
    this.navParent[startCell] = -1;
    pushHeap(startCell, Math.hypot(gGoalX - (startCell % this.navW), gGoalY - Math.floor(startCell / this.navW)));

    let found = false;
    let expanded = 0;
    const maxExpand = 18_000;
    while (heapSize > 0 && expanded < maxExpand) {
      const cur = popHeap();
      if (this.navClosedStamp[cur] === curStamp) continue;
      this.navClosedStamp[cur] = curStamp;
      if (cur === goalCell) {
        found = true;
        break;
      }
      expanded++;
      const cx = cur % this.navW;
      const cy = (cur - cx) / this.navW;
      const curG = this.navG[cur];

      for (let d = 0; d < 8; d++) {
        const dx = ASTAR_DIRS[d][0];
        const dy = ASTAR_DIRS[d][1];
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || nx >= this.navW || ny < 0 || ny >= this.navH) continue;
        const ni = ny * this.navW + nx;
        if (this.navPassable[ni] !== 1 || this.navClosedStamp[ni] === curStamp) continue;
        if (dx !== 0 && dy !== 0) {
          // Prevent diagonal cutting across land corners
          if (
            this.navPassable[cy * this.navW + nx] !== 1 ||
            this.navPassable[ny * this.navW + cx] !== 1
          ) {
            continue;
          }
        }
        const ng = curG + ASTAR_DIRS[d][2];
        if (this.navSeenStamp[ni] !== curStamp || ng < this.navG[ni]) {
          this.navSeenStamp[ni] = curStamp;
          this.navG[ni] = ng;
          this.navParent[ni] = cur;
          const adx = Math.abs(gGoalX - nx);
          const ady = Math.abs(gGoalY - ny);
          const h = adx + ady + (1.414 - 2) * Math.min(adx, ady);
          pushHeap(ni, ng + h * 1.15);
        }
      }
    }

    if (!found) return null;

    const rawPts: Array<{ x: number; y: number }> = [];
    let walk = goalCell;
    while (walk !== -1) {
      const wx = this.navWaterX[walk];
      const wy = this.navWaterY[walk];
      if (wx >= 0 && wy >= 0) {
        const prev = rawPts.length > 0 ? rawPts[rawPts.length - 1] : null;
        if (!prev || prev.x !== wx || prev.y !== wy) {
          rawPts.push({ x: wx, y: wy });
        }
      }
      if (walk === startCell) break;
      walk = this.navParent[walk];
    }
    rawPts.reverse();
    if (rawPts.length === 0) return [{ x: gWater.x, y: gWater.y }];
    rawPts[0] = { x: sWater.x, y: sWater.y };
    rawPts[rawPts.length - 1] = { x: gWater.x, y: gWater.y };

    // Greedy line-of-sight water string-pulling for smooth maritime curves
    const smoothed: Array<{ x: number; y: number }> = [];
    let anchor = 0;
    while (anchor < rawPts.length - 1) {
      let furthest = anchor + 1;
      const limit = Math.min(rawPts.length - 1, anchor + 22);
      for (let test = limit; test > anchor + 1; test--) {
        if (this.isLineAllWater(rawPts[anchor].x, rawPts[anchor].y, rawPts[test].x, rawPts[test].y)) {
          furthest = test;
          break;
        }
      }
      smoothed.push(rawPts[furthest]);
      anchor = furthest;
    }
    if (smoothed.length === 0) {
      smoothed.push({ x: gWater.x, y: gWater.y });
    }
    return smoothed;
  }

  public previewMap(config: GameConfig) {
    this.config = { ...config };
    this.phase = 'title';
    const previewSeed = config.mapSeed && config.mapSeed > 0 ? config.mapSeed >>> 0 : 4201;
    this.activeMapSeed = previewSeed;
    this.map = generateMap(config.mapId, previewSeed);
    this.resizeEngineBuffers(this.map.width, this.map.height);
    this.ownerGrid.fill(0);
    this.lastTakenFromGrid.fill(0);
    this.falloutGrid.fill(0);
    this.nations = [];
    this.nationById = [];
    this.allyMatrix.fill(0);
    this.truceMatrix.fill(0);
    this.relationMatrix.fill(0);
    this.tradeMatrix.fill(0);
    this.napMatrix.fill(0);
    this.militaryAccessMatrix.fill(0);
    this.guaranteeMatrix.fill(0);
    this.embargoMatrix.fill(0);
    this.tradeMatrixDirty = true;
    this.claimMatrix.fill(0);
    this.defensePactMatrix.fill(0);
    this.freeTariffMatrix.fill(0);
    this.supportIndepMatrix.fill(0);
    this.lastPlayerSpawnSimTime = -999;
    this.geoPolicyTimer = 0;
    this.lastAnnouncedHistoricalEraId = 'medieval';
    this.lastRevolutionSimTime = -999;
    this.tributeCooldown.fill(0);
    this.vassalCommandCooldown.fill(0);
    this.warDamageMap.clear();
    this.coastTilesCounts.fill(0);
    this.buildings = [];
    this.attacks = [];
    this.combatUnits = [];
    this.navalUnits = [];
    this.missiles = [];
    this.effects = [];
    this.events = [];
    this.recentBattles = [];
    this.activeWorldEvents = [];
    this.activeFalloutCells.clear();
    this.initProvinceState();
    this.initNavGrid();
    this.rebuildTerrainPixels();
  }

  private getId(): number {
    return this.nextId++;
  }

  public setUnitMode(mode: AttackUnitMode) {
    this.unitMode = mode;
  }

  public setPlayerDoctrine(doctrine: MilitaryDoctrine) {
    const player = this.getPlayer();
    if (!player) return;
    player.doctrine = doctrine;
    this.econRatesDirty = true;
    this.pushEvent(`Doktrin militer diubah ke ${DOCTRINE_DEFS[doctrine].name}.`, 'info');
  }

  public getTileBiome(gx: number, gy: number): BiomeType {
    if (gx < 0 || gx >= this.gridW || gy < 0 || gy >= this.gridH) return BiomeType.Ocean;
    return this.map.biome[gy * this.gridW + gx] as BiomeType;
  }

  public getTileResource(gx: number, gy: number): ResourceType {
    if (gx < 0 || gx >= this.gridW || gy < 0 || gy >= this.gridH) return ResourceType.None;
    return this.map.resource[gy * this.gridW + gx] as ResourceType;
  }

  public startNewGame(config: GameConfig, autoSpawn = false, explicitSeed?: number) {
    this.config = { ...config };
    this.localPlayerId = Math.max(1, config.localPlayerId ?? 1);
    this.humanNationIds = new Set<number>([this.localPlayerId]);
    if (config.humanPlayerNames) {
      for (const h of config.humanPlayerNames) {
        this.humanNationIds.add(h.nationId);
      }
    }
    const seed =
      explicitSeed !== undefined
        ? explicitSeed >>> 0
        : config.mapSeed && config.mapSeed > 0
          ? config.mapSeed >>> 0
          : (Date.now() ^ Math.floor(Math.random() * 99999)) >>> 0;
    this.activeMapSeed = seed;
    this.rng = createRng(seed);
    this.map = generateMap(config.mapId, seed);
    this.resizeEngineBuffers(this.map.width, this.map.height);
    this.ownerGrid.fill(0);
    this.lastTakenFromGrid.fill(0);
    this.falloutGrid.fill(0);
    this.nations = [];
    this.nationById = [];
    this.allyMatrix.fill(0);
    this.truceMatrix.fill(0);
    this.relationMatrix.fill(0);
    this.tradeMatrix.fill(0);
    this.napMatrix.fill(0);
    this.militaryAccessMatrix.fill(0);
    this.guaranteeMatrix.fill(0);
    this.embargoMatrix.fill(0);
    this.tradeMatrixDirty = true;
    this.claimMatrix.fill(0);
    this.defensePactMatrix.fill(0);
    this.freeTariffMatrix.fill(0);
    this.supportIndepMatrix.fill(0);
    this.lastPlayerSpawnSimTime = -999;
    this.geoPolicyTimer = 0;
    this.lastAnnouncedHistoricalEraId = 'medieval';
    this.lastRevolutionSimTime = -999;
    this.tributeCooldown.fill(0);
    this.vassalCommandCooldown.fill(0);
    this.warDamageMap.clear();
    this.buildings = [];
    this.attacks = [];
    this.combatUnits = [];
    this.navalUnits = [];
    this.missiles = [];
    this.effects = [];
    this.events = [];
    this.recentBattles = [];
    this.activeWorldEvents = [];
    this.aiThinkCursor = 0;
    this.aiHostility.clear();
    this.activeFalloutCells.clear();
    this.bMinX.fill(this.gridW);
    this.bMaxX.fill(-1);
    this.bMinY.fill(this.gridH);
    this.bMaxY.fill(-1);
    this.nationSumX.fill(0);
    this.nationSumY.fill(0);
    this.cityCounts.fill(0);
    this.factoryCounts.fill(0);
    this.farmCounts.fill(0);
    this.bankCounts.fill(0);
    this.barracksCounts.fill(0);
    this.refineryCounts.fill(0);
    this.portCounts.fill(0);
    this.shipyardCounts.fill(0);
    this.academyCounts.fill(0);
    this.universityCounts.fill(0);
    this.embassyCounts.fill(0);
    this.defenseCounts.fill(0);
    this.bunkerCounts.fill(0);
    this.radarCounts.fill(0);
    this.samCounts.fill(0);
    this.siloCounts.fill(0);
    this.logisticsCounts.fill(0);
    this.artilleryCounts.fill(0);
    this.intelCounts.fill(0);
    this.airbaseCounts.fill(0);
    this.arsenalCounts.fill(0);
    this.hospitalCounts.fill(0);
    this.powerplantCounts.fill(0);
    this.granaryCounts.fill(0);
    this.courtCounts.fill(0);
    this.marketCounts.fill(0);
    this.monumentCounts.fill(0);
    this.spyHqCounts.fill(0);
    this.totalBuildingCounts.fill(0);
    this.tradeCounts.fill(0);
    this.embargoCounts.fill(0);
    this.activeWarsCounts.fill(0);
    this.coastTilesCounts.fill(0);
    this.cachedLedger = [];
    this.nationTechMask.fill(0);
    this.nationTechLen.fill(0);
    this.econRatesTimer = 0;
    this.econRatesDirty = true;
    this.nationGrossGoldRate.fill(0);
    this.nationUpkeepRate.fill(0);
    this.nationTroopsRate.fill(0);
    this.nationWorkersRate.fill(0);
    this.nationProvinceGoldRate.fill(0);
    this.nationRpRate.fill(0);
    this.nationSeasonEconMult.fill(1);
    this.worldEconEventMult = 1.0;
    this.worldPopEventMult = 1.0;
    this.initProvinceState();
    this.initNavGrid();
    this.bboxRefreshTimer = 0;
    this.tradeCountsTimer = 0;
    this.autoCommand = false;
    this.autoCommandTimer = 0;
    this.simTime = 0;
    this.year = 1444;
    this.season = 'spring';
    this.seasonTimer = 0;
    this.nextWorldEventAt = 24;
    this.nextZombieOutbreakAt = config.crisisMode === 'zombie_apocalypse' ? 55 : 125;
    this.zombieTriggeredCount = 0;
    this.zombiePulseTimer = 0;
    this.nextAduDombaAt = 22;
    this.spawnTimer = 10.0;
    this.screenShake = 0;
    this.peakLandPct = 0;
    this.nationsConquered = 0;
    this.winnerName = null;
    this.winnerColor = null;
    this.lastAiNukeTime = -999;
    this.lastRevolutionTime = 12;
    this.buildingCaptureCycle = 0;
    this.claimedAmbitions.clear();
    this.scorchedProvinces.clear();
    this.coalitionTargetId = null;
    this.coalitionUntil = 0;

    const humanEntryById = new Map<number, NonNullable<GameConfig['humanPlayerNames']>[number]>();
    if (config.humanPlayerNames) {
      for (const h of config.humanPlayerNames) {
        humanEntryById.set(h.nationId, h);
      }
    }

    const p1Custom = humanEntryById.get(1);
    const playerName = (p1Custom?.name ?? config.playerName).trim() || 'Federasi Surya';
    const playerCapitalName = (p1Custom?.capitalName ?? config.playerCapitalName)?.trim() || resolveCapitalName(playerName, 1);
    const playerColor = NATION_PALETTE[(p1Custom?.colorIndex ?? config.playerColorIndex) % NATION_PALETTE.length];
    const playerNation: Nation = {
      id: 1,
      name: playerName,
      capitalName: playerCapitalName,
      isPlayer: this.localPlayerId === 1 || this.humanNationIds.has(1),
      alive: false,
      color: playerColor,
      flagId: p1Custom?.flagId || config.playerFlagId || 'garuda',
      troops: 12_000,
      workers: 8_000,
      gold: 85_000,
      maxPop: 47_000,
      troopRatio: 0.52,
      attackRatio: 0.25,
      tilesCount: 0,
      capitalX: -1,
      capitalY: -1,
      capitalRelocateCooldown: 0,
      centroidX: -1,
      centroidY: -1,
      allies: [],
      vassalOf: null,
      commonwealthId: null,
      commonwealthName: null,
      stability: 98,
      traitorUntil: 0,
      doctrine: 'balanced',
      trait: config.playerTrait ?? 'balanced',
      government: 'republic',
      advisors: {},
      laws: { ...DEFAULT_NATION_LAWS },
      generals: [],
      legacies: [],
      aggressiveExpansion: 0,
      researchPoints: 0,
      researchPerSec: 0,
      unlockedTechs: [],
      activeDecrees: {},
      eraStage: 'agrarian',
      eraProgressPct: 0,
      aiNextThink: 0,
      aiNukeCooldown: 0,
      goldPerSec: 0,
      grossGoldPerSec: 0,
      upkeepPerSec: 0,
      tradePartnersCount: 0,
      troopsPerSec: 0,
      provincesCount: 0,
      provinceGoldPerSec: 0,
      resourceSynergyPct: 0,
      buildingsTotal: 0,
      taxPolicy: 'balanced',
      economyDevLevel: 0,
      popGrowthPerSec: 0,
    };
    this.nations.push(playerNation);
    this.nationById[playerNation.id] = playerNation;

    const clampedBotCount = Math.max(1, Math.min(700, config.botCount));
    const availableColors = NATION_PALETTE.filter(
      (_, idx) => idx !== config.playerColorIndex % NATION_PALETTE.length
    );
    const shuffledNames = [...BOT_NATION_NAMES].sort(() => this.rng() - 0.5);
    const personalities: Array<Nation['aiPersonality']> = [
      'expansionist',
      'economist',
      'warmonger',
      'naval',
      'diplomat',
    ];
    const traitList: NationTrait[] = ['balanced', 'maritime', 'industrial', 'militarist', 'diplomat'];
    const cycleSuffix = ['', ' II', ' III', ' IV', ' V'];

    for (let i = 0; i < clampedBotCount; i++) {
      const id = i + 2;
      const humanSlot = humanEntryById.get(id);
      const isHumanSlot = !!humanSlot || this.humanNationIds.has(id);
      const color = humanSlot
        ? NATION_PALETTE[humanSlot.colorIndex % NATION_PALETTE.length]
        : availableColors[i % availableColors.length];
      const baseName = humanSlot ? humanSlot.name : shuffledNames[i % shuffledNames.length];
      const cycleIdx = Math.floor(i / shuffledNames.length);
      const botName = humanSlot ? baseName : `${baseName}${cycleSuffix[cycleIdx] ?? ` ${cycleIdx + 1}`}`;
      const personality = personalities[i % personalities.length];
      const botDoctrine: MilitaryDoctrine = isHumanSlot
        ? 'balanced'
        : personality === 'warmonger'
          ? 'blitzkrieg'
          : personality === 'diplomat'
            ? 'trench'
            : personality === 'economist'
              ? 'attrition'
              : 'balanced';
      const botTrait: NationTrait = isHumanSlot
        ? 'balanced'
        : personality === 'naval'
          ? 'maritime'
          : personality === 'economist'
            ? 'industrial'
            : personality === 'warmonger'
              ? 'militarist'
              : personality === 'diplomat'
                ? 'diplomat'
                : traitList[i % traitList.length];
      const bot: Nation = {
        id,
        name: botName,
        capitalName: humanSlot?.capitalName || resolveCapitalName(botName, id),
        isPlayer: isHumanSlot,
        alive: false,
        color,
        flagId: humanSlot?.flagId || assignBotFlag(baseName, i),
        troops: isHumanSlot ? 12_000 : 10_000,
        workers: isHumanSlot ? 8_000 : 7_500,
        gold: isHumanSlot ? 85_000 : 65_000,
        maxPop: isHumanSlot ? 47_000 : 43_000,
        troopRatio: isHumanSlot ? 0.52 : 0.48,
        attackRatio: isHumanSlot ? 0.25 : 0.23,
        tilesCount: 0,
        capitalX: -1,
        capitalY: -1,
        capitalRelocateCooldown: 0,
        centroidX: -1,
        centroidY: -1,
        allies: [],
        vassalOf: null,
        commonwealthId: null,
        commonwealthName: null,
        stability: isHumanSlot ? 98 : 92 + this.rng() * 8,
        traitorUntil: 0,
        aiPersonality: personality,
        doctrine: botDoctrine,
        trait: botTrait,
        government: isHumanSlot
          ? 'republic'
          : personality === 'warmonger'
            ? 'junta'
            : personality === 'economist'
              ? 'technocracy'
              : personality === 'diplomat'
                ? 'monarchy'
                : personality === 'expansionist'
                  ? 'empire'
                  : 'republic',
        advisors: {},
        laws: { ...DEFAULT_NATION_LAWS },
        generals: [],
        legacies: [],
        aggressiveExpansion: 0,
        researchPoints: 0,
        researchPerSec: 0,
        unlockedTechs: [],
        activeDecrees: {},
        eraStage: 'agrarian',
        eraProgressPct: 0,
        aiNextThink: 0.35 + (i % 24) * 0.06 + this.rng() * 0.65,
        aiNukeCooldown: 180 + this.rng() * 120,
        goldPerSec: 0,
        grossGoldPerSec: 0,
        upkeepPerSec: 0,
        tradePartnersCount: 0,
        troopsPerSec: 0,
        provincesCount: 0,
        provinceGoldPerSec: 0,
        resourceSynergyPct: 0,
        buildingsTotal: 0,
        taxPolicy: 'balanced',
        economyDevLevel: 0,
        popGrowthPerSec: 0,
      };
      this.nations.push(bot);
      this.nationById[id] = bot;
    }

    // Seed varied bilateral diplomatic relations based on national temperament
    for (let i = 0; i < this.nations.length; i++) {
      const a = this.nations[i];
      for (let j = i + 1; j < this.nations.length; j++) {
        const b = this.nations[j];
        let baseRel = Math.round((this.rng() - 0.5) * 26);
        if (a.aiPersonality === 'diplomat' || b.aiPersonality === 'diplomat') baseRel += 12;
        if (a.aiPersonality === 'warmonger' || b.aiPersonality === 'warmonger') baseRel -= 14;
        if (a.aiPersonality === 'economist' && b.aiPersonality === 'economist') baseRel += 10;
        const clamped = Math.max(-45, Math.min(45, baseRel));
        this.relationMatrix[(a.id << NATION_SHIFT) | b.id] = clamped;
        this.relationMatrix[(b.id << NATION_SHIFT) | a.id] = clamped;
      }
    }

    this.spawnAllBots();

    if (autoSpawn) {
      for (const hId of this.humanNationIds) {
        const hn = this.getNation(hId);
        if (hn && !hn.alive) this.autoSpawnNation(hn);
      }
      this.phase = 'playing';
      this.pushEvent('Pertempuran dimulai! Perluas wilayah & kuasai bioma strategis.', 'info');
    } else {
      for (const hId of this.humanNationIds) {
        if (hId !== this.localPlayerId) {
          const hn = this.getNation(hId);
          if (hn && !hn.alive) this.autoSpawnNation(hn);
        }
      }
      this.phase = 'spawning';
      this.pushEvent('Ketuk / klik daratan mana saja untuk memilih titik awal!', 'info');
    }
    this.updateDynamicProvinces(true);
    this.pixelsDirty = false;
    this.rebuildTerrainPixels();
  }

  private setTileOwner(idx: number, x: number, y: number, newOwnerId: number) {
    const prevOwnerId = this.ownerGrid[idx];
    if (prevOwnerId === newOwnerId) return;
    const isCoastCell = this.map.isCoast[idx] === 1;

    if (prevOwnerId > 0 && prevOwnerId < MAX_NATION_SLOTS) {
      if (isCoastCell && this.coastTilesCounts[prevOwnerId] > 0) {
        this.coastTilesCounts[prevOwnerId]--;
      }
      this.lastTakenFromGrid[idx] = prevOwnerId;
    }

    this.ownerGrid[idx] = newOwnerId;
    if (newOwnerId > 0 && newOwnerId < MAX_NATION_SLOTS) {
      if (isCoastCell) {
        this.coastTilesCounts[newOwnerId]++;
      }
      this.nationSumX[newOwnerId] += x;
      this.nationSumY[newOwnerId] += y;
      if (x < this.bMinX[newOwnerId]) this.bMinX[newOwnerId] = x;
      if (x > this.bMaxX[newOwnerId]) this.bMaxX[newOwnerId] = x;
      if (y < this.bMinY[newOwnerId]) this.bMinY[newOwnerId] = y;
      if (y > this.bMaxY[newOwnerId]) this.bMaxY[newOwnerId] = y;
      if (this.bRefreshActive) {
        if (x < this.bShadowMinX[newOwnerId]) this.bShadowMinX[newOwnerId] = x;
        if (x > this.bShadowMaxX[newOwnerId]) this.bShadowMaxX[newOwnerId] = x;
        if (y < this.bShadowMinY[newOwnerId]) this.bShadowMinY[newOwnerId] = y;
        if (y > this.bShadowMaxY[newOwnerId]) this.bShadowMaxY[newOwnerId] = y;
      }
    }

    const pId = this.provinceGrid[idx];
    if (pId > 0 && pId < this.provinceDirtyFlag.length) {
      this.provinceLastTouchTime[pId] = this.simTime;
      this.provinceTouchSeq[pId] = ++this.tileTouchSeq;
      if (prevOwnerId > 0 && newOwnerId > 0 && prevOwnerId !== newOwnerId) {
        // War conquest adds provincial unrest unless assimilated (Core/Assimilation loop)
        if ((this.provinceUnrest[pId] ?? 0) < 75) {
          this.provinceUnrest[pId] = Math.min(75, (this.provinceUnrest[pId] ?? 0) + 4);
        }
      }
      if (this.provinceDirtyFlag[pId] === 0) {
        this.provinceDirtyFlag[pId] = 1;
        this.dirtyProvinceQueue.push(pId);
      }
    }
  }

  public assignTileOwner(gx: number, gy: number, newOwnerId: number): boolean {
    if (gx < 0 || gx >= this.gridW || gy < 0 || gy >= this.gridH) return false;
    const idx = gy * this.gridW + gx;
    const prevId = this.ownerGrid[idx];
    if (prevId === newOwnerId) return true;
    this.setTileOwner(idx, gx, gy, newOwnerId);
    if (prevId > 0) {
      const prev = this.getNation(prevId);
      if (prev) {
        prev.tilesCount = Math.max(0, prev.tilesCount - 1);
        this.nationSumX[prevId] = Math.max(0, this.nationSumX[prevId] - gx);
        this.nationSumY[prevId] = Math.max(0, this.nationSumY[prevId] - gy);
      }
    }
    if (newOwnerId > 0) {
      const next = this.getNation(newOwnerId);
      if (next) next.tilesCount++;
    }
    this.updateTileAndNeighborsPixels(idx);
    this.pixelVersion++;
    return true;
  }

  private isValidSpawnSpot(gx: number, gy: number, minDist = 14): boolean {
    if (gx < 4 || gx >= this.gridW - 4 || gy < 4 || gy >= this.gridH - 4) return false;
    const idx = gy * this.gridW + gx;
    const t = this.map.terrain[idx];
    if (t < TerrainType.Plains || t === TerrainType.Mountain) return false;
    if (this.ownerGrid[idx] !== 0) return false;

    for (let i = 0; i < this.nations.length; i++) {
      const n = this.nations[i];
      if (n.alive && n.capitalX >= 0) {
        const dx = n.capitalX - gx;
        const dy = n.capitalY - gy;
        if (dx * dx + dy * dy < minDist * minDist) return false;
      }
    }
    return true;
  }

  private spawnNationAt(nation: Nation, gx: number, gy: number): boolean {
    if (gx < 1 || gx >= this.gridW - 1 || gy < 1 || gy >= this.gridH - 1) return false;
    const centerIdx = gy * this.gridW + gx;
    if (this.map.terrain[centerIdx] < TerrainType.Plains) return false;

    const denseBots = !nation.isPlayer && this.nations.length > 150;
    const isLargeMap = this.gridW * this.gridH >= 600_000;
    const radius = nation.isPlayer ? (isLargeMap ? 6 : 4) : denseBots ? 1 : 2;
    const maxDistSq = radius * radius;
    let claimed = 0;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy > maxDistSq) continue;
        const x = gx + dx;
        const y = gy + dy;
        if (x < 0 || x >= this.gridW || y < 0 || y >= this.gridH) continue;
        const idx = y * this.gridW + x;
        if (this.map.terrain[idx] >= TerrainType.Plains && this.ownerGrid[idx] === 0) {
          this.setTileOwner(idx, x, y, nation.id);
          claimed++;
        }
      }
    }
    if (claimed === 0) return false;
    if (nation.isPlayer) {
      const capProv = this.provinceGrid[centerIdx];
      if (capProv > 0 && capProv <= this.map.provinceCount) {
        const x0 = this.provinceMinX[capProv];
        const x1 = this.provinceMaxX[capProv];
        const y0 = this.provinceMinY[capProv];
        const y1 = this.provinceMaxY[capProv];
        const maxExtra = Math.min(260, Math.ceil((this.provinceTileCount[capProv] || 80) * 0.65));
        let extra = 0;
        for (let y = y0; y <= y1 && extra < maxExtra; y++) {
          const row = y * this.gridW;
          for (let x = x0; x <= x1 && extra < maxExtra; x++) {
            const idx = row + x;
            if (
              this.provinceGrid[idx] === capProv &&
              this.ownerGrid[idx] === 0 &&
              this.map.terrain[idx] >= TerrainType.Plains
            ) {
              this.setTileOwner(idx, x, y, nation.id);
              claimed++;
              extra++;
            }
          }
        }
      }
    }

    nation.alive = true;
    nation.capitalX = gx;
    nation.capitalY = gy;
    nation.capitalRelocateCooldown = 0;
    nation.centroidX = this.nationSumX[nation.id] / claimed;
    nation.centroidY = this.nationSumY[nation.id] / claimed;
    nation.tilesCount = claimed;
    nation.maxPop = calculateMaxPop(claimed, 0, 0, 0, true);
    if (this.phase === 'spawning') {
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const x = gx + dx;
          const y = gy + dy;
          if (x >= 0 && x < this.gridW && y >= 0 && y < this.gridH) {
            this.updateTileAndNeighborsPixels(y * this.gridW + x);
          }
        }
      }
      this.pixelVersion++;
    } else {
      this.pixelsDirty = true;
    }
    return true;
  }

  private spawnAllBots() {
    const bots = this.nations.filter((n) => !n.isPlayer);
    const minDist =
      bots.length >= 640
        ? 8
        : bots.length >= 520
          ? 9
          : bots.length >= 380
            ? 11
            : bots.length >= 240
              ? 14
              : bots.length >= 140
                ? 18
                : bots.length >= 70
                  ? 24
                  : 34;

    // O(1) spatial hash grid for lightning-fast 700-bot placement on 2M pixels
    const cellSize = 18;
    const gridCols = Math.ceil(this.gridW / cellSize);
    const gridRows = Math.ceil(this.gridH / cellSize);
    const buckets: number[][] = Array.from({ length: gridCols * gridRows }, () => []);

    for (let i = 0; i < this.nations.length; i++) {
      const n = this.nations[i];
      if (n.alive && n.capitalX >= 0) {
        const cx = Math.floor(n.capitalX / cellSize);
        const cy = Math.floor(n.capitalY / cellSize);
        buckets[cy * gridCols + cx].push(n.id);
      }
    }

    const canPlaceSpatial = (gx: number, gy: number, distReq: number): boolean => {
      if (gx < 4 || gx >= this.gridW - 4 || gy < 4 || gy >= this.gridH - 4) return false;
      const idx = gy * this.gridW + gx;
      const t = this.map.terrain[idx];
      if (t < TerrainType.Plains || t === TerrainType.Mountain) return false;
      if (this.ownerGrid[idx] !== 0) return false;

      const distSq = distReq * distReq;
      const rCells = Math.ceil(distReq / cellSize);
      const bx0 = Math.max(0, Math.floor(gx / cellSize) - rCells);
      const bx1 = Math.min(gridCols - 1, Math.floor(gx / cellSize) + rCells);
      const by0 = Math.max(0, Math.floor(gy / cellSize) - rCells);
      const by1 = Math.min(gridRows - 1, Math.floor(gy / cellSize) + rCells);

      for (let by = by0; by <= by1; by++) {
        const row = by * gridCols;
        for (let bx = bx0; bx <= bx1; bx++) {
          const list = buckets[row + bx];
          for (let k = 0; k < list.length; k++) {
            const existing = this.nationById[list[k]];
            if (!existing) continue;
            const dx = existing.capitalX - gx;
            const dy = existing.capitalY - gy;
            if (dx * dx + dy * dy < distSq) return false;
          }
        }
      }
      return true;
    };

    const maxSpawnY = this.config.mapId === 'world' ? Math.floor(this.gridH * 0.84) : this.gridH - 12;
    for (const bot of bots) {
      let placed = false;
      let localDist = minDist;
      for (let attempt = 0; attempt < 260; attempt++) {
        if (attempt === 110) localDist = Math.min(localDist, 6);
        if (attempt === 170) localDist = Math.min(localDist, 4);
        if (attempt === 220) localDist = 2;
        const gx = 6 + Math.floor(this.rng() * (this.gridW - 12));
        const ySpan = (attempt < 200 ? maxSpawnY : this.gridH - 12) - 6;
        const gy = 6 + Math.floor(this.rng() * Math.max(20, ySpan));
        if (canPlaceSpatial(gx, gy, localDist)) {
          placed = this.spawnNationAt(bot, gx, gy);
          if (placed) {
            const cx = Math.floor(gx / cellSize);
            const cy = Math.floor(gy / cellSize);
            buckets[cy * gridCols + cx].push(bot.id);
            break;
          }
        }
      }
      if (!placed) {
        for (let y = 8; y < this.gridH - 8 && !placed; y += 3) {
          for (let x = 8; x < this.gridW - 8 && !placed; x += 3) {
            if (
              this.map.terrain[y * this.gridW + x] >= TerrainType.Plains &&
              this.ownerGrid[y * this.gridW + x] === 0
            ) {
              placed = this.spawnNationAt(bot, x, y);
              if (placed) {
                const cx = Math.floor(x / cellSize);
                const cy = Math.floor(y / cellSize);
                buckets[cy * gridCols + cx].push(bot.id);
              }
            }
          }
        }
      }
    }
  }

  public spawnPlayerAt(gx: number, gy: number): boolean {
    if (this.phase !== 'spawning') return false;
    const player = this.getPlayer();
    if (!player) return false;
    const idx = gy * this.gridW + gx;
    if (gx < 0 || gx >= this.gridW || gy < 0 || gy >= this.gridH) return false;
    if (this.map.terrain[idx] < TerrainType.Plains || this.ownerGrid[idx] !== 0) return false;

    const ok = this.spawnNationAt(player, gx, gy);
    if (ok) {
      this.updateDynamicProvinces(true);
      this.recomputeCentroidsFast();
      this.lastPlayerSpawnSimTime = this.simTime;
      this.phase = 'playing';
      sfx.playBuild();
      this.events = this.events.filter((e) => !e.text.includes('titik awal') && !e.text.includes('pesisir'));
      this.pushEvent(`${player.name} mendirikan ibu kota!`, 'info');
    }
    return ok;
  }

  public autoSpawnPlayer() {
    const player = this.getPlayer();
    if (!player || player.alive) return;
    this.autoSpawnNation(player);
  }

  public autoSpawnNation(nation: Nation) {
    if (!nation || nation.alive) return;
    let bestX = -1;
    let bestY = -1;
    let bestScore = -1;
    const maxPlayerSpawnY = this.config.mapId === 'world' ? Math.floor(this.gridH * 0.82) : this.gridH - 20;

    for (let attempt = 0; attempt < 300; attempt++) {
      const gx = 10 + Math.floor(this.rng() * (this.gridW - 20));
      const gy = 10 + Math.floor(this.rng() * Math.max(20, maxPlayerSpawnY - 10));
      const idx = gy * this.gridW + gx;
      if (this.map.terrain[idx] !== TerrainType.Plains || this.ownerGrid[idx] !== 0) continue;
      let nearestBot = 999;
      for (const n of this.nations) {
        if (n.alive && n.capitalX >= 0) {
          const d = Math.hypot(n.capitalX - gx, n.capitalY - gy);
          if (d < nearestBot) nearestBot = d;
        }
      }
      let roomScore = 0;
      for (let dy = -6; dy <= 6; dy += 2) {
        for (let dx = -6; dx <= 6; dx += 2) {
          const nIdx = (gy + dy) * this.gridW + (gx + dx);
          if (this.map.terrain[nIdx] >= TerrainType.Plains && this.ownerGrid[nIdx] === 0) {
            roomScore += 1.2;
          }
        }
      }
      const fertileBonus = this.map.biome[idx] === BiomeType.Fertile ? 6 : 0;
      const coastBonus = this.map.isCoast[idx] ? 4 : 0;
      const score = Math.min(45, nearestBot) + roomScore + coastBonus + fertileBonus;
      if (score > bestScore) {
        bestScore = score;
        bestX = gx;
        bestY = gy;
      }
    }

    let spawned = false;
    if (bestX >= 0) {
      spawned = this.spawnNationAt(nation, bestX, bestY);
    } else {
      for (let y = 5; y < this.gridH - 5 && !spawned; y++) {
        for (let x = 5; x < this.gridW - 5; x++) {
          const idx = y * this.gridW + x;
          if (this.map.terrain[idx] >= TerrainType.Plains && this.ownerGrid[idx] === 0) {
            spawned = this.spawnNationAt(nation, x, y);
            break;
          }
        }
      }
    }
    if (spawned && nation.id === this.localPlayerId) {
      this.updateDynamicProvinces(true);
      this.recomputeCentroidsFast();
      this.lastPlayerSpawnSimTime = this.simTime;
      this.phase = 'playing';
      this.events = this.events.filter((e) => !e.text.includes('titik awal') && !e.text.includes('pesisir'));
      this.pushEvent(`${nation.name} mendirikan ibu kota!`, 'info');
    }
  }

  public getPlayer(): Nation | null {
    return this.nationById[this.localPlayerId] ?? this.nationById[1] ?? null;
  }

  public getNation(id: number): Nation | undefined {
    return this.nationById[id];
  }

  private initProvinceState() {
    const pCount = this.map.provinceCount;
    this.provinceGrid = new Uint16Array(this.map.provinceGrid);
    this.provinceBorderMask = new Uint8Array(this.map.provinceBorderMask);
    this.provinceTileCount = new Uint16Array(this.map.provinceTileCount);
    this.provinceMinX = new Uint16Array(this.map.provinceMinX);
    this.provinceMaxX = new Uint16Array(this.map.provinceMaxX);
    this.provinceMinY = new Uint16Array(this.map.provinceMinY);
    this.provinceMaxY = new Uint16Array(this.map.provinceMaxY);
    this.provinceCenterX = new Uint16Array(this.map.provinceCenterX);
    this.provinceCenterY = new Uint16Array(this.map.provinceCenterY);
    this.provinceController = new Uint16Array(pCount + 1);
    this.provinceLastTouchTime = new Float32Array(pCount + 1);
    this.provinceTouchSeq = new Uint32Array(pCount + 1);
    this.provinceCheckedSeq = new Uint32Array(pCount + 1);
    this.tileTouchSeq = 1;
    this.provinceDirtyFlag = new Uint8Array(pCount + 1);
    this.provinceEconomyLv = new Uint8Array(pCount + 1);
    this.provinceManpowerLv = new Uint8Array(pCount + 1);
    this.provinceFortLv = new Uint8Array(pCount + 1);
    this.provinceUnrest = new Uint8Array(pCount + 1);
    this.dirtyProvinceQueue = [];
    this.provinceUpdateTimer = 0;
    this.bRefreshActive = false;
    this.bRefreshRow = 0;
    this.nationProvincesCount.fill(0);
    this.nationProvinceTaxSum.fill(0);
  }

  private refreshProvinceBorderPixel(x: number, y: number) {
    if (x < 0 || x >= this.gridW || y < 0 || y >= this.gridH) return;
    const idx = y * this.gridW + x;
    const p = this.provinceGrid[idx];
    if (p === 0) {
      this.provinceBorderMask[idx] = 0;
    } else {
      const diffR = x < this.gridW - 1 && this.provinceGrid[idx + 1] > 0 && this.provinceGrid[idx + 1] !== p;
      const diffD =
        y < this.gridH - 1 && this.provinceGrid[idx + this.gridW] > 0 && this.provinceGrid[idx + this.gridW] !== p;
      this.provinceBorderMask[idx] = diffR || diffD ? 1 : 0;
    }
  }

  /**
   * Updates 50%-threshold province ownership and organically reshapes settled
   * split provinces so borders evolve around the 50% conquest line while keeping
   * OpenFront pixel-by-pixel gameplay completely intact.
   */
  public updateDynamicProvinces(forceAll = false) {
    if (this.dirtyProvinceQueue.length === 0) return;

    const batchLimit = forceAll
      ? this.dirtyProvinceQueue.length
      : Math.min(this.dirtyProvinceQueue.length, 160);
    const remainingDirty = this.remainingDirtyScratch;
    remainingDirty.length = 0;
    let anyBorderChanged = false;
    const pCount = this.map.provinceCount;

    for (let qi = 0; qi < batchLimit; qi++) {
      const pId = this.dirtyProvinceQueue[qi];
      if (pId <= 0 || pId > pCount) continue;

      const x0 = this.provinceMinX[pId];
      const x1 = this.provinceMaxX[pId];
      const y0 = this.provinceMinY[pId];
      const y1 = this.provinceMaxY[pId];
      if (x1 < x0 || y1 < y0 || this.provinceTileCount[pId] === 0) {
        const oldCtrl = this.provinceController[pId];
        if (oldCtrl > 0 && oldCtrl < MAX_NATION_SLOTS) {
          if (this.nationProvincesCount[oldCtrl] > 0) this.nationProvincesCount[oldCtrl]--;
          this.nationProvinceTaxSum[oldCtrl] = Math.max(
            0,
            this.nationProvinceTaxSum[oldCtrl] - this.map.provinceBaseTax[pId]
          );
          const oldNation = this.getNation(oldCtrl);
          if (oldNation) oldNation.provincesCount = this.nationProvincesCount[oldCtrl];
          this.provinceController[pId] = 0;
        }
        this.provinceDirtyFlag[pId] = 0;
        continue;
      }

      const settledAge = this.simTime - this.provinceLastTouchTime[pId];
      if (!forceAll && settledAge < 1.35 && this.provinceCheckedSeq[pId] === this.provinceTouchSeq[pId]) {
        remainingDirty.push(pId);
        continue;
      }
      this.provinceCheckedSeq[pId] = this.provinceTouchSeq[pId];

      // Count tile ownership inside this province's tiny bounding box
      this.provOwnerSeenIds.length = 0;
      let totalInP = 0;
      let neutralCount = 0;
      for (let y = y0; y <= y1; y++) {
        const row = y * this.gridW;
        for (let x = x0; x <= x1; x++) {
          const idx = row + x;
          if (this.provinceGrid[idx] !== pId) continue;
          totalInP++;
          const o = this.ownerGrid[idx];
          if (o === 0) {
            neutralCount++;
          } else if (o < MAX_NATION_SLOTS) {
            if (this.provOwnerTileCounts[o] === 0) this.provOwnerSeenIds.push(o);
            this.provOwnerTileCounts[o]++;
          }
        }
      }

      let topOwner = 0;
      let topCount = neutralCount;
      for (let si = 0; si < this.provOwnerSeenIds.length; si++) {
        const oId = this.provOwnerSeenIds[si];
        const cnt = this.provOwnerTileCounts[oId];
        if (cnt > topCount) {
          topCount = cnt;
          topOwner = oId;
        }
      }

      const oldCtrl = this.provinceController[pId];
      let newCtrl = oldCtrl;
      if (topCount * 2 >= totalInP) {
        newCtrl = topOwner;
      } else {
        const prevHeld = oldCtrl > 0 && oldCtrl < MAX_NATION_SLOTS ? this.provOwnerTileCounts[oldCtrl] : 0;
        if (prevHeld * 2 < totalInP) {
          newCtrl = 0;
        }
      }

      // Clear per-owner scratch counts
      for (let si = 0; si < this.provOwnerSeenIds.length; si++) {
        this.provOwnerTileCounts[this.provOwnerSeenIds[si]] = 0;
      }

      if (oldCtrl !== newCtrl) {
        const taxVal = this.map.provinceBaseTax[pId];
        if (oldCtrl > 0 && oldCtrl < MAX_NATION_SLOTS) {
          if (this.nationProvincesCount[oldCtrl] > 0) this.nationProvincesCount[oldCtrl]--;
          this.nationProvinceTaxSum[oldCtrl] = Math.max(0, this.nationProvinceTaxSum[oldCtrl] - taxVal);
          const oldNation = this.getNation(oldCtrl);
          if (oldNation) oldNation.provincesCount = this.nationProvincesCount[oldCtrl];
        }
        if (newCtrl > 0 && newCtrl < MAX_NATION_SLOTS) {
          this.nationProvincesCount[newCtrl]++;
          this.nationProvinceTaxSum[newCtrl] += taxVal;
          const newNation = this.getNation(newCtrl);
          if (newNation) newNation.provincesCount = this.nationProvincesCount[newCtrl];
        }
        this.provinceController[pId] = newCtrl;
      }

      // Unified 100% under one owner (or neutral): no longer split!
      if (topCount >= totalInP || totalInP === 0) {
        this.provinceDirtyFlag[pId] = 0;
        continue;
      }

      if (!forceAll && settledAge < 1.35) {
        remainingDirty.push(pId);
        continue;
      }

      // Dynamic 50% reshaping: minority (<50%) pixels along a settled frontline merge into adjacent matching province
      let reshapedHere = 0;
      if (topCount * 2 >= totalInP) {
        const majorityOwner = topOwner;
        for (let pass = 0; pass < 2; pass++) {
          let movedInPass = 0;
          for (let y = y0; y <= y1; y++) {
            const row = y * this.gridW;
            for (let x = x0; x <= x1; x++) {
              const idx = row + x;
              if (this.provinceGrid[idx] !== pId) continue;
              const o = this.ownerGrid[idx];
              if (o === majorityOwner) continue;

              let targetAdjProv = 0;
              if (x > 0) {
                const np = this.provinceGrid[idx - 1];
                if (np > 0 && np !== pId && this.ownerGrid[idx - 1] === o && this.provinceTileCount[np] < 280) {
                  targetAdjProv = np;
                }
              }
              if (targetAdjProv === 0 && x < this.gridW - 1) {
                const np = this.provinceGrid[idx + 1];
                if (np > 0 && np !== pId && this.ownerGrid[idx + 1] === o && this.provinceTileCount[np] < 280) {
                  targetAdjProv = np;
                }
              }
              if (targetAdjProv === 0 && y > 0) {
                const np = this.provinceGrid[idx - this.gridW];
                if (np > 0 && np !== pId && this.ownerGrid[idx - this.gridW] === o && this.provinceTileCount[np] < 280) {
                  targetAdjProv = np;
                }
              }
              if (targetAdjProv === 0 && y < this.gridH - 1) {
                const np = this.provinceGrid[idx + this.gridW];
                if (np > 0 && np !== pId && this.ownerGrid[idx + this.gridW] === o && this.provinceTileCount[np] < 280) {
                  targetAdjProv = np;
                }
              }

              if (targetAdjProv > 0) {
                this.provinceGrid[idx] = targetAdjProv;
                if (this.provinceTileCount[pId] > 0) this.provinceTileCount[pId]--;
                this.provinceTileCount[targetAdjProv]++;
                if (x < this.provinceMinX[targetAdjProv]) this.provinceMinX[targetAdjProv] = x;
                if (x > this.provinceMaxX[targetAdjProv]) this.provinceMaxX[targetAdjProv] = x;
                if (y < this.provinceMinY[targetAdjProv]) this.provinceMinY[targetAdjProv] = y;
                if (y > this.provinceMaxY[targetAdjProv]) this.provinceMaxY[targetAdjProv] = y;

                this.refreshProvinceBorderPixel(x, y);
                this.refreshProvinceBorderPixel(x - 1, y);
                this.refreshProvinceBorderPixel(x, y - 1);
                this.updateTileAndNeighborsPixels(idx);

                if (this.provinceDirtyFlag[targetAdjProv] === 0) {
                  this.provinceDirtyFlag[targetAdjProv] = 1;
                  remainingDirty.push(targetAdjProv);
                }
                movedInPass++;
                reshapedHere++;
              }
            }
          }
          if (movedInPass === 0) break;
        }
      }

      if (reshapedHere > 0) {
        anyBorderChanged = true;
        // Re-center pId inside its reshaped pixels
        let sx = 0;
        let sy = 0;
        let cnt = 0;
        let firstX = -1;
        let firstY = -1;
        for (let y = y0; y <= y1; y++) {
          const row = y * this.gridW;
          for (let x = x0; x <= x1; x++) {
            if (this.provinceGrid[row + x] === pId) {
              sx += x;
              sy += y;
              cnt++;
              if (firstX < 0) {
                firstX = x;
                firstY = y;
              }
            }
          }
        }
        if (cnt > 0) {
          const ncx = Math.round(sx / cnt);
          const ncy = Math.round(sy / cnt);
          if (this.provinceGrid[ncy * this.gridW + ncx] === pId) {
            this.provinceCenterX[pId] = ncx;
            this.provinceCenterY[pId] = ncy;
          } else {
            this.provinceCenterX[pId] = firstX;
            this.provinceCenterY[pId] = firstY;
          }
        }
        remainingDirty.push(pId);
      } else {
        this.provinceDirtyFlag[pId] = 0;
      }
    }

    if (!forceAll && batchLimit < this.dirtyProvinceQueue.length) {
      for (let qi = batchLimit; qi < this.dirtyProvinceQueue.length; qi++) {
        remainingDirty.push(this.dirtyProvinceQueue[qi]);
      }
    }

    this.remainingDirtyScratch = this.dirtyProvinceQueue;
    this.dirtyProvinceQueue = remainingDirty;
    if (anyBorderChanged) this.pixelVersion++;
  }

  public getProvinceInfo(gx: number, gy: number): ProvinceInfo | null {
    if (gx < 0 || gx >= this.gridW || gy < 0 || gy >= this.gridH) return null;
    const pId = this.provinceGrid[gy * this.gridW + gx];
    if (pId <= 0 || pId > this.map.provinceCount) return null;

    const x0 = this.provinceMinX[pId];
    const x1 = this.provinceMaxX[pId];
    const y0 = this.provinceMinY[pId];
    const y1 = this.provinceMaxY[pId];

    let total = 0;
    let playerTiles = 0;
    let ctrlTiles = 0;
    const ctrlId = this.provinceController[pId];
    const tileOwner = this.ownerGrid[gy * this.gridW + gx];
    const displayOwnerId = ctrlId > 0 ? ctrlId : tileOwner;
    let displayTiles = 0;

    for (let y = y0; y <= y1; y++) {
      const row = y * this.gridW;
      for (let x = x0; x <= x1; x++) {
        const idx = row + x;
        if (this.provinceGrid[idx] !== pId) continue;
        total++;
        const o = this.ownerGrid[idx];
        if (o === this.localPlayerId) playerTiles++;
        if (ctrlId > 0 && o === ctrlId) ctrlTiles++;
        if (displayOwnerId > 0 && o === displayOwnerId) displayTiles++;
      }
    }

    const provinceBuildings: BuildingType[] = [];
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (b.x >= x0 && b.x <= x1 && b.y >= y0 && b.y <= y1) {
        if (this.provinceGrid[b.y * this.gridW + b.x] === pId) {
          provinceBuildings.push(b.type);
        }
      }
    }
    const buildingsInProvince = provinceBuildings.length;

    const denom = Math.max(1, total);
    const owner = displayOwnerId > 0 ? this.getNation(displayOwnerId) : undefined;
    const ownerSharePct =
      displayOwnerId > 0 ? Math.round(((ctrlId > 0 ? ctrlTiles : displayTiles) / denom) * 100) : 100;

    const res = (this.map.provinceResource[pId] ?? ResourceType.None) as ResourceType;
    const biome = this.map.provinceBiome[pId] as BiomeType;
    const isCoastal = this.map.provinceIsCoastal[pId] === 1;
    const centerX = this.provinceCenterX[pId];
    const centerY = this.provinceCenterY[pId];

    const rawBaseTax = this.map.provinceBaseTax[pId];
    const econLv = this.provinceEconomyLv?.[pId] ?? 0;
    const manLv = this.provinceManpowerLv?.[pId] ?? 0;
    const fortLv = this.provinceFortLv?.[pId] ?? 0;
    const unrestPct = this.provinceUnrest?.[pId] ?? 0;
    const assimilatedPct = Math.max(0, 100 - unrestPct);
    const maxSlots = Math.max(buildingsInProvince, getProvinceMaxSlots(econLv, rawBaseTax));
    const cellIdx = gy * this.gridW + gx;
    const terrainType = this.map.terrain[cellIdx] as TerrainType;
    const terrainMult = getTerrainDefenseMultiplier(terrainType);
    const defenseBonusPct = Math.round((terrainMult * (1 + fortLv * 0.18) - 1) * 100);
    const ownerPopShare =
      owner && owner.tilesCount > 0
        ? Math.max(
            600,
            Math.round(((owner.troops + owner.workers) * Math.max(1, displayTiles)) / owner.tilesCount) +
              manLv * 2400
          )
        : Math.round(total * 32 + rawBaseTax * 45 + buildingsInProvince * 450);

    const effTaxUnits = (rawBaseTax + econLv * 1.45) * (0.55 + 0.45 * (assimilatedPct / 100));
    const granaries = displayOwnerId > 0 && displayOwnerId < MAX_NATION_SLOTS ? this.granaryCounts[displayOwnerId] : 0;
    const powerplants = displayOwnerId > 0 && displayOwnerId < MAX_NATION_SLOTS ? this.powerplantCounts[displayOwnerId] : 0;
    const seasonInfo = getSeasonalBiomeModifier(this.season, biome, granaries, powerplants);
    const provinceIncomePerSec = Math.round(effTaxUnits * 155 * seasonInfo.economyMult);
    const capProvId =
      owner && owner.capitalX >= 0 && owner.capitalY >= 0
        ? this.provinceGrid[owner.capitalY * this.gridW + owner.capitalX]
        : 0;

    return {
      id: pId,
      name: this.map.provinceNames[pId] ?? `Provinsi ${pId}`,
      biome,
      terrainType,
      terrainName: getTerrainLabel(terrainType),
      defenseBonusPct,
      ownerId: displayOwnerId,
      ownerName: owner ? owner.name : 'Wilayah Bebas',
      ownerColorHex: owner ? owner.color.hex : '#94a3b8',
      ownerSharePct,
      playerSharePct: Math.round((playerTiles / denom) * 100),
      baseTax: rawBaseTax + econLv,
      tileCount: total,
      population: ownerPopShare,
      isCoastal,
      centerX,
      centerY,
      buildingsInProvince,
      maxSlots,
      provinceBuildings,
      economyLevel: econLv,
      manpowerLevel: manLv,
      fortLevel: fortLv,
      unrestPct,
      assimilatedPct,
      assimilateCost: getProvinceAssimilateCost(unrestPct, rawBaseTax),
      provinceIncomePerSec,
      investEconomyCost: getProvinceUpgradeCost('economy', econLv, rawBaseTax),
      investManpowerCost: getProvinceUpgradeCost('manpower', manLv, rawBaseTax),
      fortifyCost: getProvinceUpgradeCost('fort', fortLv, rawBaseTax),
      resource: res,
      resourceName: RESOURCE_DEFS[res]?.name ?? 'Lahan Standar',
      bestBuildingsHint: getProvinceBestBuildingsHint({
        resource: res,
        biome,
        isCoastal,
        mapId: this.config.mapId,
        nx: centerX / this.gridW,
        ny: centerY / this.gridH,
      }),
      seasonalModPct: seasonInfo.modPct,
      isCapitalProvince: capProvId > 0 && capProvId === pId,
      capitalRelocateCooldown: Math.ceil(this.getPlayer()?.capitalRelocateCooldown ?? 0),
      isScorched: (this.scorchedProvinces.get(pId) ?? 0) > this.simTime,
    };
  }

  public isCapitalIntact(nation: Nation): boolean {
    if (!nation.alive || nation.capitalX < 0 || nation.capitalY < 0) return false;
    return this.ownerGrid[nation.capitalY * this.gridW + nation.capitalX] === nation.id;
  }

  /**
   * Relocate a nation's capital voluntarily to another owned land tile/province.
   * Enforces a 6-minute (360s) cooldown per move.
   */
  public relocateCapital(nationId: number, gx: number, gy: number): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive || nation.isZombie) return false;
    const remCd = nation.capitalRelocateCooldown ?? 0;
    if (remCd > 0) {
      if (nation.id === this.localPlayerId) {
        const mins = Math.floor(remCd / 60);
        const secs = Math.ceil(remCd % 60);
        this.pushEvent(`Pindah ibu kota masih cooldown (${mins}m ${secs}d lagi).`, 'info');
      }
      return false;
    }
    if (gx < 1 || gx >= this.gridW - 1 || gy < 1 || gy >= this.gridH - 1) return false;
    const idx = gy * this.gridW + gx;
    if (this.ownerGrid[idx] !== nationId || this.map.terrain[idx] < TerrainType.Plains) {
      if (nation.id === this.localPlayerId) {
        this.pushEvent('Pilih petak daratan milik sendiri untuk memindahkan ibu kota!', 'info');
      }
      return false;
    }
    if (nation.capitalX === gx && nation.capitalY === gy) return false;

    const pId = this.provinceGrid[idx];
    const pName = pId > 0 ? this.map.provinceNames[pId] : undefined;
    nation.capitalX = gx;
    nation.capitalY = gy;
    if (pName) nation.capitalName = pName;
    nation.capitalRelocateCooldown = CAPITAL_RELOCATE_COOLDOWN_SEC;
    this.econRatesDirty = true;
    if (this.effects.length < 100) {
      this.effects.push({
        id: this.getId(),
        kind: 'shockwave',
        x: gx,
        y: gy,
        age: 0,
        duration: 0.75,
        radius: 12,
        color: '#facc15',
      });
    }
    if (nation.id === this.localPlayerId) {
      sfx.playBuild();
      this.pushEvent(
        `Ibu kota dipindahkan ke ${nation.capitalName}! Cooldown pindah berikutnya: 6 menit.`,
        'alliance'
      );
    }
    return true;
  }

  public getOwnedProvincesForPuppet(nationId: number): Array<{
    id: number;
    name: string;
    tileCount: number;
    baseTax: number;
    isCoastal: boolean;
    centerX: number;
    centerY: number;
  }> {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return [];
    if (this.dirtyProvinceQueue.length > 0) this.updateDynamicProvinces(true);
    const capProvId =
      nation.capitalX >= 0 && nation.capitalY >= 0
        ? this.provinceGrid[nation.capitalY * this.gridW + nation.capitalX]
        : 0;
    const out: Array<{
      id: number;
      name: string;
      tileCount: number;
      baseTax: number;
      isCoastal: boolean;
      centerX: number;
      centerY: number;
    }> = [];
    const pCount = this.map.provinceCount;
    for (let p = 1; p <= pCount; p++) {
      if (p === capProvId) continue;
      if (this.provinceController[p] !== nationId) continue;
      out.push({
        id: p,
        name: this.map.provinceNames[p] ?? `Provinsi ${p}`,
        tileCount: this.provinceTileCount[p] ?? 0,
        baseTax: Math.round((this.map.provinceBaseTax[p] ?? 1) + (this.provinceEconomyLv[p] ?? 0)),
        isCoastal: this.map.provinceIsCoastal[p] === 1,
        centerX: this.provinceCenterX[p] ?? 0,
        centerY: this.provinceCenterY[p] ?? 0,
      });
    }
    out.sort((a, b) => b.baseTax - a.baseTax || b.tileCount - a.tileCount);
    return out;
  }

  /**
   * Custom Puppet Nation creation from selected owned provinces.
   */
  public createPuppetNation(
    overlordId: number,
    provinceIds: number[],
    puppetNameRaw: string,
    flagId: FlagId,
    colorIndex: number
  ): Nation | null {
    const overlord = this.getNation(overlordId);
    if (!overlord || !overlord.alive || overlord.isZombie) return null;
    if (this.dirtyProvinceQueue.length > 0) this.updateDynamicProvinces(true);
    if (this.nations.length >= MAX_NATION_SLOTS - 2) {
      if (overlord.id === this.localPlayerId) {
        this.pushEvent('Batas maksimal jumlah negara di dunia tercapai!', 'war');
      }
      return null;
    }
    const capProvId =
      overlord.capitalX >= 0 && overlord.capitalY >= 0
        ? this.provinceGrid[overlord.capitalY * this.gridW + overlord.capitalX]
        : 0;
    const validProvs = [...new Set(provinceIds)].filter(
      (p) => p > 0 && p <= this.map.provinceCount && p !== capProvId && this.provinceController[p] === overlordId
    );
    if (validProvs.length === 0) {
      if (overlord.id === this.localPlayerId) {
        this.pushEvent('Pilih minimal 1 provinsi milik sendiri (selain provinsi ibu kota)!', 'info');
      }
      return null;
    }

    const transferredIndices: number[] = [];
    for (let i = 0; i < validProvs.length; i++) {
      const pId = validProvs[i];
      const x0 = this.provinceMinX[pId];
      const x1 = this.provinceMaxX[pId];
      const y0 = this.provinceMinY[pId];
      const y1 = this.provinceMaxY[pId];
      for (let y = y0; y <= y1; y++) {
        const row = y * this.gridW;
        for (let x = x0; x <= x1; x++) {
          const idx = row + x;
          if (this.provinceGrid[idx] === pId && this.ownerGrid[idx] === overlordId) {
            transferredIndices.push(idx);
          }
        }
      }
    }

    if (transferredIndices.length < 4 || overlord.tilesCount - transferredIndices.length < 6) {
      if (overlord.id === this.localPlayerId) {
        this.pushEvent('Wilayah induk harus tersisa minimal 6 petak dan boneka minimal 4 petak.', 'info');
      }
      return null;
    }

    const puppetId = this.nations.length + 1;
    const p0 = validProvs[0];
    let capX = this.provinceCenterX[p0] ?? 0;
    let capY = this.provinceCenterY[p0] ?? 0;
    if (
      capX <= 0 ||
      capY <= 0 ||
      this.provinceGrid[capY * this.gridW + capX] !== p0 ||
      this.ownerGrid[capY * this.gridW + capX] !== overlordId
    ) {
      const firstIdx = transferredIndices[0];
      capX = firstIdx % this.gridW;
      capY = (firstIdx - capX) / this.gridW;
    }

    const cleanName = puppetNameRaw.trim() || `Boneka ${this.map.provinceNames[p0] ?? `#${puppetId}`}`;
    const color = NATION_PALETTE[((colorIndex % NATION_PALETTE.length) + NATION_PALETTE.length) % NATION_PALETTE.length];
    const seedTroops = Math.max(1_800, Math.min(Math.floor(overlord.troops * 0.22), transferredIndices.length * 140));
    overlord.troops = Math.max(400, overlord.troops - Math.floor(seedTroops * 0.5));

    const puppet: Nation = {
      id: puppetId,
      name: cleanName,
      capitalName: this.map.provinceNames[p0] ?? resolveCapitalName(cleanName, puppetId),
      isPlayer: false,
      alive: true,
      color,
      flagId: flagId || assignBotFlag(cleanName, puppetId),
      troops: seedTroops,
      workers: Math.max(1_500, transferredIndices.length * 110),
      gold: 40_000,
      maxPop: calculateMaxPop(transferredIndices.length, 1, 0, 0, true),
      troopRatio: 0.55,
      attackRatio: 0.26,
      tilesCount: 0,
      capitalX: capX,
      capitalY: capY,
      capitalRelocateCooldown: 0,
      centroidX: capX,
      centroidY: capY,
      allies: [],
      vassalOf: overlordId,
      commonwealthId: overlord.commonwealthId,
      commonwealthName: overlord.commonwealthName,
      stability: 92,
      traitorUntil: 0,
      aiPersonality: 'diplomat',
      doctrine: overlord.doctrine ?? 'balanced',
      trait: 'balanced',
      government: overlord.government ?? 'republic',
      advisors: {},
      laws: { ...DEFAULT_NATION_LAWS },
      generals: [],
      legacies: [],
      aggressiveExpansion: 0,
      researchPoints: Math.round((overlord.researchPoints ?? 0) * 0.35),
      researchPerSec: 0,
      unlockedTechs: [...(overlord.unlockedTechs ?? [])],
      activeDecrees: {},
      eraStage: overlord.eraStage ?? 'agrarian',
      eraProgressPct: overlord.eraProgressPct ?? 0,
      aiNextThink: 1.2,
      aiNukeCooldown: 240,
      goldPerSec: 0,
      grossGoldPerSec: 0,
      upkeepPerSec: 0,
      tradePartnersCount: 1,
      troopsPerSec: 0,
      provincesCount: 0,
      provinceGoldPerSec: 0,
      resourceSynergyPct: 0,
      buildingsTotal: 0,
      taxPolicy: 'balanced',
      economyDevLevel: 0,
      popGrowthPerSec: 0,
    };

    this.nations.push(puppet);
    this.nationById[puppetId] = puppet;
    this.syncTechMask(puppet);

    for (let i = 0; i < transferredIndices.length; i++) {
      const idx = transferredIndices[i];
      const tx = idx % this.gridW;
      const ty = (idx - tx) / this.gridW;
      this.setTileOwner(idx, tx, ty, puppetId);
      overlord.tilesCount = Math.max(1, overlord.tilesCount - 1);
      puppet.tilesCount++;
      this.nationSumX[overlordId] = Math.max(0, this.nationSumX[overlordId] - tx);
      this.nationSumY[overlordId] = Math.max(0, this.nationSumY[overlordId] - ty);
      this.updateTileAndNeighborsPixels(idx);
    }

    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (b.ownerId === overlordId && this.ownerGrid[b.y * this.gridW + b.x] === puppetId) {
        b.ownerId = puppetId;
      }
    }

    this.tradeMatrix[(overlordId << NATION_SHIFT) | puppetId] = 1;
    this.tradeMatrix[(puppetId << NATION_SHIFT) | overlordId] = 1;
    this.tradeMatrixDirty = true;
    this.militaryAccessMatrix[(overlordId << NATION_SHIFT) | puppetId] = 1;
    this.militaryAccessMatrix[(puppetId << NATION_SHIFT) | overlordId] = 1;
    this.setRelation(overlordId, puppetId, 65);
    overlord.aggressiveExpansion = Math.max(0, (overlord.aggressiveExpansion ?? 0) - 8);

    this.updateDynamicProvinces(true);
    this.recomputeCentroidsFast();
    this.refreshTightBoundingBoxes();
    this.econRatesDirty = true;
    this.pixelVersion++;

    if (overlord.id === this.localPlayerId) {
      sfx.playAlliance();
      this.pushEvent(
        `Negara Boneka "${puppet.name}" resmi dibentuk dari ${validProvs.length} provinsi (-8 AE, +Upeti & Aliansi Otomatis)!`,
        'alliance'
      );
    }
    return puppet;
  }

  private relocateCapitalToSafeTile(nation: Nation): boolean {
    if (!nation.alive || nation.tilesCount <= 0) return false;
    const minX = Math.max(1, this.bMinX[nation.id]);
    const maxX = Math.min(this.gridW - 2, this.bMaxX[nation.id]);
    const minY = Math.max(1, this.bMinY[nation.id]);
    const maxY = Math.min(this.gridH - 2, this.bMaxY[nation.id]);

    let bestX = -1;
    let bestY = -1;
    let bestScore = -Infinity;
    const step = nation.tilesCount > 200 ? 2 : 1;

    for (let y = minY; y <= maxY; y += step) {
      const rowBase = y * this.gridW;
      for (let x = minX; x <= maxX; x += step) {
        const idx = rowBase + x;
        if (this.ownerGrid[idx] !== nation.id) continue;
        const t = this.map.terrain[idx];
        if (t < TerrainType.Plains) continue;

        let friendlyN = 0;
        if (this.ownerGrid[idx - 1] === nation.id) friendlyN++;
        if (this.ownerGrid[idx + 1] === nation.id) friendlyN++;
        if (this.ownerGrid[idx - this.gridW] === nation.id) friendlyN++;
        if (this.ownerGrid[idx + this.gridW] === nation.id) friendlyN++;

        const dCentroid = Math.hypot(x - nation.centroidX, y - nation.centroidY);
        const plainsBonus = t === TerrainType.Plains ? 4 : 0;
        const score = friendlyN * 8 + plainsBonus - dCentroid * 0.25;
        if (score > bestScore) {
          bestScore = score;
          bestX = x;
          bestY = y;
        }
      }
    }

    if (bestX < 0) {
      for (let y = 1; y < this.gridH - 1 && bestX < 0; y++) {
        const rowBase = y * this.gridW;
        for (let x = 1; x < this.gridW - 1; x++) {
          if (this.ownerGrid[rowBase + x] === nation.id) {
            bestX = x;
            bestY = y;
            break;
          }
        }
      }
    }

    if (bestX >= 0) {
      nation.capitalX = bestX;
      nation.capitalY = bestY;
      return true;
    }
    return false;
  }

  private applyCapitalCollapse(defender: Nation, attacker: Nation | null, gx: number, gy: number) {
    if (!defender.alive || defender.tilesCount <= 0) return;
    const onCooldown = (defender.capitalRelocateCooldown ?? 0) > 0;
    if (!onCooldown) {
      const { plunderGold } = calculateCapitalPlunder(defender.gold);
      const taken = Math.min(defender.gold, plunderGold);
      if (attacker) {
        attacker.gold += Math.max(taken, attacker.isPlayer ? 25_000 : 12_000);
        this.recordWarExchange(attacker.id, defender.id, 0, 0, 0, true);
      }

      // Ibu kota = tonggak 75% segala bidang: saat takluk, 75% seluruh sektor hancur!
      defender.gold = Math.max(0, Math.round(defender.gold * 0.25));
      defender.troops = Math.max(0, Math.floor(defender.troops * 0.25));
      defender.workers = Math.max(0, Math.floor(defender.workers * 0.25));
      defender.stability = Math.max(5, Math.round(defender.stability * 0.25));

      // Hancurkan 75% (3 dari 4) bangunan aktif milik negara yang ibu kotanya runtuh
      let bCycle = 0;
      const survivingBuildings: Building[] = [];
      for (let i = 0; i < this.buildings.length; i++) {
        const b = this.buildings[i];
        if (b.ownerId !== defender.id) {
          survivingBuildings.push(b);
          continue;
        }
        bCycle = (bCycle + 1) % 4;
        if (bCycle === 0) {
          survivingBuildings.push(b);
        } else {
          b.hp = -999;
          if (this.effects.length < 100 && bCycle === 1) {
            this.effects.push({
              id: this.getId(),
              kind: 'explosion',
              x: b.x,
              y: b.y,
              age: 0,
              duration: 0.45,
              radius: 4,
              color: '#f97316',
            });
          }
        }
      }
      this.buildings = survivingBuildings;
    }

    // Jangan langsung muncul: ibu kota baru baru muncul setelah 15 detik!
    defender.capitalX = -1;
    defender.capitalY = -1;
    defender.capitalRelocateCooldown = 15;

    if (this.effects.length < 100) {
      this.effects.push({
        id: this.getId(),
        kind: 'shockwave',
        x: gx,
        y: gy,
        age: 0,
        duration: 0.85,
        radius: 14,
        color: '#fbbf24',
      });
    }
    if ((attacker && (attacker.isPlayer || defender.isPlayer)) || defender.isPlayer) {
      sfx.playBuild();
      this.pushEvent(
        attacker
          ? `Ibu kota ${defender.name} (${defender.capitalName}) direbut ${attacker.name}! 75% kekuatan hancur & ibu kota baru muncul dalam 15 detik.`
          : `Ibu kota ${defender.name} (${defender.capitalName}) runtuh! 75% sektor hancur & pulih 15 detik lagi.`,
        defender.isPlayer ? 'war' : 'victory'
      );
    }
  }

  private handleCapitalCapture(defender: Nation, attacker: Nation | null, gx: number, gy: number) {
    if (!defender.alive || defender.tilesCount <= 0) return;
    if (gx !== defender.capitalX || gy !== defender.capitalY) return;
    this.applyCapitalCollapse(defender, attacker, gx, gy);
  }

  public getBuildingsCountByOwner(ownerId: number): Record<BuildingType, number> {
    const counts = EMPTY_BUILDINGS_COUNT();
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (b.ownerId === ownerId) counts[b.type]++;
    }
    return counts;
  }

  public getFleetStats(ownerId: number): FleetStats {
    const counts = this.getBuildingsCountByOwner(ownerId);
    const hasCoast = this.coastTilesCounts[ownerId] > 0;
    const owner = this.getNation(ownerId);
    const traitFleetBonus = owner?.trait === 'maritime' && hasCoast ? 2 : 0;
    const maxShips = calculateFleetCap(hasCoast, counts.port, counts.shipyard) + traitFleetBonus;
    let transports = 0;
    let warships = 0;
    let tradeShips = 0;
    for (let i = 0; i < this.navalUnits.length; i++) {
      const u = this.navalUnits[i];
      if (u.ownerId !== ownerId || u.hp <= 0) continue;
      if (u.kind === 'transport') transports++;
      else if (u.kind === 'warship') warships++;
      else if (u.kind === 'trade') tradeShips++;
    }
    return {
      activeShips: transports + warships + tradeShips,
      maxShips,
      transports,
      warships,
      tradeShips,
    };
  }

  public setPlayerTroopRatio(ratio: number) {
    const p = this.getPlayer();
    if (!p) return;
    p.troopRatio = Math.max(0.05, Math.min(0.95, ratio));
    this.econRatesDirty = true;
  }

  public setPlayerAttackRatio(ratio: number) {
    const p = this.getPlayer();
    if (!p) return;
    p.attackRatio = Math.max(0.01, Math.min(1.0, ratio));
  }

  public toggleBorders() {
    this.hideBorders = !this.hideBorders;
    this.pixelsDirty = true;
    this.rebuildTerrainPixels();
  }

  public setSpeedMultiplier(mult: SpeedMultiplier) {
    this.config.speedMultiplier = mult;
  }

  public pushEvent(text: string, tone: GameEvent['tone'] = 'info') {
    this.events.unshift({
      id: this.getId(),
      text,
      tone,
      time: this.simTime,
    });
    if (this.events.length > 6) this.events.length = 6;
  }

  public getRelation(aId: number, bId: number): number {
    if (aId <= 0 || bId <= 0 || aId === bId || aId >= MAX_NATION_SLOTS || bId >= MAX_NATION_SLOTS) return 0;
    return this.relationMatrix[(aId << NATION_SHIFT) | bId];
  }

  public setRelation(aId: number, bId: number, value: number) {
    if (aId <= 0 || bId <= 0 || aId === bId || aId >= MAX_NATION_SLOTS || bId >= MAX_NATION_SLOTS) return;
    const clamped = Math.max(-100, Math.min(100, Math.round(value)));
    this.relationMatrix[(aId << NATION_SHIFT) | bId] = clamped;
    this.relationMatrix[(bId << NATION_SHIFT) | aId] = clamped;
  }

  public adjustRelation(aId: number, bId: number, delta: number): number {
    const next = this.getRelation(aId, bId) + delta;
    this.setRelation(aId, bId, next);
    return this.getRelation(aId, bId);
  }

  public hasTradePact(aId: number, bId: number): boolean {
    if (aId <= 0 || bId <= 0 || aId === bId || aId >= MAX_NATION_SLOTS || bId >= MAX_NATION_SLOTS) return false;
    return this.tradeMatrix[(aId << NATION_SHIFT) | bId] === 1;
  }

  public getVassalAttackCooldown(vassalId: number): number {
    if (vassalId <= 0 || vassalId >= MAX_NATION_SLOTS) return 0;
    return Math.max(0, this.vassalCommandCooldown[vassalId]);
  }

  public isAtWar(aId: number, bId: number): boolean {
    if (aId <= 0 || bId <= 0 || aId === bId) return false;
    if (this.areDiplomaticFriends(aId, bId) || this.getTruceRemaining(aId, bId) > 0) return false;
    for (let i = 0; i < this.attacks.length; i++) {
      const w = this.attacks[i];
      if ((w.attackerId === aId && w.targetId === bId) || (w.attackerId === bId && w.targetId === aId)) {
        return true;
      }
    }
    const key = aId < bId ? `${aId}-${bId}` : `${bId}-${aId}`;
    const lastWar = this.aiHostility.get(key) ?? -999;
    return this.simTime - lastWar < 14;
  }

  public getTruceRemaining(aId: number, bId: number): number {
    if (aId <= 0 || bId <= 0 || aId === bId || aId >= MAX_NATION_SLOTS || bId >= MAX_NATION_SLOTS) return 0;
    const until = this.truceMatrix[(aId << NATION_SHIFT) | bId];
    return Math.max(0, until - this.simTime);
  }

  public hasNonAggression(aId: number, bId: number): boolean {
    if (aId <= 0 || bId <= 0 || aId === bId || aId >= MAX_NATION_SLOTS || bId >= MAX_NATION_SLOTS) return false;
    return this.napMatrix[(aId << NATION_SHIFT) | bId] === 1;
  }

  public proposeNonAggression(fromId: number, toId: number): boolean {
    const from = this.getNation(fromId);
    const to = this.getNation(toId);
    if (!from || !to || !from.alive || !to.alive || fromId === toId) return false;
    if (from.isZombie || to.isZombie) {
      if (from.id === this.localPlayerId) this.pushEvent('Horde Zombie tidak menerima pakta apa pun!', 'war');
      return false;
    }
    if (this.hasNonAggression(fromId, toId) || this.isAtWar(fromId, toId)) return false;
    if (!to.isPlayer && this.getRelation(fromId, toId) < -25) {
      if (from.id === this.localPlayerId) this.pushEvent(`${to.name} menolak Pakta Non-Agresi karena relasi buruk.`, 'war');
      return false;
    }
    this.napMatrix[(fromId << NATION_SHIFT) | toId] = 1;
    this.napMatrix[(toId << NATION_SHIFT) | fromId] = 1;
    this.truceMatrix[(fromId << NATION_SHIFT) | toId] = Math.max(
      this.truceMatrix[(fromId << NATION_SHIFT) | toId],
      this.simTime + 35
    );
    this.truceMatrix[(toId << NATION_SHIFT) | fromId] = this.truceMatrix[(fromId << NATION_SHIFT) | toId];
    this.adjustRelation(fromId, toId, 16);
    if (from.id === this.localPlayerId || to.id === this.localPlayerId) {
      sfx.playAlliance();
      this.pushEvent(
        `Pakta Non-Agresi 35d disepakati dengan ${to.id === this.localPlayerId ? from.name : to.name}!`,
        'alliance'
      );
    }
    return true;
  }

  public sendDiplomaticAction(fromId: number, toId: number, action: 'improve' | 'insult'): boolean {
    const from = this.getNation(fromId);
    const to = this.getNation(toId);
    if (!from || !to || !from.alive || !to.alive || fromId === toId) return false;
    if (action === 'improve') {
      const cost = 12_000;
      if (from.gold < cost) {
        if (from.isPlayer) this.pushEvent('Butuh 12K emas untuk mengirim utusan diplomatik.', 'info');
        return false;
      }
      from.gold -= cost;
      this.adjustRelation(fromId, toId, 20);
      if (from.isPlayer) {
        sfx.playAlliance();
        this.pushEvent(`Relasi dengan ${to.name} membaik (+20).`, 'alliance');
      }
      return true;
    } else {
      this.adjustRelation(fromId, toId, -28);
      if (from.isPlayer) {
        this.pushEvent(`Mengirim nota keras ke ${to.name} (-28 Relasi).`, 'war');
      }
      return true;
    }
  }

  private getWarPairKey(aId: number, bId: number): number {
    const lo = aId < bId ? aId : bId;
    const hi = aId < bId ? bId : aId;
    return (lo << NATION_SHIFT) | hi;
  }

  private recordWarExchange(
    attackerId: number,
    defenderId: number,
    attackerLoss: number,
    defenderLoss: number,
    tilesCaptured: number,
    capitalCaptured = false
  ) {
    if (attackerId <= 0 || defenderId <= 0 || attackerId === defenderId) return;
    const lo = attackerId < defenderId ? attackerId : defenderId;
    const key = this.getWarPairKey(attackerId, defenderId);
    let entry = this.warDamageMap.get(key);
    if (!entry) {
      entry = { aLosses: 0, bLosses: 0, aTiles: 0, bTiles: 0, capCapturedBy: 0 };
      this.warDamageMap.set(key, entry);
    }
    if (attackerId === lo) {
      entry.aLosses += attackerLoss;
      entry.bLosses += defenderLoss;
      entry.aTiles += tilesCaptured;
    } else {
      entry.bLosses += attackerLoss;
      entry.aLosses += defenderLoss;
      entry.bTiles += tilesCaptured;
    }
    if (capitalCaptured) entry.capCapturedBy = attackerId;
  }

  public getWarSummary(nationId: number, enemyId: number): WarSummary | null {
    const nation = this.getNation(nationId);
    const enemy = this.getNation(enemyId);
    if (!nation || !enemy || !nation.alive || !enemy.alive || nationId === enemyId) return null;
    const key = this.getWarPairKey(nationId, enemyId);
    const wd = this.warDamageMap.get(key);
    const lo = nationId < enemyId ? nationId : enemyId;
    const myLosses = wd ? (nationId === lo ? wd.aLosses : wd.bLosses) : 0;
    const theirLosses = wd ? (nationId === lo ? wd.bLosses : wd.aLosses) : 0;
    const myCaptured = wd ? (nationId === lo ? wd.aTiles : wd.bTiles) : 0;
    const theirCaptured = wd ? (nationId === lo ? wd.bTiles : wd.aTiles) : 0;
    const capFallen = !this.isCapitalIntact(enemy) || wd?.capCapturedBy === nationId;
    const netTiles = myCaptured - theirCaptured;
    const netLossRatio = (theirLosses - myLosses) / Math.max(1500, theirLosses + myLosses + 1500);
    const rawScore =
      netTiles * 0.45 + netLossRatio * 48 + (capFallen ? 26 : 0) + (wd?.capCapturedBy === enemyId ? -26 : 0);
    const warscore = Math.max(-100, Math.min(100, Math.round(rawScore)));
    return {
      enemyId,
      enemyName: enemy.name,
      enemyColor: enemy.color.hex,
      warscore,
      playerCasualties: Math.round(myLosses),
      enemyCasualties: Math.round(theirLosses),
      enemyCapitalFallen: capFallen,
      enemyTiles: enemy.tilesCount,
      canEnforcePeace: warscore >= -25,
      aeCostEstimate: Math.round(Math.max(0, myCaptured * 0.08)),
    };
  }

  public getActiveWarSummaries(nationId: number): WarSummary[] {
    const out: WarSummary[] = [];
    const seen = new Set<number>();
    for (let i = 0; i < this.attacks.length; i++) {
      const w = this.attacks[i];
      const other = w.attackerId === nationId ? w.targetId : w.targetId === nationId ? w.attackerId : 0;
      if (other > 0 && !seen.has(other)) {
        seen.add(other);
        const s = this.getWarSummary(nationId, other);
        if (s) out.push(s);
      }
    }
    for (const key of this.warDamageMap.keys()) {
      const lo = key >> NATION_SHIFT;
      const hi = key & (MAX_NATION_SLOTS - 1);
      const other = lo === nationId ? hi : hi === nationId ? lo : 0;
      if (other > 0 && !seen.has(other) && this.isAtWar(nationId, other)) {
        seen.add(other);
        const s = this.getWarSummary(nationId, other);
        if (s) out.push(s);
      }
    }
    return out;
  }

  public negotiatePeace(fromId: number, toId: number, terms: PeaceTerms = {}): boolean {
    const from = this.getNation(fromId);
    const to = this.getNation(toId);
    if (!from || !to || !from.alive || !to.alive || fromId === toId) return false;
    if (from.isZombie || to.isZombie) {
      if (from.id === this.localPlayerId) {
        this.pushEvent('Horde Zombie menolak perjanjian damai — harus dibasmi total!', 'war');
      }
      return false;
    }
    const summary = this.getWarSummary(fromId, toId);
    const ws = summary?.warscore ?? 0;

    const demandProvs = Math.max(0, Math.min(6, Math.round(terms.demandProvinces ?? 0)));
    const treatyCost =
      demandProvs * 14 +
      (terms.warReparations ? 16 : 0) +
      (terms.vassalize ? 48 : 0) +
      (terms.humiliate ? 14 : 0) +
      (terms.dmz ? 12 : 0) +
      (terms.returnAllyTerritory ? 10 : 0);

    if (treatyCost > 0 && ws + 12 < treatyCost) {
      if (from.isPlayer) {
        this.pushEvent(
          `Skor Perang (${ws}%) belum cukup untuk tuntutan ini (butuh ~${Math.max(5, treatyCost - 12)}%).`,
          'war'
        );
      }
      return false;
    }

    // Halt active hostilities & clear NAP break
    this.haltMutualAttacks(fromId, toId);
    const key = this.getWarPairKey(fromId, toId);
    this.warDamageMap.delete(key);
    this.aiHostility.delete(fromId < toId ? `${fromId}-${toId}` : `${toId}-${fromId}`);
    this.truceMatrix[(fromId << NATION_SHIFT) | toId] = this.simTime + (terms.dmz ? 95 : 55);
    this.truceMatrix[(toId << NATION_SHIFT) | fromId] = this.simTime + (terms.dmz ? 95 : 55);

    let transferredTiles = 0;
    if (demandProvs > 0 && to.tilesCount > 4) {
      // Cede border tiles closest to `from` centroid (up to demandProvs * 24 tiles, keeping capital safe unless vassalized)
      const maxTake = Math.min(Math.max(4, to.tilesCount - 4), demandProvs * 24);
      const candidates: Array<{ idx: number; x: number; y: number; dist: number }> = [];
      const minX = Math.max(0, this.bMinX[toId]);
      const maxX = Math.min(this.gridW - 1, this.bMaxX[toId]);
      const minY = Math.max(0, this.bMinY[toId]);
      const maxY = Math.min(this.gridH - 1, this.bMaxY[toId]);
      for (let y = minY; y <= maxY; y++) {
        const row = y * this.gridW;
        for (let x = minX; x <= maxX; x++) {
          const idx = row + x;
          if (this.ownerGrid[idx] !== toId) continue;
          if (x === to.capitalX && y === to.capitalY) continue;
          const d = (x - from.centroidX) * (x - from.centroidX) + (y - from.centroidY) * (y - from.centroidY);
          candidates.push({ idx, x, y, dist: d });
        }
      }
      candidates.sort((a, b) => a.dist - b.dist);
      const limit = Math.min(maxTake, candidates.length);
      for (let i = 0; i < limit; i++) {
        const c = candidates[i];
        this.setTileOwner(c.idx, c.x, c.y, fromId);
        from.tilesCount++;
        to.tilesCount = Math.max(1, to.tilesCount - 1);
        this.nationSumX[toId] = Math.max(0, this.nationSumX[toId] - c.x);
        this.nationSumY[toId] = Math.max(0, this.nationSumY[toId] - c.y);
        this.updateTileAndNeighborsPixels(c.idx);
        transferredTiles++;
      }
    }

    if (terms.warReparations) {
      to.warReparationsTo = fromId;
      to.warReparationsUntil = this.simTime + 55;
      const lump = Math.min(Math.round(to.gold * 0.25), 75_000);
      if (lump > 0) {
        to.gold -= lump;
        from.gold += lump;
      }
    }

    if (terms.dmz) {
      to.dmzUntil = this.simTime + 90;
      to.troops = Math.max(100, to.troops * 0.85);
      if (from.isPlayer) this.pushEvent(`Zona Demiliterisasi (DMZ) ditetapkan di perbatasan ${to.name} (90d).`, 'alliance');
    }

    if (terms.returnAllyTerritory && from.allies.length > 0) {
      const ally = this.getNation(from.allies[0]);
      if (ally && ally.alive) {
        this.adjustRelation(fromId, ally.id, 22);
        const gift = Math.min(Math.round(to.gold * 0.1), 25_000);
        if (gift > 0) {
          to.gold -= gift;
          ally.gold += gift;
        }
        if (from.isPlayer) this.pushEvent(`Wilayah & pampasan dikembalikan ke sekutu ${ally.name} (+22 Relasi)!`, 'alliance');
      }
    }

    if (terms.humiliate) {
      to.stability = Math.max(15, to.stability - 12);
      from.stability = Math.min(100, from.stability + 8);
    }

    if (terms.vassalize && !to.isPlayer && to.tilesCount < from.tilesCount * 1.1) {
      to.vassalOf = fromId;
      to.puppetLoyalty = 62;
      to.puppetMandate = 'economy';
      to.puppetTributePct = 20;
      to.puppetSdaSharePct = 10;
      to.puppetMilitaryAccess = true;
    }

    const aeGain = Math.round(demandProvs * 4.5 + (terms.vassalize ? 12 : 0) + (terms.dmz ? 2 : 0));
    const govDef = GOVERNMENT_DEFS[from.government ?? 'republic'];
    const dipScale = 1 - Math.min(0.45, govDef.aeDecayBonus + ((from.legacies ?? []).includes('grand_diplomacy') ? 0.2 : 0));
    from.aggressiveExpansion = Math.min(100, (from.aggressiveExpansion ?? 0) + Math.round(aeGain * dipScale));

    this.adjustRelation(fromId, toId, terms.demandProvinces || terms.vassalize ? -8 : 18);
    this.updateDynamicProvinces(true);
    this.refreshTightBoundingBoxes();
    this.pixelVersion++;

    if (from.isPlayer || to.isPlayer) {
      sfx.playAlliance();
      const extra =
        transferredTiles > 0 ? ` (+${transferredTiles} wilayah diserahkan)` : terms.warReparations ? ' (+Pampasan Perang)' : '';
      this.pushEvent(`Perjanjian Damai ditandatangani antara ${from.name} & ${to.name}${extra}.`, 'alliance');
    }
    return true;
  }

  public evaluateBattleOdds(attackerId: number, gx: number, gy: number): BattleOddsPreview | null {
    const atk = this.getNation(attackerId);
    if (!atk || !atk.alive || gx < 0 || gx >= this.gridW || gy < 0 || gy >= this.gridH) return null;
    const idx = gy * this.gridW + gx;
    const terrain = this.map.terrain[idx] as TerrainType;
    if (terrain < TerrainType.Plains) return null;

    const targetOwnerId = this.ownerGrid[idx];
    const def = targetOwnerId > 0 ? this.getNation(targetOwnerId) : undefined;
    const pId = this.provinceGrid[idx];
    const pName = pId > 0 ? this.map.provinceNames[pId] ?? `Provinsi ${pId}` : 'Perbatasan';
    const terrainMult = getTerrainDefenseMultiplier(terrain);
    const fortLv = pId > 0 && this.provinceFortLv ? this.provinceFortLv[pId] ?? 0 : 0;

    let hasDef = false;
    let hasBunker = false;
    let hasArt = false;
    if (targetOwnerId > 0) {
      for (let i = 0; i < this.buildings.length; i++) {
        const b = this.buildings[i];
        if (b.ownerId !== targetOwnerId) continue;
        const d2 = (b.x - gx) * (b.x - gx) + (b.y - gy) * (b.y - gy);
        if (b.type === 'defense' && d2 <= 14 * 14) hasDef = true;
        else if (b.type === 'bunker' && d2 <= 16 * 16) hasBunker = true;
        else if (b.type === 'artillery' && d2 <= 28 * 28) hasArt = true;
      }
    }

    const fortMult = (hasDef ? 1.85 : 1.0) * (hasBunker ? 1.55 : 1.0) * (hasArt ? 1.25 : 1.0) * (1 + fortLv * 0.18);
    const supplyRefX = atk.capitalX >= 0 ? atk.capitalX : atk.centroidX;
    const supplyRefY = atk.capitalY >= 0 ? atk.capitalY : atk.centroidY;
    const dist = supplyRefX >= 0 ? Math.hypot(gx - supplyRefX, gy - supplyRefY) : 0;
    const supplyPen = atk.tilesCount > 80 && dist > 190 ? Math.min(0.5, (dist - 190) / 520) : 0;
    const supplyMult = 1 + supplyPen;

    const defenderDensity = def && def.tilesCount > 0 ? def.troops / def.tilesCount : 0;
    const estimatedCost = calculateTileCaptureCost({
      terrain,
      isNeutral: targetOwnerId === 0,
      defenderDensity,
      hasDefensePost: hasDef,
      hasBunkerAura: hasBunker,
      hasArtilleryAura: hasArt,
      defenderControlsProvince: pId > 0 && this.provinceController[pId] === targetOwnerId,
      defenderIsTraitor: !!def && def.traitorUntil > this.simTime,
      inFallout: this.falloutGrid[idx] > 0,
      supplyDistancePenalty: supplyPen,
      attackerDoctrine: atk.doctrine ?? 'balanced',
      defenderDoctrine: def?.doctrine ?? 'balanced',
      attackerCapitalIntact: this.isCapitalIntact(atk),
      defenderCapitalIntact: def ? this.isCapitalIntact(def) : true,
    });

    const atkPower = Math.max(100, atk.troops * atk.attackRatio * (atk.advisors?.general ? 1 + atk.advisors.general.level * 0.07 : 1));
    const defResistance = targetOwnerId === 0 ? 1200 : Math.max(1200, (def?.troops ?? 0) * 0.36 * terrainMult * fortMult * supplyMult);
    const ratio = atkPower / defResistance;
    const winChancePct = Math.max(6, Math.min(97, Math.round(50 + Math.atan(ratio - 1.0) * 34)));

    let advantageLabel: BattleOddsPreview['advantageLabel'] = 'Seimbang';
    if (winChancePct >= 78) advantageLabel = 'Sangat Menguntungkan';
    else if (winChancePct >= 61) advantageLabel = 'Unggul';
    else if (winChancePct <= 28) advantageLabel = 'Bahaya Berat';
    else if (winChancePct <= 44) advantageLabel = 'Berisiko';

    let hint = 'Serang serentak dari beberapa sisi untuk bonus Pengepungan (-38% korban).';
    if (terrain === TerrainType.Mountain) {
      hint = 'Pegunungan memberi +145% pertahanan musuh — kepung lembah atau kirim Pembom!';
    } else if (hasBunker || hasDef || fortLv >= 2) {
      hint = 'Sektor berbenteng kuat! Gunakan Tank/Pembom untuk menjebol pertahanan.';
    } else if (supplyPen > 0.12) {
      hint = 'Jalur suplai jauh dari ibu kota — bangun Depo Logistik agar pasukan tidak kehabisan daya.';
    } else if (winChancePct >= 75) {
      hint = 'Celah strategis ideal! Gunakan Doktrin Blitzkrieg untuk menerobos cepat.';
    }

    return {
      targetX: gx,
      targetY: gy,
      targetOwnerId,
      targetOwnerName: def ? def.name : 'Wilayah Bebas',
      targetOwnerColor: def ? def.color.hex : '#94a3b8',
      terrainName: getTerrainLabel(terrain),
      provinceName: pName,
      terrainMult,
      fortMult,
      supplyMult,
      winChancePct,
      estimatedCostPerTile: Math.round(estimatedCost * (1 + fortLv * 0.18)),
      advantageLabel,
      hint,
    };
  }

  private computeStrategicMissions(player: Nation | null, buildingsCount: Record<BuildingType, number>): StrategicMission[] {
    if (!player) return [];
    const totalBuilt = Object.values(buildingsCount).reduce((a, b) => a + b, 0);
    const econScore = Math.min(100, Math.round(((player.economyDevLevel ?? 0) * 25 + buildingsCount.city * 20 + buildingsCount.bank * 25)));
    const courtScore = Math.min(100, Math.round(((Object.keys(player.advisors ?? {}).length) * 35 + ((player.legacies ?? []).length) * 35)));
    const landPct = this.map.totalLandTiles > 0 ? (player.tilesCount / this.map.totalLandTiles) * 100 : 0;
    const hegemonyScore = Math.min(100, Math.round((landPct / 20) * 100));
    const techScore = Math.min(100, Math.round(((player.unlockedTechs ?? []).length / 4) * 100));
    const vassalsCount = this.nations.reduce(
      (acc, n) => acc + (n.alive && n.vassalOf === player.id ? 1 : 0),
      0
    );
    const puppetScore = Math.min(100, vassalsCount > 0 ? 100 : Math.min(90, (player.provincesCount ?? 0) * 20));
    const buildScore = Math.min(100, Math.round((totalBuilt / 6) * 100));
    return [
      {
        id: 'econ_boom',
        title: 'Arsitek Ekonomi',
        desc: 'Kembangkan Ekonomi & Kota/Bank untuk stabilitas surplus emas.',
        progressPct: econScore,
        completed: econScore >= 100,
        claimed: this.claimedAmbitions.has('econ_boom'),
        rewardLabel: '+90K Emas',
        rewardGold: 90_000,
        rewardRp: 25,
      },
      {
        id: 'royal_court',
        title: 'Dewan Penasihat Agung',
        desc: 'Lantik minimal 2 Penasihat & sahkan 1 Warisan Negara.',
        progressPct: courtScore,
        completed: courtScore >= 100,
        claimed: this.claimedAmbitions.has('royal_court'),
        rewardLabel: '+110K Emas · +40 RP',
        rewardGold: 110_000,
        rewardRp: 40,
      },
      {
        id: 'infra_builder',
        title: 'Fondasi Infrastruktur',
        desc: 'Bangun total 6 struktur 8-bit strategis di wilayahmu.',
        progressPct: buildScore,
        completed: buildScore >= 100,
        claimed: this.claimedAmbitions.has('infra_builder'),
        rewardLabel: '+75K Emas · +30 RP',
        rewardGold: 75_000,
        rewardRp: 30,
      },
      {
        id: 'puppet_master',
        title: 'Penguasa Negara Boneka',
        desc: 'Ciptakan atau tundukkan minimal 1 Negara Boneka setia.',
        progressPct: puppetScore,
        completed: puppetScore >= 100,
        claimed: this.claimedAmbitions.has('puppet_master'),
        rewardLabel: '+120K Emas',
        rewardGold: 120_000,
        rewardRp: 35,
      },
      {
        id: 'tech_leap',
        title: 'Revolusi Doktrin & Riset',
        desc: 'Buka 4 Teknologi Nasional strategis.',
        progressPct: techScore,
        completed: techScore >= 100,
        claimed: this.claimedAmbitions.has('tech_leap'),
        rewardLabel: '+140K Emas · +60 RP',
        rewardGold: 140_000,
        rewardRp: 60,
      },
      {
        id: 'hegemony',
        title: 'Hegemonia Regional',
        desc: 'Kuasai 20% wilayah daratan peta melalui strategi taktis.',
        progressPct: hegemonyScore,
        completed: hegemonyScore >= 100,
        claimed: this.claimedAmbitions.has('hegemony'),
        rewardLabel: '+250K Emas · +90 RP',
        rewardGold: 250_000,
        rewardRp: 90,
      },
    ];
  }

  public hasMilitaryAccess(aId: number, bId: number): boolean {
    if (aId <= 0 || bId <= 0 || aId === bId || aId >= MAX_NATION_SLOTS || bId >= MAX_NATION_SLOTS) return false;
    return this.militaryAccessMatrix[(aId << NATION_SHIFT) | bId] === 1;
  }

  public toggleMilitaryAccess(fromId: number, toId: number): boolean {
    const from = this.getNation(fromId);
    const to = this.getNation(toId);
    if (!from || !to || !from.alive || !to.alive || fromId === toId || from.isZombie || to.isZombie) return false;
    const keyA = (fromId << NATION_SHIFT) | toId;
    const keyB = (toId << NATION_SHIFT) | fromId;
    if (this.militaryAccessMatrix[keyA] === 1) {
      this.militaryAccessMatrix[keyA] = 0;
      this.militaryAccessMatrix[keyB] = 0;
      this.adjustRelation(fromId, toId, -6);
      if (fromId === this.localPlayerId) {
        this.pushEvent(`Akses Militer dengan ${to.name} dicabut.`, 'info');
      }
      return true;
    }
    if (this.isAtWar(fromId, toId) || (!to.isPlayer && this.getRelation(fromId, toId) < -15)) {
      if (fromId === this.localPlayerId) {
        this.pushEvent(`${to.name} menolak Akses Militer karena hubungan tegang.`, 'war');
      }
      return false;
    }
    this.militaryAccessMatrix[keyA] = 1;
    this.militaryAccessMatrix[keyB] = 1;
    this.adjustRelation(fromId, toId, 10);
    if (fromId === this.localPlayerId || toId === this.localPlayerId) {
      sfx.playAlliance();
      this.pushEvent(`Akses Militer lintas batas disepakati dengan ${toId === this.localPlayerId ? from.name : to.name}!`, 'alliance');
    }
    return true;
  }

  public isGuaranteedBy(targetId: number, guarantorId: number): boolean {
    if (targetId <= 0 || guarantorId <= 0 || targetId === guarantorId || targetId >= MAX_NATION_SLOTS || guarantorId >= MAX_NATION_SLOTS) {
      return false;
    }
    return this.guaranteeMatrix[(guarantorId << NATION_SHIFT) | targetId] === 1;
  }

  public toggleGuarantee(guarantorId: number, targetId: number): boolean {
    const guarantor = this.getNation(guarantorId);
    const target = this.getNation(targetId);
    if (!guarantor || !target || !guarantor.alive || !target.alive || guarantorId === targetId) return false;
    if (guarantor.isZombie || target.isZombie) return false;
    const key = (guarantorId << NATION_SHIFT) | targetId;
    if (this.guaranteeMatrix[key] === 1) {
      this.guaranteeMatrix[key] = 0;
      this.adjustRelation(guarantorId, targetId, -12);
      if (guarantorId === this.localPlayerId) {
        this.pushEvent(`Jaminan Kemerdekaan terhadap ${target.name} dicabut.`, 'info');
      }
      return true;
    }
    if (this.isAtWar(guarantorId, targetId)) return false;
    this.guaranteeMatrix[key] = 1;
    this.adjustRelation(guarantorId, targetId, 24);
    if (guarantorId === this.localPlayerId || targetId === this.localPlayerId) {
      sfx.playAlliance();
      this.pushEvent(
        `${guarantor.name} menjamin kemerdekaan ${target.name} (+24 Relasi, auto-bela jika diserang)!`,
        'alliance'
      );
    }
    return true;
  }

  public hasEmbargo(aId: number, bId: number): boolean {
    if (aId <= 0 || bId <= 0 || aId === bId || aId >= MAX_NATION_SLOTS || bId >= MAX_NATION_SLOTS) return false;
    return this.embargoMatrix[(aId << NATION_SHIFT) | bId] === 1;
  }

  public toggleEmbargo(fromId: number, toId: number): boolean {
    const from = this.getNation(fromId);
    const to = this.getNation(toId);
    if (!from || !to || !from.alive || !to.alive || fromId === toId) return false;
    const kA = (fromId << NATION_SHIFT) | toId;
    const kB = (toId << NATION_SHIFT) | fromId;
    if (this.embargoMatrix[kA] === 1) {
      this.embargoMatrix[kA] = 0;
      this.embargoMatrix[kB] = 0;
      this.tradeMatrixDirty = true;
      this.econRatesDirty = true;
      this.adjustRelation(fromId, toId, 8);
      if (fromId === this.localPlayerId) {
        this.pushEvent(`Embargo ekonomi atas ${to.name} dicabut.`, 'info');
      }
      return true;
    }
    if (this.hasTradePact(fromId, toId)) {
      this.breakTradePact(fromId, toId);
    }
    this.embargoMatrix[kA] = 1;
    this.embargoMatrix[kB] = 1;
    this.tradeMatrixDirty = true;
    this.econRatesDirty = true;
    this.adjustRelation(fromId, toId, -26);
    if (fromId === this.localPlayerId || toId === this.localPlayerId) {
      this.pushEvent(`Embargo Ekonomi diberlakukan ke ${to.name} (-12% dagang & -26 Relasi)!`, 'war');
    }
    return true;
  }

  public hasDefensePact(aId: number, bId: number): boolean {
    if (aId <= 0 || bId <= 0 || aId === bId || aId >= MAX_NATION_SLOTS || bId >= MAX_NATION_SLOTS) return false;
    return this.defensePactMatrix[(aId << NATION_SHIFT) | bId] === 1;
  }

  public toggleDefensePact(fromId: number, toId: number): boolean {
    const from = this.getNation(fromId);
    const to = this.getNation(toId);
    if (!from || !to || !from.alive || !to.alive || fromId === toId || from.isZombie || to.isZombie) return false;
    const kA = (fromId << NATION_SHIFT) | toId;
    const kB = (toId << NATION_SHIFT) | fromId;
    if (this.defensePactMatrix[kA] === 1) {
      this.defensePactMatrix[kA] = 0;
      this.defensePactMatrix[kB] = 0;
      this.adjustRelation(fromId, toId, -10);
      if (fromId === this.localPlayerId) this.pushEvent(`Pakta Pertahanan dengan ${to.name} dicabut.`, 'info');
      return true;
    }
    if (this.isAtWar(fromId, toId)) {
      if (fromId === this.localPlayerId) this.pushEvent('Tidak bisa Pakta Pertahanan saat berperang!', 'info');
      return false;
    }
    if (!to.isPlayer && this.getRelation(fromId, toId) < 0) {
      if (fromId === this.localPlayerId) this.pushEvent(`${to.name} menolak Pakta Pertahanan (relasi terlalu rendah).`, 'info');
      return false;
    }
    this.defensePactMatrix[kA] = 1;
    this.defensePactMatrix[kB] = 1;
    this.adjustRelation(fromId, toId, 18);
    if (fromId === this.localPlayerId) {
      sfx.playAlliance();
      this.pushEvent(`Pakta Pertahanan Bersama ditandatangani dengan ${to.name}!`, 'alliance');
    }
    return true;
  }

  public hasFreeTariff(aId: number, bId: number): boolean {
    if (aId <= 0 || bId <= 0 || aId === bId || aId >= MAX_NATION_SLOTS || bId >= MAX_NATION_SLOTS) return false;
    return this.freeTariffMatrix[(aId << NATION_SHIFT) | bId] === 1;
  }

  public toggleFreeTariff(fromId: number, toId: number): boolean {
    const from = this.getNation(fromId);
    const to = this.getNation(toId);
    if (!from || !to || !from.alive || !to.alive || fromId === toId || from.isZombie || to.isZombie) return false;
    const kA = (fromId << NATION_SHIFT) | toId;
    const kB = (toId << NATION_SHIFT) | fromId;
    if (this.freeTariffMatrix[kA] === 1) {
      this.freeTariffMatrix[kA] = 0;
      this.freeTariffMatrix[kB] = 0;
      this.econRatesDirty = true;
      if (fromId === this.localPlayerId) this.pushEvent(`Zona Bebas Tarif dengan ${to.name} diakhiri.`, 'info');
      return true;
    }
    if (this.hasEmbargo(fromId, toId) || this.isAtWar(fromId, toId)) {
      if (fromId === this.localPlayerId) this.pushEvent('Tidak bisa Zona Bebas Tarif saat embargo/perang!', 'info');
      return false;
    }
    const cost = 22_000;
    if (from.gold < cost) {
      if (fromId === this.localPlayerId) this.pushEvent('Kas tidak cukup (butuh 22K emas).', 'info');
      return false;
    }
    from.gold -= cost;
    this.freeTariffMatrix[kA] = 1;
    this.freeTariffMatrix[kB] = 1;
    this.tradeMatrixDirty = true;
    this.econRatesDirty = true;
    this.adjustRelation(fromId, toId, 14);
    if (fromId === this.localPlayerId) {
      sfx.playAlliance();
      this.pushEvent(`Zona Bebas Tarif aktif bersama ${to.name} (+dagang & +14 relasi)!`, 'alliance');
    }
    return true;
  }

  public isSupportingIndep(supporterId: number, vassalId: number): boolean {
    if (supporterId <= 0 || vassalId <= 0 || supporterId === vassalId || supporterId >= MAX_NATION_SLOTS || vassalId >= MAX_NATION_SLOTS) return false;
    return this.supportIndepMatrix[(supporterId << NATION_SHIFT) | vassalId] === 1;
  }

  public toggleSupportIndependence(supporterId: number, vassalId: number): boolean {
    const supporter = this.getNation(supporterId);
    const vassal = this.getNation(vassalId);
    if (!supporter || !vassal || !supporter.alive || !vassal.alive || supporterId === vassalId) return false;
    const key = (supporterId << NATION_SHIFT) | vassalId;
    if (this.supportIndepMatrix[key] === 1) {
      this.supportIndepMatrix[key] = 0;
      if (supporterId === this.localPlayerId) this.pushEvent(`Dukungan kemerdekaan untuk ${vassal.name} dicabut.`, 'info');
      return true;
    }
    if (vassal.vassalOf === null) {
      if (supporterId === this.localPlayerId) this.pushEvent(`${vassal.name} bukan negara boneka.`, 'info');
      return false;
    }
    if (vassal.vassalOf === supporterId) {
      if (supporterId === this.localPlayerId) this.pushEvent('Tidak bisa mendukung kemerdekaan boneka sendiri!', 'info');
      return false;
    }
    const cost = 35_000;
    if (supporter.gold < cost) {
      if (supporterId === this.localPlayerId) this.pushEvent('Kas tidak cukup (butuh 35K emas).', 'info');
      return false;
    }
    supporter.gold -= cost;
    this.supportIndepMatrix[key] = 1;
    vassal.puppetLoyalty = Math.max(0, (vassal.puppetLoyalty ?? 70) - 14);
    this.adjustRelation(supporterId, vassalId, 20);
    if (vassal.vassalOf) this.adjustRelation(supporterId, vassal.vassalOf, -28);
    if (supporterId === this.localPlayerId) {
      sfx.playBuild();
      this.pushEvent(`Dukungan kemerdekaan dikirim ke ${vassal.name} (-14 loyalitas boneka)!`, 'alliance');
    }
    return true;
  }

  public setPuppetPolicy(
    overlordId: number,
    puppetId: number,
    patch: {
      mandate?: PuppetMandate;
      tributePct?: number;
      sdaSharePct?: number;
      militaryAccess?: boolean;
      forceJoinWar?: boolean;
      forceEmbargo?: boolean;
    }
  ): boolean {
    const overlord = this.getNation(overlordId);
    const puppet = this.getNation(puppetId);
    if (!overlord || !puppet || !puppet.alive || puppet.vassalOf !== overlordId) {
      if (overlord?.isPlayer) this.pushEvent('Negara ini bukan negara bonekamu.', 'info');
      return false;
    }
    const curLoyalty = puppet.puppetLoyalty ?? 72;
    const prevTrib = puppet.puppetTributePct ?? 20;
    if (patch.tributePct !== undefined) {
      const nextTrib = Math.max(0, Math.min(50, Math.round(patch.tributePct)));
      if (nextTrib > prevTrib + 10 && shouldPuppetRefuseOrder(curLoyalty, 2)) {
        if (overlord.isPlayer) this.pushEvent(`Loyalitas ${puppet.name} terlalu rendah untuk naikkan upeti!`, 'war');
        return false;
      }
      puppet.puppetTributePct = nextTrib;
      if (nextTrib > prevTrib) puppet.puppetLoyalty = Math.max(0, curLoyalty - Math.round((nextTrib - prevTrib) * 0.45));
      else if (nextTrib < prevTrib) puppet.puppetLoyalty = Math.min(100, curLoyalty + Math.round((prevTrib - nextTrib) * 0.3));
    }
    if (patch.sdaSharePct !== undefined) {
      puppet.puppetSdaSharePct = Math.max(0, Math.min(40, Math.round(patch.sdaSharePct)));
    }
    if (patch.mandate !== undefined) {
      puppet.puppetMandate = patch.mandate;
      const mDef = PUPPET_MANDATE_DEFS[patch.mandate];
      if (overlord.isPlayer) this.pushEvent(`Mandat ${puppet.name}: ${mDef.label}.`, 'alliance');
    }
    if (patch.militaryAccess !== undefined) {
      puppet.puppetMilitaryAccess = patch.militaryAccess;
      const kA = (overlordId << NATION_SHIFT) | puppetId;
      const kB = (puppetId << NATION_SHIFT) | overlordId;
      this.militaryAccessMatrix[kA] = patch.militaryAccess ? 1 : 0;
      this.militaryAccessMatrix[kB] = patch.militaryAccess ? 1 : 0;
    }
    if (patch.forceJoinWar !== undefined) {
      if (patch.forceJoinWar && shouldPuppetRefuseOrder(puppet.puppetLoyalty ?? 72, 3)) {
        if (overlord.isPlayer) this.pushEvent(`Loyalitas ${puppet.name} terlalu rendah untuk wajib ikut perang!`, 'war');
        return false;
      }
      puppet.puppetForceJoinWar = patch.forceJoinWar;
      if (patch.forceJoinWar) puppet.puppetLoyalty = Math.max(0, (puppet.puppetLoyalty ?? 72) - 8);
    }
    if (patch.forceEmbargo !== undefined) {
      puppet.puppetForceEmbargo = patch.forceEmbargo;
      if (patch.forceEmbargo) puppet.puppetLoyalty = Math.max(0, (puppet.puppetLoyalty ?? 72) - 4);
    }
    this.econRatesDirty = true;
    return true;
  }

  public setHistoricalGovernment(nationId: number, govId: HistoricalGovId): boolean {
    const n = this.getNation(nationId);
    const def = HISTORICAL_GOV_DEFS.find((g) => g.id === govId);
    if (!n || !n.alive || !def) return false;
    const prevId = ((n.historicalGovId as HistoricalGovId | undefined) ?? 'feudalism');
    if (prevId === govId) return false;
    if (n.gold < def.switchCost) {
      if (n.isPlayer) this.pushEvent(`Kas tidak cukup untuk reformasi ke ${def.name} (butuh ${Math.round(def.switchCost / 1000)}K).`, 'info');
      return false;
    }
    n.gold -= def.switchCost;
    const impact = computeGovTransitionImpact(prevId, govId, n.stability);
    n.historicalGovId = govId;
    n.government = def.mappedCoreType;
    n.govTransitionUntil = this.simTime + impact.transitionSec;
    n.stability = Math.max(8, n.stability - impact.stabilityPenalty);
    n.publicApproval = Math.max(5, (n.publicApproval ?? 70) - impact.approvalPenalty);
    if (impact.coupRiskPct >= 55 && this.rng() * 100 < impact.coupRiskPct * 0.45) {
      n.strikeUntil = this.simTime + 30;
      if (n.isPlayer) {
        this.pushEvent(`Protes keras! ${impact.warning}`, 'crisis');
      }
    } else if (n.isPlayer) {
      this.pushEvent(`Pemerintahan berubah menjadi ${def.name} (transisi ${impact.transitionSec}d). ${impact.backlashFactions.length ? `Faksi menentang: ${impact.backlashFactions.join(', ')}.` : ''}`, 'alliance');
    }
    this.econRatesDirty = true;
    return true;
  }

  public setStrategistDoctrine(nationId: number, strategistId: StrategistId): boolean {
    const n = this.getNation(nationId);
    const def = STRATEGIST_DOCTRINES.find((s) => s.id === strategistId);
    if (!n || !n.alive || !def) return false;
    n.strategistId = strategistId;
    if (n.isPlayer) {
      this.pushEvent(`Doktrin ${def.name}: ${def.principle} — ${def.quote}`, 'alliance');
    }
    this.econRatesDirty = true;
    return true;
  }

  public setUnitComposition(nationId: number, comp: UnitComposition): boolean {
    const n = this.getNation(nationId);
    if (!n || !n.alive) return false;
    const keys = Object.keys(DEFAULT_UNIT_COMPOSITION) as Array<keyof UnitComposition>;
    let total = 0;
    const normalized: Record<string, number> = {};
    for (const k of keys) {
      const v = Math.max(0, Math.min(80, Math.round(comp[k] ?? 0)));
      normalized[k] = v;
      total += v;
    }
    if (total <= 0) return false;
    for (const k of keys) {
      normalized[k] = Math.round((normalized[k] / total) * 100);
    }
    n.unitComposition = normalized;
    this.econRatesDirty = true;
    return true;
  }

  public setCorpsDivisions(nationId: number, divisions: CorpsDivision[]): boolean {
    const n = this.getNation(nationId);
    if (!n || !n.alive || divisions.length === 0) return false;
    const sum = divisions.reduce((a, d) => a + Math.max(5, d.sharePct), 0);
    n.corpsDivisions = divisions.map((d) => ({
      ...d,
      sharePct: Math.round((Math.max(5, d.sharePct) / sum) * 100),
    }));
    return true;
  }

  public orderPuppetBuild(
    overlordId: number,
    puppetId: number,
    buildingType: BuildingType,
    provinceId: number,
    subsidyMode: PuppetSubsidyMode
  ): { ok: boolean; reason?: string } {
    const overlord = this.getNation(overlordId);
    const puppet = this.getNation(puppetId);
    if (!overlord || !puppet || !puppet.alive || puppet.vassalOf !== overlordId) {
      return { ok: false, reason: 'Negara boneka tidak valid.' };
    }
    const def = BUILDING_DEFS[buildingType];
    if (!def) return { ok: false, reason: 'Bangunan tidak ditemukan.' };
    const existingCount = this.getBuildingsCountByOwner(puppetId)[buildingType] ?? 0;
    const cost = getBuildingCost(buildingType, existingCount);
    const split = computePuppetBuildSplit(cost, buildingType, subsidyMode);
    const curLoyalty = puppet.puppetLoyalty ?? 72;

    if (subsidyMode === 'puppet' && shouldPuppetRefuseOrder(curLoyalty, 2)) {
      const msg = `${puppet.name} menolak perintah: Loyalitas boneka terlalu rendah (${Math.round(curLoyalty)}%).`;
      if (overlord.isPlayer) this.pushEvent(msg, 'war');
      return { ok: false, reason: msg };
    }
    if (split.playerCost > 0 && overlord.gold < split.playerCost) {
      const msg = `Kas tidak cukup (butuh ${Math.round(split.playerCost / 1000)}K emas).`;
      if (overlord.isPlayer) this.pushEvent(msg, 'info');
      return { ok: false, reason: msg };
    }
    if (split.puppetCost > 0 && puppet.gold < split.puppetCost) {
      const msg = `Kas ${puppet.name} tidak cukup (pilih Subsidi 50% atau 100%).`;
      if (overlord.isPlayer) this.pushEvent(msg, 'info');
      return { ok: false, reason: msg };
    }

    // Locate valid target tile inside requested province (fallback to puppet capital area)
    let tx = -1;
    let ty = -1;
    let provName = puppet.capitalName;
    if (provinceId > 0 && provinceId <= this.map.provinceCount) {
      const cx = this.provinceCenterX[provinceId];
      const cy = this.provinceCenterY[provinceId];
      provName = this.map.provinceNames[provinceId] ?? `Provinsi ${provinceId}`;
      for (let r = 0; r <= 12 && tx < 0; r += 2) {
        for (let dy = -r; dy <= r && tx < 0; dy += 2) {
          for (let dx = -r; dx <= r && tx < 0; dx += 2) {
            const x = cx + dx;
            const y = cy + dy;
            if (x < 1 || x >= this.gridW - 1 || y < 1 || y >= this.gridH - 1) continue;
            const idx = y * this.gridW + x;
            if (this.ownerGrid[idx] !== puppetId) continue;
            if (def.coastalOnly && !this.map.isCoast[idx]) continue;
            if (
              !canBuildInBiome(
                this.map.biome[idx] as BiomeType,
                this.map.terrain[idx] as TerrainType,
                buildingType
              ).ok
            ) {
              continue;
            }
            tx = x;
            ty = y;
          }
        }
      }
    }
    if (tx < 0 && puppet.capitalX >= 0) {
      if (def.coastalOnly && this.coastTilesCounts[puppetId] <= 0) {
        const msg = `Butuh wilayah pesisir untuk membangun ${def.shortName}.`;
        if (overlord.isPlayer) this.pushEvent(msg, 'info');
        return { ok: false, reason: msg };
      }
      tx = puppet.capitalX;
      ty = puppet.capitalY;
    }
    if (tx < 0) return { ok: false, reason: 'Tidak ada lokasi lahan valid di provinsi tersebut.' };

    // Deduct split cost and construct immediately inside puppet territory
    overlord.gold -= split.playerCost;
    puppet.gold -= split.puppetCost;
    puppet.puppetLoyalty = Math.max(0, Math.min(100, curLoyalty + split.loyaltyDelta));
    this.buildings.push({
      id: this.getId(),
      type: buildingType,
      ownerId: puppetId,
      x: tx,
      y: ty,
      hp: 100,
      cooldown: 0,
      pulse: 0,
      efficiencyPct: 100,
    });
    this.econRatesDirty = true;
    if (overlord.isPlayer) {
      sfx.playBuild();
      this.pushEvent(`Boneka ${puppet.name} selesai membangun ${def.shortName} di ${provName}!`, 'alliance');
    }
    return { ok: true };
  }

  public setSubsidy(nationId: number, kind: 'food' | 'energy', enabled: boolean): boolean {
    const n = this.getNation(nationId);
    if (!n || !n.alive) return false;
    if (kind === 'food') n.foodSubsidy = enabled;
    else n.energySubsidy = enabled;
    this.econRatesDirty = true;
    if (n.isPlayer) {
      sfx.playBuild();
      this.pushEvent(
        `Subsidi ${kind === 'food' ? 'Pangan' : 'Energi'} ${enabled ? 'diaktifkan (+pasokan & opini)' : 'dihentikan'}.`,
        'info'
      );
    }
    return true;
  }

  public takeNationalLoan(nationId: number, amount = 100_000): boolean {
    const n = this.getNation(nationId);
    if (!n || !n.alive) return false;
    const maxDebt = Math.max(250_000, Math.round(n.tilesCount * 850 + (n.provincesCount ?? 1) * 40_000));
    const curDebt = n.nationalDebt ?? 0;
    if (curDebt + amount > maxDebt) {
      if (n.isPlayer) this.pushEvent('Batas utang negara tercapai! Risiko gagal bayar tinggi.', 'war');
      return false;
    }
    n.nationalDebt = curDebt + amount;
    n.gold += amount;
    n.inflationPct = Math.min(60, (n.inflationPct ?? 2) + 2.5);
    this.econRatesDirty = true;
    if (n.isPlayer) {
      sfx.playBuild();
      this.pushEvent(`Pinjaman Negara +${Math.round(amount / 1000)}K emas cair (bunga berkala & +2.5% inflasi).`, 'info');
    }
    return true;
  }

  public repayNationalLoan(nationId: number, amount = 100_000): boolean {
    const n = this.getNation(nationId);
    if (!n || !n.alive) return false;
    const curDebt = n.nationalDebt ?? 0;
    if (curDebt <= 0) {
      if (n.isPlayer) this.pushEvent('Negara tidak memiliki utang aktif.', 'info');
      return false;
    }
    const pay = Math.min(curDebt, amount);
    if (n.gold < pay) {
      if (n.isPlayer) this.pushEvent(`Kas tidak cukup untuk melunasi utang (${Math.round(pay / 1000)}K).`, 'info');
      return false;
    }
    n.gold -= pay;
    n.nationalDebt = Math.max(0, curDebt - pay);
    n.stability = Math.min(100, n.stability + 2);
    this.econRatesDirty = true;
    if (n.isPlayer) {
      sfx.playAlliance();
      this.pushEvent(`Utang negara dilunasi -${Math.round(pay / 1000)}K emas!`, 'alliance');
    }
    return true;
  }

  public sendUltimatumWithDemand(
    fromId: number,
    toId: number,
    demandKind: 'territory' | 'tribute' | 'vassal'
  ): boolean {
    const from = this.getNation(fromId);
    const to = this.getNation(toId);
    if (!from || !to || !from.alive || !to.alive || fromId === toId) return false;
    if (this.areDiplomaticFriends(fromId, toId) || this.getTruceRemaining(fromId, toId) > 0) {
      if (from.isPlayer) this.pushEvent('Tidak bisa ultimatum sekutu atau saat gencatan senjata.', 'info');
      return false;
    }
    const cost = 30_000;
    if (from.gold < cost) {
      if (from.isPlayer) this.pushEvent('Kas tidak cukup (butuh 30K emas).', 'info');
      return false;
    }
    from.gold -= cost;
    const preview = computeUltimatumChance({
      senderTroops: from.troops,
      targetTroops: to.troops,
      targetStability: to.stability,
      targetAlliesCount: to.allies.length,
      demandKind,
    });
    this.adjustRelation(fromId, toId, -32);
    const accepted = !to.isPlayer && this.rng() * 100 < preview.chancePct;
    if (accepted) {
      if (demandKind === 'tribute') {
        const trib = Math.min(Math.round(to.gold * 0.35), 90_000);
        to.gold -= trib;
        from.gold += trib;
        if (from.isPlayer) this.pushEvent(`${to.name} menerima ultimatum upeti (+${Math.round(trib / 1000)}K emas)!`, 'alliance');
      } else if (demandKind === 'vassal') {
        to.vassalOf = fromId;
        to.puppetLoyalty = 58;
        if (from.isPlayer) this.pushEvent(`${to.name} menyerah menjadi Negara Bonekamu (${preview.chancePct}% peluang)!`, 'alliance');
      } else {
        this.claimMatrix[(fromId << NATION_SHIFT) | toId] = 1;
        to.stability = Math.max(10, to.stability - 8);
        const trib = Math.min(Math.round(to.gold * 0.15), 40_000);
        to.gold -= trib;
        from.gold += trib;
        if (from.isPlayer) this.pushEvent(`${to.name} menyerahkan konsesi wilayah & ${Math.round(trib / 1000)}K emas!`, 'alliance');
      }
      sfx.playAlliance();
      return true;
    }
    this.aiHostility.set(fromId < toId ? `${fromId}-${toId}` : `${toId}-${fromId}`, this.simTime);
    if (from.isPlayer) {
      this.pushEvent(`${to.name} menolak ultimatum (${preview.chancePct}% peluang) — memicu ketegangan perang!`, 'war');
    }
    return false;
  }

  public sabotageStrategicBuilding(sponsorId: number, targetId: number): boolean {
    const sponsor = this.getNation(sponsorId);
    const target = this.getNation(targetId);
    if (!sponsor || !target || !sponsor.alive || !target.alive || sponsorId === targetId) return false;
    const preview = computeCovertOpPreview({
      kind: 'sabotage_building',
      hasSpyHq: this.spyHqCounts[sponsorId] > 0,
      hasIntelBuilding: this.intelCounts[sponsorId] > 0,
      hasCovertTech: this.hasTech(sponsor, 'covert_ops'),
      targetStability: target.stability,
    });
    if (sponsor.gold < preview.cost) {
      if (sponsor.isPlayer) this.pushEvent(`Kas tidak cukup (butuh ${Math.round(preview.cost / 1000)}K emas).`, 'info');
      return false;
    }
    sponsor.gold -= preview.cost;
    const success = this.rng() * 100 < preview.successPct;
    const detected = this.rng() * 100 < preview.detectPct;
    if (detected) {
      this.adjustRelation(sponsorId, targetId, -35);
      if (!target.casusBelliOn) target.casusBelliOn = [];
      if (!target.casusBelliOn.includes(sponsorId)) target.casusBelliOn.push(sponsorId);
    }
    if (success) {
      const idx = this.buildings.findIndex(
        (b) =>
          b.ownerId === targetId &&
          (b.type === 'refinery' || b.type === 'powerplant' || b.type === 'logistics' || b.type === 'defense' || b.type === 'bunker')
      );
      if (idx >= 0) {
        const b = this.buildings[idx];
        this.buildings.splice(idx, 1);
        target.stability = Math.max(10, target.stability - 7);
        this.econRatesDirty = true;
        if (sponsor.isPlayer) {
          sfx.playExplosion();
          this.pushEvent(
            `Sabotase sukses! ${BUILDING_DEFS[b.type].shortName} ${target.name} hancur${detected ? ' (terdeteksi, Casus Belli!)' : ''}.`,
            'war'
          );
        }
        return true;
      }
      target.stability = Math.max(10, target.stability - 6);
      if (sponsor.isPlayer) this.pushEvent(`Agen mengganggu fasilitas ${target.name} (-6 stabilitas).`, 'war');
      return true;
    }
    if (sponsor.isPlayer) {
      this.pushEvent(`Sabotase bangunan ${target.name} gagal${detected ? ' & agen ketahuan (-35 relasi)!' : '.'}`, 'war');
    }
    return false;
  }

  public underminePuppetLoyalty(sponsorId: number, vassalId: number): boolean {
    const sponsor = this.getNation(sponsorId);
    const vassal = this.getNation(vassalId);
    if (!sponsor || !vassal || !vassal.alive || vassal.vassalOf === null || vassal.vassalOf === sponsorId) {
      if (sponsor?.isPlayer) this.pushEvent('Target bukan negara boneka lawan.', 'info');
      return false;
    }
    const preview = computeCovertOpPreview({
      kind: 'undermine_puppet',
      hasSpyHq: this.spyHqCounts[sponsorId] > 0,
      hasIntelBuilding: this.intelCounts[sponsorId] > 0,
      hasCovertTech: this.hasTech(sponsor, 'covert_ops'),
      targetStability: vassal.stability,
    });
    if (sponsor.gold < preview.cost) {
      if (sponsor.isPlayer) this.pushEvent(`Kas tidak cukup (butuh ${Math.round(preview.cost / 1000)}K emas).`, 'info');
      return false;
    }
    sponsor.gold -= preview.cost;
    const success = this.rng() * 100 < preview.successPct;
    const detected = this.rng() * 100 < preview.detectPct;
    if (detected && vassal.vassalOf) this.adjustRelation(sponsorId, vassal.vassalOf, -32);
    if (success) {
      vassal.puppetLoyalty = Math.max(0, (vassal.puppetLoyalty ?? 70) - 22);
      if (sponsor.isPlayer) {
        sfx.playBuild();
        this.pushEvent(
          `Propaganda berhasil! Loyalitas boneka ${vassal.name} turun -22%${detected ? ' (ketahuan!)' : ''}.`,
          'alliance'
        );
      }
      return true;
    }
    if (sponsor.isPlayer) this.pushEvent(`Operasi hasut boneka ${vassal.name} gagal.`, 'info');
    return false;
  }

  public getEmbargoCounts(nationId: number): { imposed: number; suffered: number } {
    let imposed = 0;
    let suffered = 0;
    for (let i = 0; i < this.nations.length; i++) {
      const other = this.nations[i];
      if (!other.alive || other.id === nationId) continue;
      if (this.hasEmbargo(nationId, other.id)) imposed++;
      if (this.hasEmbargo(other.id, nationId)) suffered++;
    }
    return { imposed, suffered };
  }

  public getManagedPuppets(overlordId: number): ManagedPuppetSummary[] {
    const out: ManagedPuppetSummary[] = [];
    for (let i = 0; i < this.nations.length; i++) {
      const n = this.nations[i];
      if (!n.alive || n.vassalOf !== overlordId) continue;
      const provs = this.getOwnedProvincesForPuppet(n.id).slice(0, 18).map((p) => ({
        id: p.id,
        name: p.name,
        isCoastal: p.isCoastal,
        centerX: this.provinceCenterX[p.id],
        centerY: this.provinceCenterY[p.id],
      }));
      out.push({
        id: n.id,
        name: n.name,
        hex: n.color.hex,
        flagId: n.flagId,
        gold: Math.round(n.gold),
        troops: Math.round(n.troops),
        tilesCount: n.tilesCount,
        stability: Math.round(n.stability),
        loyalty: Math.round(n.puppetLoyalty ?? 72),
        mandate: n.puppetMandate ?? 'economy',
        tributePct: n.puppetTributePct ?? 20,
        sdaSharePct: n.puppetSdaSharePct ?? 10,
        militaryAccess: n.puppetMilitaryAccess ?? true,
        forceJoinWar: n.puppetForceJoinWar ?? false,
        forceEmbargo: n.puppetForceEmbargo ?? false,
        provinces: provs,
        buildingsCount: this.totalBuildingCounts[n.id] ?? 0,
      });
    }
    return out;
  }

  public hasClaimOn(attackerId: number, targetId: number): boolean {
    if (attackerId <= 0 || targetId <= 0 || attackerId === targetId || attackerId >= MAX_NATION_SLOTS || targetId >= MAX_NATION_SLOTS) {
      return false;
    }
    return this.claimMatrix[(attackerId << NATION_SHIFT) | targetId] === 1;
  }

  public fabricateClaim(fromId: number, targetId: number): boolean {
    const from = this.getNation(fromId);
    const to = this.getNation(targetId);
    if (!from || !to || !from.alive || !to.alive || fromId === targetId || from.isZombie || to.isZombie) return false;
    if (this.hasClaimOn(fromId, targetId)) return false;
    const spyDiscount = fromId < MAX_NATION_SLOTS && this.spyHqCounts[fromId] > 0 ? 0.72 : 1.0;
    const cost = Math.round(45_000 * spyDiscount);
    if (from.gold < cost) {
      if (fromId === this.localPlayerId) {
        this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk memfabrikasi Klaim Wilayah.`, 'info');
      }
      return false;
    }
    from.gold -= cost;
    this.claimMatrix[(fromId << NATION_SHIFT) | targetId] = 1;
    this.adjustRelation(fromId, targetId, -20);
    from.aggressiveExpansion = Math.min(100, (from.aggressiveExpansion ?? 0) + 4);
    if (fromId === this.localPlayerId) {
      sfx.playBuild();
      this.pushEvent(`Klaim Wilayah terhadap ${to.name} berhasil difabrikasi (-16% korban serbuan)!`, 'war');
    }
    return true;
  }

  public demandVassalTribute(overlordId: number, vassalId: number): boolean {
    const overlord = this.getNation(overlordId);
    const vassal = this.getNation(vassalId);
    if (!overlord || !vassal || !overlord.alive || !vassal.alive || vassal.vassalOf !== overlordId) return false;
    const cd = this.tributeCooldown[vassalId] ?? 0;
    if (cd > 0) {
      if (overlordId === this.localPlayerId) {
        this.pushEvent(`Upeti ${vassal.name} bisa ditagih lagi dalam ${Math.ceil(cd)} detik.`, 'info');
      }
      return false;
    }
    const tribute = Math.max(4_000, Math.min(Math.round(vassal.gold * 0.24), 55_000));
    const taken = Math.min(vassal.gold, tribute);
    vassal.gold = Math.max(0, vassal.gold - taken);
    overlord.gold += taken;
    vassal.stability = Math.max(15, vassal.stability - 4);
    this.tributeCooldown[vassalId] = 40;
    this.adjustRelation(overlordId, vassalId, -10);
    if (overlordId === this.localPlayerId) {
      sfx.playBuild();
      this.pushEvent(`Upeti Negara Boneka diterima dari ${vassal.name}: +${Math.round(taken / 1000)}K emas!`, 'alliance');
    }
    return true;
  }

  public areAllies(aId: number, bId: number): boolean {
    if (aId <= 0 || bId <= 0 || aId === bId || aId >= MAX_NATION_SLOTS || bId >= MAX_NATION_SLOTS) return false;
    return this.allyMatrix[(aId << NATION_SHIFT) | bId] === 1;
  }

  public areDiplomaticFriends(aId: number, bId: number): boolean {
    if (aId === 0 || bId === 0 || aId === bId) return false;
    if (this.areAllies(aId, bId)) return true;
    const a = this.getNation(aId);
    const b = this.getNation(bId);
    if (!a || !b || a.isZombie || b.isZombie) return false;
    if (a.vassalOf === bId || b.vassalOf === aId) return true;
    if (a.vassalOf !== null && a.vassalOf === b.vassalOf) return true;
    if (a.commonwealthId !== null && a.commonwealthId === b.commonwealthId) return true;
    return false;
  }

  private haltMutualAttacks(aId: number, bId: number) {
    for (let i = 0; i < this.attacks.length; i++) {
      const w = this.attacks[i];
      if ((w.attackerId === aId && w.targetId === bId) || (w.attackerId === bId && w.targetId === aId)) {
        const owner = this.getNation(w.attackerId);
        if (owner && owner.alive && w.troopsRemaining > 0) {
          owner.troops += Math.floor(w.troopsRemaining * 0.75);
        }
        w.troopsRemaining = 0;
      }
    }
    this.attacks = this.attacks.filter((w) => w.troopsRemaining > 0);
  }

  public proposeTradePact(fromId: number, toId: number): boolean {
    const from = this.getNation(fromId);
    const to = this.getNation(toId);
    if (!from || !to || !from.alive || !to.alive || fromId === toId) return false;
    if (from.isZombie || to.isZombie) {
      if (from.id === this.localPlayerId) this.pushEvent('Tidak bisa berdagang dengan Horde Zombie!', 'war');
      return false;
    }
    if (this.hasTradePact(fromId, toId)) return false;
    if (this.isAtWar(fromId, toId)) {
      if (from.isPlayer) this.pushEvent(`${to.name} menolak Pakta Dagang saat sedang berperang!`, 'war');
      return false;
    }
    const rel = this.getRelation(fromId, toId);
    const isFriendlyLink = this.areDiplomaticFriends(fromId, toId);
    if (!to.isPlayer && !isFriendlyLink && rel < -30) {
      if (from.isPlayer) this.pushEvent(`Relasi dengan ${to.name} terlalu buruk (${rel}) untuk berdagang.`, 'info');
      return false;
    }

    this.tradeMatrix[(fromId << NATION_SHIFT) | toId] = 1;
    this.tradeMatrix[(toId << NATION_SHIFT) | fromId] = 1;
    this.tradeMatrixDirty = true;
    this.adjustRelation(fromId, toId, 22);
    if (from.id === this.localPlayerId || to.id === this.localPlayerId) {
      sfx.playAlliance();
      this.pushEvent(
        `Pakta Dagang ditandatangani dengan ${to.id === this.localPlayerId ? from.name : to.name}! (+Relasi & Pajak Dagang)`,
        'alliance'
      );
    }
    return true;
  }

  public breakTradePact(fromId: number, toId: number) {
    if (!this.hasTradePact(fromId, toId)) return;
    this.tradeMatrix[(fromId << NATION_SHIFT) | toId] = 0;
    this.tradeMatrix[(toId << NATION_SHIFT) | fromId] = 0;
    this.tradeMatrixDirty = true;
    this.adjustRelation(fromId, toId, -20);
    const from = this.getNation(fromId);
    const to = this.getNation(toId);
    if (from && to && (from.id === this.localPlayerId || to.id === this.localPlayerId)) {
      this.pushEvent(`Pakta Dagang dengan ${to.id === this.localPlayerId ? from.name : to.name} dihentikan.`, 'info');
    }
  }

  public proposeAlliance(fromId: number, toId: number): boolean {
    const from = this.getNation(fromId);
    const to = this.getNation(toId);
    if (!from || !to || !from.alive || !to.alive || fromId === toId) return false;
    if (from.isZombie || to.isZombie) {
      if (from.id === this.localPlayerId) this.pushEvent('Horde Zombie tidak bisa diajak bersekutu!', 'war');
      return false;
    }
    if (this.areAllies(fromId, toId)) return false;

    const key = fromId < toId ? `${fromId}-${toId}` : `${toId}-${fromId}`;
    const lastWar = this.aiHostility.get(key) ?? -999;
    if (this.simTime - lastWar < 25) {
      if (from.id === this.localPlayerId) {
        this.pushEvent(`${to.name} menolak aliansi (baru saja berperang).`, 'war');
      }
      return false;
    }

    if (from.traitorUntil > this.simTime && !to.isPlayer) {
      if (from.isPlayer) {
        this.pushEvent(`${to.name} menolak bersekutu dengan pengkhianat!`, 'war');
      }
      return false;
    }

    const embassies = fromId < MAX_NATION_SLOTS ? this.embassyCounts[fromId] : 0;
    const rel = this.getRelation(fromId, toId);
    const strengthRatio = (from.tilesCount / Math.max(1, to.tilesCount)) * (1 + embassies * 0.15);
    const relBonus = rel >= 20 ? 0.2 : rel < -25 ? -0.35 : 0;
    const accept = to.isPlayer ? true : strengthRatio > 0.32 && this.rng() < 0.72 + embassies * 0.05 + relBonus;
    if (accept) {
      from.allies.push(toId);
      to.allies.push(fromId);
      this.allyMatrix[(fromId << NATION_SHIFT) | toId] = 1;
      this.allyMatrix[(toId << NATION_SHIFT) | fromId] = 1;
      this.haltMutualAttacks(fromId, toId);
      this.adjustRelation(fromId, toId, 28);
      if (from.isPlayer || to.isPlayer) {
        sfx.playAlliance();
        this.pushEvent(`Aliansi pertahanan terjalin dengan ${to.isPlayer ? from.name : to.name}!`, 'alliance');
      }
      return true;
    } else if (from.isPlayer) {
      this.pushEvent(`${to.name} menolak tawaran aliansi.`, 'info');
    }
    return false;
  }

  public breakAlliance(fromId: number, toId: number) {
    const from = this.getNation(fromId);
    const to = this.getNation(toId);
    if (!from || !to) return;
    from.allies = from.allies.filter((id) => id !== toId);
    to.allies = to.allies.filter((id) => id !== fromId);
    this.allyMatrix[(fromId << NATION_SHIFT) | toId] = 0;
    this.allyMatrix[(toId << NATION_SHIFT) | fromId] = 0;
    this.tradeMatrix[(fromId << NATION_SHIFT) | toId] = 0;
    this.tradeMatrix[(toId << NATION_SHIFT) | fromId] = 0;
    this.tradeMatrixDirty = true;
    if (from.commonwealthId !== null && from.commonwealthId === to.commonwealthId) {
      from.commonwealthId = null;
      from.commonwealthName = null;
    }
    const embassies = fromId < MAX_NATION_SLOTS ? this.embassyCounts[fromId] : 0;
    const penalty = Math.max(18, 42 - embassies * 6);
    from.traitorUntil = this.simTime + penalty;
    from.stability = Math.max(15, from.stability - 18);
    this.adjustRelation(fromId, toId, -62);
    if (from.isPlayer || to.isPlayer) {
      this.pushEvent(
        `${from.name} memutus pakta dengan ${to.name}! (-40% Pertahanan ${penalty}d)`,
        'war'
      );
    }
  }

  public formOrJoinCommonwealth(leaderId: number, partnerId: number): boolean {
    const leader = this.getNation(leaderId);
    const partner = this.getNation(partnerId);
    if (!leader || !partner || !leader.alive || !partner.alive || leaderId === partnerId) {
      return false;
    }

    const embassies = leaderId < MAX_NATION_SLOTS ? this.embassyCounts[leaderId] : 0;
    if (leader.isPlayer && embassies === 0 && leader.tilesCount < 140) {
      this.pushEvent('Bangun Kedutaan atau kuasai ≥140 wilayah untuk membentuk Persemakmuran!', 'info');
      return false;
    }

    const isFriend = this.areAllies(leaderId, partnerId) || partner.vassalOf === leaderId;
    if (!isFriend && !leader.isPlayer) return false;
    if (leader.isPlayer && !isFriend) {
      const key = leaderId < partnerId ? `${leaderId}-${partnerId}` : `${partnerId}-${leaderId}`;
      const lastWar = this.aiHostility.get(key) ?? -999;
      if (this.simTime - lastWar < 25) {
        this.pushEvent(`${partner.name} menolak bergabung ke Persemakmuran karena baru berperang.`, 'war');
        return false;
      }
    }

    if (partner.commonwealthId !== null && partner.commonwealthId !== (leader.commonwealthId ?? leaderId)) {
      if (leader.isPlayer) {
        this.pushEvent(`${partner.name} sudah tergabung di ${partner.commonwealthName}.`, 'info');
      }
      return false;
    }

    const blocId = leader.commonwealthId ?? leaderId;
    const prefix = COMMONWEALTH_PREFIXES[blocId % COMMONWEALTH_PREFIXES.length];
    const blocName = leader.commonwealthName ?? `${prefix} ${leader.name}`;

    leader.commonwealthId = blocId;
    leader.commonwealthName = blocName;
    partner.commonwealthId = blocId;
    partner.commonwealthName = blocName;

    if (!this.areAllies(leaderId, partnerId)) {
      leader.allies.push(partnerId);
      partner.allies.push(leaderId);
      this.allyMatrix[(leaderId << NATION_SHIFT) | partnerId] = 1;
      this.allyMatrix[(partnerId << NATION_SHIFT) | leaderId] = 1;
    }
    this.tradeMatrix[(leaderId << NATION_SHIFT) | partnerId] = 1;
    this.tradeMatrix[(partnerId << NATION_SHIFT) | leaderId] = 1;
    this.tradeMatrixDirty = true;
    this.haltMutualAttacks(leaderId, partnerId);
    this.adjustRelation(leaderId, partnerId, 32);

    leader.stability = Math.min(100, leader.stability + 6);
    partner.stability = Math.min(100, partner.stability + 8);

    if (leader.isPlayer || partner.isPlayer || this.rng() < 0.25) {
      if (leader.isPlayer || partner.isPlayer) sfx.playAlliance();
      this.pushEvent(`${partner.name} resmi bergabung ke ${blocName} (+15% Ekonomi)!`, 'alliance');
    }
    return true;
  }

  public vassalizeNation(overlordId: number, targetId: number): boolean {
    const overlord = this.getNation(overlordId);
    const target = this.getNation(targetId);
    if (!overlord || !target || !overlord.alive || !target.alive || overlordId === targetId) {
      return false;
    }
    if (target.vassalOf === overlordId) {
      if (overlord.isPlayer) this.pushEvent(`${target.name} sudah menjadi negara boneka/bawahanmu.`, 'info');
      return false;
    }
    if (overlord.vassalOf === targetId) {
      if (overlord.isPlayer) this.pushEvent(`Tidak bisa menundukkan tuanmu sendiri!`, 'war');
      return false;
    }

    const embassies = overlordId < MAX_NATION_SLOTS ? this.embassyCounts[overlordId] : 0;
    const powerBonus = 1 + Math.min(0.6, embassies * 0.15);
    const effTiles = overlord.tilesCount * powerBonus;
    const effTroops = overlord.troops * powerBonus;

    const canSubjugate =
      effTiles >= target.tilesCount * 1.65 ||
      (effTiles >= target.tilesCount * 1.2 && effTroops >= target.troops * 1.45);

    if (!canSubjugate) {
      if (overlord.isPlayer) {
        this.pushEvent(
          `${target.name} menolak tunduk! Butuh kekuatan ≥ 1.65× wilayah atau pasukan unggul.`,
          'war'
        );
      }
      return false;
    }

    if (this.areAllies(overlordId, targetId)) {
      overlord.allies = overlord.allies.filter((id) => id !== targetId);
      target.allies = target.allies.filter((id) => id !== overlordId);
      this.allyMatrix[(overlordId << NATION_SHIFT) | targetId] = 0;
      this.allyMatrix[(targetId << NATION_SHIFT) | overlordId] = 0;
    }

    target.vassalOf = overlordId;
    this.tradeMatrix[(overlordId << NATION_SHIFT) | targetId] = 1;
    this.tradeMatrix[(targetId << NATION_SHIFT) | overlordId] = 1;
    this.tradeMatrixDirty = true;
    this.haltMutualAttacks(overlordId, targetId);
    this.setRelation(overlordId, targetId, Math.max(25, this.getRelation(overlordId, targetId)));

    if (overlord.isPlayer || target.isPlayer) {
      sfx.playAlliance();
      this.pushEvent(
        `${target.name} resmi menjadi Negara Boneka ${overlord.name} (+30% Upeti & Siap Diperintah)!`,
        'alliance'
      );
    }
    return true;
  }

  public releaseVassal(overlordId: number, vassalId: number): boolean {
    const overlord = this.getNation(overlordId);
    const vassal = this.getNation(vassalId);
    if (!overlord || !vassal || vassal.vassalOf !== overlordId) return false;
    vassal.vassalOf = null;
    this.truceMatrix[(overlordId << NATION_SHIFT) | vassalId] = this.simTime + 25;
    this.truceMatrix[(vassalId << NATION_SHIFT) | overlordId] = this.simTime + 25;
    this.adjustRelation(overlordId, vassalId, 12);
    if (overlord.isPlayer) {
      this.pushEvent(`${vassal.name} dibebaskan dari status negara boneka.`, 'info');
    }
    return true;
  }

  public annexVassal(overlordId: number, vassalId: number): boolean {
    const overlord = this.getNation(overlordId);
    const vassal = this.getNation(vassalId);
    if (!overlord || !vassal || !vassal.alive || vassal.vassalOf !== overlordId) return false;

    if (vassal.tilesCount > overlord.tilesCount * 0.5) {
      if (overlord.isPlayer) {
        this.pushEvent(`${vassal.name} masih terlalu besar untuk dianeksasi damai!`, 'war');
      }
      return false;
    }

    const cost = Math.max(120_000, vassal.tilesCount * 520);
    if (overlord.gold < cost) {
      if (overlord.isPlayer) {
        this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk aneksasi ${vassal.name}.`, 'info');
      }
      return false;
    }

    overlord.gold -= cost;
    overlord.troops += Math.floor(vassal.troops * 0.55);

    for (let y = 0; y < this.gridH; y++) {
      const rowBase = y * this.gridW;
      for (let x = 0; x < this.gridW; x++) {
        const idx = rowBase + x;
        if (this.ownerGrid[idx] === vassalId) {
          this.setTileOwner(idx, x, y, overlordId);
          overlord.tilesCount++;
        }
      }
    }
    for (const b of this.buildings) {
      if (b.ownerId === vassalId) b.ownerId = overlordId;
    }
    for (const u of this.navalUnits) {
      if (u.ownerId === vassalId) u.ownerId = overlordId;
    }

    vassal.alive = false;
    vassal.tilesCount = 0;
    vassal.troops = 0;
    vassal.vassalOf = null;
    if (overlord.isPlayer) {
      this.nationsConquered++;
      sfx.playBuild();
      this.pushEvent(`${vassal.name} berhasil dianeksasi ke dalam ${overlord.name}!`, 'victory');
    }
    this.rebuildTerrainPixels();
    return true;
  }

  public commandVassalAttack(overlordId: number, vassalId: number, targetId: number): boolean {
    const overlord = this.getNation(overlordId);
    const vassal = this.getNation(vassalId);
    const target = this.getNation(targetId);
    if (!overlord || !vassal || !target || !overlord.alive || !vassal.alive || !target.alive) {
      return false;
    }
    if (vassal.vassalOf !== overlordId || targetId === overlordId || targetId === vassalId) {
      return false;
    }
    if (this.areDiplomaticFriends(overlordId, targetId)) {
      if (overlord.isPlayer) {
        this.pushEvent(`Tidak bisa memerintahkan ${vassal.name} menyerang sekutu sendiri!`, 'alliance');
      }
      return false;
    }
    if (this.vassalCommandCooldown[vassalId] > 0) {
      if (overlord.isPlayer) {
        this.pushEvent(
          `Pasukan ${vassal.name} sedang bersiap (${Math.ceil(this.vassalCommandCooldown[vassalId])}d lagi).`,
          'info'
        );
      }
      return false;
    }
    if (vassal.troops < 160) {
      if (overlord.isPlayer) {
        this.pushEvent(`Pasukan ${vassal.name} belum cukup untuk melancarkan ofensif.`, 'info');
      }
      return false;
    }

    // Cancel any existing truce/trade/alliance between vassal and target so puppet obeys overlord
    this.truceMatrix[(vassalId << NATION_SHIFT) | targetId] = 0;
    this.truceMatrix[(targetId << NATION_SHIFT) | vassalId] = 0;
    this.tradeMatrix[(vassalId << NATION_SHIFT) | targetId] = 0;
    this.tradeMatrix[(targetId << NATION_SHIFT) | vassalId] = 0;
    this.tradeMatrixDirty = true;
    if (this.areAllies(vassalId, targetId)) {
      vassal.allies = vassal.allies.filter((id) => id !== targetId);
      target.allies = target.allies.filter((id) => id !== vassalId);
      this.allyMatrix[(vassalId << NATION_SHIFT) | targetId] = 0;
      this.allyMatrix[(targetId << NATION_SHIFT) | vassalId] = 0;
    }

    const tx = target.capitalX >= 0 ? target.capitalX : Math.round(target.centroidX);
    const ty = target.capitalY >= 0 ? target.capitalY : Math.round(target.centroidY);
    if (tx < 0 || ty < 0) return false;

    vassal.troopRatio = Math.max(vassal.troopRatio, 0.65);
    vassal.attackRatio = Math.max(vassal.attackRatio, 0.38);
    this.vassalCommandCooldown[vassalId] = 6;
    this.setRelation(vassalId, targetId, Math.min(-75, this.getRelation(vassalId, targetId) - 60));
    this.adjustRelation(overlordId, targetId, -18);
    this.adjustRelation(overlordId, vassalId, -4);
    vassal.stability = Math.max(25, vassal.stability - 3);

    const key = vassalId < targetId ? `${vassalId}-${targetId}` : `${targetId}-${vassalId}`;
    this.aiHostility.set(key, this.simTime);

    const launched = this.launchGroundOrNavalAttack(vassalId, tx, ty, 'combined');
    if (launched && (overlord.isPlayer || target.isPlayer)) {
      sfx.playAttack();
      this.pushEvent(
        `Atas perintah ${overlord.name}, boneka ${vassal.name} menyerang ${target.name}!`,
        'war'
      );
    }
    return launched;
  }

  public getProxyAttackCost(sponsorId: number, mercenaryId: number, targetId: number): number {
    const merc = this.getNation(mercenaryId);
    const target = this.getNation(targetId);
    const sponsor = this.getNation(sponsorId);
    if (!merc || !target) return 999_999;
    const baseCost = calculateProxyAttackCost({
      mercenaryTiles: merc.tilesCount,
      targetTiles: target.tilesCount,
      relationToTarget: this.getRelation(mercenaryId, targetId),
      relationToSponsor: this.getRelation(sponsorId, mercenaryId),
      mercenaryIsVassalToSponsor: merc.vassalOf === sponsorId,
    });
    const dipTechMult = this.hasTech(sponsor, 'diplomatic_corps') ? 0.8 : 1.0;
    const traitMult = this.getTraitDef(sponsor).diplomacyCostMult;
    return Math.round(baseCost * dipTechMult * traitMult);
  }

  public contractProxyAttack(sponsorId: number, mercenaryId: number, targetId: number): boolean {
    const sponsor = this.getNation(sponsorId);
    const merc = this.getNation(mercenaryId);
    const target = this.getNation(targetId);
    if (!sponsor || !merc || !target || !sponsor.alive || !merc.alive || !target.alive) {
      return false;
    }
    if (sponsorId === mercenaryId || sponsorId === targetId || mercenaryId === targetId) {
      return false;
    }
    if (this.areDiplomaticFriends(mercenaryId, targetId) || merc.vassalOf === targetId) {
      if (sponsor.isPlayer) {
        this.pushEvent(`${merc.name} menolak menyerang sekutu/tuannya (${target.name})!`, 'alliance');
      }
      return false;
    }

    const relSponsor = this.getRelation(sponsorId, mercenaryId);
    if (!merc.isPlayer && merc.vassalOf !== sponsorId && relSponsor < -55) {
      if (sponsor.isPlayer) {
        this.pushEvent(`${merc.name} menolak kontrak karena bermusuhan denganmu!`, 'war');
      }
      return false;
    }

    const cost = this.getProxyAttackCost(sponsorId, mercenaryId, targetId);
    if (sponsor.gold < cost) {
      if (sponsor.isPlayer) {
        this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk mengontrak ${merc.name}!`, 'info');
      }
      return false;
    }

    const tx = target.capitalX >= 0 ? target.capitalX : Math.round(target.centroidX);
    const ty = target.capitalY >= 0 ? target.capitalY : Math.round(target.centroidY);
    if (tx < 0 || ty < 0) return false;

    // Real gold transaction between states
    sponsor.gold -= cost;
    merc.gold += cost;

    // Clear truce/trade pact between mercenary & target
    this.truceMatrix[(mercenaryId << NATION_SHIFT) | targetId] = 0;
    this.truceMatrix[(targetId << NATION_SHIFT) | mercenaryId] = 0;
    this.tradeMatrix[(mercenaryId << NATION_SHIFT) | targetId] = 0;
    this.tradeMatrix[(targetId << NATION_SHIFT) | mercenaryId] = 0;
    this.tradeMatrixDirty = true;

    this.setRelation(mercenaryId, targetId, Math.min(-75, this.getRelation(mercenaryId, targetId) - 65));
    this.adjustRelation(sponsorId, mercenaryId, 14);
    this.adjustRelation(sponsorId, targetId, -18);

    const key = mercenaryId < targetId ? `${mercenaryId}-${targetId}` : `${targetId}-${mercenaryId}`;
    this.aiHostility.set(key, this.simTime);

    merc.troopRatio = Math.max(merc.troopRatio, 0.62);
    merc.attackRatio = Math.max(merc.attackRatio, 0.34);
    if (merc.troops < 320) merc.troops += 280;

    let launched = this.launchGroundOrNavalAttack(mercenaryId, tx, ty, 'combined');
    if (!launched && this.coastTilesCounts[mercenaryId] > 0) {
      launched = this.launchTransportShip(mercenaryId, tx, ty);
    }

    if (sponsor.isPlayer || merc.isPlayer || target.isPlayer) {
      sfx.playAttack();
      this.pushEvent(
        `Kontrak ${Math.round(cost / 1000)}K emas: ${merc.name} melancarkan serangan ke ${target.name}!`,
        'war'
      );
    }
    return true;
  }

  public proposeTruce(fromId: number, toId: number): boolean {
    const from = this.getNation(fromId);
    const to = this.getNation(toId);
    if (!from || !to || !from.alive || !to.alive || fromId === toId) return false;
    if (this.getTruceRemaining(fromId, toId) > 5) return false;

    const cost = Math.round(60_000 * this.getTraitDef(from).diplomacyCostMult);
    if (from.gold < cost) {
      if (from.isPlayer) this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk Gencatan Senjata!`, 'info');
      return false;
    }

    from.gold -= cost;
    to.gold += Math.round(cost * 0.5);
    this.haltMutualAttacks(fromId, toId);
    this.truceMatrix[(fromId << NATION_SHIFT) | toId] = this.simTime + 45;
    this.truceMatrix[(toId << NATION_SHIFT) | fromId] = this.simTime + 45;
    this.adjustRelation(fromId, toId, 12);
    if (from.isPlayer || to.isPlayer) {
      sfx.playAlliance();
      this.pushEvent(`Gencatan Senjata 45 detik disepakati dengan ${to.name}.`, 'alliance');
    }
    return true;
  }

  public sendAid(fromId: number, toId: number, kind: 'gold' | 'troops'): boolean {
    const from = this.getNation(fromId);
    const to = this.getNation(toId);
    if (!from || !to || !from.alive || !to.alive || fromId === toId) return false;
    if (kind === 'gold') {
      const amount = 100_000;
      if (from.gold < amount) {
        if (from.isPlayer) this.pushEvent('Emas kurang (butuh 100K untuk bantuan).', 'info');
        return false;
      }
      from.gold -= amount;
      to.gold += amount;
      this.adjustRelation(fromId, toId, 18);
      if (from.isPlayer) this.pushEvent(`Mengirim bantuan 100K emas ke ${to.name} (+18 Relasi).`, 'alliance');
      return true;
    } else {
      const amount = Math.floor(from.troops * 0.15);
      if (amount < 400) {
        if (from.isPlayer) this.pushEvent('Pasukan terlalu sedikit untuk dikirim bantuan.', 'info');
        return false;
      }
      from.troops -= amount;
      to.troops += amount;
      this.adjustRelation(fromId, toId, 15);
      if (from.isPlayer) this.pushEvent(`Mengirim bala bantuan pasukan ke ${to.name} (+15 Relasi).`, 'alliance');
      return true;
    }
  }

  public triggerRevolution(targetNationId: number, sponsorId?: number): boolean {
    const parent = this.getNation(targetNationId);
    if (!parent || !parent.alive || parent.tilesCount < 50) return false;
    if (this.nations.length >= MAX_NATION_SLOTS - 4) return false;

    const rebelId = this.nations.length + 1;
    if (rebelId >= MAX_NATION_SLOTS) return false;

    // Pick a distant frontier tile far from capital as revolutionary seed
    const minX = Math.max(2, this.bMinX[parent.id]);
    const maxX = Math.min(this.gridW - 3, this.bMaxX[parent.id]);
    const minY = Math.max(2, this.bMinY[parent.id]);
    const maxY = Math.min(this.gridH - 3, this.bMaxY[parent.id]);

    let seedX = -1;
    let seedY = -1;
    let bestScore = -1;
    for (let y = minY; y <= maxY; y += 3) {
      const rowBase = y * this.gridW;
      for (let x = minX; x <= maxX; x += 3) {
        const idx = rowBase + x;
        if (this.ownerGrid[idx] !== parent.id || this.map.terrain[idx] < TerrainType.Plains) continue;
        const dCap = Math.hypot(x - parent.capitalX, y - parent.capitalY);
        if (dCap > bestScore) {
          bestScore = dCap;
          seedX = x;
          seedY = y;
        }
      }
    }
    if (seedX < 0) return false;

    const targetClaim = Math.min(85, Math.max(12, Math.floor(parent.tilesCount * 0.24)));
    const seedIdx = seedY * this.gridW + seedX;
    const queue: number[] = [seedIdx];
    const visited = new Set<number>([seedIdx]);
    const claimedCells: number[] = [];

    let head = 0;
    while (head < queue.length && claimedCells.length < targetClaim) {
      const cur = queue[head++];
      if (this.ownerGrid[cur] !== parent.id) continue;
      claimedCells.push(cur);

      const cx = cur % this.gridW;
      const cy = (cur - cx) / this.gridW;
      if (cx > 1) {
        const ni = cur - 1;
        if (!visited.has(ni) && this.ownerGrid[ni] === parent.id) {
          visited.add(ni);
          queue.push(ni);
        }
      }
      if (cx < this.gridW - 2) {
        const ni = cur + 1;
        if (!visited.has(ni) && this.ownerGrid[ni] === parent.id) {
          visited.add(ni);
          queue.push(ni);
        }
      }
      if (cy > 1) {
        const ni = cur - this.gridW;
        if (!visited.has(ni) && this.ownerGrid[ni] === parent.id) {
          visited.add(ni);
          queue.push(ni);
        }
      }
      if (cy < this.gridH - 2) {
        const ni = cur + this.gridW;
        if (!visited.has(ni) && this.ownerGrid[ni] === parent.id) {
          visited.add(ni);
          queue.push(ni);
        }
      }
    }

    if (claimedCells.length < 8) return false;

    const usedNames = new Set(this.nations.map((n) => n.name));
    const seedProvId = this.provinceGrid[seedIdx];
    const seedProvName = seedProvId > 0 ? this.map.provinceNames[seedProvId] : '';
    let rebelBaseName =
      seedProvName && !usedNames.has(`Pemberontak ${seedProvName}`)
        ? `Pemberontak ${seedProvName}`
        : BOT_NATION_NAMES.find((n) => !usedNames.has(n));
    if (!rebelBaseName) {
      rebelBaseName = `Republik ${parent.name.split(' ')[0]} #${rebelId}`;
    }
    const color = NATION_PALETTE[(rebelId * 5) % NATION_PALETTE.length];
    const sponsor = sponsorId ? this.getNation(sponsorId) : undefined;
    const covertMult = sponsor && this.hasTech(sponsor, 'covert_ops') ? 1.45 : 1.0;
    const rebelTroops = Math.max(
      6_500,
      Math.floor((parent.troops * 0.35 + claimedCells.length * 140) * covertMult)
    );

    const rebel: Nation = {
      id: rebelId,
      name: rebelBaseName,
      capitalName: seedProvName || resolveCapitalName(rebelBaseName, rebelId),
      isPlayer: false,
      alive: true,
      color,
      flagId: assignBotFlag(rebelBaseName, rebelId),
      troops: rebelTroops,
      workers: Math.max(4_000, Math.floor(claimedCells.length * 120)),
      gold: 90_000,
      maxPop: calculateMaxPop(claimedCells.length, 1, 0, 0, true),
      troopRatio: 0.68,
      attackRatio: 0.32,
      tilesCount: 0,
      capitalX: seedX,
      capitalY: seedY,
      capitalRelocateCooldown: 0,
      centroidX: seedX,
      centroidY: seedY,
      allies: [],
      vassalOf: null,
      commonwealthId: null,
      commonwealthName: null,
      stability: 95,
      traitorUntil: 0,
      aiPersonality: 'warmonger',
      doctrine: 'blitzkrieg',
      trait: 'militarist',
      researchPoints: 0,
      researchPerSec: 0,
      unlockedTechs: [],
      activeDecrees: {},
      eraStage: 'agrarian',
      eraProgressPct: 0,
      aiNextThink: 0.8,
      aiNukeCooldown: 200,
      goldPerSec: 0,
      grossGoldPerSec: 0,
      upkeepPerSec: 0,
      tradePartnersCount: 0,
      troopsPerSec: 0,
      taxPolicy: 'balanced',
      economyDevLevel: 0,
      popGrowthPerSec: 0,
    };

    this.nations.push(rebel);
    this.nationById[rebel.id] = rebel;

    for (let i = 0; i < claimedCells.length; i++) {
      const idx = claimedCells[i];
      const cx = idx % this.gridW;
      const cy = (idx - cx) / this.gridW;
      this.setTileOwner(idx, cx, cy, rebel.id);
      rebel.tilesCount++;
      parent.tilesCount = Math.max(1, parent.tilesCount - 1);
      this.nationSumX[parent.id] = Math.max(0, this.nationSumX[parent.id] - cx);
      this.nationSumY[parent.id] = Math.max(0, this.nationSumY[parent.id] - cy);
      this.updateTileAndNeighborsPixels(idx);
    }

    // Buildings inside revolutionary pocket flip to rebel
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (b.ownerId === parent.id && this.ownerGrid[b.y * this.gridW + b.x] === rebel.id) {
        b.ownerId = rebel.id;
      }
    }

    // Immediate revolutionary hostility against former overlord (+ goodwill toward sponsor)
    this.setRelation(rebel.id, parent.id, -85);
    const hostKey = rebel.id < parent.id ? `${rebel.id}-${parent.id}` : `${parent.id}-${rebel.id}`;
    this.aiHostility.set(hostKey, this.simTime);
    if (sponsorId && sponsorId !== parent.id && sponsorId !== rebel.id) {
      this.setRelation(rebel.id, sponsorId, 35);
    }

    parent.stability = Math.min(82, Math.max(48, parent.stability + 28));
    this.updateDynamicProvinces(true);
    this.refreshTightBoundingBoxes();
    this.pixelVersion++;
    this.effects.push({
      id: this.getId(),
      kind: 'shockwave',
      x: seedX,
      y: seedY,
      age: 0,
      duration: 0.9,
      radius: 18,
      color: '#f59e0b',
    });
    if (parent.capitalX >= 0 && parent.capitalY >= 0) {
      this.launchGroundOrNavalAttack(rebel.id, parent.capitalX, parent.capitalY, 'combined');
    }
    this.pushEvent(`Pemberontakan di ${parent.name}! ${rebel.name} memerdekakan diri!`, 'war');
    return true;
  }

  public fundRebellion(sponsorId: number, targetId: number): boolean {
    const sponsor = this.getNation(sponsorId);
    const target = this.getNation(targetId);
    if (!sponsor || !target || !sponsor.alive || !target.alive || sponsorId === targetId) return false;
    if (this.areDiplomaticFriends(sponsorId, targetId)) {
      if (sponsor.isPlayer) {
        this.pushEvent(`Putus aliansi/boneka dulu sebelum menghasut pemberontakan di ${target.name}.`, 'info');
      }
      return false;
    }
    if (target.tilesCount < 50) {
      if (sponsor.isPlayer) {
        this.pushEvent(`Wilayah ${target.name} terlalu kecil untuk pemberontakan.`, 'info');
      }
      return false;
    }

    const covertMult = this.hasTech(sponsor, 'covert_ops') ? 0.7 : 1.0;
    const cost = Math.round(120_000 * covertMult * this.getTraitDef(sponsor).diplomacyCostMult);
    if (sponsor.gold < cost) {
      if (sponsor.isPlayer) this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk menghasut pemberontakan!`, 'info');
      return false;
    }

    sponsor.gold -= cost;
    const targetIntel = target.id < MAX_NATION_SLOTS ? this.intelCounts[target.id] : 0;
    const intelShield = Math.max(0.28, 1 - Math.min(0.72, targetIntel * 0.24));
    target.stability = Math.max(5, target.stability - 34 * intelShield);
    this.adjustRelation(sponsorId, targetId, -35);

    if (target.stability < 68) {
      const spawned = this.triggerRevolution(targetId, sponsorId);
      if (spawned && sponsor.isPlayer) {
        this.pushEvent(`Agen rahasia memicu pemberontakan bersenjata di ${target.name}!`, 'war');
        return true;
      }
    }
    if (sponsor.isPlayer) {
      this.pushEvent(
        targetIntel > 0
          ? `Pusat Intelijen ${target.name} meredam sebagian operasi (stabilitas ${Math.round(target.stability)}%).`
          : `Operasi rahasia mengguncang stabilitas ${target.name} (${Math.round(target.stability)}%).`,
        'war'
      );
    }
    return true;
  }

  public sabotageEconomy(sponsorId: number, targetId: number): boolean {
    const sponsor = this.getNation(sponsorId);
    const target = this.getNation(targetId);
    if (!sponsor || !target || !sponsor.alive || !target.alive || sponsorId === targetId) return false;
    if (this.areDiplomaticFriends(sponsorId, targetId)) return false;

    const spyDiscount =
      (this.hasTech(sponsor, 'covert_ops') ? 0.72 : 1.0) *
      (sponsorId < MAX_NATION_SLOTS && this.spyHqCounts[sponsorId] > 0 ? 0.78 : 1.0);
    const cost = Math.round(45_000 * spyDiscount * this.getTraitDef(sponsor).diplomacyCostMult);
    if (sponsor.gold < cost) {
      if (sponsor.id === this.localPlayerId) {
        this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk Sabotase Ekonomi!`, 'info');
      }
      return false;
    }

    sponsor.gold -= cost;
    const ownSpy = sponsorId < MAX_NATION_SLOTS ? this.spyHqCounts[sponsorId] : 0;
    const enemyIntel = targetId < MAX_NATION_SLOTS ? this.intelCounts[targetId] : 0;
    const efficiency = Math.max(0.35, Math.min(1.8, 1 + ownSpy * 0.25 - enemyIntel * 0.2));
    const goldHit = Math.min(Math.max(18_000, Math.round(target.gold * 0.18 * efficiency)), 240_000);
    target.gold = Math.max(-25_000, target.gold - goldHit);
    target.stability = Math.max(8, target.stability - Math.round(9 * efficiency));
    target.warExhaustion = Math.min(100, (target.warExhaustion ?? 0) + Math.round(6 * efficiency));
    this.adjustRelation(sponsorId, targetId, -18);
    if (sponsor.id === this.localPlayerId) {
      this.pushEvent(
        `Sabotase sukses di ${target.name}: kas lawan terkuras -${Math.round(goldHit / 1000)}K, stabilitas turun!`,
        'war'
      );
    }
    return true;
  }

  public stealResearch(sponsorId: number, targetId: number): boolean {
    const sponsor = this.getNation(sponsorId);
    const target = this.getNation(targetId);
    if (!sponsor || !target || !sponsor.alive || !target.alive || sponsorId === targetId) return false;
    if (target.isZombie) return false;

    const spyDiscount =
      (this.hasTech(sponsor, 'covert_ops') ? 0.72 : 1.0) *
      (sponsorId < MAX_NATION_SLOTS && this.spyHqCounts[sponsorId] > 0 ? 0.78 : 1.0);
    const cost = Math.round(55_000 * spyDiscount * this.getTraitDef(sponsor).diplomacyCostMult);
    if (sponsor.gold < cost) {
      if (sponsor.id === this.localPlayerId) {
        this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk Mencuri Riset!`, 'info');
      }
      return false;
    }

    sponsor.gold -= cost;
    const ownSpy = sponsorId < MAX_NATION_SLOTS ? this.spyHqCounts[sponsorId] : 0;
    const enemyIntel = targetId < MAX_NATION_SLOTS ? this.intelCounts[targetId] : 0;
    const efficiency = Math.max(0.4, Math.min(1.85, 1 + ownSpy * 0.28 - enemyIntel * 0.22));
    const targetRp = target.researchPoints ?? 0;
    const techAdvantage = Math.max(0, (target.unlockedTechs?.length ?? 0) - (sponsor.unlockedTechs?.length ?? 0));
    const stolenRp = Math.round((28 + techAdvantage * 18 + Math.min(40, targetRp * 0.22)) * efficiency);
    sponsor.researchPoints = (sponsor.researchPoints ?? 0) + stolenRp;
    this.adjustRelation(sponsorId, targetId, -14);
    if (sponsor.id === this.localPlayerId) {
      this.pushEvent(`Agen berhasil mencuri +${stolenRp} RP dari ${target.name}!`, 'info');
    }
    return true;
  }

  public counterIntelSweep(nationId: number): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return false;
    const cost = Math.round(40_000 * this.getTraitDef(nation).diplomacyCostMult);
    if (nation.gold < cost) {
      if (nation.id === this.localPlayerId) {
        this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk Operasi Kontra-Intelijen!`, 'info');
      }
      return false;
    }
    nation.gold -= cost;
    nation.stability = Math.min(100, nation.stability + 12);
    nation.warExhaustion = Math.max(0, (nation.warExhaustion ?? 0) - 22);
    nation.aggressiveExpansion = Math.max(0, (nation.aggressiveExpansion ?? 0) - 6);
    const pCount = this.map.provinceCount;
    for (let p = 1; p <= pCount; p++) {
      if (this.provinceController[p] === nationId && this.provinceUnrest[p] > 0) {
        this.provinceUnrest[p] = Math.max(0, this.provinceUnrest[p] - 20);
      }
    }
    if (nation.id === this.localPlayerId) {
      this.pushEvent('Kontra-intelijen selesai: Stabilitas +12%, Kelelahan Perang -22%, kerusuhan diredam.', 'alliance');
    }
    return true;
  }

  public scorchProvince(nationId: number, provinceId: number): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return false;
    if (provinceId <= 0 || provinceId > this.map.provinceCount) return false;
    if (this.provinceController[provinceId] !== nationId) return false;
    const capProvId =
      nation.capitalX >= 0 && nation.capitalY >= 0
        ? this.provinceGrid[nation.capitalY * this.gridW + nation.capitalX]
        : 0;
    if (provinceId === capProvId) {
      if (nation.id === this.localPlayerId) {
        this.pushEvent('Ibu kota tidak dapat dibumihanguskan!', 'info');
      }
      return false;
    }
    if ((this.scorchedProvinces.get(provinceId) ?? 0) > this.simTime) return false;

    this.scorchedProvinces.set(provinceId, this.simTime + 90);
    this.provinceFortLv[provinceId] = Math.min(5, (this.provinceFortLv[provinceId] ?? 0) + 1);
    this.provinceEconomyLv[provinceId] = Math.max(0, (this.provinceEconomyLv[provinceId] ?? 0) - 1);
    const cx = this.provinceCenterX[provinceId] ?? 0;
    const cy = this.provinceCenterY[provinceId] ?? 0;
    if (cx > 0 && cy > 0) {
      this.effects.push({
        id: this.getId(),
        kind: 'shockwave',
        x: cx,
        y: cy,
        age: 0,
        duration: 0.85,
        radius: 18,
        color: '#f97316',
      });
    }
    nation.warExhaustion = Math.min(100, (nation.warExhaustion ?? 0) + 5);
    if (nation.id === this.localPlayerId) {
      const pName = this.map.provinceNames[provinceId] ?? `Provinsi ${provinceId}`;
      this.pushEvent(`Bumi Hangus di ${pName}! Pertahanan melonjak (+Benteng 90d), ekonomi lokal dikorbankan.`, 'war');
    }
    return true;
  }

  public formCoalitionAgainst(nationId: number, targetId: number): boolean {
    const initiator = this.getNation(nationId);
    const target = this.getNation(targetId);
    if (!initiator || !target || !initiator.alive || !target.alive || nationId === targetId) return false;
    const cost = Math.round(70_000 * this.getTraitDef(initiator).diplomacyCostMult);
    if (initiator.gold < cost) {
      if (initiator.id === this.localPlayerId) {
        this.pushEvent(`Butuh ${Math.round(cost / 1000)}K emas untuk menggalang Koalisi Dunia!`, 'info');
      }
      return false;
    }
    initiator.gold -= cost;
    this.coalitionTargetId = targetId;
    this.coalitionUntil = this.simTime + 120;
    let joined = 0;
    for (let i = 0; i < this.nations.length && joined < 3; i++) {
      const n = this.nations[i];
      if (!n.alive || n.isZombie || n.id === nationId || n.id === targetId || n.vassalOf === targetId) continue;
      if (this.areAllies(n.id, targetId)) continue;
      if (this.getRelation(n.id, targetId) < 20 || target.isZombie || (target.aggressiveExpansion ?? 0) >= 20) {
        this.adjustRelation(nationId, n.id, 28);
        this.adjustRelation(n.id, targetId, -30);
        if (!this.areAllies(nationId, n.id)) {
          this.allyMatrix[(nationId << NATION_SHIFT) | n.id] = 1;
          this.allyMatrix[(n.id << NATION_SHIFT) | nationId] = 1;
          if (!initiator.allies.includes(n.id)) initiator.allies.push(n.id);
          if (!n.allies.includes(nationId)) n.allies.push(nationId);
        }
        joined++;
      }
    }
    if (initiator.id === this.localPlayerId) {
      this.pushEvent(
        joined > 0
          ? `Koalisi Pertahanan melawan ${target.name} dibentuk! ${joined} negara bergabung sebagai sekutu!`
          : `Peringatan Koalisi melawan ${target.name} diteruskan ke dunia internasional.`,
        'alliance'
      );
    }
    return true;
  }

  public claimMissionReward(nationId: number, missionId: string): boolean {
    const nation = this.getNation(nationId);
    if (!nation || !nation.alive) return false;
    if (this.claimedAmbitions.has(missionId)) return false;
    const counts = this.getBuildingsCountByOwner(nationId);
    const missions = this.computeStrategicMissions(nation, counts);
    const m = missions.find((x) => x.id === missionId);
    if (!m || !m.completed) return false;
    this.claimedAmbitions.add(missionId);
    if (m.rewardGold) nation.gold += m.rewardGold;
    if (m.rewardRp) nation.researchPoints = (nation.researchPoints ?? 0) + m.rewardRp;
    nation.stability = Math.min(100, nation.stability + 6);
    if (nation.id === this.localPlayerId) {
      this.pushEvent(`Ambisi "${m.title}" selesai! Hadiah: ${m.rewardLabel}.`, 'alliance');
    }
    return true;
  }

  public canBuildAt(
    ownerId: number,
    type: BuildingType,
    gx: number,
    gy: number,
    minSpacingSq = 12.25
  ): { ok: boolean; reason?: string } {
    const nation = this.getNation(ownerId);
    if (!nation || !nation.alive) return { ok: false, reason: 'Negara tidak aktif' };
    if (gx < 1 || gx >= this.gridW - 1 || gy < 1 || gy >= this.gridH - 1) return { ok: false, reason: 'Di luar peta' };

    const idx = gy * this.gridW + gx;
    if (this.ownerGrid[idx] !== ownerId) return { ok: false, reason: 'Harus di wilayah sendiri' };

    const terrain = this.map.terrain[idx] as TerrainType;
    const biome = this.map.biome[idx] as BiomeType;
    const biomeCheck = canBuildInBiome(biome, terrain, type);
    if (!biomeCheck.ok) {
      return biomeCheck;
    }

    const def = BUILDING_DEFS[type];
    if (def.coastalOnly && this.map.isCoast[idx] !== 1) {
      return { ok: false, reason: `${def.name} harus di pesisir pantai` };
    }

    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      const dx = b.x - gx;
      const dy = b.y - gy;
      if (dx * dx + dy * dy < minSpacingSq) {
        return { ok: false, reason: 'Terlalu dekat dengan bangunan lain' };
      }
    }

    const counts = this.getBuildingsCountByOwner(ownerId);
    const cost = getBuildingCost(type, counts[type]);
    if (nation.gold < cost) {
      return { ok: false, reason: `Emas kurang (butuh ${Math.round(cost / 1000)}K)` };
    }

    return { ok: true };
  }

  public placeBuilding(
    ownerId: number,
    type: BuildingType,
    gx: number,
    gy: number,
    minSpacingSq = 12.25
  ): boolean {
    const check = this.canBuildAt(ownerId, type, gx, gy, minSpacingSq);
    if (!check.ok) {
      if (ownerId === this.localPlayerId && check.reason) {
        this.pushEvent(check.reason, 'info');
      }
      return false;
    }

    const nation = this.getNation(ownerId)!;
    const counts = this.getBuildingsCountByOwner(ownerId);
    const cost = getBuildingCost(type, counts[type]);
    nation.gold -= cost;

    const idx = gy * this.gridW + gx;
    const synergy = calculateBuildingSynergy({
      buildingType: type,
      biome: this.map.biome[idx] as BiomeType,
      terrain: this.map.terrain[idx] as TerrainType,
      resource: this.map.resource[idx] as ResourceType,
      isCoast: this.map.isCoast[idx] === 1,
      mapId: this.config.mapId,
      nx: gx / this.gridW,
      ny: gy / this.gridH,
    });

    this.buildings.push({
      id: this.getId(),
      type,
      ownerId,
      x: gx,
      y: gy,
      hp: type === 'bunker' ? 220 : 100,
      cooldown: type === 'port' || type === 'shipyard' ? 4 : 1,
      pulse: 0,
      efficiencyPct: synergy.totalEfficiencyPct,
    });
    this.econRatesDirty = true;

    if (type === 'city' || type === 'farm' || type === 'barracks' || type === 'hospital' || type === 'granary') {
      const effMult = synergy.totalEfficiencyPct / 100;
      nation.maxPop = calculateMaxPop(
        nation.tilesCount,
        counts.city + (type === 'city' ? effMult : 0),
        counts.farm + counts.granary + (type === 'farm' || type === 'granary' ? effMult : 0),
        counts.barracks + (type === 'barracks' ? effMult : 0),
        this.isCapitalIntact(nation),
        this.nationProvincesCount[ownerId] ?? 0,
        counts.hospital + (type === 'hospital' ? effMult : 0)
      );
    }

    if (ownerId === this.localPlayerId) {
      sfx.playBuild();
      if (synergy.bonusPct >= 30) {
        this.pushEvent(
          `${BUILDING_DEFS[type].name} dibangun (${synergy.resourceName} +${synergy.bonusPct}%)!`,
          'alliance'
        );
      } else {
        this.pushEvent(`${BUILDING_DEFS[type].name} selesai dibangun!`, 'info');
      }
    }
    return true;
  }

  public launchNuke(ownerId: number, kind: NukeType, targetX: number, targetY: number): boolean {
    const nation = this.getNation(ownerId);
    if (!nation || !nation.alive) return false;
    const silos = this.buildings.filter((b) => b.ownerId === ownerId && b.type === 'silo');
    if (silos.length === 0) {
      if (nation.isPlayer) this.pushEvent('Bangun Silo Rudal terlebih dahulu!', 'war');
      return false;
    }

    const def = NUKE_DEFS[kind];
    const nukeTech = this.hasTech(nation, 'thermonuclear_warheads');
    const nukeCost = Math.round(def.cost * (nukeTech ? 0.85 : 1.0));
    if (nation.gold < nukeCost) {
      if (nation.isPlayer) this.pushEvent(`Emas tidak cukup untuk ${def.name} (${Math.round(nukeCost / 1000)}K)!`, 'war');
      return false;
    }

    let bestSilo = silos[0];
    let bestDist = Infinity;
    for (const s of silos) {
      const d = Math.hypot(s.x - targetX, s.y - targetY);
      if (d < bestDist) {
        bestDist = d;
        bestSilo = s;
      }
    }

    nation.gold -= nukeCost;
    this.missiles.push({
      id: this.getId(),
      kind,
      ownerId,
      startX: bestSilo.x,
      startY: bestSilo.y,
      x: bestSilo.x,
      y: bestSilo.y,
      targetX,
      targetY,
      progress: 0,
      speed: kind === 'mirv' ? 0.2 : 0.28,
      radius: Math.round(def.radius * (nukeTech ? 1.2 : 1.0)),
      falloutDuration: def.falloutDuration,
    });

    sfx.playNukeLaunch();
    this.pushEvent(`${nation.name} meluncurkan ${def.name}!`, 'nuke');
    return true;
  }

  private findNearestLandTarget(
    ownerId: number,
    gx: number,
    gy: number,
    maxRadius = 42
  ): { x: number; y: number } | null {
    let bestX = -1;
    let bestY = -1;
    let bestDist = Infinity;
    for (let dy = -maxRadius; dy <= maxRadius; dy++) {
      for (let dx = -maxRadius; dx <= maxRadius; dx++) {
        const x = gx + dx;
        const y = gy + dy;
        if (x < 0 || x >= this.gridW || y < 0 || y >= this.gridH) continue;
        const idx = y * this.gridW + x;
        if (this.map.terrain[idx] < TerrainType.Plains) continue;
        const o = this.ownerGrid[idx];
        if (o === ownerId || this.areDiplomaticFriends(ownerId, o) || this.getTruceRemaining(ownerId, o) > 0) {
          continue;
        }
        const d = dx * dx + dy * dy;
        if (d < bestDist) {
          bestDist = d;
          bestX = x;
          bestY = y;
        }
      }
    }
    return bestX >= 0 ? { x: bestX, y: bestY } : null;
  }

  private hasWaterAlongLine(x0: number, y0: number, x1: number, y1: number): boolean {
    const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = Math.round(x0 + (x1 - x0) * t);
      const y = Math.round(y0 + (y1 - y0) * t);
      if (this.map.terrain[y * this.gridW + x] <= TerrainType.CoastalWater) {
        return true;
      }
    }
    return false;
  }

  private blockerMaskToLabels(mask: number): string[] {
    const out: string[] = [];
    if (mask & BLOCKER_DEFENSE) out.push('Benteng Pertahanan');
    if (mask & BLOCKER_BUNKER) out.push('Bunker Baja');
    if (mask & BLOCKER_ARTILLERY) out.push('Baterai Artileri');
    if (mask & BLOCKER_RADAR) out.push('Radar Taktis');
    if (mask & BLOCKER_CAPITAL) out.push('Garnisun Ibu Kota');
    if (mask & BLOCKER_TERRAIN) out.push('Medan Terjal');
    if (mask & BLOCKER_DOCTRINE) out.push('Doktrin Bertahan');
    if (mask & BLOCKER_SUPPLY) out.push('Jalur Suplai Panjang');
    return out;
  }

  private archiveBattleSummary(wave: AttackWave, interceptedExtra = 0) {
    if (wave.attackerId !== this.localPlayerId && wave.targetId !== this.localPlayerId) return;
    const attacker = this.getNation(wave.attackerId);
    const defender = wave.targetId > 0 ? this.getNation(wave.targetId) : undefined;
    const blockerMask = wave.blockerMask ?? 0;
    const summary: ActiveBattleInfo & { expiresAt: number } = {
      id: wave.id,
      attackerId: wave.attackerId,
      attackerName: attacker?.name ?? 'Pasukan',
      attackerColor: attacker?.color.hex ?? '#38bdf8',
      targetId: wave.targetId,
      defenderName: defender?.name ?? 'Wilayah Bebas',
      defenderColor: defender?.color.hex ?? '#94a3b8',
      isPlayerAttacker: wave.attackerId === this.localPlayerId,
      isActive: false,
      originX: wave.originX ?? attacker?.centroidX ?? wave.targetX,
      originY: wave.originY ?? attacker?.centroidY ?? wave.targetY,
      targetX: wave.targetX,
      targetY: wave.targetY,
      arrowOriginX: wave.arrowOriginX ?? wave.originX ?? attacker?.centroidX ?? wave.targetX,
      arrowOriginY: wave.arrowOriginY ?? wave.originY ?? attacker?.centroidY ?? wave.targetY,
      arrowMidX: wave.arrowMidX ?? ((wave.arrowOriginX ?? wave.originX ?? wave.targetX) + (wave.arrowTipX ?? wave.targetX)) * 0.5,
      arrowMidY: wave.arrowMidY ?? ((wave.arrowOriginY ?? wave.originY ?? wave.targetY) + (wave.arrowTipY ?? wave.targetY)) * 0.5,
      arrowTipX: wave.arrowTipX ?? wave.targetX,
      arrowTipY: wave.arrowTipY ?? wave.targetY,
      initialTroops: Math.round(wave.initialTroops),
      troopsRemaining: Math.max(0, Math.round(wave.troopsRemaining)),
      enemyCommittedTroops: Math.round(wave.defenderCommittedTroops ?? wave.interceptedCounterTroops ?? 0),
      deployedInfantry: wave.deployedInfantry ?? 0,
      deployedTanks: wave.deployedTanks ?? 0,
      deployedArtillery: wave.deployedArtillery ?? 0,
      deployedAir: wave.deployedAir ?? 0,
      interceptedCounterTroops: Math.round((wave.interceptedCounterTroops ?? 0) + interceptedExtra),
      attackerLosses: Math.round(wave.attackerLosses ?? 0),
      defenderLosses: Math.round(wave.defenderLosses ?? 0),
      tilesCaptured: wave.tilesCaptured ?? 0,
      blockers: this.blockerMaskToLabels(blockerMask),
      expiresAt: this.simTime + 4.5,
    };
    const existingIdx = this.recentBattles.findIndex((b) => b.id === summary.id);
    if (existingIdx >= 0) {
      this.recentBattles[existingIdx] = summary;
    } else {
      this.recentBattles.unshift(summary);
      if (this.recentBattles.length > 5) this.recentBattles.length = 5;
    }
  }

  public launchCombatUnit(
    ownerId: number,
    kind: CombatUnitKind,
    startX: number,
    startY: number,
    targetX: number,
    targetY: number,
    targetId: number,
    powerScale = 1
  ): boolean {
    if (this.combatUnits.length >= MAX_COMBAT_UNITS) return false;
    const owner = this.getNation(ownerId);
    if (!owner || !owner.alive) return false;

    const dx = targetX - startX;
    const dy = targetY - startY;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const armorBonus = kind === 'tank' && this.hasTech(owner, 'composite_armor') ? 1.25 : 1.0;
    const stealthAirBonus =
      (kind === 'helicopter' || kind === 'bomber') && this.hasTech(owner, 'stealth_air') ? 1.3 : 1.0;
    const speed =
      (kind === 'infantry'
        ? 18
        : kind === 'artillery'
          ? 12
          : kind === 'tank'
            ? 28
            : kind === 'helicopter'
              ? 48
              : 62) * stealthAirBonus;
    const hp = Math.round(
      (kind === 'infantry'
        ? 105
        : kind === 'artillery'
          ? 120
          : kind === 'tank'
            ? 170
            : kind === 'helicopter'
              ? 120
              : 140) *
        armorBonus *
        stealthAirBonus
    );
    const basePower =
      (kind === 'infantry'
        ? 85
        : kind === 'artillery'
          ? 120
          : kind === 'tank'
            ? 145
            : kind === 'helicopter'
              ? 125
              : 190) * armorBonus;

    this.combatUnits.push({
      id: this.getId(),
      kind,
      ownerId,
      targetId,
      x: startX,
      y: startY,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      targetX,
      targetY,
      hp,
      maxHp: hp,
      power: Math.round(basePower * powerScale),
      cooldown: kind === 'artillery' ? 0.6 : 0,
      age: 0,
      maxAge:
        kind === 'bomber'
          ? 12
          : kind === 'helicopter'
            ? 16
            : kind === 'infantry'
              ? 14
              : kind === 'artillery'
                ? 18
                : 20,
    });
    return true;
  }

  public launchTransportShip(ownerId: number, targetX: number, targetY: number): boolean {
    const nation = this.getNation(ownerId);
    if (!nation || !nation.alive || nation.troops < 350) return false;

    const fleet = this.getFleetStats(ownerId);
    if (fleet.maxShips <= 0) {
      if (nation.isPlayer && this.simTime - this.lastPlayerSpawnSimTime > 1.5) {
        this.pushEvent('Butuh wilayah pesisir untuk mengirim kapal!', 'info');
      }
      return false;
    }
    if (fleet.activeShips >= fleet.maxShips) {
      if (nation.isPlayer) {
        this.pushEvent(
          `Batas armada penuh (${fleet.activeShips}/${fleet.maxShips})! Bangun Pelabuhan/Galangan.`,
          'info'
        );
      }
      return false;
    }

    let tx = Math.max(0, Math.min(this.gridW - 1, Math.round(targetX)));
    let ty = Math.max(0, Math.min(this.gridH - 1, Math.round(targetY)));

    if (this.map.terrain[ty * this.gridW + tx] <= TerrainType.CoastalWater) {
      const snapped = this.findNearestLandTarget(ownerId, tx, ty, 36);
      if (!snapped) {
        if (nation.isPlayer) this.pushEvent('Tidak ada daratan target di dekat perairan tersebut!', 'info');
        return false;
      }
      tx = snapped.x;
      ty = snapped.y;
    }

    const targetOwner = this.ownerGrid[ty * this.gridW + tx];
    if (targetOwner > 0) {
      if (targetOwner === ownerId || this.areDiplomaticFriends(ownerId, targetOwner)) {
        if (nation.isPlayer) this.pushEvent('Tidak bisa menginvasi sekutu/bawahan sendiri!', 'alliance');
        return false;
      }
      if (this.getTruceRemaining(ownerId, targetOwner) > 0) {
        if (nation.isPlayer) this.pushEvent('Gencatan senjata masih berlaku!', 'alliance');
        return false;
      }
    }

    // Match coastal launch port/tile that shares the same navigable ocean basin as target coast
    const targetWater = this.findAdjacentWater(tx, ty, undefined, undefined, 0, 14);
    const reqReg = targetWater?.regionId ?? 0;

    let bestX = -1;
    let bestY = -1;
    let bestDist = Infinity;
    let launchSpot: { x: number; y: number; regionId: number } | null = null;

    for (const b of this.buildings) {
      if (b.ownerId === ownerId && (b.type === 'port' || b.type === 'shipyard')) {
        const wSpot = this.findAdjacentWater(b.x, b.y, tx, ty, reqReg, 5);
        if (!wSpot) continue;
        const d = Math.hypot(b.x - tx, b.y - ty);
        if (d < bestDist) {
          bestDist = d;
          bestX = b.x;
          bestY = b.y;
          launchSpot = wSpot;
        }
      }
    }

    if (bestX < 0) {
      const cMinY = Math.max(1, this.bMinY[ownerId]);
      const cMaxY = Math.min(this.gridH - 2, this.bMaxY[ownerId]);
      const cMinX = Math.max(1, this.bMinX[ownerId]);
      const cMaxX = Math.min(this.gridW - 2, this.bMaxX[ownerId]);
      const stride = nation.tilesCount > 2500 ? 2 : 1;
      for (let y = cMinY; y <= cMaxY; y += stride) {
        const rowBase = y * this.gridW;
        for (let x = cMinX; x <= cMaxX; x += stride) {
          const idx = rowBase + x;
          if (this.ownerGrid[idx] === ownerId && this.map.isCoast[idx] === 1) {
            const d = Math.hypot(x - tx, y - ty);
            if (d < bestDist) {
              const wSpot = this.findAdjacentWater(x, y, tx, ty, reqReg, 3);
              if (wSpot) {
                bestDist = d;
                bestX = x;
                bestY = y;
                launchSpot = wSpot;
              }
            }
          }
        }
      }
    }

    if (bestX < 0 || !launchSpot) {
      if (nation.isPlayer) {
        this.pushEvent('Perairan tidak terhubung langsung dengan garis pantai target!', 'info');
      }
      return false;
    }

    const waypoints = this.findWaterPath(launchSpot.x, launchSpot.y, tx, ty);
    if (!waypoints || waypoints.length === 0) {
      if (nation.isPlayer) {
        this.pushEvent('Rute laut terhalang benua — tidak ada selat menuju target.', 'info');
      }
      return false;
    }
    // Remove duplicate starting cell right under the launch spot
    if (
      waypoints.length > 1 &&
      Math.hypot(waypoints[0].x - launchSpot.x, waypoints[0].y - launchSpot.y) < 1.5
    ) {
      waypoints.shift();
    }
    // Append exact coastal landfall target after reaching target beach water (avoid dupes)
    const lastWp = waypoints[waypoints.length - 1];
    if (!lastWp || lastWp.x !== tx || lastWp.y !== ty) {
      waypoints.push({ x: tx, y: ty });
    }

    const troopsSent = Math.max(300, Math.floor(nation.troops * nation.attackRatio));
    if (troopsSent > nation.troops) return false;
    nation.troops -= troopsSent;

    const counts = this.getBuildingsCountByOwner(ownerId);
    const traitNaval = this.getTraitDef(nation).navalMult;
    const speed = (15 + Math.min(6, counts.shipyard * 1.8 + counts.refinery * 1.4)) * traitNaval;
    const firstWp = waypoints[0];
    const dx = firstWp.x - launchSpot.x;
    const dy = firstWp.y - launchSpot.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const maxHp = Math.round((110 + counts.shipyard * 28) * traitNaval);

    this.navalUnits.push({
      id: this.getId(),
      kind: 'transport',
      ownerId,
      x: launchSpot.x,
      y: launchSpot.y,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      targetX: tx,
      targetY: ty,
      troops: troopsSent,
      hp: maxHp,
      maxHp,
      goldPayload: 0,
      cooldown: 0,
      stuckTime: 0,
      lastProgressX: launchSpot.x,
      lastProgressY: launchSpot.y,
      prevGoalDist: Math.hypot(tx - launchSpot.x, ty - launchSpot.y),
      stuckRetries: 0,
      landFallbackTime: 0,
      waypoints,
      waypointIndex: 0,
    });

    if (nation.isPlayer) {
      sfx.playAttack();
    }
    return true;
  }

  public launchGroundOrNavalAttack(
    attackerId: number,
    gx: number,
    gy: number,
    forcedMode?: AttackUnitMode
  ): boolean {
    const attacker = this.getNation(attackerId);
    if (!attacker || !attacker.alive || attacker.troops < 120) return false;
    if (gx < 0 || gx >= this.gridW || gy < 0 || gy >= this.gridH) return false;

    const targetIdx = gy * this.gridW + gx;
    const targetTerrain = this.map.terrain[targetIdx];
    const targetOwner = this.ownerGrid[targetIdx];

    const mode: AttackUnitMode = forcedMode ?? (attacker.isPlayer ? this.unitMode : 'combined');
    const airbaseCount = attackerId < MAX_NATION_SLOTS ? this.airbaseCounts[attackerId] : 0;
    const arsenalCount = attackerId < MAX_NATION_SLOTS ? this.arsenalCounts[attackerId] : 0;
    const airPowerScale = 1 + Math.min(0.6, airbaseCount * 0.15);
    const arsenalPowerScale = 1 + Math.min(0.6, arsenalCount * 0.15);

    // Dedicated air strike modes (Helicopter / Bomber) can cross water & mountains directly!
    if ((mode === 'helicopter' || mode === 'bomber') && attacker.isPlayer) {
      if (targetOwner === attackerId) return false;
      if (targetOwner > 0) {
        if (this.areDiplomaticFriends(attackerId, targetOwner)) {
          this.pushEvent('Tidak bisa menyerang sekutu/bawahan!', 'alliance');
          return false;
        }
        if (this.getTruceRemaining(attackerId, targetOwner) > 0) {
          this.pushEvent('Gencatan senjata masih berlaku!', 'alliance');
          return false;
        }
      }
      const modeDef = UNIT_MODE_DEFS[mode];
      const airDiscount = Math.min(modeDef.goldCost * 0.5, airbaseCount * 12_000);
      const effectiveCost = Math.max(8_000, Math.round(modeDef.goldCost - airDiscount));
      let airStrikeLaunched = false;
      if (attacker.gold >= effectiveCost) {
        attacker.gold -= effectiveCost;
        const unitCount = mode === 'helicopter' ? 2 + (airbaseCount > 0 ? 1 : 0) : 1 + (airbaseCount >= 2 ? 1 : 0);
        for (let k = 0; k < unitCount; k++) {
          const ox = attacker.centroidX + (this.rng() - 0.5) * 6;
          const oy = attacker.centroidY + (this.rng() - 0.5) * 6;
          this.launchCombatUnit(attackerId, mode, ox, oy, gx, gy, targetOwner, 1.35 * airPowerScale);
        }
        airStrikeLaunched = true;
        sfx.playAttack();
        if (mode === 'bomber' && targetTerrain >= TerrainType.Plains) {
          this.pushEvent(`Skuadron Pembom lepas landas menuju target!`, 'war');
          return true;
        }
        if (mode === 'helicopter' && targetTerrain <= TerrainType.CoastalWater) {
          return true;
        }
      } else {
        this.pushEvent(`Emas kurang untuk ${modeDef.name} (butuh ${Math.round(effectiveCost / 1000)}K).`, 'info');
        if (mode === 'bomber' || mode === 'helicopter') return false;
      }

      if (airStrikeLaunched && targetTerrain >= TerrainType.Plains) {
        const capD2 = (attacker.centroidX - gx) * (attacker.centroidX - gx) + (attacker.centroidY - gy) * (attacker.centroidY - gy);
        if (capD2 > 784 && this.hasWaterAlongLine(attacker.centroidX, attacker.centroidY, gx, gy)) {
          this.pushEvent(`Skuadron Helikopter terbang menuju target!`, 'war');
          return true;
        }
      }
    }

    if (targetTerrain <= TerrainType.CoastalWater) {
      return this.launchTransportShip(attackerId, gx, gy);
    }

    if (targetOwner === attackerId) return false;

    if (targetOwner > 0) {
      if (this.areDiplomaticFriends(attackerId, targetOwner)) {
        if (attacker.isPlayer) {
          this.pushEvent('Tidak bisa menyerang sekutu/bawahan! Putuskan dulu di menu diplomasi.', 'alliance');
        }
        return false;
      }
      if (this.getTruceRemaining(attackerId, targetOwner) > 0) {
        if (attacker.isPlayer) {
          this.pushEvent(
            `Gencatan senjata masih berlaku (${Math.ceil(this.getTruceRemaining(attackerId, targetOwner))}d)!`,
            'alliance'
          );
        }
        return false;
      }
      if (this.hasNonAggression(attackerId, targetOwner)) {
        if (attacker.isPlayer) {
          this.pushEvent('Pakta Non-Agresi masih berlaku dengan negara ini!', 'alliance');
        }
        return false;
      }
    }

    const allFrontier: number[] = [];
    const stamp = ++this.visitStampId;
    let nearestBorderCell = -1;
    let nearestFriendlyCell = -1;
    let nearestBorderDistSq = Infinity;
    let nearestStolenCell = -1;
    let nearestStolenFriendlyCell = -1;
    let nearestStolenDistSq = Infinity;
    const { terrain } = this.map;
    const owners = this.ownerGrid;

    const minY = Math.max(1, this.bMinY[attackerId]);
    const maxY = Math.min(this.gridH - 2, this.bMaxY[attackerId]);
    const minX = Math.max(1, this.bMinX[attackerId]);
    const maxX = Math.min(this.gridW - 2, this.bMaxX[attackerId]);

    for (let y = minY; y <= maxY; y++) {
      const rowBase = y * this.gridW;
      for (let x = minX; x <= maxX; x++) {
        const idx = rowBase + x;
        if (owners[idx] !== attackerId) continue;

        const n0 = idx - 1;
        if (terrain[n0] >= TerrainType.Plains && owners[n0] === targetOwner && this.scratchStamp[n0] !== stamp) {
          this.scratchStamp[n0] = stamp;
          allFrontier.push(n0);
          const d2 = (x - 1 - gx) * (x - 1 - gx) + (y - gy) * (y - gy);
          if (d2 < nearestBorderDistSq) {
            nearestBorderDistSq = d2;
            nearestBorderCell = n0;
            nearestFriendlyCell = idx;
          }
          if (targetOwner > 0 && this.lastTakenFromGrid[n0] === attackerId && d2 < nearestStolenDistSq) {
            nearestStolenDistSq = d2;
            nearestStolenCell = n0;
            nearestStolenFriendlyCell = idx;
          }
        }
        const n1 = idx + 1;
        if (terrain[n1] >= TerrainType.Plains && owners[n1] === targetOwner && this.scratchStamp[n1] !== stamp) {
          this.scratchStamp[n1] = stamp;
          allFrontier.push(n1);
          const d2 = (x + 1 - gx) * (x + 1 - gx) + (y - gy) * (y - gy);
          if (d2 < nearestBorderDistSq) {
            nearestBorderDistSq = d2;
            nearestBorderCell = n1;
            nearestFriendlyCell = idx;
          }
          if (targetOwner > 0 && this.lastTakenFromGrid[n1] === attackerId && d2 < nearestStolenDistSq) {
            nearestStolenDistSq = d2;
            nearestStolenCell = n1;
            nearestStolenFriendlyCell = idx;
          }
        }
        const n2 = idx - this.gridW;
        if (terrain[n2] >= TerrainType.Plains && owners[n2] === targetOwner && this.scratchStamp[n2] !== stamp) {
          this.scratchStamp[n2] = stamp;
          allFrontier.push(n2);
          const d2 = (x - gx) * (x - gx) + (y - 1 - gy) * (y - 1 - gy);
          if (d2 < nearestBorderDistSq) {
            nearestBorderDistSq = d2;
            nearestBorderCell = n2;
            nearestFriendlyCell = idx;
          }
          if (targetOwner > 0 && this.lastTakenFromGrid[n2] === attackerId && d2 < nearestStolenDistSq) {
            nearestStolenDistSq = d2;
            nearestStolenCell = n2;
            nearestStolenFriendlyCell = idx;
          }
        }
        const n3 = idx + this.gridW;
        if (terrain[n3] >= TerrainType.Plains && owners[n3] === targetOwner && this.scratchStamp[n3] !== stamp) {
          this.scratchStamp[n3] = stamp;
          allFrontier.push(n3);
          const d2 = (x - gx) * (x - gx) + (y + 1 - gy) * (y + 1 - gy);
          if (d2 < nearestBorderDistSq) {
            nearestBorderDistSq = d2;
            nearestBorderCell = n3;
            nearestFriendlyCell = idx;
          }
          if (targetOwner > 0 && this.lastTakenFromGrid[n3] === attackerId && d2 < nearestStolenDistSq) {
            nearestStolenDistSq = d2;
            nearestStolenCell = n3;
            nearestStolenFriendlyCell = idx;
          }
        }
      }
    }

    if (allFrontier.length === 0 || nearestBorderCell < 0) {
      if (mode === 'helicopter' && attacker.isPlayer) return true;
      return this.launchTransportShip(attackerId, gx, gy);
    }

    const nbx = nearestBorderCell % this.gridW;
    const nby = (nearestBorderCell - nbx) / this.gridW;
    const fCell = nearestFriendlyCell >= 0 ? nearestFriendlyCell : nearestBorderCell;
    const fbx = fCell % this.gridW;
    const fby = (fCell - fbx) / this.gridW;
    if (nearestBorderDistSq > 784 && this.hasWaterAlongLine(nbx, nby, gx, gy)) {
      if (mode === 'helicopter' && attacker.isPlayer) return true;
      return this.launchTransportShip(attackerId, gx, gy);
    }

    const initialTroopsSent = Math.max(80, Math.floor(attacker.troops * attacker.attackRatio));
    let troopsSent = initialTroopsSent;
    if (troopsSent > attacker.troops) return false;
    attacker.troops -= troopsSent;

    if (targetOwner !== 0) {
      const key = attackerId < targetOwner ? `${attackerId}-${targetOwner}` : `${targetOwner}-${attackerId}`;
      const prevWarTime = this.aiHostility.get(key) ?? -999;
      const isNewWar = this.simTime - prevWarTime >= 10;
      if (this.simTime - prevWarTime >= 4) {
        this.adjustRelation(attackerId, targetOwner, -24);
        const defender = this.getNation(targetOwner);
        if (defender) {
          for (let ai = 0; ai < defender.allies.length; ai++) {
            const allyId = defender.allies[ai];
            if (allyId !== attackerId) {
              this.adjustRelation(attackerId, allyId, -12);
            }
          }
        }
      }
      this.aiHostility.set(key, this.simTime);

      // Guarantee of Independence auto-war trigger
      if (isNewWar && !attacker.isZombie) {
        for (let gi = 0; gi < this.nations.length; gi++) {
          const guarantor = this.nations[gi];
          if (
            !guarantor.alive ||
            guarantor.isZombie ||
            guarantor.id === attackerId ||
            guarantor.id === targetOwner ||
            !this.isGuaranteedBy(targetOwner, guarantor.id) ||
            this.areDiplomaticFriends(guarantor.id, attackerId)
          ) {
            continue;
          }
          const gKey =
            guarantor.id < attackerId ? `${guarantor.id}-${attackerId}` : `${attackerId}-${guarantor.id}`;
          this.aiHostility.set(gKey, this.simTime);
          this.truceMatrix[(guarantor.id << NATION_SHIFT) | attackerId] = 0;
          this.truceMatrix[(attackerId << NATION_SHIFT) | guarantor.id] = 0;
          this.adjustRelation(guarantor.id, attackerId, -45);
          if (
            guarantor.id === this.localPlayerId ||
            attackerId === this.localPlayerId ||
            targetOwner === this.localPlayerId
          ) {
            const defName = this.getNation(targetOwner)?.name ?? 'Sekutu';
            this.pushEvent(
              `${guarantor.name} memenuhi Jaminan Kemerdekaan untuk membela ${defName} melawan ${attacker.name}!`,
              'war'
            );
          }
          if (!guarantor.isPlayer && guarantor.troops > 900) {
            this.launchGroundOrNavalAttack(
              guarantor.id,
              Math.round(attacker.centroidX),
              Math.round(attacker.centroidY),
              'combined'
            );
          }
        }
      }
    }

    // Intercept & clash directly against invading enemy armies first
    let interceptedInvadingArmy = false;
    let totalIntercepted = 0;
    if (targetOwner > 0) {
      for (let i = 0; i < this.attacks.length && troopsSent > 0; i++) {
        const enemyWave = this.attacks[i];
        if (enemyWave.attackerId === targetOwner && enemyWave.targetId === attackerId && enemyWave.troopsRemaining > 0) {
          const clash = calculateAttackClash(troopsSent, enemyWave.troopsRemaining, 1.18);
          if (clash.absorbedInvadingTroops > 0) {
            interceptedInvadingArmy = true;
            totalIntercepted += clash.absorbedInvadingTroops;
            enemyWave.troopsRemaining = clash.remainingInvadingTroops;
            enemyWave.attackerLosses = (enemyWave.attackerLosses ?? 0) + clash.absorbedInvadingTroops;
            enemyWave.interceptedCounterTroops =
              (enemyWave.interceptedCounterTroops ?? 0) + clash.absorbedInvadingTroops;
            troopsSent = clash.remainingCounterTroops;
            if (this.effects.length < 100) {
              const cx = nearestStolenCell >= 0 ? nearestStolenCell % this.gridW : nbx;
              const cy = nearestStolenCell >= 0 ? (nearestStolenCell - cx) / this.gridW : nby;
              this.effects.push({
                id: this.getId(),
                kind: 'capture_spark',
                x: cx,
                y: cy,
                age: 0,
                duration: 0.45,
                radius: 6,
                color: '#facc15',
              });
            }
          }
        }
      }
      if (interceptedInvadingArmy) {
        this.attacks = this.attacks.filter((w) => {
          if (w.troopsRemaining <= 0) {
            this.archiveBattleSummary(w);
            return false;
          }
          return true;
        });
      }
    }

    // Dispatch visible realistic 2D regiments (Infantry, Tanks, Artillery, Air Support)
    const atkDoc = DOCTRINE_DEFS[attacker.doctrine ?? 'balanced'];
    const tankPowerScale = (atkDoc?.tankMult ?? 1.0) * arsenalPowerScale;
    const artPowerScale = (atkDoc?.artilleryMult ?? 1.0) * arsenalPowerScale;
    const hasArmorInfra =
      (attackerId < MAX_NATION_SLOTS &&
        (this.barracksCounts[attackerId] > 0 ||
          this.factoryCounts[attackerId] > 0 ||
          arsenalCount > 0)) ||
      mode === 'tank';
    const hasArtInfra =
      attackerId < MAX_NATION_SLOTS &&
      (this.artilleryCounts[attackerId] > 0 ||
        arsenalCount > 0 ||
        initialTroopsSent >= 1800);
    const hasAirInfra =
      attackerId < MAX_NATION_SLOTS &&
      (airbaseCount > 0 || this.academyCounts[attackerId] > 0 || this.refineryCounts[attackerId] > 0);

    let deployedInfantry = 0;
    let deployedTanks = 0;
    let deployedArtillery = 0;
    let deployedAir = 0;
    const isMajorVisualBattle =
      attacker.isPlayer || targetOwner === this.localPlayerId || initialTroopsSent >= 1800 || this.combatUnits.length < 85;

    if (isMajorVisualBattle) {
      const infRegiments = attacker.isPlayer
        ? initialTroopsSent > 3000
          ? 3
          : initialTroopsSent > 800
            ? 2
            : 1
        : initialTroopsSent > 2000
          ? 2
          : 1;
      for (let r = 0; r < infRegiments; r++) {
        const jx = nbx + (this.rng() - 0.5) * 4;
        const jy = nby + (this.rng() - 0.5) * 4;
        if (this.launchCombatUnit(attackerId, 'infantry', jx, jy, gx, gy, targetOwner, 1.0)) {
          deployedInfantry++;
        }
      }
    }

    if (mode === 'tank') {
      const cost = Math.max(8_000, UNIT_MODE_DEFS.tank.goldCost - Math.min(10_000, arsenalCount * 3_500));
      if (!attacker.isPlayer || attacker.gold >= cost) {
        if (attacker.isPlayer) attacker.gold -= cost;
        if (this.launchCombatUnit(attackerId, 'tank', nbx, nby, gx, gy, targetOwner, 1.45 * tankPowerScale)) {
          deployedTanks++;
        }
        if (this.launchCombatUnit(attackerId, 'tank', nbx + 2, nby - 2, gx, gy, targetOwner, 1.25 * tankPowerScale)) {
          deployedTanks++;
        }
        if (arsenalCount > 0 && this.launchCombatUnit(attackerId, 'artillery', nbx - 2, nby + 1, gx, gy, targetOwner, artPowerScale)) {
          deployedArtillery++;
        }
      }
    } else if (mode === 'combined' && isMajorVisualBattle) {
      if (hasArmorInfra && (attacker.isPlayer || initialTroopsSent > 900)) {
        const tankCount = arsenalCount > 0 && initialTroopsSent > 2500 ? 2 : 1;
        for (let t = 0; t < tankCount; t++) {
          if (
            this.launchCombatUnit(
              attackerId,
              'tank',
              nbx + (t === 1 ? 2 : 0),
              nby - (t === 1 ? 2 : 0),
              gx,
              gy,
              targetOwner,
              tankPowerScale
            )
          ) {
            deployedTanks++;
          }
        }
      }
      if (hasArtInfra && (attacker.isPlayer || initialTroopsSent > 1400)) {
        if (
          this.launchCombatUnit(
            attackerId,
            'artillery',
            nbx + (this.rng() - 0.5) * 3,
            nby + (this.rng() - 0.5) * 3,
            gx,
            gy,
            targetOwner,
            artPowerScale
          )
        ) {
          deployedArtillery++;
        }
      }
      if (hasAirInfra && targetOwner > 0 && initialTroopsSent > 1200) {
        if (
          this.launchCombatUnit(
            attackerId,
            'helicopter',
            attacker.centroidX,
            attacker.centroidY,
            gx,
            gy,
            targetOwner,
            airPowerScale
          )
        ) {
          deployedAir++;
        }
      }
    }

    // Compute frontline-anchored Red Attack Arrow endpoints right across the nearest enemy border
    const borderAnchorX =
      interceptedInvadingArmy && nearestStolenCell >= 0 ? nearestStolenCell % this.gridW : nbx;
    const borderAnchorY =
      interceptedInvadingArmy && nearestStolenCell >= 0
        ? (nearestStolenCell - borderAnchorX) / this.gridW
        : nby;
    const friendlyAnchorCell =
      interceptedInvadingArmy && nearestStolenFriendlyCell >= 0 ? nearestStolenFriendlyCell : fCell;
    const friendlyAnchorX = friendlyAnchorCell % this.gridW;
    const friendlyAnchorY = (friendlyAnchorCell - friendlyAnchorX) / this.gridW;

    let stepDx = borderAnchorX - friendlyAnchorX;
    let stepDy = borderAnchorY - friendlyAnchorY;
    if (stepDx === 0 && stepDy === 0) {
      stepDx = gx - borderAnchorX;
      stepDy = gy - borderAnchorY;
    }
    const stepLen = Math.max(1, Math.hypot(stepDx, stepDy));
    const ux = stepDx / stepLen;
    const uy = stepDy / stepLen;

    const clickDx = gx - borderAnchorX;
    const clickDy = gy - borderAnchorY;
    const clickDist = Math.hypot(clickDx, clickDy);
    const dirX = clickDist > 1.5 ? clickDx / clickDist : ux;
    const dirY = clickDist > 1.5 ? clickDy / clickDist : uy;
    const tipDist = Math.max(7.5, Math.min(12.5, clickDist > 1.5 ? clickDist * 0.55 : 9.5));
    const backDist = 2.8;
    const arrowOriginX = Math.max(1, Math.min(this.gridW - 2, friendlyAnchorX - dirX * backDist));
    const arrowOriginY = Math.max(1, Math.min(this.gridH - 2, friendlyAnchorY - dirY * backDist));
    const arrowTipX = Math.max(1, Math.min(this.gridW - 2, borderAnchorX + dirX * tipDist));
    const arrowTipY = Math.max(1, Math.min(this.gridH - 2, borderAnchorY + dirY * tipDist));
    const arrowSpanX = arrowTipX - arrowOriginX;
    const arrowSpanY = arrowTipY - arrowOriginY;
    const arrowSpanLen = Math.max(6, Math.hypot(arrowSpanX, arrowSpanY));
    const archSign = ((attackerId + targetOwner) & 1) === 0 ? 1 : -1;
    const archOffset = Math.min(2.2, arrowSpanLen * 0.07) * archSign;
    const arrowMidX = (arrowOriginX + arrowTipX) * 0.5 + (-arrowSpanY / arrowSpanLen) * archOffset;
    const arrowMidY = (arrowOriginY + arrowTipY) * 0.5 + (arrowSpanX / arrowSpanLen) * archOffset;

    if (troopsSent <= 15) {
      if (attacker.isPlayer) {
        sfx.playAttack();
        if (interceptedInvadingArmy) {
          this.pushEvent('Serangan balik menahan gempuran musuh di garis depan!', 'war');
          const defNation = targetOwner > 0 ? this.getNation(targetOwner) : undefined;
          this.recentBattles.unshift({
            id: this.getId(),
            attackerId,
            attackerName: attacker.name,
            attackerColor: attacker.color.hex,
            targetId: targetOwner,
            defenderName: defNation?.name ?? 'Wilayah Bebas',
            defenderColor: defNation?.color.hex ?? '#94a3b8',
            isPlayerAttacker: true,
            isActive: false,
            originX: nbx,
            originY: nby,
            targetX: gx,
            targetY: gy,
            arrowOriginX,
            arrowOriginY,
            arrowMidX,
            arrowMidY,
            arrowTipX,
            arrowTipY,
            initialTroops: initialTroopsSent,
            troopsRemaining: 0,
            enemyCommittedTroops: Math.round(totalIntercepted),
            deployedInfantry,
            deployedTanks,
            deployedArtillery,
            deployedAir,
            interceptedCounterTroops: Math.round(totalIntercepted),
            attackerLosses: initialTroopsSent,
            defenderLosses: Math.round(totalIntercepted),
            tilesCaptured: 0,
            blockers: ['Serangan Balik Terhalau di Garis Depan'],
            expiresAt: this.simTime + 4.5,
          });
          if (this.recentBattles.length > 5) this.recentBattles.length = 5;
        }
      }
      return true;
    }

    const anchorCell =
      interceptedInvadingArmy && nearestStolenCell >= 0 ? nearestStolenCell : nearestBorderCell;
    const anchorX = anchorCell % this.gridW;
    const anchorY = (anchorCell - anchorX) / this.gridW;
    const maxLocalDistSq = 185 * 185;

    const frontier: number[] = [];
    for (let i = 0; i < allFrontier.length; i++) {
      const cIdx = allFrontier[i];
      const cx = cIdx % this.gridW;
      const cy = (cIdx - cx) / this.gridW;
      const dx = cx - anchorX;
      const dy = cy - anchorY;
      const isReclaimTile = targetOwner > 0 && this.lastTakenFromGrid[cIdx] === attackerId;
      if (dx * dx + dy * dy <= maxLocalDistSq || isReclaimTile) {
        frontier.push(cIdx);
      }
    }

    frontier.sort((a, b) => {
      const ax = a % this.gridW;
      const ay = (a - ax) / this.gridW;
      const bx = b % this.gridW;
      const by = (b - bx) / this.gridW;
      const aReclaimBonus = targetOwner > 0 && this.lastTakenFromGrid[a] === attackerId ? -900 : 0;
      const bReclaimBonus = targetOwner > 0 && this.lastTakenFromGrid[b] === attackerId ? -900 : 0;
      const da = (ax - gx) * (ax - gx) + (ay - gy) * (ay - gy) + aReclaimBonus;
      const db = (bx - gx) * (bx - gx) + (by - gy) * (by - gy) + bReclaimBonus;
      return da - db;
    });

    const defenderNation = targetOwner > 0 ? this.getNation(targetOwner) : undefined;
    const estimatedGarrison =
      defenderNation && defenderNation.alive
        ? Math.round(
            Math.min(
              defenderNation.troops * 0.45,
              Math.max(defenderNation.troops * 0.16, initialTroopsSent * 0.52)
            )
          )
        : 0;

    this.attacks.push({
      id: this.getId(),
      attackerId,
      targetId: targetOwner,
      troopsRemaining: troopsSent,
      initialTroops: initialTroopsSent,
      frontier,
      visited: new Set(frontier),
      originX: anchorX,
      originY: anchorY,
      targetX: anchorCell === nearestStolenCell && interceptedInvadingArmy ? anchorX : gx,
      targetY: anchorCell === nearestStolenCell && interceptedInvadingArmy ? anchorY : gy,
      arrowOriginX,
      arrowOriginY,
      arrowMidX,
      arrowMidY,
      arrowTipX,
      arrowTipY,
      arrowDirX: dirX,
      arrowDirY: dirY,
      arrowSpanLen,
      deployedInfantry,
      deployedTanks,
      deployedArtillery,
      deployedAir,
      defenderCommittedTroops: Math.round(totalIntercepted + estimatedGarrison),
      interceptedCounterTroops: totalIntercepted,
      defenderLosses: totalIntercepted,
      attackerLosses: initialTroopsSent - troopsSent,
      tilesCaptured: 0,
      blockerMask: 0,
    });

    if (attacker.isPlayer) sfx.playAttack();
    return true;
  }

  public step(rawDt: number) {
    if (
      this.phase === 'title' ||
      this.phase === 'paused' ||
      this.phase === 'victory' ||
      this.phase === 'defeat'
    ) {
      return;
    }

    const clampedDt = Math.min(rawDt, 0.05);
    const dt = clampedDt * this.config.speedMultiplier;

    if (this.phase === 'spawning') {
      this.spawnTimer -= clampedDt;
      if (this.spawnTimer <= 0) {
        this.autoSpawnPlayer();
        this.phase = 'playing';
        this.pushEvent('Pertempuran dimulai! Perluas wilayah & kuasai bioma strategis.', 'info');
      }
      return;
    }

    this.simTime += dt;
    this.screenShake = Math.max(0, this.screenShake - clampedDt * 2.5);

    this.updateWorldSimulation(dt);
    this.updateZombieHorde(dt);
    this.updateFallout(dt);
    this.updateEconomy(dt);
    this.updateBuildings(dt);
    this.updateAttacks(dt);
    this.updateCombatUnits(dt);
    this.updateNaval(dt);
    this.updateMissiles(dt);
    this.updateEffects(clampedDt);
    this.updateAI(dt);

    if (this.autoCommand && this.phase === 'playing') {
      this.autoCommandTimer += dt;
      if (this.autoCommandTimer >= 1.35) {
        this.autoCommandTimer = 0;
        this.runAutoCommandTick();
      }
    }

    this.centroidTimer += dt;
    if (this.centroidTimer >= 0.6) {
      this.centroidTimer = 0;
      this.recomputeCentroidsFast();
    }
    this.provinceUpdateTimer += dt;
    if (this.provinceUpdateTimer >= 0.14) {
      this.provinceUpdateTimer = 0;
      this.updateDynamicProvinces(false);
    }
    this.bboxRefreshTimer += dt;
    if (this.bboxRefreshTimer >= 3.2 || this.bRefreshActive) {
      this.refreshTightBoundingBoxesSlice(144);
    }

    // Ultra-lightweight 2-second geopolitical, fiscal, inflation & puppet loyalty tick
    this.geoPolicyTimer += dt;
    if (this.geoPolicyTimer >= 2.0 && this.phase === 'playing') {
      const gdt = this.geoPolicyTimer;
      this.geoPolicyTimer = 0;
      const p = this.getPlayer();
      if (p && p.alive) {
        const embCount = this.embargoCounts[p.id] ?? 0;
        const sc = computeSupplyChainMetrics({
          tilesCount: p.tilesCount,
          farms: this.farmCounts[p.id],
          granaries: this.granaryCounts[p.id],
          refineries: this.refineryCounts[p.id],
          powerplants: this.powerplantCounts[p.id],
          ports: this.portCounts[p.id],
          logistics: this.logisticsCounts[p.id],
          factories: this.factoryCounts[p.id],
          foodSubsidy: !!p.foodSubsidy,
          energySubsidy: !!p.energySubsidy,
          embargoCount: embCount,
          winterActive: this.season === 'winter',
        });
        if (sc.stabilityDeltaPerMin < 0) {
          p.stability = Math.max(5, p.stability + (sc.stabilityDeltaPerMin / 60) * gdt);
        }
        const maxDebt = Math.max(250_000, Math.round(p.tilesCount * 850 + (p.provincesCount ?? 1) * 40_000));
        const debt = p.nationalDebt ?? 0;
        const infDelta = computeInflationDeltaPerSec({
          taxPolicy: p.taxPolicy ?? 'balanced',
          troopRatio: p.troopRatio,
          debtRatio: debt / Math.max(1, maxDebt),
          foodSubsidy: !!p.foodSubsidy,
          energySubsidy: !!p.energySubsidy,
          centralBankActive: (p.activeDecrees?.central_bank ?? 0) > 0,
          warBondsActive: (p.activeDecrees?.war_bonds ?? 0) > 0,
          mobilizationActive: (p.activeDecrees?.mobilization ?? 0) > 0,
          tradeLibActive: (p.activeDecrees?.trade_liberalization ?? 0) > 0,
        });
        p.inflationPct = Math.max(0, Math.min(60, (p.inflationPct ?? 2) + infDelta * gdt));
        if (debt > 0) {
          const interest = debt * 0.004 * gdt;
          p.gold -= interest;
          if (p.gold < -50_000) {
            p.stability = Math.max(5, p.stability - 1.5);
            p.inflationPct = Math.min(60, (p.inflationPct ?? 2) + 1.2);
          }
        }
        const appTarget = computePublicApprovalTarget({
          stability: p.stability,
          taxPolicy: p.taxPolicy ?? 'balanced',
          warExhaustion: p.warExhaustion ?? 0,
          inflationPct: p.inflationPct ?? 2,
          foodSubsidy: !!p.foodSubsidy,
          energySubsidy: !!p.energySubsidy,
          activeWars: this.activeWarsCounts[p.id] ?? 0,
        });
        const curApp = p.publicApproval ?? 75;
        p.publicApproval = Math.max(0, Math.min(100, curApp + (appTarget - curApp) * 0.14));
        if ((p.publicApproval ?? 75) < 28 && (p.strikeUntil ?? 0) < this.simTime && this.rng() < 0.08) {
          p.strikeUntil = this.simTime + 25;
          this.pushEvent('Mogok kerja massal! Naikkan opini publik lewat subsidi/pajak rendah.', 'crisis');
        }
        // Historical Era Progression Announcement (educational event once per era)
        const histEraInfo = computeHistoricalEra({
          year: this.year,
          simTime: this.simTime,
          techsCount: p.unlockedTechs?.length ?? 0,
          buildingsTotal: p.buildingsTotal ?? 0,
          provincesCount: p.provincesCount ?? 0,
        });
        if (histEraInfo.era.id !== this.lastAnnouncedHistoricalEraId) {
          this.lastAnnouncedHistoricalEraId = histEraInfo.era.id;
          this.pushEvent(
            `Era Baru — ${histEraInfo.era.name} (${histEraInfo.era.yearRange}): ${histEraInfo.era.eventTitle}`,
            'alliance'
          );
        }
        // Historical Revolution Risk Check (cooldown 90s so player can respond strategically)
        const revEval = evaluateRevolutionRisk({
          era: histEraInfo.era.id,
          stability: p.stability,
          publicApproval: p.publicApproval ?? 75,
          inflationPct: p.inflationPct ?? 2,
          warExhaustion: p.warExhaustion ?? 0,
          foodBalancePct: sc.foodBalancePct,
          debtRatio: debt / Math.max(1, maxDebt),
          taxPolicy: p.taxPolicy ?? 'balanced',
          govTransitionActive: (p.govTransitionUntil ?? 0) > this.simTime,
          hasStrike: (p.strikeUntil ?? 0) > this.simTime,
        });
        if (revEval.riskPct >= 78 && this.simTime - this.lastRevolutionSimTime >= 90 && p.tilesCount >= 40) {
          this.lastRevolutionSimTime = this.simTime;
          const sparked = this.triggerRevolution(p.id);
          if (sparked) {
            this.pushEvent(
              `KRISIS! ${revEval.likelyTemplate.name} (${revEval.likelyTemplate.historicalRef}) meletus! ${revEval.likelyTemplate.factionName} bangkit.`,
              'crisis'
            );
          }
        }
        // Puppet loyalty & tribute drift
        for (let i = 0; i < this.nations.length; i++) {
          const pn = this.nations[i];
          if (!pn.alive || pn.vassalOf !== p.id) continue;
          const lTarget = computePuppetLoyaltyTarget({
            tributePct: pn.puppetTributePct ?? 20,
            sdaSharePct: pn.puppetSdaSharePct ?? 10,
            militaryAccess: pn.puppetMilitaryAccess ?? true,
            forceJoinWar: pn.puppetForceJoinWar ?? false,
            forceEmbargo: pn.puppetForceEmbargo ?? false,
            mandate: pn.puppetMandate ?? 'economy',
            relationToOverlord: this.getRelation(p.id, pn.id),
          });
          const curL = pn.puppetLoyalty ?? 72;
          pn.puppetLoyalty = Math.max(0, Math.min(100, curL + (lTarget - curL) * 0.06));
          const tribRate = (pn.puppetTributePct ?? 20) / 100;
          const pGross = Math.max(0, pn.grossGoldPerSec ?? 0);
          if (pGross > 0 && tribRate > 0) {
            const share = pGross * tribRate * gdt * 0.45;
            if (pn.gold >= share) {
              pn.gold -= share;
              p.gold += share;
            }
          }
          if ((pn.puppetLoyalty ?? 72) < 12 && this.rng() < 0.04) {
            pn.vassalOf = null;
            this.pushEvent(`Boneka ${pn.name} memberontak dan memerdekakan diri!`, 'war');
          }
        }
      }
    }

    const victoryTarget = getVictoryTargetPct(this.config.victoryMode);
    const player = this.getPlayer();
    if (player && this.map.totalLandTiles > 0) {
      const pct = (player.tilesCount / this.map.totalLandTiles) * 100;
      if (pct > this.peakLandPct) this.peakLandPct = pct;

      const outcome = checkMatchOutcome(
        player.tilesCount,
        this.map.totalLandTiles,
        player.alive,
        this.simTime,
        victoryTarget
      );
      if (outcome === 'victory') {
        this.phase = 'victory';
        this.winnerName = player.name;
        this.winnerColor = player.color.hex;
        sfx.playVictory();
        this.pushEvent(`${player.name} menguasai ${victoryTarget}% wilayah dunia!`, 'victory');
      } else if (outcome === 'defeat') {
        this.phase = 'defeat';
        const top = [...this.nations].sort((a, b) => b.tilesCount - a.tilesCount)[0];
        this.winnerName = top?.name ?? 'AI Empire';
        this.winnerColor = top?.color.hex ?? '#dc2626';
      }
    }

    if (this.phase === 'playing') {
      const nationsArr = this.nations;
      const totalLand = this.map.totalLandTiles;
      if (totalLand > 0) {
        const winTiles = (victoryTarget * totalLand) / 100;
        for (let i = 0; i < nationsArr.length; i++) {
          const n = nationsArr[i];
          if (!n.isPlayer && n.alive && n.tilesCount >= winTiles) {
            this.phase = 'defeat';
            this.winnerName = n.name;
            this.winnerColor = n.color.hex;
            break;
          }
        }
      }
    }

    if (this.pixelsDirty) {
      this.rebuildTerrainPixels();
      this.pixelsDirty = false;
    }
  }

  private updateWorldSimulation(dt: number) {
    // 1. Dynamic Year & 4 Seasons (42s per season, 168s per year)
    const prevSeason = this.season;
    this.year = 1444 + Math.floor(this.simTime / 168);
    this.seasonTimer += dt;
    if (this.seasonTimer >= 42) {
      this.seasonTimer -= 42;
    }
    const seasonIdx = Math.floor((this.simTime % 168) / 42) % 4;
    const nextSeason = SEASON_ORDER[seasonIdx] ?? 'spring';
    if (nextSeason !== prevSeason) {
      this.season = nextSeason;
      this.econRatesDirty = true;
      const sDef = SEASON_DEFS[nextSeason];
      this.pushEvent(`Musim berganti menjadi ${sDef.name}: ${sDef.desc}`, 'info');
      if (this.mapOverlayMode === 'season') {
        this.pixelsDirty = true;
      }
    }

    // 2. Tick Active World History Events & recompute multipliers
    let econMult = 1.0;
    let popMult = 1.0;
    const evs = this.activeWorldEvents;
    if (evs.length > 0) {
      let writeIdx = 0;
      for (let i = 0; i < evs.length; i++) {
        const ev = evs[i];
        ev.remainingSec -= dt;
        if (ev.remainingSec > 0) {
          econMult *= ev.economyMult;
          popMult *= ev.popGrowthMult;
          if (writeIdx !== i) evs[writeIdx] = ev;
          writeIdx++;
        }
      }
      if (writeIdx !== evs.length) evs.length = writeIdx;
    }
    this.worldEconEventMult = Math.max(0.45, Math.min(1.6, econMult));
    this.worldPopEventMult = Math.max(0.4, Math.min(1.6, popMult));

    // 3. Trigger Historical World Events on schedule
    const crisisMode: WorldCrisisMode = this.config.crisisMode ?? 'historical_plus_zombie';
    if (this.simTime >= this.nextWorldEventAt && crisisMode !== 'zombie_apocalypse') {
      this.nextWorldEventAt = this.simTime + 42 + this.rng() * 28;
      const eligibleEvents = WORLD_HISTORY_EVENTS.filter((e) => this.year >= (e.minYear ?? 1444));
      const pool = eligibleEvents.length > 0 ? eligibleEvents : WORLD_HISTORY_EVENTS;
      const evDef = pool[Math.floor(this.rng() * pool.length)];
      if (evDef) {
        this.activeWorldEvents.push({
          id: evDef.id,
          title: evDef.title,
          kind: evDef.kind,
          desc: evDef.desc,
          remainingSec: evDef.durationSec,
          affectedBiome: evDef.affectedBiome,
          economyMult: evDef.economyMult,
          popGrowthMult: evDef.popGrowthMult,
          regionHint: evDef.regionHint,
        });
        if (this.activeWorldEvents.length > 4) this.activeWorldEvents.shift();

        const stabilityDelta =
          evDef.kind === 'plague'
            ? -8
            : evDef.kind === 'slump'
              ? -5
              : evDef.kind === 'history'
                ? -6
                : evDef.kind === 'boom'
                  ? 5
                  : 0;
        const tone: 'war' | 'alliance' | 'info' =
          evDef.kind === 'boom' ? 'alliance' : evDef.kind === 'plague' ? 'war' : 'info';

        // Apply instant flavor effects across nations
        for (let i = 0; i < this.nations.length; i++) {
          const n = this.nations[i];
          if (!n.alive || n.isZombie) continue;
          const shield =
            evDef.kind === 'plague'
              ? Math.min(0.65, this.hospitalCounts[n.id] * 0.22)
              : evDef.kind === 'slump'
                ? Math.min(0.55, (this.granaryCounts[n.id] + this.marketCounts[n.id]) * 0.16)
                : 0;
          if (stabilityDelta !== 0) {
            const delta = stabilityDelta < 0 ? stabilityDelta * (1 - shield) : stabilityDelta;
            n.stability = Math.max(8, Math.min(100, n.stability + delta));
          }
          if (evDef.kind === 'plague' && this.simTime > 20) {
            const popLoss = 0.06 * (1 - shield);
            n.troops = Math.max(100, n.troops * (1 - popLoss));
            n.workers = Math.max(100, n.workers * (1 - popLoss));
          }
          if (evDef.kind === 'history' && !n.isPlayer && n.tilesCount > 90 && n.stability < 45 && this.rng() < 0.25) {
            this.triggerRevolution(n.id);
            break;
          }
        }
        this.econRatesDirty = true;
        this.pushEvent(`Peristiwa Dunia: ${evDef.title} — ${evDef.desc}`, tone);
      }
    }

    // 4. Extreme Zombie Apocalypse Outbreak
    if (
      crisisMode !== 'pure_historical' &&
      this.simTime >= this.nextZombieOutbreakAt &&
      this.nations.length < MAX_NATION_SLOTS - 4
    ) {
      const maxZombies = crisisMode === 'zombie_apocalypse' ? 3 : 1;
      if (this.zombieTriggeredCount < maxZombies) {
        this.nextZombieOutbreakAt = this.simTime + (crisisMode === 'zombie_apocalypse' ? 58 : 140);
        this.spawnZombieOutbreak();
      }
    }
  }

  public spawnZombieOutbreak(): boolean {
    if (this.nations.length >= MAX_NATION_SLOTS - 2) return false;
    let seedX = -1;
    let seedY = -1;
    for (let attempt = 0; attempt < 180; attempt++) {
      const gx = 10 + Math.floor(this.rng() * (this.gridW - 20));
      const gy = 10 + Math.floor(this.rng() * (this.gridH - 20));
      const idx = gy * this.gridW + gx;
      if (this.map.terrain[idx] < TerrainType.Plains) continue;
      const o = this.ownerGrid[idx];
      const ownerNation = o > 0 ? this.getNation(o) : undefined;
      if (ownerNation && (ownerNation.isPlayer || ownerNation.isZombie)) continue;
      seedX = gx;
      seedY = gy;
      break;
    }
    if (seedX < 0 || seedY < 0) return false;

    const zId = this.getId();
    const zombieColor = {
      name: 'Horde Zombie',
      hex: '#84cc16',
      rgb: [132, 204, 22] as [number, number, number],
      borderRgb: [22, 101, 52] as [number, number, number],
    };
    const zTroops = Math.round(
      (this.year < 1530 ? 16_000 : 28_000) + Math.min(55_000, this.simTime * 110)
    );
    const zombie: Nation = {
      id: zId,
      name: this.zombieTriggeredCount === 0 ? 'Horde Zombie Agung' : `Wabah Mayat Hidup #${this.zombieTriggeredCount + 1}`,
      capitalName: 'Sarang Wabah',
      isPlayer: false,
      isZombie: true,
      alive: true,
      color: zombieColor,
      flagId: 'zombie_horde',
      troops: zTroops,
      workers: 12_000,
      gold: 600_000,
      maxPop: Math.max(95_000, zTroops * 1.8),
      troopRatio: 0.92,
      attackRatio: 0.42,
      tilesCount: 0,
      capitalX: seedX,
      capitalY: seedY,
      capitalRelocateCooldown: 0,
      centroidX: seedX,
      centroidY: seedY,
      allies: [],
      vassalOf: null,
      commonwealthId: null,
      commonwealthName: null,
      stability: 100,
      traitorUntil: 0,
      aiPersonality: 'warmonger',
      doctrine: 'blitzkrieg',
      trait: 'militarist',
      government: 'junta',
      advisors: {},
      laws: { ...DEFAULT_NATION_LAWS },
      generals: [],
      legacies: [],
      aggressiveExpansion: 100,
      researchPoints: 0,
      researchPerSec: 0,
      unlockedTechs: [],
      activeDecrees: {},
      eraStage: 'atomic',
      eraProgressPct: 100,
      aiNextThink: 0.4,
      aiNukeCooldown: 9999,
      goldPerSec: 0,
      grossGoldPerSec: 0,
      upkeepPerSec: 0,
      tradePartnersCount: 0,
      troopsPerSec: 0,
      provincesCount: 0,
      provinceGoldPerSec: 0,
      resourceSynergyPct: 0,
      buildingsTotal: 0,
      taxPolicy: 'balanced',
      economyDevLevel: 4,
      popGrowthPerSec: 0,
    };
    this.nations.push(zombie);
    this.nationById[zId] = zombie;

    let claimed = 0;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (dx * dx + dy * dy > 10) continue;
        const x = seedX + dx;
        const y = seedY + dy;
        if (x < 1 || x >= this.gridW - 1 || y < 1 || y >= this.gridH - 1) continue;
        const idx = y * this.gridW + x;
        if (this.map.terrain[idx] < TerrainType.Plains) continue;
        const prev = this.ownerGrid[idx];
        if (prev > 0) {
          const prevN = this.getNation(prev);
          if (prevN) {
            if (prevN.isPlayer) continue;
            prevN.tilesCount = Math.max(0, prevN.tilesCount - 1);
            this.nationSumX[prev] = Math.max(0, this.nationSumX[prev] - x);
            this.nationSumY[prev] = Math.max(0, this.nationSumY[prev] - y);
          }
        }
        this.setTileOwner(idx, x, y, zId);
        claimed++;
      }
    }
    if (claimed === 0) {
      zombie.alive = false;
      return false;
    }
    zombie.tilesCount = claimed;
    zombie.centroidX = seedX;
    zombie.centroidY = seedY;
    for (let i = 0; i < this.nations.length; i++) {
      const other = this.nations[i];
      if (other.id !== zId && other.alive) {
        this.setRelation(zId, other.id, -100);
      }
    }
    this.zombieTriggeredCount++;
    this.effects.push({
      id: this.getId(),
      kind: 'shockwave',
      x: seedX,
      y: seedY,
      age: 0,
      duration: 1.4,
      radius: 26,
      color: '#84cc16',
    });
    this.rebuildTerrainPixels();
    this.pushEvent(
      `DARURAT ZOMBIE! ${zombie.name} bangkit dengan ${Math.round(zombie.troops / 1000)}K pasukan mutan — kebal diplomasi!`,
      'nuke'
    );
    return true;
  }

  private updateZombieHorde(dt: number) {
    this.zombiePulseTimer += dt;
    const pulseInterval = this.year < 1530 ? 1.85 : 1.35;
    if (this.zombiePulseTimer < pulseInterval) return;
    this.zombiePulseTimer = 0;

    for (let i = 0; i < this.nations.length; i++) {
      const z = this.nations[i];
      if (!z.alive || !z.isZombie || z.tilesCount <= 0) continue;
      z.stability = 100;
      const capScale = this.year < 1530 ? 220 : 420;
      z.maxPop = Math.max(z.maxPop, z.tilesCount * capScale + 28_000);
      const earlyMaxGrowth = this.year < 1530 ? 1_100 : 2_400;
      const rawGrowth = Math.max(220, z.tilesCount * (this.year < 1530 ? 4.5 : 8.5));
      z.troops = Math.min(z.maxPop * 1.15, z.troops + Math.min(earlyMaxGrowth, rawGrowth));

      if (z.troops < 600 || this.attacks.some((w) => w.attackerId === z.id && w.troopsRemaining > 150)) {
        continue;
      }

      const sMinX = Math.max(1, this.bMinX[z.id]);
      const sMaxX = Math.min(this.gridW - 2, this.bMaxX[z.id]);
      const sMinY = Math.max(1, this.bMinY[z.id]);
      const sMaxY = Math.min(this.gridH - 2, this.bMaxY[z.id]);
      const spanX = Math.max(1, sMaxX - sMinX + 1);
      const spanY = Math.max(1, sMaxY - sMinY + 1);
      let targetX = -1;
      let targetY = -1;
      for (let sample = 0; sample < 44; sample++) {
        const rx = sMinX + Math.floor(this.rng() * spanX);
        const ry = sMinY + Math.floor(this.rng() * spanY);
        const idx = ry * this.gridW + rx;
        if (this.ownerGrid[idx] !== z.id) continue;
        for (const nIdx of [idx - 1, idx + 1, idx - this.gridW, idx + this.gridW]) {
          if (this.map.terrain[nIdx] < TerrainType.Plains) continue;
          const nOwner = this.ownerGrid[nIdx];
          if (nOwner !== z.id) {
            targetX = nIdx % this.gridW;
            targetY = Math.floor(nIdx / this.gridW);
            break;
          }
        }
        if (targetX >= 0) break;
      }
      if (targetX >= 0) {
        this.launchGroundOrNavalAttack(z.id, targetX, targetY, 'combined');
      } else if (this.coastTilesCounts[z.id] > 0) {
        const rx = 8 + Math.floor(this.rng() * (this.gridW - 16));
        const ry = 8 + Math.floor(this.rng() * (this.gridH - 16));
        const idx = ry * this.gridW + rx;
        if (this.map.isCoast[idx] === 1 && this.ownerGrid[idx] !== z.id) {
          this.launchTransportShip(z.id, rx, ry);
        }
      }
    }
  }

  private runAutoCommandTick() {
    const player = this.getPlayer();
    if (!player || !player.alive || player.tilesCount <= 0) return;
    const pid = player.id;
    if (player.troops < Math.max(850, player.maxPop * 0.42)) return;

    const alreadyAttacking = this.attacks.some((a) => a.attackerId === pid && a.troopsRemaining > 120);
    if (alreadyAttacking) return;

    const sMinX = Math.max(1, this.bMinX[pid]);
    const sMaxX = Math.min(this.gridW - 2, this.bMaxX[pid]);
    const sMinY = Math.max(1, this.bMinY[pid]);
    const sMaxY = Math.min(this.gridH - 2, this.bMaxY[pid]);
    const spanX = Math.max(1, sMaxX - sMinX + 1);
    const spanY = Math.max(1, sMaxY - sMinY + 1);

    let neutralX = -1;
    let neutralY = -1;
    let weakEnemyScore = Infinity;
    let weakEnemyX = -1;
    let weakEnemyY = -1;

    for (let sample = 0; sample < 60; sample++) {
      const rx = sMinX + Math.floor(this.rng() * spanX);
      const ry = sMinY + Math.floor(this.rng() * spanY);
      const idx = ry * this.gridW + rx;
      if (this.ownerGrid[idx] !== pid) continue;

      for (const nIdx of [idx - 1, idx + 1, idx - this.gridW, idx + this.gridW]) {
        if (this.map.terrain[nIdx] < TerrainType.Plains) continue;
        const nOwner = this.ownerGrid[nIdx];
        if (nOwner === 0) {
          neutralX = nIdx % this.gridW;
          neutralY = Math.floor(nIdx / this.gridW);
          break;
        } else if (
          nOwner > 0 &&
          nOwner !== pid &&
          !this.areDiplomaticFriends(pid, nOwner) &&
          this.getTruceRemaining(pid, nOwner) <= 0
        ) {
          const enemy = this.getNation(nOwner);
          if (enemy && enemy.alive && enemy.troops < player.troops * 1.15 && enemy.troops < weakEnemyScore) {
            weakEnemyScore = enemy.troops;
            weakEnemyX = nIdx % this.gridW;
            weakEnemyY = Math.floor(nIdx / this.gridW);
          }
        }
      }
      if (neutralX >= 0) break;
    }

    if (neutralX >= 0) {
      this.launchGroundOrNavalAttack(pid, neutralX, neutralY, this.unitMode);
    } else if (weakEnemyX >= 0) {
      this.launchGroundOrNavalAttack(pid, weakEnemyX, weakEnemyY, this.unitMode);
    }
  }

  private updateFallout(dt: number) {
    if (this.activeFalloutCells.size === 0) return;
    let changed = false;
    for (const idx of this.activeFalloutCells) {
      const next = this.falloutGrid[idx] - dt;
      if (next <= 0) {
        this.falloutGrid[idx] = 0;
        this.activeFalloutCells.delete(idx);
      } else {
        this.falloutGrid[idx] = next;
      }
      this.updateSinglePixel(idx);
      changed = true;
    }
    if (changed) this.pixelVersion++;
  }

  private updateEconomy(dt: number) {
    this.econRatesTimer -= dt;
    const isDenseNations = this.nations.length > 150;
    const econDirty = this.econRatesDirty;
    const recomputeRates = econDirty || this.econRatesTimer <= 0;
    let activeSlice = -1;

    if (recomputeRates) {
      this.econRatesTimer = isDenseNations ? 0.1 : 0.14;
      this.econRatesDirty = false;
      if (isDenseNations) {
        activeSlice = this.econSliceIdx;
        this.econSliceIdx = (this.econSliceIdx + 1) & 3;
      }

      if (!isDenseNations || activeSlice === 0 || econDirty) {
        this.cityCounts.fill(0);
        this.factoryCounts.fill(0);
        this.farmCounts.fill(0);
        this.bankCounts.fill(0);
        this.barracksCounts.fill(0);
        this.refineryCounts.fill(0);
        this.academyCounts.fill(0);
        this.universityCounts.fill(0);
        this.embassyCounts.fill(0);
        this.portCounts.fill(0);
        this.shipyardCounts.fill(0);
        this.defenseCounts.fill(0);
        this.bunkerCounts.fill(0);
        this.radarCounts.fill(0);
        this.samCounts.fill(0);
        this.siloCounts.fill(0);
        this.logisticsCounts.fill(0);
        this.artilleryCounts.fill(0);
        this.intelCounts.fill(0);
        this.airbaseCounts.fill(0);
        this.arsenalCounts.fill(0);
        this.hospitalCounts.fill(0);
        this.powerplantCounts.fill(0);
        this.granaryCounts.fill(0);
        this.courtCounts.fill(0);
        this.marketCounts.fill(0);
        this.monumentCounts.fill(0);
        this.spyHqCounts.fill(0);
        this.totalBuildingCounts.fill(0);
        this.cityEffSums.fill(0);
        this.factoryEffSums.fill(0);
        this.farmEffSums.fill(0);
        this.bankEffSums.fill(0);
        this.barracksEffSums.fill(0);
        this.refineryEffSums.fill(0);
        this.academyEffSums.fill(0);
        this.universityEffSums.fill(0);
        this.embassyEffSums.fill(0);
        this.logisticsEffSums.fill(0);
        this.intelEffSums.fill(0);
        this.arsenalEffSums.fill(0);
        this.hospitalEffSums.fill(0);
        this.powerplantEffSums.fill(0);
        this.granaryEffSums.fill(0);
        this.courtEffSums.fill(0);
        this.marketEffSums.fill(0);
        this.monumentEffSums.fill(0);
        this.spyHqEffSums.fill(0);
        this.synergyPctSums.fill(0);
        this.synergyBuildingCounts.fill(0);
        this.activeShipsByOwner.fill(0);
        this.warshipsByOwner.fill(0);
        this.activeWarsCounts.fill(0);

        for (let i = 0; i < this.buildings.length; i++) {
          const b = this.buildings[i];
          if (b.ownerId <= 0 || b.ownerId >= MAX_NATION_SLOTS) continue;
          const effPct = b.efficiencyPct ?? 100;
          const eff = effPct / 100;
          this.totalBuildingCounts[b.ownerId]++;
          this.synergyPctSums[b.ownerId] += effPct;
          this.synergyBuildingCounts[b.ownerId]++;
          if (b.type === 'city') {
            this.cityCounts[b.ownerId]++;
            this.cityEffSums[b.ownerId] += eff;
          } else if (b.type === 'factory') {
            this.factoryCounts[b.ownerId]++;
            this.factoryEffSums[b.ownerId] += eff;
          } else if (b.type === 'farm') {
            this.farmCounts[b.ownerId]++;
            this.farmEffSums[b.ownerId] += eff;
          } else if (b.type === 'academy') {
            this.academyCounts[b.ownerId]++;
            this.academyEffSums[b.ownerId] += eff;
          } else if (b.type === 'bank') {
            this.bankCounts[b.ownerId]++;
            this.bankEffSums[b.ownerId] += eff;
          } else if (b.type === 'barracks') {
            this.barracksCounts[b.ownerId]++;
            this.barracksEffSums[b.ownerId] += eff;
          } else if (b.type === 'university') {
            this.universityCounts[b.ownerId]++;
            this.universityEffSums[b.ownerId] += eff;
          } else if (b.type === 'refinery') {
            this.refineryCounts[b.ownerId]++;
            this.refineryEffSums[b.ownerId] += eff;
          } else if (b.type === 'embassy') {
            this.embassyCounts[b.ownerId]++;
            this.embassyEffSums[b.ownerId] += eff;
          } else if (b.type === 'logistics') {
            this.logisticsCounts[b.ownerId]++;
            this.logisticsEffSums[b.ownerId] += eff;
          } else if (b.type === 'intel') {
            this.intelCounts[b.ownerId]++;
            this.intelEffSums[b.ownerId] += eff;
          } else if (b.type === 'arsenal') {
            this.arsenalCounts[b.ownerId]++;
            this.arsenalEffSums[b.ownerId] += eff;
          } else if (b.type === 'hospital') {
            this.hospitalCounts[b.ownerId]++;
            this.hospitalEffSums[b.ownerId] += eff;
          } else if (b.type === 'powerplant') {
            this.powerplantCounts[b.ownerId]++;
            this.powerplantEffSums[b.ownerId] += eff;
          } else if (b.type === 'granary') {
            this.granaryCounts[b.ownerId]++;
            this.granaryEffSums[b.ownerId] += eff;
          } else if (b.type === 'court') {
            this.courtCounts[b.ownerId]++;
            this.courtEffSums[b.ownerId] += eff;
          } else if (b.type === 'market') {
            this.marketCounts[b.ownerId]++;
            this.marketEffSums[b.ownerId] += eff;
          } else if (b.type === 'monument') {
            this.monumentCounts[b.ownerId]++;
            this.monumentEffSums[b.ownerId] += eff;
          } else if (b.type === 'spy_hq') {
            this.spyHqCounts[b.ownerId]++;
            this.spyHqEffSums[b.ownerId] += eff;
          } else if (b.type === 'airbase') this.airbaseCounts[b.ownerId]++;
          else if (b.type === 'artillery') this.artilleryCounts[b.ownerId]++;
          else if (b.type === 'port') this.portCounts[b.ownerId]++;
          else if (b.type === 'shipyard') this.shipyardCounts[b.ownerId]++;
          else if (b.type === 'defense') this.defenseCounts[b.ownerId]++;
          else if (b.type === 'bunker') this.bunkerCounts[b.ownerId]++;
          else if (b.type === 'radar') this.radarCounts[b.ownerId]++;
          else if (b.type === 'sam') this.samCounts[b.ownerId]++;
          else if (b.type === 'silo') this.siloCounts[b.ownerId]++;
        }

        for (let i = 0; i < this.navalUnits.length; i++) {
          const u = this.navalUnits[i];
          if (u.hp > 0 && u.ownerId > 0 && u.ownerId < MAX_NATION_SLOTS) {
            this.activeShipsByOwner[u.ownerId]++;
            if (u.kind === 'warship') this.warshipsByOwner[u.ownerId]++;
          }
        }

        for (let i = 0; i < this.attacks.length; i++) {
          const w = this.attacks[i];
          if (w.troopsRemaining > 0 && w.targetId > 0) {
            if (w.attackerId > 0 && w.attackerId < MAX_NATION_SLOTS) this.activeWarsCounts[w.attackerId]++;
            if (w.targetId > 0 && w.targetId < MAX_NATION_SLOTS) this.activeWarsCounts[w.targetId]++;
          }
        }
      }
    }

    // Recompute bilateral trade pact & embargo counts ONLY when tradeMatrix/embargoMatrix changed
    this.tradeCountsTimer -= dt;
    if (this.tradeMatrixDirty && (econDirty || this.tradeCountsTimer <= 0)) {
      this.tradeCountsTimer = 0.35;
      this.tradeMatrixDirty = false;
      this.tradeCounts.fill(0);
      this.embargoCounts.fill(0);
      const aliveIds = this.aliveNationIdsScratch;
      aliveIds.length = 0;
      for (let i = 0; i < this.nations.length; i++) {
        const n = this.nations[i];
        if (n.alive && n.id > 0 && n.id < MAX_NATION_SLOTS) {
          aliveIds.push(n.id);
        }
      }
      for (let i = 0; i < aliveIds.length; i++) {
        const aId = aliveIds[i];
        const base = aId << NATION_SHIFT;
        for (let j = i + 1; j < aliveIds.length; j++) {
          const bId = aliveIds[j];
          if (this.tradeMatrix[base | bId] === 1) {
            this.tradeCounts[aId]++;
            this.tradeCounts[bId]++;
          }
          if (this.embargoMatrix[base | bId] === 1) {
            this.embargoCounts[aId]++;
            this.embargoCounts[bId]++;
          }
        }
      }
    }

    const ep = this.econParamsScratch;

    for (let i = 0; i < this.nations.length; i++) {
      const n = this.nations[i];
      if (!n.alive || n.id <= 0 || n.id >= MAX_NATION_SLOTS) continue;

      this.vassalCommandCooldown[n.id] = Math.max(0, this.vassalCommandCooldown[n.id] - dt);
      this.tributeCooldown[n.id] = Math.max(0, this.tributeCooldown[n.id] - dt);

      if (n.vassalOf !== null) {
        const overlord = this.getNation(n.vassalOf);
        if (!overlord || !overlord.alive || overlord.tilesCount < n.tilesCount * 0.55) {
          if (overlord?.isPlayer) {
            this.pushEvent(`${n.name} memberontak & merdeka dari status boneka!`, 'war');
          }
          n.vassalOf = null;
        }
      }

      // Tick active National Decrees without allocating Object.keys arrays across 700 bots
      let stabilityDecreeActive = false;
      let warBondDecreeActive = false;
      let mobDecreeActive = false;
      if (n.activeDecrees) {
        for (const dKey in n.activeDecrees) {
          const k = dKey as DecreeId;
          const rem = n.activeDecrees[k] ?? 0;
          if (rem > 0) {
            const nextRem = Math.max(0, rem - dt);
            if (nextRem <= 0) {
              delete n.activeDecrees[k];
            } else {
              n.activeDecrees[k] = nextRem;
              if (k === 'stability') stabilityDecreeActive = true;
              else if (k === 'war_bonds') warBondDecreeActive = true;
              else if (k === 'mobilization') mobDecreeActive = true;
            }
          }
        }
      }

      // 15-second capital rebuild delay: new capital only rises after countdown hits 0!
      if ((n.capitalRelocateCooldown ?? 0) > 0) {
        n.capitalRelocateCooldown = Math.max(0, (n.capitalRelocateCooldown ?? 0) - dt);
      }
      let capitalJustRecovered = false;
      if (n.capitalX < 0 && (n.capitalRelocateCooldown ?? 0) <= 0 && n.tilesCount > 0) {
        if (this.relocateCapitalToSafeTile(n)) {
          capitalJustRecovered = true;
          if (n.isPlayer) {
            sfx.playBuild();
            this.pushEvent(`Ibu kota baru ${n.capitalName} selesai dibangun & pulih!`, 'alliance');
          }
        }
      }

      const govDef = GOVERNMENT_DEFS[n.government ?? 'republic'] ?? GOVERNMENT_DEFS.republic;
      const adv = n.advisors ?? {};
      const dipAdvLv = adv.diplomat?.level ?? 0;
      const legacies = n.legacies ?? [];
      const provincesCount = this.nationProvincesCount[n.id];
      const hasCap = this.isCapitalIntact(n);
      const citiesCount = this.cityCounts[n.id];
      const universitiesCount = this.universityCounts[n.id];
      const embassiesCount = this.embassyCounts[n.id];
      const intelCount = this.intelCounts[n.id];
      const taxPolicy = n.taxPolicy ?? 'balanced';

      const shouldRecomputeThisNation =
        capitalJustRecovered ||
        (recomputeRates &&
          (!isDenseNations || n.id === this.localPlayerId || (i & 3) === activeSlice));

      if (shouldRecomputeThisNation) {
        const econAdvLv = adv.economic?.level ?? 0;
        const resAdvLv = adv.research?.level ?? 0;
        const genAdvLv = adv.general?.level ?? 0;
        const generals = n.generals;
        let genAtkSum = 0;
        let genDefSum = 0;
        let genSpdSum = 0;
        let genSalary = 0;
        if (generals && generals.length > 0) {
          for (let gi = 0; gi < generals.length; gi++) {
            const g = generals[gi];
            genAtkSum += g.attackBonusPct;
            genDefSum += g.defenseBonusPct;
            genSpdSum += g.speedBonusPct;
            genSalary += g.level * 180;
          }
        }
        this.nationGenAtkMult[n.id] = 1 + genAtkSum / 100;
        this.nationGenDefMult[n.id] = 1 + genDefSum / 100;
        this.nationGenSpeedMult[n.id] = 1 + genSpdSum / 100;

        const lawMod = computeLawModifiers(n.laws);
        this.nationLawEconMult[n.id] = lawMod.economyMult;
        this.nationLawRecruitMult[n.id] = lawMod.recruitMult;
        this.nationLawUpkeepMult[n.id] = lawMod.upkeepMult;
        this.nationLawResearchMult[n.id] = lawMod.researchMult;
        this.nationLawAtkMult[n.id] = lawMod.attackMult;
        this.nationLawDefMult[n.id] = lawMod.defenseMult;
        this.nationLawUnrestDecay[n.id] = lawMod.unrestDecayBonus;

        const advisorSalary =
          (econAdvLv > 0 ? econAdvLv * ADVISOR_DEFS.economic.upkeepPerLevel : 0) +
          (resAdvLv > 0 ? resAdvLv * ADVISOR_DEFS.research.upkeepPerLevel : 0) +
          (genAdvLv > 0 ? genAdvLv * ADVISOR_DEFS.general.upkeepPerLevel : 0) +
          (dipAdvLv > 0 ? dipAdvLv * ADVISOR_DEFS.diplomat.upkeepPerLevel : 0) +
          genSalary;

        const legacyEconMult =
          (legacies.includes('mercantile_guilds') ? 1.12 : 1.0) *
          (legacies.includes('imperial_administration') ? 1.08 : 1.0);
        const legacyResearchMult = legacies.includes('scientific_academy') ? 1.2 : 1.0;
        const legacyRecruitMult = legacies.includes('citizen_army') ? 1.18 : 1.0;
        const legacyUpkeepMult = legacies.includes('imperial_administration') ? 0.9 : 1.0;

        const effectiveCitiesCount = this.cityEffSums[n.id];
        const effectiveFarmsCount = this.farmEffSums[n.id];
        const effectiveBarracksCount = this.barracksEffSums[n.id];
        const effectiveAcademiesCount = this.academyEffSums[n.id];
        const effectiveUniversitiesCount = this.universityEffSums[n.id];
        const effectiveHospitalsCount = this.hospitalEffSums[n.id];
        const effectiveGranariesCount = this.granaryEffSums[n.id];
        const effectiveCourtsCount = this.courtEffSums[n.id];
        const effectiveMarketsCount = this.marketEffSums[n.id];
        const effectiveSpyHqsCount = this.spyHqEffSums[n.id];

        const isBotNation = !n.isPlayer && n.id !== this.localPlayerId;
        const aiResearchPace = isBotNation ? (this.year < 1530 ? 0.30 : 0.56) : (this.year < 1530 ? 0.72 : 1.0);
        const rpRate =
          (0.65 +
            effectiveUniversitiesCount * 2.8 +
            effectiveAcademiesCount * 1.0 +
            provincesCount * 0.14) *
          govDef.researchMult *
          lawMod.researchMult *
          (1 + resAdvLv * 0.14) *
          legacyResearchMult *
          aiResearchPace;
        this.nationRpRate[n.id] = rpRate;
        n.researchPerSec = rpRate;

        const techsLen = this.nationTechLen[n.id];
        const eraState = computeEraState(
          this.simTime,
          techsLen,
          this.totalBuildingCounts[n.id],
          provincesCount
        );
        if (this.year < 1530 && techsLen < 1) {
          n.eraStage = 'agrarian';
          n.eraProgressPct = Math.min(99, eraState.progressPct);
        } else if (this.year < 1680 && techsLen < 2 && (eraState.stage === 'modern' || eraState.stage === 'atomic')) {
          n.eraStage = 'industrial';
          n.eraProgressPct = Math.min(99, eraState.progressPct);
        } else if (this.year < 1914 && techsLen < 4 && eraState.stage === 'atomic') {
          n.eraStage = 'modern';
          n.eraProgressPct = Math.min(99, eraState.progressPct);
        } else {
          n.eraStage = eraState.stage;
          n.eraProgressPct = eraState.progressPct;
        }
        const eraGoldMult = 1 + ERA_DEFS[n.eraStage].bonusPct / 100;
        const traitDef = this.getTraitDef(n);
        const popCapTechMult = this.hasTech(n, 'agrarian_mech') ? 1.2 : 1.0;

        n.maxPop = Math.round(
          calculateMaxPop(
            n.tilesCount,
            effectiveCitiesCount,
            effectiveFarmsCount + effectiveGranariesCount * 0.75,
            effectiveBarracksCount,
            hasCap,
            provincesCount,
            effectiveHospitalsCount,
            n.economyDevLevel ?? 0
          ) * popCapTechMult
        );

        const capBiome =
          n.capitalX >= 0 && n.capitalY >= 0
            ? (this.map.biome[n.capitalY * this.gridW + n.capitalX] as BiomeType)
            : BiomeType.Fertile;
        const seasonMod = getSeasonalBiomeModifier(
          this.season,
          capBiome,
          this.granaryCounts[n.id],
          this.powerplantCounts[n.id]
        );
        this.nationSeasonEconMult[n.id] = seasonMod.economyMult;

        const diffMult = getDifficultyMultiplier(this.config.difficulty, n.isPlayer);
        const taxScale = this.hasTech(n, 'free_ports') ? 1.12 : 1.0;

        ep.maxPop = n.maxPop;
        ep.troops = n.troops;
        ep.workers = n.workers;
        ep.troopRatio = n.troopRatio;
        ep.citiesCount = citiesCount;
        ep.factoriesCount = this.factoryCounts[n.id];
        ep.farmsCount = this.farmCounts[n.id];
        ep.academiesCount = this.academyCounts[n.id];
        ep.banksCount = this.bankCounts[n.id];
        ep.barracksCount = this.barracksCounts[n.id];
        ep.universitiesCount = universitiesCount;
        ep.refineriesCount = this.refineryCounts[n.id];
        ep.embassiesCount = embassiesCount;
        ep.logisticsCount = this.logisticsCounts[n.id];
        ep.artilleryCount = this.artilleryCounts[n.id];
        ep.intelCount = intelCount;
        ep.airbasesCount = this.airbaseCounts[n.id];
        ep.arsenalsCount = this.arsenalCounts[n.id];
        ep.hospitalsCount = this.hospitalCounts[n.id];
        ep.powerplantsCount = this.powerplantCounts[n.id];
        ep.granariesCount = this.granaryCounts[n.id];
        ep.courtsCount = this.courtCounts[n.id];
        ep.marketsCount = this.marketCounts[n.id];
        ep.monumentsCount = this.monumentCounts[n.id];
        ep.spyHqsCount = this.spyHqCounts[n.id];
        ep.effectiveCitiesCount = effectiveCitiesCount;
        ep.effectiveFactoriesCount = this.factoryEffSums[n.id];
        ep.effectiveFarmsCount = effectiveFarmsCount;
        ep.effectiveAcademiesCount = effectiveAcademiesCount;
        ep.effectiveBanksCount = this.bankEffSums[n.id];
        ep.effectiveBarracksCount = effectiveBarracksCount;
        ep.effectiveUniversitiesCount = effectiveUniversitiesCount;
        ep.effectiveRefineriesCount = this.refineryEffSums[n.id];
        ep.effectiveEmbassiesCount = this.embassyEffSums[n.id];
        ep.effectiveLogisticsCount = this.logisticsEffSums[n.id];
        ep.effectiveIntelCount = this.intelEffSums[n.id];
        ep.effectiveArsenalsCount = this.arsenalEffSums[n.id];
        ep.effectiveHospitalsCount = effectiveHospitalsCount;
        ep.effectivePowerplantsCount = this.powerplantEffSums[n.id];
        ep.effectiveGranariesCount = effectiveGranariesCount;
        ep.effectiveCourtsCount = effectiveCourtsCount;
        ep.effectiveMarketsCount = effectiveMarketsCount;
        ep.effectiveSpyHqsCount = effectiveSpyHqsCount;
        ep.portsCount = this.portCounts[n.id];
        ep.shipyardsCount = this.shipyardCounts[n.id];
        ep.defenseCount = this.defenseCounts[n.id];
        ep.bunkersCount = this.bunkerCounts[n.id];
        ep.radarsCount = this.radarCounts[n.id];
        ep.samCount = this.samCounts[n.id];
        ep.siloCount = this.siloCounts[n.id];
        ep.activeShipsCount = this.activeShipsByOwner[n.id];
        ep.warshipsCount = this.warshipsByOwner[n.id];
        ep.tradePartnersCount = this.tradeCounts[n.id];
        ep.activeWarsCount = this.activeWarsCounts[n.id];
        ep.provincesCount = provincesCount;
        ep.provinceTaxSum = this.nationProvinceTaxSum[n.id] * taxScale;
        ep.stability = n.stability;
        ep.hasIntactCapital = hasCap;
        ep.commonwealthBonus = n.commonwealthId !== null;
        ep.doctrine = n.doctrine ?? 'balanced';
        ep.taxPolicy = taxPolicy;
        ep.economyDevLevel = n.economyDevLevel ?? 0;
        ep.difficultyMultiplier = diffMult;

        const rates = calculateEconomyRates(ep);
        const growthTechMult = this.hasTech(n, 'agrarian_mech') ? 1.2 : 1.0;
        const eliteRecruitMult = this.hasTech(n, 'elite_command') ? 1.15 : 1.0;
        const mobDecreeMult = mobDecreeActive ? 1.5 : 1.0;

        const isBotGrowthEarly = !n.isPlayer && n.id !== this.localPlayerId && !n.isZombie && this.year < 1520;
        const botEarlyTroopPace = isBotGrowthEarly ? 0.68 : 1.0;
        this.nationTroopsRate[n.id] =
          rates.troopsPerSec *
          growthTechMult *
          eliteRecruitMult *
          mobDecreeMult *
          traitDef.recruitMult *
          govDef.recruitMult *
          lawMod.recruitMult *
          this.nationGenSpeedMult[n.id] *
          legacyRecruitMult *
          (1 + genAdvLv * 0.06) *
          this.worldPopEventMult *
          botEarlyTroopPace *
          (n.isZombie ? 1.6 : 1.0);
        this.nationWorkersRate[n.id] = rates.workersPerSec * growthTechMult * this.worldPopEventMult;

        const bondTechMult = this.hasTech(n, 'digital_bonds') ? 1.15 : 1.0;
        const upkeepTechMult = this.hasTech(n, 'digital_bonds') ? 0.85 : 1.0;
        const warBondMult = warBondDecreeActive ? 1.3 : 1.0;
        const embargoPenalty = Math.max(0.45, 1 - this.embargoCounts[n.id] * 0.12);
        const infMult = n.id === this.localPlayerId ? computeInflationEconomyMult(n.inflationPct ?? 2) : 1.0;
        const strikeMult = n.id === this.localPlayerId && (n.strikeUntil ?? 0) > this.simTime ? 0.78 : 1.0;
        const decreeGoldMult =
          (n.activeDecrees?.trade_liberalization ? 1.28 : 1.0) *
          (n.activeDecrees?.civil_emergency ? 0.8 : 1.0) *
          (n.activeDecrees?.regional_autonomy ? 0.88 : 1.0) *
          (n.activeDecrees?.research_incentive ? 0.88 : 1.0) *
          (n.activeDecrees?.central_bank ? 0.9 : 1.0) *
          (n.activeDecrees?.agrarian_reform ? 0.92 : 1.0);

        const grossMult =
          bondTechMult *
          warBondMult *
          decreeGoldMult *
          eraGoldMult *
          traitDef.economyMult *
          govDef.economyMult *
          lawMod.economyMult *
          (1 + econAdvLv * 0.1) *
          legacyEconMult *
          this.nationSeasonEconMult[n.id] *
          this.worldEconEventMult *
          embargoPenalty *
          infMult *
          strikeMult;
        const upkMult = upkeepTechMult * govDef.upkeepMult * lawMod.upkeepMult * legacyUpkeepMult;
        const subsidyUpkeep =
          n.id === this.localPlayerId
            ? (n.foodSubsidy ? 2800 : 0) + (n.energySubsidy ? 3400 : 0)
            : 0;

        this.nationGrossGoldRate[n.id] = rates.grossGoldPerSec * grossMult;
        this.nationUpkeepRate[n.id] = rates.upkeepPerSec * upkMult + advisorSalary + subsidyUpkeep;
        this.nationProvinceGoldRate[n.id] = rates.provinceGoldPerSec * grossMult;

        if (n.id === this.localPlayerId) {
          const provG = rates.provinceGoldPerSec * grossMult;
          const workerG = n.workers * 0.18 * grossMult;
          const tradeG = this.tradeCounts[n.id] * 950 * grossMult;
          const grossG = this.nationGrossGoldRate[n.id];
          const prodG = Math.max(0, grossG - provG - workerG - tradeG);
          const pb = this.playerBudgetScratch;
          pb.taxGold = Math.round(workerG);
          pb.provinceGold = Math.round(provG);
          pb.productionGold = Math.round(prodG);
          pb.tradeGold = Math.round(tradeG);
          pb.grossGold = Math.round(grossG);
          pb.armyUpkeep = Math.round(rates.armyUpkeepPerSec * upkMult);
          pb.buildingUpkeep = Math.round(rates.buildingUpkeepPerSec * upkMult);
          pb.fleetUpkeep = Math.round(rates.fleetUpkeepPerSec * upkMult);
          pb.warUpkeep = Math.round(rates.warUpkeepPerSec * upkMult);
          pb.courtUpkeep = Math.round(advisorSalary);
          pb.netGold = Math.round(grossG - this.nationUpkeepRate[n.id]);
        }

        n.buildingsTotal = this.totalBuildingCounts[n.id];
        const synCount = this.synergyBuildingCounts[n.id];
        n.resourceSynergyPct =
          synCount > 0 ? Math.max(0, Math.round(this.synergyPctSums[n.id] / synCount - 100)) : 0;
      }

      const rpRate = this.nationRpRate[n.id];
      n.researchPerSec = rpRate;
      n.researchPoints = (n.researchPoints ?? 0) + rpRate * dt;

      const finalTroopsPerSec = this.nationTroopsRate[n.id];
      const finalWorkersPerSec = this.nationWorkersRate[n.id];

      // Bankruptcy troop attrition if treasury runs negative
      const deficitAttrition = n.gold < -10_000 ? n.troops * 0.015 * dt : 0;
      n.troops = Math.max(
        0,
        Math.min(n.maxPop * 1.15, n.troops + finalTroopsPerSec * dt - deficitAttrition)
      );
      n.workers = Math.max(0, Math.min(n.maxPop, n.workers + finalWorkersPerSec * dt));

      // Stability updates + AE decay
      const warDrain = this.activeWarsCounts[n.id] >= 2 ? (this.activeWarsCounts[n.id] - 1) * 1.1 : 0;
      const overMobDrain = n.troopRatio > 0.78 ? (n.troopRatio - 0.78) * 10 : 0;
      const overextendDrain = n.tilesCount > 240 && n.troops < n.maxPop * 0.22 ? 2.4 : 0;
      const traitorDrain = n.traitorUntil > this.simTime ? 2.8 : 0;
      const deficitDrain = n.gold < -5_000 ? 2.0 : 0;
      const decreeStabBoost = stabilityDecreeActive ? 2.2 : 0;
      const taxStabDelta = TAX_POLICY_DEFS[taxPolicy]?.stabilityPerSec ?? 0;
      const monumentCourtStab = this.monumentCounts[n.id] * 0.45 + this.courtCounts[n.id] * 0.3;
      const recovery =
        (0.8 +
          embassiesCount * 0.6 +
          universitiesCount * 0.38 +
          citiesCount * 0.2 +
          intelCount * 0.55 +
          monumentCourtStab) *
          (hasCap ? 1.0 : 0.35) +
        decreeStabBoost +
        taxStabDelta +
        govDef.stabilityBonusPerSec +
        dipAdvLv * 0.25;
      n.stability = n.isZombie
        ? 100
        : Math.max(
            0,
            Math.min(
              100,
              n.stability + (recovery - warDrain - overMobDrain - overextendDrain - traitorDrain - deficitDrain) * dt
            )
          );

      if ((n.aggressiveExpansion ?? 0) > 0) {
        const aeDecay =
          0.28 +
          govDef.aeDecayBonus +
          dipAdvLv * 0.16 +
          this.monumentCounts[n.id] * 0.08 +
          (legacies.includes('grand_diplomacy') ? 0.2 : 0);
        n.aggressiveExpansion = Math.max(0, (n.aggressiveExpansion ?? 0) - aeDecay * dt);
      }

      if (!n.isZombie) {
        const curWe = n.warExhaustion ?? 0;
        const activeWars = this.activeWarsCounts[n.id];
        if (activeWars > 0) {
          const weGain = (0.32 + (activeWars - 1) * 0.25) * (hasCap ? 1 : 1.5);
          n.warExhaustion = Math.min(100, curWe + weGain * dt);
        } else if (curWe > 0) {
          const weDecay = 0.55 + this.courtCounts[n.id] * 0.25 + this.monumentCounts[n.id] * 0.2 + this.hospitalCounts[n.id] * 0.25;
          n.warExhaustion = Math.max(0, curWe - weDecay * dt);
        }
        if ((n.warExhaustion ?? 0) >= 45) {
          n.stability = Math.max(0, n.stability - 0.55 * dt);
        }
      }

      const adjustedGross = this.nationGrossGoldRate[n.id];
      const adjustedUpkeep = this.nationUpkeepRate[n.id];
      let netGoldPerSec = adjustedGross - adjustedUpkeep;

      if (n.vassalOf !== null) {
        const overlord = this.getNation(n.vassalOf);
        if (overlord && overlord.alive) {
          const ovEmb = overlord.id < MAX_NATION_SLOTS ? this.embassyCounts[overlord.id] : 0;
          const ovDipTech = this.hasTech(overlord, 'diplomatic_corps') ? 1.2 : 1.0;
          const ovTraitTrib = this.getTraitDef(overlord).tributeMult;
          const tributeRate = (0.28 + Math.min(0.18, ovEmb * 0.045)) * ovDipTech * ovTraitTrib;
          const tribute = Math.max(0, adjustedGross) * tributeRate;
          netGoldPerSec -= tribute;
          overlord.gold += tribute * dt;
        }
      }

      if (n.warReparationsTo && (n.warReparationsUntil ?? 0) > this.simTime) {
        const winner = this.getNation(n.warReparationsTo);
        if (winner && winner.alive) {
          const rep = Math.max(0, adjustedGross) * 0.15;
          netGoldPerSec -= rep;
          winner.gold += rep * dt;
        }
      }

      n.gold = Math.max(-50_000, n.gold + netGoldPerSec * dt);
      n.goldPerSec = netGoldPerSec;
      n.grossGoldPerSec = adjustedGross;
      n.upkeepPerSec = adjustedUpkeep;
      n.tradePartnersCount = this.tradeCounts[n.id];
      n.troopsPerSec = finalTroopsPerSec;
      n.popGrowthPerSec = finalTroopsPerSec + finalWorkersPerSec;
      n.provincesCount = provincesCount;
      n.provinceGoldPerSec = this.nationProvinceGoldRate[n.id];
    }

    // Periodic sliced province unrest decay (zero-lag O(160) per tick!)
    const pCount = this.map.provinceCount;
    if (pCount > 0 && recomputeRates) {
      const slice = Math.min(200, pCount);
      for (let s = 0; s < slice; s++) {
        const pId = this.unrestDecayCursor;
        this.unrestDecayCursor = pId >= pCount ? 1 : pId + 1;
        const u = this.provinceUnrest[pId];
        if (u > 0) {
          const ctrl = this.provinceController[pId];
          const extraDecay =
            ctrl > 0 && ctrl < MAX_NATION_SLOTS
              ? Math.round(this.nationLawUnrestDecay[ctrl] + this.courtCounts[ctrl] * 0.7 + this.spyHqCounts[ctrl] * 0.5)
              : 0;
          const stepDown = Math.max(1, 1 + extraDecay);
          this.provinceUnrest[pId] = u > stepDown ? u - stepDown : 0;
        }
      }
    }

    // Periodic Revolution / Pemberontakan check on unstable or overextended empires
    if (this.simTime - this.lastRevolutionTime >= 11) {
      this.lastRevolutionTime = this.simTime;
      for (let i = 0; i < this.nations.length; i++) {
        const n = this.nations[i];
        if (!n.alive) continue;
        const aiUnstable =
          !n.isPlayer &&
          ((n.tilesCount >= 75 && n.stability < 48) || (n.tilesCount >= 260 && n.stability < 62)) &&
          this.rng() < 0.52;
        const playerUnstable =
          n.isPlayer && n.tilesCount >= 140 && n.stability < 30 && this.rng() < 0.35;
        if (aiUnstable || playerUnstable) {
          if (this.triggerRevolution(n.id)) break;
        }
      }
    }
  }

  private updateBuildings(dt: number) {
    const radarsByOwner = this.radarByOwnerBuf;
    for (let i = 0; i < this.dirtyRadarOwners.length; i++) {
      radarsByOwner[this.dirtyRadarOwners[i]].length = 0;
    }
    this.dirtyRadarOwners.length = 0;
    this.portsScratch.length = 0;
    this.portCounts.fill(0);
    this.shipyardCounts.fill(0);
    this.activeShipsByOwner.fill(0);
    this.warshipsByOwner.fill(0);

    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (b.ownerId <= 0 || b.ownerId >= MAX_NATION_SLOTS) continue;
      if (b.type === 'radar') {
        const list = radarsByOwner[b.ownerId];
        if (list.length === 0) this.dirtyRadarOwners.push(b.ownerId);
        list.push(b);
      } else if (b.type === 'port') {
        this.portCounts[b.ownerId]++;
        this.portsScratch.push(b);
      } else if (b.type === 'shipyard') {
        this.shipyardCounts[b.ownerId]++;
      }
    }

    for (let i = 0; i < this.navalUnits.length; i++) {
      const u = this.navalUnits[i];
      if (u.hp > 0 && u.ownerId > 0 && u.ownerId < MAX_NATION_SLOTS) {
        this.activeShipsByOwner[u.ownerId]++;
        if (u.kind === 'warship') this.warshipsByOwner[u.ownerId]++;
      }
    }

    for (let bi = 0; bi < this.buildings.length; bi++) {
      const b = this.buildings[bi];
      const ownerRadars = radarsByOwner[b.ownerId];
      let hasRadarBoost = false;
      if (ownerRadars && (b.type === 'port' || b.type === 'shipyard' || b.type === 'sam' || b.type === 'artillery')) {
        for (let ri = 0; ri < ownerRadars.length; ri++) {
          const r = ownerRadars[ri];
          if ((r.x - b.x) * (r.x - b.x) + (r.y - b.y) * (r.y - b.y) <= 24 * 24) {
            hasRadarBoost = true;
            break;
          }
        }
      }

      const bOwner = this.getNation(b.ownerId);
      const radarTechBoost =
        (b.type === 'artillery' || b.type === 'sam') && this.hasTech(bOwner, 'phased_radar') ? 1.25 : 1.0;

      b.pulse = (b.pulse + dt * 2.5) % (Math.PI * 2);
      b.cooldown = Math.max(0, b.cooldown - dt * (hasRadarBoost ? 1.32 : 1) * radarTechBoost);

      if (b.type === 'artillery' && b.cooldown <= 0) {
        const artOwner = this.getNation(b.ownerId);
        const artDocMult = DOCTRINE_DEFS[artOwner?.doctrine ?? 'balanced']?.artilleryMult ?? 1.0;
        const artRange = hasRadarBoost ? 34 : 28;
        const artRangeSq = artRange * artRange;
        let fired = false;

        for (let ui = 0; ui < this.combatUnits.length; ui++) {
          const cu = this.combatUnits[ui];
          if (
            cu.hp > 0 &&
            cu.kind === 'tank' &&
            cu.ownerId !== b.ownerId &&
            !this.areDiplomaticFriends(b.ownerId, cu.ownerId) &&
            (cu.x - b.x) * (cu.x - b.x) + (cu.y - b.y) * (cu.y - b.y) <= artRangeSq
          ) {
            b.cooldown = 3.1;
            cu.hp -= Math.round(58 * artDocMult);
            fired = true;
            if (this.effects.length < 100) {
              this.effects.push({
                id: this.getId(),
                kind: 'artillery_shell',
                x: b.x,
                y: b.y,
                tx: cu.x,
                ty: cu.y,
                age: 0,
                duration: 0.28,
                radius: 3,
                color: '#fb923c',
              });
            }
            break;
          }
        }

        if (!fired) {
          for (let wi = 0; wi < this.attacks.length; wi++) {
            const w = this.attacks[wi];
            if (
              w.troopsRemaining > 120 &&
              w.attackerId !== b.ownerId &&
              (w.targetId === b.ownerId || this.areDiplomaticFriends(b.ownerId, w.targetId)) &&
              !this.areDiplomaticFriends(b.ownerId, w.attackerId)
            ) {
              const wHead = w.frontierHead ?? 0;
              const sampleIdx = wHead < w.frontier.length ? w.frontier[wHead] : -1;
              const wx = sampleIdx >= 0 ? sampleIdx % this.gridW : w.targetX;
              const wy = sampleIdx >= 0 ? (sampleIdx - wx) / this.gridW : w.targetY;
              if ((wx - b.x) * (wx - b.x) + (wy - b.y) * (wy - b.y) <= artRangeSq) {
                b.cooldown = 3.2;
                const burn = Math.round(210 * artDocMult * ((b.efficiencyPct ?? 100) / 100));
                w.troopsRemaining = Math.max(0, w.troopsRemaining - burn);
                if (this.effects.length < 100) {
                  this.effects.push({
                    id: this.getId(),
                    kind: 'artillery_shell',
                    x: b.x,
                    y: b.y,
                    tx: wx,
                    ty: wy,
                    age: 0,
                    duration: 0.3,
                    radius: 3,
                    color: '#fb923c',
                  });
                }
                break;
              }
            }
          }
        }
      }

      if ((b.type === 'port' || b.type === 'shipyard') && b.cooldown <= 0) {
        b.cooldown = b.type === 'shipyard' ? 16 + this.rng() * 6 : 18 + this.rng() * 6;
        if (b.ownerId <= 0 || b.ownerId >= MAX_NATION_SLOTS) continue;
        const portOwner = this.getNation(b.ownerId);
        const traitCapBonus = portOwner?.trait === 'maritime' && this.coastTilesCounts[b.ownerId] > 0 ? 2 : 0;
        const maxFleet =
          calculateFleetCap(
            this.coastTilesCounts[b.ownerId] > 0,
            this.portCounts[b.ownerId],
            this.shipyardCounts[b.ownerId]
          ) + traitCapBonus;
        if (this.activeShipsByOwner[b.ownerId] >= maxFleet) continue;

        const maxWarships = Math.max(
          1,
          Math.min(5, this.portCounts[b.ownerId] + this.shipyardCounts[b.ownerId] * 2)
        );
        const shouldBuildWarship =
          (b.type === 'shipyard' || this.rng() < 0.4) && this.warshipsByOwner[b.ownerId] < maxWarships;

        const launch = this.findAdjacentWater(b.x, b.y, undefined, undefined, 0, 5);
        if (!launch) continue;

        if (shouldBuildWarship) {
          let patrolX = launch.x;
          let patrolY = launch.y;
          let patrolWaypoints: Array<{ x: number; y: number }> | undefined;
          for (let attempt = 0; attempt < 10; attempt++) {
            const ang = this.rng() * Math.PI * 2;
            const distP = 28 + this.rng() * 75;
            const px = Math.max(4, Math.min(this.gridW - 5, Math.round(launch.x + Math.cos(ang) * distP)));
            const py = Math.max(4, Math.min(this.gridH - 5, Math.round(launch.y + Math.sin(ang) * distP)));
            if (
              this.map.terrain[py * this.gridW + px] <= TerrainType.CoastalWater &&
              this.getWaterRegionAt(px, py) === launch.regionId
            ) {
              const wp = this.findWaterPath(launch.x, launch.y, px, py);
              if (wp && wp.length > 0) {
                patrolX = wp[wp.length - 1].x;
                patrolY = wp[wp.length - 1].y;
                patrolWaypoints = wp;
                break;
              }
            }
          }
          const wp0 = patrolWaypoints?.[0] ?? { x: patrolX, y: patrolY };
          const dW = Math.max(1, Math.hypot(wp0.x - launch.x, wp0.y - launch.y));
          const bEff = (b.efficiencyPct ?? 100) / 100;
          const hp = Math.round(155 * Math.min(1.65, bEff) + this.shipyardCounts[b.ownerId] * 35);
          this.navalUnits.push({
            id: this.getId(),
            kind: 'warship',
            ownerId: b.ownerId,
            x: launch.x,
            y: launch.y,
            vx: ((wp0.x - launch.x) / dW) * 9,
            vy: ((wp0.y - launch.y) / dW) * 9,
            targetX: patrolX,
            targetY: patrolY,
            troops: 0,
            hp,
            maxHp: hp,
            goldPayload: 0,
            cooldown: 0,
            waypoints: patrolWaypoints,
            waypointIndex: 0,
          });
          this.activeShipsByOwner[b.ownerId]++;
          this.warshipsByOwner[b.ownerId]++;
        } else if (b.type === 'port') {
          let targetPort: Building | null = null;
          let partnerWater: { x: number; y: number; regionId: number } | null = null;
          let countPartners = 0;
          const ports = this.portsScratch;
          const pLen = ports.length;
          if (pLen > 1) {
            const pStart = Math.floor(this.rng() * pLen);
            const pChecks = Math.min(pLen, 28);
            for (let offset = 0; offset < pChecks; offset++) {
              const p = ports[(pStart + offset) % pLen];
              if (
                p.id !== b.id &&
                (p.ownerId === b.ownerId ||
                  this.areDiplomaticFriends(b.ownerId, p.ownerId) ||
                  this.hasTradePact(b.ownerId, p.ownerId))
              ) {
                const pw = this.findAdjacentWater(p.x, p.y, launch.x, launch.y, launch.regionId, 5);
                if (!pw) continue;
                countPartners++;
                if (Math.floor(this.rng() * countPartners) === 0) {
                  targetPort = p;
                  partnerWater = pw;
                }
              }
            }
          }

          let tradeDestX = launch.x;
          let tradeDestY = launch.y;
          let tradeWaypoints: Array<{ x: number; y: number }> | null = null;

          if (targetPort && partnerWater) {
            tradeWaypoints = this.findWaterPath(launch.x, launch.y, partnerWater.x, partnerWater.y);
            if (tradeWaypoints && tradeWaypoints.length > 0) {
              tradeDestX = tradeWaypoints[tradeWaypoints.length - 1].x;
              tradeDestY = tradeWaypoints[tradeWaypoints.length - 1].y;
            }
          }

          if (!tradeWaypoints) {
            // Coastal local sea-lane trade strictly on connected water
            for (let attempt = 0; attempt < 8; attempt++) {
              const ang = this.rng() * Math.PI * 2;
              const distP = 20 + this.rng() * 48;
              const rx = Math.max(3, Math.min(this.gridW - 4, Math.round(launch.x + Math.cos(ang) * distP)));
              const ry = Math.max(3, Math.min(this.gridH - 4, Math.round(launch.y + Math.sin(ang) * distP)));
              if (
                this.map.terrain[ry * this.gridW + rx] <= TerrainType.CoastalWater &&
                this.getWaterRegionAt(rx, ry) === launch.regionId
              ) {
                const wp = this.findWaterPath(launch.x, launch.y, rx, ry);
                if (wp && wp.length > 0) {
                  tradeWaypoints = wp;
                  tradeDestX = wp[wp.length - 1].x;
                  tradeDestY = wp[wp.length - 1].y;
                  break;
                }
              }
            }
          }

          if (!tradeWaypoints || tradeWaypoints.length === 0) continue;
          const wp0 = tradeWaypoints[0];
          const routeDist = Math.max(10, Math.hypot(tradeDestX - launch.x, tradeDestY - launch.y));
          const stepDist = Math.max(1, Math.hypot(wp0.x - launch.x, wp0.y - launch.y));
          const isPactPartner = targetPort && this.hasTradePact(b.ownerId, targetPort.ownerId);
          const portEff = (b.efficiencyPct ?? 100) / 100;
          const freePortMult = this.hasTech(this.getNation(b.ownerId), 'free_ports') ? 1.25 : 1.0;
          this.navalUnits.push({
            id: this.getId(),
            kind: 'trade',
            ownerId: b.ownerId,
            x: launch.x,
            y: launch.y,
            vx: ((wp0.x - launch.x) / stepDist) * 8.5,
            vy: ((wp0.y - launch.y) / stepDist) * 8.5,
            targetX: tradeDestX,
            targetY: tradeDestY,
            troops: 0,
            hp: 75,
            maxHp: 75,
            goldPayload: Math.round(
              (14_000 + routeDist * 240) * (isPactPartner ? 1.35 : 1.0) * portEff * freePortMult
            ),
            targetPortId: targetPort?.id,
            cooldown: 0,
            waypoints: tradeWaypoints,
            waypointIndex: 0,
          });
          this.activeShipsByOwner[b.ownerId]++;
        }
      }

      if (b.type === 'sam' && b.cooldown <= 0) {
        const samOwner = this.getNation(b.ownerId);
        const samAegisMult = this.hasTech(samOwner, 'aegis_shield') ? 1.35 : 1.0;
        const samRange = hasRadarBoost ? 48 : 38;
        const samRangeSq = samRange * samRange;
        let hostile: Missile | undefined;
        for (let mi = 0; mi < this.missiles.length; mi++) {
          const m = this.missiles[mi];
          if (
            m.kind !== 'sam_interceptor' &&
            m.ownerId !== b.ownerId &&
            !this.areDiplomaticFriends(b.ownerId, m.ownerId) &&
            (m.x - b.x) * (m.x - b.x) + (m.y - b.y) * (m.y - b.y) <= samRangeSq
          ) {
            hostile = m;
            break;
          }
        }
        if (hostile) {
          b.cooldown = 4.5;
          this.missiles.push({
            id: this.getId(),
            kind: 'sam_interceptor',
            ownerId: b.ownerId,
            startX: b.x,
            startY: b.y,
            x: b.x,
            y: b.y,
            targetX: hostile.x,
            targetY: hostile.y,
            progress: 0,
            speed: 1.85 * samAegisMult,
            radius: 0,
            falloutDuration: 0,
            targetMissileId: hostile.id,
          });
        } else {
          // SAM anti-air can also fire at hostile helicopters/bombers
          for (let ui = 0; ui < this.combatUnits.length; ui++) {
            const cu = this.combatUnits[ui];
            if (
              cu.hp > 0 &&
              (cu.kind === 'helicopter' || cu.kind === 'bomber') &&
              cu.ownerId !== b.ownerId &&
              !this.areDiplomaticFriends(b.ownerId, cu.ownerId) &&
              (cu.x - b.x) * (cu.x - b.x) + (cu.y - b.y) * (cu.y - b.y) <= samRangeSq
            ) {
              b.cooldown = 2.8;
              cu.hp -= 65;
              if (this.effects.length < 100) {
                this.effects.push({
                  id: this.getId(),
                  kind: 'cannon',
                  x: b.x,
                  y: b.y,
                  tx: cu.x,
                  ty: cu.y,
                  age: 0,
                  duration: 0.22,
                  radius: 2,
                  color: '#38bdf8',
                });
              }
              break;
            }
          }
        }
      }
    }
  }

  private handleBuildingConquest(b: Building, attacker: Nation, defender: Nation | undefined): boolean {
    // Saat menjarah wilayah musuh, 75% (3 dari 4) bangunan tetap selamat hidup dengan efisiensi wilayahnya
    this.buildingCaptureCycle = (this.buildingCaptureCycle + 1) % 4;
    if (this.buildingCaptureCycle !== 0) {
      b.ownerId = attacker.id;
      b.hp = Math.max(60, Math.round(b.hp * 0.75));
      if (attacker.isPlayer && defender) {
        const effNote = (b.efficiencyPct ?? 100) > 100 ? ` (${b.efficiencyPct}% Efis.)` : '';
        this.pushEvent(`Merebut ${BUILDING_DEFS[b.type].name}${effNote} milik ${defender.name}!`, 'victory');
      }
      return false; // selamat hidup (75%)
    }
    return true; // hancur saat penyerbuan (25%)
  }

  private captureEnemyBuildingsNearTile(
    gx: number,
    gy: number,
    attacker: Nation,
    defenderId: number
  ) {
    if (defenderId <= 0) return;
    const defender = this.getNation(defenderId);
    let anyDestroyed = false;
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (b.ownerId !== defenderId) continue;
      const dx = b.x - gx;
      const dy = b.y - gy;
      if (dx * dx + dy * dy < 2.25) {
        if (this.handleBuildingConquest(b, attacker, defender)) {
          b.hp = -9999;
          anyDestroyed = true;
        }
      }
    }
    if (anyDestroyed) {
      this.buildings = this.buildings.filter((b) => b.hp > -9000);
    }
  }

  private updateAttacks(dt: number) {
    // O(N) mutual frontline wave clash indexed by unordered nation pair (zero array pool GC)
    if (this.attacks.length > 1) {
      if (this.mutualClashBucket.size > 0) {
        this.mutualClashBucket.forEach((arr) => {
          arr.length = 0;
          this.clashBucketPool.push(arr);
        });
        this.mutualClashBucket.clear();
      }
      for (let i = 0; i < this.attacks.length; i++) {
        const w = this.attacks[i];
        if (w.troopsRemaining <= 0 || w.targetId <= 0) continue;
        const lo = w.attackerId < w.targetId ? w.attackerId : w.targetId;
        const hi = w.attackerId < w.targetId ? w.targetId : w.attackerId;
        const key = (lo << NATION_SHIFT) | hi;
        const list = this.mutualClashBucket.get(key);
        if (list) {
          for (let k = 0; k < list.length; k++) {
            const wOther = list[k];
            if (wOther.troopsRemaining <= 0 || wOther.attackerId !== w.targetId) continue;
            const dx = w.targetX - wOther.targetX;
            const dy = w.targetY - wOther.targetY;
            if (dx * dx + dy * dy < 110 * 110) {
              const clashBurn = Math.min(
                w.troopsRemaining,
                wOther.troopsRemaining,
                Math.max(40, (w.troopsRemaining + wOther.troopsRemaining) * 0.25 * dt)
              );
              w.troopsRemaining -= clashBurn;
              wOther.troopsRemaining -= clashBurn;
              w.defenderLosses = (w.defenderLosses ?? 0) + clashBurn;
              w.defenderCommittedTroops = Math.max(
                w.defenderCommittedTroops ?? 0,
                Math.round(wOther.initialTroops)
              );
              wOther.defenderLosses = (wOther.defenderLosses ?? 0) + clashBurn;
              wOther.defenderCommittedTroops = Math.max(
                wOther.defenderCommittedTroops ?? 0,
                Math.round(w.initialTroops)
              );
            }
          }
          list.push(w);
        } else {
          const arr = this.clashBucketPool.pop() ?? [];
          arr.push(w);
          this.mutualClashBucket.set(key, arr);
        }
      }
    }

    const kept: AttackWave[] = [];
    let anyPixelChanged = false;
    const owners = this.ownerGrid;

    const defenseByOwner = this.defenseByOwnerBuf;
    const radarByOwner = this.radarByOwnerBuf;
    const bunkerByOwner = this.bunkerByOwnerBuf;
    const artilleryByOwner = this.artilleryByOwnerBuf;
    const ownerBuildings = this.ownerBuildingsBuf;
    const dirtyOwners = this.dirtyBuildingOwners;
    for (let i = 0; i < dirtyOwners.length; i++) {
      const oId = dirtyOwners[i];
      ownerBuildings[oId].length = 0;
      defenseByOwner[oId].length = 0;
      radarByOwner[oId].length = 0;
      bunkerByOwner[oId].length = 0;
      artilleryByOwner[oId].length = 0;
    }
    dirtyOwners.length = 0;
    const bStamp = ++this.buildingStampSeq;

    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      const oId = b.ownerId;
      if (b.hp <= 0 || oId <= 0 || oId >= MAX_NATION_SLOTS) continue;
      if (this.dirtyBuildingOwnerStamp[oId] !== bStamp) {
        this.dirtyBuildingOwnerStamp[oId] = bStamp;
        dirtyOwners.push(oId);
      }
      ownerBuildings[oId].push(b);
      if (b.type === 'defense') defenseByOwner[oId].push(b);
      else if (b.type === 'radar') radarByOwner[oId].push(b);
      else if (b.type === 'bunker') bunkerByOwner[oId].push(b);
      else if (b.type === 'artillery') artilleryByOwner[oId].push(b);
    }
    const handledBuildingIds = this.handledBuildingIds;
    const destroyedBuildingIds = this.destroyedBuildingIds;
    handledBuildingIds.clear();
    destroyedBuildingIds.clear();

    // Prune expired battle telemetry summaries only when something actually expired
    if (this.recentBattles.length > 0) {
      let hasExpired = false;
      for (let i = 0; i < this.recentBattles.length; i++) {
        if (this.recentBattles[i].expiresAt <= this.simTime) {
          hasExpired = true;
          break;
        }
      }
      if (hasExpired) {
        this.recentBattles = this.recentBattles.filter((rb) => rb.expiresAt > this.simTime);
      }
    }

    const aiMaxStep = this.attacks.length > 480 ? 2 : this.attacks.length > 320 ? 3 : this.attacks.length > 160 ? 5 : 9;

    for (let wIdx = 0; wIdx < this.attacks.length; wIdx++) {
      const wave = this.attacks[wIdx];
      const attacker = this.getNation(wave.attackerId);
      let head = wave.frontierHead ?? 0;
      if (!attacker || !attacker.alive || wave.troopsRemaining <= 0 || head >= wave.frontier.length) {
        if (wave.attackerId === this.localPlayerId || wave.targetId === this.localPlayerId) {
          this.archiveBattleSummary(wave);
        }
        continue;
      }

      const atkDoc = DOCTRINE_DEFS[attacker.doctrine ?? 'balanced'];
      const eliteSpeedMult = this.hasTech(attacker, 'elite_command') ? 1.18 : 1.0;
      const atkSpeedMult = (atkDoc?.speedMult ?? 1.0) * eliteSpeedMult;
      const attackerCapIntact = this.isCapitalIntact(attacker);
      const atkHospCount = wave.attackerId > 0 && wave.attackerId < MAX_NATION_SLOTS ? this.hospitalCounts[wave.attackerId] : 0;
      const atkMedevacRate = Math.min(0.32, atkHospCount * 0.11);
      const maxStepForWave = attacker.isPlayer ? 10 : aiMaxStep;
      const stepsBudget = Math.max(
        1,
        Math.min(maxStepForWave, Math.floor((3.6 + wave.troopsRemaining / 4500) * dt * 8.4 * atkSpeedMult))
      );
      let stepsTaken = 0;
      let sumCapX = 0;
      let sumCapY = 0;

      while (stepsTaken < stepsBudget && head < wave.frontier.length && wave.troopsRemaining > 0) {
        const avail = wave.frontier.length - head;
        const windowEnd = head + (avail < 14 ? avail : 14);
        let bestPick = head;
        let bestScore = Infinity;
        let bestFriendly = 0;
        for (let i = head; i < windowEnd; i++) {
          const cIdx = wave.frontier[i];
          const cx = cIdx % this.gridW;
          const cy = (cIdx - cx) / this.gridW;
          let friendlyNeighbors = 0;
          if (cx > 0 && owners[cIdx - 1] === wave.attackerId) friendlyNeighbors++;
          if (cx < this.gridW - 1 && owners[cIdx + 1] === wave.attackerId) friendlyNeighbors++;
          if (cy > 0 && owners[cIdx - this.gridW] === wave.attackerId) friendlyNeighbors++;
          if (cy < this.gridH - 1 && owners[cIdx + this.gridW] === wave.attackerId) friendlyNeighbors++;
          const dx = cx - wave.targetX;
          const dy = cy - wave.targetY;
          const distSq = dx * dx + dy * dy;
          const tCell = this.map.terrain[cIdx];
          // Natural warfare flows around sheer mountains into plains/valleys/coasts first!
          const terrainPenalty = tCell === TerrainType.Mountain ? 34 : tCell === TerrainType.Highlands ? 9 : 0;
          const coastBonus = this.map.isCoast[cIdx] === 1 ? -3 : 0;
          const reclaimBonus =
            wave.targetId > 0 && this.lastTakenFromGrid[cIdx] === wave.attackerId ? -14 : 0;
          const score =
            distSq * 0.009 - friendlyNeighbors * 7.5 + terrainPenalty + coastBonus + reclaimBonus;
          if (score < bestScore) {
            bestScore = score;
            bestPick = i;
            bestFriendly = friendlyNeighbors;
          }
        }

        const cellIdx = wave.frontier[bestPick];
        wave.frontier[bestPick] = wave.frontier[head];
        head++;

        const currentOwner = owners[cellIdx];
        if (
          currentOwner === wave.attackerId ||
          this.areDiplomaticFriends(wave.attackerId, currentOwner) ||
          this.getTruceRemaining(wave.attackerId, currentOwner) > 0
        ) {
          continue;
        }

        const gx = cellIdx % this.gridW;
        const gy = (cellIdx - gx) / this.gridW;
        const terrain = this.map.terrain[cellIdx] as TerrainType;
        if (terrain < TerrainType.Plains) continue;

        const defender = currentOwner > 0 ? this.getNation(currentOwner) : undefined;
        const defenderDensity = defender && defender.tilesCount > 0 ? defender.troops / defender.tilesCount : 0;

        let hasDefense = false;
        let hasRadarAura = false;
        let hasBunkerAura = false;
        let hasArtilleryAura = false;
        if (currentOwner > 0) {
          const defs = defenseByOwner[currentOwner];
          if (defs) {
            for (let di = 0; di < defs.length; di++) {
              const d = defs[di];
              if ((d.x - gx) * (d.x - gx) + (d.y - gy) * (d.y - gy) <= 14 * 14) {
                hasDefense = true;
                break;
              }
            }
          }
          const rads = radarByOwner[currentOwner];
          if (rads) {
            for (let ri = 0; ri < rads.length; ri++) {
              const r = rads[ri];
              if ((r.x - gx) * (r.x - gx) + (r.y - gy) * (r.y - gy) <= 24 * 24) {
                hasRadarAura = true;
                break;
              }
            }
          }
          const bunks = bunkerByOwner[currentOwner];
          if (bunks) {
            for (let bi = 0; bi < bunks.length; bi++) {
              const bk = bunks[bi];
              if ((bk.x - gx) * (bk.x - gx) + (bk.y - gy) * (bk.y - gy) <= 16 * 16) {
                hasBunkerAura = true;
                break;
              }
            }
          }
          const arts = artilleryByOwner[currentOwner];
          if (arts) {
            for (let ai = 0; ai < arts.length; ai++) {
              const ar = arts[ai];
              if ((ar.x - gx) * (ar.x - gx) + (ar.y - gy) * (ar.y - gy) <= 28 * 28) {
                hasArtilleryAura = true;
                break;
              }
            }
          }
        }

        const defenderIsTraitor = !!defender && defender.traitorUntil > this.simTime;
        const inFallout = this.falloutGrid[cellIdx] > 0;
        const isReclaimingOwn = currentOwner > 0 && this.lastTakenFromGrid[cellIdx] === wave.attackerId;
        const hasCapitalAura =
          !!defender &&
          defender.capitalX >= 0 &&
          (defender.capitalX - gx) * (defender.capitalX - gx) +
            (defender.capitalY - gy) * (defender.capitalY - gy) <=
            CAPITAL_AURA_RADIUS * CAPITAL_AURA_RADIUS &&
          owners[defender.capitalY * this.gridW + defender.capitalX] === currentOwner;

        const cellProvId = this.provinceGrid[cellIdx];
        const defenderControlsProvince =
          currentOwner > 0 && cellProvId > 0 && this.provinceController[cellProvId] === currentOwner;

        const supplyRefX = attacker.capitalX >= 0 ? attacker.capitalX : attacker.centroidX;
        const supplyRefY = attacker.capitalY >= 0 ? attacker.capitalY : attacker.centroidY;
        let supplyDistancePenalty = 0;
        if (attacker.tilesCount > 80 && supplyRefX >= 0) {
          const sdx = gx - supplyRefX;
          const sdy = gy - supplyRefY;
          const sDistSq = sdx * sdx + sdy * sdy;
          if (sDistSq > 190 * 190) {
            supplyDistancePenalty = (Math.sqrt(sDistSq) - 190) / 520;
          }
        }

        // Track battle blocking factors for Live Battle Report HUD
        let bMask = wave.blockerMask ?? 0;
        if (hasDefense) bMask |= BLOCKER_DEFENSE;
        if (hasBunkerAura) bMask |= BLOCKER_BUNKER;
        if (hasArtilleryAura) bMask |= BLOCKER_ARTILLERY;
        if (hasRadarAura) bMask |= BLOCKER_RADAR;
        if (hasCapitalAura) bMask |= BLOCKER_CAPITAL;
        if (terrain >= TerrainType.Highlands) bMask |= BLOCKER_TERRAIN;
        if (defender?.doctrine === 'trench') bMask |= BLOCKER_DOCTRINE;
        if (supplyDistancePenalty > 0.08) bMask |= BLOCKER_SUPPLY;
        wave.blockerMask = bMask;

        const supplyTechRelief = this.hasTech(attacker, 'supply_chain') ? 0.65 : 1.0;
        const baseCost = calculateTileCaptureCost({
          terrain,
          isNeutral: currentOwner === 0,
          defenderDensity,
          hasDefensePost: hasDefense,
          hasRadarAura,
          hasBunkerAura,
          hasCapitalAura,
          hasArtilleryAura,
          defenderControlsProvince,
          defenderIsTraitor,
          inFallout,
          isReclaimingOwn,
          surroundingAttackers: bestFriendly,
          supplyDistancePenalty: supplyDistancePenalty * supplyTechRelief,
          attackerAcademiesCount:
            wave.attackerId > 0 && wave.attackerId < MAX_NATION_SLOTS ? this.academyCounts[wave.attackerId] : 0,
          attackerUniversitiesCount:
            wave.attackerId > 0 && wave.attackerId < MAX_NATION_SLOTS ? this.universityCounts[wave.attackerId] : 0,
          attackerLogisticsCount:
            wave.attackerId > 0 && wave.attackerId < MAX_NATION_SLOTS ? this.logisticsCounts[wave.attackerId] : 0,
          attackerArsenalsCount:
            wave.attackerId > 0 && wave.attackerId < MAX_NATION_SLOTS ? this.arsenalCounts[wave.attackerId] : 0,
          attackerAirbasesCount:
            wave.attackerId > 0 && wave.attackerId < MAX_NATION_SLOTS ? this.airbaseCounts[wave.attackerId] : 0,
          attackerDoctrine: attacker.doctrine ?? 'balanced',
          defenderDoctrine: defender?.doctrine ?? 'balanced',
          attackerCapitalIntact: attackerCapIntact,
          defenderCapitalIntact: defender ? this.isCapitalIntact(defender) : true,
        });
        const atkTraitMult = this.getTraitDef(attacker).attackMult;
        const atkMobMult = this.isDecreeActive(attacker, 'mobilization') ? 0.9 : 1.0;
        const defAegisMult = defender && this.hasTech(defender, 'aegis_shield') ? 1.18 : 1.0;
        const provFortMult =
          currentOwner > 0 && cellProvId > 0 ? 1 + (this.provinceFortLv[cellProvId] ?? 0) * 0.16 : 1.0;
        const provUnrestRelief =
          currentOwner > 0 && cellProvId > 0
            ? Math.max(0.76, 1 - (this.provinceUnrest[cellProvId] ?? 0) * 0.0024)
            : 1.0;
        const atkGenLv = attacker.advisors?.general?.level ?? 0;
        const atkLegacyMult = (attacker.legacies ?? []).includes('citizen_army') ? 1.08 : 1.0;
        const atkGovMult = attacker.government === 'junta' ? 1.1 : attacker.government === 'empire' ? 1.05 : 1.0;
        const atkLawMult = wave.attackerId < MAX_NATION_SLOTS ? this.nationLawAtkMult[wave.attackerId] : 1.0;
        const atkFieldGenMult = wave.attackerId < MAX_NATION_SLOTS ? this.nationGenAtkMult[wave.attackerId] : 1.0;
        const defGenLv = defender?.advisors?.general?.level ?? 0;
        const defLawMult = currentOwner > 0 && currentOwner < MAX_NATION_SLOTS ? this.nationLawDefMult[currentOwner] : 1.0;
        const defFieldGenMult = currentOwner > 0 && currentOwner < MAX_NATION_SLOTS ? this.nationGenDefMult[currentOwner] : 1.0;
        const defFortStateMult = defender && (defender.legacies ?? []).includes('fortress_state') ? 1.14 : 1.0;
        const atkClaimMult = currentOwner > 0 && this.hasClaimOn(wave.attackerId, currentOwner) ? 0.84 : 1.0;
        const zombieAtkMult = attacker.isZombie ? 1.18 : 1.0;
        const zombieDefMult = defender?.isZombie ? 1.15 : 1.0;
        const offPower = Math.max(
          0.75,
          atkTraitMult *
            (1 + atkGenLv * 0.06) *
            atkLegacyMult *
            atkGovMult *
            atkLawMult *
            atkFieldGenMult *
            zombieAtkMult
        );
        const defPower =
          defAegisMult *
          provFortMult *
          provUnrestRelief *
          (1 + defGenLv * 0.05) *
          defFortStateMult *
          defLawMult *
          defFieldGenMult *
          zombieDefMult;
        const cost = (baseCost * defPower * atkMobMult * atkClaimMult) / offPower;

        if (wave.troopsRemaining < cost) {
          wave.attackerLosses = (wave.attackerLosses ?? 0) + wave.troopsRemaining;
          wave.troopsRemaining = 0;
          break;
        }

        wave.troopsRemaining -= cost;
        const netLoss = cost * (1 - atkMedevacRate);
        if (atkMedevacRate > 0) {
          attacker.troops = Math.min(attacker.maxPop * 1.15, attacker.troops + cost * atkMedevacRate);
        }
        wave.attackerLosses = (wave.attackerLosses ?? 0) + netLoss;
        wave.tilesCaptured = (wave.tilesCaptured ?? 0) + 1;

        this.setTileOwner(cellIdx, gx, gy, wave.attackerId);
        attacker.tilesCount++;
        this.updateTileAndNeighborsPixels(cellIdx);
        anyPixelChanged = true;

        if (attacker.isPlayer) sfx.playCaptureTick();

        if (defender) {
          defender.tilesCount = Math.max(0, defender.tilesCount - 1);
          this.nationSumX[currentOwner] = Math.max(0, this.nationSumX[currentOwner] - gx);
          this.nationSumY[currentOwner] = Math.max(0, this.nationSumY[currentOwner] - gy);
          const defHosp = currentOwner < MAX_NATION_SLOTS ? this.hospitalCounts[currentOwner] : 0;
          const defMedevac = Math.min(0.28, defHosp * 0.09);
          const defLoss = cost * 0.45 * (1 - defMedevac);
          defender.troops = Math.max(0, defender.troops - defLoss);
          wave.defenderLosses = (wave.defenderLosses ?? 0) + defLoss;
          wave.defenderCommittedTroops = Math.max(
            wave.defenderCommittedTroops ?? 0,
            Math.round((wave.defenderLosses ?? 0) + defender.troops * 0.14)
          );
          this.recordWarExchange(wave.attackerId, currentOwner, netLoss, defLoss, 1, false);
          const obList = ownerBuildings[currentOwner];
          if (obList) {
            for (let bi = 0; bi < obList.length; bi++) {
              const b = obList[bi];
              if (!b || b.hp <= 0 || handledBuildingIds.has(b.id) || destroyedBuildingIds.has(b.id)) continue;
              const bdx = b.x - gx;
              const bdy = b.y - gy;
              if (bdx * bdx + bdy * bdy < 2.25) {
                handledBuildingIds.add(b.id);
                if (this.handleBuildingConquest(b, attacker, defender)) {
                  destroyedBuildingIds.add(b.id);
                }
              }
            }
          }
          if (defender.tilesCount <= 0 && defender.alive) {
            this.eliminateNation(defender, attacker);
          } else if (gx === defender.capitalX && gy === defender.capitalY) {
            this.handleCapitalCapture(defender, attacker, gx, gy);
          }
        }

        if (gx > 0) {
          const nIdx = cellIdx - 1;
          if (
            !wave.visited.has(nIdx) &&
            this.map.terrain[nIdx] >= TerrainType.Plains &&
            owners[nIdx] === wave.targetId
          ) {
            wave.visited.add(nIdx);
            wave.frontier.push(nIdx);
          }
        }
        if (gx < this.gridW - 1) {
          const nIdx = cellIdx + 1;
          if (
            !wave.visited.has(nIdx) &&
            this.map.terrain[nIdx] >= TerrainType.Plains &&
            owners[nIdx] === wave.targetId
          ) {
            wave.visited.add(nIdx);
            wave.frontier.push(nIdx);
          }
        }
        if (gy > 0) {
          const nIdx = cellIdx - this.gridW;
          if (
            !wave.visited.has(nIdx) &&
            this.map.terrain[nIdx] >= TerrainType.Plains &&
            owners[nIdx] === wave.targetId
          ) {
            wave.visited.add(nIdx);
            wave.frontier.push(nIdx);
          }
        }
        if (gy < this.gridH - 1) {
          const nIdx = cellIdx + this.gridW;
          if (
            !wave.visited.has(nIdx) &&
            this.map.terrain[nIdx] >= TerrainType.Plains &&
            owners[nIdx] === wave.targetId
          ) {
            wave.visited.add(nIdx);
            wave.frontier.push(nIdx);
          }
        }
        stepsTaken++;
        sumCapX += gx;
        sumCapY += gy;
      }

      if (stepsTaken > 0) {
        // Track capture centroid along the LOCKED initial invasion axis so arrow never wobbles, flips, or snaps
        const meanCapX = sumCapX / stepsTaken;
        const meanCapY = sumCapY / stepsTaken;
        const curOx = wave.arrowOriginX ?? wave.originX ?? meanCapX;
        const curOy = wave.arrowOriginY ?? wave.originY ?? meanCapY;
        const curTx = wave.arrowTipX ?? wave.targetX;
        const curTy = wave.arrowTipY ?? wave.targetY;

        let ldx = wave.arrowDirX ?? 0;
        let ldy = wave.arrowDirY ?? 0;
        if (ldx === 0 && ldy === 0) {
          const sx = curTx - curOx;
          const sy = curTy - curOy;
          const sl = Math.max(1, Math.hypot(sx, sy));
          ldx = sx / sl;
          ldy = sy / sl;
          wave.arrowDirX = ldx;
          wave.arrowDirY = ldy;
        }

        const fixedSpan = Math.max(8, Math.min(16, wave.arrowSpanLen ?? Math.hypot(curTx - curOx, curTy - curOy)));
        wave.arrowSpanLen = fixedSpan;

        // Forward projection only: advance origin slightly behind the moving capture front, never backwards
        const frontOffset = (meanCapX - curOx) * ldx + (meanCapY - curOy) * ldy;
        const targetAdvance = frontOffset - 2.6;
        if (targetAdvance > 0.25) {
          const stepAdv = Math.min(0.95, targetAdvance * 0.08);
          const nextOx = Math.max(1, Math.min(this.gridW - 2, curOx + ldx * stepAdv));
          const nextOy = Math.max(1, Math.min(this.gridH - 2, curOy + ldy * stepAdv));
          const nextTx = Math.max(1, Math.min(this.gridW - 2, nextOx + ldx * fixedSpan));
          const nextTy = Math.max(1, Math.min(this.gridH - 2, nextOy + ldy * fixedSpan));
          const sign = ((wave.attackerId + wave.targetId) & 1) === 0 ? 1 : -1;
          const arch = Math.min(2.2, fixedSpan * 0.07) * sign;

          wave.arrowOriginX = nextOx;
          wave.arrowOriginY = nextOy;
          wave.arrowTipX = nextTx;
          wave.arrowTipY = nextTy;
          wave.arrowMidX = (nextOx + nextTx) * 0.5 - ldy * arch;
          wave.arrowMidY = (nextOy + nextTy) * 0.5 + ldx * arch;
        }
      }

      if (head > 256 && head * 2 >= wave.frontier.length) {
        wave.frontier = wave.frontier.slice(head);
        head = 0;
      }
      wave.frontierHead = head;

      if (wave.troopsRemaining > 15 && head < wave.frontier.length) {
        kept.push(wave);
      } else {
        if (wave.troopsRemaining > 0 && attacker.alive) {
          attacker.troops += Math.floor(wave.troopsRemaining * 0.5);
        }
        if (wave.attackerId === this.localPlayerId || wave.targetId === this.localPlayerId) {
          this.archiveBattleSummary(wave);
        }
      }
    }
    this.attacks = kept;
    if (destroyedBuildingIds.size > 0) {
      this.buildings = this.buildings.filter((b) => !destroyedBuildingIds.has(b.id));
    }
    if (anyPixelChanged) this.pixelVersion++;
  }

  private updateCombatUnits(dt: number) {
    if (this.combatUnits.length === 0) return;
    const surviving: CombatUnit[] = [];
    let anyPixelChanged = false;

    for (let i = 0; i < this.combatUnits.length; i++) {
      const u = this.combatUnits[i];
      const owner = this.getNation(u.ownerId);
      u.age += dt;
      if (!owner || !owner.alive || u.hp <= 0 || u.age >= u.maxAge) continue;
      u.cooldown = Math.max(0, u.cooldown - dt);

      const nextX = u.x + u.vx * dt;
      const nextY = u.y + u.vy * dt;
      const gx = Math.max(0, Math.min(this.gridW - 1, Math.round(nextX)));
      const gy = Math.max(0, Math.min(this.gridH - 1, Math.round(nextY)));
      const idx = gy * this.gridW + gx;
      const terrain = this.map.terrain[idx] as TerrainType;

      if (u.kind === 'infantry') {
        if (terrain <= TerrainType.CoastalWater || terrain === TerrainType.Mountain) {
          continue;
        }
        u.x = nextX;
        u.y = nextY;
        const tileOwner = this.ownerGrid[idx];
        if (
          tileOwner !== u.ownerId &&
          !this.areDiplomaticFriends(u.ownerId, tileOwner) &&
          this.getTruceRemaining(u.ownerId, tileOwner) <= 0
        ) {
          this.setTileOwner(idx, gx, gy, u.ownerId);
          owner.tilesCount++;
          this.updateTileAndNeighborsPixels(idx);
          anyPixelChanged = true;
          if (tileOwner > 0) {
            const dNation = this.getNation(tileOwner);
            if (dNation) {
              this.captureEnemyBuildingsNearTile(gx, gy, owner, tileOwner);
              dNation.tilesCount = Math.max(0, dNation.tilesCount - 1);
              this.nationSumX[tileOwner] = Math.max(0, this.nationSumX[tileOwner] - gx);
              this.nationSumY[tileOwner] = Math.max(0, this.nationSumY[tileOwner] - gy);
              dNation.troops = Math.max(0, dNation.troops - 18);
              if (dNation.tilesCount <= 0 && dNation.alive) {
                this.eliminateNation(dNation, owner);
              } else if (gx === dNation.capitalX && gy === dNation.capitalY) {
                this.handleCapitalCapture(dNation, owner, gx, gy);
              }
            }
            u.hp -= 16;
          } else {
            u.hp -= 6;
          }
          if (u.cooldown <= 0) {
            u.cooldown = 0.65;
            if (this.effects.length < 100) {
              this.effects.push({
                id: this.getId(),
                kind: 'cannon',
                x: u.x,
                y: u.y,
                tx: gx + (u.vx >= 0 ? 3 : -3),
                ty: gy + (u.vy >= 0 ? 3 : -3),
                age: 0,
                duration: 0.16,
                radius: 1.5,
                color: '#fef08a',
              });
            }
          }
        }
      } else if (u.kind === 'artillery') {
        const distToTarget = Math.hypot(u.targetX - u.x, u.targetY - u.y);
        if (distToTarget > 26 && terrain >= TerrainType.Plains && terrain !== TerrainType.Mountain) {
          u.x = nextX;
          u.y = nextY;
        }
        // Self-propelled howitzer shells enemy frontlines & enemy tanks from behind lines!
        if (u.cooldown <= 0 && distToTarget <= 46) {
          u.cooldown = 2.45;
          const sx = Math.max(0, Math.min(this.gridW - 1, Math.round(u.targetX + (this.rng() - 0.5) * 6)));
          const sy = Math.max(0, Math.min(this.gridH - 1, Math.round(u.targetY + (this.rng() - 0.5) * 6)));
          const sOwner = this.ownerGrid[sy * this.gridW + sx];
          if (
            sOwner > 0 &&
            sOwner !== u.ownerId &&
            !this.areDiplomaticFriends(u.ownerId, sOwner) &&
            this.getTruceRemaining(u.ownerId, sOwner) <= 0
          ) {
            const enemy = this.getNation(sOwner);
            if (enemy) {
              enemy.troops = Math.max(0, enemy.troops - u.power * 2.1);
            }
          }
          if (this.effects.length < 100) {
            this.effects.push({
              id: this.getId(),
              kind: 'artillery_shell',
              x: u.x,
              y: u.y,
              tx: sx,
              ty: sy,
              age: 0,
              duration: 0.34,
              radius: 3,
              color: '#fb923c',
            });
          }
          u.hp -= 14;
        }
      } else if (u.kind === 'tank') {
        if (terrain <= TerrainType.CoastalWater || terrain === TerrainType.Mountain) {
          // Tank hits ocean or peak -> terminates spearhead
          continue;
        }
        u.x = nextX;
        u.y = nextY;

        // Tank claims tiles directly along its armored spearhead path!
        const tileOwner = this.ownerGrid[idx];
        if (
          tileOwner !== u.ownerId &&
          !this.areDiplomaticFriends(u.ownerId, tileOwner) &&
          this.getTruceRemaining(u.ownerId, tileOwner) <= 0
        ) {
          const def = tileOwner > 0 ? this.getNation(tileOwner) : undefined;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const cx = gx + dx;
              const cy = gy + dy;
              if (cx < 0 || cx >= this.gridW || cy < 0 || cy >= this.gridH) continue;
              const cIdx = cy * this.gridW + cx;
              if (this.map.terrain[cIdx] < TerrainType.Plains) continue;
              const o = this.ownerGrid[cIdx];
              if (
                o !== u.ownerId &&
                !this.areDiplomaticFriends(u.ownerId, o) &&
                this.getTruceRemaining(u.ownerId, o) <= 0
              ) {
                this.setTileOwner(cIdx, cx, cy, u.ownerId);
                owner.tilesCount++;
                this.updateTileAndNeighborsPixels(cIdx);
                anyPixelChanged = true;
                if (o > 0) {
                  const dNation = this.getNation(o);
                  if (dNation) {
                    this.captureEnemyBuildingsNearTile(cx, cy, owner, o);
                    dNation.tilesCount = Math.max(0, dNation.tilesCount - 1);
                    this.nationSumX[o] = Math.max(0, this.nationSumX[o] - cx);
                    this.nationSumY[o] = Math.max(0, this.nationSumY[o] - cy);
                    dNation.troops = Math.max(0, dNation.troops - 28);
                    if (dNation.tilesCount <= 0 && dNation.alive) {
                      this.eliminateNation(dNation, owner);
                    } else if (cx === dNation.capitalX && cy === dNation.capitalY) {
                      this.handleCapitalCapture(dNation, owner, cx, cy);
                    }
                  }
                }
              }
            }
          }
          u.hp -= def ? 22 : 10;
          if (u.cooldown <= 0) {
            u.cooldown = 0.5;
            if (this.effects.length < 100) {
              this.effects.push({
                id: this.getId(),
                kind: 'capture_spark',
                x: gx,
                y: gy,
                age: 0,
                duration: 0.3,
                radius: 4,
                color: '#fb923c',
              });
            }
          }
        }
      } else {
        // Helicopter & Bomber fly freely over water & mountains
        u.x = nextX;
        u.y = nextY;

        if (u.kind === 'helicopter' && u.cooldown <= 0) {
          const tileOwner = this.ownerGrid[idx];
          if (
            terrain >= TerrainType.Plains &&
            tileOwner > 0 &&
            tileOwner !== u.ownerId &&
            !this.areDiplomaticFriends(u.ownerId, tileOwner) &&
            this.getTruceRemaining(u.ownerId, tileOwner) <= 0
          ) {
            u.cooldown = 0.9;
            const enemy = this.getNation(tileOwner);
            if (enemy) {
              enemy.troops = Math.max(0, enemy.troops - u.power * 2.2);
              if (this.effects.length < 100) {
                this.effects.push({
                  id: this.getId(),
                  kind: 'cannon',
                  x: u.x,
                  y: u.y,
                  tx: gx + (this.rng() - 0.5) * 4,
                  ty: gy + (this.rng() - 0.5) * 4,
                  age: 0,
                  duration: 0.2,
                  radius: 2,
                  color: '#facc15',
                });
              }
            }
          }
        }
      }

      const distLeft = Math.hypot(u.x - u.targetX, u.y - u.targetY);
      if (distLeft < 3.5 && u.kind !== 'artillery') {
        if (u.kind === 'bomber') {
          this.detonateTacticalStrike(u, gx, gy, 7, owner);
          continue;
        }
        if (u.kind === 'helicopter') {
          this.detonateTacticalStrike(u, gx, gy, 3, owner);
          continue;
        }
        continue;
      }

      if (u.hp > 0 && u.x >= 0 && u.x < this.gridW && u.y >= 0 && u.y < this.gridH) {
        surviving.push(u);
      }
    }

    this.combatUnits = surviving;
    if (anyPixelChanged) this.pixelVersion++;
  }

  private detonateTacticalStrike(u: CombatUnit, gx: number, gy: number, radius: number, owner: Nation) {
    if (this.effects.length < 100) {
      this.effects.push({
        id: this.getId(),
        kind: 'explosion',
        x: gx,
        y: gy,
        age: 0,
        duration: 0.55,
        radius,
        color: '#f97316',
      });
    }
    const r2 = radius * radius;
    const targetOwner = this.ownerGrid[gy * this.gridW + gx];
    if (
      targetOwner > 0 &&
      targetOwner !== owner.id &&
      !this.areDiplomaticFriends(owner.id, targetOwner) &&
      this.getTruceRemaining(owner.id, targetOwner) <= 0
    ) {
      const def = this.getNation(targetOwner);
      if (def) {
        def.troops = Math.max(0, def.troops - (u.kind === 'bomber' ? 1850 : 650));
      }
    }
    // Damage enemy defense fortifications near target; air-assault helicopter captures small landing pocket!
    if (u.kind === 'bomber') {
      this.buildings = this.buildings.filter((b) => {
        if (b.ownerId === owner.id || this.areDiplomaticFriends(owner.id, b.ownerId)) return true;
        const d2 = (b.x - gx) * (b.x - gx) + (b.y - gy) * (b.y - gy);
        if (d2 <= r2 && (b.type === 'defense' || b.type === 'barracks' || b.type === 'factory')) {
          b.hp -= 65;
          return b.hp > 0;
        }
        return true;
      });
    } else if (u.kind === 'helicopter') {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const cx = gx + dx;
          const cy = gy + dy;
          if (cx < 0 || cx >= this.gridW || cy < 0 || cy >= this.gridH) continue;
          const idx = cy * this.gridW + cx;
          if (this.map.terrain[idx] < TerrainType.Plains) continue;
          const o = this.ownerGrid[idx];
          if (o !== owner.id && !this.areDiplomaticFriends(owner.id, o) && this.getTruceRemaining(owner.id, o) <= 0) {
            this.setTileOwner(idx, cx, cy, owner.id);
            owner.tilesCount++;
            this.updateTileAndNeighborsPixels(idx);
            if (o > 0) {
              const d = this.getNation(o);
              if (d) {
                this.captureEnemyBuildingsNearTile(cx, cy, owner, o);
                d.tilesCount = Math.max(0, d.tilesCount - 1);
                this.nationSumX[o] = Math.max(0, this.nationSumX[o] - cx);
                this.nationSumY[o] = Math.max(0, this.nationSumY[o] - cy);
                if (d.tilesCount <= 0 && d.alive) {
                  this.eliminateNation(d, owner);
                } else if (cx === d.capitalX && cy === d.capitalY) {
                  this.handleCapitalCapture(d, owner, cx, cy);
                }
              }
            }
          }
        }
      }
      this.pixelVersion++;
    }
  }

  private eliminateNation(victim: Nation, conqueror: Nation) {
    victim.alive = false;
    victim.tilesCount = 0;
    victim.troops = 0;
    victim.vassalOf = null;
    victim.provincesCount = 0;
    victim.provinceGoldPerSec = 0;
    for (const other of this.nations) {
      if (other.vassalOf === victim.id) other.vassalOf = null;
    }
    this.buildings = this.buildings.filter((b) => b.ownerId !== victim.id);
    this.navalUnits = this.navalUnits.filter((u) => u.ownerId !== victim.id);
    if (conqueror.isPlayer) this.nationsConquered++;
    this.pushEvent(`${victim.name} ditaklukkan oleh ${conqueror.name}!`, 'war');
  }

  private updateNaval(dt: number) {
    const units = this.navalUnits;
    if (units.length === 0) return;

    const terrainGrid = this.map.terrain;
    const gridW = this.gridW;
    const gridH = this.gridH;
    const maxGx = gridW - 1;
    const maxGy = gridH - 1;

    const isWaterAt = (fx: number, fy: number): boolean => {
      const gx = fx < 0 ? 0 : fx > maxGx ? maxGx : Math.round(fx);
      const gy = fy < 0 ? 0 : fy > maxGy ? maxGy : Math.round(fy);
      return terrainGrid[gy * gridW + gx] <= TerrainType.CoastalWater;
    };

    const isSegmentWater = (x0: number, y0: number, x1: number, y1: number): boolean => {
      if (!isWaterAt(x1, y1)) return false;
      const dx = x1 - x0;
      const dy = y1 - y0;
      if (dx * dx + dy * dy > 0.56) {
        return isWaterAt(x0 + dx * 0.5, y0 + dy * 0.5);
      }
      return true;
    };

    const nudgeToOpenWater = (u: NavalUnit): boolean => {
      const cx = Math.max(0, Math.min(maxGx, Math.round(u.x)));
      const cy = Math.max(0, Math.min(maxGy, Math.round(u.y)));
      for (let r = 1; r <= 4; r++) {
        for (let dy = -r; dy <= r; dy++) {
          const y = cy + dy;
          if (y < 0 || y >= gridH) continue;
          const row = y * gridW;
          for (let dx = -r; dx <= r; dx++) {
            if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
            const x = cx + dx;
            if (x < 0 || x >= gridW) continue;
            if (terrainGrid[row + x] <= TerrainType.CoastalWater) {
              u.x = x;
              u.y = y;
              return true;
            }
          }
        }
      }
      return false;
    };

    const steerWaterUnit = (u: NavalUnit, desiredX: number, desiredY: number, speed: number): boolean => {
      const dx = desiredX - u.x;
      const dy = desiredY - u.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.25) return true;
      const stepDist = Math.min(d, speed * dt);
      const vx = (dx / d) * speed;
      const vy = (dy / d) * speed;
      const nextX = u.x + (dx / d) * stepDist;
      const nextY = u.y + (dy / d) * stepDist;
      if (isSegmentWater(u.x, u.y, nextX, nextY)) {
        u.vx = vx;
        u.vy = vy;
        u.x = nextX;
        u.y = nextY;
        return true;
      }
      // Slide smoothly along coastlines without crossing land or clipping 1px capes
      const baseAng = Math.atan2(dy, dx);
      for (let i = 0; i < STEER_ANGLES.length; i++) {
        const ang = baseAng + STEER_ANGLES[i];
        const cv = Math.cos(ang);
        const sv = Math.sin(ang);
        const tx = u.x + cv * stepDist;
        const ty = u.y + sv * stepDist;
        if (isSegmentWater(u.x, u.y, tx, ty)) {
          u.vx = cv * speed;
          u.vy = sv * speed;
          u.x = tx;
          u.y = ty;
          return true;
        }
      }
      // Narrow strait fallback: try a half-step in case full step hits the far bank
      const halfStep = stepDist * 0.5;
      if (halfStep >= 0.2) {
        for (let i = 0; i < STEER_ANGLES.length; i++) {
          const ang = baseAng + STEER_ANGLES[i];
          const cv = Math.cos(ang);
          const sv = Math.sin(ang);
          const tx = u.x + cv * halfStep;
          const ty = u.y + sv * halfStep;
          if (isWaterAt(tx, ty)) {
            u.vx = cv * speed;
            u.vy = sv * speed;
            u.x = tx;
            u.y = ty;
            return true;
          }
        }
      }
      return false;
    };

    const advanceWaypointIfReady = (u: NavalUnit, maxIdx: number, radiusSq: number): number => {
      const wps = u.waypoints;
      if (!wps || maxIdx <= 0) return 0;
      let wpIdx = u.waypointIndex ?? 0;
      if (wpIdx < maxIdx) {
        const wp = wps[wpIdx];
        const dxW = wp.x - u.x;
        const dyW = wp.y - u.y;
        const dSq = dxW * dxW + dyW * dyW;
        if (dSq < radiusSq) {
          wpIdx++;
          u.waypointIndex = wpIdx;
        } else if (wpIdx + 1 < wps.length) {
          // If the ship overshot a waypoint along a tight coast and can see the next waypoint cleanly, skip ahead
          const nwp = wps[wpIdx + 1];
          const ndx = nwp.x - u.x;
          const ndy = nwp.y - u.y;
          if (ndx * ndx + ndy * ndy < dSq && this.isLineAllWater(u.x, u.y, nwp.x, nwp.y)) {
            wpIdx++;
            u.waypointIndex = wpIdx;
          }
        }
      }
      return wpIdx;
    };

    const updateDisplacementProgress = (u: NavalUnit, goalX: number, goalY: number, moved: boolean): boolean => {
      const px = u.lastProgressX ?? u.x;
      const py = u.lastProgressY ?? u.y;
      const dispSq = (u.x - px) * (u.x - px) + (u.y - py) * (u.y - py);
      const curGoalDist = Math.hypot(goalX - u.x, goalY - u.y);
      const prevGoalDist = u.prevGoalDist ?? curGoalDist;
      const madeRealProgress = moved && (dispSq >= 4.0 || curGoalDist < prevGoalDist - 1.5);
      if (madeRealProgress) {
        u.lastProgressX = u.x;
        u.lastProgressY = u.y;
        u.prevGoalDist = curGoalDist;
        u.stuckTime = 0;
        return true;
      }
      u.stuckTime = (u.stuckTime ?? 0) + dt;
      return false;
    };

    const refundTransport = (u: NavalUnit, owner: Nation, msg?: string) => {
      if (u.troops > 0) {
        owner.troops += u.troops;
        u.troops = 0;
      }
      if (owner.isPlayer && msg) {
        this.pushEvent(msg, 'info');
      }
    };

    const totalLen = units.length;
    let writeIdx = 0;

    for (let i = 0; i < totalLen; i++) {
      const u = units[i];
      const owner = this.getNation(u.ownerId);
      if (!owner || !owner.alive || u.hp <= 0) continue;

      u.cooldown = Math.max(0, u.cooldown - dt);
      if (u.preyIgnoreTimer && u.preyIgnoreTimer > 0) {
        u.preyIgnoreTimer = Math.max(0, u.preyIgnoreTimer - dt);
      }

      if (u.kind === 'warship') {
        let prey: NavalUnit | null = null;
        let bestDistSq = 36 * 36;
        if (!u.preyIgnoreTimer || u.preyIgnoreTimer <= 0) {
          for (let j = 0; j < totalLen; j++) {
            const other = units[j];
            if (
              other.id !== u.id &&
              other.hp > 0 &&
              other.ownerId !== u.ownerId &&
              !this.areDiplomaticFriends(u.ownerId, other.ownerId) &&
              this.getTruceRemaining(u.ownerId, other.ownerId) <= 0
            ) {
              const odx = other.x - u.x;
              const ody = other.y - u.y;
              const dSq = odx * odx + ody * ody;
              if (dSq < bestDistSq) {
                bestDistSq = dSq;
                prey = other;
              }
            }
          }
        }

        if (prey) {
          if (bestDistSq > 64) {
            const chased = steerWaterUnit(u, prey.x, prey.y, 11.5);
            updateDisplacementProgress(u, prey.x, prey.y, chased);
            if ((u.stuckTime ?? 0) > 1.3) {
              // Drop unreachable prey behind a headland so warship resumes smooth patrol
              u.preyIgnoreTimer = 4.0;
              u.stuckTime = 0;
              u.waypoints = undefined;
              u.lastProgressX = u.x;
              u.lastProgressY = u.y;
              nudgeToOpenWater(u);
            }
          } else {
            u.stuckTime = 0;
          }
          if (bestDistSq <= 14.5 * 14.5 && u.cooldown <= 0) {
            u.cooldown = 1.2;
            prey.hp -= 40;
            if (prey.kind === 'transport') {
              prey.troops = Math.max(0, Math.floor(prey.troops * 0.72));
            }
            if (this.effects.length < 100) {
              this.effects.push({
                id: this.getId(),
                kind: 'cannon',
                x: u.x,
                y: u.y,
                tx: prey.x,
                ty: prey.y,
                age: 0,
                duration: 0.24,
                radius: 2,
                color: '#fbbf24',
              });
            }
            if (prey.hp <= 0 && prey.kind === 'trade') {
              owner.gold += Math.round(prey.goldPayload * 0.55);
            }
          }
        } else {
          const wpsLen = u.waypoints?.length ?? 0;
          const wpIdx = advanceWaypointIfReady(u, wpsLen, 25);
          const hasWp = u.waypoints && wpIdx < wpsLen;

          const tdx = u.targetX - u.x;
          const tdy = u.targetY - u.y;
          const needsNewPatrol = (!hasWp && tdx * tdx + tdy * tdy < 36) || (u.stuckTime ?? 0) > 1.4;
          if (needsNewPatrol) {
            if (!isWaterAt(u.x, u.y)) nudgeToOpenWater(u);
            const reg = this.getWaterRegionAt(u.x, u.y);
            let picked = false;
            for (let t = 0; t < 10; t++) {
              const ang = this.rng() * Math.PI * 2;
              const distP = (t < 6 ? 28 : 14) + this.rng() * (t < 6 ? 85 : 32);
              const px = Math.max(3, Math.min(gridW - 4, Math.round(u.x + Math.cos(ang) * distP)));
              const py = Math.max(3, Math.min(gridH - 4, Math.round(u.y + Math.sin(ang) * distP)));
              if (isWaterAt(px, py) && (reg === 0 || this.getWaterRegionAt(px, py) === reg)) {
                const newPath = this.findWaterPath(u.x, u.y, px, py);
                if (newPath && newPath.length > 0) {
                  u.waypoints = newPath;
                  u.waypointIndex = 0;
                  u.targetX = newPath[newPath.length - 1].x;
                  u.targetY = newPath[newPath.length - 1].y;
                  u.stuckTime = 0;
                  u.lastProgressX = u.x;
                  u.lastProgressY = u.y;
                  u.prevGoalDist = Math.hypot(u.targetX - u.x, u.targetY - u.y);
                  picked = true;
                  break;
                }
              }
            }
            if (!picked) {
              nudgeToOpenWater(u);
              u.stuckTime = 0;
            }
          }

          const curIdx = u.waypointIndex ?? 0;
          const activeGoalX = u.waypoints && curIdx < u.waypoints.length ? u.waypoints[curIdx].x : u.targetX;
          const activeGoalY = u.waypoints && curIdx < u.waypoints.length ? u.waypoints[curIdx].y : u.targetY;
          const moved = steerWaterUnit(u, activeGoalX, activeGoalY, 9.0);
          updateDisplacementProgress(u, u.targetX, u.targetY, moved);
          if (!moved) {
            nudgeToOpenWater(u);
          }
        }
      } else if (u.kind === 'trade') {
        const wpsLen = u.waypoints?.length ?? 0;
        const wpIdx = advanceWaypointIfReady(u, wpsLen, 25);
        const hasWp = u.waypoints && wpIdx < wpsLen;
        const goalX = hasWp ? u.waypoints![wpIdx].x : u.targetX;
        const goalY = hasWp ? u.waypoints![wpIdx].y : u.targetY;

        const moved = steerWaterUnit(u, goalX, goalY, 9.2);
        updateDisplacementProgress(u, u.targetX, u.targetY, moved);

        if ((u.stuckTime ?? 0) > 1.3) {
          const retries = u.stuckRetries ?? 0;
          nudgeToOpenWater(u);
          if (retries < 2) {
            const reroute = this.findWaterPath(u.x, u.y, u.targetX, u.targetY);
            if (reroute && reroute.length > 0) {
              u.waypoints = reroute;
              u.waypointIndex = 0;
              u.stuckTime = 0;
              u.stuckRetries = retries + 1;
              u.lastProgressX = u.x;
              u.lastProgressY = u.y;
              u.prevGoalDist = Math.hypot(u.targetX - u.x, u.targetY - u.y);
            } else {
              owner.gold += Math.round(u.goldPayload * 0.65);
              continue;
            }
          } else {
            owner.gold += Math.round(u.goldPayload * 0.65);
            continue;
          }
        }

        const tdx = u.x - u.targetX;
        const tdy = u.y - u.targetY;
        if (tdx * tdx + tdy * tdy < 42.25) {
          owner.gold += u.goldPayload;
          continue;
        }
      } else if (u.kind === 'transport') {
        const totalWps = u.waypoints?.length ?? 0;
        const wpIdx = advanceWaypointIfReady(u, Math.max(0, totalWps - 1), 25);
        const isFinalLandingLeg = !u.waypoints || wpIdx >= totalWps - 1;
        const hasWp = u.waypoints && wpIdx < totalWps;
        const goalX = hasWp ? u.waypoints![wpIdx].x : u.targetX;
        const goalY = hasWp ? u.waypoints![wpIdx].y : u.targetY;
        const speed = Math.max(14, Math.hypot(u.vx, u.vy));

        if (!isFinalLandingLeg) {
          // Ocean transit: NEVER walk across continents or oscillate endlessly on shorelines!
          const moved = steerWaterUnit(u, goalX, goalY, speed);
          updateDisplacementProgress(u, u.targetX, u.targetY, moved);
          if (!moved) {
            nudgeToOpenWater(u);
          }

          if ((u.stuckTime ?? 0) > 1.05) {
            const curGx = Math.max(0, Math.min(maxGx, Math.round(u.x)));
            const curGy = Math.max(0, Math.min(maxGy, Math.round(u.y)));
            const distGoal = Math.hypot(u.targetX - u.x, u.targetY - u.y);
            if (distGoal <= 24) {
              const snapped = this.findNearestLandTarget(u.ownerId, curGx, curGy, 24);
              if (snapped) {
                this.establishBeachhead(u, snapped.x, snapped.y);
                continue;
              }
            }

            const retries = u.stuckRetries ?? 0;
            nudgeToOpenWater(u);
            if (retries < 4) {
              const reroute = this.findWaterPath(u.x, u.y, u.targetX, u.targetY);
              if (reroute && reroute.length > 0) {
                const lastPt = reroute[reroute.length - 1];
                if (lastPt.x !== u.targetX || lastPt.y !== u.targetY) {
                  reroute.push({ x: u.targetX, y: u.targetY });
                }
                u.waypoints = reroute;
                u.waypointIndex = 0;
                u.stuckTime = 0;
                u.stuckRetries = retries + 1;
                u.lastProgressX = u.x;
                u.lastProgressY = u.y;
                u.prevGoalDist = Math.hypot(u.targetX - u.x, u.targetY - u.y);
              } else {
                const fallbackBeach = this.findNearestLandTarget(u.ownerId, curGx, curGy, 22);
                if (fallbackBeach) {
                  this.establishBeachhead(u, fallbackBeach.x, fallbackBeach.y);
                } else {
                  refundTransport(u, owner, 'Rute laut terhalang — pasukan kapal kembali ke markas.');
                }
                continue;
              }
            } else {
              const fallbackBeach = this.findNearestLandTarget(u.ownerId, curGx, curGy, 22);
              if (fallbackBeach) {
                this.establishBeachhead(u, fallbackBeach.x, fallbackBeach.y);
              } else {
                refundTransport(u, owner, 'Armada dialihkan kembali karena garis pantai tertutup.');
              }
              continue;
            }
          }
        } else {
          // Final coastal landing leg onto valid hostile/neutral beach (zero inland clipping, zero loops!)
          const tgtGx = Math.max(0, Math.min(maxGx, Math.round(u.targetX)));
          const tgtGy = Math.max(0, Math.min(maxGy, Math.round(u.targetY)));
          const tgtOwner = this.ownerGrid[tgtGy * gridW + tgtGx];
          const targetInvalidNow =
            tgtOwner > 0 &&
            (tgtOwner === u.ownerId ||
              this.areDiplomaticFriends(u.ownerId, tgtOwner) ||
              this.getTruceRemaining(u.ownerId, tgtOwner) > 0);

          if (targetInvalidNow) {
            const alt = this.findNearestLandTarget(u.ownerId, tgtGx, tgtGy, 10);
            if (alt) {
              u.targetX = alt.x;
              u.targetY = alt.y;
            } else {
              refundTransport(u, owner, 'Target laut kini damai/sekutu — pasukan ditarik kembali.');
              continue;
            }
          }

          u.landFallbackTime = (u.landFallbackTime ?? 0) + dt;
          const dx = u.targetX - u.x;
          const dy = u.targetY - u.y;
          const distLeft = Math.hypot(dx, dy);
          const stepDist = Math.min(Math.max(0.5, distLeft), speed * dt);
          const invD = 1 / Math.max(0.5, distLeft);
          const nextX = u.x + dx * invD * stepDist;
          const nextY = u.y + dy * invD * stepDist;
          const ngx = Math.max(0, Math.min(maxGx, Math.round(nextX)));
          const ngy = Math.max(0, Math.min(maxGy, Math.round(nextY)));
          const nIdx = ngy * gridW + ngx;
          const nextTerrain = terrainGrid[nIdx];
          const nextOwner = this.ownerGrid[nIdx];

          const nextIsHostileOrNeutral =
            nextTerrain >= TerrainType.Plains &&
            nextOwner !== u.ownerId &&
            !this.areDiplomaticFriends(u.ownerId, nextOwner) &&
            this.getTruceRemaining(u.ownerId, nextOwner) <= 0;

          let moved = false;
          if (nextTerrain <= TerrainType.CoastalWater) {
            u.vx = dx * invD * speed;
            u.vy = dy * invD * speed;
            u.x = nextX;
            u.y = nextY;
            moved = true;
          } else if (nextIsHostileOrNeutral && (nextOwner === 0 || distLeft < 52 || this.map.isCoast[nIdx] === 1)) {
            this.establishBeachhead(u, ngx, ngy);
            continue;
          } else {
            // Friendly/allied/truce peninsula in front of target beach: steer around it in water!
            moved = steerWaterUnit(u, u.targetX, u.targetY, speed);
            if (!moved) {
              nudgeToOpenWater(u);
            }
          }

          updateDisplacementProgress(u, u.targetX, u.targetY, moved);

          const curGx = Math.max(0, Math.min(maxGx, Math.round(u.x)));
          const curGy = Math.max(0, Math.min(maxGy, Math.round(u.y)));
          const curIdx = curGy * gridW + curGx;
          const curTerrain = terrainGrid[curIdx];
          const curOwner = this.ownerGrid[curIdx];
          const curDistLeft = Math.hypot(u.x - u.targetX, u.y - u.targetY);

          const hitTargetLand =
            curTerrain >= TerrainType.Plains &&
            curOwner !== u.ownerId &&
            !this.areDiplomaticFriends(u.ownerId, curOwner) &&
            this.getTruceRemaining(u.ownerId, curOwner) <= 0 &&
            (curOwner === 0 || curDistLeft < 52);

          if (hitTargetLand) {
            this.establishBeachhead(u, curGx, curGy);
            continue;
          }

          if (curDistLeft < 4.5 || (u.stuckTime ?? 0) > 1.2 || (u.landFallbackTime ?? 0) > 4.0) {
            const snapped = this.findNearestLandTarget(u.ownerId, curGx, curGy, 20);
            if (snapped) {
              this.establishBeachhead(u, snapped.x, snapped.y);
              continue;
            }
            const retries = u.stuckRetries ?? 0;
            if (retries < 2 && curDistLeft >= 4.5) {
              nudgeToOpenWater(u);
              const reroute = this.findWaterPath(u.x, u.y, u.targetX, u.targetY);
              if (reroute && reroute.length > 0) {
                const lastPt = reroute[reroute.length - 1];
                if (lastPt.x !== u.targetX || lastPt.y !== u.targetY) {
                  reroute.push({ x: u.targetX, y: u.targetY });
                }
                u.waypoints = reroute;
                u.waypointIndex = 0;
                u.stuckTime = 0;
                u.landFallbackTime = 0;
                u.stuckRetries = retries + 1;
              } else {
                refundTransport(u, owner, 'Pendaratan terhalang — pasukan kembali ke wilayah sendiri.');
                continue;
              }
            } else {
              refundTransport(u, owner, 'Tidak ada pantai pendaratan valid — pasukan kembali.');
              continue;
            }
          }
        }
      }

      if (u.x >= 0 && u.x < gridW && u.y >= 0 && u.y < gridH) {
        units[writeIdx++] = u;
      }
    }

    units.length = writeIdx;
  }

  private establishBeachhead(ship: NavalUnit, gx: number, gy: number) {
    const attacker = this.getNation(ship.ownerId);
    if (!attacker || !attacker.alive) return;
    const cellIdx = gy * this.gridW + gx;
    const targetOwner = this.ownerGrid[cellIdx];
    if (
      targetOwner === attacker.id ||
      this.areDiplomaticFriends(attacker.id, targetOwner) ||
      this.getTruceRemaining(attacker.id, targetOwner) > 0
    ) {
      return;
    }

    const terrain = this.map.terrain[cellIdx] as TerrainType;
    if (terrain < TerrainType.Plains) return;

    const visited = new Set<number>();
    const frontier: number[] = [];
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dy * dy > 5) continue;
        const x = gx + dx;
        const y = gy + dy;
        if (x < 0 || x >= this.gridW || y < 0 || y >= this.gridH) continue;
        const idx = y * this.gridW + x;
        if (this.map.terrain[idx] < TerrainType.Plains) continue;
        const o = this.ownerGrid[idx];
        if (o === targetOwner && ship.troops > 28) {
          this.setTileOwner(idx, x, y, attacker.id);
          attacker.tilesCount++;
          ship.troops = Math.max(0, ship.troops - 28);
          this.updateTileAndNeighborsPixels(idx);
          visited.add(idx);
          if (o > 0) {
            const def = this.getNation(o);
            if (def) {
              this.captureEnemyBuildingsNearTile(x, y, attacker, o);
              def.tilesCount = Math.max(0, def.tilesCount - 1);
              this.nationSumX[o] = Math.max(0, this.nationSumX[o] - x);
              this.nationSumY[o] = Math.max(0, this.nationSumY[o] - y);
              if (def.tilesCount <= 0 && def.alive) this.eliminateNation(def, attacker);
            }
          }
          for (const nIdx of [idx - 1, idx + 1, idx - this.gridW, idx + this.gridW]) {
            if (
              nIdx >= 0 &&
              nIdx < this.gridW * this.gridH &&
              !visited.has(nIdx) &&
              this.map.terrain[nIdx] >= TerrainType.Plains &&
              this.ownerGrid[nIdx] === targetOwner
            ) {
              visited.add(nIdx);
              frontier.push(nIdx);
            }
          }
        }
      }
    }

    this.pixelVersion++;
    if (attacker.isPlayer) {
      sfx.playCaptureTick();
    }

    if (frontier.length > 0 && ship.troops > 20) {
      this.attacks.push({
        id: this.getId(),
        attackerId: attacker.id,
        targetId: targetOwner,
        troopsRemaining: ship.troops,
        initialTroops: ship.troops,
        frontier,
        visited,
        targetX: gx,
        targetY: gy,
      });
    }
  }

  private updateMissiles(dt: number) {
    const surviving: Missile[] = [];
    const destroyedIds = new Set<number>();

    for (const m of this.missiles) {
      if (destroyedIds.has(m.id)) continue;

      if (m.kind === 'sam_interceptor') {
        const target = this.missiles.find((t) => t.id === m.targetMissileId);
        if (!target || destroyedIds.has(target.id)) continue;
        const dx = target.x - m.x;
        const dy = target.y - m.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 3.8) {
          destroyedIds.add(target.id);
          sfx.playIntercept();
          this.effects.push({
            id: this.getId(),
            kind: 'intercept',
            x: target.x,
            y: target.y,
            age: 0,
            duration: 0.45,
            radius: 5,
            color: '#38bdf8',
          });
          this.pushEvent('SAM mencegat rudal nuklir!', 'info');
          continue;
        }
        m.x += (dx / dist) * 105 * dt;
        m.y += (dy / dist) * 105 * dt;
        surviving.push(m);
        continue;
      }

      m.progress += m.speed * dt;
      m.x = m.startX + (m.targetX - m.startX) * m.progress;
      m.y = m.startY + (m.targetY - m.startY) * m.progress;

      if (m.kind === 'mirv' && !m.hasSplit && m.progress >= 0.62) {
        m.hasSplit = true;
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + this.rng() * 0.4;
          const spread = 8 + this.rng() * 14;
          const wx = Math.max(2, Math.min(this.gridW - 3, m.targetX + Math.cos(ang) * spread));
          const wy = Math.max(2, Math.min(this.gridH - 3, m.targetY + Math.sin(ang) * spread));
          surviving.push({
            id: this.getId(),
            kind: 'warhead',
            ownerId: m.ownerId,
            startX: m.x,
            startY: m.y,
            x: m.x,
            y: m.y,
            targetX: wx,
            targetY: wy,
            progress: 0,
            speed: 0.65,
            radius: 10,
            falloutDuration: m.falloutDuration,
          });
        }
        continue;
      }

      if (m.progress >= 1) {
        this.detonateNuke(m);
        continue;
      }

      surviving.push(m);
    }

    this.missiles = surviving.filter((m) => !destroyedIds.has(m.id));
  }

  private detonateNuke(m: Missile) {
    const cx = Math.round(m.targetX);
    const cy = Math.round(m.targetY);
    const r = m.radius;

    sfx.playExplosion();
    this.screenShake = Math.min(1, this.screenShake + (m.kind === 'hydrogen' ? 0.9 : 0.55));

    this.effects.push(
      {
        id: this.getId(),
        kind: 'explosion',
        x: cx,
        y: cy,
        age: 0,
        duration: 0.9,
        radius: r,
        color: '#f97316',
      },
      {
        id: this.getId(),
        kind: 'shockwave',
        x: cx,
        y: cy,
        age: 0,
        duration: 0.75,
        radius: r * 1.45,
        color: '#fde047',
      }
    );
    if (this.effects.length > 100) {
      this.effects.splice(0, this.effects.length - 100);
    }

    const bunkers = this.buildings.filter((b) => b.type === 'bunker');
    const affectedNations = new Set<number>();
    const protectedNations = new Set<number>();

    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const dist = Math.hypot(dx, dy);
        if (dist > r) continue;
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || x >= this.gridW || y < 0 || y >= this.gridH) continue;
        const idx = y * this.gridW + x;

        if (this.map.terrain[idx] >= TerrainType.Plains) {
          const owner = this.ownerGrid[idx];
          let bunkerProtected = false;
          if (owner > 0) {
            for (const bk of bunkers) {
              if (bk.ownerId === owner && Math.hypot(bk.x - x, bk.y - y) <= 16) {
                bunkerProtected = true;
                protectedNations.add(owner);
                break;
              }
            }
          }

          if (!bunkerProtected || dist < r * 0.35) {
            this.falloutGrid[idx] = Math.max(
              this.falloutGrid[idx],
              m.falloutDuration * (1 - dist / (r * 1.2))
            );
            this.activeFalloutCells.add(idx);
          }

          const wipeLimit = bunkerProtected ? r * 0.35 : r * 0.78;
          if (owner > 0 && dist < wipeLimit) {
            affectedNations.add(owner);
            this.setTileOwner(idx, x, y, 0);
            const n = this.getNation(owner);
            if (n) {
              n.tilesCount = Math.max(0, n.tilesCount - 1);
              this.nationSumX[owner] = Math.max(0, this.nationSumX[owner] - x);
              this.nationSumY[owner] = Math.max(0, this.nationSumY[owner] - y);
            }
          }
          this.updateTileAndNeighborsPixels(idx);
        }
      }
    }

    this.buildings = this.buildings.filter((b) => {
      const dist = Math.hypot(b.x - cx, b.y - cy);
      if (b.type === 'bunker') return dist > r * 0.45;
      if (protectedNations.has(b.ownerId)) return dist > r * 0.45;
      return dist > r * 0.85;
    });

    const attacker = this.getNation(m.ownerId);
    for (const id of affectedNations) {
      const victim = this.getNation(id);
      if (victim) {
        const lossKeep = protectedNations.has(id) ? 0.82 : 0.62;
        victim.troops = Math.floor(victim.troops * lossKeep);
        victim.stability = Math.max(5, victim.stability - 22);
        if (victim.tilesCount <= 0 && victim.alive && attacker) {
          this.eliminateNation(victim, attacker);
        } else if (victim.alive && victim.capitalX >= 0 && !this.isCapitalIntact(victim)) {
          this.applyCapitalCollapse(victim, attacker ?? null, cx, cy);
        }
      }
    }
    this.pixelVersion++;
  }

  private updateEffects(dt: number) {
    this.effects = this.effects.filter((e) => {
      e.age += dt;
      return e.age < e.duration;
    });
  }

  private applyAduDombaSabotage(culprit: Nation) {
    const player = this.getPlayer();
    if (!player || !player.alive || culprit.id === player.id) return;
    // Spy HQ + Court protect the player against false-flag manipulation
    const defenseAgents = Math.min(0.75, this.spyHqCounts[player.id] * 0.25 + this.courtCounts[player.id] * 0.15);
    const hitScale = 1 - defenseAgents;

    // Pick a neutral or friendly AI nation to pit against the player
    let targetFriend: Nation | null = null;
    for (let i = 0; i < this.nations.length; i++) {
      const other = this.nations[i];
      if (!other.alive || other.isPlayer || other.isZombie || other.id === culprit.id) continue;
      if (this.getRelation(player.id, other.id) > -15) {
        if (!targetFriend || other.tilesCount > targetFriend.tilesCount) {
          targetFriend = other;
        }
      }
    }
    if (!targetFriend) return;

    const delta = -Math.max(4, Math.round(18 * hitScale));
    this.adjustRelation(player.id, targetFriend.id, delta);
    if (hitScale < 0.5) {
      this.pushEvent(
        `Kontra-Intelijen berhasil menepis adu domba ${culprit.name} yang memfitnah ${targetFriend.name} (${delta} Relasi)!`,
        'alliance'
      );
    } else {
      this.pushEvent(
        `Adu Domba! ${culprit.name} memalsukan insiden perbatasan antara Anda & ${targetFriend.name} (${delta} Relasi)!`,
        'war'
      );
    }
    // Proxy / rebellion provocation if culprit has surplus gold
    if (culprit.gold > 220_000 && this.rng() < 0.45) {
      this.contractProxyAttack(culprit.id, targetFriend.id, player.id);
    }
  }

  private updateAI(dt: number) {
    const nLen = this.nations.length;
    if (nLen === 0) return;
    let thinksThisFrame = 0;
    const isHumanMode = this.config.difficulty === 'human_mode';
    const isSangatSulit = this.config.difficulty === 'sangat_sulit' || isHumanMode;
    const maxThinks =
      nLen > 450
        ? isHumanMode
          ? 56
          : isSangatSulit
            ? 48
            : 38
        : nLen > 260
          ? isHumanMode
            ? 38
            : isSangatSulit
              ? 32
              : 24
          : nLen > 150
            ? isHumanMode
              ? 22
              : 16
            : 10;

    // Pre-index active attacks once per frame for smooth 700-bot AI performance
    this.aiIncomingByTarget.length = 0;
    this.aiHasAttack.fill(0);
    for (let i = 0; i < this.attacks.length; i++) {
      const a = this.attacks[i];
      if (a.attackerId > 0 && a.attackerId < MAX_NATION_SLOTS) this.aiHasAttack[a.attackerId] = 1;
      if (a.troopsRemaining > 180 && a.targetId > 0 && !this.aiIncomingByTarget[a.targetId]) {
        this.aiIncomingByTarget[a.targetId] = a;
      }
    }

    // Identify #1 superpower for smart coalition balancing
    let topNation: Nation | null = null;
    for (let i = 0; i < nLen; i++) {
      const n = this.nations[i];
      if (n.alive && !n.isZombie && (!topNation || n.tilesCount > topNation.tilesCount)) {
        topNation = n;
      }
    }
    const superpowerThreat =
      topNation && this.map.totalLandTiles > 0 && topNation.tilesCount > this.map.totalLandTiles * 0.14;

    // Mode Manusia 300%: manipulative Adu Domba check every ~16-24s
    if (isHumanMode && this.simTime >= this.nextAduDombaAt) {
      this.nextAduDombaAt = this.simTime + 16 + this.rng() * 8;
      let schemer: Nation | null = null;
      for (let i = 0; i < nLen; i++) {
        const n = this.nations[i];
        if (!n.alive || n.isPlayer || n.isZombie || this.humanNationIds.has(n.id)) continue;
        if (!schemer || n.tilesCount > schemer.tilesCount) schemer = n;
      }
      if (schemer) this.applyAduDombaSabotage(schemer);
    }

    // Decrement timers uniformly across all nations first
    for (let i = 0; i < nLen; i++) {
      const n = this.nations[i];
      if (!n.isPlayer && !n.isZombie && !this.humanNationIds.has(n.id) && n.alive) {
        n.aiNukeCooldown = Math.max(0, n.aiNukeCooldown - dt);
        n.aiNextThink -= dt;
      }
    }

    // Rotating cursor ensures fair responsiveness across all 700 bots without frame spikes
    const startCursor = this.aiThinkCursor % nLen;
    let visited = 0;
    while (visited < nLen && thinksThisFrame < maxThinks) {
      const idxCursor = (startCursor + visited) % nLen;
      visited++;
      const bot = this.nations[idxCursor];
      if (bot.isPlayer || bot.isZombie || this.humanNationIds.has(bot.id) || !bot.alive || bot.aiNextThink > 0) continue;
      thinksThisFrame++;

      const cadenceBase = isHumanMode ? 0.92 : isSangatSulit ? 1.4 : 2.35;
      bot.aiNextThink = (bot.tilesCount < 55 && this.simTime < 25 ? 0.85 : cadenceBase) + this.rng() * 1.45;

      // Active threat & capital collapse state
      const incoming = this.aiIncomingByTarget[bot.id];
      const hasCap = this.isCapitalIntact(bot);
      const isUnderThreat = !!incoming || !hasCap || (superpowerThreat && topNation!.id !== bot.id);

      // Human pro-player dynamic troop/worker slider + doctrine adaptation
      if (incoming || !hasCap) {
        bot.troopRatio = isSangatSulit ? 0.78 : 0.74;
        bot.attackRatio = isSangatSulit ? 0.37 : 0.34;
        bot.doctrine = 'trench';
      } else if (bot.tilesCount < 60 && this.simTime < 42) {
        // Pro early-game macro: keep high workers for gold/pop boom before big wars!
        bot.troopRatio = 0.39;
        bot.attackRatio = 0.25;
        bot.doctrine = 'balanced';
      } else if (bot.troops > bot.maxPop * 0.74 && bot.gold > 95_000) {
        // Ready for decisive blitzkrieg push
        bot.troopRatio = 0.58;
        bot.attackRatio = 0.31;
        bot.doctrine = bot.aiPersonality === 'economist' ? 'attrition' : 'blitzkrieg';
      } else {
        bot.troopRatio =
          bot.aiPersonality === 'economist'
            ? 0.43
            : bot.aiPersonality === 'warmonger'
              ? 0.62
              : bot.aiPersonality === 'diplomat'
                ? 0.47
                : 0.53;
        bot.attackRatio = bot.troops > bot.maxPop * 0.65 ? 0.28 : 0.19;
        if (bot.doctrine === 'trench' && !incoming) bot.doctrine = 'balanced';
      }

      const bid = bot.id;
      const counts: Record<BuildingType, number> = {
        city: this.cityCounts[bid],
        factory: this.factoryCounts[bid],
        farm: this.farmCounts[bid],
        bank: this.bankCounts[bid],
        barracks: this.barracksCounts[bid],
        refinery: this.refineryCounts[bid],
        port: this.portCounts[bid],
        shipyard: this.shipyardCounts[bid],
        academy: this.academyCounts[bid],
        university: this.universityCounts[bid],
        embassy: this.embassyCounts[bid],
        defense: this.defenseCounts[bid],
        bunker: this.bunkerCounts[bid],
        radar: this.radarCounts[bid],
        sam: this.samCounts[bid],
        silo: this.siloCounts[bid],
        logistics: this.logisticsCounts[bid],
        artillery: this.artilleryCounts[bid],
        intel: this.intelCounts[bid],
        airbase: this.airbaseCounts[bid],
        arsenal: this.arsenalCounts[bid],
        hospital: this.hospitalCounts[bid],
        powerplant: this.powerplantCounts[bid],
        granary: this.granaryCounts[bid],
        court: this.courtCounts[bid],
        market: this.marketCounts[bid],
        monument: this.monumentCounts[bid],
        spy_hq: this.spyHqCounts[bid],
      };

      // Human-like synergy & border-aware building placement!
      const tryBuildSmart = (type: BuildingType): boolean => {
        const cost = getBuildingCost(type, counts[type]);
        if (bot.gold < cost) return false;
        const sMinX = Math.max(2, this.bMinX[bot.id]);
        const sMaxX = Math.min(this.gridW - 3, this.bMaxX[bot.id]);
        const sMinY = Math.max(2, this.bMinY[bot.id]);
        const sMaxY = Math.min(this.gridH - 3, this.bMaxY[bot.id]);
        const spanX = Math.max(4, sMaxX - sMinX + 1);
        const spanY = Math.max(4, sMaxY - sMinY + 1);
        const isFrontierDefense =
          type === 'defense' || type === 'bunker' || type === 'artillery' || type === 'radar';

        let bestX = -1;
        let bestY = -1;
        let bestScore = -Infinity;
        for (let attempt = 0; attempt < 12; attempt++) {
          const rx = sMinX + Math.floor(this.rng() * spanX);
          const ry = sMinY + Math.floor(this.rng() * spanY);
          const idx = ry * this.gridW + rx;
          if (this.ownerGrid[idx] !== bot.id) continue;
          const chk = this.canBuildAt(bot.id, type, rx, ry);
          if (!chk.ok) continue;
          const syn = calculateBuildingSynergy({
            buildingType: type,
            biome: this.map.biome[idx] as BiomeType,
            terrain: this.map.terrain[idx] as TerrainType,
            resource: this.map.resource[idx] as ResourceType,
            isCoast: this.map.isCoast[idx] === 1,
            mapId: this.config.mapId,
            nx: rx / this.gridW,
            ny: ry / this.gridH,
          });
          let score = syn.totalEfficiencyPct;
          if (isFrontierDefense) {
            const dCap = bot.capitalX >= 0 ? Math.hypot(rx - bot.capitalX, ry - bot.capitalY) : 12;
            score += Math.min(45, dCap * 0.6);
          }
          if (score > bestScore) {
            bestScore = score;
            bestX = rx;
            bestY = ry;
          }
        }
        if (bestX >= 0) {
          return this.placeBuilding(bot.id, type, bestX, bestY);
        }
        return false;
      };

      // AI periodically unlocks affordable national technologies (fairly paced so bots never blitz to Era Atom early)
      const playerUnlockedLen = this.nationById[this.localPlayerId]?.unlockedTechs?.length ?? 0;
      const aiMaxTechLead = this.config.difficulty === 'human_mode' ? 3 : this.config.difficulty === 'sangat_sulit' ? 2 : 1;
      const botUnlocked = bot.unlockedTechs ?? [];
      if (
        (bot.researchPoints ?? 0) >= 140 &&
        botUnlocked.length < playerUnlockedLen + aiMaxTechLead &&
        this.rng() < 0.14
      ) {
        if (botUnlocked.length < TECH_DEFS.length) {
          for (let ti = 0; ti < TECH_DEFS.length; ti++) {
            const tDef = TECH_DEFS[ti];
            if (
              !botUnlocked.includes(tDef.id) &&
              (!tDef.prereq || botUnlocked.includes(tDef.prereq)) &&
              (bot.researchPoints ?? 0) >= tDef.costRp
            ) {
              this.unlockTech(bot.id, tDef.id);
              break;
            }
          }
        }
      }

      // Pro-player macro: Tax policy tuning, Economic investment, Advisors, and Legacies
      if (bot.stability < 56) {
        bot.taxPolicy = 'low';
      } else if (bot.gold < 40_000 && bot.stability > 74) {
        bot.taxPolicy = 'high';
      } else {
        bot.taxPolicy = 'balanced';
      }

      if (bot.gold > 125_000 && this.rng() < 0.22) {
        this.investEconomy(bot.id);
      }

      if (bot.gold > 95_000 && this.rng() < 0.14) {
        const prefRole: AdvisorRole =
          bot.aiPersonality === 'warmonger'
            ? 'general'
            : bot.aiPersonality === 'diplomat'
              ? 'diplomat'
              : counts.university > 0
                ? 'research'
                : 'economic';
        if ((bot.advisors?.[prefRole]?.level ?? 0) < 2) {
          this.hireAdvisor(bot.id, prefRole);
        }
      }

      if ((bot.researchPoints ?? 0) >= 120 && bot.gold >= 90_000 && (bot.legacies?.length ?? 0) < 3 && this.rng() < 0.1) {
        const prefLegacy: LegacyId =
          bot.aiPersonality === 'warmonger'
            ? 'citizen_army'
            : bot.aiPersonality === 'economist'
              ? 'mercantile_guilds'
              : isUnderThreat
                ? 'fortress_state'
                : 'imperial_administration';
        this.unlockLegacy(bot.id, prefLegacy);
      }

      const isWarmonger = bot.aiPersonality === 'warmonger' || bot.aiPersonality === 'expansionist';
      const isEconomist =
        bot.aiPersonality === 'economist' ||
        bot.aiPersonality === 'naval' ||
        bot.aiPersonality === 'diplomat';

      if (counts.farm < 2 + Math.floor(bot.tilesCount / 360) && this.rng() < 0.42) {
        tryBuildSmart('farm');
      } else if (counts.granary < 1 + Math.floor(bot.tilesCount / 460) && this.rng() < 0.36) {
        tryBuildSmart('granary');
      } else if (counts.market < 1 + Math.floor(bot.tilesCount / 420) && this.rng() < 0.38) {
        tryBuildSmart('market');
      } else if (counts.city < 3 + Math.floor(bot.tilesCount / 320) && this.rng() < 0.44) {
        tryBuildSmart('city');
      } else if (counts.court < 1 + Math.floor(bot.tilesCount / 520) && bot.tilesCount > 80 && this.rng() < 0.3) {
        tryBuildSmart('court');
      } else if (counts.monument < 1 && bot.tilesCount > 110 && this.rng() < 0.25) {
        tryBuildSmart('monument');
      } else if (counts.spy_hq < 1 && bot.tilesCount > 140 && (isHumanMode || this.rng() < 0.24)) {
        tryBuildSmart('spy_hq');
      } else if (counts.hospital < 1 + Math.floor(bot.tilesCount / 580) && bot.tilesCount > 90 && this.rng() < 0.34) {
        tryBuildSmart('hospital');
      } else if (counts.powerplant < 1 + Math.floor(bot.tilesCount / 640) && bot.tilesCount > 110 && this.rng() < 0.34) {
        tryBuildSmart('powerplant');
      } else if (isWarmonger && counts.barracks < 2 + Math.floor(bot.tilesCount / 400) && this.rng() < 0.36) {
        tryBuildSmart('barracks');
      } else if (isEconomist && counts.bank < 2 + Math.floor(bot.tilesCount / 420) && this.rng() < 0.38) {
        tryBuildSmart('bank');
      } else if (counts.arsenal < 1 + Math.floor(bot.tilesCount / 600) && bot.tilesCount > 130 && this.rng() < 0.3) {
        tryBuildSmart('arsenal');
      } else if (counts.airbase < 1 + Math.floor(bot.tilesCount / 720) && bot.tilesCount > 180 && this.rng() < 0.28) {
        tryBuildSmart('airbase');
      } else if (counts.logistics < 1 + Math.floor(bot.tilesCount / 550) && bot.tilesCount > 110 && this.rng() < 0.3) {
        tryBuildSmart('logistics');
      } else if (counts.artillery < 1 + Math.floor(bot.tilesCount / 620) && bot.tilesCount > 140 && this.rng() < 0.28) {
        tryBuildSmart('artillery');
      } else if (counts.intel < 1 && bot.tilesCount > 160 && this.rng() < 0.25) {
        tryBuildSmart('intel');
      } else if (counts.embassy < 1 && bot.tilesCount > 85 && this.rng() < 0.32) {
        tryBuildSmart('embassy');
      } else if (counts.refinery < 1 + Math.floor(bot.tilesCount / 620) && this.rng() < 0.28) {
        tryBuildSmart('refinery');
      } else if (counts.university < 1 + Math.floor(bot.tilesCount / 580) && this.rng() < 0.28) {
        tryBuildSmart('university');
      } else if (isWarmonger && counts.academy < 2 + Math.floor(bot.tilesCount / 460) && this.rng() < 0.32) {
        tryBuildSmart('academy');
      } else if (counts.port < 2 && this.rng() < 0.3) {
        tryBuildSmart('port');
      } else if (bot.aiPersonality === 'naval' && counts.shipyard < 1 && this.rng() < 0.28) {
        tryBuildSmart('shipyard');
      } else if (counts.factory < 2 && this.rng() < 0.28) {
        tryBuildSmart('factory');
      } else if (counts.radar < 1 + Math.floor(bot.tilesCount / 780) && this.rng() < 0.24) {
        tryBuildSmart('radar');
      } else if (counts.bunker < 1 + Math.floor(bot.tilesCount / 720) && this.rng() < 0.24) {
        tryBuildSmart('bunker');
      } else if (counts.defense < 2 && this.rng() < 0.3) {
        tryBuildSmart('defense');
      } else if (this.simTime > 120 && counts.sam < 1 && this.rng() < 0.22) {
        tryBuildSmart('sam');
      } else if (
        this.simTime > 220 &&
        bot.tilesCount > 620 &&
        (bot.aiPersonality === 'warmonger' || isSangatSulit || bot.tilesCount > 1200) &&
        counts.silo < 1 &&
        this.rng() < 0.045
      ) {
        tryBuildSmart('silo');
      }

      // Smart AI Diplomacy: Trade Pacts, Alliances, Commonwealths, Vassal Commands, Coalition Balancing & Calculated Betrayal
      if (this.simTime > 16 && this.rng() < 0.24) {
        const diploStep = nLen > 140 ? 4 : 1;
        const diploOffset = diploStep > 1 ? Math.floor(this.rng() * diploStep) : 0;

        if (this.tradeCounts[bot.id] < 3 && this.rng() < 0.4) {
          for (let j = diploOffset; j < nLen; j += diploStep) {
            const other = this.nations[j];
            if (
              !other.alive ||
              other.id === bot.id ||
              this.hasTradePact(bot.id, other.id) ||
              this.isAtWar(bot.id, other.id)
            ) {
              continue;
            }
            if (this.getRelation(bot.id, other.id) >= -5) {
              const d = Math.hypot(other.centroidX - bot.centroidX, other.centroidY - bot.centroidY);
              if (d < 230 && this.proposeTradePact(bot.id, other.id)) break;
            }
          }
        }

        if (bot.allies.length < 3 && (isUnderThreat || bot.aiPersonality === 'diplomat' || this.rng() < 0.35)) {
          let bestPartner: Nation | null = null;
          let bestDist = 200;
          for (let j = diploOffset; j < nLen; j += diploStep) {
            const other = this.nations[j];
            if (
              !other.alive ||
              other.id === bot.id ||
              this.areDiplomaticFriends(bot.id, other.id) ||
              (topNation && other.id === topNation.id && superpowerThreat)
            ) {
              continue;
            }
            const d = Math.hypot(other.centroidX - bot.centroidX, other.centroidY - bot.centroidY);
            if (d < bestDist && other.tilesCount >= bot.tilesCount * 0.45) {
              bestDist = d;
              bestPartner = other;
            }
          }
          if (bestPartner) {
            this.proposeAlliance(bot.id, bestPartner.id);
          }
        }

        if (bot.allies.length >= 1 && (counts.embassy > 0 || bot.tilesCount > 150) && this.rng() < 0.35) {
          const allyId = bot.allies[Math.floor(this.rng() * bot.allies.length)];
          const ally = this.getNation(allyId);
          if (ally && ally.alive && ally.commonwealthId === null) {
            this.formOrJoinCommonwealth(bot.id, ally.id);
          }
        }

        // Human-like betrayal by warmongers against obsolete weak allies blocking expansion
        if (
          bot.aiPersonality === 'warmonger' &&
          bot.allies.length > 0 &&
          bot.troops > bot.maxPop * 0.72 &&
          this.rng() < 0.04
        ) {
          for (const allyId of bot.allies) {
            const ally = this.getNation(allyId);
            if (ally && ally.alive && bot.tilesCount > ally.tilesCount * 2.5 && ally.troops < bot.troops * 0.45) {
              this.breakAlliance(bot.id, ally.id);
              break;
            }
          }
        }

        if (bot.tilesCount > 160 && this.rng() < 0.18) {
          for (let j = diploOffset; j < nLen; j += diploStep) {
            const other = this.nations[j];
            if (
              !other.isPlayer &&
              other.alive &&
              other.id !== bot.id &&
              other.vassalOf === null &&
              other.tilesCount > 12 &&
              other.tilesCount * 2.1 < bot.tilesCount
            ) {
              const d = Math.hypot(other.centroidX - bot.centroidX, other.centroidY - bot.centroidY);
              if (d < 95 && this.vassalizeNation(bot.id, other.id)) break;
            }
          }
        }

        if (incoming && this.rng() < 0.55) {
          for (let j = 0; j < nLen; j++) {
            const v = this.nations[j];
            if (v.alive && v.vassalOf === bot.id && this.vassalCommandCooldown[v.id] <= 0 && v.troops > 400) {
              if (this.commandVassalAttack(bot.id, v.id, incoming.attackerId)) break;
            }
          }
        }

        if (superpowerThreat && topNation && topNation.id !== bot.id && bot.gold > 280_000 && this.rng() < 0.08) {
          for (let j = 0; j < nLen; j++) {
            const merc = this.nations[j];
            if (
              merc.alive &&
              !merc.isPlayer &&
              merc.id !== bot.id &&
              merc.id !== topNation.id &&
              !this.areDiplomaticFriends(merc.id, topNation.id) &&
              merc.troops > 3_500
            ) {
              if (this.contractProxyAttack(bot.id, merc.id, topNation.id)) break;
            }
          }
        }

        if (bot.allies.length > 0 && bot.troops > bot.maxPop * 0.62) {
          for (const allyId of bot.allies) {
            const ally = this.getNation(allyId);
            if (ally && ally.alive && ally.troops < ally.maxPop * 0.22) {
              this.sendAid(bot.id, ally.id, 'troops');
              break;
            }
          }
        }

        // Pro-player warscore-based Peace Treaty resolution & Non-Aggression Pacts
        if (incoming && this.rng() < 0.25) {
          const war = this.getWarSummary(bot.id, incoming.attackerId);
          const enemy = this.getNation(incoming.attackerId);
          if (war && enemy && !enemy.isPlayer && (war.warscore <= -42 || war.warscore >= 52)) {
            this.negotiatePeace(bot.id, enemy.id, {
              demandProvinces: war.warscore >= 40 ? 2 : 0,
              warReparations: war.warscore >= 35,
            });
          }
        }
      }

      // Rare, strategic AI nukes ONLY in late game & strictly throttled
      if (
        counts.silo > 0 &&
        this.simTime > 240 &&
        bot.aiNukeCooldown <= 0 &&
        this.simTime - this.lastAiNukeTime >= 28 &&
        bot.gold >= NUKE_DEFS.atom.cost * 1.4 &&
        this.rng() < 0.04
      ) {
        const enemies = this.nations.filter(
          (n) =>
            n.alive &&
            n.id !== bot.id &&
            !this.areDiplomaticFriends(bot.id, n.id) &&
            this.getTruceRemaining(bot.id, n.id) <= 0 &&
            (n.tilesCount > bot.tilesCount * 1.5 || (incoming && incoming.attackerId === n.id))
        );
        if (enemies.length > 0) {
          enemies.sort((a, b) => b.tilesCount - a.tilesCount);
          const target = enemies[0];
          if (this.launchNuke(bot.id, 'atom', target.centroidX, target.centroidY)) {
            this.lastAiNukeTime = this.simTime;
            bot.aiNukeCooldown = 100 + this.rng() * 60;
          }
        }
      }

      // Counter-attack invader or assist besieged ally!
      if (incoming) {
        const invader = this.getNation(incoming.attackerId);
        if (invader && invader.alive && bot.troops > 600 && this.rng() < 0.78) {
          const modeChoice: AttackUnitMode =
            (counts.airbase > 0 || counts.academy > 0) && this.rng() < 0.3
              ? 'helicopter'
              : (counts.arsenal > 0 || counts.barracks > 0) && this.rng() < 0.45
                ? 'tank'
                : 'combined';
          this.launchGroundOrNavalAttack(
            bot.id,
            Math.round(invader.centroidX),
            Math.round(invader.centroidY),
            modeChoice
          );
        }
        continue;
      }
      if (this.aiHasAttack[bot.id] === 1) continue;

      const minAttackTroops =
        bot.tilesCount < 45 && this.simTime < 40 ? bot.maxPop * 0.21 : bot.maxPop * 0.39;
      if (bot.troops < Math.max(1800, minAttackTroops)) continue;

      let targetNeutralX = -1;
      let targetNeutralY = -1;
      let weakestEnemy: Nation | null = null;
      let weakestScore = Infinity;
      let weakestEnemyX = -1;
      let weakestEnemyY = -1;
      let weakestTargetTerrain: TerrainType = TerrainType.Plains;

      const sMinX = Math.max(1, this.bMinX[bot.id]);
      const sMaxX = Math.min(this.gridW - 2, this.bMaxX[bot.id]);
      const sMinY = Math.max(1, this.bMinY[bot.id]);
      const sMaxY = Math.min(this.gridH - 2, this.bMaxY[bot.id]);
      const spanX = Math.max(1, sMaxX - sMinX + 1);
      const spanY = Math.max(1, sMaxY - sMinY + 1);

      for (let sample = 0; sample < 48; sample++) {
        const x = sMinX + Math.floor(this.rng() * spanX);
        const y = sMinY + Math.floor(this.rng() * spanY);
        const idx = y * this.gridW + x;
        if (this.ownerGrid[idx] !== bot.id) continue;

        for (const nIdx of [idx - 1, idx + 1, idx - this.gridW, idx + this.gridW]) {
          const tCell = this.map.terrain[nIdx] as TerrainType;
          if (tCell < TerrainType.Plains) continue;
          const nOwner = this.ownerGrid[nIdx];
          if (nOwner === 0) {
            targetNeutralX = nIdx % this.gridW;
            targetNeutralY = Math.floor(nIdx / this.gridW);
            break;
          } else if (
            nOwner !== bot.id &&
            !this.areDiplomaticFriends(bot.id, nOwner) &&
            this.getTruceRemaining(bot.id, nOwner) <= 0 &&
            !this.hasNonAggression(bot.id, nOwner)
          ) {
            const other = this.getNation(nOwner);
            if (other && other.alive) {
              // Pro human-player opportunistic + terrain/fort-aware target evaluation:
              const otherFighting = !!this.aiIncomingByTarget[other.id];
              const otherWars = this.activeWarsCounts[other.id] ?? 0;
              const capDownMult = this.isCapitalIntact(other) ? 1.0 : 0.42;
              const traitorMult = other.traitorUntil > this.simTime ? 0.65 : 1.0;
              const multiWarMult = otherWars >= 2 ? 0.58 : otherFighting ? 0.72 : 1.0;
              const nProv = this.provinceGrid[nIdx];
              const fortPenalty = nProv > 0 ? 1 + (this.provinceFortLv[nProv] ?? 0) * 0.22 : 1.0;
              const terrainPenalty = tCell === TerrainType.Mountain ? 1.45 : tCell === TerrainType.Highlands ? 1.18 : 1.0;
              const score = other.troops * capDownMult * traitorMult * multiWarMult * fortPenalty * terrainPenalty;
              const powerGate =
                (otherFighting || !this.isCapitalIntact(other) ? 1.48 : 1.06) /
                (tCell === TerrainType.Mountain && !isSangatSulit ? 1.18 : 1.0);
              if (other.troops < bot.troops * powerGate && score < weakestScore) {
                weakestScore = score;
                weakestEnemy = other;
                weakestEnemyX = nIdx % this.gridW;
                weakestEnemyY = Math.floor(nIdx / this.gridW);
                weakestTargetTerrain = tCell;
              }
            }
          }
        }
        if (targetNeutralX >= 0) break;
      }

      if (targetNeutralX >= 0) {
        this.launchGroundOrNavalAttack(bot.id, targetNeutralX, targetNeutralY, 'combined');
      } else if (weakestEnemy && weakestEnemyX >= 0 && this.rng() < 0.74) {
        const smartMode: AttackUnitMode =
          (counts.airbase > 0 || counts.university > 0) &&
          (weakestTargetTerrain === TerrainType.Mountain || this.rng() < 0.24)
            ? 'bomber'
            : (counts.airbase > 0 || counts.academy > 0) && this.rng() < 0.28
              ? 'helicopter'
              : (counts.arsenal > 0 || counts.barracks > 0) &&
                  (weakestTargetTerrain === TerrainType.Plains || this.rng() < 0.42)
                ? 'tank'
                : 'combined';
        this.launchGroundOrNavalAttack(bot.id, weakestEnemyX, weakestEnemyY, smartMode);
      } else if (
        this.coastTilesCounts[bot.id] > 0 &&
        bot.troops > bot.maxPop * 0.56 &&
        this.rng() < 0.3
      ) {
        // Smart coastal amphibious targeting across shared sea lanes
        for (let t = 0; t < 14; t++) {
          const rx = 6 + Math.floor(this.rng() * (this.gridW - 12));
          const ry = 6 + Math.floor(this.rng() * (this.gridH - 12));
          const idx = ry * this.gridW + rx;
          const o = this.ownerGrid[idx];
          if (
            this.map.isCoast[idx] === 1 &&
            this.map.terrain[idx] >= TerrainType.Plains &&
            o !== bot.id &&
            !this.areDiplomaticFriends(bot.id, o) &&
            this.getTruceRemaining(bot.id, o) <= 0
          ) {
            if (this.launchTransportShip(bot.id, rx, ry)) break;
          }
        }
      }
    }
    this.aiThinkCursor = (startCursor + visited) % nLen;
  }

  private recomputeCentroidsFast() {
    for (let i = 0; i < this.nations.length; i++) {
      const n = this.nations[i];
      if (!n.alive || n.tilesCount <= 0) continue;
      n.centroidX = this.nationSumX[n.id] / n.tilesCount;
      n.centroidY = this.nationSumY[n.id] / n.tilesCount;
    }
  }

  private refreshTightBoundingBoxesSlice(rowsPerStep = 144) {
    if (!this.bRefreshActive) {
      this.bRefreshActive = true;
      this.bRefreshRow = 0;
      this.bShadowMinX.fill(this.gridW);
      this.bShadowMaxX.fill(-1);
      this.bShadowMinY.fill(this.gridH);
      this.bShadowMaxY.fill(-1);
    }
    const owners = this.ownerGrid;
    const endY = Math.min(this.gridH, this.bRefreshRow + rowsPerStep);
    for (let y = this.bRefreshRow; y < endY; y += 2) {
      const rowBase = y * this.gridW;
      const my0 = y > 1 ? y - 1 : 0;
      const my1 = y + 1 < this.gridH ? y + 1 : this.gridH - 1;
      for (let x = 0; x < this.gridW; x += 2) {
        const o = owners[rowBase + x];
        if (o > 0 && o < MAX_NATION_SLOTS) {
          const mx0 = x > 1 ? x - 1 : 0;
          const mx1 = x + 1 < this.gridW ? x + 1 : this.gridW - 1;
          if (mx0 < this.bShadowMinX[o]) this.bShadowMinX[o] = mx0;
          if (mx1 > this.bShadowMaxX[o]) this.bShadowMaxX[o] = mx1;
          if (my0 < this.bShadowMinY[o]) this.bShadowMinY[o] = my0;
          if (my1 > this.bShadowMaxY[o]) this.bShadowMaxY[o] = my1;
        }
      }
    }
    this.bRefreshRow = endY;
    if (this.bRefreshRow >= this.gridH) {
      this.bMinX.set(this.bShadowMinX);
      this.bMaxX.set(this.bShadowMaxX);
      this.bMinY.set(this.bShadowMinY);
      this.bMaxY.set(this.bShadowMaxY);
      this.bRefreshActive = false;
      this.bRefreshRow = 0;
      this.bboxRefreshTimer = 0;
    }
  }

  public refreshTightBoundingBoxes() {
    this.bRefreshActive = false;
    this.bRefreshRow = 0;
    this.bboxRefreshTimer = 0;
    const owners = this.ownerGrid;
    this.bMinX.fill(this.gridW);
    this.bMaxX.fill(-1);
    this.bMinY.fill(this.gridH);
    this.bMaxY.fill(-1);

    for (let y = 0; y < this.gridH; y += 2) {
      const rowBase = y * this.gridW;
      for (let x = 0; x < this.gridW; x += 2) {
        const o = owners[rowBase + x];
        if (o > 0 && o < MAX_NATION_SLOTS) {
          const mx0 = x > 1 ? x - 1 : 0;
          const mx1 = x + 1 < this.gridW ? x + 1 : this.gridW - 1;
          const my0 = y > 1 ? y - 1 : 0;
          const my1 = y + 1 < this.gridH ? y + 1 : this.gridH - 1;
          if (mx0 < this.bMinX[o]) this.bMinX[o] = mx0;
          if (mx1 > this.bMaxX[o]) this.bMaxX[o] = mx1;
          if (my0 < this.bMinY[o]) this.bMinY[o] = my0;
          if (my1 > this.bMaxY[o]) this.bMaxY[o] = my1;
        }
      }
    }
  }

  private getOverlayRgbForTile(idx: number, owner: number, baseR: number, baseG: number, baseB: number): [number, number, number] {
    if (this.mapOverlayMode === 'resource') {
      const t = this.map.terrain[idx] as TerrainType;
      if (t < TerrainType.Plains) return [baseR, baseG, baseB];
      const res = this.map.resource[idx] as ResourceType;
      const resDef = RESOURCE_DEFS[res];
      if (resDef && res !== ResourceType.None) {
        const hex = resDef.accentHex || '#94a3b8';
        const rr = parseInt(hex.slice(1, 3), 16);
        const rg = parseInt(hex.slice(3, 5), 16);
        const rb = parseInt(hex.slice(5, 7), 16);
        return [
          Math.min(255, Math.round(rr * 0.86 + baseR * 0.14)),
          Math.min(255, Math.round(rg * 0.86 + baseG * 0.14)),
          Math.min(255, Math.round(rb * 0.86 + baseB * 0.14)),
        ];
      }
      return [Math.round(baseR * 0.56), Math.round(baseG * 0.58), Math.round(baseB * 0.62)];
    }

    if (this.mapOverlayMode === 'diplomatic') {
      if (owner === 0) return [baseR, baseG, baseB];
      let tr = 148;
      let tg = 163;
      let tb = 184;
      if (owner === 1) {
        tr = 56;
        tg = 189;
        tb = 248;
      } else {
        const other = this.nationById[owner];
        if (other) {
          if (other.vassalOf === 1) {
            tr = 168;
            tg = 85;
            tb = 247;
          } else if (this.areAllies(1, owner) || (other.commonwealthId !== null && other.commonwealthId === this.nationById[1]?.commonwealthId)) {
            tr = 34;
            tg = 197;
            tb = 94;
          } else if (this.hasTradePact(1, owner)) {
            tr = 20;
            tg = 184;
            tb = 166;
          } else if (this.isAtWar(1, owner) || this.getRelation(1, owner) < -25) {
            tr = 239;
            tg = 68;
            tb = 68;
          }
        }
      }
      return [
        Math.min(255, Math.round(tr * 0.7 + baseR * 0.3)),
        Math.min(255, Math.round(tg * 0.7 + baseG * 0.3)),
        Math.min(255, Math.round(tb * 0.7 + baseB * 0.3)),
      ];
    }

    if (this.mapOverlayMode === 'development') {
      const t = this.map.terrain[idx] as TerrainType;
      if (t < TerrainType.Plains) return [baseR, baseG, baseB];
      const pId = this.provinceGrid[idx];
      if (pId <= 0) return [baseR, baseG, baseB];
      const unrest = this.provinceUnrest?.[pId] ?? 0;
      const econ = this.provinceEconomyLv?.[pId] ?? 0;
      const man = this.provinceManpowerLv?.[pId] ?? 0;
      const fort = this.provinceFortLv?.[pId] ?? 0;
      const baseTax = this.map.provinceBaseTax?.[pId] ?? 1;
      let tr = 120;
      let tg = 132;
      let tb = 148;
      if (owner === 0) {
        const taxNorm = Math.min(1, baseTax / 8);
        tr = Math.round(70 + taxNorm * 55);
        tg = Math.round(92 + taxNorm * 90);
        tb = Math.round(88 + taxNorm * 45);
      } else if (unrest >= 20) {
        const uNorm = Math.min(1, unrest / 75);
        tr = Math.round(215 + uNorm * 35);
        tg = Math.round(135 - uNorm * 85);
        tb = Math.round(62 - uNorm * 30);
      } else {
        const devNorm = Math.min(1, (econ * 1.4 + man + fort * 1.2 + baseTax * 0.35) / 14);
        tr = Math.round(52 - devNorm * 28);
        tg = Math.round(145 + devNorm * 95);
        tb = Math.round(92 + devNorm * 135);
      }
      return [
        Math.min(255, Math.round(tr * 0.72 + baseR * 0.28)),
        Math.min(255, Math.round(tg * 0.72 + baseG * 0.28)),
        Math.min(255, Math.round(tb * 0.72 + baseB * 0.28)),
      ];
    }

    if (this.mapOverlayMode === 'season') {
      const t = this.map.terrain[idx] as TerrainType;
      if (t < TerrainType.Plains) return [baseR, baseG, baseB];
      const biome = this.map.biome[idx] as BiomeType;
      const granaries = owner > 0 && owner < MAX_NATION_SLOTS ? this.granaryCounts[owner] : 0;
      const powers = owner > 0 && owner < MAX_NATION_SLOTS ? this.powerplantCounts[owner] : 0;
      const mod = getSeasonalBiomeModifier(this.season, biome, granaries, powers);
      let tr = 120;
      let tg = 135;
      let tb = 152;
      if (mod.isSlump) {
        if (this.season === 'winter') {
          tr = 96;
          tg = 165;
          tb = 250;
        } else {
          tr = 239;
          tg = 108;
          tb = 68;
        }
      } else if (mod.modPct > 0) {
        if (this.season === 'autumn') {
          tr = 234;
          tg = 179;
          tb = 8;
        } else {
          tr = 34;
          tg = 197;
          tb = 94;
        }
      } else {
        return [Math.round(baseR * 0.85), Math.round(baseG * 0.85), Math.round(baseB * 0.85)];
      }
      return [
        Math.min(255, Math.round(tr * 0.68 + baseR * 0.32)),
        Math.min(255, Math.round(tg * 0.68 + baseG * 0.32)),
        Math.min(255, Math.round(tb * 0.68 + baseB * 0.32)),
      ];
    }

    return [baseR, baseG, baseB];
  }

  private updateSinglePixel(idx: number) {
    const pIdx = idx * 4;
    const base = this.map.baseTerrainRgba;
    let r = base[pIdx];
    let g = base[pIdx + 1];
    let b = base[pIdx + 2];

    const x = idx % this.gridW;
    const y = (idx - x) / this.gridW;
    const owners = this.ownerGrid;
    const owner = owners[idx];

    if (this.mapOverlayMode !== 'political') {
      [r, g, b] = this.getOverlayRgbForTile(idx, owner, r, g, b);
      if (owner > 0 && !this.hideBorders) {
        const isBorder =
          (x > 0 && owners[idx - 1] !== owner) ||
          (x < this.gridW - 1 && owners[idx + 1] !== owner) ||
          (y > 0 && owners[idx - this.gridW] !== owner) ||
          (y < this.gridH - 1 && owners[idx + this.gridW] !== owner);
        if (isBorder) {
          r = Math.max(0, Math.round(r * 0.45));
          g = Math.max(0, Math.round(g * 0.45));
          b = Math.max(0, Math.round(b * 0.45));
        }
      }
    } else if (owner > 0 && !this.hideBorders) {
      const nation = this.nationById[owner];
      if (nation && nation.color) {
        const isBorder =
          (x > 0 && owners[idx - 1] !== owner) ||
          (x < this.gridW - 1 && owners[idx + 1] !== owner) ||
          (y > 0 && owners[idx - this.gridW] !== owner) ||
          (y < this.gridH - 1 && owners[idx + this.gridW] !== owner);

        if (isBorder) {
          r = nation.color.borderRgb[0];
          g = nation.color.borderRgb[1];
          b = nation.color.borderRgb[2];
        } else {
          const t = this.map.terrain[idx] as TerrainType;
          const relief = t === TerrainType.Mountain ? 0.78 : t === TerrainType.Highlands ? 0.9 : 1.0;
          const coastLift = this.map.isCoast[idx] === 1 ? 1.06 : 1.0;
          const pId = this.provinceGrid[idx];
          const isInternalProvEdge =
            this.provinceBorderMask[idx] === 1 &&
            pId > 0 &&
            ((x < this.gridW - 1 && owners[idx + 1] === owner && this.provinceGrid[idx + 1] !== pId) ||
              (y < this.gridH - 1 && owners[idx + this.gridW] === owner && this.provinceGrid[idx + this.gridW] !== pId));
          const provShade = isInternalProvEdge ? 0.85 : 1.0;
          const mult = relief * coastLift * provShade;
          r = Math.min(255, Math.round((nation.color.rgb[0] * 0.64 + r * 0.36) * mult));
          g = Math.min(255, Math.round((nation.color.rgb[1] * 0.64 + g * 0.36) * mult));
          b = Math.min(255, Math.round((nation.color.rgb[2] * 0.64 + b * 0.36) * mult));
        }
      }
    }

    const fallout = this.falloutGrid[idx];
    if (fallout > 0) {
      const fAlpha = Math.min(0.65, fallout / 20);
      r = Math.round(r * (1 - fAlpha) + 163 * fAlpha);
      g = Math.round(g * (1 - fAlpha) + 230 * fAlpha);
      b = Math.round(b * (1 - fAlpha) + 53 * fAlpha);
    }

    this.rgbaBuffer[pIdx] = r;
    this.rgbaBuffer[pIdx + 1] = g;
    this.rgbaBuffer[pIdx + 2] = b;
    this.markPixelDirty(x, y);
  }

  private updateTileAndNeighborsPixels(idx: number) {
    this.updateSinglePixel(idx);
    const x = idx % this.gridW;
    const y = (idx - x) / this.gridW;
    if (x > 0) this.updateSinglePixel(idx - 1);
    if (x < this.gridW - 1) this.updateSinglePixel(idx + 1);
    if (y > 0) this.updateSinglePixel(idx - this.gridW);
    if (y < this.gridH - 1) this.updateSinglePixel(idx + this.gridW);
  }

  public rebuildTerrainPixels() {
    this.rgbaBuffer.set(this.map.baseTerrainRgba);
    const { terrain, isCoast } = this.map;
    const owners = this.ownerGrid;
    const provGrid = this.provinceGrid;
    const provMask = this.provinceBorderMask;
    const hideB = this.hideBorders;
    const overlay = this.mapOverlayMode;

    for (let y = 0, idx = 0; y < this.gridH; y++) {
      for (let x = 0; x < this.gridW; x++, idx++) {
        const owner = owners[idx];
        const fallout = this.falloutGrid[idx];
        if (overlay === 'political' && (owner === 0 || hideB) && fallout <= 0) continue;

        const pIdx = idx * 4;
        let r = this.rgbaBuffer[pIdx];
        let g = this.rgbaBuffer[pIdx + 1];
        let b = this.rgbaBuffer[pIdx + 2];

        if (overlay !== 'political') {
          [r, g, b] = this.getOverlayRgbForTile(idx, owner, r, g, b);
          if (owner > 0 && !hideB) {
            const isBorder =
              (x > 0 && owners[idx - 1] !== owner) ||
              (x < this.gridW - 1 && owners[idx + 1] !== owner) ||
              (y > 0 && owners[idx - this.gridW] !== owner) ||
              (y < this.gridH - 1 && owners[idx + this.gridW] !== owner);
            if (isBorder) {
              r = Math.max(0, Math.round(r * 0.45));
              g = Math.max(0, Math.round(g * 0.45));
              b = Math.max(0, Math.round(b * 0.45));
            }
          }
        } else if (owner > 0 && !hideB) {
          const nation = this.nationById[owner];
          if (nation) {
            const isBorder =
              (x > 0 && owners[idx - 1] !== owner) ||
              (x < this.gridW - 1 && owners[idx + 1] !== owner) ||
              (y > 0 && owners[idx - this.gridW] !== owner) ||
              (y < this.gridH - 1 && owners[idx + this.gridW] !== owner);

            if (isBorder) {
              r = nation.color.borderRgb[0];
              g = nation.color.borderRgb[1];
              b = nation.color.borderRgb[2];
            } else {
              const t = terrain[idx] as TerrainType;
              const relief = t === TerrainType.Mountain ? 0.78 : t === TerrainType.Highlands ? 0.9 : 1.0;
              const coastLift = isCoast[idx] === 1 ? 1.06 : 1.0;
              const pId = provGrid[idx];
              const isInternalProvEdge =
                provMask[idx] === 1 &&
                pId > 0 &&
                ((x < this.gridW - 1 && owners[idx + 1] === owner && provGrid[idx + 1] !== pId) ||
                  (y < this.gridH - 1 && owners[idx + this.gridW] === owner && provGrid[idx + this.gridW] !== pId));
              const provShade = isInternalProvEdge ? 0.85 : 1.0;
              const mult = relief * coastLift * provShade;
              r = Math.min(255, Math.round((nation.color.rgb[0] * 0.64 + r * 0.36) * mult));
              g = Math.min(255, Math.round((nation.color.rgb[1] * 0.64 + g * 0.36) * mult));
              b = Math.min(255, Math.round((nation.color.rgb[2] * 0.64 + b * 0.36) * mult));
            }
          }
        }

        if (fallout > 0) {
          const fAlpha = Math.min(0.65, fallout / 20);
          r = Math.round(r * (1 - fAlpha) + 163 * fAlpha);
          g = Math.round(g * (1 - fAlpha) + 230 * fAlpha);
          b = Math.round(b * (1 - fAlpha) + 53 * fAlpha);
        }

        this.rgbaBuffer[pIdx] = r;
        this.rgbaBuffer[pIdx + 1] = g;
        this.rgbaBuffer[pIdx + 2] = b;
      }
    }
    this.dirtyFull = true;
    this.pixelVersion++;
  }

  private buildLedger(totalLand: number, player: Nation | null, worldTotalPop: number): NationLedgerEntry[] {
    const alive = this.nations.filter((n) => n.alive);
    const popDenom = Math.max(1, worldTotalPop);
    const pid = player?.id ?? this.localPlayerId;
    const raw: NationLedgerEntry[] = alive.map((n) => {
      const overlord = n.vassalOf ? this.getNation(n.vassalOf) : undefined;
      const rel = player ? this.getRelation(pid, n.id) : 0;
      const hasTrade = player ? this.hasTradePact(pid, n.id) : false;
      const atWar = player ? this.isAtWar(pid, n.id) : false;
      const isAlly = player ? this.areAllies(pid, n.id) : false;
      const isMyVassal = n.vassalOf === pid;
      const truceRem = player ? this.getTruceRemaining(pid, n.id) : 0;
      const capitalIntact = this.isCapitalIntact(n);
      const buildingsTotal = n.buildingsTotal ?? this.totalBuildingCounts[n.id] ?? 0;
      const grossGold = n.grossGoldPerSec ?? Math.max(0, n.goldPerSec);
      const pop = Math.round(n.troops + n.workers);
      const powerScore = calculateNationPowerScore({
        tilesCount: n.tilesCount,
        troops: n.troops,
        workers: n.workers,
        grossGoldPerSec: grossGold,
        buildingsTotal,
        provincesCount: n.provincesCount ?? this.nationProvincesCount[n.id] ?? 0,
        stability: n.stability,
        capitalIntact,
      });
      return {
        id: n.id,
        rank: 0,
        name: n.name,
        capitalName: n.capitalName,
        hex: n.color.hex,
        flagId: n.flagId,
        isPlayer: n.isPlayer,
        powerScore,
        population: pop,
        troops: Math.round(n.troops),
        workers: Math.round(n.workers),
        maxPop: Math.round(n.maxPop),
        popPctWorld: (pop / popDenom) * 100,
        eraStage: n.eraStage ?? 'agrarian',
        techCount: (n.unlockedTechs ?? []).length,
        economyDevLevel: n.economyDevLevel ?? 0,
        tilesCount: n.tilesCount,
        landPct: (n.tilesCount / totalLand) * 100,
        provincesCount: n.provincesCount ?? this.nationProvincesCount[n.id] ?? 0,
        gold: Math.round(n.gold),
        goldPerSec: n.goldPerSec,
        grossGoldPerSec: grossGold,
        stability: Math.round(n.stability),
        buildingsTotal,
        doctrine: n.doctrine ?? 'balanced',
        government: n.government ?? 'republic',
        capitalIntact,
        capitalRebuildRemaining: Math.ceil(n.capitalRelocateCooldown ?? 0),
        vassalOfName: overlord?.name ?? null,
        commonwealthName: n.commonwealthName,
        relationToPlayer: rel,
        relationLabel: getRelationTierLabel(rel, {
          isAlly,
          isMyVassal,
          vassalOfName: !isMyVassal ? overlord?.name ?? null : null,
          hasTradePact: hasTrade,
          hasTruce: truceRem > 0,
          isAtWar: atWar,
        }),
        isAlly,
        isAtWarWithPlayer: atWar,
        centroidX: n.centroidX,
        centroidY: n.centroidY,
      };
    });
    raw.sort((a, b) => b.powerScore - a.powerScore);
    for (let i = 0; i < raw.length; i++) {
      raw[i].rank = i + 1;
    }
    return raw;
  }

  public getSnapshot(includeLedger = false): GameSnapshot {
    const player = this.getPlayer();
    const pid = player?.id ?? this.localPlayerId;
    const totalLand = Math.max(1, this.map.totalLandTiles);
    const playerLandPct = player ? (player.tilesCount / totalLand) * 100 : 0;
    const playerFleet = player
      ? this.getFleetStats(player.id)
      : { activeShips: 0, maxShips: 0, transports: 0, warships: 0, tradeShips: 0 };

    let playerActiveUnits = 0;
    for (let i = 0; i < this.combatUnits.length; i++) {
      if (this.combatUnits[i].ownerId === pid) playerActiveUnits++;
    }

    let worldTotalPop = 0;
    let aliveNationsCount = 0;
    let zombieWarningActive = false;
    for (let i = 0; i < this.nations.length; i++) {
      const n = this.nations[i];
      if (n.alive) {
        worldTotalPop += Math.round(n.troops + n.workers);
        aliveNationsCount++;
        if (n.isZombie) zombieWarningActive = true;
      }
    }
    const playerPopTotal = player ? Math.round(player.troops + player.workers) : 0;
    const playerPopMax = player ? Math.round(player.maxPop) : 0;
    const playerPopGrowthPerSec = player ? player.popGrowthPerSec ?? player.troopsPerSec ?? 0 : 0;
    const playerPopPctWorld = worldTotalPop > 0 ? (playerPopTotal / worldTotalPop) * 100 : 0;
    const playerDevLevel = player?.economyDevLevel ?? 0;
    const playerTaxPolicy: TaxPolicy = player?.taxPolicy ?? 'balanced';
    const investCost = player ? getInvestEconomyCost(playerDevLevel, player.tilesCount) : 25_000;

    // O(N) top-9 selection instead of cloning & sorting 700 nations 4x/sec
    const topNations: Nation[] = [];
    for (let i = 0; i < this.nations.length; i++) {
      const n = this.nations[i];
      if (topNations.length < 9) {
        topNations.push(n);
        let j = topNations.length - 1;
        while (j > 0 && topNations[j].tilesCount > topNations[j - 1].tilesCount) {
          const tmp = topNations[j];
          topNations[j] = topNations[j - 1];
          topNations[j - 1] = tmp;
          j--;
        }
      } else if (n.tilesCount > topNations[8].tilesCount) {
        topNations[8] = n;
        let j = 8;
        while (j > 0 && topNations[j].tilesCount > topNations[j - 1].tilesCount) {
          const tmp = topNations[j];
          topNations[j] = topNations[j - 1];
          topNations[j - 1] = tmp;
          j--;
        }
      }
    }

    const seenIds = new Set<number>();
    let fallbackFirst: Nation | null = null;
    let fallbackSecond: Nation | null = null;
    for (let i = 0; i < topNations.length; i++) {
      const n = topNations[i];
      seenIds.add(n.id);
      if (n.alive && n.id !== pid) {
        if (!fallbackSecond) fallbackSecond = n;
        else if (!fallbackFirst) fallbackFirst = n;
      }
    }
    if (!fallbackFirst) fallbackFirst = fallbackSecond ?? player;

    for (let i = 0; i < this.nations.length && topNations.length < 13; i++) {
      const n = this.nations[i];
      if (!n.alive || seenIds.has(n.id)) continue;
      if (n.isZombie || n.vassalOf === pid || (player && this.areAllies(pid, n.id))) {
        seenIds.add(n.id);
        topNations.push(n);
      }
    }

    const leaderboard: LeaderboardEntry[] = topNations.map((n) => {
      const overlord = n.vassalOf ? this.getNation(n.vassalOf) : undefined;
      const truceRem = player ? this.getTruceRemaining(pid, n.id) : 0;
      const rel = player ? this.getRelation(pid, n.id) : 0;
      const hasTrade = player ? this.hasTradePact(pid, n.id) : false;
      const atWar = player ? this.isAtWar(pid, n.id) : false;
      const isAlly = player ? this.areAllies(pid, n.id) : false;
      const isMyVassal = n.vassalOf === pid;
      const relLabel = getRelationTierLabel(rel, {
        isAlly,
        isMyVassal,
        vassalOfName: !isMyVassal ? overlord?.name ?? null : null,
        hasTradePact: hasTrade,
        hasTruce: truceRem > 0,
        isAtWar: atWar,
      });
      const topOtherTarget = (fallbackSecond && fallbackSecond.id !== n.id ? fallbackSecond : fallbackFirst) ?? n;
      return {
        id: n.id,
        name: n.name,
        capitalName: n.capitalName,
        capitalX: n.capitalX,
        capitalY: n.capitalY,
        hex: n.color.hex,
        flagId: n.flagId,
        isPlayer: n.isPlayer,
        isZombie: !!n.isZombie,
        alive: n.alive,
        landPct: (n.tilesCount / totalLand) * 100,
        troops: Math.round(n.troops),
        tilesCount: n.tilesCount,
        isAlly,
        isTraitor: n.traitorUntil > this.simTime,
        vassalOf: n.vassalOf,
        vassalOfName: overlord?.name ?? null,
        commonwealthId: n.commonwealthId,
        commonwealthName: n.commonwealthName,
        hasTruce: truceRem > 0,
        hasNap: player ? this.hasNonAggression(pid, n.id) : false,
        hasDefensePact: player ? this.hasDefensePact(pid, n.id) : false,
        hasMilitaryAccess: player ? this.hasMilitaryAccess(pid, n.id) : false,
        hasFreeTariff: player ? this.hasFreeTariff(pid, n.id) : false,
        isGuaranteedByPlayer: player ? this.isGuaranteedBy(n.id, pid) : false,
        hasGuaranteedTarget: player ? this.isGuaranteedBy(pid, n.id) : false,
        isSupportingIndep: player ? this.isSupportingIndep(pid, n.id) : false,
        hasEmbargo: player ? this.hasEmbargo(pid, n.id) : false,
        hasClaim: player ? this.hasClaimOn(pid, n.id) : false,
        hasCasusBelli: player ? (player.casusBelliOn?.includes(n.id) ?? false) : false,
        puppetLoyalty: n.vassalOf !== null ? Math.round(n.puppetLoyalty ?? 72) : undefined,
        truceRemaining: truceRem,
        relationToPlayer: rel,
        relationLabel: n.isZombie ? 'Wabah Zombie' : relLabel,
        hasTradePact: hasTrade,
        isAtWarWithPlayer: atWar || !!n.isZombie,
        vassalAttackCooldown: this.getVassalAttackCooldown(n.id),
        proxyAttackCost: player ? this.getProxyAttackCost(pid, n.id, topOtherTarget.id) : 80_000,
        centroidX: n.centroidX,
        centroidY: n.centroidY,
      };
    });

    if (includeLedger) {
      this.cachedLedger = this.buildLedger(totalLand, player, worldTotalPop);
    }

    const buildingsCount = player ? this.getBuildingsCountByOwner(pid) : EMPTY_BUILDINGS_COUNT();

    const activeBattles: ActiveBattleInfo[] = [];
    const seenBattleIds = new Set<number>();
    for (let i = 0; i < this.attacks.length && activeBattles.length < 3; i++) {
      const w = this.attacks[i];
      if ((w.attackerId === pid || w.targetId === pid) && w.troopsRemaining > 0) {
        const atk = this.getNation(w.attackerId);
        const def = w.targetId > 0 ? this.getNation(w.targetId) : undefined;
        seenBattleIds.add(w.id);
        activeBattles.push({
          id: w.id,
          attackerId: w.attackerId,
          attackerName: atk?.name ?? 'Pasukan',
          attackerColor: atk?.color.hex ?? '#38bdf8',
          targetId: w.targetId,
          defenderName: def?.name ?? 'Wilayah Bebas',
          defenderColor: def?.color.hex ?? '#94a3b8',
          isPlayerAttacker: w.attackerId === pid,
          isActive: true,
          originX: w.originX ?? atk?.centroidX ?? w.targetX,
          originY: w.originY ?? atk?.centroidY ?? w.targetY,
          targetX: w.targetX,
          targetY: w.targetY,
          arrowOriginX: w.arrowOriginX ?? w.originX ?? atk?.centroidX ?? w.targetX,
          arrowOriginY: w.arrowOriginY ?? w.originY ?? atk?.centroidY ?? w.targetY,
          arrowMidX: w.arrowMidX ?? ((w.arrowOriginX ?? w.originX ?? w.targetX) + (w.arrowTipX ?? w.targetX)) * 0.5,
          arrowMidY: w.arrowMidY ?? ((w.arrowOriginY ?? w.originY ?? w.targetY) + (w.arrowTipY ?? w.targetY)) * 0.5,
          arrowTipX: w.arrowTipX ?? w.targetX,
          arrowTipY: w.arrowTipY ?? w.targetY,
          initialTroops: Math.round(w.initialTroops),
          troopsRemaining: Math.round(w.troopsRemaining),
          enemyCommittedTroops: Math.round(w.defenderCommittedTroops ?? w.interceptedCounterTroops ?? 0),
          deployedInfantry: w.deployedInfantry ?? 0,
          deployedTanks: w.deployedTanks ?? 0,
          deployedArtillery: w.deployedArtillery ?? 0,
          deployedAir: w.deployedAir ?? 0,
          interceptedCounterTroops: Math.round(w.interceptedCounterTroops ?? 0),
          attackerLosses: Math.round(w.attackerLosses ?? 0),
          defenderLosses: Math.round(w.defenderLosses ?? 0),
          tilesCaptured: w.tilesCaptured ?? 0,
          blockers: this.blockerMaskToLabels(w.blockerMask ?? 0),
        });
      }
    }
    for (let i = 0; i < this.recentBattles.length && activeBattles.length < 3; i++) {
      const rb = this.recentBattles[i];
      if (rb.expiresAt > this.simTime && !seenBattleIds.has(rb.id)) {
        seenBattleIds.add(rb.id);
        activeBattles.push({
          id: rb.id,
          attackerId: rb.attackerId,
          attackerName: rb.attackerName,
          attackerColor: rb.attackerColor,
          targetId: rb.targetId,
          defenderName: rb.defenderName,
          defenderColor: rb.defenderColor,
          isPlayerAttacker: rb.isPlayerAttacker,
          isActive: false,
          originX: rb.originX,
          originY: rb.originY,
          targetX: rb.targetX,
          targetY: rb.targetY,
          arrowOriginX: rb.arrowOriginX ?? rb.originX,
          arrowOriginY: rb.arrowOriginY ?? rb.originY,
          arrowMidX: rb.arrowMidX ?? ((rb.arrowOriginX ?? rb.originX) + (rb.arrowTipX ?? rb.targetX)) * 0.5,
          arrowMidY: rb.arrowMidY ?? ((rb.arrowOriginY ?? rb.originY) + (rb.arrowTipY ?? rb.targetY)) * 0.5,
          arrowTipX: rb.arrowTipX ?? rb.targetX,
          arrowTipY: rb.arrowTipY ?? rb.targetY,
          initialTroops: rb.initialTroops,
          troopsRemaining: rb.troopsRemaining,
          enemyCommittedTroops: rb.enemyCommittedTroops,
          deployedInfantry: rb.deployedInfantry,
          deployedTanks: rb.deployedTanks,
          deployedArtillery: rb.deployedArtillery,
          deployedAir: rb.deployedAir,
          interceptedCounterTroops: rb.interceptedCounterTroops,
          attackerLosses: rb.attackerLosses,
          defenderLosses: rb.defenderLosses,
          tilesCaptured: rb.tilesCaptured,
          blockers: rb.blockers,
        });
      }
    }

    const eraStage = player?.eraStage ?? 'agrarian';
    const eraName = computeHistoricalEra({
      year: this.year,
      simTime: this.simTime,
      techsCount: player?.unlockedTechs?.length ?? 0,
      buildingsTotal: player?.buildingsTotal ?? 0,
      provincesCount: player?.provincesCount ?? 0,
    }).era.name;
    const seasonDef = SEASON_DEFS[this.season];
    const vassalsCount = this.nations.reduce(
      (acc, n) => acc + (n.alive && n.vassalOf === pid ? 1 : 0),
      0
    );
    const intel = computeIntelMetrics({
      simTime: this.simTime,
      tilesCount: player?.tilesCount ?? 0,
      provincesCount: player?.provincesCount ?? 0,
      buildingsTotal: player?.buildingsTotal ?? 0,
      unlockedTechsCount: (player?.unlockedTechs ?? []).length,
      stability: player?.stability ?? 100,
      aggressiveExpansion: player?.aggressiveExpansion ?? 0,
      alliesCount: player?.allies.length ?? 0,
      vassalsCount,
      netGoldPerSec: player?.goldPerSec ?? 0,
      grossGoldPerSec: player?.grossGoldPerSec ?? 0,
      resourceSynergyPct: player?.resourceSynergyPct ?? 0,
      zombieWarningActive,
      season: this.season,
      isHumanMode: this.config.difficulty === 'human_mode',
    });

    return {
      phase: this.phase,
      simTime: this.simTime,
      year: this.year,
      season: this.season,
      seasonName: seasonDef.name,
      seasonRemainingSec: Math.max(1, Math.ceil(42 - (this.simTime % 42))),
      activeWorldEvents: this.activeWorldEvents.map((e) => ({ ...e })),
      zombieWarningActive,
      localPlayerId: pid,
      intel,
      spawnTimer: this.spawnTimer,
      totalLandTiles: totalLand,
      mapWidth: this.gridW,
      mapHeight: this.gridH,
      victoryTargetPct: getVictoryTargetPct(this.config.victoryMode),
      player: player ? { ...player } : null,
      playerLandPct,
      playerFleet,
      playerActiveUnits,
      unitMode: this.unitMode,
      playerDoctrine: player?.doctrine ?? 'balanced',
      playerTrait: player?.trait ?? this.config.playerTrait ?? 'balanced',
      autoCommand: this.autoCommand,
      mapOverlayMode: this.mapOverlayMode,
      eraStage,
      eraName,
      eraProgressPct: player?.eraProgressPct ?? 0,
      researchPoints: Math.round(player?.researchPoints ?? 0),
      researchPerSec: player?.researchPerSec ?? 0,
      unlockedTechs: [...(player?.unlockedTechs ?? [])],
      activeDecrees: { ...(player?.activeDecrees ?? {}) },
      playerPopTotal,
      playerPopMax,
      playerPopGrowthPerSec,
      worldTotalPop,
      playerPopPctWorld,
      taxPolicy: playerTaxPolicy,
      economyDevLevel: playerDevLevel,
      investCost,
      government: player?.government ?? 'republic',
      advisors: player?.advisors ? { ...player.advisors } : {},
      laws: player?.laws ? { ...DEFAULT_NATION_LAWS, ...player.laws } : { ...DEFAULT_NATION_LAWS },
      generals: player?.generals ? [...player.generals] : [],
      budget: { ...this.playerBudgetScratch },
      legacies: [...(player?.legacies ?? [])],
      aggressiveExpansion: Math.round(player?.aggressiveExpansion ?? 0),
      warExhaustion: Math.round(player?.warExhaustion ?? 0),
      globalTension: Math.min(
        100,
        Math.round(
          Math.min(40, (player?.aggressiveExpansion ?? 0) * 0.5) +
            Math.min(30, (this.activeWarsCounts[pid] ?? 0) * 12) +
            (zombieWarningActive ? 25 : 0) +
            Math.min(15, this.activeWorldEvents.length * 6)
        )
      ),
      coalitionActive: this.coalitionTargetId !== null && this.coalitionUntil > this.simTime,
      coalitionTargetId:
        this.coalitionTargetId !== null && this.coalitionUntil > this.simTime ? this.coalitionTargetId : null,
      coalitionTargetName:
        this.coalitionTargetId !== null && this.coalitionUntil > this.simTime
          ? (this.getNation(this.coalitionTargetId)?.name ?? null)
          : null,
      activeWars: player ? this.getActiveWarSummaries(pid) : [],
      missions: player ? this.computeStrategicMissions(player, buildingsCount) : [],
      saveSlots: this.getSaveSlotSummaries(),
      leaderboard,
      ledger: this.cachedLedger,
      aliveNationsCount,
      buildingsCount,
      siloCount: buildingsCount.silo,
      activeBattles,
      events: [...this.events],
      winnerName: this.winnerName,
      winnerColor: this.winnerColor,
      peakLandPct: this.peakLandPct,
      nationsConquered: this.nationsConquered,
      inflationPct: Math.round((player?.inflationPct ?? 2) * 10) / 10,
      nationalDebt: Math.round(player?.nationalDebt ?? 0),
      maxDebtAllowed: player
        ? Math.max(250_000, Math.round(player.tilesCount * 850 + (player.provincesCount ?? 1) * 40_000))
        : 250_000,
      debtInterestPerSec: Math.round((player?.nationalDebt ?? 0) * 0.004),
      foodSubsidy: !!player?.foodSubsidy,
      energySubsidy: !!player?.energySubsidy,
      publicApproval: Math.round(player?.publicApproval ?? 75),
      strikeActive: !!player && (player.strikeUntil ?? 0) > this.simTime,
      supplyChain: (() => {
        if (!player) {
          return { foodBalancePct: 100, energyBalancePct: 100, logisticsPct: 100, economyEfficiencyMult: 1, shortageWarning: null };
        }
        const sc = computeSupplyChainMetrics({
          tilesCount: player.tilesCount,
          farms: this.farmCounts[pid],
          granaries: this.granaryCounts[pid],
          refineries: this.refineryCounts[pid],
          powerplants: this.powerplantCounts[pid],
          ports: this.portCounts[pid],
          logistics: this.logisticsCounts[pid],
          factories: this.factoryCounts[pid],
          foodSubsidy: !!player.foodSubsidy,
          energySubsidy: !!player.energySubsidy,
          embargoCount: this.embargoCounts[pid] ?? 0,
          winterActive: this.season === 'winter',
        });
        return {
          foodBalancePct: sc.foodBalancePct,
          energyBalancePct: sc.energyBalancePct,
          logisticsPct: sc.logisticsPct,
          economyEfficiencyMult: sc.economyEfficiencyMult,
          shortageWarning: sc.shortageWarning,
        };
      })(),
      managedPuppets: player ? this.getManagedPuppets(pid) : [],
      hasSpyHq: this.spyHqCounts[pid] > 0,
      hasIntelBuilding: this.intelCounts[pid] > 0,
      hasCovertTech: player ? this.hasTech(player, 'covert_ops') : false,
      embargoesActiveCount: player ? this.getEmbargoCounts(pid).imposed : 0,
      embargoesOnPlayerCount: player ? this.getEmbargoCounts(pid).suffered : 0,
      historicalEraId: computeHistoricalEra({
        year: this.year,
        simTime: this.simTime,
        techsCount: player?.unlockedTechs?.length ?? 0,
        buildingsTotal: player?.buildingsTotal ?? 0,
        provincesCount: player?.provincesCount ?? 0,
      }).era.id,
      historicalGovId: player?.historicalGovId ?? 'feudalism',
      govTransitionRemainingSec: player ? Math.max(0, Math.ceil((player.govTransitionUntil ?? 0) - this.simTime)) : 0,
      strategistId: player?.strategistId ?? 'napoleon',
      unitComposition: player?.unitComposition ?? { ...DEFAULT_UNIT_COMPOSITION },
      corpsDivisions: player?.corpsDivisions ?? DEFAULT_CORPS_DIVISIONS,
      ...(() => {
        if (!player) return { revolutionRiskPct: 0, revolutionStatus: 'Aman' };
        const maxDebt = Math.max(250_000, Math.round(player.tilesCount * 850 + (player.provincesCount ?? 1) * 40_000));
        const sc = computeSupplyChainMetrics({
          tilesCount: player.tilesCount,
          farms: this.farmCounts[pid],
          granaries: this.granaryCounts[pid],
          refineries: this.refineryCounts[pid],
          powerplants: this.powerplantCounts[pid],
          ports: this.portCounts[pid],
          logistics: this.logisticsCounts[pid],
          factories: this.factoryCounts[pid],
          foodSubsidy: !!player.foodSubsidy,
          energySubsidy: !!player.energySubsidy,
          embargoCount: this.embargoCounts[pid] ?? 0,
          winterActive: this.season === 'winter',
        });
        const era = computeHistoricalEra({
          year: this.year,
          simTime: this.simTime,
          techsCount: player?.unlockedTechs?.length ?? 0,
          buildingsTotal: player.buildingsTotal ?? 0,
          provincesCount: player.provincesCount ?? 0,
        }).era.id;
        const rev = evaluateRevolutionRisk({
          era,
          stability: player.stability,
          publicApproval: player.publicApproval ?? 75,
          inflationPct: player.inflationPct ?? 2,
          warExhaustion: player.warExhaustion ?? 0,
          foodBalancePct: sc.foodBalancePct,
          debtRatio: (player.nationalDebt ?? 0) / Math.max(1, maxDebt),
          taxPolicy: player.taxPolicy ?? 'balanced',
          govTransitionActive: (player.govTransitionUntil ?? 0) > this.simTime,
          hasStrike: (player.strikeUntil ?? 0) > this.simTime,
        });
        return { revolutionRiskPct: rev.riskPct, revolutionStatus: rev.status };
      })(),
    };
  }

  public applyNetworkAction(nationId: number, action: { type: string; [k: string]: unknown }): boolean {
    const nation = this.getNation(nationId);
    if (!nation) return false;
    switch (action.type) {
      case 'spawn':
      case 'spawn_at':
        if (this.phase === 'spawning' || !nation.alive) {
          const ok = this.spawnNationAt(nation, Number(action.gx), Number(action.gy));
          if (ok && this.humanNationIds.has(nationId)) {
            this.updateDynamicProvinces(true);
            this.phase = 'playing';
          }
          return ok;
        }
        return false;
      case 'auto_spawn':
        if (!nation.alive) {
          this.autoSpawnNation(nation);
          if (this.humanNationIds.has(nationId)) {
            this.updateDynamicProvinces(true);
            this.phase = 'playing';
          }
          return true;
        }
        return false;
      case 'attack':
        return this.launchGroundOrNavalAttack(
          nationId,
          Number(action.gx),
          Number(action.gy),
          action.mode as AttackUnitMode | undefined
        );
      case 'boat':
        return this.launchTransportShip(nationId, Number(action.gx), Number(action.gy));
      case 'build':
        return this.placeBuilding(nationId, action.building as BuildingType, Number(action.gx), Number(action.gy));
      case 'build_province':
        return this.buildInProvince(nationId, action.building as BuildingType, Number(action.provinceId));
      case 'nuke':
        return this.launchNuke(
          nationId,
          (action.nuke ?? action.kind) as NukeType,
          Number(action.gx),
          Number(action.gy)
        );
      case 'relocate_capital':
        return this.relocateCapital(nationId, Number(action.gx), Number(action.gy));
      case 'puppet':
      case 'create_puppet':
        return !!this.createPuppetNation(
          nationId,
          (action.provinceIds as number[]) ?? [],
          String(action.puppetName ?? action.name ?? ''),
          (action.flagId as FlagId) ?? 'archipelago',
          Number(action.colorIndex ?? 0)
        );
      case 'troop_ratio':
      case 'set_troop_ratio':
        nation.troopRatio = Math.max(0.05, Math.min(0.95, Number(action.ratio ?? action.value)));
        this.econRatesDirty = true;
        return true;
      case 'attack_ratio':
      case 'set_attack_ratio':
        nation.attackRatio = Math.max(0.01, Math.min(1.0, Number(action.ratio ?? action.value)));
        return true;
      case 'set_doctrine':
        nation.doctrine = (action.doctrine as MilitaryDoctrine) ?? 'balanced';
        this.econRatesDirty = true;
        return true;
      case 'tax_policy':
      case 'set_tax_policy':
        nation.taxPolicy = action.policy as TaxPolicy;
        this.econRatesDirty = true;
        return true;
      case 'invest_econ':
      case 'invest_economy':
        return this.investEconomy(nationId);
      case 'invest_prov_eco':
        return this.investProvinceEconomy(nationId, Number(action.gx), Number(action.gy));
      case 'invest_prov_manpower':
        return this.investProvinceManpower(nationId, Number(action.gx), Number(action.gy));
      case 'fortify_prov':
        return this.fortifyProvince(nationId, Number(action.gx), Number(action.gy));
      case 'assimilate_prov':
        return this.assimilateProvince(nationId, Number(action.gx), Number(action.gy));
      case 'government':
      case 'set_government':
        return this.setGovernment(nationId, action.government as GovernmentType);
      case 'advisor':
      case 'hire_advisor':
        return this.hireAdvisor(nationId, action.role as AdvisorRole);
      case 'law':
      case 'enact_law':
        return this.enactLaw(nationId, action.lawId as NationalLawId);
      case 'unlock_legacy':
        return this.unlockLegacy(nationId, action.legacyId as LegacyId);
      case 'recruit_general':
        return this.recruitGeneral(nationId, action.spec as GeneralSpec);
      case 'promote_general':
        return this.promoteGeneral(nationId, Number(action.generalId));
      case 'tech':
      case 'unlock_tech':
        return this.unlockTech(nationId, action.techId as TechId);
      case 'decree':
      case 'activate_decree':
        return this.activateDecree(nationId, action.decreeId as DecreeId);
      case 'alliance':
      case 'propose_alliance':
        return this.proposeAlliance(nationId, Number(action.targetId));
      case 'break_alliance':
        this.breakAlliance(nationId, Number(action.targetId));
        return true;
      case 'trade':
      case 'propose_trade':
        return this.proposeTradePact(nationId, Number(action.targetId));
      case 'break_trade':
        this.breakTradePact(nationId, Number(action.targetId));
        return true;
      case 'form_commonwealth':
        return this.formOrJoinCommonwealth(nationId, Number(action.targetId));
      case 'vassalize':
        return this.vassalizeNation(nationId, Number(action.targetId));
      case 'release_vassal':
        return this.releaseVassal(nationId, Number(action.targetId));
      case 'annex_vassal':
        return this.annexVassal(nationId, Number(action.targetId));
      case 'command_vassal_attack':
        return this.commandVassalAttack(nationId, Number(action.vassalId), Number(action.targetId));
      case 'contract_proxy_attack':
        return this.contractProxyAttack(nationId, Number(action.mercenaryId), Number(action.targetId));
      case 'propose_truce':
        return this.proposeTruce(nationId, Number(action.targetId));
      case 'send_aid':
        return this.sendAid(nationId, Number(action.targetId), (action.kind as 'gold' | 'troops') ?? 'gold');
      case 'fund_rebellion':
        return this.fundRebellion(nationId, Number(action.targetId));
      case 'send_ultimatum':
        return this.sendUltimatum(nationId, Number(action.targetId));
      case 'diplomatic_action':
        return this.sendDiplomaticAction(
          nationId,
          Number(action.targetId),
          (action.action as 'improve' | 'insult') ?? 'improve'
        );
      case 'negotiate_peace':
        return this.negotiatePeace(nationId, Number(action.targetId), action.terms as PeaceTerms);
      case 'nap':
      case 'propose_nap':
        return this.proposeNonAggression(nationId, Number(action.targetId));
      case 'mil_access':
      case 'toggle_mil_access':
        return this.toggleMilitaryAccess(nationId, Number(action.targetId));
      case 'guarantee':
      case 'toggle_guarantee':
        return this.toggleGuarantee(nationId, Number(action.targetId));
      case 'embargo':
      case 'toggle_embargo':
        return this.toggleEmbargo(nationId, Number(action.targetId));
      case 'claim':
      case 'fabricate_claim':
        return this.fabricateClaim(nationId, Number(action.targetId));
      case 'tribute':
      case 'demand_tribute':
        return this.demandVassalTribute(nationId, Number(action.targetId));
      case 'sabotage_economy':
        return this.sabotageEconomy(nationId, Number(action.targetId));
      case 'steal_research':
        return this.stealResearch(nationId, Number(action.targetId));
      case 'counter_intel':
        return this.counterIntelSweep(nationId);
      case 'scorch_province':
        return this.scorchProvince(nationId, Number(action.provinceId));
      case 'form_coalition':
        return this.formCoalitionAgainst(nationId, Number(action.targetId));
      case 'claim_mission':
        return this.claimMissionReward(nationId, String(action.missionId ?? ''));
      default:
        return false;
    }
  }
}
