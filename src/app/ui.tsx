import type { ReactNode, SVGProps } from 'react';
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
  /** Brand glyph: a sheet with a folded corner and one ticked box, drawn to sit on the violet brand tile. */
  Logo: (p: IconProps) => (
    <Svg strokeWidth={1.9} {...p}>
      <path d="M7.5 3.25h6.75L18.5 7.5v12a1.25 1.25 0 0 1-1.25 1.25h-9.75A1.25 1.25 0 0 1 6.25 19.5V4.5A1.25 1.25 0 0 1 7.5 3.25z" />
      <path d="M14 3.5v3.25c0 .55.45 1 1 1h3.25" />
      <path d="M9.4 13.4l1.9 1.9 3.6-3.9" />
    </Svg>
  ),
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

/** The Paper API wordmark: violet tile with the sheet glyph, then "Paper" and an "API" tag. */
export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <span className="brand-mark" style={{ width: size, height: size }} aria-hidden="true">
      <Icon.Logo size={Math.round(size * .6)} />
    </span>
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
