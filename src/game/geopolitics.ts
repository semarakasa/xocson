import {
  BuildingType,
  DecreeId,
  PuppetMandate,
  PuppetSubsidyMode,
  TaxPolicy,
} from './types';

export interface PuppetPolicyDef {
  mandate: PuppetMandate;
  label: string;
  shortLabel: string;
  loyaltyDeltaPerMin: number;
  desc: string;
}

export const PUPPET_MANDATE_DEFS: Record<PuppetMandate, PuppetPolicyDef> = {
  economy: {
    mandate: 'economy',
    label: 'Ekonomi & Pajak',
    shortLabel: 'Ekonomi',
    loyaltyDeltaPerMin: 2,
    desc: 'AI fokus membangun kota, pasar & pertanian untuk menambah upeti emas.',
  },
  military: {
    mandate: 'military',
    label: 'Militer & Wajib Militer',
    shortLabel: 'Militer',
    loyaltyDeltaPerMin: -3,
    desc: 'AI memprioritaskan barak, benteng & rekrutmen pasukan cepat.',
  },
  research: {
    mandate: 'research',
    label: 'Riset & Infrastruktur',
    shortLabel: 'Riset',
    loyaltyDeltaPerMin: 3,
    desc: 'AI membangun universitas, kilang energi & logistik strategis.',
  },
  defense: {
    mandate: 'defense',
    label: 'Pertahanan Perbatasan',
    shortLabel: 'Bertahan',
    loyaltyDeltaPerMin: 1,
    desc: 'AI menjaga perbatasan, membangun bunker & menangkis serangan lawan.',
  },
};

export interface ExtendedDecreeDef {
  id: DecreeId;
  name: string;
  cost: number;
  durationSec: number;
  pros: string;
  cons: string;
  goldMult?: number;
  recruitMult?: number;
  stabilityDelta?: number;
  popGrowthMult?: number;
  researchMult?: number;
  inflationDelta?: number;
  inflationPerSec?: number;
  approvalDelta?: number;
}

export const EXTENDED_DECREE_DEFS: Record<DecreeId, ExtendedDecreeDef> = {
  mobilization: {
    id: 'mobilization',
    name: 'Mobilisasi Total',
    cost: 45_000,
    durationSec: 45,
    pros: '+45% rekrutmen & +12% daya serang',
    cons: '-15% pendapatan pajak, +4% inflasi',
    goldMult: 0.85,
    recruitMult: 1.45,
    inflationDelta: 4,
    inflationPerSec: 0.08,
  },
  stability: {
    id: 'stability',
    name: 'Stabilisasi Nasional',
    cost: 35_000,
    durationSec: 50,
    pros: '+14 stabilitas & +10 opini publik',
    cons: 'Biaya administrasi rutin',
    stabilityDelta: 14,
    approvalDelta: 10,
  },
  war_bonds: {
    id: 'war_bonds',
    name: 'Obligasi Perang',
    cost: 15_000,
    durationSec: 55,
    pros: '+30% pajak & kas cepat',
    cons: '+5% inflasi, -6 opini publik',
    goldMult: 1.3,
    inflationDelta: 5,
    approvalDelta: -6,
  },
  conscription: {
    id: 'conscription',
    name: 'Wajib Militer',
    cost: 30_000,
    durationSec: 60,
    pros: '+55% laju pasukan',
    cons: '-12% populasi tumbuh, -8 stabilitas, -8 opini',
    recruitMult: 1.55,
    popGrowthMult: 0.88,
    stabilityDelta: -8,
    approvalDelta: -8,
  },
  civil_emergency: {
    id: 'civil_emergency',
    name: 'Darurat Sipil',
    cost: 40_000,
    durationSec: 45,
    pros: '+20 stabilitas, redam mogok & separatis',
    cons: '-20% emas, -15% RP, -10 opini publik',
    goldMult: 0.8,
    researchMult: 0.85,
    stabilityDelta: 20,
    approvalDelta: -10,
  },
  agrarian_reform: {
    id: 'agrarian_reform',
    name: 'Reforma Agraria',
    cost: 55_000,
    durationSec: 65,
    pros: '+25% pertumbuhan populasi, +15% pangan, +8 opini',
    cons: '-8% pajak jangka pendek',
    goldMult: 0.92,
    popGrowthMult: 1.25,
    approvalDelta: 8,
  },
  research_incentive: {
    id: 'research_incentive',
    name: 'Insentif Riset & Pendidikan',
    cost: 60_000,
    durationSec: 60,
    pros: '+45% poin riset (RP), +4 stabilitas',
    cons: '-12% pendapatan pajak',
    goldMult: 0.88,
    researchMult: 1.45,
    stabilityDelta: 4,
  },
  trade_liberalization: {
    id: 'trade_liberalization',
    name: 'Liberalisasi Dagang',
    cost: 35_000,
    durationSec: 60,
    pros: '+28% emas & dagang, -3% inflasi',
    cons: '-4 stabilitas lokal',
    goldMult: 1.28,
    inflationDelta: -3,
    stabilityDelta: -4,
  },
  regional_autonomy: {
    id: 'regional_autonomy',
    name: 'Otonomi Daerah',
    cost: 28_000,
    durationSec: 70,
    pros: '+14 stabilitas, +12 opini publik, -kerusuhan provinsi',
    cons: '-12% pajak pusat',
    goldMult: 0.88,
    stabilityDelta: 14,
    approvalDelta: 12,
  },
  central_bank: {
    id: 'central_bank',
    name: 'Kontrol Bank Sentral',
    cost: 50_000,
    durationSec: 50,
    pros: '-10% inflasi, +6 stabilitas fiskal',
    cons: '-10% pertumbuhan kas sementara',
    goldMult: 0.9,
    inflationDelta: -10,
    inflationPerSec: -0.22,
    stabilityDelta: 6,
  },
};

export const ALL_DECREE_IDS: DecreeId[] = [
  'mobilization',
  'stability',
  'war_bonds',
  'conscription',
  'civil_emergency',
  'agrarian_reform',
  'research_incentive',
  'trade_liberalization',
  'regional_autonomy',
  'central_bank',
];

export interface PuppetBuildCostSplit {
  playerCost: number;
  puppetCost: number;
  loyaltyDelta: number;
  instant: boolean;
}

const MILITARY_BUILDINGS = new Set<BuildingType>([
  'defense',
  'barracks',
  'bunker',
  'artillery',
  'arsenal',
  'airbase',
  'silo',
  'sam',
  'radar',
  'spy_hq',
]);

export function computePuppetBuildSplit(
  baseCost: number,
  buildingType: BuildingType,
  subsidyMode: PuppetSubsidyMode
): PuppetBuildCostSplit {
  const isMil = MILITARY_BUILDINGS.has(buildingType);
  if (subsidyMode === 'subsidy100') {
    return {
      playerCost: Math.round(baseCost),
      puppetCost: 0,
      loyaltyDelta: isMil ? 3 : 7,
      instant: true,
    };
  }
  if (subsidyMode === 'subsidy50') {
    const half = Math.round(baseCost * 0.5);
    return {
      playerCost: half,
      puppetCost: baseCost - half,
      loyaltyDelta: isMil ? -2 : 2,
      instant: true,
    };
  }
  return {
    playerCost: 0,
    puppetCost: Math.round(baseCost),
    loyaltyDelta: isMil ? -14 : -7,
    instant: false,
  };
}

export function computePuppetLoyaltyTarget(params: {
  tributePct: number;
  sdaSharePct: number;
  militaryAccess: boolean;
  forceJoinWar: boolean;
  forceEmbargo: boolean;
  mandate: PuppetMandate;
  relationToOverlord: number;
}): number {
  const tributePenalty = params.tributePct * 0.65;
  const sdaPenalty = params.sdaSharePct * 0.35;
  const accessPenalty = params.militaryAccess ? 4 : 0;
  const warPenalty = params.forceJoinWar ? 14 : 0;
  const embargoPenalty = params.forceEmbargo ? 7 : 0;
  const mandateMod =
    params.mandate === 'military'
      ? -8
      : params.mandate === 'research'
        ? 6
        : params.mandate === 'economy'
          ? 2
          : 4;
  const relBonus = Math.max(-25, Math.min(25, params.relationToOverlord * 0.25));
  return Math.max(
    0,
    Math.min(100, Math.round(88 + mandateMod + relBonus - tributePenalty - sdaPenalty - accessPenalty - warPenalty - embargoPenalty))
  );
}

export function shouldPuppetRefuseOrder(loyalty: number, orderSeverity: number): boolean {
  if (loyalty < 20) return true;
  if (loyalty < 35 && orderSeverity >= 2) return true;
  if (loyalty < 48 && orderSeverity >= 3) return true;
  return false;
}

export interface UltimatumChanceResult {
  chancePct: number;
  ratio: number;
  label: string;
}

export function computeUltimatumChance(params: {
  senderTroops: number;
  targetTroops: number;
  targetStability: number;
  targetAlliesCount: number;
  demandKind: 'territory' | 'tribute' | 'vassal';
}): UltimatumChanceResult {
  const ratio = params.senderTroops / Math.max(100, params.targetTroops);
  const base =
    params.demandKind === 'tribute'
      ? 24
      : params.demandKind === 'territory'
        ? 14
        : 4;
  const strengthBonus = Math.min(62, Math.max(-28, (ratio - 1) * 26));
  const stabBonus = Math.max(-12, (60 - params.targetStability) * 0.38);
  const allyPenalty = params.targetAlliesCount * 11;
  const chancePct = Math.max(3, Math.min(95, Math.round(base + strengthBonus + stabBonus - allyPenalty)));
  const label =
    chancePct >= 70
      ? 'Sangat Tinggi'
      : chancePct >= 45
        ? 'Cukup Baik'
        : chancePct >= 25
          ? 'Berisiko'
          : 'Sangat Rendah';
  return { chancePct, ratio, label };
}

export interface MultiPeaceCost {
  totalCost: number;
  canEnforce: boolean;
  aeGain: number;
}

export function computeMultiPeaceCost(params: {
  warscore: number;
  demandProvinces: number;
  warReparations: boolean;
  vassalize: boolean;
  humiliate: boolean;
  dmz: boolean;
  returnAllyTerritory: boolean;
}): MultiPeaceCost {
  const totalCost =
    params.demandProvinces * 14 +
    (params.warReparations ? 16 : 0) +
    (params.humiliate ? 14 : 0) +
    (params.vassalize ? 48 : 0) +
    (params.dmz ? 12 : 0) +
    (params.returnAllyTerritory ? 10 : 0);
  const aeGain =
    params.demandProvinces * 6 +
    (params.vassalize ? 18 : 0) +
    (params.warReparations ? 4 : 0) +
    (params.dmz ? 2 : 0);
  return {
    totalCost,
    canEnforce: params.warscore + 12 >= totalCost,
    aeGain,
  };
}

export interface SupplyChainMetrics {
  foodBalancePct: number; // 0..160
  energyBalancePct: number; // 0..160
  logisticsPct: number; // 50..145
  economyEfficiencyMult: number; // 0.55..1.35
  stabilityDeltaPerMin: number;
  shortageWarning: string | null;
}

export function computeSupplyChainMetrics(params: {
  tilesCount: number;
  farms: number;
  granaries: number;
  refineries: number;
  powerplants: number;
  ports: number;
  logistics: number;
  factories: number;
  foodSubsidy: boolean;
  energySubsidy: boolean;
  embargoCount: number;
  winterActive: boolean;
}): SupplyChainMetrics {
  const demandScale = Math.max(1, params.tilesCount / 90 + params.factories * 0.45);
  const foodSupply =
    (params.tilesCount * 0.011 + params.farms * 1.45 + params.granaries * 1.8) *
    (params.foodSubsidy ? 1.28 : 1) *
    (params.winterActive ? 0.84 : 1);
  const energySupply =
    (0.65 + params.refineries * 1.7 + params.powerplants * 2.1 + params.ports * 0.35) *
    (params.energySubsidy ? 1.22 : 1) *
    Math.max(0.65, 1 - params.embargoCount * 0.12);

  const foodBalancePct = Math.max(25, Math.min(160, Math.round((foodSupply / demandScale) * 100)));
  const energyBalancePct = Math.max(25, Math.min(160, Math.round((energySupply / demandScale) * 100)));
  const logisticsPct = Math.max(
    55,
    Math.min(145, Math.round(80 + params.ports * 8 + params.logistics * 14 - params.embargoCount * 9))
  );

  let mult = 1.0;
  if (foodBalancePct < 75) mult *= 0.82;
  else if (foodBalancePct >= 115) mult *= 1.08;
  if (energyBalancePct < 75) mult *= 0.8;
  else if (energyBalancePct >= 115) mult *= 1.1;
  mult *= 0.72 + (logisticsPct / 100) * 0.28;
  mult = Math.max(0.55, Math.min(1.35, mult));

  let stabilityDeltaPerMin = 0;
  let shortageWarning: string | null = null;
  if (foodBalancePct < 70 && energyBalancePct < 70) {
    stabilityDeltaPerMin = -8;
    shortageWarning = 'Krisis pangan & energi! Produksi & stabilitas turun.';
  } else if (foodBalancePct < 70) {
    stabilityDeltaPerMin = -5;
    shortageWarning = 'Defisit pangan! Bangun Pertanian/Lumbung atau aktifkan subsidi.';
  } else if (energyBalancePct < 70) {
    stabilityDeltaPerMin = -4;
    shortageWarning = 'Defisit energi! Bangun Kilang Energi/Pembangkit atau subsidi.';
  }

  return {
    foodBalancePct,
    energyBalancePct,
    logisticsPct,
    economyEfficiencyMult: mult,
    stabilityDeltaPerMin,
    shortageWarning,
  };
}

export function computeInflationDeltaPerSec(params: {
  taxPolicy: TaxPolicy;
  troopRatio: number;
  debtRatio: number; // debt / max(50_000, maxLoan)
  foodSubsidy: boolean;
  energySubsidy: boolean;
  centralBankActive: boolean;
  warBondsActive: boolean;
  mobilizationActive: boolean;
  tradeLibActive: boolean;
}): number {
  let delta = -0.02; // gentle natural cooling
  if (params.troopRatio > 0.65) delta += (params.troopRatio - 0.65) * 0.25;
  if (params.debtRatio > 0.35) delta += (params.debtRatio - 0.35) * 0.14;
  if (params.taxPolicy === 'high') delta += 0.03;
  else if (params.taxPolicy === 'low') delta -= 0.015;
  if (params.foodSubsidy) delta += 0.015;
  if (params.energySubsidy) delta += 0.015;
  if (params.warBondsActive) delta += 0.08;
  if (params.mobilizationActive) delta += 0.06;
  if (params.tradeLibActive) delta -= 0.05;
  if (params.centralBankActive) delta -= 0.22;
  return delta;
}

export function computeInflationEconomyMult(inflationPct: number): number {
  if (inflationPct <= 5) return 1.0;
  if (inflationPct <= 15) return 1 - (inflationPct - 5) * 0.012;
  return Math.max(0.45, 0.88 - (inflationPct - 15) * 0.022);
}

export function computePublicApprovalTarget(params: {
  stability: number;
  taxPolicy: TaxPolicy;
  warExhaustion: number;
  inflationPct: number;
  foodSubsidy: boolean;
  energySubsidy: boolean;
  activeWars: number;
}): number {
  const taxMod = params.taxPolicy === 'low' ? 10 : params.taxPolicy === 'high' ? -14 : 0;
  const subMod = (params.foodSubsidy ? 6 : 0) + (params.energySubsidy ? 4 : 0);
  const warPenalty = params.activeWars * 5 + params.warExhaustion * 0.45;
  const infPenalty = Math.max(0, (params.inflationPct - 8) * 1.1);
  return Math.max(
    0,
    Math.min(100, Math.round(params.stability * 0.72 + 24 + taxMod + subMod - warPenalty - infPenalty))
  );
}

export interface CovertOpPreview {
  cost: number;
  successPct: number;
  detectPct: number;
  label: string;
}

export type CovertOpKind =
  | 'fund_rebels'
  | 'sabotage_eco'
  | 'sabotage_building'
  | 'steal_rp'
  | 'undermine_puppet';

export function computeCovertOpPreview(params: {
  kind: CovertOpKind;
  hasSpyHq: boolean;
  hasIntelBuilding: boolean;
  hasCovertTech: boolean;
  targetStability: number;
}): CovertOpPreview {
  const baseCost: Record<CovertOpKind, number> = {
    fund_rebels: 120_000,
    sabotage_eco: 45_000,
    sabotage_building: 65_000,
    steal_rp: 55_000,
    undermine_puppet: 50_000,
  };
  const label: Record<CovertOpKind, string> = {
    fund_rebels: 'Danai Pemberontak',
    sabotage_eco: 'Sabotase Ekonomi',
    sabotage_building: 'Sabotase Bangunan Strategis',
    steal_rp: 'Curi Poin Riset (RP)',
    undermine_puppet: 'Turunkan Loyalitas Boneka',
  };
  const baseSuccess: Record<CovertOpKind, number> = {
    fund_rebels: 58,
    sabotage_eco: 70,
    sabotage_building: 60,
    steal_rp: 64,
    undermine_puppet: 68,
  };
  const baseDetect: Record<CovertOpKind, number> = {
    fund_rebels: 38,
    sabotage_eco: 28,
    sabotage_building: 36,
    steal_rp: 30,
    undermine_puppet: 26,
  };
  const bonus =
    (params.hasSpyHq ? 14 : 0) +
    (params.hasIntelBuilding ? 8 : 0) +
    (params.hasCovertTech ? 10 : 0) +
    Math.max(0, (60 - params.targetStability) * 0.25);
  const stealth =
    (params.hasSpyHq ? 10 : 0) + (params.hasIntelBuilding ? 6 : 0) + (params.hasCovertTech ? 8 : 0);

  return {
    cost: baseCost[params.kind],
    successPct: Math.max(25, Math.min(94, Math.round(baseSuccess[params.kind] + bonus))),
    detectPct: Math.max(8, Math.min(65, Math.round(baseDetect[params.kind] - stealth))),
    label: label[params.kind],
  };
}
