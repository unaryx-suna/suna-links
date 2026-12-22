// P-002: order drafts in the Panel (photos, short videos, links; send, changes, new version, delivered). node p002.test.mjs
// PLAYWRIGHT_PATH for the browser part, SHOTS=<folder> for the shots, VIDEO=<mp4> with CHROME=1 for a real video still.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function(cut('/* CLAIMS-LOGIC-START */', '/* CLAIMS-LOGIC-END */') + cut('/* ORDERS-LOGIC-START */', '/* ORDERS-LOGIC-END */') + '\nreturn { orDetail, orDraftsBox, orAsked, orDay, orFirst, orLen };')();
let bad = 0; const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).slice(0, 900)); } };
const S = 'cs_test_abcdefghijklmnop', D = (x) => ({ id: 'd1', kind: 'photo', name: 'Photo 1', url: 'https://x.test/a.jpg', poster: null, seconds: null, status: 'new', change_text: null, ...x });
const O = (x) => ({ session_id: S, currency: 'myr', amount_total: 15000, items: [{ key: 'sponsored_post', qty: 1 }], step: 'details_in', ready_by: '2027-01-03', contact_name: 'Aina Rahman', round: { n: 1, of: 1 }, checklist: [], drafts: [], ...x });
console.log('p002');
await t('an older server (no drafts on the order) keeps the link form as it was', () => { const o = O(); delete o.drafts; const h = L.orDetail(o); assert.doesNotMatch(h, /data-or-dr|Round 1/); assert.match(h, /data-or="set_ready_by"/); });
await t('the drafts area: ready-by day, round, Send drafts to Aina; without a name, Send drafts', () => {
  const h = L.orDetail(O({ drafts: [D(), D({ id: 'd2', kind: 'video', name: 'Video 1', seconds: 15 })] })); assert.match(h, /Ready by Sun 3 Jan/); assert.match(h, /Round 1 of 1/); assert.match(h, /class="primary"[^>]*data-or-dr-send>Send drafts to Aina</); assert.match(h, />0:15</);
  assert.match(L.orDraftsBox(O({ contact_name: null })), /data-or-dr-send>Send drafts</); assert.equal((h.match(/data-or="set_ready_by"/g) || []).length, 1); });
await t('a change shows on its own draft; words about the whole order show once', () => {
  const o = O({ step: 'changes', change_note: 'Photo 1: Brighter\nThanks, nearly there', drafts: [D({ status: 'change', change_text: 'Brighter' })] });
  assert.equal(L.orAsked(o), 'Thanks, nearly there'); assert.match(L.orDraftsBox(o), /Changes asked<[\s\S]*Brighter<\/p>[\s\S]*Add new version/); assert.equal(L.orAsked(O({ step: 'changes', change_note: 'Photo 1: Brighter', drafts: o.drafts })), ''); });
await t('client words and links are escaped; only https opens', () => { const h = L.orDraftsBox(O({ step: 'changes', drafts: [D({ status: 'change', change_text: '<img src=x onerror=1>', kind: 'link', url: 'javascript:alert(1)' })] })); assert.doesNotMatch(h, /<img src=x|href="javascript/); });
await t('the forwarder passes the four drafts calls; uploads go to order-drafts, staff uploads stay where they were', () => { const { ADMIN } = createRequire(import.meta.url)('./api/panel-order.js'); for (const a of ['draft_add', 'draft_link', 'draft_remove', 'drafts_send']) assert.ok(ADMIN.has(a)); assert.ok(!ADMIN.has('changes') && !ADMIN.has('approve')); assert.match(html, /bucketName: bucket/); assert.equal((html.match(/bucket = 'staff-uploads'/g) || []).length, 2); });
let chromium = null;
try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.css': 'text/css' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url);
    if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(process.env.CHROME ? { channel: 'chrome' } : {}), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const png = await (async () => { const p = await browser.newPage({ viewport: { width: 300, height: 220 } }); await p.setContent('<body style="background:#7ab">'); const b = await p.screenshot(); await p.close(); return b; })();
  for (const theme of ['light', 'dark']) for (const w of [390, 1440]) {
    const tag = theme + '-' + w, desk = w > 900, box = (desk ? '#dk-or' : '#or-list') + ' .od-dr';
    await t(tag + ': add, link, remove, send, change asked, new version, approved, delivered', async () => {
      const ctx = await browser.newContext({ viewport: { width: w, height: desk ? 900 : 844 }, colorScheme: theme }), p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.addInitScript((th) => { window.__p002 = true; try { localStorage.setItem('suna-panel-theme', th); } catch (e) {} }, theme);
      await p.goto('http://localhost:' + srv.address().port + '/field?fixture=1'); await p.waitForTimeout(1200); await p.evaluate(() => switchTab('orders')); await p.waitForTimeout(600);
      if (!desk) { await p.click('[data-or-open]'); await p.waitForTimeout(200); }
      const shot = async (n) => { assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll'); if (SHOTS) await p.evaluate(() => scrollTo(0, 0)); if (SHOTS) await p.screenshot({ path: SHOTS + '/p002-' + n + '-' + tag + '.png', fullPage: true }); };
      const text = () => p.innerText(box), wait = () => p.waitForTimeout(350);
      const step = async (s, o) => { await p.evaluate(([s, o]) => { Object.assign(window.__p002Order, { step: s }, o || {}); return loadOrders(true); }, [s, o]); await wait(); };
      assert.match(await text(), /Drafts[\s\S]*Photo 1\s*Not sent[\s\S]*0:15[\s\S]*Send drafts to Aina[\s\S]*Mark delivered[\s\S]*New ready-by date/); const bg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor.match(/\d+/g).slice(0, 3).map(Number)); assert.ok(theme === 'dark' ? bg[0] < 60 : bg[0] > 200, 'the ' + theme + ' screen');
      if (desk) assert.equal(await p.$eval('#dk-or .cl-tag', (x) => x.className.trim()), 'cl-tag'); assert.equal(await p.$eval(box + ' [data-or-dr-rm]', (x) => getComputedStyle(x).textDecorationLine), 'none'); await shot('drafts');
      await p.click(box + ' [data-or="delivered"]'); assert.match(await text(), /Send the new drafts first/);
      await p.setInputFiles(box + ' .add input', [{ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }]); await wait(); assert.match(await text(), /notes\.txt: That file type/);
      await p.setInputFiles(box + ' .add input', [{ name: 'a.png', mimeType: 'image/png', buffer: png }, { name: 'b.jpg', mimeType: 'image/jpeg', buffer: png }]); await p.waitForTimeout(900);
      assert.equal(await p.$$eval(box + ' [data-draft]', (x) => x.length), 4); assert.doesNotMatch(await text(), /notes\.txt|Uploading/);
      for (const put of await p.evaluate(() => window.__p002Puts)) assert.match(put, /^cs_test_p002fixture1\/[0-9a-f-]{36}\.(png|jpg)$/);
      await p.click(box + ' [data-or-dr-link]'); await p.fill(box + ' input[type=url]', 'drive.google.com/x'); await p.click(box + ' [data-or-dr-link-go]'); assert.match(await text(), /starts with https/); await shot('link');
      await p.fill(box + ' input[type=url]', 'https://drive.google.com/x'); await p.click(box + ' [data-or-dr-link-go]'); await wait(); assert.match(await text(), /Link 1/);
      const rm = box + ' [data-draft]:nth-child(5) [data-or-dr-rm]'; await p.click(rm); assert.equal(await p.innerText(rm), 'Tap again to remove'); assert.equal(await p.$$eval(box + ' [data-draft]', (x) => x.length), 5); await p.click(rm); await wait(); assert.doesNotMatch(await text(), /Link 1/);
      await p.click(box + ' [data-or-dr-send]'); await wait(); assert.match(await text(), /Photo 1\s*Sent/); assert.match(await p.innerText('#or-note'), /Aina gets an email/);
      await p.evaluate(() => { const d = window.__p002Order.drafts; window.__p002Order.drafts = d.slice(0, 2); d[0].status = 'change'; d[0].change_text = 'Can the sign be brighter?'; });
      await step('changes', { rounds_used: 1, change_note: 'Photo 1: Can the sign be brighter?\nThe rest is great.' }); assert.match(await text(), /Aina asked for a change\s*The rest is great\.[\s\S]*Changes asked\s*Can the sign be brighter\?/); await shot('change');
      await p.setInputFiles(box + ' [data-replaces]', { name: 'c.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(700); assert.match(await text(), /New version added/);
      await p.click(box + ' [data-or-dr-send]'); await wait(); assert.equal(await p.$$eval(box + ' [data-draft]', (x) => x.length), 2); assert.doesNotMatch(await text(), /Changes asked|brighter/); assert.match(await text(), /Photo 1[\s\S]*Video 1/, 'the new version keeps its place');
      await p.evaluate(() => window.__p002Order.drafts.forEach((d) => { d.status = 'approved'; })); await step('approved'); assert.doesNotMatch(await text(), /Send drafts/); await shot('approved');
      await p.click(box + ' [data-or="delivered"]'); assert.match(await p.innerText(desk ? '#dk-or' : '#or-list'), /Aina gets 2 files to download\./); await p.click('[data-or-go="delivered"]'); await wait();
      assert.equal(await p.evaluate(() => window.__p002Order.step), 'delivered'); assert.equal(await p.evaluate(() => window.__p002Calls.filter((c) => c.action === 'delivered')[0].ref), undefined); assert.deepEqual(errs, []); await ctx.close();
    });
  }
  if (process.env.VIDEO) await t('a real video: its length and a still are made in the browser', async () => {
    const p = await browser.newPage(); await p.addInitScript(() => { window.__p002 = true; }); await p.goto('http://localhost:' + srv.address().port + '/field?fixture=1'); await p.waitForTimeout(1200); await p.evaluate(() => switchTab('orders')); await p.waitForTimeout(500);
    await p.setInputFiles('#dk-or .add input', process.env.VIDEO); await p.waitForTimeout(2500); const c = await p.evaluate(() => window.__p002Calls.filter((x) => x.action === 'draft_add')[0]); assert.equal(c.seconds, 3); assert.match(c.path, /\.mp4$/); assert.match(c.poster_path, /\.jpg$/);
  });
  await browser.close(); srv.close();
}
console.log(bad ? '\n✗ ' + bad + ' failed' : '\nall passed'); process.exit(bad ? 1 : 0);
