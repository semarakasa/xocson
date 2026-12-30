export type FlagCategory = 'modern' | 'historical' | 'classic';

export type FlagPattern =
  | 'bicolor_h'
  | 'bicolor_v'
  | 'tricolor_h'
  | 'tricolor_v'
  | 'nordic'
  | 'cross'
  | 'saltire'
  | 'canton'
  | 'stripes_h'
  | 'center_disc'
  | 'crescent'
  | 'chevron'
  | 'diamond'
  | 'diagonal'
  | 'quarter'
  | 'checker'
  | 'solid'
  | 'sunburst'
  | 'scandinavian_cross_double'
  | 'union';

export type FlagEmblem =
  | 'none'
  | 'star'
  | 'sun'
  | 'crown'
  | 'eagle'
  | 'spqr'
  | 'crescent_star'
  | 'crescent'
  | 'maple'
  | 'lotus'
  | 'skull'
  | 'shield'
  | 'ring'
  | 'wheel';

export interface FlagDef {
  id: string;
  name: string;
  category: FlagCategory;
  pattern: FlagPattern;
  bg: string;
  secondary: string;
  accent?: string;
  emblem?: FlagEmblem;
  emblemColor?: string;
  useNationBg?: boolean;
}

export const FLAG_DEFS: FlagDef[] = [
  // === NUSANTARA & KLASIK XOCSON ===
  { id: 'indonesia', name: 'Indonesia (Merah Putih)', category: 'modern', pattern: 'bicolor_h', bg: '#dc2626', secondary: '#ffffff', emblem: 'none' },
  { id: 'garuda', name: 'Garuda Emas', category: 'historical', pattern: 'bicolor_h', bg: '#b91c1c', secondary: '#ffffff', emblem: 'eagle', emblemColor: '#fbbf24' },
  { id: 'majapahit', name: 'Surya Majapahit', category: 'historical', pattern: 'stripes_h', bg: '#dc2626', secondary: '#ffffff', accent: '#fbbf24', emblem: 'sun', emblemColor: '#fbbf24' },
  { id: 'sriwijaya', name: 'Kemaharajaan Sriwijaya', category: 'historical', pattern: 'tricolor_h', bg: '#7c2d12', secondary: '#fbbf24', accent: '#991b1b', emblem: 'crown', emblemColor: '#ffffff' },
  { id: 'mataram_kuno', name: 'Mataram & Kesultanan Jawa', category: 'historical', pattern: 'bicolor_h', bg: '#065f46', secondary: '#f8fafc', emblem: 'sun', emblemColor: '#fbbf24' },
  { id: 'singhasari', name: 'Kerajaan Singhasari', category: 'historical', pattern: 'quarter', bg: '#991b1b', secondary: '#fbbf24', emblem: 'shield', emblemColor: '#ffffff' },
  { id: 'aceh_darussalam', name: 'Aceh Darussalam', category: 'historical', pattern: 'solid', bg: '#b91c1c', secondary: '#ffffff', emblem: 'crescent_star', emblemColor: '#ffffff' },
  { id: 'demak', name: 'Kesultanan Demak', category: 'historical', pattern: 'bicolor_v', bg: '#047857', secondary: '#ffffff', emblem: 'crescent_star', emblemColor: '#fbbf24' },
  { id: 'banten', name: 'Kesultanan Banten', category: 'historical', pattern: 'tricolor_h', bg: '#dc2626', secondary: '#f8fafc', accent: '#1e293b', emblem: 'star', emblemColor: '#fbbf24' },
  { id: 'gowa_tallo', name: 'Gowa-Tallo Makassar', category: 'historical', pattern: 'diagonal', bg: '#1d4ed8', secondary: '#dc2626', emblem: 'sun', emblemColor: '#fbbf24' },
  { id: 'tidore_ternate', name: 'Kesultanan Maluku (Ternate)', category: 'historical', pattern: 'bicolor_h', bg: '#fbbf24', secondary: '#dc2626', emblem: 'crown', emblemColor: '#ffffff' },
  { id: 'tarumanegara', name: 'Tarumanegara Purba', category: 'historical', pattern: 'center_disc', bg: '#1e3a8a', secondary: '#fbbf24', emblem: 'lotus', emblemColor: '#dc2626' },

  // === NEGARA MODERN ASIA & TIMUR TENGAH ===
  { id: 'japan', name: 'Jepang', category: 'modern', pattern: 'center_disc', bg: '#ffffff', secondary: '#dc2626', emblem: 'none' },
  { id: 'rising_sun', name: 'Kekaisaran Matahari Terbit', category: 'historical', pattern: 'sunburst', bg: '#f8fafc', secondary: '#dc2626', emblem: 'none' },
  { id: 'china', name: 'Tiongkok (RRT)', category: 'modern', pattern: 'solid', bg: '#dc2626', secondary: '#facc15', emblem: 'star', emblemColor: '#facc15' },
  { id: 'south_korea', name: 'Korea Selatan', category: 'modern', pattern: 'center_disc', bg: '#ffffff', secondary: '#dc2626', accent: '#1d4ed8', emblem: 'ring', emblemColor: '#1d4ed8' },
  { id: 'north_korea', name: 'Korea Utara', category: 'modern', pattern: 'tricolor_h', bg: '#1d4ed8', secondary: '#dc2626', accent: '#1d4ed8', emblem: 'star', emblemColor: '#ffffff' },
  { id: 'vietnam', name: 'Vietnam', category: 'modern', pattern: 'solid', bg: '#dc2626', secondary: '#facc15', emblem: 'star', emblemColor: '#facc15' },
  { id: 'thailand', name: 'Thailand', category: 'modern', pattern: 'tricolor_h', bg: '#dc2626', secondary: '#1e3a8a', accent: '#dc2626', emblem: 'none' },
  { id: 'malaysia', name: 'Malaysia', category: 'modern', pattern: 'canton', bg: '#dc2626', secondary: '#ffffff', accent: '#1e3a8a', emblem: 'crescent_star', emblemColor: '#facc15' },
  { id: 'singapore', name: 'Singapura', category: 'modern', pattern: 'bicolor_h', bg: '#dc2626', secondary: '#ffffff', emblem: 'crescent_star', emblemColor: '#ffffff' },
  { id: 'philippines', name: 'Filipina', category: 'modern', pattern: 'chevron', bg: '#1d4ed8', secondary: '#dc2626', accent: '#ffffff', emblem: 'sun', emblemColor: '#facc15' },
  { id: 'brunei', name: 'Brunei Darussalam', category: 'modern', pattern: 'diagonal', bg: '#facc15', secondary: '#ffffff', accent: '#0f172a', emblem: 'crescent', emblemColor: '#dc2626' },
  { id: 'myanmar', name: 'Myanmar', category: 'modern', pattern: 'tricolor_h', bg: '#facc15', secondary: '#16a34a', accent: '#dc2626', emblem: 'star', emblemColor: '#ffffff' },
  { id: 'cambodia', name: 'Kamboja', category: 'modern', pattern: 'tricolor_h', bg: '#1d4ed8', secondary: '#dc2626', accent: '#1d4ed8', emblem: 'crown', emblemColor: '#ffffff' },
  { id: 'laos', name: 'Laos', category: 'modern', pattern: 'tricolor_h', bg: '#dc2626', secondary: '#1e3a8a', accent: '#dc2626', emblem: 'ring', emblemColor: '#ffffff' },
  { id: 'india', name: 'India', category: 'modern', pattern: 'tricolor_h', bg: '#f97316', secondary: '#ffffff', accent: '#15803d', emblem: 'wheel', emblemColor: '#1d4ed8' },
  { id: 'pakistan', name: 'Pakistan', category: 'modern', pattern: 'bicolor_v', bg: '#ffffff', secondary: '#065f46', emblem: 'crescent_star', emblemColor: '#ffffff' },
  { id: 'bangladesh', name: 'Bangladesh', category: 'modern', pattern: 'center_disc', bg: '#065f46', secondary: '#dc2626', emblem: 'none' },
  { id: 'nepal', name: 'Nepal', category: 'modern', pattern: 'chevron', bg: '#1e3a8a', secondary: '#dc2626', accent: '#dc2626', emblem: 'sun', emblemColor: '#ffffff' },
  { id: 'sri_lanka', name: 'Sri Lanka', category: 'modern', pattern: 'solid', bg: '#7f1d1d', secondary: '#facc15', emblem: 'shield', emblemColor: '#facc15' },
  { id: 'iran', name: 'Iran', category: 'modern', pattern: 'tricolor_h', bg: '#16a34a', secondary: '#ffffff', accent: '#dc2626', emblem: 'crescent', emblemColor: '#dc2626' },
  { id: 'iraq', name: 'Irak', category: 'modern', pattern: 'tricolor_h', bg: '#dc2626', secondary: '#ffffff', accent: '#0f172a', emblem: 'star', emblemColor: '#16a34a' },
  { id: 'saudi_arabia', name: 'Arab Saudi', category: 'modern', pattern: 'solid', bg: '#15803d', secondary: '#ffffff', emblem: 'crescent', emblemColor: '#ffffff' },
  { id: 'turkey', name: 'Turki', category: 'modern', pattern: 'crescent', bg: '#dc2626', secondary: '#ffffff', accent: '#ffffff', emblem: 'none' },
  { id: 'egypt', name: 'Mesir', category: 'modern', pattern: 'tricolor_h', bg: '#dc2626', secondary: '#ffffff', accent: '#0f172a', emblem: 'eagle', emblemColor: '#d97706' },
  { id: 'uae', name: 'Uni Emirat Arab', category: 'modern', pattern: 'tricolor_h', bg: '#16a34a', secondary: '#ffffff', accent: '#0f172a', emblem: 'shield', emblemColor: '#dc2626' },
  { id: 'qatar', name: 'Qatar', category: 'modern', pattern: 'bicolor_v', bg: '#ffffff', secondary: '#881337', emblem: 'none' },
  { id: 'jordan', name: 'Yordania', category: 'modern', pattern: 'chevron', bg: '#0f172a', secondary: '#16a34a', accent: '#dc2626', emblem: 'star', emblemColor: '#ffffff' },
  { id: 'oman', name: 'Oman', category: 'modern', pattern: 'tricolor_h', bg: '#ffffff', secondary: '#dc2626', accent: '#16a34a', emblem: 'crown', emblemColor: '#ffffff' },
  { id: 'palestine', name: 'Palestina', category: 'modern', pattern: 'chevron', bg: '#0f172a', secondary: '#16a34a', accent: '#dc2626', emblem: 'none' },
  { id: 'israel', name: 'Israel', category: 'modern', pattern: 'tricolor_h', bg: '#1d4ed8', secondary: '#ffffff', accent: '#1d4ed8', emblem: 'star', emblemColor: '#1d4ed8' },
  { id: 'mongolia', name: 'Mongolia', category: 'modern', pattern: 'tricolor_v', bg: '#dc2626', secondary: '#1d4ed8', accent: '#dc2626', emblem: 'sun', emblemColor: '#facc15' },
  { id: 'kazakhstan', name: 'Kazakhstan', category: 'modern', pattern: 'solid', bg: '#0284c7', secondary: '#facc15', emblem: 'sun', emblemColor: '#facc15' },

  // === NEGARA MODERN EROPA ===
  { id: 'uk', name: 'Britania Raya', category: 'modern', pattern: 'union', bg: '#1e3a8a', secondary: '#ffffff', accent: '#dc2626', emblem: 'none' },
  { id: 'france', name: 'Prancis', category: 'modern', pattern: 'tricolor_v', bg: '#1d4ed8', secondary: '#ffffff', accent: '#dc2626', emblem: 'none' },
  { id: 'germany', name: 'Jerman', category: 'modern', pattern: 'tricolor_h', bg: '#0f172a', secondary: '#dc2626', accent: '#facc15', emblem: 'none' },
  { id: 'italy', name: 'Italia', category: 'modern', pattern: 'tricolor_v', bg: '#16a34a', secondary: '#ffffff', accent: '#dc2626', emblem: 'none' },
  { id: 'spain', name: 'Spanyol', category: 'modern', pattern: 'tricolor_h', bg: '#dc2626', secondary: '#facc15', accent: '#dc2626', emblem: 'crown', emblemColor: '#b91c1c' },
  { id: 'portugal', name: 'Portugal', category: 'modern', pattern: 'bicolor_v', bg: '#15803d', secondary: '#dc2626', emblem: 'shield', emblemColor: '#facc15' },
  { id: 'netherlands', name: 'Belanda', category: 'modern', pattern: 'tricolor_h', bg: '#dc2626', secondary: '#ffffff', accent: '#1d4ed8', emblem: 'none' },
  { id: 'belgium', name: 'Belgia', category: 'modern', pattern: 'tricolor_v', bg: '#0f172a', secondary: '#facc15', accent: '#dc2626', emblem: 'none' },
  { id: 'switzerland', name: 'Swiss', category: 'modern', pattern: 'cross', bg: '#dc2626', secondary: '#ffffff', emblem: 'none' },
  { id: 'austria', name: 'Austria', category: 'modern', pattern: 'tricolor_h', bg: '#dc2626', secondary: '#ffffff', accent: '#dc2626', emblem: 'none' },
  { id: 'poland', name: 'Polandia', category: 'modern', pattern: 'bicolor_h', bg: '#ffffff', secondary: '#dc2626', emblem: 'none' },
  { id: 'russia', name: 'Rusia', category: 'modern', pattern: 'tricolor_h', bg: '#ffffff', secondary: '#1d4ed8', accent: '#dc2626', emblem: 'none' },
  { id: 'ukraine', name: 'Ukraina', category: 'modern', pattern: 'bicolor_h', bg: '#0284c7', secondary: '#facc15', emblem: 'none' },
  { id: 'sweden', name: 'Swedia', category: 'modern', pattern: 'nordic', bg: '#0284c7', secondary: '#facc15', emblem: 'none' },
  { id: 'norway', name: 'Norwegia', category: 'modern', pattern: 'scandinavian_cross_double', bg: '#dc2626', secondary: '#ffffff', accent: '#1e3a8a', emblem: 'none' },
  { id: 'denmark', name: 'Denmark', category: 'modern', pattern: 'nordic', bg: '#dc2626', secondary: '#ffffff', emblem: 'none' },
  { id: 'finland', name: 'Finlandia', category: 'modern', pattern: 'nordic', bg: '#ffffff', secondary: '#1d4ed8', emblem: 'none' },
  { id: 'iceland', name: 'Islandia', category: 'modern', pattern: 'scandinavian_cross_double', bg: '#1d4ed8', secondary: '#ffffff', accent: '#dc2626', emblem: 'none' },
  { id: 'greece', name: 'Yunani', category: 'modern', pattern: 'canton', bg: '#0284c7', secondary: '#ffffff', accent: '#0284c7', emblem: 'shield', emblemColor: '#ffffff' },
  { id: 'hungary', name: 'Hungaria', category: 'modern', pattern: 'tricolor_h', bg: '#dc2626', secondary: '#ffffff', accent: '#15803d', emblem: 'none' },
  { id: 'czechia', name: 'Ceko', category: 'modern', pattern: 'chevron', bg: '#ffffff', secondary: '#dc2626', accent: '#1d4ed8', emblem: 'none' },
  { id: 'romania', name: 'Rumania', category: 'modern', pattern: 'tricolor_v', bg: '#1e3a8a', secondary: '#facc15', accent: '#dc2626', emblem: 'none' },
  { id: 'serbia', name: 'Serbia', category: 'modern', pattern: 'tricolor_h', bg: '#dc2626', secondary: '#1d4ed8', accent: '#ffffff', emblem: 'eagle', emblemColor: '#facc15' },
  { id: 'croatia', name: 'Kroasia', category: 'modern', pattern: 'tricolor_h', bg: '#dc2626', secondary: '#ffffff', accent: '#1d4ed8', emblem: 'shield', emblemColor: '#dc2626' },
  { id: 'ireland', name: 'Irlandia', category: 'modern', pattern: 'tricolor_v', bg: '#16a34a', secondary: '#ffffff', accent: '#f97316', emblem: 'none' },
  { id: 'scotland', name: 'Skotlandia', category: 'modern', pattern: 'saltire', bg: '#0284c7', secondary: '#ffffff', emblem: 'none' },
  { id: 'bulgaria', name: 'Bulgaria', category: 'modern', pattern: 'tricolor_h', bg: '#ffffff', secondary: '#16a34a', accent: '#dc2626', emblem: 'none' },

  // === NEGARA MODERN AMERIKA, AFRIKA & OSEANIA ===
  { id: 'usa', name: 'Amerika Serikat', category: 'modern', pattern: 'canton', bg: '#dc2626', secondary: '#ffffff', accent: '#1e3a8a', emblem: 'star', emblemColor: '#ffffff' },
  { id: 'canada', name: 'Kanada', category: 'modern', pattern: 'tricolor_v', bg: '#dc2626', secondary: '#ffffff', accent: '#dc2626', emblem: 'maple', emblemColor: '#dc2626' },
  { id: 'mexico', name: 'Meksiko', category: 'modern', pattern: 'tricolor_v', bg: '#15803d', secondary: '#ffffff', accent: '#dc2626', emblem: 'eagle', emblemColor: '#92400e' },
  { id: 'brazil', name: 'Brasil', category: 'modern', pattern: 'diamond', bg: '#16a34a', secondary: '#facc15', accent: '#1d4ed8', emblem: 'none' },
  { id: 'argentina', name: 'Argentina', category: 'modern', pattern: 'tricolor_h', bg: '#38bdf8', secondary: '#ffffff', accent: '#38bdf8', emblem: 'sun', emblemColor: '#f59e0b' },
  { id: 'chile', name: 'Chili', category: 'modern', pattern: 'canton', bg: '#ffffff', secondary: '#dc2626', accent: '#1e3a8a', emblem: 'star', emblemColor: '#ffffff' },
  { id: 'colombia', name: 'Kolombia', category: 'modern', pattern: 'tricolor_h', bg: '#facc15', secondary: '#1d4ed8', accent: '#dc2626', emblem: 'none' },
  { id: 'peru', name: 'Peru', category: 'modern', pattern: 'tricolor_v', bg: '#dc2626', secondary: '#ffffff', accent: '#dc2626', emblem: 'shield', emblemColor: '#facc15' },
  { id: 'venezuela', name: 'Venezuela', category: 'modern', pattern: 'tricolor_h', bg: '#facc15', secondary: '#1d4ed8', accent: '#dc2626', emblem: 'star', emblemColor: '#ffffff' },
  { id: 'cuba', name: 'Kuba', category: 'modern', pattern: 'chevron', bg: '#1d4ed8', secondary: '#ffffff', accent: '#dc2626', emblem: 'star', emblemColor: '#ffffff' },
  { id: 'uruguay', name: 'Uruguay', category: 'modern', pattern: 'canton', bg: '#ffffff', secondary: '#0284c7', accent: '#ffffff', emblem: 'sun', emblemColor: '#f59e0b' },
  { id: 'south_africa', name: 'Afrika Selatan', category: 'modern', pattern: 'chevron', bg: '#dc2626', secondary: '#1d4ed8', accent: '#16a34a', emblem: 'none' },
  { id: 'nigeria', name: 'Nigeria', category: 'modern', pattern: 'tricolor_v', bg: '#15803d', secondary: '#ffffff', accent: '#15803d', emblem: 'none' },
  { id: 'ethiopia', name: 'Etiopia', category: 'modern', pattern: 'tricolor_h', bg: '#16a34a', secondary: '#facc15', accent: '#dc2626', emblem: 'star', emblemColor: '#1d4ed8' },
  { id: 'kenya', name: 'Kenya', category: 'modern', pattern: 'tricolor_h', bg: '#0f172a', secondary: '#dc2626', accent: '#15803d', emblem: 'shield', emblemColor: '#ffffff' },
  { id: 'morocco', name: 'Maroko', category: 'modern', pattern: 'solid', bg: '#b91c1c', secondary: '#15803d', emblem: 'star', emblemColor: '#15803d' },
  { id: 'algeria', name: 'Aljazair', category: 'modern', pattern: 'bicolor_v', bg: '#15803d', secondary: '#ffffff', emblem: 'crescent_star', emblemColor: '#dc2626' },
  { id: 'ghana', name: 'Ghana', category: 'modern', pattern: 'tricolor_h', bg: '#dc2626', secondary: '#facc15', accent: '#15803d', emblem: 'star', emblemColor: '#0f172a' },
  { id: 'tanzania', name: 'Tanzania', category: 'modern', pattern: 'diagonal', bg: '#16a34a', secondary: '#0284c7', accent: '#0f172a', emblem: 'none' },
  { id: 'australia', name: 'Australia', category: 'modern', pattern: 'canton', bg: '#1e3a8a', secondary: '#1e3a8a', accent: '#dc2626', emblem: 'star', emblemColor: '#ffffff' },
  { id: 'new_zealand', name: 'Selandia Baru', category: 'modern', pattern: 'canton', bg: '#1e3a8a', secondary: '#1e3a8a', accent: '#dc2626', emblem: 'ring', emblemColor: '#dc2626' },

  // === KEKAISARAN & BANGSA SEJARAH DUNIA ===
  { id: 'roman_spqr', name: 'Imperium Romawi (SPQR)', category: 'historical', pattern: 'solid', bg: '#991b1b', secondary: '#fbbf24', emblem: 'spqr', emblemColor: '#fbbf24' },
  { id: 'byzantium_emp', name: 'Kekaisaran Bizantium', category: 'historical', pattern: 'quarter', bg: '#7f1d1d', secondary: '#fbbf24', emblem: 'eagle', emblemColor: '#fbbf24' },
  { id: 'ottoman_emp', name: 'Kesultanan Utsmaniyah (Ottoman)', category: 'historical', pattern: 'crescent', bg: '#991b1b', secondary: '#f8fafc', accent: '#fbbf24', emblem: 'none' },
  { id: 'abbasid', name: 'Khilafah Abbasiyah', category: 'historical', pattern: 'solid', bg: '#0f172a', secondary: '#fbbf24', emblem: 'crescent', emblemColor: '#fbbf24' },
  { id: 'umayyad', name: 'Khilafah Umayyah', category: 'historical', pattern: 'solid', bg: '#f8fafc', secondary: '#065f46', emblem: 'crescent_star', emblemColor: '#065f46' },
  { id: 'achaemenid_persia', name: 'Persia Akhemeniyah', category: 'historical', pattern: 'solid', bg: '#581c87', secondary: '#fbbf24', emblem: 'eagle', emblemColor: '#fbbf24' },
  { id: 'sassanid', name: 'Kekaisaran Sasaniyah', category: 'historical', pattern: 'quarter', bg: '#7c2d12', secondary: '#dc2626', emblem: 'sun', emblemColor: '#fbbf24' },
  { id: 'mongol_empire', name: 'Kekaisaran Mongol', category: 'historical', pattern: 'bicolor_v', bg: '#1e293b', secondary: '#0284c7', emblem: 'sun', emblemColor: '#fbbf24' },
  { id: 'qing_dynasty', name: 'Dinasti Qing', category: 'historical', pattern: 'diagonal', bg: '#facc15', secondary: '#fbbf24', emblem: 'ring', emblemColor: '#1d4ed8' },
  { id: 'ming_dynasty', name: 'Dinasti Ming', category: 'historical', pattern: 'solid', bg: '#b91c1c', secondary: '#fbbf24', emblem: 'sun', emblemColor: '#fbbf24' },
  { id: 'tang_dynasty', name: 'Dinasti Tang', category: 'historical', pattern: 'center_disc', bg: '#dc2626', secondary: '#facc15', emblem: 'crown', emblemColor: '#991b1b' },
  { id: 'han_dynasty', name: 'Dinasti Han', category: 'historical', pattern: 'solid', bg: '#1e293b', secondary: '#dc2626', emblem: 'shield', emblemColor: '#fbbf24' },
  { id: 'tokugawa', name: 'Keshogunan Tokugawa', category: 'historical', pattern: 'tricolor_h', bg: '#ffffff', secondary: '#0f172a', accent: '#ffffff', emblem: 'lotus', emblemColor: '#0f172a' },
  { id: 'prussia', name: 'Kerajaan Prusia', category: 'historical', pattern: 'tricolor_h', bg: '#0f172a', secondary: '#ffffff', accent: '#0f172a', emblem: 'eagle', emblemColor: '#0f172a' },
  { id: 'austria_hungary', name: 'Austria-Hongaria', category: 'historical', pattern: 'bicolor_h', bg: '#0f172a', secondary: '#facc15', emblem: 'crown', emblemColor: '#dc2626' },
  { id: 'russian_tsardom', name: 'Kekaisaran Rusia (Tsar)', category: 'historical', pattern: 'tricolor_h', bg: '#0f172a', secondary: '#facc15', accent: '#ffffff', emblem: 'eagle', emblemColor: '#fbbf24' },
  { id: 'napoleon_france', name: 'Kekaisaran Prancis (Napoleon)', category: 'historical', pattern: 'tricolor_v', bg: '#1e3a8a', secondary: '#ffffff', accent: '#b91c1c', emblem: 'eagle', emblemColor: '#fbbf24' },
  { id: 'british_empire', name: 'Imperium Britania', category: 'historical', pattern: 'union', bg: '#991b1b', secondary: '#ffffff', accent: '#1e3a8a', emblem: 'crown', emblemColor: '#fbbf24' },
  { id: 'spanish_empire', name: 'Imperium Spanyol (Burgundia)', category: 'historical', pattern: 'saltire', bg: '#f8fafc', secondary: '#b91c1c', emblem: 'crown', emblemColor: '#fbbf24' },
  { id: 'holy_roman', name: 'Kekaisaran Romawi Suci (HRE)', category: 'historical', pattern: 'solid', bg: '#facc15', secondary: '#0f172a', emblem: 'eagle', emblemColor: '#0f172a' },
  { id: 'venice_republic', name: 'Republik Venesia', category: 'historical', pattern: 'solid', bg: '#991b1b', secondary: '#fbbf24', emblem: 'shield', emblemColor: '#fbbf24' },
  { id: 'polish_lithuanian', name: 'Persemakmuran Polandia-Lituania', category: 'historical', pattern: 'tricolor_h', bg: '#dc2626', secondary: '#ffffff', accent: '#dc2626', emblem: 'eagle', emblemColor: '#fbbf24' },
  { id: 'inca_tawantinsuyu', name: 'Kekaisaran Inka (Tawantinsuyu)', category: 'historical', pattern: 'stripes_h', bg: '#dc2626', secondary: '#facc15', accent: '#0284c7', emblem: 'sun', emblemColor: '#ffffff' },
  { id: 'aztec_triple', name: 'Kekaisaran Aztek (Tenochtitlan)', category: 'historical', pattern: 'solid', bg: '#047857', secondary: '#fbbf24', emblem: 'eagle', emblemColor: '#fbbf24' },
  { id: 'maya_tikal', name: 'Peradaban Maya (Tikal)', category: 'historical', pattern: 'diamond', bg: '#0f766e', secondary: '#fbbf24', accent: '#dc2626', emblem: 'sun', emblemColor: '#ffffff' },
  { id: 'carthage_ancient', name: 'Republik Kartago', category: 'historical', pattern: 'solid', bg: '#581c87', secondary: '#fbbf24', emblem: 'crescent', emblemColor: '#fbbf24' },
  { id: 'pharaoh_egypt', name: 'Mesir Kuno (Firaun)', category: 'historical', pattern: 'bicolor_h', bg: '#f59e0b', secondary: '#1e3a8a', emblem: 'sun', emblemColor: '#facc15' },
  { id: 'sparta_shield', name: 'Kerajaan Sparta', category: 'historical', pattern: 'solid', bg: '#7f1d1d', secondary: '#fbbf24', emblem: 'shield', emblemColor: '#fbbf24' },
  { id: 'athens_owl', name: 'Polis Athena', category: 'historical', pattern: 'solid', bg: '#1d4ed8', secondary: '#f8fafc', emblem: 'lotus', emblemColor: '#fbbf24' },
  { id: 'macedonia_vergina', name: 'Makedonia (Aleksander Agung)', category: 'historical', pattern: 'sunburst', bg: '#991b1b', secondary: '#fbbf24', emblem: 'sun', emblemColor: '#fbbf24' },
  { id: 'zulu_kingdom', name: 'Kerajaan Zulu', category: 'historical', pattern: 'bicolor_h', bg: '#7c2d12', secondary: '#f8fafc', emblem: 'shield', emblemColor: '#0f172a' },
  { id: 'aksum_empire', name: 'Kekaisaran Aksum', category: 'historical', pattern: 'cross', bg: '#b45309', secondary: '#fbbf24', emblem: 'crown', emblemColor: '#ffffff' },
  { id: 'mali_empire', name: 'Kekaisaran Mali (Mansa Musa)', category: 'historical', pattern: 'solid', bg: '#15803d', secondary: '#fbbf24', emblem: 'crown', emblemColor: '#fbbf24' },
  { id: 'songhai_empire', name: 'Kekaisaran Songhai', category: 'historical', pattern: 'diagonal', bg: '#991b1b', secondary: '#fbbf24', emblem: 'crescent', emblemColor: '#ffffff' },
  { id: 'kalmar_union', name: 'Uni Kalmar', category: 'historical', pattern: 'nordic', bg: '#facc15', secondary: '#dc2626', emblem: 'none' },
  { id: 'viking_raven', name: 'Armada Viking Nordik', category: 'historical', pattern: 'solid', bg: '#0f172a', secondary: '#e2e8f0', emblem: 'shield', emblemColor: '#dc2626' },
  { id: 'mughal_empire', name: 'Kesultanan Mughal', category: 'historical', pattern: 'solid', bg: '#065f46', secondary: '#fbbf24', emblem: 'sun', emblemColor: '#fbbf24' },
  { id: 'khmer_angkor', name: 'Kekaisaran Khmer (Angkor)', category: 'historical', pattern: 'solid', bg: '#4c1d95', secondary: '#fbbf24', emblem: 'lotus', emblemColor: '#fbbf24' },
  { id: 'zombie_horde', name: 'Wabah Horde Zombie', category: 'historical', pattern: 'checker', bg: '#14532d', secondary: '#090d0b', emblem: 'skull', emblemColor: '#a3e635' },

  // === MOTIF KLASIK XOCSON (BACKWARDS COMPATIBLE) ===
  { id: 'nordic', name: 'Salib Nordik', category: 'classic', pattern: 'nordic', bg: '#1d4ed8', secondary: '#facc15', accent: '#ffffff', useNationBg: true },
  { id: 'tricolor_v', name: 'Triwarna Tegak', category: 'classic', pattern: 'tricolor_v', bg: '#2563eb', secondary: '#ffffff', accent: '#dc2626', useNationBg: true },
  { id: 'tricolor_h', name: 'Triwarna Datar', category: 'classic', pattern: 'tricolor_h', bg: '#1e293b', secondary: '#dc2626', accent: '#f59e0b', useNationBg: true },
  { id: 'crescent', name: 'Bulan Sabit', category: 'classic', pattern: 'crescent', bg: '#059669', secondary: '#ffffff', accent: '#facc15', useNationBg: true },
  { id: 'cross', name: 'Salib Kesatria', category: 'classic', pattern: 'cross', bg: '#0f172a', secondary: '#e2e8f0', accent: '#38bdf8', useNationBg: true },
  { id: 'diagonal', name: 'Panji Miring', category: 'classic', pattern: 'diagonal', bg: '#7c3aed', secondary: '#f59e0b', accent: '#ffffff', useNationBg: true },
  { id: 'diamond', name: 'Permata Zamrud', category: 'classic', pattern: 'diamond', bg: '#16a34a', secondary: '#facc15', accent: '#1d4ed8', useNationBg: true },
  { id: 'chevron', name: 'Tombak Timur', category: 'classic', pattern: 'chevron', bg: '#0284c7', secondary: '#f8fafc', accent: '#f97316', useNationBg: true },
  { id: 'canton', name: 'Bintang Samudra', category: 'classic', pattern: 'canton', bg: '#dc2626', secondary: '#ffffff', accent: '#1e3a8a', emblem: 'star', emblemColor: '#ffffff', useNationBg: true },
  { id: 'crown', name: 'Mahkota Raja', category: 'classic', pattern: 'solid', bg: '#4f46e5', secondary: '#fbbf24', accent: '#f8fafc', emblem: 'crown', emblemColor: '#fbbf24', useNationBg: true },
  { id: 'quarter', name: 'Catur Kerajaan', category: 'classic', pattern: 'quarter', bg: '#9f1239', secondary: '#f8fafc', accent: '#f59e0b', useNationBg: true },
  { id: 'checker', name: 'Panji Perang', category: 'classic', pattern: 'checker', bg: '#ea580c', secondary: '#0f172a', accent: '#f8fafc', useNationBg: true },
];

export type FlagId = string;

export const FLAG_BY_ID: Record<string, FlagDef> = Object.fromEntries(
  FLAG_DEFS.map((f) => [f.id, f])
);

const NAME_TO_FLAG_RULES: Array<[RegExp, string]> = [
  [/zombie|wabah|infeksi/i, 'zombie_horde'],
  [/majapahit/i, 'majapahit'],
  [/sriwijaya/i, 'sriwijaya'],
  [/mataram/i, 'mataram_kuno'],
  [/singhasari|singosari/i, 'singhasari'],
  [/aceh/i, 'aceh_darussalam'],
  [/demak/i, 'demak'],
  [/banten/i, 'banten'],
  [/gowa|makassar/i, 'gowa_tallo'],
  [/ternate|tidore|maluku/i, 'tidore_ternate'],
  [/taruma/i, 'tarumanegara'],
  [/indonesia|nusantara|garuda/i, 'indonesia'],
  [/jepang|japan/i, 'japan'],
  [/yamato|kyushu|hokkaido|tokugawa|edo/i, 'tokugawa'],
  [/tiongkok|china/i, 'china'],
  [/qing|manchu/i, 'qing_dynasty'],
  [/ming/i, 'ming_dynasty'],
  [/tang/i, 'tang_dynasty'],
  [/han|qin/i, 'han_dynasty'],
  [/korea|goryeo|joseon|silla/i, 'south_korea'],
  [/vietnam|dai viet|champa/i, 'vietnam'],
  [/thailand|siam|ayutthaya/i, 'thailand'],
  [/malaysia|malaka/i, 'malaysia'],
  [/singapura/i, 'singapore'],
  [/filipina|sulu/i, 'philippines'],
  [/brunei/i, 'brunei'],
  [/myanmar|burma|pagan/i, 'myanmar'],
  [/kamboja|khmer/i, 'khmer_angkor'],
  [/laos|lan xang/i, 'laos'],
  [/india|maurya|gupta|maratha|chola|vijayanagara/i, 'india'],
  [/mughal/i, 'mughal_empire'],
  [/pakistan/i, 'pakistan'],
  [/bangladesh|bengal/i, 'bangladesh'],
  [/nepal/i, 'nepal'],
  [/iran|persia|khorasan/i, 'iran'],
  [/irak|babilonia|assyria|sumeria|baghdad/i, 'iraq'],
  [/arab|hejaz|najd/i, 'saudi_arabia'],
  [/abbasiyah/i, 'abbasid'],
  [/umayyah/i, 'umayyad'],
  [/utsmaniyah|ottoman/i, 'ottoman_emp'],
  [/turki|anatolia/i, 'turkey'],
  [/mesir|kairo|iskandaria/i, 'egypt'],
  [/firaun/i, 'pharaoh_egypt'],
  [/mongol/i, 'mongol_empire'],
  [/romawi|roma|spqr/i, 'roman_spqr'],
  [/byzantium|bizantium|trebizond/i, 'byzantium_emp'],
  [/britania|inggris|wessex|mercia|northumbria/i, 'uk'],
  [/skotlandia|kaledonia/i, 'scotland'],
  [/irlandia/i, 'ireland'],
  [/prancis|normandia|aquitania|burgundia/i, 'france'],
  [/napoleon/i, 'napoleon_france'],
  [/jerman|bavaria|saxony|brandenburg|hannover/i, 'germany'],
  [/prusia/i, 'prussia'],
  [/italia|venice|venesia|milan|firenze|napoli|genova|sisilia/i, 'italy'],
  [/spanyol|kastila|aragon|kordoba|granada/i, 'spain'],
  [/portugal/i, 'portugal'],
  [/belanda|flanders/i, 'netherlands'],
  [/belgia|brabant/i, 'belgium'],
  [/swiss/i, 'switzerland'],
  [/austria/i, 'austria'],
  [/hungaria/i, 'hungary'],
  [/polandia|krakovia|lithuania/i, 'polish_lithuanian'],
  [/rusia|moskow|novgorod|siberia|kazan|kamchatka/i, 'russia'],
  [/ukraina|kiev/i, 'ukraine'],
  [/swedia/i, 'sweden'],
  [/norwegia|nordland|viking/i, 'norway'],
  [/denmark/i, 'denmark'],
  [/finlandia/i, 'finland'],
  [/yunani|athena/i, 'greece'],
  [/sparta/i, 'sparta_shield'],
  [/makedonia/i, 'macedonia_vergina'],
  [/amerika|texas|california|alaska|florida|louisiana/i, 'usa'],
  [/kanada|quebec|ontario|yukon/i, 'canada'],
  [/meksiko/i, 'mexico'],
  [/aztek/i, 'aztec_triple'],
  [/maya/i, 'maya_tikal'],
  [/inka/i, 'inca_tawantinsuyu'],
  [/brasil/i, 'brazil'],
  [/argentina|patagonia/i, 'argentina'],
  [/chili/i, 'chile'],
  [/kolombia/i, 'colombia'],
  [/peru/i, 'peru'],
  [/venezuela/i, 'venezuela'],
  [/kuba/i, 'cuba'],
  [/uruguay/i, 'uruguay'],
  [/maroko/i, 'morocco'],
  [/etiopia|aksum|nubia|kush/i, 'aksum_empire'],
  [/mali/i, 'mali_empire'],
  [/songhai/i, 'songhai_empire'],
  [/zulu/i, 'zulu_kingdom'],
  [/kartago/i, 'carthage_ancient'],
  [/australia|tasmania/i, 'australia'],
  [/selandia baru|oseania/i, 'new_zealand'],
];

export function assignBotFlag(nationName: string, index: number): FlagId {
  for (let i = 0; i < NAME_TO_FLAG_RULES.length; i++) {
    const [re, id] = NAME_TO_FLAG_RULES[i];
    if (re.test(nationName)) return id;
  }
  return FLAG_DEFS[index % FLAG_DEFS.length].id;
}

const FLAG_SPRITE_CACHE = new Map<string, HTMLCanvasElement>();

function drawCanvasStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.42;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(ang) * rad;
    const py = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawCanvasEmblem(
  ctx: CanvasRenderingContext2D,
  emblem: FlagEmblem | undefined,
  color: string,
  cx: number,
  cy: number,
  sh: number
) {
  if (!emblem || emblem === 'none') return;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  switch (emblem) {
    case 'star':
      drawCanvasStar(ctx, cx, cy, sh * 0.24, color);
      break;
    case 'sun': {
      ctx.beginPath();
      ctx.arc(cx, cy, sh * 0.19, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * sh * 0.2, cy + Math.sin(a) * sh * 0.2);
        ctx.lineTo(cx + Math.cos(a) * sh * 0.31, cy + Math.sin(a) * sh * 0.31);
        ctx.stroke();
      }
      break;
    }
    case 'crown':
      ctx.beginPath();
      ctx.moveTo(cx - sh * 0.32, cy + sh * 0.16);
      ctx.lineTo(cx - sh * 0.26, cy - sh * 0.18);
      ctx.lineTo(cx - sh * 0.08, cy + sh * 0.02);
      ctx.lineTo(cx, cy - sh * 0.24);
      ctx.lineTo(cx + sh * 0.08, cy + sh * 0.02);
      ctx.lineTo(cx + sh * 0.26, cy - sh * 0.18);
      ctx.lineTo(cx + sh * 0.32, cy + sh * 0.16);
      ctx.closePath();
      ctx.fill();
      break;
    case 'eagle':
      ctx.beginPath();
      ctx.moveTo(cx, cy - sh * 0.22);
      ctx.lineTo(cx + sh * 0.36, cy - sh * 0.06);
      ctx.lineTo(cx + sh * 0.18, cy + sh * 0.12);
      ctx.lineTo(cx, cy + sh * 0.24);
      ctx.lineTo(cx - sh * 0.18, cy + sh * 0.12);
      ctx.lineTo(cx - sh * 0.36, cy - sh * 0.06);
      ctx.closePath();
      ctx.fill();
      break;
    case 'spqr':
      ctx.fillRect(cx - sh * 0.35, cy - sh * 0.18, sh * 0.7, sh * 0.36);
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(cx - sh * 0.24, cy - sh * 0.08, sh * 0.48, sh * 0.16);
      break;
    case 'crescent':
    case 'crescent_star':
      ctx.beginPath();
      ctx.arc(cx - sh * 0.05, cy, sh * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(cx + sh * 0.06, cy, sh * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      if (emblem === 'crescent_star') {
        drawCanvasStar(ctx, cx + sh * 0.16, cy, sh * 0.11, color);
      }
      break;
    case 'maple':
    case 'lotus':
      ctx.beginPath();
      ctx.moveTo(cx, cy - sh * 0.26);
      ctx.lineTo(cx + sh * 0.24, cy + sh * 0.05);
      ctx.lineTo(cx + sh * 0.09, cy + sh * 0.05);
      ctx.lineTo(cx + sh * 0.12, cy + sh * 0.24);
      ctx.lineTo(cx - sh * 0.12, cy + sh * 0.24);
      ctx.lineTo(cx - sh * 0.09, cy + sh * 0.05);
      ctx.lineTo(cx - sh * 0.24, cy + sh * 0.05);
      ctx.closePath();
      ctx.fill();
      break;
    case 'skull':
      ctx.beginPath();
      ctx.arc(cx, cy - sh * 0.04, sh * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - sh * 0.12, cy + sh * 0.1, sh * 0.24, sh * 0.14);
      ctx.fillStyle = '#090d0b';
      ctx.fillRect(cx - sh * 0.1, cy - sh * 0.08, sh * 0.07, sh * 0.07);
      ctx.fillRect(cx + sh * 0.03, cy - sh * 0.08, sh * 0.07, sh * 0.07);
      break;
    case 'shield':
      ctx.beginPath();
      ctx.moveTo(cx - sh * 0.22, cy - sh * 0.2);
      ctx.lineTo(cx + sh * 0.22, cy - sh * 0.2);
      ctx.lineTo(cx + sh * 0.2, cy + sh * 0.06);
      ctx.lineTo(cx, cy + sh * 0.25);
      ctx.lineTo(cx - sh * 0.2, cy + sh * 0.06);
      ctx.closePath();
      ctx.fill();
      break;
    case 'ring':
    case 'wheel':
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, sh * 0.21, 0, Math.PI * 2);
      ctx.stroke();
      if (emblem === 'wheel') {
        ctx.beginPath();
        ctx.arc(cx, cy, sh * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
  }
}

/**
 * Draws a crisp miniature rectangular flag directly onto Canvas2D using cached offscreen sprites.
 */
export function drawCanvasFlag(
  ctx: CanvasRenderingContext2D,
  flagId: FlagId,
  nationHex: string,
  x: number,
  y: number,
  w: number,
  h: number
) {
  if (typeof document === 'undefined') return;
  const def = FLAG_BY_ID[flagId] ?? FLAG_DEFS[0];
  const bg = def.useNationBg ? (nationHex || def.bg) : def.bg;
  const cacheKey = `${def.id}|${bg}`;
  let sprite = FLAG_SPRITE_CACHE.get(cacheKey);

  if (!sprite) {
    if (FLAG_SPRITE_CACHE.size >= 512) {
      const firstKey = FLAG_SPRITE_CACHE.keys().next().value;
      if (firstKey !== undefined) FLAG_SPRITE_CACHE.delete(firstKey);
    }
    const sw = 36;
    const sh = 24;
    sprite = document.createElement('canvas');
    sprite.width = sw;
    sprite.height = sh;
    const sCtx = sprite.getContext('2d');
    if (sCtx) {
      const sec = def.secondary;
      const acc = def.accent ?? '#fbbf24';
      sCtx.fillStyle = bg;
      sCtx.fillRect(0, 0, sw, sh);

      switch (def.pattern) {
        case 'bicolor_h':
          sCtx.fillStyle = sec;
          sCtx.fillRect(0, sh * 0.5, sw, sh * 0.5);
          break;
        case 'bicolor_v':
          sCtx.fillStyle = sec;
          sCtx.fillRect(sw * 0.5, 0, sw * 0.5, sh);
          break;
        case 'tricolor_h':
          sCtx.fillStyle = sec;
          sCtx.fillRect(0, sh / 3, sw, sh / 3);
          sCtx.fillStyle = acc;
          sCtx.fillRect(0, (sh * 2) / 3, sw, sh / 3 + 0.5);
          break;
        case 'tricolor_v':
          sCtx.fillStyle = sec;
          sCtx.fillRect(sw / 3, 0, sw / 3, sh);
          sCtx.fillStyle = acc;
          sCtx.fillRect((sw * 2) / 3, 0, sw / 3 + 0.5, sh);
          break;
        case 'nordic':
          sCtx.fillStyle = sec;
          sCtx.fillRect(sw * 0.28, 0, sw * 0.16, sh);
          sCtx.fillRect(0, sh * 0.4, sw, sh * 0.2);
          break;
        case 'scandinavian_cross_double':
          sCtx.fillStyle = sec;
          sCtx.fillRect(sw * 0.25, 0, sw * 0.22, sh);
          sCtx.fillRect(0, sh * 0.35, sw, sh * 0.3);
          sCtx.fillStyle = acc;
          sCtx.fillRect(sw * 0.30, 0, sw * 0.12, sh);
          sCtx.fillRect(0, sh * 0.42, sw, sh * 0.16);
          break;
        case 'cross':
          sCtx.fillStyle = sec;
          sCtx.fillRect(sw * 0.42, 0, sw * 0.16, sh);
          sCtx.fillRect(0, sh * 0.38, sw, sh * 0.24);
          break;
        case 'saltire':
          sCtx.strokeStyle = sec;
          sCtx.lineWidth = 4;
          sCtx.beginPath();
          sCtx.moveTo(0, 0);
          sCtx.lineTo(sw, sh);
          sCtx.moveTo(sw, 0);
          sCtx.lineTo(0, sh);
          sCtx.stroke();
          break;
        case 'union':
          sCtx.strokeStyle = sec;
          sCtx.lineWidth = 4.2;
          sCtx.beginPath();
          sCtx.moveTo(0, 0);
          sCtx.lineTo(sw, sh);
          sCtx.moveTo(sw, 0);
          sCtx.lineTo(0, sh);
          sCtx.stroke();
          sCtx.fillStyle = sec;
          sCtx.fillRect(sw * 0.39, 0, sw * 0.22, sh);
          sCtx.fillRect(0, sh * 0.35, sw, sh * 0.3);
          sCtx.fillStyle = acc;
          sCtx.fillRect(sw * 0.43, 0, sw * 0.14, sh);
          sCtx.fillRect(0, sh * 0.41, sw, sh * 0.18);
          break;
        case 'stripes_h': {
          const stripes = 5;
          const stripeH = sh / stripes;
          for (let i = 0; i < stripes; i++) {
            sCtx.fillStyle = i % 2 === 0 ? bg : sec;
            sCtx.fillRect(0, i * stripeH, sw, stripeH + 0.5);
          }
          break;
        }
        case 'center_disc':
          sCtx.fillStyle = sec;
          sCtx.beginPath();
          sCtx.arc(sw * 0.5, sh * 0.5, Math.min(sw, sh) * 0.28, 0, Math.PI * 2);
          sCtx.fill();
          break;
        case 'sunburst':
          sCtx.fillStyle = sec;
          for (let i = 0; i < 8; i++) {
            const a0 = (i * Math.PI) / 4;
            const a1 = a0 + Math.PI / 8;
            sCtx.beginPath();
            sCtx.moveTo(sw * 0.5, sh * 0.5);
            sCtx.lineTo(sw * 0.5 + Math.cos(a0) * sw, sh * 0.5 + Math.sin(a0) * sw);
            sCtx.lineTo(sw * 0.5 + Math.cos(a1) * sw, sh * 0.5 + Math.sin(a1) * sw);
            sCtx.closePath();
            sCtx.fill();
          }
          sCtx.beginPath();
          sCtx.arc(sw * 0.5, sh * 0.5, sh * 0.24, 0, Math.PI * 2);
          sCtx.fill();
          break;
        case 'crescent':
          sCtx.fillStyle = sec;
          sCtx.beginPath();
          sCtx.arc(sw * 0.44, sh * 0.5, sh * 0.28, 0, Math.PI * 2);
          sCtx.fill();
          sCtx.fillStyle = bg;
          sCtx.beginPath();
          sCtx.arc(sw * 0.52, sh * 0.5, sh * 0.22, 0, Math.PI * 2);
          sCtx.fill();
          sCtx.fillStyle = acc;
          sCtx.beginPath();
          sCtx.arc(sw * 0.66, sh * 0.5, sh * 0.09, 0, Math.PI * 2);
          sCtx.fill();
          break;
        case 'diagonal':
          sCtx.fillStyle = sec;
          sCtx.beginPath();
          sCtx.moveTo(0, sh);
          sCtx.lineTo(sw, 0);
          sCtx.lineTo(sw, sh);
          sCtx.closePath();
          sCtx.fill();
          break;
        case 'diamond':
          sCtx.fillStyle = sec;
          sCtx.beginPath();
          sCtx.moveTo(sw * 0.5, sh * 0.14);
          sCtx.lineTo(sw * 0.84, sh * 0.5);
          sCtx.lineTo(sw * 0.5, sh * 0.86);
          sCtx.lineTo(sw * 0.16, sh * 0.5);
          sCtx.closePath();
          sCtx.fill();
          sCtx.fillStyle = acc;
          sCtx.beginPath();
          sCtx.arc(sw * 0.5, sh * 0.5, sh * 0.16, 0, Math.PI * 2);
          sCtx.fill();
          break;
        case 'chevron':
          sCtx.fillStyle = sec;
          sCtx.fillRect(0, sh * 0.5, sw, sh * 0.5);
          sCtx.fillStyle = acc;
          sCtx.beginPath();
          sCtx.moveTo(0, 0);
          sCtx.lineTo(sw * 0.48, sh * 0.5);
          sCtx.lineTo(0, sh);
          sCtx.closePath();
          sCtx.fill();
          break;
        case 'canton':
          sCtx.fillStyle = sec;
          sCtx.fillRect(0, sh * 0.25, sw, sh * 0.25);
          sCtx.fillRect(0, sh * 0.75, sw, sh * 0.25);
          sCtx.fillStyle = acc;
          sCtx.fillRect(0, 0, sw * 0.45, sh * 0.55);
          break;
        case 'quarter':
          sCtx.fillStyle = sec;
          sCtx.fillRect(sw * 0.5, 0, sw * 0.5, sh * 0.5);
          sCtx.fillRect(0, sh * 0.5, sw * 0.5, sh * 0.5);
          break;
        case 'checker':
          sCtx.fillStyle = sec;
          sCtx.fillRect(sw / 3, 0, sw / 3, sh * 0.5);
          sCtx.fillRect(0, sh * 0.5, sw / 3, sh * 0.5);
          sCtx.fillRect((sw * 2) / 3, sh * 0.5, sw / 3 + 0.5, sh * 0.5);
          break;
        case 'solid':
        default:
          break;
      }

      if (def.emblem && def.emblem !== 'none') {
        const ex = def.pattern === 'canton' ? sw * 0.225 : def.pattern === 'chevron' ? sw * 0.18 : sw * 0.5;
        const ey = def.pattern === 'canton' ? sh * 0.275 : sh * 0.5;
        drawCanvasEmblem(sCtx, def.emblem, def.emblemColor ?? acc, ex, ey, sh);
      }

      sCtx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      sCtx.lineWidth = 2;
      sCtx.strokeRect(1, 1, sw - 2, sh - 2);
    }
    FLAG_SPRITE_CACHE.set(cacheKey, sprite);
  }

  ctx.drawImage(sprite, x, y, w, h);
}
