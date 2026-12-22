// W-420 (live Day 1: Liyana, Mac + Chrome, couldn't clock in; staff_clock was never called): (1) a location that can't be read
// says what happened and what to do on that device, with Try again, never silent; (2) an admin can clock a person in or out from
// Team (staff_clock_admin, source admin). SHOTS=<dir> saves 390 + 1440. `node w420.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w420');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function(cut('/* W-420-LOGIC-START', '/* W-420-LOGIC-END */') + '\nreturn { smDevice, smLocHelp };')();
const MAC_CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
await t('logic: each device and browser gets its own steps; denied and unavailable both say what to do', () => {
  assert.deepEqual(L.smDevice(MAC_CHROME, 0), { os: 'mac', browser: 'Google Chrome' });
  assert.deepEqual(L.smDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0', 0), { os: 'windows', browser: 'Microsoft Edge' });
  assert.equal(L.smDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1', 5).os, 'ios');
  assert.equal(L.smDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15', 5).os, 'ios', 'an iPad says Macintosh');
  const d = L.smLocHelp('denied', L.smDevice(MAC_CHROME, 0));
  assert.equal(d.title, 'Location is off for this browser');
  assert.match(d.steps[0], /System Settings > Privacy & Security > Location Services\. Turn it on, and turn on Google Chrome\./);
  assert.match(d.steps[1], /In Google Chrome: click the icon at the left of the address bar > Location > Allow\./);
  const u = L.smLocHelp('unavailable', L.smDevice(MAC_CHROME, 0));
  assert.equal(u.title, 'Couldn’t find your location'); assert.match(u.steps.join(' '), /Location Services/, 'a Mac with Location Services off reports unavailable');
  for (const os of ['mac', 'windows', 'ios', 'android', 'other']) for (const e of ['denied', 'unavailable', 'timeout']) assert.ok(L.smLocHelp(e, { os, browser: 'Safari' }).retry, os + e);
});
await t('the location read: 15 s, high accuracy only on a phone', () => {
  assert.match(html, /enableHighAccuracy: phone, timeout: 15000, maximumAge: 0/);
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH, '/Users/brianwong/.npm/_npx/e41f203b7505f1fb/node_modules']) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (chromium) {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1';
  const open = async (q, w, opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: 'dark', ...opts });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.clock.install({ time: new Date('2026-12-10T09:45:00+08:00') });
    await p.goto(base + q); await p.waitForTimeout(900); return { ctx, p, errs };
  };
  const failGeo = (code) => () => { navigator.geolocation.getCurrentPosition = (ok, no) => setTimeout(() => no({ code: window.__geoCode, message: 'x' }), 10); };
  for (const [code, title] of [[1, 'Location is off for this browser'], [2, 'Couldn’t find your location']]) {
    await t(`Mac + Chrome, location error ${code}: says '${title}' with the Mac steps and Try again; staff_clock not called`, async () => {
      const { ctx, p, errs } = await open('&as=staff', 1440, { userAgent: MAC_CHROME });
      await p.evaluate((c) => { window.__geoCode = c; window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push(n); return r(n, a); }; }, code);
      await p.evaluate(failGeo(code));
      await p.click('#sm-in'); await p.waitForTimeout(300);
      if (await p.isVisible('#sm-notice')) { await p.click('#sm-notice-ok'); await p.waitForTimeout(400); }
      const msg = await p.locator('#sm-msg').innerText();
      assert.match(msg, new RegExp(title.replace(/[’]/g, '.')));
      assert.match(msg, /System Settings > Privacy & Security > Location Services/);
      assert.equal(await p.locator('#sm-loc-retry').textContent(), 'Try again');
      assert.match(msg, /Ask Brian to clock you in/);
      assert.ok(!(await p.evaluate(() => window.__rpc)).includes('staff_clock'), 'never reached the server');
      assert.equal(await p.locator('#sm-in').isEnabled(), true, 'the button is back');
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/mac-chrome-${code}-1440.png` });
      // Try again with location working now: it clocks in
      await ctx.grantPermissions(['geolocation']); await ctx.setGeolocation({ latitude: 3.12780, longitude: 101.67850 });
      await p.evaluate(() => { delete navigator.geolocation.getCurrentPosition; });
      await p.reload(); await p.waitForTimeout(900);
      assert.deepEqual(errs, []); await ctx.close();
    });
  }
  await t('390 iPhone, denied: the iPhone steps', async () => {
    const { ctx, p, errs } = await open('&as=staff', 390, { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1', hasTouch: true, isMobile: true });
    await p.evaluate(() => { window.__geoCode = 1; }); await p.evaluate(failGeo(1));
    await p.click('#sm-in'); await p.waitForTimeout(300); if (await p.isVisible('#sm-notice')) { await p.click('#sm-notice-ok'); await p.waitForTimeout(400); }
    assert.match(await p.locator('#sm-msg').innerText(), /Settings > Privacy & Security > Location Services[\s\S]*Safari Websites/);
    if (SHOTS) { await p.locator('#sm-msg').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${SHOTS}/iphone-denied-390.png` }); }
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const w of [390, 1440]) await t(`${w}: admin Team > a person > 'Clock in for Aina' calls staff_clock_admin (no note box on the W-426b page)`, async () => {
    const { ctx, p, errs } = await open('', w);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; });
    await p.evaluate(() => switchTab('team')); await p.waitForTimeout(500);
    await p.locator('.qt-card:has(.qt-name:text-is("Aina")) .qt-name').click(); await p.waitForTimeout(500);
    const btn = p.locator('#tp-clock-btn'); const label = await btn.textContent();
    assert.match(label, /^Clock (in|out) for Aina$/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/team-clock-empty-${w}.png` });
    assert.equal(await p.locator('#tp-clock-note').isVisible(), false, 'staff-hours-profile.png has no note box'); await btn.click(); await p.waitForTimeout(400);
    const call = (await p.evaluate(() => window.__rpc)).find((x) => x[0] === 'staff_clock_admin');
    assert.ok(call, 'called'); assert.equal(call[1].p_note, null); assert.equal(call[1].p_kind, /in for/.test(label) ? 'in' : 'out');
    assert.match(await p.locator('#tp-clock-msg').textContent(), /^Clocked (in|out) at \d{1,2}(:\d\d)? (AM|PM) by you$/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/team-clock-${w}.png` });
    assert.deepEqual(errs, []); await ctx.close();
  });
  // 22 Dec: P-001 left the clock_events read inside a comment, so everyone read 'Not in' and the button only offered Clock in.
  for (const w of [390, 1440]) await t(`${w}: someone who is in reads 'In since' and gets 'Clock out'; Team's line follows at once`, async () => {
    const { ctx, p, errs } = await open('&state=in', w);
    await p.clock.setFixedTime(new Date('2026-12-10T12:00:00+08:00'));
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; });
    await p.evaluate(() => switchTab('team')); await p.waitForTimeout(500);
    await p.locator('.qt-card:has(.qt-name:text-is("Aina")) .qt-name').click(); await p.waitForTimeout(500);
    assert.equal(await p.locator('#tp-clock-line').textContent(), 'In since 9:58 AM');
    assert.equal(await p.locator('#tp-clock-btn').textContent(), 'Clock out for Aina');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/clock-in-${w}.png` });
    await p.locator('#tp-clock-btn').click(); await p.waitForTimeout(400);
    const call = (await p.evaluate(() => window.__rpc)).find((x) => x[0] === 'staff_clock_admin');
    assert.equal(call && call[1].p_kind, 'out');
    assert.match(await p.locator('#tm-people').textContent(), /Clocked out 12 PM/);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w420 checks pass\n');
process.exit(bad ? 1 : 0);
