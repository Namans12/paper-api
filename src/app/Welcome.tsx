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
      <div className="w-fog" aria-hidden="true"><span /><span /><span /><span /></div>
      <InkLayer />

      <header className="w-top">
        <span className="w-brand"><BrandMark size={34} /><span>Paper <span className="brand-api">API</span></span></span>
        <button type="button" className="w-btn w-btn-quiet" onClick={onOpen}>Skip to the app <Icon.Arrow size={16} /></button>
      </header>

      <main className="wrap w-main">
        <section className="w-hero" aria-labelledby="w-title">
          <div className="w-hero-text">
            <p className="w-kicker w-rise" style={delay(0)}>Pen-and-paper stocktakes, merged safely</p>
            <h1 id="w-title" className="w-rise" style={delay(0)}>Paper is an <span className="w-glow">API</span>.</h1>
            <p className="w-lede w-rise" style={delay(1)}>
              Anyone with a pen can update your records safely, and if the record changed while the paper was out,
              a person decides.
            </p>
            <div className="w-cta w-rise" style={delay(2)}>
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
              <stop offset="0" stopColor="#5a5370" />
              <stop offset=".45" stopColor="#2a2536" />
              <stop offset="1" stopColor="#141119" />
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

          {/* A ballpoint with its tip at the group's origin. */}
          <g className="wh-pen">
            <g transform="rotate(32)">
              <path d="M0 0 L-3.4 -11 H3.4 Z" fill="url(#wh-metal)" />
              <circle r="1.1" fill="#2b2140" />
              <rect x="-4.4" y="-24" width="8.8" height="13.5" rx="2" fill="#2f2a3a" />
              <path d="M-4.4 -21 H4.4 M-4.4 -18 H4.4 M-4.4 -15 H4.4" stroke="#4a4458" strokeWidth=".8" />
              <rect x="-5" y="-82" width="10" height="59" rx="3" fill="url(#wh-barrel)" />
              <rect x="-3" y="-78" width="1.5" height="50" rx=".75" fill="#fff" opacity=".2" />
              <rect x="-5" y="-92" width="10" height="12" rx="4.5" fill="#6236e0" />
              <rect x="4.2" y="-88" width="2.6" height="30" rx="1.3" fill="#8b5cf6" />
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
const LIFE = 1700; // ms an ink point stays visible
const SPRING = 0.0016; // pen-tip spring stiffness (per ms²): the tip follows the pointer with a little flow
const DAMP = 0.07; // damping (per ms): just under critical, so curves stay smooth without wobbling
const LEDGER = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace'; // bundled in main.tsx

type Pt = { x: number; y: number; t: number; s: number; w: number };
type Spark = { x: number; y: number; vx: number; vy: number; t: number; r: number; hue: number };
const SPARK_LIFE = 650;

function InkLayer() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let w = 0, h = 0, dpr = 1, raf = 0, stroke = 0, last = 0;
    const pts: Pt[] = [];
    const sparks: Spark[] = [];
    const notes = document.createElement('canvas');
    // The tip glides towards the target (pointer or ghost hand), so even jumpy input draws a smooth line.
    const tip = { x: 0, y: 0, vx: 0, vy: 0, w: 3, on: false };
    const target = { x: 0, y: 0 };
    let owner: 'human' | 'ghost' | null = null;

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
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      paintNotes();
    };

    /** Smoothstep fade so ink thins and dissolves rather than blinking out. */
    const fade = (now: number, t: number) => {
      const f = Math.max(0, 1 - (now - t) / LIFE);
      return f * f * (3 - 2 * f);
    };

    const draw = (now: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, h);
      if (pts.length < 3) return;
      // 1. Reveal mask around the recent path...
      for (let i = 0; i < pts.length; i += 3) {
        const p = pts[i];
        const a = fade(now, p.t) * .9;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 100);
        g.addColorStop(0, `rgba(0,0,0,${a})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(p.x - 100, p.y - 100, 200, 200);
      }
      // 2. ...through which the hidden notes show.
      ctx.globalCompositeOperation = 'source-in';
      ctx.drawImage(notes, 0, 0, w, h);
      // 3. The ink trail: quadratic curves through the midpoints. Fresh ink is bright and pale; as it ages
      //    it thins and shifts from violet towards magenta, and the glow passes add light rather than paint.
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const passes: Array<[number, GlobalCompositeOperation, (f: number) => string]> = [
        [5.5, 'lighter', (f) => `hsla(${262 + (1 - f) * 58}, 90%, 62%, ${.13 * f})`], // wide aura
        [2.2, 'lighter', (f) => `hsla(${262 + (1 - f) * 58}, 95%, 70%, ${.35 * f})`], // glow
        [1, 'source-over', (f) => `hsla(${258 + (1 - f) * 50}, 100%, ${88 - (1 - f) * 16}%, ${f})`], // ink
        [.32, 'lighter', (f) => `rgba(255, 255, 255, ${.7 * f})`], // wet highlight
      ];
      for (const [scale, op, color] of passes) {
        ctx.globalCompositeOperation = op;
        for (let i = 1; i < pts.length - 1; i++) {
          const a = pts[i - 1], b = pts[i], c = pts[i + 1];
          if (a.s !== b.s || b.s !== c.s) continue;
          const first = i === 1 || pts[i - 2].s !== a.s;
          const lastSeg = i === pts.length - 2 || pts[i + 2].s !== c.s;
          const sx = first ? a.x : (a.x + b.x) / 2, sy = first ? a.y : (a.y + b.y) / 2;
          const ex = lastSeg ? c.x : (b.x + c.x) / 2, ey = lastSeg ? c.y : (b.y + c.y) / 2;
          const f = fade(now, b.t);
          if (f <= 0) continue;
          ctx.lineWidth = b.w * (.25 + .75 * f) * scale;
          ctx.strokeStyle = color(f);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(b.x, b.y, ex, ey);
          ctx.stroke();
        }
      }
      // 4. Sparks flicked off the nib, and the glowing nib itself.
      ctx.globalCompositeOperation = 'lighter';
      for (const k of sparks) {
        const f = Math.max(0, 1 - (now - k.t) / SPARK_LIFE);
        if (f <= 0) continue;
        ctx.fillStyle = `hsla(${k.hue}, 100%, 80%, ${f})`;
        ctx.beginPath();
        ctx.arc(k.x, k.y, k.r * (.4 + .6 * f), 0, Math.PI * 2);
        ctx.fill();
      }
      const head = pts[pts.length - 1];
      const hf = fade(now, head.t);
      if (hf > .05) {
        const g = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 16);
        g.addColorStop(0, `rgba(255, 255, 255, ${.9 * hf})`);
        g.addColorStop(.25, `rgba(196, 181, 253, ${.55 * hf})`);
        g.addColorStop(1, 'rgba(139, 92, 246, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(head.x - 16, head.y - 16, 32, 32);
      }
      ctx.globalCompositeOperation = 'source-over';
    };

    const frame = (now: number) => {
      const dt = Math.min(48, Math.max(1, now - last));
      last = now;
      if (tip.on) {
        // Damped spring in small sub-steps: the tip carries momentum, so strokes curve fluidly like wet ink.
        const x0 = tip.x, y0 = tip.y;
        for (let left = dt; left > 0; left -= 8) {
          const h = Math.min(8, left);
          tip.vx += ((target.x - tip.x) * SPRING - tip.vx * DAMP) * h;
          tip.vy += ((target.y - tip.y) * SPRING - tip.vy * DAMP) * h;
          tip.x += tip.vx * h;
          tip.y += tip.vy * h;
        }
        const speed = Math.hypot(tip.x - x0, tip.y - y0) / dt; // px per ms
        // Faster strokes run thinner, like a real nib; eased so width never jumps.
        tip.w += (Math.min(4.2, Math.max(1.4, 4.2 - speed * 1.1)) - tip.w) * .15;
        const prev = pts[pts.length - 1];
        if (!prev || prev.s !== stroke || Math.hypot(prev.x - tip.x, prev.y - tip.y) > 1.5) {
          pts.push({ x: tip.x, y: tip.y, t: now, s: stroke, w: tip.w });
          // Faster strokes flick off more sparks.
          if (Math.random() < Math.min(.7, speed * .5) && sparks.length < 90) {
            const ang = Math.random() * Math.PI * 2, v = .02 + Math.random() * .05;
            sparks.push({ x: tip.x, y: tip.y, vx: Math.cos(ang) * v - tip.vx * .15, vy: Math.sin(ang) * v - tip.vy * .15 + .01,
              t: now, r: .8 + Math.random() * 1.6, hue: 255 + Math.random() * 70 });
          }
        }
      }
      while (pts.length && now - pts[0].t > LIFE) pts.shift();
      for (const k of sparks) { k.x += k.vx * dt; k.y += k.vy * dt; k.vy += .00006 * dt; }
      while (sparks.length && now - sparks[0].t > SPARK_LIFE) sparks.shift();
      draw(now);
      const gliding = tip.on && (Math.hypot(target.x - tip.x, target.y - tip.y) > .3 || Math.hypot(tip.vx, tip.vy) > .002);
      raf = pts.length || sparks.length || gliding || ghostUntil > now ? requestAnimationFrame(frame) : 0;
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

    // Ghost writer: when nobody is moving, an invisible hand writes a line of cursive loops.
    let ghostUntil = 0, ghostTimer = 0;
    const ghostWrite = () => {
      const start = performance.now();
      if (document.hidden || start - lastHuman < 5000) { ghostTimer = window.setTimeout(ghostWrite, 4000); return; }
      const dur = 2200;
      const x0 = w * .12, span = w * .76, y0 = h * (w < 600 ? .88 : .8);
      const loops = w < 600 ? 5 : 8, r = Math.max(14, span / loops / 3.2);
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
        else ghostTimer = window.setTimeout(ghostWrite, 7000);
      };
      requestAnimationFrame(step);
    };

    resize();
    window.addEventListener('resize', resize);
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
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onLeave);
      window.removeEventListener('pointercancel', onLeave);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return <canvas ref={ref} className="w-ink" aria-hidden="true" />;
}
