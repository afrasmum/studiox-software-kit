/* ===================== Dashboard ===================== */
'use strict';

function viewDashboard(){
  const td = todayStr(), mo = td.slice(0, 8) + '01';
  const today = DB.orders.filter(o => dayOf(o.at) === td && o.status !== 'cancelled');
  const month = deliveredIn(mo, td);
  const monthPlaced = placedIn(mo, td);
  const cnt = f => DB.orders.filter(f).length;
  const pipe = [
    ['new','🆕 New', cnt(o => o.status === 'new'), 'new'], ['pending','📞 To confirm', cnt(o => o.status === 'pending'), 'pending'],
    ['topack','📦 To pack', cnt(o => o.status === 'confirmed' || o.status === 'processing'), 'topack'], ['toship','🏷 Ready to ship', cnt(o => o.status === 'packed' || o.status === 'ready'), 'toship'],
    ['transit','🚚 In transit', cnt(o => o.status === 'shipped' || o.status === 'returning'), 'transit'], ['failed','⚠️ Failed delivery', cnt(o => o.status === 'failed'), 'failed'],
    ['hold','⏸ On hold', cnt(o => o.status === 'hold'), 'hold']];
  const codOut = codOutstanding(), over = codOut.filter(isOverdue);
  const low = lowStockList();
  const retWait = stockRows().filter(r => r.ret > 0);
  const days = []; for (let i = 29; i >= 0; i--) days.push(dateAgo(i));
  const placed30 = DB.orders.filter(o => o.status !== 'cancelled' && dayOf(o.at) >= days[0]);
  const dl30 = DB.orders.filter(o => DONE_ST.has(o.status) && o.deliveredAt >= days[0]);
  const chart = barChart({labels:days.map(d => shortDate(d)), series:[{name:'Orders placed', values:days.map(d => r2(sum(placed30.filter(o => dayOf(o.at) === d), o => base(o, o.total))))}, {name:'Delivered', values:days.map(d => r2(sum(dl30.filter(o => o.deliveredAt === d), o => goodsValue(o) + chargesValue(o))))}], h:230});
  const src = sortBy(Object.entries(groupBy(placed30, o => o.source || '—')).map(([k, v]) => ({label:k, value:v.length, sub:money(sum(v, o => base(o, o.total)))})), r => -r.value);
  const recent = sortBy(DB.orders, o => o.at, true).slice(0, 8);
  const ship30 = DB.orders.filter(o => o.shippedAt && o.shippedAt >= days[0]);
  const d30 = ship30.filter(o => DONE_ST.has(o.status)).length, r30 = ship30.filter(o => o.status === 'returned' || o.status === 'returning').length;
  const showMoney = can('reports');
  const alerts = [];
  if (over.length && can('cod')) alerts.push(['⏰', 'redbg', `<b>${plural(over.length, 'COD parcel')}</b> delivered more than ${DB.settings.settleDays || 10} days ago and not paid by the courier (${money(sum(over, o => base(o, codDue(o) - codReceived(o))))})`, "TABS.cod='out';go('cod')"]);
  if (cnt(o => o.status === 'failed')) alerts.push(['⚠️', 'amberbg', `<b>${plural(cnt(o => o.status === 'failed'), 'failed delivery', 'failed deliveries')}</b> – contact the customers and try again`, "OF.st='failed';go('orders')"]);
  if (low.length) alerts.push(['📉', 'amberbg', `<b>${plural(low.length, 'product variant')}</b> low or out of stock`, "PF.show='low';TABS.products='list';go('products')"]);
  if (retWait.length && can('stock')) alerts.push(['↩', 'bluebg', `<b>${plural(sum(retWait, r => r.ret), 'returned item')}</b> waiting to be checked`, "TABS.products='back';go('products')"]);
  const probs = can('cod') ? codProblems().length : 0;
  if (probs) alerts.push(['❓', 'redbg', `<b>${plural(probs, 'COD payment problem')}</b> (short paid, unknown codes…)`, "TABS.cod='issues';go('cod')"]);
  if (BINFO && !BINFO.lastDrive && !isTillMode() && can('settings')) alerts.push(['☁️', 'bluebg', 'Keep a copy of your data safe online – set up the <b>Google Drive backup</b>', "TABS.settings='backup';go('settings')"]);
  main.innerHTML = pageHead(`Good ${greet()}, ${esc((CUR.name || CUR.username).split(' ')[0])}`, new Date().toLocaleDateString('en-GB', {weekday:'long', day:'numeric', month:'long', year:'numeric'}),
      can('orders') ? `<button class="btn primary" onclick="orderForm()">+ New order <kbd>F2</kbd></button>` : '') +
    `<div class="pipe">${pipe.map(([k, l, n, t]) => `<div class="pipe-step ${n ? '' : 'zero'} ${k === 'failed' && n ? 'bad' : ''}" onclick="OF.st='${t}';OF.sel.clear();go('orders')"><div class="l">${l}</div><div class="n">${n}</div></div>`).join('')}</div>
    <div class="stats">
      <div class="stat click" onclick="OF.st='all';OF.r='today';go('orders')"><div class="l">Orders today</div><div class="n">${today.length}</div>${showMoney ? `<div class="d">${money(sum(today, o => base(o, o.total)))}</div>` : ''}</div>
      ${showMoney ? `<div class="stat"><div class="l">Orders this month</div><div class="n">${monthPlaced.length}</div><div class="d">${money(sum(monthPlaced, o => base(o, o.total)))}</div></div>
      <div class="stat good"><div class="l">Delivered this month</div><div class="n">${money(sum(month, o => goodsValue(o) + chargesValue(o)))}</div><div class="d">${plural(month.length, 'order')}</div></div>` : ''}
      ${can('cod') ? `<div class="stat ${codOut.length ? 'warn' : ''} click" onclick="TABS.cod='out';go('cod')"><div class="l">COD not paid by couriers</div><div class="n">${money(sum(codOut, o => base(o, codDue(o) - codReceived(o))))}</div><div class="d">${plural(codOut.length, 'parcel')}${over.length ? ` · <span class="red">${over.length} overdue</span>` : ''}</div></div>` : ''}
      <div class="stat"><div class="l">Delivery success (30 days)</div><div class="n ${d30 + r30 && pct(d30, d30 + r30) < 80 ? 'red' : ''}">${d30 + r30 ? pct(d30, d30 + r30) + '%' : '—'}</div><div class="d">${d30} delivered · ${r30} returned</div></div>
    </div>
    ${alerts.length ? `<div class="card"><h3>🔔 Needs attention</h3>${alerts.map(([ic, bg, t, go2]) => `<div class="dash-alert click" onclick="${go2}"><span class="ic" style="background:var(--${bg})">${ic}</span><span class="grow">${t}</span><span class="muted">›</span></div>`).join('')}</div>` : ''}
    <div class="grid2" style="grid-template-columns:2fr 1fr">
      ${showMoney ? `<div class="card"><h3>Last 30 days</h3>${chart}</div>` : ''}
      <div class="card"><h3>Where orders come from (30 days)</h3>${hBars(src, {fmt:v => plural(v, 'order'), color:'var(--acc)'})}</div>
    </div>
    <div class="card flush"><div class="card-head" style="padding:14px 16px 0"><h3>Latest orders</h3><button class="btn sm" onclick="OF.st='all';go('orders')">All orders →</button></div>
      <div class="tablewrap"><table><tbody>${recent.map(o => `<tr class="click" onclick="orderView('${o.id}')"><td><b>${esc(o.no)}</b><div class="small muted">${niceDT(o.at)}</div></td><td>${esc(o.cname)}<div class="small muted">${esc(o.source || '')}</div></td><td class="num">${omoney(o, o.total)}</td><td>${payBadge(o)}</td><td>${stBadge(o.status)}</td></tr>`).join('') || '<tr><td class="empty">No orders yet – click <b>+ New order</b> to add your first one.</td></tr>'}</tbody></table></div></div>`;
}

VIEWS.dashboard = viewDashboard;
