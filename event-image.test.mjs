// P-069, v321 (Brian 2 Jan 15:15, Figma Web 4783:1098): the Event images page. One box; a saved image whole with a pen, 'How it looks', 'Image by', 'More images'.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('event-image');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel/events/photos', q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const rows = (p, sec) => p.$$eval(sec + ' .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const rpc = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  const main = async (p) => (await p.innerText('#pl-main')).replace(/\s+/g, ' ').trim(), save = async (p) => (await rpc(p, 'panel_lead_save')).pop(), row = (p, n) => p.locator('#pl-main .hm-r', { hasText: n }).first(), sec = (p, n) => p.locator('.pl-s', { has: p.locator('h3', { hasText: n }) });
  const small0 = (p) => p.evaluate(() => [...document.querySelectorAll('#pl-main button, #pl-main a, #pl-main input')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return r.height < 44 ? (e.innerText || e.id) + ' ' + Math.round(r.height) : null; }).filter(Boolean));
  const prep = (p) => p.evaluate(() => { window.__up = []; const f = db.storage.from.bind(db.storage); db.storage.from = (b) => ({ ...f(b), getPublicUrl: (x) => ({ data: { publicUrl: 'https://x.test/' + x } }), upload: async (path, blob, o) => { const i = await createImageBitmap(blob); window.__up.push({ b, path, type: blob.type, o: o.contentType, w: i.width, h: i.height }); return window.__no ? { error: { message: 'x' } } : { error: null }; } });
    window.__img = (w, h, type = 'image/jpeg', clear) => new Promise((ok) => { const c = document.createElement('canvas'); c.width = w; c.height = h; if (!clear) { const g = c.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0, 0, w, h); } c.toBlob((b) => ok(new File([b], 'a', { type })), type); }); });
  const pick = (p, w, h, how = 'file') => p.evaluate(async ([w, h, how]) => { const f = await __img(w, h), d = new DataTransfer(); d.items.add(f); if (how === 'file') { const e = $('in-ev-upload'); e.files = d.files; e.dispatchEvent(new Event('change', { bubbles: true })); } else if (how === 'drop') $('ev-box').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: d })); else window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, [w, h, how]);
  const spy = (p) => p.evaluate(() => { window.__upd = []; const f = db.from.bind(db); db.from = (n) => { const q = f(n); if (n !== 'world_events') return q; const u = q.update.bind(q); q.update = (x) => { __upd.push(x); return window.__noRow ? { eq: () => ({ select: async () => ({ data: [], error: null }) }) } : u(x); }; return q; }; });
  const open = async (theme, w, img, o = {}) => { const { ctx, p } = await panel(theme, w); await prep(p); await spy(p); await p.evaluate(async ([img, o]) => { switchTab('events'); await loadEventList(); const r = evRows.find((x) => x.status === 'approved'); Object.assign(r, { image_url: img === 'own' ? await (async () => { const c = document.createElement('canvas'); c.width = 800; c.height = 1100; const g = c.getContext('2d'); g.fillStyle = '#7a2e6b'; g.fillRect(0, 0, 800, 1100); g.fillStyle = '#ffd27a'; g.font = 'bold 110px sans-serif'; g.fillText('ROOFTOP', 130, 300); g.fillText('FILM NIGHT', 60, 430); return c.toDataURL(); })() : img, image_credit: null }, o); window.__id = r.id; }, [img, o]);
    if (img === 'own') await p.evaluate(() => { const r = evRows.find((x) => x.id === __id); r._local = r.image_url; r.image_url = 'https://x.test' + EV_OURS + 'events/a.jpg'; }); await p.evaluate(() => openEventPhoto(__id)); await p.waitForTimeout(500); return { ctx, p }; };
  const scr = async (p) => (await p.innerText('#ev-photo-screen')).replace(/\s+/g, ' ').trim();
  const small = (p) => p.evaluate(() => [...document.querySelectorAll('#ev-photo-screen button')].filter((e) => e.offsetParent && !e.matches('.linkish, .evgal-rm')).filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.outerHTML.slice(0, 80)));
  for (const [th, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t(th + ' ' + w + ': no image: one box and nothing else; with one: whole, a pen, how it looks, two optional parts', async () => {
    let { ctx, p } = await open(th, w, null); const a = await scr(p); assert.match(a, /Event image (Drop or paste an image )?Choose a file$/); assert.doesNotMatch(a, /[Pp]hoto|Image by|More images|How it looks/); assert.deepEqual(await small(p), []); assert.ok(await wide(p)); await shot(p, 'empty-' + th + '-' + w); await ctx.close();
    ({ ctx, p } = await open(th, w, 'own')); const b = await scr(p); assert.match(b, /Image by Optional/); assert.match(b, /More images Optional/); assert.match(b, /How it looks/); assert.doesNotMatch(b, /[Pp]hoto|Choose a file|Drop or paste/); assert.match(b, /\d (AM|PM)/);
    for (const q of ['#ev-box img', '#ev-look-card img']) assert.equal(await p.$eval(q, (e) => getComputedStyle(e).objectFit), 'contain'); assert.equal(await p.getAttribute('.ev-pen', 'aria-label'), 'Change image'); assert.deepEqual(await small(p), []); assert.ok(await wide(p)); await shot(p, 'saved-' + th + '-' + w, w < 600); await ctx.close();
  });
  await t('choose, drop and paste each add it: shown at once on the same page, uploaded once, no credit sent with it', async () => {
    for (const how of ['file', 'drop', 'paste']) { const { ctx, p } = await open('light', 1440, null); await pick(p, 2400, 3000, how); await p.waitForFunction(() => window.__upd.some((x) => x.image_url), null, { timeout: 15000 }); await p.waitForTimeout(600); const u = await p.evaluate(() => [__up, __upd]); assert.equal(u[0].length, 1, how); assert.deepEqual([u[0][0].w, u[0][0].h], [1600, 2000]); assert.deepEqual(Object.keys(u[1][0]).sort(), ['image_url', 'storage_path']); assert.match(await p.getAttribute('#ev-box img', 'src'), /^blob:/); const s = await scr(p); assert.match(s, /Image saved ✓/); assert.match(s, /Next event without an image/); if (how === 'file') { await shot(p, 'just-saved'); await p.click('#ev-next'); assert.match(await scr(p), /Choose a file/); } await ctx.close(); }
  });
  await t('too small: refused in words, the old image stays', async () => { const { ctx, p } = await open('dark', 1440, 'own'); const was = await p.getAttribute('#ev-box img', 'src'); await pick(p, 400, 300); await p.waitForTimeout(500); assert.match(await scr(p), /This image is too small/); assert.equal(await p.getAttribute('#ev-box img', 'src'), was); await shot(p, 'too-small'); await ctx.close(); });
  await t('Image by saves by itself, once; a refusal says so and keeps what is typed; a new image keeps it', async () => {
    const { ctx, p } = await open('light', 1440, 'own'); await p.fill('#ev-credit', ' Studio Lampu '); await p.locator('#ev-credit').blur(); await p.waitForTimeout(500); assert.deepEqual(await p.evaluate(() => __upd), [{ image_credit: 'Studio Lampu' }]); assert.match(await p.innerText('#ev-credit-note'), /^Saved$/);
    await p.evaluate(() => { window.__noRow = 1; }); await p.fill('#ev-credit', 'Else'); await p.locator('#ev-credit').blur(); await p.waitForTimeout(400); assert.match(await p.innerText('#ev-credit-note'), /didn’t save/); assert.equal(await p.inputValue('#ev-credit'), 'Else'); await p.evaluate(() => { window.__noRow = 0; });
    await pick(p, 900, 900); await p.waitForTimeout(900); assert.equal(await p.inputValue('#ev-credit'), 'Else'); await ctx.close();
  });
  await t('a linked image says so; one that won’t load gives the box back', async () => {
    let { ctx, p } = await open('light', 1440, 'https://elsewhere.test/a.jpg'); await p.waitForTimeout(700); const s = await scr(p); assert.match(s, /Linked from elsewhere/); assert.match(s, /won’t load/); assert.match(s, /Choose a file/); await ctx.close();
  });
  await t('the list and the tab say image', async () => { const { ctx, p } = await panel('light', 1440); const s = (await p.innerText('#pane-events')).replace(/\s+/g, ' '); assert.match(s, /Upcoming events without our image first/); assert.match(s, /Missing image All Pending Deleted/); assert.doesNotMatch(s, /[Pp]hoto/); assert.match(await p.innerText('body'), /Event images/); await shot(p, 'list'); await ctx.close(); });
  await t('no page errors', async () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
