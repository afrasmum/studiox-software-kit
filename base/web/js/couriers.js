/* ===================== Couriers: companies, rates, pickups / dispatch lists, delivery status sheets ===================== */
'use strict';

/* the best matching rate for an address, weight and parcel type
   rate rows: {area, type, upto (kg), cost, charge, extraCost, extraCharge}  ('*' or empty = any) */
function courierRate(c, addr, weight, type){
  if (!c || !(c.rates || []).length) return null;
  const places = [addr && addr.city, addr && addr.district, addr && addr.country].filter(Boolean).map(norm);
  const areaScore = a => { const n = norm(a); if (!n || a === '*') return 1; return places.includes(n) ? (norm(addr && addr.city) === n ? 3 : 2) : 0; };
  const typeOk = t => !t || t === '*' || !type || norm(t) === norm(type);
  const rows = c.rates.filter(r => areaScore(r.area) > 0 && typeOk(r.type));
  if (!rows.length) return null;
  const best = Math.max(...rows.map(r => areaScore(r.area) + (r.type && r.type !== '*' && type ? 1 : 0)));
  const cand = sortBy(rows.filter(r => areaScore(r.area) + (r.type && r.type !== '*' && type ? 1 : 0) === best), r => Number(r.upto) || 0);
  const w = Number(weight) || 0;
  let r = cand.find(x => !Number(x.upto) || w <= Number(x.upto));
  let extraKg = 0;
  if (!r){ r = cand[cand.length - 1]; extraKg = Math.ceil(Math.max(0, w - Number(r.upto)) * 10) / 10; extraKg = Math.ceil(extraKg); }
  const cost = r2((Number(r.cost) || 0) + extraKg * (Number(r.extraCost) || 0));
  const charge = r2((Number(r.charge) || 0) + extraKg * (Number(r.extraCharge) || 0));
  return {cost, charge, label:[r.area && r.area !== '*' ? r.area : 'any area', r.type && r.type !== '*' ? r.type : '', r.upto ? 'up to ' + r.upto + ' kg' : '', extraKg ? '+' + extraKg + ' kg' : ''].filter(Boolean).join(', ')};
}

const CF = {tab:'list'};
function viewCouriers(){
  const tabs = tabsBar('couriers', [['list','🚚 Couriers'], ['pickups','📋 Pickups & dispatch lists'], ['perf','📈 Performance']]);
  const t = TABS.couriers;
  let body = '';
  if (t === 'list') body = courierList();
  else if (t === 'pickups') body = pickupList();
  else body = courierPerf();
  main.innerHTML = pageHead('Couriers & Shipping', 'Courier companies, delivery rates, pickups and delivery updates',
    `${can('cod') ? `<button class="btn" onclick="importCourierSheet('status')">⬆ Import delivery statuses</button>` : ''}${can('couriers') ? `<button class="btn primary" onclick="courierForm()">+ Add courier</button>` : ''}`) + tabs + body;
}
function courierStats(c, a, b){
  const os = DB.orders.filter(o => o.courierId === c.id && o.shippedAt && (!a || (o.shippedAt >= a && o.shippedAt <= b)));
  const delivered = os.filter(o => DONE_ST.has(o.status));
  const returned = os.filter(o => o.status === 'returned' || o.status === 'returning');
  const failedAttempts = sum(os, o => (o.log || []).filter(l => l.s === 'failed').length);
  const transit = os.filter(o => TRANSIT_ST.has(o.status));
  const days = delivered.map(o => daysBetween(o.shippedAt, o.deliveredAt)).filter(d => d !== null && d >= 0);
  const codOut = sum(DB.orders.filter(o => o.courierId === c.id && o.pay === 'cod' && DONE_ST.has(o.status)), o => Math.max(0, base(o, codDue(o) - codReceived(o))));
  const overdue = DB.orders.filter(o => o.courierId === c.id && o.pay === 'cod' && o.status === 'delivered' && codDue(o) - codReceived(o) > 0.004 && daysSince(o.deliveredAt) > (Number(DB.settings.settleDays) || 10));
  return {sent:os.length, delivered:delivered.length, returned:returned.length, transit:transit.length, failedAttempts, rate:pct(delivered.length, delivered.length + returned.length),
    avgDays:days.length ? Math.round(sum(days) / days.length * 10) / 10 : null, cost:r2(sum(os, courierCost)), rto:r2(sum(os, o => Number(o.rtoCost) || 0)), codOut, overdue:overdue.length,
    collected:r2(sum(DB.payments.filter(p => !p.void && p.m === 'cod' && (orderOf(p.orderId) || {}).courierId === c.id && (!a || inRange(p.at, a, b))), p => base(orderOf(p.orderId), p.amt)))};
}
function courierList(){
  if (!DB.couriers.length) return `<div class="card empty"><div style="font-size:40px">🚚</div><h3>Add your courier companies</h3><p>Add each courier you use, with its delivery rates and tracking link. Then assign couriers to orders, print labels and check their COD payments.</p>${can('couriers') ? `<button class="btn primary" onclick="courierForm()">+ Add courier</button>` : ''}</div>`;
  return `<div class="sc-grid">${DB.couriers.map(c => { const s = courierStats(c);
    return `<div class="card sc-card ${c.active === false ? 'none' : ''}"><div class="sc-top"><div><h3>${esc(c.name)}</h3><div class="small muted">${esc([c.contact, c.phone].filter(Boolean).join(' · ')) || '&nbsp;'}</div></div>${c.active === false ? '<span class="badge grey">Not used</span>' : ''}</div>
      <div class="sc-stats"><div><b>${s.transit}</b><span>In transit</span></div><div><b>${s.delivered}</b><span>Delivered</span></div><div><b class="${s.rate && s.rate < 80 ? 'red' : ''}">${s.delivered + s.returned ? s.rate + '%' : '—'}</b><span>Success</span></div></div>
      <div class="kv small"><span>COD not paid yet</span><b class="${s.codOut ? 'amber' : ''}">${money(s.codOut)}${s.overdue ? ` <span class="badge red">${s.overdue} overdue</span>` : ''}</b></div>
      <div class="kv small"><span>Rates</span><b>${plural(c.rates.length, 'rate')}</b></div>
      <div class="actions" style="margin-top:auto;justify-content:flex-start">${can('couriers') ? `<button class="btn sm" onclick="courierForm('${c.id}')">Edit & rates</button>` : ''}<button class="btn sm" onclick="OF.cour='${c.id}';OF.st='transit';go('orders')">Parcels</button>${can('cod') ? `<button class="btn sm" onclick="settlementForm(null,'${c.id}')">COD settlement</button>` : ''}</div></div>`; }).join('')}</div>`;
}
function courierForm(id){
  if (!need('couriers')) return;
  const c = id ? byId('couriers', id) : {name:'', contact:'', phone:'', email:'', account:'', trackUrl:'', rates:[], notes:'', active:true};
  CR_RATES = JSON.parse(JSON.stringify(c.rates || []));
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>${id ? 'Edit courier' : 'Add courier'}</h2>
    <div class="form">
      <label>Courier company name *<input id="cfName" value="${esc(c.name)}" placeholder="e.g. Koombiyo, Domex, Pronto, DHL"></label>
      <label>Contact person<input id="cfContact" value="${esc(c.contact || '')}"></label>
      <label>Phone<input id="cfPhone" value="${esc(c.phone || '')}"></label>
      <label>Email<input id="cfEmail" value="${esc(c.email || '')}"></label>
      <label>Our account / customer No.<input id="cfAcc" value="${esc(c.account || '')}"></label>
      <label>Status<select id="cfActive"><option value="1">In use</option><option value="0" ${c.active === false ? 'selected' : ''}>Not used any more</option></select></label>
      <label class="full">Tracking link <span class="hint">Copy the courier's tracking page address and put <b>{tracking}</b> where the tracking number goes, e.g. https://courier.lk/track?no={tracking}</span><input id="cfTrack" value="${esc(c.trackUrl || '')}" placeholder="https://…{tracking}"></label>
      <label class="full">Notes<input id="cfNotes" value="${esc(c.notes || '')}" placeholder="e.g. Pickup every day at 3 pm, pays COD every Friday"></label>
    </div>
    <h3 style="margin-top:18px">💲 Delivery rates</h3>
    <p class="small muted" style="margin-top:-6px">One row per area, parcel type and weight. Use <b>*</b> for "any". <b>You pay</b> = what the courier charges you. <b>Customer pays</b> = the delivery charge added to orders. Extra per kg is added above the weight limit.</p>
    <div id="cfRates"></div>
    <div class="actions" style="justify-content:flex-start"><button class="btn sm" onclick="CR_RATES.push({area:'*',type:'*',upto:1,cost:0,charge:0,extraCost:0,extraCharge:0});crRates()">+ Add rate</button></div>
    <div class="actions">${id && can('couriers') ? `<button class="btn danger left" onclick="deleteCourier('${id}')">Delete</button>` : ''}<button class="btn" onclick="closeModal()">Cancel</button><button class="btn primary" onclick="saveCourier('${id || ''}')">Save</button></div>`, 'wide');
  crRates();
}
let CR_RATES = [];
function crRates(){
  const f = (k, i, t) => `<input ${t ? 'type="number" step="0.01"' : ''} value="${esc(CR_RATES[i][k] ?? '')}" oninput="CR_RATES[${i}].${k}=${t ? '+this.value||0' : 'this.value'}">`;
  $('cfRates').innerHTML = CR_RATES.length ? `<table class="rates"><thead><tr><th>Area (city / district)</th><th>Parcel type</th><th>Up to kg</th><th>You pay</th><th>Customer pays</th><th>Extra kg – you pay</th><th>Extra kg – customer</th><th></th></tr></thead><tbody>
    ${CR_RATES.map((r, i) => `<tr><td>${f('area', i)}</td><td>${f('type', i)}</td><td>${f('upto', i, 1)}</td><td>${f('cost', i, 1)}</td><td>${f('charge', i, 1)}</td><td>${f('extraCost', i, 1)}</td><td>${f('extraCharge', i, 1)}</td><td><button class="btn ghost sm" onclick="CR_RATES.splice(${i},1);crRates()">✕</button></td></tr>`).join('')}</tbody></table>`
    : '<div class="muted small">No rates yet.</div>';
}
async function saveCourier(id){
  const name = val('cfName').trim(); if (!name) return toast('Please enter the courier name', true);
  const c = id ? byId('couriers', id) : {id:uid(), createdAt:todayStr()};
  Object.assign(c, {name, contact:val('cfContact').trim(), phone:val('cfPhone').trim(), email:val('cfEmail').trim(), account:val('cfAcc').trim(), active:val('cfActive') === '1',
    trackUrl:val('cfTrack').trim(), notes:val('cfNotes').trim(), rates:CR_RATES.filter(r => r.area !== '' || r.cost || r.charge)});
  if (!id) DB.couriers.push(c);
  logAct(id ? 'Edited courier' : 'Added courier', name);
  await save(); closeModal(); refresh(); toast('Courier saved ✔');
}
async function deleteCourier(id){
  const c = byId('couriers', id);
  if (DB.orders.some(o => o.courierId === id)) return toast('This courier has orders. Set it to "Not used any more" instead.', true);
  if (!(await confirmBox('Delete courier "' + c.name + '"?', {danger:true, ok:'Delete'}))) return;
  DB.couriers = DB.couriers.filter(x => x.id !== id); logAct('Deleted courier', c.name);
  await save(); closeModal(); refresh();
}

/* ---------- pickups / dispatch lists ---------- */
function pickupList(){
  const list = sortBy(DB.pickups, p => p.date + p.no, true);
  const ready = DB.orders.filter(o => (o.status === 'packed' || o.status === 'ready') && !o.pickupId);
  return `${ready.length && can('couriers') ? `<div class="banner">📦 <span><b>${plural(ready.length, 'parcel')}</b> packed or ready to ship and not on a pickup yet.</span><button class="btn sm primary" onclick="newPickup(DB.orders.filter(o=>(o.status==='packed'||o.status==='ready')&&!o.pickupId).map(o=>o.id))">Create pickup…</button></div>` : ''}
  <div class="card flush"><div class="tablewrap"><table><thead><tr><th>Pickup</th><th>Courier</th><th>Date</th><th class="num">Parcels</th><th class="num">COD total</th><th>Status</th><th></th></tr></thead><tbody>
  ${list.map(p => { const os = p.orderIds.map(orderOf).filter(Boolean);
    return `<tr><td><b>${esc(p.no)}</b>${p.ref ? `<div class="small muted">Courier ref. ${esc(p.ref)}</div>` : ''}</td><td>${esc(courName(p.courierId))}</td><td>${niceDate(p.date)}</td><td class="num">${os.length}</td>
    <td class="num">${money(sum(os, o => base(o, Math.max(0, codDue(o) - codReceived(o)))))}</td><td>${p.status === 'picked' ? '<span class="badge green">Picked up</span>' : p.status === 'cancelled' ? '<span class="badge grey">Cancelled</span>' : '<span class="badge amber">Waiting for pickup</span>'}</td>
    <td class="num"><button class="btn sm" onclick="printHTML(manifestHTML(byId('pickups','${p.id}')))">🖨 Dispatch list</button> <button class="btn sm" onclick="orderDocs('label',byId('pickups','${p.id}').orderIds)">Labels</button>
    ${p.status === 'requested' && can('couriers') ? ` <button class="btn sm primary" onclick="pickedUp('${p.id}')">Picked up ✔</button> <button class="btn sm ghost" onclick="cancelPickup('${p.id}')">Cancel</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="7" class="empty">No pickups yet. Select packed orders in <b>Orders</b> and click <b>Create pickup / dispatch list</b>.</td></tr>'}
  </tbody></table></div></div>`;
}
function newPickup(ids){
  if (!need('couriers')) return;
  const orders = ids.map(orderOf).filter(o => o && !OUT_ST.has(o.status) && o.status !== 'cancelled');
  if (!orders.length) return toast('Choose orders that have not been shipped yet', true);
  const cid = orders.every(o => o.courierId === orders[0].courierId) ? orders[0].courierId : '';
  openModal2(`<button class="btn ghost modal-x" data-cancel onclick="closeModal2()">✕</button><h2>Create pickup – ${plural(orders.length, 'parcel')}</h2>
    <div class="form"><label>Courier *<select id="pkCour"><option value="">— Choose —</option>${DB.couriers.filter(c => c.active !== false).map(c => `<option value="${c.id}" ${c.id === cid ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <label>Pickup / dispatch date<input id="pkDate" type="date" value="${todayStr()}"></label>
      <label>Courier's pickup reference<input id="pkRef" placeholder="If the courier gives one"></label><label>Note<input id="pkNote"></label></div>
    <p class="small muted">${orders.map(o => esc(o.no)).join(', ')}</p>
    <p class="small muted">The orders are marked <b>Ready to ship</b>. When the courier collects them, click <b>Picked up ✔</b> and they become <b>Shipped</b>.</p>
    <div class="actions"><button class="btn" onclick="closeModal2()">Cancel</button><button class="btn primary" onclick="savePickup(${esc(JSON.stringify(orders.map(o => o.id)))})">Create & print dispatch list</button></div>`, 'narrow');
}
async function savePickup(ids){
  const cid = val('pkCour'); if (!cid) return toast('Please choose the courier', true);
  const p = {id:uid(), no:nextNo('PCK'), courierId:cid, date:val('pkDate') || todayStr(), ref:val('pkRef').trim(), note:val('pkNote').trim(), orderIds:ids, status:'requested', at:nowISO(), userId:CUR.id};
  DB.pickups.push(p);
  const c = byId('couriers', cid);
  ids.map(orderOf).forEach(o => { o.courierId = cid; o.pickupId = p.id; o.dispatchDate = p.date; if (!o.shipCost){ const r = courierRate(c, o.addr, Number(o.weight) || 0, o.parcelType); if (r) o.shipCost = r.cost; } if (o.status !== 'ready') setStatus(o, 'ready', 'Pickup ' + p.no); });
  logAct('Pickup created', p.no + ' · ' + c.name + ' · ' + plural(ids.length, 'parcel'));
  await save(); closeModal2(); OF.sel.clear(); refresh(); toast('Pickup ' + p.no + ' created');
  printHTML(manifestHTML(p));
}
async function pickedUp(id){
  const p = byId('pickups', id);
  if (!(await confirmBox(`Mark ${plural(p.orderIds.length, 'parcel')} of ${p.no} as picked up by ${courName(p.courierId)}?\n\nThe orders become Shipped / In transit.`, {ok:'Picked up'}))) return;
  p.status = 'picked'; p.pickedAt = nowISO();
  p.orderIds.map(orderOf).filter(Boolean).forEach(o => { if (!OUT_ST.has(o.status) && o.status !== 'cancelled') setStatus(o, 'shipped', 'Picked up – ' + p.no); });
  await save(); refresh(); toast('Marked as shipped ✔');
}
async function cancelPickup(id){
  const p = byId('pickups', id);
  if (!(await confirmBox('Cancel pickup ' + p.no + '? The orders stay Ready to ship.', {ok:'Cancel pickup', danger:true}))) return;
  p.status = 'cancelled'; p.orderIds.map(orderOf).filter(Boolean).forEach(o => { if (o.pickupId === id) delete o.pickupId; });
  await save(); refresh();
}

/* ---------- courier performance ---------- */
const CPF = {r:'30d'};
function courierPerf(){
  const [a, b] = rangeDates(CPF.r, CPF.from, CPF.to);
  const rows = DB.couriers.map(c => Object.assign({c}, courierStats(c, a, b)));
  return `<div class="card">${rangePicker('CPF', CPF, 'refresh()')}<p class="small muted" style="margin:8px 0 0">Parcels shipped ${rangeLabel(a, b)}. Success = delivered ÷ (delivered + returned).</p></div>
  <div class="card flush"><div class="tablewrap"><table><thead><tr><th>Courier</th><th class="num">Shipped</th><th class="num">Delivered</th><th class="num">In transit</th><th class="num">Returned</th><th class="num">Failed attempts</th><th class="num">Success</th><th class="num">Avg. days</th>${can('viewCost') ? '<th class="num">Courier cost</th><th class="num">Return cost</th>' : ''}<th class="num">COD collected</th><th class="num">COD not paid</th></tr></thead><tbody>
  ${rows.map(r => `<tr><td><b>${esc(r.c.name)}</b></td><td class="num">${r.sent}</td><td class="num">${r.delivered}</td><td class="num">${r.transit}</td><td class="num">${r.returned}</td><td class="num">${r.failedAttempts}</td>
    <td class="num"><b class="${r.rate && r.rate < 80 ? 'red' : 'green'}">${r.delivered + r.returned ? r.rate + '%' : '—'}</b></td><td class="num">${r.avgDays ?? '—'}</td>${can('viewCost') ? `<td class="num">${money(r.cost)}</td><td class="num">${money(r.rto)}</td>` : ''}<td class="num">${money(r.collected)}</td><td class="num ${r.codOut ? 'amber' : ''}">${money(r.codOut)}</td></tr>`).join('') || '<tr><td colspan="12" class="empty">No couriers yet.</td></tr>'}
  </tbody></table></div></div>`;
}

/* ---------- import a courier's Excel / CSV sheet ----------
   kind 'status': update delivery statuses (and tracking / COD codes)
   kind 'cod':    COD payment sheet → a settlement (see cod.js) */
let IMP = null;
async function importCourierSheet(kind, courierId){
  if (!need(kind === 'cod' ? 'cod' : 'couriers')) return;
  if (!DB.couriers.length) return toast('Add the courier first (Couriers → Add courier)', true);
  const f = await pickFile('.xlsx,.xls,.csv,.txt');
  if (!f) return;
  toast('Reading ' + f.name + '…');
  let sheets;
  try { sheets = await readSheetFile(f); } catch(e){ return toast(e.message, true); }
  const sh = sheets.find(s => s.rows.length > 1) || sheets[0];
  if (!sh || sh.rows.length < 2) return toast('No rows were found in this file', true);
  // find the heading row (the first row with several filled cells in the first 10 rows)
  let hr = 0; for (let i = 0; i < Math.min(10, sh.rows.length); i++){ if (sh.rows[i].filter(x => x).length >= 3){ hr = i; break; } }
  IMP = {kind, file:f.name, sheets, si:sheets.indexOf(sh), hr, courierId:courierId || (DB.couriers.find(c => c.active !== false) || DB.couriers[0]).id};
  impMapForm();
}
function impMapForm(){
  const sh = IMP.sheets[IMP.si], H = sh.rows[IMP.hr] || [];
  const c = byId('couriers', IMP.courierId) || {};
  const saved = (c.sheetMap || {})[IMP.kind] || {};
  const g = (k, hints) => saved[k] !== undefined && saved[k] < H.length && norm(H[saved[k]]) === norm(saved[k + 'H']) ? saved[k] : guessCol(H, hints);
  const F = IMP.kind === 'cod'
    ? [['code','COD / reference code',['cod code','cod ref','cod reference','cod no','cod id','reference','ref no','ref']], ['tracking','Tracking / waybill No.',['tracking','waybill','awb','consignment','barcode']], ['order','Our order or package No.',['order','order no','invoice','package','client ref','customer ref']],
       ['amount','Amount collected (COD)',['cod amount','collected','amount','cod','value']], ['fee','Courier fee deducted',['delivery fee','courier fee','charge','fee','delivery charge']], ['net','Net amount paid to you',['net','payable','net amount','balance']]]
    : [['tracking','Tracking / waybill No.',['tracking','waybill','awb','consignment','barcode']], ['code','COD / reference code',['cod code','cod ref','cod reference','cod no','reference','ref no']], ['order','Our order or package No.',['order','order no','invoice','package','client ref','customer ref']],
       ['status','Delivery status',['status','delivery status','current status','state']], ['date','Status date',['date','delivered date','status date','updated']], ['reason','Reason / remark',['reason','remark','remarks','comment','note']], ['fee','Courier charge',['delivery fee','charge','courier fee','fee']]];
  IMP.F = F;
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>${IMP.kind === 'cod' ? 'Import a COD payment sheet' : 'Import delivery statuses'}</h2>
    <p class="muted small">File: <b>${esc(IMP.file)}</b> · ${plural(sh.rows.length - IMP.hr - 1, 'row')}. Tell the program which column holds what – your choices are remembered for this courier.</p>
    <div class="form">
      <label>Courier<select id="imCour" onchange="IMP.courierId=this.value;impMapForm()">${DB.couriers.map(x => `<option value="${x.id}" ${x.id === IMP.courierId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      ${IMP.sheets.length > 1 ? `<label>Sheet<select onchange="IMP.si=+this.value;IMP.hr=0;impMapForm()">${IMP.sheets.map((s, i) => `<option value="${i}" ${i === IMP.si ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}
      <label>Headings are in row<input type="number" min="1" max="20" value="${IMP.hr + 1}" onchange="IMP.hr=Math.max(0,(+this.value||1)-1);impMapForm()"></label>
    </div>
    <h3 style="margin-top:14px">Columns</h3>
    <div class="form">${F.map(([k, l, hints]) => `<label>${esc(l)}${colSelect('im_' + k, H, g(k, hints))}</label>`).join('')}</div>
    <p class="small muted">Rows are matched to orders by the COD code, the tracking number or our order / package number – whichever is in the file.</p>
    <div class="tablewrap" style="max-height:200px;margin-top:8px"><table class="small"><thead><tr>${H.map((h, i) => `<th>${colLetter(i)}: ${esc(h)}</th>`).join('')}</tr></thead><tbody>${sh.rows.slice(IMP.hr + 1, IMP.hr + 6).map(r => `<tr>${H.map((h, i) => `<td>${esc(r[i] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="actions"><button class="btn" onclick="closeModal()">Cancel</button><button class="btn primary" onclick="impNext()">Next →</button></div>`, 'wide');
}
function impCols(){ const m = {}; IMP.F.forEach(([k]) => m[k] = +val('im_' + k)); return m; }
function impMatch(row, m){
  const get = k => m[k] >= 0 ? String(row[m[k]] || '').trim() : '';
  const code = get('code'), tr = get('tracking'), on = get('order');
  const lc = s => s.toLowerCase();
  let o = null, by = '';
  if (code){ o = orderByField('codRef', code); by = 'COD code'; if (!o){ o = orderByField('tracking', code); by = 'tracking No.'; } }
  if (!o && tr){ o = orderByField('tracking', tr); by = 'tracking No.'; }
  if (!o && on){ o = orderByField('no', on) || orderByField('pkg', on); by = 'order No.'; }
  return {o, by:o ? by : '', code, tr, on, get};
}
function impNext(){
  const m = impCols();
  const c = byId('couriers', IMP.courierId);
  const H = IMP.sheets[IMP.si].rows[IMP.hr];
  c.sheetMap = c.sheetMap || {};
  const keep = {}; Object.entries(m).forEach(([k, i]) => { keep[k] = i; keep[k + 'H'] = i >= 0 ? H[i] : ''; });
  c.sheetMap[IMP.kind] = keep;
  if (m.code < 0 && m.tracking < 0 && m.order < 0) return toast('Choose at least one column to find the orders by (COD code, tracking No. or order No.)', true);
  IMP.m = m;
  IMP.rows = IMP.sheets[IMP.si].rows.slice(IMP.hr + 1).filter(r => r.some(x => String(x).trim()));
  if (IMP.kind === 'cod') return codFromSheet();
  if (m.status < 0) return toast('Choose the column with the delivery status', true);
  statusMapForm();
}
/* courier status words → our statuses (remembered per courier) */
function guessStatus(w){
  const s = String(w || '').toLowerCase();
  if (!s) return '';
  if (/(rto|return)/.test(s) && /(complete|received|handed|returned to (the )?(client|shipper|sender|origin|merchant|seller|vendor))/.test(s)) return 'returned';
  if (/\brto\b|return/.test(s)) return 'returning';
  if (/(not|un)\s*-?\s*deliver|fail|attempt|reschedul|no answer|not answer|refus|reject|incorrect|wrong address|closed|unreach|not available/.test(s)) return 'failed';
  if (/deliver(ed|y complete)|completed|received by|handed over to (the )?(customer|consignee)/.test(s)) return 'delivered';
  if (/transit|dispatch|out for|picked|hub|arriv|branch|processing|shipped|on the way|with rider|assigned/.test(s)) return 'shipped';
  return '';
}
function statusMapForm(){
  const m = IMP.m, c = byId('couriers', IMP.courierId);
  const words = uniq(IMP.rows.map(r => String(r[m.status] || '').trim()).filter(Boolean));
  c.statusMap = c.statusMap || {};
  IMP.words = words;
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>What do ${esc(c.name)}'s statuses mean?</h2>
    <p class="muted small">Match each status word in the file to a status in STUDIO X OBM. Choose <b>Ignore</b> to leave those orders as they are. Remembered for next time.</p>
    <table><tbody>${words.map((w, i) => { const cur = c.statusMap[w.toLowerCase()] ?? guessStatus(w);
      return `<tr><td><b>${esc(w)}</b> <span class="small muted">(${IMP.rows.filter(r => String(r[m.status] || '').trim() === w).length})</span></td><td><select id="smw${i}"><option value="">Ignore</option>${['shipped','delivered','failed','returning','returned'].map(s => `<option value="${s}" ${cur === s ? 'selected' : ''}>${ST[s].l}</option>`).join('')}</select></td></tr>`; }).join('')}</tbody></table>
    <div class="actions"><button class="btn" onclick="impMapForm()">← Back</button><button class="btn primary" onclick="statusPreview()">Next →</button></div>`, 'wide');
}
function statusPreview(){
  const m = IMP.m, c = byId('couriers', IMP.courierId);
  IMP.words.forEach((w, i) => c.statusMap[w.toLowerCase()] = val('smw' + i));
  const changes = [], notFound = [], same = [];
  IMP.rows.forEach(r => {
    const x = impMatch(r, m);
    const w = String(r[m.status] || '').trim(), to = c.statusMap[w.toLowerCase()] || '';
    if (!x.o){ notFound.push({code:x.code || x.tr || x.on, w}); return; }
    const o = x.o;
    const extra = {tracking:x.tr, code:x.code, fee:m.fee >= 0 ? toNum(x.get('fee')) : null, date:parseAnyDate(x.get('date')), reason:x.get('reason')};
    if (!to || o.status === to || (to === 'shipped' && OUT_ST.has(o.status)) || o.status === 'settled' || o.status === 'cancelled' || (to === 'delivered' && o.status === 'settled')){ same.push(o); if (extra.tracking && !o.tracking) changes.push({o, to:'', extra}); return; }
    changes.push({o, to, extra, w});
  });
  IMP.changes = changes;
  const real = changes.filter(x => x.to);
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>Check the changes</h2>
    <div class="stats"><div class="stat good"><div class="l">Orders to update</div><div class="n">${real.length}</div></div><div class="stat"><div class="l">Already up to date</div><div class="n">${same.length}</div></div><div class="stat ${notFound.length ? 'warn' : ''}"><div class="l">Not found</div><div class="n">${notFound.length}</div></div></div>
    <div class="tablewrap" style="max-height:300px"><table class="small"><thead><tr><th>Order</th><th>Customer</th><th>Now</th><th>New status</th><th>Courier says</th></tr></thead><tbody>
    ${real.map(x => `<tr><td><b>${esc(x.o.no)}</b></td><td>${esc(x.o.cname)}</td><td>${stBadge(x.o.status)}</td><td>${stBadge(x.to)}</td><td>${esc(x.w)}${x.extra.reason ? ' – ' + esc(x.extra.reason) : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">Nothing to change.</td></tr>'}</tbody></table></div>
    ${notFound.length ? `<details style="margin-top:10px"><summary class="small"><b>${notFound.length}</b> rows did not match any order</summary><div class="small mono" style="max-height:120px;overflow:auto">${notFound.map(n => esc(n.code || '(empty)') + ' – ' + esc(n.w)).join('<br>')}</div></details>` : ''}
    <div class="actions"><button class="btn" onclick="statusMapForm()">← Back</button><button class="btn primary" onclick="statusApply()" ${changes.length ? '' : 'disabled'}>Update ${plural(real.length, 'order')}</button></div>`, 'wide');
}
async function statusApply(){
  let n = 0;
  IMP.changes.forEach(({o, to, extra}) => {
    if (extra.tracking && !o.tracking) o.tracking = extra.tracking;
    if (extra.code && !o.codRef && IMP.m.code >= 0) o.codRef = extra.code;
    if (!o.courierId) o.courierId = IMP.courierId;
    if (extra.fee) o.shipCost = extra.fee;
    if (!to) return;
    const ex = {};
    if (to === 'failed'){ ex.reason = matchReason(extra.reason); o.attempts = (o.attempts || 0) + 1; }
    if (to === 'returning' || to === 'returned'){ o.rtoReason = matchReason(extra.reason); ex.reason = o.rtoReason; }
    setStatus(o, to, 'From ' + courName(IMP.courierId) + ' sheet' + (extra.reason ? ': ' + extra.reason : ''), ex);
    if (to === 'delivered' && extra.date) o.deliveredAt = extra.date;
    n++;
  });
  logAct('Imported delivery statuses', courName(IMP.courierId) + ' · ' + IMP.file + ' · ' + plural(n, 'order'));
  await save(); closeModal(); refresh(); toast(plural(n, 'order') + ' updated ✔');
  IMP = null;
}
function matchReason(t){ const s = String(t || '').toLowerCase(); if (!s) return 'Other'; if (/refus|reject/.test(s)) return REFUSED; if (/answer|respond|unreach|switch/.test(s)) return 'Customer did not answer'; if (/address/.test(s)) return 'Wrong or incomplete address'; if (/later|reschedul|postpone/.test(s)) return 'Customer asked to deliver later'; if (/not (at )?home|not available|closed/.test(s)) return 'Customer not at home'; if (/cancel/.test(s)) return 'Customer cancelled'; return 'Other'; }

VIEWS.couriers = viewCouriers;
