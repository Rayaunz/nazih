import React from 'react';
import Svg, { Path, Circle, Rect } from 'react-native-svg';

type P = { size?: number; color?: string; sw?: number };
const mk = (draw: (c: string) => React.ReactNode) =>
  React.memo(function Icon({ size = 24, color = '#17503B', sw = 1.8 }: P) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
        {draw(color)}
      </Svg>
    );
  });

export const IMic = mk(() => (<><Rect x="9" y="3" width="6" height="11" rx="3" /><Path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>));
export const IHome = mk(() => (<><Circle cx="12" cy="12" r="8" /><Circle cx="12" cy="12" r="2.5" /></>));
export const IChat = mk(() => <Path d="M4 5h16v11H9l-5 4V5z" />);
export const ISun = mk(() => (<><Circle cx="12" cy="12" r="4" /><Path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" /></>));
export const IClock = mk(() => (<><Circle cx="12" cy="13" r="8" /><Path d="M12 9v4l3 2M9 2h6" /></>));
export const IBook = mk(() => <Path d="M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13c-3-.5-6 0-8 1.5zM12 6v13" />);
export const ICap = mk(() => <Path d="M2 9l10-5 10 5-10 5L2 9zM6 11.5V16c2 2 10 2 12 0v-4.5" />);
export const ICalc = mk(() => (<><Rect x="5" y="3" width="14" height="18" rx="2" /><Path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01" /></>));
export const IBookmark = mk(() => <Path d="M6 4h12v17l-6-4-6 4V4z" />);
export const IGear = mk(() => (<><Circle cx="12" cy="12" r="3" /><Path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" /></>));
export const IBack = mk(() => <Path d="M9 5l7 7-7 7" />);
export const ISend = mk(() => <Path d="M12 19V5M5 12l7-7 7 7" />);
export const IStop = mk((c) => <Rect x="7" y="7" width="10" height="10" rx="2" fill={c} />);
export const IPlay = mk((c) => <Path d="M8 5v14l11-7z" fill={c} />);
export const IShare = mk(() => <Path d="M12 15V3M8 7l4-4 4 4M5 12v8h14v-8" />);
export const ITrash = mk(() => <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />);
export const IPlus = mk(() => <Path d="M12 5v14M5 12h14" />);
export const ISearch = mk(() => (<><Circle cx="11" cy="11" r="7" /><Path d="M20 20l-3.5-3.5" /></>));
export const ICheck = mk(() => <Path d="M5 12l5 5 9-10" />);
