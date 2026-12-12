// W-412 (d): app.unaryx.com/place/<uuid> 301s verified KL / Singapore places to unaryx.com/places/<city>/<slug>. `node w412d.test.mjs`
import assert from 'node:assert/strict';
const P = await import('./api/place.js');
let bad = 0;
const t = (n, fn) => { try { fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + e.message); } };
console.log('w412d');
const COVER = 'https://voogrbonwmvfwtgzzrxc.supabase.co/storage/v1/object/public/landmark-covers/x/cover.jpg';
const V = (o) => ({ id: 'aaaaaaaa-0000-4000-8000-000000000001', name: 'Thean Hou Temple', description: 'A temple.', cover_image_url: COVER, approval_status: 'approved', ...o });
t('the same slug rule as the site', () => {
  assert.equal(P.placeSlugify('Jacob Ballas Children\'s Garden'), 'jacob-ballas-childrens-garden');
  assert.equal(P.placeSlugify('Chong Pang Market & Food Centre'), 'chong-pang-market-and-food-centre');
});
t('a verified place goes to its page; a shared name gets -id8', () => {
  assert.equal(P.unaryxPlacePath('aaaaaaaa-0000-4000-8000-000000000001', 'kuala-lumpur', [V({})]), '/places/kuala-lumpur/thean-hou-temple');
  const two = [V({}), V({ id: 'bbbbbbbb-0000-4000-8000-000000000002' })];
  assert.equal(P.unaryxPlacePath('bbbbbbbb-0000-4000-8000-000000000002', 'kuala-lumpur', two), '/places/kuala-lumpur/thean-hou-temple-bbbbbbbb');
});
t('unverified places stay on app.unaryx.com (no redirect)', () => {
  for (const o of [{ cover_image_url: 'https://lh3.googleusercontent.com/x' }, { description: '', operating_hours: null }, { business_status: 'CLOSED_PERMANENTLY' }, { approval_status: 'pending' }, { description_needs_review: true }])
    assert.equal(P.unaryxPlacePath('aaaaaaaa-0000-4000-8000-000000000001', 'kuala-lumpur', [V(o)]), null, JSON.stringify(o));
  assert.equal(P.unaryxPlacePath('aaaaaaaa-0000-4000-8000-000000000001', null, [V({})]), null, 'a city without place pages');
});
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w412d checks pass\n');
process.exit(bad ? 1 : 0);
