// Shared look for the STUDIO X OBM PDF guides (A4, Poppins, purple)
const fs = require('fs');
const F = '/usr/share/fonts/truetype/google-fonts/';
const IMG = __dirname + '/img/';
const LOGO = '/home/claude/obm/logo/STUDIO-X-OBM-logo-512.png';
const CSS = `
@font-face{font-family:P;src:url(file://${F}Poppins-Regular.ttf);font-weight:400}
@font-face{font-family:P;src:url(file://${F}Poppins-Italic.ttf);font-weight:400;font-style:italic}
@font-face{font-family:P;src:url(file://${F}Poppins-Medium.ttf);font-weight:500}
@font-face{font-family:P;src:url(file://${F}Poppins-Bold.ttf);font-weight:600}
@font-face{font-family:P;src:url(file://${F}Poppins-Bold.ttf);font-weight:700}
@page{size:A4;margin:16mm 17mm 20mm}
*{box-sizing:border-box}
body{font-family:P;font-size:10pt;line-height:1.6;color:#1c2731;margin:0}
h1.ch{font-size:22pt;line-height:1.2;color:#2a1748;margin:0 0 4mm;padding-top:1mm;break-before:page;display:flex;align-items:center;gap:4mm}
h1.ch .n{display:inline-grid;place-items:center;width:13mm;height:13mm;border-radius:3.5mm;background:linear-gradient(160deg,#7c4ddb,#4c2a85);color:#fff;font-size:16pt;flex-shrink:0}
h1.ch.first{break-before:auto}
.intro{font-size:11pt;color:#4b5563;margin:0 0 5mm;border-bottom:1px solid #e5def3;padding-bottom:4mm}
h2{font-size:13.5pt;color:#4c2a85;margin:6mm 0 2mm;break-after:avoid}
h3{font-size:11pt;margin:4mm 0 1.5mm;color:#2a1748;break-after:avoid}
p{margin:0 0 2.5mm}
ul{margin:0 0 3mm;padding-left:5mm}li{margin:0 0 1mm}
b{font-weight:600}
.steps{counter-reset:s;list-style:none;padding:0;margin:2mm 0 4mm}
.steps>li{counter-increment:s;position:relative;padding:0 0 0 10mm;margin:0 0 2.6mm;min-height:7mm}
.steps>li:before{content:counter(s);position:absolute;left:0;top:-.2mm;width:6.6mm;height:6.6mm;border-radius:50%;background:#7c4ddb;color:#fff;font-weight:700;font-size:9pt;display:grid;place-items:center;line-height:1}
.box{border-radius:3mm;padding:3mm 4mm 3mm 11mm;margin:3mm 0 4mm;position:relative;break-inside:avoid;font-size:9.5pt}
.box:before{position:absolute;left:3.6mm;top:2.8mm;font-size:11pt}
.box p:last-child,.box ul:last-child{margin-bottom:0}
.tip{background:#f1ebfd;border-left:1.2mm solid #7c4ddb}.tip:before{content:"💡"}
.warn{background:#fdf3dc;border-left:1.2mm solid #d69e2e}.warn:before{content:"⚠️"}
.note{background:#e6f0fb;border-left:1.2mm solid #2b6cb0}.note:before{content:"ℹ️"}
.box .t{font-weight:700;display:block;margin-bottom:.5mm}
figure{margin:3mm 0 5mm;break-inside:avoid;text-align:center}
figure img{max-width:100%;border-radius:2.5mm;border:1px solid #ddd5ec;box-shadow:0 1.5mm 4mm rgba(42,23,72,.12)}
figure.s img{max-width:62%}figure.xs img{max-width:44%}figure.m img{max-width:80%}
figcaption{font-size:8.5pt;color:#6b7280;margin-top:1.5mm}
table{width:100%;border-collapse:collapse;margin:2mm 0 4mm;font-size:9pt;break-inside:auto}
th{background:#4c2a85;color:#fff;text-align:left;padding:2mm 2.5mm;font-weight:600}
td{padding:1.8mm 2.5mm;border-bottom:1px solid #e5def3;vertical-align:top}
tr{break-inside:avoid}
tr:nth-child(even) td{background:#faf8fe}
.k{display:inline-block;font-weight:600;background:#f1ebfd;color:#4c2a85;border-radius:1.2mm;padding:0 1.5mm;white-space:nowrap}
.kbd{display:inline-block;font-family:Consolas,monospace;font-size:8.5pt;border:1px solid #c9bde3;border-bottom-width:2px;border-radius:1mm;padding:0 1.3mm;background:#fff}
.dialog{border:1px solid #c9bde3;border-radius:2mm;padding:3mm 4mm;margin:2mm 0 4mm;background:#fbfaff;font-size:9pt;break-inside:avoid}
.dialog .dt{font-weight:700;font-size:9pt;color:#4c2a85;margin-bottom:1mm}
.two{display:grid;grid-template-columns:1fr 1fr;gap:6mm;align-items:start}
.badge{display:inline-block;border-radius:10mm;padding:0 2.2mm;font-size:8pt;font-weight:600;white-space:nowrap}
.b-blue{background:#e6f0fb;color:#2b6cb0}.b-amber{background:#fdf3dc;color:#975a16}.b-violet{background:#efedfb;color:#6250d6}.b-teal{background:#f1ebfd;color:#6339c2}.b-green{background:#e3f6ea;color:#2f855a}.b-grey{background:#edf0f3;color:#66727f}.b-red{background:#fde8e8;color:#c53030}
`;
const COVER_CSS = `@page{size:A4;margin:0}body{margin:0}
.cover{width:210mm;height:297mm;position:relative;overflow:hidden;color:#fff;font-family:P;
  background:radial-gradient(130mm 110mm at 95% 5%,rgba(140,92,232,.55),transparent 60%),radial-gradient(120mm 100mm at 0% 100%,rgba(96,52,170,.55),transparent 60%),linear-gradient(160deg,#4c2a85 0%,#2c1650 55%,#1d0e36 100%)}
.cover:before{content:"";position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px);background-size:9mm 9mm}
.cv-brand{position:absolute;left:20mm;top:20mm;display:flex;align-items:center;gap:4mm}.cv-brand img{width:20mm}.cv-brand b{font-size:15pt;display:block}.cv-brand small{font-size:9pt;color:#c9bde3}
.cv-eye{position:absolute;left:20mm;top:62mm;font-size:10pt;font-weight:700;letter-spacing:1mm;color:#b79cff}
.cv-t{position:absolute;left:20mm;top:70mm;right:20mm;font-size:34pt;font-weight:700;line-height:1.12}.cv-t em{font-style:normal;color:#c7b2ff}
.cv-s{position:absolute;left:20mm;top:118mm;right:30mm;font-size:12pt;color:#d9cdef;line-height:1.5}
.cv-shot{position:absolute;left:20mm;right:20mm;top:150mm;border-radius:3mm;overflow:hidden;box-shadow:0 8mm 18mm rgba(10,0,30,.55);background:#fff}
.cv-shot .bar{height:7mm;background:#f4f1fa;display:flex;align-items:center;gap:2mm;padding:0 3mm;color:#3b2a5c;font-size:8pt;font-weight:600}.cv-shot .bar img{width:4mm}
.cv-shot .im{height:100mm;background-size:100% auto;background-repeat:no-repeat}
.cv-foot{position:absolute;left:20mm;right:20mm;bottom:14mm;display:flex;justify-content:space-between;font-size:8.5pt;color:#b4a3d6}
.toc{font-family:P;padding:20mm 20mm 0}
.toc h1{font-size:22pt;color:#2a1748;margin:0 0 8mm}
.toc .r{display:flex;align-items:baseline;gap:3mm;font-size:11pt;padding:2.6mm 0;border-bottom:1px dotted #c9bde3}
.toc .r .n{width:9mm;font-weight:700;color:#7c4ddb}.toc .r .t{flex:1}.toc .r .p{font-weight:600;color:#4c2a85}
.toc .sub{font-size:9.5pt;color:#6b7280;margin:-1mm 0 0 12mm;padding-bottom:1.5mm}`;
const img = (n, cap, cls) => `<figure class="${cls || ''}"><img src="file://${IMG}${n}.jpg">${cap ? `<figcaption>${cap}</figcaption>` : ''}</figure>`;
const steps = a => `<ol class="steps">${a.map(s => `<li>${s}</li>`).join('')}</ol>`;
const box = (k, t, h) => `<div class="box ${k}">${t ? `<span class="t">${t}</span>` : ''}${h}</div>`;
const tip = (h, t) => box('tip', t || 'Tip', h), warn = (h, t) => box('warn', t || 'Important', h), note = (h, t) => box('note', t || 'Good to know', h);
const table = (head, rows) => `<table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const k = s => `<span class="k">${s}</span>`;
const kbd = s => `<span class="kbd">${s}</span>`;
const dialog = (t, h) => `<div class="dialog"><div class="dt">${t}</div>${h}</div>`;
let chN = 0;
const chapters = [];
const ch = (title, intro, sub) => { chN++; chapters.push({n:chN, title, sub:sub || ''}); return `<h1 class="ch ${chN === 1 ? 'first' : ''}" data-ch="${chN}"><span class="n">${chN}</span>${title}</h1>${intro ? `<p class="intro">${intro}</p>` : ''}`; };
const cover = (o) => `<div class="cover"><div class="cv-brand"><img src="file://${LOGO}"><div><b>STUDIO X OBM</b><small>Online Business Manager</small></div></div>
  <div class="cv-eye">${o.eye}</div><div class="cv-t">${o.title}</div><div class="cv-s">${o.sub}</div>
  <div class="cv-shot"><div class="bar"><img src="file:///home/claude/obm/logo/STUDIO-X-OBM-logo-no-word-512.png">STUDIO X OBM</div><div class="im" style="background-image:url(file://${IMG}${o.shot}.jpg)"></div></div>
  <div class="cv-foot"><span>Version 1.0 · October 2026</span><span>© 2026 STUDIO X · studioxpos@gmail.com</span></div></div>`;

async function build(name, title, coverHTML, body){
  const { chromium } = require('playwright');
  const { execSync } = require('child_process');
  const out = __dirname + '/out/'; fs.mkdirSync(out, {recursive:true});
  const b = await chromium.launch();
  const page = await b.newPage();
  const render = async (html, file, footer) => {
    fs.writeFileSync(__dirname + '/tmp.html', html);
    await page.goto('file://' + __dirname + '/tmp.html', {waitUntil:'networkidle'});
    await page.pdf({path:file, format:'A4', printBackground:true, preferCSSPageSize:true, displayHeaderFooter:!!footer,
      headerTemplate:'<span></span>', footerTemplate:footer ? `<div style="font-family:Arial;font-size:7.5pt;color:#8b7fa6;width:100%;padding:0 17mm;display:flex;justify-content:space-between"><span>STUDIO X OBM · ${title}</span><span>Page <span class="pageNumber"></span></span></div>` : ''});
  };
  const doc = (css, inner) => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}${css || ''}</style></head><body>${inner}</body></html>`;
  await render(doc('', body), out + 'body.pdf', true);
  // find the page of each chapter
  const pages = JSON.parse(execSync(`python3 -c "
import json,sys
from pypdf import PdfReader
r=PdfReader('${out}body.pdf'); print(json.dumps([p.extract_text() or '' for p in r.pages]))"`, {maxBuffer:1 << 26}).toString());
  const norm = s => s.replace(/\s+/g, ' ');
  let from = 0; chapters.forEach(c => { let i = pages.findIndex((t, j) => j >= from && norm(t).includes(norm(c.title))); if (i < 0) i = from; c.page = i + 1; from = i; });
  const toc = `<div class="toc"><h1>Contents</h1>${chapters.map(c => `<div class="r"><span class="n">${c.n}</span><span class="t">${c.title}</span><span class="p">${c.page}</span></div>${c.sub ? `<div class="sub">${c.sub}</div>` : ''}`).join('')}</div>`;
  await render(doc(COVER_CSS, coverHTML), out + 'cover.pdf', false);
  await render(doc(COVER_CSS, toc), out + 'toc.pdf', false);
  await b.close();
  execSync(`python3 -c "
from pypdf import PdfReader, PdfWriter
w=PdfWriter()
for f in ['cover','toc','body']:
  for p in PdfReader('${out}'+f+'.pdf').pages: w.add_page(p)
w.add_metadata({'/Title':'STUDIO X OBM – ${title}','/Author':'STUDIO X','/Subject':'STUDIO X OBM ${title}'})
w.compress_identical_objects() if hasattr(w,'compress_identical_objects') else None
w.write(open('${out}${name}','wb'))"`);
  ['body','cover','toc'].forEach(f => fs.unlinkSync(out + f + '.pdf'));
  const n = execSync(`python3 -c "from pypdf import PdfReader;print(len(PdfReader('${out}${name}').pages))"`).toString().trim();
  console.log(name, n, 'pages', Math.round(fs.statSync(out + name).size / 1e5) / 10, 'MB', chapters.map(c => c.n + ':' + c.page).join(' '));
}
module.exports = {img, steps, tip, warn, note, table, k, kbd, dialog, ch, cover, build, chapters};
