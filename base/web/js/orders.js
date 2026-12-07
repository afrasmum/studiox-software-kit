/* ===================== Orders: list, new / edit order, order details, status, payments, returns ===================== */
'use strict';

const OF = {q:'', st:'open', src:'', cour:'', pay:'', ps:'', r:'all', from:'', to:'', sel:new Set()};
const ORDER_TABS = [
  ['open','Open', o => OPEN_ST.has(o.status)],
  ['new','New', o => o.status === 'new'],
  ['pending','To confirm', o => o.status === 'pending'],
  ['topack','To pack', o => o.status === 'confirmed' || o.status === 'processing'],
  ['toship','Ready to ship', o => o.status === 'packed' || o.status === 'ready'],
  ['transit','In transit', o => o.status === 'shipped' || o.status === 'returning'],
  ['failed','Failed delivery', o => o.status === 'failed'],
  ['delivered','Delivered', o => o.status === 'delivered'],
  ['settled','Settled', o => o.status === 'settled'],
  ['returned','Returned', o => o.status === 'returned'],
  ['hold','On hold', o => o.status === 'hold'],
  ['cancelled','Cancelled', o => o.status === 'cancelled'],
  ['all','All', () => true]
];

function filteredOrders(){
  const tab = ORDER_TABS.find(t => t[0] === OF.st) || ORDER_TABS[0];
  const [a, b] = rangeDates(OF.r, OF.from, OF.to);
  const q = OF.q.trim().toLowerCase(), qd = q.replace(/\D/g, '');
  return DB.orders.filter(o => {
    if (!tab[2](o)) return false;
    if (OF.r !== 'all' && !inRange(o.at, a, b)) return false;
    if (OF.src && o.source !== OF.src) return false;
    if (OF.cour && (OF.cour === '-' ? o.courierId : o.courierId !== OF.cour)) return false;
    if (OF.pay && o.pay !== OF.pay) return false;
    if (OF.ps && payStatus(o)[0] !== OF.ps) return false;
    if (q){
      const hay = [o.no, o.cname, o.pkg, o.tracking, o.codRef, o.notes, (o.addr || {}).city].join(' ').toLowerCase();
      if (!hay.includes(q) && !(qd.length >= 4 && (String(o.phone || '').replace(/\D/g, '').includes(qd) || String(o.phone2 || '').replace(/\D/g, '').includes(qd)))) return false;
    }
    return true;
  });
}
function viewOrders(){
  const counts = {};
  ORDER_TABS.forEach(([k, , f]) => counts[k] = DB.orders.filter(f).length);
  const list = sortBy(filteredOrders(), o => o.at, true);
  const pg = pageSlice('orders', list, 100);
  OF.sel = new Set([...OF.sel].filter(id => DB.orders.some(o => o.id === id)));
  const selN = OF.sel.size;
  const allOn = pg.rows.length && pg.rows.every(o => OF.sel.has(o.id));
  const srcs = DB.settings.sources || [];
  main.innerHTML = pageHead('Orders', `${DB.orders.length.toLocaleString()} orders · ${counts.open} open`,
      `${can('importOrders') ? `<button class="btn" onclick="importOrders()">⬆ Import Excel / CSV</button>` : ''}${can('orders') ? `<button class="btn primary" onclick="orderForm()">+ New order <kbd>F2</kbd></button>` : ''}`) +
    `<div class="card"><div class="toolbar">
      <input id="scanBox" class="scan" placeholder="🔎 Scan or type an order, package or tracking number and press Enter" onkeydown="if(event.key==='Enter'){scanOrder(this.value);this.value=''}">
    </div></div>
    <div class="chips">${ORDER_TABS.map(([k, l]) => `<button class="chip ${OF.st === k ? 'on' : ''}" onclick="OF.st='${k}';OF.sel.clear();PAGES.orders=0;refresh()">${l}${counts[k] ? ` <span class="cnum">${counts[k]}</span>` : ''}</button>`).join('')}</div>
    <div class="card"><div class="toolbar">
      ${searchBox('ordq', OF.q, '🔍 Search name, phone, order no., tracking no., city…', 'OF.q=this.value;PAGES.orders=0')}
      <select onchange="OF.src=this.value;refresh()"><option value="">All sources</option>${srcs.map(s => `<option ${OF.src === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
      <select onchange="OF.cour=this.value;refresh()"><option value="">All couriers</option><option value="-" ${OF.cour === '-' ? 'selected' : ''}>No courier yet</option>${DB.couriers.map(c => `<option value="${c.id}" ${OF.cour === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <select onchange="OF.pay=this.value;refresh()"><option value="">All payment methods</option>${Object.entries(PAY_METHODS).map(([k, l]) => `<option value="${k}" ${OF.pay === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <select onchange="OF.ps=this.value;refresh()"><option value="">Paid or not</option>${[['unpaid','Not paid'],['part','Part paid'],['paid','Paid'],['over','Overpaid'],['refund','Refund due']].map(([k, l]) => `<option value="${k}" ${OF.ps === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      ${rangePicker('OF', OF, 'PAGES.orders=0;refresh()').replace('<div class="toolbar">', '').replace(/<\/div>$/, '')}
    </div></div>
    ${selN ? `<div class="bulkbar"><b>${selN} selected</b>
      ${can('orderStatus') ? `<button class="btn sm" onclick="bulkStatus()">Change status…</button>` : ''}
      ${can('couriers') ? `<button class="btn sm" onclick="bulkCourier()">🚚 Assign courier…</button><button class="btn sm" onclick="newPickup([...OF.sel])">📋 Create pickup / dispatch list</button>` : ''}
      <button class="btn sm" onclick="orderDocs('label',[...OF.sel])">🏷 Shipping labels</button><button class="btn sm" onclick="orderDocs('invoice',[...OF.sel])">🧾 Invoices</button><button class="btn sm" onclick="orderDocs('slip',[...OF.sel])">📦 Packing slips</button>
      ${can('export') ? `<button class="btn sm" onclick="exportOrders('xlsx', true)">📗 Export selected</button>` : ''}
      <button class="btn sm ghost" onclick="OF.sel.clear();refresh()">Clear</button></div>` : ''}
    <div class="card flush"><div class="tablewrap"><table class="orders"><thead><tr>
      <th style="width:30px"><input type="checkbox" ${allOn ? 'checked' : ''} onchange="selPage(this.checked)"></th><th>Order</th><th>Customer</th><th>Items</th><th class="num">Total</th><th>Payment</th><th>Courier</th><th>Status</th></tr></thead><tbody>
      ${pg.rows.map(o => orderRow(o)).join('') || `<tr><td colspan="8" class="empty">${DB.orders.length ? 'No orders match.' : 'No orders yet. Click <b>+ New order</b> to add your first order.'}</td></tr>`}
    </tbody></table></div>${pg.bar}</div>
    <div class="toolbar" style="justify-content:flex-end">${can('export') ? `<button class="btn sm" onclick="exportOrders('xlsx')">📗 Export this list to Excel</button><button class="btn sm" onclick="exportOrders('csv')">CSV</button>` : ''}</div>`;
  ORD_PAGE = pg.rows.map(o => o.id);
}
let ORD_PAGE = [];
function selPage(on){ ORD_PAGE.forEach(id => on ? OF.sel.add(id) : OF.sel.delete(id)); refresh(); }
function selOne(id, on){ on ? OF.sel.add(id) : OF.sel.delete(id); refresh(); }
function orderRow(o){
  const it = o.items[0];
  const risk = deliveryRisk(ordersByPhone(o.phone));
  return `<tr class="click ${OF.sel.has(o.id) ? 'sel' : ''}" onclick="if(event.target.closest('input,button'))return;orderView('${o.id}')">
    <td><input type="checkbox" ${OF.sel.has(o.id) ? 'checked' : ''} onchange="selOne('${o.id}',this.checked)"></td>
    <td><b>${esc(o.no)}</b><div class="small muted">${shortDate(o.at)} · ${esc(o.source || '')}</div></td>
    <td><b>${esc(o.cname || '—')}</b> ${riskBadge(risk)}<div class="small muted">${esc(o.phone || '')}${(o.addr || {}).city ? ' · ' + esc(o.addr.city) : ''}</div></td>
    <td class="small">${it ? esc(it.name) + (it.vname ? ' <span class="muted">(' + esc(it.vname) + ')</span>' : '') + ' ×' + qtyFmt(it.qty) : '—'}${o.items.length > 1 ? `<div class="muted">+ ${plural(o.items.length - 1, 'more item')}</div>` : ''}</td>
    <td class="num"><b>${omoney(o, o.total)}</b></td>
    <td>${PAY_ICON[o.pay] || ''} ${payBadge(o)}</td>
    <td class="small">${o.courierId ? esc(courName(o.courierId)) : '<span class="muted">—</span>'}${o.tracking ? `<div class="mono">${esc(o.tracking)}</div>` : ''}</td>
    <td>${stBadge(o.status)}</td></tr>`;
}
function scanOrder(v){
  const o = findOrder(v);
  if (!o){ toast('No order found for "' + v.trim() + '"', true); return; }
  orderView(o.id);
}
async function exportOrders(fmt, selected){
  const list = selected ? [...OF.sel].map(orderOf).filter(Boolean) : sortBy(filteredOrders(), o => o.at, true);
  if (fmt === 'pdf' || fmt === 'print'){
    const body = tableHTML([{l:'Order', k:o => esc(o.no)}, {l:'Date', k:o => shortDate(o.at)}, {l:'Customer', k:o => esc(o.cname || '')}, {l:'Phone', k:o => esc(o.phone || '')}, {l:'City', k:o => esc((o.addr || {}).city || '')},
      {l:'Total', n:1, k:o => fmtN(o.total)}, {l:'Payment', k:o => esc(payLabel(o.pay))}, {l:'Courier', k:o => esc(o.courierId ? courName(o.courierId) : '')}, {l:'Status', k:o => esc(ST[o.status].l)}], list);
    return fmt === 'pdf' ? exportPDF('Orders', plural(list.length, 'order'), body, 'Orders', true) : printReport('Orders', plural(list.length, 'order'), body, true);
  }
  exportRows('Orders', ORDER_COLS, list, fmt);
}
const ORDER_COLS = [
  {l:'Order No', v:o => o.no}, {l:'Date', v:o => o.at.slice(0, 10)}, {l:'Source', v:o => o.source}, {l:'Status', v:o => ST[o.status].l},
  {l:'Customer', v:o => o.cname}, {l:'Phone', v:o => o.phone}, {l:'Phone 2', v:o => o.phone2}, {l:'Address', v:o => [o.addr && o.addr.line1, o.addr && o.addr.line2].filter(Boolean).join(', ')},
  {l:'City', v:o => (o.addr || {}).city}, {l:'District', v:o => (o.addr || {}).district}, {l:'Items', v:o => o.items.map(i => i.name + (i.vname ? ' (' + i.vname + ')' : '') + ' x' + i.qty).join('; ')},
  {l:'Quantity', n:1, v:o => sum(o.items, i => i.qty)}, {l:'Currency', v:o => o.cur || DB.settings.currencyCode}, {l:'Subtotal', n:1, v:o => o.subtotal}, {l:'Discount', n:1, v:o => o.disc || 0},
  {l:'Delivery charge', n:1, v:o => o.shipFee || 0}, {l:'Total', n:1, v:o => o.total}, {l:'Payment method', v:o => payLabel(o.pay)}, {l:'Paid', n:1, v:o => orderPaid(o)}, {l:'Balance', n:1, v:o => orderBalance(o)},
  {l:'Courier', v:o => o.courierId ? courName(o.courierId) : ''}, {l:'Tracking No', v:o => o.tracking}, {l:'Package No', v:o => o.pkg}, {l:'Courier COD code', v:o => o.codRef}, {l:'COD amount', n:1, v:o => codDue(o)},
  {l:'Weight (kg)', n:1, v:o => o.weight || ''}, {l:'Courier cost', n:1, v:o => courierCost(o)}, {l:'Shipped', v:o => o.shippedAt}, {l:'Delivered', v:o => o.deliveredAt}, {l:'Notes', v:o => o.notes}, {l:'Customer instructions', v:o => o.instructions}
];

/* ===================== new / edit order ===================== */
let ED = null;   // the order being edited: {o (draft), id, cust}
function blankOrder(){
  const s = DB.settings;
  return {id:'', no:'', at:nowISO(), source:s.defaultSource || (s.sources || [])[0] || 'WhatsApp', status:'new', customerId:null, cname:'', phone:'', phone2:'',
    addr:{line1:'', line2:'', city:'', district:'', postcode:'', country:''}, items:[], discType:'amt', discVal:0, disc:0, shipFee:Number(s.defaultShipFee) || 0, extras:[],
    pay:s.defaultPay || 'cod', cur:s.currencyCode || 'LKR', rate:1, courierId:'', weight:'', notes:'', instructions:'', log:[]};
}
function orderForm(id, preset){
  if (!need('orders')) return;
  const src = id ? orderOf(id) : null;
  const o = src ? JSON.parse(JSON.stringify(src)) : Object.assign(blankOrder(), preset || {});
  if (!o.addr) o.addr = {};
  ED = {o, id:id || '', locked:!!(src && src.stockOut), payNow:{amt:'', m:'bank', ref:'', proof:''}, saveAddr:true};
  const s = DB.settings;
  const curs = curList();
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeOrderForm()">✕</button>
    <h2>${src ? 'Edit order ' + esc(src.no) : 'New order'}</h2>
    <div class="of-grid">
      <div class="of-left">
        <div class="of-sec"><h3>👤 Customer</h3>
          <div class="form">
            <label>Phone number *<input id="ofPhone" value="${esc(o.phone)}" placeholder="e.g. 077 123 4567" oninput="ED.o.phone=this.value;ofPhoneCheck()"></label>
            <label>Customer name *<input id="ofName" value="${esc(o.cname)}" oninput="ED.o.cname=this.value"></label>
            <label>Second phone<input id="ofPhone2" value="${esc(o.phone2 || '')}" oninput="ED.o.phone2=this.value"></label>
            <label>Order from<select id="ofSource" onchange="ED.o.source=this.value">${uniq([...(s.sources || []), o.source].filter(Boolean)).map(x => `<option ${x === o.source ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
          </div>
          <div id="ofRisk"></div>
          <div id="ofAddrPick"></div>
          <div class="form" style="margin-top:8px">
            <label class="full">Address *<input id="ofA1" value="${esc(o.addr.line1 || '')}" placeholder="House no., street" oninput="ED.o.addr.line1=this.value"></label>
            <label class="full">Address line 2<input id="ofA2" value="${esc(o.addr.line2 || '')}" placeholder="Area, landmark (optional)" oninput="ED.o.addr.line2=this.value"></label>
            <label>City / town *<input id="ofCity" value="${esc(o.addr.city || '')}" oninput="ED.o.addr.city=this.value;ofShipSuggest()"></label>
            <label>District / state<input id="ofDist" value="${esc(o.addr.district || '')}" oninput="ED.o.addr.district=this.value;ofShipSuggest()"></label>
            <label>Postcode<input id="ofPost" value="${esc(o.addr.postcode || '')}" oninput="ED.o.addr.postcode=this.value"></label>
            <label>Country<input id="ofCountry" value="${esc(o.addr.country || '')}" placeholder="Leave empty for your own country" oninput="ED.o.addr.country=this.value"></label>
          </div>
        </div>
        <div class="of-sec"><h3>🛍️ Items</h3>
          ${ED.locked ? `<div class="infobox warn small">This order has already left the shop, so its items cannot be changed. Use <b>Return / exchange</b> on the order instead.</div>` : `<input id="ofItemQ" placeholder="🔍 Type a product name, SKU or scan a barcode to add it…">`}
          <div id="ofItems"></div>
        </div>
        <div class="of-sec"><h3>📝 Notes</h3><div class="form">
          <label>Customer's special instructions <span class="hint">Printed on the label and packing slip</span><textarea id="ofInstr" oninput="ED.o.instructions=this.value" placeholder="e.g. Call before delivery, gift wrap…">${esc(o.instructions || '')}</textarea></label>
          <label>Internal note <span class="hint">Only seen in the program</span><textarea id="ofNotes" oninput="ED.o.notes=this.value">${esc(o.notes || '')}</textarea></label></div></div>
      </div>
      <div class="of-right">
        <div class="of-sec"><h3>💳 Payment</h3>
          ${seg('ofPay', Object.entries(PAY_METHODS).map(([k, l]) => [k, (PAY_ICON[k] || '') + ' ' + (k === 'cod' ? 'COD' : l.replace(' payment', '').replace(' transfer', ''))]), o.pay, 'ED.o.pay=segVal(\'ofPay\');ofTotals()')}
          ${curs.length > 1 ? `<div class="form" style="margin-top:10px"><label>Currency<select id="ofCur" onchange="ofCurrency(this.value)">${curs.map(c => `<option value="${esc(c.code)}" ${c.code === o.cur ? 'selected' : ''}>${esc(c.code)} (${esc(c.sym)})</option>`).join('')}</select></label>
            <label>Exchange rate <span class="hint">1 = how much in ${esc(cs())}</span><input id="ofRate" type="number" step="0.0001" value="${o.rate || 1}" ${o.cur === (s.currencyCode || 'LKR') ? 'disabled' : ''} oninput="ED.o.rate=+this.value||1"></label></div>` : ''}
          <div id="ofTotals"></div>
          ${src ? '' : `<details class="paynow" ${o.pay === 'bank' || o.pay === 'online' ? 'open' : ''}><summary>Record a payment received now (advance or full)</summary>
            <div class="form" style="margin-top:8px"><label>Amount<input id="ofPnAmt" type="number" step="0.01" oninput="ED.payNow.amt=this.value"></label>
            <label>Method<select id="ofPnM" onchange="ED.payNow.m=this.value">${['bank','cash','online','card'].map(k => `<option value="${k}" ${k === 'bank' ? 'selected' : ''}>${PAY_METHODS[k]}</option>`).join('')}</select></label>
            <label class="full">Reference / transaction no.<input id="ofPnRef" oninput="ED.payNow.ref=this.value"></label>
            <div class="full inline"><button class="btn sm" type="button" onclick="ofProof()">📎 Attach payment proof…</button><span id="ofPnProof" class="small muted"></span></div></div></details>`}
        </div>
        <div class="of-sec"><h3>🚚 Delivery</h3><div class="form">
          <label>Courier<select id="ofCourier" onchange="ED.o.courierId=this.value;ofShipSuggest(true)"><option value="">— Choose later —</option>${DB.couriers.filter(c => c.active !== false || c.id === o.courierId).map(c => `<option value="${c.id}" ${c.id === o.courierId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
          <label>Parcel weight (kg)<input id="ofWeight" type="number" step="0.01" min="0" value="${esc(o.weight || '')}" oninput="ED.o.weight=this.value;ofShipSuggest()"></label>
          </div><div id="ofShipHint" class="small muted" style="margin-top:6px"></div></div>
        ${src ? '' : `<div class="of-sec"><h3>📌 Status</h3>${seg('ofStatus', [['new','New'],['pending','To confirm'],['confirmed','Confirmed']], o.status, 'ED.o.status=segVal(\'ofStatus\')')}
          <div class="hint" style="margin-top:6px">Stock is reserved when the order is confirmed.</div></div>`}
      </div>
    </div>
    <div class="actions"><button class="btn" onclick="closeOrderForm()">Cancel</button>
      ${src ? '' : `<button class="btn" onclick="saveOrder(true)">Save &amp; add another</button>`}
      <button class="btn primary lg" onclick="saveOrder(false)">${src ? 'Save changes' : 'Save order'}</button></div>`, 'xwide');
  if (!ED.locked) attachAC($('ofItemQ'), productSource, it => { ofAddItem(it.data); $('ofItemQ').value = ''; }, {max:14, autoFirst:true});
  if ($('ofItemQ')) $('ofItemQ').addEventListener('keydown', e => { if (e.key === 'Enter'){ const v = e.target.value.trim(); const hit = findByCode(v); if (hit){ e.preventDefault(); ofAddItem(hit); e.target.value = ''; } } });
  attachAC($('ofPhone'), q => customerSource(q), it => ofPickCustomer(it.data), {max:8, keepText:false});
  attachAC($('ofName'), q => customerSource(q), it => ofPickCustomer(it.data), {max:8});
  ofItems(); ofTotals(); ofPhoneCheck(); ofShipSuggest();
  setTimeout(() => $(src ? 'ofItemQ' : 'ofPhone') && $(src ? 'ofItemQ' : 'ofPhone').focus(), 60);
}
async function closeOrderForm(){
  if (ED && !ED.id && (ED.o.items.length || ED.o.phone) && !(await confirmBox('Close without saving this order?', {ok:'Close', danger:true}))) return;
  ED = null; closeModal();
}
function ofCurrency(code){
  const c = curOf(code); ED.o.cur = code; ED.o.curSym = c.sym; ED.o.rate = c.rate || 1;
  if ($('ofRate')){ $('ofRate').value = ED.o.rate; $('ofRate').disabled = !!c.base; }
  ofItems(); ofTotals();
}
/* autocomplete sources */
function productSource(q){
  const out = [];
  DB.products.forEach(p => {
    if (p.active === false) return;
    const sc = Math.max(matchScore(p.name, q), matchScore(p.code, q), matchScore(p.brand, q) * 0.5, matchScore(p.category, q) * 0.4);
    p.variants.forEach(v => {
      const s2 = Math.max(sc, matchScore(v.sku, q) * 1.1, matchScore(v.barcode, q) * 1.1, matchScore(itemName(p, v), q));
      if (s2 > 0) out.push({s:s2, p, v});
    });
  });
  return sortBy(out, x => -x.s).slice(0, 14).map(({p, v}) => {
    const a = availQty(p, v.id);
    return {label:itemName(p, v), data:{p, v}, html:`<span class="pname">${thumb(p, 'thumb sm')}<span>${esc(itemName(p, v))}<br><small class="mono">${esc(skuOf(p, v))}</small></span></span><small>${money(priceOf(p, v))} · <b class="${a <= 0 ? 'red' : ''}">${qtyFmt(a)} available</b></small>`};
  });
}
function findByCode(code){
  const q = String(code || '').trim().toLowerCase(); if (!q) return null;
  for (const p of DB.products){ for (const v of p.variants){ if ((v.barcode && v.barcode.toLowerCase() === q) || (v.sku && v.sku.toLowerCase() === q)) return {p, v}; } if ((p.code || '').toLowerCase() === q && p.variants.length === 1) return {p, v:p.variants[0]}; }
  return null;
}
function customerSource(q){
  const qd = q.replace(/\D/g, '');
  return sortBy(DB.customers.map(c => ({c, s:Math.max(matchScore(c.name, q), qd.length >= 3 && (String(c.phone || '').replace(/\D/g, '').includes(qd) || String(c.phone2 || '').replace(/\D/g, '').includes(qd)) ? 70 : 0)})).filter(x => x.s > 0), x => -x.s).slice(0, 8)
    .map(({c}) => ({label:c.name, value:undefined, data:c, html:`<span><b>${esc(c.name)}</b> ${riskBadge(deliveryRisk(custOrders(c.id)))}</span><small>${esc(c.phone || '')}${(c.addresses[0] || {}).city ? ' · ' + esc(c.addresses[0].city) : ''}</small>`}));
}
function ofPickCustomer(c){
  const o = ED.o;
  o.customerId = c.id; o.cname = c.name; o.phone = c.phone || ''; o.phone2 = c.phone2 || '';
  $('ofName').value = o.cname; $('ofPhone').value = o.phone; $('ofPhone2').value = o.phone2;
  if (c.addresses.length) ofUseAddr(c.addresses[0]);
  if (c.instructions && !o.instructions){ o.instructions = c.instructions; $('ofInstr').value = c.instructions; }
  ofPhoneCheck();
}
function ofUseAddr(a){
  const o = ED.o;
  o.addr = {line1:a.line1 || '', line2:a.line2 || '', city:a.city || '', district:a.district || '', postcode:a.postcode || '', country:a.country || ''};
  [['ofA1','line1'],['ofA2','line2'],['ofCity','city'],['ofDist','district'],['ofPost','postcode'],['ofCountry','country']].forEach(([i, k]) => { if ($(i)) $(i).value = o.addr[k]; });
  ED.addrId = a.id;
  ofShipSuggest();
}
/* red warning when this phone number refused COD or had failed deliveries before */
function ofPhoneCheck(){
  const o = ED.o, box = $('ofRisk'), ap = $('ofAddrPick'); if (!box) return;
  let c = o.customerId ? byId('customers', o.customerId) : null;
  if (c && phoneKey(c.phone) !== phoneKey(o.phone) && phoneKey(c.phone2) !== phoneKey(o.phone)) c = null;
  if (!c) c = customerByPhone(o.phone);
  if (c && !o.customerId && !ED.id){ o.customerId = c.id; if (!o.cname){ o.cname = c.name; $('ofName').value = c.name; } if (!o.addr.line1 && c.addresses.length) ofUseAddr(c.addresses[0]); }
  if (!c && o.customerId && !ED.id) o.customerId = null;
  const hist = ordersByPhone(o.phone).filter(x => x.id !== ED.id);
  const r = deliveryRisk(hist);
  let h = '';
  if (r.risky) h = `<div class="riskbox">⚠️ <b>Be careful with this customer.</b> This phone number has <b>${plural(r.refused, 'refused parcel')}</b>, ${plural(r.failed, 'failed delivery', 'failed deliveries')} and ${plural(r.returned, 'returned order')} (${r.delivered} delivered). Consider asking for an advance payment instead of COD.</div>`;
  else if (hist.length) h = `<div class="infobox good small">✔ Returning customer – ${plural(hist.length, 'earlier order')}, ${r.delivered} delivered${r.failed ? ', ' + plural(r.failed, 'failed delivery', 'failed deliveries') : ''}.</div>`;
  else if (phoneKey(o.phone).length >= 9) h = `<div class="infobox small">🆕 First-time customer.</div>`;
  if (c && (c.tags || []).length) h += `<div class="small" style="margin-top:4px">${c.tags.map(t => `<span class="badge violet">${esc(t)}</span>`).join(' ')}</div>`;
  box.innerHTML = h;
  ap.innerHTML = c && c.addresses.length > 1 ? `<div class="small" style="margin-top:8px"><b>Saved addresses:</b> ${c.addresses.map((a, i) => `<button class="chip" type="button" onclick="ofUseAddr(byId('customers','${c.id}').addresses[${i}])">${esc(a.label || a.city || 'Address ' + (i + 1))}</button>`).join(' ')}</div>` : '';
}
function ofAddItem(d){
  const {p, v} = d;
  if (!p) return;
  const o = ED.o;
  const ex = o.items.find(i => i.pid === p.id && i.vid === v.id);
  if (ex) ex.qty = r2(ex.qty + 1);
  else {
    const rate = oRate(o);
    o.items.push({id:uid(), pid:p.id, vid:v.id, name:p.name, vname:vName(v), sku:skuOf(p, v), qty:1, price:r2(priceOf(p, v) / rate), disc:0, cost:costOf(p, v),
      parts:p.bundle ? (p.parts || []).map(pt => ({pid:pt.pid, vid:pt.vid, qty:pt.qty})) : undefined, weight:Number(v.weight) || 0});
  }
  ofAutoWeight();
  ofItems(); ofTotals();
  setTimeout(() => $('ofItemQ') && $('ofItemQ').focus(), 20);
}
function ofAutoWeight(){
  const o = ED.o;
  const w = r2(sum(o.items, i => (Number(i.weight) || 0) * i.qty));
  if (w > 0 && (!o.weight || ED.autoW)){ o.weight = w; ED.autoW = true; if ($('ofWeight')) $('ofWeight').value = w; }
}
function ofItems(){
  const o = ED.o, box = $('ofItems'); if (!box) return;
  const ep = can('editPrice'), dc = can('discount');
  box.innerHTML = o.items.length ? `<table class="of-items"><thead><tr><th>Item</th><th style="width:110px">Qty</th><th style="width:110px" class="num">Price</th><th style="width:100px" class="num">Discount</th><th class="num">Amount</th><th></th></tr></thead><tbody>
    ${o.items.map((i, k) => { const p = prod(i.pid); const a = p ? availQty(p, i.vid) + (ED.id && RESERVE_ST.has((orderOf(ED.id) || {}).status) ? (((orderOf(ED.id) || {}).items || []).filter(x => x.pid === i.pid && x.vid === i.vid).reduce((s, x) => s + x.qty, 0)) : 0) : 0;
      return `<tr><td><b>${esc(i.name)}</b>${i.vname ? ` <span class="muted">(${esc(i.vname)})</span>` : ''}<div class="small"><span class="mono">${esc(i.sku || '')}</span>${p && !p.service && !ED.locked && i.qty > a ? ` <span class="badge red">Only ${qtyFmt(Math.max(0, a))} available</span>` : ''}</div></td>
      <td>${ED.locked ? qtyFmt(i.qty) : `<div class="qty"><button type="button" onclick="ofQty(${k},-1)">−</button><input value="${qtyFmt(i.qty)}" onchange="ofSetQty(${k},this.value)"><button type="button" onclick="ofQty(${k},1)">+</button></div>`}</td>
      <td class="num">${ep && !ED.locked ? `<input class="numin" type="number" step="0.01" value="${i.price}" onchange="ED.o.items[${k}].price=+this.value||0;ofItems();ofTotals()">` : fmtN(i.price)}</td>
      <td class="num">${dc && !ED.locked ? `<input class="numin" type="number" step="0.01" min="0" value="${i.disc || ''}" placeholder="0" onchange="ED.o.items[${k}].disc=+this.value||0;ofItems();ofTotals()">` : (i.disc ? fmtN(i.disc) : '')}</td>
      <td class="num"><b>${fmtN(r2(i.qty * i.price - (i.disc || 0)))}</b></td>
      <td>${ED.locked ? '' : `<button class="btn ghost sm" type="button" title="Remove" onclick="ED.o.items.splice(${k},1);ofItems();ofTotals()">✕</button>`}</td></tr>`; }).join('')}</tbody></table>`
    : `<div class="empty small">No items yet – search above to add products.</div>`;
}
function ofQty(k, d){ const i = ED.o.items[k]; i.qty = Math.max(1, r2(i.qty + d)); ofAutoWeight(); ofItems(); ofTotals(); }
function ofSetQty(k, v){ const n = toNum(v); if (n > 0) ED.o.items[k].qty = r2(n); ofAutoWeight(); ofItems(); ofTotals(); }
function ofTotals(){
  const o = calcOrder(ED.o), box = $('ofTotals'); if (!box) return;
  const dc = can('discount');
  box.innerHTML = `<div class="of-tot">
    <div class="tot-row"><span>Subtotal (${plural(sum(o.items, i => i.qty), 'item')})</span><b>${omoney(o, o.subtotal)}</b></div>
    <div class="tot-row"><span>Discount</span><span class="inline">${dc ? `<select style="width:auto;padding:3px 4px" onchange="ED.o.discType=this.value;ofTotals()"><option value="amt" ${o.discType !== '%' ? 'selected' : ''}>${esc(oSym(o))}</option><option value="%" ${o.discType === '%' ? 'selected' : ''}>%</option></select><input class="numin" type="number" step="0.01" min="0" value="${o.discVal || ''}" placeholder="0" onchange="ED.o.discVal=+this.value||0;ofTotals()">` : ''}<b>${o.disc ? '-' + fmtN(o.disc) : '0.00'}</b></span></div>
    <div class="tot-row"><span>Delivery charge</span><span class="inline"><input class="numin" id="ofShipFee" type="number" step="0.01" min="0" value="${o.shipFee || 0}" onchange="ED.o.shipFee=+this.value||0;ED.feeSet=true;ofTotals()"></span></div>
    ${(o.extras || []).map((e, k) => `<div class="tot-row"><span class="inline"><input value="${esc(e.label)}" style="width:150px;padding:3px 6px" onchange="ED.o.extras[${k}].label=this.value"><button class="btn ghost sm" type="button" onclick="ED.o.extras.splice(${k},1);ofTotals()">✕</button></span><input class="numin" type="number" step="0.01" value="${e.amt}" onchange="ED.o.extras[${k}].amt=+this.value||0;ofTotals()"></div>`).join('')}
    <div class="tot-row"><button class="linkbtn small" type="button" onclick="ED.o.extras=ED.o.extras||[];ED.o.extras.push({label:'Gift wrapping',amt:0});ofTotals()">+ Add a charge (gift wrap, COD fee …)</button></div>
    <div class="tot-row grand"><span>Total</span><span>${omoney(o, o.total)}</span></div>
    ${o.pay === 'cod' ? `<div class="small muted">The courier collects ${omoney(o, o.total)} on delivery${ED.payNow && toNum(ED.payNow.amt) ? ' minus any advance' : ''}.</div>` : ''}
    ${o.cur && oRate(o) !== 1 ? `<div class="small muted">= ${money(base(o, o.total))}</div>` : ''}</div>`;
}
async function ofProof(){ const id = await pickImage(); if (id){ ED.payNow.proof = id; $('ofPnProof').innerHTML = `<img class="thumb" src="${imgURL(id)}"> attached`; } }
/* suggest the delivery charge from the courier's rates */
function ofShipSuggest(force){
  const o = ED.o, hint = $('ofShipHint'); if (!hint) return;
  const c = byId('couriers', o.courierId);
  if (!c){ hint.textContent = ''; return; }
  const r = courierRate(c, o.addr, Number(o.weight) || 0, o.parcelType);
  if (!r){ hint.textContent = c.rates.length ? 'No rate in ' + c.name + "'s rate list matches this address and weight." : 'Add rates to ' + c.name + ' (Couriers) to see delivery charges here.'; return; }
  hint.innerHTML = `${esc(c.name)} rate: you pay <b>${money(r.cost)}</b>${r.charge ? `, charge the customer <b>${money(r.charge)}</b>` : ''} <span class="muted">(${esc(r.label)})</span>`;
  if (r.charge && (force || !ED.feeSet) && !ED.id){ o.shipFee = r2(r.charge / oRate(o)); ofTotals(); }
}
async function saveOrder(another){
  const o = ED.o;
  ['line1','line2','city','district','postcode','country'].forEach(k => o.addr[k] = String(o.addr[k] || '').trim());
  o.cname = o.cname.trim(); o.phone = o.phone.trim(); o.phone2 = (o.phone2 || '').trim();
  if (!o.phone) return toast('Please enter the phone number', true);
  if (!o.cname) return toast("Please enter the customer's name", true);
  if (!o.items.length) return toast('Please add at least one item', true);
  if (!o.addr.line1 && !o.addr.city) return toast('Please enter the delivery address', true);
  if (o.items.some(i => !(i.qty > 0))) return toast('Every item needs a quantity', true);
  calcOrder(o);
  if (o.total < 0) return toast('The total cannot be below zero', true);
  const s = DB.settings;
  if (!o.cur || o.cur === (s.currencyCode || 'LKR')){ o.cur = s.currencyCode || 'LKR'; o.rate = 1; delete o.curSym; }
  // the customer record: create it or keep its details up to date
  let c = o.customerId ? byId('customers', o.customerId) : customerByPhone(o.phone);
  if (!c){ c = {id:uid(), name:o.cname, phone:o.phone, phone2:o.phone2, email:'', addresses:[], tags:[], notes:'', instructions:'', source:o.source, createdAt:todayStr()}; DB.customers.push(c); }
  if (!c.phone) c.phone = o.phone;
  if (o.phone2 && !c.phone2 && phoneKey(o.phone2) !== phoneKey(c.phone)) c.phone2 = o.phone2;
  if (!c.name) c.name = o.cname;
  o.customerId = c.id;
  const same = a => norm(a.line1) === norm(o.addr.line1) && norm(a.city) === norm(o.addr.city);
  if ((o.addr.line1 || o.addr.city) && !c.addresses.some(same)) c.addresses.unshift(Object.assign({id:uid(), label:o.addr.city || 'Address'}, o.addr));
  if (ED.id){
    const cur = orderOf(ED.id);
    const was = cur.status;
    const keep = {status:cur.status, log:cur.log, stockOut:cur.stockOut, retIn:cur.retIn, no:cur.no, id:cur.id};
    Object.assign(cur, o, keep);
    cur.updatedAt = nowISO();
    logAct('Edited order', cur.no + ' · ' + omoney(cur, cur.total));
    resetResv();
    void was;
  } else {
    const st = o.status || 'new';
    o.id = uid(); o.no = nextOrderNo(); o.at = o.at || nowISO(); o.userId = CUR.id; o.status = 'new';
    o.log = [{s:'new', at:nowISO(), by:CUR.username, note:'Order from ' + o.source}];
    DB.orders.push(o);
    if (st !== 'new') setStatus(o, st);
    const pn = ED.payNow;
    if (toNum(pn.amt) > 0) DB.payments.push({id:uid(), no:nextNo('PAY'), at:nowISO(), orderId:o.id, m:pn.m, amt:r2(toNum(pn.amt)), ref:pn.ref || '', proof:pn.proof || '', note:'Received with the order', userId:CUR.id});
    logAct('New order', o.no + ' · ' + o.cname + ' · ' + omoney(o, o.total));
  }
  resetResv();
  await save();
  const editing = !!ED.id;
  const saved = editing ? orderOf(ED.id) : o;
  ED = null; closeModal();
  toast('Order ' + saved.no + ' saved ✔');
  if (another) orderForm(); else if (editing){ orderView(saved.id); refreshBehind(); } else refresh();
}

/* ===================== order details ===================== */
function orderView(id){
  const o = orderOf(id); if (!o) return;
  const c = o.customerId ? byId('customers', o.customerId) : null;
  const risk = deliveryRisk(ordersByPhone(o.phone).filter(x => x.id !== o.id));
  const pays = DB.payments.filter(p => p.orderId === o.id);
  const steps = can('orderStatus') ? nextSteps(o) : [];
  const due = Math.max(0, r2(codDue(o) - codReceived(o)));
  const vc = can('viewCost');
  const profit = r2(base(o, o.total - (o.shipFee || 0) - orderExtras(o)) - orderCost(o));
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button>
    <div class="ov-head"><div><h2 style="margin:0">${esc(o.no)} ${stBadge(o.status)} ${payBadge(o)}</h2>
      <div class="muted small">${niceDT(o.at)} · from ${esc(o.source || '—')} · by ${esc(userName(o.userId))}${o.reshipOf ? ' · reship of ' + esc((orderOf(o.reshipOf) || {}).no || '') : ''}${o.exchangeOf ? ' · exchange for ' + esc((orderOf(o.exchangeOf) || {}).no || '') : ''}</div></div></div>
    ${steps.length ? `<div class="ov-steps">${steps.map(s => `<button class="btn ${FLOW.indexOf(s) > FLOW.indexOf(o.status) && s !== 'cancelled' ? 'primary' : s === 'cancelled' || s === 'failed' || s === 'returned' || s === 'returning' ? 'danger' : ''}" onclick="changeStatus(['${o.id}'],'${s}')">${statusVerb(s)}</button>`).join('')}</div>` : ''}
    <div class="ov-bar">
      ${can('orders') ? `<button class="btn sm" onclick="orderForm('${o.id}')">✏️ Edit</button>` : ''}
      <button class="btn sm" onclick="msgBox('${o.id}')">💬 Message customer</button>
      <button class="btn sm" onclick="orderDocs('invoice',['${o.id}'])">🧾 Invoice</button><button class="btn sm" onclick="orderDocs('receipt',['${o.id}'])">Receipt</button>
      <button class="btn sm" onclick="orderDocs('slip',['${o.id}'])">📦 Packing slip</button><button class="btn sm" onclick="orderDocs('label',['${o.id}'])">🏷 Label</button>
      <span class="grow"></span>
      ${can('orders') ? `<button class="btn sm" onclick="duplicateOrder('${o.id}')">Duplicate</button>` : ''}
      ${can('cancelOrders') && DONE_ST.has(o.status) ? `<button class="btn sm" onclick="returnForm('${o.id}')">↩ Return / exchange</button>` : ''}
      ${can('orders') && (o.status === 'returned' || o.status === 'failed') ? `<button class="btn sm" onclick="reshipOrder('${o.id}')">🔁 Reship as new order</button>` : ''}
      ${can('deleteOrders') ? `<button class="btn sm danger" onclick="deleteOrder('${o.id}')">Delete</button>` : ''}
    </div>
    <div class="ov-grid">
      <div class="card"><div class="card-head"><h3>👤 ${esc(o.cname || '')}</h3>${c ? `<button class="btn sm ghost" onclick="custView('${c.id}')">Customer profile →</button>` : ''}</div>
        <div class="kv"><span>Phone</span><b>${esc(o.phone || '')}${o.phone2 ? ' · ' + esc(o.phone2) : ''}</b></div>
        <div class="kv"><span>Deliver to</span><b style="text-align:right">${esc(addrText(o.addr)) || '—'}</b></div>
        ${o.instructions ? `<div class="kv"><span>Instructions</span><b>${esc(o.instructions)}</b></div>` : ''}
        ${o.notes ? `<div class="kv"><span>Internal note</span><span>${esc(o.notes)}</span></div>` : ''}
        ${risk.risky ? `<div class="riskbox" style="margin-top:8px">⚠️ This number has ${plural(risk.refused, 'refused parcel')}, ${plural(risk.failed, 'failed delivery', 'failed deliveries')} and ${plural(risk.returned, 'returned order')} before.</div>` : ''}
        ${c && c.tags && c.tags.length ? `<div style="margin-top:6px">${c.tags.map(t => `<span class="badge violet">${esc(t)}</span>`).join(' ')}</div>` : ''}</div>
      <div class="card"><div class="card-head"><h3>🚚 Delivery</h3>${can('couriers') ? `<button class="btn sm" onclick="shipForm('${o.id}')">Edit shipping details</button>` : ''}</div>
        <div class="kv"><span>Courier</span><b>${o.courierId ? esc(courName(o.courierId)) : '<span class="muted">Not assigned</span>'}</b></div>
        <div class="kv"><span>Tracking No.</span><b>${o.tracking ? esc(o.tracking) + (trackLink(o) ? ` <button class="btn sm ghost" onclick="openUrl(${jsq(trackLink(o))})">Track ↗</button>` : '') : '—'}</b></div>
        <div class="kv"><span>Our package No.</span><b class="mono">${esc(o.pkg || '—')}</b></div>
        <div class="kv"><span>Courier COD code</span><b class="mono">${esc(o.codRef || '—')}</b></div>
        <div class="kv"><span>Weight / parcel</span><b>${o.weight ? qtyFmt(o.weight) + ' kg' : '—'}${o.dims ? ' · ' + esc(o.dims) : ''}${o.parcelType ? ' · ' + esc(o.parcelType) : ''}</b></div>
        ${o.pay === 'cod' ? `<div class="kv"><span>COD to collect</span><b>${omoney(o, codDue(o))}${codReceived(o) ? ` <span class="green small">· ${omoney(o, codReceived(o))} received</span>` : ''}</b></div>` : ''}
        ${vc ? `<div class="kv"><span>Courier charges</span><b>${money(courierCost(o))}${o.rtoCost ? ` <span class="small muted">(incl. return ${money(o.rtoCost)})</span>` : ''}</b></div>` : ''}
        ${o.dispatchDate ? `<div class="kv"><span>Dispatch date</span><b>${niceDate(o.dispatchDate)}</b></div>` : ''}
        ${(o.log || []).filter(l => l.s === 'failed').length ? `<div class="kv"><span>Delivery attempts</span><b>${(o.log || []).filter(l => l.s === 'failed').map(l => esc(niceDate(l.at) + ': ' + (l.reason || 'failed'))).join('<br>')}</b></div>` : ''}</div>
    </div>
    <div class="card"><h3>🛍️ Items</h3><table><thead><tr><th>Item</th><th>SKU</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Discount</th><th class="num">Amount</th>${vc ? '<th class="num">Cost</th>' : ''}</tr></thead><tbody>
      ${o.items.map(i => `<tr><td><b>${esc(i.name)}</b>${i.vname ? ' <span class="muted">(' + esc(i.vname) + ')</span>' : ''}${i.parts && i.parts.length ? '<div class="small muted">Bundle</div>' : ''}</td><td class="mono">${esc(i.sku || '')}</td><td class="num">${qtyFmt(i.qty)}${i.retQty ? ` <span class="badge amber">${qtyFmt(i.retQty)} returned</span>` : ''}</td><td class="num">${fmtN(i.price)}</td><td class="num">${i.disc ? fmtN(i.disc) : ''}</td><td class="num"><b>${fmtN(i.total)}</b></td>${vc ? `<td class="num muted">${fmtN((i.cost || 0) * i.qty)}</td>` : ''}</tr>`).join('')}</tbody></table>
      <div class="ov-tot"><div class="tot-row"><span>Subtotal</span><b>${omoney(o, o.subtotal)}</b></div>${o.disc ? `<div class="tot-row"><span>Discount</span><b>-${fmtN(o.disc)}</b></div>` : ''}
      <div class="tot-row"><span>Delivery charge</span><b>${fmtN(o.shipFee || 0)}</b></div>${(o.extras || []).map(e => `<div class="tot-row"><span>${esc(e.label)}</span><b>${fmtN(e.amt)}</b></div>`).join('')}
      <div class="tot-row grand"><span>Total</span><span>${omoney(o, o.total)}</span></div>
      ${vc ? `<div class="tot-row small muted"><span>Gross profit on items (before courier costs)</span><span>${money(profit)}</span></div>` : ''}</div></div>
    <div class="ov-grid">
      <div class="card"><div class="card-head"><h3>💳 Payments · ${esc(payLabel(o.pay))}</h3><span>${can('payments') ? `<button class="btn sm primary" onclick="payForm('${o.id}')">+ Payment received</button> <button class="btn sm" onclick="payForm('${o.id}','refund')">Refund</button>` : ''}</span></div>
        ${pays.length ? `<table><tbody>${pays.map(p => `<tr class="${p.void ? 'void' : ''}"><td class="small">${niceDate(p.at)}<div class="mono">${esc(p.no)}</div></td><td>${p.amt < 0 ? '<span class="badge red">Refund</span> ' : ''}${esc(payLabel(p.m))}${p.ref ? `<div class="small muted">Ref: ${esc(p.ref)}</div>` : ''}${p.settlementId ? `<div class="small muted">COD settlement ${esc((byId('settlements', p.settlementId) || {}).no || '')}</div>` : ''}${p.void ? `<div class="small red">Reversed: ${esc(p.voidReason || '')}</div>` : ''}</td>
          <td class="num"><b class="${p.amt < 0 ? 'red' : ''}">${omoney(o, p.amt)}</b></td><td class="num">${p.proof ? `<img class="thumb click" src="${imgURL(p.proof)}" onclick="showImage('${p.proof}')">` : ''}${!p.void && can('payments') && !p.settlementId ? ` <button class="btn sm ghost" title="Reverse this payment" onclick="reversePay('${p.id}')">↶</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="muted small">No payments recorded yet.</div>'}
        <div class="ov-tot"><div class="tot-row"><span>Paid</span><b>${omoney(o, orderPaid(o))}</b></div><div class="tot-row"><span>Balance</span><b class="${orderBalance(o) > 0 ? 'red' : ''}">${omoney(o, orderBalance(o))}</b></div>
          ${o.pay === 'cod' && due > 0 && OUT_ST.has(o.status) ? `<div class="small muted">The courier should pay ${omoney(o, due)} for this order (COD).</div>` : ''}</div></div>
      <div class="card"><h3>🕒 History</h3><div class="timeline">${(o.log || []).slice().reverse().map(l => `<div class="tl"><span class="dot ${(ST[l.s] || {}).c || ''}"></span><div><b>${esc((ST[l.s] || {l:l.s}).l)}</b>${l.reason ? ' – ' + esc(l.reason) : ''}${l.note ? `<div class="small">${esc(l.note)}</div>` : ''}<div class="small muted">${niceDT(l.at)} · ${esc(l.by || '')}</div></div></div>`).join('')}</div></div>
    </div>`, 'xwide');
}
function statusVerb(s){
  return {pending:'Ask customer to confirm', confirmed:'✔ Confirm order', processing:'Start picking', packed:'📦 Mark packed', ready:'Ready to ship', shipped:'🚚 Mark shipped', delivered:'✔ Delivered', settled:'💰 Payment settled',
    hold:'Put on hold', failed:'✖ Delivery failed', returning:'Returning to shop', returned:'Returned to shop', cancelled:'Cancel order', new:'Open again'}[s] || ST[s].l;
}
function showImage(id){ openModal2(`<button class="btn ghost modal-x" data-cancel onclick="closeModal2()">✕</button><img src="${imgURL(id)}" style="max-width:100%;border-radius:10px">`, 'wide'); }

/* ===================== status changes (one order or many) ===================== */
async function changeStatus(ids, to){
  if (!need('orderStatus')) return;
  if (to === 'cancelled' && !need('cancelOrders')) return;
  const orders = ids.map(orderOf).filter(o => o && o.status !== to && (ids.length === 1 || nextSteps(o).includes(to) || to === 'hold'));
  if (!orders.length) return toast('None of the chosen orders can be moved to "' + ST[to].l + '"', true);
  const skipped = ids.length - orders.length;
  const asks = {failed:1, returning:1, returned:1, cancelled:1, shipped:1, ready:1, settled:1, delivered:1};
  if (!asks[to]){
    const bad = orders.filter(o => to === 'confirmed' && o.items.some(i => { const p = prod(i.pid); return p && !p.service && i.qty > availQty(p, i.vid); }));
    if (bad.length && !(await confirmBox(`${bad.length === 1 ? 'This order needs' : bad.length + ' orders need'} more stock than is available (${bad.map(o => o.no).join(', ')}). Confirm anyway?`, {ok:'Confirm anyway'}))) return;
    orders.forEach(o => setStatus(o, to));
    await save(); afterStatus(orders, to, skipped); return;
  }
  // statuses that need a little more information
  const one = orders.length === 1 ? orders[0] : null;
  let h = '';
  if (to === 'ready' || to === 'shipped'){
    const cid = one ? one.courierId : (orders.every(o => o.courierId === orders[0].courierId) ? orders[0].courierId : '');
    h = `<div class="form"><label>Courier<select id="scCour"><option value="">— None (own delivery) —</option>${DB.couriers.filter(c => c.active !== false).map(c => `<option value="${c.id}" ${c.id === cid ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      ${one ? `<label>Tracking No.<input id="scTrack" value="${esc(one.tracking || '')}" placeholder="From the courier's slip"></label>
      <label>Courier COD code <span class="hint">The code the courier uses for the COD payment</span><input id="scCod" value="${esc(one.codRef || '')}"></label>
      <label>Weight (kg)<input id="scW" type="number" step="0.01" value="${esc(one.weight || '')}"></label>` : ''}
      <label>Dispatch date<input id="scDate" type="date" value="${todayStr()}"></label></div>
      ${!one ? '<p class="small muted">Tracking numbers can be added later on each order, or all at once by importing the courier\'s Excel sheet (COD & Payments → Courier sheets).</p>' : ''}`;
  } else if (to === 'failed'){
    h = `<div class="form"><label class="full">Why did the delivery fail?<select id="scReason">${FAIL_REASONS.map(r => `<option>${esc(r)}</option>`).join('')}</select></label>
      <label class="full">Note<input id="scNote" placeholder="e.g. Will try again on Monday"></label></div>`;
  } else if (to === 'returning' || to === 'returned'){
    h = `<div class="form"><label>Reason<select id="scReason">${FAIL_REASONS.map(r => `<option>${esc(r)}</option>`).join('')}</select></label>
      <label>Return (RTO) charge from the courier<input id="scRto" type="number" step="0.01" placeholder="0" value="${one && one.rtoCost ? one.rtoCost : ''}"></label>
      <label class="full">Note<input id="scNote"></label></div>
      ${to === 'returned' ? '<p class="small muted">The items go to <b>Returned stock</b> (Products) so you can check them and put them back on sale or mark them damaged.</p>' : ''}`;
  } else if (to === 'delivered'){
    h = `<div class="form"><label>Delivered on<input id="scDate" type="date" value="${todayStr()}"></label></div>`;
  } else if (to === 'settled'){
    const unpaid = orders.filter(o => orderBalance(o) > 0.004);
    h = unpaid.length ? `<div class="infobox warn small">${unpaid.length === 1 ? 'This order still has' : unpaid.length + ' orders still have'} a balance of ${money(sum(unpaid, o => base(o, orderBalance(o))))}.</div>
      <label class="check" style="margin-top:10px"><input type="checkbox" id="scPay" checked> Record the balance as received</label>
      <div class="form" style="margin-top:6px"><label>Method<select id="scPayM">${Object.entries(PAY_METHODS).map(([k, l]) => `<option value="${k}" ${k === (one ? one.pay : 'cod') ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label>Reference<input id="scPayRef"></label></div>
      <p class="small muted">Tip: COD payments are best recorded with <b>COD &amp; Payments → New settlement</b>, which checks every parcel against the courier's payment.</p>` : '<p>All payments are recorded.</p>';
  } else if (to === 'cancelled'){
    const paid = orders.filter(o => orderPaid(o) > 0);
    h = `<div class="form"><label class="full">Reason<select id="scReason">${['Customer cancelled','Customer did not confirm','Out of stock','Duplicate order','Fake order','Other'].map(r => `<option>${r}</option>`).join('')}</select></label><label class="full">Note<input id="scNote"></label></div>
      ${paid.length ? `<div class="infobox warn small" style="margin-top:8px">${paid.length === 1 ? 'This order has' : paid.length + ' orders have'} payments. Record a refund on the order after cancelling.</div>` : ''}`;
  }
  openModal2(`<h2>${esc(statusVerb(to))}${one ? ' – ' + esc(one.no) : ' – ' + plural(orders.length, 'order')}</h2>${skipped ? `<div class="infobox small">${plural(skipped, 'order')} cannot be moved to this status and will be skipped.</div>` : ''}${h}
    <div class="actions"><button class="btn" data-cancel onclick="closeModal2()">Cancel</button><button class="btn ${to === 'cancelled' || to === 'failed' ? 'solid-danger' : 'primary'}" id="scOk">${esc(statusVerb(to))}</button></div>`, 'narrow');
  $('scOk').onclick = async () => {
    const reason = val('scReason'), note = val('scNote');
    for (const o of orders){
      const extra = {};
      if (to === 'ready' || to === 'shipped'){
        if ($('scCour')) o.courierId = val('scCour');
        if (one){ o.tracking = val('scTrack').trim(); o.codRef = val('scCod').trim(); o.weight = val('scW') ? num('scW') : o.weight; }
        o.dispatchDate = val('scDate') || todayStr();
        if (o.courierId && !o.shipCost){ const r = courierRate(byId('couriers', o.courierId), o.addr, Number(o.weight) || 0, o.parcelType); if (r) o.shipCost = r.cost; }
      }
      if (to === 'failed'){ extra.reason = reason; o.attempts = (o.attempts || 0) + 1; }
      if (to === 'returning' || to === 'returned'){ o.rtoReason = reason; if ($('scRto') && val('scRto') !== '') o.rtoCost = num('scRto'); extra.reason = reason; }
      if (to === 'cancelled') extra.reason = reason;
      if (to === 'settled' && checked('scPay')){ const b = orderBalance(o); if (b > 0.004) DB.payments.push({id:uid(), no:nextNo('PAY'), at:nowISO(), orderId:o.id, m:val('scPayM'), amt:b, ref:val('scPayRef'), note:'Balance when marked settled', userId:CUR.id}); }
      setStatus(o, to, note, extra);
      if (to === 'delivered' && val('scDate')) o.deliveredAt = val('scDate');
    }
    closeModal2();
    await save(); afterStatus(orders, to, skipped);
  };
}
function afterStatus(orders, to, skipped){
  toast((orders.length === 1 ? orders[0].no : plural(orders.length, 'order')) + ' → ' + ST[to].l + (skipped ? ` (${skipped} skipped)` : ''));
  if (orders.length === 1 && !$('modal').classList.contains('hidden')){ orderView(orders[0].id); refreshBehind(); }
  else refresh();
  // offer the matching message
  if (orders.length === 1){
    const map = {confirmed:'confirmed', shipped:'shipped', failed:'failed', delivered:'delivered', settled:null};
    if (map[to] && orders[0].phone) setTimeout(() => { if (!$('modal2').classList.contains('hidden')) return; msgBox(orders[0].id, map[to], true); }, 150);
  }
}
/* redraw the page under an open window without closing it */
function refreshBehind(){ if (CUR && VIEWS[state.view] && state.view !== 'dashboard'){ const m = $('modal').classList.contains('hidden'); if (!m){ const box = $('modalBox').innerHTML, cls = $('modalBox').className; VIEWS[state.view](); $('modalBox').innerHTML = box; $('modalBox').className = cls; $('modal').classList.remove('hidden'); } } buildNav(); }
function bulkStatus(){
  const opts = STATUSES.map(([k, l]) => `<button class="btn block" style="justify-content:flex-start;margin-bottom:6px" onclick="closeModal2();changeStatus([...OF.sel],'${k}')">${stBadge(k)} <span class="small muted">${esc(ST[k].d)}</span></button>`).join('');
  openModal2(`<button class="btn ghost modal-x" data-cancel onclick="closeModal2()">✕</button><h2>Change status of ${plural(OF.sel.size, 'order')}</h2>${opts}`, 'narrow');
}
function bulkCourier(){
  openModal2(`<h2>Assign a courier to ${plural(OF.sel.size, 'order')}</h2><label class="lbl-col">Courier<select id="bcCour">${DB.couriers.filter(c => c.active !== false).map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
    ${DB.couriers.length ? '' : '<p class="small muted">Add your couriers first in <b>Couriers</b>.</p>'}
    <div class="actions"><button class="btn" data-cancel onclick="closeModal2()">Cancel</button><button class="btn primary" onclick="doBulkCourier()" ${DB.couriers.length ? '' : 'disabled'}>Assign</button></div>`, 'narrow');
}
async function doBulkCourier(){
  const cid = val('bcCour'), c = byId('couriers', cid);
  [...OF.sel].map(orderOf).filter(Boolean).forEach(o => { o.courierId = cid; const r = courierRate(c, o.addr, Number(o.weight) || 0, o.parcelType); if (r && !o.shipCost) o.shipCost = r.cost; });
  logAct('Assigned courier', c.name + ' → ' + plural(OF.sel.size, 'order'));
  await save(); closeModal2(); refresh(); toast('Courier assigned ✔');
}

/* ===================== shipping details ===================== */
function shipForm(id){
  const o = orderOf(id);
  const r = o.courierId ? courierRate(byId('couriers', o.courierId), o.addr, Number(o.weight) || 0, o.parcelType) : null;
  openModal2(`<button class="btn ghost modal-x" data-cancel onclick="closeModal2()">✕</button><h2>Shipping details – ${esc(o.no)}</h2>
    <div class="form">
      <label>Courier<select id="sfCour">${['', ...DB.couriers.map(c => c.id)].map(cid => `<option value="${cid}" ${cid === (o.courierId || '') ? 'selected' : ''}>${cid ? esc(courName(cid)) : '— None —'}</option>`).join('')}</select></label>
      <label>Tracking No. (waybill)<input id="sfTrack" value="${esc(o.tracking || '')}"></label>
      <label>Courier COD / reference code <span class="hint">Used to match the courier's COD payment to this order</span><input id="sfCod" value="${esc(o.codRef || '')}"></label>
      <label>Our package No.<input id="sfPkg" value="${esc(o.pkg || '')}" placeholder="Made automatically when ready to ship"></label>
      <label>Weight (kg)<input id="sfW" type="number" step="0.01" value="${esc(o.weight || '')}"></label>
      <label>Size (L × W × H cm)<input id="sfDims" value="${esc(o.dims || '')}" placeholder="e.g. 30 × 20 × 10"></label>
      <label>Parcel type<input id="sfType" value="${esc(o.parcelType || '')}" list="ptypes" placeholder="e.g. Standard, Fragile, Document"><datalist id="ptypes">${uniq(DB.couriers.flatMap(c => c.rates.map(x => x.type)).filter(t => t && t !== '*')).map(t => `<option>${esc(t)}</option>`).join('')}</datalist></label>
      <label>Dispatch date<input id="sfDate" type="date" value="${esc(o.dispatchDate || '')}"></label>
      ${o.pay === 'cod' ? `<label>COD amount to collect <span class="hint">Normally the order total minus any advance</span><input id="sfCodAmt" type="number" step="0.01" value="${o.codAmt ?? ''}" placeholder="${codDue(Object.assign({}, o, {codAmt:undefined}))}"></label>` : ''}
      ${can('viewCost') ? `<label>Courier delivery charge (what you pay)<input id="sfCost" type="number" step="0.01" value="${o.shipCost ?? ''}" placeholder="${r ? r.cost : ''}"></label>
      <label>COD handling fee (courier)<input id="sfCodFee" type="number" step="0.01" value="${o.codFee ?? ''}"></label>
      <label>Return (RTO) charge<input id="sfRto" type="number" step="0.01" value="${o.rtoCost ?? ''}"></label>` : ''}
    </div>
    <div class="actions"><button class="btn" onclick="closeModal2()">Cancel</button><button class="btn primary" onclick="saveShip('${o.id}')">Save</button></div>`);
}
async function saveShip(id){
  const o = orderOf(id);
  const dup = (f, v) => v && DB.orders.find(x => x.id !== id && (x[f] || '').toLowerCase() === v.toLowerCase());
  const t = val('sfTrack').trim(), cr = val('sfCod').trim();
  if (dup('tracking', t) && !(await confirmBox(`Tracking No. ${t} is already on order ${dup('tracking', t).no}. Save anyway?`, {ok:'Save anyway'}))) return;
  if (dup('codRef', cr) && !(await confirmBox(`COD code ${cr} is already on order ${dup('codRef', cr).no}. Save anyway?`, {ok:'Save anyway'}))) return;
  Object.assign(o, {courierId:val('sfCour'), tracking:t, codRef:cr, pkg:val('sfPkg').trim(), weight:val('sfW') ? num('sfW') : '', dims:val('sfDims').trim(), parcelType:val('sfType').trim(), dispatchDate:val('sfDate')});
  if ($('sfCodAmt')) o.codAmt = val('sfCodAmt') === '' ? undefined : num('sfCodAmt');
  if ($('sfCost')){ o.shipCost = val('sfCost') === '' ? undefined : num('sfCost'); o.codFee = val('sfCodFee') === '' ? undefined : num('sfCodFee'); o.rtoCost = val('sfRto') === '' ? undefined : num('sfRto'); }
  logAct('Shipping details', o.no + (t ? ' · tracking ' + t : ''));
  await save(); closeModal2(); orderView(id); refreshBehind(); toast('Saved ✔');
}

/* ===================== payments ===================== */
function payForm(oid, kind){
  if (!need('payments')) return;
  const o = orderOf(oid), refund = kind === 'refund';
  const bal = orderBalance(o);
  openModal2(`<button class="btn ghost modal-x" data-cancel onclick="closeModal2()">✕</button><h2>${refund ? 'Refund' : 'Payment received'} – ${esc(o.no)}</h2>
    <div class="form">
      <label>Amount (${esc(oSym(o))})<input id="pfAmt" type="number" step="0.01" min="0" value="${refund ? (bal < 0 ? -bal : '') : (bal > 0 ? bal : '')}" autofocus></label>
      <label>Method<select id="pfM">${Object.entries(PAY_METHODS).map(([k, l]) => `<option value="${k}" ${k === (refund ? 'bank' : o.pay === 'cod' ? 'cash' : o.pay) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>Date<input id="pfDate" type="date" value="${todayStr()}"></label>
      <label>Reference / transaction No.<input id="pfRef"></label>
      ${refund ? '' : `<label>Payment gateway / bank fee<input id="pfFee" type="number" step="0.01" min="0" placeholder="0"></label>`}
      <label class="${refund ? '' : ''}">Note<input id="pfNote" placeholder="${refund ? 'Reason for the refund' : ''}"></label>
      <div class="full inline"><button class="btn sm" onclick="pfProof()">📎 Attach ${refund ? 'refund slip' : 'payment proof'} (picture)…</button><span id="pfProofBox" class="small muted"></span></div>
    </div>
    <div class="actions"><button class="btn" onclick="closeModal2()">Cancel</button><button class="btn ${refund ? 'solid-danger' : 'primary'}" onclick="savePay('${o.id}',${refund})">${refund ? 'Record refund' : 'Save payment'}</button></div>`, 'narrow');
  PF_PROOF = '';
}
let PF_PROOF = '';
async function pfProof(){ const id = await pickImage(); if (id){ PF_PROOF = id; $('pfProofBox').innerHTML = `<img class="thumb" src="${imgURL(id)}"> attached`; } }
async function savePay(oid, refund){
  const o = orderOf(oid), a = num('pfAmt');
  if (!(a > 0)) return toast('Please enter the amount', true);
  const d = val('pfDate') || todayStr();
  const p = {id:uid(), no:nextNo(refund ? 'RFD' : 'PAY'), at:d + nowISO().slice(10), orderId:oid, m:val('pfM'), amt:refund ? -a : a, ref:val('pfRef').trim(), proof:PF_PROOF, fee:refund ? 0 : num('pfFee'), note:val('pfNote').trim(), userId:CUR.id};
  if (refund) p.kind = 'refund';
  DB.payments.push(p);
  logAct(refund ? 'Refund' : 'Payment received', o.no + ' · ' + omoney(o, a) + ' · ' + payLabel(p.m));
  await save(); closeModal2(); orderView(oid); refreshBehind(); toast(refund ? 'Refund recorded' : 'Payment saved ✔');
  if (!refund && o.phone) setTimeout(() => msgBox(oid, 'paid', true), 150);
}
async function reversePay(pid){
  const p = byId('payments', pid); if (!p) return;
  const why = await promptBox('Reverse payment ' + p.no, 'Why is this payment being reversed? (e.g. cheque bounced, entered twice)', '');
  if (why === null) return;
  p.void = true; p.voidReason = why || 'Reversed'; p.voidAt = nowISO(); p.voidBy = CUR.username;
  const o = orderOf(p.orderId);
  logAct('Payment reversed', p.no + (o ? ' · ' + o.no : '') + ' · ' + why);
  await save(); if (o){ orderView(o.id); refreshBehind(); } else refresh(); toast('Payment reversed');
}

/* ===================== duplicate, reship, return / exchange, delete ===================== */
function copyForNew(o){
  const n = JSON.parse(JSON.stringify(o));
  ['id','no','pkg','tracking','codRef','stockOut','retIn','shippedAt','deliveredAt','returnedAt','cancelledAt','confirmedAt','packedAt','settledAt','dispatchDate','pickupId','attempts','shipCost','codFee','rtoCost','rtoReason','codAmt','printed','writeOff','updatedAt'].forEach(k => delete n[k]);
  n.items.forEach(i => { i.id = uid(); delete i.retQty; });
  n.at = nowISO(); n.log = []; n.status = 'new';
  return n;
}
function duplicateOrder(id){ const n = copyForNew(orderOf(id)); closeModal(); orderForm(null, n); }
async function reshipOrder(id){
  const o = orderOf(id);
  if (!(await confirmBox(`Create a new order to send ${o.no} again?\n\nThe new order starts as Confirmed, with the same items and address. Any amount already paid stays on ${o.no}.`, {ok:'Create new order'}))) return;
  const n = copyForNew(o);
  n.id = uid(); n.no = nextOrderNo(); n.reshipOf = o.id; n.userId = CUR.id; n.status = 'new';
  n.log = [{s:'new', at:nowISO(), by:CUR.username, note:'Reship of ' + o.no}];
  DB.orders.push(n);
  setStatus(n, 'confirmed', 'Reship of ' + o.no);
  o.reshippedAs = n.id;
  logAct('Reship', o.no + ' → ' + n.no);
  await save(); toast('New order ' + n.no + ' created'); orderView(n.id); refreshBehind();
}
function returnForm(id){
  if (!need('cancelOrders')) return;
  const o = orderOf(id);
  openModal2(`<button class="btn ghost modal-x" data-cancel onclick="closeModal2()">✕</button><h2>Return / exchange – ${esc(o.no)}</h2>
    <p class="muted small">Use this when a delivered customer sends items back. (For a parcel the courier brings back, use <b>Returned to shop</b> instead.)</p>
    <table><thead><tr><th>Item</th><th class="num">Bought</th><th style="width:90px">Returned</th><th>What to do with it</th></tr></thead><tbody>
    ${o.items.map((i, k) => `<tr><td>${esc(i.name)}${i.vname ? ' (' + esc(i.vname) + ')' : ''}</td><td class="num">${qtyFmt(i.qty - (i.retQty || 0))}</td><td><input type="number" id="rf${k}" min="0" max="${i.qty - (i.retQty || 0)}" value="0" oninput="rfTotal('${o.id}')"></td>
      <td><select id="rfc${k}"><option value="stock">Good – back to stock</option><option value="dmg">Damaged</option><option value="ret">Check later (returned stock)</option></select></td></tr>`).join('')}</tbody></table>
    <div class="form" style="margin-top:12px"><label>Refund to the customer (${esc(oSym(o))})<input id="rfAmt" type="number" step="0.01" min="0" value="0"></label>
      <label>Refund method<select id="rfM">${Object.entries(PAY_METHODS).filter(([k]) => k !== 'cod').map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
      <label class="full">Reason<input id="rfReason" placeholder="e.g. Wrong size"></label>
      <label class="check full"><input type="checkbox" id="rfEx"> This is an <b>exchange</b> – make a new order for the replacement items</label></div>
    <div class="actions"><button class="btn" onclick="closeModal2()">Cancel</button><button class="btn primary" onclick="saveReturn('${o.id}')">Save return</button></div>`, 'wide');
}
function rfTotal(id){ const o = orderOf(id); let t = 0; o.items.forEach((i, k) => { t += (toNum(val('rf' + k)) || 0) * (i.total / i.qty); }); $('rfAmt').value = r2(t); }
async function saveReturn(id){
  const o = orderOf(id);
  const lines = o.items.map((i, k) => ({i, q:Math.min(toNum(val('rf' + k)), i.qty - (i.retQty || 0)), c:val('rfc' + k)})).filter(x => x.q > 0);
  if (!lines.length) return toast('Enter how many of each item came back', true);
  const reason = val('rfReason').trim();
  lines.forEach(({i, q, c}) => {
    i.retQty = r2((i.retQty || 0) + q);
    itemParts(Object.assign({}, i, {qty:q})).forEach(pt => { const p = prod(pt.pid); bump(p, c === 'dmg' ? 'dmg' : c === 'ret' ? 'ret' : 'stock', pt.vid, pt.qty); addMove(pt.pid, pt.vid, pt.qty, 'custReturn', o.no, reason, c === 'dmg' ? 'dmg' : c === 'ret' ? 'ret' : 'stock'); });
  });
  const amt = num('rfAmt');
  if (amt > 0) DB.payments.push({id:uid(), no:nextNo('RFD'), at:nowISO(), orderId:o.id, m:val('rfM'), amt:-amt, kind:'refund', ref:'', note:'Return: ' + reason, userId:CUR.id});
  o.returns = o.returns || [];
  o.returns.push({at:nowISO(), items:lines.map(x => ({name:x.i.name, vname:x.i.vname, qty:x.q, to:x.c})), refund:amt, reason, by:CUR.username});
  o.log.push({s:o.status, at:nowISO(), by:CUR.username, note:'Customer returned ' + lines.map(x => x.i.name + ' ×' + qtyFmt(x.q)).join(', ') + (amt ? ' · refund ' + omoney(o, amt) : '') + (reason ? ' · ' + reason : '')});
  // the returned items no longer count as sold
  o.retValue = r2((o.retValue || 0) + sum(lines, x => x.q * (x.i.total / x.i.qty)));
  o.retCost = r2((o.retCost || 0) + sum(lines, x => x.q * (x.i.cost || 0)));
  logAct('Customer return', o.no + ' · ' + lines.length + ' item line(s)' + (amt ? ' · refund ' + omoney(o, amt) : ''));
  const ex = checked('rfEx');
  await save(); closeModal2(); toast('Return saved ✔');
  if (ex){
    const n = copyForNew(o);
    n.items = lines.map(x => Object.assign({}, x.i, {id:uid(), qty:x.q, disc:0, total:r2(x.q * x.i.price)})).map(i => { delete i.retQty; return i; });
    n.exchangeOf = o.id; n.notes = 'Exchange for ' + o.no; n.shipFee = DB.settings.defaultShipFee || 0;
    closeModal(); orderForm(null, n);
  } else { orderView(id); refreshBehind(); }
}
async function deleteOrder(id){
  if (!need('deleteOrders')) return;
  const o = orderOf(id);
  const pays = DB.payments.filter(p => p.orderId === id && !p.void);
  if (o.stockOut && !o.retIn) return toast('This order has left the shop. Mark it Returned or Cancelled instead of deleting it.', true);
  if (pays.length) return toast('This order has payments. Reverse them first, or cancel the order instead.', true);
  if (!(await confirmBox(`Delete order ${o.no} (${o.cname})?\n\nThis cannot be undone. Cancelling keeps a record and is usually better.`, {danger:true, ok:'Delete'}))) return;
  if (o.stockOut && o.retIn){ /* returned stock stays where it is */ }
  DB.orders = DB.orders.filter(x => x.id !== id);
  DB.payments = DB.payments.filter(p => p.orderId !== id);
  resetResv();
  logAct('Deleted order', o.no + ' · ' + o.cname + ' · ' + omoney(o, o.total));
  await save(); closeModal(); refresh(); toast('Order deleted');
}

/* ===================== messages to the customer ===================== */
function msgBox(oid, tpl, offer){
  const o = orderOf(oid); if (!o) return;
  const c = o.customerId ? byId('customers', o.customerId) : null;
  const T = DB.settings.msgTemplates || [];
  const t = T.find(x => x.id === tpl) || T.find(x => x.id === ({new:'confirm', pending:'confirm', confirmed:'confirmed', shipped:'shipped', failed:'failed', delivered:'delivered', settled:'delivered'}[o.status])) || T[0] || {text:''};
  const wa = intlPhone((c && c.whatsapp) || o.phone);
  const H = c || {};
  openModal2(`<button class="btn ghost modal-x" data-cancel onclick="closeModal2()">✕</button><h2>${offer ? 'Let the customer know?' : 'Message ' + esc(o.cname || '')}</h2>
    <label class="lbl-col">Message<select id="mbT" onchange="$('mbText').value=fillMsg((DB.settings.msgTemplates.find(x=>x.id===this.value)||{}).text,orderOf('${oid}'))">${T.map(x => `<option value="${esc(x.id)}" ${x.id === t.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    <textarea id="mbText" rows="9" style="margin-top:8px">${esc(fillMsg(t.text, o))}</textarea>
    <div class="msg-btns">
      <button class="btn msg wa" onclick="sendMsg('wa','${esc(wa)}')" ${wa ? '' : 'disabled'}><b>WhatsApp</b><small>${esc(o.phone || 'no number')}</small></button>
      <button class="btn msg fb" onclick="sendMsg('fb',${jsq(H.fb || '')})"><b>Messenger</b><small>${H.fb ? esc(H.fb) : 'copy & open'}</small></button>
      <button class="btn msg ig" onclick="sendMsg('ig',${jsq(H.ig || '')})"><b>Instagram</b><small>${H.ig ? '@' + esc(H.ig) : 'copy & open'}</small></button>
      <button class="btn msg tg" onclick="sendMsg('tg',${jsq(H.telegram || '')},'${esc(intlPhone(o.phone))}')"><b>Telegram</b><small>${H.telegram ? '@' + esc(H.telegram) : 'phone number'}</small></button>
      <button class="btn msg vb" onclick="sendMsg('vb','${esc(intlPhone(o.phone))}')"><b>Viber</b><small>${esc(o.phone || '')}</small></button>
      <button class="btn msg tt" onclick="sendMsg('tt',${jsq(H.tiktok || '')})"><b>TikTok</b><small>copy & open</small></button>
      <button class="btn msg cp" onclick="sendMsg('copy')"><b>📋 Copy</b><small>paste anywhere</small></button>
    </div>
    <p class="small muted">WhatsApp opens with the message already typed. For the other apps the message is copied – just paste it (Ctrl + V) and send.${c ? '' : ''} Edit the ready-made messages in Settings → Messages.</p>
    ${offer ? `<div class="actions"><button class="btn" onclick="closeModal2()">Not now</button></div>` : ''}`, 'wide');
  MSG_O = o;
}
let MSG_O = null;
async function sendMsg(kind, handle, alt){
  const text = val('mbText');
  const o = MSG_O;
  const copy = async () => { try { await navigator.clipboard.writeText(text); } catch(e){ const i = document.createElement('textarea'); i.value = text; document.body.appendChild(i); i.select(); document.execCommand('copy'); i.remove(); } };
  const enc = encodeURIComponent(text);
  if (kind === 'wa'){ if (!handle) return toast('No phone number', true); openUrl('https://wa.me/' + handle + '?text=' + enc); }
  else if (kind === 'fb'){ await copy(); openUrl(handle ? 'https://m.me/' + encodeURIComponent(handle.replace(/^@/, '')) : 'https://www.facebook.com/messages'); toast('Message copied – paste it in Messenger'); }
  else if (kind === 'ig'){ await copy(); openUrl(handle ? 'https://ig.me/m/' + encodeURIComponent(handle.replace(/^@/, '')) : 'https://www.instagram.com/direct/inbox/'); toast('Message copied – paste it in Instagram'); }
  else if (kind === 'tg'){ if (handle) { openUrl('https://t.me/' + encodeURIComponent(handle.replace(/^@/, '')) + '?text=' + enc); } else { await copy(); openUrl('https://t.me/+' + alt); toast('Message copied – paste it in Telegram'); } }
  else if (kind === 'vb'){ await copy(); openUrl('viber://chat?number=%2B' + handle); toast('Message copied – paste it in Viber'); }
  else if (kind === 'tt'){ await copy(); openUrl(handle ? 'https://www.tiktok.com/@' + encodeURIComponent(handle.replace(/^@/, '')) : 'https://www.tiktok.com/messages'); toast('Message copied – paste it in TikTok'); }
  else { await copy(); toast('Message copied ✔'); }
  if (o){ o.msgs = (o.msgs || 0) + 1; o.lastMsgAt = nowISO(); logAct('Message to customer', o.no + ' · ' + ({wa:'WhatsApp', fb:'Messenger', ig:'Instagram', tg:'Telegram', vb:'Viber', tt:'TikTok'}[kind] || 'copied')); save().catch(() => {}); }
  closeModal2();
}

VIEWS.orders = viewOrders;
