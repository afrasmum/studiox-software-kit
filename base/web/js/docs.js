/* ===================== Order documents: invoice, receipt, packing slip, shipping labels, manifest ===================== */
'use strict';

function docWrap(title, css, body){
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css}</style></head><body>${body}</body></html>`;
}
const DOC_BASE = `*{box-sizing:border-box}body{margin:0;font-family:"Segoe UI",Arial,Helvetica,sans-serif;color:#111;background:#fff}
  table{border-collapse:collapse;width:100%}.r{text-align:right}.c{text-align:center}.b{font-weight:700}.muted{color:#555}`;
function shopBlock(small){
  const s = DB.settings;
  return `<div class="shop">${s.logo ? `<img src="${imgURL(s.logo)}" alt="">` : ''}<div><div class="sn">${esc(s.shopName)}</div>
    <div class="${small ? 'muted' : 'muted'}">${[s.address, s.phone, s.email, s.website].filter(Boolean).map(esc).join('<br>')}</div></div></div>`;
}
function itemLine(i){ return esc(i.name) + (i.vname ? ` <span class="muted">(${esc(i.vname)})</span>` : ''); }

/* ---------- A4 invoice ---------- */
const INV_CSS = DOC_BASE + `@page{size:A4 portrait;margin:14mm 14mm}body{font-size:11.5px}
  .top{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;border-bottom:3px solid #7c4ddb;padding-bottom:12px;margin-bottom:14px}
  .shop{display:flex;gap:12px;align-items:flex-start}.shop img{width:64px;height:64px;object-fit:contain;border-radius:8px}.sn{font-size:18px;font-weight:800;margin-bottom:3px}
  .doc{text-align:right}.doc h1{margin:0 0 6px;font-size:24px;letter-spacing:2px;color:#4c2a85}.doc table{width:auto;margin-left:auto}.doc td{padding:1px 0 1px 12px}
  .two{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:14px}.box{border:1px solid #ddd;border-radius:8px;padding:10px 12px}.box h4{margin:0 0 5px;font-size:10px;letter-spacing:1px;color:#666;text-transform:uppercase}
  .items th{background:#f1ebfd;text-align:left;font-size:10px;text-transform:uppercase;letter-spacing:.04em;padding:7px 8px;color:#333}.items td{padding:7px 8px;border-bottom:1px solid #e6e6e6;vertical-align:top}
  .items .r{text-align:right;white-space:nowrap}.tot{width:280px;margin:10px 0 0 auto}.tot td{padding:4px 8px}.tot .g td{font-size:15px;font-weight:800;border-top:2px solid #333}
  .pay{margin-top:12px}.note{margin-top:16px;padding:10px 12px;background:#faf8ff;border-radius:8px}.foot{margin-top:24px;text-align:center;color:#444}
  .bc{width:200px;margin:8px 0 0 auto}@media screen{html{background:#e9edf1}body{max-width:210mm;margin:12px auto;padding:14mm;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.15)}}`;
function invoiceBody(o){
  const s = DB.settings, pays = orderPays(o);
  return `<div class="top">${shopBlock()}<div class="doc"><h1>INVOICE</h1><table>
      <tr><td class="muted">Invoice / Order No.</td><td class="b">${esc(o.no)}</td></tr><tr><td class="muted">Date</td><td>${niceDate(o.at)}</td></tr>
      ${o.pkg ? `<tr><td class="muted">Package No.</td><td>${esc(o.pkg)}</td></tr>` : ''}<tr><td class="muted">Payment</td><td>${esc(payLabel(o.pay))}</td></tr></table>
      ${s.invoiceBarcode ? `<div class="bc">${barcodeSVG(o.no, {height:'34px'})}</div>` : ''}</div></div>
    <div class="two"><div class="box"><h4>Bill to / Deliver to</h4><div class="b" style="font-size:13px">${esc(o.cname || '')}</div>
      <div>${esc(o.phone || '')}${o.phone2 ? ' · ' + esc(o.phone2) : ''}</div><div>${esc(addrText(o.addr))}</div></div>
      <div class="box"><h4>Delivery</h4>${o.courierId ? `<div>Courier: <b>${esc(courName(o.courierId))}</b></div>` : '<div class="muted">Courier not assigned yet</div>'}
      ${o.tracking ? `<div>Tracking No.: <b>${esc(o.tracking)}</b></div>` : ''}${o.instructions ? `<div style="margin-top:4px">${esc(o.instructions)}</div>` : ''}</div></div>
    <table class="items"><thead><tr><th style="width:28px">#</th><th>Item</th><th>SKU</th><th class="r">Qty</th><th class="r">Unit price</th><th class="r">Discount</th><th class="r">Amount</th></tr></thead><tbody>
    ${o.items.map((i, k) => `<tr><td>${k + 1}</td><td>${itemLine(i)}</td><td>${esc(i.sku || '')}</td><td class="r">${qtyFmt(i.qty)}</td><td class="r">${fmtN(i.price)}</td><td class="r">${i.disc ? fmtN(i.disc) : ''}</td><td class="r">${fmtN(i.total)}</td></tr>`).join('')}</tbody></table>
    <table class="tot"><tr><td>Subtotal</td><td class="r">${fmtN(o.subtotal)}</td></tr>
      ${o.disc ? `<tr><td>Discount${o.discType === '%' ? ' (' + qtyFmt(o.discVal) + '%)' : ''}</td><td class="r">-${fmtN(o.disc)}</td></tr>` : ''}
      ${o.shipFee ? `<tr><td>Delivery charge</td><td class="r">${fmtN(o.shipFee)}</td></tr>` : ''}
      ${(o.extras || []).map(e => `<tr><td>${esc(e.label)}</td><td class="r">${fmtN(e.amt)}</td></tr>`).join('')}
      <tr class="g"><td>Total</td><td class="r">${esc(oSym(o))} ${fmtN(o.total)}</td></tr>
      ${pays.length ? `<tr><td>Paid</td><td class="r">${fmtN(orderPaid(o))}</td></tr><tr><td class="b">Balance due</td><td class="r b">${esc(oSym(o))} ${fmtN(Math.max(0, orderBalance(o)))}</td></tr>`
        : o.pay === 'cod' ? `<tr><td class="b">Pay on delivery</td><td class="r b">${esc(oSym(o))} ${fmtN(codDue(o))}</td></tr>` : ''}</table>
    ${s.invoiceNote || o.notesPublic ? `<div class="note">${esc(o.notesPublic || '')}${o.notesPublic && s.invoiceNote ? '<br>' : ''}${esc(s.invoiceNote || '')}</div>` : ''}
    <div class="foot">${esc(s.invoiceFooter || '')}</div>`;
}
function invoiceHTML(orders){
  return docWrap('Invoice', INV_CSS, orders.map((o, i) => `<div${i < orders.length - 1 ? ' style="page-break-after:always"' : ''}>${invoiceBody(o)}</div>`).join(''));
}

/* ---------- thermal receipt ---------- */
function receiptCSS(){
  const w = DB.settings.receiptWidth == 58 ? 48 : 72;
  return DOC_BASE + `@page{size:${w + 8}mm auto;margin:0}body{padding:4mm;width:${w + 8}mm;font-family:Arial,Helvetica,sans-serif;font-size:${w < 60 ? 10.5 : 12}px;color:#000}
  .sh{font-size:${w < 60 ? 15 : 18}px;font-weight:800}hr{border:0;border-top:1px dashed #000;margin:5px 0}td{vertical-align:top;padding:1px 0}
  .tot td{font-size:${w < 60 ? 13 : 15}px;font-weight:800;padding-top:3px}.sm{font-size:${w < 60 ? 9.5 : 10.5}px}.it{padding-top:3px}.pb{page-break-after:always}
  @media screen{html{background:#e9edf1}body{margin:10px auto;box-shadow:0 2px 10px rgba(0,0,0,.15)}}`;
}
function receiptBody(o){
  const s = DB.settings;
  return `<div class="c"><div class="sh">${esc(s.shopName)}</div>${s.phone ? `<div class="sm">${esc(s.phone)}</div>` : ''}${s.address ? `<div class="sm">${esc(s.address)}</div>` : ''}</div><hr>
    <table class="sm"><tr><td>Order: <b>${esc(o.no)}</b></td><td class="r">${niceDate(o.at)}</td></tr><tr><td colspan="2">${esc(o.cname || '')} · ${esc(o.phone || '')}</td></tr></table><hr>
    <table>${o.items.map(i => `<tr><td colspan="2" class="it">${esc(i.name)}${i.vname ? ' (' + esc(i.vname) + ')' : ''}</td></tr><tr><td class="sm">&nbsp;&nbsp;${qtyFmt(i.qty)} x ${fmtN(i.price)}${i.disc ? ' -' + fmtN(i.disc) : ''}</td><td class="r">${fmtN(i.total)}</td></tr>`).join('')}</table><hr>
    <table><tr><td>Subtotal</td><td class="r">${fmtN(o.subtotal)}</td></tr>${o.disc ? `<tr><td>Discount</td><td class="r">-${fmtN(o.disc)}</td></tr>` : ''}
    ${o.shipFee ? `<tr><td>Delivery</td><td class="r">${fmtN(o.shipFee)}</td></tr>` : ''}${(o.extras || []).map(e => `<tr><td>${esc(e.label)}</td><td class="r">${fmtN(e.amt)}</td></tr>`).join('')}
    <tr class="tot"><td>TOTAL</td><td class="r">${esc(oSym(o))} ${fmtN(o.total)}</td></tr>
    <tr><td>${esc(payLabel(o.pay))}</td><td class="r">${orderPaid(o) ? 'Paid ' + fmtN(orderPaid(o)) : ''}</td></tr></table><hr>
    <div class="c">${esc(s.invoiceFooter || '')}</div>${s.invoiceBarcode ? `<div style="margin:6px auto 0;width:80%">${barcodeSVG(o.no, {height:'30px'})}</div>` : ''}`;
}
function receiptHTML(orders){ return docWrap('Receipt', receiptCSS(), orders.map((o, i) => `<div class="${i < orders.length - 1 ? 'pb' : ''}">${receiptBody(o)}</div>`).join('')); }

/* ---------- packing slip ---------- */
const SLIP_CSS = DOC_BASE + `@page{size:A4 portrait;margin:14mm}body{font-size:12px}
  .hd{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #333;padding-bottom:8px;margin-bottom:10px}
  .hd h1{margin:0;font-size:22px;letter-spacing:1px}.big{font-size:16px;font-weight:800}
  .items th{text-align:left;border-bottom:2px solid #333;padding:7px 6px;font-size:10.5px;text-transform:uppercase}.items td{border-bottom:1px solid #ccc;padding:9px 6px;font-size:13px}
  .tick{width:18px;height:18px;border:2px solid #333;border-radius:3px;display:inline-block}.qty{font-size:17px;font-weight:800;text-align:center}
  .inst{margin-top:12px;padding:10px;border:2px dashed #999;border-radius:8px;font-size:13px}.sig{margin-top:30px;display:flex;gap:40px}.sig div{flex:1;border-top:1px solid #333;padding-top:4px;color:#555}
  .pb{page-break-after:always}.bc{width:220px}@media screen{html{background:#e9edf1}body{max-width:210mm;margin:12px auto;padding:14mm;background:#fff}}`;
function slipBody(o){
  return `<div class="hd"><div><h1>PACKING SLIP</h1><div class="muted">${esc(DB.settings.shopName)}</div></div>
    <div class="r"><div class="big">${esc(o.no)}</div>${o.pkg ? `<div>Package: <b>${esc(o.pkg)}</b></div>` : ''}<div class="bc">${barcodeSVG(o.pkg || o.no, {height:'38px'})}</div></div></div>
    <div style="display:flex;justify-content:space-between;gap:20px;margin-bottom:10px"><div><div class="muted">Deliver to</div><div class="big">${esc(o.cname || '')}</div><div>${esc(o.phone || '')}</div><div>${esc(addrText(o.addr))}</div></div>
    <div class="r"><div class="muted">Courier</div><div class="b">${esc(o.courierId ? courName(o.courierId) : '—')}</div><div class="muted" style="margin-top:4px">Order date</div><div>${niceDate(o.at)}</div></div></div>
    <table class="items"><thead><tr><th style="width:34px">✔</th><th>Item</th><th>SKU / Barcode</th><th style="width:70px;text-align:center">Qty</th></tr></thead><tbody>
    ${o.items.map(i => { const p = prod(i.pid), v = variant(p, i.vid);
      const parts = i.parts && i.parts.length ? `<div class="muted" style="font-size:11px">Contains: ${i.parts.map(pt => { const q = prod(pt.pid); return esc(itemName(q, variant(q, pt.vid))) + ' × ' + qtyFmt(pt.qty); }).join(', ')}</div>` : '';
      return `<tr><td><span class="tick"></span></td><td><b>${esc(i.name)}</b>${i.vname ? ' – ' + esc(i.vname) : ''}${parts}</td><td>${esc(i.sku || '')}${v && v.barcode ? '<br><span class="muted">' + esc(v.barcode) + '</span>' : ''}</td><td class="qty">${qtyFmt(i.qty)}</td></tr>`; }).join('')}</tbody></table>
    <div style="margin-top:8px" class="muted">Items: ${qtyFmt(sum(o.items, i => i.qty))}${o.weight ? ' · Weight: ' + qtyFmt(o.weight) + ' kg' : ''}</div>
    ${o.instructions || o.notes ? `<div class="inst">${o.instructions ? '<b>Customer instructions:</b> ' + esc(o.instructions) : ''}${o.instructions && o.notes ? '<br>' : ''}${o.notes ? '<b>Note:</b> ' + esc(o.notes) : ''}</div>` : ''}
    <div class="sig"><div>Picked by</div><div>Checked & packed by</div></div>`;
}
function slipHTML(orders){ return docWrap('Packing slip', SLIP_CSS, orders.map((o, i) => `<div class="${i < orders.length - 1 ? 'pb' : ''}">${slipBody(o)}</div>`).join('')); }

/* ---------- shipping labels ---------- */
const LABEL_SIZES = {
  'a4-4':{name:'A4 sheet – 4 labels (A6, 105 × 148 mm)', sheet:true, cols:2, rows:2, w:105, h:148.5, f:1},
  'a4-6':{name:'A4 sheet – 6 labels (105 × 99 mm)', sheet:true, cols:2, rows:3, w:105, h:99, f:.86},
  'a4-8':{name:'A4 sheet – 8 labels (105 × 74 mm)', sheet:true, cols:2, rows:4, w:105, h:74.25, f:.72},
  'a4-1':{name:'A4 sheet – 1 large label', sheet:true, cols:1, rows:1, w:210, h:148.5, f:1.25},
  't100x150':{name:'Thermal label 100 × 150 mm (4 × 6 inch)', w:100, h:150, f:1},
  't100x100':{name:'Thermal label 100 × 100 mm', w:100, h:100, f:.86},
  't100x75':{name:'Thermal label 100 × 75 mm', w:100, h:75, f:.72},
  't80':{name:'Thermal receipt roll 80 mm', w:80, h:0, f:.9}
};
function labelCSS(sz){
  const f = sz.f;
  const pg = sz.sheet ? '@page{size:A4 portrait;margin:0}' : `@page{size:${sz.w}mm ${sz.h ? sz.h + 'mm' : 'auto'};margin:0}`;
  return DOC_BASE + pg + `body{font-size:${11 * f}px}
  .sheet{width:210mm;height:297mm;display:grid;grid-template-columns:repeat(${sz.cols || 1},${sz.w}mm);grid-auto-rows:${sz.h}mm;page-break-after:always;overflow:hidden}
  .sheet:last-child{page-break-after:auto}
  .cell{width:${sz.w}mm;height:${sz.h ? sz.h + 'mm' : 'auto'};padding:${4 * f}mm;overflow:hidden;${sz.sheet ? 'border:0.2mm dashed #bbb;' : 'page-break-after:always;'}}
  .cell:last-child{page-break-after:auto}
  .lbl{height:100%;display:flex;flex-direction:column;gap:${1.6 * f}mm;border:${sz.sheet ? '0.4mm solid #000' : '0'};padding:${sz.sheet ? 2.5 * f + 'mm' : '0'};border-radius:2mm}
  .row{display:flex;justify-content:space-between;align-items:center;gap:3mm}
  .cour{font-weight:800;font-size:${13 * f}px;text-transform:uppercase}.ono{font-weight:800;font-size:${13 * f}px}
  .to{border-top:0.5mm solid #000;padding-top:${1.4 * f}mm}.k{font-size:${8.5 * f}px;font-weight:700;letter-spacing:.08em;color:#333}
  .nm{font-size:${17 * f}px;font-weight:800;line-height:1.15}.ph{font-size:${14 * f}px;font-weight:700;margin-top:.6mm}
  .ad{font-size:${12.5 * f}px;line-height:1.25;margin-top:.6mm}.city{font-weight:800}
  .cod{border:0.6mm solid #000;border-radius:1.5mm;padding:${1.4 * f}mm ${2.5 * f}mm;text-align:center;min-width:28mm}
  .cod .t{font-size:${8.5 * f}px;font-weight:800;letter-spacing:.05em}.cod .a{font-size:${18 * f}px;font-weight:900;white-space:nowrap}
  .cod.paid{background:#000;color:#fff}
  .meta{font-size:${10 * f}px;line-height:1.45}
  .bc{text-align:center}.bc .code{font-size:${11 * f}px;font-weight:700;letter-spacing:.06em;margin-top:.5mm}
  .items{font-size:${9.5 * f}px;line-height:1.3;border-top:0.3mm dashed #000;padding-top:1mm;overflow:hidden}
  .from{font-size:${9.5 * f}px;line-height:1.3;border-top:0.3mm solid #000;padding-top:1mm;margin-top:auto}
  .note{font-size:${10 * f}px;font-weight:700;background:#eee;padding:1mm 2mm;border-radius:1mm}
  @media screen{html{background:#e9edf1}body{padding:10px}.sheet,.cell{background:#fff;margin:0 auto 12px;box-shadow:0 2px 8px rgba(0,0,0,.15)}${sz.sheet ? '.sheet .cell{box-shadow:none;margin:0}' : ''}}`;
}
function labelBody(o, sz){
  const L = DB.settings.label, s = DB.settings;
  const due = Math.max(0, r2(codDue(o) - codReceived(o)));
  const code = L.barcode === 'tracking' && o.tracking ? o.tracking : L.barcode === 'order' ? o.no : (o.pkg || o.no);
  const small = sz.h && sz.h < 90;
  const items = o.items.map(i => esc(i.name) + (i.vname ? ' (' + esc(i.vname) + ')' : '') + ' ×' + qtyFmt(i.qty)).join(', ');
  const a = o.addr || {};
  return `<div class="lbl">
    <div class="row"><span class="cour">${esc(o.courierId ? courName(o.courierId) : (s.shopName || ''))}</span><span class="ono">${esc(o.no)}</span></div>
    <div class="to"><div class="k">DELIVER TO</div><div class="nm">${esc(o.cname || '')}</div><div class="ph">${esc(o.phone || '')}${o.phone2 ? ' / ' + esc(o.phone2) : ''}</div>
      <div class="ad">${esc([a.line1, a.line2].filter(Boolean).join(', '))}${a.line1 || a.line2 ? '<br>' : ''}<span class="city">${esc([a.city, a.district].filter(Boolean).join(', '))}</span>${a.postcode ? ' ' + esc(a.postcode) : ''}${a.country ? '<br>' + esc(a.country) : ''}</div></div>
    <div class="row"><div class="cod ${due > 0 ? '' : 'paid'}"><div class="t">${due > 0 ? 'CASH ON DELIVERY' : 'PAID'}</div><div class="a">${due > 0 ? esc(oSym(o)) + ' ' + fmtN(due) : '✔ NO CASH'}</div></div>
      <div class="meta">${o.weight ? 'Weight: <b>' + qtyFmt(o.weight) + ' kg</b><br>' : ''}Items: <b>${qtyFmt(sum(o.items, i => i.qty))}</b><br>${o.tracking ? 'Tracking: <b>' + esc(o.tracking) + '</b><br>' : ''}${niceDate(o.shippedAt || todayStr())}</div></div>
    <div class="bc">${barcodeSVG(code, {height:(small ? 9 : 13) * sz.f + 'mm'})}<div class="code">${esc(code)}</div></div>
    ${o.instructions && L.showNote ? `<div class="note">${esc(o.instructions)}</div>` : ''}
    ${L.showItems && !small ? `<div class="items">${items}</div>` : ''}
    ${L.showFrom ? `<div class="from"><b>FROM:</b> ${esc(s.shopName || '')}${s.phone ? ' · ' + esc(s.phone) : ''}${s.address && !small ? '<br>' + esc(s.address) : ''}</div>` : ''}
  </div>`;
}
function labelsHTML(orders, size, skip){
  const sz = LABEL_SIZES[size || DB.settings.label.size] || LABEL_SIZES['a4-4'];
  let body = '';
  if (sz.sheet){
    const per = sz.cols * sz.rows;
    const cells = [...Array(skip || 0).fill(''), ...orders.map(o => labelBody(o, sz))];
    for (let i = 0; i < cells.length; i += per) body += `<div class="sheet">${cells.slice(i, i + per).map(c => `<div class="cell">${c}</div>`).join('')}</div>`;
  } else body = orders.map(o => `<div class="cell">${labelBody(o, sz)}</div>`).join('');
  return docWrap('Shipping labels', labelCSS(sz), body);
}

/* ---------- courier manifest (dispatch list / consignment note) ---------- */
function manifestHTML(pk){
  const orders = (pk.orderIds || []).map(orderOf).filter(Boolean);
  const c = byId('couriers', pk.courierId) || {};
  const totalCod = sum(orders, o => Math.max(0, codDue(o) - codReceived(o)));
  const body = `<table><thead><tr><th>#</th><th>Order</th><th>Package</th><th>Tracking</th><th>Customer</th><th>Phone</th><th>City</th><th class="num">Weight</th><th class="num">COD amount</th></tr></thead><tbody>
    ${orders.map((o, i) => `<tr><td>${i + 1}</td><td>${esc(o.no)}</td><td>${esc(o.pkg || '')}</td><td>${esc(o.tracking || '')}</td><td>${esc(o.cname || '')}</td><td>${esc(o.phone || '')}</td><td>${esc((o.addr || {}).city || '')}</td><td class="num">${o.weight ? qtyFmt(o.weight) : ''}</td><td class="num">${fmtN(Math.max(0, codDue(o) - codReceived(o)))}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td colspan="7">${plural(orders.length, 'parcel')}</td><td class="num">${qtyFmt(r2(sum(orders, o => Number(o.weight) || 0)))} kg</td><td class="num">${money(totalCod)}</td></tr></tfoot></table>
    <div style="display:flex;gap:40px;margin-top:40px"><div style="flex:1;border-top:1px solid #333;padding-top:4px">Handed over by (${esc(DB.settings.shopName || '')})</div><div style="flex:1;border-top:1px solid #333;padding-top:4px">Received by (${esc(c.name || 'courier')}) – name, signature & date</div></div>`;
  return reportDoc('Courier dispatch list – ' + (c.name || ''), `${pk.no} · Pickup date ${niceDate(pk.date)}${pk.ref ? ' · Courier ref. ' + pk.ref : ''}`, body, true);
}

/* print / preview / PDF for a list of orders */
function orderDocHTML(kind, orders, opts){
  if (kind === 'invoice') return invoiceHTML(orders);
  if (kind === 'receipt') return receiptHTML(orders);
  if (kind === 'slip') return slipHTML(orders);
  return labelsHTML(orders, opts && opts.size, opts && opts.skip);
}
const DOC_NAMES = {invoice:'Invoice', receipt:'Receipt', slip:'Packing slip', label:'Shipping label'};
async function docPDF(html, filename){
  if (!need('export')) return;
  toast('Creating PDF…');
  try { const r = await api('/api/pdf', 'POST', {html, filename}); if (r && r.cancelled) toast('Cancelled'); else toast('PDF saved ✔'); }
  catch(e){ toast(e.message, true); }
}
/* the window that previews documents for one or more orders */
function orderDocs(kind, ids){
  const orders = ids.map(orderOf).filter(Boolean);
  if (!orders.length) return toast('Choose at least one order', true);
  const L = DB.settings.label;
  const opts = kind === 'label' ? `<div class="toolbar" style="margin-bottom:10px"><label class="inline small">Label size <select id="lbSize" onchange="DB.settings.label.size=this.value;save();orderDocs('label', ${esc(JSON.stringify(ids))})">${Object.entries(LABEL_SIZES).map(([k, v]) => `<option value="${k}" ${k === L.size ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
    ${(LABEL_SIZES[L.size] || {}).sheet ? `<label class="inline small">Skip used labels <input id="lbSkip" type="number" min="0" max="7" value="0" style="width:60px" onchange="$('pvFrame').srcdoc=labelsHTML(${esc(JSON.stringify(ids))}.map(orderOf).filter(Boolean),null,+this.value)"></label>` : ''}</div>` : '';
  const html = orderDocHTML(kind, orders);
  const name = (DOC_NAMES[kind] || 'Document') + (orders.length === 1 ? ' ' + orders[0].no : 's (' + orders.length + ')');
  openModal2(`<button class="btn ghost modal-x" data-cancel onclick="closeModal2()">✕</button><h2>${esc(name)}</h2>${opts}
    <iframe id="pvFrame" style="width:100%;height:62vh;border:1px solid var(--line);border-radius:10px;background:#e9edf1"></iframe>
    <div class="actions">${can('export') ? `<button class="btn" id="pvPdf">📄 Save as PDF</button>` : ''}<button class="btn" onclick="closeModal2()">Close</button><button class="btn primary" id="pvPrint">🖨 Print</button></div>`, 'wide');
  $('pvFrame').srcdoc = html;
  const cur = () => kind === 'label' ? labelsHTML(orders, null, $('lbSkip') ? +$('lbSkip').value : 0) : html;
  $('pvPrint').onclick = () => { printHTML(cur()); orders.forEach(o => { o.printed = o.printed || {}; o.printed[kind] = nowISO(); }); save().catch(() => {}); };
  if ($('pvPdf')) $('pvPdf').onclick = () => docPDF(cur(), name);
}
