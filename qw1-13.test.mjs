// QW1-13 (web QA pass 1, axe critical meta-viewport): the Panel lets people pinch-zoom, and every field is
// at least 16 px so iOS doesn't zoom on focus. `node qw1-13.test.mjs`
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const h = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const vp = h.match(/<meta name="viewport" content="([^"]+)">/)[1];
assert.doesNotMatch(vp, /maximum-scale|user-scalable/, 'zoom is not capped');
assert.match(vp, /width=device-width, initial-scale=1/);
assert.match(h, /\n  input, select, textarea \{ font-size: 16px; \}/, 'every field 16 px');
for (const m of h.matchAll(/(?:input|select|textarea)[^{}]*\{[^}]*font-size:\s*(\d+)px/g)) assert.ok(Number(m[1]) >= 16, m[0].slice(0, 80));
console.log('✓ QW1-13');
