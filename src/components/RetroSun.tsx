import React from 'react';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import {SUNSET} from '../theme';

interface Props {
  width: number;
  height: number;
  /** Colore della card: le strisce del sole sono "tagli" di questo colore. */
  background: string;
  gridColor: string;
}

const SUN_R = 75;
const GRID_H = 90;

/**
 * Il sole al tramonto a strisce con la griglia in prospettiva: lo sfondo della
 * card "Scansiona". Solo decorazione, nascosta ai lettori di schermo.
 */
export default function RetroSun({
  width,
  height,
  background,
  gridColor,
}: Props) {
  const cx = width / 2;
  const cy = 26 + SUN_R;
  const top = height - GRID_H;
  // Strisce sempre più spesse verso il basso, come nel logo.
  const stripes = [
    [62, 6],
    [84, 6],
    [102, 6],
    [118, 6],
  ];
  const horizon = [10, 26, 48, 78];
  const rays = [0, 21, 42, 63, 84];
  return (
    <Svg
      width={width}
      height={height}
      style={{position: 'absolute', left: 0, top: 0}}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id="sun" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={SUNSET[0]} />
          <Stop offset="0.45" stopColor={SUNSET[1]} />
          <Stop offset="1" stopColor={SUNSET[2]} />
        </LinearGradient>
        <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={background} stopOpacity={0} />
          <Stop offset="0.85" stopColor={background} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Circle cx={cx} cy={cy} r={SUN_R} fill="url(#sun)" />
      {stripes.map(([y, h]) => (
        <Rect
          key={y}
          x={cx - SUN_R}
          y={cy - SUN_R + y}
          width={SUN_R * 2}
          height={h}
          fill={background}
        />
      ))}
      {horizon.map(y => (
        <Line
          key={`h${y}`}
          x1={0}
          y1={top + y}
          x2={width}
          y2={top + y}
          stroke={gridColor}
          strokeOpacity={0.55}
        />
      ))}
      {rays.map(dx => (
        <React.Fragment key={`r${dx}`}>
          <Line
            x1={cx - dx}
            y1={top}
            x2={cx - dx * 4}
            y2={height}
            stroke={gridColor}
            strokeOpacity={0.55}
          />
          {dx > 0 && (
            <Line
              x1={cx + dx}
              y1={top}
              x2={cx + dx * 4}
              y2={height}
              stroke={gridColor}
              strokeOpacity={0.55}
            />
          )}
        </React.Fragment>
      ))}
      <Rect x={0} y={top} width={width} height={GRID_H} fill="url(#fade)" />
    </Svg>
  );
}
