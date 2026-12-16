// W-445 (2)-(3) probe: every visible text in the admin Panel, its font size and its contrast against what is really behind it.
// Used by w445.test.mjs (fails the build) and on its own: `node w445-probe.mjs [dark|light] [page...]` prints the worst offenders.
// Contrast: WCAG 2.x relative luminance; the background is the nearest painted ancestor (background-color with alpha, composited
// down the tree); text with a background image or gradient behind it is skipped (can't be measured from styles).
export const PAGES = { home: 'wait', business: 'biz', leads: 'plead', money: 'orders', team: 'team', shifts: 'shifts', events: 'events', orgs: 'orgs' };
export const PAGES = { home: 'wait', suna: 'suna', leads: 'plead', money: 'orders', team: 'team', shifts: 'shifts', events: 'events', orgs: 'orgs' };

export async function probe(p) {
  return p.evaluate(() => {
    const parse = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return null; const v = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
    const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
    const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const bgOf = (el) => {
      const stack = [];
      for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.backgroundImage && cs.backgroundImage !== 'none' && !/url\(/.test(cs.backgroundImage) && /gradient/.test(cs.backgroundImage)) return null;
        const c = parse(cs.backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 1) break; }
        if (+cs.opacity < 1) stack.push({ r: 0, g: 0, b: 0, a: 0 });   // keep walking; opacity handled on the text side
      }
      let base = parse(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
      if (base.a < 1) base = over(base, { r: 255, g: 255, b: 255, a: 1 });
      for (let i = stack.length - 1; i >= 0; i--) if (stack[i].a > 0) base = over(stack[i], base);
      return base;
    };
    const app = document.getElementById('app');
    const out = [];
    const walker = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      if (!t.textContent.trim()) continue;
      if (t.parentElement && parseFloat(getComputedStyle(t.parentElement).fontSize) === 0) continue;   // an icon's hidden label
      const el = t.parentElement; if (!el || seen.has(el)) continue; seen.add(el);
      if (el.closest('[hidden], script, style, svg, .sr, [aria-hidden="true"], .pn-dup, .pn-skel')) continue;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      if (el.closest('button:disabled, [disabled]')) continue;   // WCAG: inactive controls are exempt
      let op = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) op *= +getComputedStyle(n).opacity;
      if (op < 0.05) continue;
      const fg = parse(cs.color); const bg = bgOf(el); if (!fg || !bg) continue;
      const fgc = over({ ...fg, a: fg.a * op }, bg);
      const size = parseFloat(cs.fontSize), w = +cs.fontWeight;
      const large = size >= 24 || (size >= 18.66 && w >= 700);
      const cr = ratio(fgc, bg);
      const path = (n) => { const p = []; for (; n && n !== app && p.length < 4; n = n.parentElement) p.unshift(n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (n.classList.length ? '.' + [...n.classList].slice(0, 2).join('.') : '')); return p.join(' > '); };
      out.push({ text: t.textContent.trim().slice(0, 40), size, weight: w, cr: Math.round(cr * 100) / 100, need: large ? 3 : 4.5, path: path(el) });
    }
    return out;
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { createRequire } = await import('node:module');
  const { readFileSync, existsSync } = await import('node:fs');
  const { createServer } = await import('node:http');
  const require = createRequire(import.meta.url);
  const { chromium } = require((process.env.PLAYWRIGHT_PATH || '') + '/playwright');
  const theme = process.argv[2] || 'dark', pages = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(PAGES);
  const srv = createServer((req, res) => { let q = new URL(req.url, 'http://x').pathname; if (q === '/field') q = '/field.html'; const f = new URL('./public' + q, import.meta.url);
    if (!existsSync(f) || q.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': q.endsWith('.js') ? 'text/javascript' : 'text/html' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const b = await chromium.launch();
  for (const w of [1440, 390]) for (const pg of pages) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: theme });
    await ctx.addInitScript((t) => { try { localStorage.setItem('suna-panel-theme', t); } catch (e) {} }, theme);
    const p = await ctx.newPage(); await p.goto('http://localhost:' + srv.address().port + '/field?fixture=1'); await p.waitForTimeout(900);
    await p.evaluate((t) => switchTab(t), PAGES[pg]); await p.waitForTimeout(800);
    const rows = await probe(p);
    const small = rows.filter((r) => r.size < 14), low = rows.filter((r) => r.cr < r.need);
    console.log(`\n== ${theme} ${w} ${pg}: ${rows.length} texts, ${small.length} under 14 px, ${low.length} under contrast`);
    for (const r of small.slice(0, 12)) console.log('  size', r.size, JSON.stringify(r.text), r.path);
    for (const r of low.sort((a, b) => a.cr - b.cr).slice(0, 12)) console.log('  cr', r.cr, '<', r.need, JSON.stringify(r.text), r.path);
    await ctx.close();
  }
  await b.close(); srv.close();
}
