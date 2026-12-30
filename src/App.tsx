import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from './audio/sfx';
import { GameHUD } from './components/GameHUD';
import { ActiveTool, CameraState, MapCanvas } from './components/MapCanvas';
import { RadialMenu, RadialMenuState } from './components/RadialMenu';
import { StatusModals } from './components/StatusModals';
import { TitleScreen } from './components/TitleScreen';
import { FrontWarsEngine } from './game/engine';
import { FlagId } from './game/flags';
import {
  CorpsDivision,
  HistoricalGovId,
  StrategistId,
  UnitComposition,
} from './game/grandStrategy';
import { BUILDING_DEFS, NUKE_DEFS, pickRandomPlayerIdentity } from './game/rules';
import {
  AdvisorRole,
  AttackUnitMode,
  BattleOddsPreview,
  BiomeType,
  BuildingType,
  BuildingViewMode,
  DecreeId,
  Difficulty,
  GameConfig,
  GameSnapshot,
  GeneralSpec,
  GovernmentType,
  LegacyId,
  MapOverlayMode,
  MilitaryDoctrine,
  NationalLawId,
  NationTrait,
  NukeType,
  PeaceTerms,
  ProvinceInfo,
  PuppetMandate,
  PuppetSubsidyMode,
  SpeedMultiplier,
  TaxPolicy,
  TechId,
  TerrainType,
  VictoryMode,
  WORLD_GRID_H,
  WORLD_GRID_W,
  WorldCrisisMode,
} from './game/types';
import { usePWAInstall } from './hooks/usePWAInstall';

function createInitialConfig(): GameConfig {
  const identity = pickRandomPlayerIdentity();
  return {
    mapId: 'world',
    difficulty: 'standard',
    botCount: 48,
    playerName: identity.playerName,
    playerCapitalName: identity.playerCapitalName,
    playerColorIndex: identity.playerColorIndex,
    playerFlagId: identity.playerFlagId,
    playerTrait: 'balanced',
    victoryMode: 'classic',
    crisisMode: 'historical_plus_zombie',
    mapSeed: 0,
    speedMultiplier: 1,
  };
}

const CLOSED_RADIAL: RadialMenuState = {
  open: false,
  clientX: 0,
  clientY: 0,
  gx: 0,
  gy: 0,
  tileOwnerId: 0,
  tileOwnerName: '',
  biome: BiomeType.Ocean,
  isWater: false,
  isOwnLand: false,
  isAlly: false,
  isMyVassal: false,
  isZombie: false,
  hasTruce: false,
  hasTradePact: false,
  hasMilitaryAccess: false,
  isGuaranteed: false,
  hasEmbargo: false,
  hasClaim: false,
  isCoast: false,
  hasSilo: false,
};

export default function App() {
  const [config, setConfig] = useState<GameConfig>(() => createInitialConfig());
  const [initialEngine] = useState<FrontWarsEngine>(() => new FrontWarsEngine(config, 4201));
  const engineRef = useRef<FrontWarsEngine>(initialEngine);
  const activeToolRef = useRef<ActiveTool>({ kind: 'none' });
  const buildingViewModeRef = useRef<BuildingViewMode>('compact');
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraRef = useRef<CameraState>({
    x: WORLD_GRID_W / 2,
    y: WORLD_GRID_H / 2,
    zoom: 0,
  });
  const lastProvinceTileRef = useRef<{ provinceId: number; gx: number; gy: number } | null>(null);
  const pinnedProvinceIdRef = useRef<number>(0);
  const puppetSelectedIdsRef = useRef<Set<number>>(new Set());

  const [activeTool, setActiveToolState] = useState<ActiveTool>({ kind: 'none' });
  const [buildingViewMode, setBuildingViewModeState] = useState<BuildingViewMode>('compact');
  const [snapshot, setSnapshot] = useState<GameSnapshot>(() => engineRef.current.getSnapshot());
  const [hoveredProvince, setHoveredProvince] = useState<ProvinceInfo | null>(null);
  const [pinnedProvince, setPinnedProvinceState] = useState<ProvinceInfo | null>(null);
  const [battleOdds, setBattleOdds] = useState<BattleOddsPreview | null>(null);
  const [radialMenu, setRadialMenu] = useState<RadialMenuState>(CLOSED_RADIAL);
  const [hideBorders, setHideBorders] = useState(false);
  const [muted, setMuted] = useState(false);

  const [puppetModalOpen, setPuppetModalOpen] = useState(false);
  const [puppetSelectedIds, setPuppetSelectedIdsState] = useState<number[]>([]);

  const setPuppetSelectedIds = useCallback((ids: number[]) => {
    puppetSelectedIdsRef.current = new Set(ids);
    setPuppetSelectedIdsState(ids);
  }, []);

  const setPinnedProvince = useCallback((info: ProvinceInfo | null) => {
    pinnedProvinceIdRef.current = info?.id ?? 0;
    setPinnedProvinceState(info);
  }, []);

  const { isInstallable, install } = usePWAInstall();

  const setActiveTool = useCallback((tool: ActiveTool) => {
    activeToolRef.current = tool;
    setActiveToolState(tool);
  }, []);

  const syncSnapshotAndBodyState = useCallback(() => {
    const eng = engineRef.current;
    const snap = eng.getSnapshot();
    setSnapshot(snap);
    const bodyState =
      snap.phase === 'title'
        ? 'title'
        : snap.phase === 'paused'
          ? 'paused'
          : snap.phase === 'victory' || snap.phase === 'defeat'
            ? 'gameover'
            : 'playing';
    if (document.body.dataset.state !== bodyState) {
      document.body.dataset.state = bodyState;
    }
  }, []);

  const emitOnlineAction = useCallback((_action: { type: string; [k: string]: unknown }) => {
    // Offline-only mode: zero WebSocket traffic
  }, []);

  const startGame = useCallback(
    (customConfig?: GameConfig, autoSpawn = false) => {
      const cfg: GameConfig = { ...(customConfig ?? config), isOnlineRoom: false, roomCode: '' };
      setActiveTool({ kind: 'none' });
      setRadialMenu(CLOSED_RADIAL);
      setHoveredProvince(null);
      setPinnedProvince(null);
      setBattleOdds(null);
      lastProvinceTileRef.current = null;
      cameraRef.current.zoom = 0; // trigger auto-fit
      engineRef.current.startNewGame(cfg, autoSpawn);
      syncSnapshotAndBodyState();
    },
    [config, setActiveTool, setPinnedProvince, syncSnapshotAndBodyState]
  );

  // Support ?autostart=1 for instant play / verification
  const autostartCheckedRef = useRef(false);
  useEffect(() => {
    if (autostartCheckedRef.current) return;
    autostartCheckedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const botParam = Number(params.get('botCount'));
      const mapParam = params.get('map');
      const traitParam = params.get('trait') as NationTrait | null;
      const victoryParam = params.get('victoryMode') as VictoryMode | null;
      const diffParam = params.get('difficulty') as Difficulty | null;
      const crisisParam = params.get('crisisMode') as WorldCrisisMode | null;
      const seedParam = Number(params.get('seed'));
      const bootCfg: GameConfig = {
        ...config,
        botCount: Number.isFinite(botParam) && botParam > 0 ? Math.min(700, Math.max(1, botParam)) : config.botCount,
        mapId: mapParam ? (mapParam as GameConfig['mapId']) : config.mapId,
        difficulty: diffParam || config.difficulty,
        crisisMode: crisisParam || config.crisisMode,
        playerTrait: traitParam || config.playerTrait,
        victoryMode: victoryParam || config.victoryMode,
        mapSeed: Number.isFinite(seedParam) && seedParam > 0 ? seedParam : config.mapSeed,
      };
      setConfig(bootCfg);
      startGame(bootCfg, true);
    } else {
      document.body.dataset.state = 'title';
    }
  }, [config, startGame]);

  // Regenerate title backdrop preview map when mapId or mapSeed changes in lobby
  const handleConfigChange = useCallback((next: GameConfig) => {
    setConfig(next);
    const mapChanged = next.mapId !== engineRef.current.config.mapId;
    const seedChanged = (next.mapSeed ?? 0) !== (engineRef.current.config.mapSeed ?? 0);
    if (engineRef.current.phase === 'title' && (mapChanged || seedChanged)) {
      engineRef.current.previewMap(next);
      if (mapChanged) {
        cameraRef.current.zoom = 0;
      }
      setSnapshot(engineRef.current.getSnapshot());
    }
  }, []);

  const handleTogglePause = useCallback(() => {
    const eng = engineRef.current;
    if (eng.phase === 'playing' || eng.phase === 'spawning') {
      eng.phase = 'paused';
      syncSnapshotAndBodyState();
    } else if (eng.phase === 'paused') {
      const player = eng.getPlayer();
      eng.phase = player && player.alive ? 'playing' : 'spawning';
      syncSnapshotAndBodyState();
    }
  }, [syncSnapshotAndBodyState]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      sfx.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleBorders = useCallback(() => {
    engineRef.current.toggleBorders();
    setHideBorders(engineRef.current.hideBorders);
  }, []);

  const handleToggleBuildingView = useCallback(() => {
    setBuildingViewModeState((prev) => {
      const next: BuildingViewMode =
        prev === 'compact' ? 'detailed' : prev === 'detailed' ? 'hidden' : 'compact';
      buildingViewModeRef.current = next;
      return next;
    });
  }, []);

  const handleToggleSpeed = useCallback(() => {
    const order: SpeedMultiplier[] = [1, 0.5, 0.25, 2];
    const idx = order.indexOf(config.speedMultiplier);
    const next: SpeedMultiplier = order[(idx + 1) % order.length];
    setConfig((prev) => ({ ...prev, speedMultiplier: next }));
    engineRef.current.setSpeedMultiplier(next);
    syncSnapshotAndBodyState();
  }, [config.speedMultiplier, syncSnapshotAndBodyState]);

  const handleSelectUnitMode = useCallback(
    (mode: AttackUnitMode) => {
      engineRef.current.setUnitMode(mode);
      syncSnapshotAndBodyState();
    },
    [syncSnapshotAndBodyState]
  );

  const handleSelectDoctrine = useCallback(
    (doctrine: MilitaryDoctrine) => {
      engineRef.current.setPlayerDoctrine(doctrine);
      emitOnlineAction({ type: 'set_doctrine', doctrine });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleSelectTaxPolicy = useCallback(
    (policy: TaxPolicy) => {
      engineRef.current.setPlayerTaxPolicy(policy);
      emitOnlineAction({ type: 'set_tax_policy', policy });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleInvestEconomy = useCallback(() => {
    const pid = engineRef.current.localPlayerId;
    if (engineRef.current.investEconomy(pid)) {
      emitOnlineAction({ type: 'invest_economy' });
    }
    syncSnapshotAndBodyState();
  }, [emitOnlineAction, syncSnapshotAndBodyState]);

  const handleRefreshLedger = useCallback(() => {
    setSnapshot(engineRef.current.getSnapshot(true));
  }, []);

  const handleSetMapOverlay = useCallback(
    (mode: MapOverlayMode) => {
      engineRef.current.setMapOverlayMode(mode);
      syncSnapshotAndBodyState();
    },
    [syncSnapshotAndBodyState]
  );

  const handleToggleAutoCommand = useCallback(() => {
    engineRef.current.setAutoCommand(!engineRef.current.autoCommand);
    syncSnapshotAndBodyState();
  }, [syncSnapshotAndBodyState]);

  const handleUnlockTech = useCallback(
    (techId: TechId) => {
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.unlockTech(pid, techId)) {
        emitOnlineAction({ type: 'unlock_tech', techId });
      }
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleActivateDecree = useCallback(
    (decreeId: DecreeId) => {
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.activateDecree(pid, decreeId)) {
        emitOnlineAction({ type: 'activate_decree', decreeId });
      }
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleSetGovernment = useCallback(
    (gov: GovernmentType) => {
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.setGovernment(pid, gov)) {
        emitOnlineAction({ type: 'set_government', government: gov });
      }
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleHireAdvisor = useCallback(
    (role: AdvisorRole) => {
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.hireAdvisor(pid, role)) {
        emitOnlineAction({ type: 'hire_advisor', role });
      }
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleUnlockLegacy = useCallback(
    (legacyId: LegacyId) => {
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.unlockLegacy(pid, legacyId)) {
        emitOnlineAction({ type: 'unlock_legacy', legacyId });
      }
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleEnactLaw = useCallback(
    (lawId: NationalLawId) => {
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.enactLaw(pid, lawId)) {
        emitOnlineAction({ type: 'enact_law', lawId });
      }
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleRecruitGeneral = useCallback(
    (spec: GeneralSpec) => {
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.recruitGeneral(pid, spec)) {
        emitOnlineAction({ type: 'recruit_general', spec });
      }
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handlePromoteGeneral = useCallback(
    (generalId: number) => {
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.promoteGeneral(pid, generalId)) {
        emitOnlineAction({ type: 'promote_general', generalId });
      }
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const resolveProvinceCoords = useCallback((provinceId: number): { gx: number; gy: number } | null => {
    const eng = engineRef.current;
    const cached = lastProvinceTileRef.current;
    if (
      cached &&
      cached.provinceId === provinceId &&
      eng.provinceGrid[cached.gy * eng.gridW + cached.gx] === provinceId
    ) {
      return { gx: cached.gx, gy: cached.gy };
    }
    const cx = Math.max(0, Math.min(eng.gridW - 1, Math.round(eng.map.provinceCenterX[provinceId] ?? 0)));
    const cy = Math.max(0, Math.min(eng.gridH - 1, Math.round(eng.map.provinceCenterY[provinceId] ?? 0)));
    if (eng.provinceGrid[cy * eng.gridW + cx] === provinceId) {
      return { gx: cx, gy: cy };
    }
    const x0 = eng.map.provinceMinX[provinceId] ?? 0;
    const x1 = eng.map.provinceMaxX[provinceId] ?? eng.gridW - 1;
    const y0 = eng.map.provinceMinY[provinceId] ?? 0;
    const y1 = eng.map.provinceMaxY[provinceId] ?? eng.gridH - 1;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (eng.provinceGrid[y * eng.gridW + x] === provinceId) {
          return { gx: x, gy: y };
        }
      }
    }
    return null;
  }, []);

  const refreshProvinceViews = useCallback(
    (provinceId: number, gx: number, gy: number) => {
      const updated = engineRef.current.getProvinceInfo(gx, gy);
      setHoveredProvince((prev) => (prev && prev.id === provinceId ? updated : prev));
      setPinnedProvinceState((prev) => (prev && prev.id === provinceId ? updated : prev));
      syncSnapshotAndBodyState();
    },
    [syncSnapshotAndBodyState]
  );

  const handleInvestProvinceEconomy = useCallback(
    (provinceId: number) => {
      const coords = resolveProvinceCoords(provinceId);
      if (!coords) return;
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.investProvinceEconomy(pid, coords.gx, coords.gy)) {
        emitOnlineAction({ type: 'invest_prov_eco', gx: coords.gx, gy: coords.gy });
        refreshProvinceViews(provinceId, coords.gx, coords.gy);
      }
    },
    [emitOnlineAction, refreshProvinceViews, resolveProvinceCoords]
  );

  const handleInvestProvinceManpower = useCallback(
    (provinceId: number) => {
      const coords = resolveProvinceCoords(provinceId);
      if (!coords) return;
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.investProvinceManpower(pid, coords.gx, coords.gy)) {
        emitOnlineAction({ type: 'invest_prov_manpower', gx: coords.gx, gy: coords.gy });
        refreshProvinceViews(provinceId, coords.gx, coords.gy);
      }
    },
    [emitOnlineAction, refreshProvinceViews, resolveProvinceCoords]
  );

  const handleFortifyProvince = useCallback(
    (provinceId: number) => {
      const coords = resolveProvinceCoords(provinceId);
      if (!coords) return;
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.fortifyProvince(pid, coords.gx, coords.gy)) {
        emitOnlineAction({ type: 'fortify_prov', gx: coords.gx, gy: coords.gy });
        refreshProvinceViews(provinceId, coords.gx, coords.gy);
      }
    },
    [emitOnlineAction, refreshProvinceViews, resolveProvinceCoords]
  );

  const handleAssimilateProvince = useCallback(
    (provinceId: number) => {
      const coords = resolveProvinceCoords(provinceId);
      if (!coords) return;
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.assimilateProvince(pid, coords.gx, coords.gy)) {
        emitOnlineAction({ type: 'assimilate_prov', gx: coords.gx, gy: coords.gy });
        refreshProvinceViews(provinceId, coords.gx, coords.gy);
      }
    },
    [emitOnlineAction, refreshProvinceViews, resolveProvinceCoords]
  );

  const handleBuildInProvince = useCallback(
    (type: BuildingType, provinceId: number) => {
      const coords = resolveProvinceCoords(provinceId);
      if (!coords) return;
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.buildInProvince(pid, type, provinceId)) {
        emitOnlineAction({ type: 'build_province', building: type, provinceId });
        refreshProvinceViews(provinceId, coords.gx, coords.gy);
      }
    },
    [emitOnlineAction, refreshProvinceViews, resolveProvinceCoords]
  );

  const handleRelocateCapitalProvince = useCallback(
    (provinceId: number) => {
      const coords = resolveProvinceCoords(provinceId);
      if (!coords) return;
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.relocateCapital(pid, coords.gx, coords.gy)) {
        emitOnlineAction({ type: 'relocate_capital', gx: coords.gx, gy: coords.gy });
        refreshProvinceViews(provinceId, coords.gx, coords.gy);
      } else {
        syncSnapshotAndBodyState();
      }
    },
    [emitOnlineAction, refreshProvinceViews, resolveProvinceCoords, syncSnapshotAndBodyState]
  );

  const handleCreatePuppet = useCallback(
    (provinceIds: number[], puppetName: string, flagId: FlagId, colorIndex: number) => {
      const pid = engineRef.current.localPlayerId;
      const puppet = engineRef.current.createPuppetNation(pid, provinceIds, puppetName, flagId, colorIndex);
      if (puppet) {
        emitOnlineAction({
          type: 'create_puppet',
          provinceIds,
          puppetName,
          flagId,
          colorIndex,
        });
      }
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleProposeNap = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.proposeNonAggression(pid, targetId)) {
        emitOnlineAction({ type: 'propose_nap', targetId });
      }
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleDiplomaticAction = useCallback(
    (targetId: number, action: 'improve' | 'insult') => {
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.sendDiplomaticAction(pid, targetId, action)) {
        emitOnlineAction({ type: 'diplomatic_action', targetId, action });
      }
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleNegotiatePeace = useCallback(
    (targetId: number, terms: PeaceTerms) => {
      const pid = engineRef.current.localPlayerId;
      if (engineRef.current.negotiatePeace(pid, targetId, terms)) {
        emitOnlineAction({ type: 'negotiate_peace', targetId, terms });
      }
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleResetCamera = useCallback(() => {
    const cam = cameraRef.current;
    const player = engineRef.current.getPlayer();
    if (player && player.alive) {
      cam.x = player.centroidX;
      cam.y = player.centroidY;
      cam.zoom = Math.max(cam.zoom, 3.6);
    } else {
      cam.zoom = 0;
    }
  }, []);

  const handleHoverProvinceChange = useCallback((info: ProvinceInfo | null, gx?: number, gy?: number) => {
    setHoveredProvince(info);
    const pid = engineRef.current.localPlayerId;
    if (info && gx !== undefined && gy !== undefined) {
      lastProvinceTileRef.current = { provinceId: info.id, gx, gy };
      if (info.ownerId !== pid && engineRef.current.phase === 'playing') {
        setBattleOdds(engineRef.current.evaluateBattleOdds(pid, gx, gy));
      } else {
        setBattleOdds((prev) => (prev === null ? prev : null));
      }
    } else {
      setBattleOdds((prev) => (prev === null ? prev : null));
    }
  }, []);

  const handleSaveSlot = useCallback(
    (slot: number) => {
      const s = Math.max(1, Math.min(3, Math.round(slot))) as 1 | 2 | 3;
      engineRef.current.saveToSlot(s);
      syncSnapshotAndBodyState();
    },
    [syncSnapshotAndBodyState]
  );

  const handleLoadSlot = useCallback(
    (slot: number) => {
      const s = Math.max(1, Math.min(3, Math.round(slot))) as 1 | 2 | 3;
      if (engineRef.current.loadFromSlot(s)) {
        setActiveTool({ kind: 'none' });
        setRadialMenu(CLOSED_RADIAL);
        setHoveredProvince(null);
        setPinnedProvince(null);
        cameraRef.current.zoom = 0;
        syncSnapshotAndBodyState();
      }
    },
    [setActiveTool, setPinnedProvince, syncSnapshotAndBodyState]
  );

  const handleExportJson = useCallback(() => engineRef.current.exportSaveJson(), []);

  const handleImportJson = useCallback(
    (raw: string) => {
      if (engineRef.current.importSaveJson(raw)) {
        setActiveTool({ kind: 'none' });
        setRadialMenu(CLOSED_RADIAL);
        setHoveredProvince(null);
        setPinnedProvince(null);
        cameraRef.current.zoom = 0;
        syncSnapshotAndBodyState();
        return true;
      }
      return false;
    },
    [setActiveTool, setPinnedProvince, syncSnapshotAndBodyState]
  );

  // Global keyboard shortcuts (hotkeys, Space, V, P, Esc, M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      const eng = engineRef.current;
      const pid = eng.localPlayerId;

      if (e.key === 'Escape') {
        if (radialMenu.open) {
          setRadialMenu(CLOSED_RADIAL);
        } else if (activeToolRef.current.kind !== 'none') {
          setActiveTool({ kind: 'none' });
        } else if (pinnedProvinceIdRef.current > 0) {
          setPinnedProvince(null);
        } else if (eng.phase === 'playing' || eng.phase === 'paused') {
          handleTogglePause();
        }
        return;
      }

      if (eng.phase !== 'playing' && eng.phase !== 'spawning' && eng.phase !== 'paused') return;

      if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        handleTogglePause();
      } else if (e.key.toLowerCase() === 'm') {
        handleToggleMute();
      } else if (e.key.toLowerCase() === 'v') {
        e.preventDefault();
        handleToggleBuildingView();
      } else if (e.code === 'Space' && eng.phase === 'playing') {
        e.preventDefault();
        handleToggleBorders();
      } else if (eng.phase === 'playing') {
        const keyUpper = e.key.toUpperCase();
        const buildingEntry = (Object.keys(BUILDING_DEFS) as BuildingType[]).find(
          (k) => BUILDING_DEFS[k].hotkey === keyUpper
        );
        if (buildingEntry) {
          setActiveTool(
            activeToolRef.current.kind === 'build' && activeToolRef.current.building === buildingEntry
              ? { kind: 'none' }
              : { kind: 'build', building: buildingEntry }
          );
          return;
        }
        const nukeEntry = (Object.keys(NUKE_DEFS) as NukeType[]).find(
          (k) => NUKE_DEFS[k].hotkey === e.key.toUpperCase()
        );
        if (nukeEntry && eng.getBuildingsCountByOwner(pid).silo > 0) {
          setActiveTool(
            activeToolRef.current.kind === 'nuke' && activeToolRef.current.nuke === nukeEntry
              ? { kind: 'none' }
              : { kind: 'nuke', nuke: nukeEntry }
          );
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    radialMenu.open,
    handleTogglePause,
    handleToggleMute,
    handleToggleBorders,
    handleToggleBuildingView,
    setActiveTool,
    setPinnedProvince,
  ]);

  const handleMapLeftClick = useCallback(
    (gx: number, gy: number) => {
      if (radialMenu.open) {
        setRadialMenu(CLOSED_RADIAL);
        return;
      }
      const eng = engineRef.current;
      const pid = eng.localPlayerId;
      if (eng.phase === 'spawning') {
        eng.spawnPlayerAt(gx, gy);
        emitOnlineAction({ type: 'spawn_at', gx, gy });
        syncSnapshotAndBodyState();
        return;
      }
      if (eng.phase !== 'playing') return;

      const tool = activeToolRef.current;
      if (tool.kind === 'pick_puppet') {
        const pIdx = gy * eng.gridW + gx;
        const pId = eng.provinceGrid[pIdx];
        const player = eng.getNation(pid);
        const capProvId =
          player && player.capitalX >= 0 && player.capitalY >= 0
            ? eng.provinceGrid[player.capitalY * eng.gridW + player.capitalX]
            : 0;
        if (pId > 0 && eng.ownerGrid[pIdx] === pid && pId !== capProvId) {
          const next = new Set(puppetSelectedIdsRef.current);
          if (next.has(pId)) {
            next.delete(pId);
          } else {
            next.add(pId);
          }
          setPuppetSelectedIds(Array.from(next));
          sfx.playClick();
        }
        return;
      }
      if (tool.kind === 'build') {
        const placed = eng.placeBuilding(pid, tool.building, gx, gy);
        if (placed) {
          emitOnlineAction({ type: 'build', building: tool.building, gx, gy });
          setActiveTool({ kind: 'none' });
        }
        syncSnapshotAndBodyState();
        return;
      }
      if (tool.kind === 'nuke') {
        const fired = eng.launchNuke(pid, tool.nuke, gx, gy);
        if (fired) {
          emitOnlineAction({ type: 'nuke', nuke: tool.nuke, gx, gy });
          setActiveTool({ kind: 'none' });
        }
        syncSnapshotAndBodyState();
        return;
      }

      const idx = gy * eng.gridW + gx;
      if (eng.ownerGrid[idx] === pid) {
        const info = eng.getProvinceInfo(gx, gy);
        if (info) {
          lastProvinceTileRef.current = { provinceId: info.id, gx, gy };
          setHoveredProvince(info);
          setPinnedProvince(info);
          setBattleOdds(null);
        }
        return;
      }

      if (eng.map.terrain[idx] <= TerrainType.CoastalWater && pinnedProvinceIdRef.current > 0) {
        setPinnedProvince(null);
      }

      if (eng.launchGroundOrNavalAttack(pid, gx, gy)) {
        emitOnlineAction({ type: 'attack', gx, gy, mode: eng.unitMode });
      }
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, radialMenu.open, setActiveTool, setPinnedProvince, setPuppetSelectedIds, syncSnapshotAndBodyState]
  );

  const handleMapRightClick = useCallback(
    (gx: number, gy: number, clientX: number, clientY: number) => {
      const eng = engineRef.current;
      if (eng.phase !== 'playing') return;

      const pid = eng.localPlayerId;
      const idx = gy * eng.gridW + gx;
      const terrain = eng.map.terrain[idx] as TerrainType;
      const biome = eng.getTileBiome(gx, gy);
      const ownerId = eng.ownerGrid[idx];
      const owner = ownerId > 0 ? eng.getNation(ownerId) : undefined;
      const isWater = terrain <= TerrainType.CoastalWater;
      const isOwnLand = ownerId === pid;
      const isAlly = eng.areAllies(pid, ownerId);
      const isMyVassal = owner?.vassalOf === pid;
      const hasTruce = ownerId > 0 && eng.getTruceRemaining(pid, ownerId) > 0;
      const hasTradePact = ownerId > 0 && eng.hasTradePact(pid, ownerId);
      const hasMilitaryAccess = ownerId > 0 && eng.hasMilitaryAccess(pid, ownerId);
      const isGuaranteed = ownerId > 0 && eng.isGuaranteedBy(ownerId, pid);
      const hasEmbargo = ownerId > 0 && eng.hasEmbargo(pid, ownerId);
      const hasClaim = ownerId > 0 && eng.hasClaimOn(pid, ownerId);
      const isCoast = eng.map.isCoast[idx] === 1;
      const hasSilo = eng.getBuildingsCountByOwner(pid).silo > 0;
      const provInfo = eng.getProvinceInfo(gx, gy);

      setRadialMenu({
        open: true,
        clientX,
        clientY,
        gx,
        gy,
        tileOwnerId: ownerId,
        tileOwnerName: owner?.name ?? '',
        biome,
        isWater,
        isOwnLand,
        isAlly,
        isMyVassal,
        isZombie: Boolean(owner?.isZombie),
        hasTruce,
        hasTradePact,
        hasMilitaryAccess,
        isGuaranteed,
        hasEmbargo,
        hasClaim,
        isCoast,
        hasSilo,
        provinceName: provInfo?.name,
        provinceSharePct: provInfo?.ownerSharePct,
      });
    },
    []
  );

  const handleToggleAlliance = useCallback(
    (targetId: number, currentlyAlly: boolean) => {
      const eng = engineRef.current;
      const pid = eng.localPlayerId;
      if (currentlyAlly) {
        eng.breakAlliance(pid, targetId);
        emitOnlineAction({ type: 'break_alliance', targetId });
      } else {
        eng.proposeAlliance(pid, targetId);
        emitOnlineAction({ type: 'propose_alliance', targetId });
      }
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleToggleTradePact = useCallback(
    (targetId: number, currentlyHasTrade: boolean) => {
      const eng = engineRef.current;
      const pid = eng.localPlayerId;
      if (currentlyHasTrade) {
        eng.breakTradePact(pid, targetId);
        emitOnlineAction({ type: 'break_trade', targetId });
      } else {
        eng.proposeTradePact(pid, targetId);
        emitOnlineAction({ type: 'propose_trade', targetId });
      }
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleFormCommonwealth = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.formOrJoinCommonwealth(pid, targetId);
      emitOnlineAction({ type: 'form_commonwealth', targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleVassalize = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.vassalizeNation(pid, targetId);
      emitOnlineAction({ type: 'vassalize', targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleReleaseVassal = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.releaseVassal(pid, targetId);
      emitOnlineAction({ type: 'release_vassal', targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleAnnexVassal = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.annexVassal(pid, targetId);
      emitOnlineAction({ type: 'annex_vassal', targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleCommandVassalAttack = useCallback(
    (vassalId: number, targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.commandVassalAttack(pid, vassalId, targetId);
      emitOnlineAction({ type: 'command_vassal_attack', vassalId, targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleContractProxyAttack = useCallback(
    (mercenaryId: number, targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.contractProxyAttack(pid, mercenaryId, targetId);
      emitOnlineAction({ type: 'contract_proxy_attack', mercenaryId, targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleGetProxyAttackCost = useCallback((mercenaryId: number, targetId: number) => {
    const pid = engineRef.current.localPlayerId;
    return engineRef.current.getProxyAttackCost(pid, mercenaryId, targetId);
  }, []);

  const handleProposeTruce = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.proposeTruce(pid, targetId);
      emitOnlineAction({ type: 'propose_truce', targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleSendAid = useCallback(
    (targetId: number, kind: 'gold' | 'troops') => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.sendAid(pid, targetId, kind);
      emitOnlineAction({ type: 'send_aid', targetId, kind });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleFundRebellion = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.fundRebellion(pid, targetId);
      emitOnlineAction({ type: 'fund_rebellion', targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleSendUltimatum = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.sendUltimatum(pid, targetId);
      emitOnlineAction({ type: 'send_ultimatum', targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleToggleMilitaryAccess = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.toggleMilitaryAccess(pid, targetId);
      emitOnlineAction({ type: 'toggle_mil_access', targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleToggleGuarantee = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.toggleGuarantee(pid, targetId);
      emitOnlineAction({ type: 'toggle_guarantee', targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleToggleEmbargo = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.toggleEmbargo(pid, targetId);
      emitOnlineAction({ type: 'toggle_embargo', targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleFabricateClaim = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.fabricateClaim(pid, targetId);
      emitOnlineAction({ type: 'fabricate_claim', targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleDemandVassalTribute = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.demandVassalTribute(pid, targetId);
      emitOnlineAction({ type: 'demand_tribute', targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleSabotageEconomy = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.sabotageEconomy(pid, targetId);
      emitOnlineAction({ type: 'sabotage_economy', targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleStealResearch = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.stealResearch(pid, targetId);
      emitOnlineAction({ type: 'steal_research', targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleCounterIntel = useCallback(() => {
    const pid = engineRef.current.localPlayerId;
    engineRef.current.counterIntelSweep(pid);
    emitOnlineAction({ type: 'counter_intel' });
    syncSnapshotAndBodyState();
  }, [emitOnlineAction, syncSnapshotAndBodyState]);

  const handleScorchProvince = useCallback(
    (provinceId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.scorchProvince(pid, provinceId);
      emitOnlineAction({ type: 'scorch_province', provinceId });
      const info = engineRef.current.getProvinceInfo(
        engineRef.current.map.provinceCenterX[provinceId] ?? 0,
        engineRef.current.map.provinceCenterY[provinceId] ?? 0
      );
      if (info && pinnedProvinceIdRef.current === provinceId) setPinnedProvince(info);
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, setPinnedProvince, syncSnapshotAndBodyState]
  );

  const handleFormCoalition = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.formCoalitionAgainst(pid, targetId);
      emitOnlineAction({ type: 'form_coalition', targetId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleClaimMission = useCallback(
    (missionId: string) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.claimMissionReward(pid, missionId);
      emitOnlineAction({ type: 'claim_mission', missionId });
      syncSnapshotAndBodyState();
    },
    [emitOnlineAction, syncSnapshotAndBodyState]
  );

  const handleUpdatePuppetPolicy = useCallback(
    (
      puppetId: number,
      patch: {
        mandate?: PuppetMandate;
        tributePct?: number;
        sdaSharePct?: number;
        militaryAccess?: boolean;
        forceJoinWar?: boolean;
        forceEmbargo?: boolean;
      }
    ) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.setPuppetPolicy(pid, puppetId, patch);
      syncSnapshotAndBodyState();
    },
    [syncSnapshotAndBodyState]
  );

  const handleOrderPuppetBuild = useCallback(
    (
      puppetId: number,
      buildingType: BuildingType,
      provinceId: number,
      subsidyMode: PuppetSubsidyMode
    ) => {
      const pid = engineRef.current.localPlayerId;
      const result = engineRef.current.orderPuppetBuild(pid, puppetId, buildingType, provinceId, subsidyMode);
      syncSnapshotAndBodyState();
      return result;
    },
    [syncSnapshotAndBodyState]
  );

  const handleToggleSubsidy = useCallback(
    (kind: 'food' | 'energy', enabled: boolean) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.setSubsidy(pid, kind, enabled);
      syncSnapshotAndBodyState();
    },
    [syncSnapshotAndBodyState]
  );

  const handleTakeLoan = useCallback(() => {
    const pid = engineRef.current.localPlayerId;
    engineRef.current.takeNationalLoan(pid, 100_000);
    syncSnapshotAndBodyState();
  }, [syncSnapshotAndBodyState]);

  const handleRepayLoan = useCallback(() => {
    const pid = engineRef.current.localPlayerId;
    engineRef.current.repayNationalLoan(pid, 100_000);
    syncSnapshotAndBodyState();
  }, [syncSnapshotAndBodyState]);

  const handleToggleDefensePact = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.toggleDefensePact(pid, targetId);
      syncSnapshotAndBodyState();
    },
    [syncSnapshotAndBodyState]
  );

  const handleToggleFreeTariff = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.toggleFreeTariff(pid, targetId);
      syncSnapshotAndBodyState();
    },
    [syncSnapshotAndBodyState]
  );

  const handleToggleSupportIndep = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.toggleSupportIndependence(pid, targetId);
      syncSnapshotAndBodyState();
    },
    [syncSnapshotAndBodyState]
  );

  const handleSendUltimatumDemand = useCallback(
    (targetId: number, demand: 'territory' | 'tribute' | 'vassal') => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.sendUltimatumWithDemand(pid, targetId, demand);
      syncSnapshotAndBodyState();
    },
    [syncSnapshotAndBodyState]
  );

  const handleSabotageBuilding = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.sabotageStrategicBuilding(pid, targetId);
      syncSnapshotAndBodyState();
    },
    [syncSnapshotAndBodyState]
  );

  const handleUnderminePuppet = useCallback(
    (targetId: number) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.underminePuppetLoyalty(pid, targetId);
      syncSnapshotAndBodyState();
    },
    [syncSnapshotAndBodyState]
  );

  const handleSetHistoricalGovernment = useCallback(
    (govId: HistoricalGovId) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.setHistoricalGovernment(pid, govId);
      syncSnapshotAndBodyState();
    },
    [syncSnapshotAndBodyState]
  );

  const handleSetStrategistDoctrine = useCallback(
    (id: StrategistId) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.setStrategistDoctrine(pid, id);
      syncSnapshotAndBodyState();
    },
    [syncSnapshotAndBodyState]
  );

  const handleSetUnitComposition = useCallback(
    (comp: UnitComposition) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.setUnitComposition(pid, comp);
      syncSnapshotAndBodyState();
    },
    [syncSnapshotAndBodyState]
  );

  const handleSetCorpsDivisions = useCallback(
    (divisions: CorpsDivision[]) => {
      const pid = engineRef.current.localPlayerId;
      engineRef.current.setCorpsDivisions(pid, divisions);
      syncSnapshotAndBodyState();
    },
    [syncSnapshotAndBodyState]
  );

  const ownedProvincesForPuppet = useMemo(() => {
    if ((!puppetModalOpen && activeTool.kind !== 'pick_puppet') || snapshot.phase === 'title') return [];
    return engineRef.current.getOwnedProvincesForPuppet(snapshot.localPlayerId);
  }, [puppetModalOpen, activeTool.kind, snapshot.phase, snapshot.localPlayerId, snapshot.playerLandPct, snapshot.player?.provincesCount]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0e2c4d]">
      <MapCanvas
        engineRef={engineRef}
        activeToolRef={activeToolRef}
        buildingViewModeRef={buildingViewModeRef}
        minimapCanvasRef={minimapCanvasRef}
        cameraRef={cameraRef}
        pinnedProvinceIdRef={pinnedProvinceIdRef}
        puppetSelectedIdsRef={puppetSelectedIdsRef}
        onMapLeftClick={handleMapLeftClick}
        onMapRightClick={handleMapRightClick}
        onHudTick={syncSnapshotAndBodyState}
        onHoverProvinceChange={handleHoverProvinceChange}
      />

      {snapshot.phase === 'title' && (
        <TitleScreen
          config={config}
          onChangeConfig={handleConfigChange}
          onStart={() => startGame(config, false)}
          isInstallable={isInstallable}
          onInstall={install}
        />
      )}

      {snapshot.phase !== 'title' && (
        <GameHUD
          snapshot={snapshot}
          hoveredProvince={hoveredProvince}
          pinnedProvince={pinnedProvince}
          battleOdds={battleOdds}
          activeTool={activeTool}
          buildingViewMode={buildingViewMode}
          hideBorders={hideBorders}
          muted={muted}
          speedMultiplier={config.speedMultiplier}
          isOnlineRoom={false}
          roomCode=""
          ownedProvincesForPuppet={ownedProvincesForPuppet}
          minimapCanvasRef={minimapCanvasRef}
          onSelectTool={setActiveTool}
          onSelectUnitMode={handleSelectUnitMode}
          onSelectDoctrine={handleSelectDoctrine}
          onSelectTaxPolicy={handleSelectTaxPolicy}
          onInvestEconomy={handleInvestEconomy}
          onSetMapOverlay={handleSetMapOverlay}
          onToggleAutoCommand={handleToggleAutoCommand}
          onUnlockTech={handleUnlockTech}
          onActivateDecree={handleActivateDecree}
          onSetGovernment={handleSetGovernment}
          onEnactLaw={handleEnactLaw}
          onHireAdvisor={handleHireAdvisor}
          onRecruitGeneral={handleRecruitGeneral}
          onPromoteGeneral={handlePromoteGeneral}
          onUnlockLegacy={handleUnlockLegacy}
          onClosePinnedProvince={() => setPinnedProvince(null)}
          onInvestProvinceEconomy={handleInvestProvinceEconomy}
          onInvestProvinceManpower={handleInvestProvinceManpower}
          onFortifyProvince={handleFortifyProvince}
          onAssimilateProvince={handleAssimilateProvince}
          onBuildInProvince={handleBuildInProvince}
          onRelocateCapital={handleRelocateCapitalProvince}
          onCreatePuppet={handleCreatePuppet}
          onProposeNap={handleProposeNap}
          onDiplomaticAction={handleDiplomaticAction}
          onNegotiatePeace={handleNegotiatePeace}
          onSendUltimatum={handleSendUltimatum}
          onResetCamera={handleResetCamera}
          onRefreshLedger={handleRefreshLedger}
          onChangeAttackRatio={(ratio) => {
            engineRef.current.setPlayerAttackRatio(ratio);
            emitOnlineAction({ type: 'set_attack_ratio', ratio });
            syncSnapshotAndBodyState();
          }}
          onChangeTroopRatio={(ratio) => {
            engineRef.current.setPlayerTroopRatio(ratio);
            emitOnlineAction({ type: 'set_troop_ratio', ratio });
            syncSnapshotAndBodyState();
          }}
          onToggleBuildingView={handleToggleBuildingView}
          onToggleBorders={handleToggleBorders}
          onToggleMute={handleToggleMute}
          onToggleSpeed={handleToggleSpeed}
          onPause={handleTogglePause}
          onAutoSpawn={() => {
            engineRef.current.autoSpawnPlayer();
            engineRef.current.phase = 'playing';
            emitOnlineAction({ type: 'auto_spawn' });
            syncSnapshotAndBodyState();
          }}
          onPanToGrid={(gx, gy, minZoom) => {
            const eng = engineRef.current;
            cameraRef.current.x = Math.max(0, Math.min(eng.gridW, gx));
            cameraRef.current.y = Math.max(0, Math.min(eng.gridH, gy));
            if (minZoom !== undefined) {
              cameraRef.current.zoom = Math.max(cameraRef.current.zoom, minZoom);
            }
          }}
          onZoomStep={(factor) => {
            const eng = engineRef.current;
            const cam = cameraRef.current;
            const minZoom = Math.min(window.innerWidth / eng.gridW, window.innerHeight / eng.gridH) * 0.72;
            cam.zoom = Math.max(minZoom, Math.min(34, cam.zoom * factor));
          }}
          onToggleAlliance={handleToggleAlliance}
          onToggleTradePact={handleToggleTradePact}
          onFormCommonwealth={handleFormCommonwealth}
          onVassalize={handleVassalize}
          onReleaseVassal={handleReleaseVassal}
          onAnnexVassal={handleAnnexVassal}
          onCommandVassalAttack={handleCommandVassalAttack}
          onContractProxyAttack={handleContractProxyAttack}
          getProxyAttackCost={handleGetProxyAttackCost}
          onProposeTruce={handleProposeTruce}
          onSendAid={handleSendAid}
          onFundRebellion={handleFundRebellion}
          onToggleMilitaryAccess={handleToggleMilitaryAccess}
          onToggleGuarantee={handleToggleGuarantee}
          onToggleEmbargo={handleToggleEmbargo}
          onFabricateClaim={handleFabricateClaim}
          onDemandVassalTribute={handleDemandVassalTribute}
          onPuppetOpenChange={setPuppetModalOpen}
          puppetSelectedIds={puppetSelectedIds}
          onChangePuppetSelectedIds={setPuppetSelectedIds}
          onSabotageEconomy={handleSabotageEconomy}
          onStealResearch={handleStealResearch}
          onCounterIntel={handleCounterIntel}
          onScorchProvince={handleScorchProvince}
          onFormCoalition={handleFormCoalition}
          onClaimMission={handleClaimMission}
          onUpdatePuppetPolicy={handleUpdatePuppetPolicy}
          onOrderPuppetBuild={handleOrderPuppetBuild}
          onToggleSubsidy={handleToggleSubsidy}
          onTakeLoan={handleTakeLoan}
          onRepayLoan={handleRepayLoan}
          onToggleDefensePact={handleToggleDefensePact}
          onToggleFreeTariff={handleToggleFreeTariff}
          onToggleSupportIndep={handleToggleSupportIndep}
          onSendUltimatumDemand={handleSendUltimatumDemand}
          onSabotageBuilding={handleSabotageBuilding}
          onUnderminePuppet={handleUnderminePuppet}
          onSetHistoricalGovernment={handleSetHistoricalGovernment}
          onSetStrategistDoctrine={handleSetStrategistDoctrine}
          onSetUnitComposition={handleSetUnitComposition}
          onSetCorpsDivisions={handleSetCorpsDivisions}
        />
      )}

      <RadialMenu
        menu={radialMenu}
        onClose={() => setRadialMenu(CLOSED_RADIAL)}
        onAttack={(gx, gy) => {
          const eng = engineRef.current;
          const pid = eng.localPlayerId;
          if (eng.launchGroundOrNavalAttack(pid, gx, gy)) {
            emitOnlineAction({ type: 'attack', gx, gy, mode: eng.unitMode });
          }
          syncSnapshotAndBodyState();
        }}
        onBoat={(gx, gy) => {
          const pid = engineRef.current.localPlayerId;
          if (engineRef.current.launchTransportShip(pid, gx, gy)) {
            emitOnlineAction({ type: 'boat', gx, gy });
          }
          syncSnapshotAndBodyState();
        }}
        onBuild={(type, gx, gy) => {
          const pid = engineRef.current.localPlayerId;
          if (engineRef.current.placeBuilding(pid, type, gx, gy)) {
            emitOnlineAction({ type: 'build', building: type, gx, gy });
          }
          syncSnapshotAndBodyState();
        }}
        onRelocateCapital={(gx, gy) => {
          const pid = engineRef.current.localPlayerId;
          if (engineRef.current.relocateCapital(pid, gx, gy)) {
            emitOnlineAction({ type: 'relocate_capital', gx, gy });
          }
          syncSnapshotAndBodyState();
        }}
        onNuke={(type, gx, gy) => {
          const pid = engineRef.current.localPlayerId;
          if (engineRef.current.launchNuke(pid, type, gx, gy)) {
            emitOnlineAction({ type: 'nuke', nuke: type, gx, gy });
          }
          syncSnapshotAndBodyState();
        }}
        onToggleAlliance={handleToggleAlliance}
        onToggleTradePact={handleToggleTradePact}
        onFormCommonwealth={handleFormCommonwealth}
        onVassalize={handleVassalize}
        onReleaseVassal={handleReleaseVassal}
        onAnnexVassal={handleAnnexVassal}
        onProposeTruce={handleProposeTruce}
        onSendAid={handleSendAid}
        onFundRebellion={handleFundRebellion}
        onToggleMilitaryAccess={handleToggleMilitaryAccess}
        onToggleGuarantee={handleToggleGuarantee}
        onToggleEmbargo={handleToggleEmbargo}
        onFabricateClaim={handleFabricateClaim}
        onDemandVassalTribute={handleDemandVassalTribute}
      />

      <StatusModals
        snapshot={snapshot}
        onResume={handleTogglePause}
        onRestart={() => startGame(config, false)}
        onSaveSlot={handleSaveSlot}
        onLoadSlot={handleLoadSlot}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onBackToTitle={() => {
          setActiveTool({ kind: 'none' });
          setRadialMenu(CLOSED_RADIAL);
          setHoveredProvince(null);
          setPinnedProvince(null);
          engineRef.current.previewMap(config);
          cameraRef.current.zoom = 0;
          syncSnapshotAndBodyState();
        }}
      />
    </div>
  );
}
