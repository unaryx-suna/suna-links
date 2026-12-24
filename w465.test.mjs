// W-465 (Ops - Design 19 Dec, Brian approved): Places > Menus and claims. Chips, the claim side panel (proof, checks, No / Ask for more /
// Approve), a place's Menu (our team fixes it, Hide menu) and Changes (Undo), pin checks. Light and dark, 390 and 1440.
// (from w458's harness) events pay a flat RM70 when the objective is met, never hours. Grid event cell 'RM70 if objective met'
// and no event hours in the week line; Panel Team > Pay 'Events' (one row per person per event, Objective met once the day has passed,
// 'To decide' count); Me's payday card 'Events: RM70 × n' and 'n waiting for an answer'. Light and dark, 390 and 1440.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0; const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w465');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function(cut('/* PM-LOGIC-START */', '/* PM-LOGIC-END */') + '\nreturn { pmMethod, pmChecks, pmClaimSub, pmWaiting, pmMenuLine, pmChange };')();
await t('words: methods, checks (unused greyed, domain matched by the server), waiting line, menu line, change line', () => {
  const c = { place: 'Warung Mak Nadia', address: 'Jalan Telawi 3', method: 'licence', email: 'n@gmail.com', checks: { licence_name: 'match' }, name: 'Nadia Rahman', menu_waiting: true, menu_items: 4, kind: 'menu' };
  assert.equal(L.pmMethod(c), 'SSM or premise licence'); assert.equal(L.pmMethod({ method: 'email_domain', email: 'a@warungmak.my' }), 'Email at warungmak.my');
  assert.deepEqual(L.pmChecks(c).map((x) => x[2]), ['match', 'check', 'unused', 'unused']); assert.equal(L.pmChecks(c)[1][1], 'Address: on the licence. Listing: Jalan Telawi 3');
  assert.deepEqual(L.pmChecks({ method: 'email_domain', email: 'a@warungmak.my', domain_match: true, website: 'https://www.warungmak.my/menu' }).map((x) => x[2]), ['unused', 'unused', 'match', 'unused']);
  assert.equal(L.pmChecks({ method: 'email_domain', email: 'a@warungmak.my', domain_match: true, website: 'https://www.warungmak.my/menu' })[2][1], 'Email domain: warungmak.my. Listing: warungmak.my');
  assert.equal(L.pmWaiting(c), 'Nadia started a menu: 4 dishes, waiting on this.'); assert.equal(L.pmWaiting({ ...c, menu_waiting: false }), '');
  assert.equal(L.pmClaimSub({ ...c, status: 'ask_more' }, '11:40 AM'), 'SSM or premise licence. Asked for more'); assert.equal(L.pmClaimSub({ ...c, status: 'checking' }, '11:40 AM'), 'SSM or premise licence. 11:40 AM');
  assert.equal(L.pmMenuLine({ items: [1, 2, 3, 4], pages: [1, 2, 3] }, 'menu'), '4 dishes and 3 pages'); assert.equal(L.pmMenuLine({ items: [], pages: [] }, 'menu'), 'No menu yet'); assert.equal(L.pmMenuLine({ items: [1] }, 'tickets'), '1 ticket');
  assert.equal(L.pmChange({ field: 'location', metres: 340 }), 'Pin moved 340 m'); assert.equal(L.pmChange({ field: 'hours' }), 'Opening hours');
});
await t('markup: Places has Menus and claims after Review; no middot in the new block; admin only', () => {
  assert.match(html, /\['places', 'Places', 'places', \[\['spots', 'Places', 'all'\][^\n]*?\['review', 'Review', 'review'\], \['pmenu', 'Menus and claims', 'menus'\]/);
  assert.doesNotMatch(cut('/* ── W-465 (Ops - Design 19 Dec', '/* ── P-012 and P-013 Leads'), /·/);
  assert.match(html, /\$\('menu-pmenu'\)\.hidden = !profile\.is_admin;/);
});
await t('W-483 words: sort ignores leading punctuation; punctuation names spotted; where = city then the address\'s first part', () => {
  const W = new Function(cut('/* PM-LOGIC-START */', '/* PM-LOGIC-END */') + '\nreturn { pmSortKey, pmPunct, pmWhere };')();
  assert.deepEqual([':pluck', 'Bunamee', '_u_n_n_i_e_store', 'apple'].sort((a, b) => W.pmSortKey(a).localeCompare(W.pmSortKey(b))), ['apple', 'Bunamee', ':pluck', '_u_n_n_i_e_store']);
  assert.equal(W.pmPunct(':Dash'), true); assert.equal(W.pmPunct('Bunamee'), false); assert.equal(W.pmPunct('金鏞记'), false); assert.equal(W.pmPunct('7-Eleven'), false);
  const C = [{ id: 'sj', name: 'Subang Jaya' }];
  assert.equal(W.pmWhere({ city_id: 'sj', address: '37 Jalan SS 15/8A, Subang Jaya' }, C), 'Subang Jaya, 37 Jalan SS 15/8A');
  assert.equal(W.pmWhere({ city_id: 'sj', address: 'Subang Jaya' }, C), 'Subang Jaya');
  assert.equal(W.pmWhere({ city_id: null, address: 'Jalan Sultan, KL' }, C), 'Jalan Sultan');
  assert.equal(W.pmWhere({}, C), '');
});
await t('W-480 words: a sheet paste becomes rows (tabs, a one-word line starts a section, two spaces before a price); Save sends named rows, 150 at most', () => {
  const W = new Function(cut('/* PM-LOGIC-START */', '/* PM-LOGIC-END */') + '\nreturn { pmParseList, pmListBody };')();
  assert.deepEqual(W.pmParseList('Noodles\nSignature Sirloin Mee\tRM 38.90\nNavel Three Treasure Mee\tRM 34.90\n\nDrinks\tKopi O\tRM 3.20\nTeh tarik    RM 3.50\nIce lemon tea RM 4\nJust a heading'), [
    { section: 'Noodles', name: 'Signature Sirloin Mee', price: 'RM 38.90' }, { section: 'Noodles', name: 'Navel Three Treasure Mee', price: 'RM 34.90' },
    { section: 'Drinks', name: 'Kopi O', price: 'RM 3.20' }, { section: 'Noodles', name: 'Teh tarik', price: 'RM 3.50' }, { section: 'Noodles', name: 'Ice lemon tea', price: 'RM 4' }]);
  assert.deepEqual(W.pmParseList('Bunamee Ayam Gepuk\t14.90', 'Bunamee'), [{ section: 'Bunamee', name: 'Bunamee Ayam Gepuk', price: '14.90' }]);
  assert.deepEqual(W.pmListBody([{ section: ' Rice ', name: ' Nasi lemak ', price: ' RM 12 ' }, { section: 'x', name: '  ', price: '1' }]), [{ section: 'Rice', name: 'Nasi lemak', price: 'RM 12' }]);
  assert.equal(W.pmListBody([{ name: 'x'.repeat(70) }])[0].name.length, 60, 'the server takes names up to 60');
  assert.equal(W.pmListBody(Array.from({ length: 200 }, (_, i) => ({ name: 'n' + i }))).length, 150);
});
let chromium = null;
try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.css': 'text/css' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url);
    if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1'; const browser = await chromium.launch();
  const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };
  const panel = async (theme, w) => { const ctx = await browser.newContext({ viewport: { width: w, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((th) => { try { localStorage.setItem('suna-panel-theme', th); } catch (e) {} }, theme);
    await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') }); await p.goto(base); await p.waitForTimeout(900);
    await p.evaluate(() => { window.__rpc = []; const f = window.fetch; window.fetch = function (i, init) { const m = /\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(String((i && i.url) || i)); if (m) { let b = null; try { b = JSON.parse(init && init.body); } catch (e) {} window.__rpc.push([m[1], b]); } return f.apply(this, arguments); }; });
    return { ctx, p, errs }; };
  const go = async (theme, w) => { const x = await panel(theme, w); await x.p.evaluate(() => switchTab('pmenu')); await x.p.waitForTimeout(700); return x; };
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`Panel ${theme} ${w}: Claims first; the claim panel with proof, checks, waiting menu; 4.5:1`, async () => {
    const { ctx, p, errs } = await go(theme, w);
    assert.match(await p.innerText('#pm-main'), /^Claims\s*2\s*Food and drink\s*2\s*No menu yet\s*1\s*Pin checks\s*1\s*W\s*Warung Mak Nadia\s*SSM or premise licence\. Today[\s\S]*Kopi Tepi Tasik\s*Call the shop\. Asked for more\s*2 claims$/);
    await p.click('[data-pm-claim]'); await p.waitForTimeout(200);
    const side = await p.innerText('#pm-side');
    assert.match(side, /^Claim: Warung Mak Nadia\s*Nadia Rahman, owner\. nadia\.warung@gmail\.com\. Sent Today/);
    assert.match(side, /Show the proof\s*Matches\s*Name on the licence: Warung Mak Nadia\s*Check\s*Address: on the licence\. Listing: Jalan Telawi 3, Bangsar\s*Not used\s*Email domain\s*Not used\s*Call the shop\s*Nadia started a menu: 4 dishes, waiting on this\./);
    assert.match(side, /Ask for more \(Nadia sees it word for word\)[\s\S]*No\s*Ask for more\s*Approve, they’re in\s*Approve emails Nadia a Log in link and puts the menu live\.$/);
    await p.click('#pm-proof-go'); await p.waitForTimeout(300); assert.ok(await p.$('#pm-proof img'));
    assert.deepEqual(await p.evaluate(low, '#pm-side'), []); assert.deepEqual(await p.evaluate(low, '#pm-main'), []);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/panel-${theme}-${w}-claim.png`, fullPage: w < 600 });
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Panel: a check toggles through panel_place_claim_checks; Ask for more needs a reason; Approve calls panel_decide', async () => {
    const { ctx, p, errs } = await go('dark', 1440);
    await p.evaluate(() => { window.__fn = []; const f = window.fetch; window.fetch = function (i, init) { const u = String((i && i.url) || i); if (/functions\/v1\/place-owner/.test(u)) window.__fn.push(JSON.parse(init.body)); return f.apply(this, arguments); }; });
    await p.click('[data-pm-claim]'); await p.click('[data-pm-ck="address"]'); await p.waitForTimeout(200);
    assert.deepEqual((await p.evaluate(() => window.__rpc)).filter((x) => x[0] === 'panel_place_claim_checks').map((x) => x[1].p_checks), [{ address: 'match' }]);
    assert.match(await p.innerText('#pm-side'), /Matches\s*Address/);
    await p.click('[data-pm-do="ask_more"]'); assert.equal(await p.innerText('#pm-msg'), 'Add what you need from Nadia.');
    await p.fill('#pm-why', 'A photo of the licence on your wall'); await p.click('[data-pm-do="ask_more"]'); await p.waitForTimeout(300);
    const fn = await p.evaluate(() => window.__fn); assert.equal(fn[0].action, 'panel_decide'); assert.equal(fn[0].decision, 'ask_more'); assert.equal(fn[0].reason, 'A photo of the licence on your wall');
    assert.equal(await p.isHidden('#pm-side'), true); assert.equal(await p.innerText('#pm-toast'), 'Asked Nadia for more');
    await p.click('[data-pm-claim]'); await p.click('[data-pm-do="approve"]'); await p.waitForTimeout(300);
    assert.deepEqual((await p.evaluate(() => window.__fn)).map((x) => x.decision), ['ask_more', 'approve']); assert.equal(await p.innerText('#pm-toast'), 'Warung Mak Nadia is Nadia’s now');
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const theme of ['dark', 'light']) await t(`Panel ${theme}: Food and drink, a place's Menu: add a dish, add a page link, Save, Hide menu; Changes with Undo`, async () => {
    const { ctx, p, errs } = await go(theme, 1440);
    await p.click('[data-pm-chip="food_drink"]'); await p.waitForTimeout(400);
    assert.match(await p.innerText('#pm-main'), /Search a place|Fixture place 1[\s\S]*Fixture place 3/);
    await p.click('[data-pm-place]'); await p.waitForTimeout(300);
    assert.match(await p.innerText('#pm-side'), /Menu\s*Changes\s*Must try\s*2 of 8\s*Nasi lemak ayam\s*Rice\. Coconut rice, fried chicken, sambal\s*RM 12\s*Edit\s*Teh tarik\s*Drinks\s*RM 3\.50\s*Edit\s*Add a dish\s*Full menu\s*1 page[\s\S]*Live since [\s\S]*Owned by Nadia Rahman\. Edits here show on Suna and on their page\.\s*Hide menu\s*Save/);
    await p.click('[data-pm-add]'); await p.fill('#pm-n', 'Mee goreng udang'); await p.fill('#pm-p', 'RM 14'); await p.fill('#pm-s', 'Noodles'); await p.click('[data-pm-ok]');
    await p.fill('#pm-purl', 'https://example.test/menu-2.pdf'); await p.click('[data-pm-padd]');
    await p.waitForFunction(() => !document.querySelector('#pm-side img.pm-pth'), null, { timeout: 15000 }).catch(() => {});   // the picture's web request can take a while to fail
    await p.waitForTimeout(300);   // B465-12: a page shows its picture (or a Page tile when it won't load); a PDF is a PDF tile
    assert.deepEqual(await p.$$eval('#pm-side .pm-pg .pm-pth', (a) => a.map((x) => x.tagName === 'IMG' ? 'img' : x.textContent)), ['Page', 'PDF']);
    assert.match(await p.innerText('#pm-side .pm-pages'), /1\s*Page\s*Open page 1\s*Remove\s*⋮⋮\s*2\s*PDF\s*Open the PDF\s*Up\s*Remove\s*Add page photos\s*Up to 18 more\. JPG, PNG, WebP or PDF\./);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/panel-${theme}-1440-menu.png` });
    assert.deepEqual(await p.evaluate(low, '#pm-side'), []);
    await p.click('[data-pm-save]'); await p.waitForTimeout(300);
    const sv = (await p.evaluate(() => window.__rpc)).filter((x) => x[0] === 'panel_place_highlights_save').map((x) => x[1]);
    assert.deepEqual(sv[0].p_body.items.map((x) => [x.name, x.price, x.section, x.id]), [['Nasi lemak ayam', 'RM 12', 'Rice', 'd1'], ['Teh tarik', 'RM 3.50', 'Drinks', 'd2'], ['Mee goreng udang', 'RM 14', 'Noodles', undefined]]);
    assert.deepEqual(sv[0].p_body.pages, [{ url: 'https://example.test/menu-1.jpg' }, { url: 'https://example.test/menu-2.pdf' }]); assert.equal(sv[0].p_publish, true); assert.equal(sv[0].p_hidden, null);
    assert.equal(await p.innerText('#pm-msg'), 'Saved. It’s live on Suna.');
    await p.click('[data-pm-hide]'); await p.waitForTimeout(300); assert.equal((await p.evaluate(() => window.__rpc)).filter((x) => x[0] === 'panel_place_highlights_save').pop()[1].p_hidden, true);
    assert.match(await p.innerText('#pm-side'), /Hidden\. People don’t see this menu\.[\s\S]*Show menu/);
    await p.click('[data-pm-seg="changes"]'); await p.waitForTimeout(300);
    assert.match(await p.innerText('#pm-side'), /Pin moved 340 m\s*Nadia Rahman\. Today[^\n]*\. Waiting for a check\s*The story\s*Nadia Rahman\. Today[^\n]*\s*Undo/);
    await p.click('[data-pm-undo]'); await p.waitForTimeout(300); assert.deepEqual((await p.evaluate(() => window.__rpc)).filter((x) => x[0] === 'panel_place_change_act').map((x) => x[1]), [{ p_id: 92, p_action: 'undo' }]);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Panel 390: Pin checks: Approve sends panel_place_change_act', async () => {
    const { ctx, p, errs } = await go('light', 390);
    await p.click('[data-pm-chip="pins"]'); await p.waitForTimeout(300);
    assert.match(await p.innerText('#pm-main'), /Fixture place 3\s*Pin moved 340 m by Nadia Rahman\. Today[^\n]*\s*See the new pin\s*Decline\s*Approve/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/panel-light-390-pins.png` });
    await p.click('[data-pm-pin="approve"]'); await p.waitForTimeout(300);
    assert.deepEqual((await p.evaluate(() => window.__rpc)).filter((x) => x[0] === 'panel_place_change_act').map((x) => x[1]), [{ p_id: 91, p_action: 'approve' }]);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('W-477: a typed name finds any visible place, not only the chip\'s first ids (Village Park); hidden and merged places stay out', async () => {
    const { ctx, p, errs } = await go('dark', 1440);
    await p.click('[data-pm-chip="food_drink"]'); await p.waitForTimeout(400);
    assert.doesNotMatch(await p.innerText('#pm-main'), /Village Park/, 'not in the chip list');
    await p.fill('#pm-q', 'Village Park');
    assert.match(await p.innerText('#pm-main'), /Searching every place…/);
    await p.waitForTimeout(600);
    assert.match(await p.innerText('#pm-main'), /Village Park Restaurant\s*Culinary Spot/);
    assert.equal(await p.evaluate(() => document.activeElement && document.activeElement.id), 'pm-q', 'typing keeps going');
    await p.click('[data-pm-place]'); await p.waitForTimeout(300); assert.equal(await p.isHidden('#pm-side'), false);
    await p.click('[data-er-x]').catch(() => {}); await p.waitForTimeout(200);
    await p.fill('#pm-q', 'fixture place'); await p.waitForTimeout(600);
    const txt = await p.innerText('#pm-main'); assert.doesNotMatch(txt, /Hidden fixture place|Merged fixture place/);
    await p.fill('#pm-q', 'zzqq'); await p.waitForTimeout(600); assert.match(await p.innerText('#pm-main'), /No place matches that\./);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('W-477 (OPS-439): a dish photo is uploaded into place-menus/<place id>/ and saved as that path (the server takes no links)', async () => {
    const { ctx, p, errs } = await go('dark', 1440);
    await p.evaluate(() => { window.__up = []; const f = window.fetch; window.fetch = function (i, init) { const u = String((i && i.url) || i); if (/storage\/v1\/object\/place-menus\//.test(u)) window.__up.push(u.replace(/^.*object\//, '')); return f.apply(this, arguments); }; });
    await p.click('[data-pm-chip="food_drink"]'); await p.waitForTimeout(400);
    await p.click('[data-pm-place]'); await p.waitForTimeout(300);
    assert.equal(await p.$('#pm-ph'), null, 'no photo link field');
    await p.click('[data-pm-ed="0"]');
    assert.match(await p.innerText('#pm-form'), /Photo \(optional\)/);
    await p.setInputFiles('#pm-file', new URL('./public/cp/coin-face.png', import.meta.url).pathname);
    await p.click('[data-pm-ok]'); await p.waitForTimeout(400);
    const up = await p.evaluate(() => window.__up); assert.equal(up.length, 1); assert.match(up[0], /^place-menus\/[0-9a-f-]{36}\/dish-[a-z0-9]+\.png$/);
    await p.click('[data-pm-save]'); await p.waitForTimeout(300);
    const sv = (await p.evaluate(() => window.__rpc)).filter((x) => x[0] === 'panel_place_highlights_save').map((x) => x[1]);
    assert.equal(sv[0].p_body.items[0].photo_path, up[0].replace('place-menus/', ''));
    assert.match(sv[0].p_body.items[0].photo_path, /^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,80}$/, 'the shape place_highlights_clean takes');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('W-478 (OPS-441): Add page photos uploads several at once into place-menus/<place id>/ and saves {path}; a pasted signed place-menus link saves as its path; Up and drag reorder', async () => {
    const { ctx, p, errs } = await go('dark', 1440);
    await p.evaluate(() => { window.__up = []; const f = window.fetch; window.fetch = function (i, init) { const u = String((i && i.url) || i); if (/storage\/v1\/object\/place-menus\//.test(u)) window.__up.push(u.replace(/^.*object\//, '')); return f.apply(this, arguments); }; });
    await p.click('[data-pm-chip="food_drink"]'); await p.waitForTimeout(400);
    await p.click('[data-pm-place]'); await p.waitForTimeout(300);
    const pic = new URL('./public/cp/coin-face.png', import.meta.url).pathname;
    await p.setInputFiles('#pm-pfiles', [pic, pic, pic]); await p.waitForTimeout(900);
    const up = await p.evaluate(() => window.__up); assert.equal(up.length, 3); for (const u of up) assert.match(u, /^place-menus\/[0-9a-f-]{36}\/page-[a-z0-9]+\.png$/);
    assert.equal(await p.innerText('#pm-pmsg'), '3 pages added. Save to put them live.');
    assert.equal(await p.locator('#pm-side .pm-pg[data-pm-pi]').count(), 4);
    const id = up[0].split('/')[1];
    await p.fill('#pm-purl', `https://voogrbonwmvfwtgzzrxc.supabase.co/storage/v1/object/sign/place-menus/${id}/scan-1.jpg?token=abc`); await p.click('[data-pm-padd]');
    await p.click('[data-pm-pup="4"]');   // the pasted page moves above the third upload
    await p.dragAndDrop('[data-pm-pi="0"]', '[data-pm-pi="2"]');   // the old link page moves to third
    await p.click('[data-pm-save]'); await p.waitForTimeout(300);
    const pages = (await p.evaluate(() => window.__rpc)).filter((x) => x[0] === 'panel_place_highlights_save').pop()[1].p_body.pages;
    const P = up.map((u) => ({ path: u.replace('place-menus/', '') }));
    assert.deepEqual(pages, [P[0], P[1], { url: 'https://example.test/menu-1.jpg' }, { path: `${id}/scan-1.jpg` }, P[2]]);
    for (const g of pages) if (g.path) assert.match(g.path, /^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,80}$/, 'the shape place_highlights_clean takes');
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const theme of ['dark', 'light']) await t(`W-483 Panel ${theme} 390: rows say city and address; a city filter when the list spans cities; ':Dash' left out of the browse, found by a search; sorted ignoring punctuation`, async () => {
    const { ctx, p, errs } = await panel(theme, 390);
    await p.evaluate(() => { location.hash = ''; }); 
    await p.click('[data-pm-chip="food_drink"]').catch(async () => { await p.evaluate(() => switchTab('pmenu')); await p.waitForTimeout(500); await p.click('[data-pm-chip="food_drink"]'); });
    await p.waitForTimeout(400);
    await p.evaluate(() => { cities.push({ id: 'sj-test', name: 'Subang Jaya' }); pmPlaces.push({ id: 'd1', name: ':Dash', category: 'Cafe' }, { id: 'b1', name: 'Bunamee', category: 'Restaurant', city_id: 'sj-test', address: '37 Jalan SS 15/8A, Subang Jaya' }, { id: 'k1', name: 'Kim Yong Gee', category: 'Restaurant', city_id: 'sj-test', address: 'Jalan SS 15/4' }); pmDraw(); });
    const txt = await p.innerText('#pm-main .pm-list');
    assert.match(txt, /Bunamee\s*Restaurant\. Subang Jaya, 37 Jalan SS 15\/8A/);
    assert.match(txt, /Fixture place 1\s*[^\n]*Kuala Lumpur/);
    assert.doesNotMatch(txt, /:Dash/);
    const names = await p.$$eval('#pm-main .pm-row b', (a) => a.map((x) => x.textContent));
    assert.deepEqual(names, [...names].sort((a, b) => a.replace(/^[^\p{L}\p{N}]+/u, '').toLowerCase().localeCompare(b.replace(/^[^\p{L}\p{N}]+/u, '').toLowerCase())));
    assert.deepEqual(await p.$$eval('#pm-city option', (a) => a.map((x) => x.textContent)), ['Every city', 'Kuala Lumpur', 'Subang Jaya']);
    assert.ok(await p.$eval('#pm-city', (e) => parseFloat(getComputedStyle(e).fontSize) >= 16), 'select 16px');
    await p.selectOption('#pm-city', 'sj-test'); await p.waitForTimeout(100);
    assert.deepEqual(await p.$$eval('#pm-main .pm-row b', (a) => a.map((x) => x.textContent)), ['Bunamee', 'Kim Yong Gee']);
    await p.selectOption('#pm-city', ''); await p.fill('#pm-q', 'dash'); await p.waitForTimeout(100);
    assert.match(await p.innerText('#pm-main .pm-list'), /:Dash/);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'no sideways scroll');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/w483-${theme}-390.png` });
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const theme of ['dark', 'light']) await t(`W-485 Panel ${theme} 390: 'Photographed at the venue' credits the place (no link, '(formerly …)' left out); after Save, 'Open it' and 'Add its menu' (waits while uploading)`, async () => {
    const { ctx, p, errs } = await panel(theme, 390);
    await p.evaluate(() => { switchTab('capture'); cap.name = 'Bunamee (formerly Kim Yong Gee)'; window.__cr = askCredit({ what: 'Cover' }); });
    await p.click('#cr-venue');
    assert.equal(await p.textContent('#cr-venue-note'), 'Their own menu, poster or sign, photographed at the place. Credited to Bunamee. No link needed.');
    assert.equal(await p.isHidden('#cr-other-box'), true); assert.equal(await p.getAttribute('#cr-venue', 'aria-pressed'), 'true'); assert.equal(await p.getAttribute('#cr-mine', 'aria-pressed'), 'false');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/w485-${theme}-credit.png` });
    await p.click('#cr-save');
    assert.deepEqual(await p.evaluate(() => window.__cr), { source: 'business', ref: 'business:photographed at the venue', photographer: 'Bunamee' });
    // reopening a venue-credited cover starts on the venue chip
    await p.evaluate(() => { window.__cr = askCredit({ start: { source: 'business', ref: 'business:photographed at the venue', photographer: 'Bunamee' } }); });
    assert.equal(await p.getAttribute('#cr-venue', 'aria-pressed'), 'true'); await p.click('#cr-close');
    // after Save
    await p.evaluate(() => { showSavedNext({ id: '00000000-0000-4000-8000-000000000001', name: 'Fixture place 1', category: 'Restaurant' }); window.__q = true; window.placeInQueue = async () => window.__q; });
    assert.equal(await p.isVisible('#saved-open'), true); assert.equal(await p.isVisible('#saved-menu'), true);
    await p.click('#saved-menu'); await p.waitForTimeout(200);
    assert.equal(await p.textContent('#saved-next-note'), 'Still uploading. Try again in a moment.');
    await p.evaluate(() => { window.__q = false; }); await p.click('#saved-menu'); await p.waitForTimeout(900);
    assert.equal(await p.isHidden('#pane-pmenu'), false, 'Menus and claims open');
    assert.match(await p.innerText('#pm-side'), /Menu\s*Changes/);
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const [theme, w] of [['dark', 1440], ['light', 390]]) await t(`W-480 Panel ${theme} ${w}: Price list: add a row, paste from a sheet, edit, remove; Save sends 'list'; a server without the list says so`, async () => {
    const { ctx, p, errs } = await panel(theme, w);
    await p.evaluate(() => switchTab('pmenu')); await p.waitForTimeout(400);
    await p.click('[data-pm-chip="food_drink"]'); await p.waitForTimeout(400); await p.click('[data-pm-place]'); await p.waitForTimeout(300);
    assert.match(await p.innerText('#pm-side'), /Price list\s*0 of 150/);
    await p.click('.pm-lpaste summary');
    await p.fill('#pm-lpaste', 'Noodles\nSignature Sirloin Mee\tRM 38.90\nNavel Three Treasure Mee\tRM 34.90\nDrinks\nKopi O\tRM 3.20');
    await p.click('[data-pl-paste]');
    assert.match(await p.innerText('#pm-side'), /Price list\s*3 of 150/);
    assert.equal(await p.textContent('#pm-lmsg'), '3 rows added. Check them, then Save.'); assert.equal(await p.isVisible('#pm-lmsg'), true, 'the note is in view');
    await p.click('[data-pl-add]'); await p.fill('[data-pl-r="3"][data-pl-f="name"]', 'Teh tarik'); await p.fill('[data-pl-r="3"][data-pl-f="price"]', 'RM 3.50');
    await p.fill('[data-pl-r="0"][data-pl-f="price"]', 'RM 39.90');
    await p.click('[data-pl-rm="1"]');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/w480-${theme}-${w}.png`, fullPage: true });
    const wide = await p.evaluate(() => [...document.querySelectorAll('#pm-side *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 4).map((e) => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right)).join(' | '));
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'no sideways scroll: ' + wide + ' sw ' + (await p.evaluate(() => document.documentElement.scrollWidth)));
    assert.ok(await p.$eval('[data-pl-f="name"]', (e) => parseFloat(getComputedStyle(e).fontSize) >= 16), 'inputs 16px');
    await p.click('[data-pm-save]'); await p.waitForTimeout(300);
    const body = (await p.evaluate(() => window.__rpc)).filter((x) => x[0] === 'panel_place_highlights_save').pop()[1].p_body;
    assert.deepEqual(body.list, [{ section: 'Noodles', name: 'Signature Sirloin Mee', price: 'RM 39.90' }, { section: 'Drinks', name: 'Kopi O', price: 'RM 3.20' }, { section: 'Drinks', name: 'Teh tarik', price: 'RM 3.50' }]);
    assert.match(await p.textContent('#pm-msg'), /Saved, but not the price list: the server can’t keep it yet/);
    assert.match(await p.innerText('#pm-side'), /Price list\s*3 of 150/, 'kept on screen');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Panel: a slow answer never lands on top of a newer tap: filters, places and a closed panel', async () => {
    const { ctx, p, errs } = await go('dark', 1440);
    await p.evaluate(() => { window.__slow = () => 0; const f = window.fetch; window.fetch = async function (i, init) { const m = /\/rpc\/([a-z0-9_]+)/.exec(String((i && i.url) || i)); let b = {}; try { b = JSON.parse(init && init.body) || {}; } catch (e) {} const ms = m ? window.__slow(m[1], b) : 0; const r = await f.apply(this, arguments); if (ms) await new Promise((ok) => setTimeout(ok, ms)); return r; }; });
    await p.evaluate(() => { window.__slow = (n, b) => (n === 'panel_place_chip_ids' && b.p_chip === 'food_drink' ? 1200 : 0); });
    await p.evaluate(() => { document.querySelector('[data-pm-chip="food_drink"]').click(); }); await p.waitForTimeout(300);
    await p.evaluate(() => { pmChip = 'no_menu_yet'; pmRender(); }); await p.waitForTimeout(500); await p.evaluate(() => { document.querySelector('#pm-main .pm-list').dataset.mark = '1'; }); await p.waitForTimeout(1300); assert.equal(await p.locator('#pm-main .pm-list[data-mark]').count(), 1, 'the first filter came late and changed nothing'); assert.equal(await p.locator('[data-pm-chip].on').getAttribute('data-pm-chip'), 'no_menu_yet');
    await p.evaluate(() => { window.__slow = () => 0; pmChip = 'food_drink'; return pmRender(); }); await p.waitForTimeout(300);
    const ids = await p.evaluate(() => { const a = pmPlaces[0], b = Object.assign({}, a, { id: '00000000-0000-4000-8000-0000000000bb', name: 'Second place' }); window.__slow = (n, q) => (n === 'panel_place_highlights' && q.p_landmark_id === a.id ? 1000 : 0); pmSel = 'p:' + a.id; pmSeg = 'menu'; pmPlaceSide(a); pmSel = 'p:' + b.id; pmPlaceSide(b); return a.name; });
    await p.waitForTimeout(1700); const side = await p.innerText('#pm-side'); assert.match(side, /Second place/); assert.ok(!side.includes(ids), 'the first place came late');
    await p.evaluate(() => { const a = pmPlaces[0]; pmSel = 'p:' + a.id; pmPlaceSide(a); }); await p.click('#pm-side [data-er-x]'); await p.waitForTimeout(1500); assert.equal(await p.isHidden('#pm-side'), true, 'closed stays closed');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed'); process.exit(bad ? 1 : 0);
