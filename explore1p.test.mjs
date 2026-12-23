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
const L = new Function(cut('/* EXPLORE-LOGIC-START */', '/* EXPLORE-LOGIC-END */') + '\nreturn { xpFlag, xpStatus, xpWhen, xpRange, xpState, xpAvg, xpCounts, xpFilter, xpBoard, xpHandle, xpInitial };')();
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
    let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html';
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
  for (const w of [390, 1440]) {
    await t(`${w}: 5a Entries: the four counts, the chips, eight sent entries with red flag labels; unsent left out`, async () => {
      const { ctx, p, errs } = await open('', w);
      await go(p, 'xentries');
      assert.equal(await p.locator('#xp-title').textContent(), 'Kuala Kubu Bharu');
      const labels = await p.locator('#xp-labels').textContent(); assert.match(labels, /Round 1/); assert.match(labels, /Open/);
      assert.equal(await p.locator('#xp-counts .xp-count').count(), 4);
      assert.equal(await p.locator('#xp-table tbody tr').count(), 8);
      const nadia = await p.locator('#xp-table tr', { hasText: '@nadia.wanders' }).textContent(); assert.match(nadia, /93\.0/, 'EX-2: the total out of 100, as on the leaderboard');
      if (w < 600) { assert.ok(await p.locator('#xp-table tr', { hasText: '@daniel.eats' }).locator('.xp-m').isVisible(), 'EX-3: flags and status under the handle'); assert.ok(!(await p.locator('#xp-table th', { hasText: 'Flags' }).isVisible())); }
      const txt = await p.locator('#xp-table').textContent();
      for (const s of ['@nadia.wanders', 'New device', 'Started close', 'Poor GPS', 'New account', 'Attest failed', 'Staff', 'Not scored', 'Shortlist', 'Disqualified', '7 of 7']) assert.ok(txt.includes(s), s);
      assert.ok(!txt.includes('@yusof.rides'), 'not sent: not listed');
      if (w > 900) assert.match(await p.locator('#pn-sec .on').textContent() + await p.locator('#pn-tabs').textContent(), /Explore Malaysia.*Rounds.*Entries.*Judging.*Payouts/s);   // W-439a: the page's tabs
      await shot(p, `5a-entries-${w}`);
      await p.locator('#xp-chips [data-c="flagged"]').click(); assert.equal(await p.locator('#xp-table tbody tr').count(), 5);
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: Judging = only the sent entries you haven't scored`, async () => {
      const { ctx, p, errs } = await open('', w);
      await go(p, 'xjudging');
      assert.equal(await p.locator('#xp-chips [data-c="notscored"]').getAttribute('aria-pressed'), 'true');
      const txt = await p.locator('#xp-table').textContent();
      assert.ok(!txt.includes('@aina.travels') && !txt.includes('@farah.outdoors'), 'scored by me / disqualified: not here');
      assert.ok(txt.includes('@sofia.trails'));
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: 5b scoring: photos with captions and At the stop, no selfies (Brian 13 Dec), 0-10 scores, other judges; Save calls explore_score`, async () => {
      const { ctx, p, errs, storage } = await open('', w);
      await go(p, 'xentries');
      await p.locator('#xp-table tr', { hasText: '@nadia.wanders' }).click(); await p.waitForTimeout(600);
      assert.equal(await p.locator('#xp-e-h').textContent(), '@nadia.wanders');
      assert.match(await p.locator('#xp-e-l').textContent(), /7 of 7 stops/);
      assert.equal(await p.locator('#xp-e-photos figure').count(), 7);
      assert.match(await p.locator('#xp-e-photos').textContent(), /At the stop.*Kaya buns still warm/s);
      assert.equal(await p.locator('#xp-e-selfies, .xp-sf').count(), 0, 'no selfie strip'); assert.doesNotMatch(await p.locator('#xp-entry').innerText().catch(() => ''), /selfie/i);
      assert.equal(await p.locator('#xp-s-photos button').count(), 11);
      assert.match(await p.locator('#xp-others').textContent(), /Brian.*Photos 9, Captions 10/s);
      assert.ok(storage.some((u) => /explore-entries/.test(u)), 'photos are signed links from the private bucket');
      await shot(p, `5b-scoring-${w}`);
      await p.locator('#xp-s-photos button', { hasText: /^9$/ }).click(); await p.locator('#xp-s-captions button', { hasText: /^9$/ }).click();
      await spy(p); await p.locator('#xp-s-save').click();
      const body = (await rpcs(p, 'explore_score'))[0]; assert.equal(body.p_photos, 9); assert.equal(body.p_captions, 9);
      await p.locator('#xp-e-dq').click(); assert.ok(await p.locator('#xp-dq-box').isVisible(), 'Disqualify asks why first');
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: 5c Leaderboard (decided round): weighted columns, Winner, Shortlist / Make winner hidden once there's a winner; Mark paid with a receipt`, async () => {
      const { ctx, p, errs } = await open('&explore=closed', w);
      await go(p, 'xrounds');
      assert.match(await p.locator('#xp-labels').textContent(), /Closed/);
      const txt = await p.locator('#xp-board').textContent();
      for (const s of ['Photos (40)', 'Captions (40)', 'Stops (20)', '@nadia.wanders', '37.0', '36.0', '93.0', 'Winner']) assert.ok(txt.includes(s), s);
      assert.equal(await p.locator('#xp-board tbody tr').count(), 5);
      assert.equal(await p.locator('#xp-board [data-win]').count(), 0, 'one winner per round');
      assert.match(await p.locator('#xp-win').textContent(), /@nadia\.wanders, RM3,000.*Video call done/s);
      assert.match(await p.locator('#xp-win-foot').textContent(), /After Mark paid, the winners page goes live/);
      await shot(p, `5c-leaderboard-${w}`);
      await spy(p); await p.locator('#xp-receipt').fill('https://drive.google.com/r1'); await p.locator('#xp-pay').click();
      assert.equal((await rpcs(p, 'explore_mark_paid'))[0].p_receipt, 'https://drive.google.com/r1');
      assert.deepEqual(errs, []); await ctx.close();
    });
  }
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ explore1p checks pass\n');
process.exit(bad ? 1 : 0);
