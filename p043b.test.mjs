// P-043 (Dex 25 Dec 04:06, Ops - Design 04:24): the owner's story on the place's page, to read only. SQL: panel-2512-place-story.sql.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p043b');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel/campaigns', q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const rows = (p, sec) => p.$$eval(sec + ' .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const rpc = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  const main = async (p) => (await p.innerText('#cm-main')).replace(/\s+/g, ' ').trim(), save = async (p) => (await rpc(p, 'panel_lead_save')).pop(), row = (p, n) => p.locator('#cm-main .hm-r', { hasText: n }).first(), sec = (p, n) => p.locator('.pl-s', { has: p.locator('h3', { hasText: n }) });
  const small = (p) => p.evaluate(() => [...document.querySelectorAll('#hm-pr :is(button, a), #pz-main :is(button, a, input, select)')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return r.height + (e.matches('.sc-sw') ? 18 : 0) < 44 ? (e.innerText || e.id) + ' ' + Math.round(r.height) : null; }).filter(Boolean));
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };
  const P = '/panel/places', pz = async (p) => (await p.innerText('#pz-main')).replace(/\s+/g, ' ').trim(), find = async (p, q) => { await p.fill('#pz-q', q); await p.click('#pz-find [type="submit"]'); await p.waitForTimeout(700); }, r1 = (p, n) => p.locator('#pz-main .hm-r', { hasText: n }).first(), calls = (p, n) => p.evaluate((n) => (window.__pz || []).filter((x) => x[0] === n).map((x) => x[1]), n), opn = async (p, n) => { await r1(p, n).locator('[data-pz-go]').last().click(); await p.waitForTimeout(800); }, toast = async (p) => { await p.getByText('Undo', { exact: true }).last().click(); await p.waitForTimeout(700); };
  const id = (n) => 'f1f1f1f1-0000-4000-8000-00000000' + n, txt = async (p, s) => (await p.innerText(s)).replace(/\s+/g, ' ').trim(), last = (p, n) => p.evaluate((n) => (window.__rpc.filter((x) => x[0] === n).pop() || [])[1], n), fine = async (p, w, g, s) => { assert.equal(await wide(p), true, 'sideways'); assert.deepEqual(await p.evaluate(low, s || '#pz-main'), []); if (w < 600) assert.deepEqual(await small(p), []); await shot(p, g, 1); };
  const S = 'Kak Ros opened with one stove in 1998.\n\nToday her children cook beside her, and the sambal is still made by hand every morning. Come early.', page = async (th, w, own, live) => { const { ctx, p } = await panel(th, w, P + '/p-' + id(live ? 2501 : 2507), '&biz=1'); await p.waitForSelector('#pz-look'); await p.evaluate(([own, live]) => { pzCur.owners = (pzCur.owners || []).map((o) => ({ ...o, ...own })); if (!live) { pzCur.hidden = true; pzCur.row = { missing: [], wait: true }; } pzPage(); }, [own, live]); return { ctx, p }; };
  for (const [th, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t(th + ' ' + w + ': their story between How it looks and Owner, all of it, to read only', async () => { const { ctx, p } = await page(th, w, { story: S, story_lang: 'en' }); assert.match(await txt(p, '#pz-story'), /^Their story Kak Ros opened .* Come early\.$/); assert.equal(await p.locator('#pz-story button, #pz-story input, #pz-story textarea').count(), 0); assert.equal(await p.getAttribute('.pz-st', 'lang'), 'en');
    const h = await p.$$eval('#pz-main h3', (x) => x.map((e) => e.textContent)); assert.deepEqual(h.slice(h.indexOf('How it looks'), h.indexOf('How it looks') + 3), ['How it looks', 'Their story', 'Owner']); await fine(p, w, 'story-' + th + '-' + w); await ctx.close(); });
  await t('none yet: Not added yet on a waiting place, no card on a live one', async () => { for (const [live, want] of [[false, 1], [true, 0]]) { const { ctx, p } = await page('light', 1440, {}, live); assert.equal(await p.locator('#pz-story').count(), want); if (want) { assert.match(await txt(p, '#pz-story'), /^Their story Not added yet$/); await fine(p, 1440, 'story-none-light-1440'); } await ctx.close(); } });
  await t('a live place shows a story too; words are shown as written, never as code; no language is fine', async () => { const { ctx, p } = await page('light', 1440, { story: '<b>Hi</b> & "you"', story_lang: null }, true); assert.equal(await p.innerText('.pz-st'), '<b>Hi</b> & "you"'); assert.equal(await p.locator('.pz-st b').count(), 0); assert.equal(await p.getAttribute('.pz-st', 'lang'), null); await ctx.close(); });
  await t('600 letters with no space stay inside the card on a phone', async () => { const { ctx, p } = await page('dark', 390, { story: 'a'.repeat(600), story_lang: 'ms' }); assert.equal((await p.innerText('.pz-st')).length, 600); assert.equal(await wide(p), true); await ctx.close(); });
  await t('Changes says the owner changed their story', async () => { const { ctx, p } = await page('light', 1440, {}); assert.equal(await p.evaluate(() => pzChange({ by: 'owner', field: 'owner_story' })), 'The owner changed their story'); await ctx.close(); });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
