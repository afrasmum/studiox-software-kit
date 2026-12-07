/* ===================== COD & Payments: outstanding COD, courier settlements, payments, problems ===================== */
'use strict';

const CDF = {cour:'', q:''}, PYF = {r:'month', from:'', to:'', m:''};
function codOutstanding(cid){
  return DB.orders.filter(o => o.pay === 'cod' && (DONE_ST.has(o.status)) && (!cid || o.courierId === cid) && codDue(o) - codReceived(o) > 0.004);
}
function codInTransit(cid){ return DB.orders.filter(o => o.pay === 'cod' && TRANSIT_ST.has(o.status) && (!cid || o.courierId === cid)); }
function isOverdue(o){ return o.status === 'delivered' && daysSince(o.deliveredAt) > (Number(DB.settings.settleDays) || 10); }
function codProblems(){
  const out = [];
  DB.settlements.forEach(s => (s.lines || []).forEach(l => {
    if (l.match === 'short') out.push({kind:'Short paid', s, l, o:orderOf(l.orderId), amt:r2(l.expected - l.collected)});
    if (l.match === 'over') out.push({kind:'Paid more than expected', s, l, o:orderOf(l.orderId), amt:r2(l.collected - l.expected)});
    if (l.match === 'unknown') out.push({kind:'Unknown code', s, l, o:null, amt:l.collected});
  }));
  DB.settlements.forEach(s => { if (s.received !== undefined && s.received !== '' && Math.abs(r2(s.received) - r2(s.net)) > 0.004) out.push({kind:'Bank amount differs', s, l:null, o:null, amt:r2(s.received - s.net)}); });
  return out;
}
function viewCOD(){
  const tabs = tabsBar('cod', [['out','⏳ COD not paid yet', can('cod')], ['sets','🧾 Courier settlements', can('cod')], ['pays','💳 All payments', canAny('payments','cod')], ['daily','📅 Daily summary', canAny('payments','cod')], ['issues','⚠️ Problems', can('cod')]]);
  const t = TABS.cod;
  let body = '';
  if (t === 'out') body = codOutTab();
  else if (t === 'sets') body = settlementsTab();
  else if (t === 'pays') body = paymentsTab();
  else if (t === 'daily') body = dailyTab();
  else body = issuesTab();
  main.innerHTML = pageHead('COD & Payments', 'Check that every cash-on-delivery parcel is paid by the courier',
    can('cod') ? `<button class="btn" onclick="importCourierSheet('cod')">⬆ Import COD sheet</button><button class="btn primary" onclick="settlementForm()">+ New COD settlement</button>` : '') + tabs + body;
}
function codOutTab(){
  const all = codOutstanding();
  const per = DB.couriers.map(c => ({c, list:all.filter(o => o.courierId === c.id), transit:codInTransit(c.id)})).filter(x => x.list.length || x.transit.length);
  const noCour = all.filter(o => !o.courierId);
  const list = sortBy(all.filter(o => !CDF.cour || o.courierId === CDF.cour || (CDF.cour === '-' && !o.courierId)).filter(o => !CDF.q || [o.no, o.cname, o.tracking, o.codRef].join(' ').toLowerCase().includes(CDF.q.toLowerCase())), o => o.deliveredAt || '');
  const over = all.filter(isOverdue);
  return `<div class="stats">
      <div class="stat warn"><div class="l">Delivered – courier has not paid</div><div class="n">${money(sum(all, o => base(o, codDue(o) - codReceived(o))))}</div><div class="d">${plural(all.length, 'parcel')}</div></div>
      <div class="stat ${over.length ? 'warn' : ''}"><div class="l">Overdue (more than ${DB.settings.settleDays || 10} days)</div><div class="n">${money(sum(over, o => base(o, codDue(o) - codReceived(o))))}</div><div class="d">${plural(over.length, 'parcel')}</div></div>
      <div class="stat"><div class="l">COD in transit (not delivered yet)</div><div class="n">${money(sum(codInTransit(), o => base(o, codDue(o) - codReceived(o))))}</div><div class="d">${plural(codInTransit().length, 'parcel')}</div></div>
      <div class="stat good"><div class="l">COD received this month</div><div class="n">${money(sum(DB.payments.filter(p => !p.void && p.m === 'cod' && p.at.slice(0, 7) === todayStr().slice(0, 7)), p => base(orderOf(p.orderId), p.amt)))}</div></div></div>
    ${per.length ? `<div class="card"><h3>By courier</h3><table><thead><tr><th>Courier</th><th class="num">Delivered, not paid</th><th class="num">Overdue</th><th class="num">In transit</th><th></th></tr></thead><tbody>
      ${per.map(x => `<tr><td><b>${esc(x.c.name)}</b></td><td class="num">${money(sum(x.list, o => base(o, codDue(o) - codReceived(o))))} <span class="small muted">(${x.list.length})</span></td><td class="num ${x.list.filter(isOverdue).length ? 'red' : ''}">${x.list.filter(isOverdue).length}</td><td class="num">${money(sum(x.transit, o => base(o, codDue(o) - codReceived(o))))} <span class="small muted">(${x.transit.length})</span></td>
        <td class="num"><button class="btn sm" onclick="CDF.cour='${x.c.id}';refresh()">Show</button> <button class="btn sm primary" onclick="settlementForm(null,'${x.c.id}')">Settle</button></td></tr>`).join('')}
      ${noCour.length ? `<tr><td class="muted">No courier</td><td class="num">${money(sum(noCour, o => base(o, codDue(o) - codReceived(o))))}</td><td></td><td></td><td></td></tr>` : ''}</tbody></table></div>` : ''}
    <div class="card"><div class="toolbar">${searchBox('codq', CDF.q, '🔍 Order, customer, tracking or COD code…', 'CDF.q=this.value')}
      <select onchange="CDF.cour=this.value;refresh()"><option value="">All couriers</option>${DB.couriers.map(c => `<option value="${c.id}" ${CDF.cour === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}<option value="-" ${CDF.cour === '-' ? 'selected' : ''}>No courier</option></select>
      <span class="grow"></span>${exportBtns('exportCodOut')}</div></div>
    <div class="card flush"><div class="tablewrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Courier</th><th>Tracking / COD code</th><th>Delivered</th><th class="num">Days</th><th class="num">COD amount</th><th class="num">Received</th><th class="num">Still due</th></tr></thead><tbody>
    ${list.map(o => `<tr class="click" onclick="orderView('${o.id}')"><td><b>${esc(o.no)}</b></td><td>${esc(o.cname)}</td><td>${esc(courName(o.courierId))}</td><td class="mono">${esc(o.tracking || '')}${o.codRef ? '<br>' + esc(o.codRef) : ''}</td><td>${niceDate(o.deliveredAt)}</td>
      <td class="num ${isOverdue(o) ? 'red' : ''}">${daysSince(o.deliveredAt) ?? ''}</td><td class="num">${omoney(o, codDue(o))}</td><td class="num">${codReceived(o) ? omoney(o, codReceived(o)) : ''}</td><td class="num"><b>${omoney(o, codDue(o) - codReceived(o))}</b></td></tr>`).join('') || '<tr><td colspan="9" class="empty">🎉 Every delivered COD parcel has been paid.</td></tr>'}
    </tbody></table></div></div>`;
}
function exportCodOut(fmt){
  const list = codOutstanding();
  const cols = [{l:'Order', v:o => o.no}, {l:'Customer', v:o => o.cname}, {l:'Phone', v:o => o.phone}, {l:'Courier', v:o => courName(o.courierId)}, {l:'Tracking No', v:o => o.tracking}, {l:'COD code', v:o => o.codRef},
    {l:'Delivered', v:o => o.deliveredAt}, {l:'Days', n:1, v:o => daysSince(o.deliveredAt)}, {l:'COD amount', n:1, v:o => codDue(o)}, {l:'Received', n:1, v:o => codReceived(o)}, {l:'Still due', n:1, v:o => r2(codDue(o) - codReceived(o))}];
  reportOut(fmt, 'COD not paid yet', 'Delivered COD parcels the courier has not paid for · ' + niceDate(todayStr()), cols, list);
}
/* one helper for the 4 export buttons on any list */
function reportOut(fmt, title, sub, cols, rows, landscape){
  if (fmt === 'xlsx' || fmt === 'csv') return exportRows(title, cols, rows, fmt);
  const body = tableHTML(cols.map(c => ({l:c.l, n:c.n, k:r => { const v = c.v(r); return c.n && typeof v === 'number' ? fmtN(v) : esc(v ?? ''); }})), rows);
  if (fmt === 'pdf') return exportPDF(title, sub, body, title, landscape !== false);
  printReport(title, sub, body, landscape !== false);
}

/* ---------- settlements ---------- */
function settlementsTab(){
  const list = sortBy(DB.settlements, s => s.date + s.no, true);
  return `<div class="card flush"><div class="tablewrap"><table><thead><tr><th>Settlement</th><th>Courier</th><th>Date</th><th class="num">Parcels</th><th class="num">Expected</th><th class="num">Collected</th><th class="num">Fees</th><th class="num">Net</th><th class="num">Bank received</th><th>Check</th></tr></thead><tbody>
  ${list.map(s => { const bad = (s.lines || []).filter(l => l.match !== 'paid').length; const diff = s.received !== undefined && s.received !== '' ? r2(s.received - s.net) : 0;
    return `<tr class="click" onclick="settlementView('${s.id}')"><td><b>${esc(s.no)}</b>${s.ref ? `<div class="small muted">${esc(s.ref)}</div>` : ''}</td><td>${esc(courName(s.courierId))}</td><td>${niceDate(s.date)}</td><td class="num">${(s.lines || []).length}</td>
      <td class="num">${money(s.expected)}</td><td class="num">${money(s.collected)}</td><td class="num">${money(s.fees)}</td><td class="num"><b>${money(s.net)}</b></td><td class="num">${s.received !== undefined && s.received !== '' ? money(s.received) : '—'}</td>
      <td>${bad || diff ? `<span class="badge red">${bad ? plural(bad, 'problem') : ''}${bad && diff ? ' · ' : ''}${diff ? 'bank ' + money(diff) : ''}</span>` : '<span class="badge green">✔ All match</span>'}</td></tr>`; }).join('') || '<tr><td colspan="10" class="empty">No settlements yet. When a courier pays you for COD parcels, record it with <b>+ New COD settlement</b> or <b>Import COD sheet</b>.</td></tr>'}
  </tbody></table></div></div>`;
}
let SF = null;
const MATCH = {paid:['✅ Paid','green'], short:['⚠️ Short paid','amber'], over:['↑ Paid more','violet'], unknown:['❓ Unknown code','red'], dup:['🔁 Already paid','red'], none:['— Not paid','grey']};
function settlementForm(id, courierId, lines, meta){
  if (!need('cod')) return;
  if (!DB.couriers.length) return toast('Add the courier first (Couriers → Add courier)', true);
  const s = id ? byId('settlements', id) : null;
  SF = {id:id || '', courierId:courierId || (s && s.courierId) || (DB.couriers.find(c => c.active !== false) || DB.couriers[0]).id, lines:lines || (s ? JSON.parse(JSON.stringify(s.lines)) : []), meta:meta || {}};
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>${s ? 'Settlement ' + esc(s.no) : 'New COD settlement'}</h2>
    <p class="muted small">A settlement is one payment from a courier for the COD parcels they delivered. Enter each parcel with the <b>courier's COD code</b> (or tracking / order No.) and the amount they collected – the program matches it to your order and checks the amount.</p>
    <div class="form three">
      <label>Courier<select id="sfCour" onchange="SF.courierId=this.value;sfMatchAll();sfDraw()">${DB.couriers.map(c => `<option value="${c.id}" ${c.id === SF.courierId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <label>Settlement date<input id="sfDate" type="date" value="${esc((s && s.date) || SF.meta.date || todayStr())}"></label>
      <label>Courier's settlement / invoice ref.<input id="sfRef" value="${esc((s && s.ref) || SF.meta.ref || '')}"></label>
      <label>Bank transfer ref.<input id="sfBank" value="${esc((s && s.bankRef) || '')}"></label>
      <label>Amount received in the bank <span class="hint">Leave empty if not known yet</span><input id="sfRecv" type="number" step="0.01" value="${s && s.received !== undefined ? s.received : ''}" oninput="sfDraw()"></label>
      <label>Note<input id="sfNote" value="${esc((s && s.note) || SF.meta.note || '')}"></label>
    </div>
    <div class="toolbar" style="margin-top:12px"><input id="sfAdd" class="grow" placeholder="Type or scan a COD code / tracking No. / order No. and press Enter" onkeydown="if(event.key==='Enter'){sfAddCode(this.value);this.value=''}">
      <button class="btn" onclick="sfAddOutstanding()">+ Add all delivered unpaid parcels</button></div>
    <div id="sfLines"></div>
    <div class="actions">${s ? `<button class="btn danger left" onclick="deleteSettlement('${s.id}')">Delete settlement</button>` : ''}<button class="btn" onclick="closeModal()">Cancel</button><button class="btn primary" onclick="saveSettlement()">${s ? 'Save changes' : 'Save settlement'}</button></div>`, 'xwide');
  sfMatchAll(); sfDraw();
  setTimeout(() => $('sfAdd') && $('sfAdd').focus(), 60);
}
function sfFind(code){
  const q = String(code || '').trim().toLowerCase(); if (!q) return null;
  return orderByField('codRef', q) || orderByField('tracking', q) || orderByField('no', q) || orderByField('pkg', q);
}
function sfMatch(l){
  const o = l.orderId ? orderOf(l.orderId) : sfFind(l.code);
  l.orderId = o ? o.id : null;
  if (!o){ l.match = 'unknown'; l.expected = 0; return l; }
  // what this courier still owes for the order (not counting this settlement's own payment)
  const own = SF && SF.id ? sum(DB.payments.filter(p => p.settlementId === SF.id && p.orderId === o.id && !p.void), p => base(o, p.amt)) : 0;
  const still = r2(base(o, codDue(o)) - (base(o, codReceived(o)) - own));
  l.expected = Math.max(0, still);
  const c = r2(l.collected || 0);
  if (still <= 0.004 && c > 0) l.match = 'dup';
  else if (c <= 0.004 && (o.status === 'returned' || o.status === 'returning')) l.match = 'paid';   // a returned parcel with only a return charge
  else if (Math.abs(c - still) <= 0.01) l.match = 'paid';
  else if (c < still) l.match = c > 0 ? 'short' : 'none';
  else l.match = 'over';
  return l;
}
function sfMatchAll(){ SF.lines.forEach(sfMatch); }
function sfAddCode(code){
  code = String(code || '').trim(); if (!code) return;
  const o = sfFind(code);
  if (o && SF.lines.some(l => l.orderId === o.id)) return toast(o.no + ' is already in this settlement', true);
  const l = sfMatch({code, orderId:o ? o.id : null, collected:0, fee:0});
  if (o) l.collected = l.expected;
  sfMatch(l);
  SF.lines.push(l); sfDraw();
  if (!o) toast('No order has the code "' + code + '" – it is kept as Unknown', true);
}
function sfAddOutstanding(){
  const have = new Set(SF.lines.map(l => l.orderId));
  const add = codOutstanding(SF.courierId).filter(o => !have.has(o.id));
  if (!add.length) return toast('No delivered unpaid parcels for ' + courName(SF.courierId));
  add.forEach(o => { const l = sfMatch({code:o.codRef || o.tracking || o.no, orderId:o.id, collected:0, fee:0}); l.collected = l.expected; sfMatch(l); SF.lines.push(l); });
  sfDraw(); toast(plural(add.length, 'parcel') + ' added – change the amounts the courier actually paid');
}
function sfTotals(){
  const L = SF.lines;
  return {expected:r2(sum(L, l => l.expected)), collected:r2(sum(L, l => l.collected)), fees:r2(sum(L, l => l.fee)), net:r2(sum(L, l => (l.collected || 0) - (l.fee || 0)))};
}
function sfDraw(){
  const box = $('sfLines'); if (!box) return;
  const t = sfTotals();
  const recv = val('sfRecv');
  const counts = {}; SF.lines.forEach(l => counts[l.match] = (counts[l.match] || 0) + 1);
  const notIn = codOutstanding(SF.courierId).filter(o => !SF.lines.some(l => l.orderId === o.id));
  box.innerHTML = `<div class="chips" style="margin:10px 0">${Object.entries(counts).map(([k, n]) => `<span class="badge ${MATCH[k][1]}">${MATCH[k][0]}: ${n}</span>`).join(' ')}</div>
    <div class="tablewrap" style="max-height:340px"><table class="small"><thead><tr><th>COD code / tracking / order</th><th>Order</th><th>Customer</th><th class="num">Expected</th><th style="width:120px">Collected</th><th style="width:100px">Fee</th><th class="num">Net</th><th>Check</th><th></th></tr></thead><tbody>
    ${SF.lines.map((l, i) => { const o = orderOf(l.orderId);
      return `<tr><td class="mono">${esc(l.code || '')}</td><td>${o ? `<a href="#" onclick="event.preventDefault();orderView('${o.id}')">${esc(o.no)}</a> ${stBadge(o.status)}` : '<span class="red">Not found</span>'}</td><td>${o ? esc(o.cname) : ''}</td>
      <td class="num">${o ? fmtN(l.expected) : ''}</td><td><input class="numin" type="number" step="0.01" value="${l.collected || 0}" onchange="SF.lines[${i}].collected=+this.value||0;sfMatch(SF.lines[${i}]);sfDraw()"></td>
      <td><input class="numin" type="number" step="0.01" value="${l.fee || 0}" onchange="SF.lines[${i}].fee=+this.value||0;sfDraw()"></td><td class="num">${fmtN((l.collected || 0) - (l.fee || 0))}</td>
      <td><span class="badge ${MATCH[l.match][1]}">${MATCH[l.match][0]}${l.match === 'short' ? ' ' + fmtN(l.expected - l.collected) : l.match === 'over' ? ' ' + fmtN(l.collected - l.expected) : ''}</span></td>
      <td><button class="btn ghost sm" onclick="SF.lines.splice(${i},1);sfDraw()">✕</button></td></tr>`; }).join('') || '<tr><td colspan="9" class="empty">No parcels yet – type or scan the codes above, add all delivered unpaid parcels, or import the courier\'s COD sheet.</td></tr>'}
    </tbody><tfoot><tr><td colspan="3">${plural(SF.lines.length, 'parcel')}</td><td class="num">${fmtN(t.expected)}</td><td class="num">${fmtN(t.collected)}</td><td class="num">${fmtN(t.fees)}</td><td class="num">${fmtN(t.net)}</td><td colspan="2"></td></tr></tfoot></table></div>
    <div class="grid2" style="margin-top:10px"><div>${recv !== '' ? (Math.abs(toNum(recv) - t.net) <= 0.01 ? `<div class="infobox good">✔ The bank amount matches the net total (${money(t.net)}).</div>` : `<div class="infobox bad">The bank received ${money(toNum(recv))} but the net total is ${money(t.net)} – a difference of <b>${money(toNum(recv) - t.net)}</b>.</div>`) : ''}</div>
      <div>${notIn.length ? `<div class="infobox warn small">❌ <b>${plural(notIn.length, 'delivered parcel')}</b> of ${esc(courName(SF.courierId))} (${money(sum(notIn, o => base(o, codDue(o) - codReceived(o))))}) ${notIn.length === 1 ? 'is' : 'are'} not in this settlement – <b>not received yet</b>: ${notIn.slice(0, 12).map(o => esc(o.no)).join(', ')}${notIn.length > 12 ? '…' : ''}</div>` : ''}</div></div>`;
}
async function saveSettlement(){
  if (!SF.lines.length) return toast('Add at least one parcel', true);
  sfMatchAll();
  const t = sfTotals();
  const unknown = SF.lines.filter(l => l.match === 'unknown').length, dup = SF.lines.filter(l => l.match === 'dup').length;
  if ((unknown || dup) && !(await confirmBox(`${unknown ? plural(unknown, 'code') + ' did not match any order' : ''}${unknown && dup ? ' and ' : ''}${dup ? plural(dup, 'order is', 'orders are') + ' already fully paid' : ''}. They are saved in the settlement so you can follow them up, but no payment is recorded for them. Save?`, {ok:'Save'}))) return;
  const s = SF.id ? byId('settlements', SF.id) : {id:uid(), no:nextNo('SET'), at:nowISO(), userId:CUR.id};
  // remove the payments made by this settlement before (when editing) and put the orders back
  if (SF.id) DB.payments.filter(p => p.settlementId === s.id && !p.void).forEach(p => { p.void = true; p.voidReason = 'Settlement edited'; p.voidAt = nowISO(); });
  const recv = val('sfRecv');
  Object.assign(s, {courierId:SF.courierId, date:val('sfDate') || todayStr(), ref:val('sfRef').trim(), bankRef:val('sfBank').trim(), note:val('sfNote').trim(),
    received:recv === '' ? undefined : r2(toNum(recv)), lines:SF.lines.map(l => ({code:l.code, orderId:l.orderId, collected:r2(l.collected), fee:r2(l.fee), expected:r2(l.expected), match:l.match})), expected:t.expected, collected:t.collected, fees:t.fees, net:t.net});
  if (!SF.id) DB.settlements.push(s);
  let paidN = 0;
  s.lines.forEach(l => {
    const o = orderOf(l.orderId); if (!o) return;
    if (l.code && !o.codRef && l.code.toLowerCase() !== (o.tracking || '').toLowerCase() && l.code.toLowerCase() !== o.no.toLowerCase()) o.codRef = l.code;
    if (!o.courierId) o.courierId = s.courierId;
    if (l.fee > 0){ if (o.status === 'returned' || o.status === 'returning') o.rtoCost = l.fee; else o.shipCost = l.fee; }
    if (l.match !== 'dup' && l.collected > 0){
      DB.payments.push({id:uid(), no:nextNo('PAY'), at:s.date + 'T12:00:00', orderId:o.id, m:'cod', amt:r2(l.collected / oRate(o)), ref:s.ref || s.no, settlementId:s.id, note:'COD from ' + courName(s.courierId), userId:CUR.id});
      paidN++;
    }
    if (o.status === 'delivered' && orderBalance(o) <= 0.004) setStatus(o, 'settled', 'COD settlement ' + s.no);
    if (o.status === 'settled' && orderBalance(o) > 0.004) setStatus(o, 'delivered', 'Settlement ' + s.no + ' changed');
  });
  logAct(SF.id ? 'Edited COD settlement' : 'COD settlement', s.no + ' · ' + courName(s.courierId) + ' · ' + plural(s.lines.length, 'parcel') + ' · net ' + money(s.net));
  await save(); closeModal(); SF = null; TABS.cod = 'sets'; go('cod'); toast('Settlement ' + s.no + ' saved – ' + plural(paidN, 'payment') + ' recorded ✔');
}
function settlementView(id){
  const s = byId('settlements', id);
  const H = `<div class="stats"><div class="stat"><div class="l">Expected</div><div class="n">${money(s.expected)}</div></div><div class="stat"><div class="l">Collected</div><div class="n">${money(s.collected)}</div></div><div class="stat"><div class="l">Fees</div><div class="n">${money(s.fees)}</div></div><div class="stat good"><div class="l">Net</div><div class="n">${money(s.net)}</div></div><div class="stat"><div class="l">Bank received</div><div class="n">${s.received !== undefined ? money(s.received) : '—'}</div></div></div>`;
  const rows = (s.lines || []).map(l => { const o = orderOf(l.orderId); return `<tr><td class="mono">${esc(l.code)}</td><td>${o ? esc(o.no) : '<span class="red">Not found</span>'}</td><td>${o ? esc(o.cname) : ''}</td><td class="num">${fmtN(l.expected)}</td><td class="num">${fmtN(l.collected)}</td><td class="num">${fmtN(l.fee)}</td><td class="num">${fmtN(l.collected - l.fee)}</td><td><span class="badge ${MATCH[l.match][1]}">${MATCH[l.match][0]}</span></td></tr>`; }).join('');
  const table = `<table class="small"><thead><tr><th>Code</th><th>Order</th><th>Customer</th><th class="num">Expected</th><th class="num">Collected</th><th class="num">Fee</th><th class="num">Net</th><th>Check</th></tr></thead><tbody>${rows}</tbody></table>`;
  SV_DOC = {title:'COD settlement ' + s.no, sub:courName(s.courierId) + ' · ' + niceDate(s.date) + (s.ref ? ' · ref. ' + s.ref : ''), body:H.replace(/class="stats"/, 'class="kpis"').replace(/class="stat[^"]*"/g, 'class="kpi"') + table};
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>${esc(s.no)} – ${esc(courName(s.courierId))}</h2>
    <p class="muted small">${niceDate(s.date)}${s.ref ? ' · Courier ref. ' + esc(s.ref) : ''}${s.bankRef ? ' · Bank ref. ' + esc(s.bankRef) : ''}${s.note ? ' · ' + esc(s.note) : ''} · by ${esc(userName(s.userId))}</p>${H}
    <div class="tablewrap" style="max-height:380px">${table}</div>
    <div class="actions">${can('export') ? `<button class="btn" onclick="exportPDF(SV_DOC.title,SV_DOC.sub,SV_DOC.body,SV_DOC.title,true)">📄 PDF</button>` : ''}<button class="btn" onclick="printReport(SV_DOC.title,SV_DOC.sub,SV_DOC.body,true)">🖨 Print</button>${can('cod') ? `<button class="btn" onclick="settlementForm('${s.id}')">✏️ Edit</button>` : ''}<button class="btn primary" onclick="closeModal()">Close</button></div>`, 'xwide');
}
let SV_DOC = null;
async function deleteSettlement(id){
  const s = byId('settlements', id);
  if (!(await confirmBox(`Delete settlement ${s.no}?\n\nIts COD payments are reversed and the orders show as not paid again.`, {danger:true, ok:'Delete', typeWord:'DELETE'}))) return;
  DB.payments.filter(p => p.settlementId === id && !p.void).forEach(p => { p.void = true; p.voidReason = 'Settlement ' + s.no + ' deleted'; p.voidAt = nowISO(); });
  (s.lines || []).forEach(l => { const o = orderOf(l.orderId); if (o && o.status === 'settled' && orderBalance(o) > 0.004) setStatus(o, 'delivered', 'Settlement ' + s.no + ' deleted'); });
  DB.settlements = DB.settlements.filter(x => x.id !== id);
  logAct('Deleted COD settlement', s.no);
  await save(); closeModal(); refresh(); toast('Settlement deleted');
}
/* the courier's COD sheet, after the columns were chosen (couriers.js) */
function codFromSheet(){
  const m = IMP.m;
  if (m.amount < 0 && m.net < 0) return toast('Choose the column with the amount collected (or the net amount)', true);
  const lines = [];
  IMP.rows.forEach(r => {
    const x = impMatch(r, m);
    const code = x.code || x.tr || x.on; if (!code) return;
    const fee = m.fee >= 0 ? toNum(x.get('fee')) : 0;
    let col = m.amount >= 0 ? toNum(x.get('amount')) : toNum(x.get('net')) + fee;
    lines.push({code, orderId:x.o ? x.o.id : null, collected:r2(col), fee:r2(fee)});
  });
  const merged = [];   // the same parcel twice in a sheet: add the amounts together
  lines.forEach(l => { const ex = l.orderId && merged.find(y => y.orderId === l.orderId); if (ex){ ex.collected = r2(ex.collected + l.collected); ex.fee = r2(ex.fee + l.fee); } else merged.push(l); });
  const meta = {note:'Imported from ' + IMP.file};
  const cid = IMP.courierId;
  IMP = null;
  closeModal();
  settlementForm(null, cid, merged, meta);
}

/* ---------- payments ---------- */
function paymentsTab(){
  const [a, b] = rangeDates(PYF.r, PYF.from, PYF.to);
  const list = sortBy(DB.payments.filter(p => inRange(p.at, a, b) && (!PYF.m || p.m === PYF.m)), p => p.at, true);
  const live = list.filter(p => !p.void);
  const pg = pageSlice('pays', list, 100);
  return `<div class="card"><div class="toolbar">${rangePicker('PYF', PYF, 'refresh()').replace('<div class="toolbar">', '').replace(/<\/div>$/, '')}
      <select onchange="PYF.m=this.value;refresh()"><option value="">All methods</option>${Object.entries(PAY_METHODS).map(([k, l]) => `<option value="${k}" ${PYF.m === k ? 'selected' : ''}>${l}</option>`).join('')}</select><span class="grow"></span>${exportBtns('exportPays')}</div></div>
    <div class="stats"><div class="stat good"><div class="l">Received</div><div class="n">${money(sum(live.filter(p => p.amt > 0), p => base(orderOf(p.orderId), p.amt)))}</div><div class="d">${live.filter(p => p.amt > 0).length} payments</div></div>
      <div class="stat warn"><div class="l">Refunded</div><div class="n">${money(-sum(live.filter(p => p.amt < 0), p => base(orderOf(p.orderId), p.amt)))}</div></div>
      <div class="stat"><div class="l">Gateway & bank fees</div><div class="n">${money(sum(live, p => Number(p.fee) || 0))}</div></div>
      <div class="stat"><div class="l">Reversed</div><div class="n">${list.filter(p => p.void).length}</div></div></div>
    <div class="card flush"><div class="tablewrap"><table><thead><tr><th>Date</th><th>No.</th><th>Order</th><th>Customer</th><th>Method</th><th>Reference</th><th class="num">Amount</th><th></th></tr></thead><tbody>
    ${pg.rows.map(p => { const o = orderOf(p.orderId); return `<tr class="${p.void ? 'void' : ''}"><td>${niceDate(p.at)}</td><td class="mono">${esc(p.no)}</td><td>${o ? `<a href="#" onclick="event.preventDefault();orderView('${o.id}')">${esc(o.no)}</a>` : '—'}</td><td>${o ? esc(o.cname) : ''}</td>
      <td>${p.amt < 0 ? '<span class="badge red">Refund</span> ' : ''}${esc(payLabel(p.m))}${p.void ? ' <span class="badge grey">Reversed</span>' : ''}</td><td class="small">${esc(p.ref || '')}${p.settlementId ? ' <span class="muted">(' + esc((byId('settlements', p.settlementId) || {}).no || '') + ')</span>' : ''}</td>
      <td class="num"><b>${o ? omoney(o, p.amt) : money(p.amt)}</b></td><td class="num">${p.proof ? `<img class="thumb click" src="${imgURL(p.proof)}" onclick="showImage('${p.proof}')">` : ''}${!p.void && !p.settlementId && can('payments') ? `<button class="btn ghost sm" title="Reverse" onclick="reversePay('${p.id}')">↶</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="8" class="empty">No payments in this period.</td></tr>'}
    </tbody></table></div>${pg.bar}</div>`;
}
function exportPays(fmt){
  const [a, b] = rangeDates(PYF.r, PYF.from, PYF.to);
  const list = sortBy(DB.payments.filter(p => inRange(p.at, a, b) && (!PYF.m || p.m === PYF.m)), p => p.at);
  reportOut(fmt, 'Payments', rangeLabel(a, b), [{l:'Date', v:p => p.at.slice(0, 10)}, {l:'No', v:p => p.no}, {l:'Order', v:p => (orderOf(p.orderId) || {}).no}, {l:'Customer', v:p => (orderOf(p.orderId) || {}).cname},
    {l:'Method', v:p => payLabel(p.m)}, {l:'Type', v:p => p.void ? 'Reversed' : p.amt < 0 ? 'Refund' : 'Payment'}, {l:'Reference', v:p => p.ref}, {l:'Amount', n:1, v:p => p.amt}, {l:'Fee', n:1, v:p => p.fee || 0}], list);
}
function dailyTab(){
  const [a, b] = rangeDates(PYF.r, PYF.from, PYF.to);
  const live = DB.payments.filter(p => !p.void && inRange(p.at, a, b));
  const days = groupBy(live, p => dayOf(p.at));
  const ms = Object.keys(PAY_METHODS);
  const rows = Object.keys(days).sort().reverse().map(d => { const r = {d}; ms.forEach(m => r[m] = r2(sum(days[d].filter(p => p.m === m), p => base(orderOf(p.orderId), p.amt)))); r.total = r2(sum(ms, m => r[m])); r.n = days[d].length; return r; });
  DAILY_ROWS = rows;
  return `<div class="card"><div class="toolbar">${rangePicker('PYF', PYF, 'refresh()').replace('<div class="toolbar">', '').replace(/<\/div>$/, '')}<span class="grow"></span>${exportBtns('exportDaily')}</div></div>
    <div class="card flush"><div class="tablewrap"><table><thead><tr><th>Date</th><th class="num">Payments</th>${ms.map(m => `<th class="num">${esc(PAY_METHODS[m])}</th>`).join('')}<th class="num">Total</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td>${niceDate(r.d)}</td><td class="num">${r.n}</td>${ms.map(m => `<td class="num">${r[m] ? fmtN(r[m]) : ''}</td>`).join('')}<td class="num"><b>${money(r.total)}</b></td></tr>`).join('') || `<tr><td colspan="${ms.length + 3}" class="empty">No payments in this period.</td></tr>`}</tbody>
    <tfoot><tr><td>Total</td><td class="num">${sum(rows, r => r.n)}</td>${ms.map(m => `<td class="num">${fmtN(sum(rows, r => r[m]))}</td>`).join('')}<td class="num">${money(sum(rows, r => r.total))}</td></tr></tfoot></table></div></div>`;
}
let DAILY_ROWS = [];
function exportDaily(fmt){
  const [a, b] = rangeDates(PYF.r, PYF.from, PYF.to);
  reportOut(fmt, 'Daily payment summary', rangeLabel(a, b), [{l:'Date', v:r => r.d}, {l:'Payments', n:1, v:r => r.n}, ...Object.keys(PAY_METHODS).map(m => ({l:PAY_METHODS[m], n:1, v:r => r[m]})), {l:'Total', n:1, v:r => r.total}], DAILY_ROWS);
}
function issuesTab(){
  const pr = codProblems();
  const refundDue = DB.orders.filter(o => o.status === 'cancelled' && orderPaid(o) > 0.004);
  const overpaid = DB.orders.filter(o => o.status !== 'cancelled' && orderPaid(o) - o.total > 0.004);
  const overdue = codOutstanding().filter(isOverdue);
  return `<div class="card"><h3>⚠️ COD payment problems</h3><p class="small muted">Parcels a courier paid less or more for than expected, codes that did not match any order, and bank amounts that differ from the settlement.</p>
    <table><thead><tr><th>Problem</th><th>Settlement</th><th>Order / code</th><th class="num">Amount</th></tr></thead><tbody>
    ${pr.map(x => `<tr class="click" onclick="settlementView('${x.s.id}')"><td><b>${esc(x.kind)}</b></td><td>${esc(x.s.no)} · ${esc(courName(x.s.courierId))}</td><td>${x.o ? esc(x.o.no + ' – ' + x.o.cname) : x.l ? '<span class="mono">' + esc(x.l.code) + '</span>' : ''}</td><td class="num">${money(x.amt)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No problems found ✔</td></tr>'}</tbody></table></div>
    <div class="card"><h3>⏰ Overdue COD (delivered more than ${DB.settings.settleDays || 10} days ago, not paid)</h3><table><tbody>
    ${overdue.map(o => `<tr class="click" onclick="orderView('${o.id}')"><td><b>${esc(o.no)}</b></td><td>${esc(o.cname)}</td><td>${esc(courName(o.courierId))}</td><td>${niceDate(o.deliveredAt)} (${daysSince(o.deliveredAt)} days)</td><td class="num">${omoney(o, codDue(o) - codReceived(o))}</td></tr>`).join('') || '<tr><td class="empty">Nothing overdue ✔</td></tr>'}</tbody></table></div>
    <div class="card"><h3>💸 Refunds due & overpaid orders</h3><table><tbody>
    ${[...refundDue.map(o => [o, 'Cancelled but paid', orderPaid(o)]), ...overpaid.map(o => [o, 'Paid more than the total', orderPaid(o) - o.total])].map(([o, k, a]) => `<tr class="click" onclick="orderView('${o.id}')"><td><b>${esc(o.no)}</b></td><td>${esc(o.cname)}</td><td>${k}</td><td class="num">${omoney(o, a)}</td></tr>`).join('') || '<tr><td class="empty">Nothing to refund ✔</td></tr>'}</tbody></table></div>`;
}

VIEWS.cod = viewCOD;
