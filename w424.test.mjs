// W-424 staff documents (Brian 14 Dec). Me > Getting started (GUIDE.md v2) has an item per document: IC front + back and
// Citizen / PR; bank; EPF, SOCSO, TIN each with 'I don't have one yet'; LINDUNG Opt out / Stay in; the agreement only where
// staff.docs_agreement. Status Not sent / Sent <date> / Checked. Staff see file names only. Brian's Team > person: View (60 s
// signed link) and Mark checked; nothing else can open a file (database tested on live, rolled back; see STATUS).
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w424');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function('const SD_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/heic": "heic", "image/heif": "heif", "application/pdf": "pdf" };' + cut('/* SD-LOGIC-START */', '/* SD-LOGIC-END */') + '\nreturn { sdStatus, sdExt, sdFilesAfter, sdFileLine };')();
await t('logic: status words, allowed types only, IC keeps a front and a back', () => {
  assert.deepEqual(L.sdStatus(null), ['', 'Not sent']);
  assert.deepEqual(L.sdStatus({ sent_at: '2026-12-14T06:00:00Z' }), ['sent', 'Sent 14 Dec']);
  assert.deepEqual(L.sdStatus({ sent_at: '2026-12-14T06:00:00Z', checked_at: '2026-12-14T07:00:00Z' }), ['ok', 'Checked']);
  assert.equal(L.sdExt('image/jpeg', 'x'), 'jpg'); assert.equal(L.sdExt('', 'IMG_1.HEIC'), 'heic'); assert.equal(L.sdExt('application/zip', 'a.zip'), null); assert.equal(L.sdExt('', 'a.exe'), null);
  const a = L.sdFilesAfter('ic', [], { side: 'front', path: 'f1' }), b = L.sdFilesAfter('ic', a, { side: 'back', path: 'b1' }), c = L.sdFilesAfter('ic', b, { side: 'front', path: 'f2' });
  assert.deepEqual(c.map((x) => x.path).sort(), ['b1', 'f2']);
  assert.deepEqual(L.sdFilesAfter('bank', [{ path: 'old' }], { path: 'new' }).map((x) => x.path), ['new']);
  assert.deepEqual(L.sdFilesAfter('agreement', [{ side: 'agreement', path: 'a' }], { side: 'licence', path: 'l' }).map((x) => x.path), ['a', 'l'], 'agreement and licence sit side by side');
  assert.equal(L.sdFileLine([{ side: 'front', name: 'ic-front.jpg', at: '2026-12-14T05:00:00Z' }], 'front').line, 'ic-front.jpg, sent 14 Dec');
});
await t('Getting started is GUIDE.md (v3) word for word; no fields for typed personal details; only file and choice controls', () => {
  const g = readFileSync('/Users/brianwong/Developer/TravelMug/claude/design/staff-onboarding-1412/GUIDE.md', 'utf8');
  const box = cut('<div class="card sm-guide" id="sm-guide">', '<p class="sa-h" id="sa-work-h"');
  const text = box.replace(/<[^>]+>/g, '\n').replace(/&amp;/g, '&').replace(/\n+/g, '\n');
  for (const line of g.split('\n').filter((l) => l.trim() && !l.startsWith('# '))) assert.ok(text.includes(line.replace(/^## |^- /, '').trim()), 'missing: ' + line.slice(0, 60));
  assert.doesNotMatch(box, /<input|<textarea|<select/);
  const code = cut('/* ── W-424', '/** Opens one file in staff-docs');
  assert.doesNotMatch(code, /type="(text|number|tel|email)"|<textarea/, 'no typed fields');
  assert.doesNotMatch(code, /posthog|capture\(|console\.|admin_inbox|functions\.invoke|getPublicUrl/i, 'nothing to analytics, logs, AI or a public URL');
  assert.match(cut('async function tpDocsDraw', "$('tp-close').onclick"), /createSignedUrl\(v\.dataset\.tpView, 60\)/, 'View is a 60 s link');
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH]) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1';
  for (const scheme of ['light', 'dark']) await t(`390 ${scheme}: staff Me > Getting started shows the items with status; uploading saves to the person's own folder`, async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    await ctx.route('https://unaryx.com/api/qr*', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/></svg>' }));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base + '&as=staff'); await p.waitForTimeout(1200);
    await p.evaluate(() => { window.__calls = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__calls.push(['rpc', n, a]); return r(n, a); };
      const sf = db.storage.from.bind(db.storage); db.storage.from = (b) => { const o = sf(b); const up = o.upload.bind(o); o.upload = (path, file, opt) => { window.__calls.push(['upload', b, path, opt && opt.contentType]); return up(path, file, opt); }; return o; }; });
    await p.locator('#sm-tabs button[data-sm="me"]').click(); await p.waitForTimeout(700);
    const list = await p.locator('#sd-list').innerText();
    assert.match(list, /IC, front[\s\S]*ic-front\.jpg, sent \d{1,2} \w{3}[\s\S]*Replace[\s\S]*IC, back[\s\S]*Upload[\s\S]*Citizen or PR[\s\S]*Bank proof[\s\S]*EPF number[\s\S]*SOCSO number[\s\S]*Tax number \(TIN\)[\s\S]*LINDUNG 24 Jam[\s\S]*Opt out[\s\S]*Stay in/);
    assert.equal(await p.locator('#sd-list [data-sd-choice="ic"][data-v="citizen"]').getAttribute('aria-pressed'), 'true');
    assert.doesNotMatch(list, /Signed agreement|Licence/, 'only for staff with the agreement');
    assert.equal(await p.locator('#sm-me .sd-only').first().textContent(), 'Only you and Brian can open your uploads.');   // W-425: she can View her own
    assert.equal(await p.locator('#sm-me a[href*="staff-docs"], #sm-me img[src*="staff-docs"]').count(), 0, 'staff never get a link to a file');
    if (SHOTS) { await p.locator('#sd-list').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${SHOTS}/me-docs-${scheme}-390.png` }); }
    // Bank proof > Upload opens the sheet: Take a photo, Choose a file (no 'I don't have one yet' for the bank)
    await p.locator('.sd-r[data-sd="bank"] [data-sd-open]').click(); await p.waitForTimeout(200);
    assert.equal(await p.locator('#sd-sheet').isVisible(), true); assert.equal(await p.locator('#sd-sheet-h').textContent(), 'Bank proof');
    assert.equal(await p.locator('#sd-none').isVisible(), false);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/upload-sheet-${scheme}-390.png` });
    await p.locator('#sd-file').setInputFiles({ name: 'statement.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') });
    await p.waitForTimeout(800);
    const calls = await p.evaluate(() => window.__calls);
    const up = calls.find((c) => c[0] === 'upload'); assert.ok(up, 'uploaded'); assert.equal(up[1], 'staff-docs'); assert.match(up[2], /^[0-9a-f-]{36}\/bank\/[0-9a-f-]{36}\.pdf$/); assert.equal(up[3], 'application/pdf');
    const save = calls.find((c) => c[0] === 'rpc' && c[1] === 'staff_doc_save'); assert.equal(save[2].p_item, 'bank'); assert.equal(save[2].p_files[0].name, 'statement.pdf');
    // TIN > I don't have one yet; a wrong file type says so
    await p.locator('.sd-r[data-sd="tin"] [data-sd-open]').click(); await p.waitForTimeout(200);
    assert.equal(await p.locator('#sd-none').isVisible(), true);
    await p.locator('#sd-file').setInputFiles({ name: 'virus.exe', mimeType: 'application/x-msdownload', buffer: Buffer.from('x') });
    await p.waitForTimeout(300);
    assert.equal(await p.locator('#sd-sheet-msg').textContent(), 'Use a photo (JPG, PNG or HEIC) or a PDF.');
    await p.locator('#sd-none').click(); await p.waitForTimeout(400);
    assert.ok((await p.evaluate(() => window.__calls)).some((c) => c[1] === 'staff_doc_save' && c[2].p_item === 'tin' && c[2].p_choice === 'none'));
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('1440 Brian: Team > Aina > Documents with View (a 60 s link) and Mark checked', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base); await p.waitForTimeout(1200);
    await p.evaluate(() => { window.__calls = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__calls.push(['rpc', n, a]); return r(n, a); };
      const sf = db.storage.from.bind(db.storage); db.storage.from = (b) => { const o = sf(b); const s = o.createSignedUrl.bind(o); o.createSignedUrl = (path, sec) => { window.__calls.push(['sign', b, path, sec]); return s(path, sec); }; return o; }; window.open = () => ({ close() {}, set location(v) { window.__opened = v; } }); });
    await p.evaluate(() => switchTab('team')); await p.waitForTimeout(500);
    await p.locator('.qt-card:has(.qt-name:text-is("Aina")) .qt-name').click(); await p.waitForTimeout(800);
    await p.evaluate(() => { tpAutoRead = async () => {}; }); await p.locator('[data-tp-tab="docs"]').click(); await p.waitForTimeout(300);   // W-426b: one page, tabs
    assert.equal(await p.locator('#tp-docs').isVisible(), true);
    assert.match(await p.locator('#tp-docs').innerText(), /IC, front[\s\S]*ic-front\.jpg, \d{1,2} \w{3}[\s\S]*View[\s\S]*Mark checked[\s\S]*IC, back[\s\S]*Not sent[\s\S]*Citizen or PR[\s\S]*Citizen[\s\S]*Files open for you only, for 60 seconds\./);
    assert.match(await p.locator('.qt-card:has(.qt-name:text-is("Aina"))').innerText(), /\n1 to check/, 'OD-web-W424-2: its own line');
    assert.match(await p.locator('#tp-docs').innerText(), /LINDUNG 24 Jam\s*(Not chosen|Opt out|Stay in)/, 'OD-web-W424-3');
    assert.equal(await p.locator('[data-tp-tab="docs"]').textContent(), 'Documents'); assert.equal(await p.locator('#team-person-sheet .home-h').count(), 0, 'OD-web-W424-4: no caps labels');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/team-docs-1440.png` });
    await p.locator('[data-tp-view]').first().click(); await p.waitForTimeout(400);
    const sign = (await p.evaluate(() => window.__calls)).find((c) => c[0] === 'sign');
    assert.deepEqual(sign.slice(1), ['staff-docs', sign[2], 60]); assert.match(sign[2], /\/ic\//);
    await p.locator('[data-tp-check="ic"]').click(); await p.waitForTimeout(400);
    const chk = (await p.evaluate(() => window.__calls)).find((c) => c[1] === 'staff_doc_check'); assert.equal(chk[2].p_item, 'ic'); assert.equal(chk[2].p_checked, true);
    // Dex 20:4x: Old versions (n) with Delete, two taps; removes exactly the replaced files
    await p.waitForTimeout(400);
    assert.match(await p.locator('#tp-old').innerText(), /Old versions \(2\)\s*Files replaced by newer ones\s*Delete/);
    await p.evaluate(() => { const sf = db.storage.from.bind(db.storage); db.storage.from = (b) => { const o = sf(b); o.remove = async (names) => { window.__calls.push(['remove', b, names]); return { data: [], error: null }; }; return o; }; });
    await p.locator('[data-tp-olddel]').click();
    assert.equal(await p.locator('[data-tp-olddel]').textContent(), 'Delete for good');
    assert.equal((await p.evaluate(() => window.__calls)).filter((c) => c[0] === 'remove').length, 0, 'the first tap only asks');
    if (SHOTS) await p.locator('#tp-docs').screenshot({ path: `${SHOTS}/team-docs-old-versions-1440.png` });
    await p.locator('[data-tp-olddel]').click(); await p.waitForTimeout(300);
    const rm = (await p.evaluate(() => window.__calls)).find((c) => c[0] === 'remove');
    assert.equal(rm[1], 'staff-docs'); assert.equal(rm[2].length, 2); assert.ok(rm[2].every((n) => /\/(ic|bank)\/old-\d\.jpg$/.test(n)));
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w424 checks pass\n');
process.exit(bad ? 1 : 0);
