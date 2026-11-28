// W-358 (Brian 28 Nov: "Chotto Matte Bondi and Volta ended up under Surry Hills"): `cities` holds main cities and
// suburbs (parent_city_id, I-797). A place is filed under its own suburb only within 2 km of the suburb's centre;
// otherwise under the main city the nearest suburb belongs to, never another suburb. The Panel's own cityFor with
// the live rows (28 Nov, ids cut to 8): `node w358.test.mjs`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const H = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const fn = (name) => { const i = H.indexOf(`function ${name}(`); let d = 0, j = H.indexOf('{', i); for (; j < H.length; j++) { if (H[j] === '{') d++; else if (H[j] === '}' && --d === 0) break; } return H.slice(i, j + 1); };
const CITIES = [
  { id: '07deca6b', name: 'Kuala Lumpur', latitude: 3.139, longitude: 101.6869, parent_city_id: null },
  { id: 'd96104c1', name: 'Petaling Jaya', latitude: 3.1073, longitude: 101.6067, parent_city_id: null },
  { id: '45633664', name: 'Subang Jaya', latitude: 3.0567, longitude: 101.5855, parent_city_id: null },
  { id: '0e6145f0', name: 'Shah Alam', latitude: 3.0738, longitude: 101.5183, parent_city_id: null },
  { id: '208d9aca', name: 'Melbourne', latitude: -37.8112449, longitude: 144.9528512, parent_city_id: null },
  { id: 'cfe15d85', name: 'Fitzroy', latitude: -37.7959998, longitude: 144.9786172, parent_city_id: '208d9aca' },
  { id: 'e8fc5306', name: 'St Kilda', latitude: -37.8676, longitude: 144.9809, parent_city_id: '208d9aca' },
  { id: '030d576a', name: 'Sydney', latitude: -33.8688, longitude: 151.2093, parent_city_id: null },
  { id: '347e6eed', name: 'Surry Hills', latitude: -33.8901258, longitude: 151.211127, parent_city_id: '030d576a' },
  { id: 'c1b28dab', name: 'The Rocks', latitude: -33.8586, longitude: 151.207, parent_city_id: '030d576a' },
  { id: 'cd90b937', name: 'Annandale', latitude: -33.8758, longitude: 151.1743, parent_city_id: '030d576a' },
  { id: '0d688888', name: 'Burwood', latitude: -33.872219, longitude: 151.1049346, parent_city_id: '030d576a' },
  { id: '080a3cb2', name: 'Naremburn', latitude: -33.8192072, longitude: 151.1976567, parent_city_id: '030d576a' },
  { id: '474366e5', name: 'Mona Vale', latitude: -33.6766774, longitude: 151.3034793, parent_city_id: '030d576a' },
  { id: '4721437c', name: 'Castle Hill', latitude: -33.7276923, longitude: 151.0185588, parent_city_id: '030d576a' },
];
const ctx = vm.createContext({ Math });
vm.runInContext(['const SUBURB_KM = 2;', fn('haversineKm'), fn('cityFor')].join('\n'), ctx);
const at = (lat, lon) => vm.runInContext(`cityFor(${lat}, ${lon}, ${JSON.stringify(CITIES)})`, ctx).city.name;
let bad = 0;
const t = (name, f) => { try { f(); console.log('  ok   ' + name); } catch (e) { bad++; console.log('  FAIL ' + name + '\n       ' + e.message); } };
t('Bondi (Chotto Matte, Volta) → Sydney, not Surry Hills', () => assert.equal(at(-33.8915, 151.2767), 'Sydney'));
t('Cronulla → Sydney', () => assert.equal(at(-34.0587, 151.1526), 'Sydney'));
t('a pin 300 m from Surry Hills’ centre → Surry Hills', () => assert.equal(at(-33.8928, 151.2111), 'Surry Hills'));
t('a PJ pin → Petaling Jaya (a main city, untouched)', () => assert.equal(at(3.1073, 101.6067), 'Petaling Jaya'));
t('Fitzroy itself → Fitzroy; Brighton (far from St Kilda) → Melbourne', () => { assert.equal(at(-37.7965, 144.9786), 'Fitzroy'); assert.equal(at(-37.9058, 144.9897), 'Melbourne'); });
t('the picker lists main cities first, then "Suburbs of <city>"; a suburb over 2 km away asks to file under its city', () => {
  assert.match(H, /opts = mains\.concat\(subs\.length \? \[\{ heading: 'Suburbs of ' \+ home\.name \}\] : \[\], subs\);/);
  assert.match(H, /if \(parent && c\.km > SUBURB_KM\) \{/);
  assert.match(H, /yes\.textContent = 'File under ' \+ parent\.name;/);
  assert.match(H, /\.select\('id,name,latitude,longitude,country_code,parent_city_id'\)/);
});
if (bad) { console.log(`\n${bad} failed`); process.exit(1); }
console.log('\nall passed');
