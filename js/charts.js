'use strict';

/* =========================================================
   Graphiques SVG légers (aucune dépendance)
   ========================================================= */

const COLORS = ['#4ade80', '#60a5fa', '#fb923c', '#f472b6', '#facc15', '#a78bfa'];
if (typeof applyTheme === 'function') applyTheme();   // couleur principale des graphiques = thème
/** Graphiques affichés (pour les info-bulles) ; vidé à chaque rendu. */
const CHART_REG = {};
let chartSeq = 0;

/**
 * series: [{label, pts:[{x:dayN, y}], kind:'line'|'dots', color}]
 */
function chart({ series, aria = '', yFmt = fmt1, height = 180 }) {
  const visible = series.filter(s => s.pts.length);
  const all = visible.flatMap(s => s.pts);
  if (all.length < 2) return '';
  const xs = all.map(p => p.x), ys = all.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  const nonNeg = y0 >= 0;
  const pad = Math.max(0.4, (y1 - y0) * 0.12); y0 -= pad; y1 += pad;
  if (nonNeg) y0 = Math.max(0, y0);
  const Wd = 340, H = height, L = 38, R = 8, T = 10, B = 22;
  const X = x => L + (x1 === x0 ? 0.5 : (x - x0) / (x1 - x0)) * (Wd - L - R);
  const Y = y => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
  const grid = [0, 0.5, 1].map(f => {
    const v = y0 + f * (y1 - y0), y = Y(v).toFixed(1);
    return `<line class="grid" x1="${L}" x2="${Wd - R}" y1="${y}" y2="${y}"/><text x="${L - 4}" y="${+y + 3}" text-anchor="end">${yFmt(v)}</text>`;
  }).join('');
  const body = series.map((s, i) => {
    const c = s.color || COLORS[i % COLORS.length];
    if (!s.pts.length) return '';
    if (s.kind === 'dots') return s.pts.map(p => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="2.6" fill="${c}" opacity=".55"/>`).join('');
    const d = s.pts.map((p, j) => `${j ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
    const pts = s.pts.length < 30 ? s.pts.map(p => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="3" fill="${c}"/>`).join('') : '';
    if (s.dash) return `<path d="${d}" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="6 5" stroke-linecap="round"/>`;
    return `<path d="${d}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${pts}`;
  }).join('');
  const id = 'c' + (++chartSeq);
  CHART_REG[id] = { Wd, H, yFmt, series: visible.map(s => ({ label: s.label, color: s.color || COLORS[series.indexOf(s) % COLORS.length],
    pts: s.pts.map(p => ({ x: p.x, y: p.y, X: X(p.x), Y: Y(p.y) })) })) };
  const legend = series.filter(s => s.label).map((s, i) => {
    const c = s.color || COLORS[series.indexOf(s) % COLORS.length];
    return `<span><span class="${s.kind === 'dots' ? 'lg-dot' : 'lg-line'}" style="background:${c}"></span>${esc(s.label)}</span>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${Wd} ${H}" role="img" aria-label="${esc(aria)}" data-action="chart-tap" data-c="${id}">
      <rect x="0" y="0" width="${Wd}" height="${H}" fill="transparent"/>${grid}${body}<g class="tipg"></g>
      <text x="${L}" y="${H - 5}">${fmtDay(x0)}</text><text x="${Wd - R}" y="${H - 5}" text-anchor="end">${fmtDay(x1)}</text>
    </svg>${legend ? `<div class="legend">${legend}</div>` : ''}`;
}

/** Mini-courbe sans axes. */
function spark(pts, color = COLORS[0]) {
  if (pts.length < 2) return '<svg class="spark" viewBox="0 0 80 26"></svg>';
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const X = x => 2 + (x1 === x0 ? 0.5 : (x - x0) / (x1 - x0)) * 76;
  const Y = y => 24 - (y1 === y0 ? 0.5 : (y - y0) / (y1 - y0)) * 22;
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
  return `<svg class="spark" viewBox="0 0 80 26"><path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

/** Histogramme vertical. items: [{label, v}] */
function bars(items, { vFmt = v => fmt(v), color = COLORS[0] } = {}) {
  const max = Math.max(1, ...items.map(i => i.v));
  return `<div class="bars">${items.map((it, i) => `
    <div class="bar-col">
      <div class="bar-v">${it.v ? vFmt(it.v) : ''}</div>
      <div class="bar-track"><div class="bar" style="height:${(100 * it.v / max).toFixed(1)}%;background:${color};opacity:${i === items.length - 1 ? 1 : 0.6}"></div></div>
      <div class="bar-l">${esc(it.label)}</div>
    </div>`).join('')}</div>`;
}
