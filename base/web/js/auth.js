/* ===================== Login, users, passwords, lock screen ===================== */
'use strict';

async function hashPw(pw, saltHex){
  const enc = new TextEncoder();
  const salt = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name:'PBKDF2', salt, iterations:120000, hash:'SHA-256'}, key, 256);
  return {salt:bytesToHex(salt), hash:bytesToHex(new Uint8Array(bits))};
}
async function checkPw(pw, salt, hash){ if (!salt || !hash) return false; const h = await hashPw(pw, salt); return h.hash === hash; }
function bytesToHex(b){ return [...b].map(x => x.toString(16).padStart(2, '0')).join(''); }
function hexToBytes(h){ return new Uint8Array(h.match(/../g).map(x => parseInt(x, 16))); }
function makeRecoveryCode(){
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const r = crypto.getRandomValues(new Uint8Array(12));
  const s = [...r].map(x => A[x % A.length]).join('');
  return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8, 12);
}
function pwProblem(pw){
  if (pw.length < 4) return 'Password must be at least 4 characters';
  return '';
}
function findUser(username){ const u = norm(username); return DB.users.find(x => norm(x.username) === u); }

/* ---------- screens ---------- */
function showLogin(msg){
  $('app').classList.add('hidden');
  const L = $('login'); L.classList.remove('hidden', 'gold-bg');
  if (!DB.users.length){ firstRun(); return; }
  L.innerHTML = `<div class="login-card"><img class="login-logo" src="${shopLogo()}" alt=""><h1>${esc(shopTitle())}</h1><div class="sub">Sign in to STUDIO X OBM</div>
    <label>Username<input id="lgUser" autocomplete="username" autofocus></label>
    <label>Password<input id="lgPass" type="password" autocomplete="current-password"></label>
    <div class="err" id="lgErr">${esc(msg || '')}</div>
    <button class="btn primary block lg" id="lgBtn" onclick="doLogin()">Sign in</button>
    <div style="text-align:center;margin-top:16px"><button class="linkbtn small" onclick="showRecover()">Forgot admin password?</button></div></div>`;
  const last = localStorageGet('ff_lastUser');
  if (last){ $('lgUser').value = last; setTimeout(() => $('lgPass').focus(), 50); } else setTimeout(() => $('lgUser').focus(), 50);
  $('lgPass').onkeydown = e => { if (e.key === 'Enter') doLogin(); };
  $('lgUser').onkeydown = e => { if (e.key === 'Enter') $('lgPass').focus(); };
}
function localStorageGet(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }
function localStorageSet(k, v){ try { localStorage.setItem(k, v); } catch(e){} }
let loginBusy = false;
async function doLogin(){
  if (loginBusy) return;
  const u = findUser(val('lgUser')), pw = val('lgPass');
  $('lgErr').textContent = '';
  if (!u || u.active === false){ $('lgErr').textContent = u ? 'This user account is turned off' : 'Wrong username or password'; return; }
  loginBusy = true; $('lgBtn').textContent = 'Checking…';
  const ok = await checkPw(pw, u.salt, u.hash);
  loginBusy = false;
  if (!ok){ $('lgErr').textContent = 'Wrong username or password'; $('lgBtn').textContent = 'Sign in'; $('lgPass').select(); return; }
  localStorageSet('ff_lastUser', u.username);
  const wasLocked = LOCKED && CUR && CUR.id === u.id;
  CUR = u;
  try { sessionStorage.setItem('sx_user', u.id); } catch(e){}
  u.lastLogin = nowISO();
  logAct('Signed in');
  save().catch(() => {});
  $('login').classList.add('hidden'); $('login').innerHTML = '';
  $('app').classList.remove('hidden');
  LOCKED = false; touch();
  if (wasLocked){ buildNav(); updateSide(); }
  else startApp();
}

let SETUP_LOGO = '';
/* a new install: if automatic backups from an earlier install exist, offer to bring them back */
async function firstRun(){
  let b = null;
  if (!DB.products.length && !DB.orders.length) try { b = await api('/api/backup/latest'); } catch(e){}
  if (!b || !b.found){ showSetup(); return; }
  $('login').innerHTML = `<div class="login-card"><img class="login-logo" src="logo.png?v=1" alt=""><h1>Welcome back</h1>
    <div class="sub">We found a backup of your business data on this computer from <b>${esc(niceDT(b.at))}</b>.<br>Do you want to bring it back?</div>
    <div class="err" id="frErr"></div>
    <button class="btn primary block lg" id="frBtn" onclick="firstRunRestore()">Restore my business data</button>
    <button class="btn block" style="margin-top:10px" onclick="showSetup()">Start fresh</button></div>`;
}
async function firstRunRestore(){
  $('frBtn').textContent = 'Restoring…'; $('frBtn').disabled = true;
  try { await api('/api/backup/restore-latest', 'POST'); toast('Your data is back ✔'); setTimeout(() => location.reload(), 600); }
  catch(e){ $('frErr').textContent = e.message; $('frBtn').textContent = 'Restore my business data'; $('frBtn').disabled = false; }
}
function showSetup(){
  $('login').innerHTML = `<div class="login-card wide"><img class="login-logo" src="logo.png?v=1" alt=""><h1>Welcome to STUDIO X OBM</h1>
    <div class="sub">Let's set up your business. You can change all of this later in Settings.</div>
    <h3 class="su-h">🏢 Your business</h3>
    <div class="su-shop"><div class="su-logo" id="suLogo" onclick="setupLogo()" title="Add your logo (optional)"></div>
      <div style="flex:1"><label>Business name *<input id="suShop" value="${esc(DB.settings.shopName || '')}" placeholder="e.g. Lotus Lane Online" autofocus></label>
      <div class="form"><label>Phone<input id="suPhone" value="${esc(DB.settings.phone || '')}"></label><label>Currency symbol<input id="suCur" value="${esc(cs())}" maxlength="6"></label><label>Country calling code <span class="hint" style="display:inline">(for WhatsApp)</span><input id="suCC" value="${esc(DB.settings.phoneCC || '94')}" maxlength="4"></label></div></div></div>
    <label>Address<input id="suAddr" value="${esc(DB.settings.address || '')}"></label>
    <h3 class="su-h">👤 Admin account</h3>
    <div class="sub" style="margin-top:0">The Admin can do everything and manage other users.</div>
    <div class="form"><label>Your name *<input id="suName" placeholder="e.g. Nimal Perera"></label>
    <label>Username *<input id="suUser" value="admin" autocomplete="username"></label>
    <label>Password *<input id="suPass" type="password" autocomplete="new-password"></label>
    <label>Confirm password *<input id="suPass2" type="password" autocomplete="new-password"></label></div>
    <label class="check lg-agree"><input type="checkbox" id="suLegal"><span>I have read and agree to the ${legalLinks()}</span></label>
    <div class="err" id="suErr"></div>
    <button class="btn primary block lg" onclick="doSetup()">Save and continue</button>
    <div class="infobox small" style="margin-top:16px">💻 <b>Is this an extra computer</b> for a business that already uses STUDIO X OBM on another computer? <button class="linkbtn" onclick="showTillConnect('setup')">Connect to the main computer →</button></div></div>`;
  SETUP_LOGO = DB.settings.logo || '';
  renderSetupLogo();
}
function renderSetupLogo(){
  const b = $('suLogo'); if (!b) return;
  b.style.backgroundImage = SETUP_LOGO ? `url(${imgURL(SETUP_LOGO)})` : '';
  b.innerHTML = SETUP_LOGO ? '' : '🖼️<br><small>Add logo</small>';
}
async function setupLogo(){ const id = await pickImage(); if (id){ SETUP_LOGO = id; renderSetupLogo(); } }
async function doSetup(){
  const name = val('suName').trim(), user = val('suUser').trim(), pw = val('suPass'), pw2 = val('suPass2');
  const err = m => $('suErr').textContent = m;
  if (!val('suShop').trim()) return err('Please enter your business name');
  if (!name) return err('Please enter your name');
  if (!/^[A-Za-z0-9._-]{3,}$/.test(user)) return err('Username: at least 3 letters or numbers, no spaces');
  const pp = pwProblem(pw); if (pp) return err(pp);
  if (pw !== pw2) return err('The two passwords are different');
  if (!checked('suLegal')) return err('Please tick the box to agree to the licence agreement and privacy policy');
  const h = await hashPw(pw);
  const code = makeRecoveryCode();
  const rh = await hashPw(code.replace(/-/g, ''));
  const admin = {id:uid(), username:user, name, role:'admin', perms:roleDefaults('admin'), salt:h.salt, hash:h.hash, active:true, createdAt:todayStr()};
  DB.users.push(admin);
  DB.auth = {recSalt:rh.salt, recHash:rh.hash};
  DB.settings.legalAccepted = {version:LEGAL_VERSION, at:nowISO(), by:user};
  Object.assign(DB.settings, {shopName:val('suShop').trim(), phone:val('suPhone').trim(), address:val('suAddr').trim(), currency:val('suCur').trim() || 'Rs.', phoneCC:val('suCC').replace(/\D/g, ''), logo:SETUP_LOGO || ''});
  CUR = admin;
  logAct('Admin account created');
  await save();
  $('login').innerHTML = `<div class="login-card wide"><img class="login-logo" src="${shopLogo()}" alt=""><h1>Your recovery code</h1>
    <div class="sub">If you ever forget the Admin password, this code lets you set a new one.<br><b>Write it down and keep it somewhere safe.</b></div>
    <div class="recovery">${code}</div>
    <label class="check"><input type="checkbox" id="suGot"> I have written down the recovery code</label>
    <button class="btn primary block lg" style="margin-top:14px" onclick="if(!checked('suGot')){toast('Please tick the box after writing the code down',true);return;}try{sessionStorage.setItem('sx_user',CUR.id)}catch(e){};$('login').classList.add('hidden');$('app').classList.remove('hidden');startApp(true)">Continue</button></div>`;
}

function showRecover(){
  $('login').innerHTML = `<div class="login-card"><img class="login-logo" src="${shopLogo()}" alt=""><h1>Reset Admin password</h1>
    <div class="sub">Enter the recovery code you wrote down when STUDIO X OBM was set up.</div>
    <label>Recovery code<input id="rcCode" placeholder="XXXX-XXXX-XXXX" style="text-transform:uppercase;font-family:Consolas,monospace" autofocus></label>
    <div class="form"><label>New password<input id="rcPass" type="password"></label><label>Confirm<input id="rcPass2" type="password"></label></div>
    <div class="err" id="rcErr"></div>
    <button class="btn primary block lg" onclick="doRecover()">Reset password</button>
    <div style="text-align:center;margin-top:14px"><button class="linkbtn small" onclick="showLogin()">← Back to sign in</button></div></div>`;
}
async function doRecover(){
  const code = val('rcCode').toUpperCase().replace(/[^A-Z0-9]/g, ''), pw = val('rcPass');
  const err = m => $('rcErr').textContent = m;
  const pp = pwProblem(pw); if (pp) return err(pp);
  if (pw !== val('rcPass2')) return err('The two passwords are different');
  if (!(await checkPw(code, DB.auth.recSalt, DB.auth.recHash))) return err('That recovery code is not correct');
  const admin = DB.users.find(u => u.role === 'admin' && u.active !== false) || DB.users.find(u => u.role === 'admin');
  if (!admin) return err('No admin account found');
  Object.assign(admin, await hashPw(pw), {active:true});
  CUR = admin; logAct('Admin password reset with recovery code'); CUR = null;
  await save();
  showLogin('Password changed. Sign in as "' + admin.username + '".');
}

/* ---------- lock & inactivity ---------- */
let LOCKED = false, lastTouch = Date.now();
function touch(){ lastTouch = Date.now(); }
['mousedown','keydown','touchstart'].forEach(ev => document.addEventListener(ev, touch, true));
setInterval(() => {
  const m = Number(DB.settings.autoLockMin) || 0;
  if (CUR && !LOCKED && m > 0 && Date.now() - lastTouch > m * 60000) lockApp();
}, 15000);
function lockApp(){
  if (!CUR) return;
  LOCKED = true;
  closeModal2();
  $('login').classList.remove('hidden', 'gold-bg');
  $('login').innerHTML = `<div class="login-card"><div class="logo">🔒</div><h1>Locked</h1><div class="sub">Sign in to continue.<br>Another user can also sign in here.</div>
    <label>Username<input id="lgUser" value="${esc(CUR.username)}"></label>
    <label>Password<input id="lgPass" type="password" autofocus></label>
    <div class="err" id="lgErr"></div>
    <button class="btn primary block lg" id="lgBtn" onclick="doLogin()">Unlock</button></div>`;
  setTimeout(() => $('lgPass') && $('lgPass').focus(), 50);
  $('lgPass').onkeydown = e => { if (e.key === 'Enter') doLogin(); };
}
async function logout(){
  logAct('Signed out'); save().catch(() => {});
  CUR = null; LOCKED = false;
  try { sessionStorage.removeItem('sx_user'); } catch(e){}
  closeModal(); closeModal2();
  showLogin();
}

/* ---------- my account ---------- */
function myAccountForm(){
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>My account</h2>
    <p class="muted">${esc(CUR.name || '')} · ${ROLE_NAMES[CUR.role]}</p>
    <div class="form">
      <label class="full">Your name<input id="maName" value="${esc(CUR.name || '')}"></label>
      <label class="full">Username<input id="maUser" value="${esc(CUR.username)}"></label>
      <label>New password <span class="hint">Leave empty to keep the current one</span><input id="maPass" type="password" autocomplete="new-password"></label>
      <label>Confirm new password<span class="hint">&nbsp;</span><input id="maPass2" type="password" autocomplete="new-password"></label>
      <label class="full">Current password (required to save)<input id="maOld" type="password" autocomplete="current-password"></label>
    </div>
    <div class="actions"><button class="btn" onclick="closeModal()">Cancel</button><button class="btn primary" onclick="saveMyAccount()">Save</button></div>`);
}
async function saveMyAccount(){
  if (!(await checkPw(val('maOld'), CUR.salt, CUR.hash))) return toast('Current password is not correct', true);
  const user = val('maUser').trim();
  if (!/^[A-Za-z0-9._-]{3,}$/.test(user)) return toast('Username: at least 3 letters or numbers, no spaces', true);
  const other = findUser(user); if (other && other.id !== CUR.id) return toast('That username is already used', true);
  const pw = val('maPass');
  if (pw){ const pp = pwProblem(pw); if (pp) return toast(pp, true); if (pw !== val('maPass2')) return toast('The two new passwords are different', true); Object.assign(CUR, await hashPw(pw)); }
  CUR.username = user; CUR.name = val('maName').trim() || CUR.name;
  logAct('Changed own account details');
  await save(); closeModal(); updateSide(); toast('Account saved');
}

/* ---------- users management (admin) ---------- */
function usersSection(){
  return `<div class="card"><div class="card-head"><h3>👥 Users</h3><button class="btn primary sm" onclick="userForm()">+ Add user</button></div>
    <div class="tablewrap"><table><thead><tr><th>Name</th><th>Username</th><th>Type</th><th>Status</th><th>Last sign in</th><th></th></tr></thead><tbody>
    ${sortBy(DB.users, u => ({admin:0, main:1, sub:2})[u.role] + u.username).map(u => `<tr>
      <td><b>${esc(u.name || '')}</b>${u.id === CUR.id ? ' <span class="badge teal">You</span>' : ''}</td><td class="mono">${esc(u.username)}</td>
      <td><span class="badge ${u.role === 'admin' ? 'violet' : u.role === 'main' ? 'blue' : 'grey'}">${ROLE_NAMES[u.role]}</span></td>
      <td>${u.active === false ? '<span class="badge red">Off</span>' : '<span class="badge green">Active</span>'}</td>
      <td class="small muted">${u.lastLogin ? niceDT(u.lastLogin) : 'Never'}</td>
      <td class="num"><button class="btn sm" onclick="userForm('${u.id}')">Edit</button></td></tr>`).join('')}
    </tbody></table></div>
    <p class="small muted" style="margin-top:10px"><b>Admin</b>: everything. <b>Main User</b>: everything except erasing all data and managing users. <b>Sub User</b>: orders, customers and shipping – no costs, profit, reports, payments or deleting. You can fine-tune each user's permissions.</p></div>`;
}
function userForm(id){
  const u = id ? byId('users', id) : null;
  const role = u ? u.role : 'sub';
  const perms = u ? Object.assign(roleDefaults(u.role), u.perms || {}) : roleDefaults(role);
  openModal(`<button class="btn ghost modal-x" data-cancel onclick="closeModal()">✕</button><h2>${u ? 'Edit user' : 'Add user'}</h2>
    <div class="form">
      <label>Full name<input id="ufName" value="${esc(u ? u.name || '' : '')}"></label>
      <label>Username<input id="ufUser" value="${esc(u ? u.username : '')}" autocomplete="off"></label>
      <label>User type<select id="ufRole" ${u && u.id === CUR.id ? 'disabled' : ''} onchange="userRoleChanged()">
        ${['admin','main','sub'].map(r => `<option value="${r}" ${r === role ? 'selected' : ''}>${ROLE_NAMES[r]}</option>`).join('')}</select></label>
      <label>Status<select id="ufActive" ${u && u.id === CUR.id ? 'disabled' : ''}><option value="1">Active – can sign in</option><option value="0" ${u && u.active === false ? 'selected' : ''}>Off – cannot sign in</option></select></label>
      <label>${u ? 'New password <span class="hint">Leave empty to keep</span>' : 'Password'}<input id="ufPass" type="password" autocomplete="new-password"></label>
      <label>Confirm password${u ? '<span class="hint">&nbsp;</span>' : ''}<input id="ufPass2" type="password" autocomplete="new-password"></label>
    </div>
    <h3 style="margin-top:18px">Permissions <span class="hint" style="display:inline">— what this user can do</span></h3>
    <div id="ufPerms">${permChecks(role, perms)}</div>
    <div class="actions">${u && u.id !== CUR.id ? `<button class="btn danger left" onclick="deleteUser('${u.id}')">Delete user</button>` : ''}
      <button class="btn" onclick="closeModal()">Cancel</button><button class="btn primary" onclick="saveUser('${u ? u.id : ''}')">Save</button></div>`, 'wide');
}
function permChecks(role, perms){
  if (role === 'admin') return '<div class="infobox">Admins always have every permission.</div>';
  return `<div class="perm-grid">${PERMS.map(([k, l]) => `<label><input type="checkbox" data-perm="${k}" ${perms[k] ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div>
    <div class="actions" style="justify-content:flex-start;margin-top:8px"><button class="btn sm" onclick="resetPerms()">Reset to ${ROLE_NAMES[role]} defaults</button></div>`;
}
function userRoleChanged(){ const r = val('ufRole'); $('ufPerms').innerHTML = permChecks(r, roleDefaults(r)); }
function resetPerms(){ userRoleChanged(); }
async function saveUser(id){
  const u = id ? byId('users', id) : null;
  const name = val('ufName').trim(), user = val('ufUser').trim(), pw = val('ufPass');
  if (!name) return toast('Please enter the name', true);
  if (!/^[A-Za-z0-9._-]{3,}$/.test(user)) return toast('Username: at least 3 letters or numbers, no spaces', true);
  const other = findUser(user); if (other && other.id !== id) return toast('That username is already used', true);
  if (!u || pw){ const pp = pwProblem(pw); if (pp) return toast(pp, true); if (pw !== val('ufPass2')) return toast('The two passwords are different', true); }
  const role = (u && u.id === CUR.id) ? u.role : val('ufRole');
  const active = (u && u.id === CUR.id) ? true : val('ufActive') === '1';
  if (u && u.role === 'admin' && (role !== 'admin' || !active) && DB.users.filter(x => x.role === 'admin' && x.active !== false && x.id !== u.id).length === 0)
    return toast('There must always be at least one active Admin', true);
  const perms = roleDefaults(role);
  if (role !== 'admin') document.querySelectorAll('#ufPerms [data-perm]').forEach(c => perms[c.dataset.perm] = c.checked);
  const rec = u || {id:uid(), createdAt:todayStr()};
  Object.assign(rec, {name, username:user, role, perms, active});
  if (pw) Object.assign(rec, await hashPw(pw));
  if (!u) DB.users.push(rec);
  logAct(u ? 'Edited user' : 'Added user', user + ' (' + ROLE_NAMES[role] + ')');
  await save(); closeModal(); refresh(); updateSide(); toast('User saved');
}
async function deleteUser(id){
  const u = byId('users', id);
  if (u.role === 'admin' && DB.users.filter(x => x.role === 'admin' && x.id !== id).length === 0) return toast('There must always be at least one Admin', true);
  if (!(await confirmBox(`Delete user "${u.username}"?\n\nTheir past orders stay in the records.`, {danger:true, ok:'Delete'}))) return;
  DB.users = DB.users.filter(x => x.id !== id);
  logAct('Deleted user', u.username);
  await save(); closeModal(); refresh(); toast('User deleted');
}
async function newRecoveryCode(){
  if (!(await confirmBox('Create a new recovery code? The old code will stop working.', {ok:'Create new code'}))) return;
  const code = makeRecoveryCode();
  const rh = await hashPw(code.replace(/-/g, ''));
  DB.auth = {recSalt:rh.salt, recHash:rh.hash};
  logAct('Created a new recovery code');
  await save();
  openModal(`<h2>New recovery code</h2><p>Write this down and keep it safe. It lets you reset the Admin password.</p><div class="recovery">${code}</div>
    <div class="actions"><button class="btn primary" onclick="closeModal()">I have written it down</button></div>`, 'narrow');
}
