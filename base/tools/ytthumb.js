// YouTube thumbnails (1280×720) for the STUDIO X OBM video – 3 options.
const { chromium } = require('playwright'); const fs = require('fs');
const D = __dirname + '/'  /* run from the covers folder: logos + shots/ next to it */, F = '/usr/share/fonts/truetype/google-fonts/';
const logo = 'file://' + D + 'STUDIO-X-OBM-logo-512.png', mark = 'file://' + D + 'STUDIO-X-OBM-logo-no-word-512.png';
const shot = n => 'file://' + D + 'shots/' + n + '.png';
const css = `
@font-face{font-family:P;src:url(file://${F}Poppins-Medium.ttf);font-weight:500}
@font-face{font-family:P;src:url(file://${F}Poppins-Bold.ttf);font-weight:700}
@font-face{font-family:P;src:url(file://${F}Poppins-Bold.ttf);font-weight:800}
@font-face{font-family:P;src:url(file://${F}Poppins-Bold.ttf);font-weight:900}
*{box-sizing:border-box;margin:0}
body{width:1280px;height:720px;overflow:hidden;font-family:P;color:#fff;position:relative;
  background:radial-gradient(700px 560px at 85% 10%,rgba(150,100,240,.6),transparent 60%),radial-gradient(600px 500px at 0% 100%,rgba(96,52,170,.6),transparent 60%),linear-gradient(160deg,#4c2a85 0%,#2c1650 55%,#1d0e36 100%)}
body:before{content:"";position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px);background-size:48px 48px}
.brand{position:absolute;left:52px;top:44px;display:flex;align-items:center;gap:14px;z-index:6}
.brand img{width:64px;height:64px}.brand b{display:block;font-size:28px;font-weight:800;letter-spacing:.5px;line-height:1.1}.brand small{display:block;font-size:19px;font-weight:700;color:#c7b2ff;margin-top:3px}
h1{position:absolute;left:52px;z-index:6;font-weight:900;line-height:.98;letter-spacing:-1.5px;text-transform:uppercase;text-shadow:0 6px 24px rgba(10,0,30,.55)}
h1 em{font-style:normal;color:#c7b2ff}
.hl{background:#b79cff;color:#1d0e36;padding:0 14px;border-radius:10px;display:inline-block;text-shadow:none}
.win{position:absolute;border-radius:14px;overflow:hidden;background:#fff;box-shadow:0 36px 80px rgba(10,0,30,.7),0 0 0 1px rgba(255,255,255,.15);z-index:3}
.win .bar{height:34px;background:#f4f1fa;display:flex;align-items:center;padding:0 12px;gap:8px;border-bottom:1px solid #e4dcf3;color:#3b2a5c;font-size:13px;font-weight:700}
.win .bar img{width:18px;height:18px}
.win .shot{width:100%;background-repeat:no-repeat;background-size:100% auto;background-position:top left}
.badge{position:absolute;z-index:7;background:#fff;color:#1d0e36;border-radius:16px;padding:14px 22px;box-shadow:0 24px 60px rgba(10,0,30,.6);font-weight:800}
.tag{position:absolute;white-space:nowrap;z-index:7;border-radius:40px;padding:8px 20px;font-size:24px;font-weight:800;box-shadow:0 14px 34px rgba(10,0,30,.5)}
.strip{position:absolute;left:52px;bottom:44px;z-index:6;display:flex;gap:10px}
.strip span{border:2px solid rgba(183,156,255,.8);background:rgba(29,14,54,.55);border-radius:30px;padding:6px 16px;font-size:19px;font-weight:700}
`;
const brand = `<div class="brand"><img src="${logo}"><div><b>STUDIO X OBM</b><small>Online Business Management Software</small></div></div>`;
const T = {
  // A – one program for everything
  'A-all-in-one': brand +
    `<h1 style="top:150px;font-size:92px">All your<br>orders in<br><span class="hl">one app</span></h1>
     <div class="strip"><span>WhatsApp</span><span>Facebook</span><span>Instagram</span><span>TikTok</span></div>
     <div class="win" style="left:640px;top:96px;width:700px;transform:rotate(-4deg)"><div class="bar"><img src="${mark}">STUDIO X OBM</div><div class="shot" style="height:440px;background-image:url(${shot('dashboard')})"></div></div>`,
  // B – cash on delivery money
  'B-cod-money': brand +
    `<h1 style="top:150px;font-size:84px">Where's my<br><em>COD</em> money?</h1>
     <div style="position:absolute;left:56px;top:350px;z-index:6;font-size:30px;font-weight:700;color:#e4dcf3;line-height:1.3">Match courier payments<br>to every order – <span style="color:#fff">instantly</span></div>
     <div class="strip"><span>Paid</span><span>Short paid</span><span>Not received</span></div>
     <div class="win" style="left:660px;top:120px;width:680px;transform:rotate(3deg)"><div class="bar"><img src="${mark}">New COD settlement</div><div class="shot" style="height:470px;background-image:url(${shot('settlement')})"></div></div>
     <div class="tag" style="left:700px;top:560px;background:#e3f6ea;color:#2f855a;transform:rotate(-4deg)">✅ PAID</div>
     <div class="tag" style="left:880px;top:600px;background:#fdf3dc;color:#975a16;transform:rotate(2deg)">⚠️ SHORT PAID $5.00</div>
     <div class="tag" style="left:1010px;top:60px;background:#fde8e8;color:#c53030;transform:rotate(4deg)">❌ NOT PAID YET</div>`,
  // C – chaos to control
  'C-chaos-to-control': brand +
    `<h1 style="top:150px;font-size:80px">Stop the<br>order <em>chaos</em></h1>
     <div style="position:absolute;left:56px;top:345px;z-index:6;font-size:32px;font-weight:700;color:#e4dcf3;line-height:1.3">Orders · Stock · Couriers<br>COD · Real profit</div>
     <div class="win" style="left:640px;top:150px;width:700px"><div class="bar"><img src="${mark}">STUDIO X OBM</div><div class="shot" style="height:450px;background-image:url(${shot('orders-bulk')})"></div></div>
     ${[['WhatsApp order',640,72,-6],['Facebook order',930,30,4],['Instagram order',1000,118,-3],['TikTok order',660,610,3],['Phone order',950,630,-4]].map(([t,x,y,r]) => `<div class="tag" style="left:${x}px;top:${y}px;background:#fff;color:#4c2a85;font-size:22px;transform:rotate(${r}deg)">📦 ${t}</div>`).join('')}`
};
(async () => {
  const b = await chromium.launch(); const out = D + 'youtube/'; fs.mkdirSync(out, {recursive:true});
  for (const [n, body] of Object.entries(T)){
    const p = await b.newPage({viewport:{width:1280, height:720}});
    fs.writeFileSync(D + 'tmp.html', `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${body}</body></html>`);
    await p.goto('file://' + D + 'tmp.html'); await p.waitForTimeout(500);
    await p.screenshot({path:out + 'STUDIO-X-OBM-YouTube-thumbnail-' + n + '.png'}); await p.close();
  }
  await b.close();
})();
