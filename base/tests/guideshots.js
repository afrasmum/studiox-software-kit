// Screenshots for the Installation and User guides
const H = require('./h.js'); const { ENV, KEY } = require('./t_obm.js'); const { execSync } = require('child_process');
const OUT = '/home/claude/obm/guides/img/';
const ev = (pg, f, a) => pg.evaluate(f, a);
const sleep = H.sleep;
(async () => {
  const b = await require('playwright').chromium.launch();
  const mk = async (port, w, h) => { const ctx = await b.newContext({viewport:{width:w || 1360, height:h || 860}, deviceScaleFactor:2}); const pg = await ctx.newPage(); pg.on('pageerror', e => console.log('ERR', e.message)); await pg.goto('http://127.0.0.1:' + port + '/'); return pg; };
  const snap = async (pg, name, sel) => { await ev(pg, () => { const t = document.getElementById('toast'); if (t) t.className = ''; }); await sleep(400);
    if (sel){ const el = await pg.$(sel); await el.screenshot({path:OUT + name + '.jpg', type:'jpeg', quality:86}); } else await pg.screenshot({path:OUT + name + '.jpg', type:'jpeg', quality:86}); };
  const modal = (pg, name) => snap(pg, name, '#modal2:not(.hidden) .modal-box, #modal:not(.hidden) .modal-box');
  const modal1 = (pg, name) => snap(pg, name, '#modal .modal-box');
  const modal2 = (pg, name) => snap(pg, name, '#modal2 .modal-box');
  const card = (pg, name) => snap(pg, name, '#login .login-card, #login .ab-standalone');

  // ---------- installation: a fresh computer ----------
  const dir = H.fresh('guide');
  require('fs').mkdirSync(dir + '/out', {recursive:true}); const app = await H.start('./sxobm', dir, 47242, Object.assign({SXOBM_TEST_PICK:dir + '/out'}, ENV));
  let pg = await mk(47242);
  await pg.waitForSelector('#actKey'); await card(pg, 'i-activation');
  await pg.fill('#actKey', KEY); await card(pg, 'i-activation-key');
  await pg.click('#actBtn'); await pg.waitForSelector('#actCont'); await card(pg, 'i-activated');
  await pg.click('#actCont'); await pg.waitForSelector('#suShop');
  await pg.fill('#suShop', 'Lotus Lane Online'); await pg.fill('#suPhone', '077 123 4567'); await pg.fill('#suAddr', '25 Flower Road, Colombo 07');
  await pg.fill('#suName', 'Shehani Perera'); await pg.fill('#suUser', 'admin'); await pg.fill('#suPass', 'admin123'); await pg.fill('#suPass2', 'admin123'); await pg.check('#suLegal');
  await pg.setViewportSize({width:1360, height:1300}); await card(pg, 'i-setup');
  await pg.click('text=Save and continue'); await pg.waitForSelector('#suGot'); await card(pg, 'i-recovery');
  await pg.check('#suGot'); await pg.click('text=Continue'); await pg.waitForSelector('#app:not(.hidden)'); await pg.setViewportSize({width:1360, height:860});
  await snap(pg, 'i-first-dashboard');
  await ev(pg, () => { TABS.settings = 'shop'; go('settings'); }); await snap(pg, 'i-settings-business');
  await ev(pg, () => { TABS.settings = 'backup'; go('settings'); }); await sleep(600); await pg.setViewportSize({width:1360, height:1150}); await snap(pg, 'i-backup'); await pg.setViewportSize({width:1360, height:860});
  await ev(pg, () => { TABS.settings = 'users'; go('settings'); }); await snap(pg, 'i-users');
  await ev(pg, () => userForm()); await modal(pg, 'i-user-form'); await ev(pg, () => closeModal());
  await ev(pg, () => { TABS.settings = 'update'; go('settings'); }); await snap(pg, 'i-update');
  await ev(pg, () => go('about')); await pg.setViewportSize({width:1360, height:1250}); await snap(pg, 'i-about'); await pg.setViewportSize({width:1360, height:860});
  await ev(pg, () => logout()); await pg.waitForSelector('#lgUser'); await card(pg, 'i-login');
  await H.login(pg, 'admin', 'admin123');
  // multi-computer (main computer with a key for 2 extra computers)
  const cid = await ev(pg, () => BINFO.computerId);
  const mkey = execSync('./testkey/tk key ' + cid + ' 2').toString().trim();
  await ev(pg, () => { TABS.settings = 'multi'; go('settings'); }); await sleep(700); await snap(pg, 'i-multi-before');
  await pg.fill('#upKey', mkey); await pg.click('#upBtn'); await sleep(1500);
  await ev(pg, () => { TABS.settings = 'multi'; go('settings'); }); await sleep(700);
  await pg.click('text=Make a PIN'); await sleep(600); await pg.setViewportSize({width:1360, height:1150}); await snap(pg, 'i-multi-main'); await pg.setViewportSize({width:1360, height:860});
  // an extra computer
  const d2 = H.fresh('guide2'); const app2 = await H.start('./sxobm', d2, 47262, Object.assign({}, ENV, {SXOBM_TEST_MACHINE:'other-pc'}));
  const p2 = await mk(47262, 1360, 1150); await p2.waitForSelector('#actKey');
  await p2.click('text=Connect to the main computer →'); await sleep(2500); await card(p2, 'i-connect');
  await app2.stop();

  // ---------- user guide: demo data ----------
  await ev(pg, () => loadDemo()); await sleep(1500);
  await ev(pg, async () => { DB.settings.phone = '077 123 4567'; DB.settings.address = '25 Flower Road, Colombo 07'; await save(); });
  const page = async (name, f, h) => { await ev(pg, f); if (h) await pg.setViewportSize({width:1360, height:h}); await snap(pg, name); if (h) await pg.setViewportSize({width:1360, height:860}); };
  await page('u-dashboard', () => go('dashboard'), 1150);
  await page('u-orders', () => { OF.st = 'open'; go('orders'); });
  await page('u-orders-bulk', () => { go('orders'); OF.st = 'toship'; DB.orders.filter(o => o.status === 'packed' || o.status === 'ready').slice(0, 3).forEach(o => OF.sel.add(o.id)); refresh(); });
  await ev(pg, () => { OF.sel.clear(); OF.st = 'open'; refresh(); });
  // new order
  await ev(pg, () => orderForm()); await pg.fill('#ofPhone', '0771112233'); await pg.fill('#ofName', 'Dilini Fernando'); await pg.fill('#ofA1', 'No. 45, Lake Road'); await pg.fill('#ofCity', 'Kandy'); await pg.fill('#ofDist', 'Kandy');
  await pg.fill('#ofItemQ', 'Floral'); await sleep(250); await pg.keyboard.press('Enter'); await sleep(200);
  await pg.fill('#ofItemQ', 'Sun Hat'); await sleep(250); await pg.keyboard.press('Enter'); await sleep(200);
  await ev(pg, () => { $('ofCourier').value = DB.couriers[0].id; ED.o.courierId = DB.couriers[0].id; ofShipSuggest(true); $('ofInstr').value = 'Please call before delivery'; ED.o.instructions = $('ofInstr').value; $('ofItemQ').blur(); });
  await pg.setViewportSize({width:1360, height:1400}); await modal1(pg, 'u-order-form'); await pg.setViewportSize({width:1360, height:860});
  await ev(pg, () => saveOrder(false)); await sleep(800);
  const risky = await ev(pg, () => DB.orders.find(o => deliveryRisk(ordersByPhone(o.phone)).risky).phone);
  await ev(pg, () => orderForm()); await pg.fill('#ofPhone', risky); await ev(pg, () => ofPhoneCheck()); await sleep(200);
  await snap(pg, 'u-risk', '#ofRisk'); await ev(pg, () => { ED = null; closeModal(); });
  const ship = await ev(pg, () => DB.orders.find(o => o.status === 'shipped' && o.tracking && o.items.length > 1 && o.pay === 'cod').id);
  const conf = await ev(pg, () => DB.orders.find(o => o.status === 'confirmed').id);
  const deliv = await ev(pg, () => DB.orders.find(o => o.status === 'delivered' && o.items.length === 1).id);
  await ev(pg, id => orderView(id), ship); await pg.setViewportSize({width:1360, height:1600}); await modal1(pg, 'u-order-view'); await pg.setViewportSize({width:1360, height:860});
  await ev(pg, id => { orderView(id); changeStatus([id], 'shipped'); }, conf); await modal2(pg, 'u-status-ship'); await ev(pg, () => closeModal2());
  await ev(pg, id => { changeStatus([id], 'failed'); }, ship); await modal2(pg, 'u-status-failed'); await ev(pg, () => closeModal2());
  await ev(pg, id => { orderView(id); msgBox(id, 'shipped'); }, ship); await modal2(pg, 'u-message'); await ev(pg, () => closeModal2());
  await ev(pg, id => { orderView(id); shipForm(id); }, ship); await modal2(pg, 'u-ship-form'); await ev(pg, () => closeModal2());
  await ev(pg, id => { orderView(id); payForm(id); }, deliv); await modal2(pg, 'u-pay-form'); await ev(pg, () => closeModal2());
  await ev(pg, id => { orderView(id); returnForm(id); }, deliv); await modal2(pg, 'u-return'); await ev(pg, () => { closeModal2(); closeModal(); });
  await ev(pg, id => { DB.settings.label.size = 'a4-4'; orderDocs('label', DB.orders.filter(o => o.status === 'shipped').slice(0, 4).map(o => o.id)); }, ship); await sleep(700); await modal2(pg, 'u-labels'); await ev(pg, () => closeModal2());
  await ev(pg, id => { orderDocs('invoice', [id]); }, ship); await sleep(700); await modal2(pg, 'u-invoice'); await ev(pg, () => closeModal2());
  await ev(pg, id => { orderDocs('slip', [id]); }, ship); await sleep(700); await modal2(pg, 'u-slip'); await ev(pg, () => closeModal2());
  await ev(pg, () => importOrders()); await modal1(pg, 'u-import'); await ev(pg, () => closeModal());
  // customers
  await page('u-customers', () => go('customers'));
  const cust = await ev(pg, () => DB.customers.map(c => [c.id, custOrders(c.id).length]).sort((a, b) => b[1] - a[1])[0][0]);
  await ev(pg, id => custView(id), cust); await pg.setViewportSize({width:1360, height:1200}); await modal1(pg, 'u-customer'); await pg.setViewportSize({width:1360, height:860});
  await ev(pg, id => custForm(id), cust); await pg.setViewportSize({width:1360, height:1200}); await modal1(pg, 'u-customer-form'); await pg.setViewportSize({width:1360, height:860}); await ev(pg, () => closeModal());
  // products
  await page('u-products', () => { TABS.products = 'list'; PF.show = 'active'; go('products'); });
  await ev(pg, () => productForm(DB.products[0].id)); await pg.setViewportSize({width:1360, height:1500}); await modal1(pg, 'u-product-form'); await pg.setViewportSize({width:1360, height:860}); await ev(pg, () => closeModal());
  await ev(pg, () => productForm(DB.products.find(p => p.bundle).id)); await modal1(pg, 'u-bundle-form'); await ev(pg, () => closeModal());
  await page('u-stock', () => { TABS.products = 'stock'; go('products'); });
  await page('u-returned', () => { TABS.products = 'back'; go('products'); });
  await ev(pg, () => adjustForm(DB.products[3].id)); await modal2(pg, 'u-adjust'); await ev(pg, () => closeModal2());
  // couriers
  await page('u-couriers', () => { TABS.couriers = 'list'; go('couriers'); });
  await ev(pg, () => courierForm(DB.couriers[0].id)); await modal1(pg, 'u-courier-form'); await ev(pg, () => closeModal());
  await ev(pg, () => { newPickup(DB.orders.filter(o => o.status === 'confirmed' || o.status === 'packed').slice(0, 3).map(o => o.id)); }); await modal2(pg, 'u-pickup'); await ev(pg, () => closeModal2());
  await page('u-perf', () => { TABS.couriers = 'perf'; CPF.r = '30d'; go('couriers'); });
  // a courier status sheet & a COD sheet
  const sh = await ev(pg, () => api('/api/sheet/save', 'POST', {filename:'status', format:'xlsx', noOpen:true, sheets:[{name:'Status', rows:[['Waybill No','Status','Remarks','Date'], ...DB.orders.filter(o => o.status === 'shipped').slice(0, 6).map((o, i) => [o.tracking, ['Delivered','Delivered','Rescheduled','Return to sender – completed','Delivered','Out for delivery'][i], i === 3 ? 'Customer refused' : '', todayStr()])]}]}));
  await ev(pg, () => go('couriers'));
  let fc = pg.waitForEvent('filechooser'); await pg.click('button:has-text("Import delivery statuses")'); (await fc).setFiles(sh.path);
  await pg.waitForSelector('#im_status'); await sleep(300); await modal1(pg, 'u-sheet-columns');
  await pg.click('button:has-text("Next")'); await pg.waitForSelector('#smw0'); await modal1(pg, 'u-sheet-words');
  await pg.click('button:has-text("Next")'); await sleep(400); await modal1(pg, 'u-sheet-check'); await ev(pg, () => closeModal());
  // COD
  await page('u-cod', () => { TABS.cod = 'out'; go('cod'); }, 1150);
  await ev(pg, () => { settlementForm(null, DB.couriers[0].id); sfAddOutstanding(); SF.lines = SF.lines.slice(0, 6); SF.lines[2].collected = r2(SF.lines[2].collected - 500); sfMatch(SF.lines[2]); sfAddCode('C700999'); SF.lines[SF.lines.length - 1].collected = 2450; sfMatch(SF.lines[SF.lines.length - 1]); sfDraw(); $('sfRef').value = 'INV-SP-2291'; });
  await pg.setViewportSize({width:1360, height:1200}); await modal1(pg, 'u-settlement'); await pg.setViewportSize({width:1360, height:860}); await ev(pg, () => closeModal());
  await page('u-settlements', () => { TABS.cod = 'sets'; go('cod'); });
  await page('u-payments', () => { TABS.cod = 'pays'; go('cod'); });
  await page('u-problems', () => { TABS.cod = 'issues'; go('cod'); });
  // suppliers, expenses, reports
  await page('u-suppliers', () => { TABS.suppliers = 'list'; go('suppliers'); });
  await ev(pg, () => { purchaseForm(); PU.items = [{pid:DB.products[0].id, vid:DB.products[0].variants[0].id, name:DB.products[0].name, vname:vName(DB.products[0].variants[0]), qty:10, cost:850}, {pid:DB.products[0].id, vid:DB.products[0].variants[1].id, name:DB.products[0].name, vname:vName(DB.products[0].variants[1]), qty:10, cost:850}]; puItems(); });
  await modal1(pg, 'u-purchase'); await ev(pg, () => closeModal());
  await page('u-expenses', () => go('expenses'));
  await page('u-report-sales', () => { TABS.reports = 'sales'; RF.r = '30d'; go('reports'); }, 1150);
  await page('u-report-pl', () => { TABS.reports = 'pl'; RF.r = 'month'; go('reports'); }, 1150);
  // settings
  await page('u-set-orders', () => { TABS.settings = 'orders'; go('settings'); }, 1000);
  await page('u-set-cur', () => { TABS.settings = 'cur'; go('settings'); DB.settings.currencies = [{code:'USD', sym:'$', rate:300}]; CURS = [{code:'USD', sym:'$', rate:300}]; curDraw(); });
  await page('u-set-msgs', () => { TABS.settings = 'msgs'; go('settings'); });
  await page('u-set-print', () => { TABS.settings = 'print'; go('settings'); });
  await page('u-log', () => { TABS.settings = 'log'; go('settings'); });
  await b.close(); await app.stop(); await H.done();
})();
