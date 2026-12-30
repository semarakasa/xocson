import type { FlagId } from './flags';

export type MapId =
  | 'world'
  | 'aetheria'
  | 'eldoria'
  | 'europe'
  | 'nusantara'
  | 'americas'
  | 'east_asia'
  | 'pangaea';

export type Difficulty = 'casual' | 'standard' | 'brutal' | 'sangat_sulit' | 'human_mode';

export type MilitaryDoctrine = 'balanced' | 'blitzkrieg' | 'trench' | 'attrition';

export type GamePhase = 'title' | 'spawning' | 'playing' | 'paused' | 'victory' | 'defeat';

export type NationTrait = 'balanced' | 'maritime' | 'industrial' | 'militarist' | 'diplomat';
export type VictoryMode = 'classic' | 'blitz' | 'total';
export type MapOverlayMode = 'political' | 'resource' | 'diplomatic' | 'development' | 'season';
export type EraStage = 'agrarian' | 'industrial' | 'modern' | 'atomic';
export type SeasonStage = 'spring' | 'summer' | 'autumn' | 'winter';
export type WorldCrisisMode = 'historical_plus_zombie' | 'pure_historical' | 'zombie_apocalypse';
export type TaxPolicy = 'low' | 'balanced' | 'high';
export type PuppetMandate = 'economy' | 'military' | 'research' | 'defense';
export type PuppetSubsidyMode = 'puppet' | 'subsidy50' | 'subsidy100';
export type DecreeId =
  | 'mobilization'
  | 'stability'
  | 'war_bonds'
  | 'conscription'
  | 'civil_emergency'
  | 'agrarian_reform'
  | 'research_incentive'
  | 'trade_liberalization'
  | 'regional_autonomy'
  | 'central_bank';
export type GovernmentType = 'republic' | 'monarchy' | 'empire' | 'technocracy' | 'junta';
export type AdvisorRole = 'economic' | 'general' | 'research' | 'diplomat';
export type LawCategory = 'economy' | 'military' | 'admin' | 'research';
export type NationalLawId =
  | 'law_feudal_tax'
  | 'law_free_market'
  | 'law_state_industry'
  | 'law_conscription'
  | 'law_professional_army'
  | 'law_elite_guard'
  | 'law_decentralized'
  | 'law_central_bureaucracy'
  | 'law_rapid_assimilation'
  | 'law_scholastic'
  | 'law_open_universities'
  | 'law_war_science';

export interface LawDef {
  id: NationalLawId;
  category: LawCategory;
  name: string;
  cost: number;
  economyMult: number;
  recruitMult: number;
  upkeepMult: number;
  attackMult: number;
  defenseMult: number;
  researchMult: number;
  unrestDecayBonus: number;
  summary: string;
}

export type GeneralSpec = 'attack' | 'defense' | 'siege' | 'logistics';

export interface NationGeneral {
  id: number;
  name: string;
  spec: GeneralSpec;
  level: number; // 1..3
  attackBonusPct: number;
  defenseBonusPct: number;
  speedBonusPct: number;
}

export interface BudgetBreakdown {
  taxGold: number;
  provinceGold: number;
  productionGold: number;
  tradeGold: number;
  grossGold: number;
  armyUpkeep: number;
  buildingUpkeep: number;
  fleetUpkeep: number;
  warUpkeep: number;
  courtUpkeep: number;
  netGold: number;
}

export type LegacyId =
  | 'imperial_administration'
  | 'citizen_army'
  | 'mercantile_guilds'
  | 'scientific_academy'
  | 'grand_diplomacy'
  | 'fortress_state';

export interface AdvisorState {
  role: AdvisorRole;
  level: number; // 1..3
  name: string;
}

export interface PeaceTerms {
  demandProvinces?: number; // 0..6
  warReparations?: boolean;
  vassalize?: boolean;
  humiliate?: boolean;
  dmz?: boolean;
  returnAllyTerritory?: boolean;
}

export interface WarSummary {
  enemyId: number;
  enemyName: string;
  enemyColor: string;
  warscore: number; // -100..+100 from nation's perspective
  playerCasualties: number;
  enemyCasualties: number;
  enemyCapitalFallen: boolean;
  enemyTiles: number;
  canEnforcePeace: boolean;
  aeCostEstimate: number;
}

export interface BattleOddsPreview {
  targetX: number;
  targetY: number;
  targetOwnerId: number;
  targetOwnerName: string;
  targetOwnerColor: string;
  terrainName: string;
  provinceName: string;
  terrainMult: number;
  fortMult: number;
  supplyMult: number;
  winChancePct: number;
  estimatedCostPerTile: number;
  advantageLabel: 'Sangat Menguntungkan' | 'Unggul' | 'Seimbang' | 'Berisiko' | 'Bahaya Berat';
  hint: string;
}

export interface StrategicMission {
  id: string;
  title: string;
  desc: string;
  progressPct: number;
  completed: boolean;
  claimed?: boolean;
  rewardLabel: string;
  rewardGold?: number;
  rewardRp?: number;
}

export interface ActiveWorldEvent {
  id: string;
  title: string;
  kind: 'plague' | 'slump' | 'boom' | 'zombie' | 'history';
  desc: string;
  remainingSec: number;
  affectedBiome?: BiomeType;
  economyMult: number;
  popGrowthMult: number;
  regionHint: string;
}

export interface IntelMetrics {
  iqScore: number; // 70..165
  eqScore: number; // 70..165
  overallGrade: string;
  tacticalEfficiencyPct: number;
  economicRoiPct: number;
  diplomaticIndex: number;
  activeInsightTitle: string;
  activeInsightBody: string;
  historyLesson: string;
}

export type TechId =
  | 'agrarian_mech'
  | 'free_ports'
  | 'digital_bonds'
  | 'composite_armor'
  | 'supply_chain'
  | 'elite_command'
  | 'phased_radar'
  | 'stealth_air'
  | 'aegis_shield'
  | 'diplomatic_corps'
  | 'covert_ops'
  | 'thermonuclear_warheads';

export const GRID_W = 3000;
export const GRID_H = 2000;
export const WORLD_GRID_W = 3000;
export const WORLD_GRID_H = 2000;
export const TOTAL_MAP_PIXELS = GRID_W * GRID_H; // 6,000,000 pixels (6 MP)
export const WORLD_MAP_PIXELS = WORLD_GRID_W * WORLD_GRID_H; // 6,000,000 pixels (6 MP)
export const TARGET_PROVINCES = 30000;
export const VICTORY_LAND_PCT = 85;
export const CAPITAL_RELOCATE_COOLDOWN_SEC = 360; // 6 minutes

export function getMapDimensions(_mapId: MapId): { width: number; height: number } {
  return { width: WORLD_GRID_W, height: WORLD_GRID_H };
}

export enum TerrainType {
  DeepWater = 0,
  CoastalWater = 1,
  Plains = 2,
  Highlands = 3,
  Mountain = 4,
}

export enum BiomeType {
  Ocean = 0,
  Fertile = 1, // Tanah Subur & Padang Rumput
  Forest = 2, // Rimba Tropis / Taiga
  Desert = 3, // Gurun Kering & Stepa Tandus
  Tundra = 4, // Tundra Beku / Kutub
  Highland = 5, // Dataran Tinggi Berbatu
  Mountain = 6, // Pegunungan Terjal
}

export enum ResourceType {
  None = 0,
  VolcanicFertile = 1, // Tanah Vulkanik & Aluvial Subur
  Energy = 2, // Minyak, Gas & Batu Bara
  Minerals = 3, // Nikel, Emas, Tembaga & Besi
  TimberSpice = 4, // Rimba Rempah & Kayu Tropis/Taiga
  MaritimeStrait = 5, // Selat Dagang & Perairan Strategis
}

export type BuildingType =
  | 'city'
  | 'port'
  | 'defense'
  | 'factory'
  | 'silo'
  | 'sam'
  | 'farm'
  | 'academy'
  | 'bank'
  | 'barracks'
  | 'university'
  | 'radar'
  | 'shipyard'
  | 'refinery'
  | 'bunker'
  | 'embassy'
  | 'logistics'
  | 'artillery'
  | 'intel'
  | 'airbase'
  | 'arsenal'
  | 'hospital'
  | 'powerplant'
  | 'granary'
  | 'court'
  | 'market'
  | 'monument'
  | 'spy_hq';

export type NukeType = 'atom' | 'hydrogen' | 'mirv';

export type CombatUnitKind = 'infantry' | 'tank' | 'artillery' | 'helicopter' | 'bomber';
export type AttackUnitMode = 'combined' | 'tank' | 'helicopter' | 'bomber';

export interface CombatUnit {
  id: number;
  kind: CombatUnitKind;
  ownerId: number;
  targetId: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  hp: number;
  maxHp: number;
  power: number;
  cooldown: number;
  age: number;
  maxAge: number;
}

export type BuildingViewMode = 'compact' | 'detailed' | 'hidden';
export type BuildingCategory = 'ekonomi' | 'militer' | 'maritim' | 'strategis';

export interface BuildingDef {
  type: BuildingType;
  category: BuildingCategory;
  name: string;
  shortName: string;
  hotkey: string;
  baseCost: number;
  costMultiplier: number;
  upkeepPerSec: number;
  desc: string;
  purposeSummary: string;
  biomeNote: string;
  coastalOnly?: boolean;
}

export interface NukeDef {
  type: NukeType;
  name: string;
  shortName: string;
  hotkey: string;
  cost: number;
  radius: number;
  falloutDuration: number;
  desc: string;
}

export interface NationColor {
  name: string;
  hex: string;
  rgb: [number, number, number];
  borderRgb: [number, number, number];
}

export interface Nation {
  id: number; // 1..N (0 = neutral)
  name: string;
  capitalName: string;
  isPlayer: boolean;
  isZombie?: boolean;
  alive: boolean;
  color: NationColor;
  flagId: FlagId;
  troops: number;
  workers: number;
  gold: number;
  maxPop: number;
  troopRatio: number; // 0..1 (fraction of pop allocated to troops vs workers)
  attackRatio: number; // 0.01..1
  tilesCount: number;
  capitalX: number;
  capitalY: number;
  capitalRelocateCooldown?: number;
  centroidX: number;
  centroidY: number;
  allies: number[]; // nation IDs
  vassalOf: number | null; // overlord nation ID if subjugated
  commonwealthId: number | null; // ID of commonwealth leader / bloc
  commonwealthName: string | null;
  stability: number; // 0..100, low stability risks revolution
  traitorUntil: number; // simTime in seconds
  aiPersonality?: 'expansionist' | 'economist' | 'warmonger' | 'naval' | 'diplomat';
  doctrine?: MilitaryDoctrine;
  trait?: NationTrait;
  government?: GovernmentType;
  advisors?: Partial<Record<AdvisorRole, AdvisorState>>;
  laws?: Partial<Record<LawCategory, NationalLawId>>;
  generals?: NationGeneral[];
  legacies?: LegacyId[];
  aggressiveExpansion?: number;
  warExhaustion?: number;
  warReparationsTo?: number | null;
  warReparationsUntil?: number;
  researchPoints?: number;
  researchPerSec?: number;
  unlockedTechs?: TechId[];
  activeDecrees?: Partial<Record<DecreeId, number>>;
  eraStage?: EraStage;
  eraProgressPct?: number;
  aiNextThink: number;
  aiNukeCooldown: number;
  goldPerSec: number;
  grossGoldPerSec?: number;
  upkeepPerSec?: number;
  tradePartnersCount?: number;
  troopsPerSec: number;
  provincesCount?: number;
  provinceGoldPerSec?: number;
  resourceSynergyPct?: number;
  buildingsTotal?: number;
  taxPolicy?: TaxPolicy;
  economyDevLevel?: number;
  popGrowthPerSec?: number;
  // Realistic Puppet Policy (when vassalOf !== null)
  puppetLoyalty?: number; // 0..100
  puppetMandate?: PuppetMandate;
  puppetTributePct?: number; // 0..50
  puppetSdaSharePct?: number; // 0..40
  puppetMilitaryAccess?: boolean;
  puppetForceJoinWar?: boolean;
  puppetForceEmbargo?: boolean;
  // Realistic Fiscal, Inflation & Domestic Approval
  inflationPct?: number; // 0..60
  nationalDebt?: number; // gold owed
  foodSubsidy?: boolean;
  energySubsidy?: boolean;
  publicApproval?: number; // 0..100
  strikeUntil?: number; // simTime when strike ends
  dmzUntil?: number;
  casusBelliOn?: number[];
  // Grand Strategy: Historical Government, Strategist Doctrine & Corps
  historicalGovId?: string;
  govTransitionUntil?: number;
  strategistId?: string;
  unitComposition?: Record<string, number>;
  corpsDivisions?: Array<{
    id: 'main' | 'west' | 'reserve' | 'siege';
    name: string;
    mission: 'serang' | 'bertahan' | 'cadangan' | 'kepung';
    sharePct: number;
    moralePct: number;
    disciplinePct: number;
    exhaustionPct: number;
  }>;
}

export interface Building {
  id: number;
  type: BuildingType;
  ownerId: number;
  x: number;
  y: number;
  hp: number;
  cooldown: number; // for SAM / Port / Shipyard / Silo
  pulse: number;
  efficiencyPct?: number; // 100 = baseline, 185 = +85% regional resource bonus
}

export interface AttackWave {
  id: number;
  attackerId: number;
  targetId: number; // 0 for neutral, or nation id
  troopsRemaining: number;
  initialTroops: number;
  frontier: number[]; // grid cell indices
  frontierHead?: number;
  visited: Set<number>;
  originX?: number;
  originY?: number;
  targetX: number;
  targetY: number;
  arrowOriginX?: number;
  arrowOriginY?: number;
  arrowMidX?: number;
  arrowMidY?: number;
  arrowTipX?: number;
  arrowTipY?: number;
  arrowDirX?: number;
  arrowDirY?: number;
  arrowSpanLen?: number;
  deployedInfantry?: number;
  deployedTanks?: number;
  deployedArtillery?: number;
  deployedAir?: number;
  interceptedCounterTroops?: number;
  defenderCommittedTroops?: number;
  defenderLosses?: number;
  attackerLosses?: number;
  tilesCaptured?: number;
  blockerMask?: number; // bitmask of enemy defense blockers encountered
}

export type NavalKind = 'transport' | 'warship' | 'trade';

export interface NavalUnit {
  id: number;
  kind: NavalKind;
  ownerId: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  troops: number; // for transport
  hp: number;
  maxHp: number;
  goldPayload: number; // for trade
  targetNationId?: number;
  targetPortId?: number;
  cooldown: number;
  stuckTime?: number;
  prevGoalDist?: number;
  lastProgressX?: number;
  lastProgressY?: number;
  stuckRetries?: number;
  preyIgnoreTimer?: number;
  landFallbackTime?: number;
  waypoints?: Array<{ x: number; y: number }>;
  waypointIndex?: number;
}

export interface Missile {
  id: number;
  kind: NukeType | 'warhead' | 'sam_interceptor';
  ownerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  progress: number; // 0..1
  speed: number;
  radius: number;
  falloutDuration: number;
  targetMissileId?: number;
  hasSplit?: boolean;
}

export interface VisualEffect {
  id: number;
  kind: 'explosion' | 'shockwave' | 'cannon' | 'intercept' | 'capture_spark' | 'airstrike' | 'artillery_shell';
  x: number;
  y: number;
  tx?: number;
  ty?: number;
  age: number;
  duration: number;
  radius: number;
  color: string;
}

export interface GameEvent {
  id: number;
  text: string;
  tone: 'info' | 'war' | 'alliance' | 'nuke' | 'victory' | 'crisis';
  time: number;
}

export type SpeedMultiplier = 0.25 | 0.5 | 1 | 2;

export interface GameConfig {
  mapId: MapId;
  difficulty: Difficulty;
  botCount: number;
  playerName: string;
  playerCapitalName?: string;
  playerColorIndex: number;
  playerFlagId: FlagId;
  speedMultiplier: SpeedMultiplier;
  playerTrait?: NationTrait;
  victoryMode?: VictoryMode;
  crisisMode?: WorldCrisisMode;
  mapSeed?: number;
  localPlayerId?: number;
  humanPlayerNames?: Array<{
    nationId: number;
    name: string;
    capitalName?: string;
    colorIndex: number;
    flagId: FlagId;
  }>;
  isOnlineRoom?: boolean;
  roomCode?: string;
}

export interface FleetStats {
  activeShips: number;
  maxShips: number;
  transports: number;
  warships: number;
  tradeShips: number;
}

export interface LeaderboardEntry {
  id: number;
  name: string;
  capitalName: string;
  capitalX: number;
  capitalY: number;
  hex: string;
  flagId: FlagId;
  isPlayer: boolean;
  isZombie?: boolean;
  alive: boolean;
  landPct: number;
  troops: number;
  tilesCount: number;
  isAlly: boolean;
  isTraitor: boolean;
  vassalOf: number | null;
  vassalOfName: string | null;
  commonwealthId: number | null;
  commonwealthName: string | null;
  hasTruce: boolean;
  truceRemaining: number;
  hasNap?: boolean;
  hasDefensePact?: boolean;
  hasMilitaryAccess?: boolean;
  hasFreeTariff?: boolean;
  isGuaranteedByPlayer?: boolean;
  hasGuaranteedTarget?: boolean;
  isSupportingIndep?: boolean;
  hasEmbargo?: boolean;
  hasClaim?: boolean;
  hasCasusBelli?: boolean;
  puppetLoyalty?: number;
  relationToPlayer: number;
  relationLabel: string;
  hasTradePact: boolean;
  isAtWarWithPlayer: boolean;
  vassalAttackCooldown: number;
  proxyAttackCost: number;
  centroidX: number;
  centroidY: number;
}

export interface NationLedgerEntry {
  id: number;
  rank: number;
  name: string;
  capitalName: string;
  hex: string;
  flagId: FlagId;
  isPlayer: boolean;
  isZombie?: boolean;
  powerScore: number;
  population: number;
  troops: number;
  workers: number;
  maxPop: number;
  tilesCount: number;
  landPct: number;
  provincesCount: number;
  gold: number;
  goldPerSec: number;
  grossGoldPerSec: number;
  stability: number;
  buildingsTotal: number;
  doctrine: MilitaryDoctrine;
  government?: GovernmentType;
  eraStage: EraStage;
  techCount: number;
  economyDevLevel: number;
  popPctWorld: number;
  capitalIntact: boolean;
  capitalRebuildRemaining: number;
  vassalOfName: string | null;
  commonwealthName: string | null;
  relationToPlayer: number;
  relationLabel: string;
  isAlly: boolean;
  isAtWarWithPlayer: boolean;
  centroidX: number;
  centroidY: number;
}

export interface ActiveBattleInfo {
  id: number;
  attackerId: number;
  attackerName: string;
  attackerColor: string;
  targetId: number;
  defenderName: string;
  defenderColor: string;
  isPlayerAttacker: boolean;
  isActive: boolean;
  originX: number;
  originY: number;
  targetX: number;
  targetY: number;
  arrowOriginX: number;
  arrowOriginY: number;
  arrowMidX?: number;
  arrowMidY?: number;
  arrowTipX: number;
  arrowTipY: number;
  initialTroops: number;
  troopsRemaining: number;
  enemyCommittedTroops: number;
  deployedInfantry: number;
  deployedTanks: number;
  deployedArtillery: number;
  deployedAir: number;
  interceptedCounterTroops: number;
  attackerLosses: number;
  defenderLosses: number;
  tilesCaptured: number;
  blockers: string[];
}

export interface SaveSlotSummary {
  slot: number;
  occupied: boolean;
  playerName?: string;
  mapId?: MapId;
  simTime?: number;
  landPct?: number;
  savedAt?: number;
}

export interface GameSnapshot {
  phase: GamePhase;
  localPlayerId: number;
  simTime: number;
  year: number;
  season: SeasonStage;
  seasonName: string;
  seasonRemainingSec: number;
  activeWorldEvents: ActiveWorldEvent[];
  zombieWarningActive: boolean;
  intel: IntelMetrics;
  spawnTimer: number;
  totalLandTiles: number;
  mapWidth: number;
  mapHeight: number;
  victoryTargetPct: number;
  player: Nation | null;
  playerLandPct: number;
  playerFleet: FleetStats;
  playerActiveUnits: number;
  unitMode: AttackUnitMode;
  playerDoctrine: MilitaryDoctrine;
  playerTrait: NationTrait;
  government: GovernmentType;
  advisors: Partial<Record<AdvisorRole, AdvisorState>>;
  laws: Partial<Record<LawCategory, NationalLawId>>;
  generals: NationGeneral[];
  budget: BudgetBreakdown;
  legacies: LegacyId[];
  aggressiveExpansion: number;
  warExhaustion: number;
  globalTension: number;
  coalitionActive: boolean;
  coalitionTargetId: number | null;
  coalitionTargetName: string | null;
  activeWars: WarSummary[];
  missions: StrategicMission[];
  autoCommand: boolean;
  mapOverlayMode: MapOverlayMode;
  eraStage: EraStage;
  eraName: string;
  eraProgressPct: number;
  researchPoints: number;
  researchPerSec: number;
  unlockedTechs: TechId[];
  activeDecrees: Partial<Record<DecreeId, number>>;
  playerPopTotal: number;
  playerPopMax: number;
  playerPopGrowthPerSec: number;
  worldTotalPop: number;
  playerPopPctWorld: number;
  taxPolicy: TaxPolicy;
  economyDevLevel: number;
  investCost: number;
  saveSlots: SaveSlotSummary[];
  aliveNationsCount?: number;
  leaderboard: LeaderboardEntry[];
  ledger: NationLedgerEntry[];
  buildingsCount: Record<BuildingType, number>;
  siloCount: number;
  activeBattles: ActiveBattleInfo[];
  events: GameEvent[];
  winnerName: string | null;
  winnerColor: string | null;
  peakLandPct: number;
  nationsConquered: number;
  // Realistic Geopolitical & Fiscal Snapshot
  inflationPct: number;
  nationalDebt: number;
  maxDebtAllowed: number;
  debtInterestPerSec: number;
  foodSubsidy: boolean;
  energySubsidy: boolean;
  publicApproval: number;
  strikeActive: boolean;
  supplyChain: {
    foodBalancePct: number;
    energyBalancePct: number;
    logisticsPct: number;
    economyEfficiencyMult: number;
    shortageWarning: string | null;
  };
  managedPuppets: ManagedPuppetSummary[];
  hasSpyHq: boolean;
  hasIntelBuilding: boolean;
  hasCovertTech: boolean;
  embargoesActiveCount: number;
  embargoesOnPlayerCount: number;
  historicalEraId?: string;
  historicalGovId?: string;
  govTransitionRemainingSec?: number;
  strategistId?: string;
  unitComposition?: Record<string, number>;
  corpsDivisions?: Array<{
    id: 'main' | 'west' | 'reserve' | 'siege';
    name: string;
    mission: 'serang' | 'bertahan' | 'cadangan' | 'kepung';
    sharePct: number;
    moralePct: number;
    disciplinePct: number;
    exhaustionPct: number;
  }>;
  revolutionRiskPct?: number;
  revolutionStatus?: string;
}

export interface ManagedPuppetSummary {
  id: number;
  name: string;
  hex: string;
  flagId: FlagId;
  gold: number;
  troops: number;
  tilesCount: number;
  stability: number;
  loyalty: number;
  mandate: PuppetMandate;
  tributePct: number;
  sdaSharePct: number;
  militaryAccess: boolean;
  forceJoinWar: boolean;
  forceEmbargo: boolean;
  provinces: Array<{ id: number; name: string; isCoastal: boolean; centerX: number; centerY: number }>;
  buildingsCount: number;
}

export interface ProvinceInfo {
  id: number;
  name: string;
  biome: BiomeType;
  terrainType: TerrainType;
  terrainName: string;
  ownerId: number;
  ownerName: string;
  ownerColorHex: string;
  ownerSharePct: number;
  playerSharePct: number;
  baseTax: number;
  population: number;
  tileCount: number;
  isCoastal: boolean;
  centerX: number;
  centerY: number;
  buildingsInProvince: number;
  maxSlots: number;
  provinceBuildings: BuildingType[];
  economyLevel: number;
  manpowerLevel: number;
  fortLevel: number;
  defenseBonusPct: number;
  unrestPct: number;
  assimilatedPct: number;
  assimilateCost: number;
  provinceIncomePerSec: number;
  investEconomyCost: number;
  investManpowerCost: number;
  fortifyCost: number;
  resource: ResourceType;
  resourceName: string;
  bestBuildingsHint: string;
  seasonalModPct: number;
  isCapitalProvince?: boolean;
  capitalRelocateCooldown?: number;
  isScorched?: boolean;
}
