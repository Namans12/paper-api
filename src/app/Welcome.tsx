import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from './ui';

/* ------------------------------------------------------------------ *
 * Welcome page: shown at #/welcome and on a visitor's first visit.
 * Night-ink theme with an "invisible ink" pen: moving the pointer leaves
 * a ballpoint trail and briefly reveals handwritten stocktake notes,
 * which fade after ~1.6s. Everything is local: no fonts or images are
 * fetched (handwriting uses whatever script font the OS already has).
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
  { icon: Icon.Check, title: 'Review & apply', text: 'Clean changes apply; desk conflicts go to a person. One receipt per sheet.' },
];

export function Welcome({ onOpen }: { onOpen: () => void }) {
  const touch = useMedia('(hover: none)');
  return (
    <div className="welcome">
      <div className="w-fog" aria-hidden="true"><span /><span /><span /><span /></div>
      <InkLayer />

      <header className="w-top wrap">
        <span className="w-brand"><span className="w-brand-mark"><Icon.Logo size={18} /></span>Paper API</span>
        <button type="button" className="w-btn w-btn-quiet" onClick={onOpen}>Skip to the app <Icon.Arrow size={16} /></button>
      </header>

      <main className="wrap w-main">
        <section className="w-hero" aria-labelledby="w-title">
          <div className="w-hero-text">
            <p className="w-eyebrow">Kiroween 2026 · pen-and-paper stocktakes</p>
            <h1 id="w-title">Paper is an <span className="w-glow">API</span>.</h1>
            <p className="w-lede">
              Anyone with a pen can update your records safely, and if the record changed while the paper was out,
              a person decides.
            </p>
            <div className="w-cta">
              <button type="button" className="w-btn w-btn-primary" onClick={onOpen}>
                Open the app <Icon.Arrow size={17} />
              </button>
              {/*
                SLOT: "Try a sample sheet" secondary button goes here.
                It is being built separately; do not implement it in this file.
                Suggested markup: <button type="button" className="w-btn w-btn-secondary">Try a sample sheet</button>
              */}
            </div>
            <p className="w-hint" aria-hidden="true">
              <Icon.Pen size={15} />
              {touch ? 'Drag a finger across the page.' : 'Move your pen across the page.'} The ink fades like it was never there.
            </p>
          </div>
          <SheetGhost />
        </section>

        <section className="w-section" aria-labelledby="w-who">
          <p className="w-kicker">Who it’s for</p>
          <h2 id="w-who">Places where a clipboard beats an app.</h2>
          <ul className="w-who">
            {AUDIENCE.map((a) => (
              <li key={a.title} className="w-card">
                <strong>{a.title}</strong>
                <span>{a.text}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="w-section" aria-labelledby="w-how">
          <p className="w-kicker">How it works</p>
          <h2 id="w-how">Four steps, one receipt.</h2>
          <ol className="w-steps">
            {STEPS.map((s, i) => (
              <li key={s.title} className="w-card">
                <span className="w-step-top">
                  <span className="w-step-icon"><s.icon size={18} /></span>
                  <span className="w-step-n">0{i + 1}</span>
                </span>
                <strong>{s.title}</strong>
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="w-section w-promise" aria-labelledby="w-promise">
          <p className="w-kicker">The promise</p>
          <h2 id="w-promise" className="sr-only">The promise</h2>
          <div className="w-promise-grid">
            <div className="w-card">
              <span className="w-stamp">Never</span>
              <strong>silently overwrites.</strong>
              <span>
                If the desk changed a bin after the sheet was printed, the paper doesn’t win by default. A person
                chooses: keep the desk, accept the paper, or send someone to check.
              </span>
            </div>
            <div className="w-card">
              <span className="w-stamp">Never</span>
              <strong>guesses an unclear mark.</strong>
              <span>
                Two boxes ticked, or a scribble? The row is flagged, and a person says what the volunteer meant.
              </span>
            </div>
          </div>
        </section>

        <section className="w-final">
          <p>
            <Icon.Lock size={15} /> Runs entirely in this browser. No accounts, no server, no uploads. Demo photos
            are synthetic and always labelled FIXTURE.
          </p>
          <button type="button" className="w-btn w-btn-primary" onClick={onOpen}>
            Open the app <Icon.Arrow size={17} />
          </button>
        </section>
      </main>
    </div>
  );
}

function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const on = () => setMatch(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

/** A sheet of paper that is also a ghost; its boxes get ticked in ballpoint. */
function SheetGhost() {
  return (
    <div className="w-ghost-wrap">
      <svg className="w-ghost" viewBox="0 0 200 236" role="img" aria-label="A ghost made from a stocktake sheet, with boxes being ticked in pen">
        <path className="w-ghost-body" d="M40 32 Q40 14 58 14 H138 L166 42 V200 q-10.5 18 -21 0 t-21 0 t-21 0 t-21 0 t-21 0 t-21 0 Z" />
        <path className="w-ghost-fold" d="M138 14 V34 Q138 42 146 42 H166 Z" />
        <g className="w-ghost-eyes">
          <ellipse cx="84" cy="70" rx="7" ry="10" />
          <ellipse cx="118" cy="70" rx="7" ry="10" />
        </g>
        {[108, 136, 164].map((y, row) => (
          <g key={y}>
            <path className="w-ghost-line" d={`M56 ${y + 6} H${row === 1 ? 84 : 92}`} />
            {[100, 122, 144].map((x) => <rect key={x} className="w-ghost-box" x={x} y={y} width="13" height="13" rx="1.5" />)}
            <path className={`w-ghost-mark m${row}`} pathLength={1}
              d={`M${[100, 122, 144][row] + 2.5} ${y + 2.5} l8 8 M${[100, 122, 144][row] + 10.5} ${y + 2.5} l-8 8`} />
          </g>
        ))}
      </svg>
      <span className="w-ghost-shadow" aria-hidden="true" />
    </div>
  );
}

/* ---------------------- Invisible-ink pen layer ---------------------- */

const NOTES = [
  'Bin 4 · Ready ✓', '☒ Needs inspection', 'r3 → r4', 'a person decides', 'never guessed',
  'Ladders: Unavailable', 'one receipt per sheet', 'desk changed? ask.', '☐ ☒ ☐', 'Tile saw ✓',
  'paper is an API', 'checked by Sam', 'Bin 2 · ☒', 'keep desk?', 'stocktake · Tue',
];
const LIFE = 1600; // ms an ink point stays visible
const HAND = '"Bradley Hand", "Segoe Print", "Noteworthy", "Chalkboard SE", "Comic Sans MS", cursive';

type Pt = { x: number; y: number; t: number; s: number };

function InkLayer() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let w = 0, h = 0, dpr = 1, raf = 0, stroke = 0;
    const pts: Pt[] = [];
    const notes = document.createElement('canvas');

    const paintNotes = () => {
      notes.width = Math.round(w * dpr);
      notes.height = Math.round(h * dpr);
      const n = notes.getContext('2d');
      if (!n) return;
      n.setTransform(dpr, 0, 0, dpr, 0, 0);
      n.textBaseline = 'middle';
      n.fillStyle = '#c9b6ff';
      n.shadowColor = 'rgba(167, 139, 250, .9)';
      n.shadowBlur = 10;
      const cw = w < 600 ? 170 : 240, ch = w < 600 ? 92 : 120;
      let k = 0;
      for (let y = ch / 2; y < h + ch; y += ch) {
        for (let x = 20; x < w; x += cw) {
          const r = Math.sin(k * 12.9898 + 78.233) * 43758.5453;
          const f = r - Math.floor(r);
          n.save();
          n.translate(x + f * 40, y + (f - .5) * 30);
          n.rotate((f - .5) * .22);
          n.font = `${w < 600 ? 18 : 22}px ${HAND}`;
          n.fillText(NOTES[k % NOTES.length], 0, 0);
          n.restore();
          k += 1;
        }
        k += 3;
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

    const frame = () => {
      const now = performance.now();
      while (pts.length && now - pts[0].t > LIFE) pts.shift();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, h);
      if (pts.length) {
        // 1. Reveal mask around the recent path...
        for (let i = 0; i < pts.length; i += 2) {
          const p = pts[i];
          const a = 1 - (now - p.t) / LIFE;
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 80);
          g.addColorStop(0, `rgba(0,0,0,${a})`);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(p.x - 80, p.y - 80, 160, 160);
        }
        // 2. ...through which the hidden notes show.
        ctx.globalCompositeOperation = 'source-in';
        ctx.drawImage(notes, 0, 0, w, h);
        // 3. The ballpoint trail itself.
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          if (a.s !== b.s) continue;
          const alpha = 1 - (now - b.t) / LIFE;
          const speed = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, b.t - a.t);
          ctx.lineWidth = Math.max(1.4, 4.2 - speed * 1.6);
          ctx.strokeStyle = `rgba(178, 150, 255, ${alpha})`;
          ctx.shadowColor = `rgba(139, 92, 246, ${alpha})`;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
      }
      raf = pts.length || ghostUntil > now ? requestAnimationFrame(frame) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

    const add = (x: number, y: number, s: number) => {
      const last = pts[pts.length - 1];
      if (last && last.s === s && Math.hypot(last.x - x, last.y - y) < 3) return;
      pts.push({ x, y, t: performance.now(), s });
      kick();
    };

    let lastHuman = -Infinity;
    const onMove = (e: PointerEvent) => {
      lastHuman = performance.now();
      ghostUntil = 0;
      add(e.clientX, e.clientY, stroke);
    };
    const onLeave = () => { stroke += 1; };

    // Ghost writer: when nobody is moving, an invisible hand scribbles a line of cursive loops.
    let ghostUntil = 0, ghostTimer = 0;
    const ghostWrite = () => {
      const start = performance.now();
      if (document.hidden || start - lastHuman < 5000) { ghostTimer = window.setTimeout(ghostWrite, 4000); return; }
      const dur = 1700, s = ++stroke;
      const x0 = w * .12, span = w * .76, y0 = h * (w < 600 ? .88 : .8);
      ghostUntil = start + dur + LIFE;
      const step = () => {
        const t = Math.min(1, (performance.now() - start) / dur);
        if (ghostUntil === 0) return; // a person took the pen
        // Prolate cycloid: the backward swing is larger than the forward step, so it loops like cursive "l"s.
        const loops = w < 600 ? 5 : 8, k = t * Math.PI * 2 * loops, r = Math.max(14, span / loops / 3.2);
        add(x0 + span * t - r * Math.sin(k), y0 - r * 1.3 * Math.cos(k) + 8 * Math.sin(t * Math.PI * 3), s);
        if (t < 1) requestAnimationFrame(step); else ghostTimer = window.setTimeout(ghostWrite, 7000);
      };
      requestAnimationFrame(step);
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onLeave);
    document.addEventListener('pointerleave', onLeave);
    ghostTimer = window.setTimeout(ghostWrite, 350);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(ghostTimer);
      ghostUntil = 0;
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onLeave);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return <canvas ref={ref} className="w-ink" aria-hidden="true" />;
}
