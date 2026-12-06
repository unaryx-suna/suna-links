// QA normals re-check, 7 Dec (claude/qa/WEB-QA-ISSUES-2411.md): one case per row fixed on qa-normals-0712.
// `node qa-normals-0712.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => [], text: async () => '[]' });
const { default: handler } = await import('./api/itinerary.js');
let html = '', code = 200;
await handler({ url: '/i/qa-no-such-plan', headers: { host: 'app.unaryx.com' } },
  { setHeader() { return this; }, status(c) { code = c; return this; }, send(b) { html = b; return this; }, end(b) { html = b || html; return this; } });

let bad = 0;
const t = (n, fn) => { try { fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + e.message); } };

t('OD-web-Q3-9: /i/ has no text under 12 px and no caps label under 13 px (the not-found PLAN eyebrow was 12 px caps)', () => {
  const css = readFileSync(new URL('./public/i.html', import.meta.url), 'utf8').match(/<style>([\s\S]*?)<\/style>/)[1];
  const low = [];
  for (const [, sel, body] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const m = /font-size:\s*([\d.]+)px/.exec(body) || /font:[^;]*?\b([\d.]+)px/.exec(body);
    if (!m) continue;
    const min = /text-transform:\s*uppercase/.test(body) ? 13 : 12;
    if (Number(m[1]) < min) low.push(`${sel.trim()} ${m[1]}px (min ${min})`);
  }
  assert.deepEqual(low, []);
  assert.ok(/This plan isn&#39;t on Suna|This plan isn't on Suna/.test(html) && /id="eyebrow"/.test(html), `the not-found page ships the eyebrow (status ${code})`);
});

if (bad) { console.log(`\n${bad} failed`); process.exit(1); }
console.log('\nall passed');
