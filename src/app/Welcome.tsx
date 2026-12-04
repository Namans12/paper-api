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
const COLS = [200, 240, 280]; // box left edges, SVG units
const ROW_Y = (i: number) => 104 + i * 36; // box top edges
const BOX = 18;
/** The box the pen ticks on each of the first three rows. */
const PEN_BOXES = [{ x: COLS[0], y: ROW_Y(0) }, { x: COLS[1], y: ROW_Y(1) }, { x: COLS[0], y: ROW_Y(2) }];
const PEN_REST = { x: 336, y: 96 };

/**
 * Keyframes for the floating pen and the ticks it draws, generated from the box geometry so the pen
 * tip traces each X exactly. One 7s loop: tick three rows, rest, fade, repeat.
 */
function heroKeyframes(): string {
  const at = (pct: number, x: number, y: number, tf: string) =>
    `${pct}%{transform:translate(${x}px,${y}px);animation-timing-function:${tf}}`;
  const glide = 'cubic-bezier(.45,0,.25,1)';
  const pen = [at(0, PEN_REST.x, PEN_REST.y, glide).replace('0%', '0%,4%')];
  const marks: string[] = [];
  const lo = 4, hi = BOX - 4;
  PEN_BOXES.forEach((b, i) => {
    const D = 12 + i * 20, M = D + 5.5, H = M + 1, E = D + 12; // draw start, first stroke done, hop done, end
    pen.push(at(D, b.x + lo, b.y + lo, 'linear'), at(M, b.x + hi, b.y + hi, 'ease-in-out'),
      at(H, b.x + hi, b.y + lo, 'linear'), at(E, b.x + lo, b.y + hi, glide));
    marks.push(`@keyframes wh-m${i}{0%,${D}%{stroke-dashoffset:1}${M}%,${H}%{stroke-dashoffset:.5}${E}%,86%{stroke-dashoffset:0}94%,100%{stroke-dashoffset:1}}`);
  });
  pen.push(`72%,100%{transform:translate(${PEN_REST.x}px,${PEN_REST.y}px)}`);
  return `.wh-pen{transform:translate(${PEN_REST.x}px,${PEN_REST.y}px)}@keyframes wh-pen{${pen.join('')}}${marks.join('')}`;
}
const HERO_CSS = heroKeyframes();

const xPath = (x: number, y: number) => `M${x + 4} ${y + 4} L${x + BOX - 4} ${y + BOX - 4} M${x + BOX - 4} ${y + 4} L${x + 4} ${y + BOX - 4}`;

/** A printed stocktake sheet; a ballpoint ticks one box per row, the way a volunteer would. */
function SheetHero() {
  return (
    <div className="w-sheet-wrap">
      <style>{HERO_CSS}</style>
      <svg className="w-sheet" viewBox="0 0 360 340" role="img"
        aria-label="A printed stocktake sheet; a pen ticks one box on each row">
        <defs>
          <linearGradient id="wh-paper" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fffdf8" />
            <stop offset="1" stopColor="#f1ebdf" />
          </linearGradient>
          <linearGradient id="wh-barrel" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#4a4458" />
            <stop offset=".45" stopColor="#24202e" />
            <stop offset="1" stopColor="#121018" />
          </linearGradient>
          <linearGradient id="wh-metal" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#f4f1fa" />
            <stop offset="1" stopColor="#9d97ad" />
          </linearGradient>
        </defs>

        {/* A second sheet underneath, for depth. */}
        <rect x="26" y="26" width="306" height="296" rx="8" fill="#d9d1c2" opacity=".35" transform="rotate(-4 179 174)" />
        <rect className="wh-page" x="22" y="18" width="306" height="296" rx="8" />

        {/* Corner squares, title, QR block: like the real printed sheet. */}
        <g fill="#1d1c1a">
          <rect x="36" y="32" width="11" height="11" rx="1.5" />
          <rect x="303" y="32" width="11" height="11" rx="1.5" />
          <rect x="36" y="289" width="11" height="11" rx="1.5" />
          <rect x="303" y="289" width="11" height="11" rx="1.5" />
        </g>
        <text className="wh-title" x="58" y="42">STOCKTAKE SHEET</text>
        <text className="wh-sub" x="58" y="57">Issued Tue 09:14 · 5 bins</text>
        <g className="wh-qr" transform="translate(262 48)">
          {[[0, 0], [8, 0], [16, 4], [4, 8], [12, 12], [0, 16], [16, 16], [8, 20], [20, 8]].map(([x, y]) => (
            <rect key={`${x}-${y}`} x={x} y={y} width="4" height="4" />
          ))}
        </g>

        {['Ready', 'Needs', 'Unavail.'].map((t, i) => (
          <text key={t} className="wh-col" x={COLS[i] + BOX / 2} y="92" textAnchor="middle">{t}</text>
        ))}
        {HERO_ROWS.map((r, i) => (
          <g key={r.label}>
            {i > 0 && <path className="wh-rule" d={`M36 ${ROW_Y(i) - 9} H314`} />}
            <text className="wh-label" x="36" y={ROW_Y(i) + 13}>{r.label}</text>
            {COLS.map((x) => <rect key={x} className="wh-box" x={x} y={ROW_Y(i)} width={BOX} height={BOX} rx="2.5" />)}
            {r.tick !== null && <path className="wh-mark" d={xPath(COLS[r.tick], ROW_Y(i))} />}
          </g>
        ))}
        {PEN_BOXES.map((b, i) => (
          <path key={i} className={`wh-mark wh-anim m${i}`} pathLength={1} d={xPath(b.x, b.y)} />
        ))}

        {/* A ballpoint with its tip at the group's origin. */}
        <g className="wh-pen">
          <g transform="rotate(32)">
            <path d="M0 0 L-3.4 -11 H3.4 Z" fill="url(#wh-metal)" />
            <circle r="1.1" fill="#2b2140" />
            <rect x="-4.4" y="-24" width="8.8" height="13.5" rx="2" fill="#2f2a3a" />
            <path d="M-4.4 -21 H4.4 M-4.4 -18 H4.4 M-4.4 -15 H4.4" stroke="#4a4458" strokeWidth=".8" />
            <rect x="-5" y="-82" width="10" height="59" rx="3" fill="url(#wh-barrel)" />
            <rect x="-3" y="-78" width="1.5" height="50" rx=".75" fill="#fff" opacity=".18" />
            <rect x="-5" y="-92" width="10" height="12" rx="4.5" fill="#6236e0" />
            <rect x="4.2" y="-88" width="2.6" height="30" rx="1.3" fill="#8b5cf6" />
          </g>
        </g>
      </svg>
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

function InkLayer() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let w = 0, h = 0, dpr = 1, raf = 0, stroke = 0, last = 0;
    const pts: Pt[] = [];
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
      n.fillStyle = '#d6c9ff';
      n.shadowColor = 'rgba(167, 139, 250, .7)';
      n.shadowBlur = 8;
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
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 85);
        g.addColorStop(0, `rgba(0,0,0,${a})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(p.x - 85, p.y - 85, 170, 170);
      }
      // 2. ...through which the hidden notes show.
      ctx.globalCompositeOperation = 'source-in';
      ctx.drawImage(notes, 0, 0, w, h);
      // 3. The ballpoint trail: quadratic curves through the midpoints, tapering as it ages.
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const passes: Array<[number, (a: number) => string]> = [
        [3.4, (a) => `rgba(139, 92, 246, ${.16 * a})`], // soft glow
        [1, (a) => `rgba(206, 192, 255, ${a})`], // ink
        [.35, (a) => `rgba(255, 255, 255, ${.5 * a})`], // wet highlight
      ];
      for (const [scale, color] of passes) {
        for (let i = 1; i < pts.length - 1; i++) {
          const a = pts[i - 1], b = pts[i], c = pts[i + 1];
          if (a.s !== b.s || b.s !== c.s) continue;
          const first = i === 1 || pts[i - 2].s !== a.s;
          const lastSeg = i === pts.length - 2 || pts[i + 2].s !== c.s;
          const sx = first ? a.x : (a.x + b.x) / 2, sy = first ? a.y : (a.y + b.y) / 2;
          const ex = lastSeg ? c.x : (b.x + c.x) / 2, ey = lastSeg ? c.y : (b.y + c.y) / 2;
          const f = fade(now, b.t);
          if (f <= 0) continue;
          ctx.lineWidth = b.w * (.3 + .7 * f) * scale;
          ctx.strokeStyle = color(f);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(b.x, b.y, ex, ey);
          ctx.stroke();
        }
      }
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
        }
      }
      while (pts.length && now - pts[0].t > LIFE) pts.shift();
      draw(now);
      const gliding = tip.on && (Math.hypot(target.x - tip.x, target.y - tip.y) > .3 || Math.hypot(tip.vx, tip.vy) > .002);
      raf = pts.length || gliding || ghostUntil > now ? requestAnimationFrame(frame) : 0;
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
    ghostTimer = window.setTimeout(ghostWrite, 350);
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
