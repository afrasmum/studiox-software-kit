// 4K UI screens for the STUDIO X OBM video, grouped by script section. Demo shop "Main Street Market" in $.
const H = require('./h.js'); const { ENV, KEY } = require('./t_obm.js'); const fs = require('fs');
const OUT = '/home/claude/obm/video/STUDIO-X-OBM-video-UI/';
const ev = (pg, f, a) => pg.evaluate(f, a);
const sleep = H.sleep;
(async () => {
  fs.rmSync(OUT, {recursive:true, force:true});
  const dir = H.fresh('video'); fs.mkdirSync(dir + '/out', {recursive:true});
  const app = await H.start('./sxobm', dir, 47242, Object.assign({SXOBM_TEST_PICK:dir + '/out'}, ENV));
  const b = await require('playwright').chromium.launch();
  const ctx = await b.newContext({viewport:{width:1600, height:900}, deviceScaleFactor:2.4});   // 3840 × 2160
  const pg = await ctx.newPage(); pg.on('pageerror', e => console.log('ERR', e.message));
  await pg.goto('http://127.0.0.1:47242/');
  let sec = '', n = 0;
  const section = s => { sec = s; n = 0; fs.mkdirSync(OUT + s, {recursive:true}); };
  const shot = async (name, f, a) => { if (f) await ev(pg, f, a); await ev(pg, () => { const t = $('toast'); if (t) t.className = ''; const a = document.activeElement; if (a && a.blur && !a.closest('.modal-box')) a.blur(); }); await sleep(450);
    n++; console.log(sec, n, name); await pg.screenshot({path:OUT + sec + '/' + String(n).padStart(2, '0') + '-' + name + '.png'}); };
  const signin = async () => { await sleep(1200); if (await pg.$('#app:not(.hidden)')) return; await H.login(pg, 'admin', 'admin123'); };
  const close = () => ev(pg, () => { closeModal2(); closeModal(); });

  // activation + setup as Main Street Market
  await pg.waitForSelector('#actKey');
  section('11-windows-offline-backups-no-subscription');
  await shot('activation-screen'); const keepN = n;
  await pg.fill('#actKey', KEY); await pg.click('#actBtn'); await pg.waitForSelector('#actCont'); await pg.click('#actCont');
  await pg.waitForSelector('#suShop'); await pg.fill('#suShop', 'Main Street Market'); await pg.fill('#suPhone', '(555) 010-2030'); await pg.fill('#suCur', '$'); await pg.fill('#suCC', '1');
  await pg.fill('#suAddr', '25 Main Street, Springfield'); await pg.fill('#suName', 'Alex Morgan'); await pg.fill('#suUser', 'admin'); await pg.fill('#suPass', 'admin123'); await pg.fill('#suPass2', 'admin123'); await pg.check('#suLegal');
  await pg.click('text=Save and continue'); await pg.waitForSelector('#suGot'); await pg.check('#suGot'); await pg.click('text=Continue'); await pg.waitForSelector('#app:not(.hidden)');
  await ev(pg, () => loadDemo()); await sleep(1500);
  // turn the demo into a US-dollar shop with international names
  await require('./usd.js')(pg);
  await pg.reload(); await signin(); await sleep(800);
  const ids = await ev(pg, () => ({
    ship:DB.orders.find(o => o.status === 'shipped' && o.tracking && o.items.length > 1 && o.pay === 'cod').id,
    settled:DB.orders.filter(o => o.status === 'settled' && o.pay === 'cod' && o.log.length >= 5).pop().id,
    conf:DB.orders.find(o => o.status === 'confirmed').id,
    newo:DB.orders.find(o => o.status === 'new').id,
    deliv:DB.orders.find(o => o.status === 'delivered').id,
    cust:DB.customers.map(c => [c.id, custOrders(c.id).length]).sort((a, b) => b[1] - a[1])[0][0],
    risky:DB.orders.find(o => deliveryRisk(ordersByPhone(o.phone)).risky).phone }));

  section('01-orders-from-every-channel');
  await shot('orders-all-channels', () => { OF.st = 'all'; OF.src = ''; go('orders'); });
  await shot('orders-from-whatsapp', () => { OF.src = 'WhatsApp'; refresh(); });
  await shot('orders-from-facebook', () => { OF.src = 'Facebook'; refresh(); });
  await shot('orders-from-instagram', () => { OF.src = 'Instagram'; refresh(); });
  await shot('orders-from-tiktok', () => { OF.src = 'TikTok'; refresh(); });
  await ev(pg, () => { OF.src = ''; });
  await shot('order-sources-chart', () => { TABS.reports = 'sales'; RF.r = '30d'; go('reports'); window.scrollTo(0, 560); });

  section('02-meet-studio-x-obm');
  await shot('sign-in', () => { logout(); });
  await signin();
  await shot('dashboard', () => go('dashboard'));
  await shot('about', () => go('about'));

  section('03-everything-in-one-place');
  await shot('dashboard', () => go('dashboard'));
  await shot('orders', () => { OF.st = 'open'; go('orders'); });
  await shot('customers', () => go('customers'));
  await shot('customer-profile', id => custView(id), ids.cust); await close();
  await shot('products', () => { TABS.products = 'list'; go('products'); });
  await shot('product-variants', () => productView(DB.products[0].id)); await close();

  section('04-order-workflow');
  await shot('new-order-window', () => { orderForm(); });
  await pg.fill('#ofPhone', '(555) 482-1190'); await pg.fill('#ofName', 'Sophia Turner'); await pg.fill('#ofA1', '48 Oak Avenue'); await pg.fill('#ofCity', 'Springfield'); await pg.fill('#ofDist', 'IL');
  await pg.fill('#ofItemQ', 'Floral'); await sleep(300); await pg.keyboard.press('Enter'); await sleep(200);
  await pg.fill('#ofItemQ', 'Tote'); await sleep(300); await pg.keyboard.press('Enter'); await sleep(200);
  await ev(pg, () => { $('ofCourier').value = DB.couriers[0].id; ED.o.courierId = DB.couriers[0].id; ofShipSuggest(true); });
  await shot('new-order-filled');
  await ev(pg, () => { ED = null; closeModal(); });
  await ev(pg, () => orderForm()); await pg.fill('#ofPhone', ids.risky); await ev(pg, () => ofPhoneCheck()); await shot('risky-customer-warning'); await ev(pg, () => { ED = null; closeModal(); });
  for (const [k, l] of [['new','new'],['topack','to-pack'],['toship','ready-to-ship'],['transit','in-transit'],['delivered','delivered'],['settled','payment-settled']])
    await shot('orders-step-' + l, k => { OF.st = k; go('orders'); }, k);
  await shot('order-new-next-steps', id => orderView(id), ids.newo); await close();
  await shot('order-confirmed', id => orderView(id), ids.conf);
  await shot('mark-shipped-dialog', id => changeStatus([id], 'shipped'), ids.conf); await close();
  await shot('order-in-transit', id => orderView(id), ids.ship);
  await shot('delivery-failed-dialog', id => changeStatus([id], 'failed'), ids.ship); await close();
  await shot('order-settled-history', id => { orderView(id); setTimeout(() => { const t = document.querySelector('.timeline'); if (t) t.scrollIntoView({block:'center'}); }, 50); }, ids.settled); await close();

  section('05-customer-messages');
  for (const t of ['confirm','shipped','balance','delivered']) { await shot('message-' + t, ([id, t]) => { orderView(id); msgBox(id, t); }, [ids.ship, t]); await close(); }
  await shot('message-templates-settings', () => { TABS.settings = 'msgs'; go('settings'); });

  section('06-stock-low-stock-to-pack');
  await shot('stock', () => { TABS.products = 'stock'; SF2.only = ''; go('products'); });
  await shot('low-stock', () => { SF2.only = 'low'; refresh(); }); await ev(pg, () => { SF2.only = ''; });
  await shot('products-low-stock', () => { TABS.products = 'list'; PF.show = 'low'; go('products'); }); await ev(pg, () => { PF.show = 'active'; });
  await shot('orders-to-pack', () => { OF.st = 'topack'; go('orders'); });
  await shot('packing-slip', id => orderDocs('slip', [id]), ids.conf); await sleep(400); await close();
  await shot('returned-and-damaged', () => { TABS.products = 'back'; go('products'); });

  section('07-labels-pickups-delivery-updates');
  await shot('select-orders-to-ship', () => { go('orders'); OF.st = 'toship'; DB.orders.filter(o => o.status === 'packed' || o.status === 'ready').slice(0, 5).forEach(o => OF.sel.add(o.id)); refresh(); });
  await shot('labels-a4-sheet', () => { DB.settings.label.size = 'a4-4'; orderDocs('label', [...OF.sel]); }); await sleep(500); await close();
  await shot('label-thermal-100x150', id => { DB.settings.label.size = 't100x150'; orderDocs('label', [id]); }, ids.ship); await sleep(500); await close();
  await shot('invoice', id => orderDocs('invoice', [id]), ids.ship); await sleep(500); await close();
  await shot('create-pickup', () => newPickup([...OF.sel])); await close();
  await ev(pg, () => { OF.sel.clear(); });
  await shot('couriers', () => { TABS.couriers = 'list'; go('couriers'); });
  await shot('courier-rates', () => courierForm(DB.couriers[0].id)); await close();
  const sh = await ev(pg, () => api('/api/sheet/save', 'POST', {filename:'status', format:'xlsx', noOpen:true, sheets:[{name:'Status', rows:[['Waybill No','Status','Remarks'], ...DB.orders.filter(o => o.status === 'shipped').slice(0, 8).map((o, i) => [o.tracking, ['Delivered','Delivered','Rescheduled','Return to sender – completed','Delivered','Delivered','Out for delivery','Delivered'][i], i === 3 ? 'Customer refused' : ''])]}]}));
  await ev(pg, () => go('couriers'));
  let fc = pg.waitForEvent('filechooser'); await pg.click('button:has-text("Import delivery statuses")'); (await fc).setFiles(sh.path);
  await pg.waitForSelector('#im_status'); await shot('courier-sheet-columns');
  await pg.click('button:has-text("Next")'); await pg.waitForSelector('#smw0'); await shot('courier-status-words');
  await pg.click('button:has-text("Next")'); await sleep(300); await shot('update-many-orders-check');
  await pg.click('button:has-text("Update")'); await sleep(600); await shot('orders-updated', () => { OF.st = 'all'; go('orders'); });

  section('08-less-manual-work');
  await shot('bulk-actions', () => { go('orders'); OF.st = 'open'; DB.orders.filter(o => OPEN_ST.has(o.status)).slice(0, 6).forEach(o => OF.sel.add(o.id)); refresh(); });
  await shot('bulk-change-status', () => bulkStatus()); await close(); await ev(pg, () => { OF.sel.clear(); });
  await shot('scan-to-find-order', () => { go('orders'); $('scanBox').value = DB.orders.find(o => o.tracking).tracking; $('scanBox').focus(); });
  await shot('import-orders', () => importOrders()); await close();

  section('09-cash-on-delivery-control');
  await shot('cod-not-paid-yet', () => { TABS.cod = 'out'; go('cod'); });
  await shot('cod-settlement-matching', () => { settlementForm(null, DB.couriers[0].id); sfAddOutstanding(); SF.lines = SF.lines.slice(0, 7); SF.lines[2].collected = r2(SF.lines[2].collected - 5); sfMatch(SF.lines[2]); SF.lines[4].fee = 3.5; sfAddCode('C700999'); SF.lines[SF.lines.length - 1].collected = 24.5; sfMatch(SF.lines[SF.lines.length - 1]); $('sfRef').value = 'INV-SP-2291'; $('sfRecv').value = String(r2(sfTotals().net - 5)); sfDraw(); });
  await close();
  await shot('courier-settlements', () => { TABS.cod = 'sets'; go('cod'); });
  await shot('settlement-details', () => settlementView(DB.settlements.find(s => s.lines.some(l => l.match === 'short')).id)); await close();
  await shot('cod-problems', () => { TABS.cod = 'issues'; go('cod'); });
  await shot('payments', () => { TABS.cod = 'pays'; go('cod'); });
  await shot('daily-payments', () => { TABS.cod = 'daily'; go('cod'); });

  section('10-reports-and-real-profit');
  for (const [r, l] of [['sales','sales-overview'],['products','best-and-slow-sellers'],['delivery','delivery-and-returns'],['couriers','courier-performance'],['expenses','expenses'],['pl','profit-and-loss'],['cod','cod-report'],['customers','customers-report']])
    await shot('report-' + l, r => { TABS.reports = r; RF.r = r === 'pl' || r === 'expenses' ? 'month' : '30d'; go('reports'); }, r);
  await shot('report-profit-chart', () => { TABS.reports = 'pl'; RF.r = 'all'; go('reports'); window.scrollTo(0, 760); });
  await shot('expenses-page', () => go('expenses'));
  await shot('export-buttons', () => { TABS.reports = 'pl'; RF.r = 'month'; go('reports'); });

  sec = '11-windows-offline-backups-no-subscription'; n = keepN;
  await ev(pg, () => { TABS.settings = 'backup'; go('settings'); }); await sleep(900);
  await shot('backups', () => document.querySelectorAll('#main *').forEach(el => { if (el.children.length === 0 && /\/tmp\/|\/home\//.test(el.textContent)) el.textContent = 'C:\\Users\\Office\\Documents\\STUDIO X OBM Backups'; }));
  await shot('about-licence', () => go('about'));
  await shot('users-and-permissions', () => { TABS.settings = 'users'; go('settings'); });
  await ev(pg, () => { TABS.settings = 'multi'; go('settings'); }); await sleep(900); await shot('multi-computer');

  section('12-first-order-to-final-payment');
  await shot('dashboard', () => go('dashboard'));
  await shot('order-paid-in-full', id => orderView(id), ids.settled); await close();
  await shot('dashboard-end', () => go('dashboard'));
  await b.close(); await app.stop(); await H.done();
})();
