/* ===================== Products & Stock: products, variants, bundles, stock, returned & damaged, movements ===================== */
'use strict';

const PF = {q:'', cat:'', brand:'', show:'active'}, SF2 = {q:'', only:''}, MVF = {q:'', r:'30d', kind:''};
function viewProducts(){
  const tabs = tabsBar('products', [['list','📦 Products'], ['stock','📊 Stock'], ['back','↩ Returned & damaged'], ['moves','🔄 Stock movements']]);
  const t = TABS.products;
  let body = '';
  if (t === 'list') body = productList();
  else if (t === 'stock') body = stockList();
  else if (t === 'back') body = returnedList();
  else body = movesList();
  const low = lowStockList().length;
  main.innerHTML = pageHead('Products & Stock', `${plural(DB.products.length, 'product')}${low ? ` · <span class="red">${low} low on stock</span>` : ''}`,
    `${can('products') ? `<button class="btn" onclick="importProducts()">⬆ Import Excel / CSV</button><button class="btn" onclick="productForm(null,true)">+ Bundle / combo</button><button class="btn primary" onclick="productForm()">+ Add product</button>` : ''}`) + tabs + body;
}
function prodTotalAvail(p){ return r2(sum(p.variants, v => availQty(p, v.id))); }
function prodTotalHand(p){ return r2(sum(p.variants, v => onHand(p, v.id))); }
function priceRange(p){ const ps = p.variants.map(v => Number(v.price) || 0); const a = Math.min(...ps), b = Math.max(...ps); return a === b ? money(a) : money(a) + ' – ' + money(b); }
function filteredProducts(){
  const q = PF.q.trim();
  return DB.products.filter(p => (PF.show === 'all' || (PF.show === 'active' ? p.active !== false : PF.show === 'low' ? !p.bundle && p.variants.some(v => availQty(p, v.id) <= reorderOf(p, v)) : PF.show === 'bundle' ? p.bundle : p.active === false))
    && (!PF.cat || p.category === PF.cat) && (!PF.brand || p.brand === PF.brand)
    && (!q || Math.max(matchScore(p.name, q), matchScore(p.code, q), ...p.variants.map(v => Math.max(matchScore(v.sku, q), matchScore(v.barcode, q))), matchScore(p.brand, q), matchScore(p.category, q)) > 0));
}
function productList(){
  const list = sortBy(filteredProducts(), p => p.name);
  const pg = pageSlice('prods', list, 80);
  const vc = can('viewCost');
  return `<div class="card"><div class="toolbar">${searchBox('pq', PF.q, '🔍 Name, SKU, barcode, brand…', 'PF.q=this.value;PAGES.prods=0')}
    <select onchange="PF.cat=this.value;refresh()"><option value="">All categories</option>${categories().map(c => `<option ${PF.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    ${brands().length ? `<select onchange="PF.brand=this.value;refresh()"><option value="">All brands</option>${brands().map(c => `<option ${PF.brand === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>` : ''}
    <select onchange="PF.show=this.value;refresh()">${[['active','In use'],['low','Low stock'],['bundle','Bundles & combos'],['off','Not in use'],['all','All']].map(([k, l]) => `<option value="${k}" ${PF.show === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <span class="grow"></span>${exportBtns('exportProducts')}</div></div>
  <div class="card flush"><div class="tablewrap"><table><thead><tr><th>Product</th><th>Category</th><th>Variants</th><th class="num">Price</th>${vc ? '<th class="num">Cost</th>' : ''}<th class="num">On hand</th><th class="num">Reserved</th><th class="num">Available</th></tr></thead><tbody>
  ${pg.rows.map(p => { const av = p.bundle ? availQty(p, 'v0') : prodTotalAvail(p); const low = !p.bundle && p.variants.some(v => availQty(p, v.id) <= reorderOf(p, v));
    return `<tr class="click" onclick="productView('${p.id}')"><td><div class="pname">${thumb(p)}<div><b>${esc(p.name)}</b>${p.bundle ? ' <span class="badge violet">Bundle</span>' : ''}${p.active === false ? ' <span class="badge grey">Not in use</span>' : ''}<div class="small mono">${esc(p.code || p.variants[0].sku || '')}</div></div></div></td>
    <td class="small">${esc(p.category || '')}${p.brand ? `<div class="muted">${esc(p.brand)}</div>` : ''}</td><td class="small">${p.variants.length > 1 ? plural(p.variants.length, 'variant') : '—'}</td><td class="num">${priceRange(p)}</td>
    ${vc ? `<td class="num muted">${fmtN(costOf(p, p.variants[0]))}</td>` : ''}<td class="num">${p.bundle ? '—' : qtyFmt(prodTotalHand(p))}</td><td class="num">${p.bundle ? '—' : qtyFmt(r2(sum(p.variants, v => reservedQty(p.id, v.id))))}</td>
    <td class="num"><b class="${low || av <= 0 ? 'red' : ''}">${qtyFmt(av)}</b></td></tr>`; }).join('') || `<tr><td colspan="8" class="empty">${DB.products.length ? 'No products match.' : 'No products yet. Click <b>+ Add product</b>.'}</td></tr>`}
  </tbody></table></div>${pg.bar}</div>`;
}
function exportProducts(fmt){
  const rows = [];
  sortBy(filteredProducts(), p => p.name).forEach(p => p.variants.forEach(v => rows.push({p, v})));
  const vc = can('viewCost');
  reportOut(fmt, 'Products', niceDate(todayStr()), [{l:'Product', v:x => x.p.name}, {l:'Variant', v:x => vName(x.v)}, {l:'SKU', v:x => skuOf(x.p, x.v)}, {l:'Barcode', v:x => x.v.barcode}, {l:'Category', v:x => x.p.category}, {l:'Brand', v:x => x.p.brand},
    ...(vc ? [{l:'Cost', n:1, v:x => costOf(x.p, x.v)}] : []), {l:'Price', n:1, v:x => x.v.price}, {l:'Wholesale price', n:1, v:x => x.v.wholesale || ''}, {l:'Weight (kg)', n:1, v:x => x.v.weight || ''},
    {l:'On hand', n:1, v:x => onHand(x.p, x.v.id)}, {l:'Reserved', n:1, v:x => reservedQty(x.p.id, x.v.id)}, {l:'Available', n:1, v:x => availQty(x.p, x.v.id)}, {l:'Damaged', n:1, v:x => damagedQty(x.p, x.v.id)}, {l:'Returned', n:1, v:x => returnedQty(x.p, x.v.id)}, {l:'Restock alert at', n:1, v:x => reorderOf(x.p, x.v)}], rows);
}

/* ---------- product details ---------- */
function productView(id){
  const p = prod(id); if (!p) return;
  const vc = can('viewCost');
  const sold = {};
  DB.orders.filter(o => DONE_ST.has(o.status) || TRANSIT_ST.has(o.status)).forEach(o => o.items.forEach(i => { if (i.pid === p.id){ sold[i.vid] = (sold[i.vid] || 0) + i.qty - (i.retQty || 0); } }));
  const moves = sortBy(DB.moves.filter(m => m.pid === p.id), m => m.at, true).slice(0, 40);
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button>
    <div class="prod-hero">${p.image ? `<img src="${imgURL(p.image)}" alt="">` : `<div class="ph">${p.bundle ? '🎁' : '📦'}</div>`}<div style="flex:1"><h2 style="margin-bottom:4px">${esc(p.name)}</h2>
      <div class="muted">${esc([p.category, p.brand, p.code].filter(Boolean).join(' · '))}</div>${p.description ? `<p class="small">${esc(p.description)}</p>` : ''}
      ${p.supplierId ? `<div class="small">Supplier: <b>${esc(supName(p.supplierId))}</b></div>` : ''}
      ${p.bundle ? `<div class="small" style="margin-top:6px"><b>Contains:</b> ${(p.parts || []).map(pt => { const q = prod(pt.pid); return esc(itemName(q, variant(q, pt.vid))) + ' × ' + qtyFmt(pt.qty); }).join(', ')}</div>` : ''}</div></div>
    <table><thead><tr><th>Variant</th><th>SKU / barcode</th><th class="num">Price</th>${vc ? '<th class="num">Cost</th>' : ''}<th class="num">On hand</th><th class="num">Reserved</th><th class="num">Available</th><th class="num">Damaged</th><th class="num">Returned</th><th class="num">Sold</th></tr></thead><tbody>
    ${p.variants.map(v => `<tr><td><b>${esc(vName(v) || 'Standard')}</b></td><td class="mono">${esc(v.sku || '')}${v.barcode ? '<br>' + esc(v.barcode) : ''}</td><td class="num">${fmtN(v.price)}${v.wholesale ? `<div class="small muted">W: ${fmtN(v.wholesale)}</div>` : ''}</td>${vc ? `<td class="num muted">${fmtN(costOf(p, v))}</td>` : ''}
      <td class="num">${p.bundle ? '—' : qtyFmt(onHand(p, v.id))}</td><td class="num">${p.bundle ? '—' : qtyFmt(reservedQty(p.id, v.id))}</td><td class="num"><b class="${availQty(p, v.id) <= reorderOf(p, v) ? 'red' : ''}">${qtyFmt(availQty(p, v.id))}</b></td>
      <td class="num">${damagedQty(p, v.id) || ''}</td><td class="num">${returnedQty(p, v.id) || ''}</td><td class="num">${qtyFmt(sold[v.id] || 0)}</td></tr>`).join('')}</tbody></table>
    <h3 style="margin-top:16px">Stock movements</h3>
    <div class="tablewrap" style="max-height:220px"><table class="small"><tbody>${moves.map(m => `<tr><td>${niceDT(m.at)}</td><td>${esc(vName(variant(p, m.vid)) || '')}</td><td>${esc(MOVE_KINDS[m.kind] || m.kind)}${m.bucket && m.bucket !== 'stock' ? ` <span class="badge ${m.bucket === 'dmg' ? 'red' : 'amber'}">${m.bucket === 'dmg' ? 'damaged' : 'returned'}</span>` : ''}</td><td>${esc(m.ref || '')} ${esc(m.note || '')}</td><td class="num"><b class="${m.qty < 0 ? 'red' : 'green'}">${m.qty > 0 ? '+' : ''}${qtyFmt(m.qty)}</b></td></tr>`).join('') || '<tr><td class="muted">No movements yet.</td></tr>'}</tbody></table></div>
    <div class="actions">${can('deleteProducts') ? `<button class="btn danger left" onclick="deleteProduct('${p.id}')">Delete</button>` : ''}
      ${can('stock') && !p.bundle ? `<button class="btn" onclick="adjustForm('${p.id}')">± Adjust stock</button>` : ''}${can('products') ? `<button class="btn" onclick="productForm('${p.id}')">✏️ Edit</button>` : ''}<button class="btn primary" onclick="closeModal()">Close</button></div>`, 'wide');
}

/* ---------- add / edit product ---------- */
let PE = null;
function productForm(id, bundle){
  if (!need('products')) return;
  const p = id ? JSON.parse(JSON.stringify(prod(id))) : {id:'', name:'', code:'', category:'', brand:'', description:'', image:'', supplierId:'', active:true, bundle:!!bundle, parts:[], options:[], variants:[{id:'v0', attrs:{}, sku:'', barcode:'', cost:'', price:'', wholesale:'', weight:'', reorder:''}], stock:{}, dmg:{}, ret:{}};
  PE = {p, opening:{}};
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>${id ? 'Edit ' + (p.bundle ? 'bundle' : 'product') : p.bundle ? 'New bundle / combo offer' : 'Add product'}</h2>
    <div class="grid-img"><div class="img-drop" id="peImg" onclick="peImage()"></div><div class="form">
      <label class="full">Name *<input id="peName" value="${esc(p.name)}" placeholder="${p.bundle ? 'e.g. Summer combo – 2 T-shirts + cap' : 'e.g. Cotton T-shirt'}"></label>
      <label>Category<input id="peCat" value="${esc(p.category || '')}" list="peCats"><datalist id="peCats">${categories().map(c => `<option>${esc(c)}</option>`).join('')}</datalist></label>
      <label>Brand<input id="peBrand" value="${esc(p.brand || '')}" list="peBrands"><datalist id="peBrands">${brands().map(c => `<option>${esc(c)}</option>`).join('')}</datalist></label>
      <label>Product code / SKU<input id="peCode" value="${esc(p.code || '')}" placeholder="Made automatically if empty"></label>
      ${p.bundle ? '' : `<label>Main supplier<select id="peSup"><option value="">—</option>${sortBy(DB.suppliers, s => s.name).map(s => `<option value="${s.id}" ${s.id === p.supplierId ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>`}
      <label class="full">Description<textarea id="peDesc" rows="2">${esc(p.description || '')}</textarea></label>
      <label class="check"><input type="checkbox" id="peActive" ${p.active !== false ? 'checked' : ''}> In use (shown when making orders)</label>
    </div></div>
    ${p.bundle ? `<h3 style="margin-top:14px">🎁 What is in this bundle</h3><input id="peBq" placeholder="🔍 Add a product to the bundle…"><div id="peParts"></div>` : `
    <h3 style="margin-top:14px">🎨 Options <span class="hint" style="display:inline">– e.g. Size: S, M, L · Colour: Red, Blue (leave empty for a product without variants)</span></h3>
    <div id="peOpts"></div>`}
    <h3 style="margin-top:14px">${p.bundle ? '💲 Price' : '💲 Prices, codes & stock'}</h3>
    <div id="peVars"></div>
    <div class="actions"><button class="btn" onclick="closeModal()">Cancel</button><button class="btn primary" onclick="saveProduct()">Save</button></div>`, 'xwide');
  peImgDraw();
  if (p.bundle){ attachAC($('peBq'), q => productSource(q).filter(x => !x.data.p.bundle), it => { PE.p.parts.push({pid:it.data.p.id, vid:it.data.v.id, qty:1}); $('peBq').value = ''; peParts(); peVars(); }, {autoFirst:true}); peParts(); }
  else peOpts();
  peVars();
}
function peImgDraw(){ const b = $('peImg'); const im = PE.p.image; b.style.backgroundImage = im ? `url(${imgURL(im)})` : ''; b.innerHTML = im ? `<button class="btn sm rm" onclick="event.stopPropagation();PE.p.image='';peImgDraw()">✕</button>` : '🖼️<br>Add picture'; }
async function peImage(){ const id = await pickImage(); if (id){ PE.p.image = id; peImgDraw(); } }
function peOpts(){
  const o = PE.p.options;
  $('peOpts').innerHTML = o.map((op, i) => `<div class="opt-row"><input value="${esc(op.name)}" placeholder="Option name, e.g. Size" style="width:170px" onchange="PE.p.options[${i}].name=this.value.trim();peGen()">
      <input value="${esc(op.values.join(', '))}" placeholder="Values separated by commas, e.g. S, M, L, XL" class="grow" onchange="PE.p.options[${i}].values=this.value.split(',').map(x=>x.trim()).filter(Boolean);peGen()">
      <button class="btn ghost sm" onclick="PE.p.options.splice(${i},1);peGen()">✕</button></div>`).join('') +
    (o.length < 3 ? `<button class="btn sm" onclick="PE.p.options.push({name:'${o.length ? 'Colour' : 'Size'}',values:[]});peOpts()">+ Add option</button>` : '');
}
/* make one variant for every combination of option values (keeps existing variants) */
function peGen(){
  const p = PE.p, ops = p.options.filter(o => o.name && o.values.length);
  let combos = [{}];
  ops.forEach(o => { const n = []; combos.forEach(c => o.values.forEach(v => n.push(Object.assign({}, c, {[o.name]:v})))); combos = n; });
  if (combos.length > 300) return toast('Too many combinations (more than 300)', true);
  const old = p.variants;
  const key = a => JSON.stringify(Object.keys(a).sort().map(k => [k, a[k]]));
  const first = old[0] || {};
  p.variants = combos.map(a => { const ex = old.find(v => key(v.attrs) === key(a)); return ex || {id:Object.keys(a).length ? uid() : 'v0', attrs:a, sku:'', barcode:'', cost:first.cost ?? '', price:first.price ?? '', wholesale:first.wholesale ?? '', weight:first.weight ?? '', reorder:''}; });
  if (combos.length === 1 && !Object.keys(combos[0]).length && old.length === 1) p.variants[0] = Object.assign(old[0], {attrs:{}});
  peOpts(); peVars();
}
function peParts(){
  $('peParts').innerHTML = PE.p.parts.length ? `<table class="small"><tbody>${PE.p.parts.map((pt, i) => { const q = prod(pt.pid); return `<tr><td>${esc(itemName(q, variant(q, pt.vid)))}</td><td style="width:110px"><input type="number" min="1" value="${pt.qty}" onchange="PE.p.parts[${i}].qty=Math.max(1,+this.value||1);peVars()"></td><td class="num">${money(priceOf(q, variant(q, pt.vid)) * pt.qty)}</td><td><button class="btn ghost sm" onclick="PE.p.parts.splice(${i},1);peParts();peVars()">✕</button></td></tr>`; }).join('')}</tbody></table>`
    : '<div class="muted small">Add the products that are sold together.</div>';
}
function peVars(){
  const p = PE.p, vc = can('viewCost'), multi = p.variants.length > 1 || Object.keys(p.variants[0].attrs || {}).length;
  const f = (i, k, t, ph) => `<input ${t ? 'type="number" step="0.01" min="0"' : ''} value="${esc(p.variants[i][k] ?? '')}" placeholder="${ph || ''}" oninput="PE.p.variants[${i}].${k}=this.value">`;
  if (p.bundle){
    const partsPrice = r2(sum(p.parts, pt => { const q = prod(pt.pid); return priceOf(q, variant(q, pt.vid)) * pt.qty; }));
    $('peVars').innerHTML = `<div class="form three"><label>Bundle price *${f(0, 'price', 1)}<span class="hint">Items bought separately: ${money(partsPrice)}</span></label><label>SKU${f(0, 'sku')}</label><label>Barcode${f(0, 'barcode')}</label><label>Weight (kg)${f(0, 'weight', 1)}</label></div>
      <p class="small muted">A bundle has no stock of its own: it uses the stock of the products inside it.${vc ? ' Cost: ' + money(costOf(p, p.variants[0])) : ''}</p>`;
    return;
  }
  $('peVars').innerHTML = `<div class="tablewrap"><table class="vars"><thead><tr>${multi ? '<th>Variant</th>' : ''}<th>SKU</th><th>Barcode</th>${vc ? '<th>Cost</th>' : ''}<th>Selling price *</th><th>Wholesale</th><th>Weight kg</th><th>Restock alert at</th>${PE.p.id ? '' : '<th>Opening stock</th>'}</tr></thead><tbody>
    ${p.variants.map((v, i) => `<tr>${multi ? `<td class="nowrap"><b>${esc(vName(v))}</b></td>` : ''}<td>${f(i, 'sku', 0, 'auto')}</td><td>${f(i, 'barcode')}</td>${vc ? `<td>${f(i, 'cost', 1)}</td>` : ''}<td>${f(i, 'price', 1)}</td><td>${f(i, 'wholesale', 1)}</td><td>${f(i, 'weight', 1)}</td><td>${f(i, 'reorder', 1, String(DB.settings.lowStockDefault ?? 3))}</td>
      ${PE.p.id ? '' : `<td><input type="number" min="0" value="${PE.opening[v.id] ?? ''}" oninput="PE.opening['${v.id}']=this.value"></td>`}</tr>`).join('')}</tbody></table></div>
    ${multi && p.variants.length > 1 ? `<div class="toolbar small" style="margin-top:6px"><span class="muted">Copy the first row's</span><button class="btn sm" onclick="peCopy('price')">price</button>${vc ? `<button class="btn sm" onclick="peCopy('cost')">cost</button>` : ''}<button class="btn sm" onclick="peCopy('wholesale')">wholesale</button><button class="btn sm" onclick="peCopy('weight')">weight</button><span class="muted">to all variants</span></div>` : ''}
    ${PE.p.id ? '<p class="small muted">To change stock, use <b>± Adjust stock</b> or record a purchase.</p>' : ''}`;
}
function peCopy(k){ const v0 = PE.p.variants[0][k]; PE.p.variants.forEach(v => v[k] = v0); peVars(); }
async function saveProduct(){
  const p = PE.p;
  p.name = val('peName').trim(); if (!p.name) return toast('Please enter the product name', true);
  p.category = val('peCat').trim(); p.brand = val('peBrand').trim(); p.description = val('peDesc').trim(); p.active = checked('peActive');
  if ($('peSup')) p.supplierId = val('peSup');
  let code = val('peCode').trim();
  if (p.bundle && !p.parts.length) return toast('Add the products that are in the bundle', true);
  const nums = ['cost','price','wholesale','weight','reorder'];
  for (const v of p.variants){ nums.forEach(k => { v[k] = v[k] === '' || v[k] === undefined || v[k] === null ? (k === 'reorder' || k === 'wholesale' || k === 'weight' ? '' : 0) : r2(toNum(v[k])); }); }
  if (p.variants.some(v => !(v.price > 0)) && !(await confirmBox('Some variants have no selling price. Save anyway?', {ok:'Save'}))) return;
  // codes must be unique
  const mine = new Set(); const others = new Set();
  DB.products.filter(x => x.id !== p.id).forEach(x => { if (x.code) others.add(x.code.toLowerCase()); x.variants.forEach(v => { if (v.sku) others.add(v.sku.toLowerCase()); if (v.barcode) others.add('b:' + v.barcode.toLowerCase()); }); });
  if (!code){ code = nextCode(); }
  if (others.has(code.toLowerCase())) return toast('The code ' + code + ' is already used by another product', true);
  p.code = code; bumpCode(code);
  const multi = p.variants.length > 1;
  for (const [i, v] of p.variants.entries()){
    v.sku = String(v.sku || '').trim(); v.barcode = String(v.barcode || '').trim();
    if (!v.sku) v.sku = multi ? code + '-' + (i + 1) : code;
    if (others.has(v.sku.toLowerCase()) || mine.has(v.sku.toLowerCase()) && multi) return toast('The SKU ' + v.sku + ' is used twice', true);
    if (v.barcode && others.has('b:' + v.barcode.toLowerCase())) return toast('The barcode ' + v.barcode + ' is already used by another product', true);
    mine.add(v.sku.toLowerCase());
  }
  const isNew = !p.id;
  if (isNew){
    p.id = uid(); p.createdAt = todayStr(); p.stock = {}; p.dmg = {}; p.ret = {};
    DB.products.push(p);
    if (!p.bundle) p.variants.forEach(v => { const q = toNum(PE.opening[v.id]); if (q){ bump(p, 'stock', v.id, q); addMove(p.id, v.id, q, 'opening'); } });
  } else {
    const cur = prod(p.id);
    const keep = {stock:cur.stock, dmg:cur.dmg, ret:cur.ret};   // stock is changed only by adjustments, purchases and orders
    Object.keys(cur).forEach(k => delete cur[k]);
    Object.assign(cur, p, keep);
  }
  logAct(isNew ? 'Added product' : 'Edited product', p.name);
  resetResv();
  await save(); closeModal(); refresh(); toast('Product saved ✔');
}
async function deleteProduct(id){
  if (!need('deleteProducts')) return;
  const p = prod(id);
  const used = DB.orders.some(o => o.items.some(i => i.pid === id || (i.parts || []).some(pt => pt.pid === id))) || DB.products.some(b => b.bundle && (b.parts || []).some(pt => pt.pid === id));
  if (used) return toast('This product is used in orders or bundles. Turn off "In use" instead of deleting it.', true);
  if (!(await confirmBox(`Delete "${p.name}"?`, {danger:true, ok:'Delete'}))) return;
  DB.products = DB.products.filter(x => x.id !== id);
  logAct('Deleted product', p.name);
  await save(); closeModal(); refresh(); toast('Product deleted');
}

/* ---------- stock ---------- */
function stockRows(){
  const rows = [];
  DB.products.filter(p => !p.bundle && !p.service).forEach(p => p.variants.forEach(v => rows.push({p, v, hand:onHand(p, v.id), res:reservedQty(p.id, v.id), av:availQty(p, v.id), dmg:damagedQty(p, v.id), ret:returnedQty(p, v.id), cost:costOf(p, v)})));
  return rows;
}
function stockList(){
  const q = SF2.q.trim();
  let rows = stockRows().filter(r => !q || matchScore(itemName(r.p, r.v), q) > 0 || matchScore(r.v.sku, q) > 0 || matchScore(r.v.barcode, q) > 0);
  if (SF2.only === 'low') rows = rows.filter(r => r.av <= reorderOf(r.p, r.v));
  if (SF2.only === 'out') rows = rows.filter(r => r.av <= 0);
  rows = sortBy(rows, r => itemName(r.p, r.v));
  const all = stockRows();
  const vc = can('accounting') || can('viewCost');
  const pg = pageSlice('stock', rows, 150);
  return `<div class="stats"><div class="stat"><div class="l">Items in stock</div><div class="n">${qtyFmt(sum(all, r => r.hand))}</div></div><div class="stat"><div class="l">Reserved for orders</div><div class="n">${qtyFmt(sum(all, r => r.res))}</div></div>
    <div class="stat ${lowStockList().length ? 'warn' : ''} click" onclick="SF2.only='low';refresh()"><div class="l">Low or out of stock</div><div class="n">${lowStockList().length}</div></div>
    ${vc ? `<div class="stat"><div class="l">Stock value (at cost)</div><div class="n">${money(sum(all, r => Math.max(0, r.hand) * r.cost))}</div><div class="d">+ ${money(sum(all, r => r.ret * r.cost))} returned · ${money(sum(all, r => r.dmg * r.cost))} damaged</div></div>` : ''}</div>
  <div class="card"><div class="toolbar">${searchBox('sq', SF2.q, '🔍 Product, SKU or barcode…', 'SF2.q=this.value;PAGES.stock=0')}
    <select onchange="SF2.only=this.value;refresh()">${[['','All'],['low','Low stock'],['out','Out of stock']].map(([k, l]) => `<option value="${k}" ${SF2.only === k ? 'selected' : ''}>${l}</option>`).join('')}</select><span class="grow"></span>${exportBtns('exportStock')}</div></div>
  <div class="card flush"><div class="tablewrap"><table><thead><tr><th>Product / variant</th><th>SKU</th><th class="num">On hand</th><th class="num">Reserved</th><th class="num">Available</th><th class="num">Damaged</th><th class="num">Returned</th>${vc ? '<th class="num">Value</th>' : ''}<th></th></tr></thead><tbody>
  ${pg.rows.map(r => `<tr><td><b>${esc(r.p.name)}</b>${vName(r.v) ? ' <span class="muted">' + esc(vName(r.v)) + '</span>' : ''}</td><td class="mono">${esc(r.v.sku || '')}</td><td class="num">${qtyFmt(r.hand)}</td><td class="num">${r.res ? qtyFmt(r.res) : ''}</td>
    <td class="num"><b class="${r.av <= reorderOf(r.p, r.v) ? 'red' : ''}">${qtyFmt(r.av)}</b>${r.av <= reorderOf(r.p, r.v) ? ` <span class="badge red">${r.av <= 0 ? 'Out' : 'Low'}</span>` : ''}</td><td class="num">${r.dmg || ''}</td><td class="num">${r.ret || ''}</td>${vc ? `<td class="num">${money(Math.max(0, r.hand) * r.cost)}</td>` : ''}
    <td class="num">${can('stock') ? `<button class="btn sm" onclick="adjustForm('${r.p.id}','${r.v.id}')">±</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="9" class="empty">Nothing to show.</td></tr>'}
  </tbody></table></div>${pg.bar}</div>`;
}
function exportStock(fmt){
  const vc = can('accounting') || can('viewCost');
  const rows = sortBy(stockRows(), r => itemName(r.p, r.v));
  reportOut(fmt, 'Stock', 'Stock on ' + niceDate(todayStr()), [{l:'Product', v:r => r.p.name}, {l:'Variant', v:r => vName(r.v)}, {l:'SKU', v:r => r.v.sku}, {l:'On hand', n:1, v:r => r.hand}, {l:'Reserved', n:1, v:r => r.res}, {l:'Available', n:1, v:r => r.av}, {l:'Damaged', n:1, v:r => r.dmg}, {l:'Returned', n:1, v:r => r.ret},
    ...(vc ? [{l:'Unit cost', n:1, v:r => r.cost}, {l:'Stock value', n:1, v:r => r2(Math.max(0, r.hand) * r.cost)}] : [])], rows);
}
function adjustForm(pid, vid){
  if (!need('stock')) return;
  const p = prod(pid);
  openModal2(`<button class="btn ghost modal-x" data-cancel onclick="closeModal2()">✕</button><h2>Adjust stock – ${esc(p.name)}</h2>
    <div class="form"><label class="full">Variant<select id="adV">${p.variants.map(v => `<option value="${v.id}" ${v.id === vid ? 'selected' : ''}>${esc(vName(v) || 'Standard')} · on hand ${qtyFmt(onHand(p, v.id))}</option>`).join('')}</select></label>
      <label class="full">What happened?<select id="adKind" onchange="$('adCountL').style.display=this.value==='count'?'':'none';$('adQtyL').style.display=this.value==='count'?'none':''">
        <option value="count">I counted the stock – set the exact quantity</option><option value="add">Add items (found, gift, made…)</option><option value="remove">Remove items (lost, used, sample…)</option><option value="damage">Move items to damaged</option></select></label>
      <label id="adCountL">Counted quantity on hand<input id="adCount" type="number" step="1"></label>
      <label id="adQtyL" style="display:none">Quantity<input id="adQty" type="number" step="1" min="0"></label>
      <label class="full">Note / reason<input id="adNote"></label></div>
    <div class="actions"><button class="btn" onclick="closeModal2()">Cancel</button><button class="btn primary" onclick="saveAdjust('${pid}')">Save</button></div>`, 'narrow');
}
async function saveAdjust(pid){
  const p = prod(pid), vid = val('adV'), k = val('adKind'), note = val('adNote').trim();
  let d = 0;
  if (k === 'count'){ if (val('adCount') === '') return toast('Enter the counted quantity', true); d = r2(num('adCount') - onHand(p, vid)); }
  else { const q = num('adQty'); if (!(q > 0)) return toast('Enter the quantity', true); d = k === 'add' ? q : -q; }
  if (!d) { closeModal2(); return toast('No change'); }
  bump(p, 'stock', vid, d);
  addMove(pid, vid, d, k === 'damage' ? 'damage' : 'adjust', '', note);
  if (k === 'damage'){ bump(p, 'dmg', vid, -d); addMove(pid, vid, -d, 'damage', '', note, 'dmg'); }
  logAct('Stock adjusted', itemName(p, variant(p, vid)) + ' ' + (d > 0 ? '+' : '') + qtyFmt(d) + (note ? ' · ' + note : ''));
  resetResv();
  await save(); closeModal2(); if (!$('modal').classList.contains('hidden')) productView(pid); refresh(); toast('Stock updated ✔');
}

/* ---------- returned & damaged stock ---------- */
function returnedList(){
  const rows = stockRows().filter(r => r.ret || r.dmg);
  return `<div class="card"><p class="muted" style="margin:0">Parcels that come back from the courier, and items customers return, wait here until you check them. Put good items back on sale, or mark them damaged. Damaged items can be written off or sent back to the supplier.</p></div>
  <div class="card flush"><div class="tablewrap"><table><thead><tr><th>Product / variant</th><th class="num">Returned – to check</th><th class="num">Damaged</th><th></th></tr></thead><tbody>
  ${rows.map(r => `<tr><td><b>${esc(r.p.name)}</b>${vName(r.v) ? ' <span class="muted">' + esc(vName(r.v)) + '</span>' : ''}</td><td class="num">${r.ret ? `<b class="amber">${qtyFmt(r.ret)}</b>` : ''}</td><td class="num">${r.dmg ? `<b class="red">${qtyFmt(r.dmg)}</b>` : ''}</td>
    <td class="num">${can('stock') ? `${r.ret ? `<button class="btn sm primary" onclick="moveBucket('${r.p.id}','${r.v.id}','ret','stock')">Back to stock</button> <button class="btn sm" onclick="moveBucket('${r.p.id}','${r.v.id}','ret','dmg')">Damaged</button>` : ''}
    ${r.dmg ? ` <button class="btn sm" onclick="moveBucket('${r.p.id}','${r.v.id}','dmg','stock')">Repaired – to stock</button> <button class="btn sm danger" onclick="moveBucket('${r.p.id}','${r.v.id}','dmg','out')">Write off / to supplier</button>` : ''}` : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Nothing waiting ✔</td></tr>'}
  </tbody></table></div></div>`;
}
async function moveBucket(pid, vid, from, to){
  const p = prod(pid), have = from === 'ret' ? returnedQty(p, vid) : damagedQty(p, vid);
  const q = await promptBox(itemName(p, variant(p, vid)), `How many? (up to ${qtyFmt(have)})`, have, {type:'number'});
  if (q === null) return;
  const n = Math.min(have, toNum(q)); if (!(n > 0)) return;
  let note = '';
  if (to === 'out'){ note = await promptBox('Write off', 'Reason (e.g. thrown away, returned to supplier)', ''); if (note === null) return; }
  bump(p, from, vid, -n); addMove(pid, vid, -n, to === 'stock' ? 'restock' : to === 'dmg' ? 'damage' : 'writeoff', '', note, from);
  if (to === 'stock'){ bump(p, 'stock', vid, n); addMove(pid, vid, n, 'restock', '', from === 'dmg' ? 'Repaired' : 'Checked – good'); }
  if (to === 'dmg'){ bump(p, 'dmg', vid, n); addMove(pid, vid, n, 'damage', '', 'Returned item damaged', 'dmg'); }
  logAct('Stock moved', itemName(p, variant(p, vid)) + ' ×' + qtyFmt(n) + ' ' + from + ' → ' + to + (note ? ' · ' + note : ''));
  resetResv();
  await save(); refresh(); toast('Done ✔');
}

/* ---------- movements ---------- */
function movesList(){
  const [a, b] = rangeDates(MVF.r, MVF.from, MVF.to);
  const q = MVF.q.trim();
  const list = sortBy(DB.moves.filter(m => inRange(m.at, a, b) && (!MVF.kind || m.kind === MVF.kind) && (!q || (() => { const p = prod(m.pid); return p && (matchScore(itemName(p, variant(p, m.vid)), q) > 0 || matchScore(m.ref, q) > 0); })())), m => m.at, true);
  const pg = pageSlice('moves', list, 150);
  MV_LIST = list;
  return `<div class="card"><div class="toolbar">${searchBox('mvq', MVF.q, '🔍 Product or order No.…', 'MVF.q=this.value;PAGES.moves=0')}
    <select onchange="MVF.kind=this.value;refresh()"><option value="">All movements</option>${Object.entries(MOVE_KINDS).map(([k, l]) => `<option value="${k}" ${MVF.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    ${rangePicker('MVF', MVF, 'refresh()').replace('<div class="toolbar">', '').replace(/<\/div>$/, '')}<span class="grow"></span>${exportBtns('exportMoves')}</div></div>
  <div class="card flush"><div class="tablewrap"><table><thead><tr><th>When</th><th>Product</th><th>Movement</th><th>Reference</th><th>User</th><th class="num">Qty</th></tr></thead><tbody>
  ${pg.rows.map(m => { const p = prod(m.pid); return `<tr><td class="small nowrap">${niceDT(m.at)}</td><td>${p ? esc(itemName(p, variant(p, m.vid))) : '—'}</td><td>${esc(MOVE_KINDS[m.kind] || m.kind)}${m.bucket && m.bucket !== 'stock' ? ` <span class="badge ${m.bucket === 'dmg' ? 'red' : 'amber'}">${m.bucket === 'dmg' ? 'damaged' : 'returned'}</span>` : ''}</td><td class="small">${esc(m.ref || '')} ${esc(m.note || '')}</td><td class="small">${esc(userName(m.userId))}</td><td class="num"><b class="${m.qty < 0 ? 'red' : 'green'}">${m.qty > 0 ? '+' : ''}${qtyFmt(m.qty)}</b></td></tr>`; }).join('') || '<tr><td colspan="6" class="empty">No movements in this period.</td></tr>'}
  </tbody></table></div>${pg.bar}</div>`;
}
let MV_LIST = [];
function exportMoves(fmt){
  const [a, b] = rangeDates(MVF.r, MVF.from, MVF.to);
  reportOut(fmt, 'Stock movements', rangeLabel(a, b), [{l:'Date', v:m => m.at.replace('T', ' ')}, {l:'Product', v:m => { const p = prod(m.pid); return p ? p.name : ''; }}, {l:'Variant', v:m => { const p = prod(m.pid); return vName(variant(p, m.vid)); }},
    {l:'Movement', v:m => MOVE_KINDS[m.kind] || m.kind}, {l:'Stock', v:m => m.bucket === 'dmg' ? 'Damaged' : m.bucket === 'ret' ? 'Returned' : 'Main'}, {l:'Reference', v:m => m.ref}, {l:'Note', v:m => m.note}, {l:'User', v:m => userName(m.userId)}, {l:'Quantity', n:1, v:m => m.qty}], MV_LIST);
}

/* ---------- import products from Excel / CSV ---------- */
async function importProducts(){
  if (!need('products')) return;
  const f = await pickFile('.xlsx,.xls,.csv');
  if (!f) return;
  let sheets; try { sheets = await readSheetFile(f); } catch(e){ return toast(e.message, true); }
  const sh = sheets.find(s => s.rows.length > 1); if (!sh) return toast('No rows found', true);
  const H = sh.rows[0];
  const F = [['name','Product name *',['product name','name','item','product','title']], ['variant','Variant (e.g. Red / M)',['variant','option','size','colour','color']], ['sku','SKU / code',['sku','code','item code','product code']], ['barcode','Barcode',['barcode','ean','upc']],
    ['category','Category',['category','type']], ['brand','Brand',['brand']], ['cost','Cost price',['cost','cost price','buying price','purchase price']], ['price','Selling price',['price','selling price','retail price','sale price']], ['wholesale','Wholesale price',['wholesale']], ['weight','Weight (kg)',['weight']], ['stock','Stock quantity',['stock','quantity','qty','on hand']]];
  IMPP = {sh, F, file:f.name};
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>Import products</h2><p class="small muted">${esc(f.name)} · ${plural(sh.rows.length - 1, 'row')}. Rows with the same product name and a variant become one product with variants. Existing SKUs are updated (prices only; stock is added as an adjustment).</p>
    <div class="form">${F.map(([k, l, h]) => `<label>${esc(l)}${colSelect('ip_' + k, H, guessCol(H, h))}</label>`).join('')}</div>
    <div class="actions"><button class="btn" onclick="closeModal()">Cancel</button><button class="btn primary" onclick="doImportProducts()">Import</button></div>`, 'wide');
}
let IMPP = null;
async function doImportProducts(){
  const m = {}; IMPP.F.forEach(([k]) => m[k] = +val('ip_' + k));
  if (m.name < 0) return toast('Choose the product name column', true);
  const g = (r, k) => m[k] >= 0 ? String(r[m[k]] || '').trim() : '';
  let added = 0, updated = 0;
  IMPP.sh.rows.slice(1).forEach(r => {
    const name = g(r, 'name'); if (!name) return;
    const sku = g(r, 'sku'), vtext = g(r, 'variant');
    let p = null, v = null;
    if (sku) DB.products.some(x => { const y = x.variants.find(z => (z.sku || '').toLowerCase() === sku.toLowerCase()); if (y){ p = x; v = y; return true; } return false; });
    if (!p) p = DB.products.find(x => norm(x.name) === norm(name) && !x.bundle);
    if (!p){ p = {id:uid(), name, code:'', category:g(r, 'category'), brand:g(r, 'brand'), description:'', image:'', supplierId:'', active:true, options:[], variants:[], stock:{}, dmg:{}, ret:{}, createdAt:todayStr()}; DB.products.push(p); added++; }
    if (!v && vtext){
      v = p.variants.find(z => norm(vName(z)) === norm(vtext));
      if (!v){ if (p.variants.length === 1 && !Object.keys(p.variants[0].attrs).length && p.variants[0].id === 'v0' && !onHand(p, 'v0') && p.variants[0].price === undefined){ p.variants = []; }
        v = {id:uid(), attrs:{Variant:vtext}, sku:'', barcode:'', cost:0, price:0}; p.variants.push(v); if (!p.options.length) p.options = [{name:'Variant', values:[]}]; p.options[0].values = uniq([...(p.options[0].values || []), vtext]); }
    }
    if (!v) v = p.variants[0] || (p.variants[0] = {id:'v0', attrs:{}, sku:'', barcode:'', cost:0, price:0});
    else if (!added) updated++;
    if (sku && !v.sku) v.sku = sku;
    if (g(r, 'barcode')) v.barcode = g(r, 'barcode');
    ['cost','price','wholesale','weight'].forEach(k => { if (g(r, k) !== '') v[k] = r2(toNum(g(r, k))); });
    if (g(r, 'category') && !p.category) p.category = g(r, 'category');
    const q = toNum(g(r, 'stock')); if (q){ bump(p, 'stock', v.id, q); addMove(p.id, v.id, q, 'opening', '', 'Imported from ' + IMPP.file); }
  });
  DB.products.forEach(p => { if (!p.code) p.code = nextCode(), bumpCode(p.code); p.variants.forEach((v, i) => { if (!v.sku) v.sku = p.variants.length > 1 ? p.code + '-' + (i + 1) : p.code; }); });
  logAct('Imported products', IMPP.file + ' · ' + added + ' new');
  resetResv();
  await save(); closeModal(); refresh(); toast(`${plural(added, 'new product')} imported ✔`);
}

VIEWS.products = viewProducts;
