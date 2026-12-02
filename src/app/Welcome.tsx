import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Icon } from './ui';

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
  { icon: Icon.Check, title: 'Review & apply', text: 'Clean changes apply; desk conflicts go to a person. One receipt per sheet.' },
];

/** Stagger index for scroll-in reveals (see reveal.ts). */
const delay = (i: number) => ({ '--d': i } as CSSProperties);

export function Welcome({ onOpen, onTrySample }: { onOpen: () => void; onTrySample?: () => void }) {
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
          <SheetGhost />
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

/* -------------------------- Paper ghost -------------------------- */

/** The box ticked on each row (one per row, like a real sheet), in SVG user units. */
const GHOST_BOXES = [{ x: 118, y: 124 }, { x: 142, y: 150 }, { x: 166, y: 176 }];
const PEN_REST = { x: 216, y: 112 };
/** Where the eyes glance while each row is being ticked. */
const LOOK = [[-2.4, 3], [0, 3.6], [2.4, 3]];

/**
 * Keyframes for the floating pen, the ticks it draws and the ghost's glance, generated from the box
 * geometry so the pen tip traces each X exactly. One 7s loop: tick three rows, rest, fade, repeat.
 */
function ghostKeyframes(): string {
  const at = (pct: number, x: number, y: number, tf: string) =>
    `${pct}%{transform:translate(${x}px,${y}px);animation-timing-function:${tf}}`;
  const glide = 'cubic-bezier(.45,0,.25,1)';
  const pen = [at(0, PEN_REST.x, PEN_REST.y, glide).replace('0%', '0%,4%')];
  const look = ['0%,4%{transform:translate(0,0);animation-timing-function:ease-in-out}'];
  const marks: string[] = [];
  GHOST_BOXES.forEach((b, i) => {
    const D = 12 + i * 20, M = D + 5.5, H = M + 1, E = D + 12; // draw start, first stroke done, hop done, end
    pen.push(at(D, b.x + 2, b.y + 2.5, 'linear'), at(M, b.x + 12, b.y + 12, 'ease-in-out'),
      at(H, b.x + 12, b.y + 2, 'linear'), at(E, b.x + 2.5, b.y + 12.5, glide));
    look.push(`${D}%,${E}%{transform:translate(${LOOK[i][0]}px,${LOOK[i][1]}px);animation-timing-function:ease-in-out}`);
    marks.push(`@keyframes wg-m${i}{0%,${D}%{stroke-dashoffset:1}${M}%,${H}%{stroke-dashoffset:.5}${E}%,86%{stroke-dashoffset:0}94%,100%{stroke-dashoffset:1}}`);
  });
  pen.push(`72%,100%{transform:translate(${PEN_REST.x}px,${PEN_REST.y}px)}`);
  look.push('72%,100%{transform:translate(0,0)}');
  return `.wg-pen{transform:translate(${PEN_REST.x}px,${PEN_REST.y}px)}`
    + `@keyframes wg-pen{${pen.join('')}}@keyframes wg-look{${look.join('')}}${marks.join('')}`;
}
const GHOST_CSS = ghostKeyframes();

/** Scalloped hem: four waves of 38 units. `lean` shifts each crest sideways and `a` sets its depth, so
 *  animating between two settings makes the hem sway like cloth in a draught. */
const hem = (lean: number, a: number) => Array.from({ length: 4 }, () => `q${-9.5 + lean} ${a} -19 0 t-19 0`).join(' ');
const body = (lean: number, a: number) => `M64 28 H164 L196 60 V222 ${hem(lean, a)} V48 Q44 28 64 28 Z`;
const HEM_A = body(4.5, 20), HEM_B = body(-4.5, 14);

/** A sheet of paper that is also a ghost; a floating ballpoint ticks one box per row. */
function SheetGhost() {
  const still = useMedia('(prefers-reduced-motion: reduce)');
  return (
    <div className="w-ghost-wrap">
      <style>{GHOST_CSS}</style>
      <svg className="w-ghost" viewBox="0 18 260 236" role="img"
        aria-label="A friendly ghost made from a stocktake sheet; a floating pen ticks one box on each row">
        <defs>
          <linearGradient id="wg-paper" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fffcf4" />
            <stop offset="1" stopColor="#ebe2cf" />
          </linearGradient>
          <linearGradient id="wg-fold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#d9cdb3" />
            <stop offset="1" stopColor="#f3ecdd" />
          </linearGradient>
          <linearGradient id="wg-barrel" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#9b74ff" />
            <stop offset=".55" stopColor="#6236e0" />
            <stop offset="1" stopColor="#3f229e" />
          </linearGradient>
        </defs>

        <g className="wg-sparks" fill="#ddd3ff">
          {[[22, 70, 0], [236, 36, 1], [30, 200, 2], [238, 214, 3]].map(([x, y, i]) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <path className={`wg-spark s${i}`} d="M0 -6 Q.9 -.9 6 0 Q.9 .9 0 6 Q-.9 .9 -6 0 Q-.9 -.9 0 -6Z" />
            </g>
          ))}
        </g>

        <path className="wg-body" d={HEM_A}>
          {!still && (
            <animate attributeName="d" dur="2.8s" repeatCount="indefinite" calcMode="spline"
              keySplines=".45 0 .55 1; .45 0 .55 1" values={`${HEM_A};${HEM_B};${HEM_A}`} />
          )}
        </path>
        <path className="wg-fold" d="M164 28 V50 Q164 60 174 60 H196 Z" />

        {/* Alignment squares and a title line, like the real printed sheet. */}
        <g fill="#1d1c1a">
          <rect x="56" y="40" width="9" height="9" rx="1" />
          <rect x="56" y="198" width="9" height="9" rx="1" />
          <rect x="178" y="198" width="9" height="9" rx="1" />
        </g>
        <path className="wg-line" d="M72 44.5 H122" />

        <g className="wg-face">
          <g className="wg-blink">
            <g className="wg-look">
              <ellipse cx="100" cy="84" rx="8" ry="11" fill="#1d1c1a" />
              <ellipse cx="140" cy="84" rx="8" ry="11" fill="#1d1c1a" />
              <circle cx="102.6" cy="79.5" r="2.6" fill="#fff" />
              <circle cx="142.6" cy="79.5" r="2.6" fill="#fff" />
            </g>
          </g>
          <ellipse cx="86" cy="99" rx="7" ry="4" fill="#f5a3b9" opacity=".55" />
          <ellipse cx="154" cy="99" rx="7" ry="4" fill="#f5a3b9" opacity=".55" />
          <ellipse cx="120" cy="103" rx="4" ry="3.2" fill="#1d1c1a" />
        </g>

        {GHOST_BOXES.map((b, row) => (
          <g key={row}>
            <path className="wg-line" d={`M62 ${b.y + 7} H${[102, 92, 98][row]}`} />
            {[118, 142, 166].map((x) => <rect key={x} className="wg-box" x={x} y={b.y} width="14" height="14" rx="2" />)}
            <path className={`wg-mark m${row}`} pathLength={1}
              d={`M${b.x + 2} ${b.y + 2.5} L${b.x + 12} ${b.y + 12} M${b.x + 12} ${b.y + 2} L${b.x + 2.5} ${b.y + 12.5}`} />
          </g>
        ))}

        {/* A ballpoint with its tip at the group's origin, carried by the ghost's invisible hand. */}
        <g className="wg-pen">
          <g transform="rotate(30)">
            <path d="M0 0 L-3.2 -9 H3.2 Z" fill="#cfc8dc" />
            <circle r="1" fill="#4f3ad8" />
            <rect x="-4" y="-19" width="8" height="10.5" rx="1.5" fill="#2a2140" />
            <rect x="-4.6" y="-60" width="9.2" height="42" rx="2.5" fill="url(#wg-barrel)" />
            <rect x="-2.7" y="-57" width="1.6" height="34" rx=".8" fill="#fff" opacity=".35" />
            <rect x="-4.6" y="-68" width="9.2" height="10" rx="4" fill="#2a2140" />
            <rect x="4" y="-64" width="2.6" height="24" rx="1.3" fill="#e4ddfb" />
          </g>
        </g>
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
const LIFE = 1500; // ms an ink point stays visible
const GLIDE_MS = 38; // time constant of the pen tip easing towards the pointer
const HAND = '"Bradley Hand", "Segoe Print", "Noteworthy", "Chalkboard SE", "Comic Sans MS", cursive';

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
    const tip = { x: 0, y: 0, w: 3, on: false };
    const target = { x: 0, y: 0 };
    let owner: 'human' | 'ghost' | null = null;

    const paintNotes = () => {
      notes.width = Math.round(w * dpr);
      notes.height = Math.round(h * dpr);
      const n = notes.getContext('2d');
      if (!n) return;
      n.setTransform(dpr, 0, 0, dpr, 0, 0);
      n.textBaseline = 'middle';
      n.fillStyle = '#cdbdff';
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
        const k = 1 - Math.exp(-dt / GLIDE_MS);
        const nx = tip.x + (target.x - tip.x) * k, ny = tip.y + (target.y - tip.y) * k;
        const speed = Math.hypot(nx - tip.x, ny - tip.y) / dt; // px per ms
        tip.x = nx; tip.y = ny;
        // Faster strokes run thinner, like a real ballpoint; eased so width never jumps.
        tip.w += (Math.min(4.4, Math.max(1.3, 4.4 - speed * 1.2)) - tip.w) * .18;
        const prev = pts[pts.length - 1];
        if (!prev || prev.s !== stroke || Math.hypot(prev.x - tip.x, prev.y - tip.y) > .75) {
          pts.push({ x: tip.x, y: tip.y, t: now, s: stroke, w: tip.w });
        }
      }
      while (pts.length && now - pts[0].t > LIFE) pts.shift();
      draw(now);
      const gliding = tip.on && Math.hypot(target.x - tip.x, target.y - tip.y) > .3;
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
