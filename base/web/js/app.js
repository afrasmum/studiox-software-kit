/* ===================== App: navigation & start-up ===================== */
'use strict';

const main = $('main');
let state = {view:'dashboard'};
var BINFO = null;

const NAV = [
  ['dashboard','🏠','Dashboard', () => true],
  ['orders','🧾','Orders', () => canAny('orders','orderStatus','couriers'), () => DB.orders.filter(o => o.status === 'new' || o.status === 'pending').length],
  ['customers','👤','Customers', () => can('customers')],
  ['products','📦','Products & Stock', () => true, () => can('products') || can('stock') ? lowStockList().length : 0],
  ['couriers','🚚','Couriers', () => canAny('couriers','cod')],
  ['cod','💵','COD & Payments', () => canAny('cod','payments'), () => can('cod') ? codOutstanding().filter(isOverdue).length : 0],
  ['suppliers','🏭','Suppliers & Purchases', () => can('purchases')],
  ['expenses','💸','Expenses', () => can('expenses')],
  ['reports','📊','Reports', () => canAny('reports','accounting')],
  ['settings','⚙️','Settings', () => true],
  ['about','ℹ️','About', () => true]
];

function buildNav(){
  $('nav').innerHTML = NAV.filter(n => n[3]()).map(([k, ic, l, , cnt]) => {
    const c = cnt ? cnt() : 0;
    return `<button data-view="${k}" onclick="go('${k}')" title="${esc(l)}"><span class="ico">${ic}</span><span class="lbl">${l}</span>${c ? `<span class="cnt">${c}</span>` : ''}</button>`;
  }).join('');
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.view === state.view));
}
function updateSide(){
  $('shopNameSide').textContent = shopTitle();
  $('sideLogo').src = shopLogo();
  if (CUR) $('sideUser').innerHTML = `<div class="avatar" title="${esc(CUR.name || CUR.username)}">${initials(CUR.name || CUR.username)}</div>
    <div class="who"><b>${esc(CUR.name || CUR.username)}</b><small>${ROLE_NAMES[CUR.role]}</small></div>
    <button onclick="lockApp()" title="Lock the screen">🔒</button><button onclick="logout()" title="Sign out">⏻</button>`;
  $('sideFoot').textContent = new Date().toLocaleDateString('en-GB', {weekday:'short', day:'numeric', month:'short', year:'numeric'}) + '  ·  v' + (window.POS_VERSION || '') + (BINFO && (BINFO.mode === 'till' || BINFO.mode === 'main') ? '  ·  ' + stationName(STATION) : '');
}
async function go(v, opts){
  if (!VIEWS[v]) v = 'dashboard';
  const item = NAV.find(n => n[0] === v);
  if (item && !item[3]()){ toast('You do not have permission for this', true); v = 'dashboard'; }
  state.view = v;
  buildNav();
  closeModal();
  VIEWS[v](opts);
  window.scrollTo(0, 0);
}
function refresh(){ if (CUR && VIEWS[state.view]) VIEWS[state.view](); buildNav(); }
function pageHead(title, sub, btns){
  return `<div class="head"><div><h1>${title}</h1>${sub ? `<div class="muted">${sub}</div>` : ''}</div>${btns ? `<div class="btns">${btns}</div>` : ''}</div>`;
}

async function refreshBinfo(){ try { BINFO = await api('/api/backup/info'); STATION = (BINFO && BINFO.station) || 1; } catch(e){} }
let pingFails = 0;
async function ping(){
  try { await api('/api/ping'); pingFails = 0; }
  catch(e){ if (++pingFails >= 2) connectionLost(); }
}
function connectionLost(){
  if ($('lostBox')) return;
  const d = document.createElement('div'); d.id = 'lostBox'; d.className = 'modal'; d.style.zIndex = 500;
  d.innerHTML = '<div class="modal-box narrow"><h2>STUDIO X OBM was closed</h2><p>Please close this window and open <b>STUDIO X OBM</b> again from the Start menu or the icon on your Desktop.</p></div>';
  document.body.appendChild(d);
}

function startApp(first){
  updateSide();
  buildNav();
  go(first ? 'dashboard' : (CUR.role === 'sub' && can('orders') ? 'orders' : 'dashboard'));
}

/* keyboard: F2 new order, F3 find an order */
document.addEventListener('keydown', e => {
  if (!CUR || LOCKED) return;
  if (e.key === 'F2' && can('orders') && !modalOpen()){ e.preventDefault(); orderForm(); }
  if (e.key === 'F3' && !modalOpen()){ e.preventDefault(); if (state.view !== 'orders') go('orders'); setTimeout(() => $('scanBox') && $('scanBox').focus(), 30); }
});
setInterval(() => { if (CUR && !LOCKED){ updateSide(); if (!modalOpen()) buildNav(); } }, 60000);

(async function init(){
  if (!IS_APP){ document.body.innerHTML = '<div class="empty">Please open STUDIO X OBM from its Desktop icon.</div>'; return; }
  await refreshBinfo();
  ping(); setInterval(ping, 15000);
  if (!isActivated()){ showActivation(); return; }
  loadAllData();
})();
async function loadAllData(){
  try {
    const L = await api('/api/load');
    const d = L.data;
    SYNC.epoch = L.epoch; SYNC.seq = L.seq; SYNC.kinds = L.kinds || {};
    if (d) KEYS.forEach(k => { if (d[k] !== undefined) DB[k] = d[k]; });
    syncBaseline(L.fps);   // what the server has now; migrate() changes below are saved at the next save
    pullLoop();
  } catch(e){ document.body.innerHTML = '<div class="empty">Could not load your data: ' + esc(e.message) + '<br>Please close this window and open STUDIO X OBM again.</div>'; return; }
  migrate();
  let sid = null; try { sid = sessionStorage.getItem('sx_user'); } catch(e){}
  const u = sid && byId('users', sid);
  if (u && u.active !== false){ CUR = u; $('login').classList.add('hidden'); $('app').classList.remove('hidden'); startApp(); }
  else showLogin();
}
