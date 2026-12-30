import React from 'react';
import {
  Anchor,
  Ban,
  Coins,
  Crosshair,
  Crown,
  Flame,
  Flag,
  Handshake,
  Landmark,
  Route,
  ScrollText,
  ShieldCheck,
  Skull,
  Star,
  Sword,
  Swords,
  Unlock,
  X,
} from 'lucide-react';
import { BIOME_DEFS, BUILDING_DEFS, canBuildInBiome } from '../game/rules';
import { BiomeType, BuildingType, NukeType, TerrainType } from '../game/types';
import { PixelBuildingIcon } from './PixelBuildingIcon';

export interface RadialMenuState {
  open: boolean;
  clientX: number;
  clientY: number;
  gx: number;
  gy: number;
  tileOwnerId: number;
  tileOwnerName: string;
  biome: BiomeType;
  isWater: boolean;
  isOwnLand: boolean;
  isAlly: boolean;
  isMyVassal: boolean;
  isZombie?: boolean;
  hasTruce: boolean;
  hasTradePact: boolean;
  hasMilitaryAccess?: boolean;
  isGuaranteed?: boolean;
  hasEmbargo?: boolean;
  hasClaim?: boolean;
  isCoast: boolean;
  hasSilo: boolean;
  provinceName?: string;
  provinceSharePct?: number;
}

interface RadialMenuProps {
  menu: RadialMenuState;
  onClose: () => void;
  onAttack: (gx: number, gy: number) => void;
  onBoat: (gx: number, gy: number) => void;
  onBuild: (type: BuildingType, gx: number, gy: number) => void;
  onRelocateCapital?: (gx: number, gy: number) => void;
  onNuke: (type: NukeType, gx: number, gy: number) => void;
  onToggleAlliance: (targetId: number, currentlyAlly: boolean) => void;
  onToggleTradePact: (targetId: number, currentlyHasTrade: boolean) => void;
  onFormCommonwealth: (targetId: number) => void;
  onVassalize: (targetId: number) => void;
  onReleaseVassal: (targetId: number) => void;
  onAnnexVassal: (targetId: number) => void;
  onProposeTruce: (targetId: number) => void;
  onSendAid: (targetId: number, kind: 'gold' | 'troops') => void;
  onFundRebellion: (targetId: number) => void;
  onToggleMilitaryAccess?: (targetId: number) => void;
  onToggleGuarantee?: (targetId: number) => void;
  onToggleEmbargo?: (targetId: number) => void;
  onFabricateClaim?: (targetId: number) => void;
  onDemandVassalTribute?: (targetId: number) => void;
}

interface WheelAction {
  key: string;
  label: string;
  bg: string;
  disabled?: boolean;
  title?: string;
  icon: React.ReactNode;
  onClick: () => void;
}

export const RadialMenu: React.FC<RadialMenuProps> = ({
  menu,
  onClose,
  onAttack,
  onBoat,
  onBuild,
  onRelocateCapital,
  onNuke,
  onToggleAlliance,
  onToggleTradePact,
  onFormCommonwealth,
  onVassalize,
  onReleaseVassal,
  onAnnexVassal,
  onProposeTruce,
  onSendAid,
  onFundRebellion,
  onToggleMilitaryAccess,
  onToggleGuarantee,
  onToggleEmbargo,
  onFabricateClaim,
  onDemandVassalTribute,
}) => {
  if (!menu.open) return null;

  const actions: WheelAction[] = [];
  const biomeDef = BIOME_DEFS[menu.biome] ?? BIOME_DEFS[BiomeType.Fertile];

  if (menu.isOwnLand) {
    if (onRelocateCapital) {
      actions.push({
        key: 'relocate_capital',
        label: 'Ibu Kota',
        title: 'Pindah Ibu Kota ke petak ini (jeda 6 menit)',
        bg: 'bg-amber-700 hover:bg-amber-600 border-amber-300',
        icon: <Star className="w-4 h-4 text-amber-200 fill-amber-200" />,
        onClick: () => onRelocateCapital(menu.gx, menu.gy),
      });
    }

    const buildSpecs: Array<{
      key: BuildingType;
      label: string;
      border: string;
      coastOnly?: boolean;
    }> = [
      { key: 'city', label: 'Kota', border: 'border-sky-400/60' },
      { key: 'farm', label: 'Tani', border: 'border-lime-400/60' },
      { key: 'granary', label: 'Lumbung', border: 'border-amber-300/60' },
      { key: 'market', label: 'Bursa', border: 'border-emerald-400/60' },
      { key: 'bank', label: 'Bank', border: 'border-emerald-400/60' },
      { key: 'factory', label: 'Pabrik', border: 'border-amber-400/60' },
      { key: 'refinery', label: 'Kilang', border: 'border-orange-400/60' },
      { key: 'powerplant', label: 'Listrik', border: 'border-yellow-400/60' },
      { key: 'university', label: 'Univ', border: 'border-yellow-400/60' },
      { key: 'court', label: 'Mahkamah', border: 'border-cyan-300/60' },
      { key: 'monument', label: 'Monumen', border: 'border-amber-400/60' },
      { key: 'spy_hq', label: 'Sandi', border: 'border-violet-400/60' },
      { key: 'defense', label: 'Benteng', border: 'border-blue-400/60' },
      { key: 'bunker', label: 'Bunker', border: 'border-amber-400/60' },
      { key: 'barracks', label: 'Barak', border: 'border-rose-400/60' },
      { key: 'academy', label: 'Akademi', border: 'border-violet-400/60' },
      { key: 'arsenal', label: 'Arsenal', border: 'border-rose-400/60' },
      { key: 'airbase', label: 'P. Udara', border: 'border-violet-400/60' },
      { key: 'hospital', label: 'RS Medan', border: 'border-pink-400/60' },
      { key: 'logistics', label: 'Logistik', border: 'border-amber-300/60' },
      { key: 'artillery', label: 'Artileri', border: 'border-orange-400/60' },
      { key: 'intel', label: 'Intelijen', border: 'border-indigo-400/60' },
      { key: 'embassy', label: 'Kedutaan', border: 'border-teal-400/60' },
      { key: 'radar', label: 'Radar', border: 'border-cyan-400/60' },
      { key: 'port', label: 'Pelabuhan', border: 'border-cyan-400/60', coastOnly: true },
      { key: 'shipyard', label: 'Galangan', border: 'border-sky-400/60', coastOnly: true },
      { key: 'silo', label: 'Silo', border: 'border-rose-400/60' },
      { key: 'sam', label: 'SAM', border: 'border-emerald-400/60' },
    ];

    for (const spec of buildSpecs) {
      if (spec.coastOnly && !menu.isCoast) continue;
      const biomeCheck = canBuildInBiome(menu.biome, TerrainType.Plains, spec.key);
      const bDef = BUILDING_DEFS[spec.key];
      actions.push({
        key: spec.key,
        label: spec.label,
        disabled: !biomeCheck.ok,
        title: biomeCheck.ok
          ? `${bDef.name} (${biomeDef.name}): ${bDef.purposeSummary}`
          : biomeCheck.reason,
        bg: biomeCheck.ok
          ? `bg-[#142742] hover:bg-[#1f3d66] ${spec.border}`
          : 'bg-[#0b1320]/85 border-slate-700/50 opacity-45',
        icon: <PixelBuildingIcon type={spec.key} className="w-4 h-4 shrink-0" />,
        onClick: () => onBuild(spec.key, menu.gx, menu.gy),
      });
    }
  } else if (menu.isMyVassal && menu.tileOwnerId > 0) {
    actions.push(
      {
        key: 'annex',
        label: 'Aneksasi',
        bg: 'bg-amber-700 hover:bg-amber-600 border-amber-300',
        icon: <Crown className="w-4 h-4 text-white" />,
        onClick: () => onAnnexVassal(menu.tileOwnerId),
      },
      {
        key: 'commonwealth',
        label: 'Blok',
        bg: 'bg-cyan-700 hover:bg-cyan-600 border-cyan-300',
        icon: <Landmark className="w-4 h-4 text-white" />,
        onClick: () => onFormCommonwealth(menu.tileOwnerId),
      },
      {
        key: 'aid_gold',
        label: '+100K Emas',
        bg: 'bg-emerald-700 hover:bg-emerald-600 border-emerald-400',
        icon: <Coins className="w-4 h-4 text-white" />,
        onClick: () => onSendAid(menu.tileOwnerId, 'gold'),
      },
      {
        key: 'aid_troops',
        label: '+Pasukan',
        bg: 'bg-sky-700 hover:bg-sky-600 border-sky-400',
        icon: <Swords className="w-4 h-4 text-white" />,
        onClick: () => onSendAid(menu.tileOwnerId, 'troops'),
      },
      {
        key: 'release',
        label: 'Bebaskan',
        bg: 'bg-slate-700 hover:bg-slate-600 border-slate-400',
        icon: <Unlock className="w-4 h-4 text-white" />,
        onClick: () => onReleaseVassal(menu.tileOwnerId),
      }
    );
    if (onDemandVassalTribute) {
      actions.push({
        key: 'tribute',
        label: 'Upeti',
        title: 'Tarik upeti pajak & pasukan dari negara boneka',
        bg: 'bg-amber-800 hover:bg-amber-700 border-amber-400',
        icon: <Coins className="w-4 h-4 text-amber-200" />,
        onClick: () => onDemandVassalTribute(menu.tileOwnerId),
      });
    }
  } else {
    if (!menu.isWater && !menu.isAlly && !menu.hasTruce) {
      actions.push({
        key: 'attack',
        label: 'Serang',
        bg: 'bg-red-700 hover:bg-red-600 border-red-400',
        icon: <Sword className="w-4 h-4 text-white" />,
        onClick: () => onAttack(menu.gx, menu.gy),
      });
    }
    if (!menu.isAlly && !menu.hasTruce) {
      actions.push({
        key: 'boat',
        label: 'Kapal',
        bg: 'bg-sky-700 hover:bg-sky-600 border-sky-400',
        icon: <Anchor className="w-4 h-4 text-white" />,
        onClick: () => onBoat(menu.gx, menu.gy),
      });
    }
    if (menu.tileOwnerId > 0 && !menu.isZombie) {
      actions.push({
        key: 'trade',
        label: menu.hasTradePact ? 'Putus Dagang' : 'Dagang',
        title: menu.hasTradePact
          ? 'Hentikan Pakta Dagang'
          : 'Teken Pakta Dagang (+Pajak Dagang & Relasi)',
        bg: menu.hasTradePact
          ? 'bg-amber-800 hover:bg-amber-700 border-amber-400'
          : 'bg-teal-700 hover:bg-teal-600 border-teal-400',
        icon: <Coins className="w-4 h-4 text-white" />,
        onClick: () => onToggleTradePact(menu.tileOwnerId, menu.hasTradePact),
      });

      actions.push({
        key: 'ally',
        label: menu.isAlly ? 'Khianat' : 'Aliansi',
        bg: menu.isAlly
          ? 'bg-amber-700 hover:bg-amber-600 border-amber-400'
          : 'bg-emerald-700 hover:bg-emerald-600 border-emerald-400',
        icon: menu.isAlly ? (
          <Skull className="w-4 h-4 text-white" />
        ) : (
          <Handshake className="w-4 h-4 text-white" />
        ),
        onClick: () => onToggleAlliance(menu.tileOwnerId, menu.isAlly),
      });

      if (onToggleMilitaryAccess) {
        actions.push({
          key: 'mil_access',
          label: menu.hasMilitaryAccess ? 'Tutup Akses' : 'Akses Mil',
          title: 'Kesepakatan Akses Militer Lintas Wilayah',
          bg: menu.hasMilitaryAccess
            ? 'bg-sky-900 hover:bg-sky-800 border-sky-300'
            : 'bg-sky-700 hover:bg-sky-600 border-sky-400',
          icon: <Route className="w-4 h-4 text-white" />,
          onClick: () => onToggleMilitaryAccess(menu.tileOwnerId),
        });
      }

      if (onToggleGuarantee) {
        actions.push({
          key: 'guarantee',
          label: menu.isGuaranteed ? 'Cabut Jam' : 'Jaminan',
          title: 'Jaminan Kemerdekaan: otomatis membela jika negara ini diserang',
          bg: menu.isGuaranteed
            ? 'bg-emerald-900 hover:bg-emerald-800 border-emerald-300'
            : 'bg-indigo-700 hover:bg-indigo-600 border-indigo-400',
          icon: <ShieldCheck className="w-4 h-4 text-white" />,
          onClick: () => onToggleGuarantee(menu.tileOwnerId),
        });
      }

      if (menu.isAlly) {
        actions.push(
          {
            key: 'commonwealth',
            label: 'Persemakmuran',
            bg: 'bg-cyan-700 hover:bg-cyan-600 border-cyan-300',
            icon: <Landmark className="w-4 h-4 text-white" />,
            onClick: () => onFormCommonwealth(menu.tileOwnerId),
          },
          {
            key: 'aid_gold',
            label: '+100K Emas',
            bg: 'bg-teal-700 hover:bg-teal-600 border-teal-400',
            icon: <Coins className="w-4 h-4 text-white" />,
            onClick: () => onSendAid(menu.tileOwnerId, 'gold'),
          },
          {
            key: 'aid_troops',
            label: '+Pasukan',
            bg: 'bg-sky-700 hover:bg-sky-600 border-sky-400',
            icon: <Swords className="w-4 h-4 text-white" />,
            onClick: () => onSendAid(menu.tileOwnerId, 'troops'),
          }
        );
      } else {
        actions.push(
          {
            key: 'vassalize',
            label: 'Boneka',
            bg: 'bg-violet-700 hover:bg-violet-600 border-violet-300',
            icon: <Crown className="w-4 h-4 text-white" />,
            onClick: () => onVassalize(menu.tileOwnerId),
          },
          {
            key: 'truce',
            label: menu.hasTruce ? 'Damai' : 'Gencatan',
            bg: 'bg-slate-700 hover:bg-slate-600 border-slate-400',
            icon: <Flag className="w-3.5 h-3.5 text-white" />,
            onClick: () => onProposeTruce(menu.tileOwnerId),
          },
          {
            key: 'rebellion',
            label: 'Hasut',
            title: 'Hasut Pemberontak bersenjata di wilayah negara ini (120K Emas)',
            bg: 'bg-orange-700 hover:bg-orange-600 border-orange-400',
            icon: <Flame className="w-3.5 h-3.5 text-amber-200" />,
            onClick: () => onFundRebellion(menu.tileOwnerId),
          }
        );
        if (onToggleEmbargo) {
          actions.push({
            key: 'embargo',
            label: menu.hasEmbargo ? 'Buka Emb' : 'Embargo',
            title: 'Embargo Ekonomi: memangkas pajak dagang target (-20%)',
            bg: menu.hasEmbargo
              ? 'bg-rose-900 hover:bg-rose-800 border-rose-300'
              : 'bg-rose-800 hover:bg-rose-700 border-rose-400',
            icon: <Ban className="w-3.5 h-3.5 text-white" />,
            onClick: () => onToggleEmbargo(menu.tileOwnerId),
          });
        }
        if (onFabricateClaim) {
          actions.push({
            key: 'claim',
            label: menu.hasClaim ? 'Ada Klaim' : 'Klaim',
            disabled: menu.hasClaim,
            title: 'Buat Klaim Wilayah (-16% biaya pasukan serang, 25K Emas)',
            bg: menu.hasClaim
              ? 'bg-amber-900 border-amber-300 opacity-70'
              : 'bg-amber-700 hover:bg-amber-600 border-amber-400',
            icon: <ScrollText className="w-3.5 h-3.5 text-amber-100" />,
            onClick: () => onFabricateClaim(menu.tileOwnerId),
          });
        }
      }
    }
    if (menu.hasSilo && !menu.isAlly) {
      actions.push(
        {
          key: 'atom',
          label: 'B-Atom',
          bg: 'bg-rose-800 hover:bg-rose-700 border-rose-400',
          icon: <Crosshair className="w-3.5 h-3.5 text-amber-200" />,
          onClick: () => onNuke('atom', menu.gx, menu.gy),
        },
        {
          key: 'hydrogen',
          label: 'B-Hidro',
          bg: 'bg-orange-800 hover:bg-orange-700 border-orange-400',
          icon: <Crosshair className="w-3.5 h-3.5 text-yellow-200" />,
          onClick: () => onNuke('hydrogen', menu.gx, menu.gy),
        }
      );
    }
  }

  const useDualRing = actions.length > 14;
  const innerCount = useDualRing ? 10 : actions.length;
  const maxFitRadius = Math.floor(Math.min(window.innerWidth, window.innerHeight) * 0.36);
  const innerBaseRadius = useDualRing
    ? 78
    : actions.length >= 12
      ? 110
      : actions.length >= 8
        ? 88
        : actions.length >= 5
          ? 72
          : 58;
  const innerRadius = Math.min(innerBaseRadius, Math.max(54, useDualRing ? maxFitRadius * 0.62 : maxFitRadius));
  const outerRadius = useDualRing
    ? Math.min(Math.max(innerRadius + 46, 128), Math.max(96, maxFitRadius))
    : innerRadius;
  const ringSpan = useDualRing ? outerRadius : innerRadius;

  const cx = Math.max(ringSpan + 28, Math.min(window.innerWidth - ringSpan - 28, menu.clientX));
  const cy = Math.max(ringSpan + 28, Math.min(window.innerHeight - ringSpan - 28, menu.clientY));

  return (
    <div
      className="fixed inset-0 z-40"
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        className="absolute pointer-events-auto"
        style={{ left: cx, top: cy }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-400/25 bg-[#081526]/72 pointer-events-none"
          style={{ width: ringSpan * 2 + 58, height: ringSpan * 2 + 58 }}
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup menu radial"
          title={biomeDef.desc}
          className="absolute -translate-x-1/2 -translate-y-1/2 w-15 h-15 rounded-full bg-[#0d192c] border-2 border-slate-400/70 shadow-xl flex flex-col items-center justify-center text-slate-200 hover:text-white cursor-pointer z-10 px-1"
        >
          <X className="w-3.5 h-3.5" />
          <span className="text-[8px] font-bold uppercase tracking-tight leading-none mt-0.5 max-w-[52px] truncate">
            {menu.isWater
              ? 'Laut'
              : menu.isOwnLand
                ? 'Milikku'
                : menu.tileOwnerId === 0
                  ? 'Netral'
                  : menu.tileOwnerName}
          </span>
          {!menu.isWater && (
            <span className="text-[7px] text-sky-300 leading-none mt-0.5 max-w-[52px] truncate">
              {menu.isZombie
                ? 'Zombie'
                : menu.provinceName
                  ? `${menu.provinceName}${menu.provinceSharePct !== undefined ? ` ${menu.provinceSharePct}%` : ''}`
                  : biomeDef.name.split(' ')[0]}
            </span>
          )}
        </button>

        {actions.map((act, idx) => {
          const isOuter = useDualRing && idx >= innerCount;
          const ringTotal = isOuter ? actions.length - innerCount : innerCount;
          const ringIdx = isOuter ? idx - innerCount : idx;
          const r = isOuter ? outerRadius : innerRadius;
          const angleOffset = isOuter ? Math.PI / Math.max(1, ringTotal) : 0;
          const angle = -Math.PI / 2 + angleOffset + (ringIdx / Math.max(1, ringTotal)) * Math.PI * 2;
          const ax = Math.cos(angle) * r;
          const ay = Math.sin(angle) * r;
          return (
            <button
              key={act.key}
              type="button"
              disabled={act.disabled}
              title={act.title}
              onClick={() => {
                if (act.disabled) return;
                act.onClick();
                onClose();
              }}
              style={{ transform: `translate(calc(-50% + ${ax}px), calc(-50% + ${ay}px))` }}
              className={`absolute ${
                useDualRing
                  ? 'w-10 h-10'
                  : actions.length >= 10
                    ? 'w-10 h-10'
                    : actions.length >= 7
                      ? 'w-11 h-11'
                      : 'w-12 h-12'
              } rounded-full border shadow-lg flex flex-col items-center justify-center gap-0.5 text-white cursor-pointer disabled:cursor-not-allowed transition-transform hover:scale-110 ${act.bg}`}
            >
              {act.icon}
              <span className="text-[7px] font-bold leading-none whitespace-nowrap max-w-[38px] truncate">
                {act.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
