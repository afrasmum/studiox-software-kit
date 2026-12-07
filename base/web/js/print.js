/* ===================== Printing: barcodes, receipts, previews, PDF reports ===================== */
'use strict';

/* ---------- Code 128 barcode (SVG) ---------- */
const C128 = ['212222','222122','222221','121223','121322','131222','122213','122312','132212','221213','221312','231212','112232','122132','122231','113222','123122','123221','223211','221132','221231','213212','223112','312131','311222','321122','321221','312212','322112','322211','212123','212321','232121','111323','131123','131321','112313','132113','132311','211313','231113','231311','112133','112331','132131','113123','113321','133121','313121','211331','231131','213113','213311','213131','311123','311321','331121','312113','312311','332111','314111','221411','431111','111224','111422','121124','121421','141122','141221','112214','112412','122114','122411','142112','142211','241211','221114','413111','241112','134111','111242','121142','121241','114212','124112','124211','411212','421112','421211','212141','214121','412121','111143','111341','131141','114113','114311','411113','411311','113141','114131','311141','411131','211412','211214','211232','2331112'];
function code128Codes(text){
  text = String(text);
  const digits = /^\d+$/.test(text) && text.length >= 4 && text.length % 2 === 0;
  let codes;
  if (digits){
    codes = [105];
    for (let i = 0; i < text.length; i += 2) codes.push(parseInt(text.substr(i, 2), 10));
  } else {
    codes = [104];
    for (const ch of text){
      const c = ch.charCodeAt(0);
      codes.push(c >= 32 && c <= 127 ? c - 32 : 31);   // unsupported characters become "?"
    }
  }
  let chk = codes[0];
  for (let i = 1; i < codes.length; i++) chk += codes[i] * i;
  codes.push(chk % 103, 106);
  return codes;
}
function barcodeSVG(text, o){
  o = o || {};
  const codes = code128Codes(text);
  const widths = codes.map(c => C128[c]).join('');
  const quiet = o.quiet ?? 10;
  let total = quiet * 2; for (const w of widths) total += +w;
  let x = quiet, bars = '';
  for (let i = 0; i < widths.length; i++){
    const w = +widths[i];
    if (i % 2 === 0) bars += `<rect x="${x}" y="0" width="${w}" height="50"/>`;
    x += w;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} 50" preserveAspectRatio="none" style="width:${o.width || '100%'};height:${o.height || '40px'};display:block" shape-rendering="crispEdges">${bars}</svg>`;
}

/* ---------- print any HTML document through a hidden frame ---------- */
function printHTML(html){
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(f);
  const done = () => setTimeout(() => f.remove(), 1500);
  f.onload = async () => {
    try {
      const imgs = [...f.contentDocument.images];
      await Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
      f.contentWindow.addEventListener('afterprint', done);
      f.contentWindow.focus();
      f.contentWindow.print();
      setTimeout(() => f.remove(), 120000);
    } catch(e){ toast('Printing failed: ' + e.message, true); done(); }
  };
  f.srcdoc = html;
}
function previewHTML(html, title, size, extraBtns){
  openModal2(`<button class="btn ghost modal-x" data-cancel onclick="closeModal2()">✕</button><h2>${esc(title || 'Preview')}</h2>
    <iframe id="pvFrame" style="width:100%;height:65vh;border:1px solid var(--line);border-radius:10px;background:#e9edf1"></iframe>
    <div class="actions">${extraBtns || ''}<button class="btn" onclick="closeModal2()">Close</button><button class="btn primary" id="pvPrint">🖨 Print</button></div>`, size || 'wide');
  $('pvFrame').srcdoc = html;
  $('pvPrint').onclick = () => printHTML(html);
}

/*__ORDER_DOCS__*/

/* ---------- report documents (print & PDF) ---------- */
const REPORT_CSS = `@page{size:A4 PORTRAIT;margin:14mm 12mm}
  *{box-sizing:border-box}body{font-family:"Segoe UI",Arial,sans-serif;font-size:11px;color:#1c2731;margin:0}
  .rh{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #7c4ddb;padding-bottom:8px;margin-bottom:12px}
  .rh h1{font-size:19px;margin:0}.rh .shop{font-size:13px;font-weight:700;color:#6339c2}.rh .meta{text-align:right;color:#66727f;font-size:10px;line-height:1.5}
  h2{font-size:14px;margin:16px 0 6px}h3{font-size:12.5px;margin:12px 0 6px}
  table{width:100%;border-collapse:collapse;margin-bottom:8px;page-break-inside:auto}tr{page-break-inside:avoid}
  th{text-align:left;font-size:9.5px;text-transform:uppercase;letter-spacing:.03em;color:#66727f;border-bottom:1.5px solid #c9d2db;padding:5px 5px}
  td{padding:4px 5px;border-bottom:1px solid #e6eaee}
  tfoot td{font-weight:700;border-top:1.5px solid #c9d2db;border-bottom:0}
  .num{text-align:right;white-space:nowrap}.muted{color:#66727f}.red{color:#c53030}.green{color:#2f855a}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:10px}
  .kpi{border:1px solid #e2e7ec;border-radius:8px;padding:8px}.kpi .l{font-size:9.5px;color:#66727f}.kpi .n{font-size:14px;font-weight:700;white-space:nowrap}.kpi .n.long{font-size:12px}
  .chart{width:100%}.chart text{font-size:11px;fill:#66727f}.chart .grid{stroke:#e8ecf0}.chart .axis{stroke:#c9d2db}.chart .hit{fill:transparent}
  .legend{display:flex;gap:14px;font-size:10px;color:#66727f;margin-bottom:4px}.legend span{display:inline-flex;align-items:center;gap:5px}.legend i{width:10px;height:10px;border-radius:2px;display:inline-block}
  .hbar{display:grid;grid-template-columns:150px 1fr 90px;gap:6px;align-items:center;padding:2px 0}.hbar .track{background:#f0f3f6;height:10px;border-radius:3px;overflow:hidden}.hbar .fill{height:100%}
  .hbar .lab{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.hbar b{text-align:right}
  .badge{font-size:9px;font-weight:700;padding:1px 6px;border-radius:10px;background:#edf0f3}
  .foot{margin-top:14px;color:#66727f;font-size:9.5px;text-align:center}
  .section{page-break-inside:avoid}`;
function reportDoc(title, sub, body, landscape){
  const css = landscape ? REPORT_CSS.replace('A4 PORTRAIT', 'A4 landscape') : REPORT_CSS.replace('A4 PORTRAIT', 'A4 portrait');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css}</style></head><body>
    <div class="rh"><div><div class="shop">${esc(DB.settings.shopName)}</div><h1>${esc(title)}</h1>${sub ? `<div class="muted">${esc(sub)}</div>` : ''}</div>
    <div class="meta">${esc(DB.settings.address || '')}${DB.settings.phone ? '<br>' + esc(DB.settings.phone) : ''}<br>Printed ${niceDT(nowISO())}<br>by ${esc(CUR ? (CUR.name || CUR.username) : '')}</div></div>
    ${body}<div class="foot">STUDIO X OBM</div></body></html>`;
}
async function exportPDF(title, sub, body, filename, landscape){
  toast('Creating PDF…');
  try {
    const r = await api('/api/pdf', 'POST', {html:reportDoc(title, sub, body, landscape), filename:filename || title});
    if (r && r.cancelled) toast('Cancelled');
    else toast('PDF saved ✔');
  } catch(e){ toast(e.message, true); }
}
function printReport(title, sub, body, landscape){ printHTML(reportDoc(title, sub, body, landscape)); }

/* convert a simple table description into HTML used in reports, PDFs and screens */
function tableHTML(cols, rows, foot){
  // cols: [{l:label, k:fn(row)->html, n:numeric?}]
  return `<table><thead><tr>${cols.map(c => `<th class="${c.n ? 'num' : ''}">${c.l}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${cols.map(c => `<td class="${c.n ? 'num' : ''}">${c.k(r)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" class="muted">Nothing to show</td></tr>`}</tbody>
    ${foot ? `<tfoot><tr>${foot.map((f, i) => `<td class="${cols[i] && cols[i].n ? 'num' : ''}">${f ?? ''}</td>`).join('')}</tr></tfoot>` : ''}</table>`;
}
