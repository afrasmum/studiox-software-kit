// Builds the STUDIO X OBM Gumroad covers (1920×1080) and thumbnail (600×600) from real screenshots.
const { chromium } = require('playwright') ;
const fs = require('fs');
const D = __dirname + '/';
const F = '/usr/share/fonts/truetype/google-fonts/';
const css = `
@font-face{font-family:P;src:url(file://${F}Poppins-Regular.ttf);font-weight:400}
@font-face{font-family:P;src:url(file://${F}Poppins-Medium.ttf);font-weight:500}
@font-face{font-family:P;src:url(file://${F}Poppins-Bold.ttf);font-weight:600}
@font-face{font-family:P;src:url(file://${F}Poppins-Bold.ttf);font-weight:700}
*{box-sizing:border-box;margin:0}
body{width:1920px;height:1080px;overflow:hidden;font-family:P;color:#fff;position:relative;
  background:radial-gradient(900px 700px at 88% 6%,rgba(140,92,232,.55),transparent 60%),radial-gradient(800px 640px at 4% 100%,rgba(96,52,170,.55),transparent 60%),linear-gradient(160deg,#4c2a85 0%,#2c1650 55%,#1d0e36 100%)}
body:before{content:"";position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.045) 1px,transparent 1px);background-size:64px 64px}
.brand{position:absolute;left:96px;top:72px;display:flex;align-items:center;gap:18px;z-index:2}
.brand img{width:76px;height:76px}.brand b{display:block;font-size:30px;font-weight:700;letter-spacing:.5px}.brand small{font-size:17px;color:#c9bde3}
.left{position:absolute;left:96px;top:250px;width:720px;z-index:2}
.eye{font-size:22px;font-weight:700;letter-spacing:3px;color:#b79cff;text-transform:uppercase;margin-bottom:22px}
h1{font-size:66px;line-height:1.12;font-weight:700;letter-spacing:-.5px}
h1 em{font-style:normal;color:#c7b2ff}
.sub{font-size:25px;line-height:1.55;color:#d9cdef;margin-top:26px}
.chips{display:flex;flex-wrap:wrap;gap:12px;margin-top:38px}
.chip{border:2px solid rgba(183,156,255,.7);border-radius:40px;padding:9px 20px 9px 16px;font-size:19px;font-weight:600;display:flex;align-items:center;gap:10px;color:#fff;background:rgba(183,156,255,.08)}
.chip:before{content:"";width:9px;height:9px;border-radius:50%;background:#b79cff}
.win{position:absolute;border-radius:16px;overflow:hidden;background:#fff;box-shadow:0 40px 90px rgba(10,0,30,.55),0 0 0 1px rgba(255,255,255,.12);z-index:3}
.win .bar{height:44px;background:#f4f1fa;display:flex;align-items:center;padding:0 16px;gap:10px;border-bottom:1px solid #e4dcf3;color:#3b2a5c;font-size:15px;font-weight:600}
.win .bar img{width:22px;height:22px}.win .bar .ctl{margin-left:auto;display:flex;gap:22px;color:#7a6a99;font-size:17px;font-weight:400}
.win .shot{display:block;width:100%;background:#f3f5f7;background-repeat:no-repeat;background-size:100% auto;background-position:top left}
.card{position:absolute;background:#fff;color:#1c2731;border-radius:18px;box-shadow:0 30px 70px rgba(10,0,30,.5);padding:24px 28px;z-index:5}
.card .big{font-size:46px;font-weight:700;color:#7c4ddb;line-height:1}.card .t{font-size:19px;font-weight:600;margin-top:6px}.card .s{font-size:15px;color:#66727f;margin-top:2px}
.pill{display:inline-block;border-radius:30px;padding:7px 16px;font-size:18px;font-weight:700;margin:5px 4px}
.foot{position:absolute;left:96px;bottom:60px;font-size:17px;color:#a08cc8;z-index:2}
.paper{position:absolute;background:#fff;box-shadow:0 30px 70px rgba(10,0,30,.55);border-radius:6px;z-index:4;background-size:100% 100%}
`;
const logo = 'file://' + D + 'STUDIO-X-OBM-logo-512.png', mark = 'file://' + D + 'STUDIO-X-OBM-logo-no-word-512.png';
const shot = n => 'file://' + D + 'shots/' + n + '.png';
const brand = `<div class="brand"><img src="${logo}"><div><b>STUDIO X OBM</b><small>Online Business Manager</small></div></div>`;
// a window showing part of a screenshot: w = width on the cover, h = height of the picture part, img px width at 2x
const win = (n, x, y, w, h, title, pos) => `<div class="win" style="left:${x}px;top:${y}px;width:${w}px"><div class="bar"><img src="${mark}">${esc(title || 'STUDIO X OBM')}<span class="ctl">—&nbsp;&nbsp;▢&nbsp;&nbsp;✕</span></div><div class="shot" style="height:${h}px;background-image:url(${shot(n)});background-position:${pos || 'top left'}"></div></div>`;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const left = (eye, h1, sub, chips) => `<div class="left"><div class="eye">${eye}</div><h1>${h1}</h1><div class="sub">${sub}</div><div class="chips">${chips.map(c => `<span class="chip">${c}</span>`).join('')}</div></div>`;
const foot = `<div class="foot">One-time payment · Works offline on Windows · 7-day money-back guarantee</div>`;

const covers = {
  '01-hero': brand + left('Orders · Couriers · COD', 'Run your online shop from <em>one place</em>',
      'Orders from WhatsApp, Facebook, Instagram &amp; TikTok – confirmed, packed, shipped and paid, all in one simple program.',
      ['Social media orders', 'Courier labels', 'COD checking', 'Real profit']) +
    win('dashboard', 880, 150, 980, 612) +
    `<div class="card" style="left:820px;top:800px;width:330px"><div class="big">1-time</div><div class="t">payment – no monthly fee</div><div class="s">Works offline · your data stays on your PC</div></div>` + foot,
  '02-orders': brand + left('Order management', 'Every order, every <em>channel</em>, under control',
      'From New to Payment settled in clear steps. Stock is reserved and updated automatically – edit, duplicate, return or reship in a click.',
      ['14 order statuses', 'Bulk actions', 'Excel / CSV import', 'Barcode scanning']) +
    win('orders-bulk', 860, 150, 1000, 625) +
    `<div class="win" style="left:1180px;top:560px;width:640px"><div class="bar"><img src="${mark}">Order details<span class="ctl">✕</span></div><div class="shot" style="height:420px;background-image:url(${shot('orderview')})"></div></div>` + foot,
  '03-cod': brand + left('Cash on delivery', 'Know exactly what the <em>courier owes</em> you',
      "Every order keeps the courier's COD code. Type it, scan it or upload the courier's Excel sheet – every parcel is checked for you.",
      ['COD code matching', 'Courier Excel import', 'Overdue COD alerts', 'Bank amount check']) +
    win('settlement', 860, 140, 1000, 695, 'New COD settlement') +
    `<div class="card" style="left:800px;top:790px;width:560px"><div class="t" style="margin:0 0 8px 4px">Every parcel checked automatically</div>
      <span class="pill" style="background:#e3f6ea;color:#2f855a">✅ Paid</span><span class="pill" style="background:#fdf3dc;color:#975a16">⚠️ Short paid</span>
      <span class="pill" style="background:#edf0f3;color:#475563">❌ Not received yet</span><span class="pill" style="background:#fde8e8;color:#c53030">❓ Unknown code</span></div>` + foot,
  '04-messages': brand + left('Customer messages', 'Message customers in <em>one click</em>',
      'WhatsApp opens with the message already typed. For Messenger, Instagram, Telegram, Viber &amp; TikTok it is copied – just paste and send.',
      ['Ready-made messages', 'Tracking links', 'COD amount filled in', 'Edit your own']) +
    win('orderview', 880, 130, 900, 540, 'STUDIO X OBM') +
    `<div class="win" style="left:960px;top:430px;width:900px"><div class="bar"><img src="${mark}">Message customer<span class="ctl">✕</span></div><div class="shot" style="height:467px;background-image:url(${shot('message')})"></div></div>` + foot,
  '05-labels': brand + left('Couriers &amp; shipping', 'Shipping labels for <em>any courier</em>',
      'Print on A4 sheets or thermal label printers – with the COD amount, barcode, tracking number and customer instructions.',
      ['A4: 4, 6 or 8 per page', 'Thermal 100 × 150 mm', 'Invoices &amp; packing slips', 'Courier dispatch lists']) +
    win('labels-a4', 870, 150, 760, 588, 'Shipping labels') +
    `<div class="paper" style="left:1440px;top:330px;width:400px;height:555px;background-image:url(${shot('label-clean')});transform:rotate(3deg)"></div>` +
    `<div class="card" style="left:900px;top:810px;width:470px"><div class="big">A4 + Thermal</div><div class="t">label printers both supported</div><div class="s">Select the orders → Shipping labels → Print</div></div>` + foot,
  '06-risk': brand + left('Smart customer records', 'Spot <em>risky customers</em> before you ship',
      'A red warning appears when a phone number has refused COD parcels or failed deliveries before – so you can ask for an advance.',
      ['Refused COD warning', 'Repeat customers', 'Lifetime value', 'Saved addresses']) +
    win('orderform-top', 880, 140, 940, 531, 'New order') +
    `<div class="card" style="left:800px;top:700px;width:600px;border-left:8px solid #c53030"><div class="t" style="color:#c53030;margin:0">⚠️ Be careful with this customer</div><div class="s" style="font-size:17px;margin-top:6px">5 refused parcels · 5 failed deliveries · 0 delivered</div></div>` + foot,
  '07-profit': brand + left('Dashboard &amp; reports', 'See your <em>real profit</em>',
      'After product costs, courier charges, returned parcels, ad spend and other expenses. Export every report to Excel, CSV or PDF.',
      ['Profit &amp; loss', 'Best &amp; slow sellers', 'Courier performance', 'Excel · CSV · PDF']) +
    win('pl', 860, 150, 1000, 625) +
    `<div class="card" style="left:800px;top:800px;width:480px"><div class="big">160,000</div><div class="t">orders tested – still fast</div><div class="s">Built for years of busy selling</div></div>` + foot
};
const thumb = `<style>body{width:600px;height:600px}.brand{left:36px;top:34px;gap:12px}.brand img{width:58px;height:58px}.brand b{font-size:25px}.brand small{font-size:13px}
  .tl{position:absolute;left:36px;top:112px;font-size:31px;font-weight:700;line-height:1.15;z-index:2}.tl em{font-style:normal;color:#c7b2ff}
  .ch{position:absolute;left:36px;top:196px;display:flex;flex-wrap:wrap;gap:7px;width:540px;z-index:2}.ch span{border:1.5px solid rgba(183,156,255,.7);border-radius:30px;padding:4px 12px;font-size:13px;font-weight:600;background:rgba(183,156,255,.08)}
  .win .bar{height:28px;font-size:11px;padding:0 10px}.win .bar img{width:15px;height:15px}.win .bar .ctl{font-size:11px;gap:12px}</style>
  ${brand}<div class="tl">Orders, couriers &amp; <em>COD</em><br>in one program</div>
  <div class="ch"><span>WhatsApp &amp; Facebook orders</span><span>Shipping labels</span><span>COD checking</span><span>Real profit</span></div>
  <div class="win" style="left:36px;top:278px;width:528px"><div class="bar"><img src="${mark}">STUDIO X OBM<span class="ctl">—&nbsp;▢&nbsp;✕</span></div><div class="shot" style="height:330px;background-image:url(${shot('dashboard')})"></div></div>
  <div class="card" style="left:318px;top:440px;width:236px;padding:16px 18px;border-radius:14px"><div class="big" style="font-size:30px">1-time</div><div class="t" style="font-size:14px">payment · no monthly fee</div><div class="s" style="font-size:11px">Works offline on Windows</div></div>`;

(async () => {
  const b = await chromium.launch();
  const out = D + 'out/'; fs.mkdirSync(out, {recursive:true});
  for (const [n, body] of Object.entries(covers)){
    const p = await b.newPage({viewport:{width:1920, height:1080}});
    fs.writeFileSync(D + 'tmp.html', `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${body}</body></html>`);
    await p.goto('file://' + D + 'tmp.html'); await p.waitForTimeout(400);
    await p.screenshot({path:out + 'STUDIO-X-OBM-cover-' + n + '.png'}); await p.close();
  }
  const p = await b.newPage({viewport:{width:600, height:600}});
  fs.writeFileSync(D + 'tmp.html', `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${thumb}</body></html>`);
  await p.goto('file://' + D + 'tmp.html'); await p.waitForTimeout(400);
  await p.screenshot({path:out + 'STUDIO-X-OBM-thumbnail-600.png'});
  await b.close();
})();
