// W-425 staff details + Brian's text extraction (Dex 14 Dec 22:5x, 23:0x, 23:2x). Staff Me: My details (optional, Edit,
// Save to staff_details) and View on her own uploads (60 s). Brian: the Details card at the top of Team > person (typed +
// what he saved from Extract text, Copy per field, Copy all, tap to call / WhatsApp / mail, 'Not given'); Extract text runs
// tesseract.js from /vendor in the browser (no request leaves this site), Save goes to staff_payroll_save. The database
// rules are tested on live (rolled back; see STATUS). SHOTS saves 390 light + dark and 1440.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w425');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
const MD = "const tmEsc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;');" + cut('const MD_RACES', '/* MD-LOGIC-END */').replace('/* MD-LOGIC-START */', '');
const L = new Function(MD + cut('/* EX-LOGIC-START */', '/* EX-LOGIC-END */') + '\nreturn { mdAddress, mdRace, mdIntl, mdCardRows, mdCopyAll, exParse, mdMask, mdBreaks };')();
await t('logic: address, race, phone links, the card rows (typed first, then extracted), Copy all, and reading IC / bank text', () => {
  assert.equal(L.mdAddress({ addr_line1: '12 Jalan Contoh 3', postcode: '59100', city: 'Kuala Lumpur', state: 'Kuala Lumpur' }), '12 Jalan Contoh 3, 59100 Kuala Lumpur, Kuala Lumpur');
  assert.equal(L.mdRace({ race: 'other', race_other: 'Kadazan' }), 'Kadazan'); assert.equal(L.mdRace({ race: 'bumi_sabah' }), 'Bumiputera Sabah');
  assert.equal(L.mdIntl('012-345 6789'), '60123456789'); assert.equal(L.mdIntl('+60 12 345 6789'), '60123456789');
  const rows = L.mdCardRows({ staff: { email: 'a@x.com', start: '2026-12-14T02:00:00Z' }, details: { phone: '012-3456789' }, payroll: { ic_name: 'AINA BINTI RAHMAN', ic_number: '990101-14-5678' }, choices: { ic: 'pr', lindung: 'opt_out', epf: 'none' } });
  const get = (k) => rows.find((r) => r[0] === k)[1];
  assert.equal(get('Full name'), 'AINA BINTI RAHMAN', 'extracted name when she typed none'); assert.equal(get('Citizen or PR'), 'PR'); assert.equal(get('LINDUNG 24 Jam'), 'Opt out');
  assert.equal(get('EPF'), 'No number yet'); assert.equal(get('Start date'), '14 Dec 2026'); assert.equal(get('Race'), '');
  assert.equal(rows.length, 18);
  assert.equal(L.mdMask('990101-14-5678'), '•••• 5678'); assert.equal(L.mdMask('512345678901'), '•••• 8901'); assert.equal(L.mdBreaks('aina.r@example.com'), 'aina.<wbr>r@<wbr>example.<wbr>com');
  const all = L.mdCopyAll('Aina', rows); assert.match(all, /^Aina\nFull name: AINA BINTI RAHMAN\nSign-in email: a@x\.com\n/); assert.match(all, /Race: Not given/);
  const ic = L.exParse('ic', 'KAD PENGENALAN\nMALAYSIA\n990101-14-5678\nAINA\nBINTI RAHMAN\n12 JALAN CONTOH 3\nTAMAN CONTOH\n59100 KUALA LUMPUR\nWARGANEGARA\nPEREMPUAN');
  assert.equal(ic.ic_number, '990101-14-5678'); assert.equal(ic.ic_name, 'AINA BINTI RAHMAN'); assert.equal(ic.ic_address, '12 JALAN CONTOH 3, TAMAN CONTOH, 59100 KUALA LUMPUR');
  const bk = L.exParse('bank', 'Maybank2u\nAccount Holder: Aina binti Rahman\nSavings Account 5123 4567 8901\nBalance RM 120.00');
  assert.equal(bk.bank_name, 'Maybank'); assert.equal(bk.bank_account, '512345678901'); assert.equal(bk.bank_holder, 'AINA BINTI RAHMAN');
  assert.equal(L.exParse('tin', 'No. Cukai IG 12345678090').tin_no, 'IG12345678090'); assert.equal(L.exParse('epf', 'KWSP No. Ahli 12345678').epf_no, '12345678');
});
await t('privacy: OCR and PDF files are served from this site; nothing goes to logs, analytics, AI or a public link', () => {
  const code = cut('/** Opens one file in staff-docs', '/* ── W-423 staff availability');
  assert.doesNotMatch(code, /posthog|\bcapture\(|console\.|admin_inbox|functions\.invoke|getPublicUrl|cdn\.|unpkg|jsdelivr|https:\/\/(?!wa\.me)/i);
  assert.match(code, /workerPath: '\/vendor\/ocr\/worker\.min\.js', corePath: '\/vendor\/ocr\/', langPath: '\/vendor\/ocr\/lang'/);
  for (const f of ['ocr/tesseract.min.js', 'ocr/worker.min.js', 'ocr/tesseract-core-simd-lstm.wasm.js', 'ocr/tesseract-core-lstm.wasm.js', 'ocr/lang/eng.traineddata.gz', 'ocr/lang/msa.traineddata.gz', 'pdf/pdf.min.mjs', 'pdf/pdf.worker.min.mjs']) assert.ok(existsSync(new URL('./public/vendor/' + f, import.meta.url)), f);
  assert.match(code, /createSignedUrl\(path, 60\)/);
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH]) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.gz': 'application/gzip', '.wasm': 'application/wasm' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1';
  const QR = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/><rect x="1" y="1" width="3" height="3"/><rect x="6" y="1" width="3" height="3"/><rect x="1" y="6" width="3" height="3"/></svg>';
  const spy = (p) => p.evaluate(() => { window.__c = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__c.push(['rpc', n, a]); return r(n, a); };
    const fr = db.from.bind(db); db.from = (tb) => { const q = fr(tb); const up = q.upsert && q.upsert.bind(q); if (up) q.upsert = (row, o) => { window.__c.push(['upsert', tb, row]); return up(row, o); }; return q; };
    const sf = db.storage.from.bind(db.storage); db.storage.from = (b) => { const o = sf(b); const s = o.createSignedUrl.bind(o); o.createSignedUrl = (path, sec) => { window.__c.push(['sign', b, path, sec]); return s(path, sec); }; return o; }; window.open = () => ({ location: '', close() {} }); });
  for (const scheme of ['light', 'dark']) await t(`390 ${scheme}: My details (Not given, Edit, Save) and View on her own upload`, async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    await ctx.route('https://unaryx.com/api/qr*', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: QR }));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base + '&as=staff'); await p.waitForTimeout(1200); await spy(p);
    await p.locator('#sm-tabs button[data-sm="me"]').click(); await p.waitForTimeout(900);
    assert.match(await p.locator('#md-list').innerText(), /Full name\s*AINA BINTI RAHMAN\s*Phone\s*012-345 6789\s*Personal email\s*Not given[\s\S]*Race\s*Not given\s*Emergency contact\s*Not given\s*Edit/);
    if (SHOTS) { await p.locator('#md-list').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${SHOTS}/me-my-details-${scheme}-390.png` }); }
    await p.locator('#md-edit').click(); await p.waitForTimeout(200);
    assert.equal(await p.locator('#md-full_name').inputValue(), 'AINA BINTI RAHMAN');
    await p.locator('#md-race').selectOption('other'); assert.equal(await p.locator('#md-race_other').isVisible(), true); await p.locator('#md-race_other').fill('Kadazan');
    await p.locator('#md-ec_name').fill('Rahman Ali'); await p.locator('#md-ec_relationship').fill('Father'); await p.locator('#md-ec_phone').fill('013-222 3333');
    await p.locator('#md-state').selectOption('Selangor');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/my-details-sheet-${scheme}-390.png`, fullPage: false });
    await p.locator('#md-save').click(); await p.waitForTimeout(400);
    const up = (await p.evaluate(() => window.__c)).find((c) => c[0] === 'upsert' && c[1] === 'staff_details');
    assert.equal(up[2].race, 'other'); assert.equal(up[2].race_other, 'Kadazan'); assert.equal(up[2].ec_phone, '013-222 3333'); assert.equal(up[2].state, 'Selangor'); assert.equal(up[2].personal_email, null);
    assert.match(await p.locator('#md-list').innerText(), /Race\s*Kadazan\s*Emergency contact\s*Rahman Ali, Father, 013-222 3333/);
    await p.locator('#sd-list [data-sd-view]').first().click(); await p.waitForTimeout(300);
    const sg = (await p.evaluate(() => window.__c)).find((c) => c[0] === 'sign'); assert.equal(sg[1], 'staff-docs'); assert.equal(sg[3], 60); assert.match(sg[2], /\/ic\//);
    assert.equal(await p.locator('#md-list .md-r').count(), 6, 'optional: no badge, no reminder');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('1440 Brian: Details card at the top (Copy, call / WhatsApp / mail, Copy all), Extract text fills fields and saves; the real OCR runs from this site only', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'] });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    const hosts = new Set(); p.on('request', (r) => { const u = new URL(r.url()); if (/\/vendor\//.test(u.pathname)) hosts.add(u.host); });
    await p.goto(base); await p.waitForTimeout(1200); await spy(p);
    await p.evaluate(() => switchTab('team')); await p.waitForTimeout(500);
    await p.evaluate(() => { tpAutoRead = async () => {}; });
    await p.locator('.qt-card:has(.qt-name:text-is("Aina")) .qt-name').click(); await p.waitForTimeout(900);
    await p.locator('[data-tp-tab="details"]').click(); await p.waitForTimeout(400);   // W-426b: one page, tabs
    const card = await p.locator('#tp-det-list').innerText();
    assert.match(card, /Full name\s*AINA BINTI RAHMAN\s*Read from IC\s*Edit\s*Looks right\s*Sign-in email\s*aina@example\.com\s*Copy[\s\S]*Race\s*Malay[\s\S]*Citizen or PR\s*Citizen[\s\S]*IC number\s*•••• 5678\s*Read from IC\s*Edit\s*Looks right[\s\S]*Account number\s*•••• 8901\s*Show\s*Copy[\s\S]*EPF\s*Not given[\s\S]*LINDUNG 24 Jam\s*Not given/);
    assert.doesNotMatch(card, /990101-14-5678|512345678901/, 'OD-web-W425-3: masked until Show');
    const ln = await p.locator('#tp-det-list a').first().evaluate((a) => { const c = getComputedStyle(a); return [c.color, c.textDecorationLine]; }); assert.deepEqual(ln, ['rgb(201, 191, 255)', 'none'], 'OD-web-W425-2');
    const ic = p.locator('.md-r', { hasText: 'Account number' }); await ic.locator('[data-show]').click(); assert.match(await ic.innerText(), /512345678901\s*Hide/);
    await ic.locator('[data-show]').click(); assert.match(await ic.innerText(), /•••• 8901/);
    const em = await p.locator('.md-r', { hasText: 'Personal email' }).locator('.v').evaluate((v) => v.getClientRects().length && v.innerHTML); assert.match(em, /@<wbr>/);
    assert.equal(await p.locator('#tp-det-list a[href="tel:+60123456789"]').count(), 1); assert.equal(await p.locator('#tp-det-list a[href="https://wa.me/60123456789"]').count(), 1);
    assert.equal(await p.locator('#tp-det-list a[href="mailto:aina.r@example.com"]').count(), 1);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/team-details-card-1440.png` });
    await p.locator('#tp-det-all').click(); await p.waitForTimeout(200);
    const clip = await p.evaluate(() => navigator.clipboard.readText()); assert.match(clip, /^Aina\nFull name: AINA BINTI RAHMAN\n[\s\S]*EPF: Not given/);
    // Extract text with a stand-in reader, to check the fields and Save
    await p.evaluate(() => { exImageFrom = async () => 'img'; exWorker = { recognize: async () => ({ data: { text: '990101-14-5678\nAINA\nBINTI RAHMAN\n12 JALAN CONTOH 3\n59100 KUALA LUMPUR\nWARGANEGARA' } }) }; });
    await p.locator('[data-tp-tab="docs"]').click(); await p.waitForTimeout(200);
    await p.locator('[data-tp-ex="ic"]').click(); await p.waitForTimeout(400);
    assert.equal(await p.locator('#ex-ic_name').inputValue(), 'AINA BINTI RAHMAN');
    assert.equal(await p.locator('#ex-sub').textContent(), 'Aina’s IC'); assert.equal(await p.locator('#ex-state').textContent(), '');
    await p.locator('#ex-ic_number').focus(); assert.equal(await p.locator('#ex-ic_number').evaluate((e) => getComputedStyle(e).outlineColor), 'rgb(201, 191, 255)', 'OD-web-W425-4'); assert.equal(await p.locator('#ex-ic_number').inputValue(), '990101-14-5678');
    await p.locator('#ex-ic_name').fill('AINA BINTI RAHMAN ALI');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/extract-text-1440.png` });
    await p.locator('#ex-save').click(); await p.waitForTimeout(400);
    const sv = (await p.evaluate(() => window.__c)).find((c) => c[1] === 'staff_payroll_save');
    assert.deepEqual(sv[2].p_fields, { ic_name: 'AINA BINTI RAHMAN ALI', ic_number: '990101-14-5678', ic_address: '12 JALAN CONTOH 3, 59100 KUALA LUMPUR' });
    // the real reader, loaded from /vendor on this site, reads a drawn line of text
    const text = await p.evaluate(async () => { exWorker = null; const c = document.createElement('canvas'); c.width = 900; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 160); g.fillStyle = '#000'; g.font = 'bold 64px Arial'; g.fillText('990101-14-5678', 40, 105); const w = await exGetWorker(); return (await w.recognize(c)).data.text; });
    assert.match(text.replace(/\s/g, ''), /990101-14-5678/);
    assert.deepEqual([...hosts], [new URL(base).host], 'OCR files come from this site only');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w425 checks pass\n');
process.exit(bad ? 1 : 0);
