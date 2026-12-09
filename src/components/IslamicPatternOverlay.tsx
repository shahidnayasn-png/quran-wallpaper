import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';

interface IslamicPatternOverlayProps {
  color?: string;
  opacity?: number;
  tileSize?: number;
}

export const IslamicPatternOverlay: React.FC<IslamicPatternOverlayProps> = ({
  color = '#C49A45',
  opacity = 0.08,
  tileSize = 76,
}) => {
  const half = tileSize / 2;
  const inset = tileSize * 0.22;
  const square = tileSize - inset * 2;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern
            id="islamicStarTile"
            width={tileSize}
            height={tileSize}
            patternUnits="userSpaceOnUse"
          >
            <Rect
              x={inset}
              y={inset}
              width={square}
              height={square}
              fill="none"
              stroke={color}
              strokeWidth={1}
              strokeOpacity={opacity}
            />
            <Rect
              x={inset}
              y={inset}
              width={square}
              height={square}
              fill="none"
              stroke={color}
              strokeWidth={1}
              strokeOpacity={opacity}
              transform={`rotate(45 ${half} ${half})`}
            />
            <Circle
              cx={half}
              cy={half}
              r={half * 0.56}
              fill="none"
              stroke={color}
              strokeWidth={0.8}
              strokeOpacity={opacity * 0.8}
            />
            <Path
              d={`M0,${half} L${half},0 L${tileSize},${half} L${half},${tileSize} Z`}
              fill="none"
              stroke={color}
              strokeWidth={0.7}
              strokeOpacity={opacity * 0.65}
            />
          </Pattern>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#islamicStarTile)" />
      </Svg>
    </View>
  );
};

