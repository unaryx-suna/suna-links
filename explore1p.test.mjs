// EXPLORE-1 Panel (frames claude/design/trip-drop-1112/explore-malaysia-panel.png, 5a-5c): the logic between the EXPLORE
// markers with no browser, then the Panel in fixture mode as an admin (Playwright, when it's there).
// SHOTS=<dir> saves 390 and 1440 shots. `node explore1p.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function(cut('/* EXPLORE-LOGIC-START */', '/* EXPLORE-LOGIC-END */') + '\nreturn { xpFlag, xpStatus, xpWhen, xpRange, xpState, xpAvg, xpCounts, xpFilter, xpBoard, xpHandle, xpInitial, xpAt, xpMine, xpNum };')();
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('explore1p');
const ME = 'me', E = (id, o) => ({ id, social_handle: '@' + id, submitted_at: '2026-02-12T10:40:00Z', status: 'valid', flags: [], ...o });

await t('labels as the frame writes them', () => {
  assert.equal(L.xpFlag('account_new'), 'New account'); assert.equal(L.xpFlag('start_close'), 'Started close'); assert.equal(L.xpFlag('attest_failed'), 'Attest failed');
  assert.equal(L.xpStatus('shortlisted'), 'Shortlist'); assert.equal(L.xpStatus('submitted'), 'Sent');
  assert.equal(L.xpWhen('2026-02-12T10:40:00Z'), '12 Feb, 6:40 PM'); assert.equal(L.xpWhen('2026-02-13T01:12:00Z'), '13 Feb, 9:12 AM');
  assert.equal(L.xpRange('2026-01-29T16:00:00Z', '2026-02-14T15:59:00Z'), '30 Jan to 14 Feb');
  assert.equal(L.xpHandle('nadia'), '@nadia'); assert.equal(L.xpInitial('@nadia.wanders'), 'N');
});
await t('round state: Opens, Open, Closed', () => {
  const r = { release_at: '2026-01-29T16:00:00Z', ends_at: '2026-02-14T15:59:00Z' };
  assert.equal(L.xpState(r, Date.parse('2026-01-20T00:00:00Z')), 'Opens 30 Jan'); assert.equal(L.xpState(r, Date.parse('2026-02-01T00:00:00Z')), 'Open'); assert.equal(L.xpState(r, Date.parse('2026-02-20T00:00:00Z')), 'Closed');
});
await t('W-414: a tie goes to the higher caption score', () => {
  const b = L.xpBoard([{ entry_id: 'p', status: 'valid', judges: 1, photos_avg: 9, captions_avg: 8, total_score: 88 }, { entry_id: 'c', status: 'valid', judges: 1, photos_avg: 8, captions_avg: 9, total_score: 88 }], {});
  assert.deepEqual(b.map((r) => r.entry_id), ['c', 'p']);
});
await t('average score over judges; null when nobody scored', () => {
  assert.equal(L.xpAvg([{ photos: 9, captions: 10 }, { photos: 9, captions: 9 }]), 9.3); assert.equal(L.xpAvg([]), null);
});
await t('times in words; one judge’s score as it counts', () => { assert.equal(L.xpAt('2026-12-24T02:01:00Z'), 'Thu 24 Dec 10:01 AM'); assert.equal(L.xpAt('2027-01-02T03:00:00Z'), 'Sat 2 Jan 11 AM'); assert.deepEqual(L.xpMine(9, 8, 4, 7), { photos: 36, captions: 32, stops: 11.4, total: 79.4 }); assert.equal(L.xpMine(null, 8, 4, 7).total, null); assert.equal(L.xpNum(93), '93'); });
await t('counts: joined / sent / flagged / left to score, zeros left out', () => {
  const es = [E('a'), E('b', { flags: ['staff'], status: 'disqualified' }), E('c', { submitted_at: null, status: 'in_progress' })];
  assert.deepEqual(L.xpCounts(es, { a: [{ judge_id: ME }] }, ME), [['joined', 3], ['entries sent', 2], ['flagged', 1]]);
  assert.deepEqual(L.xpCounts(es, {}, ME).find((c) => c[0] === 'left to score'), ['left to score', 1], 'a disqualified entry is not left to score');
});
await t('entries table: chips, search, flagged first; unsent never listed', () => {
  const es = [E('aina'), E('mei', { flags: ['new_device'] }), E('nadia', { status: 'shortlisted' }), E('yusof', { submitted_at: null, status: 'in_progress' }), E('farah', { status: 'disqualified' })];
  assert.deepEqual(L.xpFilter(es, 'all', '', {}, ME).map((e) => e.id)[0], 'mei');
  assert.ok(!L.xpFilter(es, 'all', '', {}, ME).some((e) => e.id === 'yusof'));
  assert.deepEqual(L.xpFilter(es, 'flagged', '', {}, ME).map((e) => e.id), ['mei']);
  assert.deepEqual(L.xpFilter(es, 'shortlist', '', {}, ME).map((e) => e.id), ['nadia']);
  assert.deepEqual(L.xpFilter(es, 'notscored', '', { aina: [{ judge_id: ME }] }, ME).map((e) => e.id).sort(), ['mei', 'nadia']);
  assert.deepEqual(L.xpFilter(es, 'all', '@NAD', {}, ME).map((e) => e.id), ['nadia']);
});
await t('leaderboard: weighted 40/40/20 as published, highest first, unscored and disqualified left out', () => {
  const rows = [{ entry_id: 'a', status: 'valid', judges: 1, photos_avg: 8.5, captions_avg: 8.3, total_score: 84.3 }, { entry_id: 'n', status: 'winner', judges: 2, photos_avg: 9.25, captions_avg: 9.0, total_score: 93.0 },
    { entry_id: 'd', status: 'valid', judges: 0, total_score: 20 }, { entry_id: 'f', status: 'disqualified', judges: 1, photos_avg: 9, captions_avg: 9, total_score: 92 }];
  const b = L.xpBoard(rows, { photos: 40, captions: 40, completion: 20 });
  assert.deepEqual(b.map((r) => r.entry_id), ['n', 'a']);
  assert.deepEqual([b[0].photos, b[0].captions, b[0].stops, b[0].total], [37, 36, 20, 93]);
  assert.deepEqual([b[1].photos, b[1].captions, b[1].stops], [34, 33.2, 17.1]);
});

let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH, '/Users/brianwong/.npm/_npx/e41f203b7505f1fb/node_modules']) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.css': 'text/css' };
  const srv = createServer((req, res) => {
    let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html';
    const f = new URL('./public' + p, import.meta.url);
    if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f));
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1';
  const browser = await chromium.launch();
  const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const PHOTO = (n) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7FB3D5"/><stop offset="1" stop-color="#D6EAF8"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><path d="M0,200 C100,${140 + n * 7} 250,170 400,${150 + n * 5} L400,300 L0,300Z" fill="#5D8A5E"/><rect x="${60 + n * 20}" y="150" width="90" height="80" fill="#E8D5B5"/></svg>`;
  const open = async (q, w) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 } });
    const storage = [];
    await ctx.route('**/storage/v1/**', (r) => { const u = r.request().url(); storage.push(u); const m = /\/(\d)\.jpg|\/s(\d)\.jpg/.exec(u); if (r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: PHOTO(Number(m && (m[1] || m[2])) || 1) }); return r.continue(); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base + q); await p.waitForTimeout(900);
    return { ctx, p, errs, storage };
  };
  const spy = (p) => p.evaluate(() => { const r = db.rpc.bind(db); window.__rpc = []; db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; });
  const rpcs = async (p, name) => { await p.waitForTimeout(400); return (await p.evaluate(() => window.__rpc)).filter((c) => c[0] === name).map((c) => c[1]); };
  const go = async (p, tab) => { await p.evaluate((t) => switchTab(t), tab); await p.waitForTimeout(500); };
  const shot = async (p, name, full = true) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full }); };
  // P-023: Entries, one entry, Judging, Leaderboard and Payout are their own pages (claude/design/panel-explore-2412/)
  const main = async (p) => (await p.innerText('#xp-main')).replace(/\s+/g, ' ').trim(), rows = (p) => p.$$eval('#xp-main .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim())), row = (p, h) => p.locator('#xp-main .hm-r', { hasText: h });
  const page = async (q, w, th, path) => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: th }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), th); await ctx.route('**/storage/v1/**', (r) => (r.request().method() === 'GET' ? r.fulfill({ status: 200, contentType: 'image/svg+xml', body: PHOTO(3) }) : r.continue())); const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(base.replace('/field?', path + '?') + q); await p.waitForTimeout(1900); await spy(p); return { ctx, p, errs }; };
  const X = '/panel/explore/';
  const fine = async (p, n) => { const r = await p.evaluate(() => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number), f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); }, bg = (e) => { for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x).backgroundColor, m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
      const low = [], tiny = [], purple = []; const dark = !document.documentElement.classList.contains('pnl'); for (const e of document.querySelectorAll('#xp-main *')) { const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (!r.width || !r.height) continue; if (dark) for (const c of [s.color, s.backgroundColor, s.borderTopColor]) if (/^rgb\((90, 68, 200|201, 191, 255)\)/.test(c)) purple.push(e.className); if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) { const a = L(s.color), b = L(bg(e)), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (k < 4.5) low.push(e.textContent.trim().slice(0, 20) + ' ' + k.toFixed(1)); if (parseFloat(s.fontSize) < 14) tiny.push(e.textContent.trim().slice(0, 20)); } }
      return { low, tiny, purple, small: innerWidth < 600 ? [...document.querySelectorAll('#xp-main :is(button, input)')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 44).map((b) => b.innerText) : [], wide: document.scrollingElement.scrollWidth > innerWidth + 1 }; }); assert.deepEqual(r, { low: [], tiny: [], purple: [], small: [], wide: false }, n); };
  for (const th of ['light', 'dark']) for (const w of [1440, 390]) await t(th + ' ' + w + ': every Explore page; 14 px, 44 px, 4.5:1, no sideways scroll, no purple in dark', async () => {
    const { ctx, p, errs } = await page('', w, th, X + 'entries'), g = th + '-' + w; assert.equal(await p.locator('#pn-tabs').isVisible(), false); assert.equal(await p.locator('#pn-sec').isVisible(), false); assert.match(await main(p), /^Back Entries/); assert.match(await main(p), /8 entries/); assert.equal((await rows(p)).length, 8); await fine(p, 'entries'); await shot(p, 'entries-' + g);
    await row(p, '@sofia.trails').locator('[data-xp-open]').click(); await p.waitForTimeout(700); assert.match(await main(p), /^Back @sofia\.trails Valid Disqualify Details Stops 4 of 7 Sent /); assert.match(await main(p), /Phone Same phone as when they joined/); assert.equal(await p.locator('.xp-stop').count(), 4); assert.doesNotMatch(await main(p), /selfie/i); await fine(p, 'one entry'); await shot(p, 'entry-' + g);
    await p.click('[data-xp-out]'); assert.match(await main(p), /^Back Disqualify @sofia\.trails\?/); await fine(p, 'disqualify'); await shot(p, 'disqualify-' + g); await go(p, 'xjudging'); assert.match(await main(p), /left to score/); assert.ok((await rows(p)).every((r) => / Score$/.test(r))); await fine(p, 'judging'); await shot(p, 'judging-' + g);
    await go(p, 'xrounds'); assert.match(await main(p), /^Back Leaderboard .*5 scored/); await fine(p, 'leaderboard'); await shot(p, 'leaderboard-' + g); await p.click('[data-xp-win]'); assert.match(await main(p), /Make @nadia\.wanders the winner\?/); await fine(p, 'winner'); await shot(p, 'winner-' + g); await go(p, 'xpayouts'); assert.match(await main(p), /No winner yet/); await fine(p, 'no winner'); assert.deepEqual(errs, []); await ctx.close();
    const y = await page('&explore=closed', w, th, X + 'payouts'); assert.match(await main(y.p), /^Back Payout Waiting Winner Winner N @nadia\.wanders Total 93 Prize RM3,000/); assert.match(await main(y.p), /The result isn’t public yet/); await fine(y.p, 'payout'); await shot(y.p, 'payout-' + g); await y.p.fill('#xp-ref', 'SUNA-KKB-R1'); await y.p.click('[data-xp-pay]'); await y.p.waitForTimeout(600); assert.match(await main(y.p), /^Back Payout Paid .*The result isn’t public yet .*Reference SUNA-KKB-R1 Undo$/); await fine(y.p, 'paid'); await shot(y.p, 'paid-' + g); assert.deepEqual(y.errs, []); await y.ctx.close();
  });
  await t('entries: search, Status, the score out of 100 with no .0, who is out; unsent never listed', async () => { const { ctx, p } = await page('', 1440, 'light', X + 'entries'); const all = (await rows(p)).join('|'); assert.ok(!all.includes('@yusof.rides')); assert.match(all, /@nadia\.wanders 7 of 7 \w{3} \d+ \w{3} [\d:]+ [AP]M 93 Shortlist Open/); assert.match(all, /Attest failed Not scored Valid Open/); await p.fill('#xp-q', '@NAD'); assert.equal((await rows(p)).length, 1); assert.match(await main(p), /1 entry /); await p.fill('#xp-q', ''); for (const [k, n] of [['flagged', 5], ['out', 1], ['shortlist', 1]]) { await p.click('[data-xp-menu="st"]'); await p.click('[data-xp-pick="' + k + '"]'); assert.equal((await rows(p)).length, n, k); } await p.fill('#xp-q', 'zzz'); assert.match(await main(p), /Nothing matches/); await ctx.close(); });
  await t('scoring from Judging: steppers stop at the top, both are asked for, Save sends 0 to 10 and the row leaves; Back asks when it is not saved', async () => { const { ctx, p } = await page('', 1440, 'light', X + 'judging'); const n = (await rows(p)).length; await row(p, '@sofia.trails').locator('[data-xp-open]').click(); await p.waitForTimeout(500); assert.match(await main(p), /Total Not scored/); await p.click('[data-xp-save]'); assert.match(await main(p), /Score both the photos and the captions\./); for (let i = 0; i < 9; i++) await p.click('[data-xp-step="photos"][data-by="1"]'); assert.equal(await p.innerText('#xp-o-photos'), '36'); await p.click('[data-xp-step="photos"][data-by="1"]'); assert.equal(await p.innerText('#xp-o-photos'), '40'); assert.equal(await p.locator('[data-xp-step="photos"][data-by="1"]').isDisabled(), true); await p.click('[data-xp-step="captions"][data-by="-1"]'); assert.equal(await p.innerText('#xp-o-captions'), '0'); await p.click('[data-xp-step="captions"][data-by="1"]'); assert.equal(await p.innerText('#xp-o-total'), '55.4'); await p.fill('#xp-note-in', 'Good light'); await p.click('[data-xp-back]'); assert.match(await main(p), /Leave without saving\?/); await p.click('[data-xp-stay]'); assert.equal(await p.inputValue('#xp-note-in'), 'Good light'); await p.evaluate(() => { window.__xpFail = 1; }); await p.click('[data-xp-save]'); await p.waitForTimeout(300); assert.match(await main(p), /Didn’t save/); assert.equal(await p.innerText('#xp-o-photos'), '40'); await p.evaluate(() => { window.__xpFail = 0; }); await p.click('[data-xp-save]'); await p.waitForTimeout(700);
    assert.deepEqual((await rpcs(p, 'explore_score')).pop(), { p_entry_id: 'f1f1f1f1-0000-4000-8000-000000003106', p_photos: 10, p_captions: 1, p_note: 'Good light' }); assert.equal((await rows(p)).length, n - 1); await ctx.close(); });
  await t('leaderboard: shortlist with Undo; Make winner asks what was checked, then opens Payout; one winner', async () => { const { ctx, p } = await page('', 1440, 'dark', X + 'rounds'); const r = await rows(p); assert.match(r[0], /^Place 1|^1 /); assert.match(r[0], /@nadia\.wanders 37 36 20 93 Shortlist Make winner$/); await row(p, '@rizal.goes').locator('[data-xp-short]').click(); await p.waitForTimeout(600); assert.equal((await rpcs(p, 'explore_set_status')).pop().p_status, 'shortlisted'); await p.locator('#pl-toast button').click(); await p.waitForTimeout(600); assert.equal((await rpcs(p, 'explore_set_status')).pop().p_status, 'valid');
    await row(p, '@nadia.wanders').locator('[data-xp-win]').click(); await p.click('[data-xp-yes]'); assert.match(await main(p), /Say what you checked\./); assert.equal((await rpcs(p, 'explore_set_status')).length, 2); await p.fill('#xp-why', 'Video call done'); await p.click('[data-xp-yes]'); await p.waitForTimeout(1000); assert.match(await main(p), /^Back Payout Waiting/); assert.equal(await p.evaluate(() => location.pathname), '/panel/explore/payouts'); await go(p, 'xrounds'); assert.equal(await p.locator('[data-xp-win], [data-xp-short]').count(), 0); assert.match((await rows(p))[0], /Winner$/); await ctx.close(); });
  await t('disqualify needs a reason and can be put back; Undo on a payment keeps what was typed; a payment needs a reference', async () => { const { ctx, p } = await page('', 390, 'light', X + 'entries'); await row(p, '@aina.travels').locator('[data-xp-open]').click(); await p.waitForTimeout(500); await p.click('[data-xp-out]'); await p.click('[data-xp-yes]'); assert.match(await main(p), /Say why\./); await p.fill('#xp-why', 'Same photos twice'); await p.click('[data-xp-yes]'); await p.waitForTimeout(600); assert.match(await main(p), /Disqualified Put back/); assert.match(await main(p), /Same photos twice/); await p.click('[data-xp-valid]'); await p.waitForTimeout(600); assert.match(await main(p), /Valid Disqualify/); await ctx.close();
    const y = await page('&explore=closed', 1440, 'light', X + 'payouts'); await y.p.click('[data-xp-pay]'); assert.match(await main(y.p), /Add the bank reference\./); await y.p.fill('#xp-ref', 'ABC123'); await y.p.click('[data-xp-pay]'); await y.p.waitForTimeout(600); const s = (await rpcs(y.p, 'explore_pay')).pop(); assert.equal(s.p_ref, 'ABC123'); assert.match(s.p_day, /^\d{4}-\d{2}-\d{2}$/); await y.p.click('[data-xp-unpay]'); await y.p.waitForTimeout(600); assert.equal(await y.p.inputValue('#xp-ref'), 'ABC123'); assert.match(await main(y.p), /Payout Waiting/); await y.ctx.close(); });
  await t('Back goes to the round’s own page', async () => { const { ctx, p, errs } = await page('', 1440, 'light', X + 'entries'); await p.click('[data-xp-back]'); await p.waitForTimeout(1200); assert.match(await p.evaluate(() => location.pathname), /^\/panel\/campaigns\/explore-/); assert.match(await p.innerText('#cm-main'), /Kuala Kubu Bharu/); await p.click('[data-cm-tab="xjudging"]'); await p.waitForTimeout(800); assert.match(await main(p), /^Back Judging/); assert.deepEqual(errs, []); await ctx.close(); });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ explore1p checks pass\n');
process.exit(bad ? 1 : 0);
