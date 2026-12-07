/* ===================== Reports: sales, profit & loss, products, delivery, couriers, COD, customers, stock, expenses ===================== */
'use strict';

const RF = {r:'month', from:'', to:''};
const REPORTS = [
  ['sales','📈 Sales overview','reports'], ['pl','💰 Profit & loss','accounting'], ['products','🏆 Best & slow sellers','reports'], ['delivery','🚚 Delivery & returns','reports'],
  ['couriers','📦 Courier performance','reports'], ['cod','💵 COD & settlements','reports'], ['customers','👥 Customers','reports'], ['stock','📊 Stock value','accounting'], ['expenses','💸 Expenses','accounting']
];
/* orders that count: placed in the period (not cancelled) and delivered in the period */
function placedIn(a, b){ return DB.orders.filter(o => o.status !== 'cancelled' && inRange(o.at, a, b)); }
function deliveredIn(a, b){ return DB.orders.filter(o => DONE_ST.has(o.status) && o.deliveredAt && inRange(o.deliveredAt, a, b)); }
function goodsValue(o){ return base(o, (o.subtotal || 0) - (o.disc || 0) - (o.retValue || 0)); }       // products sold, after discounts and customer returns
function chargesValue(o){ return base(o, (Number(o.shipFee) || 0) + orderExtras(o)); }                   // delivery and other charges paid by the customer
function netCost(o){ return r2(orderCost(o) - (o.retCost || 0)); }
function buckets(a, b){
  const days = daysBetween(a, b) + 1;
  if (days <= 62){ const out = []; for (let d = a; d <= b; d = addDays(d, 1)) out.push({k:d, label:shortDate(d), test:x => x === d}); return out; }
  const out = []; let m = a.slice(0, 7);
  while (m <= b.slice(0, 7)){ const mm = m; out.push({k:mm, label:monthName(mm), test:x => x.slice(0, 7) === mm}); const [y, mo] = m.split('-').map(Number); m = mo === 12 ? (y + 1) + '-01' : y + '-' + pad(mo + 1); }
  return out;
}
/* report period; "All time" starts at the first record instead of the year 2000 */
function firstDataDate(){
  let f = '';
  const see = d => { if (d && (!f || d < f)) f = d.slice(0, 10); };
  DB.orders.forEach(o => see(o.at)); DB.expenses.forEach(e => see(e.date)); DB.payments.forEach(p => see(p.date || p.at));
  return f;
}
function repRange(){
  let [a, b] = rangeDates(RF.r, RF.from, RF.to);
  if (RF.r === 'all'){ const f = firstDataDate(); if (f && f > a) a = f > b ? b : f; }
  return [a, b];
}
/* put each record into its bucket once (fast for long lists): returns one list per bucket */
function bucketize(bk, list, dateOf){
  const month = bk.length && bk[0].k.length === 7;
  const pos = new Map(bk.map((x, i) => [x.k, i]));
  const out = bk.map(() => []);
  list.forEach(r => { const d = dateOf(r); if (!d) return; const i = pos.get(month ? d.slice(0, 7) : d.slice(0, 10)); if (i !== undefined) out[i].push(r); });
  return out;
}
function viewReports(){
  const vis = REPORTS.filter(r => can(r[2]));
  if (!vis.find(r => r[0] === TABS.reports)) TABS.reports = vis.length ? vis[0][0] : null;
  const t = TABS.reports;
  const [a, b] = repRange();
  const R = t ? buildReport(t, a, b) : null;
  CUR_REPORT = R;
  main.innerHTML = pageHead('Reports', R ? esc(R.title) + ' · ' + rangeLabel(a, b) : '') +
    `<div class="rep-layout"><div class="rep-nav">${vis.map(([k, l]) => `<button class="${k === t ? 'on' : ''}" onclick="TABS.reports='${k}';refresh()">${l}</button>`).join('')}</div>
    <div class="rep-body">${R ? `<div class="card"><div class="toolbar">${R.noRange ? '<span class="muted">As of today</span>' : rangePicker('RF', RF, 'refresh()').replace('<div class="toolbar">', '').replace(/<\/div>$/, '')}<span class="grow"></span>${exportBtns('reportExport')}</div></div>
      <div class="report">${repHTML(R, false)}</div>` : '<div class="card empty">You do not have permission to see reports.</div>'}</div></div>`;
}
let CUR_REPORT = null;
function repHTML(R, doc){
  const kp = (R.kpis || []).map(k => `<div class="kpi"><div class="l">${esc(k[0])}</div><div class="n ${String(k[1]).length > 14 ? 'long' : ''} ${k[3] || ''}">${k[1]}</div>${k[2] ? `<div class="d">${k[2]}</div>` : ''}</div>`).join('');
  return `${kp ? `<div class="kpis">${kp}</div>` : ''}${(R.sections || []).map(s => `<div class="section">${s.title ? `<h2>${esc(s.title)}</h2>` : ''}${s.note ? `<p class="muted small">${s.note}</p>` : ''}${s.html || ''}${s.table ? tableHTML(s.table.cols.map(c => ({l:c.l, n:c.n, k:r => { const v = c.v(r); return c.html ? c.html(r) : c.n && typeof v === 'number' ? (c.int ? qtyFmt(v) : fmtN(v)) : esc(v ?? ''); }})), s.table.rows.slice(0, doc ? 2000 : 300), s.table.foot) : ''}</div>`).join('')}`;
}
function reportExport(fmt){
  const R = CUR_REPORT; if (!R) return;
  const [a, b] = repRange();
  const sub = R.noRange ? 'As of ' + niceDate(todayStr()) : rangeLabel(a, b);
  if (fmt === 'pdf') return exportPDF(R.title, sub, repHTML(R, true), R.title + ' ' + (R.noRange ? todayStr() : a + ' to ' + b), R.landscape);
  if (fmt === 'print') return printReport(R.title, sub, repHTML(R, true), R.landscape);
  const tables = (R.sections || []).filter(s => s.table);
  if (!tables.length) return toast('Nothing to export', true);
  const kpiSheet = R.kpis && R.kpis.length ? [{name:'Summary', cols:[{l:'Measure', v:k => k[0]}, {l:'Value', v:k => String(k[1]).replace(/<[^>]+>/g, '')}, {l:'Note', v:k => String(k[2] || '').replace(/<[^>]+>/g, '')}], rows:R.kpis}] : [];
  const [first, ...rest] = tables;
  if (fmt === 'csv') return exportRows(R.title + ' – ' + (first.title || ''), first.table.cols, first.table.rows, 'csv');
  exportRows(R.title, first.table.cols, first.table.rows, 'xlsx', [...rest.map(s => ({name:(s.title || 'Sheet').slice(0, 31), cols:s.table.cols, rows:s.table.rows})), ...kpiSheet]);
}

function buildReport(t, a, b){
  const vc = can('viewCost');
  if (t === 'sales'){
    const placed = placedIn(a, b), dl = deliveredIn(a, b);
    const bk = buckets(a, b);
    const PB = bucketize(bk, placed, o => o.at), DBK = bucketize(bk, dl, o => o.deliveredAt);
    const chart = barChart({labels:bk.map(x => x.label), series:[{name:'Orders placed (value)', values:PB.map(l => r2(sum(l, o => base(o, o.total))))}, {name:'Delivered (revenue)', values:DBK.map(l => r2(sum(l, o => goodsValue(o) + chargesValue(o))))}]});
    const bySrc = Object.entries(groupBy(placed, o => o.source || '—')).map(([k, v]) => ({k, n:v.length, val:r2(sum(v, o => base(o, o.total))), dl:v.filter(o => DONE_ST.has(o.status)).length, ret:v.filter(o => o.status === 'returned' || o.status === 'returning').length}));
    const catRows = {}; dl.forEach(o => o.items.forEach(i => { const p = prod(i.pid); const c = (p && p.category) || 'Other'; catRows[c] = catRows[c] || {k:c, q:0, v:0}; catRows[c].q += i.qty - (i.retQty || 0); catRows[c].v += base(o, i.total * (1 - (i.retQty || 0) / i.qty)); }));
    const byDay = bk.map((x, i) => { const p = PB[i], d = DBK[i]; return {k:x.label, n:p.length, val:r2(sum(p, o => base(o, o.total))), dn:d.length, dv:r2(sum(d, o => goodsValue(o) + chargesValue(o)))}; });
    const rev = r2(sum(dl, o => goodsValue(o) + chargesValue(o)));
    return {title:'Sales overview', kpis:[['Orders placed', placed.length.toLocaleString(), money(sum(placed, o => base(o, o.total)))], ['Orders delivered', dl.length.toLocaleString(), 'Revenue ' + money(rev)],
      ['Average order (delivered)', money(dl.length ? rev / dl.length : 0)], ['Items delivered', qtyFmt(sum(dl, o => sum(o.items, i => i.qty - (i.retQty || 0))))], ['Cancelled', DB.orders.filter(o => o.status === 'cancelled' && inRange(o.at, a, b)).length]],
      sections:[{title:'Orders and revenue', html:chart, note:'Orders placed are counted on the order date; revenue is counted when the parcel is delivered.'},
        {title:'By order source', table:{cols:[{l:'Source', v:r => r.k}, {l:'Orders', n:1, int:1, v:r => r.n}, {l:'Order value', n:1, v:r => r.val}, {l:'Delivered', n:1, int:1, v:r => r.dl}, {l:'Returned', n:1, int:1, v:r => r.ret}, {l:'Share', n:1, v:r => pct(r.n, placed.length), html:r => pct(r.n, placed.length) + '%'}], rows:sortBy(bySrc, r => -r.val)}},
        {title:'By category (delivered)', table:{cols:[{l:'Category', v:r => r.k}, {l:'Items', n:1, int:1, v:r => r.q}, {l:'Sales', n:1, v:r => r2(r.v)}], rows:sortBy(Object.values(catRows), r => -r.v)}},
        {title:'By ' + (bk.length && bk[0].k.length === 7 ? 'month' : 'day'), table:{cols:[{l:'Period', v:r => r.k}, {l:'Orders placed', n:1, int:1, v:r => r.n}, {l:'Order value', n:1, v:r => r.val}, {l:'Delivered', n:1, int:1, v:r => r.dn}, {l:'Revenue', n:1, v:r => r.dv}], rows:byDay.slice().reverse(), foot:['Total', placed.length, fmtN(sum(byDay, r => r.val)), dl.length, fmtN(sum(byDay, r => r.dv))]}}]};
  }
  if (t === 'pl'){
    const dl = deliveredIn(a, b);
    const goods = r2(sum(dl, goodsValue)), charges = r2(sum(dl, chargesValue)), cost = r2(sum(dl, netCost));
    const ship = r2(sum(dl, o => (Number(o.shipCost) || 0) + (Number(o.codFee) || 0)));
    const rtoOrders = DB.orders.filter(o => (o.status === 'returned' || o.status === 'returning') && inRange(o.returnedAt || o.updatedAt || o.at, a, b));
    const rto = r2(sum(rtoOrders, o => (Number(o.shipCost) || 0) + (Number(o.codFee) || 0) + (Number(o.rtoCost) || 0)));
    const fees = r2(sum(DB.payments.filter(p => !p.void && inRange(p.at, a, b)), p => Number(p.fee) || 0));
    const gross = r2(goods + charges - cost - ship - rto - fees);
    const ex = DB.expenses.filter(e => inRange(e.date, a, b));
    const exCats = sortBy(Object.entries(groupBy(ex, e => e.category)).map(([k, v]) => [k, r2(sum(v, e => e.amount))]), x => -x[1]);
    const exT = r2(sum(ex, e => e.amount)), net = r2(gross - exT);
    const row = (l, v, cls, ind) => `<tr class="${cls || ''} ${ind ? 'ind' : ''}"><td>${l}</td><td class="num">${v === '' ? '' : money(v)}</td></tr>`;
    const html = `<table class="pl"><tbody>${row('<b>Products sold</b> (after discounts and customer returns)', goods)}${row('Delivery & other charges paid by customers', charges, '', 1)}
      ${row('Total revenue', r2(goods + charges), 'tot')}${row('Cost of products sold', -cost, '', 1)}${row('Courier charges on delivered parcels', -ship, '', 1)}${row('Returned parcels (RTO) – courier charges', -rto, '', 1)}${row('Payment gateway & bank fees', -fees, '', 1)}
      ${row('<b>Gross profit</b>', gross, 'tot')}${exCats.map(([k, v]) => row(esc(k), -v, '', 1)).join('')}${row('Total expenses', -exT, 'tot')}${row('<b>Net profit</b>', net, 'grand')}</tbody></table>`;
    const bk = buckets(a, b);
    const DB2 = bucketize(bk, dl, o => o.deliveredAt), EB = bucketize(bk, ex, e => e.date);
    const m = bk.map((x, i) => { const d = DB2[i]; const r = sum(d, o => goodsValue(o) + chargesValue(o)); const g = r - sum(d, netCost) - sum(d, o => (Number(o.shipCost) || 0) + (Number(o.codFee) || 0)); const e = sum(EB[i], y => y.amount); return {k:x.label, r:r2(r), g:r2(g), e:r2(e), n:r2(g - e)}; });
    return {title:'Profit & loss', kpis:[['Revenue', money(goods + charges), plural(dl.length, 'delivered order')], ['Gross profit', money(gross), pct(gross, goods + charges) + '% margin', gross < 0 ? 'red' : 'green'], ['Expenses', money(exT)], ['Net profit', money(net), '', net < 0 ? 'red' : 'green'], ['Returned parcels cost', money(rto), plural(rtoOrders.length, 'parcel')]],
      sections:[{title:'Profit & loss statement', html, note:'Based on orders delivered in the period. Returned-parcel costs are counted when the parcel came back. Expenses are those dated in the period.'},
        {title:'Profit over time', html:lineChart({labels:m.map(x => x.k), series:[{name:'Gross profit', values:m.map(x => x.g)}, {name:'Net profit', values:m.map(x => x.n)}], area:true}),
          table:{cols:[{l:'Period', v:r => r.k}, {l:'Revenue', n:1, v:r => r.r}, {l:'Gross profit', n:1, v:r => r.g}, {l:'Expenses', n:1, v:r => r.e}, {l:'Net profit', n:1, v:r => r.n}], rows:m.slice().reverse()}},
        {title:'Statement lines', table:{cols:[{l:'Line', v:r => r[0]}, {l:'Amount', n:1, v:r => r[1]}], rows:[['Products sold', goods], ['Delivery & other charges', charges], ['Cost of products sold', -cost], ['Courier charges', -ship], ['Returned parcels (RTO)', -rto], ['Gateway & bank fees', -fees], ['Gross profit', gross], ...exCats.map(([k, v]) => ['Expense: ' + k, -v]), ['Net profit', net]]}}]};
  }
  if (t === 'products'){
    const dl = deliveredIn(a, b);
    const rows = {};
    dl.forEach(o => o.items.forEach(i => { const k = i.pid + '|' + i.vid; const q = i.qty - (i.retQty || 0); const f = q / i.qty; rows[k] = rows[k] || {pid:i.pid, vid:i.vid, name:i.name + (i.vname ? ' (' + i.vname + ')' : ''), q:0, v:0, c:0, n:0}; rows[k].q += q; rows[k].v += base(o, i.total * f); rows[k].c += (i.cost || 0) * q; rows[k].n++; }));
    const best = sortBy(Object.values(rows), r => -r.v);
    const sold = new Set(Object.keys(rows));
    const lastSold = {}; DB.orders.filter(o => OUT_ST.has(o.status)).forEach(o => o.items.forEach(i => { const k = i.pid + '|' + i.vid; const d = o.shippedAt || dayOf(o.at); if (!lastSold[k] || d > lastSold[k]) lastSold[k] = d; }));
    const slow = [];
    DB.products.filter(p => !p.bundle && p.active !== false).forEach(p => p.variants.forEach(v => { const k = p.id + '|' + v.id; const h = onHand(p, v.id); if (h > 0 && !sold.has(k)) slow.push({name:itemName(p, v), sku:v.sku, h, val:r2(h * costOf(p, v)), last:lastSold[k] || ''}); }));
    return {title:'Best-selling & slow-moving products', kpis:[['Products sold', qtyFmt(sum(best, r => r.q)), plural(best.length, 'product line')], ['Sales', money(sum(best, r => r.v))], ...(vc ? [['Gross profit on products', money(sum(best, r => r.v - r.c))]] : []), ['Not sold in this period (in stock)', slow.length, vc ? money(sum(slow, r => r.val)) + ' at cost' : '']],
      sections:[{title:'Top 10 by sales', html:hBars(best.slice(0, 10).map(r => ({label:r.name, value:r2(r.v), sub:qtyFmt(r.q) + ' sold'})))},
        {title:'Best sellers', table:{cols:[{l:'Product', v:r => r.name}, {l:'Orders', n:1, int:1, v:r => r.n}, {l:'Qty sold', n:1, int:1, v:r => r.q}, {l:'Sales', n:1, v:r => r2(r.v)}, ...(vc ? [{l:'Cost', n:1, v:r => r2(r.c)}, {l:'Profit', n:1, v:r => r2(r.v - r.c)}, {l:'Margin %', n:1, v:r => pct(r.v - r.c, r.v)}] : [])], rows:best}},
        {title:'Slow-moving – in stock but not sold in this period', table:{cols:[{l:'Product', v:r => r.name}, {l:'SKU', v:r => r.sku}, {l:'On hand', n:1, int:1, v:r => r.h}, ...(vc ? [{l:'Value at cost', n:1, v:r => r.val}] : []), {l:'Last sent', v:r => r.last ? niceDate(r.last) : 'Never'}], rows:sortBy(slow, r => r.last || '0')}}], landscape:true};
  }
  if (t === 'delivery'){
    const sh = DB.orders.filter(o => o.shippedAt && inRange(o.shippedAt, a, b));
    const dlv = sh.filter(o => DONE_ST.has(o.status)), ret = sh.filter(o => o.status === 'returned' || o.status === 'returning'), tr = sh.filter(o => o.status === 'shipped' || o.status === 'failed');
    const att = sh.flatMap(o => (o.log || []).filter(l => l.s === 'failed'));
    const reasons = Object.entries(groupBy([...att.map(l => l.reason || 'Other'), ...ret.filter(o => o.rtoReason && !(o.log || []).some(l => l.s === 'failed')).map(o => o.rtoReason)], x => x)).map(([k, v]) => ({k, n:v.length}));
    const rto = r2(sum(ret, o => (Number(o.shipCost) || 0) + (Number(o.codFee) || 0) + (Number(o.rtoCost) || 0)));
    const cityRows = Object.entries(groupBy(sh, o => ((o.addr || {}).district || (o.addr || {}).city || '—').trim() || '—')).map(([k, v]) => { const d = v.filter(o => DONE_ST.has(o.status)).length, r = v.filter(o => o.status === 'returned' || o.status === 'returning').length; return {k, n:v.length, d, r, rate:pct(d, d + r)}; });
    const st = STATUSES.map(([k, l]) => ({k:l, n:DB.orders.filter(o => o.status === k && inRange(o.at, a, b)).length})).filter(x => x.n);
    const cancelled = DB.orders.filter(o => o.status === 'cancelled' && inRange(o.at, a, b));
    return {title:'Delivery & returns', kpis:[['Parcels shipped', sh.length], ['Delivered', dlv.length, pct(dlv.length, sh.length) + '% of shipped', 'green'], ['Returned (RTO)', ret.length, pct(ret.length, sh.length) + '% of shipped', ret.length ? 'red' : ''], ['Failed delivery attempts', att.length, pct(att.length, sh.length) + '% of parcels'], ['Still in transit', tr.length], ...(vc ? [['Cost of returned parcels', money(rto)]] : []), ['Cancelled orders', cancelled.length]],
      sections:[{title:'Why deliveries failed', html:hBars(sortBy(reasons, r => -r.n).map(r => ({label:r.k, value:r.n})), {fmt:v => qtyFmt(v), color:'var(--red)'}), table:{cols:[{l:'Reason', v:r => r.k}, {l:'Times', n:1, int:1, v:r => r.n}], rows:sortBy(reasons, r => -r.n)}},
        {title:'Orders by status (placed in the period)', table:{cols:[{l:'Status', v:r => r.k}, {l:'Orders', n:1, int:1, v:r => r.n}], rows:st}},
        {title:'By district / city', table:{cols:[{l:'District / city', v:r => r.k}, {l:'Shipped', n:1, int:1, v:r => r.n}, {l:'Delivered', n:1, int:1, v:r => r.d}, {l:'Returned', n:1, int:1, v:r => r.r}, {l:'Success %', n:1, v:r => r.rate}], rows:sortBy(cityRows, r => -r.n)}},
        {title:'Returned parcels', table:{cols:[{l:'Order', v:o => o.no}, {l:'Customer', v:o => o.cname}, {l:'Phone', v:o => o.phone}, {l:'Courier', v:o => courName(o.courierId)}, {l:'Reason', v:o => o.rtoReason || ''}, ...(vc ? [{l:'Courier cost', n:1, v:o => courierCost(o)}] : []), {l:'Status', v:o => ST[o.status].l}], rows:ret}}], landscape:true};
  }
  if (t === 'couriers'){
    const rows = DB.couriers.map(c => Object.assign({c}, courierStats(c, a, b)));
    return {title:'Courier performance', kpis:[['Couriers', DB.couriers.length], ['Parcels shipped', sum(rows, r => r.sent)], ['Delivered', sum(rows, r => r.delivered)], ['Returned', sum(rows, r => r.returned)], ['COD not paid yet', money(sum(rows, r => r.codOut))]],
      sections:[{title:'Success rate by courier', html:hBars(rows.filter(r => r.delivered + r.returned).map(r => ({label:r.c.name, value:r.rate})), {fmt:v => v + '%', color:'var(--green)'})},
        {title:'Couriers', table:{cols:[{l:'Courier', v:r => r.c.name}, {l:'Shipped', n:1, int:1, v:r => r.sent}, {l:'Delivered', n:1, int:1, v:r => r.delivered}, {l:'In transit', n:1, int:1, v:r => r.transit}, {l:'Returned', n:1, int:1, v:r => r.returned}, {l:'Failed attempts', n:1, int:1, v:r => r.failedAttempts}, {l:'Success %', n:1, v:r => r.rate}, {l:'Avg days to deliver', n:1, v:r => r.avgDays ?? ''},
          ...(vc ? [{l:'Courier cost', n:1, v:r => r.cost}, {l:'Return cost', n:1, v:r => r.rto}] : []), {l:'COD collected', n:1, v:r => r.collected}, {l:'COD not paid', n:1, v:r => r.codOut}, {l:'Overdue parcels', n:1, int:1, v:r => r.overdue}], rows}}], landscape:true};
  }
  if (t === 'cod'){
    const out = codOutstanding();
    const sets = DB.settlements.filter(s => inRange(s.date, a, b));
    const per = DB.couriers.map(c => { const l = out.filter(o => o.courierId === c.id); const s = sets.filter(x => x.courierId === c.id); return {c, n:l.length, due:r2(sum(l, o => base(o, codDue(o) - codReceived(o)))), over:l.filter(isOverdue).length, sn:s.length, col:r2(sum(s, x => x.collected)), fee:r2(sum(s, x => x.fees)), net:r2(sum(s, x => x.net))}; });
    const probs = codProblems().filter(x => inRange(x.s.date, a, b));
    return {title:'COD outstanding & courier settlements', kpis:[['COD not paid yet', money(sum(per, r => r.due)), plural(out.length, 'parcel')], ['Overdue', sum(per, r => r.over), 'more than ' + (DB.settings.settleDays || 10) + ' days', sum(per, r => r.over) ? 'red' : ''], ['Settlements in period', sets.length], ['Collected', money(sum(sets, s => s.collected))], ['Courier fees', money(sum(sets, s => s.fees))], ['Net received', money(sum(sets, s => s.net))], ['Problems', probs.length, '', probs.length ? 'red' : '']],
      sections:[{title:'By courier', table:{cols:[{l:'Courier', v:r => r.c.name}, {l:'Unpaid parcels', n:1, int:1, v:r => r.n}, {l:'COD not paid', n:1, v:r => r.due}, {l:'Overdue', n:1, int:1, v:r => r.over}, {l:'Settlements', n:1, int:1, v:r => r.sn}, {l:'Collected', n:1, v:r => r.col}, {l:'Fees', n:1, v:r => r.fee}, {l:'Net received', n:1, v:r => r.net}], rows:per}},
        {title:'Settlements', table:{cols:[{l:'No', v:s => s.no}, {l:'Date', v:s => s.date}, {l:'Courier', v:s => courName(s.courierId)}, {l:'Ref', v:s => s.ref}, {l:'Parcels', n:1, int:1, v:s => (s.lines || []).length}, {l:'Expected', n:1, v:s => s.expected}, {l:'Collected', n:1, v:s => s.collected}, {l:'Fees', n:1, v:s => s.fees}, {l:'Net', n:1, v:s => s.net}, {l:'Bank received', n:1, v:s => s.received ?? ''}], rows:sortBy(sets, s => s.date)}},
        {title:'COD not paid yet', table:{cols:[{l:'Order', v:o => o.no}, {l:'Customer', v:o => o.cname}, {l:'Courier', v:o => courName(o.courierId)}, {l:'Tracking', v:o => o.tracking}, {l:'COD code', v:o => o.codRef}, {l:'Delivered', v:o => o.deliveredAt}, {l:'Days', n:1, int:1, v:o => daysSince(o.deliveredAt)}, {l:'Still due', n:1, v:o => r2(base(o, codDue(o) - codReceived(o)))}], rows:sortBy(out, o => o.deliveredAt || '')}},
        {title:'Payment problems', table:{cols:[{l:'Problem', v:x => x.kind}, {l:'Settlement', v:x => x.s.no}, {l:'Courier', v:x => courName(x.s.courierId)}, {l:'Order / code', v:x => x.o ? x.o.no : x.l ? x.l.code : ''}, {l:'Amount', n:1, v:x => x.amt}], rows:probs}}], landscape:true};
  }
  if (t === 'customers'){
    const placed = placedIn(a, b);
    const byC = Object.entries(groupBy(placed, o => o.customerId || o.phone)).map(([k, v]) => { const c = byId('customers', k); const prev = (c ? custOrders(c.id) : ordersByPhone(k)).some(o => o.at < a && o.status !== 'cancelled'); const d = v.filter(o => DONE_ST.has(o.status)); return {name:c ? c.name : v[0].cname, phone:c ? c.phone : v[0].phone, n:v.length, d:d.length, val:r2(sum(d, o => base(o, o.total))), isNew:!prev, risk:deliveryRisk(c ? custOrders(c.id) : v).risky}; });
    const nw = byC.filter(r => r.isNew), rp = byC.filter(r => !r.isNew || r.n > 1);
    return {title:'Customers', kpis:[['Customers who ordered', byC.length], ['New customers', nw.length, pct(nw.length, byC.length) + '%'], ['Returning customers', byC.filter(r => !r.isNew).length], ['Ordered more than once', rp.filter(r => r.n > 1).length], ['Risky customers ordering', byC.filter(r => r.risk).length, '', byC.filter(r => r.risk).length ? 'red' : '']],
      sections:[{title:'Top customers (delivered value)', table:{cols:[{l:'Customer', v:r => r.name}, {l:'Phone', v:r => r.phone}, {l:'Orders', n:1, int:1, v:r => r.n}, {l:'Delivered', n:1, int:1, v:r => r.d}, {l:'Value', n:1, v:r => r.val}, {l:'Type', v:r => r.isNew ? 'New' : 'Returning'}], rows:sortBy(byC, r => -r.val)}}]};
  }
  if (t === 'stock'){
    const rows = sortBy(stockRows(), r => -Math.max(0, r.hand) * r.cost);
    const byCat = Object.entries(groupBy(rows, r => r.p.category || 'Other')).map(([k, v]) => ({k, q:sum(v, r => r.hand), val:r2(sum(v, r => Math.max(0, r.hand) * r.cost)), sale:r2(sum(v, r => Math.max(0, r.hand) * (Number(r.v.price) || 0)))}));
    return {title:'Stock value', noRange:true, kpis:[['Items on hand', qtyFmt(sum(rows, r => r.hand))], ['Value at cost', money(sum(byCat, r => r.val))], ['Value at selling price', money(sum(byCat, r => r.sale))], ['Returned – to check', money(sum(rows, r => r.ret * r.cost))], ['Damaged', money(sum(rows, r => r.dmg * r.cost))], ['Low or out of stock', lowStockList().length]],
      sections:[{title:'By category', table:{cols:[{l:'Category', v:r => r.k}, {l:'Items', n:1, int:1, v:r => r.q}, {l:'Value at cost', n:1, v:r => r.val}, {l:'Value at selling price', n:1, v:r => r.sale}], rows:sortBy(byCat, r => -r.val)}},
        {title:'Stock list', table:{cols:[{l:'Product', v:r => itemName(r.p, r.v)}, {l:'SKU', v:r => r.v.sku}, {l:'On hand', n:1, int:1, v:r => r.hand}, {l:'Reserved', n:1, int:1, v:r => r.res}, {l:'Available', n:1, int:1, v:r => r.av}, {l:'Damaged', n:1, int:1, v:r => r.dmg}, {l:'Returned', n:1, int:1, v:r => r.ret}, {l:'Unit cost', n:1, v:r => r.cost}, {l:'Value', n:1, v:r => r2(Math.max(0, r.hand) * r.cost)}], rows}}], landscape:true};
  }
  if (t === 'expenses'){
    const ex = DB.expenses.filter(e => inRange(e.date, a, b));
    const cats = sortBy(Object.entries(groupBy(ex, e => e.category)).map(([k, v]) => ({k, n:v.length, v:r2(sum(v, e => e.amount))})), r => -r.v);
    return {title:'Expenses', kpis:[['Total expenses', money(sum(ex, e => e.amount))], ['Entries', ex.length], ['Largest category', cats[0] ? esc(cats[0].k) : '—', cats[0] ? money(cats[0].v) : '']],
      sections:[{title:'By category', html:hBars(cats.map(r => ({label:r.k, value:r.v}))), table:{cols:[{l:'Category', v:r => r.k}, {l:'Entries', n:1, int:1, v:r => r.n}, {l:'Amount', n:1, v:r => r.v}, {l:'Share %', n:1, v:r => pct(r.v, sum(ex, e => e.amount))}], rows:cats}},
        {title:'All expenses', table:{cols:[{l:'Date', v:e => e.date}, {l:'Category', v:e => e.category}, {l:'Description', v:e => e.description}, {l:'Amount', n:1, v:e => e.amount}], rows:sortBy(ex, e => e.date)}}]};
  }
  return {title:'', kpis:[], sections:[]};
}

VIEWS.reports = viewReports;
