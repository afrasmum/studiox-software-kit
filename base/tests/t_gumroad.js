const H = require('./h.js'); const fs = require('fs'); const { spawn } = require('child_process');
const G = 'http://127.0.0.1:47299';
const env = (m, extra) => Object.assign({ SXOBM_TEST_MACHINE: m, SXOBM_TEST_GUMROAD: G + '/v2/licenses/verify', SXOBM_TEST_GUMROAD_MAIN: 'main1', SXOBM_TEST_GUMROAD_UPGRADE: 'up1', SXOBM_LAN_PORT: '47243' }, extra || {});
const KEY = 'AAAA1111-BBBB2222-CCCC3333-DDDD4444', REF = 'EEEE1111-BBBB2222-CCCC3333-DDDD4444', UP = 'FFFF1111-BBBB2222-CCCC3333-DDDD4444';
const post = (p, o) => fetch(G + p, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(o)}).then(r => r.json());
let fake;
const startFake = async () => { fake = spawn('node', ['fakegumroad.js'], {stdio:'ignore'}); await H.sleep(500); };
async function activate(pg, key){ await pg.fill('#actKey', key); await pg.click('#actBtn'); await H.sleep(1500); return (await pg.textContent('#actErr').catch(() => '')) || (await pg.$('#actCont') ? 'OK' : '?'); }
(async () => {
  await startFake();
  console.log('GR1 activation screen with Gumroad keys');
  const d1 = H.fresh('gr1');
  let app = await H.start('./sxobm', d1, 47242, env('pc-one', {SXOBM_TEST_GUMROAD_FAST: '1'})); let pg = await H.page(app);
  await pg.waitForSelector('#actKey');
  H.check((await pg.textContent('#login')).includes('Bought on Gumroad?'), 'screen explains Gumroad keys');
  let r = await activate(pg, '1234ABCD-1234ABCD-1234ABCD-1234ABCD');
  H.check(/does not exist/.test(r), 'unknown key refused: ' + r);
  r = await activate(pg, REF);
  H.check(/refunded/.test(r), 'refunded purchase refused: ' + r);
  r = await activate(pg, UP);
  H.check(/multi-computer upgrade/.test(r), 'upgrade key on the wrong screen explained: ' + r);
  r = await activate(pg, KEY);
  H.check(r === 'OK', 'real key activates: ' + r);
  await pg.click('#actCont'); await H.setup(pg, 'Gumroad Shop');
  await pg.evaluate(() => go('about')); await H.sleep(300);
  H.check((await pg.textContent('#main')).includes('Bought on Gumroad'), 'About shows the Gumroad licence');
  let st = await (await fetch(G + '/state')).json();
  H.check(st[KEY].uses === 1, 'Gumroad counted 1 activation');

  console.log('GR2 multi-computer upgrade bought on Gumroad');
  await pg.evaluate(() => { TABS.settings = 'multi'; go('settings'); }); await pg.waitForSelector('#upKey');
  await pg.fill('#upKey', UP); await pg.click('#upBtn'); await pg.waitForSelector('#lanShare', {state:'attached', timeout:10000});
  H.check((await pg.textContent('#lanBox')).includes('3 extra computers'), 'upgrade gives 3 tills (from the variant "(3 tills)")');

  console.log('GR3 same key on a 2nd computer works, a 3rd is refused, re-entering on the same computer is free');
  const d2 = H.fresh('gr2'), d3 = H.fresh('gr3');
  const a2 = await H.start('./sxobm', d2, 47262, env('pc-two')); const p2 = await H.page(a2); await p2.waitForSelector('#actKey');
  H.check(await activate(p2, KEY) === 'OK', 'second computer activates');
  const a3 = await H.start('./sxobm', d3, 47252, env('pc-three')); const p3 = await H.page(a3); await p3.waitForSelector('#actKey');
  r = await activate(p3, KEY);
  H.check(/already been activated on 2 computers/.test(r), 'third computer refused: ' + r);
  r = await p2.evaluate(async k => { try { await api('/api/activate', 'POST', {key:k}); return 'ok'; } catch(e){ return e.message; } }, KEY);
  st = await (await fetch(G + '/state')).json();
  H.check(r === 'ok' && st[KEY].uses === 2, 'same computer again does not use up an activation (uses ' + st[KEY].uses + ')');
  await a3.stop();

  console.log('GR4 licence files copied to another computer do not work there');
  await a2.stop();
  fs.mkdirSync(d3, {recursive:true}); fs.copyFileSync(d2 + '/config.json', d3 + '/config.json');
  const a4 = await H.start('./sxobm', d3, 47252, env('pc-three')); const p4 = await H.page(a4);
  H.check(!!(await p4.waitForSelector('#actKey', {timeout:10000}).catch(() => null)), 'copied config asks for activation');
  await a4.stop();

  console.log('GR5 no internet: activation explains, an activated computer keeps working');
  fake.kill(); await H.sleep(300);
  const a5 = await H.start('./sxobm', H.fresh('gr5'), 47252, env('pc-five')); const p5 = await H.page(a5); await p5.waitForSelector('#actKey');
  r = await activate(p5, KEY);
  H.check(/connect this computer to the internet/.test(r), 'offline message: ' + r);
  await a5.stop();
  await H.sleep(4000);
  r = await pg.evaluate(async () => { await refreshBinfo(); return BINFO.activated; });
  H.check(r === true, 'activated computer still works while Gumroad is unreachable');

  console.log('GR6 refund after activation: the licence stops at the next check');
  await startFake();
  await post('/admin', {key: KEY, refunded: true, uses: 2});
  await H.sleep(5000);
  await pg.close(); await app.stop();
  app = await H.start('./sxobm', d1, 47242, env('pc-one')); pg = await H.page(app);
  const shown = await pg.waitForSelector('#actKey', {timeout:10000}).catch(() => null);
  H.check(!!shown && /refunded/.test(await pg.textContent('#actErr')), 'activation screen says the purchase was refunded: ' + (shown ? await pg.textContent('#actErr') : ''));
  await app.stop(); fake.kill(); await H.done();
})();
