// Speed with a very large data file: node t_big.js <template dir with data.json>
const H = require('./h.js'); const fs = require('fs'); const { ENV, KEY } = require('./t_obm.js');
const BIN = './sxobm', TPL = process.argv[2];
const ev = (pg, f, a) => pg.evaluate(f, a);
const R = [];
const rec = (what, ms, limit) => { R.push([what, ms]); console.log((ms <= limit ? '  ok   ' : '  SLOW ') + what.padEnd(58) + String(Math.round(ms)).padStart(7) + ' ms'); };
(async () => {
  const dir = H.fresh('big', TPL); fs.mkdirSync(dir + '/out', {recursive:true});
  let t = Date.now();
  const app = await H.start(BIN, dir, 47242, Object.assign({SXOBM_TEST_PICK:dir + '/out'}, ENV));
  rec('program start (reads 314 MB data file)', Date.now() - t, 15000);
  const pg = await H.page(app); await pg.setViewportSize({width:1500, height:950});
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.waitForSelector('#actKey'); await pg.fill('#actKey', KEY); await pg.click('#actBtn'); await pg.waitForSelector('#actCont');
  t = Date.now(); await pg.click('#actCont'); await pg.waitForSelector('#suShop', {timeout:120000});
  rec('window loads all data', Date.now() - t, 15000);
  await H.setup(pg, 'Big Test Store');
  const time = async (what, f, limit, a) => { const ms = await ev(pg, async ([f, a]) => { const t = performance.now(); await (0, eval)('(' + f + ')')(a); return performance.now() - t; }, [f.toString(), a]); rec(what, ms, limit || 1500); };
  for (const v of ['dashboard','orders','customers','products','couriers','cod','suppliers','expenses','settings']) await time('open page: ' + v, async v => { go(v); }, 1500, v);
  for (const [p, tb] of [['products','stock'],['products','back'],['products','moves'],['couriers','pickups'],['couriers','perf'],['cod','sets'],['cod','pays'],['cod','daily'],['cod','issues'],['settings','log']])
    await time('open tab: ' + p + ' → ' + tb, async ([p, tb]) => { TABS[p] = tb; go(p); }, 1500, [p, tb]);
  for (const st of ['open','transit','delivered','settled','all']) await time('orders list: ' + st, async st => { OF.st = st; go('orders'); }, 1500, st);
  await time('orders: search by phone', async () => { OF.st = 'all'; OF.q = '0710000'; refresh(); }, 1500);
  await time('orders: search by name', async () => { OF.q = 'nimali'; refresh(); OF.q = ''; }, 1500);
  await time('find order by tracking No. (scan)', async () => { const o = findOrder(DB.orders.filter(o => o.tracking)[90000].tracking); orderView(o.id); closeModal(); }, 500);
  await time('customers: search', async () => { CUF.q = 'Perera'; go('customers'); CUF.q = ''; }, 2500);
  for (const r of ['sales','pl','products','delivery','couriers','cod','customers','stock','expenses']){
    await time('report ' + r + ' (this month)', async r => { TABS.reports = r; RF.r = 'month'; go('reports'); }, 2000, r);
    await time('report ' + r + ' (all 3 years)', async r => { TABS.reports = r; RF.r = 'all'; go('reports'); }, 6000, r);
  }
  await time('open an order', async () => { orderView(DB.orders[DB.orders.length - 50].id); }, 500);
  await time('open the new-order window', async () => { closeModal(); orderForm(); }, 800);
  await pg.fill('#ofPhone', '0710000070'); await H.sleep(100);
  await time('type a known phone (risk check over all orders)', async () => { ofPhoneCheck(); }, 500);
  await time('product search in the order window', async () => productSource('cotton shirt'), 300);
  await ev(pg, () => { ED = null; closeModal(); });
  await time('save a new order (with customer)', async () => {
    const c = DB.customers[5]; const p = DB.products[3], v = p.variants[0];
    const o = calcOrder({id:uid(), no:nextOrderNo(), at:nowISO(), source:'WhatsApp', status:'new', customerId:c.id, cname:c.name, phone:c.phone, addr:c.addresses[0], items:[{id:uid(), pid:p.id, vid:v.id, name:p.name, qty:1, price:v.price, disc:0, cost:v.cost}], discType:'amt', discVal:0, shipFee:400, extras:[], pay:'cod', log:[]});
    DB.orders.push(o); await save();
  }, 1000);
  await time('confirm + ship an order (stock moves)', async () => { const o = DB.orders[DB.orders.length - 1]; setStatus(o, 'confirmed'); setStatus(o, 'shipped'); await save(); }, 1000);
  await time('20 status changes in a row (packing rush)', async () => { const os = DB.orders.filter(o => o.status === 'confirmed').slice(0, 20); for (const o of os){ setStatus(o, 'packed'); await save(); } }, 6000);
  await time('COD settlement: add all delivered unpaid parcels', async () => { settlementForm(null, 'c0'); sfAddOutstanding(); }, 3000);
  await time('COD settlement: save', async () => { const p = saveSettlement(); setTimeout(() => dlgDone && dlgDone(true), 50); await p; }, 5000);
  // a courier's COD sheet with 1,000 parcels, and 1,000 orders imported from a CSV file
  const del = await ev(pg, () => DB.orders.filter(o => o.status === 'delivered' && o.pay === 'cod' && o.codRef).slice(0, 1000).map(o => [o.tracking, o.codRef, String(codDue(o)), '350']));
  const big = await ev(pg, rows => api('/api/sheet/save', 'POST', {filename:'cod1000', noOpen:true, sheets:[{name:'COD', rows:[['Waybill','COD Ref','COD Amount','Delivery Fee'], ...rows]}]}), del);
  await ev(pg, () => { closeModal(); go('cod'); });
  let fc = pg.waitForEvent('filechooser'); await pg.click('button:has-text("Import COD sheet")'); (await fc).setFiles(big.path);
  await pg.waitForSelector('#im_code');
  await time('COD sheet with 1,000 parcels → settlement window', async () => { impNext(); }, 5000);
  await time('save the 1,000-parcel settlement', async () => { const p = saveSettlement(); setTimeout(() => dlgDone && dlgDone(true), 50); await p; }, 15000);
  const ord = await ev(pg, () => Array.from({length:1000}, (_, i) => ['B' + i, 'Customer ' + i, '07' + (55000000 + i), (i + 1) + ' Road', 'Kandy', DB.products[i % 50].variants[0].sku, '1', '', 'COD']));
  const csv = await ev(pg, rows => api('/api/sheet/save', 'POST', {filename:'orders1000', format:'csv', noOpen:true, sheets:[{name:'o', rows:[['Order ID','Customer Name','Phone','Address','City','Product','Qty','Price','Payment'], ...rows]}]}), ord);
  await ev(pg, () => importOrders());
  fc = pg.waitForEvent('filechooser'); await pg.click('button:has-text("Choose file")'); (await fc).setFiles(csv.path);
  await pg.waitForSelector('#oi_phone');
  await time('order import: read & check 1,000 orders', async () => { oiPreview(); }, 5000);
  await time('order import: save 1,000 orders', async () => { await oiImport(); }, 20000);
  await time('dashboard after the changes', async () => go('dashboard'), 1500);
  await time('Excel export of all 160,000 orders', async () => { OF.st = 'all'; OF.r = 'all'; await exportOrders('xlsx'); }, 60000);
  const x = fs.readdirSync(dir + '/out').find(f => f.startsWith('Orders') && f.endsWith('.xlsx'));
  console.log('        Excel file: ' + x + ' ' + (x ? Math.round(fs.statSync(dir + '/out/' + x).size / 1e6) + ' MB' : 'missing'));
  await time('backup now (compressed)', async () => api('/api/backup/now', 'POST'), 20000);
  const bk = require('child_process').execSync(`ls -la ${dir}/Documents/"STUDIO X OBM Backups"/Hourly | tail -1`).toString().trim().split(/\s+/)[4];
  console.log('        backup file: ' + Math.round(bk / 1e6) + ' MB');
  const mem = await ev(pg, () => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : 0);
  console.log('        window memory: ' + mem + ' MB');
  // restart: everything saved and quick to open again
  await pg.close();
  t = Date.now(); await app.stop(); rec('close the program (final save + backup)', Date.now() - t, 30000);
  t = Date.now();
  const app2 = await H.start(BIN, dir, 47242, ENV);
  const pg2 = await H.page(app2); await H.login(pg2);
  rec('open again and sign in', Date.now() - t, 20000);
  const n = await ev(pg2, () => ({orders:DB.orders.length, set:DB.settlements.length, packed:DB.orders.filter(o => o.status === 'packed').length}));
  H.check(n.orders === 160854 && n.packed >= 20, 'everything still there after restart: ' + JSON.stringify(n));
  H.check(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await app2.stop(); await H.done();
})();
