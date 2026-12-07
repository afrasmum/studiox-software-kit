/* ===================== Customers (CRM): profiles, addresses, tags, order history, lifetime value, risk ===================== */
'use strict';

const CUF = {q:'', tag:'', kind:'', sort:'last'};
function custRows(){
  const q = CUF.q.trim(), qd = q.replace(/\D/g, '');
  const byOrder = q && findOrder(q);
  return DB.customers.map(c => Object.assign({c}, custStats(c))).filter(r => {
    const c = r.c;
    if (CUF.tag && !(c.tags || []).includes(CUF.tag)) return false;
    if (CUF.kind === 'new' && r.orders > 1) return false;
    if (CUF.kind === 'repeat' && r.orders < 2) return false;
    if (CUF.kind === 'risky' && !r.risk.risky) return false;
    if (CUF.kind === 'owe' && !(r.balance > 0.004)) return false;
    if (!q) return true;
    if (byOrder && byOrder.customerId === c.id) return true;
    return matchScore(c.name, q) > 0 || (qd.length >= 3 && [c.phone, c.phone2].some(p => String(p || '').replace(/\D/g, '').includes(qd))) || matchScore(c.email, q) > 0 || (c.addresses || []).some(a => matchScore(a.city, q) > 0);
  });
}
function viewCustomers(){
  let rows = custRows();
  const sorts = {last:r => r.last || '', spent:r => r.spent, orders:r => r.orders, name:r => r.c.name.toLowerCase()};
  rows = sortBy(rows, sorts[CUF.sort] || sorts.last, CUF.sort !== 'name');
  const pg = pageSlice('cust', rows, 100);
  const all = DB.customers.map(c => custStats(c));
  const tags = uniq([...(DB.settings.tags || []), ...DB.customers.flatMap(c => c.tags || [])]).sort();
  main.innerHTML = pageHead('Customers', plural(DB.customers.length, 'customer'), can('customers') ? `<button class="btn primary" onclick="custForm()">+ Add customer</button>` : '') +
    `<div class="stats"><div class="stat click" onclick="CUF.kind='';refresh()"><div class="l">Customers</div><div class="n">${DB.customers.length}</div></div>
      <div class="stat click" onclick="CUF.kind='new';refresh()"><div class="l">First-time</div><div class="n">${all.filter(s => s.orders === 1).length}</div></div>
      <div class="stat good click" onclick="CUF.kind='repeat';refresh()"><div class="l">Repeat customers</div><div class="n">${all.filter(s => s.orders > 1).length}</div><div class="d">${pct(all.filter(s => s.orders > 1).length, all.filter(s => s.orders > 0).length)}% of buyers</div></div>
      <div class="stat warn click" onclick="CUF.kind='risky';refresh()"><div class="l">Risky (refused / failed)</div><div class="n">${all.filter(s => s.risk.risky).length}</div></div></div>
    <div class="card"><div class="toolbar">${searchBox('cuq', CUF.q, '🔍 Name, phone number, order No., city…', 'CUF.q=this.value;PAGES.cust=0')}
      <select onchange="CUF.kind=this.value;refresh()">${[['','All customers'],['new','First-time'],['repeat','Repeat'],['risky','Risky'],['owe','Has unpaid balance']].map(([k, l]) => `<option value="${k}" ${CUF.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <select onchange="CUF.tag=this.value;refresh()"><option value="">All tags</option>${tags.map(t => `<option ${CUF.tag === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
      <select onchange="CUF.sort=this.value;refresh()">${[['last','Last order'],['spent','Total spent'],['orders','Most orders'],['name','Name']].map(([k, l]) => `<option value="${k}" ${CUF.sort === k ? 'selected' : ''}>Sort: ${l}</option>`).join('')}</select>
      <span class="grow"></span>${exportBtns('exportCustomers')}</div></div>
    <div class="card flush"><div class="tablewrap"><table><thead><tr><th>Customer</th><th>Phone</th><th>City</th><th>Tags</th><th class="num">Orders</th><th class="num">Total spent</th><th>Last order</th><th>Deliveries</th></tr></thead><tbody>
    ${pg.rows.map(r => { const c = r.c; return `<tr class="click" onclick="custView('${c.id}')"><td><b>${esc(c.name)}</b> ${r.orders > 1 ? '<span class="badge green">Repeat</span>' : r.orders === 1 ? '<span class="badge blue">New</span>' : ''}</td>
      <td>${esc(c.phone || '')}${c.phone2 ? `<div class="small muted">${esc(c.phone2)}</div>` : ''}</td><td>${esc((c.addresses[0] || {}).city || '')}</td><td>${(c.tags || []).map(t => `<span class="badge violet">${esc(t)}</span>`).join(' ')}</td>
      <td class="num">${r.orders}</td><td class="num">${money(r.spent)}</td><td>${r.last ? shortDate(r.last) : '—'}</td><td>${riskBadge(r.risk) || (r.delivered ? `<span class="small muted">${r.delivered} delivered</span>` : '')}</td></tr>`; }).join('') || `<tr><td colspan="8" class="empty">${DB.customers.length ? 'No customers match.' : 'Customers are added automatically when you save an order, or click + Add customer.'}</td></tr>`}
    </tbody></table></div>${pg.bar}</div>`;
}
function exportCustomers(fmt){
  const rows = sortBy(custRows(), r => r.c.name);
  reportOut(fmt, 'Customers', niceDate(todayStr()), [{l:'Name', v:r => r.c.name}, {l:'Phone', v:r => r.c.phone}, {l:'Phone 2', v:r => r.c.phone2}, {l:'Email', v:r => r.c.email}, {l:'Address', v:r => addrText(r.c.addresses[0])},
    {l:'City', v:r => (r.c.addresses[0] || {}).city}, {l:'Tags', v:r => (r.c.tags || []).join(', ')}, {l:'Orders', n:1, v:r => r.orders}, {l:'Delivered', n:1, v:r => r.delivered}, {l:'Total spent', n:1, v:r => r.spent}, {l:'Average order', n:1, v:r => r.avg},
    {l:'First order', v:r => r.first}, {l:'Last order', v:r => r.last}, {l:'Refused', n:1, v:r => r.risk.refused}, {l:'Failed deliveries', n:1, v:r => r.risk.failed}, {l:'Returned', n:1, v:r => r.risk.returned}, {l:'Unpaid balance', n:1, v:r => r.balance}, {l:'Notes', v:r => r.c.notes}], rows);
}
function custView(id){
  const c = byId('customers', id); if (!c) return;
  const s = custStats(c);
  const os = sortBy(custOrders(c.id), o => o.at, true);
  const socials = [['whatsapp','WhatsApp'],['fb','Facebook'],['ig','Instagram'],['tiktok','TikTok'],['telegram','Telegram']].filter(([k]) => c[k]);
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button>
    <h2>${esc(c.name)} ${s.orders > 1 ? '<span class="badge green">Repeat customer</span>' : s.orders === 1 ? '<span class="badge blue">First-time customer</span>' : ''} ${riskBadge(s.risk)}</h2>
    ${(c.tags || []).length ? `<div style="margin:-6px 0 10px">${c.tags.map(t => `<span class="badge violet">${esc(t)}</span>`).join(' ')}</div>` : ''}
    <div class="stats"><div class="stat"><div class="l">Orders</div><div class="n">${s.orders}</div><div class="d">${s.delivered} delivered</div></div><div class="stat good"><div class="l">Total spent (lifetime value)</div><div class="n">${money(s.spent)}</div><div class="d">Average ${money(s.avg)}</div></div>
      <div class="stat"><div class="l">Customer since</div><div class="n long">${s.first ? niceDate(s.first) : '—'}</div><div class="d">Last order ${s.last ? niceDate(s.last) : '—'}</div></div>
      <div class="stat ${s.risk.risky ? 'warn' : ''}"><div class="l">Refused / failed / returned</div><div class="n">${s.risk.refused} / ${s.risk.failed} / ${s.risk.returned}</div></div>
      ${s.balance > 0.004 ? `<div class="stat warn"><div class="l">Not paid yet</div><div class="n">${money(s.balance)}</div></div>` : ''}</div>
    <div class="grid2"><div class="card"><h3>📞 Contact</h3>
      <div class="kv"><span>Phone</span><b>${esc(c.phone || '—')}${c.phone2 ? ' · ' + esc(c.phone2) : ''}</b></div>${c.email ? `<div class="kv"><span>Email</span><b>${esc(c.email)}</b></div>` : ''}
      ${socials.map(([k, l]) => `<div class="kv"><span>${l}</span><b>${esc(c[k])}</b></div>`).join('')}
      ${c.instructions ? `<div class="kv"><span>Delivery instructions</span><b>${esc(c.instructions)}</b></div>` : ''}${c.notes ? `<div class="kv"><span>Notes</span><span>${esc(c.notes)}</span></div>` : ''}
      ${c.phone ? `<div class="actions" style="justify-content:flex-start"><button class="btn sm" onclick="openUrl('https://wa.me/${esc(intlPhone(c.whatsapp || c.phone))}')">WhatsApp chat</button></div>` : ''}</div>
      <div class="card"><h3>📍 Delivery addresses</h3>${(c.addresses || []).map((a, i) => `<div class="kv"><span>${esc(a.label || 'Address ' + (i + 1))}</span><b style="text-align:right">${esc(addrText(a))}</b></div>`).join('') || '<div class="muted small">No address saved.</div>'}</div></div>
    <h3>🧾 Orders</h3><div class="tablewrap" style="max-height:260px"><table class="small"><thead><tr><th>Order</th><th>Date</th><th>Items</th><th class="num">Total</th><th>Payment</th><th>Status</th></tr></thead><tbody>
    ${os.map(o => `<tr class="click" onclick="orderView('${o.id}')"><td><b>${esc(o.no)}</b></td><td>${shortDate(o.at)}</td><td>${o.items.map(i => esc(i.name) + ' ×' + qtyFmt(i.qty)).join(', ')}</td><td class="num">${omoney(o, o.total)}</td><td>${payBadge(o)}</td><td>${stBadge(o.status)}</td></tr>`).join('') || '<tr><td class="muted">No orders yet.</td></tr>'}</tbody></table></div>
    <div class="actions">${can('customers') ? `<button class="btn danger left" onclick="deleteCustomer('${c.id}')">Delete</button><button class="btn" onclick="custForm('${c.id}')">✏️ Edit</button>` : ''}
      ${can('orders') ? `<button class="btn primary" onclick="closeModal();orderForm(null,{customerId:'${c.id}',cname:${jsq(c.name)},phone:${jsq(c.phone || '')},phone2:${jsq(c.phone2 || '')},instructions:${jsq(c.instructions || '')},addr:Object.assign({},byId('customers','${c.id}').addresses[0]||{})})">+ New order</button>` : ''}</div>`, 'xwide');
}
let CE = null;
function custForm(id){
  if (!need('customers')) return;
  const c = id ? JSON.parse(JSON.stringify(byId('customers', id))) : {name:'', phone:'', phone2:'', email:'', addresses:[], tags:[], notes:'', instructions:''};
  if (!c.addresses.length) c.addresses.push({id:uid(), label:'Home', line1:'', line2:'', city:'', district:'', postcode:'', country:''});
  CE = c;
  const tags = uniq([...(DB.settings.tags || []), ...DB.customers.flatMap(x => x.tags || [])]).sort();
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>${id ? 'Edit customer' : 'Add customer'}</h2>
    <div class="form"><label>Name *<input id="ceName" value="${esc(c.name)}"></label><label>Phone *<input id="cePhone" value="${esc(c.phone || '')}"></label>
      <label>Second phone<input id="cePhone2" value="${esc(c.phone2 || '')}"></label><label>Email<input id="ceEmail" value="${esc(c.email || '')}"></label>
      <label>WhatsApp number <span class="hint">If different from the phone</span><input id="ceWa" value="${esc(c.whatsapp || '')}"></label>
      <label>Facebook / Messenger username<input id="ceFb" value="${esc(c.fb || '')}" placeholder="from facebook.com/username"></label>
      <label>Instagram username<input id="ceIg" value="${esc(c.ig || '')}"></label><label>TikTok username<input id="ceTt" value="${esc(c.tiktok || '')}"></label>
      <label>Telegram username<input id="ceTg" value="${esc(c.telegram || '')}"></label>
      <label>Tags<input id="ceTags" value="${esc((c.tags || []).join(', '))}" list="ceTagList" placeholder="e.g. VIP, Wholesale"><datalist id="ceTagList">${tags.map(t => `<option>${esc(t)}</option>`).join('')}</datalist><span class="hint">Separate with commas. ${tags.length ? 'Used: ' + tags.map(esc).join(', ') : ''}</span></label>
      <label class="full">Delivery instructions <span class="hint">Added to new orders automatically</span><input id="ceInstr" value="${esc(c.instructions || '')}"></label>
      <label class="full">Notes<textarea id="ceNotes" rows="2">${esc(c.notes || '')}</textarea></label></div>
    <h3 style="margin-top:14px">📍 Addresses</h3><div id="ceAddrs"></div>
    <button class="btn sm" onclick="CE.addresses.push({id:uid(),label:'Address '+(CE.addresses.length+1),line1:'',line2:'',city:'',district:'',postcode:'',country:''});ceAddrs()">+ Add another address</button>
    <div class="actions"><button class="btn" onclick="closeModal()">Cancel</button><button class="btn primary" onclick="saveCustomer('${id || ''}')">Save</button></div>`, 'wide');
  ceAddrs();
}
function ceAddrs(){
  const f = (i, k, ph, cls) => `<label class="${cls || ''}">${ph}<input value="${esc(CE.addresses[i][k] || '')}" oninput="CE.addresses[${i}].${k}=this.value"></label>`;
  $('ceAddrs').innerHTML = CE.addresses.map((a, i) => `<div class="addr-box"><div class="form three">${f(i, 'label', 'Label (Home, Office…)')}${f(i, 'line1', 'Address', '')}${f(i, 'line2', 'Address line 2')}${f(i, 'city', 'City / town')}${f(i, 'district', 'District / state')}${f(i, 'postcode', 'Postcode')}${f(i, 'country', 'Country')}</div>
    ${CE.addresses.length > 1 ? `<button class="btn ghost sm" onclick="CE.addresses.splice(${i},1);ceAddrs()">✕ Remove</button>${i ? ` <button class="btn ghost sm" onclick="CE.addresses.unshift(CE.addresses.splice(${i},1)[0]);ceAddrs()">Make main address</button>` : ' <span class="badge teal">Main address</span>'}` : ''}</div>`).join('');
}
async function saveCustomer(id){
  const name = val('ceName').trim(), phone = val('cePhone').trim();
  if (!name) return toast('Please enter the name', true);
  if (!phone) return toast('Please enter the phone number', true);
  const other = customerByPhone(phone); if (other && other.id !== id) return toast('This phone number belongs to ' + other.name, true);
  const c = id ? byId('customers', id) : {id:uid(), createdAt:todayStr()};
  Object.assign(c, {name, phone, phone2:val('cePhone2').trim(), email:val('ceEmail').trim(), whatsapp:val('ceWa').trim(), fb:val('ceFb').trim(), ig:val('ceIg').trim().replace(/^@/, ''), tiktok:val('ceTt').trim().replace(/^@/, ''), telegram:val('ceTg').trim().replace(/^@/, ''),
    tags:uniq(val('ceTags').split(',').map(t => t.trim()).filter(Boolean)), instructions:val('ceInstr').trim(), notes:val('ceNotes').trim(),
    addresses:CE.addresses.filter(a => (a.line1 || a.city || '').trim()).map(a => { const o = {}; Object.keys(a).forEach(k => o[k] = typeof a[k] === 'string' ? a[k].trim() : a[k]); return o; })});
  if (!id) DB.customers.push(c);
  // keep the name on open orders in step
  DB.orders.filter(o => o.customerId === c.id && OPEN_ST.has(o.status)).forEach(o => o.cname = c.name);
  logAct(id ? 'Edited customer' : 'Added customer', name);
  await save(); closeModal(); refresh(); toast('Customer saved ✔');
}
async function deleteCustomer(id){
  const c = byId('customers', id);
  if (custOrders(id).length) return toast('This customer has orders and cannot be deleted', true);
  if (!(await confirmBox('Delete customer "' + c.name + '"?', {danger:true, ok:'Delete'}))) return;
  DB.customers = DB.customers.filter(x => x.id !== id); logAct('Deleted customer', c.name);
  await save(); closeModal(); refresh();
}

VIEWS.customers = viewCustomers;
