/* ===================== UI helpers: toast, modals, tooltip, tabs, autocomplete, dialogs ===================== */
'use strict';

let toastTimer;
function toast(msg, err){
  const t = $('toast'); t.textContent = msg; t.className = 'show' + (err ? ' error' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.className = '', err ? 4000 : 2600);
}

/* two modal levels: openModal (main) and openModal2 (on top, for confirmations / sub-forms) */
function openModal(html, size){
  $('modalBox').className = 'modal-box' + (size ? ' ' + size : '');
  $('modalBox').innerHTML = html;
  $('modal').classList.remove('hidden');
  focusFirst($('modalBox'));
}
function closeModal(){ $('modal').classList.add('hidden'); $('modalBox').innerHTML = ''; }
function openModal2(html, size){
  $('modalBox2').className = 'modal-box' + (size ? ' ' + size : '');
  $('modalBox2').innerHTML = html;
  $('modal2').classList.remove('hidden');
  focusFirst($('modalBox2'));
}
function closeModal2(){ $('modal2').classList.add('hidden'); $('modalBox2').innerHTML = ''; }
function modalOpen(){ return !$('modal').classList.contains('hidden') || !$('modal2').classList.contains('hidden'); }
function focusFirst(box){
  setTimeout(() => { const e = box.querySelector('[autofocus]') || box.querySelector('input:not([type=checkbox]):not([type=radio]):not([type=file]):not([readonly]),select,textarea'); if (e) e.focus(); }, 30);
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (document.querySelector('.ac-list')) return;   // autocomplete handles its own Escape
  if (!$('modal2').classList.contains('hidden')){ const c = $('modalBox2').querySelector('[data-cancel]'); c ? c.click() : closeModal2(); }
  else if (!$('modal').classList.contains('hidden')){ const c = $('modalBox').querySelector('[data-cancel]'); c ? c.click() : closeModal(); }
});

/* confirm / prompt dialogs that return promises */
let dlgResolve = null;
function confirmBox(msg, opts){
  opts = opts || {};
  return new Promise(res => {
    dlgResolve = res;
    openModal2(`<h2>${esc(opts.title || 'Please confirm')}</h2><div style="white-space:pre-line;line-height:1.55">${opts.html || esc(msg)}</div>
      ${opts.typeWord ? `<p class="small muted">Type <b>${esc(opts.typeWord)}</b> to confirm:</p><input id="dlgWord" autocomplete="off">` : ''}
      <div class="actions"><button class="btn" data-cancel onclick="dlgDone(false)">${esc(opts.cancel || 'Cancel')}</button>
      <button class="btn ${opts.danger ? 'solid-danger' : 'primary'}" id="dlgOk" onclick="dlgDone(true)">${esc(opts.ok || 'OK')}</button></div>`, 'narrow');
    if (!opts.typeWord) setTimeout(() => $('dlgOk') && $('dlgOk').focus(), 40);
    else $('dlgWord').onkeydown = e => { if (e.key === 'Enter') dlgDone(true); };
    dlgResolve.typeWord = opts.typeWord;
  });
}
function dlgDone(ok){
  const r = dlgResolve; if (!r) return;
  if (ok && r.typeWord && val('dlgWord').trim().toUpperCase() !== r.typeWord.toUpperCase()){ toast('Please type ' + r.typeWord, true); return; }
  dlgResolve = null; closeModal2(); r(ok);
}
function promptBox(title, label, def, opts){
  opts = opts || {};
  return new Promise(res => {
    dlgResolve = v => res(v);
    openModal2(`<h2>${esc(title)}</h2><label class="lbl-col">${esc(label)}<input id="dlgIn" type="${opts.type || 'text'}" value="${esc(def ?? '')}" ${opts.step ? `step="${opts.step}"` : ''}></label>
      ${opts.note ? `<p class="small muted">${esc(opts.note)}</p>` : ''}
      <div class="actions"><button class="btn" data-cancel onclick="(()=>{const r=dlgResolve;dlgResolve=null;closeModal2();r(null)})()">Cancel</button>
      <button class="btn primary" onclick="(()=>{const r=dlgResolve;dlgResolve=null;const v=val('dlgIn');closeModal2();r(v)})()">${esc(opts.ok || 'OK')}</button></div>`, 'narrow');
    setTimeout(() => { const i = $('dlgIn'); if (i){ i.select(); i.onkeydown = e => { if (e.key === 'Enter'){ const r = dlgResolve; dlgResolve = null; const v = i.value; closeModal2(); r(v); } }; } }, 40);
  });
}

/* ---------- tooltip (charts and anything with data-tip) ---------- */
document.addEventListener('mousemove', e => {
  const t = e.target.closest && e.target.closest('[data-tip]');
  const tip = $('tip');
  if (!t){ tip.style.display = 'none'; return; }
  tip.innerHTML = t.getAttribute('data-tip');
  tip.style.display = 'block';
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let x = e.clientX + 14, y = e.clientY - h - 10;
  if (x + w > window.innerWidth - 8) x = e.clientX - w - 14;
  if (y < 8) y = e.clientY + 16;
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
});

/* ---------- tabs ---------- */
const TABS = {};
function tabsBar(page, list){
  // list: [[key, label, visible?]]
  const vis = list.filter(t => t[2] !== false);
  if (!vis.find(t => t[0] === TABS[page])) TABS[page] = vis.length ? vis[0][0] : null;
  return `<div class="tabs">${vis.map(([k, l]) => `<button class="${TABS[page] === k ? 'on' : ''}" onclick="TABS['${page}']='${k}';refresh()">${l}</button>`).join('')}</div>`;
}
function seg(id, options, cur, onchange){
  return `<div class="seg" id="${id}">${options.map(([v, l]) => `<button type="button" data-v="${esc(v)}" class="${v === cur ? 'on' : ''}" onclick="segPick(this);${onchange || ''}">${l}</button>`).join('')}</div>`;
}
function segPick(b){ b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }
function segVal(id){ const b = document.querySelector('#' + id + ' button.on'); return b ? b.dataset.v : null; }

/* ---------- sortable table header ---------- */
const SORTS = {};
function sortTh(key, field, label, cls){
  const s = SORTS[key] || {};
  const on = s.f === field;
  return `<th class="sort ${cls || ''}" onclick="setSort('${key}','${field}')">${label}${on ? `<span class="arr">${s.d ? '▼' : '▲'}</span>` : ''}</th>`;
}
function setSort(key, field){
  const s = SORTS[key] || {};
  SORTS[key] = s.f === field ? {f:field, d:!s.d} : {f:field, d:false};
  refresh();
}

/* ---------- autocomplete ----------
   attachAC(input, source(q) -> [{label, sub, value, data, html}], onPick(item), opts)  */
function attachAC(input, source, onPick, opts){
  if (!input) return;
  opts = opts || {};
  let list = null, items = [], idx = -1;
  const wrap = input.parentNode;
  if (!wrap.classList.contains('ac-wrap')){
    const w = document.createElement('div'); w.className = 'ac-wrap'; w.style.flex = input.classList.contains('grow') ? '1' : (input.style.flex || ''); if (input.classList.contains('grow')) w.style.minWidth = '200px';
    wrap.insertBefore(w, input); w.appendChild(input);
  }
  const close = () => { if (list){ list.remove(); list = null; } idx = -1; };
  const hl = (text, q) => {
    const t = esc(text); if (!q) return t;
    const i = text.toLowerCase().indexOf(q.toLowerCase());
    return i < 0 ? t : esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  };
  const render = () => {
    const q = input.value.trim();
    if (q.length < (opts.min ?? 1)){ close(); return; }
    items = source(q).slice(0, opts.max || 12);
    if (!items.length){ close(); return; }
    if (!list){ list = document.createElement('div'); list.className = 'ac-list'; input.parentNode.appendChild(list); }
    idx = opts.autoFirst ? 0 : -1;
    list.innerHTML = items.map((it, i) => `<div class="ac-item ${i === idx ? 'on' : ''}" data-i="${i}">${it.html || `<span>${hl(it.label, q)}</span>`}${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</div>`).join('');
    list.querySelectorAll('.ac-item').forEach(el => el.onmousedown = ev => { ev.preventDefault(); pick(+el.dataset.i); });
  };
  const pick = i => { const it = items[i]; close(); if (it){ if (!opts.keepText) input.value = it.value ?? it.label; onPick && onPick(it); } };
  const move = d => {
    if (!list) return;
    idx = (idx + d + items.length) % items.length;
    list.querySelectorAll('.ac-item').forEach((el, i) => el.classList.toggle('on', i === idx));
    const on = list.querySelector('.on'); on && on.scrollIntoView({block:'nearest'});
  };
  input.setAttribute('autocomplete', 'off');
  input.addEventListener('input', render);
  input.addEventListener('focus', () => { if (opts.onFocus) render(); });
  input.addEventListener('blur', () => setTimeout(close, 120));
  input.addEventListener('keydown', e => {
    if (!list) return;
    if (e.key === 'ArrowDown'){ e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp'){ e.preventDefault(); move(-1); }
    else if (e.key === 'Enter' && idx >= 0){ e.preventDefault(); e.stopImmediatePropagation(); pick(idx); }
    else if (e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); close(); }
  });
  return {close, render};
}

/* ranked text match used by all search boxes */
function matchScore(text, q){
  const t = String(text || '').toLowerCase(), s = q.toLowerCase().trim();
  if (!s) return 1;
  if (t === s) return 100;
  if (t.startsWith(s)) return 80;
  const ws = words(t);
  if (ws.some(w => w.startsWith(s))) return 60;
  if (t.includes(s)) return 40;
  const qs = words(s);
  if (qs.length > 1 && qs.every(q1 => t.includes(q1))) return 30;
  if (norm(t).includes(norm(s)) && norm(s).length > 1) return 20;
  return 0;
}

/* simple date-range picker used by reports and lists */
const RANGES = [['today','Today'],['yesterday','Yesterday'],['week','This week'],['month','This month'],['lastmonth','Last month'],['30d','Last 30 days'],['year','This year'],['all','All time'],['custom','Custom…']];
function rangeDates(k, from, to){
  const t = new Date(), td = todayStr();
  switch (k){
    case 'today': return [td, td];
    case 'yesterday': { const y = dateAgo(1); return [y, y]; }
    case 'week': { const d = new Date(); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return [iso(d), td]; }
    case 'month': return [td.slice(0, 8) + '01', td];
    case 'lastmonth': { const a = new Date(t.getFullYear(), t.getMonth() - 1, 1), b = new Date(t.getFullYear(), t.getMonth(), 0); return [iso(a), iso(b)]; }
    case '30d': return [dateAgo(29), td];
    case 'year': return [td.slice(0, 4) + '-01-01', td];
    case 'all': return ['2000-01-01', td];
    default: return [from || td, to || td];
  }
}
function rangePicker(key, st, onchange){
  // st = {r, from, to} stored by caller
  return `<div class="toolbar">
    <select onchange="${key}.r=this.value;${onchange}">${RANGES.map(([k, l]) => `<option value="${k}" ${st.r === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    ${st.r === 'custom' ? `<input type="date" value="${st.from || todayStr()}" onchange="${key}.from=this.value;${onchange}"> <span class="muted">to</span> <input type="date" value="${st.to || todayStr()}" onchange="${key}.to=this.value;${onchange}">` : ''}
  </div>`;
}
function inRange(at, a, b){ const d = dayOf(at); return d >= a && d <= b; }
function rangeLabel(a, b){ return a === b ? niceDate(a) : niceDate(a) + ' – ' + niceDate(b); }

/* image picker: resizes to max 700px JPEG and uploads to the app */
function pickImage(){
  return new Promise(res => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f){ res(null); return; }
      try {
        const bmp = await createImageBitmap(f);
        const max = 700, sc = Math.min(1, max / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
        const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.84));
        const j = await api('/api/image', 'POST', blob);
        res(j.id);
      } catch(e){ toast('Could not use this picture: ' + e.message, true); res(null); }
    };
    inp.click();
  });
}

/* ---------- links, files and spreadsheets ---------- */
async function openUrl(u){ try { await api('/api/openurl', 'POST', {url:u}); } catch(e){ toast(e.message, true); } }

/* choose a file from the computer (the browser's own file window) */
function pickFile(accept){
  return new Promise(res => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept || '';
    inp.onchange = () => res(inp.files[0] || null);
    inp.click();
  });
}
/* read an Excel (.xlsx) or CSV file into sheets of rows */
async function readSheetFile(f){
  const buf = await f.arrayBuffer();
  const r = await api('/api/sheet/parse?name=' + encodeURIComponent(f.name), 'POST', new Uint8Array(buf));
  return r.sheets || [];
}
/* save rows as an Excel or CSV file. cols: [{l:label, v:fn(row)->value, n:numeric?}] */
async function exportRows(filename, cols, rows, format, extraSheets, always){
  if (!always && !need('export')) return;
  const sheet = r => ({name:r.name, rows:[r.cols.map(c => c.l), ...r.rows.map(x => r.cols.map(c => { const v = c.v(x); return v === null || v === undefined ? '' : (typeof v === 'number' ? String(r2(v)) : String(v)); }))], num:r.cols.map(c => !!c.n)});
  const sheets = [sheet({name:filename.slice(0, 31), cols, rows}), ...(extraSheets || []).map(sheet)];
  toast(format === 'csv' ? 'Saving CSV file…' : 'Saving Excel file…');
  try {
    const r = await api('/api/sheet/save', 'POST', {filename, format:format || 'xlsx', sheets});
    if (r && r.cancelled) toast('Cancelled'); else { toast((format === 'csv' ? 'CSV' : 'Excel') + ' file saved ✔'); logAct('Exported', filename + (format === 'csv' ? '.csv' : '.xlsx')); }
  } catch(e){ toast(e.message, true); }
}
/* the three export buttons used on lists and reports */
function exportBtns(fn){
  if (!can('export')) return '';
  return `<button class="btn" onclick="${fn}('xlsx')" title="Save as an Excel file">📗 Excel</button><button class="btn" onclick="${fn}('csv')" title="Save as a CSV file">CSV</button><button class="btn" onclick="${fn}('pdf')" title="Save as a PDF file">📄 PDF</button><button class="btn" onclick="${fn}('print')">🖨 Print</button>`;
}

/* show a long list a page at a time */
const PAGES = {};
function pageSlice(key, list, size){
  size = size || 100;
  const pages = Math.max(1, Math.ceil(list.length / size));
  let p = Math.min(PAGES[key] || 0, pages - 1); PAGES[key] = p;
  return {rows:list.slice(p * size, p * size + size), bar:pages > 1 ? `<div class="pager"><button class="btn sm" ${p === 0 ? 'disabled' : ''} onclick="PAGES['${key}']=${p - 1};refresh()">‹ Previous</button><span class="muted small">Page ${p + 1} of ${pages} · ${list.length.toLocaleString()} in total</span><button class="btn sm" ${p >= pages - 1 ? 'disabled' : ''} onclick="PAGES['${key}']=${p + 1};refresh()">Next ›</button></div>` : ''};
}
function searchBox(id, value, placeholder, onInput){
  return `<input class="grow" id="${id}" placeholder="${esc(placeholder)}" value="${esc(value)}" oninput="${onInput};clearTimeout(window._sq);window._sq=setTimeout(()=>{refresh();const e=$('${id}');if(e){e.focus();e.setSelectionRange(e.value.length,e.value.length)}},250)">`;
}
/* match spreadsheet column headings to the fields we need */
function guessCol(headers, hints){
  const H = headers.map(h => norm(h));
  for (const h of hints){ const n = norm(h); const i = H.findIndex(x => x === n); if (i >= 0) return i; }
  for (const h of hints){ const n = norm(h); if (n.length < 3) continue; const i = H.findIndex(x => x.includes(n)); if (i >= 0) return i; }
  return -1;
}
function colSelect(id, headers, cur, optional){
  return `<select id="${id}">${optional !== false ? `<option value="-1">— not in this file —</option>` : ''}${headers.map((h, i) => `<option value="${i}" ${i === cur ? 'selected' : ''}>${esc(colLetter(i))}: ${esc(h || '(no heading)')}</option>`).join('')}</select>`;
}
function colLetter(i){ let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; }
/* Excel dates may arrive as text in many forms: return YYYY-MM-DD or '' */
function parseAnyDate(v){
  const s = String(v || '').trim(); if (!s) return '';
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/); if (m) return m[1] + '-' + pad(m[2]) + '-' + pad(m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m){ let y = +m[3]; if (y < 100) y += 2000; let d = +m[1], mo = +m[2]; if (mo > 12 && d <= 12){ const t = d; d = mo; mo = t; } return y + '-' + pad(mo) + '-' + pad(d); }
  const t = Date.parse(s); if (!isNaN(t)) return iso(new Date(t));
  return '';
}
