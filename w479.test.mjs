// W-479 (OPS-441): the web place page shows the place's menu as the app does (Figma 3897-8246 frames 12, 13, 16; Brian
// approved 19 Dec): a Must try strip (square photo, name, price), then 'Full menu, N pages' opening a full-screen page
// viewer ('N of M', swipe, 'Prices may change.'). From get_place_highlights (anon); no menu, a hidden one or a failed
// read leaves the page as before. `node w479.test.mjs` (browser part with PLAYWRIGHT=<dir with node_modules/playwright>).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const ID = '7c060ca4-b773-4f56-be2d-946716b2c025';
const P = (f) => `${ID}/${f}`;
const BUNAMEE = { kind: 'menu', link: null, updated_at: '2026-12-20T07:14:49Z',
  items: [['Bunamee Ayam Gepuk', 'RM 14.90', 'dish-mxvia93c3sb4.jpg'], ['Australia Tender Beef Noodle', 'RM 19.90', 'dish-mxvib1ugln64.jpg'], ['Ipoh Curry Gepuk', 'RM 16.90', 'dish-mxvibdvvnhwc.jpg'], ['Nasi Bunamee (Curry Beef)', 'RM 19.90', 'dish-mxvibnvkir9i.jpg'], ['Signature Sirloin Mee', 'RM 38.90', null]]
    .map(([name, price, f], i) => ({ id: 'i' + (i + 1), name, price, section: 'Bunamee', photo_path: f ? P(f) : undefined })),
  pages: ['89a9bd7a-5cbb-4df8-8dac-179b77fa484b.jpg', '7167b4b4-2630-4245-9ece-de759b8bcab2.jpg', '24145235-f502-4739-96c9-f7335dd5b5e1.jpg'].map((f) => ({ path: P(f), type: 'photo' })) };
let menu = BUNAMEE, menuStatus = 200;
globalThis.fetch = async (url, opts = {}) => {
  const u = String(url);
  const ok = (body) => ({ ok: true, status: 200, text: async () => JSON.stringify(body), json: async () => body });
  if (u.includes('/rpc/get_place_highlights')) { assert.equal(JSON.parse(opts.body).p_landmark_id, ID); return menuStatus === 200 ? ok(menu) : { ok: false, status: menuStatus, json: async () => ({}) }; }
  if (u.includes('/rest/v1/landmarks') && u.includes('select=gallery,video')) return ok([{ gallery: [], video: null }]);
  if (u.includes('/rest/v1/landmarks') && u.includes('cover_image_url=not.is.null')) return ok([]);
  if (u.includes('/rest/v1/landmarks')) return ok([{ id: ID, name: 'Bunamee', category: 'Restaurant', description: 'Noodle house in SS15, Subang Jaya, formerly Kim Yong Gee.', address: 'Jalan SS 15/4, Subang Jaya', cover_image_url: null, latitude: 3.0767, longitude: 101.5866, is_hidden: false, merged_into: null, city: { name: 'Subang Jaya', country_code: 'MY' } }]);
  if (opts.method === 'HEAD') return { ok: true };
  if (u.includes('/rest/v1/')) return ok([]);
  return { ok: false, status: 404, json: async () => [] };
};
const { default: handler } = await import('./api/place.js');
const { menuBlock, menuImg } = await import('./api/_placepage.js');
const render = async () => { let body = ''; await handler({ url: `/place/${ID}`, headers: { host: 'app.unaryx.com' } }, { status() { return this; }, setHeader() { return this; }, send(b) { body = b; return this; }, end() { return this; } }); return body; };
let bad = 0;
const t = async (name, fn) => { try { await fn(); console.log('  ok   ' + name); } catch (e) { bad++; console.log('  FAIL ' + name + '\n       ' + e.message); } };

await t("Bunamee: 'Menu' with 'Updated 20 Dec', Must try strip (photo, name, price), 'Full menu, 3 pages' row and the viewer", async () => {
  const h = await render();
  assert.match(h, /<h2 id="mn-h">Menu <small>Updated 20 Dec<\/small><\/h2><p class="mn-k">Must try<\/p>/);
  assert.equal((h.match(/class="pc mn-it"/g) || []).length, 5);
  assert.match(h, /<div class="n">Bunamee Ayam Gepuk<\/div><div class="m">RM 14\.90<\/div>/);
  assert.ok(h.includes(`render/image/public/place-menus/${ID}/dish-mxvia93c3sb4.jpg?width=320`), 'dish photo resized');
  assert.match(h, /<div class="im"><\/div><div class="n">Signature Sirloin Mee/, 'a dish with no photo keeps an empty tile');
  assert.match(h, /<b>Full menu<\/b><small>3 pages<\/small><\/span><span class="mn-go">Open<\/span>/);
  assert.match(h, /<span class="mv-n" aria-live="polite">1 of 3<\/span>/);
  assert.equal((h.match(/<figure class="mv-pg">/g) || []).length, 3);
  assert.match(h, /Swipe for the next page\. Prices may change\./);
  assert.ok(h.indexOf('Good to know') < h.indexOf('id="mn-h"'), 'after the info');
  assert.match(h, /\.mv-track\{/); assert.match(h, /showModal/);
  assert.doesNotMatch(h.slice(h.indexOf('<section class="mn"'), h.indexOf('</section>', h.indexOf('<section class="mn"'))), /·/, 'no middot in the menu');
});
await t('no menu (null), an empty one, or a failed read: no section, no viewer CSS or script', async () => {
  for (const [m, st] of [[null, 200], [{ kind: 'menu', items: [], pages: [] }, 200], [BUNAMEE, 500]]) {
    menu = m; menuStatus = st; const h = await render();
    assert.doesNotMatch(h, /class="mn"|\.mv-track|showModal/);
  }
  menu = BUNAMEE; menuStatus = 200;
});
await t("kinds: Best sellers, Prices ('Price list'), Tickets; one page says '1 page' and no 'Swipe'", async () => {
  assert.match(menuBlock({ kind: 'best_sellers', items: [{ name: 'Tote' }], pages: [] }), /<h2 id="mn-h">Best sellers<\/h2>/);
  const pr = menuBlock({ kind: 'prices', items: [], pages: [{ path: P('a.jpg'), type: 'photo' }] });
  assert.match(pr, /<h2 id="mn-h">Prices<\/h2><button/); assert.match(pr, /<b>Price list<\/b><small>1 page<\/small>/); assert.match(pr, /<p class="mv-ft">Prices may change\.<\/p>/);
  assert.match(menuBlock({ kind: 'tickets', items: [{ name: 'Adult', price: 'RM 30' }] }), /Tickets/);
});
await t('a PDF or a link among the pages: each opens on its own (no viewer), PDF tile, link shows its site', async () => {
  const h = menuBlock({ kind: 'menu', items: [], pages: [{ path: P('m.pdf'), type: 'pdf' }, { url: 'https://www.bunamee.com/menu', type: 'link' }] });
  assert.doesNotMatch(h, /dialog|data-mv-open/);
  assert.match(h, /<span class="mn-th"><span>PDF<\/span><\/span><span class="mn-tx"><b>Full menu, page 1<\/b><small>PDF<\/small>/);
  assert.match(h, /href="https:\/\/www\.bunamee\.com\/menu"[^>]*>[\s\S]*<small>bunamee\.com<\/small>/);
  assert.ok(h.includes(`href="${menuImg(P('m.pdf'), 0)}"`));
  assert.match(h, /Prices may change\./);
});
await t('escaping: a dish name with markup stays text', async () => {
  const h = menuBlock({ kind: 'menu', items: [{ name: '<img src=x onerror=alert(1)>', price: '"RM 1"' }] });
  assert.doesNotMatch(h, /<img src=x/); assert.match(h, /&lt;img src=x/);
});

let chromium;
try { ({ chromium } = createRequire(process.env.PLAYWRIGHT || '/nonexistent/')('playwright')); } catch { /* none */ }
if (!chromium) console.log('  (playwright not installed: browser checks skipped)');
else {
  const html = await render();
  const b = await chromium.launch();
  const SHOTS = process.env.SHOTS;
  for (const width of [360, 1440]) await t(`${width} px: strip squares fit, no sideways page scroll; Open shows the viewer full screen, '2 of 3' after a swipe, arrow keys, Close`, async () => {
    const pg = await b.newPage({ viewport: { width, height: 860 } });
    await pg.route('**/*', (r) => { const u = r.request().url(); if (u.includes('/place/')) return r.fulfill({ status: 200, contentType: 'text/html', body: html }); if (u.includes('supabase.co/storage')) return r.continue(); return r.abort(); });
    await pg.goto(`https://app.unaryx.com/place/${ID}`, { waitUntil: 'load' });
    await pg.locator('#mn-h').scrollIntoViewIfNeeded(); await pg.waitForTimeout(1200);
    const g = await pg.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(); return { im: r('.mn-it .im'), row: r('.mn-row'), sw: document.documentElement.scrollWidth, vw: innerWidth, go: getComputedStyle(document.querySelector('.mn-go')).fontSize }; });
    assert.ok(Math.abs(g.im.width - g.im.height) < 1, 'square photo'); assert.ok(g.sw <= g.vw, 'no sideways scroll'); assert.ok(g.row.height >= 44, 'row tap target');
    if (SHOTS) await pg.locator('section.mn').screenshot({ path: `${SHOTS}/w479-${width}-section.png` });
    await pg.click('[data-mv-open]'); await pg.waitForTimeout(400);
    const v = await pg.evaluate(() => { const d = document.querySelector('dialog.mv'), r = d.getBoundingClientRect(); return { open: d.open, w: r.width, h: r.height, n: d.querySelector('.mv-n').textContent }; });
    assert.ok(v.open); assert.equal(v.n, '1 of 3'); assert.ok(v.w >= width - 1 && v.h >= 859, 'full screen');
    await pg.waitForTimeout(1500);
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/w479-${width}-viewer.png` });
    await pg.evaluate(() => { const t = document.querySelector('.mv-track'); t.scrollLeft = t.clientWidth; }); await pg.waitForTimeout(300);
    assert.equal(await pg.textContent('.mv-n'), '2 of 3');
    await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(700); assert.equal(await pg.textContent('.mv-n'), '3 of 3');
    await pg.click('[data-mv-close]'); assert.equal(await pg.evaluate(() => document.querySelector('dialog.mv').open), false);
    await pg.click('[data-mv-open]'); await pg.keyboard.press('Escape'); assert.equal(await pg.evaluate(() => document.querySelector('dialog.mv').open), false);
    await pg.close();
  });
  await b.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed'); process.exit(bad ? 1 : 0);
