import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap, MAP_OPTIONS } from './maps';
import {
  ADVISOR_DEFS,
  BUILDING_DEFS,
  BOT_NATION_NAMES,
  calculateAttackClash,
  calculateBuildingSynergy,
  calculateCapitalPlunder,
  calculateEconomyRates,
  calculateFleetCap,
  calculateMaxPop,
  calculateProvinceTaxGold,
  calculateTileCaptureCost,
  canBuildInBiome,
  CAPITAL_MAX_POP_BONUS,
  checkMatchOutcome,
  computeEraState,
  computeIntelMetrics,
  computeLawModifiers,
  DECREE_DEFS,
  DOCTRINE_DEFS,
  formatCompactNumber,
  GENERAL_SPEC_DEFS,
  getBuildingCost,
  getDifficultyMultiplier,
  getInvestEconomyCost,
  getProvinceAssimilateCost,
  getProvinceMaxSlots,
  getSeasonalBiomeModifier,
  getVictoryTargetPct,
  GOVERNMENT_DEFS,
  LAW_DEFS,
  LEGACY_DEFS,
  pickRandomPlayerIdentity,
  PLAYER_RANDOM_NAMES,
  resolveCapitalName,
  SEASON_DEFS,
  TAX_POLICY_DEFS,
  TECH_DEFS,
  TRAIT_DEFS,
  VICTORY_MODE_DEFS,
  WORLD_HISTORY_EVENTS,
} from './rules';
import { FLAG_DEFS } from './flags';
import { BUILDING_PIXEL_SPRITES } from './pixelSprites';
import { FrontWarsEngine } from './engine';
import {
  BiomeType,
  CAPITAL_RELOCATE_COOLDOWN_SEC,
  GameConfig,
  GRID_H,
  GRID_W,
  ResourceType,
  TerrainType,
  TOTAL_MAP_PIXELS,
  WORLD_GRID_H,
  WORLD_GRID_W,
  WORLD_MAP_PIXELS,
} from './types';

const DEFAULT_CFG: GameConfig = {
  mapId: 'world',
  difficulty: 'standard',
  botCount: 48,
  playerName: 'Kekaisaran Surya',
  playerColorIndex: 1,
  playerFlagId: 'indonesia',
  speedMultiplier: 1,
};

test('map generator produces deterministic 3000x2000 (6M px) World map and 7 3000x2000 (6M px) HD fantasy worlds', () => {
  const t0 = performance.now();
  const m1 = generateMap('world', 1234);
  const genMs = performance.now() - t0;
  const m2 = generateMap('world', 1234);
  assert.equal(m1.width, WORLD_GRID_W);
  assert.equal(m1.height, WORLD_GRID_H);
  assert.equal(WORLD_MAP_PIXELS, 6_000_000);
  assert.equal(TOTAL_MAP_PIXELS, 6_000_000);
  assert.equal(m1.width * m1.height, 6_000_000);
  assert.ok(m1.totalLandTiles > 1_300_000, '6,000,000px world map should have realistic continents');
  assert.ok(m1.totalLandTiles < WORLD_GRID_W * WORLD_GRID_H * 0.45, 'world map should have realistic ocean proportion');
  assert.ok(genMs < 25000, `6M px world map generation too slow: ${genMs.toFixed(1)}ms`);
  assert.deepEqual(m1.terrain, m2.terrain);
  assert.deepEqual(m1.biome, m2.biome);

  assert.equal(MAP_OPTIONS.filter((m) => m.fantasy).length, 7, '7 non-world maps are natural HD fantasy worlds');

  const aetheria = generateMap('aetheria', 1234);
  const eldoria = generateMap('eldoria', 1234);
  assert.equal(aetheria.width * aetheria.height, 6_000_000);
  assert.equal(eldoria.width * eldoria.height, 6_000_000);
  assert.ok(aetheria.totalLandTiles > 750_000, 'Kepulauan Aetheria 6MP fantasy map playable');
  assert.ok(eldoria.totalLandTiles > 1_000_000, 'Kerajaan Eldoria 6MP fantasy map playable');

  for (const opt of MAP_OPTIONS) {
    if (opt.id === 'world' || opt.id === 'aetheria' || opt.id === 'eldoria') continue;
    const reg = generateMap(opt.id, 1234);
    assert.equal(reg.width * reg.height, 6_000_000);
    assert.ok(reg.totalLandTiles > 600_000, `6MP fantasy map ${opt.id} should have strong natural land`);
  }
});

test('random identity generator picks varied nation names instead of fixed Republik Indonesia', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 15; i++) {
    const id = pickRandomPlayerIdentity();
    assert.ok(id.playerName.length > 3);
    assert.notEqual(id.playerName, 'Republik Indonesia');
    seen.add(id.playerName);
  }
  assert.ok(seen.size >= 4, 'random name generator produces varied names');
});

test('real geography biome restrictions enforce soil and climate construction rules', () => {
  assert.equal(canBuildInBiome(BiomeType.Fertile, TerrainType.Plains, 'farm').ok, true);
  assert.equal(canBuildInBiome(BiomeType.Desert, TerrainType.Plains, 'farm').ok, false);
  assert.equal(canBuildInBiome(BiomeType.Desert, TerrainType.Plains, 'university').ok, false);
  assert.equal(canBuildInBiome(BiomeType.Tundra, TerrainType.Plains, 'city').ok, false);
  assert.equal(canBuildInBiome(BiomeType.Tundra, TerrainType.Plains, 'bank').ok, false);
  assert.equal(canBuildInBiome(BiomeType.Forest, TerrainType.Plains, 'factory').ok, false);
  assert.equal(canBuildInBiome(BiomeType.Forest, TerrainType.Plains, 'farm').ok, true);
  assert.equal(canBuildInBiome(BiomeType.Highland, TerrainType.Highlands, 'defense').ok, true);
  assert.equal(canBuildInBiome(BiomeType.Mountain, TerrainType.Mountain, 'city').ok, false);
});

test('supports 300 bot nations with unique names, Uint16 owner IDs (>255), flags, and smooth 1.6M simulation', () => {
  const cfg300: GameConfig = { ...DEFAULT_CFG, botCount: 300 };
  const engine = new FrontWarsEngine(cfg300, 222);
  const t0 = performance.now();
  engine.startNewGame(cfg300, true, 222);
  const spawnMs = performance.now() - t0;

  const aliveBots = engine.nations.filter((n) => !n.isPlayer && n.alive);
  assert.equal(aliveBots.length, 300, `expected 300 alive bots, got ${aliveBots.length}`);

  const uniqueNames = new Set(aliveBots.map((b) => b.name));
  assert.equal(uniqueNames.size, 300, 'all 300 bots must have unique names');

  const lastBot = engine.getNation(301)!;
  assert.ok(lastBot && lastBot.alive, 'bot ID 301 (>255) exists and is alive');
  const lastBotCapIdx = lastBot.capitalY * engine.gridW + lastBot.capitalX;
  assert.equal(engine.ownerGrid[lastBotCapIdx], 301, 'ownerGrid must store ID 301 without Uint8 wraparound');

  const player = engine.getPlayer()!;
  player.gold = 500_000;
  assert.equal(engine.proposeTruce(1, 301), true);
  assert.ok(engine.getTruceRemaining(1, 301) > 40);
  assert.ok(spawnMs < 3500, `spawning 300 bots took too long: ${spawnMs.toFixed(1)}ms`);

  const tSim = performance.now();
  for (let i = 0; i < 60; i++) {
    engine.step(0.05);
  }
  const simMs = performance.now() - tSim;
  assert.ok(simMs < 2400, `300-bot 60-step sim too slow: ${simMs.toFixed(1)}ms`);
  assert.ok(Number.isFinite(player.gold) && Number.isFinite(lastBot.troops));
});

test('economy formulas scale maxPop, gold, commonwealth +15% bonus, and all buildings', () => {
  assert.equal(getBuildingCost('city', 0), 125_000);
  assert.equal(getBuildingCost('shipyard', 0), 185_000);
  assert.equal(getBuildingCost('refinery', 0), 245_000);
  assert.equal(getBuildingCost('bunker', 0), 215_000);
  assert.equal(getBuildingCost('embassy', 0), 165_000);

  const basePop = calculateMaxPop(100, 0, 0, 0);
  assert.equal(calculateMaxPop(100, 2, 0, 0) - basePop, 44_000);
  assert.equal(calculateMaxPop(100, 0, 2, 0) - basePop, 24_000);
  assert.equal(calculateMaxPop(100, 0, 0, 2) - basePop, 30_000);

  const ratesBase = calculateEconomyRates({
    maxPop: 100_000,
    troops: 10_000,
    workers: 40_000,
    troopRatio: 0.6,
    citiesCount: 1,
    factoriesCount: 1,
  });
  const ratesCommonwealth = calculateEconomyRates({
    maxPop: 100_000,
    troops: 10_000,
    workers: 40_000,
    troopRatio: 0.6,
    citiesCount: 1,
    factoriesCount: 1,
    commonwealthBonus: true,
  });
  assert.ok(Math.abs((ratesCommonwealth.grossGoldPerSec / ratesBase.grossGoldPerSec) - 1.15) < 0.01);
  assert.ok(ratesBase.upkeepPerSec > 0 && ratesBase.netGoldPerSec < ratesBase.grossGoldPerSec);
});

test('conquering enemy territory captures 75% of looted enemy buildings alive', () => {
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 2 };
  const engine = new FrontWarsEngine(cfg, 333);
  engine.startNewGame(cfg, false, 333);

  let bot = engine.nations.find((n) => !n.isPlayer && n.alive)!;
  let spawnX = -1;
  let spawnY = -1;
  for (const candidate of engine.nations) {
    if (candidate.isPlayer || !candidate.alive) continue;
    for (let dist = 5; dist <= 32 && spawnX < 0; dist++) {
      for (let dy = -dist; dy <= dist && spawnX < 0; dy++) {
        for (let dx = -dist; dx <= dist && spawnX < 0; dx++) {
          const x = candidate.capitalX + dx;
          const y = candidate.capitalY + dy;
          if (x < 10 || x >= GRID_W - 28 || y < 10 || y >= GRID_H - 10) continue;
          const idx = y * GRID_W + x;
          if (engine.map.terrain[idx] === TerrainType.Plains && engine.ownerGrid[idx] === 0 && Math.hypot(dx, dy) >= 5) {
            bot = candidate;
            spawnX = x;
            spawnY = y;
          }
        }
      }
    }
    if (spawnX >= 0) break;
  }
  assert.ok(spawnX > 0 && engine.spawnPlayerAt(spawnX, spawnY));
  const player = engine.getPlayer()!;

  // Build a clean non-overlapping horizontal corridor from player capital into enemy-held tiles with 8 spaced buildings
  const by = player.capitalY;
  const dirX = player.capitalX + 26 < GRID_W - 10 ? 1 : -1;
  for (let step = 1; step <= 3; step++) {
    const px = player.capitalX + step * dirX;
    const idx = by * GRID_W + px;
    engine.map.terrain[idx] = TerrainType.Plains;
    engine.assignTileOwner(px, by, player.id);
  }
  const enemyStartOffset = 4;
  const enemyEndOffset = 18;
  for (let step = enemyStartOffset; step <= enemyEndOffset; step++) {
    const bx = player.capitalX + step * dirX;
    const idx = by * GRID_W + bx;
    engine.map.terrain[idx] = TerrainType.Plains;
    engine.assignTileOwner(bx, by, bot.id);
  }
  const buildingOffsets = [4, 6, 8, 10, 12, 14, 16, 18];
  for (let i = 0; i < buildingOffsets.length; i++) {
    const bx = player.capitalX + buildingOffsets[i] * dirX;
    engine.buildings.push({
      id: 9001 + i,
      type: i % 4 === 0 ? 'defense' : i % 4 === 1 ? 'city' : i % 4 === 2 ? 'bank' : 'barracks',
      ownerId: bot.id,
      x: bx,
      y: by,
      hp: 100,
      cooldown: 0,
      pulse: 0,
      efficiencyPct: 185,
    });
  }

  player.troops = 180_000;
  player.attackRatio = 0.8;
  bot.troops = 500;
  engine.launchGroundOrNavalAttack(player.id, player.capitalX + enemyEndOffset * dirX, by, 'combined');
  for (let i = 0; i < 80; i++) engine.step(0.05);

  const capturedBuildings = engine.buildings.filter((b) => b.id >= 9001 && b.id <= 9008 && b.ownerId === player.id);
  const survivedEnemyBuildings = engine.buildings.filter((b) => b.id >= 9001 && b.id <= 9008 && b.ownerId === bot.id);
  assert.equal(capturedBuildings.length, 6, `expected exact 75% (6 of 8) looted buildings alive, got ${capturedBuildings.length}`);
  assert.ok(capturedBuildings.every((b) => b.efficiencyPct === 185), 'captured buildings retain their regional efficiencyPct');
  assert.equal(survivedEnemyBuildings.length, 0);
});

test('combat units (tank, helicopter, bomber) launch and execute strikes cleanly', () => {
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 8 };
  const engine = new FrontWarsEngine(cfg, 444);
  engine.startNewGame(cfg, true, 444);

  const player = engine.getPlayer()!;
  const bot = engine.nations.find((n) => !n.isPlayer && n.alive)!;
  player.gold = 2_000_000;
  player.troops = 40_000;

  assert.equal(engine.launchCombatUnit(player.id, 'tank', player.capitalX, player.capitalY, bot.capitalX, bot.capitalY, bot.id), true);
  assert.equal(engine.launchCombatUnit(player.id, 'helicopter', player.capitalX, player.capitalY, bot.capitalX, bot.capitalY, bot.id), true);
  assert.equal(engine.launchCombatUnit(player.id, 'bomber', player.capitalX, player.capitalY, bot.capitalX, bot.capitalY, bot.id), true);
  assert.equal(engine.combatUnits.length, 3);

  engine.setUnitMode('tank');
  assert.equal(engine.unitMode, 'tank');
  assert.equal(engine.getSnapshot().unitMode, 'tank');

  for (let i = 0; i < 30; i++) engine.step(0.05);
  assert.ok(Number.isFinite(player.troops) && Number.isFinite(bot.troops));
});

test('combat capture cost & counter-attack clash formulas work as expected', () => {
  const plainsCost = calculateTileCaptureCost({
    terrain: TerrainType.Plains,
    isNeutral: false,
    defenderDensity: 100,
    hasDefensePost: false,
    defenderIsTraitor: false,
    inFallout: false,
  });
  const bunkerCost = calculateTileCaptureCost({
    terrain: TerrainType.Plains,
    isNeutral: false,
    defenderDensity: 100,
    hasDefensePost: false,
    hasBunkerAura: true,
    defenderIsTraitor: false,
    inFallout: false,
  });
  const reclaimCost = calculateTileCaptureCost({
    terrain: TerrainType.Plains,
    isNeutral: false,
    defenderDensity: 100,
    hasDefensePost: false,
    defenderIsTraitor: false,
    inFallout: false,
    isReclaimingOwn: true,
  });

  assert.ok(bunkerCost > plainsCost * 1.8);
  assert.ok(reclaimCost < plainsCost);

  const clashWin = calculateAttackClash(6000, 4000, 1.18);
  assert.equal(clashWin.remainingInvadingTroops, 0);
  assert.ok(clashWin.remainingCounterTroops > 2000);
});

test('counter-attack directly intercepts invading enemy wave and prioritizes reclaiming stolen tiles', () => {
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 6 };
  const engine = new FrontWarsEngine(cfg, 777);
  engine.startNewGame(cfg, false, 777);

  let bot = engine.nations.find((n) => !n.isPlayer && n.alive)!;
  let spawnX = -1;
  let spawnY = -1;

  for (const candidate of engine.nations) {
    if (candidate.isPlayer || !candidate.alive) continue;
    for (let dist = 5; dist <= 28 && spawnX < 0; dist++) {
      for (let dy = -dist; dy <= dist && spawnX < 0; dy++) {
        for (let dx = -dist; dx <= dist && spawnX < 0; dx++) {
          const x = candidate.capitalX + dx;
          const y = candidate.capitalY + dy;
          if (x < 5 || x >= GRID_W - 5 || y < 5 || y >= GRID_H - 5) continue;
          const idx = y * GRID_W + x;
          const t = engine.map.terrain[idx];
          const d = Math.hypot(dx, dy);
          if (
            (t === TerrainType.Plains || t === TerrainType.Highlands) &&
            engine.ownerGrid[idx] === 0 &&
            d >= 5 &&
            d <= dist
          ) {
            bot = candidate;
            spawnX = x;
            spawnY = y;
          }
        }
      }
    }
    if (spawnX >= 0) break;
  }
  assert.ok(spawnX >= 0, 'found land spawn near bot');
  assert.equal(engine.spawnPlayerAt(spawnX, spawnY), true);
  const player = engine.getPlayer()!;

  bot.troops = 8000;
  player.troops = 14_000;
  for (let i = 0; i < 60; i++) {
    engine.launchGroundOrNavalAttack(player.id, Math.round((player.capitalX + bot.capitalX) / 2), Math.round((player.capitalY + bot.capitalY) / 2));
    engine.launchGroundOrNavalAttack(bot.id, Math.round((player.capitalX + bot.capitalX) / 2), Math.round((player.capitalY + bot.capitalY) / 2));
    for (let s = 0; s < 5; s++) engine.step(0.05);
    player.troops = Math.max(player.troops, 14_000);
    bot.troops = Math.max(bot.troops, 8000);
    let touching = false;
    for (let y = Math.min(player.capitalY, bot.capitalY) - 24; y <= Math.max(player.capitalY, bot.capitalY) + 24 && !touching; y++) {
      for (let x = Math.min(player.capitalX, bot.capitalX) - 24; x <= Math.max(player.capitalX, bot.capitalX) + 24; x++) {
        if (x < 1 || x >= GRID_W - 1 || y < 1 || y >= GRID_H - 1) continue;
        const idx = y * GRID_W + x;
        if (engine.ownerGrid[idx] === player.id) {
          if (
            engine.ownerGrid[idx - 1] === bot.id ||
            engine.ownerGrid[idx + 1] === bot.id ||
            engine.ownerGrid[idx - GRID_W] === bot.id ||
            engine.ownerGrid[idx + GRID_W] === bot.id
          ) {
            touching = true;
            break;
          }
        }
      }
    }
    if (touching) break;
  }

  assert.ok(bot.alive && player.alive, 'both nations alive at border contact');
  engine.attacks = [];

  const botTargetX = bot.capitalX >= 0 ? bot.capitalX : Math.round(bot.centroidX);
  const botTargetY = bot.capitalY >= 0 ? bot.capitalY : Math.round(bot.centroidY);
  const playerTargetX = player.capitalX >= 0 ? player.capitalX : Math.round(player.centroidX);
  const playerTargetY = player.capitalY >= 0 ? player.capitalY : Math.round(player.centroidY);

  bot.troops = 20_000;
  bot.attackRatio = 0.5;
  assert.equal(engine.launchGroundOrNavalAttack(bot.id, playerTargetX, playerTargetY), true);
  engine.step(0.05);

  const activeInvaderBefore = engine.attacks
    .filter((w) => w.attackerId === bot.id && w.targetId === player.id)
    .reduce((sum, w) => sum + w.troopsRemaining, 0);
  assert.ok(activeInvaderBefore > 1000, `bot has active invading wave (${activeInvaderBefore})`);

  player.troops = Math.max(player.troops, activeInvaderBefore * 2 + 10_000);
  player.attackRatio = 0.6;
  assert.equal(engine.launchGroundOrNavalAttack(player.id, botTargetX, botTargetY), true);

  const activeInvaderAfter = engine.attacks
    .filter((w) => w.attackerId === bot.id && w.targetId === player.id)
    .reduce((sum, w) => sum + w.troopsRemaining, 0);
  assert.ok(activeInvaderAfter < activeInvaderBefore);
});

test('limited realistic fleet cap blocks extra transport ships until shipyard is built', () => {
  assert.equal(calculateFleetCap(false, 0, 0), 0);
  assert.equal(calculateFleetCap(true, 0, 0), 1);
  assert.equal(calculateFleetCap(true, 1, 0), 3);
  assert.equal(calculateFleetCap(true, 1, 1), 6);

  const archCfg: GameConfig = { ...DEFAULT_CFG, mapId: 'nusantara', botCount: 8 };
  const engine = new FrontWarsEngine(archCfg, 555);
  engine.startNewGame(archCfg, false, 555);

  let cx = -1;
  let cy = -1;
  for (let y = 20; y < GRID_H - 20 && cx < 0; y++) {
    for (let x = 20; x < GRID_W - 20 && cx < 0; x++) {
      const idx = y * GRID_W + x;
      if (
        engine.map.isCoast[idx] === 1 &&
        engine.map.terrain[idx] === TerrainType.Plains &&
        engine.ownerGrid[idx] === 0
      ) {
        cx = x;
        cy = y;
      }
    }
  }
  assert.ok(cx >= 0 && engine.spawnPlayerAt(cx, cy));
  const player = engine.getPlayer()!;

  let targetX = -1;
  let targetY = -1;
  for (let y = 20; y < GRID_H - 20 && targetX < 0; y++) {
    for (let x = 20; x < GRID_W - 20 && targetX < 0; x++) {
      const idx = y * GRID_W + x;
      if (
        engine.map.terrain[idx] >= TerrainType.Plains &&
        engine.ownerGrid[idx] === 0 &&
        Math.hypot(x - cx, y - cy) > 45
      ) {
        targetX = x;
        targetY = y;
      }
    }
  }
  assert.ok(targetX >= 0);

  player.troops = 50_000;
  player.gold = 2_000_000;

  assert.equal(engine.getFleetStats(player.id).maxShips, 1);
  assert.equal(engine.launchTransportShip(player.id, targetX, targetY), true);
  assert.equal(engine.launchTransportShip(player.id, targetX, targetY), false);
  assert.equal(engine.placeBuilding(player.id, 'shipyard', cx, cy), true);
  assert.equal(engine.getFleetStats(player.id).maxShips, 4);
  assert.equal(engine.launchTransportShip(player.id, targetX, targetY), true);
});

test('diplomacy supports alliances, commonwealths, revolutions, vassals, and rare AI nukes', () => {
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'europe', botCount: 16 };
  const engine = new FrontWarsEngine(cfg, 888);
  engine.startNewGame(cfg, true, 888);

  const player = engine.getPlayer()!;
  const target = engine.nations.find((n) => !n.isPlayer && n.alive)!;

  player.tilesCount = 400;
  player.troops = 80_000;
  player.gold = 1_000_000;
  target.tilesCount = 50;
  target.troops = 5_000;
  target.gold = 10_000;
  target.goldPerSec = 10_000;

  // Commonwealth formation
  engine.setRelation(player.id, target.id, 45);
  assert.equal(engine.proposeAlliance(player.id, target.id), true);
  assert.equal(engine.formOrJoinCommonwealth(player.id, target.id), true);
  assert.ok(player.commonwealthId !== null && player.commonwealthId === target.commonwealthId);

  // Vassalization, release, annex
  assert.equal(engine.vassalizeNation(player.id, target.id), true);
  assert.equal(target.vassalOf, player.id);
  assert.equal(engine.releaseVassal(player.id, target.id), true);
  assert.equal(target.vassalOf, null);
  assert.equal(engine.vassalizeNation(player.id, target.id), true);
  assert.equal(engine.annexVassal(player.id, target.id), true);
  assert.equal(target.alive, false);

  // Revolution test: let bot2 expand into a real >= 90-tile empire (or boost troops & expand) & trigger revolution
  const bot2 = engine.nations.find((n) => !n.isPlayer && n.alive)!;
  bot2.troops = 180_000;
  bot2.attackRatio = 0.8;
  for (let i = 0; i < 8; i++) {
    engine.launchGroundOrNavalAttack(bot2.id, bot2.capitalX + (i % 2 === 0 ? 12 : -12), bot2.capitalY + (i < 4 ? 10 : -10));
    for (let s = 0; s < 12; s++) engine.step(0.05);
  }
  const nationsBeforeRev = engine.nations.length;
  const revOk = engine.triggerRevolution(bot2.id);
  assert.equal(revOk, true, `overextended empire (${bot2.tilesCount} tiles) triggers revolution`);
  assert.equal(engine.nations.length, nationsBeforeRev + 1);

  // Ensure bots do not spam nukes in early-mid game (simTime < 220s)
  for (let i = 0; i < 60; i++) engine.step(0.05);
  const aiNukesFired = engine.missiles.filter((m) => m.ownerId !== 1);
  assert.equal(aiNukesFired.length, 0, 'AI must not spam nukes in early game');
});

test('victory triggers at 85% land control and defeat at 0 tiles', () => {
  assert.equal(checkMatchOutcome(849, 1000, true, 10), 'playing');
  assert.equal(checkMatchOutcome(850, 1000, true, 10), 'victory');
  assert.equal(checkMatchOutcome(0, 1000, false, 10), 'defeat');
});

test('every nation receives an authentic capital city with economy, defense, and capture/relocation mechanics', () => {
  for (const bName of BOT_NATION_NAMES) {
    const cap = resolveCapitalName(bName);
    assert.ok(cap.length >= 2, `bot ${bName} should resolve a valid capital name`);
  }
  assert.equal(resolveCapitalName('Majapahit'), 'Trowulan');
  assert.equal(resolveCapitalName('Majapahit II'), 'Trowulan II');
  assert.ok(resolveCapitalName('Republik Bintang Selatan').length >= 4);

  const id = pickRandomPlayerIdentity();
  assert.ok(id.playerCapitalName.length >= 3);

  // Intact capital adds population, income, and defensive aura
  const popNoCap = calculateMaxPop(100, 0, 0, 0, false);
  const popWithCap = calculateMaxPop(100, 0, 0, 0, true);
  assert.equal(popWithCap - popNoCap, CAPITAL_MAX_POP_BONUS);

  const ecoNoCap = calculateEconomyRates({
    maxPop: 50_000,
    troops: 10_000,
    workers: 20_000,
    troopRatio: 0.5,
    citiesCount: 0,
    factoriesCount: 0,
    hasIntactCapital: false,
  });
  const ecoWithCap = calculateEconomyRates({
    maxPop: 50_000,
    troops: 10_000,
    workers: 20_000,
    troopRatio: 0.5,
    citiesCount: 0,
    factoriesCount: 0,
    hasIntactCapital: true,
  });
  assert.ok(ecoWithCap.goldPerSec > ecoNoCap.goldPerSec + 2000);

  const baseCost = calculateTileCaptureCost({
    terrain: TerrainType.Plains,
    isNeutral: false,
    defenderDensity: 100,
    hasDefensePost: false,
    hasCapitalAura: false,
    defenderIsTraitor: false,
    inFallout: false,
  });
  const capitalCost = calculateTileCaptureCost({
    terrain: TerrainType.Plains,
    isNeutral: false,
    defenderDensity: 100,
    hasDefensePost: false,
    hasCapitalAura: true,
    defenderIsTraitor: false,
    inFallout: false,
  });
  assert.ok(capitalCost > baseCost * 1.25);

  const plunder = calculateCapitalPlunder(200_000);
  assert.equal(plunder.plunderGold, 70_000);
  assert.equal(plunder.stabilityLoss, 20);

  // Full engine integration: every spawned nation has capitalName + valid capital coords;
  // capturing capital triggers 75% collapse and delays new capital spawn by 15 seconds
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 24, playerCapitalName: 'Nusantara Jaya' };
  const engine = new FrontWarsEngine(cfg, 909);
  engine.startNewGame(cfg, true, 909);

  for (const n of engine.nations) {
    assert.ok(n.capitalName.length >= 2, `nation ${n.name} missing capitalName`);
    assert.ok(n.capitalX >= 0 && n.capitalY >= 0, `nation ${n.name} missing capital coords`);
    assert.equal(engine.isCapitalIntact(n), true, `nation ${n.name} capital should start intact`);
  }

  const player = engine.getPlayer()!;
  assert.equal(player.capitalName, 'Nusantara Jaya');

  const bot = engine.nations.find((n) => !n.isPlayer && n.alive)!;
  const oldCapX = bot.capitalX;
  const oldCapY = bot.capitalY;
  // Give bot a safe fallback cluster 6 px away with 4 buildings & stage player corridor adjacent to bot capital
  const safeX = Math.max(4, Math.min(GRID_W - 5, oldCapX + 6));
  const safeY = oldCapY;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const tx = safeX + dx;
      const ty = safeY + dy;
      engine.map.terrain[ty * GRID_W + tx] = TerrainType.Plains;
      engine.assignTileOwner(tx, ty, bot.id);
    }
  }
  for (let i = 0; i < 4; i++) {
    engine.buildings.push({
      id: 8800 + i,
      type: 'farm',
      ownerId: bot.id,
      x: safeX + (i % 2 === 0 ? -1 : 1),
      y: safeY + (i < 2 ? -1 : 1),
      hp: 100,
      cooldown: 0,
      pulse: 0,
      efficiencyPct: 100,
    });
  }

  const adjX = oldCapX - 1;
  engine.map.terrain[oldCapY * GRID_W + adjX] = TerrainType.Plains;
  engine.assignTileOwner(adjX, oldCapY, player.id);

  bot.gold = 200_000;
  bot.troops = 4_000;
  const playerGoldBefore = player.gold;
  player.troops = 80_000;
  player.attackRatio = 0.5;
  engine.launchGroundOrNavalAttack(player.id, oldCapX, oldCapY, 'combined');
  for (let i = 0; i < 20; i++) engine.step(0.05);

  assert.equal(engine.ownerGrid[oldCapY * GRID_W + oldCapX], player.id, 'player captured old bot capital tile');
  assert.ok(bot.alive, 'bot survived with remaining tile');
  assert.equal(bot.capitalX, -1, 'captured capital must NOT respawn immediately');
  assert.equal(engine.isCapitalIntact(bot), false, 'bot capital is collapsed immediately after fall');
  assert.ok((bot.capitalRelocateCooldown ?? 0) > 12, '15-second rebuild countdown is active');
  const survivingBotBuildings = engine.buildings.filter((b) => b.id >= 8800 && b.id < 8804 && b.ownerId === bot.id);
  assert.equal(survivingBotBuildings.length, 1, '75% of nation buildings (3 of 4) destroyed when capital falls');
  assert.ok(player.gold > playerGoldBefore + 50_000, 'player plundered bot treasury on capital capture');

  // Advance 15.5 seconds -> new capital must now stand in safe remaining territory
  for (let i = 0; i < 310; i++) engine.step(0.05);
  assert.ok(bot.capitalX >= 0 && (bot.capitalX !== oldCapX || bot.capitalY !== oldCapY), 'new capital spawns after 15s wait');
  assert.equal(engine.isCapitalIntact(bot), true, 'rebuilt capital is intact after 15s delay');
});

test('stable economy enforces military/building upkeep and deficits under over-mobilization', () => {
  assert.equal(formatCompactNumber(-1250), '-1.25K');

  const balanced = calculateEconomyRates({
    maxPop: 80_000,
    troops: 12_000,
    workers: 38_000,
    troopRatio: 0.35,
    citiesCount: 1,
    factoriesCount: 1,
    banksCount: 1,
    tradePartnersCount: 2,
    hasIntactCapital: true,
  });
  assert.ok(balanced.netGoldPerSec > 0, 'balanced economy with workers & trade runs a surplus');
  assert.ok(balanced.grossGoldPerSec < 25_000, 'early economy is steady and does not explode instantly');

  const overMobilized = calculateEconomyRates({
    maxPop: 80_000,
    troops: 75_000,
    workers: 4_000,
    troopRatio: 0.92,
    citiesCount: 0,
    factoriesCount: 0,
    siloCount: 3,
    activeWarsCount: 2,
    hasIntactCapital: true,
  });
  assert.ok(overMobilized.upkeepPerSec > overMobilized.grossGoldPerSec, 'heavy army + silos + wars incur deficit');
  assert.ok(overMobilized.netGoldPerSec < 0);
});

test('living bilateral diplomacy supports trade pacts, puppet war orders, and proxy attack contracts', () => {
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 8 };
  const engine = new FrontWarsEngine(cfg, 616);
  engine.startNewGame(cfg, true, 616);

  const player = engine.getPlayer()!;
  const aliveBots = engine.nations.filter((n) => !n.isPlayer && n.alive);
  const vassalBot = aliveBots[0];
  const mercBot = aliveBots[1];
  const targetBot = aliveBots[2];
  assert.ok(vassalBot && mercBot && targetBot);

  // Trade pact raises relation & breaks cleanly
  engine.setRelation(player.id, mercBot.id, 10);
  const relBeforeTrade = engine.getRelation(player.id, mercBot.id);
  assert.equal(engine.proposeTradePact(player.id, mercBot.id), true);
  assert.equal(engine.hasTradePact(player.id, mercBot.id), true);
  assert.ok(engine.getRelation(player.id, mercBot.id) > relBeforeTrade);
  engine.breakTradePact(player.id, mercBot.id);
  assert.equal(engine.hasTradePact(player.id, mercBot.id), false);

  // Puppet war order: vassalize vassalBot and command it to attack targetBot
  player.tilesCount = 450;
  player.troops = 90_000;
  player.gold = 900_000;
  vassalBot.tilesCount = 40;
  vassalBot.troops = 18_000;
  assert.equal(engine.vassalizeNation(player.id, vassalBot.id), true);

  // Stage adjacent corridor or coastal capacity so puppet can attack targetBot cleanly
  const tx = targetBot.capitalX;
  const ty = targetBot.capitalY;
  const adjX = Math.max(1, tx - 1);
  engine.map.terrain[ty * GRID_W + adjX] = TerrainType.Plains;
  engine.assignTileOwner(adjX, ty, vassalBot.id);

  assert.equal(engine.commandVassalAttack(player.id, vassalBot.id, targetBot.id), true);
  assert.ok(engine.getVassalAttackCooldown(vassalBot.id) > 0);
  assert.ok(engine.getRelation(vassalBot.id, targetBot.id) <= -75);
  assert.equal(
    engine.attacks.some((w) => w.attackerId === vassalBot.id && w.targetId === targetBot.id),
    true,
    'puppet launches real attack wave against chosen target'
  );
  // Cooldown blocks immediate double-order
  assert.equal(engine.commandVassalAttack(player.id, vassalBot.id, targetBot.id), false);

  // Proxy attack contract: pay gold to mercBot to attack targetBot
  engine.setRelation(player.id, mercBot.id, 20);
  mercBot.troops = 16_000;
  const mercAdjX = Math.min(GRID_W - 2, tx + 1);
  engine.map.terrain[ty * GRID_W + mercAdjX] = TerrainType.Plains;
  engine.assignTileOwner(mercAdjX, ty, mercBot.id);

  const contractCost = engine.getProxyAttackCost(player.id, mercBot.id, targetBot.id);
  const playerGoldBefore = player.gold;
  const mercGoldBefore = mercBot.gold;
  assert.equal(engine.contractProxyAttack(player.id, mercBot.id, targetBot.id), true);
  assert.equal(player.gold, playerGoldBefore - contractCost);
  assert.equal(mercBot.gold, mercGoldBefore + contractCost);
  assert.ok(engine.getRelation(mercBot.id, targetBot.id) <= -75);
  assert.equal(
    engine.attacks.some((w) => w.attackerId === mercBot.id && w.targetId === targetBot.id),
    true,
    'contracted nation launches real attack wave against target'
  );
});

test('all 8 maps generate ~30,000 dynamic provinces partitioning 100% of land tiles', () => {
  for (const opt of MAP_OPTIONS) {
    const m = generateMap(opt.id, 1234);
    assert.ok(
      m.provinceCount >= 27_000 && m.provinceCount <= 31_500,
      `${opt.id} expected ~30,000 provinces, got ${m.provinceCount}`
    );
    let landWithoutProv = 0;
    let seaWithProv = 0;
    for (let i = 0; i < m.terrain.length; i++) {
      const p = m.provinceGrid[i];
      if (m.terrain[i] >= TerrainType.Plains) {
        if (p <= 0 || p > m.provinceCount) landWithoutProv++;
      } else if (p !== 0) {
        seaWithProv++;
      }
    }
    assert.equal(landWithoutProv, 0, `${opt.id} has land pixels without province`);
    assert.equal(seaWithProv, 0, `${opt.id} has water pixels with province`);
  }
});

test('supports 400 AI bots with unique names and smooth simulation performance', () => {
  const cfg400: GameConfig = { ...DEFAULT_CFG, mapId: 'world', botCount: 400 };
  const engine = new FrontWarsEngine(cfg400, 404);
  const t0 = performance.now();
  engine.startNewGame(cfg400, true, 404);
  const spawnMs = performance.now() - t0;

  const aliveBots = engine.nations.filter((n) => !n.isPlayer && n.alive);
  assert.equal(aliveBots.length, 400, `expected 400 alive bots, got ${aliveBots.length}`);
  assert.equal(new Set(aliveBots.map((b) => b.name)).size, 400, 'all 400 bots have unique names');

  const bot400 = engine.getNation(401)!;
  assert.ok(bot400 && bot400.alive && engine.ownerGrid[bot400.capitalY * engine.gridW + bot400.capitalX] === 401);
  assert.ok(spawnMs < 8500, `400-bot spawn took ${spawnMs.toFixed(1)}ms`);

  const tSim = performance.now();
  for (let i = 0; i < 60; i++) engine.step(0.05);
  const simMs = performance.now() - tSim;
  assert.ok(simMs < 3500, `400-bot 60-step sim took ${simMs.toFixed(1)}ms`);
});

test('50% province control & dynamic frontline reshaping work alongside pixel conquest and fair tax tapering', () => {
  const smallTax = calculateProvinceTaxGold(25, 30);
  const megaTax = calculateProvinceTaxGold(350, 420);
  assert.ok(smallTax > 0 && megaTax > smallTax);
  assert.ok(megaTax / 420 < smallTax / 30, 'administrative efficiency tapers mega-empires fairly');

  const plainDefCost = calculateTileCaptureCost({
    terrain: TerrainType.Plains,
    isNeutral: false,
    defenderDensity: 100,
    hasDefensePost: false,
    defenderControlsProvince: false,
    defenderIsTraitor: false,
    inFallout: false,
  });
  const provDefCost = calculateTileCaptureCost({
    terrain: TerrainType.Plains,
    isNeutral: false,
    defenderDensity: 100,
    hasDefensePost: false,
    defenderControlsProvince: true,
    defenderIsTraitor: false,
    inFallout: false,
  });
  assert.ok(Math.abs(provDefCost / plainDefCost - 1.16) < 0.03, 'controlling >=50% province grants +16% defense');

  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 4 };
  const engine = new FrontWarsEngine(cfg, 515);
  engine.startNewGame(cfg, true, 515);
  const player = engine.getPlayer()!;

  // Pick a neutral province with >= 24 tiles
  let targetProv = 0;
  for (let y = 20; y < GRID_H - 20 && targetProv === 0; y++) {
    for (let x = 20; x < GRID_W - 20 && targetProv === 0; x++) {
      const idx = y * GRID_W + x;
      const p = engine.provinceGrid[idx];
      if (p > 0 && engine.ownerGrid[idx] === 0 && engine.map.provinceTileCount[p] >= 24) {
        targetProv = p;
      }
    }
  }
  assert.ok(targetProv > 0, 'found target province for 50% control & reshape test');

  const x0 = engine.map.provinceMinX[targetProv];
  const x1 = engine.map.provinceMaxX[targetProv];
  const y0 = engine.map.provinceMinY[targetProv];
  const y1 = engine.map.provinceMaxY[targetProv];
  const provPixels: Array<{ x: number; y: number; idx: number }> = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const idx = y * GRID_W + x;
      if (engine.provinceGrid[idx] === targetProv) provPixels.push({ x, y, idx });
    }
  }

  const provBefore = player.provincesCount ?? 0;
  // Conquering only 30% (<50%) must NOT grant control of targetProv
  const underHalf = Math.floor(provPixels.length * 0.3);
  for (let i = 0; i < underHalf; i++) {
    const pt = provPixels[i];
    engine.assignTileOwner(pt.x, pt.y, player.id);
  }
  engine.updateDynamicProvinces(true);
  assert.equal(player.provincesCount ?? 0, provBefore, 'conquering <50% must not grant province control');

  // Conquering 65% (>=50%) grants province control + steady tax + reshapes settled minority remnant
  const takeCount = Math.ceil(provPixels.length * 0.65);
  for (let i = underHalf; i < takeCount; i++) {
    const pt = provPixels[i];
    engine.assignTileOwner(pt.x, pt.y, player.id);
  }
  engine.updateDynamicProvinces(true);
  engine.step(0.3);

  assert.ok(
    (player.provincesCount ?? 0) >= provBefore + 1,
    `controlling 65% of province (${provBefore} -> ${player.provincesCount}) grants province control`
  );
  assert.ok((player.provinceGoldPerSec ?? 0) > 0, 'controlled provinces generate steady tax gold');

  const reshapedCount = provPixels.filter((pt) => engine.provinceGrid[pt.idx] !== targetProv).length;
  assert.ok(reshapedCount >= 1, `settled <50% minority pixels dynamically reshaped (${reshapedCount} px merged)`);
});

test('neutral empty land hides province borders while owned territory reveals interior province borders', () => {
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 4 };
  const engine = new FrontWarsEngine(cfg, 616);
  engine.startNewGame(cfg, true, 616);
  const player = engine.getPlayer()!;

  // Find a neutral land province border pixel whose right neighbor is also neutral land
  let seamIdx = -1;
  for (let y = 15; y < GRID_H - 15 && seamIdx < 0; y++) {
    for (let x = 15; x < GRID_W - 15 && seamIdx < 0; x++) {
      const idx = y * GRID_W + x;
      if (
        engine.ownerGrid[idx] === 0 &&
        engine.ownerGrid[idx + 1] === 0 &&
        engine.map.terrain[idx] === TerrainType.Plains &&
        engine.map.terrain[idx + 1] === TerrainType.Plains &&
        engine.provinceBorderMask[idx] === 1 &&
        engine.provinceGrid[idx] > 0 &&
        engine.provinceGrid[idx + 1] > 0 &&
        engine.provinceGrid[idx] !== engine.provinceGrid[idx + 1] &&
        engine.ownerGrid[idx - 1] === 0 &&
        engine.ownerGrid[idx - GRID_W] === 0 &&
        engine.ownerGrid[idx + GRID_W] === 0
      ) {
        seamIdx = idx;
      }
    }
  }
  assert.ok(seamIdx >= 0, 'found neutral province seam pixel');

  // 1. While neutral (owner === 0), pixel RGB MUST exactly match baseTerrainRgba (zero province border!)
  const p4 = seamIdx * 4;
  assert.equal(engine.rgbaBuffer[p4], engine.map.baseTerrainRgba[p4]);
  assert.equal(engine.rgbaBuffer[p4 + 1], engine.map.baseTerrainRgba[p4 + 1]);
  assert.equal(engine.rgbaBuffer[p4 + 2], engine.map.baseTerrainRgba[p4 + 2]);

  // 2. Claim a 5x5 patch centered on seamIdx for player -> interior province seam MUST appear!
  const sx = seamIdx % GRID_W;
  const sy = (seamIdx - sx) / GRID_W;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      engine.assignTileOwner(sx + dx, sy + dy, player.id);
    }
  }
  engine.rebuildTerrainPixels();

  // Compare seam pixel vs non-border interior neighbor (sx - 1, sy) if also Plains & non-border
  const seamLuminance =
    engine.rgbaBuffer[p4] + engine.rgbaBuffer[p4 + 1] + engine.rgbaBuffer[p4 + 2];
  // Expected internal province seam uses 0.85 shade multiplier vs unshaded base blend
  const baseR = engine.map.baseTerrainRgba[p4];
  const expectedNoShadeR = Math.min(255, Math.round((player.color.rgb[0] * 0.64 + baseR * 0.36) * (engine.map.isCoast[seamIdx] === 1 ? 1.06 : 1.0)));
  const expectedShadedR = Math.min(255, Math.round((player.color.rgb[0] * 0.64 + baseR * 0.36) * (engine.map.isCoast[seamIdx] === 1 ? 1.06 : 1.0) * 0.85));
  assert.equal(engine.rgbaBuffer[p4], expectedShadedR, `owned internal seam renders shaded province line (${engine.rgbaBuffer[p4]} vs unshaded ${expectedNoShadeR})`);
  assert.ok(seamLuminance > 0);
});

test('fundRebellion destabilizes rivals and sparks hostile province-named rebellions', () => {
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'europe', botCount: 8 };
  const engine = new FrontWarsEngine(cfg, 909);
  engine.startNewGame(cfg, true, 909);
  const player = engine.getPlayer()!;
  const rival = engine.nations.find((n) => !n.isPlayer && n.alive)!;

  // Let rival grow past 50 tiles
  rival.troops = 160_000;
  rival.attackRatio = 0.8;
  for (let i = 0; i < 6; i++) {
    engine.launchGroundOrNavalAttack(
      rival.id,
      rival.capitalX + (i % 2 === 0 ? 10 : -10),
      rival.capitalY + (i < 3 ? 10 : -10)
    );
    for (let s = 0; s < 10; s++) engine.step(0.05);
  }
  assert.ok(rival.tilesCount >= 50, `rival expanded to ${rival.tilesCount} tiles`);

  player.gold = 300_000;
  rival.stability = 75;
  const countBefore = engine.nations.length;
  assert.equal(engine.fundRebellion(player.id, rival.id), true);
  assert.equal(player.gold, 180_000);
  assert.equal(engine.nations.length, countBefore + 1, 'funded rebellion spawns new rebel nation');

  const rebel = engine.nations[engine.nations.length - 1];
  assert.ok(rebel.alive && rebel.tilesCount >= 8);
  assert.ok(engine.getRelation(rebel.id, rival.id) <= -70, 'rebel starts in hostile war against overlord');
});

test('400-bot active expansion and 10,000-province updates stay fast across 120 simulation frames', () => {
  const cfg400: GameConfig = { ...DEFAULT_CFG, mapId: 'world', botCount: 400 };
  const engine = new FrontWarsEngine(cfg400, 707);
  engine.startNewGame(cfg400, true, 707);

  // Give all 400 bots healthy early troops & run 120 steps (6 full seconds of simultaneous expansion)
  for (const n of engine.nations) {
    if (!n.isPlayer) n.troops = Math.max(n.troops, 9000);
  }
  const t0 = performance.now();
  for (let i = 0; i < 120; i++) {
    engine.step(0.05);
  }
  const elapsed = performance.now() - t0;
  assert.ok(elapsed < 2600, `400-bot 120-frame active expansion took ${elapsed.toFixed(1)}ms`);
  assert.ok(engine.nations.some((n) => !n.isPlayer && n.tilesCount > 35), 'bots expanded territories actively');
});

test('real-world Indonesian geography grants rich natural resources & strong regional building percentage bonuses', () => {
  const world = generateMap('world', 1234);
  let indoLand = 0;
  let indoResourceRich = 0;
  let indoFertileBuildable = 0;
  const xMin = Math.floor(WORLD_GRID_W * 0.76);
  const xMax = Math.floor(WORLD_GRID_W * 0.91);
  const yMin = Math.floor(WORLD_GRID_H * 0.49);
  const yMax = Math.floor(WORLD_GRID_H * 0.65);

  for (let y = yMin; y <= yMax; y++) {
    for (let x = xMin; x <= xMax; x++) {
      const idx = y * WORLD_GRID_W + x;
      if (world.terrain[idx] >= TerrainType.Plains) {
        indoLand++;
        if (world.resource[idx] !== ResourceType.None) indoResourceRich++;
        if (world.biome[idx] === BiomeType.Fertile) indoFertileBuildable++;
      }
    }
  }
  assert.ok(indoLand > 1000, 'Indonesia region has significant land on world map');
  assert.ok(
    indoResourceRich / indoLand >= 0.7,
    `Indonesia must be richly endowed with real natural resources (${indoResourceRich}/${indoLand})`
  );
  assert.ok(
    indoFertileBuildable >= 100,
    `Indonesia includes fertile volcanic plains so factories/refineries/farms can flourish (${indoFertileBuildable})`
  );

  // Verify sharp regional percentage bonuses in Indonesia / Nusantara
  const javaFarm = calculateBuildingSynergy({
    buildingType: 'farm',
    biome: BiomeType.Fertile,
    terrain: TerrainType.Plains,
    resource: ResourceType.VolcanicFertile,
    isCoast: false,
    mapId: 'world',
    nx: 0.82,
    ny: 0.59,
  });
  assert.equal(javaFarm.bonusPct, 140, 'Volcanic Fertile + Fertile biome + Nusantara yields +140% (240%)');
  assert.equal(javaFarm.totalEfficiencyPct, 240);

  const kaltimRefinery = calculateBuildingSynergy({
    buildingType: 'refinery',
    biome: BiomeType.Fertile,
    terrain: TerrainType.Plains,
    resource: ResourceType.Energy,
    isCoast: true,
    mapId: 'nusantara',
  });
  assert.equal(kaltimRefinery.bonusPct, 130);
  assert.equal(kaltimRefinery.totalEfficiencyPct, 230);

  // Full engine economy integration: refinery placed on Nusantara Energy deposit earns noticeably more goldPerSec than on Lahan Standar
  const cfgA: GameConfig = { ...DEFAULT_CFG, mapId: 'nusantara', botCount: 2 };
  const cfgB: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 2 };
  const engineA = new FrontWarsEngine(cfgA, 717);
  engineA.startNewGame(cfgA, false, 717);
  const engineB = new FrontWarsEngine(cfgB, 717);
  engineB.startNewGame(cfgB, false, 717);

  let richX = -1;
  let richY = -1;
  for (let y = 30; y < GRID_H - 30 && richX < 0; y++) {
    for (let x = 30; x < GRID_W - 30 && richX < 0; x++) {
      const idx = y * GRID_W + x;
      if (
        engineA.map.terrain[idx] === TerrainType.Plains &&
        engineA.map.biome[idx] === BiomeType.Fertile &&
        engineA.map.resource[idx] === ResourceType.Energy &&
        engineA.ownerGrid[idx] === 0
      ) {
        richX = x;
        richY = y;
      }
    }
  }
  let stdX = -1;
  let stdY = -1;
  for (let y = 30; y < GRID_H - 30 && stdX < 0; y++) {
    for (let x = 30; x < GRID_W - 30 && stdX < 0; x++) {
      const idx = y * GRID_W + x;
      if (
        engineB.map.terrain[idx] === TerrainType.Plains &&
        engineB.map.biome[idx] === BiomeType.Fertile &&
        engineB.map.resource[idx] === ResourceType.None &&
        engineB.ownerGrid[idx] === 0
      ) {
        stdX = x;
        stdY = y;
      }
    }
  }
  assert.ok(richX > 0 && stdX > 0, 'found both Energy Nusantara tile and Standard Fertile tile');
  assert.equal(engineA.spawnPlayerAt(richX, richY), true);
  assert.equal(engineB.spawnPlayerAt(stdX, stdY), true);

  const pA = engineA.getPlayer()!;
  const pB = engineB.getPlayer()!;
  pA.gold = 500_000;
  pB.gold = 500_000;

  assert.equal(engineA.placeBuilding(pA.id, 'refinery', richX, richY), true);
  assert.equal(engineB.placeBuilding(pB.id, 'refinery', stdX, stdY), true);
  engineA.step(0.1);
  engineB.step(0.1);

  assert.ok(
    (pA.grossGoldPerSec ?? 0) > (pB.grossGoldPerSec ?? 0) + 3_500,
    `Energy-backed refinery boosts income sharply (${pA.grossGoldPerSec?.toFixed(0)} vs ${pB.grossGoldPerSec?.toFixed(0)})`
  );
  assert.ok((pA.resourceSynergyPct ?? 0) >= 100, `expected Nusantara Energy synergy >=100%, got ${pA.resourceSynergyPct}%`);

  const prov = engineA.getProvinceInfo(richX, richY)!;
  assert.ok(prov.resourceName.includes('Minyak') || prov.resourceName.length > 3);
  assert.ok(prov.bestBuildingsHint.includes('%'), `province hint shows exact % bonus: ${prov.bestBuildingsHint}`);
});

test('supports 500 & 700 AI bots on 4M pixels with fast spatial spawning and smooth simulation', () => {
  for (const botTarget of [500, 700]) {
    const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'world', botCount: botTarget };
    const engine = new FrontWarsEngine(cfg, botTarget + 11);
    const t0 = performance.now();
    engine.startNewGame(cfg, true, botTarget + 11);
    const spawnMs = performance.now() - t0;

    const aliveBots = engine.nations.filter((n) => !n.isPlayer && n.alive);
    assert.equal(aliveBots.length, botTarget, `expected ${botTarget} alive bots, got ${aliveBots.length}`);
    assert.equal(new Set(aliveBots.map((b) => b.name)).size, botTarget, `all ${botTarget} bots have unique names`);

    const lastBot = engine.getNation(botTarget + 1)!;
    assert.ok(lastBot && lastBot.alive && engine.ownerGrid[lastBot.capitalY * engine.gridW + lastBot.capitalX] === botTarget + 1);
    assert.ok(spawnMs < 9500, `${botTarget}-bot spawn on 4M px took ${spawnMs.toFixed(1)}ms`);

    const tSim = performance.now();
    for (let i = 0; i < 60; i++) engine.step(0.05);
    const simMs = performance.now() - tSim;
    assert.ok(simMs < 5500, `${botTarget}-bot 60-step sim took ${simMs.toFixed(1)}ms`);
  }
});

test('building costs stay capped for long games, new strategic buildings & doctrines work, and AoH3 ledger ranks all nations', () => {
  // Capped building cost even after building 50 copies (prevents absurd trillions in long matches)
  const costZero = getBuildingCost('factory', 0);
  const costFifty = getBuildingCost('factory', 50);
  assert.ok(costFifty <= Math.round((BUILDING_DEFS.factory.baseCost * 4.25) / 1000) * 1000, `late-game cost (${costFifty}) must stay capped at ~4.2x base`);
  assert.ok(costFifty > costZero);

  // Capital 75% pillar multiplier
  const ecoCap = calculateEconomyRates({
    maxPop: 90_000,
    troops: 20_000,
    workers: 50_000,
    troopRatio: 0.4,
    citiesCount: 2,
    factoriesCount: 2,
    hasIntactCapital: true,
  });
  const ecoNoCap = calculateEconomyRates({
    maxPop: 90_000,
    troops: 20_000,
    workers: 50_000,
    troopRatio: 0.4,
    citiesCount: 2,
    factoriesCount: 2,
    hasIntactCapital: false,
  });
  assert.ok(ecoNoCap.grossGoldPerSec <= ecoCap.grossGoldPerSec * 0.28, 'falling capital cuts economy by ~75%');

  // Sangat Sulit AI difficulty & Military Doctrines
  assert.equal(getDifficultyMultiplier('sangat_sulit', false), 1.44);
  assert.ok(DOCTRINE_DEFS.blitzkrieg.attackMult > 1.1 && DOCTRINE_DEFS.trench.defenseMult > 1.2);

  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', difficulty: 'sangat_sulit', botCount: 24 };
  const engine = new FrontWarsEngine(cfg, 955);
  engine.startNewGame(cfg, true, 955);

  const player = engine.getPlayer()!;
  player.gold = 2_000_000;
  engine.setPlayerDoctrine('blitzkrieg');
  assert.equal(player.doctrine, 'blitzkrieg');

  // Ensure a 9x9 Plains patch around player capital so 3 spaced buildings fit cleanly
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const gx = player.capitalX + dx;
      const gy = player.capitalY + dy;
      if (gx < 2 || gx >= GRID_W - 2 || gy < 2 || gy >= GRID_H - 2) continue;
      const idx = gy * GRID_W + gx;
      engine.map.terrain[idx] = TerrainType.Plains;
      engine.assignTileOwner(gx, gy, player.id);
    }
  }

  const buildSpots: Array<{ x: number; y: number }> = [];
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const gx = player.capitalX + dx;
      const gy = player.capitalY + dy;
      if (gx < 2 || gx >= GRID_W - 2 || gy < 2 || gy >= GRID_H - 2) continue;
      const idx = gy * GRID_W + gx;
      if (engine.ownerGrid[idx] === player.id && engine.map.terrain[idx] !== TerrainType.Mountain) {
        if (buildSpots.every((p) => Math.hypot(p.x - gx, p.y - gy) >= 4)) {
          buildSpots.push({ x: gx, y: gy });
        }
      }
    }
  }
  assert.ok(buildSpots.length >= 3, 'found spaced player spots for logistics, artillery, intel');
  assert.equal(engine.placeBuilding(player.id, 'logistics', buildSpots[0].x, buildSpots[0].y), true);
  assert.equal(engine.placeBuilding(player.id, 'artillery', buildSpots[1].x, buildSpots[1].y), true);
  assert.equal(engine.placeBuilding(player.id, 'intel', buildSpots[2].x, buildSpots[2].y), true);

  engine.step(0.2);
  const snap = engine.getSnapshot(true);
  assert.equal(snap.playerDoctrine, 'blitzkrieg');
  assert.equal(snap.buildingsCount.logistics, 1);
  assert.equal(snap.buildingsCount.artillery, 1);
  assert.equal(snap.buildingsCount.intel, 1);
  assert.equal(snap.ledger.length, 25, 'AoH3 ledger lists all 25 alive nations');
  assert.equal(snap.ledger[0].rank, 1);
  assert.ok(snap.ledger.every((row) => row.population >= 0 && row.powerScore > 0 && row.provincesCount >= 0));
});

test('ships navigate strictly on connected water paths without crossing land (FrontWars style)', () => {
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'nusantara', botCount: 6 };
  const engine = new FrontWarsEngine(cfg, 808);
  engine.startNewGame(cfg, false, 808);

  // Pick a coastal spawn & coastal target across water
  let sx = -1;
  let sy = -1;
  let tx = -1;
  let ty = -1;
  for (let y = 40; y < GRID_H - 40 && sx < 0; y += 3) {
    for (let x = 40; x < GRID_W - 40 && sx < 0; x += 3) {
      const idx = y * GRID_W + x;
      if (
        engine.map.isCoast[idx] === 1 &&
        engine.map.terrain[idx] === TerrainType.Plains &&
        engine.ownerGrid[idx] === 0
      ) {
        sx = x;
        sy = y;
      }
    }
  }
  assert.ok(sx > 0 && engine.spawnPlayerAt(sx, sy));
  const player = engine.getPlayer()!;
  player.troops = 80_000;
  player.gold = 3_000_000;

  // Build port + shipyard (spaced >= 4 tiles) to allow multi-ship patrol & amphibious transport
  assert.equal(engine.placeBuilding(player.id, 'port', sx, sy), true);
  let shipX = -1;
  let shipY = -1;
  for (let dy = -7; dy <= 7 && shipX < 0; dy++) {
    for (let dx = -7; dx <= 7 && shipX < 0; dx++) {
      if (Math.hypot(dx, dy) < 4) continue;
      const gx = sx + dx;
      const gy = sy + dy;
      if (gx < 2 || gx >= GRID_W - 2 || gy < 2 || gy >= GRID_H - 2) continue;
      const idx = gy * GRID_W + gx;
      if (engine.map.isCoast[idx] === 1 && engine.map.terrain[idx] >= TerrainType.Plains && engine.map.terrain[idx] !== TerrainType.Mountain) {
        engine.assignTileOwner(gx, gy, player.id);
        shipX = gx;
        shipY = gy;
      }
    }
  }
  assert.ok(shipX > 0 && engine.placeBuilding(player.id, 'shipyard', shipX, shipY));

  for (let y = 40; y < GRID_H - 40 && tx < 0; y += 5) {
    for (let x = 40; x < GRID_W - 40 && tx < 0; x += 5) {
      const idx = y * GRID_W + x;
      if (
        engine.map.isCoast[idx] === 1 &&
        engine.map.terrain[idx] >= TerrainType.Plains &&
        engine.ownerGrid[idx] === 0 &&
        Math.hypot(x - sx, y - sy) > 90
      ) {
        if (engine.launchTransportShip(player.id, x, y)) {
          tx = x;
          ty = y;
        }
      }
    }
  }
  assert.ok(tx > 0 && engine.navalUnits.length >= 1, 'launched amphibious transport along connected water');

  // Step 140 frames (~7 seconds) and verify ships stay in water and never clip deep inland
  let landClips = 0;
  for (let f = 0; f < 140; f++) {
    engine.step(0.05);
    for (const u of engine.navalUnits) {
      const gx = Math.max(0, Math.min(GRID_W - 1, Math.round(u.x)));
      const gy = Math.max(0, Math.min(GRID_H - 1, Math.round(u.y)));
      const t = engine.map.terrain[gy * GRID_W + gx];
      if (t >= TerrainType.Plains && engine.map.isCoast[gy * GRID_W + gx] === 0) {
        landClips++;
      }
    }
  }
  assert.equal(landClips, 0, 'naval vessels must never cut through inland land tiles');
});

test('2D infantry, tank & artillery units deploy with live battle telemetry and 4 new strategic buildings function', () => {
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 6, difficulty: 'sangat_sulit' };
  const engine = new FrontWarsEngine(cfg, 912);
  engine.startNewGame(cfg, true, 912);

  const player = engine.getPlayer()!;
  const bot = engine.nations.find((n) => !n.isPlayer && n.alive)!;
  player.gold = 5_000_000;
  player.troops = 120_000;

  // Build open 13x13 corridor on player side so 4 spaced buildings fit cleanly
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const gx = player.capitalX + dx;
      const gy = player.capitalY + dy;
      if (gx < 2 || gx >= GRID_W - 2 || gy < 2 || gy >= GRID_H - 2) continue;
      const idx = gy * GRID_W + gx;
      engine.map.terrain[idx] = TerrainType.Plains;
      engine.assignTileOwner(gx, gy, player.id);
    }
  }

  const spots: Array<{ x: number; y: number }> = [];
  for (let dy = -5; dy <= 5; dy++) {
    for (let dx = -5; dx <= 5; dx++) {
      const gx = player.capitalX + dx;
      const gy = player.capitalY + dy;
      if (spots.every((p) => Math.hypot(p.x - gx, p.y - gy) >= 4)) {
        spots.push({ x: gx, y: gy });
      }
    }
  }
  assert.ok(spots.length >= 4);

  engine.step(0.1);
  const grossBeforePower = player.grossGoldPerSec ?? 0;
  const troopsRateBeforeArsenal = player.troopsPerSec;
  const maxPopBeforeHospital = player.maxPop;

  assert.equal(engine.placeBuilding(player.id, 'powerplant', spots[0].x, spots[0].y), true);
  assert.equal(engine.placeBuilding(player.id, 'arsenal', spots[1].x, spots[1].y), true);
  assert.equal(engine.placeBuilding(player.id, 'hospital', spots[2].x, spots[2].y), true);
  assert.equal(engine.placeBuilding(player.id, 'airbase', spots[3].x, spots[3].y), true);

  engine.step(0.1);
  assert.ok((player.grossGoldPerSec ?? 0) > grossBeforePower + 2000, 'powerplant boosts income & grid');
  assert.ok(player.troopsPerSec > troopsRateBeforeArsenal + 200, 'arsenal adds troopsPerSec');
  assert.ok(player.maxPop > maxPopBeforeHospital + 9000, 'hospital increases national maxPop');

  // Stage adjacent fortified enemy pocket with a defense post so blockers + 2D forces report cleanly
  const frontX = player.capitalX + 7;
  const frontY = player.capitalY;
  for (let step = 7; step <= 18; step++) {
    const gx = Math.min(GRID_W - 2, player.capitalX + step);
    const idx = frontY * GRID_W + gx;
    engine.map.terrain[idx] = TerrainType.Plains;
    engine.assignTileOwner(gx, frontY, bot.id);
  }
  engine.buildings.push({
    id: 9501,
    type: 'defense',
    ownerId: bot.id,
    x: Math.min(GRID_W - 3, frontX + 2),
    y: frontY,
    hp: 100,
    cooldown: 0,
    pulse: 0,
  });

  player.attackRatio = 0.6;
  bot.troops = 12_000;
  assert.equal(engine.launchGroundOrNavalAttack(player.id, frontX + 4, frontY, 'combined'), true);
  assert.ok(
    engine.combatUnits.some((u) => u.ownerId === player.id && u.kind === 'infantry'),
    'combined attack spawns 2D infantry fireteams'
  );
  assert.ok(
    engine.combatUnits.some((u) => u.ownerId === player.id && (u.kind === 'tank' || u.kind === 'artillery')),
    'combined attack with arsenal spawns 2D tanks/artillery'
  );

  for (let i = 0; i < 20; i++) engine.step(0.05);
  const snap = engine.getSnapshot();
  assert.equal(snap.buildingsCount.powerplant, 1);
  assert.equal(snap.buildingsCount.arsenal, 1);
  assert.equal(snap.buildingsCount.hospital, 1);
  assert.equal(snap.buildingsCount.airbase, 1);
  assert.ok(snap.activeBattles.length >= 1, 'live battle telemetry lists ongoing/recent battle');
  const battle = snap.activeBattles[0];
  assert.ok(battle.deployedInfantry >= 1 && battle.initialTroops > 0);
  assert.ok(battle.blockers.length >= 1, `expected enemy blocker telemetry, got ${JSON.stringify(battle.blockers)}`);
  assert.ok(battle.originX >= 0 && battle.originY >= 0, 'battle exposes origin coordinates for red attack line');
  assert.ok(battle.targetX >= 0 && battle.targetY >= 0, 'battle exposes target coordinates for red attack line');
  assert.ok(battle.enemyCommittedTroops >= 0, 'battle exposes enemy committed troops indicator');
});

test('merged Concept B systems: traits, victory modes, 12 techs, 3 decrees, era progression, POL/SDA/DIP, autoCommand & 3-slot save/load', () => {
  assert.equal(Object.keys(TRAIT_DEFS).length, 5);
  assert.equal(Object.keys(VICTORY_MODE_DEFS).length, 3);
  assert.equal(TECH_DEFS.length, 12);
  assert.equal(Object.keys(DECREE_DEFS).length, 10);
  assert.equal(getVictoryTargetPct('blitz'), 50);
  assert.equal(getVictoryTargetPct('classic'), 85);
  assert.equal(getVictoryTargetPct('total'), 95);
  assert.equal(computeEraState(10, 0, 0, 1).stage, 'agrarian');
  assert.equal(computeEraState(100, 2, 4, 10).stage, 'industrial');
  assert.equal(computeEraState(200, 3, 10, 20).stage, 'modern');
  assert.equal(computeEraState(350, 8, 30, 80).stage, 'atomic');

  // Polyfill minimal localStorage for Node test environment
  const memStore = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return memStore.size;
    },
    clear: () => memStore.clear(),
    getItem: (k: string) => memStore.get(k) ?? null,
    key: (i: number) => Array.from(memStore.keys())[i] ?? null,
    removeItem: (k: string) => {
      memStore.delete(k);
    },
    setItem: (k: string, v: string) => {
      memStore.set(k, v);
    },
  };

  const cfg: GameConfig = {
    ...DEFAULT_CFG,
    mapId: 'pangaea',
    botCount: 6,
    playerTrait: 'industrial',
    victoryMode: 'blitz',
    mapSeed: 7777,
  };
  const engine = new FrontWarsEngine(cfg, 7777);
  engine.startNewGame(cfg, true, 7777);

  const player = engine.getPlayer()!;
  assert.equal(player.trait, 'industrial');
  assert.equal(engine.getSnapshot().victoryTargetPct, 50);

  // Tech prereq & RP unlock
  player.researchPoints = 2000;
  assert.equal(engine.unlockTech(player.id, 'free_ports'), false, 'cannot unlock tier 2 before tier 1');
  assert.equal(engine.unlockTech(player.id, 'agrarian_mech'), true);
  assert.equal(engine.unlockTech(player.id, 'free_ports'), true);
  assert.equal(engine.unlockTech(player.id, 'digital_bonds'), true);

  // Timed decrees
  player.gold = 1_000_000;
  assert.equal(engine.activateDecree(player.id, 'mobilization'), true);
  assert.equal(engine.activateDecree(player.id, 'war_bonds'), true);
  assert.ok((player.activeDecrees?.mobilization ?? 0) > 20);

  // Map overlays POL -> SDA -> DIP
  engine.setMapOverlayMode('resource');
  assert.equal(engine.getSnapshot().mapOverlayMode, 'resource');
  engine.setMapOverlayMode('diplomatic');
  assert.equal(engine.getSnapshot().mapOverlayMode, 'diplomatic');
  engine.setMapOverlayMode('political');

  // Auto-Command toggle
  assert.equal(engine.autoCommand, false);
  engine.setAutoCommand(true);
  assert.equal(engine.autoCommand, true);

  // Save to slot 1 & Load back cleanly
  const savedGold = player.gold;
  const savedTiles = player.tilesCount;
  assert.equal(engine.saveToSlot(1), true);
  player.gold = 123;
  assert.equal(engine.loadFromSlot(1), true);
  const reloadedPlayer = engine.getPlayer()!;
  assert.equal(Math.round(reloadedPlayer.gold), Math.round(savedGold));
  assert.equal(reloadedPlayer.tilesCount, savedTiles);
  assert.ok((reloadedPlayer.unlockedTechs ?? []).includes('digital_bonds'));
});

test('nearest-territory red attack arrow anchors at nearest border even for distant inland clicks & advances cleanly', () => {
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 2, mapSeed: 9123 };
  const engine = new FrontWarsEngine(cfg, 9123);
  engine.startNewGame(cfg, true, 9123);

  const player = engine.getPlayer()!;
  const bot = engine.nations.find((n) => n.alive && !n.isPlayer)!;
  const frontX = Math.floor(GRID_W * 0.45);
  const frontY = Math.floor(GRID_H * 0.5);

  // Carve deterministic contiguous player & bot strips separated cleanly at x = frontX
  for (let y = frontY - 8; y <= frontY + 8; y++) {
    for (let x = frontX - 18; x <= frontX; x++) {
      const idx = y * GRID_W + x;
      engine.map.terrain[idx] = TerrainType.Plains;
      engine.assignTileOwner(x, y, player.id);
    }
    for (let x = frontX + 1; x <= frontX + 120; x++) {
      const idx = y * GRID_W + x;
      engine.map.terrain[idx] = TerrainType.Plains;
      engine.assignTileOwner(x, y, bot.id);
    }
  }
  engine.refreshTightBoundingBoxes();
  player.troops = 45_000;
  player.attackRatio = 0.4;

  // Click deep inside bot territory (+100 px inland)
  const deepTargetX = frontX + 100;
  assert.equal(engine.launchGroundOrNavalAttack(player.id, deepTargetX, frontY, 'combined'), true);

  const snap = engine.getSnapshot();
  assert.ok(snap.activeBattles.length >= 1);
  const battle = snap.activeBattles[0];
  assert.ok(battle.arrowOriginX !== undefined && battle.arrowTipX !== undefined);
  assert.ok(
    Math.abs(battle.arrowOriginX! - frontX) <= 10,
    `arrow origin (${battle.arrowOriginX}) must anchor near border (${frontX}), not centroid`
  );
  assert.ok(
    battle.arrowTipX! > frontX && battle.arrowTipX! <= frontX + 34,
    `arrow tip (${battle.arrowTipX}) must point across nearest territory border (${frontX}), not jump to +100px`
  );

  // Dirty bounding rect reports valid bounds
  const dirty = engine.consumeDirtyChunks();
  assert.ok(dirty === null || (dirty.w >= 0 && dirty.h >= 0));
});

test('AoH3 features: population totals, province population, tax policies, economy investment & world ledger metrics', () => {
  assert.equal(Object.keys(TAX_POLICY_DEFS).length, 3);
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 6, mapSeed: 8421 };
  const engine = new FrontWarsEngine(cfg, 8421);
  engine.startNewGame(cfg, true, 8421);

  const player = engine.getPlayer()!;
  engine.step(0.1);
  const snapInit = engine.getSnapshot(true);
  assert.ok(snapInit.playerPopTotal > 0);
  assert.ok(snapInit.playerPopMax >= snapInit.playerPopTotal);
  assert.ok(snapInit.worldTotalPop >= snapInit.playerPopTotal);
  assert.ok(snapInit.playerPopPctWorld > 0 && snapInit.playerPopPctWorld <= 100);
  assert.equal(snapInit.taxPolicy, 'balanced');
  assert.equal(snapInit.economyDevLevel, 0);

  const prov = engine.getProvinceInfo(player.capitalX, player.capitalY);
  assert.ok(prov !== null && prov.population > 0, 'province inspector includes population readout');

  // Tax policy switches affect economy rate
  engine.setPlayerTaxPolicy('high');
  engine.step(0.1);
  const highTaxRate = player.grossGoldPerSec ?? 0;

  engine.setPlayerTaxPolicy('low');
  engine.step(0.1);
  const lowTaxRate = player.grossGoldPerSec ?? 0;
  assert.ok(highTaxRate > lowTaxRate, `high tax (${highTaxRate}) yields more gold than low tax (${lowTaxRate})`);

  // Economy investment upgrades Dev level & permanently expands maxPop
  player.gold = 250_000;
  const beforeMaxPop = player.maxPop;
  const costBefore = getInvestEconomyCost(0, player.tilesCount);
  assert.equal(engine.investEconomy(player.id), true);
  assert.equal(player.economyDevLevel, 1);
  assert.ok(player.maxPop >= beforeMaxPop + 4500);
  assert.ok(getInvestEconomyCost(1, player.tilesCount) > costBefore);

  const snapAfter = engine.getSnapshot(true);
  assert.equal(snapAfter.economyDevLevel, 1);
  const playerLedger = snapAfter.ledger.find((r) => r.isPlayer)!;
  assert.equal(playerLedger.economyDevLevel, 1);
  assert.ok(playerLedger.popPctWorld > 0);
});

test('AoH3 grand strategy: governments, court advisors Lv1-3, legacies, province forts, NAP, battle odds, warscore & peace treaties', () => {
  assert.equal(Object.keys(GOVERNMENT_DEFS).length, 5);
  assert.equal(Object.keys(ADVISOR_DEFS).length, 4);
  assert.equal(LEGACY_DEFS.length, 6);

  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 6, mapSeed: 4412, difficulty: 'sangat_sulit' };
  const engine = new FrontWarsEngine(cfg, 4412);
  engine.startNewGame(cfg, true, 4412);

  const player = engine.getPlayer()!;
  const bots = engine.nations.filter((n) => n.alive && !n.isPlayer);
  const rival = bots[0]!;
  const foe = bots[1]!;
  player.gold = 3_000_000;
  player.troops = 120_000;
  rival.troops = 10_000;
  foe.troops = 10_000;

  // 1. Government reform
  assert.equal(engine.setGovernment(player.id, 'monarchy'), true);
  assert.equal(player.government, 'monarchy');

  // 2. Advisors Lv.1 -> Lv.2 -> Lv.3
  assert.equal(engine.hireAdvisor(player.id, 'general'), true);
  assert.equal(engine.hireAdvisor(player.id, 'general'), true);
  assert.equal(engine.hireAdvisor(player.id, 'general'), true);
  assert.equal(engine.hireAdvisor(player.id, 'general'), false, 'advisor caps at Lv.3');
  assert.equal(player.advisors?.general?.level, 3);

  // 3. National legacy unlock
  assert.equal(engine.unlockLegacy(player.id, 'citizen_army'), true);
  assert.equal(engine.unlockLegacy(player.id, 'citizen_army'), false, 'cannot unlock same legacy twice');
  assert.ok((player.legacies ?? []).includes('citizen_army'));

  // 4. Province Economy, Manpower & Fortification upgrades
  assert.equal(engine.investProvinceEconomy(player.id, player.capitalX, player.capitalY), true);
  assert.equal(engine.investProvinceManpower(player.id, player.capitalX, player.capitalY), true);
  assert.equal(engine.fortifyProvince(player.id, player.capitalX, player.capitalY), true);
  const prov = engine.getProvinceInfo(player.capitalX, player.capitalY)!;
  assert.equal(prov.economyLevel, 1);
  assert.equal(prov.manpowerLevel, 1);
  assert.equal(prov.fortLevel, 1);
  assert.ok(prov.defenseBonusPct >= 18, `fortified province shows >=18% defense bonus (got ${prov.defenseBonusPct}%)`);

  // 5. Diplomatic Improve, Insult & Non-Aggression Pact
  const rel0 = engine.getRelation(player.id, rival.id);
  assert.equal(engine.sendDiplomaticAction(player.id, rival.id, 'improve'), true);
  assert.ok(engine.getRelation(player.id, rival.id) > rel0);
  assert.equal(engine.proposeNonAggression(player.id, rival.id), true);
  assert.ok(engine.getSnapshot().leaderboard.some((d) => d.id === rival.id && d.hasNap));

  // 6. Battle Odds Preview & Warscore Peace Treaty negotiation against foe
  const odds = engine.evaluateBattleOdds(player.id, foe.capitalX, foe.capitalY);
  assert.ok(odds !== null && odds.winChancePct >= 1 && odds.winChancePct <= 99);
  assert.ok(odds.hint.length > 5 && odds.terrainName.length > 2);

  // Carve an adjacent front so real combat advances warscore cleanly, then negotiate Peace
  const frontX = Math.floor(GRID_W * 0.45);
  const frontY = Math.floor(GRID_H * 0.5);
  for (let y = frontY - 8; y <= frontY + 8; y++) {
    for (let x = frontX - 24; x <= frontX; x++) {
      engine.map.terrain[y * GRID_W + x] = TerrainType.Plains;
      engine.assignTileOwner(x, y, player.id);
    }
    for (let x = frontX + 1; x <= frontX + 80; x++) {
      engine.map.terrain[y * GRID_W + x] = TerrainType.Plains;
      engine.assignTileOwner(x, y, foe.id);
    }
  }
  engine.refreshTightBoundingBoxes();
  player.attackRatio = 0.65;
  assert.equal(engine.launchGroundOrNavalAttack(player.id, frontX + 40, frontY, 'combined'), true);
  for (let i = 0; i < 40; i++) engine.step(0.05);

  const warSummary = engine.getWarSummary(player.id, foe.id);
  assert.ok(warSummary !== null && warSummary.warscore >= 5, `combat victory builds positive warscore (got ${warSummary?.warscore})`);

  assert.equal(
    engine.negotiatePeace(player.id, foe.id, { demandProvinces: 1, warReparations: true }),
    true
  );
  assert.ok(engine.getTruceRemaining(player.id, foe.id) > 0, 'peace treaty establishes truce');

  const snap = engine.getSnapshot(true);
  assert.equal(snap.government, 'monarchy');
  assert.ok((snap.missions ?? []).length >= 3, 'strategic brain-training missions populate snapshot');
});

test('smooth 3D curved attack arrows compute stable Bezier midpoints with zero erratic jumps', () => {
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 2, mapSeed: 5518 };
  const engine = new FrontWarsEngine(cfg, 5518);
  engine.startNewGame(cfg, true, 5518);

  const player = engine.getPlayer()!;
  const bot = engine.nations.find((n) => n.alive && !n.isPlayer)!;
  const frontX = Math.floor(GRID_W * 0.48);
  const frontY = Math.floor(GRID_H * 0.5);

  for (let y = frontY - 7; y <= frontY + 7; y++) {
    for (let x = frontX - 16; x <= frontX; x++) {
      engine.map.terrain[y * GRID_W + x] = TerrainType.Plains;
      engine.assignTileOwner(x, y, player.id);
    }
    for (let x = frontX + 1; x <= frontX + 26; x++) {
      engine.map.terrain[y * GRID_W + x] = TerrainType.Plains;
      engine.assignTileOwner(x, y, bot.id);
    }
  }
  engine.refreshTightBoundingBoxes();
  player.troops = 50_000;
  player.attackRatio = 0.45;

  assert.equal(engine.launchGroundOrNavalAttack(player.id, frontX + 18, frontY, 'combined'), true);
  let snap = engine.getSnapshot();
  const b0 = snap.activeBattles[0];
  assert.ok(
    b0 &&
      b0.arrowOriginX !== undefined &&
      b0.arrowMidX !== undefined &&
      b0.arrowMidY !== undefined &&
      b0.arrowTipX !== undefined,
    'battle telemetry exports origin, Bezier control midpoint, and tip coordinates'
  );

  // Step 15 frames and confirm compact locked-axis arrow moves smoothly with zero wobble or flipping
  const initSpan = Math.hypot(b0.arrowTipX! - b0.arrowOriginX!, b0.arrowTipY! - b0.arrowOriginY!);
  const initAngle = Math.atan2(b0.arrowTipY! - b0.arrowOriginY!, b0.arrowTipX! - b0.arrowOriginX!);
  assert.ok(initSpan <= 16.5, `expected compact attack arrow span <= 16.5 cells, got ${initSpan.toFixed(2)}`);

  let prevMidX = b0.arrowMidX!;
  let prevMidY = b0.arrowMidY!;
  let maxJump = 0;
  let maxAngleDrift = 0;
  for (let i = 0; i < 15; i++) {
    engine.step(0.05);
    snap = engine.getSnapshot();
    const cur = snap.activeBattles[0];
    if (cur && cur.arrowMidX !== undefined && cur.arrowMidY !== undefined) {
      const jump = Math.hypot(cur.arrowMidX - prevMidX, cur.arrowMidY - prevMidY);
      if (jump > maxJump) maxJump = jump;
      prevMidX = cur.arrowMidX;
      prevMidY = cur.arrowMidY;
      const curAngle = Math.atan2(cur.arrowTipY - cur.arrowOriginY, cur.arrowTipX - cur.arrowOriginX);
      const drift = Math.abs(Math.atan2(Math.sin(curAngle - initAngle), Math.cos(curAngle - initAngle)));
      if (drift > maxAngleDrift) maxAngleDrift = drift;
    }
  }
  assert.ok(maxJump < 2.0, `smoothed locked-axis arrow moves gently without jumping (maxJump=${maxJump.toFixed(2)})`);
  assert.ok(maxAngleDrift < 0.08, `arrow angle stays locked during frontline movement (maxAngleDrift=${maxAngleDrift.toFixed(3)} rad)`);
});

test('AoH3 full integration: National Laws, Generals Lv.1-3, Province Assimilation, Building Slots, Ultimatum, EKO Overlay & Budget Persistence', () => {
  assert.equal(LAW_DEFS.length, 12);
  assert.equal(Object.keys(GENERAL_SPEC_DEFS).length, 4);
  assert.ok(getProvinceMaxSlots(0, 3) >= 2 && getProvinceMaxSlots(8, 5) === 6);
  assert.equal(getProvinceAssimilateCost(0, 4), 0);
  assert.ok(getProvinceAssimilateCost(40, 4) >= 4500);

  const memStore = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return memStore.size;
    },
    clear: () => memStore.clear(),
    getItem: (k: string) => memStore.get(k) ?? null,
    key: (i: number) => Array.from(memStore.keys())[i] ?? null,
    removeItem: (k: string) => {
      memStore.delete(k);
    },
    setItem: (k: string, v: string) => {
      memStore.set(k, v);
    },
  };

  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 4, mapSeed: 6633 };
  const engine = new FrontWarsEngine(cfg, 6633);
  engine.startNewGame(cfg, true, 6633);

  const player = engine.getPlayer()!;
  const target = engine.nations.find((n) => n.alive && !n.isPlayer)!;
  player.gold = 4_000_000;
  engine.simTime = 15; // past 10s free-reform window

  // 1. National Laws across 4 pillars boost economy/combat modifiers
  const lawModsBefore = computeLawModifiers(player.laws);
  assert.equal(lawModsBefore.economyMult, 1.0);
  assert.equal(engine.enactLaw(player.id, 'law_state_industry'), true);
  assert.equal(engine.enactLaw(player.id, 'law_professional_army'), true);
  assert.equal(engine.enactLaw(player.id, 'law_rapid_assimilation'), true);
  assert.equal(engine.enactLaw(player.id, 'law_open_universities'), true);
  const lawModsAfter = computeLawModifiers(player.laws);
  assert.ok(lawModsAfter.economyMult > 1.25 && lawModsAfter.researchMult > 1.25);

  // 2. Recruit & Promote Generals (max 3 active, Lv.1..3)
  assert.equal(engine.recruitGeneral(player.id, 'attack'), true);
  assert.equal(engine.recruitGeneral(player.id, 'defense'), true);
  assert.equal(engine.recruitGeneral(player.id, 'siege'), true);
  assert.equal(engine.recruitGeneral(player.id, 'logistics'), false, 'max 3 active generals');
  const gen1 = player.generals![0]!;
  assert.equal(gen1.level, 1);
  assert.equal(engine.promoteGeneral(player.id, gen1.id), true);
  assert.equal(engine.promoteGeneral(player.id, gen1.id), true);
  assert.equal(engine.promoteGeneral(player.id, gen1.id), false, 'general caps at Lv.3');
  assert.equal(player.generals![0]!.level, 3);

  // 3. Province Building Slots & 1-click buildInProvince
  const capProv = engine.getProvinceInfo(player.capitalX, player.capitalY)!;
  assert.ok(capProv.maxSlots >= 2);
  let builtCount = capProv.buildingsInProvince;
  while (builtCount < capProv.maxSlots) {
    const ok = engine.buildInProvince(player.id, builtCount % 2 === 0 ? 'farm' : 'barracks', capProv.id);
    if (!ok) break;
    builtCount++;
  }
  const fullProv = engine.getProvinceInfo(player.capitalX, player.capitalY)!;
  assert.equal(fullProv.buildingsInProvince, fullProv.maxSlots);
  assert.equal(
    engine.buildInProvince(player.id, 'bank', capProv.id),
    false,
    'buildInProvince enforces AoH3 slot limit'
  );

  // 4. Real combat conquest triggers unrest, assimilateProvince clears unrest back to 100% Core
  const targetCapX = target.capitalX;
  const targetCapY = target.capitalY;
  const adjX = Math.max(2, targetCapX - 2);
  engine.map.terrain[targetCapY * GRID_W + adjX] = TerrainType.Plains;
  engine.map.terrain[targetCapY * GRID_W + adjX + 1] = TerrainType.Plains;
  engine.assignTileOwner(adjX, targetCapY, player.id);
  engine.assignTileOwner(adjX + 1, targetCapY, target.id);
  player.troops = 120_000;
  player.attackRatio = 0.6;
  target.troops = 300;
  assert.equal(engine.launchGroundOrNavalAttack(player.id, targetCapX, targetCapY, 'combined'), true);
  for (let i = 0; i < 20; i++) engine.step(0.05);

  const conqueredProv = engine.getProvinceInfo(targetCapX, targetCapY)!;
  assert.ok(conqueredProv.unrestPct > 0 && conqueredProv.assimilatedPct < 100, 'conquest creates unrest');
  assert.equal(engine.assimilateProvince(player.id, targetCapX, targetCapY), true);
  const coredProv = engine.getProvinceInfo(targetCapX, targetCapY)!;
  assert.equal(coredProv.unrestPct, 0);
  assert.equal(coredProv.assimilatedPct, 100);

  // 5. Diplomatic Ultimatum forces weak nation into Vassal
  const weakBot = engine.nations.find((n) => n.alive && !n.isPlayer && n.id !== target.id)!;
  player.troops = 200_000;
  player.tilesCount = 400;
  weakBot.troops = 5_000;
  weakBot.tilesCount = 40;
  assert.equal(engine.sendUltimatum(player.id, weakBot.id), true);
  assert.equal(weakBot.vassalOf, player.id);

  // 6. Development overlay & Budget breakdown + Save/Load persistence
  engine.setMapOverlayMode('development');
  engine.step(0.15);
  const snap = engine.getSnapshot();
  assert.equal(snap.mapOverlayMode, 'development');
  assert.ok(snap.budget.grossGold > 0 && snap.budget.courtUpkeep > 0);
  assert.equal(snap.generals.length, 3);
  assert.equal(snap.laws.economy, 'law_state_industry');

  assert.equal(engine.saveToSlot(2), true);
  player.generals = [];
  assert.equal(engine.loadFromSlot(2), true);
  const loadedSnap = engine.getSnapshot();
  assert.equal(loadedSnap.generals.length, 3);
  assert.equal(loadedSnap.generals[0]!.level, 3);
  assert.equal(loadedSnap.laws.economy, 'law_state_industry');
});

test('Move Capital 6m cooldown, AoH2 Puppet Creator, Real Diplomacy, 8-bit 28 Buildings, 137+ Flags, Mode Manusia 300%, Seasons & Zombies', () => {
  // 1. 137+ flags & 250+ names & 28 8-bit sprites
  assert.ok(FLAG_DEFS.length >= 135, `expected >=135 flags, got ${FLAG_DEFS.length}`);
  assert.ok(PLAYER_RANDOM_NAMES.length + BOT_NATION_NAMES.length >= 250, 'rich pool of random nation names');
  assert.equal(Object.keys(BUILDING_DEFS).length, 28, 'all 28 AoH3 strategic buildings registered');
  assert.equal(Object.keys(BUILDING_PIXEL_SPRITES).length, 28, 'all 28 buildings have 8-bit 12x12 pixel sprites');

  // 2. Mode Manusia 300% & Seasons & World History
  assert.equal(getDifficultyMultiplier('human_mode', false), 3.0);
  assert.equal(CAPITAL_RELOCATE_COOLDOWN_SEC, 360);
  assert.equal(Object.keys(SEASON_DEFS).length, 4);
  assert.ok(WORLD_HISTORY_EVENTS.length >= 7);
  const winterTundra = getSeasonalBiomeModifier('winter', BiomeType.Tundra, 0, 0);
  const winterMitigated = getSeasonalBiomeModifier('winter', BiomeType.Tundra, 0, 2);
  assert.ok(winterTundra.isSlump && winterTundra.economyMult < 0.75);
  assert.ok(winterMitigated.economyMult > winterTundra.economyMult);

  const cfg: GameConfig = {
    ...DEFAULT_CFG,
    mapId: 'pangaea',
    difficulty: 'human_mode',
    crisisMode: 'historical_plus_zombie',
    botCount: 6,
    mapSeed: 9876,
  };
  const engine = new FrontWarsEngine(cfg, 9876);
  engine.startNewGame(cfg, true, 9876);

  const player = engine.getPlayer()!;
  const bots = engine.nations.filter((n) => n.alive && !n.isPlayer);
  const friendBot = bots[0]!;
  const foeBot = bots[1]!;
  player.gold = 6_000_000;
  player.troops = 180_000;

  // 3. Relocate Capital with 6-minute (360s) cooldown
  let moveX = -1;
  let moveY = -1;
  for (let dy = -6; dy <= 6 && moveX < 0; dy++) {
    for (let dx = -6; dx <= 6 && moveX < 0; dx++) {
      if (Math.hypot(dx, dy) < 3) continue;
      const gx = player.capitalX + dx;
      const gy = player.capitalY + dy;
      if (gx < 2 || gx >= GRID_W - 2 || gy < 2 || gy >= GRID_H - 2) continue;
      const idx = gy * GRID_W + gx;
      if (engine.map.terrain[idx] >= TerrainType.Plains) {
        engine.assignTileOwner(gx, gy, player.id);
        moveX = gx;
        moveY = gy;
      }
    }
  }
  assert.ok(moveX > 0);
  assert.equal(engine.relocateCapital(player.id, moveX, moveY), true);
  assert.equal(player.capitalX, moveX);
  assert.equal(player.capitalY, moveY);
  assert.equal(player.capitalRelocateCooldown, 360);
  assert.equal(engine.relocateCapital(player.id, moveX - 1, moveY), false, 'blocked during 6m cooldown');

  // 4. AoH2 Puppet Nation Creator from non-capital owned province
  const puppetProvX = Math.max(10, Math.floor(GRID_W * 0.2));
  const puppetProvY = Math.max(10, Math.floor(GRID_H * 0.25));
  let pickedProvId = 0;
  for (let y = 20; y < GRID_H - 20 && !pickedProvId; y += 4) {
    for (let x = 20; x < GRID_W - 20 && !pickedProvId; x += 4) {
      const idx = y * GRID_W + x;
      const pId = engine.provinceGrid[idx];
      if (pId > 0 && engine.map.terrain[idx] >= TerrainType.Plains) {
        const capProv = engine.provinceGrid[player.capitalY * GRID_W + player.capitalX];
        if (pId !== capProv && engine.map.provinceTileCount[pId] >= 8) {
          pickedProvId = pId;
        }
      }
    }
  }
  assert.ok(pickedProvId > 0, `found province id=${pickedProvId} near (${puppetProvX},${puppetProvY})`);
  for (let y = engine.map.provinceMinY[pickedProvId]; y <= engine.map.provinceMaxY[pickedProvId]; y++) {
    for (let x = engine.map.provinceMinX[pickedProvId]; x <= engine.map.provinceMaxX[pickedProvId]; x++) {
      if (engine.provinceGrid[y * GRID_W + x] === pickedProvId) {
        engine.assignTileOwner(x, y, player.id);
      }
    }
  }
  engine.step(0.05);
  const puppet = engine.createPuppetNation(player.id, [pickedProvId], 'Kadipaten Nusantara', 'majapahit', 4);
  assert.ok(puppet !== null && puppet.alive, 'puppet nation created cleanly');
  assert.equal(puppet!.vassalOf, player.id);
  assert.equal(engine.demandVassalTribute(player.id, puppet!.id), true);

  // 5. Real Diplomacy: Military Access, Guarantee, Embargo, Claim
  engine.setRelation(player.id, friendBot.id, 35);
  assert.equal(engine.toggleMilitaryAccess(player.id, friendBot.id), true);
  assert.equal(engine.hasMilitaryAccess(player.id, friendBot.id), true);
  assert.equal(engine.toggleGuarantee(player.id, friendBot.id), true);
  assert.equal(engine.isGuaranteedBy(friendBot.id, player.id), true);
  assert.equal(engine.toggleEmbargo(player.id, foeBot.id), true);
  assert.equal(engine.hasEmbargo(player.id, foeBot.id), true);
  assert.equal(engine.fabricateClaim(player.id, foeBot.id), true);
  assert.equal(engine.hasClaimOn(player.id, foeBot.id), true);

  // 6. 5 new buildings boost rates cleanly
  const buildSpots: Array<{ x: number; y: number }> = [];
  for (let dy = -9; dy <= 9; dy++) {
    for (let dx = -9; dx <= 9; dx++) {
      const gx = player.capitalX + dx;
      const gy = player.capitalY + dy;
      if (gx < 2 || gx >= GRID_W - 2 || gy < 2 || gy >= GRID_H - 2) continue;
      const idx = gy * GRID_W + gx;
      engine.map.terrain[idx] = TerrainType.Plains;
      engine.map.biome[idx] = BiomeType.Fertile;
      engine.assignTileOwner(gx, gy, player.id);
      if (buildSpots.every((p) => Math.hypot(p.x - gx, p.y - gy) >= 4)) {
        buildSpots.push({ x: gx, y: gy });
      }
    }
  }
  assert.ok(buildSpots.length >= 5);
  assert.equal(engine.placeBuilding(player.id, 'granary', buildSpots[0].x, buildSpots[0].y), true);
  assert.equal(engine.placeBuilding(player.id, 'court', buildSpots[1].x, buildSpots[1].y), true);
  assert.equal(engine.placeBuilding(player.id, 'market', buildSpots[2].x, buildSpots[2].y), true);
  assert.equal(engine.placeBuilding(player.id, 'monument', buildSpots[3].x, buildSpots[3].y), true);
  assert.equal(engine.placeBuilding(player.id, 'spy_hq', buildSpots[4].x, buildSpots[4].y), true);

  // 7. Zombie Horde & 'season' overlay & IQ/EQ intel metrics
  assert.equal(engine.spawnZombieOutbreak(), true);
  const zombie = engine.nations.find((n) => n.isZombie && n.alive)!;
  assert.ok(zombie, 'zombie horde spawned');
  assert.equal(engine.proposeAlliance(player.id, zombie.id), false, 'zombie rejects alliances');
  assert.equal(engine.negotiatePeace(player.id, zombie.id, { demandProvinces: 0, warReparations: false }), false, 'zombie rejects peace');

  engine.setMapOverlayMode('season');
  engine.step(0.2);
  const snap = engine.getSnapshot(true);
  assert.equal(snap.mapOverlayMode, 'season');
  assert.equal(snap.zombieWarningActive, true);
  assert.ok(snap.intel.iqScore >= 75 && snap.intel.eqScore >= 75);
  assert.equal(snap.buildingsCount.granary, 1);
  assert.equal(snap.buildingsCount.spy_hq, 1);

  const localMetrics = computeIntelMetrics({
    simTime: 120,
    tilesCount: 80,
    provincesCount: 12,
    buildingsTotal: 15,
    unlockedTechsCount: 4,
    stability: 85,
    aggressiveExpansion: 10,
    alliesCount: 2,
    vassalsCount: 1,
    netGoldPerSec: 12000,
    grossGoldPerSec: 20000,
    resourceSynergyPct: 45,
    zombieWarningActive: false,
    season: 'spring',
    isHumanMode: true,
  });
  assert.ok(localMetrics.iqScore > 90 && localMetrics.eqScore > 90);
});



test('AoH3 full integration: National Laws, Generals Lv.1-3, Province Assimilation, Building Slots, Ultimatum, EKO Overlay & Budget Persistence', () => {
  assert.equal(LAW_DEFS.length, 12);
  assert.equal(Object.keys(GENERAL_SPEC_DEFS).length, 4);
  assert.ok(getProvinceMaxSlots(0, 3) >= 2 && getProvinceMaxSlots(8, 5) === 6);
  assert.equal(getProvinceAssimilateCost(0, 4), 0);
  assert.ok(getProvinceAssimilateCost(40, 4) >= 4500);

  const memStore = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return memStore.size;
    },
    clear: () => memStore.clear(),
    getItem: (k: string) => memStore.get(k) ?? null,
    key: (i: number) => Array.from(memStore.keys())[i] ?? null,
    removeItem: (k: string) => {
      memStore.delete(k);
    },
    setItem: (k: string, v: string) => {
      memStore.set(k, v);
    },
  };

  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 4, mapSeed: 6633 };
  const engine = new FrontWarsEngine(cfg, 6633);
  engine.startNewGame(cfg, true, 6633);

  const player = engine.getPlayer()!;
  const target = engine.nations.find((n) => n.alive && !n.isPlayer)!;
  player.gold = 4_000_000;
  engine.simTime = 15; // past 10s free-reform window

  // 1. National Laws across 4 pillars boost economy/combat modifiers
  const lawModsBefore = computeLawModifiers(player.laws);
  assert.equal(lawModsBefore.economyMult, 1.0);
  assert.equal(engine.enactLaw(player.id, 'law_state_industry'), true);
  assert.equal(engine.enactLaw(player.id, 'law_professional_army'), true);
  assert.equal(engine.enactLaw(player.id, 'law_rapid_assimilation'), true);
  assert.equal(engine.enactLaw(player.id, 'law_open_universities'), true);
  const lawModsAfter = computeLawModifiers(player.laws);
  assert.ok(lawModsAfter.economyMult > 1.25 && lawModsAfter.researchMult > 1.25);

  // 2. Recruit & Promote Generals (max 3 active, Lv.1..3)
  assert.equal(engine.recruitGeneral(player.id, 'attack'), true);
  assert.equal(engine.recruitGeneral(player.id, 'defense'), true);
  assert.equal(engine.recruitGeneral(player.id, 'siege'), true);
  assert.equal(engine.recruitGeneral(player.id, 'logistics'), false, 'max 3 active generals');
  const gen1 = player.generals![0]!;
  assert.equal(gen1.level, 1);
  assert.equal(engine.promoteGeneral(player.id, gen1.id), true);
  assert.equal(engine.promoteGeneral(player.id, gen1.id), true);
  assert.equal(engine.promoteGeneral(player.id, gen1.id), false, 'general caps at Lv.3');
  assert.equal(player.generals![0]!.level, 3);

  // 3. Province Building Slots & 1-click buildInProvince
  const capProv = engine.getProvinceInfo(player.capitalX, player.capitalY)!;
  assert.ok(capProv.maxSlots >= 2);
  let builtCount = capProv.buildingsInProvince;
  while (builtCount < capProv.maxSlots) {
    const ok = engine.buildInProvince(player.id, builtCount % 2 === 0 ? 'farm' : 'barracks', capProv.id);
    if (!ok) break;
    builtCount++;
  }
  const fullProv = engine.getProvinceInfo(player.capitalX, player.capitalY)!;
  assert.equal(fullProv.buildingsInProvince, fullProv.maxSlots);
  assert.equal(
    engine.buildInProvince(player.id, 'bank', capProv.id),
    false,
    'buildInProvince enforces AoH3 slot limit'
  );

  // 4. Real combat conquest triggers unrest, assimilateProvince clears unrest back to 100% Core
  const targetCapX = target.capitalX;
  const targetCapY = target.capitalY;
  const adjX = Math.max(2, targetCapX - 2);
  engine.map.terrain[targetCapY * GRID_W + adjX] = TerrainType.Plains;
  engine.map.terrain[targetCapY * GRID_W + adjX + 1] = TerrainType.Plains;
  engine.assignTileOwner(adjX, targetCapY, player.id);
  engine.assignTileOwner(adjX + 1, targetCapY, target.id);
  player.troops = 120_000;
  player.attackRatio = 0.6;
  target.troops = 300;
  assert.equal(engine.launchGroundOrNavalAttack(player.id, targetCapX, targetCapY, 'combined'), true);
  for (let i = 0; i < 20; i++) engine.step(0.05);

  const conqueredProv = engine.getProvinceInfo(targetCapX, targetCapY)!;
  assert.ok(conqueredProv.unrestPct > 0 && conqueredProv.assimilatedPct < 100, 'conquest creates unrest');
  assert.equal(engine.assimilateProvince(player.id, targetCapX, targetCapY), true);
  const coredProv = engine.getProvinceInfo(targetCapX, targetCapY)!;
  assert.equal(coredProv.unrestPct, 0);
  assert.equal(coredProv.assimilatedPct, 100);

  // 5. Diplomatic Ultimatum forces weak nation into Vassal
  const weakBot = engine.nations.find((n) => n.alive && !n.isPlayer && n.id !== target.id)!;
  player.troops = 200_000;
  player.tilesCount = 400;
  weakBot.troops = 5_000;
  weakBot.tilesCount = 40;
  assert.equal(engine.sendUltimatum(player.id, weakBot.id), true);
  assert.equal(weakBot.vassalOf, player.id);

  // 6. Development overlay & Budget breakdown + Save/Load persistence
  engine.setMapOverlayMode('development');
  engine.step(0.15);
  const snap = engine.getSnapshot();
  assert.equal(snap.mapOverlayMode, 'development');
  assert.ok(snap.budget.grossGold > 0 && snap.budget.courtUpkeep > 0);
  assert.equal(snap.generals.length, 3);
  assert.equal(snap.laws.economy, 'law_state_industry');

  assert.equal(engine.saveToSlot(2), true);
  player.generals = [];
  assert.equal(engine.loadFromSlot(2), true);
  const loadedSnap = engine.getSnapshot();
  assert.equal(loadedSnap.generals.length, 3);
  assert.equal(loadedSnap.generals[0]!.level, 3);
  assert.equal(loadedSnap.laws.economy, 'law_state_industry');
});

test('Mabar applyNetworkAction handles every App.tsx multiplayer action cleanly', () => {
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 8, isOnlineRoom: true };
  const engine = new FrontWarsEngine(cfg, 7771);
  engine.startNewGame(cfg, true, 7771);

  const player = engine.getPlayer()!;
  const target = engine.nations.find((n) => n.alive && !n.isPlayer)!;
  player.gold = 5_000_000;
  player.researchPoints = 500;
  engine.simTime = 15;

  assert.equal(engine.applyNetworkAction(player.id, { type: 'set_troop_ratio', ratio: 0.62 }), true);
  assert.ok(Math.abs(player.troopRatio - 0.62) < 0.01);

  assert.equal(engine.applyNetworkAction(player.id, { type: 'set_attack_ratio', ratio: 0.44 }), true);
  assert.ok(Math.abs(player.attackRatio - 0.44) < 0.01);

  assert.equal(engine.applyNetworkAction(player.id, { type: 'set_doctrine', doctrine: 'blitzkrieg' }), true);
  assert.equal(player.doctrine, 'blitzkrieg');

  assert.equal(engine.applyNetworkAction(player.id, { type: 'set_tax_policy', policy: 'low' }), true);
  assert.equal(player.taxPolicy, 'low');

  assert.equal(engine.applyNetworkAction(player.id, { type: 'invest_economy' }), true);
  assert.equal(engine.applyNetworkAction(player.id, { type: 'unlock_tech', techId: 'agrarian_mech' }), true);
  assert.equal(engine.applyNetworkAction(player.id, { type: 'activate_decree', decreeId: 'mobilization' }), true);
  assert.equal(engine.applyNetworkAction(player.id, { type: 'set_government', government: 'empire' }), true);
  assert.equal(engine.applyNetworkAction(player.id, { type: 'hire_advisor', role: 'economic' }), true);
  assert.equal(engine.applyNetworkAction(player.id, { type: 'enact_law', lawId: 'law_state_industry' }), true);
  assert.equal(engine.applyNetworkAction(player.id, { type: 'unlock_legacy', legacyId: 'imperial_administration' }), true);
  assert.equal(engine.applyNetworkAction(player.id, { type: 'recruit_general', spec: 'attack' }), true);

  assert.equal(
    engine.applyNetworkAction(player.id, { type: 'invest_prov_eco', gx: player.capitalX, gy: player.capitalY }),
    true
  );
  assert.equal(
    engine.applyNetworkAction(player.id, { type: 'invest_prov_manpower', gx: player.capitalX, gy: player.capitalY }),
    true
  );
  assert.equal(
    engine.applyNetworkAction(player.id, { type: 'fortify_prov', gx: player.capitalX, gy: player.capitalY }),
    true
  );

  engine.setRelation(player.id, target.id, 30);
  assert.equal(engine.applyNetworkAction(player.id, { type: 'propose_nap', targetId: target.id }), true);
  assert.equal(engine.applyNetworkAction(player.id, { type: 'toggle_mil_access', targetId: target.id }), true);
  assert.equal(engine.applyNetworkAction(player.id, { type: 'toggle_guarantee', targetId: target.id }), true);
  assert.equal(engine.applyNetworkAction(player.id, { type: 'toggle_embargo', targetId: target.id }), true);
  assert.equal(engine.applyNetworkAction(player.id, { type: 'fabricate_claim', targetId: target.id }), true);
});

test('sustained 4M-px World simulation step stays fast without bounding-box frame spikes', () => {
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'world', botCount: 48 };
  const engine = new FrontWarsEngine(cfg, 8882);
  engine.startNewGame(cfg, true, 8882);

  // Warm up 5 ticks, then measure 150 ticks (>7.5s simulated time, crossing multiple 3.2s bbox cycles)
  for (let i = 0; i < 5; i++) engine.step(0.05);

  let maxStepMs = 0;
  let totalStepMs = 0;
  const steps = 150;
  for (let i = 0; i < steps; i++) {
    const t0 = performance.now();
    engine.step(0.05);
    const dtMs = performance.now() - t0;
    totalStepMs += dtMs;
    if (dtMs > maxStepMs) maxStepMs = dtMs;
  }
  const avgStepMs = totalStepMs / steps;
  assert.ok(avgStepMs < 10, `expected smooth avg step <10ms on 4M px World, got ${avgStepMs.toFixed(2)}ms`);
  assert.ok(maxStepMs < 35, `expected no single-frame spike >=35ms, got ${maxStepMs.toFixed(2)}ms`);
});

test('geopolitics covert ops, scorched earth, coalition, counter-intel, mission claims, and network parity work', () => {
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'pangaea', botCount: 10, isOnlineRoom: true };
  const engine = new FrontWarsEngine(cfg, 9103);
  engine.startNewGame(cfg, true, 9103);

  const player = engine.getPlayer()!;
  const target = engine.nations.find((n) => n.alive && !n.isPlayer)!;
  player.gold = 2_000_000;
  player.researchPoints = 20;
  player.stability = 60;
  player.warExhaustion = 40;
  target.gold = 300_000;
  target.stability = 80;
  target.researchPoints = 180;
  target.aggressiveExpansion = 70;
  engine.simTime = 12;

  // 1. Sabotage Economy drains target gold & stability
  const tGoldBefore = target.gold;
  const tStabBefore = target.stability;
  assert.equal(engine.sabotageEconomy(player.id, target.id), true);
  assert.ok(target.gold < tGoldBefore, 'sabotage drains target treasury');
  assert.ok(target.stability < tStabBefore, 'sabotage drops target stability');

  // 2. Steal Research transfers RP from target to sponsor
  const pRpBefore = player.researchPoints;
  assert.equal(engine.stealResearch(player.id, target.id), true);
  assert.ok(player.researchPoints > pRpBefore, 'steal research grants RP');

  // 3. Counter-Intel Sweep boosts stability and cuts war exhaustion
  const stabBefore = player.stability;
  const weBefore = player.warExhaustion ?? 0;
  assert.equal(engine.counterIntelSweep(player.id), true);
  assert.ok(player.stability > stabBefore, 'counter-intel restores stability');
  assert.ok((player.warExhaustion ?? 0) < weBefore, 'counter-intel reduces war exhaustion');

  // 4. Scorch Earth only on non-capital own province
  const capProv = engine.getProvinceInfo(player.capitalX, player.capitalY)!;
  assert.equal(engine.scorchProvince(player.id, capProv.id), false, 'cannot scorch capital province');

  const nonCapTileX = Math.max(2, player.capitalX - 1);
  const nonCapTileY = player.capitalY;
  // Find or assign a distinct non-capital province owned by player
  let nonCapProvId = 0;
  for (let i = 0; i < engine.ownerGrid.length; i++) {
    if (engine.ownerGrid[i] === player.id) {
      const pid = engine.provinceGrid[i];
      if (pid > 0 && pid !== capProv.id) {
        nonCapProvId = pid;
        break;
      }
    }
  }
  if (nonCapProvId === 0) {
    // Force one neighboring tile into another province id if tiny spawn
    const idx = nonCapTileY * engine.gridW + nonCapTileX;
    engine.ownerGrid[idx] = player.id;
    nonCapProvId = engine.provinceGrid[idx] === capProv.id ? capProv.id + 1 : engine.provinceGrid[idx];
    if (nonCapProvId === 0) nonCapProvId = capProv.id + 1;
    engine.provinceGrid[idx] = nonCapProvId;
    (engine as unknown as { provinceController: Uint16Array }).provinceController[nonCapProvId] = player.id;
  }
  const weBeforeScorch = player.warExhaustion ?? 0;
  assert.equal(engine.scorchProvince(player.id, nonCapProvId), true);
  assert.ok((player.warExhaustion ?? 0) >= weBeforeScorch, 'scorching raises war exhaustion');

  // 5. Form Coalition against rival/high-AE nation
  assert.equal(engine.formCoalitionAgainst(player.id, target.id), true);
  const snapAfterCoalition = engine.getSnapshot();
  assert.equal(snapAfterCoalition.coalitionActive, true);
  assert.equal(snapAfterCoalition.coalitionTargetId, target.id);
  assert.ok(snapAfterCoalition.globalTension >= 0);

  // 6. Claim completed Strategic Mission reward exactly once
  const goldBeforeClaim = player.gold;
  const missions = engine.getSnapshot().missions;
  const readyMission = missions.find((m) => m.completed && !m.claimed);
  if (readyMission) {
    assert.equal(engine.claimMissionReward(player.id, readyMission.id), true);
    assert.ok(player.gold > goldBeforeClaim, 'mission claim grants gold reward');
    assert.equal(engine.claimMissionReward(player.id, readyMission.id), false, 'cannot double-claim mission');
  }

  // 7. applyNetworkAction parity for new actions
  engine.simTime = 180; // advance past cooldowns
  player.gold = 2_000_000;
  assert.equal(engine.applyNetworkAction(player.id, { type: 'sabotage_economy', targetId: target.id }), true);
  assert.equal(engine.applyNetworkAction(player.id, { type: 'steal_research', targetId: target.id }), true);
  assert.equal(engine.applyNetworkAction(player.id, { type: 'counter_intel' }), true);
  assert.equal(engine.applyNetworkAction(player.id, { type: 'form_coalition', targetId: target.id }), true);
  assert.equal(engine.applyNetworkAction(player.id, { type: 'scorch_province', provinceId: nonCapProvId }), true);
});

test('ships never get stuck oscillating on coasts and safely land or refund troops/gold when blocked', () => {
  const cfg: GameConfig = { ...DEFAULT_CFG, mapId: 'nusantara', botCount: 6 };
  const engine = new FrontWarsEngine(cfg, 809);
  engine.startNewGame(cfg, false, 809);

  // Pick a coastal spawn
  let sx = -1;
  let sy = -1;
  for (let y = 40; y < GRID_H - 40 && sx < 0; y += 3) {
    for (let x = 40; x < GRID_W - 40 && sx < 0; x += 3) {
      const idx = y * GRID_W + x;
      if (
        engine.map.isCoast[idx] === 1 &&
        engine.map.terrain[idx] === TerrainType.Plains &&
        engine.ownerGrid[idx] === 0
      ) {
        sx = x;
        sy = y;
      }
    }
  }
  assert.ok(sx > 0 && engine.spawnPlayerAt(sx, sy));
  const player = engine.getPlayer()!;
  player.troops = 50_000;
  player.gold = 500_000;

  // Locate an open water tile for synthetic stuck/oscillation scenarios
  let wx = -1;
  let wy = -1;
  for (let y = 30; y < GRID_H - 30 && wx < 0; y += 4) {
    for (let x = 30; x < GRID_W - 30 && wx < 0; x += 4) {
      if (engine.map.terrain[y * GRID_W + x] <= TerrainType.CoastalWater) {
        wx = x;
        wy = y;
      }
    }
  }
  assert.ok(wx > 0);

  // 1. Transport boxed onto its own land target (simulating target captured/truced mid-voyage) must refund troops & clear ship
  const troopsBefore = player.troops;
  engine.navalUnits.push({
    id: 990_001,
    kind: 'transport',
    ownerId: player.id,
    x: wx,
    y: wy,
    vx: 15,
    vy: 0,
    targetX: player.capitalX,
    targetY: player.capitalY,
    troops: 4_500,
    hp: 100,
    maxHp: 100,
    goldPayload: 0,
    cooldown: 0,
    stuckTime: 0,
    lastProgressX: wx,
    lastProgressY: wy,
    waypoints: [{ x: player.capitalX, y: player.capitalY }],
    waypointIndex: 0,
  });

  // 2. Trade ship oscillating in place with no progress must refund partial gold instead of sticking or vanishing silently
  const goldBefore = player.gold;
  engine.navalUnits.push({
    id: 990_002,
    kind: 'trade',
    ownerId: player.id,
    x: wx,
    y: wy,
    vx: 0,
    vy: 0,
    targetX: wx,
    targetY: wy,
    troops: 0,
    hp: 80,
    maxHp: 80,
    goldPayload: 10_000,
    cooldown: 0,
    stuckTime: 1.5,
    stuckRetries: 2,
    lastProgressX: wx,
    lastProgressY: wy,
    waypoints: [{ x: wx + 1, y: wy }],
    waypointIndex: 0,
  });

  // Step simulation ~6 seconds to let anti-stuck & landing resolution finish
  const start9901X = wx;
  const start9901Y = wy;
  for (let i = 0; i < 120; i++) {
    engine.step(0.05);
  }

  const ship1 = engine.navalUnits.find((u) => u.id === 990_001);
  if (ship1) {
    // If redirected to a nearby valid hostile/neutral coast within 10 tiles, verify it is genuinely sailing and NOT stuck
    const movedDist = Math.hypot(ship1.x - start9901X, ship1.y - start9901Y);
    assert.ok(movedDist > 20, `redirected transport must keep sailing smoothly, moved=${movedDist}`);
    assert.ok(
      Math.hypot(ship1.targetX - player.capitalX, ship1.targetY - player.capitalY) <= 12,
      'redirected target must stay close to original beach'
    );
  } else {
    assert.ok(
      player.troops >= troopsBefore + 4_000 || player.tilesCount > 25,
      'transport must either refund troops or establish a valid nearby beachhead'
    );
  }
  assert.equal(
    engine.navalUnits.some((u) => u.id === 990_002),
    false,
    'stalled trade ship must cleanly terminate and refund gold'
  );
  assert.ok(player.gold > goldBefore, 'trade ship delivers or refunds gold instead of vanishing');

  // 3. Synthetic oscillating transport in transit must trigger reroute/refund even when steering returns true
  let txLand = -1;
  let tyLand = -1;
  for (let y = 30; y < GRID_H - 30 && txLand < 0; y += 5) {
    for (let x = 30; x < GRID_W - 30 && txLand < 0; x += 5) {
      const idx = y * GRID_W + x;
      if (
        engine.map.isCoast[idx] === 1 &&
        engine.map.terrain[idx] >= TerrainType.Plains &&
        engine.ownerGrid[idx] === 0 &&
        Math.hypot(x - wx, y - wy) > 50
      ) {
        txLand = x;
        tyLand = y;
      }
    }
  }
  assert.ok(txLand > 0);
  engine.navalUnits.push({
    id: 990_003,
    kind: 'transport',
    ownerId: player.id,
    x: wx,
    y: wy,
    vx: 15,
    vy: 0,
    targetX: txLand,
    targetY: tyLand,
    troops: 3_000,
    hp: 100,
    maxHp: 100,
    goldPayload: 0,
    cooldown: 0,
    stuckTime: 1.2,
    stuckRetries: 4,
    lastProgressX: wx,
    lastProgressY: wy,
    waypoints: [
      { x: wx + 1, y: wy },
      { x: txLand, y: tyLand },
    ],
    waypointIndex: 0,
  });

  const troopsBefore3 = player.troops;
  engine.step(0.05);
  assert.equal(
    engine.navalUnits.some((u) => u.id === 990_003),
    false,
    'oscillating transit transport exceeding retry cap must land nearby or return troops'
  );
  assert.ok(
    player.troops >= troopsBefore3 + 2_500 || engine.attacks.length > 0 || player.tilesCount > 30,
    'unresolvable oscillating transport must refund troops or establish beachhead'
  );
});

