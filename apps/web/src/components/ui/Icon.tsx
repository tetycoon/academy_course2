import type { ReactElement, SVGProps } from 'react';

/**
 * A small, dependency-free stroke-icon set shared across the site.
 * 24×24 grid, `currentColor`, 1.6 stroke — consistent weight everywhere so
 * icons never look borrowed from different families.
 */
export type IconName =
  | 'academic'
  | 'arrow-right'
  | 'award'
  | 'bell'
  | 'book'
  | 'briefcase'
  | 'brain'
  | 'calendar'
  | 'chart'
  | 'check'
  | 'check-circle'
  | 'chevron-down'
  | 'clock'
  | 'cloud'
  | 'code'
  | 'download'
  | 'expand'
  | 'eye'
  | 'eye-off'
  | 'home'
  | 'layers'
  | 'lock'
  | 'lock-open'
  | 'mail'
  | 'minimize'
  | 'palette'
  | 'pause'
  | 'play'
  | 'search'
  | 'shield'
  | 'sparkles'
  | 'support'
  | 'users'
  | 'video'
  | 'x';

const PATHS: Record<IconName, ReactElement> = {
  academic: (
    <>
      <path d="M12 4 2.5 9 12 14l9.5-5L12 4Z" />
      <path d="M6 11.2V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.8" />
      <path d="M21.5 9v5" />
    </>
  ),
  'arrow-right': (
    <>
      <path d="M4 12h15" />
      <path d="m13 6 6 6-6 6" />
    </>
  ),
  award: (
    <>
      <circle cx="12" cy="9" r="5.5" />
      <path d="m8.6 13.6-1.4 6.6 4.8-2.5 4.8 2.5-1.4-6.6" />
    </>
  ),
  bell: (
    <>
      <path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6Z" />
      <path d="M10.3 19a2 2 0 0 0 3.4 0" />
    </>
  ),
  book: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v14H6.5A2.5 2.5 0 0 0 4 19.5v-14Z" />
      <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H19v-5" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3" y="7.5" width="18" height="12.5" rx="2.5" />
      <path d="M8.5 7.5V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5" />
      <path d="M3 12.5h18" />
    </>
  ),
  brain: (
    <>
      <path d="M9.5 4.5a2.8 2.8 0 0 0-2.8 2.8A2.7 2.7 0 0 0 4.5 10a2.7 2.7 0 0 0 1.2 2.2A2.8 2.8 0 0 0 8 16.6v.4a2.5 2.5 0 0 0 4 2V6.9a2.5 2.5 0 0 0-2.5-2.4Z" />
      <path d="M14.5 4.5a2.8 2.8 0 0 1 2.8 2.8A2.7 2.7 0 0 1 19.5 10a2.7 2.7 0 0 1-1.2 2.2A2.8 2.8 0 0 1 16 16.6v.4a2.5 2.5 0 0 1-4 2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17" />
      <path d="M8 3v4M16 3v4" />
    </>
  ),
  chart: (
    <>
      <path d="M4 19.5h16" />
      <path d="M7 19.5V12M12 19.5V6.5M17 19.5v-5" />
    </>
  ),
  check: <path d="m4.5 12.5 5 5 10-11" />,
  'check-circle': (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.3 12.2 2.6 2.6 4.9-5.4" />
    </>
  ),
  'chevron-down': <path d="m6 9.5 6 6 6-6" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v5l3 2" />
    </>
  ),
  cloud: (
    <path d="M7 18.5a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17.4 9.6 3.9 3.9 0 0 1 17 18.5H7Z" />
  ),
  code: (
    <>
      <path d="m8.5 8.5-4 3.5 4 3.5" />
      <path d="m15.5 8.5 4 3.5-4 3.5" />
      <path d="m13.5 5.5-3 13" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v10" />
      <path d="m7.5 10 4.5 4.5L16.5 10" />
      <path d="M4.5 19.5h15" />
    </>
  ),
  expand: (
    <>
      <path d="M9 4H4v5" />
      <path d="M15 4h5v5" />
      <path d="M9 20H4v-5" />
      <path d="M15 20h5v-5" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  'eye-off': (
    <>
      <path d="M10.6 5.7A10.7 10.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a15.6 15.6 0 0 1-3.4 4.2" />
      <path d="M6.6 6.6C4 8.3 2.5 12 2.5 12a15.4 15.4 0 0 0 4.6 5.2A10.6 10.6 0 0 0 12 18.5c1 0 1.9-.14 2.8-.4" />
      <path d="M9.9 10a3 3 0 0 0 4.1 4.1" />
      <path d="M3.5 3.5l17 17" />
    </>
  ),
  home: (
    <>
      <path d="m3.5 10.5 8.5-7 8.5 7" />
      <path d="M5.5 9v9.5a1 1 0 0 0 1 1H10v-5.5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5.5h3.5a1 1 0 0 0 1-1V9" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 8.5 4.5L12 12 3.5 7.5 12 3Z" />
      <path d="m4 12 8 4.3 8-4.3" />
      <path d="m4 16.4 8 4.3 8-4.3" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="9.5" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </>
  ),
  'lock-open': (
    <>
      <rect x="4.5" y="10.5" width="15" height="9.5" rx="2.5" />
      <path d="M8.5 10.5v-3a3.5 3.5 0 0 1 6.9-.8" />
    </>
  ),
  mail: (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.2" />
      <path d="m4.5 6.5 7.5 6 7.5-6" />
    </>
  ),
  minimize: (
    <>
      <path d="M4 9h5V4" />
      <path d="M20 9h-5V4" />
      <path d="M4 15h5v5" />
      <path d="M20 15h-5v5" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.2 0 2-.8 2-1.8 0-.6-.3-1-.6-1.4-.3-.4-.6-.8-.6-1.3 0-1 .8-1.8 1.8-1.8h1.3a4.6 4.6 0 0 0 4.6-4.6C20.5 6.6 16.7 3.5 12 3.5Z" />
      <circle cx="8" cy="10" r="1" />
      <circle cx="12" cy="7.5" r="1" />
      <circle cx="16" cy="10" r="1" />
    </>
  ),
  pause: (
    <>
      <path d="M8 6v12" />
      <path d="M16 6v12" />
    </>
  ),
  play: <path d="M9 6.5 17.5 12 9 17.5v-11Z" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.5 5 6.2v5.1c0 4.2 2.8 7.6 7 9.2 4.2-1.6 7-5 7-9.2V6.2L12 3.5Z" />
      <path d="m9.2 12 2 2 3.6-4" />
    </>
  ),
  sparkles: (
    <>
      <path d="m12 3.5 1.6 4.3 4.4 1.7-4.4 1.7L12 15.5l-1.6-4.3L6 9.5l4.4-1.7L12 3.5Z" />
      <path d="M18.5 15.5 19.3 18l2.2.9-2.2.8-.8 2.3-.9-2.3-2.1-.8 2.1-.9.9-2.5Z" />
    </>
  ),
  support: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="3.5" />
      <path d="m6 6 3.5 3.5M18 6l-3.5 3.5M6 18l3.5-3.5M18 18l-3.5-3.5" />
    </>
  ),
  users: (
    <>
      <circle cx="9.5" cy="8.5" r="3.5" />
      <path d="M3.5 19.5a6 6 0 0 1 12 0" />
      <path d="M16 5.4a3.5 3.5 0 0 1 0 6.7" />
      <path d="M17.5 14.4a6 6 0 0 1 3 5.1" />
    </>
  ),
  video: (
    <>
      <rect x="3" y="6" width="13" height="12" rx="2.5" />
      <path d="m16 11 5-3v8l-5-3" />
    </>
  ),
  x: <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />,
};

interface IconProps extends SVGProps<SVGSVGElement> {
  name: IconName;
  /** Pixel size for both dimensions. */
  size?: number;
}

export function Icon({ name, size = 20, className, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}
