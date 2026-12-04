import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { BrandMark, Icon } from './ui';

/* ------------------------------------------------------------------ *
 * Welcome page: shown at #/welcome and on a visitor's first visit.
 * Night-ink theme with an "invisible ink" pen: moving the pointer leaves
 * a gliding ballpoint trail and briefly reveals handwritten stocktake
 * notes, which fade after ~1.5s. Everything is local: no fonts or images
 * are fetched (handwriting uses whatever script font the OS already has).
 * ------------------------------------------------------------------ */

const SEEN_KEY = 'paper-api:welcome-seen';

function readSeen(): boolean {
  try { return window.localStorage.getItem(SEEN_KEY) === '1'; } catch { return false; }
}
function markSeen(): void {
  try { window.localStorage.setItem(SEEN_KEY, '1'); } catch { /* storage blocked: the welcome shows again next visit */ }
}

/** Decides whether the welcome page replaces the app shell for this hash. */
export function useWelcomeGate(hash: string): { show: boolean; open: () => void } {
  const [firstVisit, setFirstVisit] = useState(() => !readSeen());
  const atHome = hash === '' || hash === '#' || hash === '#/';
  const show = hash === '#/welcome' || (firstVisit && atHome);
  useEffect(() => { if (show) markSeen(); }, [show]);
  const open = useCallback(() => {
    markSeen();
    setFirstVisit(false);
    if (window.location.hash) window.location.hash = '';
    window.scrollTo({ top: 0 });
  }, []);
  return { show, open };
}

const AUDIENCE = [
  { title: 'Tool libraries', text: 'Drills and ladders go out and come back. A volunteer checks each bin between loans.' },
  { title: 'Food banks', text: 'Shelf checks by volunteers who should not need another login.' },
  { title: 'School labs', text: 'Kit checks by students and technicians, on paper they already use.' },
  { title: 'Small stockrooms', text: 'The weekly walk-round with a clipboard, without retyping it afterwards.' },
];

const STEPS = [
  { icon: Icon.Printer, title: 'Issue & print', text: 'A sheet snapshots every bin and its revision at the moment it is printed.' },
  { icon: Icon.Pen, title: 'Mark with a pen', text: 'One box per bin: Ready, Needs inspection or Unavailable. No app, no login.' },
  { icon: Icon.Camera, title: 'Photograph', text: 'The browser reads the marks on this device. The photo is never uploaded.' },
  { icon: Icon.Receipt, title: 'Review & apply', text: 'Clean changes apply; desk conflicts go to a person. One receipt per sheet.' },
];

/** Stagger index for scroll-in reveals (see reveal.ts). */
const delay = (i: number) => ({ '--d': i } as CSSProperties);

export function Welcome({ onOpen, onTrySample }: { onOpen: () => void; onTrySample?: () => void }) {
  return (
    <div className="welcome">
      <div className="w-aurora" aria-hidden="true" />
      <div className="w-fog" aria-hidden="true"><span /><span /><span /><span /></div>
      <InkLayer />

      <header className="w-top">
        <span className="w-brand"><BrandMark size={36} animated /><span>Paper <span className="brand-api">API</span></span></span>
        <button type="button" className="w-btn w-btn-quiet" onClick={onOpen}>Skip to the app <Icon.Arrow size={16} /></button>
      </header>

      <main className="wrap w-main">
        <section className="w-hero" aria-labelledby="w-title">
          <div className="w-hero-text">
            <p className="w-kicker w-rise" style={delay(0)}>Pen-and-paper stocktakes, merged safely</p>
            <h1 id="w-title" className="w-title">
              <span className="w-word" style={delay(0)}>Paper</span>{' '}
              <span className="w-word" style={delay(1)}>is</span>{' '}
              <span className="w-word" style={delay(2)}>an</span>{' '}
              <span className="w-word w-api" style={delay(3)}>
                <span className="w-glow">API</span>
                {/* A pen stroke underlines the word once it lands. */}
                <svg className="w-underline" viewBox="0 0 120 14" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                  <path pathLength={1} d="M3 9.5C22 5.5 48 4 70 5.2c17 .9 31 2.4 47 .8" />
                </svg>
              </span>
              <span className="w-word" style={delay(3)}>.</span>
            </h1>
            <p className="w-lede w-rise" style={delay(3)}>
              Anyone with a pen can update your records safely, and if the record changed while the paper was out,
              a person decides.
            </p>
            <div className="w-cta w-rise" style={delay(4)}>
              <button type="button" className="w-btn w-btn-primary" onClick={onOpen}>
                Open the app <Icon.Arrow size={17} />
              </button>
              {onTrySample && (
                <button type="button" className="w-btn w-btn-secondary" onClick={onTrySample}>
                  Try a sample sheet
                </button>
              )}
            </div>
          </div>
          <SheetHero />
        </section>

        <section className="w-section" aria-labelledby="w-who">
          <p className="w-kicker" data-reveal="">Who it’s for</p>
          <h2 id="w-who" data-reveal="">Places where a clipboard beats an app.</h2>
          <ul className="w-who">
            {AUDIENCE.map((a, i) => (
              <li key={a.title} className="w-card" data-reveal="" style={delay(i)}>
                <strong>{a.title}</strong>
                <span>{a.text}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="w-section" aria-labelledby="w-how">
          <p className="w-kicker" data-reveal="">How it works</p>
          <h2 id="w-how" data-reveal="">Four steps, one receipt.</h2>
          <ol className="w-steps">
            {STEPS.map((s, i) => (
              <li key={s.title} className="w-card" data-reveal="" style={delay(i)}>
                <span className="w-step-top">
                  <span className="w-step-n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  <span className="w-step-icon"><s.icon size={20} /></span>
                </span>
                <strong>{s.title}</strong>
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="w-section w-promise" aria-labelledby="w-promise">
          <p className="w-kicker" data-reveal="">The promise</p>
          <h2 id="w-promise" className="sr-only">The promise</h2>
          <div className="w-promise-grid">
            <div className="w-card" data-reveal="" style={delay(0)}>
              <span className="w-stamp">Never</span>
              <strong>silently overwrites.</strong>
              <span>
                If the desk changed a bin after the sheet was printed, the paper doesn’t win by default. A person
                chooses: keep the desk, accept the paper, or send someone to check.
              </span>
            </div>
            <div className="w-card" data-reveal="" style={delay(1)}>
              <span className="w-stamp">Never</span>
              <strong>guesses an unclear mark.</strong>
              <span>
                Two boxes ticked, or a scribble? The row is flagged, and a person says what the volunteer meant.
              </span>
            </div>
          </div>
        </section>

        <section className="w-final" data-reveal="">
          <span className="w-final-icon" aria-hidden="true"><Icon.Lock size={18} /></span>
          <p>
            Runs entirely in this browser. No accounts, no server, no uploads. Demo photos are synthetic and always
            labelled FIXTURE.
          </p>
        </section>
      </main>
    </div>
  );
}

/* -------------------------- Hero sheet -------------------------- */

/** Rows on the illustrated sheet; `tick` is the column already marked (null rows are ticked by the pen). */
const HERO_ROWS = [
  { label: 'Bin 1 · Cordless drills', tick: null },
  { label: 'Bin 2 · Ladders', tick: null },
  { label: 'Bin 3 · Tile saw', tick: null },
  { label: 'Bin 4 · Pressure washer', tick: 2 },
  { label: 'Bin 5 · Hedge trimmer', tick: 0 },
] as const;
const COL_NAMES = ['Ready', 'Needs', 'Unavail.'];
const COL_TINT = ['#1f9d5b', '#d48a12', '#7a7f8c'];
const COLS = [200, 240, 280]; // box left edges, SVG units
const ROW_Y = (i: number) => 114 + i * 36; // box top edges
const BOX = 18;
/** The box the pen ticks on each of the first three rows, and what that reads as. */
const PEN_TICKS = [{ col: 0, status: 'Ready' }, { col: 1, status: 'Needs inspection' }, { col: 0, status: 'Ready' }];
const PEN_BOXES = PEN_TICKS.map((t, i) => ({ x: COLS[t.col], y: ROW_Y(i) }));
const PEN_REST = { x: 338, y: 100 };
/** Loop timing (percent of 7s) for each ticked row: draw start and end. */
const TICK_AT = PEN_BOXES.map((_, i) => ({ D: 12 + i * 20, E: 24 + i * 20 }));

/**
 * Keyframes for the floating pen, the ticks it draws, the row highlight and the "read" log line,
 * generated from the box geometry so the pen tip traces each X exactly. One 7s loop.
 */
function heroKeyframes(): string {
  const at = (pct: number, x: number, y: number, tf: string) =>
    `${pct}%{transform:translate(${x}px,${y}px);animation-timing-function:${tf}}`;
  const glide = 'cubic-bezier(.45,0,.25,1)';
  const pen = [at(0, PEN_REST.x, PEN_REST.y, glide).replace('0%', '0%,4%')];
  const rest: string[] = [];
  const lo = 4, hi = BOX - 4;
  PEN_BOXES.forEach((b, i) => {
    const { D, E } = TICK_AT[i];
    const M = D + 5.5, H = M + 1; // first stroke done, hop done
    pen.push(at(D, b.x + lo, b.y + lo, 'linear'), at(M, b.x + hi, b.y + hi, 'ease-in-out'),
      at(H, b.x + hi, b.y + lo, 'linear'), at(E, b.x + lo, b.y + hi, glide));
    rest.push(`@keyframes wh-m${i}{0%,${D}%{stroke-dashoffset:1}${M}%,${H}%{stroke-dashoffset:.5}${E}%,86%{stroke-dashoffset:0}94%,100%{stroke-dashoffset:1}}`);
    rest.push(`@keyframes wh-h${i}{0%,${D - 2}%{opacity:0}${D + 2}%,${E}%{opacity:1}${E + 10}%,100%{opacity:0}}`);
    rest.push(`@keyframes wh-l${i}{0%,${E}%{opacity:.28;transform:translateX(-4px)}${E + 3}%,86%{opacity:1;transform:none}94%,100%{opacity:.28;transform:translateX(-4px)}}`);
  });
  pen.push(`72%,100%{transform:translate(${PEN_REST.x}px,${PEN_REST.y}px)}`);
  return `.wh-pen{transform:translate(${PEN_REST.x}px,${PEN_REST.y}px)}@keyframes wh-pen{${pen.join('')}}${rest.join('')}`;
}
const HERO_CSS = heroKeyframes();

/** A hand-drawn X: two slightly bowed strokes, from the same endpoints the pen keyframes use. */
const xPath = (x: number, y: number) =>
  `M${x + 4} ${y + 4} Q${x + 9.8} ${y + 8.6} ${x + BOX - 4} ${y + BOX - 4} M${x + BOX - 4} ${y + 4} Q${x + 8.4} ${y + 9.6} ${x + 4} ${y + BOX - 4}`;

/** A 7×7 QR-style block: three finder squares plus a fixed scatter of modules. */
const QR_BITS = [[3, 0], [3, 2], [4, 3], [6, 3], [3, 4], [5, 4], [3, 6], [4, 5], [6, 5], [5, 6], [6, 6], [0, 3], [2, 3], [1, 3]];

/** A printed stocktake sheet; a ballpoint ticks one box per row and each mark is read off as data. */
function SheetHero() {
  const tilt = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = tilt.current;
    if (!el || !window.matchMedia) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.matchMedia('(hover: hover)').matches) return;
    let raf = 0, px = 0, py = 0;
    const on = (e: PointerEvent) => {
      px = e.clientX / window.innerWidth - .5;
      py = e.clientY / window.innerHeight - .5;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        el.style.setProperty('--ry', `${(px * 12).toFixed(2)}deg`);
        el.style.setProperty('--rx', `${(-py * 9).toFixed(2)}deg`);
      });
    };
    window.addEventListener('pointermove', on, { passive: true });
    return () => { window.removeEventListener('pointermove', on); cancelAnimationFrame(raf); };
  }, []);

  return (
    <div className="w-sheet-wrap">
      <style>{HERO_CSS}</style>
      <div className="w-sheet-tilt" ref={tilt}>
        <svg className="w-sheet" viewBox="0 0 360 360" role="img"
          aria-label="A printed stocktake sheet; a pen ticks one box on each row and each mark is read as data">
          <defs>
            <linearGradient id="wh-paper" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fffefb" />
              <stop offset="1" stopColor="#f2ecdf" />
            </linearGradient>
            <linearGradient id="wh-under" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#efe8da" />
              <stop offset="1" stopColor="#d9cfbd" />
            </linearGradient>
            <linearGradient id="wh-barrel" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#8b5cf6" />
              <stop offset=".45" stopColor="#6236e0" />
              <stop offset="1" stopColor="#3b1d9e" />
            </linearGradient>
            <linearGradient id="wh-metal" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="1" stopColor="#a49db6" />
            </linearGradient>
          </defs>

          {/* The sheet underneath: real paper, fanned out. */}
          <rect x="28" y="24" width="300" height="312" rx="7" fill="url(#wh-under)" transform="rotate(5 178 180)" />
          <g transform="rotate(-1.5 178 180)">
            <rect className="wh-page" x="22" y="20" width="306" height="316" rx="7" />

            <g fill="#17161a">
              <rect x="36" y="34" width="11" height="11" rx="1.5" />
              <rect x="303" y="34" width="11" height="11" rx="1.5" />
              <rect x="36" y="311" width="11" height="11" rx="1.5" />
              <rect x="303" y="311" width="11" height="11" rx="1.5" />
            </g>
            <text className="wh-title" x="58" y="44">STOCKTAKE SHEET</text>
            <text className="wh-sub" x="58" y="60">7F3K-2Q · issued Tue 09:14 · 5 bins</text>
            <g transform="translate(262 36)" fill="#17161a">
              {[[0, 0], [16, 0], [0, 16]].map(([x, y]) => (
                <g key={`${x}-${y}`}>
                  <rect x={x + .7} y={y + .7} width="10.6" height="10.6" rx="1" fill="none" stroke="#17161a" strokeWidth="1.4" />
                  <rect x={x + 3.5} y={y + 3.5} width="5" height="5" rx=".6" />
                </g>
              ))}
              {QR_BITS.map(([c, r]) => <rect key={`${c}-${r}`} x={c * 4} y={r * 4} width="4" height="4" />)}
            </g>

            {COL_NAMES.map((t, i) => (
              <g key={t}>
                <text className="wh-col" x={COLS[i] + BOX / 2} y="94" textAnchor="middle">{t}</text>
                <rect x={COLS[i] + 3} y="99" width={BOX - 6} height="2.5" rx="1.25" fill={COL_TINT[i]} />
              </g>
            ))}
            {HERO_ROWS.map((r, i) => (
              <g key={r.label}>
                {i < 3 && <rect className={`wh-hl h${i}`} x="30" y={ROW_Y(i) - 8} width="290" height="34" rx="5" />}
                {i > 0 && <path className="wh-rule" d={`M36 ${ROW_Y(i) - 9} H314`} />}
                <text className="wh-label" x="36" y={ROW_Y(i) + 13}>{r.label}</text>
                {COLS.map((x) => <rect key={x} className="wh-box" x={x} y={ROW_Y(i)} width={BOX} height={BOX} rx="2.5" />)}
                {r.tick !== null && <path className="wh-mark" d={xPath(COLS[r.tick], ROW_Y(i))} />}
              </g>
            ))}
            {PEN_BOXES.map((b, i) => (
              <path key={i} className={`wh-mark wh-anim m${i}`} pathLength={1} d={xPath(b.x, b.y)} />
            ))}

            <text className="wh-sub" x="58" y="306">Checked by</text>
            <path className="wh-rule" d="M112 308 H220" />
            <path className="wh-sign" d="M118 304 c4-12 9-14 8-4 s-3 8 2 1 s6-9 7-2 s3 4 7-3 c3-5 5-3 5 1 c0 4 3 4 7 0 c4-4 8-3 14-2" />
          </g>

          {/* The same fountain pen as the page's cursor, its nib tip at the group's origin. */}
          <g className="wh-pen">
            <g transform="rotate(32) scale(2.35)" strokeLinejoin="round">
              <path d="M-3.2 -30.6H3.2L1.6 -36.4Q0 -38 -1.6 -36.4Z" fill="#231d33" />
              <rect x="-3.2" y="-30.8" width="6.4" height="15.6" rx=".9" fill="url(#wh-barrel)" />
              <path d="M-1.6 -29V-17.4" stroke="#fff" strokeOpacity=".35" strokeWidth=".7" strokeLinecap="round" />
              <rect x="3.1" y="-35" width="1.2" height="10" rx=".6" fill="url(#wh-metal)" />
              <rect x="-3.3" y="-15.6" width="6.6" height="1.5" rx=".4" fill="#c4b5fd" />
              <path d="M-2.9 -14.1H2.9L2.7 -10H-2.7Z" fill="#231d33" />
              <path d="M-2.7 -10H2.7C2.7 -6 1.6 -2.6 1.2 0H-1.2C-1.6 -2.6 -2.7 -6 -2.7 -10Z" fill="url(#wh-metal)" stroke="#231d33" strokeWidth=".35" />
              <path d="M0 -.7V-5.4" stroke="#231d33" strokeWidth=".4" strokeLinecap="round" />
              <circle cy="-6.3" r=".7" fill="#231d33" />
            </g>
          </g>
        </svg>

        {/* Each tick is read off the paper as a record update, in step with the pen. */}
        <div className="w-readout" aria-hidden="true">
          <div className="w-readout-head"><span className="w-live" />Read from paper</div>
          {PEN_TICKS.map((t, i) => (
            <div key={i} className={`w-readout-row l${i}`}>
              <span className="w-readout-bin">bin {i + 1}</span>
              <span className="w-readout-arrow">→</span>
              <span className={`w-readout-st st${t.col}`}>{t.status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------------- Invisible-ink pen layer ---------------------- */

const NOTES = [
  'BIN 04 · READY', 'r3 → r4', 'A PERSON DECIDES', 'BIN 02 · ☒ NEEDS', 'NEVER GUESSED',
  'LADDERS · UNAVAIL.', 'ONE RECEIPT / SHEET', 'DESK CHANGED → ASK', '☐ ☒ ☐', 'TILE SAW · READY',
  'PAPER IS AN API', 'CHECKED BY SAM', 'KEEP DESK?', 'STOCKTAKE · TUE', 'BIN 06 · ☒ ☒',
];
const LIFE = 900; // ms: once the pen stops, the tail drains back into the nib over this long
const SPRING = 0.0035; // pen-tip spring stiffness (per ms²): the tip follows the pointer with a little flow
const DAMP = 0.105; // damping (per ms): just under critical, so curves stay smooth without wobbling
const NIB_ANGLE = -0.7; // radians: the broad nib's edge, held like a right-handed fountain pen
const LEDGER = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace'; // bundled in main.tsx
/** Page text and controls the hidden notes never show through, with a wide margin that fades out softly. */
const KEEP_CLEAR = '.w-brand, .w-kicker, .w-title, .w-lede, .w-btn, .w-section h2, .w-card, .w-sheet, .w-readout, .w-final';
const CLEAR_PAD = 34; // px around each box; about half of it stays fully clear...
const CLEAR_FEATHER = 46; // ...and the rest fades out over roughly this distance
/** Hidden notes are painted in by ink drops along the pen's path: each spreads out, holds, then dries away. */
const NOTE_LIFE = 2600;
const INK_IN = 260; // ms for a drop to soak in
const INK_SPREAD = 520; // ms for a drop to bleed to its full size
const INK_OUT = 1100; // ms of the final fade
const STAMP_STEP = 14; // px of travel between drops

type Pt = { x: number; y: number; t: number; s: number };
type Drop = { x: number; y: number; t: number; r: number; rot: number };
type Ctx2D = CanvasRenderingContext2D;

const roundRect = (c: Ctx2D, x: number, y: number, rw: number, rh: number, r: number) => {
  if (typeof c.roundRect === 'function') c.roundRect(x, y, rw, rh, r);
  else c.rect(x, y, rw, rh);
};
type Box = { x: number; y: number; w: number; h: number };

const smooth = (u: number) => { const f = Math.min(1, Math.max(0, u)); return f * f * (3 - 2 * f); };

/** A soft ink blot: a round core with a few lobes, so drops bleed with an uneven, inky edge. */
function makeBlot(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const S = 256, R = S / 2;
  c.width = c.height = S;
  const g = c.getContext('2d');
  if (!g) return c;
  const blob = (x: number, y: number, r: number, a: number) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(0,0,0,${a})`);
    rg.addColorStop(.5, `rgba(0,0,0,${a * .8})`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, S, S);
  };
  blob(R, R, R * .78, 1);
  [[.3, .5], [1.6, .42], [2.7, .48], [4.1, .4], [5.3, .46]].forEach(([ang, r]) =>
    blob(R + Math.cos(ang) * R * .36, R + Math.sin(ang) * R * .36, R * r * 1.1, .55));
  return c;
}

/** Where text and controls sit on screen: one box per line of text, or the whole box for controls and cards. */
function keepClearBoxes(): Box[] {
  const out: Box[] = [];
  const vh = window.innerHeight;
  const range = document.createRange();
  document.querySelectorAll<HTMLElement>(KEEP_CLEAR).forEach((el) => {
    const whole = el.getBoundingClientRect();
    if (whole.bottom < -40 || whole.top > vh + 40 || whole.width === 0) return;
    let rects: ArrayLike<DOMRect> = [whole];
    if (el.matches('.w-kicker, .w-title, .w-lede, .w-section h2')) {
      range.selectNodeContents(el);
      rects = range.getClientRects();
    }
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (r.width > 0 && r.height > 0) out.push({ x: r.left - CLEAR_PAD, y: r.top - CLEAR_PAD, w: r.width + CLEAR_PAD * 2, h: r.height + CLEAR_PAD * 2 });
    }
  });
  return out;
}

/**
 * The pen. A fountain pen with a broad nib follows the pointer: the stroke is thick or thin depending on its
 * direction against the nib, tapers to a fine tail, and is a fixed length, so the ink flows along behind the
 * pen and drains away as it moves. Where it passes, ink drops paint in hidden stocktake notes, never over the
 * page's own text or buttons. The layer sits behind the content.
 */
function InkLayer() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let w = 0, h = 0, dpr = 1, raf = 0, stroke = 0, last = 0, maxLen = 240, nibW = 7;
    const pts: Pt[] = [];
    const notes = document.createElement('canvas');
    const reveal = document.createElement('canvas');
    const rctx = reveal.getContext('2d');
    const mask = document.createElement('canvas');
    const mctx = mask.getContext('2d');
    if (!rctx || !mctx) return;
    const blot = makeBlot();
    const drops: Drop[] = [];
    let dropR = 80, lastDrop = { x: -1e9, y: -1e9 };
    const nib = { x: Math.cos(NIB_ANGLE), y: Math.sin(NIB_ANGLE) };
    // The tip glides towards the target (pointer or ghost hand), so even jumpy input draws a smooth line.
    const tip = { x: 0, y: 0, vx: 0, vy: 0, on: false };
    const target = { x: 0, y: 0 };
    let owner: 'human' | 'ghost' | null = null;
    let boxes: Box[] = [], boxesAt = -Infinity;

    const paintNotes = () => {
      notes.width = Math.round(w * dpr);
      notes.height = Math.round(h * dpr);
      const n = notes.getContext('2d');
      if (!n) return;
      n.setTransform(dpr, 0, 0, dpr, 0, 0);
      n.textBaseline = 'middle';
      n.fillStyle = '#f1ecff';
      n.shadowColor = 'rgba(167, 139, 250, .95)';
      n.shadowBlur = 12;
      const small = w < 600;
      const cw = small ? 180 : 250, ch = small ? 64 : 76;
      n.font = `400 ${small ? 12 : 13}px ${LEDGER}`;
      if ('letterSpacing' in n) (n as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '1.5px';
      // A ledger grid: every note on a baseline, columns left-aligned; alternate rows shift half a column.
      let k = 0;
      for (let row = 0, y = ch / 2; y < h + ch; row += 1, y += ch) {
        for (let x = 24 + (row % 2 ? cw / 2 : 0); x < w; x += cw) {
          n.fillText(NOTES[k % NOTES.length], x, y);
          k += 1;
        }
        k += 2;
      }
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      maxLen = w < 600 ? 160 : 280;
      nibW = w < 600 ? 7 : 9.5;
      dropR = w < 600 ? 58 : 80;
      for (const c of [canvas, reveal, mask]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      paintNotes();
      boxesAt = -Infinity;
    };

    /**
     * One soft mask for every keep-clear box: the boxes are filled as a single shape (so overlaps never
     * double up) and only their blurred shadow lands on the canvas, so the margin fades with no visible edge.
     */
    const buildMask = () => {
      mctx.setTransform(1, 0, 0, 1, 0, 0);
      mctx.clearRect(0, 0, mask.width, mask.height);
      if (!boxes.length) return;
      const off = 10000;
      mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      mctx.fillStyle = '#000';
      mctx.shadowColor = '#000';
      mctx.shadowBlur = CLEAR_FEATHER * dpr;
      mctx.shadowOffsetX = off * dpr;
      mctx.beginPath();
      for (const b of boxes) roundRect(mctx, b.x - off, b.y, b.w, b.h, 18);
      mctx.fill();
    };
    /** Erase under the keep-clear mask (amount 1 = fully). */
    const clearBoxes = (c: Ctx2D, amount: number) => {
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'destination-out';
      c.globalAlpha = amount;
      c.drawImage(mask, 0, 0);
      c.restore();
    };

    /**
     * The visible stroke: walk back from the nib until the stroke is maxLen long or the ink is older than
     * LIFE, cutting the last segment exactly at that point so the tail glides rather than jumps.
     */
    const trail = (now: number): Array<{ x: number; y: number; d: number }> => {
      const out: Array<{ x: number; y: number; d: number }> = [];
      const head = pts[pts.length - 1];
      if (!head || head.s !== stroke) return out;
      out.push({ x: head.x, y: head.y, d: 0 });
      let len = 0;
      for (let i = pts.length - 2; i >= 0; i--) {
        const a = pts[i + 1], b = pts[i];
        if (b.s !== a.s) break;
        const seg = Math.hypot(a.x - b.x, a.y - b.y);
        const cut = now - LIFE; // ink laid down before this has dried away
        const byLen = len + seg > maxLen ? (maxLen - len) / seg : 1;
        const byAge = b.t >= cut ? 1 : a.t > cut ? (a.t - cut) / Math.max(1e-3, a.t - b.t) : 0;
        const f = Math.min(byLen, byAge);
        if (f < 1) {
          if (f > 0) out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, d: len + seg * f });
          break;
        }
        len += seg;
        out.push({ x: b.x, y: b.y, d: len });
      }
      return out; // head first
    };

    const draw = (now: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!drops.length && pts.length < 2) return;
      if (now - boxesAt > 120) { boxes = keepClearBoxes(); boxesAt = now; buildMask(); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Hidden notes, painted in by ink drops: each drop soaks in, bleeds outwards, holds, then dries away.
      //    Drops stay where they fell, so the notes settle in and fade smoothly instead of flickering.
      if (drops.length) {
        rctx.setTransform(1, 0, 0, 1, 0, 0);
        rctx.globalCompositeOperation = 'source-over';
        rctx.globalAlpha = 1;
        rctx.clearRect(0, 0, reveal.width, reveal.height);
        for (const d of drops) {
          const age = now - d.t;
          const a = smooth(age / INK_IN) * smooth((NOTE_LIFE - age) / INK_OUT);
          if (a <= 0) continue;
          const grow = 1 - Math.pow(1 - Math.min(1, age / INK_SPREAD), 3);
          const size = d.r * (.4 + .6 * grow);
          rctx.globalAlpha = .85 * a;
          rctx.setTransform(dpr, 0, 0, dpr, d.x * dpr, d.y * dpr);
          rctx.rotate(d.rot);
          rctx.drawImage(blot, -size, -size, size * 2, size * 2);
        }
        rctx.globalAlpha = 1;
        rctx.setTransform(1, 0, 0, 1, 0, 0);
        rctx.globalCompositeOperation = 'source-in';
        rctx.drawImage(notes, 0, 0);
        clearBoxes(rctx, 1);
        ctx.drawImage(reveal, 0, 0, w, h);
      }

      const tr = trail(now);
      if (tr.length < 2) return;
      const L = tr[tr.length - 1].d;
      if (L < 1) return;
      const tailLen = Math.min(L * .65, maxLen * .55);
      const taper = (d: number) => { const u = Math.min(1, (L - d) / tailLen); return Math.sin(u * Math.PI / 2); };

      // 2. The ink: a broad-nib ribbon. Each step sweeps the nib's edge from one point to the next, so strokes
      //    across the nib run thick and strokes along it run fine, like a fountain pen; the tail tapers to a point.
      ctx.beginPath();
      for (let i = 0; i < tr.length - 1; i++) {
        const A = tr[i], B = tr[i + 1];
        const ha = nibW / 2 * taper(A.d), hb = nibW / 2 * taper(B.d);
        const pts4 = [
          [A.x + nib.x * ha, A.y + nib.y * ha], [B.x + nib.x * hb, B.y + nib.y * hb],
          [B.x - nib.x * hb, B.y - nib.y * hb], [A.x - nib.x * ha, A.y - nib.y * ha],
        ];
        // Wind every quad the same way so overlapping loops add up instead of cancelling out.
        if ((B.x - A.x) * nib.y - (B.y - A.y) * nib.x < 0) pts4.reverse();
        ctx.moveTo(pts4[0][0], pts4[0][1]);
        for (let k = 1; k < 4; k++) ctx.lineTo(pts4[k][0], pts4[k][1]);
        ctx.closePath();
      }
      const head = tr[0], tail = tr[tr.length - 1];
      const ink = Math.hypot(head.x - tail.x, head.y - tail.y) > 6
        ? ctx.createLinearGradient(tail.x, tail.y, head.x, head.y) : null;
      if (ink) {
        ink.addColorStop(0, 'rgba(109, 40, 217, .35)');
        ink.addColorStop(.45, '#8b5cf6');
        ink.addColorStop(1, '#efe9ff');
      }
      ctx.fillStyle = ink ?? '#c4b5fd';
      ctx.shadowColor = 'rgba(139, 92, 246, .85)';
      ctx.shadowBlur = 16;
      ctx.fill();
      ctx.shadowBlur = 0;
      // A fine hairline down the middle, so strokes along the nib never break up.
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = ink ?? '#c4b5fd';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(head.x, head.y);
      for (let i = 1; i < tr.length; i++) ctx.lineTo(tr[i].x, tr[i].y);
      ctx.stroke();

      // 3. The wet nib at the front: a small flat bar along the nib edge, with a soft light.
      const size = Math.min(1, L / 40);
      const g = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 18);
      g.addColorStop(0, `rgba(255, 255, 255, ${.55 * size})`);
      g.addColorStop(.35, `rgba(196, 181, 253, ${.35 * size})`);
      g.addColorStop(1, 'rgba(139, 92, 246, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(head.x - 18, head.y - 18, 36, 36);
      ctx.save();
      ctx.translate(head.x, head.y);
      ctx.rotate(NIB_ANGLE);
      ctx.fillStyle = `rgba(255, 255, 255, ${.95 * size})`;
      ctx.shadowColor = 'rgba(196, 181, 253, 1)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      const nw = nibW + 1.5;
      roundRect(ctx, -nw / 2, -1.4, nw, 2.8, 1.4);
      ctx.fill();
      ctx.restore();

      // 4. Ink slides under the page's text rather than over it, fading out across the same soft margin.
      clearBoxes(ctx, .85);
    };

    const frame = (now: number) => {
      const dt = Math.min(48, Math.max(1, now - last));
      last = now;
      if (tip.on) {
        // Damped spring in small sub-steps: the tip carries momentum, so strokes curve fluidly like wet ink.
        for (let left = dt; left > 0; left -= 8) {
          const hs = Math.min(8, left);
          tip.vx += ((target.x - tip.x) * SPRING - tip.vx * DAMP) * hs;
          tip.vy += ((target.y - tip.y) * SPRING - tip.vy * DAMP) * hs;
          tip.x += tip.vx * hs;
          tip.y += tip.vy * hs;
        }
        const prev = pts[pts.length - 1];
        if (!prev || prev.s !== stroke || Math.hypot(prev.x - tip.x, prev.y - tip.y) > 1.5) {
          pts.push({ x: tip.x, y: tip.y, t: now, s: stroke });
        }
        if (Math.hypot(tip.x - lastDrop.x, tip.y - lastDrop.y) > STAMP_STEP) {
          drops.push({ x: tip.x, y: tip.y, t: now, r: dropR * (.85 + Math.random() * .3), rot: Math.random() * Math.PI * 2 });
          lastDrop = { x: tip.x, y: tip.y };
        }
      }
      while (pts.length && now - pts[0].t > LIFE) pts.shift();
      if (pts.length > 600) pts.splice(0, pts.length - 600);
      while (drops.length && now - drops[0].t > NOTE_LIFE) drops.shift();
      if (drops.length > 360) drops.splice(0, drops.length - 360);
      draw(now);
      const gliding = tip.on && (Math.hypot(target.x - tip.x, target.y - tip.y) > .3 || Math.hypot(tip.vx, tip.vy) > .002);
      raf = pts.length || drops.length || gliding || ghostUntil > now ? requestAnimationFrame(frame) : 0;
    };
    const kick = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    /** Put the pen down at (x, y) as a fresh stroke. */
    const penDown = (x: number, y: number, who: 'human' | 'ghost') => {
      owner = who;
      stroke += 1;
      tip.x = target.x = x;
      tip.y = target.y = y;
      tip.vx = tip.vy = 0;
      tip.on = true;
      lastDrop = { x: -1e9, y: -1e9 };
    };

    let lastHuman = -Infinity;
    const onMove = (e: PointerEvent) => {
      lastHuman = performance.now();
      ghostUntil = 0;
      if (owner !== 'human' || !tip.on) penDown(e.clientX, e.clientY, 'human');
      target.x = e.clientX;
      target.y = e.clientY;
      kick();
    };
    const onLeave = () => { if (owner === 'human') tip.on = false; };
    const onScroll = () => { boxesAt = -Infinity; };

    // Ghost writer: when nobody is moving, an invisible hand writes a line of cursive loops.
    let ghostUntil = 0, ghostTimer = 0;
    const ghostWrite = () => {
      const start = performance.now();
      if (document.hidden || start - lastHuman < 5000) { ghostTimer = window.setTimeout(ghostWrite, 4000); return; }
      const dur = 2600;
      const x0 = w * .12, span = w * .76, y0 = h * .8;
      const loops = 8, r = Math.max(14, span / loops / 3.2);
      // Prolate cycloid: the backward swing is larger than the forward step, so it loops like cursive "l"s.
      const pos = (t: number) => {
        const k = t * Math.PI * 2 * loops;
        return { x: x0 + span * t - r * Math.sin(k), y: y0 - r * 1.3 * Math.cos(k) + 8 * Math.sin(t * Math.PI * 3) };
      };
      ghostUntil = start + dur + LIFE;
      const p0 = pos(0);
      penDown(p0.x, p0.y, 'ghost');
      kick();
      const step = () => {
        if (ghostUntil === 0 || owner !== 'ghost') return; // a person took the pen
        const t = Math.min(1, (performance.now() - start) / dur);
        const p = pos(t);
        target.x = p.x;
        target.y = p.y;
        if (t < 1) requestAnimationFrame(step);
        else { tip.on = false; ghostTimer = window.setTimeout(ghostWrite, 7000); }
      };
      requestAnimationFrame(step);
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onLeave);
    window.addEventListener('pointercancel', onLeave);
    document.addEventListener('pointerleave', onLeave);
    // On phones the hero stacks and the buttons sit where the ghost would write, so it stays quiet there.
    if (window.innerWidth >= 720) ghostTimer = window.setTimeout(ghostWrite, 350);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(ghostTimer);
      ghostUntil = 0;
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onLeave);
      window.removeEventListener('pointercancel', onLeave);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return <canvas ref={ref} className="w-ink" aria-hidden="true" />;
}
