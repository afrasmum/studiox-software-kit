/* ===================== Import orders in bulk from Excel / CSV ===================== */
'use strict';

const OI_FIELDS = [
  ['ref','Order reference (rows with the same ref become one order)',['order ref','order id','order no','order number','reference','ref','invoice']],
  ['date','Order date',['date','order date','created']],
  ['name','Customer name *',['customer name','name','customer','full name','receiver','recipient']],
  ['phone','Phone *',['phone','mobile','contact','phone number','telephone','tel']],
  ['phone2','Second phone',['phone 2','phone2','second phone','other phone','alt phone']],
  ['addr','Address *',['address','street','address line 1','delivery address']],
  ['addr2','Address line 2',['address 2','address line 2','area']],
  ['city','City / town',['city','town']],
  ['district','District / state',['district','state','province','region']],
  ['postcode','Postcode',['postcode','postal code','zip']],
  ['product','Product (name or SKU) *',['product','item','sku','product name','item name','description']],
  ['variant','Variant',['variant','size','colour','color','option']],
  ['qty','Quantity',['qty','quantity','pcs','units']],
  ['price','Unit price',['price','unit price','rate','amount']],
  ['disc','Discount',['discount']],
  ['ship','Delivery charge',['delivery','delivery charge','shipping','shipping fee','courier charge']],
  ['pay','Payment method (COD, bank, cash, online, card)',['payment','payment method','pay method','pay']],
  ['source','Order from (WhatsApp, Facebook…)',['source','channel','platform','order from']],
  ['notes','Notes / instructions',['note','notes','remark','remarks','instructions','comment']]
];
let OI = null;
async function importOrders(){
  if (!need('importOrders')) return;
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>Import orders from Excel or CSV</h2>
    <p>Each row is one product line. Rows with the same <b>order reference</b> (or, if there is none, the same phone number one after another) become one order with several items. Customers are found by phone number or created automatically.</p>
    <ol class="steps"><li>Download the template, or use your own sheet (you choose the columns in the next step).</li><li>Fill in your orders and save the file.</li><li>Click <b>Choose file…</b>.</li></ol>
    <div class="actions" style="justify-content:flex-start"><button class="btn" onclick="orderTemplate()">📗 Download template</button><button class="btn primary" onclick="oiPick()">Choose file…</button></div>
    <p class="small muted">Excel (.xlsx) and CSV files can be read. Old .xls files: open them in Excel and save as .xlsx first.</p>`);
}
function orderTemplate(){
  const p = DB.products[0], v = p && p.variants[0];
  exportRows('Order import template', OI_FIELDS.map(([k, l]) => ({l:l.replace(/ \*$/, '').replace(/ \(.*\)$/, ''), v:r => r[k]})),
    [{ref:'A1', date:todayStr(), name:'Nimali Perera', phone:'0771234567', phone2:'', addr:'12 Temple Road', addr2:'', city:'Kandy', district:'Kandy', postcode:'', product:p ? (v.sku || p.name) : 'SKU00001', variant:'', qty:2, price:p ? v.price : 1500, disc:'', ship:DB.settings.defaultShipFee || 350, pay:'COD', source:'Facebook', notes:'Call before delivery'},
     {ref:'A1', date:todayStr(), name:'Nimali Perera', phone:'0771234567', product:'(second item of the same order)', qty:1, price:900}], 'xlsx', null, true);
}
async function oiPick(){
  const f = await pickFile('.xlsx,.xls,.csv,.txt');
  if (!f) return;
  let sheets; try { sheets = await readSheetFile(f); } catch(e){ return toast(e.message, true); }
  const si = Math.max(0, sheets.findIndex(s => s.rows.length > 1));
  if (!sheets[si] || sheets[si].rows.length < 2) return toast('No rows found in this file', true);
  OI = {file:f.name, sheets, si, hr:0};
  oiMap();
}
function oiMap(){
  const sh = OI.sheets[OI.si], H = sh.rows[OI.hr] || [];
  const saved = DB.settings.orderImportMap || {};
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>Which column is which?</h2>
    <p class="small muted">${esc(OI.file)} · ${plural(sh.rows.length - OI.hr - 1, 'row')}</p>
    <div class="form">${OI.sheets.length > 1 ? `<label>Sheet<select onchange="OI.si=+this.value;oiMap()">${OI.sheets.map((s, i) => `<option value="${i}" ${i === OI.si ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}
      <label>Headings are in row<input type="number" min="1" value="${OI.hr + 1}" onchange="OI.hr=Math.max(0,(+this.value||1)-1);oiMap()"></label></div>
    <div class="form" style="margin-top:10px">${OI_FIELDS.map(([k, l, h]) => { const s = saved[k] !== undefined && saved[k + 'H'] && saved[k] < H.length && norm(H[saved[k]]) === norm(saved[k + 'H']) ? saved[k] : guessCol(H, h); return `<label>${esc(l)}${colSelect('oi_' + k, H, s)}</label>`; }).join('')}</div>
    <div class="form" style="margin-top:12px"><label>Status for the new orders<select id="oiSt"><option value="new">New</option><option value="pending">Confirmation pending</option><option value="confirmed">Confirmed (reserves stock)</option></select></label>
      <label>Products that are not found<select id="oiMiss"><option value="create">Add them as new products</option><option value="skip">Skip those rows</option></select></label></div>
    <div class="actions"><button class="btn" onclick="closeModal()">Cancel</button><button class="btn primary" onclick="oiPreview()">Next →</button></div>`, 'wide');
}
function oiPreview(){
  const m = {}; OI_FIELDS.forEach(([k]) => m[k] = +val('oi_' + k));
  const H = OI.sheets[OI.si].rows[OI.hr];
  const keep = {}; Object.entries(m).forEach(([k, i]) => { keep[k] = i; keep[k + 'H'] = i >= 0 ? H[i] : ''; });
  DB.settings.orderImportMap = keep;
  if (m.phone < 0 || m.product < 0) return toast('Choose at least the phone and product columns', true);
  OI.m = m; OI.st = val('oiSt'); OI.miss = val('oiMiss');
  const g = (r, k) => m[k] >= 0 ? String(r[m[k]] ?? '').trim() : '';
  const rows = OI.sheets[OI.si].rows.slice(OI.hr + 1).filter(r => r.some(x => String(x).trim()));
  const groups = []; let last = null;
  rows.forEach(r => {
    const ref = g(r, 'ref'), ph = g(r, 'phone');
    const key = ref ? 'r:' + ref : 'p:' + phoneKey(ph);
    if (last && last.key === key) last.rows.push(r); else { last = {key, rows:[r]}; groups.push(last); }
  });
  // merge non-adjacent rows that share a reference
  const byRef = {}; const merged = [];
  groups.forEach(gr => { if (gr.key.startsWith('r:') && byRef[gr.key]) byRef[gr.key].rows.push(...gr.rows); else { byRef[gr.key] = gr; merged.push(gr); } });
  const missing = new Set(); let bad = 0;
  const findProd = (name, vtext) => {
    const q = name.toLowerCase();
    for (const p of DB.products){ for (const v of p.variants){ if ((v.sku || '').toLowerCase() === q || (v.barcode || '').toLowerCase() === q) return {p, v}; } }
    const p = DB.products.find(x => norm(x.name) === norm(name)) || DB.products.find(x => (x.code || '').toLowerCase() === q);
    if (!p) return null;
    const v = vtext ? p.variants.find(x => norm(vName(x)) === norm(vtext) || Object.values(x.attrs || {}).some(a => norm(a) === norm(vtext))) : null;
    return {p, v:v || p.variants[0]};
  };
  OI.orders = merged.map(gr => {
    const r0 = gr.rows[0];
    const items = gr.rows.map(r => { const nm = g(r, 'product'); if (!nm) return null; const hit = findProd(nm, g(r, 'variant')); if (!hit) missing.add(nm); return {nm, vtext:g(r, 'variant'), hit, qty:toNum(g(r, 'qty')) || 1, price:g(r, 'price') !== '' ? toNum(g(r, 'price')) : null, disc:toNum(g(r, 'disc'))}; }).filter(Boolean);
    const o = {name:g(r0, 'name'), phone:g(r0, 'phone'), phone2:g(r0, 'phone2'), addr:{line1:g(r0, 'addr'), line2:g(r0, 'addr2'), city:g(r0, 'city'), district:g(r0, 'district'), postcode:g(r0, 'postcode'), country:''},
      date:parseAnyDate(g(r0, 'date')), ship:gr.rows.map(r => g(r, 'ship')).find(x => x !== '') , pay:g(r0, 'pay'), source:g(r0, 'source'), notes:gr.rows.map(r => g(r, 'notes')).filter(Boolean).join(' · '), items, ref:g(r0, 'ref')};
    o.problem = !o.phone ? 'No phone number' : !items.length ? 'No products' : !o.name ? 'No customer name' : '';
    if (o.problem) bad++;
    return o;
  });
  const okN = OI.orders.filter(o => !o.problem).length;
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>Check before importing</h2>
    <div class="stats"><div class="stat good"><div class="l">Orders to import</div><div class="n">${okN}</div></div><div class="stat ${bad ? 'warn' : ''}"><div class="l">Rows with problems (skipped)</div><div class="n">${bad}</div></div>
      <div class="stat ${missing.size ? 'warn' : ''}"><div class="l">Products not found</div><div class="n">${missing.size}</div><div class="d">${OI.miss === 'create' ? 'will be added as new products' : 'those lines are skipped'}</div></div></div>
    ${missing.size ? `<p class="small muted">Not found: ${[...missing].slice(0, 20).map(esc).join(', ')}${missing.size > 20 ? '…' : ''}</p>` : ''}
    <div class="tablewrap" style="max-height:320px"><table class="small"><thead><tr><th>Ref</th><th>Customer</th><th>Phone</th><th>City</th><th>Items</th><th>Problem</th></tr></thead><tbody>
    ${OI.orders.slice(0, 200).map(o => `<tr class="${o.problem ? 'void' : ''}"><td>${esc(o.ref || '')}</td><td>${esc(o.name)}</td><td>${esc(o.phone)}</td><td>${esc(o.addr.city)}</td><td>${o.items.map(i => esc(i.nm) + ' ×' + qtyFmt(i.qty) + (i.hit ? '' : ' <span class="badge amber">new</span>')).join(', ')}</td><td class="red">${esc(o.problem)}</td></tr>`).join('')}</tbody></table></div>
    <div class="actions"><button class="btn" onclick="oiMap()">← Back</button><button class="btn primary" onclick="oiImport()" ${okN ? '' : 'disabled'}>Import ${plural(okN, 'order')}</button></div>`, 'wide');
}
async function oiImport(){
  const made = {};
  let n = 0;
  const payOf = t => { const s = norm(t); if (!s) return DB.settings.defaultPay || 'cod'; if (s.includes('cod') || s.includes('cash on') || s.includes('delivery')) return 'cod'; if (s.includes('bank') || s.includes('transfer') || s.includes('deposit')) return 'bank'; if (s.includes('card')) return 'card'; if (s.includes('online') || s.includes('paid') || s.includes('gateway') || s.includes('payhere') || s.includes('koko')) return 'online'; if (s.includes('cash')) return 'cash'; return DB.settings.defaultPay || 'cod'; };
  for (const x of OI.orders){
    if (x.problem) continue;
    const items = [];
    for (const it of x.items){
      let hit = it.hit;
      if (!hit){
        if (OI.miss !== 'create') continue;
        const k = norm(it.nm);
        if (!made[k]){ const code = nextCode(); bumpCode(code); const p = {id:uid(), name:it.nm, code, category:'', brand:'', description:'', image:'', supplierId:'', active:true, options:[], variants:[{id:'v0', attrs:{}, sku:code, barcode:'', cost:0, price:r2(it.price || 0)}], stock:{}, dmg:{}, ret:{}, createdAt:todayStr()}; DB.products.push(p); made[k] = p; }
        hit = {p:made[k], v:made[k].variants[0]};
      }
      const {p, v} = hit;
      items.push({id:uid(), pid:p.id, vid:v.id, name:p.name, vname:vName(v), sku:skuOf(p, v), qty:it.qty, price:it.price !== null ? r2(it.price) : priceOf(p, v), disc:r2(it.disc || 0), cost:costOf(p, v), parts:p.bundle ? (p.parts || []).map(pt => Object.assign({}, pt)) : undefined, weight:Number(v.weight) || 0});
    }
    if (!items.length) continue;
    let c = customerByPhone(x.phone);
    if (!c){ c = {id:uid(), name:x.name, phone:x.phone, phone2:x.phone2, email:'', addresses:[], tags:[], notes:'', instructions:'', source:x.source, createdAt:todayStr()}; DB.customers.push(c); }
    if ((x.addr.line1 || x.addr.city) && !c.addresses.some(a => norm(a.line1) === norm(x.addr.line1) && norm(a.city) === norm(x.addr.city))) c.addresses.unshift(Object.assign({id:uid(), label:x.addr.city || 'Address'}, x.addr));
    const src = x.source ? ((DB.settings.sources || []).find(s => norm(s) === norm(x.source)) || x.source) : (DB.settings.defaultSource || 'WhatsApp');
    const o = calcOrder({id:uid(), no:nextOrderNo(), at:(x.date || todayStr()) + 'T' + nowISO().slice(11), source:src, status:'new', customerId:c.id, cname:x.name || c.name, phone:x.phone, phone2:x.phone2 || '', addr:x.addr, items,
      discType:'amt', discVal:0, shipFee:x.ship !== undefined && x.ship !== '' ? r2(toNum(x.ship)) : (Number(DB.settings.defaultShipFee) || 0), extras:[], pay:payOf(x.pay), cur:DB.settings.currencyCode || 'LKR', rate:1, notes:x.notes || '', instructions:'', userId:CUR.id, importRef:x.ref || '',
      log:[{s:'new', at:nowISO(), by:CUR.username, note:'Imported from ' + OI.file + (x.ref ? ' (ref ' + x.ref + ')' : '')}]});
    DB.orders.push(o);
    if (OI.st !== 'new') setStatus(o, OI.st, 'Import');
    n++;
  }
  logAct('Imported orders', OI.file + ' · ' + plural(n, 'order'));
  resetResv();
  await save(); closeModal(); OI = null; OF.st = 'all'; go('orders'); toast(plural(n, 'order') + ' imported ✔');
}
