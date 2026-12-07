/* ===================== Suppliers, purchases (stock received) & supplier payments; Expenses ===================== */
'use strict';

function supplierBalance(sid){
  const s = byId('suppliers', sid);
  return r2((Number(s && s.opening) || 0) + sum(DB.purchases.filter(p => p.supplierId === sid), p => p.total) - sum(DB.supplierPayments.filter(p => p.supplierId === sid && !p.void), p => p.amount));
}
const PUF = {r:'90d', q:''};
function viewSuppliers(){
  const tabs = tabsBar('suppliers', [['list','🏭 Suppliers'], ['purch','📥 Purchases'], ['pays','💸 Payments to suppliers']]);
  const t = TABS.suppliers;
  let body = '';
  if (t === 'list'){
    const list = sortBy(DB.suppliers, s => s.name);
    body = `<div class="card flush"><div class="tablewrap"><table><thead><tr><th>Supplier</th><th>Contact</th><th class="num">Purchases</th><th class="num">Bought (total)</th><th class="num">We owe</th><th></th></tr></thead><tbody>
      ${list.map(s => { const ps = DB.purchases.filter(p => p.supplierId === s.id); const bal = supplierBalance(s.id);
        return `<tr><td><b>${esc(s.name)}</b>${s.notes ? `<div class="small muted">${esc(s.notes)}</div>` : ''}</td><td class="small">${esc([s.contact, s.phone, s.email].filter(Boolean).join(' · '))}</td><td class="num">${ps.length}</td><td class="num">${money(sum(ps, p => p.total))}</td>
        <td class="num"><b class="${bal > 0 ? 'red' : ''}">${money(bal)}</b></td><td class="num"><button class="btn sm" onclick="purchaseForm(null,'${s.id}')">+ Purchase</button> ${bal > 0 ? `<button class="btn sm" onclick="supPayForm('${s.id}')">Pay</button>` : ''} <button class="btn sm ghost" onclick="supplierForm('${s.id}')">Edit</button></td></tr>`; }).join('') || '<tr><td colspan="6" class="empty">No suppliers yet.</td></tr>'}
      </tbody></table></div></div>`;
  } else if (t === 'purch'){
    const [a, b] = rangeDates(PUF.r, PUF.from, PUF.to);
    const list = sortBy(DB.purchases.filter(p => inRange(p.date, a, b)), p => p.date + p.no, true);
    body = `<div class="card"><div class="toolbar">${rangePicker('PUF', PUF, 'refresh()').replace('<div class="toolbar">', '').replace(/<\/div>$/, '')}<span class="grow"></span><b>${money(sum(list, p => p.total))}</b></div></div>
      <div class="card flush"><div class="tablewrap"><table><thead><tr><th>Purchase</th><th>Date</th><th>Supplier</th><th>Supplier invoice</th><th>Items</th><th class="num">Total</th></tr></thead><tbody>
      ${list.map(p => `<tr class="click" onclick="purchaseView('${p.id}')"><td><b>${esc(p.no)}</b></td><td>${niceDate(p.date)}</td><td>${esc(supName(p.supplierId))}</td><td>${esc(p.invoiceNo || '')}</td><td class="small">${p.items.map(i => esc(i.name) + ' ×' + qtyFmt(i.qty)).join(', ')}</td><td class="num"><b>${money(p.total)}</b></td></tr>`).join('') || '<tr><td colspan="6" class="empty">No purchases in this period.</td></tr>'}
      </tbody></table></div></div>`;
  } else {
    const list = sortBy(DB.supplierPayments, p => p.date + p.no, true);
    body = `<div class="card flush"><div class="tablewrap"><table><thead><tr><th>Date</th><th>No.</th><th>Supplier</th><th>Method</th><th>Note</th><th class="num">Amount</th></tr></thead><tbody>
      ${list.map(p => `<tr class="${p.void ? 'void' : ''}"><td>${niceDate(p.date)}</td><td class="mono">${esc(p.no)}</td><td>${esc(supName(p.supplierId))}</td><td>${esc(payLabel(p.m))}</td><td class="small">${esc(p.note || '')}</td><td class="num"><b>${money(p.amount)}</b>${!p.void && can('purchases') ? ` <button class="btn ghost sm" title="Reverse" onclick="voidSupPay('${p.id}')">↶</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No payments yet.</td></tr>'}
      </tbody></table></div></div>`;
  }
  main.innerHTML = pageHead('Suppliers & Purchases', 'Buying stock from suppliers', can('purchases') ? `<button class="btn" onclick="supplierForm()">+ Add supplier</button><button class="btn primary" onclick="purchaseForm()">+ Record a purchase</button>` : '') + tabs + body;
}
function supplierForm(id){
  if (!need('purchases')) return;
  const s = id ? byId('suppliers', id) : {name:'', contact:'', phone:'', email:'', address:'', opening:0, notes:''};
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>${id ? 'Edit supplier' : 'Add supplier'}</h2>
    <div class="form"><label>Name *<input id="suName" value="${esc(s.name)}"></label><label>Contact person<input id="suContact" value="${esc(s.contact || '')}"></label>
      <label>Phone<input id="suPhone" value="${esc(s.phone || '')}"></label><label>Email<input id="suEmail" value="${esc(s.email || '')}"></label>
      <label class="full">Address<input id="suAddr" value="${esc(s.address || '')}"></label>
      <label>Amount we already owe them (opening)<input id="suOpen" type="number" step="0.01" value="${s.opening || 0}"></label><label>Notes<input id="suNotes" value="${esc(s.notes || '')}"></label></div>
    <div class="actions">${id ? `<button class="btn danger left" onclick="deleteSupplier('${id}')">Delete</button>` : ''}<button class="btn" onclick="closeModal()">Cancel</button><button class="btn primary" onclick="saveSupplier('${id || ''}')">Save</button></div>`);
}
async function saveSupplier(id){
  const name = val('suName').trim(); if (!name) return toast('Please enter the name', true);
  const s = id ? byId('suppliers', id) : {id:uid(), createdAt:todayStr()};
  Object.assign(s, {name, contact:val('suContact').trim(), phone:val('suPhone').trim(), email:val('suEmail').trim(), address:val('suAddr').trim(), opening:num('suOpen'), notes:val('suNotes').trim()});
  if (!id) DB.suppliers.push(s);
  logAct(id ? 'Edited supplier' : 'Added supplier', name);
  await save(); closeModal(); refresh(); toast('Supplier saved ✔');
}
async function deleteSupplier(id){
  const s = byId('suppliers', id);
  if (DB.purchases.some(p => p.supplierId === id)) return toast('This supplier has purchases and cannot be deleted', true);
  if (!(await confirmBox('Delete supplier "' + s.name + '"?', {danger:true, ok:'Delete'}))) return;
  DB.suppliers = DB.suppliers.filter(x => x.id !== id); await save(); closeModal(); refresh();
}
let PU = null;
function purchaseForm(id, sid){
  if (!need('purchases')) return;
  if (!DB.suppliers.length){ toast('Add a supplier first', true); return supplierForm(); }
  PU = {items:[], supplierId:sid || ''};
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>Record a purchase (stock received)</h2>
    <div class="form three"><label>Supplier *<select id="puSup">${sortBy(DB.suppliers, s => s.name).map(s => `<option value="${s.id}" ${s.id === PU.supplierId ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
      <label>Date<input id="puDate" type="date" value="${todayStr()}"></label><label>Supplier's invoice No.<input id="puInv"></label></div>
    <input id="puQ" style="margin-top:12px" placeholder="🔍 Add a product (name, SKU or barcode)…"><div id="puItems"></div>
    <div class="form three" style="margin-top:12px"><label>Paid now<input id="puPaid" type="number" step="0.01" min="0" placeholder="0"></label><label>Paid by<select id="puM">${['cash','bank','card'].map(k => `<option value="${k}">${PAY_METHODS[k]}</option>`).join('')}</select></label><label>Note<input id="puNote"></label></div>
    <div class="actions"><button class="btn" onclick="closeModal()">Cancel</button><button class="btn primary" onclick="savePurchase()">Save – add to stock</button></div>`, 'wide');
  attachAC($('puQ'), q => productSource(q).filter(x => !x.data.p.bundle), it => { const {p, v} = it.data; const ex = PU.items.find(i => i.pid === p.id && i.vid === v.id); if (ex) ex.qty++; else PU.items.push({pid:p.id, vid:v.id, name:p.name, vname:vName(v), qty:1, cost:Number(v.cost) || 0}); $('puQ').value = ''; puItems(); }, {autoFirst:true});
  puItems();
}
function puItems(){
  $('puItems').innerHTML = PU.items.length ? `<table class="small"><thead><tr><th>Item</th><th style="width:100px">Qty</th><th style="width:130px">Unit cost</th><th class="num">Amount</th><th></th></tr></thead><tbody>${PU.items.map((i, k) => `<tr><td>${esc(i.name)}${i.vname ? ' (' + esc(i.vname) + ')' : ''}</td><td><input type="number" min="0" value="${i.qty}" onchange="PU.items[${k}].qty=+this.value||0;puItems()"></td><td><input type="number" step="0.01" min="0" value="${i.cost}" onchange="PU.items[${k}].cost=+this.value||0;puItems()"></td><td class="num">${fmtN(i.qty * i.cost)}</td><td><button class="btn ghost sm" onclick="PU.items.splice(${k},1);puItems()">✕</button></td></tr>`).join('')}</tbody>
    <tfoot><tr><td colspan="3">Total</td><td class="num">${money(sum(PU.items, i => i.qty * i.cost))}</td><td></td></tr></tfoot></table>` : '<div class="empty small">Add the products you received.</div>';
}
async function savePurchase(){
  const items = PU.items.filter(i => i.qty > 0);
  if (!items.length) return toast('Add at least one product', true);
  const p = {id:uid(), no:nextNo('PUR'), date:val('puDate') || todayStr(), at:nowISO(), supplierId:val('puSup'), invoiceNo:val('puInv').trim(), items, total:r2(sum(items, i => i.qty * i.cost)), note:val('puNote').trim(), userId:CUR.id};
  DB.purchases.push(p);
  items.forEach(i => { const pr = prod(i.pid); bump(pr, 'stock', i.vid, i.qty); addMove(i.pid, i.vid, i.qty, 'purchase', p.no, supName(p.supplierId)); const v = variant(pr, i.vid); if (v && i.cost) v.cost = i.cost; if (pr && !pr.supplierId) pr.supplierId = p.supplierId; });
  const paid = num('puPaid');
  if (paid > 0) DB.supplierPayments.push({id:uid(), no:nextNo('SPY'), date:p.date, at:nowISO(), supplierId:p.supplierId, amount:paid, m:val('puM'), purchaseId:p.id, note:'Paid with ' + p.no, userId:CUR.id});
  logAct('Purchase', p.no + ' · ' + supName(p.supplierId) + ' · ' + money(p.total));
  resetResv();
  await save(); closeModal(); refresh(); toast('Purchase saved – stock added ✔');
}
function purchaseView(id){
  const p = byId('purchases', id);
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>${esc(p.no)} – ${esc(supName(p.supplierId))}</h2><p class="muted">${niceDate(p.date)}${p.invoiceNo ? ' · invoice ' + esc(p.invoiceNo) : ''}${p.note ? ' · ' + esc(p.note) : ''}</p>
    <table><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit cost</th><th class="num">Amount</th></tr></thead><tbody>${p.items.map(i => `<tr><td>${esc(i.name)}${i.vname ? ' (' + esc(i.vname) + ')' : ''}</td><td class="num">${qtyFmt(i.qty)}</td><td class="num">${fmtN(i.cost)}</td><td class="num">${fmtN(i.qty * i.cost)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="3">Total</td><td class="num">${money(p.total)}</td></tr></tfoot></table>
    <div class="actions"><button class="btn primary" onclick="closeModal()">Close</button></div>`);
}
function supPayForm(sid){
  if (!need('purchases')) return;
  openModal2(`<h2>Pay ${esc(supName(sid))}</h2><p class="muted small">We owe ${money(supplierBalance(sid))}</p><div class="form"><label>Amount<input id="spAmt" type="number" step="0.01" value="${supplierBalance(sid)}"></label><label>Method<select id="spM">${['cash','bank','card'].map(k => `<option value="${k}">${PAY_METHODS[k]}</option>`).join('')}</select></label><label>Date<input id="spDate" type="date" value="${todayStr()}"></label><label>Note / ref.<input id="spNote"></label></div>
    <div class="actions"><button class="btn" data-cancel onclick="closeModal2()">Cancel</button><button class="btn primary" onclick="saveSupPay('${sid}')">Save payment</button></div>`, 'narrow');
}
async function saveSupPay(sid){
  const a = num('spAmt'); if (!(a > 0)) return toast('Enter the amount', true);
  DB.supplierPayments.push({id:uid(), no:nextNo('SPY'), date:val('spDate') || todayStr(), at:nowISO(), supplierId:sid, amount:a, m:val('spM'), note:val('spNote').trim(), userId:CUR.id});
  logAct('Paid supplier', supName(sid) + ' · ' + money(a));
  await save(); closeModal2(); refresh(); toast('Payment saved ✔');
}
async function voidSupPay(id){
  const p = byId('supplierPayments', id);
  if (!(await confirmBox('Reverse payment ' + p.no + ' of ' + money(p.amount) + '?', {ok:'Reverse', danger:true}))) return;
  p.void = true; logAct('Reversed supplier payment', p.no); await save(); refresh();
}

/* ===================== Expenses ===================== */
const EXF = {r:'month', from:'', to:'', cat:''};
function viewExpenses(){
  const [a, b] = rangeDates(EXF.r, EXF.from, EXF.to);
  const list = sortBy(DB.expenses.filter(e => inRange(e.date, a, b) && (!EXF.cat || e.category === EXF.cat)), e => e.date + e.no, true);
  const byCat = groupBy(list, e => e.category);
  EX_LIST = list;
  main.innerHTML = pageHead('Expenses', 'Advertising, packing, rent, salaries and other costs – used to work out your net profit', can('expenses') ? `<button class="btn primary" onclick="expenseForm()">+ Add expense</button>` : '') +
    `<div class="card"><div class="toolbar">${rangePicker('EXF', EXF, 'refresh()').replace('<div class="toolbar">', '').replace(/<\/div>$/, '')}
      <select onchange="EXF.cat=this.value;refresh()"><option value="">All categories</option>${DB.settings.expenseCats.map(c => `<option ${EXF.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select><span class="grow"></span>${exportBtns('exportExpenses')}</div></div>
    <div class="grid2"><div class="card"><h3>By category · ${money(sum(list, e => e.amount))}</h3>${hBars(sortBy(Object.entries(byCat).map(([k, v]) => ({label:k, value:r2(sum(v, e => e.amount))})), r => -r.value), {color:'var(--acc)'})}</div>
    <div class="card flush"><div class="tablewrap" style="max-height:480px"><table><thead><tr><th>Date</th><th>Category</th><th>Description</th><th class="num">Amount</th></tr></thead><tbody>
    ${list.map(e => `<tr class="click" onclick="expenseForm('${e.id}')"><td>${niceDate(e.date)}</td><td>${esc(e.category)}</td><td class="small">${esc(e.description || '')}${e.m ? ' <span class="muted">· ' + esc(payLabel(e.m)) + '</span>' : ''}</td><td class="num"><b>${money(e.amount)}</b></td></tr>`).join('') || '<tr><td colspan="4" class="empty">No expenses in this period.</td></tr>'}
    </tbody></table></div></div></div>`;
}
let EX_LIST = [];
function exportExpenses(fmt){
  const [a, b] = rangeDates(EXF.r, EXF.from, EXF.to);
  reportOut(fmt, 'Expenses', rangeLabel(a, b), [{l:'Date', v:e => e.date}, {l:'No', v:e => e.no}, {l:'Category', v:e => e.category}, {l:'Description', v:e => e.description}, {l:'Paid by', v:e => payLabel(e.m)}, {l:'Amount', n:1, v:e => e.amount}], EX_LIST, false);
}
function expenseForm(id){
  if (!need('expenses')) return;
  const e = id ? byId('expenses', id) : {date:todayStr(), category:DB.settings.expenseCats[0], amount:'', m:'cash', description:''};
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>${id ? 'Edit expense' : 'Add expense'}</h2>
    <div class="form"><label>Date<input id="exDate" type="date" value="${esc(e.date)}"></label><label>Category<select id="exCat">${uniq([...DB.settings.expenseCats, e.category]).map(c => `<option ${c === e.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
      <label>Amount<input id="exAmt" type="number" step="0.01" min="0" value="${e.amount}"></label><label>Paid by<select id="exM">${['cash','bank','card','online'].map(k => `<option value="${k}" ${k === e.m ? 'selected' : ''}>${PAY_METHODS[k]}</option>`).join('')}</select></label>
      <label class="full">Description<input id="exDesc" value="${esc(e.description || '')}"></label></div>
    <p class="small muted">Courier charges, COD fees and payment-gateway fees recorded on orders are counted automatically – don't add them here again.</p>
    <div class="actions">${id ? `<button class="btn danger left" onclick="deleteExpense('${id}')">Delete</button>` : ''}<button class="btn" onclick="closeModal()">Cancel</button><button class="btn primary" onclick="saveExpense('${id || ''}')">Save</button></div>`, 'narrow');
}
async function saveExpense(id){
  const a = num('exAmt'); if (!(a > 0)) return toast('Enter the amount', true);
  const e = id ? byId('expenses', id) : {id:uid(), no:nextNo('EXP'), at:nowISO(), userId:CUR.id};
  Object.assign(e, {date:val('exDate') || todayStr(), category:val('exCat'), amount:a, m:val('exM'), description:val('exDesc').trim()});
  if (!id) DB.expenses.push(e);
  logAct(id ? 'Edited expense' : 'Expense', e.category + ' · ' + money(a));
  await save(); closeModal(); refresh(); toast('Expense saved ✔');
}
async function deleteExpense(id){
  if (!(await confirmBox('Delete this expense?', {danger:true, ok:'Delete'}))) return;
  const e = byId('expenses', id); DB.expenses = DB.expenses.filter(x => x.id !== id); logAct('Deleted expense', e.category + ' · ' + money(e.amount));
  await save(); closeModal(); refresh();
}

VIEWS.suppliers = viewSuppliers;
VIEWS.expenses = viewExpenses;
