/* ===================== Activation & About ===================== */
'use strict';

const RELEASE_DATE = '2026-10-28';
const DEV = {name:'STUDIO X', email:'studioxpos@gmail.com', studio:'STUDIO X',
  buyUrl:'https://studioxpos.gumroad.com/l/OBM',       // Gumroad page of the one-computer licence (shown as "Buy a licence" when set)
  upgradeUrl:''};  // Gumroad page of the multi-computer upgrade

function isActivated(){ return !!(BINFO && BINFO.activated); }

const ICONS = {
  app:'<path d="M3 5h18v14H3z"/><path d="M3 9h18"/>',
  tag:'<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8" r="1.3"/>',
  cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pc:'<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'
};
function ico(n){ return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>`; }

function aboutHTML(standalone){
  const act = isActivated(), lic = BINFO && BINFO.licence;
  const row = (i, l, v) => `<div class="ab-row"><span class="ab-l">${ico(i)}${l}</span><span class="ab-v">${v}</span></div>`;
  return `<div class="ab-card">
    ${standalone ? `<button class="ab-back" onclick="showActivation()">← Back</button>` : ''}
    <div class="ab-head">
      <img class="ab-logo" src="logo.png?v=1" alt="">
      <h1>STUDIO X OBM</h1>
      <div class="ab-sub">Online Business Management – Orders, Couriers &amp; COD</div>
      <span class="ab-pill">Version V${esc(window.POS_VERSION || '')}</span>
    </div>
    <p class="ab-desc">STUDIO X OBM helps online sellers run their business in one place. Take orders from WhatsApp, Facebook, Instagram, TikTok and phone calls, manage customers, products and stock, send parcels with any courier, check every cash-on-delivery payment, and see your real profit — all from one convenient program.</p>
    <div class="ab-sec"><h3>Application Information</h3>
      ${row('app', 'Software Name', 'STUDIO X OBM')}
      ${row('tag', 'Version', 'V' + esc(window.POS_VERSION || ''))}
      ${row('cal', 'Release Date', niceDate(RELEASE_DATE))}
    </div>
    <div class="ab-sec"><h3>Licence</h3>
      ${isTillMode() ? row('key', 'Licence Status', `<span class="badge green">✔ ${esc(stationName(BINFO.station))} – licensed through the main computer</span>`)
        : isStore() ? row('key', 'Licence Status', '<span class="badge green">✔ Purchased from Microsoft Store</span>') : row('key', 'Licence Status', act ? '<span class="badge green">✔ Activated</span>' : '<span class="badge red">✖ Not activated</span>')}
      ${!isTillMode() && !isStore() && act && lic ? row('tag', 'Licence No.', esc(lic.no)) : ''}
      ${!isTillMode() && !lic && BINFO && BINFO.gumroad && BINFO.gumroad.main && BINFO.gumroad.main.here && !BINFO.gumroad.main.revoked ? row('tag', 'Licence', 'Bought on Gumroad · key <span class="mono">' + esc(BINFO.gumroad.main.key) + '</span>') : ''}
      ${!isTillMode() && BINFO && BINFO.tillsAllowed ? row('pc', 'Multi-computer', esc(plural(BINFO.tillsAllowed, 'extra computer')) + (BINFO.mode === 'main' ? ' · this is the main computer' : '')) : ''}
      ${act && DB.settings.shopName ? row('user', 'Licensed To', esc(DB.settings.shopName)) : ''}
      ${!isStore() && act && BINFO.activatedAt ? row('clock', 'Activated On', niceDT(BINFO.activatedAt.slice(0, 19))) : ''}
      ${!isStore() && BINFO && BINFO.computerId ? row('pc', 'Computer ID', `<span class="mono">${esc(BINFO.computerId)}</span> <button class="ab-copy" title="Copy Computer ID" onclick="copyText('${BINFO.computerId}', 'Computer ID copied')">${ico('copy')}</button>`) : ''}
    </div>
    ${act ? '' : `<div class="ab-cta"><button class="btn primary" onclick="showActivation()">Enter licence key</button></div>`}
    <div class="ab-sec"><h3>Developer Information</h3>
      ${row('user', 'Developed by', esc(DEV.name))}
      ${row('mail', 'Email Address', `${esc(DEV.email)} <button class="ab-copy" title="Copy email" onclick="copyText('${DEV.email}', 'Email copied')">${ico('copy')}</button>`)}
    </div>
    <div class="ab-sec"><h3>Legal</h3>
      ${row('key', 'Licence agreement', `<button class="ab-copy" style="width:auto;padding:0 10px" onclick="showLegal('eula')">Read</button>`)}
      ${row('user', 'Privacy policy', `<button class="ab-copy" style="width:auto;padding:0 10px" onclick="showLegal('privacy')">Read</button>`)}
    </div>
    <div class="ab-foot"><div>Designed &amp; developed by</div><b>${DEV.studio}</b><small>© ${RELEASE_DATE.slice(0, 4)} STUDIO X. All rights reserved.</small></div>
  </div>`;
}
async function copyText(t, msg){
  try { await navigator.clipboard.writeText(t); }
  catch(e){ const i = document.createElement('input'); i.value = t; document.body.appendChild(i); i.select(); document.execCommand('copy'); i.remove(); }
  toast(msg || 'Copied');
}
function viewAbout(){ main.innerHTML = `<div class="ab-page">${aboutHTML(false)}</div>`; }
VIEWS.about = viewAbout;

/* shown before anything else until the program is activated */
function showActivation(msg){
  $('app').classList.add('hidden');
  const L = $('login'); L.classList.remove('hidden');
  const cid = (BINFO && BINFO.computerId) || '';
  const gr = BINFO && BINFO.gumroad;
  if (!msg && gr && gr.main && gr.main.revoked && gr.main.here) msg = 'Your Gumroad licence has stopped (' + gr.main.revoked + '). If you think this is a mistake, please contact ' + DEV.email + '.';
  L.innerHTML = `<div class="login-card wide"><img class="login-logo" src="logo.png?v=1" alt="">
    <h1>Activate STUDIO X OBM</h1>
    ${gr && gr.available ? `<div class="sub"><b>Bought on Gumroad?</b> Paste the licence key from your Gumroad receipt below and click <b>Activate</b>. The internet is needed once, just to check the key.</div>
    ${DEV.buyUrl ? `<div style="text-align:center;margin:-4px 0 14px"><a class="btn" href="${esc(DEV.buyUrl)}" target="_blank" rel="noopener">🛒 Buy a licence</a></div>` : ''}
    <div class="sub" style="margin-top:4px"><b>Paid STUDIO X directly?</b> Send this <b>Computer ID</b> to ${esc(DEV.email)} and paste the key you receive.</div>`
    : `<div class="sub">Each licence works on one computer. To get your licence key:</div>
    <ol class="act-steps"><li>Send this <b>Computer ID</b> to ${esc(DEV.studio)} (<b>${esc(DEV.email)}</b>).</li><li>Paste the licence key you receive below and click <b>Activate</b>.</li></ol>`}
    <div class="act-id"><span>Computer ID</span><b class="mono" id="actCid">${esc(cid)}</b><button class="btn sm" onclick="copyText('${cid}', 'Computer ID copied')">${ico('copy')} Copy</button></div>
    <label>Licence key<textarea id="actKey" rows="4" autocomplete="off" spellcheck="false" placeholder="Paste your licence key here"></textarea></label>
    <div class="err" id="actErr">${esc(msg || '')}</div>
    <button class="btn primary block lg" id="actBtn" onclick="doActivate()">Activate</button>
    <div class="small muted" style="text-align:center;margin-top:8px">By activating, you agree to the ${legalLinks()}.</div>
    <div class="infobox small" style="margin-top:16px">💻 <b>Is this an extra computer</b> for a business whose main computer has a multi-computer licence? Extra computers don't need their own key. <button class="linkbtn" onclick="showTillConnect('activation')">Connect to the main computer →</button></div>
    <div style="text-align:center;margin-top:16px"><button class="linkbtn small" onclick="showAboutStandalone()">About STUDIO X OBM</button></div></div>`;
  $('actKey').onkeydown = e => { if (e.key === 'Enter'){ e.preventDefault(); doActivate(); } };
  setTimeout(() => $('actKey') && $('actKey').focus(), 50);
}
function showAboutStandalone(){
  const L = $('login'); L.classList.remove('hidden');
  L.innerHTML = `<div class="ab-standalone">${aboutHTML(true)}</div>`;
}
let actBusy = false;
async function doActivate(){
  if (actBusy) return;
  const k = val('actKey');
  if (!k.trim()){ $('actErr').textContent = 'Please paste your licence key'; return; }
  actBusy = true; $('actBtn').textContent = 'Checking…'; $('actErr').textContent = ''; $('actBtn').disabled = true;
  try {
    await api('/api/activate', 'POST', {key:k});
    await refreshBinfo();
    $('login').innerHTML = `<div class="login-card"><img class="login-logo" src="logo.png?v=1" alt=""><h1>Activated ✔</h1>
      <div class="sub">Thank you! STUDIO X OBM is now activated on this computer.<br>${BINFO && BINFO.licence ? 'Licence No. ' + esc(BINFO.licence.no) : 'Licence bought on Gumroad'}</div>
      <button class="btn primary block lg" id="actCont" onclick="loadAllData()">Continue</button></div>`;
    setTimeout(() => $('actCont') && $('actCont').focus(), 50);
  } catch(e){
    $('actErr').textContent = e.message;
    $('actBtn').textContent = 'Activate'; $('actBtn').disabled = false;
    $('actKey').select();
  }
  actBusy = false;
}
