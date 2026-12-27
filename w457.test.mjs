import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function(cut('/* TEAM-LOGIC-START */', '/* TEAM-LOGIC-END */') + '\nreturn { tmEveryoneRows, tmEveryoneLine, TM_QA_STAFF };')();
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w457');
// W-457 (Dex 23:3x, Brian): an event hosted by 'Everyone on <day>' puts every active staff member (not QA) on it, not only the cell's person.
const staff = [{ id: 'k', name: 'Kevena', active: true }, { id: 'l', name: 'Liyana', active: true }, { id: 'f', name: 'Frankie Tan', active: true }, { id: 'x', name: 'Xavier', active: true },
  { id: L.TM_QA_STAFF[0], name: 'sunaqa1', active: true }, { id: L.TM_QA_STAFF[1], name: 'andydroid', active: true }, { id: 'gone', name: 'Old', active: false }];
const base = { staff_id: 'l', day: '2026-12-19', starts_at: '2026-12-19T10:00:00+08:00', ends_at: '2026-12-19T16:00:00+08:00', event_id: 'ev', count_kinds: ['follows'], published: false };
await t("Everyone: Liyana's shift plus the same shift for Kevena, Frankie and Xavier (3 rows); never QA or inactive staff", () => {
  const { rows, busy } = L.tmEveryoneRows(staff, [{ staff_id: 'l', event_id: 'ev' }], base);
  assert.deepEqual(rows.map((r) => r.staff_id), ['k', 'f', 'x']); assert.deepEqual(busy, []);
  assert.deepEqual(rows[0], { staff_id: 'k', day: '2026-12-19', starts_at: base.starts_at, ends_at: base.ends_at, place_kind: 'event', place_id: null, event_id: 'ev', count_kinds: ['follows'], published: false });
  assert.equal(L.tmEveryoneLine(3, []), 'Added to 3 people.');
});
await t('a re-save adds nobody twice; someone with another shift that day is skipped and named', () => {
  const again = L.tmEveryoneRows(staff, ['l', 'k', 'f', 'x'].map((id) => ({ staff_id: id, event_id: 'ev' })), base);
  assert.deepEqual(again.rows, []); assert.equal(L.tmEveryoneLine(0, again.busy), 'Everyone is already on it.');
  const b = L.tmEveryoneRows(staff, [{ staff_id: 'l', event_id: 'ev' }, { staff_id: 'x', event_id: null }], base);
  assert.deepEqual(b.rows.map((r) => r.staff_id), ['k', 'f']); assert.deepEqual(b.busy, ['Xavier']);
  assert.equal(L.tmEveryoneLine(2, b.busy), 'Added to 2 people. Xavier has another shift that day, so isn’t added.');
  assert.equal(L.tmEveryoneLine(0, ['Mei']), 'Mei has another shift that day, so isn’t added.');
  assert.equal(L.tmEveryoneLine(1, ['Xavier', 'Kevena']), 'Added to 1 person. Xavier and Kevena have another shift that day, so aren’t added.');
});
await t('one person: only their own shift (the page asks staff_event_hosts and adds nobody when host_everyone is false)', () => {
  assert.match(html, /if \(!everyone\) return '';/); assert.match(html, /if \(where === 'event' && !all\) line = await tmEveryoneOnEvent\(/);
  assert.match(html, /\.upsert\(rows, \{ onConflict: 'staff_id,day', ignoreDuplicates: true \}\)/, 'never overwrites a shift');
});

let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH]) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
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
  // Thursday 10 Dec in KL, as w402: the fixture's Thursday is at MSpace for everyone, its Saturday at 'Coffee for follows'.
  const open = async (q, w, { geo = null, hhmm = '12:00', scheme = 'dark' } = {}) => {
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: w, height: w < 600 ? 844 : 900 }, ...(geo ? { geolocation: geo, permissions: ['geolocation'] } : {}) });
    await ctx.route('**/api/map*', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="220"><rect width="640" height="220" fill="#E9F2E4"/><circle cx="320" cy="110" r="14" fill="#5A44C8"/></svg>' }));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.clock.install({ time: new Date('2026-12-10T' + hhmm + ':00+08:00') });
    await p.goto(base + q); await p.waitForTimeout(900);
    // Record every RPC the page sends (the fixture answers them in the page).
    await p.evaluate(() => { window.__rpc = []; const f = window.fetch; window.fetch = function (i, init) { const u = String((i && i.url) || i); const m = /\/rest\/v1\/rpc\/([a-z_]+)/.exec(u); if (m) { let b = null; try { b = JSON.parse(init && init.body); } catch (e) {} window.__rpc.push([m[1], b]); } if (/\/rest\/v1\/landmarks\?/.test(u)) window.__lm = (window.__lm || []).concat(u); return f.apply(this, arguments); }; });
    return { ctx, p, errs };
  };
  const shot = async (p, name, full = false) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full }); };
  const goShifts = async (p) => { await p.evaluate(() => switchTab('shifts')); await p.waitForTimeout(500); };

  // Record the shift writes too (the fixture doesn't keep them).
  const writes = (p) => p.evaluate(() => (window.__w || []));
  const hook = (p) => p.evaluate(() => { window.__w = []; const f = window.fetch; window.fetch = function (i, init) { const u = String((i && i.url) || i); if (/\/rest\/v1\/shifts/.test(u) && init && init.method === 'POST') { let b = null; try { b = JSON.parse(init.body); } catch (e) {} window.__w.push([u, b, (init.headers && (init.headers.Prefer || init.headers.prefer)) || '']); } return f.apply(this, arguments); }; });
  for (const w of [1440, 390]) await t(`${w}: New Suna event hosted by 'Everyone on <day>': Save gives everyone else the same shift and says so`, async () => {
    const { ctx, p, errs } = await open('', w); await goShifts(p); await hook(p);
    await p.click('.sh-cell.k-office >> nth=0'); await p.waitForTimeout(300);
    const cell = await p.evaluate(() => ({ id: tmCell.p.id, day: tmCell.day, others: tmStaff.filter((s) => s.id !== tmCell.p.id).map((s) => [s.id, s.name, (tmShifts.find((x) => x.staff_id === s.id && x.day === tmCell.day) || {}).id || null]) }));
    await p.click('#sc-where [data-k="event"]'); await p.click('#sc-new-go'); await p.waitForTimeout(150);
    await p.click('#sc-n-host [data-h="day"]'); await p.fill('#sc-n-name', 'Suna x The Coffee Jam PJ'); await p.fill('#sc-n-place', '3.1478, 101.7136'); await p.click('#sc-n-use'); await p.waitForTimeout(300);
    assert.equal((await p.evaluate(() => window.__rpc)).filter((r) => r[0] === 'panel_hosted_event_set_host')[0][1].p_everyone, true);
    await p.click('#sc-form button[type="submit"]'); await p.waitForTimeout(700);
    const up = (await writes(p)).filter((x) => /on_conflict=staff_id%2Cday|on_conflict=staff_id,day/.test(x[0]));
    const free = cell.others.filter((o) => !o[2]), busy = cell.others.filter((o) => o[2]);
    if (free.length) { assert.equal(up.length, 1, 'one upsert'); assert.deepEqual(up[0][1].map((r) => r.staff_id), free.map((o) => o[0])); assert.match(up[0][2], /ignore-duplicates/); for (const r of up[0][1]) { assert.equal(r.place_kind, 'event'); assert.equal(r.day, cell.day); assert.equal(r.event_id, '5e000003-0000-4000-8000-000000000003'); } }
    else assert.equal(up.length, 0);
    assert.equal((await p.textContent('#pl-toast')).trim(), L.tmEveryoneLine(free.length, busy.map((o) => o[1].split(' ')[0])));
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/${w}-everyone.png` });
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t("one person hosting: Save writes only the cell's own shift", async () => {
    const { ctx, p, errs } = await open('', 1440); await goShifts(p); await hook(p);
    await p.click('.sh-cell.k-office >> nth=0'); await p.waitForTimeout(300);
    await p.click('#sc-where [data-k="event"]'); await p.click('#sc-new-go'); await p.waitForTimeout(150);
    await p.fill('#sc-n-name', 'Just Aina'); await p.fill('#sc-n-place', '3.1478, 101.7136'); await p.click('#sc-n-use'); await p.waitForTimeout(300);
    await p.click('#sc-form button[type="submit"]'); await p.waitForTimeout(700);
    assert.equal((await writes(p)).filter((x) => /on_conflict/.test(x[0])).length, 0); assert.equal(await p.isHidden('#sh-note'), true);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t("an existing event whose host is Everyone: picking it and saving adds everyone too (staff_event_hosts)", async () => {
    const { ctx, p, errs } = await open('&everyone=1', 1440); await goShifts(p); await hook(p);
    await p.click('.sh-cell.k-event >> nth=0'); await p.waitForTimeout(500);
    await p.$eval('#sc-to', (e) => { e.value = '17:00'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await p.click('#sc-form button[type="submit"]'); await p.waitForTimeout(700);
    assert.ok((await p.evaluate(() => window.__rpc)).some((r) => r[0] === 'staff_event_hosts'), 'asks who hosts');
    assert.match(await p.textContent('#pl-toast'), /^(Added to \d+ (person|people)\.|Everyone is already on it\.)/);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed'); process.exit(bad ? 1 : 0);
