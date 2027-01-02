// P-011 (Ops - Design 23 Dec 16:55, Brian approved 16:45; claude/design/panel-home-2312/panel-business.jpg): /panel/business, admin only.
// Every figure shows its own date, red after 8 days, a total as old as its oldest input; Company and Company documents. Replaces w444.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p011');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel/business', q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const rows = (p, sec) => p.$$eval(sec + ' .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const rpc = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  const main = async (p) => (await p.innerText('#bz-main')).replace(/\s+/g, ' ').trim(), save = async (p) => (await rpc(p, 'panel_lead_save')).pop(), row = (p, n) => p.locator('#bz-main .hm-r', { hasText: n }).first(), sec = (p, n) => p.locator('.pl-s', { has: p.locator('h3', { hasText: n }) });
  const small = (p) => p.evaluate(() => [...document.querySelectorAll('#bz-main button, #bz-main a, #bz-main input')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return r.height < 44 ? (e.innerText || e.id) + ' ' + Math.round(r.height) : null; }).filter(Boolean));
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };

  const txt = (p, s) => p.$$eval(s, (e) => e.map((x) => x.innerText.replace(/\s+/g, ' ').trim())), kl = (ago) => new Date(Date.now() + 8 * 36e5 - ago * 864e5), D = (ago) => kl(ago).getUTCDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][kl(ago).getUTCMonth()], day = (ago) => kl(ago).toISOString().slice(0, 10);
  const redo = (p, f, a) => p.evaluate(([s, a]) => { new Function('feed', 'd', 'a', s)(bzData.feed, bzData, a); bzRender(); }, [f, a]);
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(theme + ' ' + w + ': tiles, banks, goals, payroll, owed, company, documents; 14 px, 4.5:1, no sideways scroll', async () => {
    const { ctx, p } = await panel(theme, w), tag = theme + '-' + w; assert.equal(await at(p), '/panel/business');
    assert.deepEqual(await txt(p, '.bz-tile'), ['Cash ' + D(12) + ' RM38,200', 'Monthly burn ' + D(5) + ' RM9,400', 'Runway ' + D(12) + ' 4.1 months', 'Runway with Lock Savings ' + D(12) + ' 6.2 months']);
    assert.deepEqual(await txt(p, '.bz-goal'), ['Monthly active users Live 212 of 500', 'Paid partners Live 1 of 5', 'Revenue this month Live RM200']);
    assert.deepEqual(await txt(p, '.bz-sec h2'), ['Where the cash is', 'Goals', 'Countries', 'Payroll and dues', 'Owed to you', 'Company', 'Company documents']);
    const all = await main(p); for (const s of ['Maybank RM31,900 Estimate ' + D(12), 'Airwallex RM6,300 ' + D(7), 'People 4 Payroll a month RM7,200 Next pay day Tue 5 Jan EPF, SOCSO, EIS and PCB due Fri 15 Jan', 'Company costs you paid RM4,150 Director’s loans RM12,000', 'Company Example Sdn. Bhd. Registration number 202601012345 Tax number C 1234567890 Employer numbers EPF 012345678 and SOCSO B1234 D-U-N-S number 12-345-6789 Incorporated 10 Dec 2026 Company secretary Example Secretaries Share capital RM3,000 Bank accounts Maybank and Airwallex']) assert.ok(all.includes(s), s);
    assert.doesNotMatch(all, /Waiting on you|Marketing|Updated|Penny|Not a link|Example Person|·/); assert.deepEqual(await txt(p, '.bz-d.bad'), [D(12), D(12), D(12), D(12)]);
    const docs = await p.$$eval('#bz-main .bz-row a', (e) => e.map((x) => [x.getAttribute('aria-label'), x.target, x.rel, x.href])); assert.equal(docs.length, 4); assert.match(docs[0][0], /^Open Certificate of incorporation/); for (const x of docs) { assert.equal(x[1], '_blank'); assert.match(x[2], /noopener/); assert.match(x[3], /^https:/); }
    assert.ok(await wide(p)); assert.deepEqual(await p.evaluate(low, '#bz-main'), []); if (w === 390) assert.deepEqual(await small(p), []);
    assert.deepEqual(await p.$$eval('#bz-main *', (e) => e.filter((x) => x.offsetParent && [...x.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) && parseFloat(getComputedStyle(x).fontSize) < 14).map((x) => x.textContent)), []); await shot(p, 'business-' + tag, 1);
    await redo(p, 'for (const f of Object.values(feed)) f.as_of = a', day(2)); assert.equal(await p.locator('.bz-d.bad').count(), 0); await shot(p, 'business-fresh-' + tag, 1); await ctx.close();
  });
  await t('red starts after 8 days; a figure off the sheet shows its date, not Live; a missing or 0 row is left out; a failed load can be tried again', async () => {
    const { ctx, p } = await panel('dark', 1440); await redo(p, 'feed.burn_monthly.as_of = a', day(8)); assert.equal(await p.locator('.bz-tile .bad').count(), 3); await redo(p, 'feed.burn_monthly.as_of = a', day(9)); assert.equal(await p.locator('.bz-tile .bad').count(), 4);
    await redo(p, 'delete feed.mau_live; d.live.paid_partners = null; d.live.revenue_mtd_myr = 0'); assert.deepEqual(await txt(p, '.bz-goal'), ['Monthly active users ' + D(14) + ' 190 of 500', 'Paid partners ' + D(7) + ' 0 of 5']);
    await redo(p, 'feed.owed_to_brian.value = "0"; feed.director_loans_total.value = ""; delete feed.company_secretary; feed.cash_airwallex.value = "0"; feed.payroll_monthly.unit = "months"; feed.company_name.value = "<b>x</b>"'); const a = await main(p); assert.doesNotMatch(a, /Owed to you|Company secretary|Airwallex RM/); assert.match(a, /Payroll a month Check the sheet/); assert.match(a, /Company <b>x<\/b>/);
    await redo(p, 'd.feed = {}; d.live = {}'); await p.waitForSelector('#bc-list .bc-r'); assert.match(await main(p), /^No business numbers yet Countries /); assert.equal(await p.$$eval('#bz-main h2', (e) => e.length), 1);   // P-028: Countries has its own numbers
    await p.evaluate(() => { window.__r = db.rpc; db.rpc = () => Promise.resolve({ error: { message: 'x' } }); return bzLoad(); }); assert.match(await main(p), /couldn’t load the business numbers/i); await p.evaluate(() => { db.rpc = window.__r; }); await p.click('#bz-retry'); await p.waitForTimeout(500); assert.match(await main(p), /RM38,200/); await ctx.close();
    const z = await panel('dark', 1440, '/panel/business', '&as=staff'); assert.equal(await z.p.locator('.bz-tile').count(), 0); await z.ctx.close();
  });
  await t('one line to the finance sheet, only when the server gives a Google sheet', async () => {
    const { ctx, p } = await panel('light', 1440, '/panel/business'), l = p.locator('.bz-sh a'); assert.equal(await l.innerText(), 'Change these in the finance sheet'); assert.equal(await l.getAttribute('href'), 'https://docs.google.com/spreadsheets/d/x/edit'); assert.equal(await l.getAttribute('target'), '_blank');
    await p.evaluate(() => { bzData.sheet_url = 'javascript:alert(1)'; bzRender(); }); assert.equal(await l.count(), 0); await p.evaluate(() => { delete bzData.sheet_url; bzRender(); }); assert.equal(await l.count(), 0); await ctx.close();
  });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
