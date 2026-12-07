// STUDIO X OBM – order life, stock, risk warning, COD settlement & courier sheets, imports, exports, permissions.
const H = require('./h.js'); const fs = require('fs'); const { ENV, KEY } = require('./t_obm.js');
const { chromium } = require('playwright');
const BIN = process.argv[2] || './sxobm';
const ev = (pg, f, a) => pg.evaluate(f, a);
(async () => {
  const dir = H.fresh('flow'); const out = dir + '/out'; fs.mkdirSync(out, {recursive:true});
  const app = await H.start(BIN, dir, 47242, Object.assign({SXOBM_TEST_PICK:out, SXOBM_TEST_BROWSER:require('fs').readdirSync('/opt/pw-browsers').filter(d => d.startsWith('chromium_headless_shell')).map(d => '/opt/pw-browsers/' + d + '/chrome-headless-shell-linux64/chrome-headless-shell')[0] || chromium.executablePath()}, ENV));
  const pg = await H.page(app);
  await pg.setViewportSize({width:1500, height:950});
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.waitForSelector('#actKey'); await pg.fill('#actKey', KEY); await pg.click('#actBtn'); await pg.waitForSelector('#actCont'); await pg.click('#actCont');
  await H.setup(pg, 'Flow Shop');

  console.log('F1 products, courier and a new order typed in the order window');
  await ev(pg, async () => {
    DB.products.push({id:'p1', name:'Blue Dress', code:'DR1', category:'Dresses', active:true, options:[{name:'Size', values:['S','M']}], variants:[{id:'vs', attrs:{Size:'S'}, sku:'DR1-S', barcode:'111', cost:1000, price:2500, weight:0.4}, {id:'vm', attrs:{Size:'M'}, sku:'DR1-M', barcode:'222', cost:1000, price:2500, weight:0.4}], stock:{vs:10, vm:5}, dmg:{}, ret:{}});
    DB.products.push({id:'p2', name:'Cap', code:'CAP', active:true, options:[], variants:[{id:'v0', attrs:{}, sku:'CAP', cost:300, price:900}], stock:{v0:20}, dmg:{}, ret:{}});
    DB.products.push({id:'b1', name:'Dress + Cap combo', code:'CMB', bundle:true, active:true, options:[], parts:[{pid:'p1', vid:'vm', qty:1}, {pid:'p2', vid:'v0', qty:1}], variants:[{id:'v0', attrs:{}, sku:'CMB', price:3000}], stock:{}, dmg:{}, ret:{}});
    DB.couriers.push({id:'c1', name:'Test Courier', trackUrl:'https://t.example/{tracking}', active:true, rates:[{area:'Kandy', type:'*', upto:1, cost:300, charge:400, extraCost:50, extraCharge:60}, {area:'*', type:'*', upto:1, cost:350, charge:450, extraCost:50, extraCharge:60}]});
    await save();
  });
  await ev(pg, () => go('orders'));
  await pg.keyboard.press('F2'); await pg.waitForSelector('#ofPhone');
  await pg.fill('#ofPhone', '0771234567'); await pg.fill('#ofName', 'Asha Silva');
  await pg.fill('#ofA1', '12 Lake Road'); await pg.fill('#ofCity', 'Kandy');
  await pg.fill('#ofItemQ', 'Blue Dress'); await H.sleep(200); await pg.keyboard.press('Enter'); await H.sleep(150);
  await pg.fill('#ofItemQ', '222'); await pg.keyboard.press('Enter'); await H.sleep(150);   // barcode of size M
  await pg.selectOption('#ofCourier', 'c1'); await H.sleep(150);
  console.log('  items in form:', await ev(pg, () => ED.o.items.length)); await pg.click('button:has-text("Save order")'); await H.sleep(500); console.log('  toast:', await pg.$eval('#toast', e => e.textContent));
  let o = await ev(pg, () => { const o = DB.orders[0]; return {no:o.no, n:o.items.length, total:o.total, ship:o.shipFee, st:o.status, cust:DB.customers.length, w:o.weight}; });
  H.check(o.no === 'ORD-1001' && o.n === 2 && o.st === 'new' && o.cust === 1, 'order saved with 2 items, customer created (' + JSON.stringify(o) + ')');
  H.check(o.ship === 400 && o.total === 5400, 'delivery charge from the Kandy courier rate, total 5,400');

  console.log('F2 stock follows the status');
  const st = () => ev(pg, () => { const p = prod('p1'); return {hand:onHand(p, 'vs'), res:reservedQty('p1', 'vs'), av:availQty(p, 'vs'), ret:returnedQty(p, 'vs')}; });
  await ev(pg, async () => { setStatus(DB.orders[0], 'confirmed'); await save(); });
  let s = await st(); H.check(s.hand === 10 && s.res === 1 && s.av === 9, 'confirmed: reserved 1, on hand 10, available 9');
  await ev(pg, async () => { const o = DB.orders[0]; setStatus(o, 'packed'); setStatus(o, 'ready'); o.tracking = 'TR100'; o.codRef = 'COD-777'; setStatus(o, 'shipped'); await save(); });
  s = await st(); H.check(s.hand === 9 && s.res === 0 && s.av === 9, 'shipped: on hand 9, nothing reserved');
  H.check(await ev(pg, () => !!DB.orders[0].pkg && DB.orders[0].pkg.startsWith('PKG')), 'package number given when ready');
  await ev(pg, async () => { setStatus(DB.orders[0], 'failed', '', {reason:REFUSED}); setStatus(DB.orders[0], 'returning'); setStatus(DB.orders[0], 'returned'); await save(); });
  s = await st(); H.check(s.hand === 9 && s.ret === 1, 'returned parcel: 1 waiting in returned stock');
  await ev(pg, async () => { const p = prod('p1'); bump(p, 'ret', 'vs', -1); bump(p, 'stock', 'vs', 1); await save(); });
  s = await st(); H.check(s.hand === 10 && s.ret === 0, 'checked and put back: on hand 10');

  console.log('F3 red warning for a customer who refused a parcel');
  await ev(pg, () => go('orders')); await pg.keyboard.press('F2'); await pg.waitForSelector('#ofPhone');
  await pg.fill('#ofPhone', '+94 77 123 4567'); await H.sleep(200);
  const warn = await pg.$eval('#ofRisk', e => e.innerText);
  H.check(/careful/i.test(warn) && /1 refused/.test(warn), 'warning shown for the same number written differently: ' + warn.slice(0, 80).replace(/\n/g, ' '));
  H.check(await pg.$eval('#ofName', e => e.value) === 'Asha Silva' && await pg.$eval('#ofCity', e => e.value) === 'Kandy', 'name and address filled in from the customer');
  await ev(pg, () => { ED = null; closeModal(); });

  console.log('F4 bundle reserves its parts; delivered COD orders for settlement');
  await ev(pg, async () => {
    const mk = (no, items, pay) => { const o = calcOrder({id:'o' + no, no:'T-' + no, at:nowISO(), source:'Facebook', status:'new', customerId:DB.customers[0].id, cname:'Asha Silva', phone:'0771234567', addr:{line1:'x', city:'Galle'}, items, discType:'amt', discVal:0, shipFee:400, extras:[], pay, cur:'LKR', rate:1, courierId:'c1', log:[]}); DB.orders.push(o); return o; };
    const it = (pid, vid, qty, price) => ({id:uid(), pid, vid, name:prod(pid).name, vname:'', sku:'', qty, price, disc:0, cost:0, parts:prod(pid).bundle ? prod(pid).parts.map(x => Object.assign({}, x)) : undefined});
    const b = mk(1, [it('b1', 'v0', 2, 3000)], 'cod'); setStatus(b, 'confirmed');
    const a1 = mk(2, [it('p2', 'v0', 1, 900)], 'cod'); a1.codRef = 'C-A'; a1.tracking = 'TA';
    const a2 = mk(3, [it('p2', 'v0', 2, 900)], 'cod'); a2.codRef = 'C-B'; a2.tracking = 'TB';
    const a3 = mk(4, [it('p2', 'v0', 1, 900)], 'cod'); a3.tracking = 'TC';
    [a1, a2, a3].forEach(o => { setStatus(o, 'confirmed'); setStatus(o, 'shipped'); setStatus(o, 'delivered'); });
    await save();
  });
  const bres = await ev(pg, () => ({dress:reservedQty('p1', 'vm'), cap:reservedQty('p2', 'v0'), bundleAvail:availQty(prod('b1'), 'v0'), capHand:onHand(prod('p2'), 'v0')}));
  H.check(bres.dress === 2 && bres.cap === 2, 'bundle ×2 reserves 2 dresses and 2 caps');
  const dressM = await ev(pg, () => availQty(prod('p1'), 'vm'));
  H.check(bres.capHand === 16 && bres.bundleAvail === Math.min(dressM, 14), 'bundle availability = smallest part available: ' + JSON.stringify(bres) + ' dress M ' + dressM);

  console.log('F5 COD sheet from the courier → settlement with paid / short / unknown / not received');
  const sheet = await ev(pg, () => api('/api/sheet/save', 'POST', {filename:'courier-cod', format:'xlsx', noOpen:true, sheets:[{name:'COD', num:[false,false,true,true], rows:[['Waybill','COD Ref','COD Amount','Delivery Fee'],['TA','C-A','1300','350'],['TB','C-B','2000','350'],['ZZ9','C-ZZZ','1500','0']]}]}));
  H.check(fs.existsSync(sheet.path), 'Excel file written: ' + sheet.path.split('/').pop());
  await ev(pg, () => go('cod'));
  const fc = pg.waitForEvent('filechooser');
  await pg.click('button:has-text("Import COD sheet")');
  (await fc).setFiles(sheet.path);
  await pg.waitForSelector('#im_code'); await H.sleep(200);
  const guess = await ev(pg, () => ({code:val('im_code'), tr:val('im_tracking'), amt:val('im_amount'), fee:val('im_fee')}));
  H.check(guess.code === '1' && guess.tr === '0' && guess.amt === '2' && guess.fee === '3', 'columns guessed from the headings ' + JSON.stringify(guess));
  await pg.click('button:has-text("Next")'); await pg.waitForSelector('#sfLines'); await H.sleep(200);
  const lines = await ev(pg, () => SF.lines.map(l => l.match));
  H.check(JSON.stringify(lines) === '["paid","short","unknown"]', 'matching: paid, short paid, unknown code → ' + JSON.stringify(lines));
  const notIn = await pg.$eval('#sfLines', e => e.innerText);
  H.check(/not received yet/i.test(notIn) && notIn.includes('T-4'), 'delivered parcel missing from the sheet is listed as not received (T-4)');
  await ev(pg, () => { $('sfRecv').value = '2100'; sfDraw(); });
  H.check(/difference/.test(await pg.$eval('#sfLines', e => e.innerText)), 'bank amount difference shown');
  await ev(pg, () => { saveSettlement(); }); await H.sleep(300); await ev(pg, () => dlgDone(true)); await H.sleep(500);
  const after = await ev(pg, () => ({a:orderOf('o2').status, aBal:orderBalance(orderOf('o2')), b:orderOf('o3').status, bBal:orderBalance(orderOf('o3')), ship:orderOf('o2').shipCost, sets:DB.settlements.length, probs:codProblems().map(x => x.kind)}));
  H.check(after.a === 'settled' && after.aBal === 0 && after.ship === 350, 'paid order is settled, courier fee saved on the order');
  H.check(after.b === 'delivered' && after.bBal === 200, 'short-paid order stays delivered with 200 still due');
  H.check(after.probs.includes('Short paid') && after.probs.includes('Unknown code') && after.probs.includes('Bank amount differs'), 'problems listed: ' + after.probs.join(', '));
  await ev(pg, async () => { const s = DB.settlements[0]; DB.payments.filter(p => p.settlementId === s.id && !p.void).forEach(p => { p.void = true; }); DB.settlements = []; setStatus(orderOf('o2'), 'delivered'); await save(); });

  console.log('F6 courier delivery-status sheet');
  await ev(pg, async () => { const o = orderOf('o1'); setStatus(o, 'shipped'); o.tracking = 'TBUNDLE'; await save(); });
  const sh2 = await ev(pg, () => api('/api/sheet/save', 'POST', {filename:'status', format:'csv', noOpen:true, sheets:[{name:'s', rows:[['Tracking No','Status','Remark'],['TBUNDLE','Delivered',''],['TC','Return to sender – completed','Customer refused'],['NOPE','Delivered','']]}]}));
  await ev(pg, () => go('couriers'));
  const fc2 = pg.waitForEvent('filechooser');
  await pg.click('button:has-text("Import delivery statuses")'); (await fc2).setFiles(sh2.path);
  await pg.waitForSelector('#im_status'); await pg.click('button:has-text("Next")'); await pg.waitForSelector('#smw0');
  const mapped = await ev(pg, () => IMP.words.map((w, i) => w + '=' + val('smw' + i)));
  H.check(mapped.join(',') === 'Delivered=delivered,Return to sender – completed=returned', 'status words understood: ' + mapped.join(', '));
  await pg.click('button:has-text("Next")'); await pg.waitForSelector('button:has-text("Update")');
  await pg.click('button:has-text("Update")'); await H.sleep(500);
  const st2 = await ev(pg, () => ({b:orderOf('o1').status, c:orderOf('o4').status, why:orderOf('o4').rtoReason}));
  H.check(st2.b === 'delivered' && st2.c === 'returned' && st2.why === 'Customer refused the parcel', 'orders updated from the sheet ' + JSON.stringify(st2));

  console.log('F7 import orders from a CSV');
  const csv = await ev(pg, () => api('/api/sheet/save', 'POST', {filename:'orders', format:'csv', noOpen:true, sheets:[{name:'o', rows:[['Order ID','Customer Name','Phone','Address','City','Product','Qty','Price','Payment'],
    ['A1','Ravi Kumar','0711112222','5 Hill St','Badulla','DR1-S','1','2400','COD'],['A1','Ravi Kumar','0711112222','5 Hill St','Badulla','Cap','2','',''],['A2','Mala','0723334444','8 Sea Rd','Galle','Brand new thing','1','999','Bank transfer']]}]}));
  await ev(pg, () => importOrders());
  const fc3 = pg.waitForEvent('filechooser');
  await pg.click('button:has-text("Choose file")'); (await fc3).setFiles(csv.path);
  await pg.waitForSelector('#oi_phone'); await pg.click('button:has-text("Next")'); await pg.waitForSelector('button:has-text("Import 2 orders")');
  await pg.click('button:has-text("Import 2 orders")'); await H.sleep(500);
  const imp = await ev(pg, () => { const a = DB.orders.find(o => o.importRef === 'A1'), b = DB.orders.find(o => o.importRef === 'A2'); return {an:a.items.length, ap:a.items[0].price, cap:a.items[1].price, apay:a.pay, bpay:b.pay, newProd:!!DB.products.find(p => p.name === 'Brand new thing'), cust:DB.customers.length}; });
  H.check(imp.an === 2 && imp.ap === 2400 && imp.cap === 900 && imp.apay === 'cod' && imp.bpay === 'bank', 'two rows became one order, prices and payment read ' + JSON.stringify(imp));
  H.check(imp.newProd && imp.cust === 3, 'unknown product added, customers created');

  console.log('F8 exports: Excel, CSV and PDF');
  const x = await ev(pg, async () => { TABS.reports = 'pl'; RF.r = 'all'; go('reports'); const r = await api('/api/sheet/save', 'POST', {filename:'check', noOpen:true, sheets:[{name:'S', num:[false, true], rows:[['A','B'],['x','12.5']]}]}); return r.path; });
  const back = await ev(pg, async p => { const b = await (await fetch('/api/sheet/parse?name=x.xlsx', {method:'POST', headers:{'X-Token':window.POS_TOKEN}, body:await (await fetch('data:application/octet-stream;base64,' + p)).blob()})).json(); return b; }, fs.readFileSync(x).toString('base64'));
  H.check(back.sheets && back.sheets[0].rows[1][1] === '12.5', 'Excel file reads back the same');
  await ev(pg, () => reportExport('xlsx')); await H.sleep(800);
  await ev(pg, () => reportExport('pdf')); await H.sleep(6000);
  const files = fs.readdirSync(out);
  H.check(files.some(f => /^Profit & loss.*\.xlsx$/.test(f)), 'report saved as Excel');
  H.check(files.some(f => /^Profit & loss.*\.pdf$/.test(f) && fs.statSync(out + '/' + f).size > 2000), 'report saved as PDF');
  await ev(pg, () => docPDF(labelsHTML([orderOf('o1')], 't100x150'), 'Label test')); await H.sleep(5000);
  H.check(fs.readdirSync(out).some(f => f === 'Label test.pdf'), 'shipping label saved as PDF');

  console.log('F9 multi-currency and customer return');
  await ev(pg, async () => {
    DB.settings.currencies = [{code:'USD', sym:'$', rate:300}];
    const o = calcOrder({id:'ousd', no:'T-USD', at:nowISO(), source:'Website', status:'new', customerId:DB.customers[0].id, cname:'Asha Silva', phone:'0771234567', addr:{line1:'x', city:'Kandy'}, items:[{id:'i', pid:'p2', vid:'v0', name:'Cap', qty:2, price:10, disc:0, cost:300}], discType:'amt', discVal:0, shipFee:5, extras:[], pay:'online', cur:'USD', curSym:'$', rate:300, courierId:'c1', log:[]});
    DB.orders.push(o); setStatus(o, 'confirmed'); setStatus(o, 'shipped'); setStatus(o, 'delivered'); o.deliveredAt = todayStr();
    DB.payments.push({id:'pu', no:'PAY-X', at:nowISO(), orderId:'ousd', m:'online', amt:25, ref:''});
    await save();
  });
  const usd = await ev(pg, () => ({t:orderOf('ousd').total, base:base(orderOf('ousd'), orderOf('ousd').total), money:omoney(orderOf('ousd'), 25), bal:orderBalance(orderOf('ousd'))}));
  H.check(usd.t === 25 && usd.base === 7500 && usd.money === '$ 25.00' && usd.bal === 0, 'USD order: $25 = Rs. 7,500 in reports');
  const capBefore = await ev(pg, () => onHand(prod('p2'), 'v0'));
  await ev(pg, () => { orderView('ousd'); returnForm('ousd'); }); await pg.fill('#rf0', '1'); await ev(pg, () => rfTotal('ousd'));
  H.check(await pg.$eval('#rfAmt', e => e.value) === '10', 'refund suggested for 1 cap ($10)');
  await pg.click('button:has-text("Save return")'); await H.sleep(400);
  const ret = await ev(pg, () => ({hand:onHand(prod('p2'), 'v0'), bal:orderBalance(orderOf('ousd')), rq:orderOf('ousd').items[0].retQty}));
  H.check(ret.hand === capBefore + 1 && ret.rq === 1 && ret.bal === 10, 'return: cap back in stock, $10 refunded ' + JSON.stringify(ret));

  console.log('F10 a Sub User sees only what they may');
  await ev(pg, async () => { const h = await hashPw('sub123'); DB.users.push(Object.assign({id:'u2', username:'packer', name:'Packer', role:'sub', perms:roleDefaults('sub'), active:true}, h)); await save(); });
  await ev(pg, () => logout()); await H.login(pg, 'packer', 'sub123');
  const nav = await ev(pg, () => [...document.querySelectorAll('#nav button')].map(b => b.dataset.view));
  H.check(!nav.includes('cod') && !nav.includes('reports') && !nav.includes('expenses') && nav.includes('orders'), 'Sub User menu: ' + nav.join(', '));
  await ev(pg, () => orderView('o2'));
  const costShown = await pg.$eval('#modalBox', e => /Gross profit|Courier charges/.test(e.innerText));
  H.check(!costShown, 'Sub User does not see costs or profit on an order');

  H.check(!errs.length, 'no page errors' + (errs.length ? ': ' + [...new Set(errs)].join(' | ') : ''));
  await pg.close(); await app.stop(); await H.done();
})();
