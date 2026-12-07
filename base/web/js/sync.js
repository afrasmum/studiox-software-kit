/* ===================== STUDIO X OBM — saving & live sync =====================
   Saves only the records that changed (not the whole data file).

   How changes are found:
   • Small lists (products, customers, settings …) are compared record by record
     with the copy saved last time.
   • Very long lists that mostly grow (sales, stock moves, activity log …) are not
     compared in full on every save: new records at the end are sent, plus records
     that were looked up with byId() (that is how bills are found for returns and
     cancelling). A background check then compares every record a little at a time,
     so any other change is still saved within a few seconds.

   Each save also brings back the changes made in other windows or on other
   computers (multi-computer version), and a waiting request wakes the window as
   soon as anything changes elsewhere.
*/
'use strict';

const KIND_FIXED = {settings:'d', auth:'d', dupIgnore:'d', attendance:'m'};   // must match fixedKinds in store.go
const GROWING = new Set(['orders','moves','log','payments','purchases','supplierPayments','expenses','settlements','customers']);
const HASH_FROM = 5000;   // a growing list longer than this is checked in the background
// records that belong to a cash drawer: new ones made on a till get st = the till number
const STAMP = new Set(['orders']);

const SYNC = {
  cid: uid() + uid(), epoch: '', seq: 0, kinds: {},
  base: {},        // key → Map(id → saved JSON text, or a hash for long lists)  /  doc: saved JSON text
  hashed: {},      // key → true when base holds hashes
  ref: {}, len: {}, first: {},   // long lists: the array, its length and first id when last saved
  touched: {},     // long lists: Set of records to check at the next save
  ready: false, pulling: false, verifyAt: 0, verifying: false, needVerify: false,
  stale: false, lost: false, resyncing: false, queued: 0
};

function kindOf(k){ return KIND_FIXED[k] || SYNC.kinds[k] || (Array.isArray(DB[k]) ? 't' : 'd'); }

/* fast 52-bit fingerprint of a text (FNV-1a plus the length) */
function fp(s){
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0) + (s.length % 1048576) * 4294967296;
}

function isRec(r){ return r && typeof r === 'object' && !Array.isArray(r); }

/* remember the current data as "saved" (after loading) */
function syncBaseline(fps){
  SYNC.base = {}; SYNC.hashed = {}; SYNC.ref = {}; SYNC.len = {}; SYNC.first = {}; SYNC.touched = {};
  KEYS.forEach(k => baselineKey(k, fps && fps[k]));
  SYNC.ready = true;
}
function baselineKey(k, given){
  const kind = kindOf(k), v = DB[k];
  if (kind === 'd'){ SYNC.base[k] = JSON.stringify(v); return; }
  const m = new Map();
  if (kind === 'm'){ Object.keys(v || {}).forEach(id => m.set(id, JSON.stringify(v[id]))); SYNC.base[k] = m; return; }
  const arr = Array.isArray(v) ? v : [];
  const hashed = GROWING.has(k) && arr.length > HASH_FROM;
  SYNC.hashed[k] = hashed;
  // the server sends the fingerprints of long lists, which saves working them out here
  const useGiven = hashed && Array.isArray(given) && given.length === arr.length;
  for (let i = 0; i < arr.length; i++){
    const r = arr[i];
    if (!isRec(r)) continue;
    if (r.id === undefined || r.id === null || r.id === '') continue;   // gets an id (and is sent) at the next save
    if (useGiven){ m.set(String(r.id), given[i]); continue; }
    const s = JSON.stringify(r);
    m.set(String(r.id), hashed ? fp(s) : s);
  }
  SYNC.base[k] = m;
  SYNC.ref[k] = arr; SYNC.len[k] = arr.length; SYNC.first[k] = arr.length ? arr[0].id : undefined;
  SYNC.touched[k] = new Set();
}

/* byId() calls this: a looked-up record of a long list may be about to change */
function syncTouch(k, r){ if (SYNC.hashed[k] && r) SYNC.touched[k].add(r); }

/* ---------- find what changed ---------- */
function collectChanges(){
  const ops = [], after = [];   // after: functions that update the saved copy once the server confirms
  const put = (k, kind, id, s, b, store) => { ops.push({c:k, k:kind, id, v:s, b}); after.push(store); };
  for (const k of KEYS){
    const kind = kindOf(k), v = DB[k];
    if (kind === 'd'){
      const s = JSON.stringify(v === undefined ? null : v);
      if (s !== SYNC.base[k]){ const b = SYNC.base[k]; put(k, 'd', '_', s, b, () => SYNC.base[k] = s); }
      continue;
    }
    let base = SYNC.base[k];
    if (!(base instanceof Map)) base = SYNC.base[k] = new Map();
    if (kind === 'm'){
      const obj = isRec(v) ? v : {};
      for (const id of Object.keys(obj)){
        const s = JSON.stringify(obj[id]), b = base.get(id);
        if (s !== b) put(k, 'm', id, s, b, () => base.set(id, s));
      }
      for (const id of base.keys()) if (!(id in obj)){ ops.push({c:k, k:'m', id, d:1}); after.push(() => base.delete(id)); }
      continue;
    }
    // table
    const arr = Array.isArray(v) ? v : [];
    const hashed = !!SYNC.hashed[k];
    const stamp = STATION > 1 && STAMP.has(k);
    const giveId = r => { if (r.id === undefined || r.id === null || r.id === '') r.id = uid(); return String(r.id); };
    if (!hashed){
      const seen = new Set();
      for (const r of arr){
        if (!isRec(r)) continue;
        const id = giveId(r); if (seen.has(id)) continue; seen.add(id);
        const b = base.get(id);
        if (stamp && b === undefined && r.st === undefined) r.st = STATION;
        const s = JSON.stringify(r);
        if (s !== b) put(k, 't', id, s, b, () => base.set(id, s));
      }
      for (const id of base.keys()) if (!seen.has(id)){ ops.push({c:k, k:'t', id, d:1}); after.push(() => base.delete(id)); }
      if (GROWING.has(k) && arr.length > HASH_FROM * 1.2){   // the list has grown long: switch it to the fast mode
        const len = arr.length, first = arr[0].id;
        after.push(() => { for (const [id, s] of base) base.set(id, fp(s)); SYNC.hashed[k] = true; SYNC.ref[k] = arr; SYNC.len[k] = len; SYNC.first[k] = first; SYNC.touched[k] = new Set(); });
      }
      continue;
    }
    const sendNew = r => { const id = giveId(r); if (base.has(id)) return; if (stamp && r.st === undefined) r.st = STATION; const s = JSON.stringify(r), h = fp(s); put(k, 't', id, s, undefined, () => base.set(id, h)); };
    const structural = arr !== SYNC.ref[k] || arr.length < SYNC.len[k] || (arr.length && arr[0].id !== SYNC.first[k]);
    if (structural){
      const ids = new Set();
      for (const r of arr){ if (!isRec(r)) continue; sendNew(r); ids.add(String(r.id)); }
      for (const id of base.keys()) if (!ids.has(id)){ ops.push({c:k, k:'t', id, d:1}); after.push(() => base.delete(id)); }
    } else {
      for (let i = SYNC.len[k]; i < arr.length; i++) if (isRec(arr[i])) sendNew(arr[i]);
    }
    const t = SYNC.touched[k];
    if (t && t.size){
      for (const r of t){
        if (!isRec(r) || r.id === undefined) continue;
        const id = String(r.id), old = base.get(id);
        if (old === undefined) continue;   // new or removed: handled above
        const s = JSON.stringify(r), h = fp(s);
        if (h !== old) put(k, 't', id, s, undefined, () => base.set(id, h));
      }
      t.clear();
    }
    const len = arr.length, first = arr.length ? arr[0].id : undefined;
    after.push(() => { SYNC.ref[k] = arr; SYNC.len[k] = len; SYNC.first[k] = first; });
  }
  return {ops, commit: () => after.forEach(f => f())};
}

function opsBody(ops){
  const parts = ops.map(o => {
    let s = '{"c":' + JSON.stringify(o.c) + ',"k":"' + o.k + '","id":' + JSON.stringify(o.id);
    if (o.d) return s + ',"d":1}';
    s += ',"v":' + o.v;
    if (o.b !== undefined && typeof o.b === 'string') s += ',"b":' + o.b;
    return s + '}';
  });
  return '{"cid":' + JSON.stringify(SYNC.cid) + ',"epoch":' + JSON.stringify(SYNC.epoch) + ',"since":' + SYNC.seq + ',"ops":[' + parts.join(',') + ']}';
}

/* ---------- bring in changes made elsewhere ---------- */
function replaceInPlace(target, src){
  Object.keys(target).forEach(key => { if (!(key in src)) delete target[key]; });
  Object.assign(target, src);
}
const GONE = Symbol('gone');
function same(a, b){ return a === b || JSON.stringify(a) === JSON.stringify(b); }
/* counting fields: changes made on two computers at the same time both count (as additive() in store.go) */
function additive(key, parent){ return key === 'stock' || key === 'codeCounter' || parent === 'counters' || parent === 'stock' || parent === 'dmg' || parent === 'ret'; }
/* the same rules as merge3 in store.go: a field changed on one side only keeps that change;
   a counting field changed on both sides gets both changes; otherwise this window's value wins */
function merge3(base, mine, theirs, key, parent){
  if (same(mine, base)) return theirs;
  if (same(theirs, base)) return mine;
  if (isRec(base) && isRec(mine) && isRec(theirs)){
    const out = {};
    new Set([...Object.keys(base), ...Object.keys(mine), ...Object.keys(theirs)]).forEach(k => {
      const v = merge3(k in base ? base[k] : GONE, k in mine ? mine[k] : GONE, k in theirs ? theirs[k] : GONE, k, key);
      if (v !== GONE) out[k] = v;
    });
    return out;
  }
  if (typeof base === 'number' && typeof mine === 'number' && typeof theirs === 'number' && additive(key, parent)) return Math.round((theirs + mine - base) * 1e6) / 1e6;
  if (mine === GONE && theirs !== GONE && typeof theirs !== 'number') return theirs;
  return mine;
}
/* Put a value from elsewhere into a local record. If this window changed the record after
   its last save was sent (known = what the server was told), both changes are kept. */
function mergeInto(local, remote, known){
  const cur = JSON.stringify(local);
  if (known === undefined || cur === known){ replaceInPlace(local, remote); return false; }
  let base; try { base = JSON.parse(known); } catch(e){ return true; }
  replaceInPlace(local, merge3(base, JSON.parse(cur), remote));
  return true;
}
function applyRemote(ops){
  if (!ops || !ops.length) return 0;
  const idx = {};
  const findIdx = (k, id) => {
    const arr = DB[k];
    if (ops.length > 50){
      if (!idx[k]){ idx[k] = new Map(); arr.forEach((r, i) => { if (isRec(r)) idx[k].set(String(r.id), i); }); }
      const i = idx[k].get(id);
      return i !== undefined && arr[i] && String(arr[i].id) === id ? i : arr.findIndex(r => r && String(r.id) === id);
    }
    return arr.findIndex(r => r && String(r.id) === id);
  };
  let n = 0;
  for (const o of ops){
    const k = o.c; if (!KEYS.includes(k)) continue;
    const kind = KIND_FIXED[k] || o.k || kindOf(k);
    n++;
    if (kind === 'd'){
      const known = SYNC.base[k], remoteS = JSON.stringify(o.v);
      if (isRec(DB[k]) && isRec(o.v)) mergeInto(DB[k], o.v, known);
      else if (known === undefined || JSON.stringify(DB[k]) === known) DB[k] = o.v;
      SYNC.base[k] = remoteS;   // the server's value: anything still different is sent at the next save
      continue;
    }
    if (kind === 'm'){
      if (!isRec(DB[k])) DB[k] = {};
      const base = SYNC.base[k] instanceof Map ? SYNC.base[k] : (SYNC.base[k] = new Map());
      if (o.d){ delete DB[k][o.id]; base.delete(o.id); continue; }
      const cur = DB[k][o.id];
      if (isRec(cur) && isRec(o.v)) mergeInto(cur, o.v, base.get(o.id)); else DB[k][o.id] = o.v;
      base.set(o.id, JSON.stringify(o.v));
      continue;
    }
    if (!Array.isArray(DB[k])) DB[k] = [];
    const arr = DB[k], base = SYNC.base[k] instanceof Map ? SYNC.base[k] : (SYNC.base[k] = new Map());
    const hashed = !!SYNC.hashed[k], i = findIdx(k, o.id);
    const tracked = arr === SYNC.ref[k];
    if (o.d){
      if (i >= 0) arr.splice(i, 1);
      base.delete(o.id);
      if (idx[k]) delete idx[k];
    } else {
      const remoteS = JSON.stringify(o.v);
      if (i >= 0 && isRec(arr[i])){
        const local = arr[i], known = base.get(o.id);
        if (hashed){   // long lists keep only fingerprints: a record changed here since is kept as it is here
          if (known === undefined || fp(JSON.stringify(local)) === known) replaceInPlace(local, o.v);
          else SYNC.touched[k].add(local);
        } else mergeInto(local, o.v, known);
      }
      else arr.push(o.v);
      base.set(o.id, hashed ? fp(remoteS) : remoteS);
    }
    if (hashed && tracked){ SYNC.len[k] = arr.length; SYNC.first[k] = arr.length ? arr[0].id : undefined; }
  }
  return n;
}

/* ---------- save ---------- */
let saveChain = Promise.resolve(), saveFailed = false;

/* save() is called after every change. It sends the changed records and brings
   back changes made elsewhere. Calls are queued so they never overlap. */
function save(){
  if (typeof bumpData === 'function') bumpData();
  const p = saveChain.then(() => syncNow());
  saveChain = p.catch(() => {});
  return p.then(() => { if (saveFailed){ saveFailed = false; toast('Saved ✔'); } },
    e => { saveFailed = true; toast('Could not save! ' + e.message, true); throw e; });
}

async function syncNow(pullOnly){
  if (!SYNC.ready) return;
  const {ops, commit} = collectChanges();
  if (!ops.length && !pullOnly) { scheduleVerify(); return; }
  const r = await api('/api/sync', 'POST', opsBody(ops));
  if (r.resync){ await resyncAll(); return; }
  commit();
  SYNC.seq = Math.max(SYNC.seq, r.seq || 0);
  if (SYNC.queued !== (r.queued || 0)){ SYNC.queued = r.queued || 0; syncStatus(); }
  const n = applyRemote(r.ops);
  if (n) remoteChanged();
  scheduleVerify();
}

/* the data was replaced (a backup was restored): load everything again */
function resyncAll(){
  if (SYNC.resyncing) return;
  SYNC.resyncing = true;
  toast('The data was changed – loading it again…');
  setTimeout(() => location.reload(), 1200);
}

/* ---------- background check of long lists ---------- */
function scheduleVerify(){
  SYNC.needVerify = true;
  if (SYNC.verifying) return;
  const wait = Math.max(3000, SYNC.verifyAt + 20000 - Date.now());
  clearTimeout(SYNC.vTimer);
  SYNC.vTimer = setTimeout(verifyLong, wait);
}
async function verifyLong(){
  if (SYNC.verifying || !SYNC.needVerify) return;
  SYNC.verifying = true; SYNC.needVerify = false; SYNC.verifyAt = Date.now();
  let found = 0;
  try {
    for (const k of KEYS){
      if (!SYNC.hashed[k]) continue;
      const arr = DB[k], base = SYNC.base[k];
      if (!Array.isArray(arr) || !(base instanceof Map)) continue;
      let t0 = performance.now();
      for (let i = 0; i < arr.length; i++){
        const r = arr[i];
        if (isRec(r) && r.id !== undefined){
          const old = base.get(String(r.id));
          if (old !== undefined && fp(JSON.stringify(r)) !== old){ SYNC.touched[k].add(r); found++; }
        }
        if ((i & 255) === 255 && performance.now() - t0 > 8){
          await new Promise(res => setTimeout(res, 0));   // let the screen update between slices
          if (DB[k] !== arr || SYNC.base[k] !== base) break;
          t0 = performance.now();
        }
      }
    }
  } finally { SYNC.verifying = false; }
  if (found) save().catch(() => {});
  else if (SYNC.needVerify) scheduleVerify();
}

/* ---------- live updates from elsewhere ---------- */
async function pullLoop(){
  if (SYNC.pulling) return;
  SYNC.pulling = true;
  let fails = 0;
  while (true){
    try {
      const r = await api('/api/sync/wait?since=' + SYNC.seq + '&epoch=' + encodeURIComponent(SYNC.epoch));
      fails = 0;
      const q = r.queued || 0;
      if (SYNC.lost || q !== SYNC.queued){ SYNC.lost = false; SYNC.queued = q; syncStatus(); }
      if (r.epoch !== SYNC.epoch){ await resyncAll(); return; }
      if (r.seq > SYNC.seq) await (saveChain = saveChain.then(() => syncNow(true)).catch(() => {}));
    } catch(e){
      fails++;
      if (fails >= 2 && !SYNC.lost){ SYNC.lost = true; syncStatus(); }
      await new Promise(res => setTimeout(res, Math.min(10000, 1000 * fails)));
    }
  }
}
function syncStatus(){ if (typeof showSyncStatus === 'function') showSyncStatus(); }

/* other windows / computers changed something: refresh the page when it is safe */
function remoteChanged(){
  if (typeof resetResv === 'function') resetResv();
  if (typeof bumpData === 'function') bumpData();
  SYNC.stale = true;
  clearTimeout(SYNC.rTimer);
  SYNC.rTimer = setTimeout(refreshIfSafe, 300);
}
function refreshIfSafe(){
  if (!SYNC.stale) return;
  if (!CUR || (typeof LOCKED !== 'undefined' && LOCKED)){ SYNC.stale = false; return; }
  const a = document.activeElement;
  const typing = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.value !== '';
  if (modalOpen() || typing){
    if (typeof updateSide === 'function'){ updateSide(); buildNav(); }
    SYNC.rTimer = setTimeout(refreshIfSafe, 2000);
    return;
  }
  SYNC.stale = false;
  const y = window.scrollY;
  refresh();
  updateSide();
  window.scrollTo(0, y);
}
