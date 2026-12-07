/* ===================== Expenses ===================== */
'use strict';

const EXF = {r:'month', from:'', to:'', cat:''};

function viewExpenses(){
  const [a, b] = rangeDates(EXF.r, EXF.from, EXF.to);
  const all = DB.expenses.filter(e => inRange(e.date, a, b));
  const list = sortBy(all.filter(e => !EXF.cat || e.category === EXF.cat), e => e.date + (e.at || ''), true);
  const byCat = groupBy(all, e => e.category);
  main.innerHTML = pageHead('Expenses', rangeLabel(a, b), `<button class="btn" onclick="expensesPDF()">⬇ PDF</button><button class="btn" onclick="expenseCats()">Categories</button><button class="btn primary" onclick="expenseForm()">+ Add expense</button>`) + `
  <div class="card"><div class="toolbar">${rangePicker('EXF', EXF, 'refresh()')}
    <select onchange="EXF.cat=this.value;refresh()"><option value="">All categories</option>${DB.settings.expenseCats.map(c => `<option ${EXF.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div></div>
  <div class="stats">${stat('Total expenses', money(sum(list, e => e.amount)))}${stat('Entries', list.length)}${stat('Paid in cash', money(sum(list.filter(e => e.m === 'cash'), e => e.amount)))}${stat('Bank / cheque / card', money(sum(list.filter(e => e.m !== 'cash'), e => e.amount)))}</div>
  <div class="grid2" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)">
    <div class="card flush"><div class="tablewrap"><table><thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Paid by</th><th class="num">Amount</th><th>By</th><th></th></tr></thead><tbody>
    ${list.map(e => `<tr><td>${niceDate(e.date)}</td><td><span class="badge blue">${esc(e.category)}</span></td><td>${esc(e.description || '')}${e.staffId ? ` <small class="muted">· ${esc(staffName(e.staffId))}</small>` : ''}</td>
      <td class="small">${payLabel(e.m)}${e.chqNo ? ' #' + esc(e.chqNo) : ''}</td><td class="num"><b>${money(e.amount)}</b></td><td class="small">${esc(userName(e.userId))}</td>
      <td class="num"><button class="btn sm" onclick="expenseForm('${e.id}')">Edit</button></td></tr>`).join('') || '<tr><td colspan="7" class="empty">No expenses in this period.</td></tr>'}
    </tbody></table></div></div>
    <div class="card"><h3>By category</h3>${hBars(sortBy(Object.entries(byCat).map(([k, v]) => ({label:k, value:r2(sum(v, e => e.amount))})), x => -x.value), {color:SERIES[1]})}</div>
  </div>`;
}
function staffName(id){ const s = byId('staff', id); return s ? s.name : '—'; }
function expensesPDF(){
  const [a, b] = rangeDates(EXF.r, EXF.from, EXF.to);
  const list = sortBy(DB.expenses.filter(e => inRange(e.date, a, b) && (!EXF.cat || e.category === EXF.cat)), e => e.date);
  const byCat = groupBy(list, e => e.category);
  exportPDF('Expenses', rangeLabel(a, b) + (EXF.cat ? ' · ' + EXF.cat : ''),
    '<h2>By category</h2>' + tableHTML([{l:'Category', k:x => esc(x[0])}, {l:'Entries', n:1, k:x => x[1].length}, {l:'Total', n:1, k:x => money(sum(x[1], e => e.amount))}], sortBy(Object.entries(byCat), x => -sum(x[1], e => e.amount)), ['Total', list.length, money(sum(list, e => e.amount))]) +
    '<h2>All expenses</h2>' + tableHTML([{l:'Date', k:e => niceDate(e.date)}, {l:'Category', k:e => esc(e.category)}, {l:'Description', k:e => esc(e.description || '') + (e.staffId ? ' (' + esc(staffName(e.staffId)) + ')' : '')}, {l:'Paid by', k:e => payLabel(e.m)}, {l:'Amount', n:1, k:e => money(e.amount)}], list, ['Total', '', '', '', money(sum(list, e => e.amount))]),
    'Expenses ' + a + ' to ' + b);
}
function expenseForm(id, preset){
  if (!need('expenses')) return;
  const e = id ? byId('expenses', id) : null;
  const d = Object.assign({date:todayStr(), m:'cash', category:'', amount:'', description:''}, preset || {}, e || {});
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>${e ? 'Edit expense' : 'Add expense'}</h2>
    <div class="form">
      <label>Category<select id="exCat" onchange="$('exStaffL').style.display=['Salary','Staff advance'].includes(this.value)?'':'none'">${DB.settings.expenseCats.map(c => `<option ${c === d.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
      <label>Amount (${cs()})<input id="exAmt" type="number" step="0.01" min="0" value="${d.amount}" autofocus></label>
      <label>Date<input id="exDate" type="date" value="${d.date}"></label>
      <label>Paid by<select id="exM" onchange="$('exChq').style.display=this.value==='cheque'?'':'none'">${['cash','bank','card','cheque'].map(m => `<option value="${m}" ${m === d.m ? 'selected' : ''}>${payLabel(m)}</option>`).join('')}</select></label>
      <div id="exChq" class="full" style="${d.m === 'cheque' ? '' : 'display:none'}"><div class="form three"><label>Cheque no.<input id="exChqNo" value="${esc(d.chqNo || '')}"></label><label>Bank<input id="exBank" value="${esc(d.bank || '')}"></label><label>Cheque date<input id="exChqDate" type="date" value="${d.chqDate || todayStr()}"></label></div></div>
      <label class="full" id="exStaffL" style="${['Salary','Staff advance'].includes(d.category) ? '' : 'display:none'}">Staff member<select id="exStaff"><option value="">—</option>${DB.staff.filter(s => s.active !== false || s.id === d.staffId).map(s => `<option value="${s.id}" ${s.id === d.staffId ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
      <label class="full">Description<input id="exDesc" value="${esc(d.description)}" placeholder="e.g. October electricity bill"></label>
    </div>
    ${!e ? `<div class="small muted" style="margin-top:8px">Cash expenses are taken from the cash in hand.</div>` : ''}
    <div class="actions">${e ? `<button class="btn danger left" onclick="deleteExpense('${e.id}')">Delete</button>` : ''}<button class="btn" onclick="closeModal()">Cancel</button><button class="btn primary" onclick="saveExpense('${e ? e.id : ''}')">Save</button></div>`);
  if (!d.category) $('exStaffL').style.display = ['Salary','Staff advance'].includes(val('exCat')) ? '' : 'none';
}
async function saveExpense(id){
  const amt = r2(num('exAmt')); if (amt <= 0) return toast('Enter the amount', true);
  const m = val('exM'), date = val('exDate') || todayStr();
  if (m === 'cash' && !id && date === todayStr() && DB.settings.requireDay && !openDay()) return toast('Start the day first to pay cash expenses', true);
  const data = {category:val('exCat'), amount:amt, date, m, description:val('exDesc').trim(), staffId:['Salary','Staff advance'].includes(val('exCat')) ? (val('exStaff') || null) : null};
  if (m === 'cheque') Object.assign(data, {chqNo:val('exChqNo').trim(), bank:val('exBank').trim(), chqDate:val('exChqDate') || todayStr()});
  let e = id ? byId('expenses', id) : null;
  if (e){ Object.assign(e, data); if (e.chequeId){ const c = byId('cheques', e.chequeId); if (c) Object.assign(c, {amount:amt, number:data.chqNo || c.number, date:data.chqDate || c.date}); } logAct('Edited expense', e.no + ' · ' + money(amt)); }
  else {
    e = Object.assign({id:uid(), no:nextNo('EXP'), at:date === todayStr() ? nowISO() : date + 'T12:00:00', userId:CUR.id}, data);
    const pl = [{m, amt, chqNo:data.chqNo, bank:data.bank, chqDate:data.chqDate}];
    registerCheques(pl, 'out', data.description || data.category, 'expense', null, 'expense', e.no);
    if (pl[0].chequeId) e.chequeId = pl[0].chequeId;
    DB.expenses.push(e);
    logAct('Expense added', data.category + ' · ' + money(amt));
  }
  await save(); closeModal(); refresh(); toast('Expense saved');
}
async function deleteExpense(id){
  const e = byId('expenses', id);
  if (!(await confirmBox(`Delete this expense (${money(e.amount)})?`, {danger:true, ok:'Delete'}))) return;
  if (e.chequeId){ const c = byId('cheques', e.chequeId); if (c) c.status = 'cancelled'; }
  DB.expenses = DB.expenses.filter(x => x.id !== id);
  logAct('Deleted expense', e.category + ' · ' + money(e.amount));
  await save(); closeModal(); refresh();
}
function expenseCats(){
  openModal(`<h2>Expense categories</h2>
    <div id="ecList">${DB.settings.expenseCats.map((c, i) => `<div class="list-row"><span>${esc(c)}</span>${['Salary','Staff advance'].includes(c) ? '<span class="small muted">used by Staff</span>' : `<button class="btn sm ghost" onclick="DB.settings.expenseCats.splice(${i},1);save();expenseCats()">✕</button>`}</div>`).join('')}</div>
    <div class="inline" style="margin-top:10px"><input id="ecNew" placeholder="New category"><button class="btn primary" onclick="const v=val('ecNew').trim();if(v&&!DB.settings.expenseCats.includes(v)){DB.settings.expenseCats.push(v);save();expenseCats()}">Add</button></div>
    <div class="actions"><button class="btn" onclick="closeModal();refresh()">Done</button></div>`, 'narrow');
}
VIEWS.expenses = viewExpenses;
