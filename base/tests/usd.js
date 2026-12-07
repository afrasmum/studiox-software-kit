// turns the demo data into the US-dollar shop "Main Street Market" (video and cover screenshots)
module.exports = async pg => {
  const ev = (p, f) => p.evaluate(f);
  await ev(pg, async () => {
    const F = 0.01, m = v => v === undefined || v === null || v === '' ? v : Math.round(Number(v) * F * 100) / 100;
    const first = ['Emma','Liam','Olivia','Noah','Ava','Ethan','Sophia','Mason','Mia','Lucas','Isabella','James','Amelia','Benjamin','Harper','Daniel','Ella','Henry','Grace','Samuel','Chloe','David','Zoe','Ryan'];
    const last = ['Johnson','Smith','Brown','Garcia','Miller','Davis','Wilson','Taylor','Clark','Lewis','Walker','Hall','Young','King','Lopez','Scott'];
    const cities = [['Springfield','IL'],['Riverside','CA'],['Fairview','TX'],['Lakewood','OH'],['Franklin','TN'],['Greenville','SC'],['Madison','WI'],['Georgetown','KY'],['Salem','OR'],['Bristol','CT'],['Clinton','NY'],['Oxford','MS'],['Arlington','VA'],['Dover','DE']];
    const streets = ['Main Street','Oak Avenue','Maple Drive','Cedar Lane','Elm Street','Park Road','Lake Street','Hill Road','Pine Street','River Road'];
    const byOld = {};
    DB.customers.forEach((c, i) => {
      const [city, st] = cities[i % cities.length];
      c.name = first[i % first.length] + ' ' + last[(i * 7 + 3) % last.length];
      c.phone = '(555) ' + (200 + i * 13 % 700) + '-' + String(1000 + (i * 397) % 9000).padStart(4, '0');
      c.addresses.forEach(a => { a.line1 = (12 + i * 17 % 880) + ' ' + streets[i % streets.length]; a.city = city; a.district = st; a.postcode = String(10000 + i * 731 % 89999); a.label = 'Home'; });
      if (c.fb) c.fb = c.name.toLowerCase().replace(/\s+/g, '.'); if (c.ig) c.ig = c.name.toLowerCase().replace(/\s+/g, '_');
      byOld[c.id] = c;
    });
    DB.orders.forEach(o => {
      const c = byOld[o.customerId]; if (c){ o.cname = c.name; o.phone = c.phone; o.addr = Object.assign({}, c.addresses[0]); }
      o.items.forEach(i => { i.price = m(i.price); i.total = m(i.total); i.cost = m(i.cost); i.disc = m(i.disc) || 0; });
      ['subtotal','disc','discVal','shipFee','total','shipCost','codFee','rtoCost','codAmt','retValue','retCost'].forEach(k => { if (o[k] !== undefined) o[k] = m(o[k]); });
      (o.extras || []).forEach(e => e.amt = m(e.amt)); o.cur = 'USD';
    });
    DB.payments.forEach(p => { p.amt = m(p.amt); if (p.fee) p.fee = m(p.fee); });
    DB.settlements.forEach(s => { s.lines.forEach(l => { ['collected','fee','expected'].forEach(k => l[k] = m(l[k])); }); ['expected','collected','fees','net','received'].forEach(k => { if (s[k] !== undefined) s[k] = m(s[k]); }); });
    DB.products.forEach(p => { p.variants.forEach(v => { v.cost = m(v.cost); v.price = m(v.price); if (v.wholesale) v.wholesale = m(v.wholesale); });
      p.name = p.name.replace('Batik Sarong', 'Beach Sarong'); if (p.brand === 'Kandy Craft') p.brand = 'Craft House'; if (p.brand === 'Pettah Leather') p.brand = 'City Leather'; p.description = p.description.replace('Save Rs. 500', 'Save $5'); });
    DB.orders.forEach(o => o.items.forEach(i => { i.name = i.name.replace('Batik Sarong', 'Beach Sarong'); }));
    DB.couriers.forEach(c => c.rates.forEach(r => ['cost','charge','extraCost','extraCharge'].forEach(k => r[k] = m(r[k]))));
    DB.expenses.forEach(e => e.amount = m(e.amount));
    DB.purchases.forEach(p => { p.items.forEach(i => i.cost = m(i.cost)); p.total = m(p.total); });
    DB.supplierPayments.forEach(p => p.amount = m(p.amount));
    ['Northside Apparel Co.','City Accessories Ltd','Craft House Wholesale'].forEach((n, i) => { if (DB.suppliers[i]) DB.suppliers[i].name = n; });
    Object.assign(DB.settings, {currency:'$', currencyCode:'USD', phoneCC:'1', defaultShipFee:4, address:'25 Main Street, Springfield', phone:'(555) 010-2030', email:'hello@mainstreetmarket.example', website:'mainstreetmarket.example'});
    resetResv(); await save();
  });
};
