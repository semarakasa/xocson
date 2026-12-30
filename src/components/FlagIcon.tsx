import React from 'react';
import { FLAG_BY_ID, FLAG_DEFS, FlagEmblem, FlagId } from '../game/flags';

interface FlagIconProps {
  flagId: FlagId;
  colorHex?: string;
  className?: string;
}

function renderSvgEmblem(emblem: FlagEmblem | undefined, color: string, cx: number, cy: number) {
  if (!emblem || emblem === 'none') return null;
  switch (emblem) {
    case 'star':
      return (
        <polygon
          points={`${cx},${cy - 3.6} ${cx + 1.1},${cy - 1.1} ${cx + 3.6},${cy - 1.1} ${cx + 1.6},${cy + 0.7} ${cx + 2.3},${cy + 3.3} ${cx},${cy + 1.7} ${cx - 2.3},${cy + 3.3} ${cx - 1.6},${cy + 0.7} ${cx - 3.6},${cy - 1.1} ${cx - 1.1},${cy - 1.1}`}
          fill={color}
        />
      );
    case 'sun':
      return (
        <g>
          <circle cx={cx} cy={cy} r="2.7" fill={color} />
          <line x1={cx - 4.4} y1={cy} x2={cx + 4.4} y2={cy} stroke={color} strokeWidth="0.9" />
          <line x1={cx} y1={cy - 4.4} x2={cx} y2={cy + 4.4} stroke={color} strokeWidth="0.9" />
          <line x1={cx - 3.1} y1={cy - 3.1} x2={cx + 3.1} y2={cy + 3.1} stroke={color} strokeWidth="0.8" />
          <line x1={cx + 3.1} y1={cy - 3.1} x2={cx - 3.1} y2={cy + 3.1} stroke={color} strokeWidth="0.8" />
        </g>
      );
    case 'crown':
      return (
        <polygon
          points={`${cx - 4.2},${cy + 2.4} ${cx - 3.5},${cy - 2.2} ${cx - 1.2},${cy + 0.3} ${cx},${cy - 3} ${cx + 1.2},${cy + 0.3} ${cx + 3.5},${cy - 2.2} ${cx + 4.2},${cy + 2.4}`}
          fill={color}
        />
      );
    case 'eagle':
      return (
        <polygon
          points={`${cx},${cy - 3} ${cx + 4.8},${cy - 0.8} ${cx + 2.2},${cy + 1.6} ${cx},${cy + 3.2} ${cx - 2.2},${cy + 1.6} ${cx - 4.8},${cy - 0.8}`}
          fill={color}
        />
      );
    case 'spqr':
      return (
        <g>
          <rect x={cx - 4.6} y={cy - 2.3} width="9.2" height="4.6" rx="0.6" fill={color} />
          <text x={cx} y={cy + 1.1} textAnchor="middle" fontSize="3.1" fontWeight="bold" fill="#7f1d1d">
            SPQR
          </text>
        </g>
      );
    case 'crescent':
      return (
        <path
          d={`M ${cx + 1} ${cy - 3.2} A 3.2 3.2 0 1 0 ${cx + 1} ${cy + 3.2} A 2.5 2.5 0 1 1 ${cx + 1} ${cy - 3.2} Z`}
          fill={color}
        />
      );
    case 'crescent_star':
      return (
        <g>
          <path
            d={`M ${cx + 0.4} ${cy - 3.2} A 3.2 3.2 0 1 0 ${cx + 0.4} ${cy + 3.2} A 2.5 2.5 0 1 1 ${cx + 0.4} ${cy - 3.2} Z`}
            fill={color}
          />
          <circle cx={cx + 2.5} cy={cy} r="1.2" fill={color} />
        </g>
      );
    case 'maple':
    case 'lotus':
      return (
        <polygon
          points={`${cx},${cy - 3.6} ${cx + 3.2},${cy + 0.6} ${cx + 1.2},${cy + 0.6} ${cx + 1.6},${cy + 3.2} ${cx - 1.6},${cy + 3.2} ${cx - 1.2},${cy + 0.6} ${cx - 3.2},${cy + 0.6}`}
          fill={color}
        />
      );
    case 'skull':
      return (
        <g>
          <circle cx={cx} cy={cy - 0.5} r="2.9" fill={color} />
          <rect x={cx - 1.5} y={cy + 1.2} width="3" height="2" fill={color} />
          <rect x={cx - 1.4} y={cy - 1.1} width="1" height="1" fill="#090d0b" />
          <rect x={cx + 0.4} y={cy - 1.1} width="1" height="1" fill="#090d0b" />
        </g>
      );
    case 'shield':
      return (
        <polygon
          points={`${cx - 3},${cy - 2.6} ${cx + 3},${cy - 2.6} ${cx + 2.6},${cy + 0.8} ${cx},${cy + 3.4} ${cx - 2.6},${cy + 0.8}`}
          fill={color}
        />
      );
    case 'ring':
      return <circle cx={cx} cy={cy} r="2.8" fill="none" stroke={color} strokeWidth="1.4" />;
    case 'wheel':
      return (
        <g>
          <circle cx={cx} cy={cy} r="2.8" fill="none" stroke={color} strokeWidth="1.1" />
          <circle cx={cx} cy={cy} r="0.9" fill={color} />
        </g>
      );
  }
}

export const FlagIcon: React.FC<FlagIconProps> = React.memo(({
  flagId,
  colorHex,
  className = 'w-5 h-3.5 rounded-[2px] border border-white/50 shrink-0',
}) => {
  const def = FLAG_BY_ID[flagId] ?? FLAG_DEFS[0];
  const bg = def.useNationBg ? (colorHex ?? def.bg) : def.bg;
  const sec = def.secondary;
  const acc = def.accent ?? '#fbbf24';
  const embColor = def.emblemColor ?? acc;
  const ex = def.pattern === 'canton' ? 5.5 : def.pattern === 'chevron' ? 4.4 : 12;
  const ey = def.pattern === 'canton' ? 4.4 : 8;

  return (
    <svg viewBox="0 0 24 16" className={className} aria-label={def.name}>
      <rect width="24" height="16" fill={bg} />
      {def.pattern === 'bicolor_h' && <rect y="8" width="24" height="8" fill={sec} />}
      {def.pattern === 'bicolor_v' && <rect x="12" width="12" height="16" fill={sec} />}
      {def.pattern === 'tricolor_h' && (
        <>
          <rect y="5.33" width="24" height="5.35" fill={sec} />
          <rect y="10.66" width="24" height="5.35" fill={acc} />
        </>
      )}
      {def.pattern === 'tricolor_v' && (
        <>
          <rect x="8" width="8" height="16" fill={sec} />
          <rect x="16" width="8" height="16" fill={acc} />
        </>
      )}
      {def.pattern === 'nordic' && (
        <>
          <rect x="6.5" width="3.8" height="16" fill={sec} />
          <rect y="6.1" width="24" height="3.8" fill={sec} />
        </>
      )}
      {def.pattern === 'scandinavian_cross_double' && (
        <>
          <rect x="5.8" width="5.2" height="16" fill={sec} />
          <rect y="5.4" width="24" height="5.2" fill={sec} />
          <rect x="7" width="2.8" height="16" fill={acc} />
          <rect y="6.6" width="24" height="2.8" fill={acc} />
        </>
      )}
      {def.pattern === 'cross' && (
        <>
          <rect x="10" width="4" height="16" fill={sec} />
          <rect y="6" width="24" height="4" fill={sec} />
        </>
      )}
      {def.pattern === 'saltire' && (
        <>
          <line x1="0" y1="0" x2="24" y2="16" stroke={sec} strokeWidth="2.8" />
          <line x1="24" y1="0" x2="0" y2="16" stroke={sec} strokeWidth="2.8" />
        </>
      )}
      {def.pattern === 'union' && (
        <>
          <line x1="0" y1="0" x2="24" y2="16" stroke={sec} strokeWidth="3" />
          <line x1="24" y1="0" x2="0" y2="16" stroke={sec} strokeWidth="3" />
          <rect x="9.4" width="5.2" height="16" fill={sec} />
          <rect y="5.5" width="24" height="5" fill={sec} />
          <rect x="10.4" width="3.2" height="16" fill={acc} />
          <rect y="6.5" width="24" height="3" fill={acc} />
        </>
      )}
      {def.pattern === 'stripes_h' && (
        <>
          <rect y="3.2" width="24" height="3.2" fill={sec} />
          <rect y="9.6" width="24" height="3.2" fill={sec} />
        </>
      )}
      {def.pattern === 'center_disc' && <circle cx="12" cy="8" r="4.5" fill={sec} />}
      {def.pattern === 'sunburst' && (
        <>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="12"
              y1="8"
              x2={12 + Math.cos((deg * Math.PI) / 180) * 15}
              y2={8 + Math.sin((deg * Math.PI) / 180) * 15}
              stroke={sec}
              strokeWidth="1.8"
            />
          ))}
          <circle cx="12" cy="8" r="3.6" fill={sec} />
        </>
      )}
      {def.pattern === 'crescent' && (
        <>
          <circle cx="10.5" cy="8" r="4.5" fill={sec} />
          <circle cx="12.3" cy="8" r="3.5" fill={bg} />
          <circle cx="16.2" cy="8" r="1.5" fill={acc} />
        </>
      )}
      {def.pattern === 'diagonal' && <polygon points="0,16 24,0 24,16" fill={sec} />}
      {def.pattern === 'diamond' && (
        <>
          <polygon points="12,2.2 20.4,8 12,13.8 3.6,8" fill={sec} />
          <circle cx="12" cy="8" r="2.6" fill={acc} />
        </>
      )}
      {def.pattern === 'chevron' && (
        <>
          <rect y="8" width="24" height="8" fill={sec} />
          <polygon points="0,0 11.5,8 0,16" fill={acc} />
        </>
      )}
      {def.pattern === 'canton' && (
        <>
          <rect y="4" width="24" height="4" fill={sec} />
          <rect y="12" width="24" height="4" fill={sec} />
          <rect width="11" height="8.8" fill={acc} />
        </>
      )}
      {def.pattern === 'quarter' && (
        <>
          <rect x="12" y="0" width="12" height="8" fill={sec} />
          <rect x="0" y="8" width="12" height="8" fill={sec} />
        </>
      )}
      {def.pattern === 'checker' && (
        <>
          <rect x="8" y="0" width="8" height="8" fill={sec} />
          <rect x="0" y="8" width="8" height="8" fill={sec} />
          <rect x="16" y="8" width="8" height="8" fill={sec} />
        </>
      )}
      {renderSvgEmblem(def.emblem, embColor, ex, ey)}
    </svg>
  );
});
