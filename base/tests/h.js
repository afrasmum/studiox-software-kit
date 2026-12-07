// Test helpers for STUDIO X OBM
const { chromium } = require('playwright');
const { spawn, execSync } = require('child_process');
const fs = require('fs');
const SP = '/tmp/claude-0/sxobm-tests/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let browser; const PROCS = [];
process.on('exit', () => PROCS.forEach(p => { try { p.kill('SIGKILL'); } catch(e){} }));
process.on('unhandledRejection', e => { console.log('ERROR', e.message.split('\n')[0]); process.exit(1); });
async function br(){ return browser || (browser = await chromium.launch()); }
function fresh(name, tpl){ fs.mkdirSync(SP, {recursive:true}); const d = SP + 't-' + name; execSync(`rm -rf ${d} && mkdir -p ${d}`); if (tpl) execSync(`cp ${tpl}/data.json ${d}/`); return d; }
async function start(bin, dir, port, extraEnv){
  port = port || 47242;
  try { fs.unlinkSync(dir + '/instance.key'); } catch(e){}
  const log = fs.openSync(dir + '/server.log', 'a');
  const p = spawn(bin, [], { env: { ...process.env, SXOBM_DATA_DIR: dir, HOME: dir, SXOBM_PORT: String(port), ...(extraEnv || {}) }, stdio: ['ignore', log, log] });
  PROCS.push(p);
  for (let i = 0; i < 200 && !fs.existsSync(dir + '/instance.key'); i++) await sleep(50);
  await sleep(150);
  return { p, port, dir, async stop(){ p.kill('SIGTERM'); await new Promise(r => p.exitCode !== null ? r() : p.on('exit', r)); } };
}
async function page(app){
  const b = await br(); const ctx = await b.newContext(); const pg = await ctx.newPage();
  pg.on('pageerror', e => console.log('  [pageerror]', e.message));
  pg.on('dialog', d => d.dismiss());
  await pg.goto(`http://127.0.0.1:${app.port}/`);
  return pg;
}
async function setup(pg, shop){
  await pg.waitForSelector('#suShop', { timeout: 30000 });
  await pg.fill('#suShop', shop || 'Test Shop'); await pg.fill('#suName', 'Owner'); await pg.fill('#suUser', 'admin');
  await pg.fill('#suPass', 'admin123'); await pg.fill('#suPass2', 'admin123'); if (await pg.$('#suLegal')) await pg.check('#suLegal');
  await pg.click('text=Save and continue'); await pg.waitForSelector('#suGot');
  await pg.check('#suGot'); await pg.click('text=Continue'); await pg.waitForSelector('#app:not(.hidden)');
}
async function login(pg, user, pw){
  await pg.waitForSelector('#lgUser', { timeout: 60000 });
  await pg.fill('#lgUser', user || 'admin'); await pg.fill('#lgPass', pw || 'admin123'); await pg.click('#lgBtn');
  try { await pg.waitForSelector('#app:not(.hidden)', { timeout: 30000 }); }
  catch(e){ console.log('  [login failed] page says:', (await pg.evaluate(() => document.body.innerText)).slice(0, 300).replace(/\n/g, ' | ')); throw e; }
}
async function sale(pg, code, qty){
  await pg.evaluate(() => go('billing'));
  if (await pg.$('#bsOpen')){ await pg.click('button:has-text("Start the day")'); await sleep(500); }
  await pg.waitForSelector('#posQ');
  await pg.fill('#posQ', code); await pg.press('#posQ', 'Enter');
  await pg.waitForSelector('#ppQty'); await sleep(200); if (qty) await pg.fill('#ppQty', String(qty));
  await pg.press('#ppPrice', 'Enter'); await sleep(150);
  await pg.keyboard.press('F9'); await pg.waitForSelector('#payDone');
  const tot = await pg.evaluate(() => cartTotals().total);
  await pg.evaluate(t => { PAY[0].amt = String(t); renderPay(); }, tot);
  await pg.click('#payDone'); await pg.waitForSelector('#nextSale', { timeout: 15000 }).catch(() => {});
  await pg.evaluate(() => closeModal());
}
function check(cond, msg){ console.log((cond ? '  PASS ' : '  FAIL ') + msg); if (!cond) process.exitCode = 1; }
async function done(){ if (browser) await browser.close(); }
module.exports = { sale, start, page, setup, login, check, fresh, sleep, done, SP };
