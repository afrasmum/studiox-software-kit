// Makes a very large STUDIO X OBM data file: node genbig.js <dir> <years> <ordersPerDay>
const fs = require('fs');
const dir = process.argv[2], years = +(process.argv[3] || 3), perDay = +(process.argv[4] || 180);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];
const pad = (n, l) => String(n).padStart(l || 2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };
let idn = 0; const uid = () => (++idn).toString(36) + 'x' + Math.floor(rnd() * 1e9).toString(36);
const r2 = n => Math.round(n * 100) / 100;
const D = {settings:{shopName:'Big Test Store', currency:'Rs.', currencyCode:'LKR', phoneCC:'94', orderPrefix:'ORD', orderStart:1001, counters:{}, codeCounter:1, sources:['WhatsApp','Facebook','Instagram','TikTok','Phone call','Website'], defaultSource:'WhatsApp', defaultPay:'cod', defaultShipFee:400, settleDays:10, label:{size:'a4-4', showItems:true, showFrom:true, showNote:true, barcode:'pkg'}, legalAccepted:{version:'1.0', at:'2026-01-01T00:00:00', by:'admin'}},
  users:[], auth:{}, log:[], customers:[], products:[], moves:[], suppliers:[], purchases:[], supplierPayments:[], orders:[], payments:[], couriers:[], pickups:[], settlements:[], expenses:[]};
// couriers
for (let i = 0; i < 6; i++) D.couriers.push({id:'c' + i, name:['SpeedPost Express','Island Courier','QuickDrop','Metro Parcel','Lanka Line','Rapid Ride'][i], trackUrl:'https://t.example/{tracking}', active:true, rates:[{area:'*', type:'*', upto:1, cost:350, charge:400, extraCost:80, extraCharge:100}]});
// products: 2,000 products, many with sizes & colours
const cats = ['T-shirts','Shirts','Dresses','Bags','Shoes','Accessories','Jewellery','Kids','Phone covers','Beauty','Home','Toys'];
const sizes = ['S','M','L','XL'], cols = ['Black','White','Blue','Red','Green'];
let code = 1;
for (let i = 0; i < 2000; i++){
  const c = 'SKU' + pad(code++, 5), cost = Math.round(200 + rnd() * 4000), price = Math.round(cost * (1.6 + rnd()));
  const kind = rnd();
  const opts = kind < 0.4 ? [{name:'Colour', values:cols.slice(0, 2 + Math.floor(rnd() * 3))}, {name:'Size', values:sizes}] : kind < 0.6 ? [{name:'Size', values:sizes}] : [];
  let combos = [{}]; opts.forEach(o => { const n = []; combos.forEach(cb => o.values.forEach(v => n.push(Object.assign({}, cb, {[o.name]:v})))); combos = n; });
  const p = {id:'p' + i, name:pick(['Cotton','Linen','Classic','Summer','Premium','Basic','Floral','Denim','Silk','Kids']) + ' ' + pick(['T-shirt','Shirt','Dress','Bag','Wallet','Cap','Sandal','Earrings','Hoodie','Cover','Scarf','Mug']) + ' ' + (i + 1),
    code:c, category:pick(cats), brand:pick(['','Lotus','Urban','Kandy Craft','Ocean']), description:'', image:'', supplierId:'s' + (i % 40), active:rnd() > 0.05, options:opts,
    variants:combos.map((a, k) => ({id:Object.keys(a).length ? 'v' + k : 'v0', attrs:a, sku:combos.length > 1 ? c + '-' + (k + 1) : c, barcode:String(4790000000000 + i * 100 + k), cost, price, weight:r2(0.1 + rnd() * 0.8)})),
    stock:{}, dmg:{}, ret:{}, createdAt:day(years * 365)};
  p.variants.forEach(v => { p.stock[v.id] = Math.floor(rnd() * 60); if (rnd() < 0.03) p.ret[v.id] = 1; if (rnd() < 0.02) p.dmg[v.id] = 1; });
  D.products.push(p);
}
D.settings.codeCounter = code;
for (let i = 0; i < 40; i++) D.suppliers.push({id:'s' + i, name:'Supplier ' + (i + 1), phone:'011' + (2000000 + i), opening:0, createdAt:day(1000)});
// customers
const first = ['Nimali','Kasun','Dilani','Tharindu','Sachini','Ruwan','Ishara','Chamari','Nuwan','Hiruni','Malith','Anjali','Pradeep','Sanduni','Dinesh','Kavindi','Shehan','Madhavi','Lahiru','Gayani','Fathima','Arjun','Priya','Mohamed'];
const last = ['Perera','Silva','Fernando','Jayasinghe','Bandara','Wickramasinghe','Rathnayake','Herath','Dissanayake','Gunawardena','Kumara','Nazeer','Sivakumar'];
const cities = [['Colombo 05','Colombo'],['Nugegoda','Colombo'],['Kandy','Kandy'],['Galle','Galle'],['Kurunegala','Kurunegala'],['Negombo','Gampaha'],['Matara','Matara'],['Jaffna','Jaffna'],['Anuradhapura','Anuradhapura'],['Ratnapura','Ratnapura'],['Badulla','Badulla']];
const NC = Math.round(perDay * 365 * years / 3.2);
for (let i = 0; i < NC; i++){ const [city, district] = pick(cities); D.customers.push({id:'u' + i, name:pick(first) + ' ' + pick(last), phone:'07' + (10000000 + i * 7 + Math.floor(rnd() * 7)), phone2:'', email:'', tags:i % 50 === 0 ? ['VIP'] : [], notes:'', instructions:'', addresses:[{id:'a' + i, label:'Home', line1:'No. ' + (1 + i % 300) + ', Main Street', line2:'', city, district, postcode:'', country:''}], createdAt:day(years * 365)}); }
// orders
let on = 1001, pay = 1, pk = 1;
const days = years * 365;
for (let d = days; d >= 0; d--){
  const n = Math.round(perDay * (0.6 + rnd() * 0.8) * (0.6 + 0.4 * (days - d) / days));
  const date = day(d);
  for (let k = 0; k < n; k++){
    const c = D.customers[Math.floor(Math.pow(rnd(), 1.4) * NC)];
    const items = [];
    const cnt = rnd() < 0.7 ? 1 : 2 + Math.floor(rnd() * 3);
    for (let j = 0; j < cnt; j++){ const p = D.products[Math.floor(Math.pow(rnd(), 2) * 2000)]; const v = pick(p.variants); items.push({id:uid(), pid:p.id, vid:v.id, name:p.name, vname:Object.values(v.attrs).join(' / '), sku:v.sku, qty:1, price:v.price, disc:0, total:v.price, cost:v.cost, weight:v.weight}); }
    const subtotal = r2(items.reduce((s, i) => s + i.total, 0)), shipFee = 400, total = subtotal + shipFee;
    const at = date + 'T' + pad(8 + Math.floor(rnd() * 14)) + ':' + pad(Math.floor(rnd() * 60)) + ':00';
    const cour = D.couriers[Math.floor(rnd() * 6)];
    const payM = rnd() < 0.8 ? 'cod' : 'bank';
    const o = {id:'o' + on, no:'ORD-' + on, at, source:pick(D.settings.sources), status:'new', customerId:c.id, cname:c.name, phone:c.phone, phone2:'', addr:Object.assign({}, c.addresses[0]), items, subtotal, discType:'amt', discVal:0, disc:0, shipFee, extras:[], total, pay:payM, cur:'LKR', rate:1, courierId:'', weight:r2(items.reduce((s, i) => s + i.weight, 0)), notes:'', instructions:'', userId:'admin', log:[{s:'new', at, by:'admin', note:''}]};
    on++;
    const L = (s, add, extra) => { const t = day(Math.max(0, d - add)); o.log.push(Object.assign({s, at:t + 'T12:00:00', by:'admin', note:''}, extra || {})); o.status = s; return t; };
    if (payM === 'bank'){ D.payments.push({id:'y' + pay, no:'PAY-' + pad(pay++, 6), at, orderId:o.id, m:'bank', amt:total, ref:'TX' + on, userId:'admin'}); }
    const r = rnd();
    if (d <= 1 && r < 0.6){ D.orders.push(o); continue; }
    if (r < 0.04){ L('cancelled', 0, {reason:'Customer did not confirm'}); o.cancelledAt = date; D.orders.push(o); continue; }
    o.confirmedAt = L('confirmed', 0);
    if (d <= 2 && r < 0.8){ D.orders.push(o); continue; }
    o.courierId = cour.id; o.shipCost = 350; o.pkg = 'PKG' + pad(pk++, 7); o.tracking = 'TR' + (10000000 + on); if (payM === 'cod') o.codRef = 'C' + (5000000 + on);
    o.shippedAt = L('shipped', 1); o.stockOut = true; o.dispatchDate = o.shippedAt;
    items.forEach(i => D.moves.push({id:uid(), at:o.shippedAt + 'T12:00:00', pid:i.pid, vid:i.vid, qty:-1, kind:'order', ref:o.no, note:'', bucket:'stock', userId:'admin'}));
    if (d <= 4 && r < 0.9){ D.orders.push(o); continue; }
    if (r > 0.92){ L('failed', 2, {reason:pick(['Customer did not answer','Customer refused the parcel'])}); o.attempts = 1; o.rtoReason = 'Customer did not answer'; L('returning', 3); o.returnedAt = L('returned', 5); o.retIn = true; o.rtoCost = 175; D.orders.push(o); continue; }
    o.deliveredAt = L('delivered', 3);
    if (payM === 'bank' || d > 12){ o.settledAt = L('settled', payM === 'bank' ? 3 : 10); }
    if (payM === 'cod' && d > 12){ o.paidBy = cour.id; o.paidWeek = Math.floor((d - 10) / 7); }
    D.orders.push(o);
  }
}
// weekly COD settlements per courier
const groups = {};
D.orders.forEach(o => { if (o.paidBy){ const k = o.paidBy + '|' + o.paidWeek; (groups[k] = groups[k] || []).push(o); } });
let sn = 1;
Object.entries(groups).forEach(([k, list]) => {
  const [cid, w] = k.split('|'); const date = day(+w * 7 + 10);
  const s = {id:'set' + sn, no:'SET-' + pad(sn++, 6), courierId:cid, date, ref:'INV-' + sn, bankRef:'', note:'', at:date + 'T15:00:00', userId:'admin', lines:[]};
  list.forEach(o => { s.lines.push({code:o.codRef, orderId:o.id, collected:o.total, fee:350, expected:o.total, match:'paid'}); D.payments.push({id:'y' + pay, no:'PAY-' + pad(pay++, 6), at:date + 'T12:00:00', orderId:o.id, m:'cod', amt:o.total, ref:s.ref, settlementId:s.id, userId:'admin'}); delete o.paidBy; delete o.paidWeek; });
  s.expected = s.collected = r2(list.reduce((a, o) => a + o.total, 0)); s.fees = 350 * list.length; s.net = s.collected - s.fees; s.received = s.net;
  D.settlements.push(s);
});
D.settings.counters = {'#order':on - 1, '#pkg':pk - 1, PAY:pay, SET:sn};
for (let d = days; d >= 0; d -= 3) D.expenses.push({id:'e' + d, no:'EXP-' + d, date:day(d), at:day(d) + 'T10:00:00', category:pick(['Advertising (Facebook / Instagram ads)','Packing materials','Rent','Salary']), amount:Math.round(2000 + rnd() * 30000), m:'bank', description:'', userId:'admin'});
for (let i = 0; i < 20000; i++) D.log.push({at:day(Math.floor(i / 20)) + 'T10:00:00', user:'admin', action:'Order status', detail:'ORD-' + (1001 + i)});
fs.mkdirSync(dir, {recursive:true});
fs.writeFileSync(dir + '/data.json', JSON.stringify(D));
const sz = fs.statSync(dir + '/data.json').size;
console.log(JSON.stringify({orders:D.orders.length, customers:D.customers.length, products:D.products.length, variants:D.products.reduce((s, p) => s + p.variants.length, 0), payments:D.payments.length, moves:D.moves.length, settlements:D.settlements.length, MB:Math.round(sz / 1e5) / 10}));
