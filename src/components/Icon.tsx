import React from 'react';
import Svg, {Circle, Path} from 'react-native-svg';

export type IconName =
  | 'scan'
  | 'edit'
  | 'folder'
  | 'settings'
  | 'cloud'
  | 'back'
  | 'chevron'
  | 'more'
  | 'search'
  | 'plus'
  | 'swap'
  | 'trash';

interface Props {
  name: IconName;
  color: string;
  size?: number;
  strokeWidth?: number;
}

/** Tracciati su griglia 24×24, solo contorno, estremi arrotondati. */
const PATHS: Record<
  Exclude<IconName, 'settings' | 'search' | 'more'>,
  string
> = {
  scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10',
  edit: 'M4 20h4L19 9l-4-4L4 16v4z',
  folder:
    'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z',
  cloud: 'M7 17a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4 4 0 0 1-1 8H7z',
  back: 'M15 5l-7 7 7 7',
  chevron: 'M9 5l7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  swap: 'M4 7h13l-3-3M20 17H7l3 3',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
};

/**
 * Icone dell'app, disegnate in SVG così hanno lo stesso tratto ovunque e
 * prendono il colore dal tema (le emoji di prima cambiavano da telefono a telefono).
 * Sono decorative: l'etichetta accessibile va sul pulsante che le contiene.
 */
export default function Icon({name, color, size = 22, strokeWidth = 2}: Props) {
  const stroke = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'settings' ? (
        <>
          <Circle cx={12} cy={12} r={3} {...stroke} />
          <Path
            d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"
            {...stroke}
          />
        </>
      ) : name === 'search' ? (
        <>
          <Circle cx={11} cy={11} r={7} {...stroke} />
          <Path d="M20 20l-3.5-3.5" {...stroke} />
        </>
      ) : name === 'more' ? (
        <>
          <Circle cx={12} cy={5} r={2} fill={color} />
          <Circle cx={12} cy={12} r={2} fill={color} />
          <Circle cx={12} cy={19} r={2} fill={color} />
        </>
      ) : (
        <Path d={PATHS[name]} {...stroke} />
      )}
    </Svg>
  );
}
