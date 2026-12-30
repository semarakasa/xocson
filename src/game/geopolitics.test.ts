import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ALL_DECREE_IDS,
  computeCovertOpPreview,
  computeInflationDeltaPerSec,
  computeInflationEconomyMult,
  computeMultiPeaceCost,
  computePublicApprovalTarget,
  computePuppetBuildSplit,
  computePuppetLoyaltyTarget,
  computeSupplyChainMetrics,
  computeUltimatumChance,
  EXTENDED_DECREE_DEFS,
  shouldPuppetRefuseOrder,
} from './geopolitics';

describe('geopolitics pure logic', () => {
  it('defines 10 decrees with explicit pros and cons', () => {
    assert.equal(ALL_DECREE_IDS.length, 10);
    for (const id of ALL_DECREE_IDS) {
      const def = EXTENDED_DECREE_DEFS[id];
      assert.ok(def.name.length > 2);
      assert.ok(def.pros.length > 3);
      assert.ok(def.cons.length > 3);
      assert.ok(def.cost > 0);
      assert.ok(def.durationSec > 0);
    }
  });

  it('splits puppet build cost and loyalty delta correctly', () => {
    const full = computePuppetBuildSplit(100_000, 'refinery', 'subsidy100');
    assert.equal(full.playerCost, 100_000);
    assert.equal(full.puppetCost, 0);
    assert.equal(full.instant, true);
    assert.ok(full.loyaltyDelta > 0);

    const half = computePuppetBuildSplit(100_000, 'refinery', 'subsidy50');
    assert.equal(half.playerCost, 50_000);
    assert.equal(half.puppetCost, 50_000);
    assert.equal(half.instant, true);

    const selfMil = computePuppetBuildSplit(100_000, 'barracks', 'puppet');
    assert.equal(selfMil.playerCost, 0);
    assert.equal(selfMil.puppetCost, 100_000);
    assert.equal(selfMil.instant, false);
    assert.ok(selfMil.loyaltyDelta < -10);
  });

  it('computes puppet loyalty target and refusal threshold', () => {
    const happy = computePuppetLoyaltyTarget({
      tributePct: 5,
      sdaSharePct: 0,
      militaryAccess: false,
      forceJoinWar: false,
      forceEmbargo: false,
      mandate: 'research',
      relationToOverlord: 40,
    });
    const harsh = computePuppetLoyaltyTarget({
      tributePct: 50,
      sdaSharePct: 40,
      militaryAccess: true,
      forceJoinWar: true,
      forceEmbargo: true,
      mandate: 'military',
      relationToOverlord: -40,
    });
    assert.ok(happy > harsh);
    assert.ok(happy <= 100);
    assert.ok(harsh >= 0);

    assert.equal(shouldPuppetRefuseOrder(15, 1), true);
    assert.equal(shouldPuppetRefuseOrder(30, 2), true);
    assert.equal(shouldPuppetRefuseOrder(40, 3), true);
    assert.equal(shouldPuppetRefuseOrder(75, 3), false);
  });

  it('calculates ultimatum acceptance chance monotonically', () => {
    const weakTarget = computeUltimatumChance({
      senderTroops: 200_000,
      targetTroops: 40_000,
      targetStability: 30,
      targetAlliesCount: 0,
      demandKind: 'tribute',
    });
    const strongTarget = computeUltimatumChance({
      senderTroops: 40_000,
      targetTroops: 200_000,
      targetStability: 80,
      targetAlliesCount: 3,
      demandKind: 'vassal',
    });
    assert.ok(weakTarget.chancePct > strongTarget.chancePct);
    assert.ok(weakTarget.chancePct <= 95);
    assert.ok(strongTarget.chancePct >= 3);
  });

  it('calculates multi-term peace cost including DMZ and return ally territory', () => {
    const evalPeace = computeMultiPeaceCost({
      warscore: 50,
      demandProvinces: 1,
      warReparations: true,
      vassalize: false,
      humiliate: false,
      dmz: true,
      returnAllyTerritory: true,
    });
    assert.equal(evalPeace.totalCost, 14 + 16 + 12 + 10);
    assert.equal(evalPeace.canEnforce, true);
    assert.ok(evalPeace.aeGain > 0);
  });

  it('penalizes food/energy deficits and rewards logistics in supply chain', () => {
    const deficit = computeSupplyChainMetrics({
      tilesCount: 600,
      farms: 0,
      granaries: 0,
      refineries: 0,
      powerplants: 0,
      ports: 0,
      logistics: 0,
      factories: 4,
      foodSubsidy: false,
      energySubsidy: false,
      embargoCount: 2,
      winterActive: true,
    });
    const surplus = computeSupplyChainMetrics({
      tilesCount: 300,
      farms: 4,
      granaries: 2,
      refineries: 3,
      powerplants: 2,
      ports: 2,
      logistics: 2,
      factories: 2,
      foodSubsidy: true,
      energySubsidy: true,
      embargoCount: 0,
      winterActive: false,
    });
    assert.ok(deficit.foodBalancePct < 70);
    assert.ok(deficit.shortageWarning !== null);
    assert.ok(surplus.economyEfficiencyMult > deficit.economyEfficiencyMult);
    assert.equal(surplus.shortageWarning, null);
  });

  it('models inflation drift, economy multiplier, and public approval', () => {
    const cool = computeInflationDeltaPerSec({
      taxPolicy: 'low',
      troopRatio: 0.3,
      debtRatio: 0,
      foodSubsidy: false,
      energySubsidy: false,
      centralBankActive: true,
      warBondsActive: false,
      mobilizationActive: false,
      tradeLibActive: true,
    });
    const hot = computeInflationDeltaPerSec({
      taxPolicy: 'high',
      troopRatio: 0.95,
      debtRatio: 0.8,
      foodSubsidy: true,
      energySubsidy: true,
      centralBankActive: false,
      warBondsActive: true,
      mobilizationActive: true,
      tradeLibActive: false,
    });
    assert.ok(cool < 0);
    assert.ok(hot > 0);
    assert.equal(computeInflationEconomyMult(2), 1);
    assert.ok(computeInflationEconomyMult(25) < 0.75);

    const calmApproval = computePublicApprovalTarget({
      stability: 80,
      taxPolicy: 'low',
      warExhaustion: 0,
      inflationPct: 2,
      foodSubsidy: true,
      energySubsidy: true,
      activeWars: 0,
    });
    const angryApproval = computePublicApprovalTarget({
      stability: 35,
      taxPolicy: 'high',
      warExhaustion: 40,
      inflationPct: 22,
      foodSubsidy: false,
      energySubsidy: false,
      activeWars: 3,
    });
    assert.ok(calmApproval > angryApproval);
  });

  it('computes covert op success and detection risk with intel bonuses', () => {
    const naked = computeCovertOpPreview({
      kind: 'sabotage_building',
      hasSpyHq: false,
      hasIntelBuilding: false,
      hasCovertTech: false,
      targetStability: 80,
    });
    const backed = computeCovertOpPreview({
      kind: 'sabotage_building',
      hasSpyHq: true,
      hasIntelBuilding: true,
      hasCovertTech: true,
      targetStability: 30,
    });
    assert.ok(backed.successPct > naked.successPct);
    assert.ok(backed.detectPct < naked.detectPct);
  });
});
