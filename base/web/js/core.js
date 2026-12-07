/* ===================== STUDIO X OBM — core: data, storage, helpers, permissions ===================== */
'use strict';

const KEYS = ['settings','users','auth','log','customers','products','moves','suppliers','purchases','supplierPayments',
  'orders','payments','couriers','pickups','settlements','expenses'];

const DEFAULT_MSGS = [
  {id:'confirm', name:'Ask to confirm the order', text:'Hi {name}, thank you for your order {order} from {shop}! 🛍️\n\n{items}\n\nTotal: {total}\nPayment: {payment}\nDeliver to: {address}\n\nPlease reply YES to confirm your order.'},
  {id:'confirmed', name:'Order confirmed', text:'Hi {name}, your order {order} is confirmed ✅\nTotal: {total}\nWe will let you know as soon as it is on the way.'},
  {id:'shipped', name:'Shipped + tracking number', text:'Hi {name}, your order {order} is on the way 🚚\nCourier: {courier}\nTracking number: {tracking}\n{trackLink}\n{codLine}'},
  {id:'outfor', name:'Out for delivery', text:'Hi {name}, your order {order} will be delivered today 📦 {codLine} Please keep your phone with you so the courier can reach you.'},
  {id:'failed', name:'Delivery failed – please reply', text:'Hi {name}, the courier could not deliver your order {order}. Please let us know a good time and your phone number so we can try again.'},
  {id:'delivered', name:'Thank you (delivered)', text:'Hi {name}, your order {order} has been delivered. Thank you for shopping with {shop}! ❤️ We would love to hear what you think.'},
  {id:'paid', name:'Payment received', text:'Hi {name}, we have received your payment of {paid} for order {order}. Thank you!'},
  {id:'balance', name:'Payment reminder', text:'Hi {name}, a friendly reminder that {balance} is still due for order {order}. Thank you!'}
];

const DEFAULT_SETTINGS = {
  shopName:'', logo:'', currency:'Rs.', currencyCode:'LKR', currencies:[], address:'', phone:'', email:'', website:'',
  phoneCC:'94', orderPrefix:'ORD', orderStart:1001, pkgPrefix:'PKG',
  sources:['WhatsApp','Facebook','Instagram','TikTok','Phone call','Website','Walk-in','Other'],
  defaultSource:'WhatsApp', defaultPay:'cod', defaultShipFee:350, lowStockDefault:3,
  settleDays:10, riskRefused:1, riskFailed:2,
  invoiceFooter:'Thank you for your order!', invoiceNote:'', receiptWidth:80, invoiceBarcode:true,
  label:{size:'a4-4', showItems:true, showFrom:true, showNote:true, barcode:'pkg'},
  autoLockMin:0, counters:{}, codeCounter:1,
  msgTemplates:DEFAULT_MSGS,
  expenseCats:['Advertising (Facebook / Instagram ads)','Packing materials','Courier charges (other)','Salary','Rent','Electricity','Telephone & Internet','Transport','Payment gateway & bank charges','Stationery','Other'],
  brands:[], tags:['VIP','Wholesale','Do not send COD']
};

function emptyDB(){
  const d = {};
  KEYS.forEach(k => d[k] = []);
  d.settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  d.auth = {};
  return d;
}
let DB = emptyDB();
let CUR = null;          // logged-in user
let STATION = 1;         // multi-computer: 1 = main computer (or a single computer), 2, 3 … = extra computers
function stOf(r){ return (r && r.st) || 1; }
function stationName(n){ return (n || 1) === 1 ? 'Main computer' : 'Computer ' + n; }
const VIEWS = {};        // filled by each page's file: VIEWS.orders = viewOrders …
const IS_APP = !!window.POS_TOKEN;

/* ---------- server API ---------- */
async function api(path, method, body){
  const opt = {method: method || 'GET', headers: {'X-Token': window.POS_TOKEN || ''}};
  if (body !== undefined){
    if (body instanceof Blob || body instanceof ArrayBuffer || body instanceof Uint8Array){ opt.body = body; }
    else { opt.body = typeof body === 'string' ? body : JSON.stringify(body); opt.headers['Content-Type'] = 'application/json'; }
  }
  const r = await fetch(path, opt);
  let j = null; try { j = await r.json(); } catch(e){}
  if (!r.ok) throw new Error((j && j.error) || ('Error ' + r.status));
  return j;
}

/* save() is in sync.js */

function migrate(){
  KEYS.forEach(k => { if (DB[k] === undefined || DB[k] === null) DB[k] = (k === 'auth' || k === 'settings') ? {} : []; });
  DB.settings = Object.assign(JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), DB.settings || {});
  DB.settings.counters = DB.settings.counters || {};
  DB.settings.label = Object.assign({}, DEFAULT_SETTINGS.label, DB.settings.label || {});
  ['expenseCats','sources','msgTemplates'].forEach(k => { if (!Array.isArray(DB.settings[k]) || !DB.settings[k].length) DB.settings[k] = JSON.parse(JSON.stringify(DEFAULT_SETTINGS[k])); });
  if (!Array.isArray(DB.settings.currencies)) DB.settings.currencies = [];
  DB.products.forEach(p => {
    if (!Array.isArray(p.variants) || !p.variants.length) p.variants = [{id:'v0', attrs:{}, sku:p.code || '', cost:0, price:0}];
    if (!p.stock || typeof p.stock !== 'object') p.stock = {};
    if (!p.dmg || typeof p.dmg !== 'object') p.dmg = {};
    if (!p.ret || typeof p.ret !== 'object') p.ret = {};
    if (!Array.isArray(p.options)) p.options = [];
  });
  DB.customers.forEach(c => { if (!Array.isArray(c.addresses)) c.addresses = []; if (!Array.isArray(c.tags)) c.tags = []; });
  DB.orders.forEach(o => { if (!Array.isArray(o.items)) o.items = []; if (!Array.isArray(o.log)) o.log = []; });
  DB.couriers.forEach(c => { if (!Array.isArray(c.rates)) c.rates = []; });
}

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const val = id => { const e = $(id); return e ? e.value : ''; };
const num = id => { const v = parseFloat(String(val(id)).replace(/,/g, '')); return isNaN(v) ? 0 : v; };
const checked = id => { const e = $(id); return !!(e && e.checked); };
function esc(s){ return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function jsq(s){ return esc(JSON.stringify(String(s ?? ''))); }  // safe string literal inside onclick="…"
function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function r2(n){ return Math.round((Number(n) || 0) * 100) / 100; }
function toNum(v){ const n = parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, '')); return isNaN(n) ? 0 : n; }
function fmtN(n, d){ return (Number(n) || 0).toLocaleString('en-US', {minimumFractionDigits:d ?? 2, maximumFractionDigits:d ?? 2}); }
function cs(){ return (DB.settings.currency || '').trim() || 'Rs.'; }   // currency symbol of the business
function money(n){ const v = r2(n); return (v < 0 ? '-' : '') + cs() + ' ' + fmtN(Math.abs(v)); }
function shopLogo(){ return DB.settings.logo ? imgURL(DB.settings.logo) : 'logo.png?v=1'; }
function isStore(){ return !!(window.BINFO && BINFO.edition === 'store'); }
function shopTitle(){ return DB.settings.shopName || 'STUDIO X OBM'; }
function moneyShort(n){ const a = Math.abs(n); const s = n < 0 ? '-' : ''; const t = (v, u) => s + (Math.round(v * 10) / 10) + u; if (a >= 1e6) return t(a / 1e6, 'M'); if (a >= 1e3) return t(a / 1e3, 'K'); return s + (Math.round(a * 10) / 10); }
function qtyFmt(q){ q = Number(q) || 0; return Number.isInteger(q) ? String(q) : q.toFixed(2).replace(/0+$/, ''); }
function plural(n, w, ws){ return qtyFmt(n) + ' ' + (n === 1 ? w : (ws || w + 's')); }
function pct(a, b){ return b ? Math.round(a / b * 1000) / 10 : 0; }
function pad(n, l){ return String(n).padStart(l || 2, '0'); }
function iso(d){ return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()); }
function todayStr(){ return iso(new Date()); }
function nowISO(){ const d = new Date(); return iso(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
function dateAgo(n){ const d = new Date(); d.setDate(d.getDate() - n); return iso(d); }
function addDays(s, n){ const d = parseD(s); d.setDate(d.getDate() + n); return iso(d); }
function parseD(s){ const [y,m,d] = String(s).slice(0,10).split('-').map(Number); return new Date(y, m-1, d); }
function dayOf(at){ return String(at || '').slice(0, 10); }
function daysSince(s){ if (!s) return null; const t = new Date(); t.setHours(0,0,0,0); return Math.round((t - parseD(s)) / 86400000); }
function daysBetween(a, b){ if (!a || !b) return null; return Math.round((parseD(b) - parseD(a)) / 86400000); }
function niceDate(s){ return s ? parseD(s).toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'}) : '—'; }
function shortDate(s){ return s ? parseD(s).toLocaleDateString('en-GB', {day:'numeric', month:'short'}) : '—'; }
function niceDT(at){ if (!at) return '—'; const t = String(at).slice(11,16); return niceDate(at) + (t ? ', ' + fmtTime12(t) : ''); }
function fmtTime12(t){ let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return h + ':' + pad(m) + ' ' + ap; }
function monthName(ym){ const [y, m] = ym.split('-').map(Number); return new Date(y, m-1, 1).toLocaleDateString('en-GB', {month:'short', year:'numeric'}); }
function greet(){ const h = new Date().getHours(); return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'; }
function norm(s){ return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }
function words(s){ return String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean); }
/* fast look-ups. An index is rebuilt when its list is replaced, grows or shrinks, or after any save
   (DATAV changes in save() and when changes arrive from another window or computer). */
let DATAV = 0;
const IDX = {};
function bumpData(){ DATAV++; }
function index(name, arr, build, add){
  const c = IDX[name];
  if (c && c.arr === arr && c.len === arr.length && c.v === DATAV) return c.map;
  if (add && c && c.arr === arr && c.v === DATAV && arr.length > c.len){   // only new records at the end: add them
    for (let i = c.len; i < arr.length; i++) add(c.map, arr[i]);
    c.len = arr.length; return c.map;
  }
  const map = build(arr);
  IDX[name] = {arr, len:arr.length, v:DATAV, map};
  return map;
}
function idMap(list){ const add = (m, r) => { if (r && r.id !== undefined) m.set(r.id, r); }; return index('id:' + list, DB[list], arr => { const m = new Map(); arr.forEach(r => add(m, r)); return m; }, add); }
function groupIndex(name, arr, keyOf){ const add = (m, r) => { const k = keyOf(r); if (k === undefined || k === null || k === '') return; let l = m.get(k); if (!l) m.set(k, l = []); l.push(r); }; return index(name, arr, a => { const m = new Map(); a.forEach(r => add(m, r)); return m; }, add); }
function byId(list, id){
  if (!id) return null;
  let r = idMap(list).get(id);
  if (!r || r.id !== id){ r = DB[list].find(x => x.id === id); if (r) delete IDX['id:' + list]; }
  if (r) syncTouch(list, r);
  return r || null;
}
function sum(arr, f){ return arr.reduce((s, x) => s + (Number(f ? f(x) : x) || 0), 0); }
function groupBy(arr, f){ const m = {}; arr.forEach(x => { const k = f(x); (m[k] = m[k] || []).push(x); }); return m; }
const COLL = new Intl.Collator(undefined, {numeric:true});
/* sort a copy of a list by a value (the value is worked out once per record, so long lists sort fast) */
function sortBy(arr, f, desc){
  const keyed = arr.map((r, i) => ({r, k:f(r), i}));
  const str = keyed.some(x => typeof x.k === 'string');
  keyed.sort((a, b) => { let r = str ? COLL.compare(String(a.k ?? ''), String(b.k ?? '')) : ((a.k || 0) - (b.k || 0)); if (desc) r = -r; return r || a.i - b.i; });
  return keyed.map(x => x.r);
}
function initials(n){ return String(n || '?').split(/\s+/).filter(Boolean).slice(0,2).map(w => w[0].toUpperCase()).join('') || '?'; }
function uniq(a){ return [...new Set(a)]; }

function nextNo(prefix){
  const c = DB.settings.counters;
  const key = STATION > 1 ? prefix + STATION : prefix;   // each extra computer has its own numbers: SET2-000001 …
  c[key] = (c[key] || 0) + 1;
  return key + '-' + pad(c[key], 6);
}
/* order numbers: ORD-1001, ORD-1002 … (extra computers: ORD2-1001 …) */
function nextOrderNo(){
  const s = DB.settings, c = s.counters;
  const pre = (s.orderPrefix || 'ORD').trim() || 'ORD';
  const key = '#order' + (STATION > 1 ? STATION : '');
  const start = Math.max(1, parseInt(s.orderStart) || 1001);
  let n = Math.max((c[key] || 0) + 1, start);
  let no;
  do { no = pre + (STATION > 1 ? STATION : '') + '-' + n; n++; } while (orderByField('no', no));
  c[key] = n - 1;
  return no;
}
function nextPkgNo(){
  const s = DB.settings, pre = (s.pkgPrefix || 'PKG').trim() || 'PKG';
  const key = '#pkg' + (STATION > 1 ? STATION : '');
  s.counters[key] = (s.counters[key] || 0) + 1;
  return pre + (STATION > 1 ? STATION : '') + pad(s.counters[key], 6);
}
function nextCode(){
  let n = DB.settings.codeCounter || 1, c;
  const used = new Set(allSkus());
  do { c = 'SKU' + pad(n, 5); n++; } while (used.has(c.toLowerCase()));
  return c;
}
function bumpCode(code){ if (/^SKU\d{5,}$/.test(code)){ const n = parseInt(code.slice(3)); if (n >= (DB.settings.codeCounter || 1)) DB.settings.codeCounter = n + 1; } }

/* ---------- activity log ---------- */
function logAct(action, detail){
  DB.log.push({at:nowISO(), user:CUR ? CUR.username : '-', action, detail:detail || ''});
  if (DB.log.length > 20000) DB.log.splice(0, DB.log.length - 20000);
}

/* ---------- permissions ---------- */
const PERMS = [
  ['orders','Create & edit orders'],
  ['orderStatus','Change order status (confirm, pack, ship …)'],
  ['cancelOrders','Cancel orders, returns & exchanges'],
  ['deleteOrders','Delete orders'],
  ['discount','Give discounts on orders'],
  ['editPrice','Change selling prices on orders'],
  ['importOrders','Import orders from Excel / CSV'],
  ['customers','Customers'],
  ['products','Add & edit products'],
  ['deleteProducts','Delete products'],
  ['stock','Stock adjustments, damaged & returned stock'],
  ['viewCost','See cost prices & profit'],
  ['purchases','Suppliers & purchases'],
  ['couriers','Couriers, shipping labels & pickups'],
  ['payments','Record payments & refunds'],
  ['cod','COD settlements & courier sheets'],
  ['expenses','Expenses'],
  ['reports','Sales & delivery reports'],
  ['accounting','Profit & loss, stock value'],
  ['export','Export to Excel, CSV & PDF'],
  ['settings','Business settings & backups'],
  ['deleteAll','Erase all data'],
  ['update','Install software updates'],
  ['users','Manage users & permissions']
];
const ROLE_NAMES = {admin:'Admin', main:'Main User', sub:'Sub User'};
function roleDefaults(role){
  const p = {};
  PERMS.forEach(([k]) => p[k] = true);
  if (role === 'main'){ p.deleteAll = false; p.users = false; }
  if (role === 'sub'){
    ['deleteAll','users','viewCost','accounting','reports','deleteOrders','deleteProducts','purchases','cod','expenses',
     'settings','update','editPrice','importOrders','stock','export','cancelOrders','payments'].forEach(k => p[k] = false);
  }
  return p;
}
function can(perm){
  if (!CUR) return false;
  if (CUR.role === 'admin') return true;
  return !!(CUR.perms && CUR.perms[perm]);
}
function canAny(...ps){ return ps.some(can); }
function need(perm){ if (can(perm)) return true; toast('You do not have permission for this', true); return false; }

/* ---------- currencies ---------- */
// The business currency is DB.settings.currency (symbol). Extra currencies: {code, sym, rate} where
// rate = how much of the business currency one unit is worth (e.g. USD rate 300 → $1 = Rs. 300).
function curList(){ return [{code:DB.settings.currencyCode || 'LKR', sym:cs(), rate:1, base:true}, ...(DB.settings.currencies || [])]; }
function curOf(code){ return curList().find(c => c.code === code) || curList()[0]; }
function oSym(o){ return o && o.cur && o.cur !== (DB.settings.currencyCode || 'LKR') ? (o.curSym || curOf(o.cur).sym) : cs(); }
function oRate(o){ return o && o.cur && o.cur !== (DB.settings.currencyCode || 'LKR') ? (Number(o.rate) || 1) : 1; }
function omoney(o, n){ const v = r2(n); return (v < 0 ? '-' : '') + oSym(o) + ' ' + fmtN(Math.abs(v)); }
function base(o, n){ return r2((Number(n) || 0) * oRate(o)); }   // an order amount in the business currency

/* ---------- products, variants & stock ---------- */
function prod(id){ return byId('products', id); }
function variant(p, vid){ return p ? (p.variants.find(v => v.id === vid) || null) : null; }
function vName(v){ return v ? Object.values(v.attrs || {}).filter(Boolean).join(' / ') : ''; }
function itemName(p, v){ const n = vName(v); return (p ? p.name : '?') + (n ? ' – ' + n : ''); }
function skuOf(p, v){ return (v && v.sku) || (p && p.code) || ''; }
function priceOf(p, v){ return Number(v && v.price) || 0; }
function costOf(p, v){
  if (!p) return 0;
  if (p.bundle) return r2(sum(p.parts || [], pt => { const q = prod(pt.pid); return costOf(q, variant(q, pt.vid)) * pt.qty; }));
  return Number(v && v.cost) || 0;
}
function allSkus(){ const a = []; DB.products.forEach(p => { if (p.code) a.push(p.code.toLowerCase()); p.variants.forEach(v => { if (v.sku) a.push(v.sku.toLowerCase()); }); }); return a; }
function onHand(p, vid){ return Number(p && p.stock && p.stock[vid]) || 0; }
function damagedQty(p, vid){ return Number(p && p.dmg && p.dmg[vid]) || 0; }
function returnedQty(p, vid){ return Number(p && p.ret && p.ret[vid]) || 0; }
function bump(p, bucket, vid, q){ if (!p) return; p[bucket] = p[bucket] || {}; p[bucket][vid] = r2((Number(p[bucket][vid]) || 0) + q); }
function categories(){ return uniq(DB.products.map(p => p.category).filter(Boolean)).sort(); }
function brands(){ return uniq(DB.products.map(p => p.brand).filter(Boolean)).sort(); }
function imgURL(name){ return name ? '/img/' + name : ''; }
function thumb(p, cls){
  return p && p.image ? `<img class="${cls || 'thumb'}" src="${imgURL(p.image)}" alt="">` : `<span class="${cls || 'thumb'}">${p && p.bundle ? '🎁' : '📦'}</span>`;
}
/* the stock lines an order item uses (a bundle uses its parts) */
function itemParts(it){
  if (it.parts && it.parts.length) return it.parts.map(pt => ({pid:pt.pid, vid:pt.vid, qty:pt.qty * it.qty}));
  return it.pid ? [{pid:it.pid, vid:it.vid || 'v0', qty:it.qty}] : [];
}

/* ---------- orders: statuses ---------- */
const STATUSES = [
  ['new','New','blue','Order received from a customer'],
  ['pending','Confirmation pending','amber','Check customer details, stock, address and payment'],
  ['confirmed','Confirmed','violet','The customer agreed to the order and total'],
  ['processing','Processing / Picking','violet','Stock is reserved and products are being collected'],
  ['packed','Packed','teal','Checked, packed and ready for dispatch'],
  ['ready','Ready to ship','teal','A courier or delivery method is assigned'],
  ['shipped','Shipped / In transit','blue','The parcel left with the courier'],
  ['delivered','Delivered','green','The customer received the parcel'],
  ['settled','Payment settled','green','COD collected or online payment confirmed'],
  ['hold','On hold','grey','Waiting – for example for stock or for the customer'],
  ['failed','Failed delivery','red','The courier could not deliver – try again'],
  ['returning','Returning to shop','amber','The courier is sending the parcel back (RTO)'],
  ['returned','Returned to shop','red','The parcel came back to the shop'],
  ['cancelled','Cancelled','grey','The order will not be sent']
];
const ST = {}; STATUSES.forEach(([k, l, c, d], i) => ST[k] = {k, l, c, d, i});
const FLOW = ['new','pending','confirmed','processing','packed','ready','shipped','delivered','settled'];
const RESERVE_ST = new Set(['confirmed','processing','packed','ready']);
const OUT_ST = new Set(['shipped','delivered','settled','failed','returning','returned']);   // stock has left the shop
const OPEN_ST = new Set(['new','pending','confirmed','processing','packed','ready','hold']);
const TRANSIT_ST = new Set(['shipped','failed','returning']);
const DONE_ST = new Set(['delivered','settled']);
function stBadge(s){ const t = ST[s] || {l:s, c:'grey'}; return `<span class="badge ${t.c}">${esc(t.l)}</span>`; }
const FAIL_REASONS = ['Customer did not answer','Customer refused the parcel','Customer not at home','Wrong or incomplete address','Customer asked to deliver later','Customer cancelled','Area not covered','Other'];
const REFUSED = 'Customer refused the parcel';
const PAY_METHODS = {cod:'Cash on delivery', bank:'Bank transfer', cash:'Cash', online:'Online payment', card:'Card'};
function payLabel(m){ return PAY_METHODS[m] || m || '—'; }
const PAY_ICON = {cod:'🚚', bank:'🏦', cash:'💵', online:'💳', card:'💳'};

/* order money */
function orderSubtotal(o){ return r2(sum(o.items, i => i.total)); }
function orderDiscount(o){ return r2(o.disc || 0); }
function orderExtras(o){ return r2(sum(o.extras || [], e => e.amt)); }
function calcOrder(o){
  o.items.forEach(i => { i.total = r2(i.qty * i.price - (i.disc || 0)); });
  o.subtotal = orderSubtotal(o);
  if (o.discType === '%') o.disc = r2(o.subtotal * (Number(o.discVal) || 0) / 100);
  else o.disc = r2(Number(o.discVal) || 0);
  o.total = r2(o.subtotal - o.disc + (Number(o.shipFee) || 0) + orderExtras(o));
  return o;
}
function orderPays(o){ return (groupIndex('payByOrder', DB.payments, p => p.orderId).get(o.id) || []).filter(p => p.orderId === o.id && !p.void); }
function orderPaid(o){ return r2(sum(orderPays(o), p => p.amt)); }
function orderBalance(o){ return o.status === 'cancelled' ? 0 : r2((o.total || 0) - orderPaid(o) - (o.writeOff || 0)); }
function payStatus(o){
  const paid = orderPaid(o), t = o.total || 0;
  if (o.status === 'cancelled') return paid > 0 ? ['refund','Refund due','red'] : ['none','—','grey'];
  if (paid <= 0.004) return ['unpaid', o.pay === 'cod' ? 'COD – not collected' : 'Not paid', o.pay === 'cod' ? 'amber' : 'red'];
  if (paid < t - 0.004 - (o.writeOff || 0)) return ['part','Part paid','amber'];
  if (paid > t + 0.004) return ['over','Overpaid','violet'];
  return ['paid','Paid','green'];
}
function payBadge(o){ const p = payStatus(o); return `<span class="badge ${p[2]}">${esc(p[1])}</span>`; }
/* the COD amount the courier should collect for this order */
function codDue(o){ if (o.pay !== 'cod') return 0; return o.codAmt !== undefined && o.codAmt !== null && o.codAmt !== '' ? r2(o.codAmt) : Math.max(0, r2(o.total - sum(orderPays(o).filter(p => p.m !== 'cod'), p => p.amt))); }
function codReceived(o){ return r2(sum(orderPays(o).filter(p => p.m === 'cod'), p => p.amt)); }
function orderCost(o){ return r2(sum(o.items, i => (Number(i.cost) || 0) * i.qty)); }
function courierCost(o){ return r2((Number(o.shipCost) || 0) + (Number(o.codFee) || 0) + (Number(o.rtoCost) || 0)); }
function orderOf(id){ return byId('orders', id); }
/* find an order by one of its codes: field = 'no' | 'pkg' | 'tracking' | 'codRef' */
function orderByField(field, code){
  const q = String(code || '').trim().toLowerCase(); if (!q) return null;
  const m = index('code:' + field, DB.orders, arr => { const m = new Map(); arr.forEach(o => { const k = String(o[field] || '').toLowerCase(); if (k && !m.has(k)) m.set(k, o); }); return m; },
    (m, o) => { const k = String(o[field] || '').toLowerCase(); if (k && !m.has(k)) m.set(k, o); });
  const o = m.get(q);
  if (!o) return null;
  if (String(o[field] || '').toLowerCase() === q) return o;
  delete IDX['code:' + field];   // the code was changed since the index was made: look again
  return DB.orders.find(x => String(x[field] || '').toLowerCase() === q) || null;
}
function findOrder(code){
  return orderByField('no', code) || orderByField('pkg', code) || orderByField('tracking', code) || orderByField('codRef', code);
}
function custName(id){ const c = byId('customers', id); return c ? c.name : '—'; }
function supName(id){ const s = byId('suppliers', id); return s ? s.name : '—'; }
function courName(id){ const c = byId('couriers', id); return c ? c.name : '—'; }
function userName(id){ const u = byId('users', id); return u ? (u.name || u.username) : '—'; }
function addrText(a, sep){ if (!a) return ''; return [a.line1, a.line2, a.city, a.district, a.postcode, a.country].filter(x => x && String(x).trim()).join(sep || ', '); }

/* reserved stock (confirmed orders that have not left yet) */
let RESV = null, RESV_N = -1, RESV_T = 0;
function reservedMap(){
  // cached for one second: the lists call it many times while drawing a page
  if (RESV && RESV_N === DB.orders.length && Date.now() - RESV_T < 1000) return RESV;
  const m = {};
  DB.orders.forEach(o => { if (!RESERVE_ST.has(o.status)) return; o.items.forEach(it => itemParts(it).forEach(pt => { const k = pt.pid + '|' + pt.vid; m[k] = (m[k] || 0) + pt.qty; })); });
  RESV = m; RESV_N = DB.orders.length; RESV_T = Date.now();
  return m;
}
function resetResv(){ RESV = null; }
function reservedQty(pid, vid){ return r2(reservedMap()[pid + '|' + vid] || 0); }
function availQty(p, vid){
  if (!p) return 0;
  if (p.bundle){
    if (!(p.parts || []).length) return 0;
    return Math.max(0, Math.min(...p.parts.map(pt => { const q = prod(pt.pid); return q ? Math.floor(availQty(q, pt.vid) / (pt.qty || 1)) : 0; })));
  }
  return r2(onHand(p, vid) - reservedQty(p.id, vid));
}
function reorderOf(p, v){ return Number(v && v.reorder !== undefined && v.reorder !== '' ? v.reorder : DB.settings.lowStockDefault) || 0; }
function lowStockList(){
  const out = [];
  DB.products.forEach(p => { if (p.bundle || p.active === false || p.service) return; p.variants.forEach(v => { const a = availQty(p, v.id); if (a <= reorderOf(p, v)) out.push({p, v, a}); }); });
  return out;
}
function addMove(pid, vid, qty, kind, ref, note, bucket){
  DB.moves.push({id:uid(), at:nowISO(), pid, vid, qty:r2(qty), kind, ref:ref || '', note:note || '', bucket:bucket || 'stock', userId:CUR ? CUR.id : null});
}
const MOVE_KINDS = {opening:'Opening stock', purchase:'Purchase received', order:'Sent to customer', unsend:'Back from an order', returned:'Returned parcel', restock:'Back to stock', damage:'Marked damaged', writeoff:'Written off', adjust:'Stock count / adjustment', custReturn:'Customer return', supplierReturn:'Returned to supplier'};

/* stock follows the order status: it leaves the shop when shipped and comes back when returned */
function applyStock(o, to){
  const out = OUT_ST.has(to) && to !== 'returned';
  if (out && !o.stockOut){
    o.items.forEach(it => itemParts(it).forEach(pt => { const p = prod(pt.pid); bump(p, 'stock', pt.vid, -pt.qty); addMove(pt.pid, pt.vid, -pt.qty, 'order', o.no); }));
    o.stockOut = true;
  } else if (to === 'returned' && o.stockOut && !o.retIn){
    o.items.forEach(it => itemParts(it).forEach(pt => { const p = prod(pt.pid); bump(p, 'ret', pt.vid, pt.qty); addMove(pt.pid, pt.vid, pt.qty, 'returned', o.no, 'Waiting to be checked', 'ret'); }));
    o.retIn = true;
  } else if (!OUT_ST.has(to) && o.stockOut && !o.retIn){   // moved back before shipping (a mistake was corrected)
    o.items.forEach(it => itemParts(it).forEach(pt => { const p = prod(pt.pid); bump(p, 'stock', pt.vid, pt.qty); addMove(pt.pid, pt.vid, pt.qty, 'unsend', o.no); }));
    o.stockOut = false;
  }
  resetResv();
}
function setStatus(o, to, note, extra){
  if (!o || o.status === to) return false;
  const from = o.status;
  applyStock(o, to);
  o.status = to;
  o.log = o.log || [];
  o.log.push(Object.assign({s:to, at:nowISO(), by:CUR ? CUR.username : '-', note:note || ''}, extra || {}));
  const d = todayStr();
  if (to === 'confirmed' && !o.confirmedAt) o.confirmedAt = d;
  if (to === 'packed' && !o.packedAt) o.packedAt = d;
  if (to === 'shipped'){ o.shippedAt = o.shippedAt || d; if (!o.pkg) o.pkg = nextPkgNo(); }
  if (to === 'ready' && !o.pkg) o.pkg = nextPkgNo();
  if (to === 'delivered') o.deliveredAt = d;
  if (to === 'returned') o.returnedAt = d;
  if (to === 'cancelled') o.cancelledAt = d;
  if (to === 'settled') o.settledAt = d;
  o.updatedAt = nowISO();
  logAct('Order status', o.no + ': ' + (ST[from] ? ST[from].l : from) + ' → ' + ST[to].l + (note ? ' (' + note + ')' : ''));
  return true;
}
/* which status changes make sense from here (the buttons on an order) */
function nextSteps(o){
  const s = o.status;
  const m = {
    new:['pending','confirmed','hold','cancelled'], pending:['confirmed','hold','cancelled'], confirmed:['processing','packed','hold','cancelled'],
    processing:['packed','hold','cancelled'], packed:['ready','shipped','hold','cancelled'], ready:['shipped','hold','cancelled'],
    shipped:['delivered','failed','returning'], failed:['shipped','delivered','returning','returned'], returning:['returned','delivered'],
    delivered:['settled'], settled:[], hold:['pending','confirmed','processing','packed','ready','cancelled'], returned:[], cancelled:['new']
  };
  return m[s] || [];
}

/* ---------- customers ---------- */
function phoneKey(p){ const d = String(p || '').replace(/\D/g, ''); return d.length > 9 ? d.slice(-9) : d; }   // the last 9 digits identify a number
function customerByPhone(ph){
  const k = phoneKey(ph); if (k.length < 7) return null;
  const add = (m, c) => { [phoneKey(c.phone), phoneKey(c.phone2)].forEach(x => { if (x.length >= 7 && !m.has(x)) m.set(x, c); }); };
  const m = index('custByPhone', DB.customers, arr => { const m = new Map(); arr.forEach(c => add(m, c)); return m; }, add);
  let c = m.get(k) || null;
  if (c && phoneKey(c.phone) !== k && phoneKey(c.phone2) !== k){ delete IDX.custByPhone; c = DB.customers.find(c => phoneKey(c.phone) === k || phoneKey(c.phone2) === k) || null; }
  if (c) syncTouch('customers', c);   // it may be changed next: make sure the next save checks it
  return c;
}
function custOrders(cid){ return (groupIndex('ordByCust', DB.orders, o => o.customerId).get(cid) || []).filter(o => o.customerId === cid); }
function ordersByPhone(ph){
  const k = phoneKey(ph); if (k.length < 7) return [];
  const put = (m, key, o) => { if (key.length < 7) return; let l = m.get(key); if (!l) m.set(key, l = []); if (!l.includes(o)) l.push(o); };
  const add = (m, o) => { put(m, phoneKey(o.phone), o); put(m, phoneKey(o.phone2), o); };
  const m = index('ordByPhone', DB.orders, arr => { const m = new Map(); arr.forEach(o => add(m, o)); return m; }, add);
  return (m.get(k) || []).filter(o => phoneKey(o.phone) === k || phoneKey(o.phone2) === k);
}
/* delivery history and risk (refused COD, failed deliveries) of a customer or phone number */
function deliveryRisk(list){
  let refused = 0, failed = 0, returned = 0, delivered = 0;
  list.forEach(o => {
    (o.log || []).forEach(l => { if (l.s === 'failed'){ failed++; if (l.reason === REFUSED) refused++; } });
    if (o.status === 'returned' || o.status === 'returning'){ returned++; if (o.rtoReason === REFUSED && !(o.log || []).some(l => l.reason === REFUSED)) refused++; }
    if (DONE_ST.has(o.status)) delivered++;
  });
  const s = DB.settings;
  const risky = refused >= (Number(s.riskRefused) || 1) || failed + returned >= (Number(s.riskFailed) || 2) && failed + returned > delivered;
  return {refused, failed, returned, delivered, risky};
}
function riskBadge(r){ if (!r || !r.risky) return ''; return `<span class="badge red" title="${r.refused} refused · ${r.failed} failed · ${r.returned} returned · ${r.delivered} delivered">⚠ Risky</span>`; }
function custStats(c){
  const os = custOrders(c.id).filter(o => o.status !== 'cancelled');
  const good = os.filter(o => DONE_ST.has(o.status));
  const spent = r2(sum(good, o => base(o, o.total)));
  const dates = os.map(o => dayOf(o.at)).sort();
  return {orders:os.length, delivered:good.length, spent, avg:good.length ? r2(spent / good.length) : 0, first:dates[0] || null, last:dates[dates.length - 1] || null,
    repeat:os.length > 1, risk:deliveryRisk(custOrders(c.id)), balance:r2(sum(os.filter(o => DONE_ST.has(o.status) || TRANSIT_ST.has(o.status)), o => base(o, orderBalance(o))))};
}

/* ---------- messages ---------- */
function intlPhone(ph){
  let d = String(ph || '').replace(/[^\d+]/g, '');
  if (!d) return '';
  if (d.startsWith('+')) return d.slice(1);
  if (d.startsWith('00')) return d.slice(2);
  const cc = String(DB.settings.phoneCC || '').replace(/\D/g, '');
  if (d.startsWith('0') && cc) return cc + d.slice(1);
  if (cc && d.length <= 9) return cc + d;
  return d;
}
function trackLink(o){ const c = byId('couriers', o.courierId); return c && c.trackUrl && o.tracking ? c.trackUrl.replace(/\{tracking\}/gi, encodeURIComponent(o.tracking)) : ''; }
function fillMsg(text, o){
  const c = o.customerId ? byId('customers', o.customerId) : null;
  const items = o.items.map(i => `• ${i.name}${i.vname ? ' (' + i.vname + ')' : ''} × ${qtyFmt(i.qty)} = ${omoney(o, i.total)}`).join('\n');
  const due = codDue(o) - codReceived(o);
  const tl = trackLink(o);
  const map = {name:(o.cname || (c && c.name) || '').split(' ')[0] || 'there', fullname:o.cname || '', order:o.no, shop:DB.settings.shopName || '', items,
    total:omoney(o, o.total), subtotal:omoney(o, o.subtotal), delivery:omoney(o, o.shipFee || 0), payment:payLabel(o.pay), address:addrText(o.addr),
    courier:courName(o.courierId) === '—' ? '' : courName(o.courierId), tracking:o.tracking || '', trackLink:tl ? 'Track it here: ' + tl : '',
    cod:due > 0 ? omoney(o, due) : '', codLine:due > 0 ? 'Please keep ' + omoney(o, due) + ' ready to pay on delivery.' : '',
    paid:omoney(o, orderPaid(o)), balance:omoney(o, Math.max(0, orderBalance(o))), phone:DB.settings.phone || '', status:ST[o.status] ? ST[o.status].l : ''};
  return String(text || '').replace(/\{(\w+)\}/g, (m, k) => k in map ? map[k] : m).replace(/\n{3,}/g, '\n\n').trim();
}
