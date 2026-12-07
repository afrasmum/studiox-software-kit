// STUDIO X OBM – walk through every screen and window with demo data; no page errors allowed.
const H = require('./h.js'); const fs = require('fs'); const { execSync } = require('child_process');
const BIN = process.argv[2] || './sxobm';
const ev = (pg, f, a) => pg.evaluate(f, a);
const PUB = execSync('./testkey/tk pub').toString().trim();
const KEY = execSync('./testkey/tk key BHA9-RX9M-A819 0').toString().trim();
const ENV = {SXOBM_TEST_PUBKEY:PUB, SXOBM_TEST_MACHINE:'test-machine-1'};
module.exports = {ENV, KEY};
if (require.main !== module) return;
(async () => {
  const dir = H.fresh('obm');
  fs.mkdirSync(dir + '/out', {recursive:true});
  const app = await H.start(BIN, dir, 47242, Object.assign({SXOBM_TEST_PICK:dir + '/out'}, ENV));
  const pg = await H.page(app);
  await pg.setViewportSize({width:1500, height:950});
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await pg.waitForSelector('#actKey');
  await pg.fill('#actKey', KEY); await pg.click('#actBtn'); await pg.waitForSelector('#actCont'); await pg.click('#actCont');
  await H.setup(pg, 'Lotus Lane Online');
  const t0 = Date.now();
  await ev(pg, () => loadDemo()); await H.sleep(800);
  console.log('demo data in', Date.now() - t0, 'ms:', await ev(pg, () => KEYS.map(k => k + ' ' + (Array.isArray(DB[k]) ? DB[k].length : '')).filter(x => !x.endsWith(' ')).join(', ')));
  const shot = async n => { await pg.screenshot({path:dir + '/' + n + '.png'}); };
  for (const v of ['dashboard','orders','customers','products','couriers','cod','suppliers','expenses','reports','settings','about']){ await ev(pg, v => go(v), v); await H.sleep(200); await shot('p-' + v); }
  for (const [page, tabs] of [['products',['list','stock','back','moves']], ['couriers',['list','pickups','perf']], ['cod',['out','sets','pays','daily','issues']], ['suppliers',['list','purch','pays']],
    ['settings',['shop','orders','cur','msgs','print','backup','users','multi','log','update','account']]]){
    for (const t of tabs){ await ev(pg, ([p, t]) => { TABS[p] = t; go(p); }, [page, t]); await H.sleep(150); await shot('t-' + page + '-' + t); }
  }
  for (const r of ['sales','pl','products','delivery','couriers','cod','customers','stock','expenses']){ await ev(pg, r => { TABS.reports = r; RF.r = 'all'; go('reports'); }, r); await H.sleep(150); await shot('r-' + r); }
  for (const st of ['open','new','pending','topack','toship','transit','failed','delivered','settled','returned','hold','cancelled','all']){ await ev(pg, st => { OF.st = st; go('orders'); }, st); await H.sleep(80); }
  // windows
  const ids = await ev(pg, () => ({o:DB.orders.find(o => o.status === 'shipped').id, d:DB.orders.find(o => o.status === 'delivered').id, r:DB.orders.find(o => o.status === 'returned').id, c:DB.customers[0].id, p:DB.products[0].id, b:DB.products.find(p => p.bundle).id, s:DB.settlements[0].id, cr:DB.couriers[0].id}));
  const win = async (name, f, a) => { await ev(pg, f, a); await H.sleep(250); await shot('w-' + name); await ev(pg, () => { closeModal2(); closeModal(); }); };
  await win('order-form', () => orderForm());
  await win('order-view', id => orderView(id), ids.o);
  await win('order-delivered', id => orderView(id), ids.d);
  await win('order-returned', id => orderView(id), ids.r);
  await win('order-edit', id => orderForm(id), ids.d);
  await win('msg', id => { orderView(id); msgBox(id); }, ids.o);
  for (const k of ['invoice','receipt','slip','label']) await win('doc-' + k, ([k, id]) => orderDocs(k, [id]), [k, ids.o]);
  await win('labels-many', () => { DB.settings.label.size = 't100x150'; orderDocs('label', DB.orders.slice(0, 5).map(o => o.id)); });
  await win('ship', id => { orderView(id); shipForm(id); }, ids.o);
  await win('pay', id => { orderView(id); payForm(id); }, ids.d);
  await win('return', id => { orderView(id); returnForm(id); }, ids.d);
  await win('status-failed', id => { orderView(id); changeStatus([id], 'failed'); }, ids.o);
  await win('status-shipped', id => { orderView(id); changeStatus([id], 'shipped'); }, ids.o);
  await win('cust-view', id => custView(id), ids.c);
  await win('cust-form', id => custForm(id), ids.c);
  await win('prod-view', id => productView(id), ids.p);
  await win('prod-form', id => productForm(id), ids.p);
  await win('bundle-form', id => productForm(id), ids.b);
  await win('prod-new', () => productForm());
  await win('adjust', id => { productView(id); adjustForm(id); }, ids.p);
  await win('courier-form', id => courierForm(id), ids.cr);
  await win('settle-view', id => settlementView(id), ids.s);
  await win('settle-form', id => settlementForm(null, id), ids.cr);
  await win('settle-add', id => { settlementForm(null, id); sfAddOutstanding(); }, ids.cr);
  await win('pickup', () => newPickup(DB.orders.filter(o => o.status === 'confirmed' || o.status === 'packed').slice(0, 3).map(o => o.id)));
  await win('purchase', () => purchaseForm());
  await win('expense', () => expenseForm());
  await win('import', () => importOrders());
  await win('bulk', () => { go('orders'); DB.orders.slice(0, 3).forEach(o => OF.sel.add(o.id)); refresh(); bulkStatus(); });
  await ev(pg, () => { OF.sel.clear(); });
  for (const k of ['label','invoice','receipt','slip']) await win('test-' + k, k => testDocs(k), k);
  console.log('windows done');
  H.check(!errs.length, 'no page errors' + (errs.length ? ':\n   ' + [...new Set(errs)].join('\n   ') : ''));
  await pg.close(); await app.stop(); await H.done();
})();
