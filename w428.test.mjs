// W-428 Earn RM1 in the Panel (Brian approved 15 Dec 10:21; claude/design/earn-rm1-1512/earn-rm1-joining-v3.png, Panel part;
// Dex's server contract claude/EARN-RM1-SERVER.md, switch off). Waiting on you: 'EARN RM1, IC' rows (IC photo for Brian's
// account only, name, masked IC with Show, date of birth and age, paid to, reason chips, Not approved / Approve) and
// 'EARN RM1, PLACE' rows (photos / video, reason chips, Approve decides the RM1). Sidebar 'Earn RM1' after Shifts: the switch,
// cash outs (Mark paid / Failed), venues, What's happening (not drawn; for Ops - Design). The server enforces who may do what.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w428');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
const L = new Function(cut('/* ER-LOGIC-START */', '/* ER-LOGIC-END */') + '\nreturn { erCount, erRM, erDob, erErr, erFirst };')();
await t('logic: counts, ringgit from sen, date of birth with age, error words', () => {
  assert.equal(L.erFirst('NADIA BINTI ISMAIL'), 'Nadia');
  assert.equal(L.erCount(1, 'video'), '1 video'); assert.equal(L.erCount(3, 'photo'), '3 photos');
  assert.equal(L.erRM(1200), 'RM12'); assert.equal(L.erRM(710), 'RM7.10'); assert.equal(L.erRM(10), 'RM0.10');
  assert.equal(L.erDob('2001-03-12', 25), '12 Mar 2001 (age 25)'); assert.equal(L.erDob(null, 25), 'Age 25');
  assert.match(L.erErr('reason_needed'), /Pick why/); assert.match(L.erErr('terms_or_budget_missing'), /Add the terms and the monthly budget first/);
});
await t('privacy: IC photo and full IC only through Brian\'s account (is_docs_viewer gate), 60 s links, nothing logged', () => {
  const code = cut('/* ── W-428 Earn RM1', '/* ── W-423 staff availability');
  assert.match(code, /createSignedUrl\(path, 60\)/); assert.match(code, /tpIsViewer\(\)\.then/); assert.doesNotMatch(code, /console\.|posthog|getPublicUrl|functions\.invoke/);
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH]) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1';
  const open = async (w) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: w > 600 ? 900 : 844 }, colorScheme: 'dark' });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base); await p.waitForTimeout(1200);
    await p.evaluate(() => { window.__c = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__c.push([n, a]); return r(n, a); };
      const sf = db.storage.from.bind(db.storage); db.storage.from = (b) => { const o = sf(b); const s = o.createSignedUrl.bind(o); o.createSignedUrl = (path, sec) => { window.__c.push(['sign', b, path, sec]); return s(path, sec); }; return o; }; });
    return { ctx, p, errs };
  };
  await t('1440: Waiting on you has the IC row and the place row; the IC detail as drawn; Show; a reason before Not approved; Approve', async () => {
    const { ctx, p, errs } = await open(1440);
    await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(1400);
    const pane = await p.locator('#pane-wait').innerText(); assert.doesNotMatch(pane, /Invalid Date/, 'a row with no date shows no age');
    assert.match(pane, /Scan and Earn MyKad\s*Nadia wants to join\s*Sent 2 h ago, 10 h left/i); assert.match(pane, /Scan and Earn place\s*Kopi Kaki Collective, logged first\s*3 photos, 1 video/i);
    await p.locator('.wt-row', { hasText: 'Nadia wants to join' }).click(); await p.waitForTimeout(700);
    const d = await p.locator('#wt-detail').innerText();
    assert.match(d, /Nadia wants to join Scan and Earn\s*Check the MyKad matches\. 10 hours left\./);
    assert.match(d, /Name\s*NADIA BINTI ISMAIL\s*MyKad number\s*••••••••4412\s*Show\s*Date of birth\s*12 Mar 2001 \(age 25\)\s*Paid to\s*Touch ’n Go eWallet/);
    assert.match(d, /If not approved, why\s*Photo blurry\s*Name doesn’t match\s*Under 18\s*Other\s*Not approved\s*Approve/);
    const sg = (await p.evaluate(() => window.__c)).find((c) => c[0] === 'sign'); assert.deepEqual([sg[1], sg[3]], ['earn-ic', 60]);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/waiting-ic-1440.png` });
    await p.locator('#er-show').click(); assert.equal(await p.locator('#er-icn').textContent(), '010312-14-4412');
    await p.locator('[data-er="no"]').click(); assert.equal(await p.locator('#er-msg').textContent(), 'Pick why it isn’t approved.');
    assert.equal((await p.evaluate(() => window.__c)).filter((c) => c[0] === 'earn_review_member').length, 0);
    await p.locator('[data-why="Photo blurry"]').click(); await p.locator('[data-er="no"]').click(); await p.waitForTimeout(400);
    const rv = (await p.evaluate(() => window.__c)).find((c) => c[0] === 'earn_review_member')[1]; assert.match(rv.p_user, /2301$/); assert.equal(rv.p_approve, false); assert.equal(rv.p_reason, 'The photo of your MyKad is blurry. Take a new one in good light and send it again.', 'W-429: the message they get is the reason');
    await p.locator('.wt-row', { hasText: 'logged first' }).click(); await p.waitForTimeout(700);
    assert.match(await p.innerText('#wt-detail'), /Approve to use these photos for this place/); assert.doesNotMatch(await p.innerText('#wt-detail'), /RM|pay|paid/i, 'I-876: the photo review says nothing about money');
    assert.equal(await p.locator('#er-media img').count(), 3); assert.equal(await p.locator('#er-media video').count(), 1);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/waiting-place-1440.png` });
    await p.locator('[data-er="yes"]').click(); await p.waitForTimeout(400);
    const rp = (await p.evaluate(() => window.__c)).find((c) => c[0] === 'earn_review_place')[1]; assert.match(rp.p_submission, /2302$/); assert.equal(rp.p_approve, true); assert.equal(rp.p_reason, null);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w428 checks pass\n');
process.exit(bad ? 1 : 0);
