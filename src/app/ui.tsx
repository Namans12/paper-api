import { useId, type ReactNode, type SVGProps } from 'react';
import { STATUS_LABEL, type Reading, type Status } from '../domain/types';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 18, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...rest}>
      {children}
    </svg>
  );
}

export const Icon = {
  Desk: (p: IconProps) => (<Svg {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M9 10v10" /></Svg>),
  Sheet: (p: IconProps) => (<Svg {...p}><path d="M6 3h9l4 4v14H6z" /><path d="M15 3v4h4M9 12h6M9 16h6" /></Svg>),
  Camera: (p: IconProps) => (<Svg {...p}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></Svg>),
  Pen: (p: IconProps) => (<Svg {...p}><path d="M15.2 4.8a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3L9 19l-5 1 1-5z" /><path d="M13.5 6.5l4 4" /><path d="M4.6 15.4l4 4" /></Svg>),
  Check: (p: IconProps) => (<Svg {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>),
  Printer: (p: IconProps) => (<Svg {...p}><path d="M7 9V3h10v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M7 14h10v7H7z" /></Svg>),
  Plus: (p: IconProps) => (<Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>),
  Alert: (p: IconProps) => (<Svg {...p}><path d="M12 3l10 18H2z" /><path d="M12 10v4M12 17.5v.5" /></Svg>),
  Info: (p: IconProps) => (<Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.5v.5" /></Svg>),
  Receipt: (p: IconProps) => (<Svg {...p}><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></Svg>),
  Flask: (p: IconProps) => (<Svg {...p}><path d="M9 3h6M10 3v6L4.5 19A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-2L14 9V3" /><path d="M7.5 15h9" /></Svg>),
  Chevron: (p: IconProps) => (<Svg {...p}><path d="M6 9l6 6 6-6" /></Svg>),
  Sparkle: (p: IconProps) => (<Svg {...p}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.5 2.5M15.2 15.2l2.5 2.5M6.3 17.7l2.5-2.5M15.2 8.8l2.5-2.5" /></Svg>),
  Arrow: (p: IconProps) => (<Svg {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Svg>),
  Upload: (p: IconProps) => (<Svg {...p}><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v4h16v-4" /></Svg>),
  Close: (p: IconProps) => (<Svg {...p}><path d="M6 6l12 12M18 6L6 18" /></Svg>),
  Ghost: (p: IconProps) => (<Svg {...p}><path d="M5 20V9a7 7 0 0 1 14 0v11l-2.3-1.6L14.3 20 12 18.4 9.7 20l-2.4-1.6z" /><path d="M9.5 10.5v1M14.5 10.5v1" /></Svg>),
  Lock: (p: IconProps) => (<Svg {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Svg>),
};

/** Sheet outline (with its folded corner) on the 64-unit logo grid. */
const LOGO_SHEET = 'M15 11H33L41 19V49A4 4 0 0 1 37 53H15A4 4 0 0 1 11 49V15A4 4 0 0 1 15 11Z';
const LOGO_TICK = 'M17.5 32.5L24 39L47 18';

/**
 * The Paper API mark, "Ink to Data": a printed sheet with registration squares; the pen tick runs off the
 * paper and becomes a light-violet line ending in a connector node. It draws itself in once on load
 * (tick, then node); with `animated` the node keeps a slow pulse. Reduced motion shows the finished mark.
 */
export function BrandMark({ size = 36, animated = false }: { size?: number; animated?: boolean }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={`brand-mark${animated ? ' brand-mark-live' : ''}`} width={size} height={size} viewBox="0 0 64 64" fill="none"
      aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}t`} x1="6" y1="2" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8b5cf6" /><stop offset=".55" stopColor="#6236e0" /><stop offset="1" stopColor="#4c25c4" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".22" /><stop offset=".5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${id}c`}><path d={LOGO_SHEET} /></clipPath>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#${id}t)`} />
      <rect width="64" height="64" rx="15" fill={`url(#${id}s)`} />
      <rect x=".75" y=".75" width="62.5" height="62.5" rx="14.25" stroke="#ddd3ff" strokeOpacity=".3" strokeWidth="1.5" />
      <g className="bm-sheet">
        <path d={LOGO_SHEET} fill="#f6f1e6" />
        <path d="M33 11V16.5A2.5 2.5 0 0 0 35.5 19H41Z" fill="#dcd2bf" />
        <g fill="#1d1c1a">
          <rect x="14" y="14" width="4" height="4" rx=".8" />
          <rect x="14" y="45.5" width="4" height="4" rx=".8" />
          <rect x="34" y="45.5" width="4" height="4" rx=".8" />
        </g>
      </g>
      <path className="bm-tick" pathLength={1} d={LOGO_TICK} stroke="#ddd3ff" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
      <path className="bm-tick" pathLength={1} d={LOGO_TICK} stroke="#1d1c1a" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round"
        clipPath={`url(#${id}c)`} />
      <g className="bm-node">
        <circle className="bm-ring" cx="48.5" cy="16.5" r="5" stroke="#ddd3ff" strokeWidth="1.5" />
        <circle cx="48.5" cy="16.5" r="5" fill="#ddd3ff" />
        <circle cx="48.5" cy="16.5" r="2" fill="#6236e0" />
      </g>
    </svg>
  );
}

export function StatusChip({ status, size = 'md' }: { status: Status; size?: 'sm' | 'md' }) {
  return <span className={`chip chip-${status} chip-${size}`}><span className="dot" aria-hidden="true" />{STATUS_LABEL[status]}</span>;
}

/** A reading as a chip: marks get their status colour, everything else a neutral or warning pill. */
export function ReadingChip({ reading, size = 'md' }: { reading: Reading; size?: 'sm' | 'md' }) {
  switch (reading.kind) {
    case 'mark': return <StatusChip status={reading.status} size={size} />;
    case 'blank': return <span className={`chip chip-neutral chip-${size}`}>Blank</span>;
    case 'double': return <span className={`chip chip-warn chip-${size}`}><Icon.Alert size={14} />Two boxes marked</span>;
    case 'uncertain': return <span className={`chip chip-warn chip-${size}`}><Icon.Alert size={14} />Unclear mark</span>;
  }
}

export function FixtureTag({ className = '' }: { className?: string }) {
  return <span className={`tag-fixture ${className}`} title="Synthetic test photo, not a real photograph">FIXTURE</span>;
}

/** Humanise a bin's last-change source: 'seed' | 'desk' | `sheet:<id>`. */
export function sourceWords(source: string): ReactNode {
  if (source === 'seed') return 'Initial data';
  if (source === 'desk') return 'Desk edit';
  if (source.startsWith('sheet:')) return <>Sheet <code>{source.slice(6)}</code></>;
  return source;
}

const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
export function when(iso: string): string {
  return dateFmt.format(new Date(iso));
}
