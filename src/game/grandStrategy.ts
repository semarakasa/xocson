import {
  BiomeType,
  BuildingType,
  GameSnapshot,
  GovernmentType,
  ProvinceInfo,
  ResourceType,
  TaxPolicy,
  TerrainType,
} from './types';

/* ============================================================
 * B. PROGRESI ERA SEJARAH (1444 ABAD PERTENGAHAN -> INFORMASI)
 * ============================================================ */
export type HistoricalEraId =
  | 'medieval'
  | 'renaissance'
  | 'enlightenment'
  | 'industrial'
  | 'modern'
  | 'information';

export interface HistoricalEraDef {
  id: HistoricalEraId;
  order: number;
  name: string;
  shortName: string;
  yearRange: string;
  minYear: number;
  scoreMin: number;
  economyBonusPct: number;
  researchBonusPct: number;
  eventTitle: string;
  eventSummary: string;
  lesson: string;
}

export const HISTORICAL_ERAS: HistoricalEraDef[] = [
  {
    id: 'medieval',
    order: 0,
    name: 'Abad Pertengahan',
    shortName: 'Medieval',
    yearRange: '1444–1529',
    minYear: 1444,
    scoreMin: 0,
    economyBonusPct: 0,
    researchBonusPct: 0,
    eventTitle: 'Awal Zaman Kastil & Gilda (1444)',
    eventSummary:
      'Kekuasaan bertumpu pada tuan tanah feodal, kastil batu, pertanian gandum, dan jalur rempah laut.',
    lesson: 'Bangun fondasi pangan, pasar, dan benteng lokal sebelum ekspansi besar.',
  },
  {
    id: 'renaissance',
    order: 1,
    name: 'Era Renaisans',
    shortName: 'Renaisans',
    yearRange: '1530–1679',
    minYear: 1530,
    scoreMin: 45,
    economyBonusPct: 8,
    researchBonusPct: 12,
    eventTitle: 'Kebangkitan Renaisans & Mesiu',
    eventSummary:
      'Universitas, percetakan, kapal layar samudra, dan meriam mulai menggeser dominasi kastil kuno.',
    lesson: 'Investasi riset dan pelabuhan laut membuka keunggulan dagang & militer.',
  },
  {
    id: 'enlightenment',
    order: 2,
    name: 'Pencerahan & Revolusi',
    shortName: 'Pencerahan',
    yearRange: '1680–1789',
    minYear: 1680,
    scoreMin: 95,
    economyBonusPct: 16,
    researchBonusPct: 24,
    eventTitle: 'Abad Pencerahan & Tuntutan Konstitusi',
    eventSummary:
      'Gagasan kedaulatan rakyat, birokrasi modern, dan korps tentara disiplin mengubah politik dunia.',
    lesson: 'Jaga kepuasan kelas menengah & pajak adil agar reformasi tak berubah jadi revolusi.',
  },
  {
    id: 'industrial',
    order: 3,
    name: 'Era Industri',
    shortName: 'Industri',
    yearRange: '1790–1913',
    minYear: 1790,
    scoreMin: 150,
    economyBonusPct: 26,
    researchBonusPct: 36,
    eventTitle: 'Revolusi Industri, Baja & Rel Kereta',
    eventSummary:
      'Pabrik uap, batu bara, minyak, dan logistik rel mempercepat produksi sekaligus memicu serikat buruh.',
    lesson: 'Amankan pasokan energi dan kelola kesejahteraan buruh untuk menghindari pemogokan.',
  },
  {
    id: 'modern',
    order: 4,
    name: 'Era Modern',
    shortName: 'Modern',
    yearRange: '1914–1989',
    minYear: 1914,
    scoreMin: 220,
    economyBonusPct: 38,
    researchBonusPct: 50,
    eventTitle: 'Era Tank, Udara & Perang Total',
    eventSummary:
      'Lapis baja, kekuatan udara, radar, serta diplomasi blok menentukan hidup-matinya negara besar.',
    lesson: 'Kemenangan modern menuntut koordinasi korps gabungan, radar, dan jalur suplai utuh.',
  },
  {
    id: 'information',
    order: 5,
    name: 'Era Informasi',
    shortName: 'Informasi',
    yearRange: '1990+',
    minYear: 1990,
    scoreMin: 310,
    economyBonusPct: 52,
    researchBonusPct: 70,
    eventTitle: 'Era Informasi, Siber & Geopolitik Global',
    eventSummary:
      'Teknologi presisi, intelijen siber, pasar bebas tarif, dan krisis iklim menguji kepemimpinan global.',
    lesson: 'Keunggulan abad ke-21 dibangun lewat riset tinggi, stabilitas fiskal, dan aliansi pintar.',
  },
];

export function computeHistoricalEra(params: {
  year: number;
  simTime: number;
  techsCount: number;
  buildingsTotal: number;
  provincesCount: number;
}): {
  era: HistoricalEraDef;
  nextEra: HistoricalEraDef | null;
  score: number;
  progressPct: number;
} {
  const yearBonus = Math.max(0, (params.year - 1444) * 0.42);
  const score =
    yearBonus +
    params.simTime * 0.045 +
    params.techsCount * 12 +
    params.buildingsTotal * 1.4 +
    params.provincesCount * 0.16;

  const minTechForEra: Record<HistoricalEraId, number> = {
    medieval: 0,
    renaissance: 1,
    enlightenment: 2,
    industrial: 4,
    modern: 6,
    information: 8,
  };

  let activeIdx = 0;
  for (let i = 0; i < HISTORICAL_ERAS.length; i++) {
    const candidate = HISTORICAL_ERAS[i];
    const meetsEraGate = params.techsCount >= minTechForEra[candidate.id] || params.year >= candidate.minYear;
    if (meetsEraGate && score >= candidate.scoreMin) {
      activeIdx = i;
    }
  }
  const era = HISTORICAL_ERAS[activeIdx];
  const nextEra = HISTORICAL_ERAS[activeIdx + 1] ?? null;
  const progressPct = nextEra
    ? Math.max(
        0,
        Math.min(99, Math.round(((score - era.scoreMin) / Math.max(1, nextEra.scoreMin - era.scoreMin)) * 100))
      )
    : 100;
  return { era, nextEra, score: Math.round(score), progressPct };
}

/* ============================================================
 * C. KOMPOSISI KORPS/UNIT, COUNTER & TOKOH SEJARAH
 * ============================================================ */
export type CorpsUnitType =
  | 'infantry'
  | 'cavalry_armor'
  | 'artillery'
  | 'ranged'
  | 'elite'
  | 'logistics'
  | 'navy'
  | 'air';

export interface CorpsUnitDef {
  id: CorpsUnitType;
  labelByEra: Record<HistoricalEraId, string>;
  minEra: HistoricalEraId;
  role: string;
  counters: CorpsUnitType[];
  weakTo: CorpsUnitType[];
  defaultSharePct: number;
}

export const CORPS_UNIT_DEFS: Record<CorpsUnitType, CorpsUnitDef> = {
  infantry: {
    id: 'infantry',
    labelByEra: {
      medieval: 'Tombak & Infanteri',
      renaissance: 'Pikes & Musket',
      enlightenment: 'Infanteri Lini',
      industrial: 'Infanteri Senapan',
      modern: 'Infanteri Mekanis',
      information: 'Infanteri Taktis',
    },
    minEra: 'medieval',
    role: 'Tulang punggung garis depan & penahan kavaleri.',
    counters: ['cavalry_armor'],
    weakTo: ['artillery', 'ranged'],
    defaultSharePct: 40,
  },
  cavalry_armor: {
    id: 'cavalry_armor',
    labelByEra: {
      medieval: 'Kavaleri Berat',
      renaissance: 'Kavaleri Pistol',
      enlightenment: 'Hussar & Dragoon',
      industrial: 'Kavaleri Baja',
      modern: 'Divisi Tank',
      information: 'Lapis Baja Utama',
    },
    minEra: 'medieval',
    role: 'Serbuan cepat, sayap, dan penghancur artileri terbuka.',
    counters: ['ranged', 'artillery'],
    weakTo: ['infantry', 'air'],
    defaultSharePct: 18,
  },
  ranged: {
    id: 'ranged',
    labelByEra: {
      medieval: 'Pemanah & Busur Silang',
      renaissance: 'Penembak Arquebus',
      enlightenment: 'Penembak Jitu',
      industrial: 'Senapan Mesin',
      modern: 'Unit Anti-Tank',
      information: 'Rudal Presisi',
    },
    minEra: 'medieval',
    role: 'Tembakan jarak jauh yang melemahkan infanteri lawan.',
    counters: ['infantry'],
    weakTo: ['cavalry_armor'],
    defaultSharePct: 14,
  },
  artillery: {
    id: 'artillery',
    labelByEra: {
      medieval: 'Pelontar Batu (Trebuchet)',
      renaissance: 'Meriam Pengepung',
      enlightenment: 'Artileri Medan',
      industrial: 'Howitzer Baja',
      modern: 'Artileri Roket',
      information: 'Artileri Satelit',
    },
    minEra: 'medieval',
    role: 'Menghancurkan benteng & formasi rapat musuh.',
    counters: ['infantry'],
    weakTo: ['cavalry_armor', 'air'],
    defaultSharePct: 10,
  },
  elite: {
    id: 'elite',
    labelByEra: {
      medieval: 'Kesatria / Pengawal Raja',
      renaissance: 'Janissari / Tercios',
      enlightenment: 'Garda Kekaisaran',
      industrial: 'Pasukan Khusus',
      modern: 'Komando Lintas Udara',
      information: 'Operasi Khusus Siber',
    },
    minEra: 'medieval',
    role: 'Penentu terobosan di front tersulit & moral tinggi.',
    counters: ['infantry', 'ranged'],
    weakTo: ['artillery'],
    defaultSharePct: 6,
  },
  logistics: {
    id: 'logistics',
    labelByEra: {
      medieval: 'Karavan Suplai',
      renaissance: 'Bagasi & Roda Perang',
      enlightenment: 'Korps Intendansi',
      industrial: 'Logistik Rel Kereta',
      modern: 'Konvoi Truk & BBM',
      information: 'Logistik Udara Otomatis',
    },
    minEra: 'medieval',
    role: 'Menekan kelaparan/attrition & menjaga suplai jauh dari ibu kota.',
    counters: [],
    weakTo: ['cavalry_armor'],
    defaultSharePct: 12,
  },
  navy: {
    id: 'navy',
    labelByEra: {
      medieval: 'Galai & Jung Niaga',
      renaissance: 'Galeon Meriam',
      enlightenment: 'Kapal Lini',
      industrial: 'Kapal Besi (Ironclad)',
      modern: 'Armada Kapal Induk',
      information: 'Gugus Tempur Aegis',
    },
    minEra: 'renaissance',
    role: 'Dominasi selat, blokade dagang & pendaratan amfibi.',
    counters: ['logistics'],
    weakTo: ['air'],
    defaultSharePct: 0,
  },
  air: {
    id: 'air',
    labelByEra: {
      medieval: 'Pengintai Menara',
      renaissance: 'Sinyal Suar',
      enlightenment: 'Balon Pengamat',
      industrial: 'Pesawat Biplan',
      modern: 'Skuadron Tempur',
      information: 'Drone & Jet Siluman',
    },
    minEra: 'modern',
    role: 'Superioritas udara, pengintaian, dan penghancur tank/artileri.',
    counters: ['cavalry_armor', 'artillery', 'navy'],
    weakTo: [],
    defaultSharePct: 0,
  },
};

export interface CorpsDivision {
  id: 'main' | 'west' | 'reserve' | 'siege';
  name: string;
  mission: 'serang' | 'bertahan' | 'cadangan' | 'kepung';
  sharePct: number; // total 100 across 4 corps
  moralePct: number;
  disciplinePct: number;
  exhaustionPct: number;
}

export const DEFAULT_CORPS_DIVISIONS: CorpsDivision[] = [
  { id: 'main', name: 'Front Utama', mission: 'serang', sharePct: 40, moralePct: 86, disciplinePct: 82, exhaustionPct: 8 },
  { id: 'west', name: 'Sayap / Front II', mission: 'bertahan', sharePct: 25, moralePct: 84, disciplinePct: 80, exhaustionPct: 5 },
  { id: 'siege', name: 'Korps Pengepungan', mission: 'kepung', sharePct: 20, moralePct: 80, disciplinePct: 85, exhaustionPct: 12 },
  { id: 'reserve', name: 'Pasukan Cadangan', mission: 'cadangan', sharePct: 15, moralePct: 92, disciplinePct: 86, exhaustionPct: 2 },
];

export type UnitComposition = Record<CorpsUnitType, number>; // percentages summing to ~100

export const DEFAULT_UNIT_COMPOSITION: UnitComposition = {
  infantry: 40,
  cavalry_armor: 18,
  ranged: 14,
  artillery: 10,
  elite: 6,
  logistics: 12,
  navy: 0,
  air: 0,
};

export function computeUnitCounterMultiplier(params: {
  attackerComp: UnitComposition;
  defenderComp: UnitComposition;
  defenderFortLevel: number;
  terrain: TerrainType;
  biome?: BiomeType;
  isWinter: boolean;
  era: HistoricalEraId;
}): {
  attackMult: number;
  attritionReductionPct: number;
  summary: string;
} {
  const atk = params.attackerComp;
  const def = params.defenderComp;
  let bonus = 0;

  // Infanteri/tombak beats kavaleri; artileri shreds benteng & infanteri padat; ranged beats infanteri; kavaleri flanks artileri/ranged
  bonus += ((atk.infantry - def.infantry) * 0.002 + atk.infantry * def.cavalry_armor * 0.00018);
  bonus += (atk.cavalry_armor * (def.ranged + def.artillery) * 0.00022);
  bonus += (atk.ranged * def.infantry * 0.00014);
  bonus += (atk.artillery * (params.defenderFortLevel * 6.5 + def.infantry * 0.08)) * 0.0025;
  bonus += atk.elite * 0.003;
  if (params.era === 'modern' || params.era === 'information') {
    bonus += atk.air * 0.0055;
  }

  // Terrain penalties
  let terrainMod = 0;
  if (params.terrain === TerrainType.Mountain) {
    terrainMod -= atk.cavalry_armor * 0.0045;
  } else if (params.terrain === TerrainType.Highlands || params.biome === BiomeType.Forest) {
    terrainMod -= atk.cavalry_armor * 0.0028;
  } else if (params.biome === BiomeType.Desert && params.isWinter === false) {
    terrainMod -= Math.max(0, 12 - atk.logistics) * 0.004;
  }
  if (params.isWinter) {
    terrainMod -= Math.max(0, 15 - atk.logistics) * 0.006;
  }

  const attackMult = Math.max(0.72, Math.min(1.42, 1 + bonus + terrainMod));
  const attritionReductionPct = Math.min(60, Math.round(atk.logistics * 2.8));

  const summary =
    params.defenderFortLevel >= 2 && atk.artillery >= 14
      ? 'Artileri efektif menghancurkan benteng musuh.'
      : params.terrain === TerrainType.Mountain && atk.cavalry_armor >= 20
        ? 'Kavaleri/tank terhambat di medan pegunungan.'
        : params.isWinter && atk.logistics < 12
          ? 'Musim dingin memicu attrition tinggi — tingkatkan Logistik!'
          : atk.infantry >= 38 && def.cavalry_armor >= 22
            ? 'Formasi tombak/infanteri menahan serbuan kavaleri lawan.'
            : 'Komposisi korps seimbang di medan tempur.';

  return { attackMult, attritionReductionPct, summary };
}

export function computeSupplyAttritionAndResistance(params: {
  distanceFromCapitalTiles: number;
  logisticsSharePct: number;
  hasLogisticsBuilding: boolean;
  isWinter: boolean;
  enemyFortLevel: number;
  enemyAssimilationPct: number;
  isEncircled: boolean;
}): {
  attritionPctPerSec: number;
  guerrillaResistancePct: number;
  supplyStatus: 'Prima' | 'Terbatas' | 'Kritis';
} {
  const safeRange = 55 + params.logisticsSharePct * 4.5 + (params.hasLogisticsBuilding ? 45 : 0);
  const overextend = Math.max(0, params.distanceFromCapitalTiles - safeRange);
  let attrition = overextend * 0.015;
  if (params.isWinter) attrition += 0.9;
  if (params.isEncircled) attrition += 2.4;
  const logMitigation = Math.max(0.4, 1 - params.logisticsSharePct * 0.025);
  attrition *= logMitigation;

  const guerrillaResistancePct = Math.min(
    65,
    Math.round(params.enemyFortLevel * 8 + Math.max(0, 100 - params.enemyAssimilationPct) * 0.42)
  );
  const supplyStatus = attrition >= 2.2 ? 'Kritis' : attrition >= 0.7 ? 'Terbatas' : 'Prima';
  return {
    attritionPctPerSec: Number(Math.min(5.5, attrition).toFixed(2)),
    guerrillaResistancePct,
    supplyStatus,
  };
}

export type StrategistId = 'napoleon' | 'sun_tzu' | 'hannibal' | 'clausewitz' | 'caesar';

export interface StrategistDoctrineDef {
  id: StrategistId;
  name: string;
  era: string;
  principle: string;
  quote: string;
  bonusSummary: string;
  attackBonusPct: number;
  defenseBonusPct: number;
  supplyBonusPct: number;
  speedBonusPct: number;
}

export const STRATEGIST_DOCTRINES: StrategistDoctrineDef[] = [
  {
    id: 'napoleon',
    name: 'Napoleon Bonaparte',
    era: '1799–1815',
    principle: 'Korps Terpisah & Defeat in Detail',
    quote: '“Berpisah untuk hidup, bersatu untuk bertempur.”',
    bonusSummary: '+12% Serangan Korps · +10% Kecepatan Gerak',
    attackBonusPct: 12,
    defenseBonusPct: 0,
    supplyBonusPct: 6,
    speedBonusPct: 10,
  },
  {
    id: 'sun_tzu',
    name: 'Sun Tzu',
    era: 'Abad ke-6 SM',
    principle: 'Serang Titik Lemah & Putus Logistik',
    quote: '“Kemenangan tertinggi adalah menundukkan musuh tanpa bertempur.”',
    bonusSummary: '+16% Efisiensi Suplai · +10% Spionase/Intel',
    attackBonusPct: 4,
    defenseBonusPct: 6,
    supplyBonusPct: 16,
    speedBonusPct: 4,
  },
  {
    id: 'hannibal',
    name: 'Hannibal Barca',
    era: '247–183 SM',
    principle: 'Pengepungan Ganda (Cannae)',
    quote: '“Kita akan menemukan jalan, atau kita akan membuatnya sendiri.”',
    bonusSummary: '+15% Pengepungan & Sayap saat melawan musuh besar',
    attackBonusPct: 10,
    defenseBonusPct: 8,
    supplyBonusPct: 4,
    speedBonusPct: 6,
  },
  {
    id: 'clausewitz',
    name: 'Carl von Clausewitz',
    era: '1780–1831',
    principle: 'Pusat Gravitasi & Tujuan Politik',
    quote: '“Perang adalah kelanjutan politik dengan cara lain.”',
    bonusSummary: '+10% Skor Perang · -18% Kelelahan Perang',
    attackBonusPct: 6,
    defenseBonusPct: 10,
    supplyBonusPct: 10,
    speedBonusPct: 2,
  },
  {
    id: 'caesar',
    name: 'Julius Caesar',
    era: '100–44 SM',
    principle: 'Kecepatan & Benteng Lapangan',
    quote: '“Veni, vidi, vici — kecepatan mematahkan persiapan lawan.”',
    bonusSummary: '+14% Pertahanan Benteng · +12% Kecepatan Kampanye',
    attackBonusPct: 6,
    defenseBonusPct: 14,
    supplyBonusPct: 8,
    speedBonusPct: 12,
  },
];

export function pickContextualStrategistAdvice(snapshot: GameSnapshot): {
  strategist: StrategistDoctrineDef;
  advice: string;
} {
  if (snapshot.activeWars.length >= 2) {
    return {
      strategist: STRATEGIST_DOCTRINES[0],
      advice: 'Kamu menghadapi multi-front. Pisahkan korps dan kalahkan lawan paling lemah lebih dulu (defeat in detail).',
    };
  }
  if ((snapshot.inflationPct ?? 0) > 12 || (snapshot.supplyChain?.energyBalancePct ?? 100) < 75) {
    return {
      strategist: STRATEGIST_DOCTRINES[1],
      advice: 'Logistik dan ekonomi mulai tertekan. Hindari perang besar sampai suplai pangan & energi pulih.',
    };
  }
  if (snapshot.warExhaustion >= 35) {
    return {
      strategist: STRATEGIST_DOCTRINES[3],
      advice: 'Kelelahan perang tinggi. Segera capai tujuan politik utama lewat meja damai sebelum rakyat bergejolak.',
    };
  }
  if (snapshot.aggressiveExpansion >= 35) {
    return {
      strategist: STRATEGIST_DOCTRINES[4],
      advice: 'AE tinggi memicu koalisi musuh. Perkuat benteng perbatasan dan gunakan diplomasi untuk meredam ketegangan.',
    };
  }
  return {
    strategist: STRATEGIST_DOCTRINES[2],
    advice: 'Gunakan sayap & pengepungan ganda dari dua sisi provinsi untuk meruntuhkan benteng lawan lebih cepat.',
  };
}

/* ============================================================
 * D. SYARAT ERA & EKSKLUSIVITAS GEOGRAFIS BANGUNAN
 * ============================================================ */
export interface BuildingEraGeoRule {
  minEra: HistoricalEraId;
  coastalOnly?: boolean;
  mountainOnly?: boolean;
  desertOrCoastOnly?: boolean;
  fertileOnly?: boolean;
  historicalName: string;
  geoLabel: string;
}

const ERA_ORDER: Record<HistoricalEraId, number> = {
  medieval: 0,
  renaissance: 1,
  enlightenment: 2,
  industrial: 3,
  modern: 4,
  information: 5,
};

export const BUILDING_ERA_GEO_RULES: Partial<Record<BuildingType, BuildingEraGeoRule>> = {
  city: { minEra: 'medieval', historicalName: 'Kota / Kastil', geoLabel: 'Semua daratan' },
  farm: { minEra: 'medieval', historicalName: 'Pertanian Subur', geoLabel: 'Lembah / dataran subur' },
  granary: { minEra: 'medieval', historicalName: 'Lumbung Pangan', geoLabel: 'Semua daratan' },
  market: { minEra: 'medieval', historicalName: 'Pasar & Gilda', geoLabel: 'Semua daratan' },
  port: { minEra: 'medieval', coastalOnly: true, historicalName: 'Pelabuhan Dagang', geoLabel: 'Eksklusif pesisir' },
  barracks: { minEra: 'medieval', historicalName: 'Barak & Pandai Besi', geoLabel: 'Semua daratan' },
  defense: { minEra: 'medieval', historicalName: 'Kastil / Benteng Batu', geoLabel: 'Semua daratan' },
  monument: { minEra: 'medieval', historicalName: 'Katedral / Masjid / Kuil', geoLabel: 'Semua daratan' },
  embassy: { minEra: 'renaissance', historicalName: 'Kedutaan & Hub Diplomasi', geoLabel: 'Semua daratan' },
  university: { minEra: 'renaissance', historicalName: 'Universitas & Akademi', geoLabel: 'Semua daratan' },
  academy: { minEra: 'medieval', historicalName: 'Akademi Militer & Ksatria', geoLabel: 'Semua daratan' },
  shipyard: { minEra: 'renaissance', coastalOnly: true, historicalName: 'Galangan Kapal Laut Dalam', geoLabel: 'Eksklusif pesisir' },
  bank: { minEra: 'renaissance', historicalName: 'Bank & Rumah Koin', geoLabel: 'Semua daratan' },
  court: { minEra: 'enlightenment', historicalName: 'Gedung Pengadilan & Birokrasi', geoLabel: 'Semua daratan' },
  factory: { minEra: 'industrial', historicalName: 'Pabrik Baja & Manufaktur', geoLabel: 'Semua daratan' },
  logistics: { minEra: 'industrial', historicalName: 'Rel Kereta & Depo Logistik', geoLabel: 'Semua daratan' },
  refinery: { minEra: 'industrial', desertOrCoastOnly: true, historicalName: 'Kilang Minyak & Energi', geoLabel: 'Eksklusif gurun/pesisir' },
  hospital: { minEra: 'industrial', historicalName: 'Rumah Sakit Umum', geoLabel: 'Semua daratan' },
  powerplant: { minEra: 'modern', historicalName: 'Pembangkit Listrik', geoLabel: 'Semua daratan' },
  airbase: { minEra: 'modern', historicalName: 'Bandara & Pangkalan Udara', geoLabel: 'Semua daratan' },
  bunker: { minEra: 'modern', historicalName: 'Bunker Beton', geoLabel: 'Semua daratan' },
  artillery: { minEra: 'renaissance', historicalName: 'Baterai Meriam / Artileri', geoLabel: 'Semua daratan' },
  arsenal: { minEra: 'industrial', historicalName: 'Arsenal Senjata & Amunisi', geoLabel: 'Semua daratan' },
  radar: { minEra: 'modern', historicalName: 'Stasiun Radar', geoLabel: 'Semua daratan' },
  sam: { minEra: 'modern', historicalName: 'Pertahanan Rudal (SAM)', geoLabel: 'Semua daratan' },
  silo: { minEra: 'modern', historicalName: 'Silo Rudal Strategis', geoLabel: 'Semua daratan' },
  spy_hq: { minEra: 'enlightenment', historicalName: 'Markas Intelijen', geoLabel: 'Semua daratan' },
  intel: { minEra: 'information', historicalName: 'Pusat Riset & Siber', geoLabel: 'Semua daratan' },
};

export function checkBuildingEligibility(params: {
  type: BuildingType;
  currentEra: HistoricalEraId;
  isCoastal: boolean;
  biome: BiomeType;
  terrain: TerrainType;
  resource: ResourceType;
}): { ok: boolean; reason?: string; rule?: BuildingEraGeoRule } {
  const rule = BUILDING_ERA_GEO_RULES[params.type];
  if (!rule) return { ok: true };
  if (ERA_ORDER[params.currentEra] < ERA_ORDER[rule.minEra]) {
    const targetEra = HISTORICAL_ERAS.find((e) => e.id === rule.minEra);
    return {
      ok: false,
      reason: `Terkunci — butuh ${targetEra?.name ?? rule.minEra} (${targetEra?.yearRange ?? ''})`,
      rule,
    };
  }
  if (rule.coastalOnly && !params.isCoastal) {
    return { ok: false, reason: 'Butuh wilayah pesisir/pantai', rule };
  }
  if (
    rule.mountainOnly &&
    params.terrain !== TerrainType.Mountain &&
    params.terrain !== TerrainType.Highlands &&
    params.resource !== ResourceType.Minerals &&
    params.resource !== ResourceType.Energy
  ) {
    return { ok: false, reason: 'Eksklusif wilayah pegunungan atau tambang mineral', rule };
  }
  if (
    rule.desertOrCoastOnly &&
    !params.isCoastal &&
    params.biome !== BiomeType.Desert &&
    params.resource !== ResourceType.Energy
  ) {
    return { ok: false, reason: 'Eksklusif gurun, pesisir, atau sumber energi', rule };
  }
  return { ok: true, rule };
}

/* ============================================================
 * E. DEMOGRAFI & TENAGA KERJA PER PROVINSI
 * ============================================================ */
export interface ProvinceDemographics {
  totalPopulation: number;
  growthPct: number;
  urbanizationPct: number;
  laborForce: number;
  agriWorkers: number;
  industryWorkers: number;
  serviceWorkers: number;
  unemployed: number;
  recruitedSoldiers: number;
  taxPenaltyFromDraftPct: number;
  literacyPct: number;
  healthPct: number;
  approvalPct: number;
  stabilityPct: number;
  majorityCulture: string;
  minorityCulture: string;
  majorityReligion: string;
  minorityReligion: string;
}

const CULTURES = ['Nusantara', 'Jawa', 'Melayu', 'Eropa Barat', 'Slavia', 'Arab-Maghribi', 'Persia', 'Han', 'Yamato', 'Andes', 'Nordik'];
const RELIGIONS = ['Islam', 'Kristen', 'Hindu-Buddha', 'Konfusian', 'Ortodoks', 'Kepercayaan Lokal'];

export function computeProvinceDemographics(params: {
  province: ProvinceInfo;
  ownerName: string;
  era: HistoricalEraId;
  nationTroopRatio: number; // 0..1
  taxPolicy: TaxPolicy;
  inflationPct: number;
}): ProvinceDemographics {
  const p = params.province;
  const total = Math.max(500, Math.round(p.population));
  const eraIdx = ERA_ORDER[params.era];
  const hasUni = p.provinceBuildings.includes('university');
  const hasHosp = p.provinceBuildings.includes('hospital');
  const hasFact = p.provinceBuildings.includes('factory');
  const hasCity = p.provinceBuildings.includes('city');
  const hasFarm = p.provinceBuildings.includes('farm') || p.provinceBuildings.includes('granary');
  const hasMarket = p.provinceBuildings.includes('market') || p.provinceBuildings.includes('bank');

  const urbanizationPct = Math.max(
    6,
    Math.min(92, Math.round(10 + eraIdx * 9 + p.economyLevel * 6 + (hasCity ? 14 : 0) + (hasFact ? 10 : 0)))
  );
  const growthPct = Number(
    Math.max(-1.2, Math.min(4.8, 0.8 + (hasFarm ? 0.9 : 0) + (hasHosp ? 0.7 : 0) + (p.seasonalModPct / 100) - p.unrestPct * 0.025)).toFixed(2)
  );

  const laborForce = Math.round(total * 0.62);
  const recruitedSoldiers = Math.round(laborForce * Math.min(0.45, Math.max(0.03, params.nationTroopRatio * 0.52)));
  const civilianLabor = Math.max(100, laborForce - recruitedSoldiers);
  const unemploymentRate = Math.max(
    0.02,
    Math.min(0.32, 0.09 + params.inflationPct * 0.004 - p.economyLevel * 0.015 - (hasFact ? 0.025 : 0) + (p.unrestPct * 0.002))
  );
  const unemployed = Math.round(civilianLabor * unemploymentRate);
  const employed = Math.max(0, civilianLabor - unemployed);

  const indShare = Math.min(0.48, 0.06 + eraIdx * 0.06 + (hasFact ? 0.16 : 0));
  const srvShare = Math.min(0.5, 0.08 + eraIdx * 0.065 + (hasMarket ? 0.14 : 0) + (hasUni ? 0.08 : 0));
  const agriShare = Math.max(0.12, 1 - indShare - srvShare);
  const sumShare = agriShare + indShare + srvShare;

  const agriWorkers = Math.round((employed * agriShare) / sumShare);
  const industryWorkers = Math.round((employed * indShare) / sumShare);
  const serviceWorkers = Math.max(0, employed - agriWorkers - industryWorkers);

  const taxPenaltyFromDraftPct = Math.round((recruitedSoldiers / Math.max(1, laborForce)) * 65);
  const literacyPct = Math.max(
    8,
    Math.min(99, Math.round(14 + eraIdx * 13 + (hasUni ? 18 : 0) + p.economyLevel * 3))
  );
  const healthPct = Math.max(
    18,
    Math.min(98, Math.round(28 + eraIdx * 10 + (hasHosp ? 22 : 0) + (hasFarm ? 6 : 0) - p.unrestPct * 0.25))
  );
  const taxMod = params.taxPolicy === 'low' ? 8 : params.taxPolicy === 'high' ? -12 : 0;
  const approvalPct = Math.max(
    5,
    Math.min(100, Math.round(p.assimilatedPct * 0.48 + 44 + taxMod - p.unrestPct * 0.55 - params.inflationPct * 0.6))
  );
  const stabilityPct = Math.max(5, Math.min(100, Math.round(100 - p.unrestPct * 0.9)));

  const majorityCulture = p.assimilatedPct >= 65 ? params.ownerName : CULTURES[p.id % CULTURES.length];
  const minorityCulture = CULTURES[(p.id + 3) % CULTURES.length];
  const majorityReligion = RELIGIONS[p.id % RELIGIONS.length];
  const minorityReligion = RELIGIONS[(p.id + 2) % RELIGIONS.length];

  return {
    totalPopulation: total,
    growthPct,
    urbanizationPct,
    laborForce,
    agriWorkers,
    industryWorkers,
    serviceWorkers,
    unemployed,
    recruitedSoldiers,
    taxPenaltyFromDraftPct,
    literacyPct,
    healthPct,
    approvalPct,
    stabilityPct,
    majorityCulture,
    minorityCulture,
    majorityReligion,
    minorityReligion,
  };
}

/* ============================================================
 * F. 12 SISTEM PEMERINTAHAN SEJARAH & 5 FAKSI
 * ============================================================ */
export type HistoricalGovId =
  | 'feudalism'
  | 'absolute_monarchy'
  | 'constitutional_monarchy'
  | 'caliphate_sultanate'
  | 'republic'
  | 'aristocracy'
  | 'theocracy'
  | 'junta'
  | 'totalitarian'
  | 'socialism'
  | 'confederation'
  | 'technocracy';

export type FactionId = 'nobles' | 'military' | 'workers' | 'clergy' | 'bourgeoisie';

export const FACTION_LABELS: Record<FactionId, string> = {
  nobles: 'Bangsawan',
  military: 'Militer',
  workers: 'Buruh / Rakyat',
  clergy: 'Kaum Agamawan',
  bourgeoisie: 'Pedagang / Kelas Menengah',
};

export interface HistoricalGovDef {
  id: HistoricalGovId;
  mappedCoreType: GovernmentType;
  name: string;
  shortName: string;
  minEra: HistoricalEraId;
  strengths: string;
  weaknesses: string;
  preferredFactions: FactionId[];
  opposedFactions: FactionId[];
  ideologyGroup: 'monarchic' | 'democratic' | 'authoritarian' | 'socialist' | 'religious';
  switchCost: number;
}

export const HISTORICAL_GOV_DEFS: HistoricalGovDef[] = [
  {
    id: 'feudalism',
    mappedCoreType: 'monarchy',
    name: 'Feodalisme',
    shortName: 'Feodal',
    minEra: 'medieval',
    strengths: '+12% pertahanan lokal & biaya birokrasi rendah',
    weaknesses: '-12% pajak pusat & lambat riset',
    preferredFactions: ['nobles', 'clergy'],
    opposedFactions: ['workers', 'bourgeoisie'],
    ideologyGroup: 'monarchic',
    switchCost: 25_000,
  },
  {
    id: 'caliphate_sultanate',
    mappedCoreType: 'monarchy',
    name: 'Kesultanan / Khilafah',
    shortName: 'Kesultanan',
    minEra: 'medieval',
    strengths: '+12% stabilitas & +15% dagang maritim',
    weaknesses: 'Sensitif terhadap ketimpangan faksi agama/pedagang',
    preferredFactions: ['clergy', 'bourgeoisie'],
    opposedFactions: ['workers'],
    ideologyGroup: 'religious',
    switchCost: 30_000,
  },
  {
    id: 'aristocracy',
    mappedCoreType: 'monarchy',
    name: 'Aristokrasi / Oligarki',
    shortName: 'Aristokrasi',
    minEra: 'medieval',
    strengths: '+16% emas perdagangan & pengaruh diplomatik',
    weaknesses: '-10 opini publik kelas pekerja',
    preferredFactions: ['nobles', 'bourgeoisie'],
    opposedFactions: ['workers'],
    ideologyGroup: 'monarchic',
    switchCost: 32_000,
  },
  {
    id: 'theocracy',
    mappedCoreType: 'monarchy',
    name: 'Teokrasi',
    shortName: 'Teokrasi',
    minEra: 'medieval',
    strengths: '+18% moral pasukan & peredam kerusuhan budaya',
    weaknesses: '-14% laju riset sekuler',
    preferredFactions: ['clergy'],
    opposedFactions: ['bourgeoisie'],
    ideologyGroup: 'religious',
    switchCost: 35_000,
  },
  {
    id: 'absolute_monarchy',
    mappedCoreType: 'empire',
    name: 'Monarki Absolut',
    shortName: 'Absolut',
    minEra: 'renaissance',
    strengths: '+14% pajak pusat & +12% rekrutmen cepat',
    weaknesses: 'Rentan revolusi jika pajak/utang tinggi',
    preferredFactions: ['nobles', 'military'],
    opposedFactions: ['workers', 'bourgeoisie'],
    ideologyGroup: 'monarchic',
    switchCost: 40_000,
  },
  {
    id: 'constitutional_monarchy',
    mappedCoreType: 'republic',
    name: 'Monarki Konstitusional',
    shortName: 'Konstitusional',
    minEra: 'enlightenment',
    strengths: '+14% ekonomi & stabilitas transisi tinggi',
    weaknesses: '-6% mobilisasi darurat cepat',
    preferredFactions: ['bourgeoisie', 'nobles'],
    opposedFactions: [],
    ideologyGroup: 'democratic',
    switchCost: 42_000,
  },
  {
    id: 'republic',
    mappedCoreType: 'republic',
    name: 'Republik Demokratis',
    shortName: 'Republik',
    minEra: 'enlightenment',
    strengths: '+16% riset, +15% pajak & +10 opini rakyat',
    weaknesses: 'Pemilu/opini membatasi pajak perang tinggi',
    preferredFactions: ['bourgeoisie', 'workers'],
    opposedFactions: ['nobles'],
    ideologyGroup: 'democratic',
    switchCost: 45_000,
  },
  {
    id: 'junta',
    mappedCoreType: 'junta',
    name: 'Junta / Kediktatoran Militer',
    shortName: 'Junta',
    minEra: 'enlightenment',
    strengths: '+22% rekrutmen & +16% daya serbu',
    weaknesses: '-12% riset & -14 opini publik',
    preferredFactions: ['military'],
    opposedFactions: ['workers', 'bourgeoisie'],
    ideologyGroup: 'authoritarian',
    switchCost: 42_000,
  },
  {
    id: 'socialism',
    mappedCoreType: 'empire',
    name: 'Sosialisme / Ekonomi Terencana',
    shortName: 'Sosialis',
    minEra: 'industrial',
    strengths: '+20% produksi industri & +12 kepuasan buruh',
    weaknesses: '-15% dagang swasta & gesekan pedagang',
    preferredFactions: ['workers'],
    opposedFactions: ['nobles', 'bourgeoisie'],
    ideologyGroup: 'socialist',
    switchCost: 48_000,
  },
  {
    id: 'totalitarian',
    mappedCoreType: 'junta',
    name: 'Totaliter / Fasisme',
    shortName: 'Totaliter',
    minEra: 'modern',
    strengths: '+26% mobilisasi & +18% serangan total',
    weaknesses: 'AE melonjak & risiko koalisi/kudeta tinggi',
    preferredFactions: ['military'],
    opposedFactions: ['workers', 'clergy', 'bourgeoisie'],
    ideologyGroup: 'authoritarian',
    switchCost: 52_000,
  },
  {
    id: 'confederation',
    mappedCoreType: 'republic',
    name: 'Konfederasi / Anarkisme',
    shortName: 'Konfederasi',
    minEra: 'industrial',
    strengths: '-35% kerusuhan separatis & otonomi penuh',
    weaknesses: '-18% kontrol pajak & koordinasi perang pusat',
    preferredFactions: ['workers', 'bourgeoisie'],
    opposedFactions: ['military', 'nobles'],
    ideologyGroup: 'socialist',
    switchCost: 44_000,
  },
  {
    id: 'technocracy',
    mappedCoreType: 'technocracy',
    name: 'Teknokrasi',
    shortName: 'Teknokrasi',
    minEra: 'information',
    strengths: '+38% poin riset (RP) & +16% efisiensi logistik',
    weaknesses: 'Kurang didukung faksi tradisionalis',
    preferredFactions: ['bourgeoisie', 'military'],
    opposedFactions: ['clergy', 'nobles'],
    ideologyGroup: 'democratic',
    switchCost: 55_000,
  },
];

export interface GovTransitionImpact {
  transitionSec: number;
  stabilityPenalty: number;
  approvalPenalty: number;
  coupRiskPct: number;
  backlashFactions: string[];
  warning: string;
}

export function computeGovTransitionImpact(
  fromId: HistoricalGovId,
  toId: HistoricalGovId,
  currentStability: number
): GovTransitionImpact {
  const fromDef = HISTORICAL_GOV_DEFS.find((g) => g.id === fromId) ?? HISTORICAL_GOV_DEFS[0];
  const toDef = HISTORICAL_GOV_DEFS.find((g) => g.id === toId) ?? HISTORICAL_GOV_DEFS[0];
  if (fromId === toId) {
    return { transitionSec: 0, stabilityPenalty: 0, approvalPenalty: 0, coupRiskPct: 0, backlashFactions: [], warning: 'Sudah aktif.' };
  }
  const radicalShift = fromDef.ideologyGroup !== toDef.ideologyGroup;
  const stabilityPenalty = radicalShift ? 22 : 10;
  const approvalPenalty = radicalShift ? 16 : 6;
  const coupRiskPct = Math.min(82, Math.max(8, Math.round((radicalShift ? 34 : 12) + Math.max(0, 65 - currentStability) * 0.7)));
  const backlashFactions = toDef.opposedFactions.map((f) => FACTION_LABELS[f]);
  const warning = radicalShift
    ? `Transisi radikal ${fromDef.name} → ${toDef.name}! Potensi protes besar & kudeta ${coupRiskPct}%.`
    : `Transisi moderat ke ${toDef.name} (-${stabilityPenalty} stabilitas sementara).`;
  return {
    transitionSec: radicalShift ? 45 : 22,
    stabilityPenalty,
    approvalPenalty,
    coupRiskPct,
    backlashFactions,
    warning,
  };
}

/* ============================================================
 * G. REVOLUSI BESAR & KRISIS SEJARAH
 * ============================================================ */
export interface RevolutionTemplate {
  id: 'french_revolution' | 'russian_civil_war' | 'protestant_reformation' | 'labor_uprising' | 'independence_war';
  name: string;
  ideology: string;
  factionName: string;
  historicalRef: string;
  triggerLabel: string;
  minEra: HistoricalEraId;
}

export const REVOLUTION_TEMPLATES: RevolutionTemplate[] = [
  {
    id: 'french_revolution',
    name: 'Revolusi Rakyat & Konstitusi',
    ideology: 'Republikan Radikal',
    factionName: 'Front Republiken',
    historicalRef: 'Revolusi Prancis (1789)',
    triggerLabel: 'Pajak tinggi, kelaparan pangan & monarki absolut.',
    minEra: 'enlightenment',
  },
  {
    id: 'russian_civil_war',
    name: 'Perang Sipil Kaum Revolusioner',
    ideology: 'Sosialis / Dewan Buruh',
    factionName: 'Tentara Dewan Rakyat',
    historicalRef: 'Perang Sipil Rusia (1917)',
    triggerLabel: 'Kelelahan perang ekstrem, inflasi & kekalahan beruntun.',
    minEra: 'industrial',
  },
  {
    id: 'protestant_reformation',
    name: 'Reformasi Agama & Skisma',
    ideology: 'Reformis Keagamaan',
    factionName: 'Liga Reformasi',
    historicalRef: 'Reformasi Protestan (1517)',
    triggerLabel: 'Penindasan budaya/agama & kerusuhan provinsi tinggi.',
    minEra: 'medieval',
  },
  {
    id: 'labor_uprising',
    name: 'Revolusi Buruh Industri',
    ideology: 'Serikat Buruh',
    factionName: 'Komune Pekerja',
    historicalRef: 'Revolusi 1848 & Komune Paris',
    triggerLabel: 'Pengangguran tinggi, pemogokan & inflasi parah.',
    minEra: 'industrial',
  },
  {
    id: 'independence_war',
    name: 'Perang Kemerdekaan Wilayah',
    ideology: 'Nasionalis Separatis',
    factionName: 'Gerakan Kemerdekaan',
    historicalRef: 'Perang Kemerdekaan Koloni (1776)',
    triggerLabel: 'Asimilasi rendah, upeti berat & utang negara.',
    minEra: 'medieval',
  },
];

export interface RevolutionRiskResult {
  riskPct: number;
  status: 'Aman' | 'Tegang' | 'Rawan' | 'Kritis';
  likelyTemplate: RevolutionTemplate;
  factors: string[];
}

export function evaluateRevolutionRisk(params: {
  era: HistoricalEraId;
  stability: number;
  publicApproval: number;
  inflationPct: number;
  warExhaustion: number;
  foodBalancePct: number;
  debtRatio: number;
  taxPolicy: TaxPolicy;
  govTransitionActive: boolean;
  hasStrike: boolean;
}): RevolutionRiskResult {
  let risk = 0;
  const factors: string[] = [];
  if (params.stability < 55) {
    risk += (55 - params.stability) * 0.85;
    factors.push('Stabilitas rendah');
  }
  if (params.publicApproval < 50) {
    risk += (50 - params.publicApproval) * 0.7;
    factors.push('Opini publik buruk');
  }
  if (params.inflationPct >= 12) {
    risk += Math.min(28, (params.inflationPct - 10) * 1.4);
    factors.push(`Inflasi tinggi (${Math.round(params.inflationPct)}%)`);
  }
  if (params.foodBalancePct < 75) {
    risk += (75 - params.foodBalancePct) * 0.5;
    factors.push('Defisit pangan');
  }
  if (params.debtRatio > 0.6) {
    risk += (params.debtRatio - 0.6) * 35;
    factors.push('Beban utang berat');
  }
  if (params.warExhaustion > 30) {
    risk += (params.warExhaustion - 30) * 0.65;
    factors.push(`Kelelahan perang (${Math.round(params.warExhaustion)}%)`);
  }
  if (params.taxPolicy === 'high') {
    risk += 10;
    factors.push('Pajak mencekik');
  }
  if (params.govTransitionActive) {
    risk += 16;
    factors.push('Transisi pemerintahan');
  }
  if (params.hasStrike) {
    risk += 14;
    factors.push('Pemogokan aktif');
  }

  const riskPct = Math.max(0, Math.min(99, Math.round(risk)));
  const status = riskPct >= 70 ? 'Kritis' : riskPct >= 45 ? 'Rawan' : riskPct >= 22 ? 'Tegang' : 'Aman';
  const eligible = REVOLUTION_TEMPLATES.filter((t) => ERA_ORDER[params.era] >= ERA_ORDER[t.minEra]);
  let likelyTemplate = eligible[0] ?? REVOLUTION_TEMPLATES[2];
  if (params.warExhaustion >= 40 && eligible.some((t) => t.id === 'russian_civil_war')) {
    likelyTemplate = REVOLUTION_TEMPLATES[1];
  } else if (params.foodBalancePct < 75 && eligible.some((t) => t.id === 'french_revolution')) {
    likelyTemplate = REVOLUTION_TEMPLATES[0];
  } else if (params.hasStrike && eligible.some((t) => t.id === 'labor_uprising')) {
    likelyTemplate = REVOLUTION_TEMPLATES[3];
  }

  return { riskPct, status, likelyTemplate, factors };
}

/* ============================================================
 * A.5 LEGENDA WARNA MODE PETA (SDA, DIP, EKO, MSM)
 * ============================================================ */
export interface FactionStatusItem {
  id: FactionId;
  label: string;
  loyaltyPct: number;
  influencePct: number;
  preferred: boolean;
  opposed: boolean;
}

export function computeFactionStatus(params: {
  govId: HistoricalGovId;
  taxPolicy: TaxPolicy;
  stability: number;
  publicApproval: number;
  inflationPct: number;
  warExhaustion: number;
}): FactionStatusItem[] {
  const gov = HISTORICAL_GOV_DEFS.find((g) => g.id === params.govId) ?? HISTORICAL_GOV_DEFS[0];
  const base = params.stability * 0.45 + params.publicApproval * 0.45;
  const ids: FactionId[] = ['nobles', 'military', 'workers', 'clergy', 'bourgeoisie'];

  const raw = ids.map((id) => {
    const preferred = gov.preferredFactions.includes(id);
    const opposed = gov.opposedFactions.includes(id);
    let loyalty = base + (preferred ? 16 : 0) - (opposed ? 18 : 0);
    let influence = preferred ? 32 : opposed ? 10 : 18;

    if (id === 'workers') {
      loyalty += params.taxPolicy === 'low' ? 12 : params.taxPolicy === 'high' ? -16 : 0;
      loyalty -= Math.max(0, params.inflationPct - 4) * 2.2;
      loyalty -= params.warExhaustion * 0.25;
      if (params.govId === 'socialism') influence += 18;
    } else if (id === 'military') {
      loyalty += params.warExhaustion < 35 ? 6 : -10;
      if (params.govId === 'junta' || params.govId === 'totalitarian') influence += 20;
    } else if (id === 'bourgeoisie') {
      loyalty += params.taxPolicy === 'low' ? 10 : params.taxPolicy === 'high' ? -10 : 4;
      loyalty -= Math.max(0, params.inflationPct - 6) * 2.5;
      if (params.govId === 'aristocracy' || params.govId === 'republic') influence += 16;
    } else if (id === 'clergy') {
      if (params.govId === 'theocracy' || params.govId === 'caliphate_sultanate') influence += 20;
    } else if (id === 'nobles') {
      if (params.govId === 'feudalism' || params.govId === 'absolute_monarchy') influence += 20;
    }

    return {
      id,
      label: FACTION_LABELS[id],
      loyaltyPct: Math.max(0, Math.min(100, Math.round(loyalty))),
      rawInf: Math.max(5, Math.min(60, influence)),
      preferred,
      opposed,
    };
  });

  const totalRaw = raw.reduce((s, r) => s + r.rawInf, 0) || 1;
  return raw.map(({ rawInf, ...rest }) => ({
    ...rest,
    influencePct: Math.round((rawInf / totalRaw) * 100),
  }));
}

export function getDoctrineStrategistQuote(
  doctrine: 'balanced' | 'blitzkrieg' | 'trench' | 'attrition'
): { name: string; quote: string; tip: string } {
  switch (doctrine) {
    case 'blitzkrieg':
      return {
        name: 'Napoleon Bonaparte',
        quote: 'Kecepatan adalah jiwa perang; pecah kekuatan lawan lalu kalahkan satu per satu.',
        tip: 'Ideal untuk terobosan cepat sebelum musuh sempat memobilisasi cadangan.',
      };
    case 'trench':
      return {
        name: 'Julius Caesar',
        quote: 'Benteng lapangan yang kokoh mengubah jumlah kecil menjadi perisai yang tak tertembus.',
        tip: 'Gunakan di pegunungan & perbatasan sempit sambil memulihkan stabilitas.',
      };
    case 'attrition':
      return {
        name: 'Sun Tzu',
        quote: 'Kemenangan tertinggi diraih dengan memutus logistik dan kehendak bertempur lawan.',
        tip: 'Efektif melawan negara besar yang mengandalkan rantai pasok panjang.',
      };
    default:
      return {
        name: 'Carl von Clausewitz',
        quote: 'Perang adalah lanjutan politik dengan sarana lain; serang pusat gravitasi musuh.',
        tip: 'Padukan serangan terukur, diplomasi, dan daya tahan ekonomi nasional.',
      };
  }
}

export interface OverlayLegendItem {
  label: string;
  color: string;
}

export const MAP_OVERLAY_LEGENDS: Record<string, { title: string; items: OverlayLegendItem[] }> = {
  resource: {
    title: 'Legenda SDA',
    items: [
      { label: 'Tanah Vulkanik', color: '#a3e635' },
      { label: 'Energi (Minyak/Batu Bara)', color: '#fb923c' },
      { label: 'Mineral & Emas', color: '#fbbf24' },
      { label: 'Rempah & Kayu', color: '#34d399' },
      { label: 'Selat Dagang Emas', color: '#22d3ee' },
      { label: 'Subur / Hutan (Netral)', color: '#2e5c3a' },
      { label: 'Gunung / Tundra / Tandus', color: '#6b7280' },
    ],
  },
  diplomatic: {
    title: 'Legenda DIP',
    items: [
      { label: 'Negaramu', color: '#38bdf8' },
      { label: 'Negara Boneka', color: '#a855f7' },
      { label: 'Sekutu', color: '#22c55e' },
      { label: 'Pakta Dagang', color: '#14b8a6' },
      { label: 'Perang / Musuh', color: '#ef4444' },
      { label: 'Netral', color: '#94a3b8' },
    ],
  },
  development: {
    title: 'Legenda EKO',
    items: [
      { label: 'Makmur / Tinggi', color: '#10b981' },
      { label: 'Berkembang', color: '#84cc16' },
      { label: 'Menengah', color: '#eab308' },
      { label: 'Rendah / Miskin', color: '#dc2626' },
    ],
  },
  season: {
    title: 'Legenda MSM',
    items: [
      { label: 'Subur / Panen', color: '#22c55e' },
      { label: 'Normal', color: '#94a3b8' },
      { label: 'Kering / Panas', color: '#f59e0b' },
      { label: 'Beku / Attrition', color: '#bae6fd' },
    ],
  },
};
