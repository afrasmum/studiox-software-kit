/* ===================== Settings: business, orders, currencies, messages, printing, backups, users, log, updates, demo data ===================== */
'use strict';

const LOGF = {q:''};

function viewSettings(){
  const tabs = tabsBar('settings', [['shop','🏢 Business', can('settings')], ['orders','🧾 Orders & lists', can('settings')], ['cur','💱 Currencies', can('settings')], ['msgs','💬 Messages', can('settings')], ['print','🖨 Printing & labels', can('settings')],
    ['backup','💾 Backup & restore', can('settings')], ['users','👥 Users', can('users')], ['multi','🖧 Multi-computer', CUR.role === 'admin' || isTillMode()], ['log','📜 Activity log', CUR.role === 'admin'], ['update','⬆️ Software update', can('update')], ['account','🙂 My account']]);
  const t = TABS.settings;
  let body = '';
  if (t === 'shop') body = shopSettings();
  else if (t === 'orders') body = orderSettings();
  else if (t === 'cur') body = curSettings();
  else if (t === 'msgs') body = msgSettings();
  else if (t === 'print') body = printSettings();
  else if (t === 'backup') body = backupSection();
  else if (t === 'users') body = usersSection() + `<div class="card"><h3>🔑 Admin recovery code</h3><p class="muted">The recovery code resets the Admin password if it is forgotten. Create a new one if the old one was lost.</p><button class="btn" onclick="newRecoveryCode()">Create new recovery code</button></div>`;
  else if (t === 'log') body = activityLog();
  else if (t === 'multi') body = multiSection();
  else if (t === 'update') body = updateSection();
  else body = `<div class="card" style="max-width:560px"><h3>🙂 ${esc(CUR.name || CUR.username)}</h3><div class="kv"><span>Username</span><b>${esc(CUR.username)}</b></div><div class="kv"><span>User type</span><b>${ROLE_NAMES[CUR.role]}</b></div>
    <div class="actions" style="justify-content:flex-start"><button class="btn primary" onclick="myAccountForm()">Change name, username or password</button><button class="btn" onclick="lockApp()">🔒 Lock screen</button><button class="btn" onclick="logout()">Sign out</button></div></div>`;
  main.innerHTML = pageHead('Settings', 'STUDIO X OBM version ' + (window.POS_VERSION || '')) + tabs + body;
  if (t === 'shop') renderShopLogo();
  if (t === 'msgs') msgEdDraw();
  if (t === 'cur') curDraw();
  if (t === 'backup' && !isTillMode()) refreshBinfo().then(() => { if (state.view === 'settings' && TABS.settings === 'backup' && !modalOpen()){ const el = $('bkBox'); if (el) el.outerHTML = backupInner(); } });
}

/* ---------- business ---------- */
function shopSettings(){
  const s = DB.settings;
  return `<div class="grid2">
  <div class="card"><h3>🏢 Business details</h3><p class="muted small">Shown on invoices, labels and reports.</p>
    <div class="su-shop" style="margin-bottom:8px"><div class="st-logo" id="stLogo"></div>
      <div><b>Logo</b><div class="hint">Shown in the side bar, on invoices and on the sign-in screen.</div>
      <div class="actions" style="justify-content:flex-start;margin-top:6px"><button class="btn sm" onclick="changeShopLogo()">Choose picture…</button><button class="btn sm" id="stLogoRm" onclick="removeShopLogo()">Remove</button></div></div></div>
    <div class="form">
      <label class="full">Business name<input id="st_name" value="${esc(s.shopName)}"></label>
      <label>Phone<input id="st_phone" value="${esc(s.phone)}"></label>
      <label>Email<input id="st_email" value="${esc(s.email || '')}"></label>
      <label class="full">Address<input id="st_addr" value="${esc(s.address)}"></label>
      <label class="full">Website / Facebook page<input id="st_web" value="${esc(s.website || '')}"></label>
    </div></div>
  <div class="card"><h3>💱 Money & phone numbers</h3>
    <div class="form">
      <label>Currency symbol<input id="st_cur" value="${esc(cs())}" maxlength="6"><span class="hint">e.g. Rs., $, €, ₹</span></label>
      <label>Currency code<input id="st_curc" value="${esc(s.currencyCode || 'LKR')}" maxlength="5"><span class="hint">e.g. LKR, USD, EUR</span></label>
      <label>Country calling code<input id="st_cc" value="${esc(s.phoneCC || '')}" maxlength="4"><span class="hint">For WhatsApp links: 94 Sri Lanka, 91 India, 1 USA…</span></label>
      <label>Lock the screen after no use for (minutes)<input id="st_lock" type="number" min="0" value="${s.autoLockMin || 0}"><span class="hint">0 = never</span></label>
    </div>
    <p class="small muted">More currencies for orders from other countries: <b>Currencies</b> tab.</p></div>
  </div>
  <div class="actions" style="justify-content:flex-start"><button class="btn primary lg" onclick="saveShopSettings()">Save settings</button></div>
  ${can('deleteAll') ? `<div class="card" style="margin-top:20px;border-color:#f1c2c2"><h3>⚠️ Danger zone</h3><p class="muted">Erase everything – orders, customers, products, payments… (for example, to remove demo data and start fresh). User accounts and settings are kept. Make a backup first.</p>
    <button class="btn danger" onclick="eraseAll()">Erase all data</button>${CUR.role === 'admin' && !DB.orders.length ? ` <button class="btn" onclick="loadDemo()">Load demo data</button>` : ''}</div>` : ''}`;
}
async function saveShopSettings(){
  const s0 = DB.settings;
  Object.assign(DB.settings, {shopName:val('st_name').trim() || s0.shopName, phone:val('st_phone').trim(), email:val('st_email').trim(), address:val('st_addr').trim(), website:val('st_web').trim(),
    currency:val('st_cur').trim() || 'Rs.', currencyCode:(val('st_curc').trim() || 'LKR').toUpperCase(), phoneCC:val('st_cc').replace(/\D/g, ''), autoLockMin:Math.max(0, parseInt(val('st_lock')) || 0)});
  logAct('Changed settings', 'Business');
  await save(); updateSide(); toast('Settings saved ✔');
}
function renderShopLogo(){
  const b = $('stLogo'); if (!b) return;
  b.style.backgroundImage = DB.settings.logo ? `url(${imgURL(DB.settings.logo)})` : '';
  b.innerHTML = DB.settings.logo ? '' : '🏢';
  if ($('stLogoRm')) $('stLogoRm').style.display = DB.settings.logo ? '' : 'none';
}
async function changeShopLogo(){
  const id = await pickImage(); if (!id) return;
  DB.settings.logo = id; logAct('Changed logo');
  await save(); renderShopLogo(); updateSide(); toast('Logo saved');
}
async function removeShopLogo(){ DB.settings.logo = ''; await save(); renderShopLogo(); updateSide(); toast('Logo removed'); }

/* ---------- orders & lists ---------- */
function orderSettings(){
  const s = DB.settings;
  const list = (id, arr, hint) => `<label class="full">${hint}<textarea id="${id}" rows="4">${esc((arr || []).join('\n'))}</textarea><span class="hint">One per line.</span></label>`;
  return `<div class="grid2"><div class="card"><h3>🧾 Orders</h3><div class="form">
      <label>Order number starts with<input id="so_pre" value="${esc(s.orderPrefix || 'ORD')}" maxlength="8"><span class="hint">Next order: ${esc((s.orderPrefix || 'ORD') + (STATION > 1 ? STATION : ''))}-${Math.max((s.counters['#order' + (STATION > 1 ? STATION : '')] || 0) + 1, parseInt(s.orderStart) || 1001)}</span></label>
      <label>First order number<input id="so_start" type="number" min="1" value="${s.orderStart || 1001}"></label>
      <label>Package number starts with<input id="so_pkg" value="${esc(s.pkgPrefix || 'PKG')}" maxlength="8"></label>
      <label>Default "order from"<select id="so_src">${(s.sources || []).map(x => `<option ${x === s.defaultSource ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
      <label>Default payment method<select id="so_pay">${Object.entries(PAY_METHODS).map(([k, l]) => `<option value="${k}" ${k === s.defaultPay ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>Default delivery charge (${esc(cs())})<input id="so_ship" type="number" step="0.01" min="0" value="${s.defaultShipFee || 0}"><span class="hint">Courier rates can fill this in for you</span></label>
      <label>Restock alert when available stock is at or below<input id="so_low" type="number" min="0" value="${s.lowStockDefault ?? 3}"></label>
      <label>COD is overdue when not paid within (days after delivery)<input id="so_settle" type="number" min="1" value="${s.settleDays || 10}"></label>
      <label>Warn about a customer after this many refused parcels<input id="so_rr" type="number" min="1" value="${s.riskRefused || 1}"></label>
      <label>…or this many failed / returned deliveries<input id="so_rf" type="number" min="1" value="${s.riskFailed || 2}"></label>
    </div></div>
    <div class="card"><h3>📋 Lists</h3><div class="form">
      ${list('so_sources', s.sources, 'Where orders come from')}
      ${list('so_tags', s.tags, 'Customer tags')}
      ${list('so_exp', s.expenseCats, 'Expense categories')}
    </div></div></div>
  <div class="actions" style="justify-content:flex-start"><button class="btn primary lg" onclick="saveOrderSettings()">Save settings</button></div>`;
}
async function saveOrderSettings(){
  const lines = id => uniq(val(id).split('\n').map(x => x.trim()).filter(Boolean));
  const s = DB.settings;
  const sources = lines('so_sources'); if (!sources.length) return toast('Add at least one order source', true);
  Object.assign(s, {orderPrefix:val('so_pre').trim().replace(/[^A-Za-z0-9]/g, '') || 'ORD', orderStart:Math.max(1, parseInt(val('so_start')) || 1001), pkgPrefix:val('so_pkg').trim().replace(/[^A-Za-z0-9]/g, '') || 'PKG',
    defaultSource:val('so_src'), defaultPay:val('so_pay'), defaultShipFee:num('so_ship'), lowStockDefault:Math.max(0, num('so_low')), settleDays:Math.max(1, parseInt(val('so_settle')) || 10),
    riskRefused:Math.max(1, parseInt(val('so_rr')) || 1), riskFailed:Math.max(1, parseInt(val('so_rf')) || 2), sources, tags:lines('so_tags'), expenseCats:lines('so_exp').length ? lines('so_exp') : s.expenseCats});
  if (!s.sources.includes(s.defaultSource)) s.defaultSource = s.sources[0];
  logAct('Changed settings', 'Orders & lists');
  await save(); refresh(); toast('Settings saved ✔');
}

/* ---------- currencies ---------- */
let CURS = null;
function curSettings(){
  CURS = JSON.parse(JSON.stringify(DB.settings.currencies || []));
  return `<div class="card" style="max-width:820px"><h3>💱 Currencies</h3>
    <p>Your business currency is <b>${esc(DB.settings.currencyCode || 'LKR')} (${esc(cs())})</b> – reports and totals are always in this currency. Add other currencies if some customers pay in them; each order remembers the exchange rate used, so reports stay correct when rates change.</p>
    <div id="curBox"></div><div class="actions" style="justify-content:flex-start"><button class="btn sm" onclick="CURS.push({code:'USD',sym:'$',rate:300});curDraw()">+ Add currency</button></div>
    <div class="actions" style="justify-content:flex-start"><button class="btn primary" onclick="saveCurs()">Save currencies</button></div></div>`;
}
function curDraw(){
  const b = $('curBox'); if (!b) return;
  b.innerHTML = CURS.length ? `<table><thead><tr><th>Code</th><th>Symbol</th><th>1 unit = how much ${esc(cs())}</th><th></th></tr></thead><tbody>${CURS.map((c, i) => `<tr><td><input value="${esc(c.code)}" maxlength="5" oninput="CURS[${i}].code=this.value.toUpperCase().trim()"></td><td><input value="${esc(c.sym)}" maxlength="5" oninput="CURS[${i}].sym=this.value.trim()"></td><td><input type="number" step="0.0001" min="0" value="${c.rate}" oninput="CURS[${i}].rate=+this.value||0"></td><td><button class="btn ghost sm" onclick="CURS.splice(${i},1);curDraw()">✕</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted small">No other currencies.</p>';
}
async function saveCurs(){
  const base = DB.settings.currencyCode || 'LKR';
  const list = CURS.filter(c => c.code && c.code !== base);
  if (list.some(c => !(c.rate > 0))) return toast('Every currency needs an exchange rate', true);
  if (new Set(list.map(c => c.code)).size !== list.length) return toast('A currency is listed twice', true);
  DB.settings.currencies = list.map(c => ({code:c.code, sym:c.sym || c.code, rate:r2(c.rate * 10000) / 10000}));
  logAct('Changed settings', 'Currencies'); await save(); toast('Currencies saved ✔');
}

/* ---------- message templates ---------- */
let MSGS = null;
function msgSettings(){
  MSGS = JSON.parse(JSON.stringify(DB.settings.msgTemplates || []));
  return `<div class="card"><h3>💬 Ready-made messages</h3>
    <p class="muted small">Used by <b>Message customer</b> on each order (WhatsApp, Messenger, Instagram, Telegram, Viber, TikTok or copy). The words in curly brackets are filled in automatically:</p>
    <div class="pills">${['name','fullname','order','total','items','payment','address','courier','tracking','trackLink','codLine','cod','paid','balance','delivery','shop','phone','status'].map(k => `<span class="pill mono">{${k}}</span>`).join('')}</div>
    <div id="msgEd"></div>
    <div class="actions" style="justify-content:flex-start"><button class="btn sm" onclick="MSGS.push({id:uid(),name:'New message',text:'Hi {name}, '});msgEdDraw()">+ Add message</button><button class="btn sm ghost" onclick="MSGS=JSON.parse(JSON.stringify(DEFAULT_MSGS));msgEdDraw()">Reset to the standard messages</button></div>
    <div class="actions" style="justify-content:flex-start"><button class="btn primary" onclick="saveMsgs()">Save messages</button></div></div>`;
}
function msgEdDraw(){
  const b = $('msgEd'); if (!b) return;
  b.innerHTML = MSGS.map((m, i) => `<div class="msg-ed"><div class="inline"><input value="${esc(m.name)}" oninput="MSGS[${i}].name=this.value" style="font-weight:700"><button class="btn ghost sm" onclick="MSGS.splice(${i},1);msgEdDraw()">✕</button></div>
    <textarea rows="4" oninput="MSGS[${i}].text=this.value">${esc(m.text)}</textarea></div>`).join('');
}
async function saveMsgs(){
  const list = MSGS.filter(m => m.name.trim() && m.text.trim());
  if (!list.length) return toast('Keep at least one message', true);
  DB.settings.msgTemplates = list; logAct('Changed settings', 'Messages'); await save(); toast('Messages saved ✔');
}

/* ---------- printing & labels ---------- */
function printSettings(){
  const s = DB.settings, L = s.label;
  return `<div class="grid2"><div class="card"><h3>🧾 Invoices & receipts</h3><div class="form">
      <label class="full">Message at the bottom of invoices<input id="sp_foot" value="${esc(s.invoiceFooter || '')}"></label>
      <label class="full">Note on every invoice <span class="hint">e.g. bank details, exchange policy</span><textarea id="sp_note" rows="3">${esc(s.invoiceNote || '')}</textarea></label>
      <label>Receipt paper width<select id="sp_w"><option value="80" ${s.receiptWidth != 58 ? 'selected' : ''}>80 mm</option><option value="58" ${s.receiptWidth == 58 ? 'selected' : ''}>58 mm</option></select></label>
      <label class="check" style="align-self:end"><input type="checkbox" id="sp_bc" ${s.invoiceBarcode ? 'checked' : ''}> Barcode of the order number</label>
      <label class="check full"><input type="checkbox" id="sp_silent" ${BINFO && BINFO.silentPrint ? 'checked' : ''}> Quick print – print straight to the default printer without the print window <span class="hint">Takes effect next time STUDIO X OBM is opened. Leave off if you use two printers (A4 and label).</span></label></div></div>
    <div class="card"><h3>🏷 Shipping labels</h3><div class="form">
      <label class="full">Label size<select id="sp_ls">${Object.entries(LABEL_SIZES).map(([k, v]) => `<option value="${k}" ${k === L.size ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
      <label class="full">Barcode on the label<select id="sp_lb"><option value="pkg" ${L.barcode === 'pkg' ? 'selected' : ''}>Our package number</option><option value="order" ${L.barcode === 'order' ? 'selected' : ''}>Order number</option><option value="tracking" ${L.barcode === 'tracking' ? 'selected' : ''}>Courier tracking number (when known)</option></select></label>
      <label class="check"><input type="checkbox" id="sp_li" ${L.showItems ? 'checked' : ''}> List the items</label>
      <label class="check"><input type="checkbox" id="sp_lf" ${L.showFrom ? 'checked' : ''}> Show "From" (your business)</label>
      <label class="check"><input type="checkbox" id="sp_ln" ${L.showNote ? 'checked' : ''}> Show customer instructions</label></div>
      <p class="small muted">Thermal label printers: set the paper size in the printer's own settings to the same size (for example 100 × 150 mm).</p>
      <div class="actions" style="justify-content:flex-start"><button class="btn" onclick="testDocs('label')">👁 Preview a label</button><button class="btn" onclick="testDocs('invoice')">👁 Preview an invoice</button><button class="btn" onclick="testDocs('receipt')">Receipt</button><button class="btn" onclick="testDocs('slip')">Packing slip</button></div></div></div>
  <div class="actions" style="justify-content:flex-start"><button class="btn primary lg" onclick="savePrintSettings()">Save settings</button></div>`;
}
async function savePrintSettings(){
  Object.assign(DB.settings, {invoiceFooter:val('sp_foot').trim(), invoiceNote:val('sp_note').trim(), receiptWidth:parseInt(val('sp_w')) || 80, invoiceBarcode:checked('sp_bc')});
  Object.assign(DB.settings.label, {size:val('sp_ls'), barcode:val('sp_lb'), showItems:checked('sp_li'), showFrom:checked('sp_lf'), showNote:checked('sp_ln')});
  logAct('Changed settings', 'Printing');
  try { await api('/api/config', 'POST', {silentPrint:checked('sp_silent')}); await refreshBinfo(); } catch(e){}
  await save(); toast('Settings saved ✔');
}
function sampleOrder(){
  const o = calcOrder({id:'test', no:(DB.settings.orderPrefix || 'ORD') + '-1001', pkg:(DB.settings.pkgPrefix || 'PKG') + '000001', at:nowISO(), source:'WhatsApp', status:'ready', cname:'Nimali Perera', phone:'077 123 4567', phone2:'071 765 4321',
    addr:{line1:'No. 25, Temple Road', line2:'Near the post office', city:'Kandy', district:'Kandy', postcode:'20000', country:''}, items:[{name:'Cotton T-shirt', vname:'Blue / M', sku:'SKU00001-2', qty:2, price:1850, disc:0, cost:900}, {name:'Canvas tote bag', vname:'', sku:'SKU00002', qty:1, price:2400, disc:200, cost:1100}],
    discType:'amt', discVal:0, shipFee:350, extras:[], pay:'cod', courierId:(DB.couriers[0] || {}).id || '', tracking:'TRK100200300', weight:0.8, instructions:'Please call before delivery', log:[]});
  return o;
}
function testDocs(kind){
  const o = sampleOrder();
  const keep = DB.orders; DB.orders = [o];
  try { previewHTML(orderDocHTML(kind, [o]), 'Sample ' + (DOC_NAMES[kind] || '').toLowerCase(), kind === 'receipt' ? 'narrow' : 'wide'); }
  finally { DB.orders = keep; }
}

/* ---------- backups ---------- */
function backupSection(){
  if (isTillMode()) return `<div class="card" style="max-width:720px"><h3>💾 Backups</h3><p>This is an extra computer. The business data – and its automatic, Google Drive and USB backups – are on the main computer <b>${esc((BINFO && BINFO.mainName) || '')}</b>. Open <b>Settings → Backup &amp; restore</b> there.</p></div>`;
  return backupInner() + `<div class="card"><h3>♻️ Restore from a backup</h3>
    <p class="muted">Choose a backup file (.zip from "Save backup to…", or .json.gz from the automatic or Google Drive folders). This <b>replaces all current data</b>. A safety backup of the current data is made first.</p>
    <div class="actions" style="justify-content:flex-start"><button class="btn" onclick="restoreBackup()">⬆ Choose backup file…</button><button class="btn" onclick="openFolder('data')">Open data folder</button></div></div>`;
}
function backupInner(){
  const b = BINFO || {};
  const row = (k, v) => `<div class="kv"><span>${k}</span>${v}</div>`;
  const acts = h => `<div class="actions" style="justify-content:flex-start">${h}</div>`;
  const ft = s => s ? niceDT(s.slice(0, 19)) : 'Never';
  return `<div id="bkBox"><div class="card"><h3>💾 Automatic backup – every hour</h3>
    <p>All your data (and pictures) is backed up on this computer <b>every hour</b> and each time STUDIO X OBM is closed. The last 7 days of hourly backups and about 4 months of daily backups are kept.</p>
    ${row('Last automatic backup', `<b>${ft(b.lastAuto)}</b>`)}${row('Backup folder', `<code>${esc(b.autoDir || '')}</code>`)}
    ${acts(`<button class="btn primary" onclick="bkAction('now')">Back up now</button><button class="btn" onclick="openFolder('auto')">Open backup folder</button><button class="btn" onclick="bkAction('choose-auto')">Change folder</button>`)}</div>
  <div class="card"><h3>☁️ Google Drive backup</h3>
    <p>Keeps a copy safe online in case this computer is lost or broken. Needs the free <b>Google Drive for desktop</b> app installed and signed in.</p>
    ${row('Last Google Drive backup', `<b>${ft(b.lastDrive)}</b>`)}${row('Google Drive folder', b.driveDir ? `<code>${esc(b.driveDir)}</code>` : '<span class="badge amber">Not found yet</span>')}
    ${acts(`<button class="btn primary" onclick="driveBackup()">Back up to Google Drive</button><button class="btn" onclick="bkAction('choose-drive')">Choose Drive folder</button>${b.driveDir ? `<button class="btn" onclick="openFolder('drive')">Open folder</button>` : ''}`)}</div>
  <div class="card"><h3>🗂️ Local backup (USB drive or any folder)</h3>
    <p>Saves one .zip file with all your data and pictures – keep it on a USB flash drive or external disk.</p>
    ${row('Last saved copy', `<b>${ft(b.lastCopy)}</b>`)}${acts(`<button class="btn primary" onclick="bkAction('copy')">Save backup to…</button>`)}</div></div>`;
}
async function bkAction(kind){
  const busy = {now:'Backing up…', copy:'Choose where to save the backup…', 'choose-auto':'Choose a folder…', 'choose-drive':'Choose your Google Drive folder…'};
  toast(busy[kind]);
  try {
    const r = await api('/api/backup/' + kind, 'POST');
    if (r && r.cancelled) toast('Cancelled');
    else if (kind === 'choose-drive'){ await refreshBinfo(); return driveBackup(); }
    else { toast(kind === 'choose-auto' ? 'Backup folder changed ✔' : 'Backup saved ✔'); if (kind === 'copy') logAct('Saved backup copy', r.path || ''); }
  } catch(e){ toast(e.message, true); }
  await refreshBinfo();
  if (state.view === 'settings' || state.view === 'dashboard') refresh();
}
async function driveBackup(){
  toast('Backing up to Google Drive…');
  try {
    const r = await api('/api/backup/drive', 'POST');
    if (r && r.needFolder){
      if (await confirmBox('The Google Drive folder was not found on this computer.\n\nIf Google Drive for desktop is installed and signed in, click OK and choose your "My Drive" folder (usually on drive G:).', {ok:'Choose folder'})) return bkAction('choose-drive');
      return;
    }
    toast('Backed up to Google Drive ✔'); logAct('Backed up to Google Drive');
  } catch(e){ toast(e.message, true); }
  await refreshBinfo();
  if (state.view === 'settings' || state.view === 'dashboard') refresh();
}
async function openFolder(w){ try { await api('/api/open?which=' + w, 'POST'); } catch(e){ toast(e.message, true); } }
async function restoreBackup(){
  if (!(await confirmBox('Restoring replaces ALL current data with the data in the backup file.\nA safety backup of the current data is made first.', {danger:true, ok:'Choose backup file…', title:'Restore from backup'}))) return;
  toast('Choose the backup file…');
  try {
    const r = await api('/api/backup/restore', 'POST');
    if (r && r.cancelled) return toast('Cancelled');
    toast('Backup restored ✔ Reloading…');
    setTimeout(() => location.reload(), 900);
  } catch(e){ toast(e.message, true); }
}

/* ---------- activity log ---------- */
function activityLog(){
  const q = LOGF.q.trim().toLowerCase();
  const list = DB.log.slice().reverse().filter(l => !q || (l.action + ' ' + l.detail + ' ' + l.user).toLowerCase().includes(q)).slice(0, 500);
  return `<div class="card"><div class="toolbar"><input class="grow" id="logq" placeholder="🔍 Search the log (user, action, order…)" value="${esc(LOGF.q)}" oninput="LOGF.q=this.value;clearTimeout(window._sq);window._sq=setTimeout(()=>{refresh();$('logq').focus()},250)"></div></div>
  <div class="card flush"><div class="tablewrap"><table><thead><tr><th>When</th><th>User</th><th>Action</th><th>Details</th></tr></thead><tbody>
  ${list.map(l => `<tr><td class="small nowrap">${niceDT(l.at)}</td><td class="mono">${esc(l.user)}</td><td><b>${esc(l.action)}</b></td><td class="small">${esc(l.detail)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Nothing recorded yet.</td></tr>'}
  </tbody></table></div></div><p class="small muted">Shows the latest 500 entries. Important actions such as new orders, status changes, payments, refunds, deletions and settings changes are recorded with the user's name.</p>`;
}

/* ---------- software update ---------- */
function updateSection(){
  if (isStore()) return `<div class="card" style="max-width:720px"><h3>⬆️ Updates</h3><div class="kv"><span>Installed version</span><b>${esc(window.POS_VERSION || '')}</b></div><p>STUDIO X OBM updates automatically through the <b>Microsoft Store</b>. To check now, open the Microsoft Store → <b>Library</b> → <b>Get updates</b>. Your data is kept safe during updates.</p></div>`;
  return `<div class="card" style="max-width:720px"><h3>⬆️ Install an updated version</h3>
    <div class="kv"><span>Installed version</span><b>${esc(window.POS_VERSION || '')}</b></div>
    <p>When you receive a new <b>StudioXOBM-Setup.exe</b> file, save it on this computer (or a USB drive) and click the button below. Your data is backed up first and is kept safe – only the program is replaced.</p>
    <ol class="steps"><li>Click <b>Choose update file…</b> and select the new Setup file.</li><li>Click <b>Yes</b> in the Setup window.</li><li>STUDIO X OBM closes, updates and opens again by itself.</li></ol>
    <div class="actions" style="justify-content:flex-start"><button class="btn primary lg" onclick="installUpdate()">Choose update file…</button></div>
    <p class="small muted">You can also just double-click the new Setup file – it does the same thing.</p></div>`;
}
async function installUpdate(){
  toast('Choose the new Setup file…');
  try {
    const r = await api('/api/update', 'POST');
    if (r && r.cancelled) return toast('Cancelled');
    logAct('Started software update');
    await save().catch(() => {});
    openModal(`<div class="center"><div style="font-size:42px">⬆️</div><h2>Update starting</h2><p>Click <b>Yes</b> in the Setup window.<br>STUDIO X OBM will close and open again with the new version.</p></div>`, 'narrow');
  } catch(e){ toast(e.message, true); }
}


/* ---------- erase & demo ---------- */
async function eraseAll(){
  if (!need('deleteAll')) return;
  if (!(await confirmBox('This deletes ALL orders, customers, products, payments, couriers, suppliers, expenses and history.\nUser accounts and settings are kept. Make a backup first if unsure.', {danger:true, ok:'Erase everything', typeWord:'DELETE', title:'Erase all data'}))) return;
  const keep = {users:DB.users, auth:DB.auth, settings:DB.settings, log:DB.log};
  DB = emptyDB(); Object.assign(DB, keep);
  DB.settings.counters = {}; DB.settings.codeCounter = 1;
  resetResv();
  logAct('ERASED ALL DATA');
  await save(); go('dashboard'); toast('All data erased');
}
/* demo data: an online clothing & accessories shop with 70 days of orders */
async function loadDemo(){
  if (DB.orders.length || (DB.products.length && !(await confirmBox('Add demo data? (Erase it later in Settings → Business → Danger zone.)', {ok:'Add demo data'})))) return;
  toast('Creating demo data…');
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const S = DB.settings;
  if (!S.shopName) S.shopName = 'Lotus Lane Online';
  // couriers
  const cour = [['SpeedPost Express','https://track.example.com/speedpost?no={tracking}',[['Colombo','*',1,300,350,80,100],['*','*',1,380,450,100,120]]],
    ['Island Courier','https://track.example.com/island/{tracking}',[['*','*',1,350,400,90,100],['Jaffna','*',1,420,500,100,120]]],
    ['QuickDrop','',[['*','*',2,330,400,70,90]]]].map(([name, trackUrl, rates], i) => ({id:uid() + 'c' + i, name, trackUrl, contact:'', phone:'011 2' + (300000 + i * 4321), email:'', account:'AC-' + (5000 + i), notes:'', active:true, createdAt:dateAgo(90),
      rates:rates.map(([area, type, upto, cost, charge, extraCost, extraCharge]) => ({area, type, upto, cost, charge, extraCost, extraCharge}))}));
  DB.couriers.push(...cour);
  const sup = [['Colombo Garments (Pvt) Ltd','Ruwan','0112345678'],['Pettah Accessories','Fathima','0779876543'],['Kandy Craft House','Saman','0812233445']].map(([n, c, p], i) => ({id:uid() + 's' + i, name:n, contact:c, phone:p, email:'', address:'', opening:0, notes:'', createdAt:dateAgo(90)}));
  DB.suppliers.push(...sup);
  // products
  const mk = (name, cat, brand, sp, cost, price, opts, w, stock) => {
    const code = nextCode(); bumpCode(code);
    const p = {id:uid() + 'p', name, code, category:cat, brand, description:'', image:'', supplierId:sup[sp].id, active:true, options:opts || [], variants:[], stock:{}, dmg:{}, ret:{}, createdAt:dateAgo(80)};
    let combos = [{}]; (opts || []).forEach(o => { const n = []; combos.forEach(c => o.values.forEach(v => n.push(Object.assign({}, c, {[o.name]:v})))); combos = n; });
    p.variants = combos.map((a, i) => ({id:Object.keys(a).length ? uid() + i : 'v0', attrs:a, sku:combos.length > 1 ? code + '-' + (i + 1) : code, barcode:'', cost, price, wholesale:r2(price * 0.8), weight:w, reorder:''}));
    p.variants.forEach(v => { const q = Math.round(stock * (0.6 + rnd() * 0.8)); p.stock[v.id] = q; DB.moves.push({id:uid(), at:dateAgo(80) + 'T09:00:00', pid:p.id, vid:v.id, qty:q, kind:'opening', ref:'', note:'', bucket:'stock', userId:CUR.id}); });
    DB.products.push(p); return p;
  };
  const sizes = {name:'Size', values:['S','M','L','XL']}, cols = {name:'Colour', values:['Black','White','Blue']};
  const P = [mk('Cotton T-shirt','T-shirts','Lotus Basics',0,850,1850,[cols, sizes],0.25,14), mk('Linen Shirt','Shirts','Lotus Basics',0,1900,3950,[{name:'Size', values:['M','L','XL']}],0.35,10),
    mk('Floral Summer Dress','Dresses','Lotus Lane',0,2600,5490,[{name:'Size', values:['S','M','L']}],0.4,9), mk('Batik Sarong','Traditional','Kandy Craft',2,1400,2950,[],0.3,25),
    mk('Canvas Tote Bag','Bags','Lotus Lane',1,950,2400,[{name:'Colour', values:['Beige','Black']}],0.3,20), mk('Leather Wallet','Accessories','Pettah Leather',1,1100,2750,[],0.15,18),
    mk('Phone Cover – Clear','Accessories','',1,180,690,[{name:'Model', values:['iPhone 13','iPhone 14','Galaxy A54','Redmi Note 12']}],0.05,30), mk('Silver Plated Earrings','Jewellery','',1,450,1290,[],0.05,35),
    mk('Kids Hoodie','Kids','Lotus Basics',0,1500,3200,[{name:'Age', values:['4-5','6-7','8-9']}],0.4,8), mk('Sun Hat','Accessories','',1,550,1450,[],0.15,15)];
  const bundle = {id:uid() + 'b', name:'Weekend Combo – T-shirt + Tote bag', code:nextCode(), category:'Combos', brand:'', description:'Save Rs. 500', image:'', supplierId:'', active:true, bundle:true, options:[],
    parts:[{pid:P[0].id, vid:P[0].variants[4].id, qty:1}, {pid:P[4].id, vid:P[4].variants[0].id, qty:1}], variants:[{id:'v0', attrs:{}, sku:'', cost:0, price:3750, weight:0.55}], stock:{}, dmg:{}, ret:{}, createdAt:dateAgo(60)};
  bundle.variants[0].sku = bundle.code; bumpCode(bundle.code); DB.products.push(bundle);
  // customers
  const first = ['Nimali','Kasun','Dilani','Tharindu','Sachini','Ruwan','Ishara','Chamari','Nuwan','Hiruni','Malith','Anjali','Pradeep','Sanduni','Dinesh','Kavindi','Shehan','Madhavi','Lahiru','Gayani','Fathima','Arjun','Priya','Mohamed'];
  const last = ['Perera','Silva','Fernando','Jayasinghe','Bandara','Wickramasinghe','Rathnayake','Herath','Dissanayake','Gunawardena','Rajapaksha','Kumara','Nazeer','Sivakumar'];
  const cities = [['Colombo 05','Colombo'],['Nugegoda','Colombo'],['Kandy','Kandy'],['Galle','Galle'],['Kurunegala','Kurunegala'],['Negombo','Gampaha'],['Matara','Matara'],['Jaffna','Jaffna'],['Anuradhapura','Anuradhapura'],['Ratnapura','Ratnapura'],['Badulla','Badulla'],['Gampaha','Gampaha'],['Kegalle','Kegalle'],['Panadura','Kalutara']];
  const streets = ['Temple Road','Main Street','Lake Road','Hospital Road','Station Road','Galle Road','Kandy Road','School Lane','Flower Road','Park Avenue'];
  const custs = [];
  for (let i = 0; i < 46; i++){
    const [city, dist] = pick(cities);
    const c = {id:uid() + 'u' + i, name:pick(first) + ' ' + pick(last), phone:'07' + pick(['0','1','2','4','5','6','7','8']) + ' ' + (1000000 + Math.floor(rnd() * 8999999)).toString().replace(/(\d{3})(\d{4})/, '$1 $2'), phone2:'', email:'', tags:[], notes:'', instructions:'', source:pick(S.sources.slice(0, 5)), createdAt:dateAgo(70),
      addresses:[{id:uid(), label:'Home', line1:'No. ' + (1 + Math.floor(rnd() * 240)) + ', ' + pick(streets), line2:'', city, district:dist, postcode:'', country:''}]};
    if (i % 9 === 0) c.tags = ['VIP'];
    if (i % 4 === 0) c.fb = c.name.toLowerCase().replace(/\s+/g, '.');
    if (i % 5 === 0) c.ig = c.name.toLowerCase().replace(/\s+/g, '_');
    custs.push(c);
  }
  const risky = custs.slice(40, 43);   // these customers refuse parcels
  DB.customers.push(...custs);
  // orders over 70 days
  const srcW = ['WhatsApp','WhatsApp','Facebook','Facebook','Facebook','Instagram','Instagram','TikTok','Phone call','Website'];
  for (let d = 69; d >= 0; d--){
    const n = 2 + Math.floor(rnd() * (d < 20 ? 7 : 5));
    for (let k = 0; k < n; k++){
      const c = rnd() < 0.08 ? pick(risky) : pick(custs.slice(0, 40));
      const items = []; const cnt = rnd() < 0.7 ? 1 : 2 + Math.floor(rnd() * 2);
      for (let j = 0; j < cnt; j++){ const p = rnd() < 0.06 ? bundle : pick(P); const v = pick(p.variants); if (items.some(i => i.pid === p.id && i.vid === v.id)) continue;
        items.push({id:uid(), pid:p.id, vid:v.id, name:p.name, vname:vName(v), sku:v.sku, qty:p === P[6] || p === P[7] ? 1 + Math.floor(rnd() * 2) : 1, price:v.price, disc:0, cost:costOf(p, v), weight:v.weight, parts:p.bundle ? p.parts.map(x => Object.assign({}, x)) : undefined}); }
      const a = c.addresses[0];
      const courier = a.district === 'Colombo' ? cour[0] : pick(cour);
      const at = dateAgo(d) + 'T' + pad(8 + Math.floor(rnd() * 13)) + ':' + pad(Math.floor(rnd() * 60)) + ':00';
      const pay = rnd() < 0.78 ? 'cod' : rnd() < 0.7 ? 'bank' : 'online';
      const o = calcOrder({id:uid() + 'o' + d + k, no:nextOrderNo(), at, source:pick(srcW), status:'new', customerId:c.id, cname:c.name, phone:c.phone, phone2:'', addr:Object.assign({}, a), items,
        discType:'amt', discVal:rnd() < 0.12 ? 200 : 0, shipFee:0, extras:[], pay, cur:S.currencyCode || 'LKR', rate:1, courierId:'', weight:r2(sum(items, i => (i.weight || 0.2) * i.qty) + 0.1), notes:'', instructions:rnd() < 0.15 ? 'Please call before delivery' : '', userId:CUR.id,
        log:[{s:'new', at, by:CUR.username, note:'Order from WhatsApp'}]});
      const r = courierRate(courier, o.addr, o.weight); o.shipFee = r ? r.charge : 350; calcOrder(o);
      DB.orders.push(o);
      if (pay !== 'cod') DB.payments.push({id:uid(), no:nextNo('PAY'), at, orderId:o.id, m:pay, amt:o.total, ref:'TXN' + Math.floor(rnd() * 900000 + 100000), fee:pay === 'online' ? r2(o.total * 0.03) : 0, note:'', userId:CUR.id});
      // move the order along its life depending on its age
      const age = d, isRisky = risky.includes(c);
      const stepAt = (n2) => { const t = addDays(dayOf(at), n2); return t > todayStr() ? todayStr() : t; };
      const go2 = (s, n2, note, ex) => { setStatus(o, s, note, ex); o.log[o.log.length - 1].at = stepAt(n2) + 'T' + pad(9 + Math.floor(rnd() * 8)) + ':15:00'; };
      if (age === 0 && rnd() < 0.7) continue;
      if (rnd() < 0.05){ go2('cancelled', 0, '', {reason:'Customer did not confirm'}); continue; }
      go2('confirmed', 0);
      if (age <= 1) continue;
      go2('packed', 1);
      o.courierId = courier.id; o.shipCost = r ? r.cost : 350;
      if (age <= 2){ if (rnd() < 0.5) go2('ready', 1); continue; }
      o.tracking = courier.name.slice(0, 2).toUpperCase() + (70000000 + Math.floor(rnd() * 9999999));
      o.codRef = pay === 'cod' ? 'C' + (500000 + Math.floor(rnd() * 99999)) : '';
      o.dispatchDate = stepAt(2);
      go2('shipped', 2); o.shippedAt = stepAt(2);
      if (age <= 4) continue;
      if (isRisky || rnd() < 0.07){
        go2('failed', 3, '', {reason:isRisky ? REFUSED : pick(FAIL_REASONS.slice(0, 5))}); o.attempts = 1;
        if (age <= 6) continue;
        if (isRisky || rnd() < 0.5){ o.rtoReason = isRisky ? REFUSED : 'Customer did not answer'; go2('returning', 5, '', {reason:o.rtoReason}); o.rtoCost = Math.round((o.shipCost || 350) * 0.5); if (age > 9){ go2('returned', 8, '', {reason:o.rtoReason}); o.returnedAt = stepAt(8); } continue; }
      }
      go2('delivered', 4); o.deliveredAt = stepAt(4);
      if (pay !== 'cod') go2('settled', 4);
    }
  }
  // couriers pay COD every week: settlements for parcels delivered more than 9 days ago
  cour.forEach((c, ci) => {
    for (let w = 60; w >= 10; w -= 7){
      const from = dateAgo(w + 7), to = dateAgo(w);
      const list = DB.orders.filter(o => o.courierId === c.id && o.pay === 'cod' && o.status === 'delivered' && o.deliveredAt > from && o.deliveredAt <= to);
      if (!list.length) continue;
      const date = addDays(to, 3);
      const s = {id:uid() + 'set', no:nextNo('SET'), courierId:c.id, date, ref:'INV-' + c.name.slice(0, 3).toUpperCase() + '-' + (2000 + w), bankRef:'', note:'', at:date + 'T15:00:00', userId:CUR.id, lines:[]};
      list.forEach((o, i) => {
        const exp = codDue(o);
        const short = ci === 1 && i === 0 && w < 30 ? 500 : 0;
        const fee = o.shipCost || 350;
        s.lines.push({code:o.codRef, orderId:o.id, collected:r2(exp - short), fee, expected:exp, match:short ? 'short' : 'paid'});
        DB.payments.push({id:uid(), no:nextNo('PAY'), at:date + 'T12:00:00', orderId:o.id, m:'cod', amt:r2(exp - short), ref:s.ref, settlementId:s.id, note:'COD from ' + c.name, userId:CUR.id});
        if (!short){ setStatus(o, 'settled', 'COD settlement ' + s.no); o.log[o.log.length - 1].at = date + 'T15:00:00'; o.settledAt = date; }
      });
      if (w === 17 && ci === 0) s.lines.push({code:'C999111', orderId:null, collected:2450, fee:0, expected:0, match:'unknown'});
      s.expected = r2(sum(s.lines, l => l.expected)); s.collected = r2(sum(s.lines, l => l.collected)); s.fees = r2(sum(s.lines, l => l.fee)); s.net = r2(s.collected - s.fees); s.received = s.net;
      DB.settlements.push(s);
    }
  });
  // a purchase and some expenses
  const pu = {id:uid() + 'pu', no:nextNo('PUR'), date:dateAgo(30), at:dateAgo(30) + 'T10:00:00', supplierId:sup[0].id, invoiceNo:'CG-4410', items:P[0].variants.slice(0, 6).map(v => ({pid:P[0].id, vid:v.id, name:P[0].name, vname:vName(v), qty:10, cost:850})), note:'', userId:CUR.id};
  pu.total = r2(sum(pu.items, i => i.qty * i.cost)); DB.purchases.push(pu);
  pu.items.forEach(i => { bump(P[0], 'stock', i.vid, i.qty); DB.moves.push({id:uid(), at:pu.at, pid:i.pid, vid:i.vid, qty:i.qty, kind:'purchase', ref:pu.no, note:'', bucket:'stock', userId:CUR.id}); });
  DB.supplierPayments.push({id:uid() + 'sp', no:nextNo('SPY'), date:dateAgo(30), at:dateAgo(30) + 'T10:05:00', supplierId:sup[0].id, amount:30000, m:'bank', note:'Part payment', userId:CUR.id});
  [['Advertising (Facebook / Instagram ads)', 15000, 62], ['Packing materials', 6500, 55], ['Rent', 35000, 45], ['Advertising (Facebook / Instagram ads)', 18000, 32], ['Salary', 45000, 28], ['Packing materials', 7200, 20], ['Advertising (Facebook / Instagram ads)', 22000, 5], ['Telephone & Internet', 3800, 12], ['Rent', 35000, 14]].forEach(([c, a, d], i) =>
    DB.expenses.push({id:uid() + 'e' + i, no:nextNo('EXP'), date:dateAgo(d), at:dateAgo(d) + 'T12:00:00', category:c, amount:a, m:c === 'Rent' || c === 'Salary' ? 'bank' : 'card', description:c, userId:CUR.id}));
  // restock after the sales so the demo shows sensible stock levels (a few items left low on purpose)
  resetResv(); const need = {}; let k = 0;
  P.forEach(p => p.variants.forEach(v => { k++; const want = reservedQty(p.id, v.id) + (k % 9 === 4 ? 1 + Math.floor(rnd() * 2) : 8 + Math.floor(rnd() * 22)), add = want - onHand(p, v.id);
    if (add > 0) (need[p.supplierId] = need[p.supplierId] || []).push({pid:p.id, vid:v.id, name:p.name, vname:vName(v), qty:add, cost:v.cost}); }));
  Object.keys(need).forEach((sid, j) => {
    const d = dateAgo(6 + j * 2), r = {id:uid() + 'pr' + j, no:nextNo('PUR'), date:d, at:d + 'T10:30:00', supplierId:sid, invoiceNo:'RS-' + (2101 + j), items:need[sid], note:'Restock', userId:CUR.id};
    r.total = r2(sum(r.items, i => i.qty * i.cost)); DB.purchases.push(r);
    r.items.forEach(i => { bump(P.find(p => p.id === i.pid), 'stock', i.vid, i.qty); DB.moves.push({id:uid(), at:r.at, pid:i.pid, vid:i.vid, qty:i.qty, kind:'purchase', ref:r.no, note:'Restock', bucket:'stock', userId:CUR.id}); });
  });
  resetResv();
  logAct('Loaded demo data');
  await save(); go('dashboard'); toast('Demo data loaded');
}
VIEWS.settings = viewSettings;
