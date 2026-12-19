import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors, type ColorToken } from '@/theme/tokens';

// Glyphs copied from the inline SVGs of design/project/*.dc.html (24×24, stroke icons).
const GLYPHS = {
  map: [
    <Path key="p" d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" />,
    <Circle key="c" cx="12" cy="9.5" r="2.5" />,
  ],
  friends: [
    <Circle key="c" cx="9" cy="8" r="3.5" />,
    <Path key="p" d="M2.5 20c0-3.6 3-6 6.5-6s6.5 2.4 6.5 6" />,
  ],
  contacts: [
    <Circle key="c" cx="9" cy="8" r="3.5" />,
    <Path key="p" d="M2.5 20c0-3.6 3-6 6.5-6s6.5 2.4 6.5 6" />,
    <Path key="q" d="M17 5.5a3 3 0 0 1 0 5.5M21.5 19c0-2.5-1.5-4.3-3.5-5" />,
  ],
  chat: [<Path key="p" d="M4 5h16v11H9l-5 4z" />],
  // The venue grid (former Friends tab, Dec 2026): nine squares, Instagram Explore style.
  grid: [
    <Rect key="a" x="3.5" y="3.5" width="7" height="7" rx="1.5" />,
    <Rect key="b" x="13.5" y="3.5" width="7" height="7" rx="1.5" />,
    <Rect key="c" x="3.5" y="13.5" width="7" height="7" rx="1.5" />,
    <Rect key="d" x="13.5" y="13.5" width="7" height="7" rx="1.5" />,
  ],
  feed: [
    <Rect key="r" x="3" y="3" width="18" height="18" rx="3" />,
    <Circle key="c" cx="9" cy="9" r="1.5" />,
    <Path key="p" d="M21 15l-5-5L5 21" />,
  ],
  profile: [
    <Circle key="c" cx="12" cy="8" r="4" />,
    <Path key="p" d="M4 21c0-4 3.5-6.5 8-6.5s8 2.5 8 6.5" />,
  ],
  search: [<Circle key="c" cx="11" cy="11" r="6.5" />, <Path key="p" d="M16 16l4 4" />],
  chevronRight: [<Path key="p" d="M9 6l6 6-6 6" />],
  chevronLeft: [<Path key="p" d="M15 6l-6 6 6 6" />],
  chevronDown: [<Path key="p" d="M5 9l7 7 7-7" />],
  plus: [<Path key="p" d="M12 5v14M5 12h14" />],
  play: [<Path key="p" d="M8 5.5v13l10.5-6.5z" />],
  // Film camera: "add a video".
  video: [
    <Rect key="r" x="3" y="6.5" width="12.5" height="11" rx="2" />,
    <Path key="p" d="M15.5 10.5l5-3v9l-5-3" />,
  ],
  minus: [<Path key="p" d="M5 12h14" />],
  close: [<Path key="p" d="M6 6l12 12M18 6L6 18" />],
  expand: [<Path key="p" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />],
  collapse: [<Path key="p" d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" />],
  check: [<Path key="p" d="M5 12l4.5 4.5L19 7" />],
  send: [<Path key="p" d="M5 12h14M13 6l6 6-6 6" />],
  heart: [
    <Path
      key="p"
      d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"
    />,
  ],
  star: [
    <Path key="p" d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z" />,
  ],
  // Speech bubble with a small star: "tell us what you think of this page".
  feedback: [
    <Path key="p" d="M4 4.5h16v12H9.5L4 20.5z" />,
    <Path key="q" d="M12 7.2l1.1 2.3 2.5.4-1.8 1.7.4 2.5-2.2-1.2-2.2 1.2.4-2.5-1.8-1.7 2.5-.4z" />,
  ],
  // Two sliders: the "filters" button of the map header.
  filters: [
    <Path key="p" d="M4 8h9M17 8h3M4 16h3M11 16h9" />,
    <Circle key="c" cx="15" cy="8" r="2" />,
    <Circle key="d" cx="9" cy="16" r="2" />,
  ],
  // Paper-plane arrow: "go to my location".
  locate: [<Path key="p" d="M20 4L4 11l7 2 2 7z" />],
  phone: [
    <Path
      key="p"
      d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z"
    />,
  ],
  globe: [
    <Circle key="c" cx="12" cy="12" r="8.5" />,
    <Path key="p" d="M3.5 12h17" />,
    <Path
      key="q"
      d="M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z"
    />,
  ],
  clock: [<Circle key="c" cx="12" cy="12" r="8.5" />, <Path key="p" d="M12 7.5V12l3 2" />],
  bell: [<Path key="p" d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z" />, <Path key="q" d="M10 21h4" />],
  pencil: [
    <Path key="p" d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z" />,
    <Path key="q" d="M14.5 6.5l3 3" />,
  ],
  camera: [
    <Rect key="r" x="3" y="6" width="18" height="14" rx="3" />,
    <Circle key="c" cx="12" cy="13" r="3.5" />,
    <Path key="p" d="M8 6l1.5-2h5L16 6" />,
  ],
  // Mirror: a vertical axis with a triangle on each side (flip a selfie in the photo preview).
  flip: [
    <Path key="a" d="M12 3v18" strokeDasharray="2 2" />,
    <Path key="l" d="M9 7L3 17h6z" />,
    <Path key="r" d="M15 7l6 10h-6z" />,
  ],
  eye: [
    <Path key="p" d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />,
    <Circle key="c" cx="12" cy="12" r="3" />,
  ],
  eyeOff: [
    <Path key="p" d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />,
    <Path key="q" d="M4 4l16 16" />,
  ],
  lock: [
    <Rect key="r" x="5" y="11" width="14" height="9" rx="2" />,
    <Path key="p" d="M8 11V8a4 4 0 0 1 8 0v3" />,
  ],
  // "@": the handle.
  at: [
    <Circle key="c" cx="12" cy="12" r="4" />,
    <Path key="p" d="M16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1" />,
  ],
  info: [<Circle key="c" cx="12" cy="12" r="8.5" />, <Path key="p" d="M12 11v5M12 8v.01" />],
  document: [<Path key="p" d="M7 3h7l4 4v14H7z" />, <Path key="q" d="M14 3v4h4M10 12h5M10 16h5" />],
} as const;

export type IconName = keyof typeof GLYPHS;
export const ICON_NAMES = Object.keys(GLYPHS) as IconName[];

type Props = {
  name: IconName;
  size?: number;
  color?: ColorToken;
  strokeWidth?: number;
  filled?: boolean;
};

export function Icon({
  name,
  size = 20,
  color = 'text',
  strokeWidth = 1.8,
  filled = false,
}: Props) {
  const stroke = colors[color];
  return (
    <Svg
      testID={`icon-${name}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? stroke : 'none'}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {GLYPHS[name]}
    </Svg>
  );
}
