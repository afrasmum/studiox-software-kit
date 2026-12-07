/* ===================== Charts (SVG, offline) ===================== */
'use strict';

const SERIES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'];

function niceMax(v){
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}
function legendHTML(series){
  if (series.length < 2) return '';
  return `<div class="legend">${series.map((s, i) => `<span><i style="background:${s.color || SERIES[i]}"></i>${esc(s.name)}</span>`).join('')}</div>`;
}
function chartFrame(o, inner){
  return `${legendHTML(o.series)}<svg class="chart" viewBox="0 0 ${o.W} ${o.H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(o.title || 'chart')}">${inner}</svg>`;
}
function niceStep(x){
  if (x <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(x))), f = x / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}
function axisScale(series, H, top, bottom){
  const all = series.flatMap(s => s.values);
  let max = Math.max(0, ...all), min = Math.min(0, ...all);
  if (max === 0 && min === 0) max = 4;
  const step = niceStep((max - min) / 4);
  max = Math.ceil(max / step) * step; min = Math.floor(min / step) * step;
  if (max === min) max = min + step;
  const ph = H - top - bottom;
  const y = v => top + (max - v) / (max - min) * ph;
  const ticks = [];
  for (let v = min; v <= max + step / 1000; v += step) ticks.push(Math.round(v * 100) / 100);
  return {y, ticks, max, min};
}
function tipFor(label, series, i, fmt){
  return `<b>${esc(label)}</b><br>` + series.map((s, k) => `<span style="color:${s.color || SERIES[k]}">●</span> ${esc(s.name)}: <b>${fmt(s.values[i])}</b>`).join('<br>');
}

/* grouped bar chart. o = {labels, series:[{name, values, color}], h, fmt} */
function barChart(o){
  const W = o.w || 820, H = o.h || 250, L = 62, R = 10, T = 10, B = 30;
  const fmt = o.fmt || money;
  const n = o.labels.length, ns = o.series.length;
  if (!n) return '<div class="empty small">No data for this period</div>';
  const sc = axisScale(o.series, H, T, B);
  const bw = (W - L - R) / n;
  const gap = 2, inner = Math.min(bw * 0.78, ns * 36);
  const each = Math.max(1.5, (inner - gap * (ns - 1)) / ns);
  const step = Math.max(1, Math.ceil(n / (W < 600 ? 7 : 12)));
  let s = '';
  sc.ticks.forEach(v => { const y = sc.y(v); s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/><text x="${L - 6}" y="${y + 4}" text-anchor="end">${moneyShort(v)}</text>`; });
  const y0 = sc.y(0);
  s += `<line class="axis" x1="${L}" x2="${W - R}" y1="${y0}" y2="${y0}"/>`;
  o.labels.forEach((lab, i) => {
    const x0 = L + bw * i + (bw - inner) / 2;
    o.series.forEach((se, k) => {
      const v = se.values[i] || 0; if (!v) return;
      const x = x0 + k * (each + gap), y = sc.y(v), h = Math.abs(y - y0);
      const r = Math.min(4, each / 2, h);
      const top = v >= 0;
      const yy = top ? y : y0;
      const d = top
        ? `M${x},${y0} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + each - r} Q${x + each},${yy} ${x + each},${yy + r} V${y0} Z`
        : `M${x},${y0} V${y0 + h - r} Q${x},${y0 + h} ${x + r},${y0 + h} H${x + each - r} Q${x + each},${y0 + h} ${x + each},${y0 + h - r} V${y0} Z`;
      s += `<path class="bar" d="${d}" fill="${se.color || SERIES[k]}"/>`;
    });
    if (i % step === 0) s += `<text x="${L + bw * i + bw / 2}" y="${H - 10}" text-anchor="middle">${esc(lab)}</text>`;
    s += `<rect class="hit" x="${L + bw * i}" y="${T}" width="${bw}" height="${H - T - B}" data-tip="${esc(tipFor(lab, o.series, i, fmt))}"/>`;
  });
  return chartFrame({W, H, series:o.series, title:o.title}, s);
}

/* line chart with crosshair-style hover per x */
function lineChart(o){
  const W = o.w || 820, H = o.h || 250, L = 62, R = 14, T = 12, B = 30;
  const fmt = o.fmt || money;
  const n = o.labels.length;
  if (!n) return '<div class="empty small">No data for this period</div>';
  const sc = axisScale(o.series, H, T, B);
  const dx = n > 1 ? (W - L - R) / (n - 1) : 0;
  const X = i => n > 1 ? L + dx * i : (L + W - R) / 2;
  const step = Math.max(1, Math.ceil(n / (W < 600 ? 7 : 12)));
  let s = '';
  sc.ticks.forEach(v => { const y = sc.y(v); s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/><text x="${L - 6}" y="${y + 4}" text-anchor="end">${moneyShort(v)}</text>`; });
  s += `<line class="axis" x1="${L}" x2="${W - R}" y1="${sc.y(0)}" y2="${sc.y(0)}"/>`;
  o.series.forEach((se, k) => {
    const c = se.color || SERIES[k];
    const pts = se.values.map((v, i) => `${X(i).toFixed(1)},${sc.y(v || 0).toFixed(1)}`).join(' ');
    if (o.area && k === 0) s += `<polygon points="${X(0)},${sc.y(0)} ${pts} ${X(n - 1)},${sc.y(0)}" fill="${c}" opacity=".08"/>`;
    s += `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (n <= 40) se.values.forEach((v, i) => s += `<circle cx="${X(i)}" cy="${sc.y(v || 0)}" r="3.5" fill="${c}" stroke="#fff" stroke-width="2"/>`);
  });
  o.labels.forEach((lab, i) => {
    if (i % step === 0) s += `<text x="${X(i)}" y="${H - 10}" text-anchor="middle">${esc(lab)}</text>`;
    const w = n > 1 ? dx : W - L - R;
    s += `<rect class="hit" x="${X(i) - w / 2}" y="${T}" width="${w}" height="${H - T - B}" data-tip="${esc(tipFor(lab, o.series, i, fmt))}"/>`;
  });
  return chartFrame({W, H, series:o.series, title:o.title}, s);
}

/* horizontal bars for rankings: rows = [{label, value, sub}] */
function hBars(rows, o){
  o = o || {};
  if (!rows.length) return '<div class="empty small">No data for this period</div>';
  const max = Math.max(...rows.map(r => Math.abs(r.value)), 1);
  const fmt = o.fmt || money;
  return rows.map(r => `<div class="hbar" data-tip="${esc('<b>' + esc(r.label) + '</b><br>' + fmt(r.value) + (r.sub ? '<br>' + esc(r.sub) : ''))}">
    <span class="lab">${esc(r.label)}</span><div class="track"><div class="fill" style="width:${Math.max(1, Math.abs(r.value) / max * 100)}%;background:${o.color || SERIES[0]}"></div></div>
    <b class="num">${fmt(r.value)}</b></div>`).join('');
}
