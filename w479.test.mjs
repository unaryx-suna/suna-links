// W-479 (OPS-441), now W-486 Menu v2 (Figma 3968-8246, Brian approved 20 Dec 20:29). Was: the web place page shows the place's menu as the app does (Figma 3897-8246 frames 12, 13, 16; Brian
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

await t("W-486 Bunamee: 'Menu', a row of the 4 dishes that have photos (photo, name, price), 'Full menu' button and the viewer; no Must try, no date", async () => {
  const h = await render();
  const sec = h.slice(h.indexOf('<section class="mn"'), h.indexOf('</section>', h.indexOf('<section class="mn"')));
  assert.match(sec, /<h2 id="mn-h">Menu<\/h2><div class="mn-row">/);
  assert.doesNotMatch(sec, /Must try|Updated|mn-k/);
  const withPhoto = BUNAMEE.items.filter((x) => x.photo_path).length;
  assert.equal((sec.match(/class="mn-it"/g) || []).length, withPhoto);
  assert.doesNotMatch(sec, /Signature Sirloin Mee/, 'a dish with no photo is left out');
  assert.match(sec, /data-mi="0" aria-haspopup="dialog" aria-label="Bunamee Ayam Gepuk, RM14\.90"><span class="im"><img [^>]*><\/span><span class="n">Bunamee Ayam Gepuk<\/span><span class="m">RM14\.90<\/span>/);
  assert.ok(sec.includes(`render/image/public/place-menus/${ID}/dish-mxvia93c3sb4.jpg?width=400`), 'dish photo resized');
  assert.match(sec, /<button type="button" class="mn-full" data-mv-open aria-haspopup="dialog">Full menu<\/button>/);
  assert.match(sec, /<span class="mv-n" aria-live="polite">1 of 3<\/span>/);
  assert.equal((sec.match(/<figure class="mv-pg">/g) || []).length, 3);
  assert.match(sec, /<dialog class="mi"[\s\S]*data-mi-full>Full menu<\/button><a class="mi-d" href="https:\/\/www\.google\.com\/maps[^"]*"[^>]*>Directions<\/a>/);
  const data = JSON.parse(sec.match(/<script type="application\/json" id="mi-data">([\s\S]*?)<\/script>/)[1]);
  assert.equal(data.length, withPhoto); assert.deepEqual(Object.keys(data[0]), ['n', 'p', 'i']); assert.equal(data[0].p, 'RM14.90');
  assert.ok(h.indexOf('Good to know') < h.indexOf('id="mn-h"'), 'after the info');
  assert.match(h, /\.mi-im\{/); assert.match(h, /showModal/);
  assert.doesNotMatch(sec, /·|—/, 'no middot or em dash');
});
await t("W486-3: the hours chip shows start and end ('Open 10 AM to 10 PM'), never 'until'; one time style (Ops - Design 21 Dec); overnight spans and 24 hours too", async () => {
  const { hoursInfo } = await import('./api/_placepage.js');
  const day = (d, oh, ch, cd = d) => ({ open: { day: d, hour: oh, minute: 0 }, close: { day: cd, hour: ch, minute: 0 } });
  const tz = 'Asia/Kuala_Lumpur';
  const wed3pm = Date.parse('2026-12-23T15:00:00+08:00');
  const a = hoursInfo({ periods: [0, 1, 2, 3, 4, 5, 6].map((d) => day(d, 10, 22)) }, tz, wed3pm);
  assert.equal(a.open, true); assert.equal(a.chip, 'Open 10 AM to 10 PM');
  const late = hoursInfo({ periods: [0, 1, 2, 3, 4, 5, 6].map((d) => day(d, 18, 2, (d + 1) % 7)) }, tz, Date.parse('2026-12-24T01:00:00+08:00'));
  assert.equal(late.open, true); assert.equal(late.chip, 'Open 6 PM to 2 AM');
  assert.equal(hoursInfo({ periods: [{ open: { day: 0, hour: 0, minute: 0 } }] }, tz, wed3pm).chip, 'Open 24 hours');
  assert.equal(hoursInfo({ periods: [day(3, 18, 22)] }, tz, wed3pm).chip, 'Closed now');
  assert.doesNotMatch(a.chip + late.chip, /until|now/i);
  const { clock, ampm } = await import('./api/_placepage.js');
  assert.deepEqual([[12, 0], [0, 0], [24, 0], [22, 30], [9, 5]].map(([h, m]) => clock(h, m)), ['12 PM', '12 AM', '12 AM', '10:30 PM', '9:05 AM']);
  assert.equal(a.summary, 'Open daily, 10 AM to 10 PM');
  const g = hoursInfo({ weekdayDescriptions: ['Monday: 10:00 AM – 10:30 PM', 'Tuesday: Closed', 'Wednesday: 7am–5pm', 'Thursday: Open 24 hours', 'Friday: 12:00 PM – 12:00 AM', 'Saturday: 9 a.m. – 1 p.m.', 'Sunday: Closed'] }, tz, wed3pm);
  assert.deepEqual(g.week, ['Monday: 10 AM to 10:30 PM', 'Tuesday: Closed', 'Wednesday: 7 AM to 5 PM', 'Thursday: Open 24 hours', 'Friday: 12 PM to 12 AM', 'Saturday: 9 AM to 1 PM', 'Sunday: Closed']);
  assert.doesNotMatch(JSON.stringify([a, late, g]), /[0-9](am|pm)|until|–/);
});

await t("W486 follow-ups: prices 'RM14.90' (no space); 'Restaurant' kicker reads '<category> in <city>' with no caps or middot; Save in Suna is white with ink text; no middot anywhere in the page body", async () => {
  const P = await import('./api/_placepage.js');
  assert.equal(P.rmPrice('RM 14.90'), 'RM14.90'); assert.equal(P.rmPrice('rm  3'), 'RM3'); assert.equal(P.rmPrice('RM3.50'), 'RM3.50'); assert.equal(P.rmPrice('From RM 5'), 'From RM 5'); assert.equal(P.rmPrice(null), '');
  const h = await render();
  assert.match(h, /<p class="kick">Restaurant( in [^<·]+)?<\/p><h1>/);
  assert.match(h, /\.kick\{font-size:15px;font-weight:700;color:var\(--sand\);margin:0\}/); assert.doesNotMatch(h, /\.kick\{[^}]*uppercase/);
  assert.match(h, /\.btn\.p,\.save-suna\{background:#fff;color:var\(--ink\)/);
  const body = h.slice(h.indexOf('<body'), h.lastIndexOf('</body>')).replace(/<script[\s\S]*?<\/script>/g, '');
  assert.doesNotMatch(body, /·/, 'no middot in the page');
});
await t('W-486: no menu (null), an empty one, items without photos and no pages, or a failed read: no section, no CSS or script', async () => {
  for (const [m, st] of [[null, 200], [{ kind: 'menu', items: [], pages: [] }, 200], [{ kind: 'menu', items: [{ name: 'Kopi', price: 'RM 2' }], pages: [] }, 200], [BUNAMEE, 500]]) {
    menu = m; menuStatus = st; const h = await render();
    assert.doesNotMatch(h, /class="mn"|\.mv-track|showModal/);
  }
  menu = BUNAMEE; menuStatus = 200;
});
await t("W-486: no product photos: only the Full menu button (no row, no sheet); shops are 'Products' and get no button without photo pages", async () => {
  const only = menuBlock({ kind: 'menu', items: [{ name: 'Kopi' }], pages: [{ path: P('a.jpg'), type: 'photo' }] });
  assert.match(only, /<h2 id="mn-h">Menu<\/h2><button type="button" class="mn-full" data-mv-open/); assert.doesNotMatch(only, /mn-row|dialog class="mi"/);
  const shop = menuBlock({ kind: 'best_sellers', items: [{ name: 'Tote', price: 'RM75', photo_path: P('t.jpg') }], pages: [] }, '', 'https://www.google.com/maps/x');
  assert.match(shop, /<h2 id="mn-h">Products<\/h2><div class="mn-row">/); assert.doesNotMatch(shop, /mn-full|data-mi-full/);
  assert.match(shop, /<div class="mi-bt"><a class="mi-d"/, 'sheet keeps Directions only');
  assert.equal(menuBlock({ kind: 'best_sellers', items: [{ name: 'Tote' }], pages: [{ url: 'https://x.test/c', type: 'link' }] }), '', 'a shop with only a link and no photos: hidden');
  const pr = menuBlock({ kind: 'prices', items: [], pages: [{ path: P('a.jpg'), type: 'photo' }] });
  assert.match(pr, /<h2 id="mn-h">Prices<\/h2><button[^>]*>Price list<\/button>/); assert.match(pr, /<p class="mv-ft">Prices may change\.<\/p>/);
  assert.match(menuBlock({ kind: 'tickets', items: [{ name: 'Adult', price: 'RM 30', photo_path: P('a.jpg') }] }), /<h2 id="mn-h">Tickets<\/h2>/);
});
await t('W-486: a menu whose pages are only a PDF or a link: Full menu opens the first one; no pin: the sheet has no Directions', async () => {
  const h = menuBlock({ kind: 'menu', items: [{ name: 'Kopi', photo_path: P('k.jpg') }], pages: [{ path: P('m.pdf'), type: 'pdf' }, { url: 'https://www.bunamee.com/menu', type: 'link' }] });
  assert.doesNotMatch(h, /dialog class="mv"|data-mv-open/);
  assert.ok(h.includes(`<a class="mn-full" href="${menuImg(P('m.pdf'), 0)}" target="_blank" rel="noopener">Full menu</a>`));
  assert.match(h, /data-mi-full>Full menu<\/button><\/div>/); assert.doesNotMatch(h, /class="mi-d"/);
});
await t('escaping: a dish name with markup stays text, in the card and in the sheet data', async () => {
  const h = menuBlock({ kind: 'menu', items: [{ name: '<img src=x onerror=alert(1)></script>', price: '"RM 1"', photo_path: P('a.jpg') }] });
  assert.doesNotMatch(h, /<img src=x/); assert.match(h, /&lt;img src=x/); assert.doesNotMatch(h, /<\/script><\/script>|alert\(1\)><\/script>/);
});

let chromium;
try { ({ chromium } = createRequire(process.env.PLAYWRIGHT || '/nonexistent/')('playwright')); } catch { /* none */ }
if (!chromium) console.log('  (playwright not installed: browser checks skipped)');
else {
  const html = await render();
  const b = await chromium.launch();
  const SHOTS = process.env.SHOTS;
  for (const width of [390, 1440]) await t(`W-486 ${width} px: square cards (${width >= 900 ? 190 : 150}), names in 2 lines, no sideways page scroll; a card opens the sheet (photo, name, price, Full menu, Directions); Full menu opens the viewer`, async () => {
    const pg = await b.newPage({ viewport: { width, height: 860 } });
    await pg.route('**/*', (r) => { const u = r.request().url(); if (u.includes('/place/')) return r.fulfill({ status: 200, contentType: 'text/html', body: html }); if (u.includes('supabase.co/storage')) return r.continue(); return r.abort(); });
    await pg.goto(`https://app.unaryx.com/place/${ID}`, { waitUntil: 'load' });
    await pg.locator('#mn-h').scrollIntoViewIfNeeded(); await pg.waitForTimeout(1500);
    const g = await pg.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(); const n = getComputedStyle(document.querySelector('.mn-it .n')); return { im: r('.mn-it .im'), btn: r('.mn-full'), sec: r('section.mn'), sw: document.documentElement.scrollWidth, vw: innerWidth, lh: parseFloat(n.lineHeight), nh: r('.mn-it .n').height, pfs: parseFloat(getComputedStyle(document.querySelector('.mn-it .m')).fontSize) }; });
    assert.ok(Math.abs(g.im.width - g.im.height) < 1, 'square photo'); assert.equal(Math.round(g.im.width), width >= 900 ? 190 : 150);
    assert.ok(g.sw <= g.vw, 'no sideways scroll'); assert.ok(g.nh <= g.lh * 2 + 1, 'name at most 2 lines'); assert.equal(g.pfs, 17);
    assert.ok(g.btn.height >= 44, 'button tap target');
    if (width < 900) assert.ok(Math.abs(g.btn.width - (g.sec.width)) < 40, 'full width on a phone'); else assert.ok(g.btn.width < 200, 'its own width on the web');
    if (SHOTS) await pg.locator('section.mn').screenshot({ path: `${SHOTS}/w486-${width}-section.png` });
    await pg.click('[data-mi="1"]'); await pg.waitForTimeout(900);
    const sh = await pg.evaluate(() => { const d = document.querySelector('dialog.mi'); return { open: d.open, n: d.querySelector('#mi-n').textContent, p: d.querySelector('.mi-p').textContent, src: d.querySelector('.mi-im').src }; });
    assert.ok(sh.open); assert.equal(sh.n, BUNAMEE.items.filter((x) => x.photo_path)[1].name); assert.match(sh.src, /width=800/);
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/w486-${width}-sheet.png` });
    await pg.click('[data-mi-full]'); await pg.waitForTimeout(500);
    assert.equal(await pg.evaluate(() => document.querySelector('dialog.mi').open), false);
    assert.equal(await pg.evaluate(() => document.querySelector('dialog.mv').open), true); assert.equal(await pg.textContent('.mv-n'), '1 of 3');
    await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(700); assert.equal(await pg.textContent('.mv-n'), '2 of 3');
    await pg.click('[data-mv-close]');
    await pg.click('[data-mi="0"]'); await pg.waitForTimeout(200); await pg.keyboard.press('Escape'); assert.equal(await pg.evaluate(() => document.querySelector('dialog.mi').open), false);
    await pg.click('.mn-full'); assert.equal(await pg.evaluate(() => document.querySelector('dialog.mv').open), true);
    await pg.close();
  });
  await b.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed'); process.exit(bad ? 1 : 0);
