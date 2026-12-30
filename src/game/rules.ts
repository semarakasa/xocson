import type { FlagId } from './flags';
import { FLAG_DEFS } from './flags';
import {
  ActiveWorldEvent,
  AdvisorRole,
  AttackUnitMode,
  BiomeType,
  BuildingDef,
  BuildingType,
  DecreeId,
  Difficulty,
  EraStage,
  GeneralSpec,
  GovernmentType,
  IntelMetrics,
  LawCategory,
  LawDef,
  LegacyId,
  MapId,
  MilitaryDoctrine,
  NationColor,
  NationalLawId,
  NationTrait,
  NukeDef,
  NukeType,
  ResourceType,
  SeasonStage,
  TaxPolicy,
  TechId,
  TerrainType,
  VICTORY_LAND_PCT,
  VictoryMode,
} from './types';

export const NATION_PALETTE: NationColor[] = [
  { name: 'Biru Kobalt', hex: '#2563eb', rgb: [37, 99, 235], borderRgb: [15, 42, 118] },
  { name: 'Merah Kirmizi', hex: '#dc2626', rgb: [220, 38, 38], borderRgb: [118, 18, 18] },
  { name: 'Hijau Zamrud', hex: '#16a34a', rgb: [22, 163, 74], borderRgb: [12, 84, 38] },
  { name: 'Emas Amber', hex: '#d97706', rgb: [217, 119, 6], borderRgb: [115, 60, 4] },
  { name: 'Ungu Lembayung', hex: '#7c3aed', rgb: [124, 58, 237], borderRgb: [65, 25, 132] },
  { name: 'Hijau Toska', hex: '#0d9488', rgb: [13, 148, 136], borderRgb: [8, 78, 72] },
  { name: 'Merah Mawar', hex: '#e11d48', rgb: [225, 29, 72], borderRgb: [125, 14, 40] },
  { name: 'Biru Sian', hex: '#0284c7', rgb: [2, 132, 199], borderRgb: [4, 72, 112] },
  { name: 'Jingga', hex: '#ea580c', rgb: [234, 88, 12], borderRgb: [124, 44, 6] },
  { name: 'Hijau Limau', hex: '#65a30d', rgb: [101, 163, 13], borderRgb: [54, 88, 6] },
  { name: 'Biru Nila', hex: '#4f46e5', rgb: [79, 70, 229], borderRgb: [40, 34, 128] },
  { name: 'Magenta', hex: '#c026d3', rgb: [192, 38, 211], borderRgb: [102, 18, 115] },
  { name: 'Merah Marun', hex: '#9f1239', rgb: [159, 18, 57], borderRgb: [84, 8, 30] },
  { name: 'Zaitun', hex: '#4d7c0f', rgb: [77, 124, 15], borderRgb: [38, 64, 6] },
  { name: 'Abu Baja', hex: '#475569', rgb: [71, 85, 105], borderRgb: [32, 42, 54] },
  { name: 'Perunggu', hex: '#b45309', rgb: [180, 83, 9], borderRgb: [94, 42, 4] },
  { name: 'Pirus', hex: '#06b6d4', rgb: [6, 182, 212], borderRgb: [6, 98, 118] },
  { name: 'Koral', hex: '#f43f5e', rgb: [244, 63, 94], borderRgb: [136, 24, 48] },
  { name: 'Giok', hex: '#059669', rgb: [5, 150, 105], borderRgb: [4, 78, 56] },
  { name: 'Plum', hex: '#9333ea', rgb: [147, 51, 234], borderRgb: [78, 22, 128] },
  { name: 'Kuning Oker', hex: '#ca8a04', rgb: [202, 138, 4], borderRgb: [108, 72, 4] },
  { name: 'Merah Saga', hex: '#ef4444', rgb: [239, 68, 68], borderRgb: [130, 24, 24] },
  { name: 'Biru Kerajaan', hex: '#1d4ed8', rgb: [29, 78, 216], borderRgb: [14, 38, 115] },
  { name: 'Daun Sage', hex: '#15803d', rgb: [21, 128, 61], borderRgb: [10, 68, 32] },
];

export const PLAYER_RANDOM_NAMES = [
  'Kekaisaran Surya',
  'Federasi Atlantik',
  'Persemakmuran Nordik',
  'Kerajaan Aurelia',
  'Republik Pasifik',
  'Konfederasi Alpen',
  'Kekaisaran Majapahit',
  'Kesultanan Samudera',
  'Uni Valoria',
  'Kerajaan Drakonia',
  'Republik Aetheria',
  'Kekaisaran Eldoria',
  'Federasi Nusantara',
  'Imperium Mediterania',
  'Republik Kaledonia',
  'Dinasti Kartago',
  'Kerajaan Sriwijaya',
  'Uni Baltik',
  'Konfederasi Himalaya',
  'Republik Bintang Timur',
  'Kekaisaran Byzantium',
  'Federasi Zamrud',
  'Kerajaan Silvermoon',
  'Persemakmuran Barat',
  'Imperium Romawi Baru',
  'Kesultanan Utsmaniyah',
  'Khilafah Abbasiyah',
  'Kekaisaran Mongol',
  'Keshogunan Yamato',
  'Dinasti Ming Raya',
  'Republik Venesia',
  'Kerajaan Prusia',
  'Kekaisaran Inka',
  'Kekaisaran Aztek',
  'Federasi Nusantara Emas',
  'Republik Maritim Malaka',
  'Kerajaan Singhasari Agung',
  'Kesultanan Mataram Raya',
  'Persemakmuran Eropa Timur',
  'Konfederasi Andes',
  'Uni Sahel & Nil',
  'Republik Cakra Nusantara',
  'Imperium Garuda Sakti',
  'Kerajaan Aksum Purba',
  'Federasi Han Timur',
  'Kesultanan Mughal Raya',
  'Republik Konstitusi Kairo',
  'Kekaisaran Persia Agung',
];

export const CAPITAL_NAMES_BY_NATION: Record<string, string> = {
  // Player random names
  'Kekaisaran Surya': 'Suryapura',
  'Federasi Atlantik': 'Nova Atlantia',
  'Persemakmuran Nordik': 'Valhalla',
  'Kerajaan Aurelia': 'Aurelion',
  'Republik Pasifik': 'Pasifika',
  'Konfederasi Alpen': 'Helvetia',
  'Kekaisaran Majapahit': 'Trowulan',
  'Kesultanan Samudera': 'Pasai',
  'Uni Valoria': 'Valoris',
  'Kerajaan Drakonia': 'Drakenberg',
  'Republik Aetheria': 'Aetherion',
  'Kekaisaran Eldoria': 'Eldorath',
  'Federasi Nusantara': 'Jayakarta',
  'Imperium Mediterania': 'Kartago Baru',
  'Republik Kaledonia': 'Edinburg',
  'Dinasti Kartago': 'Kartago',
  'Kerajaan Sriwijaya': 'Palembang',
  'Uni Baltik': 'Riga',
  'Konfederasi Himalaya': 'Lhasa',
  'Republik Bintang Timur': 'Timuraya',
  'Kekaisaran Byzantium': 'Konstantinopel',
  'Federasi Zamrud': 'Zamrudia',
  'Kerajaan Silvermoon': 'Silveria',
  'Persemakmuran Barat': 'Weston',
  'Imperium Romawi Baru': 'Roma Nova',
  'Kesultanan Utsmaniyah': 'Kostantiniyye',
  'Khilafah Abbasiyah': 'Baghdad',
  'Kekaisaran Mongol': 'Karakorum',
  'Keshogunan Yamato': 'Kyoto',
  'Dinasti Ming Raya': 'Nanjing',
  'Republik Venesia': 'Venesia',
  'Kerajaan Prusia': 'Berlin',
  'Kekaisaran Inka': 'Cusco',
  'Kekaisaran Aztek': 'Tenochtitlan',
  'Federasi Nusantara Emas': 'Nusantara',
  'Republik Maritim Malaka': 'Malaka',
  'Kerajaan Singhasari Agung': 'Kutaraja',
  'Kesultanan Mataram Raya': 'Kotagede',
  'Persemakmuran Eropa Timur': 'Warsawa',
  'Konfederasi Andes': 'Quito',
  'Uni Sahel & Nil': 'Timbuktu',
  'Republik Cakra Nusantara': 'Surabaya',
  'Imperium Garuda Sakti': 'Nusantara',
  'Kerajaan Aksum Purba': 'Aksum',
  'Federasi Han Timur': 'Luoyang',
  'Kesultanan Mughal Raya': 'Agra',
  'Republik Konstitusi Kairo': 'Kairo',
  'Kekaisaran Persia Agung': 'Persepolis',

  // Bot nations
  'Majapahit': 'Trowulan',
  'Sriwijaya': 'Palembang',
  'Singhasari': 'Kutaraja',
  'Mataram': 'Kotagede',
  'Gowa': 'Somba Opu',
  'Ternate': 'Gamalama',
  'Aceh Darussalam': 'Banda Aceh',
  'Pajajaran': 'Pakuan',
  'Demak': 'Bintoro',
  'Kutai': 'Martapura',
  'Nusantara Raya': 'Nusantara',
  'Jepang': 'Tokyo',
  'Tiongkok': 'Beijing',
  'Korea': 'Seoul',
  'Ayutthaya': 'Ayutthaya',
  'Champa': 'Vijaya',
  'Dai Viet': 'Thang Long',
  'India': 'New Delhi',
  'Persia': 'Isfahan',
  'Turki': 'Ankara',
  'Mesir': 'Kairo',
  'Arabia': 'Riyadh',
  'Babilonia': 'Babilon',
  'Anatolia': 'Konya',
  'Jerman': 'Berlin',
  'Prancis': 'Paris',
  'Britania': 'London',
  'Spanyol': 'Madrid',
  'Portugal': 'Lisbon',
  'Italia': 'Roma',
  'Rusia': 'Moskow',
  'Polandia': 'Warsawa',
  'Swedia': 'Stockholm',
  'Norwegia': 'Oslo',
  'Finlandia': 'Helsinki',
  'Denmark': 'Kopenhagen',
  'Yunani': 'Athena',
  'Hungaria': 'Budapest',
  'Austria': 'Wina',
  'Swiss': 'Bern',
  'Belanda': 'Amsterdam',
  'Belgia': 'Brussel',
  'Rumania': 'Bukares',
  'Ukraina': 'Kyiv',
  'Kanada': 'Ottawa',
  'Meksiko': 'Tenochtitlan',
  'Brasil': 'Brasilia',
  'Argentina': 'Buenos Aires',
  'Patagonia': 'Ushuaia',
  'Inka': 'Cusco',
  'Aztek': 'Tenochtitlan',
  'Maya': 'Tikal',
  'Australia': 'Canberra',
  'Selandia Baru': 'Wellington',
  'Maroko': 'Rabat',
  'Etiopia': 'Addis Ababa',
  'Mali': 'Timbuktu',
  'Songhai': 'Gao',
  'Kongo': 'Mbanza',
  'Zulu': 'Ulundi',
  'Nubia': 'Meroe',
  'Kartago': 'Kartago',
  'Byzantium': 'Konstantinopel',
  'Prusia': 'Konigsberg',
  'Bavaria': 'Munchen',
  'Kastila': 'Toledo',
  'Aragon': 'Zaragoza',
  'Venesia': 'Venesia',
  'Bohemia': 'Praha',
  'Novgorod': 'Novgorod',
  'Moskow': 'Kremlin',
  'Khorasan': 'Nishapur',
  'Samarkand': 'Samarkand',
  'Mongolia': 'Karakorum',
  'Manchuria': 'Mukden',
  'Gandhara': 'Taxila',
  'Chola': 'Thanjavur',
  'Krakovia': 'Krakow',
  'Nordland': 'Nidaros',
  'Valoria': 'Valoria',
  'Aurelia': 'Aurelium',
  'Surya Raya': 'Suryakota',
  'Osteria': 'Osterberg',
  'Drakonia': 'Drakenhold',
  'Kaledonia': 'Stirling',
  'Zanzibar': 'Zanzibar',
  'Albaria': 'Alba',
  'Trebizond': 'Trabzon',
  'Vinland': 'Lanse',
  'Oseania': 'Suva',
  'Antilles': 'Havana',
  'Brunei': 'Bandar Seri',
  'Malaka': 'Malaka',
  'Siam': 'Bangkok',
  'Burma': 'Bagan',
  'Tibet': 'Lhasa',
  'Tidore': 'Soasio',
  'Banjar': 'Banjarmasin',
  'Banten': 'Surosowan',
  'Samudera Pasai': 'Pasai',
  'Tarumanegara': 'Sundapura',
  'Kalingga': 'Jepara',
  'Bali Aga': 'Klungkung',
  'Lombok': 'Mataram',
  'Makassar': 'Makassar',
  'Minangkabau': 'Pagaruyung',
  'Deli': 'Medan',
  'Palembang': 'Kuto Besak',
  'Cirebon': 'Kasepuhan',
  'Buton': 'Baubau',
  'Sunda Kelapa': 'Jayakarta',
  'Bone': 'Watampone',
  'Luwu': 'Palopo',
  'Pagaruyung': 'Batusangkar',
  'Siak': 'Sri Indrapura',
  'Riau Lingga': 'Tanjungpinang',
  'Sulu': 'Jolo',
  'Champa Utara': 'Indrapura',
  'Khmer': 'Angkor',
  'Pagan': 'Pagan',
  'Lan Xang': 'Luang Prabang',
  'Goryeo': 'Kaesong',
  'Joseon': 'Hanyang',
  'Silla': 'Gyeongju',
  'Yamato': 'Nara',
  'Kyushu': 'Fukuoka',
  'Hokkaido': 'Sapporo',
  'Okinawa': 'Shuri',
  'Qin': 'Xianyang',
  'Han': 'Chang\'an',
  'Tang': 'Chang\'an',
  'Ming': 'Nanjing',
  'Mughal': 'Agra',
  'Maurya': 'Pataliputra',
  'Gupta': 'Ujjain',
  'Maratha': 'Pune',
  'Vijayanagara': 'Hampi',
  'Bengal': 'Dhaka',
  'Punjab': 'Lahore',
  'Sindh': 'Karachi',
  'Kabul': 'Kabul',
  'Bukhara': 'Bukhara',
  'Khiva': 'Khiva',
  'Sogdia': 'Marakanda',
  'Parthia': 'Ctesiphon',
  'Assyria': 'Niniwe',
  'Sumeria': 'Ur',
  'Media': 'Ecbatana',
  'Armenia': 'Yerevan',
  'Georgia': 'Tbilisi',
  'Kappadokia': 'Caesarea',
  'Makedonia': 'Pella',
  'Sparta': 'Sparta',
  'Athena': 'Acropolis',
  'Kreta': 'Knossos',
  'Siprus': 'Nikosia',
  'Fenesia': 'Tirus',
  'Yudea': 'Yerusalem',
  'Nabatea': 'Petra',
  'Yaman': 'Sana\'a',
  'Oman': 'Muskat',
  'Hejaz': 'Makkah',
  'Najd': 'Diriyah',
  'Baghdad': 'Baghdad',
  'Damaskus': 'Damaskus',
  'Aleppo': 'Aleppo',
  'Kairo': 'Fustat',
  'Iskandaria': 'Iskandaria',
  'Kush': 'Napata',
  'Aksum': 'Aksum',
  'Ghana': 'Kumbi Saleh',
  'Kanem Bornu': 'Njimi',
  'Benin': 'Edo',
  'Oyo': 'Oyo-Ile',
  'Ashanti': 'Kumasi',
  'Kilwa': 'Kilwa Kisiwani',
  'Monomotapa': 'Zimbabwe',
  'Madagaskar': 'Antananarivo',
  'Kordoba': 'Kordoba',
  'Granada': 'Alhambra',
  'Navarra': 'Pamplona',
  'Galicia': 'Santiago',
  'Leon': 'Leon',
  'Katalonia': 'Barcelona',
  'Napoli': 'Napoli',
  'Sisilia': 'Palermo',
  'Milan': 'Milan',
  'Firenze': 'Firenze',
  'Genova': 'Genova',
  'Pisa': 'Pisa',
  'Savoia': 'Turin',
  'Normandia': 'Rouen',
  'Aquitania': 'Bordeaux',
  'Burgundia': 'Dijon',
  'Bretagne': 'Rennes',
  'Skotlandia': 'Edinburgh',
  'Irlandia': 'Dublin',
  'Wales': 'Cardiff',
  'Wessex': 'Winchester',
  'Mercia': 'Tamworth',
  'Northumbria': 'York',
  'Flanders': 'Brugge',
  'Brabant': 'Leuven',
  'Saxony': 'Dresden',
  'Brandenburg': 'Potsdam',
  'Hannover': 'Hannover',
  'Wurttemberg': 'Stuttgart',
  'Silesia': 'Wroclaw',
  'Moravia': 'Brno',
  'Lithuania': 'Vilnius',
  'Livonia': 'Tallinn',
  'Kiev': 'Kiev',
  'Kazan': 'Kazan',
  'Astrakhan': 'Astrakhan',
  'Siberia': 'Tobolsk',
  'Kamchatka': 'Petropavlovsk',
  'Alaska': 'Juneau',
  'Yukon': 'Dawson',
  'Quebec': 'Quebec',
  'Ontario': 'Toronto',
  'California': 'Sacramento',
  'Texas': 'Austin',
  'Louisiana': 'New Orleans',
  'Florida': 'Tallahassee',
  'Kuba': 'Havana',
  'Haiti': 'Port-au-Prince',
  'Jamaika': 'Kingston',
  'Kolombia': 'Bogota',
  'Venezuela': 'Caracas',
  'Ekuador': 'Quito',
  'Peru': 'Lima',
  'Bolivia': 'Sucre',
  'Chili': 'Santiago',
  'Uruguay': 'Montevideo',
  'Paraguay': 'Asuncion',
  'Tasmania': 'Hobart',
  'Papua': 'Jayapura',
  'Fiji': 'Suva',
  'Samoa': 'Apia',
  'Tonga': 'Nuku\'alofa',
  'Aetheria': 'Skyhaven',
  'Eldoria': 'Eldorion',
  'Avalon': 'Camelot',
  'Arcadia': 'Arcadis',
  'Hyperborea': 'Thule',
  'Valyria': 'Valyria',
  'Frostgard': 'Winterhold',
  'Stormhold': 'Stormkeep',
  'Solaria': 'Helios',
  'Silvermoon': 'Lunaris',
  'Drakenfeld': 'Drakenburg',
  'Atlantis': 'Poseidonis',
};

export function resolveCapitalName(nationName: string, idSeed = 1): string {
  const cleaned = nationName.trim();
  if (!cleaned) return 'Suryapura';
  if (CAPITAL_NAMES_BY_NATION[cleaned]) {
    return CAPITAL_NAMES_BY_NATION[cleaned];
  }
  const withoutNumeral = cleaned.replace(/\s+(II|III|IV|V|\d+)$/i, '').trim();
  if (CAPITAL_NAMES_BY_NATION[withoutNumeral]) {
    const suffixMatch = cleaned.match(/\s+(II|III|IV|V|\d+)$/i);
    return suffixMatch
      ? `${CAPITAL_NAMES_BY_NATION[withoutNumeral]} ${suffixMatch[1]}`
      : CAPITAL_NAMES_BY_NATION[withoutNumeral];
  }
  const stripped = withoutNumeral
    .replace(/^(Kekaisaran|Kerajaan|Republik|Federasi|Persemakmuran|Konfederasi|Kesultanan|Dinasti|Uni|Imperium)\s+/i, '')
    .trim();
  const baseWord = stripped.split(/\s+/)[0] || 'Pusat';
  const prefixes = ['Kota ', 'Pura ', 'Bandar ', 'Benteng '];
  if (baseWord.length >= 6) {
    return `${baseWord}pura`;
  }
  return `${prefixes[idSeed % prefixes.length]}${baseWord}`;
}

export function pickRandomPlayerIdentity(excludeName?: string): {
  playerName: string;
  playerCapitalName: string;
  playerColorIndex: number;
  playerFlagId: FlagId;
} {
  const candidates = excludeName
    ? PLAYER_RANDOM_NAMES.filter((n) => n !== excludeName)
    : PLAYER_RANDOM_NAMES;
  const pool = candidates.length > 0 ? candidates : PLAYER_RANDOM_NAMES;
  const name = pool[Math.floor(Math.random() * pool.length)];
  const colorIdx = Math.floor(Math.random() * 8);
  const flagDef = FLAG_DEFS[Math.floor(Math.random() * FLAG_DEFS.length)];
  return {
    playerName: name,
    playerCapitalName: resolveCapitalName(name),
    playerColorIndex: colorIdx,
    playerFlagId: flagDef.id,
  };
}

export const BOT_NATION_NAMES = [
  'Majapahit',
  'Sriwijaya',
  'Singhasari',
  'Mataram',
  'Gowa',
  'Ternate',
  'Aceh Darussalam',
  'Pajajaran',
  'Demak',
  'Kutai',
  'Nusantara Raya',
  'Jepang',
  'Tiongkok',
  'Korea',
  'Ayutthaya',
  'Champa',
  'Dai Viet',
  'India',
  'Persia',
  'Turki',
  'Mesir',
  'Arabia',
  'Babilonia',
  'Anatolia',
  'Jerman',
  'Prancis',
  'Britania',
  'Spanyol',
  'Portugal',
  'Italia',
  'Rusia',
  'Polandia',
  'Swedia',
  'Norwegia',
  'Finlandia',
  'Denmark',
  'Yunani',
  'Hungaria',
  'Austria',
  'Swiss',
  'Belanda',
  'Belgia',
  'Rumania',
  'Ukraina',
  'Kanada',
  'Meksiko',
  'Brasil',
  'Argentina',
  'Patagonia',
  'Inka',
  'Aztek',
  'Maya',
  'Australia',
  'Selandia Baru',
  'Maroko',
  'Etiopia',
  'Mali',
  'Songhai',
  'Kongo',
  'Zulu',
  'Nubia',
  'Kartago',
  'Byzantium',
  'Prusia',
  'Bavaria',
  'Kastila',
  'Aragon',
  'Venesia',
  'Bohemia',
  'Novgorod',
  'Moskow',
  'Khorasan',
  'Samarkand',
  'Mongolia',
  'Manchuria',
  'Gandhara',
  'Chola',
  'Krakovia',
  'Nordland',
  'Valoria',
  'Aurelia',
  'Surya Raya',
  'Osteria',
  'Drakonia',
  'Kaledonia',
  'Zanzibar',
  'Albaria',
  'Trebizond',
  'Vinland',
  'Oseania',
  'Antilles',
  'Brunei',
  'Malaka',
  'Siam',
  'Burma',
  'Tibet',
  'Tidore',
  'Banjar',
  'Banten',
  'Samudera Pasai',
  'Tarumanegara',
  'Kalingga',
  'Bali Aga',
  'Lombok',
  'Makassar',
  'Minangkabau',
  'Deli',
  'Palembang',
  'Cirebon',
  'Buton',
  'Sunda Kelapa',
  'Bone',
  'Luwu',
  'Pagaruyung',
  'Siak',
  'Riau Lingga',
  'Sulu',
  'Champa Utara',
  'Khmer',
  'Pagan',
  'Lan Xang',
  'Goryeo',
  'Joseon',
  'Silla',
  'Yamato',
  'Kyushu',
  'Hokkaido',
  'Okinawa',
  'Qin',
  'Han',
  'Tang',
  'Ming',
  'Mughal',
  'Maurya',
  'Gupta',
  'Maratha',
  'Vijayanagara',
  'Bengal',
  'Punjab',
  'Sindh',
  'Kabul',
  'Bukhara',
  'Khiva',
  'Sogdia',
  'Parthia',
  'Assyria',
  'Sumeria',
  'Media',
  'Armenia',
  'Georgia',
  'Kappadokia',
  'Makedonia',
  'Sparta',
  'Athena',
  'Kreta',
  'Siprus',
  'Fenesia',
  'Yudea',
  'Nabatea',
  'Yaman',
  'Oman',
  'Hejaz',
  'Najd',
  'Baghdad',
  'Damaskus',
  'Aleppo',
  'Kairo',
  'Iskandaria',
  'Kush',
  'Aksum',
  'Ghana',
  'Kanem Bornu',
  'Benin',
  'Oyo',
  'Ashanti',
  'Kilwa',
  'Monomotapa',
  'Madagaskar',
  'Kordoba',
  'Granada',
  'Navarra',
  'Galicia',
  'Leon',
  'Katalonia',
  'Napoli',
  'Sisilia',
  'Milan',
  'Firenze',
  'Genova',
  'Pisa',
  'Savoia',
  'Normandia',
  'Aquitania',
  'Burgundia',
  'Bretagne',
  'Skotlandia',
  'Irlandia',
  'Wales',
  'Wessex',
  'Mercia',
  'Northumbria',
  'Flanders',
  'Brabant',
  'Saxony',
  'Brandenburg',
  'Hannover',
  'Wurttemberg',
  'Silesia',
  'Moravia',
  'Lithuania',
  'Livonia',
  'Kiev',
  'Kazan',
  'Astrakhan',
  'Siberia',
  'Kamchatka',
  'Alaska',
  'Yukon',
  'Quebec',
  'Ontario',
  'California',
  'Texas',
  'Louisiana',
  'Florida',
  'Kuba',
  'Haiti',
  'Jamaika',
  'Kolombia',
  'Venezuela',
  'Ekuador',
  'Peru',
  'Bolivia',
  'Chili',
  'Uruguay',
  'Paraguay',
  'Tasmania',
  'Papua',
  'Fiji',
  'Samoa',
  'Tonga',
  'Aetheria',
  'Eldoria',
  'Avalon',
  'Arcadia',
  'Hyperborea',
  'Valyria',
  'Frostgard',
  'Stormhold',
  'Solaria',
  'Silvermoon',
  'Drakenfeld',
  'Atlantis',
  'Romawi SPQR',
  'Utsmaniyah',
  'Abbasiyah',
  'Umayyah',
  'Akhemeniyah',
  'Sasaniyah',
  'Dinasti Qing',
  'Tokugawa',
  'Keshogunan Edo',
  'Austria-Hongaria',
  'Tsardom Rusia',
  'Prancis Napoleon',
  'Romawi Suci',
  'Kalmar Nordik',
  'Armada Viking',
  'Afrika Selatan',
  'Nigeria',
  'Kenya',
  'Kekaisaran Songhai',
  'Tanzania',
  'Aljazair',
  'Pakistan',
  'Bangladesh',
  'Nepal',
  'Sri Lanka',
  'Iran',
  'Irak',
  'Uni Emirat Arab',
  'Qatar',
  'Yordania',
  'Palestina',
  'Ceko',
  'Serbia',
  'Kroasia',
  'Bulgaria',
  'Islandia',
  'Kamboja',
  'Laos',
  'Filipina',
  'Singapura',
  'Malaysia',
  'Kazakhstan',
  'Uzbekistan',
  'Vietnam',
  'Kediri',
  'Kahuripan',
  'Mataram Islam',
  'Buleleng',
  'Kutai Kartanegara',
  'Tanjungpura',
  'Sambas',
  'Sintang',
  'Pontianak',
  'Banggai',
  'Mandar',
  'Toraja',
  'Minahasa',
  'Halmahera',
  'Bacan',
  'Jailolo',
  'Bima',
  'Dompu',
  'Larantuka',
  'Kupang',
  'Belu',
  'Srivijaya Selatan',
  'Patani',
  'Ligor',
  'Kedah Tua',
  'Perak',
  'Johor Riau',
  'Sukhothai',
  'Lanna',
  'Toungoo',
  'Konbaung',
  'Champa Selatan',
  'Baekje',
  'Goguryeo',
  'Oda',
  'Takeda',
  'Uesugi',
  'Shimazu',
  'Mori',
  'Song',
  'Yuan',
  'Zhou',
  'Chola Agung',
  'Pallava',
  'Pandya',
  'Rajputana',
  'Sikh Khalsa',
  'Timurid',
  'Safawiyah',
  'Mamluk',
  'Ayyubiyah',
  'Fatimiyah',
  'Seljuk',
  'Almora',
  'Almohad',
  'Almoravid',
  'Mali Raya',
  'Bornu',
  'Zanj',
  'Genoa',
  'Milan Agung',
  'Papal States',
  'Sardinia',
  'Castilla',
  'Lusitania',
  'Bavaria Raya',
  'Saxonia',
  'Prussia Timur',
  'Teutonik',
  'Wallachia',
  'Moldavia',
  'Serbia Nemanja',
  'Bosnia',
  'Ragusa',
  'Kroasia Kuno',
  'Dalmatia',
  'Epirus',
  'Nikaea',
  'Armenia Kilikia',
  'Iberia Kaukasus',
  'Khazaria',
  'Cumania',
  'Golden Horde',
  'Krim',
  'Nogai',
  'Swedia Raya',
  'Finlandia Utara',
  'Estonia',
  'Latvia',
  'Kurlandia',
  'Masovia',
  'Ruthenia',
  'Galicia-Volhynia',
  'Inka Cusco',
  'Aztek Tenoch',
  'Maya Yucatan',
  'Zapotec',
  'Olmec',
  'Iroquois',
  'Cherokee',
  'Apache',
  'Sioux',
  'Hawai',
  'Maori',
];

export const COMMONWEALTH_PREFIXES = [
  'Persemakmuran',
  'Federasi',
  'Uni Pertahanan',
  'Pakta Kemakmuran',
];

export interface BiomeDef {
  id: BiomeType;
  name: string;
  desc: string;
  colorHint: string;
  blockedBuildings: BuildingType[];
}

export const BIOME_DEFS: Record<BiomeType, BiomeDef> = {
  [BiomeType.Ocean]: {
    id: BiomeType.Ocean,
    name: 'Perairan',
    desc: 'Laut terbuka & pesisir armada',
    colorHint: '#1d557d',
    blockedBuildings: [],
  },
  [BiomeType.Fertile]: {
    id: BiomeType.Fertile,
    name: 'Dataran Subur',
    desc: 'Tanah kaya nutrisi, cocok untuk semua bangunan',
    colorHint: '#6ea062',
    blockedBuildings: [],
  },
  [BiomeType.Forest]: {
    id: BiomeType.Forest,
    name: 'Rimba Tropis & Rawa',
    desc: 'Tanah rawa lebat — tidak menopang Pabrik, Kilang, & Silo',
    colorHint: '#3b7444',
    blockedBuildings: ['factory', 'refinery', 'silo'],
  },
  [BiomeType.Desert]: {
    id: BiomeType.Desert,
    name: 'Gurun Kering',
    desc: 'Iklim tandus — tidak bisa membangun Pertanian & Universitas',
    colorHint: '#c2ab6d',
    blockedBuildings: ['farm', 'university'],
  },
  [BiomeType.Tundra]: {
    id: BiomeType.Tundra,
    name: 'Tundra Beku',
    desc: 'Iklim kutub ekstrem — Pertanian, Kota & Bank tidak bisa dibangun',
    colorHint: '#b8ccd8',
    blockedBuildings: ['farm', 'city', 'bank'],
  },
  [BiomeType.Highland]: {
    id: BiomeType.Highland,
    name: 'Dataran Tinggi Berbatu',
    desc: 'Kontur curam — Pertanian tidak cocok, ideal untuk Benteng & Radar',
    colorHint: '#847f6e',
    blockedBuildings: ['farm'],
  },
  [BiomeType.Mountain]: {
    id: BiomeType.Mountain,
    name: 'Pegunungan Terjal',
    desc: 'Puncak karang & salju — tidak dapat dibangun',
    colorHint: '#94a3b8',
    blockedBuildings: [
      'city',
      'port',
      'shipyard',
      'defense',
      'bunker',
      'factory',
      'refinery',
      'silo',
      'sam',
      'farm',
      'academy',
      'bank',
      'barracks',
      'university',
      'radar',
      'embassy',
      'logistics',
      'artillery',
      'intel',
      'airbase',
      'arsenal',
      'hospital',
      'powerplant',
      'granary',
      'court',
      'market',
      'monument',
      'spy_hq',
    ],
  },
};

export function canBuildInBiome(
  biome: BiomeType,
  terrain: TerrainType,
  buildingType: BuildingType
): { ok: boolean; reason?: string } {
  if (terrain <= TerrainType.CoastalWater) {
    return { ok: false, reason: 'Tidak bisa bangun di laut' };
  }
  if (terrain === TerrainType.Mountain || biome === BiomeType.Mountain) {
    return { ok: false, reason: 'Pegunungan terlalu terjal untuk bangunan' };
  }
  const def = BIOME_DEFS[biome] ?? BIOME_DEFS[BiomeType.Fertile];
  if (def.blockedBuildings.includes(buildingType)) {
    const bName = BUILDING_DEFS[buildingType].name;
    return {
      ok: false,
      reason: `Iklim ${def.name}: ${bName} tidak cocok dibangun di sini`,
    };
  }
  return { ok: true };
}

export interface ResourceDef {
  id: ResourceType;
  name: string;
  shortName: string;
  accentHex: string;
  desc: string;
  buildingBonuses: Partial<Record<BuildingType, number>>;
}

export const RESOURCE_DEFS: Record<ResourceType, ResourceDef> = {
  [ResourceType.None]: {
    id: ResourceType.None,
    name: 'Lahan Standar',
    shortName: 'Standar',
    accentHex: '#94a3b8',
    desc: 'Wilayah umum tanpa deposit sumber daya alam utama',
    buildingBonuses: {},
  },
  [ResourceType.VolcanicFertile]: {
    id: ResourceType.VolcanicFertile,
    name: 'Tanah Vulkanik Subur',
    shortName: 'Vulkanik',
    accentHex: '#a3e635',
    desc: 'Abu vulkanik kaya hara (Jawa, Sumatra, Jepang, Eropa Barat, Lembah Sungai)',
    buildingBonuses: {
      farm: 95,
      city: 55,
      bank: 35,
      university: 35,
      barracks: 25,
      hospital: 50,
    },
  },
  [ResourceType.Energy]: {
    id: ResourceType.Energy,
    name: 'Minyak, Gas & Batu Bara',
    shortName: 'Energi',
    accentHex: '#fb923c',
    desc: 'Cadangan energi fosil (Sumatra, Kaltim, Teluk Persia, Texas, Laut Utara)',
    buildingBonuses: {
      refinery: 110,
      powerplant: 90,
      factory: 75,
      arsenal: 50,
      port: 45,
      shipyard: 35,
      airbase: 35,
      bunker: 25,
    },
  },
  [ResourceType.Minerals]: {
    id: ResourceType.Minerals,
    name: 'Mineral, Nikel & Emas',
    shortName: 'Mineral',
    accentHex: '#fbbf24',
    desc: 'Tambang logam industri (Sulawesi, Papua, Ural, Afrika Selatan, Andes)',
    buildingBonuses: {
      factory: 90,
      arsenal: 75,
      bank: 75,
      bunker: 65,
      defense: 55,
      artillery: 55,
      powerplant: 45,
      barracks: 40,
      academy: 40,
      radar: 35,
      logistics: 35,
    },
  },
  [ResourceType.TimberSpice]: {
    id: ResourceType.TimberSpice,
    name: 'Rimba Rempah & Kayu',
    shortName: 'Rempah/Kayu',
    accentHex: '#34d399',
    desc: 'Hasil hutan tropis & rempah bernilai tinggi (Maluku, Kalimantan, Amazon, Kongo)',
    buildingBonuses: {
      farm: 70,
      port: 65,
      embassy: 55,
      bank: 45,
      shipyard: 45,
      hospital: 40,
      university: 30,
      intel: 35,
    },
  },
  [ResourceType.MaritimeStrait]: {
    id: ResourceType.MaritimeStrait,
    name: 'Selat Dagang Emas',
    shortName: 'Selat Emas',
    accentHex: '#22d3ee',
    desc: 'Jalur pelayaran dunia (Selat Malaka, Selat Sunda, Terusan Suez, Selat Inggris)',
    buildingBonuses: {
      port: 105,
      shipyard: 95,
      logistics: 70,
      bank: 60,
      radar: 50,
      embassy: 45,
      intel: 45,
      airbase: 45,
      defense: 35,
    },
  },
};

export const BUILDING_SYNERGY_HINTS: Record<BuildingType, string> = {
  city: '+55% Tanah Vulkanik, +25% Dataran Subur',
  port: '+105% Selat Emas, +65% Rempah/Kayu, +45% Energi',
  shipyard: '+95% Selat Emas, +45% Rimba Kayu, +35% Energi',
  defense: '+55% Mineral, +45% Dataran Tinggi, +35% Selat',
  bunker: '+65% Mineral, +45% Dataran Tinggi, +25% Energi',
  factory: '+90% Mineral/Nikel, +75% Minyak & Batu Bara',
  refinery: '+110% Minyak, Gas & Batu Bara, +25% Gurun',
  silo: '+25% Gurun Terbuka',
  sam: '+30% Dataran Tinggi, +20% Tundra',
  farm: '+95% Tanah Vulkanik, +70% Rempah, +25% Subur',
  academy: '+40% Mineral/Logam',
  bank: '+75% Mineral/Emas, +60% Selat Emas, +45% Rempah',
  barracks: '+40% Mineral, +25% Tanah Vulkanik, +20% Rimba',
  university: '+35% Tanah Vulkanik, +30% Rempah, +25% Subur',
  radar: '+50% Selat Emas, +45% Dataran Tinggi, +35% Mineral',
  embassy: '+55% Rempah/Kayu, +45% Selat Emas, +20% Rimba',
  logistics: '+70% Selat Emas, +35% Mineral, +20% Dataran Subur',
  artillery: '+55% Mineral, +45% Dataran Tinggi',
  intel: '+45% Selat Emas, +35% Rempah/Kayu',
  airbase: '+45% Selat Emas, +35% Energi, +25% Dataran Tinggi',
  arsenal: '+75% Mineral/Logam, +50% Energi',
  hospital: '+50% Tanah Vulkanik, +40% Rempah, +25% Subur',
  powerplant: '+90% Energi/Batu Bara, +45% Mineral, +25% Dataran Tinggi',
  granary: '+90% Tanah Vulkanik, +65% Rempah, lindungi dari Kelaparan Musim',
  court: '+45% Selat Emas, +35% Rempah, redam kerusuhan & Adu Domba',
  market: '+85% Selat Emas, +60% Rempah, +45% Mineral',
  monument: '+45% Tanah Vulkanik, +40% Mineral, dongkrak stabilitas & skor perang',
  spy_hq: '+60% Selat Emas, +45% Rempah, tangkal sabotase & Adu Domba AI',
};

export function isIndonesiaRichCoord(mapId: MapId | undefined, nx: number, ny: number): boolean {
  if (mapId === 'nusantara') return true;
  if (mapId === 'world') {
    return nx >= 0.76 && nx <= 0.91 && ny >= 0.49 && ny <= 0.65;
  }
  return false;
}

export function calculateBuildingSynergy(params: {
  buildingType: BuildingType;
  biome: BiomeType;
  terrain: TerrainType;
  resource: ResourceType;
  isCoast: boolean;
  mapId?: MapId;
  nx?: number;
  ny?: number;
}): {
  bonusPct: number;
  totalEfficiencyPct: number;
  resourceName: string;
  shortTag: string;
  isIndonesiaRichZone: boolean;
} {
  const {
    buildingType,
    biome,
    terrain,
    resource,
    isCoast,
    mapId,
    nx = 0.5,
    ny = 0.5,
  } = params;

  const resDef = RESOURCE_DEFS[resource] ?? RESOURCE_DEFS[ResourceType.None];
  const resBonus = resDef.buildingBonuses[buildingType] ?? 0;

  let biomeBonus = 0;
  if (
    biome === BiomeType.Fertile &&
    (buildingType === 'farm' ||
      buildingType === 'city' ||
      buildingType === 'university' ||
      buildingType === 'hospital')
  ) {
    biomeBonus += 25;
  } else if (
    biome === BiomeType.Forest &&
    (buildingType === 'farm' ||
      buildingType === 'barracks' ||
      buildingType === 'embassy' ||
      buildingType === 'hospital')
  ) {
    biomeBonus += 20;
  } else if (
    biome === BiomeType.Highland &&
    (buildingType === 'defense' ||
      buildingType === 'bunker' ||
      buildingType === 'radar' ||
      buildingType === 'sam' ||
      buildingType === 'airbase' ||
      buildingType === 'powerplant')
  ) {
    biomeBonus += 25;
  } else if (
    biome === BiomeType.Desert &&
    (buildingType === 'refinery' ||
      buildingType === 'silo' ||
      buildingType === 'radar' ||
      buildingType === 'airbase' ||
      buildingType === 'powerplant')
  ) {
    biomeBonus += 22;
  } else if (
    biome === BiomeType.Tundra &&
    (buildingType === 'radar' || buildingType === 'sam' || buildingType === 'bunker')
  ) {
    biomeBonus += 20;
  }

  if (
    terrain === TerrainType.Highlands &&
    (buildingType === 'defense' || buildingType === 'bunker' || buildingType === 'radar' || buildingType === 'artillery')
  ) {
    biomeBonus += 15;
  }

  if (
    isCoast &&
    (buildingType === 'port' || buildingType === 'shipyard' || buildingType === 'defense' || buildingType === 'airbase')
  ) {
    biomeBonus += 20;
  }

  const isIndo = isIndonesiaRichCoord(mapId, nx, ny);
  let indonesiaBonus = 0;
  if (isIndo && resource !== ResourceType.None) {
    if (resBonus > 0) {
      indonesiaBonus = 20;
    } else if (
      buildingType === 'city' ||
      buildingType === 'farm' ||
      buildingType === 'factory' ||
      buildingType === 'refinery' ||
      buildingType === 'bank' ||
      buildingType === 'port' ||
      buildingType === 'shipyard' ||
      buildingType === 'university' ||
      buildingType === 'embassy' ||
      buildingType === 'powerplant' ||
      buildingType === 'arsenal' ||
      buildingType === 'hospital'
    ) {
      indonesiaBonus = 10;
    }
  }

  const bonusPct = Math.min(150, Math.max(0, Math.round(resBonus + biomeBonus + indonesiaBonus)));
  const totalEfficiencyPct = 100 + bonusPct;
  const biomeName = (BIOME_DEFS[biome] ?? BIOME_DEFS[BiomeType.Fertile]).name;
  const shortTag = resource !== ResourceType.None ? resDef.shortName : biomeName;

  return {
    bonusPct,
    totalEfficiencyPct,
    resourceName: resDef.name,
    shortTag,
    isIndonesiaRichZone: isIndo,
  };
}

export function getProvinceBestBuildingsHint(params: {
  resource: ResourceType;
  biome: BiomeType;
  isCoastal: boolean;
  mapId?: MapId;
  nx?: number;
  ny?: number;
}): string {
  const { resource, biome, isCoastal, mapId, nx = 0.5, ny = 0.5 } = params;
  const candidates: BuildingType[] = [
    'farm',
    'refinery',
    'powerplant',
    'factory',
    'arsenal',
    'port',
    'shipyard',
    'bank',
    'city',
    'hospital',
    'bunker',
    'defense',
    'radar',
    'embassy',
    'university',
    'barracks',
    'logistics',
    'artillery',
    'airbase',
    'intel',
    'granary',
    'court',
    'market',
    'monument',
    'spy_hq',
  ];
  const terrain = biome === BiomeType.Highland ? TerrainType.Highlands : TerrainType.Plains;
  const scored: Array<{ name: string; bonusPct: number }> = [];

  for (let i = 0; i < candidates.length; i++) {
    const bType = candidates[i];
    const def = BUILDING_DEFS[bType];
    if (def.coastalOnly && !isCoastal) continue;
    if (!canBuildInBiome(biome, terrain, bType).ok) continue;
    const syn = calculateBuildingSynergy({
      buildingType: bType,
      biome,
      terrain,
      resource,
      isCoast: isCoastal,
      mapId,
      nx,
      ny,
    });
    if (syn.bonusPct >= 25) {
      scored.push({ name: def.shortName, bonusPct: syn.bonusPct });
    }
  }
  scored.sort((a, b) => b.bonusPct - a.bonusPct);
  if (scored.length === 0) return 'Semua standar (100%)';
  return scored
    .slice(0, 3)
    .map((s) => `${s.name} +${s.bonusPct}%`)
    .join(', ');
}

export const BUILDING_DEFS: Record<BuildingType, BuildingDef> = {
  city: {
    type: 'city',
    category: 'ekonomi',
    name: 'Kota',
    shortName: 'Kota',
    hotkey: '1',
    baseCost: 125_000,
    costMultiplier: 1.4,
    upkeepPerSec: 260,
    desc: '+22K Populasi & pajak kota +1.5K/d (Bukan Tundra)',
    purposeSummary: 'Memperbesar batas populasi (+22K) dan menambah pendapatan pajak kota (+1.5K Emas/d) agar pekerja & pasukan cepat tumbuh.',
    biomeNote: 'Semua kecuali Tundra & Pegunungan',
  },
  port: {
    type: 'port',
    category: 'maritim',
    name: 'Pelabuhan',
    shortName: 'Pelabuhan',
    hotkey: '2',
    baseCost: 150_000,
    costMultiplier: 1.45,
    upkeepPerSec: 280,
    desc: '+2 Slot Armada & kirim kapal dagang antar pesisir',
    purposeSummary: 'Membuka +2 kapasitas armada laut dan meluncurkan kapal dagang otomatis yang menghasilkan emas tiap kali berlabuh.',
    biomeNote: 'Hanya pesisir pantai',
    coastalOnly: true,
  },
  shipyard: {
    type: 'shipyard',
    category: 'maritim',
    name: 'Galangan Kapal',
    shortName: 'Galangan',
    hotkey: 'K',
    baseCost: 185_000,
    costMultiplier: 1.45,
    upkeepPerSec: 420,
    desc: '+3 Armada, kapal perang patroli & HP kapal naik',
    purposeSummary: 'Memproduksi kapal perang penjaga laut, meningkatkan ketahanan & kecepatan kapal transport (+3 slot armada).',
    biomeNote: 'Hanya pesisir pantai',
    coastalOnly: true,
  },
  defense: {
    type: 'defense',
    category: 'militer',
    name: 'Benteng Pertahanan',
    shortName: 'Benteng',
    hotkey: '3',
    baseCost: 100_000,
    costMultiplier: 1.35,
    upkeepPerSec: 240,
    desc: 'Radius 14: +145% pertahanan garis depan',
    purposeSummary: 'Memperlambat invasi darat musuh hingga 2.45x lipat di radius 14 petak sekitar benteng.',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  bunker: {
    type: 'bunker',
    category: 'militer',
    name: 'Bunker Komando',
    shortName: 'Bunker',
    hotkey: 'B',
    baseCost: 215_000,
    costMultiplier: 1.42,
    upkeepPerSec: 420,
    desc: 'Radius 16: +95% tahan serbuan & lindungi dari nuklir',
    purposeSummary: 'Benteng beton berat beradius 16 yang menahan serangan darat (+95%) dan melindungi pasukan/bangunan dari ledakan nuklir.',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  factory: {
    type: 'factory',
    category: 'ekonomi',
    name: 'Pabrik Industri',
    shortName: 'Pabrik',
    hotkey: '4',
    baseCost: 200_000,
    costMultiplier: 1.45,
    upkeepPerSec: 380,
    desc: '+2.4K Emas/d, +140 Pasukan/d & suplai alat perang berat (Bukan Rimba)',
    purposeSummary: 'Pusat industri berat yang menyumbang +2.4K Emas/d, mempercepat rekrutmen (+140/d), dan memasok perlengkapan tempur berat.',
    biomeNote: 'Semua kecuali Rimba & Pegunungan',
  },
  refinery: {
    type: 'refinery',
    category: 'ekonomi',
    name: 'Kilang Energi',
    shortName: 'Kilang',
    hotkey: 'F',
    baseCost: 245_000,
    costMultiplier: 1.45,
    upkeepPerSec: 460,
    desc: '+3.6K Emas/d, percepat kapal & bahan bakar Heli',
    purposeSummary: 'Menghasilkan +3.6K Emas/d sekaligus memasok bahan bakar untuk kecepatan kapal dan skuadron Helikopter.',
    biomeNote: 'Semua kecuali Rimba & Pegunungan',
  },
  silo: {
    type: 'silo',
    category: 'strategis',
    name: 'Silo Rudal',
    shortName: 'Silo',
    hotkey: '5',
    baseCost: 420_000,
    costMultiplier: 1.5,
    upkeepPerSec: 1_550,
    desc: 'Peluncur Bom Atom, Hidrogen & MIRV (Rawat 1.55K/d)',
    purposeSummary: 'Wajib dimiliki untuk menembakkan senjata nuklir strategis jarak jauh ke wilayah musuh.',
    biomeNote: 'Semua kecuali Rimba & Pegunungan',
  },
  sam: {
    type: 'sam',
    category: 'strategis',
    name: 'Penangkis SAM',
    shortName: 'SAM',
    hotkey: '6',
    baseCost: 350_000,
    costMultiplier: 1.45,
    upkeepPerSec: 750,
    desc: 'Radius 38: Tembak jatuh nuklir, Heli & Pembom musuh',
    purposeSummary: 'Sistem pertahanan udara otomatis beradius 38 petak yang mencegat rudal nuklir serta menjatuhkan Helikopter & Pembom.',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  farm: {
    type: 'farm',
    category: 'ekonomi',
    name: 'Pertanian',
    shortName: 'Pertanian',
    hotkey: '7',
    baseCost: 90_000,
    costMultiplier: 1.35,
    upkeepPerSec: 110,
    desc: '+12K Populasi & +14% pertumbuhan prajurit/pekerja',
    purposeSummary: 'Bangunan murah untuk menjaga pasokan pangan (+12K populasi) & mempercepat regenerasi prajurit serta pekerja (+14%).',
    biomeNote: 'Hanya Dataran Subur & Rimba Tropis',
  },
  academy: {
    type: 'academy',
    category: 'militer',
    name: 'Akademi Militer',
    shortName: 'Akademi',
    hotkey: '8',
    baseCost: 185_000,
    costMultiplier: 1.42,
    upkeepPerSec: 440,
    desc: '+230 Pasukan/d, -7.5% biaya serbu & bonus perwira elit',
    purposeSummary: 'Melatih perwira elit (+230 Pasukan/d), mengurangi korban saat menyerang (-7.5% biaya tile), dan meningkatkan disiplin pasukan.',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  bank: {
    type: 'bank',
    category: 'ekonomi',
    name: 'Bank Sentral',
    shortName: 'Bank',
    hotkey: '9',
    baseCost: 230_000,
    costMultiplier: 1.45,
    upkeepPerSec: 420,
    desc: '+3.4K Emas/d & +9% efisiensi pajak nasional',
    purposeSummary: 'Menguatkan tulang punggung ekonomi jangka panjang (+3.4K Emas/d + pengganda pajak +9% per Bank).',
    biomeNote: 'Semua kecuali Tundra & Pegunungan',
  },
  barracks: {
    type: 'barracks',
    category: 'militer',
    name: 'Barak Pasukan',
    shortName: 'Barak',
    hotkey: '0',
    baseCost: 140_000,
    costMultiplier: 1.38,
    upkeepPerSec: 360,
    desc: '+15K Populasi, +350 Pasukan/d & kirim infantri/kavaleri',
    purposeSummary: 'Meningkatkan kapasitas prajurit (+15K), mempercepat mobilisasi (+350/d), dan ikut mengerahkan pasukan infantri/kavaleri saat menyerang.',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  university: {
    type: 'university',
    category: 'ekonomi',
    name: 'Universitas',
    shortName: 'Univ',
    hotkey: 'Q',
    baseCost: 260_000,
    costMultiplier: 1.45,
    upkeepPerSec: 480,
    desc: '+7% riset ekonomi & pasukan, buka Skuadron Pembom',
    purposeSummary: 'Mendorong kemajuan teknologi nasional (+7% pajak & rekrutmen, -4.5% korban perang) dan membuka Skuadron Pembom.',
    biomeNote: 'Semua kecuali Gurun & Pegunungan',
  },
  radar: {
    type: 'radar',
    category: 'strategis',
    name: 'Menara Radar',
    shortName: 'Radar',
    hotkey: 'E',
    baseCost: 195_000,
    costMultiplier: 1.42,
    upkeepPerSec: 390,
    desc: 'Radius 24: +45% pertahanan & percepat SAM/Pelabuhan',
    purposeSummary: 'Mendeteksi serangan musuh radius 24 (+45% pertahanan wilayah) serta mempercepat isi ulang SAM & Pelabuhan (+32%).',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  embassy: {
    type: 'embassy',
    category: 'strategis',
    name: 'Kedutaan',
    shortName: 'Kedutaan',
    hotkey: 'G',
    baseCost: 165_000,
    costMultiplier: 1.4,
    upkeepPerSec: 260,
    desc: '+1.1K Emas/d, buka Persemakmuran & perkuat diplomasi',
    purposeSummary: 'Membuka pembentukan Persemakmuran (+15% ekonomi blok), mempercepat pemulihan stabilitas, & menaikkan upeti bawahan.',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  logistics: {
    type: 'logistics',
    category: 'militer',
    name: 'Depot Logistik',
    shortName: 'Logistik',
    hotkey: 'L',
    baseCost: 175_000,
    costMultiplier: 1.35,
    upkeepPerSec: 320,
    desc: '+700 Emas/d, pangkas korban serbu & penalti suplai garis depan',
    purposeSummary: 'Menjaga suplai amunisi & ransum pasukan jarak jauh (-6% korban per depot & kurangi penalti suplai terpencil).',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  artillery: {
    type: 'artillery',
    category: 'militer',
    name: 'Baterai Artileri',
    shortName: 'Artileri',
    hotkey: 'T',
    baseCost: 210_000,
    costMultiplier: 1.38,
    upkeepPerSec: 440,
    desc: 'Radius 28: Tembak Tank & serbuan musuh +35% pertahanan wilayah',
    purposeSummary: 'Meriam jarak jauh otomatis yang menghantam gelombang invasi & Tank musuh radius 28 petak serta memperkuat pertahanan.',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  intel: {
    type: 'intel',
    category: 'strategis',
    name: 'Pusat Intelijen',
    shortName: 'Intel',
    hotkey: 'I',
    baseCost: 190_000,
    costMultiplier: 1.36,
    upkeepPerSec: 340,
    desc: '+950 Emas/d, +0.55/d stabilitas & redam pemberontakan asing',
    purposeSummary: 'Mengamankan kestabilan dalam negeri (+0.55/d), meningkatkan efektivitas Radar/SAM, dan menangkal pendanaan pemberontakan.',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  airbase: {
    type: 'airbase',
    category: 'militer',
    name: 'Pangkalan Udara',
    shortName: 'P. Udara',
    hotkey: 'U',
    baseCost: 220_000,
    costMultiplier: 1.4,
    upkeepPerSec: 450,
    desc: 'Diskon & +15% kekuatan Helikopter/Pembom serta sokong suplai udara',
    purposeSummary: 'Pangkalan tempur udara yang memangkas biaya kirim Helikopter/Pembom (-35% s/d -55%), menaikkan daya gempur udara +15%, dan meringankan suplai.',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  arsenal: {
    type: 'arsenal',
    category: 'militer',
    name: 'Arsenal & Amunisi',
    shortName: 'Arsenal',
    hotkey: 'Y',
    baseCost: 205_000,
    costMultiplier: 1.38,
    upkeepPerSec: 400,
    desc: '+260 Pasukan/d, +15% daya Tank & Artileri + kerahkan resimen ekstra',
    purposeSummary: 'Gudang persenjataan berat (+260 Pasukan/d) yang memperkuat daya tembak Tank & Artileri (+15% per Arsenal) dan mengirim dukungan artileri.',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  hospital: {
    type: 'hospital',
    category: 'militer',
    name: 'Rumah Sakit Lapangan',
    shortName: 'RS Medan',
    hotkey: 'H',
    baseCost: 160_000,
    costMultiplier: 1.36,
    upkeepPerSec: 290,
    desc: '+11K Populasi, +0.5/d stabilitas & selamatkan 18%-36% korban perang',
    purposeSummary: 'Evakuasi medis garis depan yang menyelamatkan 18%-36% prajurit gugur kembali ke cadangan, +11K populasi & +0.5/d stabilitas.',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  powerplant: {
    type: 'powerplant',
    category: 'ekonomi',
    name: 'Pembangkit Listrik',
    shortName: 'Listrik',
    hotkey: 'J',
    baseCost: 240_000,
    costMultiplier: 1.42,
    upkeepPerSec: 410,
    desc: '+2.8K Emas/d & +6.5% daya jaringan industri, bank & riset nasional',
    purposeSummary: 'Menghasilkan +2.8K Emas/d sekaligus mendongkrak produktivitas seluruh Pabrik, Bank, Kilang, Universitas, dan Arsenal (+6.5% per unit).',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  granary: {
    type: 'granary',
    category: 'ekonomi',
    name: 'Lumbung Pangan',
    shortName: 'Lumbung',
    hotkey: 'N',
    baseCost: 115_000,
    costMultiplier: 1.35,
    upkeepPerSec: 140,
    desc: '+10K Populasi, +10% tumbuh & kebal krisis Kemarau/Paceklik musim',
    purposeSummary: 'Menjaga cadangan pangan strategis nasional (+10K populasi, +10% tumbuh) serta menahan kemerosotan ekonomi akibat musim ekstrem.',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  court: {
    type: 'court',
    category: 'strategis',
    name: 'Mahkamah Agung',
    shortName: 'Mahkamah',
    hotkey: 'M',
    baseCost: 155_000,
    costMultiplier: 1.38,
    upkeepPerSec: 250,
    desc: '+1.1K Emas/d, asimilasi 2x lebih cepat & redam Adu Domba',
    purposeSummary: 'Menegakkan hukum sipil di provinsi baru, mempercepat asimilasi & meredam kerusuhan serta menangkal hasutan Adu Domba musuh.',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  market: {
    type: 'market',
    category: 'ekonomi',
    name: 'Bursa Dagang',
    shortName: 'Bursa',
    hotkey: 'V',
    baseCost: 175_000,
    costMultiplier: 1.4,
    upkeepPerSec: 290,
    desc: '+2.8K Emas/d & +12% pendapatan jalur dagang & embargo balik',
    purposeSummary: 'Pusat niaga utama yang mencetak +2.8K Emas/d serta mendongkrak keuntungan perjanjian dagang (+12% per Bursa).',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  monument: {
    type: 'monument',
    category: 'strategis',
    name: 'Monumen Kejayaan',
    shortName: 'Monumen',
    hotkey: 'O',
    baseCost: 190_000,
    costMultiplier: 1.42,
    upkeepPerSec: 240,
    desc: '+0.65/d Stabilitas, +8% Warscore & +5% poin riset budaya',
    purposeSummary: 'Simbol kebanggaan nasional yang menjaga kesetiaan rakyat (+0.65/d stabilitas), memulihkan AE lebih cepat & memperkuat posisi diplomasi.',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
  spy_hq: {
    type: 'spy_hq',
    category: 'strategis',
    name: 'Biro Sandi Negara',
    shortName: 'Sandi',
    hotkey: 'P',
    baseCost: 210_000,
    costMultiplier: 1.4,
    upkeepPerSec: 360,
    desc: '+1.0K Emas/d, sabotase Adu Domba & deteksi serangan/wabah dini',
    purposeSummary: 'Badan kontra-intelijen elit yang melindungi sekutu dari Adu Domba AI Mode Manusia dan menurunkan biaya klaim wilayah & spionase.',
    biomeNote: 'Semua daratan kecuali Pegunungan',
  },
};

export interface DoctrineDef {
  id: MilitaryDoctrine;
  name: string;
  shortName: string;
  desc: string;
  attackMult: number;
  defenseMult: number;
  tankMult: number;
  artilleryMult: number;
  speedMult: number;
  upkeepMult: number;
}

export interface TraitDef {
  id: NationTrait;
  name: string;
  desc: string;
  economyMult: number;
  attackMult: number;
  recruitMult: number;
  navalMult: number;
  diplomacyCostMult: number;
  tributeMult: number;
}

export const TRAIT_DEFS: Record<NationTrait, TraitDef> = {
  balanced: {
    id: 'balanced',
    name: 'Seimbang',
    desc: 'Tanpa modifikasi khusus — standar klasik Xocson',
    economyMult: 1.0,
    attackMult: 1.0,
    recruitMult: 1.0,
    navalMult: 1.0,
    diplomacyCostMult: 1.0,
    tributeMult: 1.0,
  },
  maritime: {
    id: 'maritime',
    name: 'Bahari',
    desc: '+25% kecepatan & kapasitas kapal, +18% dagang laut',
    economyMult: 1.05,
    attackMult: 1.0,
    recruitMult: 1.0,
    navalMult: 1.25,
    diplomacyCostMult: 0.95,
    tributeMult: 1.05,
  },
  industrial: {
    id: 'industrial',
    name: 'Industri',
    desc: '+18% pajak & produksi industri, +10% batas populasi',
    economyMult: 1.18,
    attackMult: 1.0,
    recruitMult: 1.04,
    navalMult: 1.0,
    diplomacyCostMult: 1.0,
    tributeMult: 1.0,
  },
  militarist: {
    id: 'militarist',
    name: 'Militeris',
    desc: '+14% daya serbu, +16% rekrutmen prajurit',
    economyMult: 0.96,
    attackMult: 1.14,
    recruitMult: 1.16,
    navalMult: 1.05,
    diplomacyCostMult: 1.08,
    tributeMult: 1.12,
  },
  diplomat: {
    id: 'diplomat',
    name: 'Diplomat',
    desc: '+25% upeti vasal, -20% biaya proxy & pemberontakan',
    economyMult: 1.06,
    attackMult: 0.98,
    recruitMult: 1.0,
    navalMult: 1.05,
    diplomacyCostMult: 0.8,
    tributeMult: 1.25,
  },
};

export interface VictoryModeDef {
  id: VictoryMode;
  label: string;
  targetPct: number;
  desc: string;
}

export const VICTORY_MODE_DEFS: Record<VictoryMode, VictoryModeDef> = {
  classic: { id: 'classic', label: '85% Klasik', targetPct: 85, desc: 'Standar penaklukan dunia 85%' },
  blitz: { id: 'blitz', label: '50% Kilat', targetPct: 50, desc: 'Pertempuran cepat hingga 50% daratan' },
  total: { id: 'total', label: '95% Total', targetPct: 95, desc: 'Dominasi mutlak nyaris seluruh bumi' },
};

export function getVictoryTargetPct(mode?: VictoryMode): number {
  if (!mode) return VICTORY_LAND_PCT;
  return VICTORY_MODE_DEFS[mode]?.targetPct ?? VICTORY_LAND_PCT;
}

export interface TechDef {
  id: TechId;
  branch: 'ekonomi' | 'militer' | 'pertahanan' | 'geopolitik';
  tier: 1 | 2 | 3;
  name: string;
  costRp: number;
  effectLabel: string;
  desc: string;
  prereq?: TechId;
}

export const TECH_DEFS: TechDef[] = [
  {
    id: 'agrarian_mech',
    branch: 'ekonomi',
    tier: 1,
    name: 'Irigasi & Rotasi Lahan',
    costRp: 140,
    effectLabel: '+20% Batas Populasi & Pertumbuhan Pekerja/Pasukan',
    desc: 'Sistem saluran air, kincir, dan rotasi tanam untuk memperkuat panen abad pertengahan.',
  },
  {
    id: 'free_ports',
    branch: 'ekonomi',
    tier: 2,
    name: 'Jaringan Pelabuhan Dagang',
    costRp: 290,
    effectLabel: '+25% Muatan Kapal Dagang & +12% Pajak Provinsi',
    desc: 'Konsolidasi niaga laut antar pelabuhan, gilda dagang, dan pajak selat.',
    prereq: 'agrarian_mech',
  },
  {
    id: 'digital_bonds',
    branch: 'ekonomi',
    tier: 3,
    name: 'Bank Sentral & Obligasi',
    costRp: 520,
    effectLabel: '+15% Pajak Nasional & -15% Upkeep Bangunan',
    desc: 'Modernisasi sistem fiskal & surat utang negara untuk menekan biaya rawat.',
    prereq: 'free_ports',
  },
  {
    id: 'composite_armor',
    branch: 'militer',
    tier: 1,
    name: 'Baja Tempa & Formasi Tombak',
    costRp: 150,
    effectLabel: '+25% HP & Daya Serbu Kavaleri / Pasukan Berat',
    desc: 'Penempaan baju zirah baja & formasi terlatih untuk menembus baris pertahanan.',
  },
  {
    id: 'supply_chain',
    branch: 'militer',
    tier: 2,
    name: 'Rantai Pasok & Karavan',
    costRp: 310,
    effectLabel: '-14% Biaya Serbu Petak & -35% Penalti Jarak Suplai',
    desc: 'Distribusi ransum, amunisi, dan logistik jarak jauh tanpa memperlambat ekspansi.',
    prereq: 'composite_armor',
  },
  {
    id: 'elite_command',
    branch: 'militer',
    tier: 3,
    name: 'Korps Komando Elit',
    costRp: 560,
    effectLabel: '+18% Kecepatan Serbu & +15% Rekrutmen Pasukan',
    desc: 'Pasukan gerak cepat profesional dengan disiplin tempur tinggi.',
    prereq: 'supply_chain',
  },
  {
    id: 'phased_radar',
    branch: 'pertahanan',
    tier: 1,
    name: 'Menara Pengawas & Benteng',
    costRp: 145,
    effectLabel: '+25% Kecepatan Isi Ulang Artileri/Ketapel & Pengintaian',
    desc: 'Jaringan pos pengintai perbatasan dan panduan tembakan jarak jauh.',
  },
  {
    id: 'stealth_air',
    branch: 'pertahanan',
    tier: 2,
    name: 'Teknik Balistik & Pengintaian',
    costRp: 300,
    effectLabel: '+30% HP & Kecepatan Pasukan Jarak Jauh / Elit',
    desc: 'Pengembangan instrumen optik, balistik presisi, dan pengintaian jarak jauh.',
    prereq: 'phased_radar',
  },
  {
    id: 'aegis_shield',
    branch: 'pertahanan',
    tier: 3,
    name: 'Perisai Pertahanan Terpadu',
    costRp: 540,
    effectLabel: '+35% Efektivitas Pertahanan & +20% Daya Tahan Benteng',
    desc: 'Sistem pertahanan berlapis dan kubu batu/beton tahan gempuran berat.',
    prereq: 'stealth_air',
  },
  {
    id: 'diplomatic_corps',
    branch: 'geopolitik',
    tier: 1,
    name: 'Utusan & Protokol Diplomatik',
    costRp: 140,
    effectLabel: '+20% Upeti Boneka & -20% Biaya Kontrak Proxy',
    desc: 'Jaringan duta kerajaan & surat perjanjian antar penguasa.',
  },
  {
    id: 'covert_ops',
    branch: 'geopolitik',
    tier: 2,
    name: 'Operasi Intelijen Rahasia',
    costRp: 260,
    effectLabel: '-30% Biaya Hasut Pemberontakan & +45% Pasukan Pemberontak',
    desc: 'Jaringan sabotase untuk menekan stabilitas musuh dengan biaya murah.',
    prereq: 'diplomatic_corps',
  },
  {
    id: 'thermonuclear_warheads',
    branch: 'geopolitik',
    tier: 3,
    name: 'Doktrin Senjata Puncak',
    costRp: 550,
    effectLabel: '-15% Biaya Senjata Strategis & +20% Daya Ledak Pengepungan',
    desc: 'Efisiensi produksi bahan peledak pengepungan tingkat lanjut untuk mengakhiri perang besar.',
    prereq: 'covert_ops',
  },
];

export interface DecreeDef {
  id: DecreeId;
  name: string;
  cost: number;
  durationSec: number;
  desc: string;
}

export const DECREE_DEFS: Record<DecreeId, DecreeDef> = {
  mobilization: {
    id: 'mobilization',
    name: 'Mobilisasi',
    cost: 160_000,
    durationSec: 25,
    desc: '+50% kecepatan rekrutmen pasukan & +12% daya serbu selama 25 detik',
  },
  stability: {
    id: 'stability',
    name: 'Stabilitas',
    cost: 130_000,
    durationSec: 20,
    desc: '+18 Stabilitas instan & +1.5/d pemulihan stabilitas selama 20 detik',
  },
  war_bonds: {
    id: 'war_bonds',
    name: 'Obligasi',
    cost: 90_000,
    durationSec: 30,
    desc: '+30% pendapatan pajak kotor nasional selama 30 detik (-4 stabilitas, +inflasi)',
  },
  conscription: {
    id: 'conscription',
    name: 'Wajib Militer',
    cost: 30_000,
    durationSec: 60,
    desc: '+55% laju pasukan | Rugi: -12% populasi tumbuh, -8 stabilitas, -8 opini publik',
  },
  civil_emergency: {
    id: 'civil_emergency',
    name: 'Darurat Sipil',
    cost: 40_000,
    durationSec: 45,
    desc: '+20 stabilitas & redam mogok/separatis | Rugi: -20% emas, -15% RP, -10 opini',
  },
  agrarian_reform: {
    id: 'agrarian_reform',
    name: 'Reforma Agraria',
    cost: 55_000,
    durationSec: 65,
    desc: '+25% pertumbuhan populasi & +8 opini | Rugi: -8% pajak jangka pendek',
  },
  research_incentive: {
    id: 'research_incentive',
    name: 'Insentif Riset',
    cost: 60_000,
    durationSec: 60,
    desc: '+45% poin riset (RP) & +4 stabilitas | Rugi: -12% pajak',
  },
  trade_liberalization: {
    id: 'trade_liberalization',
    name: 'Liberalisasi Dagang',
    cost: 35_000,
    durationSec: 60,
    desc: '+28% emas & dagang, -3% inflasi | Rugi: -4 stabilitas lokal',
  },
  regional_autonomy: {
    id: 'regional_autonomy',
    name: 'Otonomi Daerah',
    cost: 28_000,
    durationSec: 70,
    desc: '+14 stabilitas & +12 opini publik, redam kerusuhan | Rugi: -12% pajak pusat',
  },
  central_bank: {
    id: 'central_bank',
    name: 'Kontrol Bank Sentral',
    cost: 50_000,
    durationSec: 50,
    desc: '-10% inflasi & +6 stabilitas fiskal | Rugi: -10% kas sementara',
  },
};

export const ERA_DEFS: Record<EraStage, { name: string; bonusPct: number }> = {
  agrarian: { name: 'Abad Pertengahan', bonusPct: 0 },
  industrial: { name: 'Era Industri', bonusPct: 12 },
  modern: { name: 'Era Modern', bonusPct: 24 },
  atomic: { name: 'Era Informasi', bonusPct: 38 },
};

export function computeEraState(
  simTime: number,
  techsCount: number,
  buildingsTotal: number,
  provincesCount: number
): { stage: EraStage; name: string; progressPct: number } {
  const score = simTime * 0.45 + techsCount * 18 + buildingsTotal * 2.5 + provincesCount * 0.35;
  if (score >= 220) {
    return { stage: 'atomic', name: ERA_DEFS.atomic.name, progressPct: 100 };
  }
  if (score >= 135) {
    return {
      stage: 'modern',
      name: ERA_DEFS.modern.name,
      progressPct: Math.min(99, Math.round(((score - 135) / 85) * 100)),
    };
  }
  if (score >= 60) {
    return {
      stage: 'industrial',
      name: ERA_DEFS.industrial.name,
      progressPct: Math.min(99, Math.round(((score - 60) / 75) * 100)),
    };
  }
  return {
    stage: 'agrarian',
    name: ERA_DEFS.agrarian.name,
    progressPct: Math.min(99, Math.max(0, Math.round((score / 60) * 100))),
  };
}

export const DOCTRINE_DEFS: Record<MilitaryDoctrine, DoctrineDef> = {
  balanced: {
    id: 'balanced',
    name: 'Doktrin Gabungan Seimbang',
    shortName: 'Seimbang',
    desc: 'Serangan & pertahanan seimbang tanpa penalti biaya rawat',
    attackMult: 1.0,
    defenseMult: 1.0,
    tankMult: 1.0,
    artilleryMult: 1.0,
    speedMult: 1.0,
    upkeepMult: 1.0,
  },
  blitzkrieg: {
    id: 'blitzkrieg',
    name: 'Serbuan Kilat',
    shortName: 'Kilat',
    desc: '+18% daya terobos, +35% Kavaleri & gerak cepat (-10% pertahanan)',
    attackMult: 1.18,
    defenseMult: 0.9,
    tankMult: 1.35,
    artilleryMult: 0.95,
    speedMult: 1.25,
    upkeepMult: 1.12,
  },
  trench: {
    id: 'trench',
    name: 'Pertahanan Parit & Benteng',
    shortName: 'Parit',
    desc: '+28% pertahanan garis depan & hemat rawat (-10% daya serang)',
    attackMult: 0.9,
    defenseMult: 1.28,
    tankMult: 0.95,
    artilleryMult: 1.15,
    speedMult: 0.92,
    upkeepMult: 0.96,
  },
  attrition: {
    id: 'attrition',
    name: 'Doktrin Atrisi & Artileri',
    shortName: 'Atrisi',
    desc: '+35% daya tembak Artileri, +12% tahan kepungan & +6% terobos',
    attackMult: 1.06,
    defenseMult: 1.12,
    tankMult: 1.05,
    artilleryMult: 1.35,
    speedMult: 0.98,
    upkeepMult: 1.06,
  },
};

export interface UnitModeDef {
  id: AttackUnitMode;
  name: string;
  shortName: string;
  desc: string;
  goldCost: number;
}

export const UNIT_MODE_DEFS: Record<AttackUnitMode, UnitModeDef> = {
  combined: {
    id: 'combined',
    name: 'Gabungan',
    shortName: 'Gabungan',
    desc: 'Formasi terpadu sesuai era aktif dan fasilitas militer tersedia',
    goldCost: 0,
  },
  tank: {
    id: 'tank',
    name: 'Kavaleri / Lapis Baja',
    shortName: 'Berat',
    desc: 'Pasukan berat penerobos formasi & benteng awal (+25K emas)',
    goldCost: 25_000,
  },
  helicopter: {
    id: 'helicopter',
    name: 'Pemanah / Artileri / Udara',
    shortName: 'Jauh',
    desc: 'Dukungan tembak jarak jauh & gerak cepat sesuai era (+35K emas)',
    goldCost: 35_000,
  },
  bomber: {
    id: 'bomber',
    name: 'Skuadron Pembom',
    shortName: 'Pembom',
    desc: 'Serangan udara jarak jauh melemahkan pertahanan (+55K emas)',
    goldCost: 55_000,
  },
};

export function getDoctrineDescForEra(
  doctrine: MilitaryDoctrine,
  eraId: string = 'medieval'
): string {
  const isModern = eraId === 'modern' || eraId === 'information';
  if (doctrine === 'blitzkrieg') {
    return isModern
      ? '+18% daya terobos, +35% Tank/Lapis Baja & gerak cepat (-10% pertahanan)'
      : '+18% daya terobos, +35% Kavaleri & gerak cepat (-10% pertahanan)';
  }
  return DOCTRINE_DEFS[doctrine]?.desc ?? '';
}

export function getBuildingTextForEra(
  type: BuildingType,
  eraId: string = 'medieval'
): { desc: string; purposeSummary: string } {
  const isModern = eraId === 'modern' || eraId === 'information';
  if (type === 'barracks') {
    if (isModern) {
      return {
        desc: '+15K Populasi, +350 Pasukan/d & kirim unit Tank',
        purposeSummary:
          'Meningkatkan kapasitas prajurit (+15K), mempercepat mobilisasi (+350/d), dan ikut mengerahkan Tank saat menyerang.',
      };
    }
    return {
      desc: '+15K Populasi, +350 Pasukan/d & kirim infantri/kavaleri',
      purposeSummary:
        'Meningkatkan kapasitas prajurit (+15K), mempercepat mobilisasi (+350/d), dan ikut mengerahkan pasukan infantri/kavaleri saat menyerang.',
    };
  }
  if (type === 'academy') {
    if (isModern) {
      return {
        desc: '+230 Pasukan/d, -7.5% biaya serbu & buka Helikopter',
        purposeSummary:
          'Melatih perwira elit (+230 Pasukan/d), mengurangi korban saat menyerang (-7.5% biaya tile), dan membuka Helikopter.',
      };
    }
    return {
      desc: '+230 Pasukan/d, -7.5% biaya serbu & bonus perwira elit',
      purposeSummary:
        'Melatih perwira elit (+230 Pasukan/d), mengurangi korban saat menyerang (-7.5% biaya tile), dan meningkatkan disiplin pasukan.',
    };
  }
  const def = BUILDING_DEFS[type];
  return { desc: def.desc, purposeSummary: def.purposeSummary };
}

export function getTechBranchLabelForEra(
  branch: 'ekonomi' | 'militer' | 'pertahanan' | 'geopolitik',
  eraId: string = 'medieval'
): string {
  const isModern = eraId === 'modern' || eraId === 'information';
  const isIndustrial = eraId === 'industrial' || isModern;
  if (branch === 'ekonomi') return isIndustrial ? 'Cabang Ekonomi & Industri' : 'Cabang Ekonomi & Dagang';
  if (branch === 'militer') return 'Cabang Militer & Logistik';
  if (branch === 'pertahanan') return isModern ? 'Cabang Pertahanan & Udara' : 'Cabang Pertahanan & Benteng';
  return isModern ? 'Cabang Geopolitik & Nuklir' : 'Cabang Geopolitik & Pengepungan';
}

export function getUnitModeLabelForEra(
  mode: AttackUnitMode,
  eraId: string = 'medieval'
): { shortName: string; name: string; desc: string; locked: boolean; reqEraLabel?: string } {
  const isModern = eraId === 'modern' || eraId === 'information';
  const isEarlyGun = eraId === 'renaissance' || eraId === 'enlightenment' || eraId === 'industrial';
  if (mode === 'combined') {
    return {
      shortName: 'Gabungan',
      name: 'Formasi Gabungan',
      desc: isModern
        ? 'Infanteri + Tank, Artileri & Udara otomatis jika markas tersedia'
        : isEarlyGun
          ? 'Infanteri + Kavaleri + Meriam Lapangan otomatis'
          : 'Infanteri + Kavaleri + Pemanah/Artileri Awal',
      locked: false,
    };
  }
  if (mode === 'tank') {
    if (isModern) {
      return {
        shortName: 'Tank',
        name: 'Batalyon Tank',
        desc: 'Lapis baja berat penghancur Benteng & Bunker (+25K emas)',
        locked: false,
      };
    }
    return {
      shortName: 'Kavaleri',
      name: 'Kavaleri Berat',
      desc: 'Pasukan berkuda berat penerobos formasi & benteng awal (+25K emas)',
      locked: false,
    };
  }
  if (mode === 'helicopter') {
    if (isModern) {
      return {
        shortName: 'Heli',
        name: 'Helikopter Serbu',
        desc: 'Terbang cepat lintasi gunung & selat (+35K emas)',
        locked: false,
      };
    }
    if (isEarlyGun) {
      return {
        shortName: 'Artileri',
        name: 'Meriam Lapangan',
        desc: 'Dukungan tembak meriam untuk meruntuhkan benteng musuh (+35K emas)',
        locked: false,
      };
    }
    return {
      shortName: 'Pemanah',
      name: 'Korps Pemanah',
      desc: 'Hujan panah jarak jauh untuk melemahkan barisan musuh (+35K emas)',
      locked: false,
    };
  }
  // bomber
  if (isModern) {
    return {
      shortName: 'Pembom',
      name: 'Skuadron Pembom',
      desc: 'Serangan udara jarak jauh melemahkan pertahanan (+55K emas)',
      locked: false,
    };
  }
  return {
    shortName: 'Pembom',
    name: 'Skuadron Pembom',
    desc: 'Serangan udara jarak jauh (terbuka di Era Modern)',
    locked: true,
    reqEraLabel: 'Era Modern',
  };
}

export const NUKE_DEFS: Record<NukeType, NukeDef> = {
  atom: {
    type: 'atom',
    name: 'Bom Atom',
    shortName: 'B-Atom',
    hotkey: 'Z',
    cost: 800_000,
    radius: 15,
    falloutDuration: 24,
    desc: 'Ledakan taktis radius sedang',
  },
  hydrogen: {
    type: 'hydrogen',
    name: 'Bom Hidrogen',
    shortName: 'B-Hidro',
    hotkey: 'X',
    cost: 2_200_000,
    radius: 26,
    falloutDuration: 34,
    desc: 'Ledakan termonuklir masif',
  },
  mirv: {
    type: 'mirv',
    name: 'Rudal MIRV',
    shortName: 'MIRV',
    hotkey: 'C',
    cost: 6_000_000,
    radius: 15,
    falloutDuration: 30,
    desc: 'Pecah menjadi 6 hulu ledak nuklir',
  },
};

export function getBuildingCost(type: BuildingType, existingCount: number): number {
  const def = BUILDING_DEFS[type];
  const count = Math.max(0, existingCount);
  // Realistis & terukur: naik bertahap di awal, melandai dan dikunci maksimal 4.2x harga dasar
  // agar permainan strategi jangka panjang tetap masuk akal dan tidak meledak jadi triliunan.
  const linearStep = Math.min(8, count) * 0.22 + Math.max(0, count - 8) * 0.085;
  const factor = Math.min(4.2, 1 + linearStep);
  return Math.round((def.baseCost * factor) / 1000) * 1000;
}

export function calculateFleetCap(
  hasCoast: boolean,
  portsCount: number,
  shipyardsCount: number
): number {
  if (!hasCoast && portsCount === 0 && shipyardsCount === 0) return 0;
  return Math.min(14, 1 + portsCount * 2 + shipyardsCount * 3);
}

export const CAPITAL_MAX_POP_BONUS = 15_000;
export const CAPITAL_GOLD_PER_SEC = 2_200;
export const CAPITAL_TROOPS_PER_SEC = 135;
export const CAPITAL_AURA_RADIUS = 7;

export function calculateCapitalPlunder(victimGold: number): {
  plunderGold: number;
  stabilityLoss: number;
} {
  const safeGold = Math.max(0, victimGold);
  const plunderGold = Math.max(20_000, Math.round(safeGold * 0.35));
  return {
    plunderGold,
    stabilityLoss: 20,
  };
}

export interface TaxPolicyDef {
  id: TaxPolicy;
  name: string;
  taxMult: number;
  popGrowthMult: number;
  stabilityPerSec: number;
  desc: string;
}

export const TAX_POLICY_DEFS: Record<TaxPolicy, TaxPolicyDef> = {
  low: {
    id: 'low',
    name: 'Rendah',
    taxMult: 0.78,
    popGrowthMult: 1.32,
    stabilityPerSec: 0.8,
    desc: 'Pajak -22%, Pertumbuhan Populasi +32%, Stabilitas +0.8/d',
  },
  balanced: {
    id: 'balanced',
    name: 'Normal',
    taxMult: 1.0,
    popGrowthMult: 1.0,
    stabilityPerSec: 0,
    desc: 'Pajak 100%, Pertumbuhan Populasi standar tanpa penalti stabilitas',
  },
  high: {
    id: 'high',
    name: 'Tinggi',
    taxMult: 1.28,
    popGrowthMult: 0.82,
    stabilityPerSec: -0.7,
    desc: 'Pajak +28%, Pertumbuhan Populasi -18%, Stabilitas -0.7/d',
  },
};

export function getInvestEconomyCost(devLevel: number, tilesCount: number): number {
  const safeLv = Math.max(0, devLevel);
  const base = 42_000 + Math.min(85_000, Math.max(0, tilesCount) * 85);
  return Math.round((base * (1 + safeLv * 0.42)) / 1000) * 1000;
}

export function calculateMaxPop(
  tilesCount: number,
  citiesCount: number,
  farmsCount = 0,
  barracksCount = 0,
  hasIntactCapital = false,
  provincesCount = 0,
  hospitalsCount = 0,
  economyDevLevel = 0
): number {
  const landPop = Math.floor(Math.pow(Math.max(1, tilesCount), 0.72) * 1200) + 10_000;
  const capBonus = hasIntactCapital ? CAPITAL_MAX_POP_BONUS : 0;
  const provPopBonus = Math.min(200_000, Math.max(0, provincesCount) * 190);
  const devPopBonus = Math.max(0, economyDevLevel) * 4_500;
  return (
    landPop +
    capBonus +
    provPopBonus +
    devPopBonus +
    citiesCount * 22_000 +
    farmsCount * 12_000 +
    barracksCount * 15_000 +
    hospitalsCount * 11_000
  );
}

export function calculateProvinceTaxGold(
  provincesCount: number,
  provinceTaxSum: number
): number {
  const rawTaxUnits = Math.max(0, provinceTaxSum) + Math.max(0, provincesCount) * 0.22;
  if (rawTaxUnits <= 0) return 0;
  const effectiveTaxUnits =
    rawTaxUnits <= 65 ? rawTaxUnits : 65 + Math.pow(rawTaxUnits - 65, 0.74) * 1.6;
  return effectiveTaxUnits * 155;
}

export function calculateEconomyRates(params: {
  maxPop: number;
  troops: number;
  workers: number;
  troopRatio: number;
  citiesCount: number;
  factoriesCount: number;
  farmsCount?: number;
  academiesCount?: number;
  banksCount?: number;
  barracksCount?: number;
  universitiesCount?: number;
  refineriesCount?: number;
  embassiesCount?: number;
  granariesCount?: number;
  courtsCount?: number;
  marketsCount?: number;
  monumentsCount?: number;
  spyHqsCount?: number;
  effectiveCitiesCount?: number;
  effectiveFactoriesCount?: number;
  effectiveFarmsCount?: number;
  effectiveAcademiesCount?: number;
  effectiveBanksCount?: number;
  effectiveBarracksCount?: number;
  effectiveUniversitiesCount?: number;
  effectiveRefineriesCount?: number;
  effectiveEmbassiesCount?: number;
  effectiveLogisticsCount?: number;
  effectiveIntelCount?: number;
  effectiveArsenalsCount?: number;
  effectiveHospitalsCount?: number;
  effectivePowerplantsCount?: number;
  effectiveGranariesCount?: number;
  effectiveCourtsCount?: number;
  effectiveMarketsCount?: number;
  effectiveMonumentsCount?: number;
  effectiveSpyHqsCount?: number;
  portsCount?: number;
  shipyardsCount?: number;
  defenseCount?: number;
  bunkersCount?: number;
  radarsCount?: number;
  samCount?: number;
  siloCount?: number;
  logisticsCount?: number;
  artilleryCount?: number;
  intelCount?: number;
  airbasesCount?: number;
  arsenalsCount?: number;
  hospitalsCount?: number;
  powerplantsCount?: number;
  activeShipsCount?: number;
  warshipsCount?: number;
  tradePartnersCount?: number;
  activeWarsCount?: number;
  provincesCount?: number;
  provinceTaxSum?: number;
  stability?: number;
  hasIntactCapital?: boolean;
  commonwealthBonus?: boolean;
  doctrine?: MilitaryDoctrine;
  taxPolicy?: TaxPolicy;
  economyDevLevel?: number;
  difficultyMultiplier?: number;
}): {
  targetTroops: number;
  targetWorkers: number;
  troopsPerSec: number;
  workersPerSec: number;
  goldPerSec: number;
  grossGoldPerSec: number;
  provinceGoldPerSec: number;
  upkeepPerSec: number;
  netGoldPerSec: number;
  armyUpkeepPerSec: number;
  buildingUpkeepPerSec: number;
  fleetUpkeepPerSec: number;
  warUpkeepPerSec: number;
} {
  const {
    maxPop,
    troops,
    workers,
    troopRatio,
    citiesCount,
    factoriesCount,
    farmsCount = 0,
    academiesCount = 0,
    banksCount = 0,
    barracksCount = 0,
    universitiesCount = 0,
    refineriesCount = 0,
    embassiesCount = 0,
    logisticsCount = 0,
    artilleryCount = 0,
    intelCount = 0,
    airbasesCount = 0,
    arsenalsCount = 0,
    hospitalsCount = 0,
    powerplantsCount = 0,
    granariesCount = 0,
    courtsCount = 0,
    marketsCount = 0,
    monumentsCount = 0,
    spyHqsCount = 0,
    effectiveCitiesCount = citiesCount,
    effectiveFactoriesCount = factoriesCount,
    effectiveFarmsCount = farmsCount,
    effectiveAcademiesCount = academiesCount,
    effectiveBanksCount = banksCount,
    effectiveBarracksCount = barracksCount,
    effectiveUniversitiesCount = universitiesCount,
    effectiveRefineriesCount = refineriesCount,
    effectiveEmbassiesCount = embassiesCount,
    effectiveLogisticsCount = logisticsCount,
    effectiveIntelCount = intelCount,
    effectiveArsenalsCount = arsenalsCount,
    effectiveHospitalsCount = hospitalsCount,
    effectivePowerplantsCount = powerplantsCount,
    effectiveGranariesCount = granariesCount,
    effectiveCourtsCount = courtsCount,
    effectiveMarketsCount = marketsCount,
    effectiveSpyHqsCount = spyHqsCount,
    portsCount = 0,
    shipyardsCount = 0,
    defenseCount = 0,
    bunkersCount = 0,
    radarsCount = 0,
    samCount = 0,
    siloCount = 0,
    activeShipsCount = 0,
    warshipsCount = 0,
    tradePartnersCount = 0,
    activeWarsCount = 0,
    provincesCount = 0,
    provinceTaxSum = 0,
    stability = 95,
    hasIntactCapital = false,
    commonwealthBonus = false,
    doctrine = 'balanced',
    taxPolicy = 'balanced',
    economyDevLevel = 0,
    difficultyMultiplier = 1,
  } = params;

  const clampedRatio = Math.max(0.05, Math.min(0.95, troopRatio));
  const targetTroops = Math.floor(maxPop * clampedRatio);
  const targetWorkers = Math.floor(maxPop * (1 - clampedRatio));

  const capitalPillarMult = hasIntactCapital ? 1.0 : 0.25;
  const doctrineUpkeepMult = DOCTRINE_DEFS[doctrine]?.upkeepMult ?? 1.0;
  const taxDef = TAX_POLICY_DEFS[taxPolicy] ?? TAX_POLICY_DEFS.balanced;

  const gridPowerMult = 1 + Math.min(0.42, effectivePowerplantsCount * 0.065);
  const hospitalGrowthMult = 1 + Math.min(0.45, effectiveHospitalsCount * 0.08);
  const granaryGrowthMult = 1 + Math.min(0.35, effectiveGranariesCount * 0.1);
  const farmGrowthMult = (1 + Math.min(0.95, effectiveFarmsCount * 0.14)) * hospitalGrowthMult * granaryGrowthMult;
  const univTechMult = 1 + Math.min(0.6, effectiveUniversitiesCount * 0.07);
  const troopFill = targetTroops > 0 ? Math.min(1.5, troops / targetTroops) : 1;
  const troopRegenFactor = troopFill < 1 ? (0.015 + 0.022 * (1 - troopFill)) * farmGrowthMult : 0;
  const capTroops = hasIntactCapital ? CAPITAL_TROOPS_PER_SEC : 0;
  const troopsPerSec =
    (Math.max(0, targetTroops - troops) * troopRegenFactor +
      capTroops +
      effectiveFactoriesCount * 140 +
      effectiveAcademiesCount * 230 +
      effectiveBarracksCount * 350 +
      effectiveArsenalsCount * 260) *
    univTechMult *
    capitalPillarMult *
    taxDef.popGrowthMult *
    difficultyMultiplier;

  const workerRegenFactor = 0.03 * farmGrowthMult;
  const workersPerSec =
    Math.max(0, targetWorkers - workers) * workerRegenFactor * capitalPillarMult * taxDef.popGrowthMult;

  const workerGold = workers * 0.18;
  const capGold = hasIntactCapital ? CAPITAL_GOLD_PER_SEC : 0;
  const provinceRawGold = calculateProvinceTaxGold(provincesCount, provinceTaxSum);
  const cityGold = effectiveCitiesCount * 1_500;
  const factoryGold = effectiveFactoriesCount * 2_400 * gridPowerMult;
  const bankBaseGold = effectiveBanksCount * 3_400 * gridPowerMult;
  const refineryGold = effectiveRefineriesCount * 3_600 * gridPowerMult;
  const powerplantGold = effectivePowerplantsCount * 2_800;
  const embassyGold = effectiveEmbassiesCount * 1_100;
  const logisticsGold = effectiveLogisticsCount * 700;
  const intelGold = effectiveIntelCount * 950;
  const courtGold = effectiveCourtsCount * 1_100;
  const marketGold = effectiveMarketsCount * 2_800 * gridPowerMult;
  const spyHqGold = effectiveSpyHqsCount * 1_000;
  const marketTradeBoost = 1 + Math.min(0.65, effectiveMarketsCount * 0.12);
  const tradeGold = tradePartnersCount * 950 * marketTradeBoost;
  const bankTaxMult = 1 + Math.min(0.75, effectiveBanksCount * 0.09);
  const stabilityMult = 0.65 + 0.35 * (Math.max(0, Math.min(100, stability)) / 100);
  const blocMult = commonwealthBonus ? 1.15 : 1.0;
  const devGoldMult = 1 + Math.min(1.5, Math.max(0, economyDevLevel) * 0.06);

  const totalMult =
    bankTaxMult *
    univTechMult *
    stabilityMult *
    blocMult *
    capitalPillarMult *
    taxDef.taxMult *
    devGoldMult *
    difficultyMultiplier;
  const provinceGoldPerSec = provinceRawGold * totalMult;
  const grossGoldPerSec =
    (workerGold +
      capGold +
      provinceRawGold +
      cityGold +
      factoryGold +
      bankBaseGold +
      refineryGold +
      powerplantGold +
      embassyGold +
      logisticsGold +
      intelGold +
      courtGold +
      marketGold +
      spyHqGold +
      tradeGold) *
    totalMult;

  const mobilizationExtra = Math.max(0, clampedRatio - 0.52) * 0.088;
  const armyUpkeepPerSec = troops * (0.042 + mobilizationExtra) * doctrineUpkeepMult;
  const buildingUpkeepPerSec =
    citiesCount * BUILDING_DEFS.city.upkeepPerSec +
    portsCount * BUILDING_DEFS.port.upkeepPerSec +
    shipyardsCount * BUILDING_DEFS.shipyard.upkeepPerSec +
    defenseCount * BUILDING_DEFS.defense.upkeepPerSec +
    bunkersCount * BUILDING_DEFS.bunker.upkeepPerSec +
    factoriesCount * BUILDING_DEFS.factory.upkeepPerSec +
    refineriesCount * BUILDING_DEFS.refinery.upkeepPerSec +
    siloCount * BUILDING_DEFS.silo.upkeepPerSec +
    samCount * BUILDING_DEFS.sam.upkeepPerSec +
    farmsCount * BUILDING_DEFS.farm.upkeepPerSec +
    academiesCount * BUILDING_DEFS.academy.upkeepPerSec +
    banksCount * BUILDING_DEFS.bank.upkeepPerSec +
    barracksCount * BUILDING_DEFS.barracks.upkeepPerSec +
    universitiesCount * BUILDING_DEFS.university.upkeepPerSec +
    radarsCount * BUILDING_DEFS.radar.upkeepPerSec +
    embassiesCount * BUILDING_DEFS.embassy.upkeepPerSec +
    logisticsCount * BUILDING_DEFS.logistics.upkeepPerSec +
    artilleryCount * BUILDING_DEFS.artillery.upkeepPerSec +
    intelCount * BUILDING_DEFS.intel.upkeepPerSec +
    airbasesCount * BUILDING_DEFS.airbase.upkeepPerSec +
    arsenalsCount * BUILDING_DEFS.arsenal.upkeepPerSec +
    hospitalsCount * BUILDING_DEFS.hospital.upkeepPerSec +
    powerplantsCount * BUILDING_DEFS.powerplant.upkeepPerSec +
    granariesCount * BUILDING_DEFS.granary.upkeepPerSec +
    courtsCount * BUILDING_DEFS.court.upkeepPerSec +
    marketsCount * BUILDING_DEFS.market.upkeepPerSec +
    monumentsCount * BUILDING_DEFS.monument.upkeepPerSec +
    spyHqsCount * BUILDING_DEFS.spy_hq.upkeepPerSec;
  const fleetUpkeepPerSec = activeShipsCount * 200 + warshipsCount * 320;
  const warUpkeepPerSec =
    activeWarsCount > 0 ? (150 + Math.min(troops, 110_000) * 0.011) * Math.min(2.5, activeWarsCount) : 0;

  const upkeepPerSec = armyUpkeepPerSec + buildingUpkeepPerSec + fleetUpkeepPerSec + warUpkeepPerSec;
  const netGoldPerSec = grossGoldPerSec - upkeepPerSec;

  return {
    targetTroops,
    targetWorkers,
    troopsPerSec,
    workersPerSec,
    goldPerSec: netGoldPerSec,
    grossGoldPerSec,
    provinceGoldPerSec,
    upkeepPerSec,
    netGoldPerSec,
    armyUpkeepPerSec,
    buildingUpkeepPerSec,
    fleetUpkeepPerSec,
    warUpkeepPerSec,
  };
}

export function getTerrainDefenseMultiplier(terrain: TerrainType): number {
  switch (terrain) {
    case TerrainType.Plains:
      return 1.0;
    case TerrainType.Highlands:
      return 1.45;
    case TerrainType.Mountain:
      return 2.45;
    default:
      return 1.0;
  }
}

export function calculateTileCaptureCost(params: {
  terrain: TerrainType;
  isNeutral: boolean;
  defenderDensity: number;
  hasDefensePost: boolean;
  hasRadarAura?: boolean;
  hasBunkerAura?: boolean;
  hasCapitalAura?: boolean;
  hasArtilleryAura?: boolean;
  defenderControlsProvince?: boolean;
  defenderIsTraitor: boolean;
  inFallout: boolean;
  isReclaimingOwn?: boolean;
  surroundingAttackers?: number;
  supplyDistancePenalty?: number;
  attackerAcademiesCount?: number;
  attackerUniversitiesCount?: number;
  attackerLogisticsCount?: number;
  attackerArsenalsCount?: number;
  attackerAirbasesCount?: number;
  attackerDoctrine?: MilitaryDoctrine;
  defenderDoctrine?: MilitaryDoctrine;
  attackerCapitalIntact?: boolean;
  defenderCapitalIntact?: boolean;
}): number {
  const {
    terrain,
    isNeutral,
    defenderDensity,
    hasDefensePost,
    hasRadarAura = false,
    hasBunkerAura = false,
    hasCapitalAura = false,
    hasArtilleryAura = false,
    defenderControlsProvince = false,
    defenderIsTraitor,
    inFallout,
    isReclaimingOwn = false,
    surroundingAttackers = 0,
    supplyDistancePenalty = 0,
    attackerAcademiesCount = 0,
    attackerUniversitiesCount = 0,
    attackerLogisticsCount = 0,
    attackerArsenalsCount = 0,
    attackerAirbasesCount = 0,
    attackerDoctrine = 'balanced',
    defenderDoctrine = 'balanced',
    attackerCapitalIntact = true,
    defenderCapitalIntact = true,
  } = params;

  const terrainMult = getTerrainDefenseMultiplier(terrain);
  const logisticsDiscount = Math.min(0.24, attackerLogisticsCount * 0.055);
  const arsenalDiscount = Math.min(0.14, attackerArsenalsCount * 0.035);
  const tacticDiscount =
    1 -
    Math.min(
      0.5,
      attackerAcademiesCount * 0.065 +
        attackerUniversitiesCount * 0.04 +
        logisticsDiscount +
        arsenalDiscount
    );

  // Encirclement bonus: flanking from 2-4 sides cuts capture cost realistically
  const flankFactor =
    surroundingAttackers >= 3 ? 0.62 : surroundingAttackers === 2 ? 0.78 : surroundingAttackers === 1 ? 0.94 : 1.0;
  // Deep supply-line strain mitigated by Logistics depots & Airbases
  const airSupplyMitigation = Math.min(0.25, attackerAirbasesCount * 0.06);
  const effectiveSupplyPenalty = Math.max(
    0,
    supplyDistancePenalty * (1 - Math.min(0.82, attackerLogisticsCount * 0.16 + airSupplyMitigation))
  );
  const supplyMult = 1 + Math.min(0.55, effectiveSupplyPenalty);

  const atkDocMult = 1 / Math.max(0.75, DOCTRINE_DEFS[attackerDoctrine]?.attackMult ?? 1.0);
  const capOffenseMult = attackerCapitalIntact ? 1.0 : 1.38;

  if (isNeutral) {
    return Math.max(
      20,
      Math.round(42 * terrainMult * (inFallout ? 1.3 : 1) * tacticDiscount * flankFactor * supplyMult * atkDocMult)
    );
  }

  let defenseMult = terrainMult;
  if (hasDefensePost) defenseMult *= 2.45;
  if (hasRadarAura) defenseMult *= 1.45;
  if (hasBunkerAura) defenseMult *= 1.95;
  if (hasCapitalAura) defenseMult *= 1.35;
  if (hasArtilleryAura) defenseMult *= 1.35;
  if (defenderControlsProvince) defenseMult *= 1.16;
  if (defenderIsTraitor) defenseMult *= 0.6;
  if (inFallout) defenseMult *= 0.72;
  if (isReclaimingOwn) defenseMult *= 0.72;
  if (!defenderCapitalIntact) defenseMult *= 0.62;
  defenseMult *= DOCTRINE_DEFS[defenderDoctrine]?.defenseMult ?? 1.0;

  const baseCost = 46 + Math.min(760, defenderDensity * 0.68);
  return Math.max(
    22,
    Math.round(baseCost * defenseMult * tacticDiscount * flankFactor * supplyMult * atkDocMult * capOffenseMult)
  );
}

export function calculateAttackClash(
  counterTroops: number,
  invadingWaveTroops: number,
  counterBonusMult = 1.15
): {
  remainingCounterTroops: number;
  remainingInvadingTroops: number;
  absorbedInvadingTroops: number;
} {
  if (counterTroops <= 0 || invadingWaveTroops <= 0) {
    return {
      remainingCounterTroops: Math.max(0, counterTroops),
      remainingInvadingTroops: Math.max(0, invadingWaveTroops),
      absorbedInvadingTroops: 0,
    };
  }
  const effectivePower = counterTroops * counterBonusMult;
  if (effectivePower >= invadingWaveTroops) {
    const consumedCounter = invadingWaveTroops / counterBonusMult;
    return {
      remainingCounterTroops: Math.max(0, Math.floor(counterTroops - consumedCounter)),
      remainingInvadingTroops: 0,
      absorbedInvadingTroops: invadingWaveTroops,
    };
  }
  return {
    remainingCounterTroops: 0,
    remainingInvadingTroops: Math.max(0, Math.floor(invadingWaveTroops - effectivePower)),
    absorbedInvadingTroops: Math.floor(effectivePower),
  };
}

export function getDifficultyMultiplier(difficulty: Difficulty, isPlayer: boolean): number {
  if (isPlayer) return 1;
  switch (difficulty) {
    case 'casual':
      return 0.72;
    case 'standard':
      return 0.96;
    case 'brutal':
      return 1.25;
    case 'sangat_sulit':
      return 1.44;
    case 'human_mode':
      return 3.0;
  }
}

export function calculateNationPowerScore(params: {
  tilesCount: number;
  troops: number;
  workers: number;
  grossGoldPerSec: number;
  buildingsTotal: number;
  provincesCount: number;
  stability: number;
  capitalIntact: boolean;
}): number {
  const {
    tilesCount,
    troops,
    workers,
    grossGoldPerSec,
    buildingsTotal,
    provincesCount,
    stability,
    capitalIntact,
  } = params;
  const raw =
    tilesCount * 3.2 +
    troops * 0.14 +
    workers * 0.05 +
    grossGoldPerSec * 0.35 +
    buildingsTotal * 380 +
    provincesCount * 95 +
    (capitalIntact ? 1200 : 0);
  const stabFactor = 0.65 + 0.35 * (Math.max(0, Math.min(100, stability)) / 100);
  return Math.max(0, Math.round(raw * stabFactor));
}

export function checkMatchOutcome(
  playerTiles: number,
  totalLandTiles: number,
  playerAlive: boolean,
  simTime: number,
  victoryTargetPct = VICTORY_LAND_PCT
): 'playing' | 'victory' | 'defeat' {
  if (simTime < 1) return 'playing';
  if (!playerAlive || playerTiles <= 0) return 'defeat';
  const pct = totalLandTiles > 0 ? (playerTiles / totalLandTiles) * 100 : 0;
  if (pct >= victoryTargetPct) return 'victory';
  return 'playing';
}

export function getRelationTierLabel(
  relation: number,
  opts?: {
    isAlly?: boolean;
    isMyVassal?: boolean;
    vassalOfName?: string | null;
    hasTradePact?: boolean;
    hasTruce?: boolean;
    isAtWar?: boolean;
  }
): string {
  if (opts?.isMyVassal) return 'Negara Bonekamu';
  if (opts?.vassalOfName) return `Boneka ${opts.vassalOfName}`;
  if (opts?.isAtWar) return 'Perang Aktif';
  if (opts?.isAlly) return 'Sekutu Erat';
  if (opts?.hasTradePact) return 'Mitra Dagang';
  if (opts?.hasTruce) return 'Gencatan';
  if (relation >= 45) return 'Bersahabat';
  if (relation >= 15) return 'Ramah';
  if (relation > -15) return 'Netral';
  if (relation > -50) return 'Tegang';
  return 'Bermusuhan';
}

export function calculateProxyAttackCost(params: {
  mercenaryTiles: number;
  targetTiles: number;
  relationToTarget: number;
  relationToSponsor: number;
  mercenaryIsVassalToSponsor?: boolean;
}): number {
  const {
    mercenaryTiles,
    targetTiles,
    relationToTarget,
    relationToSponsor,
    mercenaryIsVassalToSponsor = false,
  } = params;
  const base =
    65_000 +
    Math.min(240_000, Math.max(10, targetTiles) * 440 + Math.max(10, mercenaryTiles) * 140);
  let mult = 1.0;
  if (relationToTarget <= -30) mult *= 0.74;
  else if (relationToTarget >= 20) mult *= 1.38;
  if (relationToSponsor >= 25) mult *= 0.85;
  else if (relationToSponsor < -10) mult *= 1.28;
  if (mercenaryIsVassalToSponsor) mult *= 0.45;
  return Math.max(45_000, Math.round((base * mult) / 5_000) * 5_000);
}

export function formatCompactNumber(n: number): string {
  const sign = n < 0 ? '-' : '';
  const v = Math.round(Math.abs(n));
  if (v >= 1_000_000) return `${sign}${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 10_000) return `${sign}${(v / 1_000).toFixed(1)}K`;
  if (v >= 1_000) return `${sign}${(v / 1_000).toFixed(2)}K`;
  return `${sign}${v.toLocaleString('en-US')}`;
}

export interface GovernmentDef {
  id: GovernmentType;
  name: string;
  economyMult: number;
  recruitMult: number;
  attackMult: number;
  defenseMult: number;
  researchMult: number;
  upkeepMult: number;
  aeDecayBonus: number;
  stabilityBonusPerSec: number;
  switchCost: number;
  summary: string;
}

export const GOVERNMENT_DEFS: Record<GovernmentType, GovernmentDef> = {
  republic: {
    id: 'republic',
    name: 'Republik Konstitusional',
    economyMult: 1.15,
    recruitMult: 1.0,
    attackMult: 1.0,
    defenseMult: 1.04,
    researchMult: 1.14,
    upkeepMult: 0.96,
    aeDecayBonus: 0.15,
    stabilityBonusPerSec: 0.45,
    switchCost: 35_000,
    summary: '+15% Pajak & Ekonomi, +14% Riset, +0.45 Stabilitas/d',
  },
  monarchy: {
    id: 'monarchy',
    name: 'Monarki Berdaulat',
    economyMult: 1.06,
    recruitMult: 1.06,
    attackMult: 1.02,
    defenseMult: 1.08,
    researchMult: 1.0,
    upkeepMult: 0.94,
    aeDecayBonus: 0.35,
    stabilityBonusPerSec: 0.65,
    switchCost: 35_000,
    summary: '-35% Penalti Ekspansi Agresif, +0.65 Stabilitas/d, +8% Pertahanan',
  },
  empire: {
    id: 'empire',
    name: 'Kekaisaran Agung',
    economyMult: 1.08,
    recruitMult: 1.16,
    attackMult: 1.08,
    defenseMult: 1.05,
    researchMult: 0.96,
    upkeepMult: 0.92,
    aeDecayBonus: 0.05,
    stabilityBonusPerSec: 0.2,
    switchCost: 45_000,
    summary: '+16% Rekrutmen Pasukan, +8% Serangan, -8% Biaya Tentara',
  },
  technocracy: {
    id: 'technocracy',
    name: 'Teknokrasi Modern',
    economyMult: 1.12,
    recruitMult: 0.96,
    attackMult: 1.04,
    defenseMult: 1.06,
    researchMult: 1.38,
    upkeepMult: 0.95,
    aeDecayBonus: 0.2,
    stabilityBonusPerSec: 0.25,
    switchCost: 48_000,
    summary: '+38% Kecepatan Riset Teknologi, +12% Ekonomi Industri',
  },
  junta: {
    id: 'junta',
    name: 'Junta Militer',
    economyMult: 0.94,
    recruitMult: 1.24,
    attackMult: 1.18,
    defenseMult: 1.12,
    researchMult: 0.92,
    upkeepMult: 0.86,
    aeDecayBonus: 0,
    stabilityBonusPerSec: -0.15,
    switchCost: 40_000,
    summary: '+18% Serangan, +24% Rekrutmen, -14% Biaya Perawatan Militer',
  },
};

export interface AdvisorDef {
  role: AdvisorRole;
  title: string;
  names: string[];
  baseHireCost: number;
  upkeepPerLevel: number;
  effectPerLevel: string;
}

export const ADVISOR_DEFS: Record<AdvisorRole, AdvisorDef> = {
  economic: {
    role: 'economic',
    title: 'Menteri Keuangan',
    names: ['Sri Mulyana', 'Adam Vane', 'Henrik Colbert', 'Amina Al-Rashid'],
    baseHireCost: 28_000,
    upkeepPerLevel: 280,
    effectPerLevel: '+8% Pendapatan Pajak & +3% Kapasitas Pekerja per level',
  },
  general: {
    role: 'general',
    title: 'Panglima Perang',
    names: ['Jenderal Sudirman', 'Arthur Vane', 'Erich Halder', 'Khalid Mansur'],
    baseHireCost: 30_000,
    upkeepPerLevel: 320,
    effectPerLevel: '+7% Daya Serang & -6% Biaya Perawatan Pasukan per level',
  },
  research: {
    role: 'research',
    title: 'Penasihat Sains',
    names: ['Habibie Pratama', 'Nikola Vance', 'Marie Laurent', 'Kenji Takahashi'],
    baseHireCost: 26_000,
    upkeepPerLevel: 260,
    effectPerLevel: '+18% Poin Riset per detik per level',
  },
  diplomat: {
    role: 'diplomat',
    title: 'Utusan Agung',
    names: ['Agus Salim', 'Talleyrand Noir', 'Sofia Conti', 'Tariq Zayed'],
    baseHireCost: 24_000,
    upkeepPerLevel: 240,
    effectPerLevel: '+25% Pemulihan AE, -12% Biaya Diplomasi, +0.3 Stabilitas per level',
  },
};

export interface LegacyDef {
  id: LegacyId;
  name: string;
  cost: number;
  summary: string;
}

export const LEGACY_DEFS: LegacyDef[] = [
  {
    id: 'imperial_administration',
    name: 'Administrasi Provinsi Terpadu',
    cost: 55_000,
    summary: '+14% Pajak Provinsi & +15% Kapasitas Populasi',
  },
  {
    id: 'citizen_army',
    name: 'Wajib Militer Profesional',
    cost: 60_000,
    summary: '+12% Rekrutmen Pasukan & -10% Korban Pertempuran',
  },
  {
    id: 'mercantile_guilds',
    name: 'Serikat Dagang Nusantara',
    cost: 52_000,
    summary: '+22% Pajak Dagang & Efisiensi Kota +12%',
  },
  {
    id: 'scientific_academy',
    name: 'Akademi Sains Nasional',
    cost: 58_000,
    summary: '+28% Kecepatan Riset Teknologi',
  },
  {
    id: 'grand_diplomacy',
    name: 'Doktrin Diplomasi Agung',
    cost: 50_000,
    summary: '-25% Ekspansi Agresif & Peluang Aliansi Lebih Tinggi',
  },
  {
    id: 'fortress_state',
    name: 'Benteng Pertahanan Semesta',
    cost: 65_000,
    summary: '+18% Ketahanan Pertahanan Wilayah & Ibu Kota',
  },
];

export function getProvinceUpgradeCost(kind: 'economy' | 'manpower' | 'fort', level: number, baseTax: number): number {
  const safeLv = Math.max(0, level);
  const base = kind === 'fort' ? 14_000 : kind === 'manpower' ? 12_500 : 13_500;
  const taxWeight = 1 + Math.max(0, baseTax - 3) * 0.08;
  return Math.round((base * (1 + safeLv * 0.65) * taxWeight) / 500) * 500;
}

export function getTerrainLabel(terrain: TerrainType): string {
  switch (terrain) {
    case TerrainType.DeepWater:
      return 'Samudra Dalam';
    case TerrainType.CoastalWater:
      return 'Perairan Pesisir';
    case TerrainType.Plains:
      return 'Dataran Terbuka';
    case TerrainType.Highlands:
      return 'Perbukitan (+45% Bertahan)';
    case TerrainType.Mountain:
      return 'Pegunungan Terjal (+145% Bertahan)';
    default:
      return 'Daratan';
  }
}

export const DEFAULT_NATION_LAWS: Record<LawCategory, NationalLawId> = {
  economy: 'law_feudal_tax',
  military: 'law_conscription',
  admin: 'law_decentralized',
  research: 'law_scholastic',
};

export const LAW_CATEGORY_LABELS: Record<LawCategory, string> = {
  economy: 'Hukum Ekonomi',
  military: 'Hukum Militer',
  admin: 'Hukum Administrasi',
  research: 'Hukum Riset & Budaya',
};

export const LAW_DEFS: LawDef[] = [
  // Economy
  {
    id: 'law_feudal_tax',
    category: 'economy',
    name: 'Pajak Tradisional',
    cost: 0,
    economyMult: 1.0,
    recruitMult: 1.02,
    upkeepMult: 1.0,
    attackMult: 1.0,
    defenseMult: 1.0,
    researchMult: 1.0,
    unrestDecayBonus: 0,
    summary: 'Keseimbangan dasar pajak tanpa biaya reformasi (+2% Rekrutmen)',
  },
  {
    id: 'law_free_market',
    category: 'economy',
    name: 'Ekonomi Pasar Bebas',
    cost: 28_000,
    economyMult: 1.16,
    recruitMult: 0.98,
    upkeepMult: 0.96,
    attackMult: 1.0,
    defenseMult: 1.0,
    researchMult: 1.08,
    unrestDecayBonus: 0.5,
    summary: '+16% Pajak & Dagang, +8% Riset, -4% Biaya Rawat',
  },
  {
    id: 'law_state_industry',
    category: 'economy',
    name: 'Industri Terpimpin',
    cost: 36_000,
    economyMult: 1.22,
    recruitMult: 1.06,
    upkeepMult: 1.04,
    attackMult: 1.03,
    defenseMult: 1.03,
    researchMult: 1.0,
    unrestDecayBonus: 0,
    summary: '+22% Output Industri & Pajak, +6% Rekrutmen, +3% Kekuatan Tempur',
  },
  // Military
  {
    id: 'law_conscription',
    category: 'military',
    name: 'Wajib Militer Dasar',
    cost: 0,
    economyMult: 1.0,
    recruitMult: 1.04,
    upkeepMult: 0.96,
    attackMult: 1.0,
    defenseMult: 1.0,
    researchMult: 1.0,
    unrestDecayBonus: 0,
    summary: 'Rekrutmen +4% dengan biaya pasukan -4%',
  },
  {
    id: 'law_professional_army',
    category: 'military',
    name: 'Tentara Profesional',
    cost: 32_000,
    economyMult: 0.98,
    recruitMult: 1.08,
    upkeepMult: 0.9,
    attackMult: 1.12,
    defenseMult: 1.08,
    researchMult: 1.0,
    unrestDecayBonus: 0,
    summary: '+12% Serangan, +8% Pertahanan, -10% Biaya Tentara',
  },
  {
    id: 'law_elite_guard',
    category: 'military',
    name: 'Doktrin Garda Elit',
    cost: 42_000,
    economyMult: 0.95,
    recruitMult: 1.16,
    upkeepMult: 1.06,
    attackMult: 1.18,
    defenseMult: 1.12,
    researchMult: 1.0,
    unrestDecayBonus: 0,
    summary: '+18% Daya Gempur, +16% Rekrutmen, +12% Pertahanan Provinsi',
  },
  // Administration
  {
    id: 'law_decentralized',
    category: 'admin',
    name: 'Otonomi Daerah',
    cost: 0,
    economyMult: 1.0,
    recruitMult: 1.0,
    upkeepMult: 1.0,
    attackMult: 1.0,
    defenseMult: 1.0,
    researchMult: 1.0,
    unrestDecayBonus: 1.0,
    summary: 'Pemerintahan lokal standar, meredam kerusuhan ringan',
  },
  {
    id: 'law_central_bureaucracy',
    category: 'admin',
    name: 'Birokrasi Terpusat',
    cost: 30_000,
    economyMult: 1.12,
    recruitMult: 1.05,
    upkeepMult: 0.92,
    attackMult: 1.0,
    defenseMult: 1.04,
    researchMult: 1.05,
    unrestDecayBonus: 1.5,
    summary: '+12% Pajak Provinsi, -8% Biaya Rawat, +5% Riset',
  },
  {
    id: 'law_rapid_assimilation',
    category: 'admin',
    name: 'Dekrit Asimilasi Cepat',
    cost: 26_000,
    economyMult: 1.04,
    recruitMult: 1.06,
    upkeepMult: 0.96,
    attackMult: 1.0,
    defenseMult: 1.05,
    researchMult: 1.0,
    unrestDecayBonus: 4.5,
    summary: 'Asimilasi provinsi 3x lebih cepat, +6% Rekrutmen & +5% Pertahanan',
  },
  // Research
  {
    id: 'law_scholastic',
    category: 'research',
    name: 'Tradisi Skolastik',
    cost: 0,
    economyMult: 1.0,
    recruitMult: 1.0,
    upkeepMult: 1.0,
    attackMult: 1.0,
    defenseMult: 1.0,
    researchMult: 1.04,
    unrestDecayBonus: 0,
    summary: 'Kurikulum klasik (+4% Poin Riset)',
  },
  {
    id: 'law_open_universities',
    category: 'research',
    name: 'Universitas Terbuka',
    cost: 34_000,
    economyMult: 1.06,
    recruitMult: 1.0,
    upkeepMult: 0.97,
    attackMult: 1.0,
    defenseMult: 1.0,
    researchMult: 1.28,
    unrestDecayBonus: 0.8,
    summary: '+28% Kecepatan Riset Teknologi & +6% Ekonomi',
  },
  {
    id: 'law_war_science',
    category: 'research',
    name: 'Riset Pertahanan Terpadu',
    cost: 38_000,
    economyMult: 1.0,
    recruitMult: 1.05,
    upkeepMult: 0.95,
    attackMult: 1.09,
    defenseMult: 1.1,
    researchMult: 1.18,
    unrestDecayBonus: 0,
    summary: '+18% Riset, +9% Serangan & +10% Pertahanan Taktis',
  },
];

export const LAW_DEF_BY_ID: Record<NationalLawId, LawDef> = Object.fromEntries(
  LAW_DEFS.map((l) => [l.id, l])
) as Record<NationalLawId, LawDef>;

export function computeLawModifiers(laws?: Partial<Record<LawCategory, NationalLawId>>) {
  let economyMult = 1.0;
  let recruitMult = 1.0;
  let upkeepMult = 1.0;
  let attackMult = 1.0;
  let defenseMult = 1.0;
  let researchMult = 1.0;
  let unrestDecayBonus = 0;

  const cats: LawCategory[] = ['economy', 'military', 'admin', 'research'];
  for (let i = 0; i < cats.length; i++) {
    const cat = cats[i];
    const id = laws?.[cat] ?? DEFAULT_NATION_LAWS[cat];
    const def = LAW_DEF_BY_ID[id];
    if (!def) continue;
    economyMult *= def.economyMult;
    recruitMult *= def.recruitMult;
    upkeepMult *= def.upkeepMult;
    attackMult *= def.attackMult;
    defenseMult *= def.defenseMult;
    researchMult *= def.researchMult;
    unrestDecayBonus += def.unrestDecayBonus;
  }

  return {
    economyMult,
    recruitMult,
    upkeepMult,
    attackMult,
    defenseMult,
    researchMult,
    unrestDecayBonus,
  };
}

export interface GeneralSpecDef {
  spec: GeneralSpec;
  title: string;
  names: string[];
  baseAttackPct: number;
  baseDefensePct: number;
  baseSpeedPct: number;
  desc: string;
}

export const GENERAL_SPEC_DEFS: Record<GeneralSpec, GeneralSpecDef> = {
  attack: {
    spec: 'attack',
    title: 'Panglima Penyerbu',
    names: ['Gajah Mada', 'Erwin Rommel', 'Subutai Khan', 'Napoleon Vane'],
    baseAttackPct: 8,
    baseDefensePct: 2,
    baseSpeedPct: 5,
    desc: 'Spesialis terobosan garis depan (+Serangan & +Kecepatan Gelombang)',
  },
  defense: {
    spec: 'defense',
    title: 'Jenderal Benteng',
    names: ['Cut Nyak Dien', 'Bernard Monti', 'Carl Mannerheim', 'Yi Sun-sin'],
    baseAttackPct: 2,
    baseDefensePct: 10,
    baseSpeedPct: 0,
    desc: 'Ahli pertahanan wilayah & pengurangan korban pasukan bertahan',
  },
  siege: {
    spec: 'siege',
    title: 'Marsekal Pengepungan',
    names: ['Mehmed Al-Fatih', 'Georgy Zhukov', 'Diponegoro', 'Vauban Aurel'],
    baseAttackPct: 7,
    baseDefensePct: 4,
    baseSpeedPct: 2,
    desc: 'Menghancurkan pertahanan benteng & bunker provinsi lebih efektif',
  },
  logistics: {
    spec: 'logistics',
    title: 'Jenderal Logistik',
    names: ['Surya Kencana', 'Dwight Vance', 'Belisarius', 'Takeda Shingen'],
    baseAttackPct: 4,
    baseDefensePct: 5,
    baseSpeedPct: 8,
    desc: 'Mempercepat suplai pasukan jarak jauh & regenerasi tentara',
  },
};

export function getRecruitGeneralCost(existingCount: number): number {
  return Math.round(24_000 + Math.max(0, existingCount) * 18_000);
}

export function getPromoteGeneralCost(currentLevel: number): number {
  return Math.round(22_000 * Math.max(1, currentLevel) * 1.45);
}

export function getProvinceMaxSlots(economyLevel: number, baseTax: number): number {
  const safeEcon = Math.max(0, economyLevel);
  const taxSlot = baseTax >= 4.5 ? 1 : 0;
  return Math.max(2, Math.min(6, 2 + Math.floor(safeEcon / 2) + taxSlot));
}

export function getProvinceAssimilateCost(unrestPct: number, baseTax: number): number {
  if (unrestPct <= 0) return 0;
  return Math.max(
    4_500,
    Math.round((4_500 + unrestPct * 180 + Math.max(0, baseTax) * 650) / 500) * 500
  );
}

export interface SeasonDef {
  id: SeasonStage;
  name: string;
  shortName: string;
  durationSec: number;
  desc: string;
}

export const SEASON_ORDER: SeasonStage[] = ['spring', 'summer', 'autumn', 'winter'];

export const SEASON_DEFS: Record<SeasonStage, SeasonDef> = {
  spring: {
    id: 'spring',
    name: 'Musim Semi (Tanam Raya)',
    shortName: 'Semi',
    durationSec: 42,
    desc: '+15% Ekonomi & +18% Pertumbuhan di Dataran Subur & Rimba Tropis',
  },
  summer: {
    id: 'summer',
    name: 'Musim Kemarau Panjang',
    shortName: 'Kemarau',
    durationSec: 42,
    desc: 'Gurun & Savana alami resesi -28% pajak tanpa Lumbung Pangan/Pertanian',
  },
  autumn: {
    id: 'autumn',
    name: 'Musim Gugur (Panen Emas)',
    shortName: 'Gugur',
    durationSec: 42,
    desc: '+18% Pajak Panen & +12% Keuntungan Dagang Antar Pelabuhan',
  },
  winter: {
    id: 'winter',
    name: 'Musim Dingin Beku',
    shortName: 'Dingin',
    durationSec: 42,
    desc: 'Tundra & Dataran Tinggi merosot -30% pajak & suplai melambat tanpa Listrik/Logistik',
  },
};

export function getSeasonalBiomeModifier(
  season: SeasonStage,
  biome: BiomeType,
  granaryCount = 0,
  powerplantCount = 0
): { economyMult: number; modPct: number; isSlump: boolean } {
  const granaryMitigation = Math.min(0.8, granaryCount * 0.25);
  const powerMitigation = Math.min(0.8, powerplantCount * 0.25);

  if (season === 'spring') {
    if (biome === BiomeType.Fertile || biome === BiomeType.Forest) {
      return { economyMult: 1.15, modPct: 15, isSlump: false };
    }
    return { economyMult: 1.04, modPct: 4, isSlump: false };
  }
  if (season === 'summer') {
    if (biome === BiomeType.Desert) {
      const penalty = 0.28 * (1 - granaryMitigation);
      return { economyMult: 1 - penalty, modPct: -Math.round(penalty * 100), isSlump: penalty > 0.08 };
    }
    if (biome === BiomeType.Tundra) {
      return { economyMult: 1.12, modPct: 12, isSlump: false };
    }
    return { economyMult: 1.0, modPct: 0, isSlump: false };
  }
  if (season === 'autumn') {
    if (biome === BiomeType.Fertile) {
      return { economyMult: 1.18, modPct: 18, isSlump: false };
    }
    return { economyMult: 1.08, modPct: 8, isSlump: false };
  }
  // winter
  if (biome === BiomeType.Tundra || biome === BiomeType.Highland) {
    const penalty = (biome === BiomeType.Tundra ? 0.34 : 0.22) * (1 - powerMitigation);
    return { economyMult: 1 - penalty, modPct: -Math.round(penalty * 100), isSlump: penalty > 0.08 };
  }
  if (biome === BiomeType.Fertile) {
    const penalty = 0.1 * (1 - granaryMitigation * 0.6);
    return { economyMult: 1 - penalty, modPct: -Math.round(penalty * 100), isSlump: false };
  }
  return { economyMult: 1.0, modPct: 0, isSlump: false };
}

export interface WorldHistoryEventTemplate {
  id: string;
  title: string;
  kind: ActiveWorldEvent['kind'];
  desc: string;
  durationSec: number;
  minYear?: number;
  affectedBiome?: BiomeType;
  economyMult: number;
  popGrowthMult: number;
  regionHint: string;
}

export const WORLD_HISTORY_EVENTS: WorldHistoryEventTemplate[] = [
  {
    id: 'black_death',
    title: 'Wabah Musim Panas (Abad Pertengahan)',
    kind: 'plague',
    desc: 'Wabah penyakit memangkas pertumbuhan penduduk (-35%) dan ekonomi kota (-18%). Bangun Lumbung Pangan & perkuat sanitasi.',
    durationSec: 40,
    minYear: 1444,
    economyMult: 0.82,
    popGrowthMult: 0.65,
    regionHint: 'Seluruh Benua Padat',
  },
  {
    id: 'silk_caravan_boom',
    title: 'Kemakmuran Jalur Sutra & Gilda',
    kind: 'boom',
    desc: 'Kafilah dagang darat dan rempah meningkatkan pendapatan pasar (+20%) serta pertumbuhan kota.',
    durationSec: 36,
    minYear: 1444,
    economyMult: 1.2,
    popGrowthMult: 1.08,
    regionHint: 'Kota & Pasar Niaga',
  },
  {
    id: 'harvest_blessing',
    title: 'Panen Raya & Musim Subur',
    kind: 'boom',
    desc: 'Curah hujan ideal mendorong hasil pertanian (+18% pajak & +14% pertumbuhan di Dataran Subur).',
    durationSec: 34,
    minYear: 1444,
    affectedBiome: BiomeType.Fertile,
    economyMult: 1.18,
    popGrowthMult: 1.14,
    regionHint: 'Lembah & Dataran Subur',
  },
  {
    id: 'spice_age',
    title: 'Zaman Emas Rempah & Jalur Maritim',
    kind: 'boom',
    desc: 'Perdagangan rempah samudra melimpah (+22% ekonomi & pertumbuhan pelabuhan).',
    durationSec: 34,
    minYear: 1444,
    affectedBiome: BiomeType.Forest,
    economyMult: 1.22,
    popGrowthMult: 1.1,
    regionHint: 'Kepulauan & Rimba Tropis',
  },
  {
    id: 'year_without_summer',
    title: 'Tahun Tanpa Musim Panas (Tambora 1816)',
    kind: 'slump',
    desc: 'Abu vulkanik global memicu gagal panen di Dataran Subur (-24% pajak & pertumbuhan).',
    durationSec: 36,
    minYear: 1750,
    affectedBiome: BiomeType.Fertile,
    economyMult: 0.76,
    popGrowthMult: 0.8,
    regionHint: 'Dataran Subur Dunia',
  },
  {
    id: 'industrial_boom',
    title: 'Revolusi Industri & Mesin Uap',
    kind: 'boom',
    desc: 'Gelombang inovasi mesin uap & niaga global melonjakkan pendapatan (+28%) serta poin riset.',
    durationSec: 36,
    minYear: 1790,
    economyMult: 1.28,
    popGrowthMult: 1.15,
    regionHint: 'Kota & Pusat Industri',
  },
  {
    id: 'springtime_nations',
    title: 'Musim Semi Bangsa-Bangsa (1848)',
    kind: 'history',
    desc: 'Gelombang nasionalisme memicu kerusuhan di provinsi non-inti namun mendorong reformasi Mahkamah.',
    durationSec: 32,
    minYear: 1820,
    economyMult: 0.94,
    popGrowthMult: 1.05,
    regionHint: 'Provinsi Belum Asimilasi',
  },
  {
    id: 'great_depression',
    title: 'Depresi Besar Global (1929)',
    kind: 'slump',
    desc: 'Krisis pasar modal menurunkan pajak & perdagangan dunia (-26%) sementara gelombang ketegangan politik meningkat.',
    durationSec: 38,
    minYear: 1900,
    economyMult: 0.74,
    popGrowthMult: 0.95,
    regionHint: 'Jaringan Ekonomi & Bank',
  },
  {
    id: 'oil_shock',
    title: 'Krisis Energi Dunia (1973)',
    kind: 'slump',
    desc: 'Gangguan suplai minyak memperlambat industri tanpa Kilang Energi & Pembangkit Listrik.',
    minYear: 1945,
    durationSec: 35,
    affectedBiome: BiomeType.Desert,
    economyMult: 0.8,
    popGrowthMult: 0.98,
    regionHint: 'Sabuk Industri & Gurun',
  },
];

export function computeIntelMetrics(params: {
  simTime: number;
  tilesCount: number;
  provincesCount: number;
  buildingsTotal: number;
  unlockedTechsCount: number;
  stability: number;
  aggressiveExpansion: number;
  alliesCount: number;
  vassalsCount: number;
  netGoldPerSec: number;
  grossGoldPerSec: number;
  resourceSynergyPct: number;
  zombieWarningActive: boolean;
  season: SeasonStage;
  isHumanMode: boolean;
}): IntelMetrics {
  const {
    tilesCount,
    provincesCount,
    buildingsTotal,
    unlockedTechsCount,
    stability,
    aggressiveExpansion,
    alliesCount,
    vassalsCount,
    netGoldPerSec,
    grossGoldPerSec,
    resourceSynergyPct,
    zombieWarningActive,
    season,
    isHumanMode,
  } = params;

  const tacticalEfficiencyPct = Math.min(
    100,
    Math.round(42 + Math.min(28, unlockedTechsCount * 4) + Math.min(30, resourceSynergyPct * 0.25))
  );
  const economicRoiPct =
    grossGoldPerSec > 0 ? Math.max(0, Math.min(100, Math.round((netGoldPerSec / grossGoldPerSec) * 100))) : 0;
  const diplomaticIndex = Math.max(
    0,
    Math.min(100, Math.round(stability * 0.55 + alliesCount * 10 + vassalsCount * 9 - aggressiveExpansion * 0.45))
  );

  const iqScore = Math.max(
    75,
    Math.min(
      165,
      Math.round(
        88 +
          Math.min(24, unlockedTechsCount * 3.2) +
          Math.min(18, economicRoiPct * 0.24) +
          Math.min(16, (buildingsTotal / Math.max(1, provincesCount)) * 35) +
          Math.min(12, resourceSynergyPct * 0.1) +
          (tilesCount > 40 ? 6 : 0)
      )
    )
  );

  const eqScore = Math.max(
    75,
    Math.min(
      165,
      Math.round(
        85 +
          Math.min(26, stability * 0.26) +
          Math.min(22, alliesCount * 6 + vassalsCount * 5) -
          Math.min(24, aggressiveExpansion * 0.3) +
          (economicRoiPct > 25 ? 8 : 0)
      )
    )
  );

  const avg = (iqScore + eqScore) / 2;
  const overallGrade =
    avg >= 145 ? 'S+ (Negarawan Agung)' : avg >= 130 ? 'A (Ahli Strategi)' : avg >= 112 ? 'B+ (Kompeten)' : 'B (Berkembang)';

  let activeInsightTitle = 'Keseimbangan Ekonomi & Pertahanan';
  let activeInsightBody =
    'Bangun Bursa Dagang, Bank, dan Lumbung Pangan di provinsi bersinergi tinggi agar surplus emas stabil sebelum ekspansi militer.';
  let historyLesson =
    'Pelajaran Sejarah (Imperium Romawi & Majapahit): Penaklukan tanpa asimilasi & infrastruktur hukum (Mahkamah) memicu pemberontakan dari dalam.';

  if (zombieWarningActive) {
    activeInsightTitle = 'Darurat Wabah Zombie Ekstrem';
    activeInsightBody =
      'Horde Zombie tak menerima damai dan menyebar lewat kontak perbatasan. Bangun Benteng, Artileri, dan RS Medan, serta galang Jaminan/Aliansi global!';
    historyLesson =
      'Pelajaran Sejarah Krisis (Wabah Hitam 1347): Negara yang menutup jalur infeksi dengan pertahanan berlapis & karantina medis bertahan paling lama.';
  } else if (isHumanMode) {
    activeInsightTitle = 'Waspada Mode Manusia (300% AI Adu Domba)';
    activeInsightBody =
      'AI mengadu domba sekutumu dengan hasutan palsu & kontrak proxy. Bangun Biro Sandi & Mahkamah serta jaga stabilitas di atas 75%.';
    historyLesson =
      'Pelajaran Realpolitik (Kongres Wina & Machiavelli): Musuh terkuat memecah koalisi lawan dari dalam sebelum melancarkan serangan dua arah.';
  } else if (aggressiveExpansion >= 35) {
    activeInsightTitle = 'Tekanan Ekspansi Agresif (AE Tinggi)';
    activeInsightBody =
      'AE tinggi memicu koalisi musuh. Gunakan Perjanjian Damai, ciptakan Negara Boneka, atau tingkatkan stabilitas dengan Monumen.';
    historyLesson =
      'Pelajaran Sejarah (Era Napoleon 1813): Ekspansi tanpa diplomasi penyangga menyatukan seluruh kekuatan besar dalam koalisi balasan.';
  } else if (season === 'winter' || season === 'summer') {
    activeInsightTitle = season === 'winter' ? 'Mitigasi Resesi Musim Dingin' : 'Mitigasi Kemarau Panjang';
    activeInsightBody =
      season === 'winter'
        ? 'Tundra & Dataran Tinggi mengalami penurunan pajak -30%. Bangun Pembangkit Listrik & Logistik untuk menetralkan penalti.'
        : 'Wilayah Gurun rawan resesi pangan. Bangun Lumbung Pangan & Bursa Dagang agar arus emas tetap positif.';
    historyLesson =
      'Pelajaran Sejarah (Tambora 1816 & Invasi Musim Dingin): Logistik energi dan cadangan pangan menentukan siapa yang bertahan di musim ekstrem.';
  }

  return {
    iqScore,
    eqScore,
    overallGrade,
    tacticalEfficiencyPct,
    economicRoiPct,
    diplomaticIndex,
    activeInsightTitle,
    activeInsightBody,
    historyLesson,
  };
}

