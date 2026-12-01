/**
 * Builds the one-shot print pack: three stocktake sheets with fixed IDs, each printed
 * twice (one to mark, one spare), plus on-screen marking guides.
 * Run: npx tsx scripts/print-pack.tsx   (needs Google Chrome for the PDF and PNGs)
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { STATUSES, STATUS_LABEL, type Sheet, type Status } from '../src/domain/types';
import { SheetSvg } from '../src/sheet/SheetSvg';
import { boxRect } from '../src/sheet/layout';
import { SEED_BINS } from '../src/store/db';

type Truth = 'blank' | Status | { two: [Status, Status] };
interface PackSheet { key: string; name: string; sheet: Sheet; plan: Truth[] }

const ISSUED = '2026-12-02T09:00:00.000Z';
const OUT = 'print-pack';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const sheet = (id: string): Sheet => ({
  id,
  layout: 'stocktake-v1',
  issuedAt: ISSUED,
  rows: SEED_BINS.map((b) => ({ binId: b.id, label: b.label, printedStatus: b.status, printedRev: 1 })),
});

export const PACK: PackSheet[] = [
  { key: 'S', name: 'Sheet S (demo sample)', sheet: sheet('nhmrfmmz5c'),
    plan: ['ready', 'needs-inspection', 'ready', 'needs-inspection', 'blank', { two: ['ready', 'unavailable'] }] },
  { key: '1', name: 'Sheet 1 (photo test)', sheet: sheet('db2xd77h8v'),
    plan: ['blank', 'unavailable', 'blank', 'needs-inspection', 'ready', { two: ['ready', 'unavailable'] }] },
  { key: '2', name: 'Sheet 2 (photo test)', sheet: sheet('8pjgmd985j'),
    plan: ['ready', 'blank', { two: ['ready', 'needs-inspection'] }, 'unavailable', 'blank', 'needs-inspection'] },
];

const words = (t: Truth) =>
  t === 'blank' ? 'leave blank' : typeof t === 'string' ? STATUS_LABEL[t] : `X in BOTH ${STATUS_LABEL[t.two[0]]} and ${STATUS_LABEL[t.two[1]]}`;

/** The plan's pen marks as an SVG overlay in page millimetres. */
function penMarks(plan: Truth[]): string {
  const xs: string[] = [];
  plan.forEach((t, row) => {
    const cols = t === 'blank' ? [] : typeof t === 'string' ? [t] : t.two;
    for (const s of cols) {
      const b = boxRect(row, STATUSES.indexOf(s));
      const i = 1.2;
      xs.push(`<path d="M${b.x + i} ${b.y + i}L${b.x + b.w - i} ${b.y + b.h - i}M${b.x + b.w - i} ${b.y + i}L${b.x + i} ${b.y + b.h - i}" />`);
    }
  });
  return `<svg viewBox="0 0 210 297" style="position:absolute;inset:0;width:100%;height:100%" fill="none" stroke="#1d3fd0" stroke-width="1.6" stroke-linecap="round">${xs.join('')}</svg>`;
}

function printHtml(): string {
  const pages = PACK.flatMap((p) => [p, p]).map((p) => `<div class="page">${renderToStaticMarkup(<SheetSvg sheet={p.sheet} />)}</div>`);
  return `<!doctype html><meta charset="utf-8"><title>Paper API print pack</title>
<style>@page{size:A4;margin:0}html,body{margin:0}.page{width:210mm;height:297mm;page-break-after:always;overflow:hidden}.page:last-child{page-break-after:auto}svg{display:block}</style>
${pages.join('\n')}`;
}

function guideHtml(p: PackSheet): string {
  const rows = p.plan.map((t, i) => `<li><b>${p.sheet.rows[i].label}</b> → ${words(t)}</li>`).join('');
  return `<!doctype html><meta charset="utf-8"><title>${p.name}</title>
<style>body{margin:0;font:15px/1.4 -apple-system,Helvetica,Arial,sans-serif;background:#f3efe6;color:#1b1a17}
.wrap{display:flex;gap:24px;padding:24px;align-items:flex-start}
.sheet{position:relative;width:595px;height:842px;box-shadow:0 2px 10px #0002;background:#fff;flex:none}.sheet>svg{width:100%;height:100%}
.side{max-width:360px}h1{font-size:22px;margin:0 0 4px}code{font:600 15px ui-monospace,Menlo,monospace}ol{padding-left:18px}li{margin:6px 0}
.note{background:#fff;border-left:4px solid #1d3fd0;padding:10px 12px;margin-top:14px}</style>
<div class="wrap"><div class="sheet">${renderToStaticMarkup(<SheetSvg sheet={p.sheet} />).replace('width="210mm" height="297mm"', '')}${penMarks(p.plan)}</div>
<div class="side"><h1>${p.name}</h1><p>Sheet ID <code>${p.sheet.id}</code></p><p>Draw a big <b>X corner to corner</b> inside the box, with a dark pen:</p>
<ol>${rows}</ol><div class="note">Blue X = where your pen goes. Nothing else on the front: no ticks, no notes, nothing near the four black corner squares or the QR code.</div></div></div>`;
}

function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const printPath = path.resolve(OUT, 'print-pack.html');
  fs.writeFileSync(printPath, printHtml());
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${path.resolve(OUT, 'print-pack.pdf')}`, `file://${printPath}`], { stdio: 'ignore' });

  for (const p of PACK) {
    const g = path.resolve(OUT, `guide-${p.key}.html`);
    fs.writeFileSync(g, guideHtml(p));
    execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1030,890', `--screenshot=${path.resolve(OUT, `guide-${p.key}.png`)}`, `file://${g}`], { stdio: 'ignore' });
  }

  const sheets = PACK.map((p) => ({ key: p.key, name: p.name, sheet: p.sheet, plan: p.plan.map((t) => (typeof t === 'object' ? 'ambiguous' : t)) }));
  fs.writeFileSync(path.join(OUT, 'sheets.json'), JSON.stringify(sheets, null, 2) + '\n');
  console.log(`Wrote ${OUT}/print-pack.pdf (6 pages), guide-S/1/2.png and sheets.json`);
}

main();
