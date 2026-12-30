import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  checkBuildingEligibility,
  computeFactionStatus,
  computeGovTransitionImpact,
  computeHistoricalEra,
  computeProvinceDemographics,
  computeSupplyAttritionAndResistance,
  computeUnitCounterMultiplier,
  DEFAULT_UNIT_COMPOSITION,
  evaluateRevolutionRisk,
  getDoctrineStrategistQuote,
  HISTORICAL_ERAS,
  HISTORICAL_GOV_DEFS,
  MAP_OVERLAY_LEGENDS,
  REVOLUTION_TEMPLATES,
  STRATEGIST_DOCTRINES,
} from './grandStrategy';
import { BiomeType, ProvinceInfo, ResourceType, TerrainType } from './types';

function makeMockProvince(overrides: Partial<ProvinceInfo> = {}): ProvinceInfo {
  return {
    id: 42,
    name: 'Pasai',
    ownerId: 1,
    ownerName: 'Kesultanan Samudera',
    ownerColorHex: '#38bdf8',
    ownerSharePct: 100,
    playerSharePct: 100,
    tileCount: 80,
    baseTax: 1.4,
    provinceIncomePerSec: 1200,
    terrainType: TerrainType.Plains,
    terrainName: 'Dataran',
    biome: BiomeType.Fertile,
    centerX: 100,
    centerY: 100,
    resource: ResourceType.TimberSpice,
    resourceName: 'Rempah',
    defenseBonusPct: 12,
    isCoastal: true,
    population: 120_000,
    economyLevel: 2,
    manpowerLevel: 1,
    fortLevel: 1,
    assimilatedPct: 80,
    unrestPct: 12,
    seasonalModPct: 8,
    investEconomyCost: 20_000,
    investManpowerCost: 20_000,
    fortifyCost: 25_000,
    assimilateCost: 18_000,
    buildingsInProvince: 2,
    maxSlots: 5,
    provinceBuildings: ['city', 'farm'],
    bestBuildingsHint: 'Pasar / Pelabuhan',
    ...overrides,
  };
}

describe('grandStrategy pure simulation modules', () => {
  it('starts strictly in Medieval 1444 and advances through 6 historical eras', () => {
    assert.equal(HISTORICAL_ERAS.length, 6);
    const start = computeHistoricalEra({
      year: 1444,
      simTime: 0,
      techsCount: 0,
      buildingsTotal: 0,
      provincesCount: 1,
    });
    assert.equal(start.era.id, 'medieval');
    assert.equal(start.nextEra?.id, 'renaissance');

    const modern = computeHistoricalEra({
      year: 1945,
      simTime: 180,
      techsCount: 8,
      buildingsTotal: 15,
      provincesCount: 25,
    });
    assert.equal(modern.era.id, 'information');
  });

  it('models unit counters, terrain effects, winter attrition, and strategist doctrines', () => {
    assert.equal(STRATEGIST_DOCTRINES.length, 5);
    const artyVsFort = computeUnitCounterMultiplier({
      attackerComp: { ...DEFAULT_UNIT_COMPOSITION, artillery: 28, infantry: 34, cavalry_armor: 10 },
      defenderComp: { ...DEFAULT_UNIT_COMPOSITION, infantry: 45, artillery: 4 },
      defenderFortLevel: 4,
      terrain: TerrainType.Plains,
      isWinter: false,
      era: 'enlightenment',
    });
    const cavInMountains = computeUnitCounterMultiplier({
      attackerComp: { ...DEFAULT_UNIT_COMPOSITION, cavalry_armor: 45, artillery: 2, logistics: 6 },
      defenderComp: DEFAULT_UNIT_COMPOSITION,
      defenderFortLevel: 2,
      terrain: TerrainType.Mountain,
      isWinter: true,
      era: 'medieval',
    });
    assert.ok(artyVsFort.attackMult > cavInMountains.attackMult);
    assert.ok(artyVsFort.attritionReductionPct > 0);

    const encircled = computeSupplyAttritionAndResistance({
      distanceFromCapitalTiles: 220,
      logisticsSharePct: 4,
      hasLogisticsBuilding: false,
      isWinter: true,
      enemyFortLevel: 3,
      enemyAssimilationPct: 25,
      isEncircled: true,
    });
    assert.equal(encircled.supplyStatus, 'Kritis');
    assert.ok(encircled.guerrillaResistancePct > 40);
  });

  it('enforces era-gating and geographic exclusivity on buildings', () => {
    const lockedPower = checkBuildingEligibility({
      type: 'powerplant',
      currentEra: 'medieval',
      isCoastal: true,
      biome: BiomeType.Fertile,
      terrain: TerrainType.Plains,
      resource: ResourceType.None,
    });
    assert.equal(lockedPower.ok, false);
    assert.ok(lockedPower.reason?.includes('Era Modern'));

    const inlandPort = checkBuildingEligibility({
      type: 'port',
      currentEra: 'modern',
      isCoastal: false,
      biome: BiomeType.Fertile,
      terrain: TerrainType.Plains,
      resource: ResourceType.None,
    });
    assert.equal(inlandPort.ok, false);
    assert.ok(inlandPort.reason?.toLowerCase().includes('pesisir'));

    const desertRefinery = checkBuildingEligibility({
      type: 'refinery',
      currentEra: 'industrial',
      isCoastal: false,
      biome: BiomeType.Desert,
      terrain: TerrainType.Plains,
      resource: ResourceType.Energy,
    });
    assert.equal(desertRefinery.ok, true);

    const lockedRefinery = checkBuildingEligibility({
      type: 'refinery',
      currentEra: 'medieval',
      isCoastal: true,
      biome: BiomeType.Fertile,
      terrain: TerrainType.Plains,
      resource: ResourceType.Energy,
    });
    assert.equal(lockedRefinery.ok, false);
  });

  it('computes province demographics including real labor drain from military draft', () => {
    const lowDraft = computeProvinceDemographics({
      province: makeMockProvince(),
      ownerName: 'Kesultanan Samudera',
      era: 'medieval',
      nationTroopRatio: 0.15,
      taxPolicy: 'balanced',
      inflationPct: 2,
    });
    const highDraft = computeProvinceDemographics({
      province: makeMockProvince(),
      ownerName: 'Kesultanan Samudera',
      era: 'medieval',
      nationTroopRatio: 0.85,
      taxPolicy: 'high',
      inflationPct: 16,
    });
    assert.ok(highDraft.recruitedSoldiers > lowDraft.recruitedSoldiers);
    assert.ok(highDraft.taxPenaltyFromDraftPct > lowDraft.taxPenaltyFromDraftPct);
    assert.ok(highDraft.approvalPct < lowDraft.approvalPct);
    assert.ok(lowDraft.agriWorkers + lowDraft.industryWorkers + lowDraft.serviceWorkers > 0);
  });

  it('includes 12 historical governments with transition backlash and coup risk', () => {
    assert.equal(HISTORICAL_GOV_DEFS.length, 12);
    const radical = computeGovTransitionImpact('republic', 'absolute_monarchy', 42);
    const moderate = computeGovTransitionImpact('republic', 'constitutional_monarchy', 80);
    assert.ok(radical.coupRiskPct > moderate.coupRiskPct);
    assert.ok(radical.stabilityPenalty > moderate.stabilityPenalty);
    assert.ok(radical.backlashFactions.length > 0);
  });

  it('evaluates historical revolution risk and defines all 4 overlay legends', () => {
    assert.equal(REVOLUTION_TEMPLATES.length, 5);
    const critical = evaluateRevolutionRisk({
      era: 'industrial',
      stability: 22,
      publicApproval: 20,
      inflationPct: 26,
      warExhaustion: 55,
      foodBalancePct: 58,
      debtRatio: 0.9,
      taxPolicy: 'high',
      govTransitionActive: true,
      hasStrike: true,
    });
    assert.equal(critical.status, 'Kritis');
    assert.ok(critical.riskPct >= 70);
    assert.ok(critical.factors.length >= 5);

    assert.ok(MAP_OVERLAY_LEGENDS.resource.items.length >= 4);
    assert.ok(MAP_OVERLAY_LEGENDS.diplomatic.items.length >= 4);
    assert.ok(MAP_OVERLAY_LEGENDS.development.items.length >= 4);
    assert.ok(MAP_OVERLAY_LEGENDS.season.items.length >= 4);
  });

  it('computes dynamic 5-faction loyalty/influence bars and contextual strategist quotes', () => {
    const feudalFactions = computeFactionStatus({
      govId: 'feudalism',
      taxPolicy: 'balanced',
      stability: 75,
      publicApproval: 72,
      inflationPct: 2,
      warExhaustion: 5,
    });
    assert.equal(feudalFactions.length, 5);
    const nobles = feudalFactions.find((f) => f.id === 'nobles')!;
    const workers = feudalFactions.find((f) => f.id === 'workers')!;
    assert.ok(nobles.loyaltyPct > workers.loyaltyPct);
    const totalInf = feudalFactions.reduce((s, f) => s + f.influencePct, 0);
    assert.ok(totalInf >= 95 && totalInf <= 105);

    const harshFactions = computeFactionStatus({
      govId: 'feudalism',
      taxPolicy: 'high',
      stability: 35,
      publicApproval: 30,
      inflationPct: 18,
      warExhaustion: 45,
    });
    const workersHarsh = harshFactions.find((f) => f.id === 'workers')!;
    assert.ok(workersHarsh.loyaltyPct < workers.loyaltyPct);

    for (const d of ['balanced', 'blitzkrieg', 'trench', 'attrition'] as const) {
      const q = getDoctrineStrategistQuote(d);
      assert.ok(q.name.length > 3);
      assert.ok(q.quote.length > 10);
      assert.ok(q.tip.length > 10);
    }
  });

  it('keeps T0/12 nations in Medieval 1444, prevents modern tooltip leaks, and includes neutral SDA swatches', async () => {
    const {
      getBuildingTextForEra,
      getDoctrineDescForEra,
      getTechBranchLabelForEra,
      getUnitModeLabelForEra,
    } = await import('./rules');
    const bigBot1444 = computeHistoricalEra({
      year: 1444,
      simTime: 25,
      techsCount: 0,
      buildingsTotal: 25,
      provincesCount: 120,
    });
    assert.equal(bigBot1444.era.id, 'medieval');

    const combinedMed = getUnitModeLabelForEra('combined', 'medieval');
    assert.ok(!combinedMed.desc.toLowerCase().includes('tank'));
    assert.ok(!combinedMed.desc.toLowerCase().includes('heli'));

    const cavMed = getUnitModeLabelForEra('tank', 'medieval');
    assert.ok(cavMed.desc.toLowerCase().includes('berkuda'));
    assert.ok(!cavMed.desc.toLowerCase().includes('bunker'));

    const archerMed = getUnitModeLabelForEra('helicopter', 'medieval');
    assert.ok(archerMed.desc.toLowerCase().includes('panah'));
    assert.ok(!archerMed.desc.toLowerCase().includes('terbang'));

    const blitzMed = getDoctrineDescForEra('blitzkrieg', 'medieval').toLowerCase();
    assert.ok(blitzMed.includes('kavaleri'));
    assert.ok(!blitzMed.includes('lapis baja'));
    assert.ok(!blitzMed.includes('tank'));
    assert.ok(getDoctrineDescForEra('blitzkrieg', 'modern').toLowerCase().includes('lapis baja'));

    const barracksMed = getBuildingTextForEra('barracks', 'medieval');
    assert.ok(!barracksMed.desc.toLowerCase().includes('tank'));
    assert.ok(!barracksMed.purposeSummary.toLowerCase().includes('tank'));
    assert.ok(barracksMed.purposeSummary.toLowerCase().includes('infantri'));
    assert.ok(getBuildingTextForEra('barracks', 'modern').purposeSummary.toLowerCase().includes('tank'));

    const academyMed = getBuildingTextForEra('academy', 'medieval');
    assert.ok(!academyMed.desc.toLowerCase().includes('helikopter'));
    assert.ok(!academyMed.purposeSummary.toLowerCase().includes('helikopter'));
    assert.ok(academyMed.purposeSummary.toLowerCase().includes('perwira'));
    assert.ok(getBuildingTextForEra('academy', 'modern').purposeSummary.toLowerCase().includes('helikopter'));

    assert.ok(!getTechBranchLabelForEra('pertahanan', 'medieval').toLowerCase().includes('udara'));
    assert.ok(!getTechBranchLabelForEra('geopolitik', 'medieval').toLowerCase().includes('nuklir'));
    assert.ok(getTechBranchLabelForEra('pertahanan', 'modern').toLowerCase().includes('udara'));
    assert.ok(getTechBranchLabelForEra('geopolitik', 'modern').toLowerCase().includes('nuklir'));

    assert.ok(MAP_OVERLAY_LEGENDS.resource.items.length >= 7);
    assert.ok(MAP_OVERLAY_LEGENDS.resource.items.some((i) => i.label.toLowerCase().includes('subur')));
    assert.ok(MAP_OVERLAY_LEGENDS.resource.items.some((i) => i.label.toLowerCase().includes('gunung')));
  });
});

