// W-467 (Dex 19 Dec 18:0x): Scan and Earn settings in the Panel. Every earn_update_settings key on the card, Pilot cap added (empty = no cap,
// saved as null), 'Paused by the RM1,000 cap' beside the pause switch when the cap paused it. Light and dark, 390 and 1440.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0; const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w467');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
await t('markup: the card lists every key earn_update_settings takes', () => {
  const set = html.slice(html.indexOf('const ER_SET = ['), html.indexOf('const ER_NULLABLE'));
  for (const k of ['monthly_budget_sen', 'first_sen', 'bonus_sen', 'daily_scan_cap', 'scan_radius_m', 'claim_minutes', 'cashout_min_sen', 'ic_review_hours', 'pilot_cap_sen']) assert.ok(set.includes("'" + k + "'"), k);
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
  const settings = async (theme, w, cfg) => { const x = await panel(theme, w);
    if (cfg) await x.p.evaluate((c) => { const f = window.fetch; window.fetch = function (i, init) { const u = String((i && i.url) || i); if (/rpc\/earn_settings$/.test(u)) return Promise.resolve(new Response(JSON.stringify(c), { headers: { 'Content-Type': 'application/json' } })); if (/rpc\/earn_overview$/.test(u)) return f.apply(this, arguments).then((r) => r.json()).then((o) => new Response(JSON.stringify({ ...o, paused: c.paused }), { headers: { 'Content-Type': 'application/json' } })); return f.apply(this, arguments); }; }, cfg);
    return x; };
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`Panel ${theme} ${w}: Settings shows every setting with Pilot cap RM1,000 from 1 Jan 2027; 4.5:1`, async () => {
    const { ctx, p, errs } = await settings(theme, w); await p.evaluate(() => switchTab('esettings')); await p.waitForTimeout(600);
    const txt = await p.innerText('#er-main');
    assert.match(txt, /Monthly budget[\s\S]*RM300[\s\S]*Everyone after gets\s*RM0\.10[\s\S]*Cash out from\s*RM10[\s\S]*IC checked within\s*How long people are told the check takes\.\s*12 hours[\s\S]*Pilot cap\s*Rewards pause by themselves at this total\. Empty means no cap\. Counts rewards from 1 Jan 2027\.\s*RM1,000/);
    assert.deepEqual(await p.evaluate(low, '#er-main'), []);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/panel-${theme}-${w}-settings.png`, fullPage: w < 600 });
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Panel: Pilot cap saves RM in sen, and empty saves null', async () => {
    const { ctx, p, errs } = await settings('dark', 1440); await p.evaluate(() => switchTab('esettings')); await p.waitForTimeout(600);
    const edit = async (v) => { await p.click('[data-set="pilot_cap_sen"] [data-set-ed]'); await p.fill('[data-set="pilot_cap_sen"] input', v); await p.click('[data-set="pilot_cap_sen"] [data-set-save]'); await p.waitForTimeout(300); };
    await edit('1500'); await edit('');
    assert.deepEqual((await p.evaluate(() => window.__rpc)).filter((x) => x[0] === 'earn_update_settings').map((x) => x[1].p), [{ pilot_cap_sen: 150000 }, { pilot_cap_sen: null }]);
    await p.click('[data-set="daily_scan_cap"] [data-set-ed]'); await p.fill('[data-set="daily_scan_cap"] input', ''); await p.click('[data-set="daily_scan_cap"] [data-set-save]'); await p.waitForTimeout(200);
    assert.equal(await p.innerText('#es-msg'), 'That isn’t a number.', 'only the budget and the cap may be empty');
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const theme of ['dark', 'light']) await t(`Panel ${theme}: paused by the cap shows 'Paused by the RM1,000 cap' beside the switch; Resume calls earn_set_paused(false)`, async () => {
    const { ctx, p, errs } = await settings(theme, 1440, { enabled: true, paused: true, paused_by: 'pilot_cap', pilot_cap_sen: 100000 }); await p.evaluate(() => switchTab('earn')); await p.waitForTimeout(700);
    assert.match(await p.innerText('#er-main .er-sw'), /^Scan and Earn is paused\s*Paused by the RM1,000 cap\s*Raise the cap in Settings before you resume, or the next scan pauses it again\.\s*Resume$/);
    assert.deepEqual(await p.evaluate(low, '#er-main .er-sw'), []);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/panel-${theme}-1440-paused-by-cap.png` });
    await p.click('[data-er-sw="resume"]'); await p.waitForTimeout(300);
    assert.deepEqual((await p.evaluate(() => window.__rpc)).filter((x) => x[0] === 'earn_set_paused').map((x) => x[1]), [{ p_paused: false }]);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Panel: paused by hand shows no cap line', async () => {
    const { ctx, p, errs } = await settings('dark', 1440, { enabled: true, paused: true, paused_by: null, pilot_cap_sen: 100000 }); await p.evaluate(() => switchTab('earn')); await p.waitForTimeout(700);
    assert.match(await p.innerText('#er-main .er-sw'), /^Scan and Earn is paused\s*Nobody can scan or earn until you resume\.\s*Resume$/);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed'); process.exit(bad ? 1 : 0);
