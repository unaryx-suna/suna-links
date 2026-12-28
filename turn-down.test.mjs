// Panel v281 (Brian 28 Dec 17:56, Figma 4360:1128): turn down a Scan and Earn request, put it back, or delete it for good.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('turn-down');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel/campaigns', q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const rows = (p, sec) => p.$$eval(sec + ' .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const rpc = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  const main = async (p) => (await p.innerText('#cm-main')).replace(/\s+/g, ' ').trim(), save = async (p) => (await rpc(p, 'panel_lead_save')).pop(), row = (p, n) => p.locator('#cm-main .hm-r', { hasText: n }).first(), sec = (p, n) => p.locator('.pl-s', { has: p.locator('h3', { hasText: n }) });
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };
  const id = (n) => 'f1f1f1f1-0000-4000-8000-' + String(n).padStart(12, '0'), txt = async (p, s) => (await p.innerText(s)).replace(/\s+/g, ' ').trim(), Q = '&ereq=1', sent = (p, n) => p.evaluate((n) => (window.__er280 || []).filter((x) => x[0] === n).map((x) => x[1]), n);
  const fine = async (p, w, n, s) => { assert.deepEqual(await p.evaluate(low, s), [], 'contrast'); assert.equal(await wide(p), true, 'too wide'); if (w < 600) assert.deepEqual(await p.$$eval(s + ' button', (x) => x.filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5 && !b.matches('.sc-sw')).map((b) => b.innerText)), [], 'small'); await shot(p, n, true); };
  const st = (p) => p.evaluate(() => window.__vreqs.map((r) => r.place_name + ' ' + r.status));
  for (const [th, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t(th + ' ' + w + ': turn down, undo, put back, delete', async () => {
    const g = '-' + th + '-' + w, { ctx, p } = await panel(th, w, '/panel', Q); await p.click('#hm-earn .hm-h [data-hm]'); await p.waitForSelector('.vr'); assert.match(await txt(p, '.vr'), /^Requests 2 Turned down .*Kopi Corner Mei Weekday afternoons .+ WhatsApp Turn down Set up Roti House Aina Weekends .+ WhatsApp Turn down Set up$/); await fine(p, w, 'requests' + g, '.vr');
    await p.click('.vr [data-vr-do="off"]'); assert.equal(await txt(p, '.cm-box'), 'Turn down Kopi Corner? Keep it Turn it down'); assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Keep it'); assert.deepEqual(await p.evaluate(low, '.cm-box'), []); await shot(p, 'ask' + g); await p.click('.cm-box [data-no]'); assert.deepEqual(await st(p), ['Kopi Corner new', 'Roti House new']);
    await p.click('.vr [data-vr-do="off"]'); await p.click('.cm-box [data-yes]'); await p.waitForTimeout(800); assert.equal(await txt(p, '#pl-toast'), 'Turned down Undo'); assert.match(await txt(p, '.vr'), /^Requests 1 Turned down 1 /); assert.equal(await p.evaluate(() => hmEarn.length), 1); await shot(p, 'turned-down' + g);
    await p.click('#pl-toast button'); await p.waitForTimeout(800); assert.deepEqual(await st(p), ['Kopi Corner new', 'Roti House new']); assert.match(await txt(p, '.vr'), /^Requests 2 Turned down (Venue|Kopi)/);
    await p.click('.vr [data-vr-do="off"]'); await p.click('.cm-box [data-yes]'); await p.waitForTimeout(800); await p.click('[data-vr-tab="off"]'); assert.match(await txt(p, '.vr'), /Kopi Corner Mei .+ Put it back Delete$/); assert.equal(await p.locator('#er-main .hm-t.c9, #er-main #se-q').count() > 0, true); await p.waitForTimeout(7000); await fine(p, w, 'list-turned-down' + g, '.vr');
    await p.click('.vr [data-vr-do="back"]'); await p.waitForTimeout(800); assert.deepEqual(await st(p), ['Kopi Corner new', 'Roti House new']); assert.match(await txt(p, '.vr'), /^Requests 2 /);
    await p.click('.vr [data-vr-do="off"]'); await p.click('.cm-box [data-yes]'); await p.waitForTimeout(800); await p.click('[data-vr-tab="off"]'); await p.click('.vr [data-vr]'); await p.waitForSelector('.vr-d'); assert.match(await txt(p, '.vr-d'), /Put it back Delete$/); await shot(p, 'side' + g);
    await p.click('.vr-d [data-vr-do="del"]'); assert.equal(await txt(p, '.cm-box'), 'Delete this request for good? Keep it Delete it'); await shot(p, 'ask-delete' + g); await p.evaluate(() => { window.__delBad = 1; }); await p.click('.cm-box [data-yes]'); await p.waitForTimeout(400); assert.match(await txt(p, '.cm-box'), /Didn’t delete\. Try again\./); await p.evaluate(() => { window.__delBad = 0; }); await p.click('.cm-box [data-yes]'); await p.waitForTimeout(800); assert.deepEqual(await st(p), ['Roti House new']); assert.equal(await txt(p, '#pl-toast'), 'Deleted'); assert.match(await txt(p, '.vr'), /None turned down/); await ctx.close();
  });
  await t('only a turned down request offers Delete', async () => { const { ctx, p } = await panel('light', 1440, '/panel', Q); await p.click('#hm-earn .hm-h [data-hm]'); await p.waitForSelector('.vr'); assert.equal(await p.locator('.vr [data-vr-do="del"]').count(), 0); await p.click('.vr [data-vr]'); await p.waitForSelector('.vr-d'); await shot(p, 'side-open-light-1440'); const w = await p.evaluate(() => { const a = document.querySelector('.vr-d .vr-a a'), b = document.querySelector('.vr-d [data-vr-do]'), s = getComputedStyle(a); return [s.textDecorationLine, s.alignItems, Math.round(a.getBoundingClientRect().height) === Math.round(b.getBoundingClientRect().height)]; }); assert.deepEqual(w, ['none', 'center', true]); await ctx.close(); });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
