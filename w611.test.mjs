// W-611: a long About shows a few lines, then 'Read more'; the short description stays short; our own notes never print. Run: [PLAYWRIGHT_PATH=...] [SHOTS=dir] node w611.test.mjs
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { createRequire } from 'node:module';
import { aboutBlock, placeBody } from './api/_placepage.js'; import { fitDescription, _cutWords } from './api/place.js';
let bad = 0; const t = async (n, f) => { try { await f(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + e.message); } };
const LONG = ('This market has been here a long time, and people come for the noodles. '.repeat(140)).slice(0, 9990).trim();
await t('short: as before, no button', () => { assert.equal(aboutBlock('x'.repeat(300)), '<p class="body">' + 'x'.repeat(300) + '</p>'); });
await t('long: the whole text is on the page for search engines, once', () => { const h = aboutBlock(LONG); assert.equal(h.split(LONG).length, 2); assert.match(h, /Read more/); });
await t('two paragraphs stay two', () => assert.match(aboutBlock('One.\r\n\r\n\r\nTwo.'), />One\.\n\nTwo\.</));
await t('nothing in the text can become code', () => assert.doesNotMatch(aboutBlock('<script>x</script>' + LONG), /<script>x/));
await t('search engines and link previews get their usual length', () => { assert.ok(fitDescription(LONG, 'Save it.').length <= 160); assert.ok(_cutWords(LONG, 155).length <= 156); });
await t('our own notes on the way in are not read by any page', () => { for (const f of ['place', '_placepage', '_placemedia', 'p']) { let s = ''; try { s = readFileSync(new URL('./api/' + f + '.js', import.meta.url), 'utf8'); } catch { continue; } assert.doesNotMatch(s, /entry_note/); } });
if (process.env.PLAYWRIGHT_PATH) await t('in a browser: five lines, opens, closes, fits', async () => { const css = readFileSync(new URL('./api/_placepage.js', import.meta.url), 'utf8').match(/p\.body\{[^`\n]*/)[0], b = await createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH).chromium.launch(); try { for (const w of [320, 390, 1280]) { const p = await b.newPage({ viewport: { width: w, height: 800 } });
  await p.setContent('<meta charset=utf-8><style>body{margin:16px;background:#111312;font-family:sans-serif}' + css + '</style>' + aboutBlock(LONG)); const H = () => p.$eval('#ab', (e) => e.clientHeight), a = await H(); assert.ok(a <= 122 && a >= 100, 'five lines: ' + a); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); if (process.env.SHOTS && w === 390) await p.screenshot({ path: process.env.SHOTS + '/read-more.png', clip: { x: 0, y: 0, width: 390, height: 240 } });
  await p.click('#ab-m'); assert.ok(await H() > 1000); assert.equal(await p.textContent('#ab-m'), 'Show less'); await p.click('#ab-m'); assert.equal(await H(), a); await p.close(); } } finally { await b.close(); } });
else console.log('  skip the browser check: no PLAYWRIGHT_PATH');
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
