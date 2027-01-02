// P-069: one size for every image we keep, 2000 px on the long side; a Suna event's image too (claude/covers/CONTRACT.md).
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('image-size');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel/events/suna', q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const rows = (p, sec) => p.$$eval(sec + ' .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const rpc = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  const main = async (p) => (await p.innerText('#pl-main')).replace(/\s+/g, ' ').trim(), save = async (p) => (await rpc(p, 'panel_lead_save')).pop(), row = (p, n) => p.locator('#pl-main .hm-r', { hasText: n }).first(), sec = (p, n) => p.locator('.pl-s', { has: p.locator('h3', { hasText: n }) });
  const small = (p) => p.evaluate(() => [...document.querySelectorAll('#pl-main button, #pl-main a, #pl-main input')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return r.height < 44 ? (e.innerText || e.id) + ' ' + Math.round(r.height) : null; }).filter(Boolean));
  const prep = (p) => p.evaluate(() => { window.__up = []; const f = db.storage.from.bind(db.storage); db.storage.from = (b) => ({ ...f(b), getPublicUrl: (x) => ({ data: { publicUrl: 'https://x.test/' + x } }), upload: async (path, blob, o) => { const i = await createImageBitmap(blob); window.__up.push({ b, path, type: blob.type, o: o.contentType, w: i.width, h: i.height }); return window.__no ? { error: { message: 'x' } } : { error: null }; } });
    window.__img = (w, h, type = 'image/jpeg', clear) => new Promise((ok) => { const c = document.createElement('canvas'); c.width = w; c.height = h; if (!clear) { const g = c.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0, 0, w, h); } c.toBlob((b) => ok(new File([b], 'a', { type })), type); }); });
  await t('wide, tall, small and very tall: 2000 on the long side, never made bigger, never under 600 wide; a narrow one is refused; a see-through PNG gets white', async () => {
    const { ctx, p } = await panel('dark', 1440); await prep(p); const size = (w, h) => p.evaluate(async ([w, h]) => { const r = await evResize(await __img(w, h)); const i = await createImageBitmap(r.blob); return [r.width, r.height, i.width, i.height, r.blob.type]; }, [w, h]);
    for (const [a, b] of [[[4000, 3000], [2000, 1500]], [[3000, 4000], [1500, 2000]], [[1800, 900], [1800, 900]], [[700, 3000], [600, 2571]]]) assert.deepEqual(await size(...a), [...b, ...b, 'image/jpeg'], a.join('x'));
    await assert.rejects(size(500, 900), /500 pixels wide\. We need at least 600/);
    assert.ok(await p.evaluate(async () => { const r = await evResize(await __img(700, 700, 'image/png', true)), c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.drawImage(await createImageBitmap(r.blob), 0, 0); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).every((v) => v > 250); })); await ctx.close();
  });
  const pick = (p, sel, w, h, type) => p.evaluate(async ([sel, w, h, type]) => { const d = new DataTransfer(); d.items.add(await __img(w, h, type)); const e = document.querySelector(sel); e.files = d.files; e.dispatchEvent(new Event('change', { bubbles: true })); }, [sel, w, h, type]);
  await t('a Suna event: the form saves a 2000 px JPEG, keeps what is typed meanwhile, and says why when it can’t', async () => {
    const { ctx, p } = await panel('light', 1440); await prep(p); await p.evaluate(() => snEditOpen(null)); await p.waitForTimeout(400); await pick(p, '#sn-ph', 3000, 2400, 'image/png'); await p.waitForTimeout(1200);
    const u = (await p.evaluate(() => __up)).pop(); assert.match(u.path, /^hosted\/[0-9a-f-]{36}\.jpg$/); assert.deepEqual([u.b, u.type, u.o, u.w, u.h], ['event-photos', 'image/jpeg', 'image/jpeg', 2000, 1600]); assert.match(await p.evaluate(() => snEdit.image_url), /hosted\/.*\.jpg$/); assert.equal(await p.innerText('#sn-ph-btn'), 'Change photo'); await shot(p, 'suna-event');
    await p.evaluate(() => { const r = evResize; evResize = async (f) => { await new Promise((ok) => setTimeout(ok, 500)); return r(f); }; }); await pick(p, '#sn-ph', 800, 600); await p.fill('#sn-place', 'Typed meanwhile'); await p.waitForTimeout(1300); assert.equal(await p.inputValue('#sn-place'), 'Typed meanwhile');
    const was = await p.evaluate(() => snEdit.image_url); await pick(p, '#sn-ph', 400, 300); await p.waitForTimeout(1300); assert.match(await p.innerText('body'), /400 pixels wide\. We need at least 600/); assert.equal(await p.evaluate(() => snEdit.image_url), was, 'the old one stays');
    await p.evaluate(() => { window.__no = 1; }); await pick(p, '#sn-ph', 800, 600); await p.waitForTimeout(1300); assert.match(await p.innerText('body'), /The photo didn’t upload\. Please try again\./); await ctx.close();
  });
  await t('a shift’s new event: the same, and too small says so', async () => {
    const { ctx, p } = await panel('dark', 1440); await prep(p); await pick(p, '#sc-n-ph', 2400, 3000, 'image/webp'); await p.waitForTimeout(1000); const u = (await p.evaluate(() => __up)).pop(); assert.deepEqual([u.type, u.w, u.h], ['image/jpeg', 1600, 2000]); assert.match(await p.evaluate(() => scNew.photo), /hosted\/.*\.jpg$/);
    await pick(p, '#sc-n-ph', 300, 300); await p.waitForTimeout(500); assert.match(await p.evaluate(() => $('sc-n-err').textContent), /300 pixels wide/); await ctx.close();
  });
  await t('no page errors', async () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
