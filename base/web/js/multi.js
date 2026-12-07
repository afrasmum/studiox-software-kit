/* ===================== Multi-computer: main computer & extra computers ===================== */
'use strict';

function isTillMode(){ return !!(BINFO && BINFO.mode === 'till'); }

/* ---------- banner on an extra computer when the main computer cannot be reached ---------- */
function showSyncStatus(){
  if (!isTillMode()) return;
  let bar = $('syncBar');
  const lost = SYNC.lost, q = SYNC.queued || 0;
  if (!lost && !q){ if (bar) bar.remove(); return; }
  if (!bar){ bar = document.createElement('div'); bar.id = 'syncBar'; document.body.appendChild(bar); }
  const main = esc((BINFO && BINFO.mainName) || 'the main computer');
  bar.className = lost ? 'sync-bar lost' : 'sync-bar';
  bar.innerHTML = lost
    ? `⚠️ <b>Not connected to the main computer (${main}).</b> You can keep working – ${q ? `<b>${plural(q, 'save')}</b> waiting, ` : ''}changes are kept on this computer and sent automatically when the connection is back. Please do not switch this computer off.`
    : `⏳ Sending ${plural(q, 'waiting save')} to the main computer…`;
}

/* ---------- Settings → Multi-computer ---------- */
let LAN = null;
function multiSection(){
  if (isTillMode()) return tillSection();
  setTimeout(loadLanStatus, 10);
  return `<div id="lanBox"><div class="card"><h3>🖧 Multi-computer</h3><div class="muted">Loading…</div></div></div>`;
}
async function loadLanStatus(){
  try { LAN = await api('/api/lan/status'); } catch(e){ LAN = {error:e.message}; }
  const box = $('lanBox'); if (box) box.innerHTML = lanInner();
}
function lanInner(){
  const L = LAN || {};
  if (L.error) return `<div class="card"><h3>🖧 Multi-computer</h3><div class="infobox warn">${esc(L.error)}</div></div>`;
  const cid = L.computerId || (BINFO && BINFO.computerId) || '';
  const keyBox = (title) => `<div class="card"><h3>${title}</h3>
      ${BINFO && BINFO.gumroad && BINFO.gumroad.upgradeAvailable ? `<p>Buy the <b>multi-computer upgrade</b> on Gumroad, choosing how many extra computers you need, and paste the licence key from your Gumroad receipt below.${DEV.upgradeUrl ? ` <a href="${esc(DEV.upgradeUrl)}" target="_blank" rel="noopener">Buy the upgrade →</a>` : ''}</p>
      <p class="small muted">Paying STUDIO X directly instead? Send this computer's ID to <b>${esc(DEV.email)}</b> and say how many extra computers you need.</p>`
      : `<p>Send this computer's ID to ${esc(DEV.studio)} (<b>${esc(DEV.email)}</b>) and say how many extra computers you need. You will receive a multi-computer key within 24 hours.</p>`}
      <div class="act-id"><span>Computer ID</span><b class="mono">${esc(cid)}</b><button class="btn sm" onclick="copyText('${esc(cid)}', 'Computer ID copied')">Copy</button></div>
      <label class="lbl-col">Multi-computer key<textarea id="upKey" rows="3" spellcheck="false" placeholder="Paste the multi-computer key here"></textarea></label>
      <div class="actions" style="justify-content:flex-start"><button class="btn primary" id="upBtn" onclick="useUpgradeKey()">Use this key</button></div></div>`;
  if (!L.allowed){
    return `<div class="card"><h3>🖧 Use STUDIO X OBM on more than one computer</h3>
      <p>With the multi-computer upgrade, <b>this computer becomes the main computer</b>: it keeps all the business data. Other computers in the office connect to it over the office network and share the same orders, customers, products and stock – live.</p>
      <ul class="small" style="line-height:1.7;margin:0 0 6px 18px;padding:0">
        <li>Each extra computer gets its own order numbers (ORD2-…, ORD3-…), so numbers never clash.</li>
        <li>Stock used by orders on two computers at the same time adds up correctly.</li>
        <li>Backups are made on the main computer.</li></ul></div>
      ${keyBox('🔑 Get the multi-computer upgrade')}
      <div class="card"><h3>💻 Is this an extra computer?</h3><p>If another computer in your office is already the main computer, connect this one to it. This computer's own data will not be used while it is connected.</p>
      <div class="actions" style="justify-content:flex-start"><button class="btn" onclick="showTillConnect('settings')">Connect to the main computer…</button></div></div>`;
  }
  const tills = L.tills || [];
  const ips = (L.ips || []).join('  ·  ') || 'not connected to a network';
  return `<div class="card"><h3>🖧 Multi-computer – this is the main computer</h3>
      <div class="kv"><span>Licence</span><b>${plural(L.allowed, 'extra computer')} · ${L.used} in use</b></div>
      <div class="kv"><span>Share with extra computers</span><span><label class="switch"><input type="checkbox" id="lanShare" ${L.share ? 'checked' : ''} onchange="setLanShare(this.checked)"><span></span></label> <b>${L.running ? '<span class="green">On</span>' : 'Off'}</b></span></div>
      <div class="kv"><span>This computer</span><b>${esc(L.computer || '')} · <span class="mono">${esc(ips)}</span></b></div>
      ${L.running ? `<p class="small muted">Keep this computer switched on, with STUDIO X OBM open, while the other computers are working. The first time, Windows may ask whether STUDIO X OBM may use the network: tick <b>Private networks</b> and click <b>Allow</b>.</p>` : ''}
    </div>
    ${L.running ? `<div class="card"><h3>➕ Add an extra computer</h3>
      ${L.pin ? `<p>On the new computer: install STUDIO X OBM, open it and choose <b>Connect to the main computer</b>. Pick <b>${esc(DB.settings.shopName || 'this business')}</b> from the list (or type the address <b class="mono">${esc((L.ips || [])[0] || '')}</b>) and enter this PIN:</p>
        <div class="pin-big">${esc(L.pin.slice(0, 3))} ${esc(L.pin.slice(3))}</div>
        <p class="small muted">The PIN works once and until ${fmtTime12(L.pinExpires.slice(11, 16))}.</p>`
      : `<p>Make a one-time PIN, then enter it on the new computer.</p>`}
      <div class="actions" style="justify-content:flex-start"><button class="btn ${L.pin ? '' : 'primary'}" onclick="newLanPin()" ${L.used >= L.allowed ? 'disabled' : ''}>${L.pin ? 'Make a new PIN' : 'Make a PIN'}</button>
      ${L.used >= L.allowed ? `<span class="small amber">All ${L.allowed} place(s) are in use. Remove a computer, or ask STUDIO X for more.</span>` : ''}</div></div>` : ''}
    <div class="card flush"><h3 style="padding:14px 16px 0">💻 Extra computers</h3>${tills.length ? `<div class="tablewrap"><table><thead><tr><th>Name</th><th>Computer</th><th>Status</th><th>Connected since</th><th></th></tr></thead><tbody>
      ${tills.map(t => `<tr><td><b>${stationName(t.station)}</b></td><td>${esc(t.computer || '')}${t.version && t.version !== window.POS_VERSION ? ` <span class="badge amber" title="The main computer has version ${esc(window.POS_VERSION)}">v${esc(t.version)}</span>` : ''}</td>
        <td>${t.online ? '<span class="badge green">● Online</span>' : `<span class="badge">Offline</span>${t.lastSeen ? ` <small class="muted">last seen ${niceDT(t.lastSeen)}</small>` : ''}`}</td>
        <td class="small">${t.pairedAt ? niceDT(t.pairedAt.slice(0, 19)) : ''}</td>
        <td class="num"><button class="btn sm danger" onclick="removeTill('${esc(t.id)}','${esc(stationName(t.station))}')">Remove</button></td></tr>`).join('')}</tbody></table></div>`
      : '<p class="muted" style="padding:0 16px 14px">No extra computers yet.</p>'}</div>
    ${keyBox('🔑 Need more computers? Enter a new multi-computer key')}`;
}
async function useUpgradeKey(){
  const k = val('upKey').trim(); if (!k) return toast('Please paste the multi-computer key', true);
  $('upBtn').textContent = 'Checking…';
  try { const r = await api('/api/upgrade', 'POST', {key:k}); logAct('Multi-computer key added', plural(r.tills, 'extra computer')); await save(); toast('Multi-computer turned on ✔ ' + plural(r.tills, 'extra computer') + ' allowed'); await refreshBinfo(); }
  catch(e){ toast(e.message, true); }
  loadLanStatus(); updateSide();
}
async function setLanShare(on){
  try { LAN = await api('/api/lan/share', 'POST', {on}); toast(on ? 'Sharing turned on' : 'Sharing turned off – extra computers cannot connect'); logAct(on ? 'Multi-computer sharing on' : 'Multi-computer sharing off'); save().catch(() => {}); }
  catch(e){ toast(e.message, true); }
  await refreshBinfo(); updateSide(); loadLanStatus();
}
async function newLanPin(){
  try { LAN = await api('/api/lan/pin', 'POST'); const b = $('lanBox'); if (b) b.innerHTML = lanInner(); }
  catch(e){ toast(e.message, true); }
}
async function removeTill(id, name){
  if (!(await confirmBox(`Remove ${name}? It will stop working until it is connected again with a new PIN.`, {ok:'Remove', danger:true}))) return;
  try { LAN = await api('/api/lan/remove', 'POST', {id}); logAct('Removed ' + name); save().catch(() => {}); toast(name + ' removed'); } catch(e){ toast(e.message, true); }
  loadLanStatus();
}

/* on an extra computer */
function tillSection(){
  const b = BINFO || {};
  return `<div class="card" style="max-width:720px"><h3>🖧 This computer is ${esc(stationName(b.station))}</h3>
    <p>It uses the business data of <b>${esc(DB.settings.shopName || b.tillShop || '')}</b>, which is kept on the main computer <b>${esc(b.mainName || '')}</b> <span class="mono small">(${esc(b.mainAddr || '')})</span>.</p>
    <div class="kv"><span>Connection</span><b>${SYNC.lost ? '<span class="red">Not connected</span>' : '<span class="green">● Connected</span>'}</b></div>
    <div class="kv"><span>Waiting to be sent</span><b>${SYNC.queued ? plural(SYNC.queued, 'save') : 'Nothing'}</b></div>
    <div class="kv"><span>Order numbers</span><b class="mono">ORD${b.station}-…</b></div>
    <p class="small muted">New orders made here get their own numbers. Backups are made on the main computer.</p>
    ${CUR && CUR.role === 'admin' ? `<div class="actions" style="justify-content:flex-start"><button class="btn danger" onclick="leaveMainComputer()">Disconnect this computer…</button></div>` : ''}</div>`;
}
async function leaveMainComputer(){
  if (!(await confirmBox('Disconnect this computer from the main computer?\n\nIt will stop showing the business data. To connect it again you will need a new PIN from the main computer.', {ok:'Disconnect', danger:true}))) return;
  try { await api('/api/lan/leave', 'POST'); toast('Disconnected'); setTimeout(() => location.reload(), 700); }
  catch(e){ toast(e.message, true); }
}

/* ---------- connecting an extra computer (from first-run setup, activation or Settings) ---------- */
let TC = {from:'', found:[], busy:false, addr:''};
function showTillConnect(from){
  TC = {from:from || '', found:[], busy:false, addr:''};
  const L = $('login');
  if (from === 'settings'){ $('app').classList.add('hidden'); }
  L.classList.remove('hidden');
  L.innerHTML = `<div class="login-card wide"><img class="login-logo" src="logo.png?v=1" alt="">
    <h1>Connect to the main computer</h1>
    <div class="sub">Use this computer as an <b>extra computer</b> of a business whose data is on another computer (the main computer).<br>On the main computer open <b>Settings → Multi-computer</b> and click <b>Make a PIN</b>.</div>
    <h3 class="su-h">1. Choose the main computer</h3>
    <div id="tcFound" class="tc-found"><div class="muted">🔎 Looking on the office network…</div></div>
    <label>…or type its address<input id="tcAddr" placeholder="e.g. 192.168.1.10" autocomplete="off" oninput="TC.addr='';document.querySelectorAll('.tc-item').forEach(x=>x.classList.remove('on'))"></label>
    <h3 class="su-h">2. Enter the PIN shown on the main computer</h3>
    <input id="tcPin" class="tc-pin" inputmode="numeric" maxlength="7" placeholder="000 000" autocomplete="off">
    <div class="err" id="tcErr"></div>
    <button class="btn primary block lg" id="tcBtn" onclick="doTillConnect()">Connect</button>
    <div class="small muted" style="text-align:center;margin-top:8px">By connecting, you agree to the ${legalLinks()}.</div>
    <div style="text-align:center;margin-top:14px"><button class="linkbtn small" onclick="tillConnectBack()">← Back</button> · <button class="linkbtn small" onclick="tillSearch()">Search again</button></div></div>`;
  $('tcPin').onkeydown = e => { if (e.key === 'Enter'){ e.preventDefault(); doTillConnect(); } };
  tillSearch();
}
function tillConnectBack(){
  if (TC.from === 'settings'){ $('login').classList.add('hidden'); $('login').innerHTML = ''; $('app').classList.remove('hidden'); go('settings'); }
  else if (TC.from === 'activation') showActivation();
  else firstRun();
}
async function tillSearch(){
  const box = $('tcFound'); if (!box) return;
  box.innerHTML = '<div class="muted">🔎 Looking on the office network…</div>';
  let r = null; try { r = await api('/api/lan/discover', 'POST'); } catch(e){}
  TC.found = (r && r.found) || [];
  if (!$('tcFound')) return;
  $('tcFound').innerHTML = TC.found.length ? TC.found.map((f, i) => `<button class="tc-item" data-i="${i}" onclick="pickMain(${i})"><b>${esc(f.shop || 'STUDIO X OBM')}</b><small>${esc(f.computer)} · ${esc(f.addr.replace(/:\d+$/, ''))}</small></button>`).join('')
    : `<div class="infobox warn small">No main computer was found. Check that STUDIO X OBM is open on the main computer with sharing turned on, then click <b>Search again</b> – or type its address below.</div>`;
  if (TC.found.length === 1) pickMain(0);
}
function pickMain(i){
  TC.addr = TC.found[i].addr; $('tcAddr').value = '';
  document.querySelectorAll('.tc-item').forEach(x => x.classList.toggle('on', +x.dataset.i === i));
  $('tcPin').focus();
}
async function doTillConnect(){
  if (TC.busy) return;
  const addr = TC.addr || val('tcAddr').trim(), pin = val('tcPin').replace(/\D/g, '');
  const err = m => $('tcErr').textContent = m;
  if (!addr) return err('Please choose the main computer or type its address');
  if (pin.length !== 6) return err('Please enter the 6-digit PIN shown on the main computer');
  TC.busy = true; $('tcBtn').textContent = 'Connecting…'; err('');
  try {
    const r = await api('/api/lan/pair', 'POST', {addr, pin});
    await refreshBinfo();
    $('login').innerHTML = `<div class="login-card"><img class="login-logo" src="logo.png?v=1" alt=""><h1>Connected ✔</h1>
      <div class="sub">This computer is now <b>${esc(stationName(r.station))}</b> of <b>${esc(r.shop || 'the business')}</b>.<br>Sign in with your usual user name and password.</div>
      ${r.mainVersion && r.mainVersion !== window.POS_VERSION ? `<div class="infobox warn small">The main computer has version ${esc(r.mainVersion)} and this computer has ${esc(window.POS_VERSION)}. Please install the same version on all computers.</div>` : ''}
      <button class="btn primary block lg" id="tcCont" onclick="location.reload()">Continue</button></div>`;
    setTimeout(() => $('tcCont') && $('tcCont').focus(), 50);
  } catch(e){ err(e.message); $('tcBtn').textContent = 'Connect'; }
  TC.busy = false;
}
