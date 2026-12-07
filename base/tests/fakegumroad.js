// A stand-in for api.gumroad.com/v2/licenses/verify (tests only). Control: POST /admin {key, refunded, enabled}
const http = require('http'); const qs = require('querystring');
const K = {
  'AAAA1111-BBBB2222-CCCC3333-DDDD4444': {product:'main1', uses:0, refunded:false, email:'shop@example.com', variants:'', enabled:true},
  'EEEE1111-BBBB2222-CCCC3333-DDDD4444': {product:'main1', uses:0, refunded:true, email:'r@example.com', variants:'', enabled:true},
  'FFFF1111-BBBB2222-CCCC3333-DDDD4444': {product:'up1', uses:0, refunded:false, email:'shop@example.com', variants:'(3 tills)', enabled:true},
};
http.createServer((req, res) => { let body = ''; req.on('data', c => body += c); req.on('end', () => {
  const f = req.headers['content-type'] && req.headers['content-type'].includes('json') ? JSON.parse(body || '{}') : qs.parse(body);
  const out = (code, o) => { res.writeHead(code, {'Content-Type':'application/json'}); res.end(JSON.stringify(o)); };
  if (req.url === '/admin'){ Object.assign(K[f.key], f); delete K[f.key].key; return out(200, K[f.key]); }
  if (req.url === '/state') return out(200, K);
  const k = K[f.license_key];
  if (!k || k.product !== f.product_id) return out(404, {success:false, message:'That license does not exist for the provided product.'});
  if (!k.enabled) return out(404, {success:false, message:'This license key has been disabled.'});
  if (f.increment_uses_count !== 'false') k.uses++;
  out(200, {success:true, uses:k.uses, purchase:{sale_id:'s1', email:k.email, refunded:k.refunded, chargebacked:false, disputed:false, dispute_won:false, variants:k.variants, test:false}});
}); }).listen(47299, () => console.log('fake gumroad on 47299'));
