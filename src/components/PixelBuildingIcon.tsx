import React from 'react';
import { BUILDING_PIXEL_SPRITES } from '../game/pixelSprites';
import { BuildingType } from '../game/types';

interface PixelBuildingIconProps {
  type: BuildingType;
  className?: string;
}

export const PixelBuildingIcon: React.FC<PixelBuildingIconProps> = ({
  type,
  className = 'w-5 h-5 shrink-0',
}) => {
  const spec = BUILDING_PIXEL_SPRITES[type] ?? BUILDING_PIXEL_SPRITES.city;
  return (
    <svg
      viewBox={`0 0 ${spec.size} ${spec.size}`}
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {spec.rows.map((row, y) =>
        row.split('').map((ch, x) => {
          const fill = spec.palette[ch];
          if (!fill) return null;
          return <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />;
        })
      )}
    </svg>
  );
};
