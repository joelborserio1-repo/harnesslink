// node --test tests/ad-rotation.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ZONES, advertiserKey, pickForPages, widePartner } from '../src/api/ad/zones.ts';

const LINKS = { meadowlands: 'https://playmeadowlands.com/', ydf: 'https://www.yabbydamfarms.com.au/', oas: 'https://www.yabbydamfarms.com.au/ourstallions', air: 'https://www.nzb.co.nz/airfreight', sale: 'https://www.nzbstandardbred.co.nz/', irt: 'https://irt.com/', woodlands: 'https://www.woodlandsstud.co.nz/' };
type Ad = { name: string; link: string; weight?: number };
const seven: Ad[] = Object.entries(LINKS).map(([name, link]) => ({ name, link }));
const all = (pool: Ad[]) => Object.fromEntries(Object.keys(ZONES).map((z) => [z, pool]));
const key = (a: Ad) => advertiserKey(a.link);
const HOME = ['home-billboard', 'home-mid', 'home-bottom', 'home-rail'];
const STORY = ['article-top', 'article-bottom', 'article-rail'];

test('no advertiser twice on one page, and every spot is filled', () => {
  for (let i = 0; i < 500; i++) {
    const out = pickForPages(all(seven), key);
    for (const page of [HOME, STORY, ['archive-rail']]) {
      const keys = page.flatMap((z) => out[z].map(key));
      assert.equal(new Set(keys).size, keys.length, keys.join());
    }
    for (const [z, { slots }] of Object.entries(ZONES)) assert.equal(out[z].length, slots, z);
  }
});

test('every ad gets its turn in every spot, about evenly', () => {
  const n: Record<string, Record<string, number>> = {};
  const loads = 7000;
  for (let i = 0; i < loads; i++) for (const [z, ads] of Object.entries(pickForPages(all(seven), key))) for (const a of ads) (n[z] ||= {})[a.name] = (n[z][a.name] || 0) + 1;
  for (const z of Object.keys(ZONES)) for (const name of Object.keys(LINKS)) assert.ok((n[z][name] || 0) > loads * 0.07, `${name} in ${z}: ${n[z][name]}`);
});

test('too few advertisers: spots still fill, repeating only then', () => {
  const two = seven.filter((a) => ['irt', 'woodlands'].includes(a.name));
  const out = pickForPages(all(two), key);
  assert.equal(new Set(out['home-billboard'].concat(out['home-mid']).map(key)).size, 2);
  assert.equal(out['home-bottom'].length, 1);
  assert.equal(new Set(out['home-rail'].map(key)).size, 2);
  assert.deepEqual(pickForPages({}, key), {});
  assert.equal(pickForPages({ 'home-mid': [two[0]], 'new-spot': [two[0], two[1]] }, key)['new-spot'].length, 1);
});

test('same website is the same advertiser', () => {
  assert.equal(advertiserKey(LINKS.ydf), advertiserKey(LINKS.oas));
  assert.notEqual(advertiserKey(LINKS.air), advertiserKey(LINKS.sale));
  assert.equal(advertiserKey(null), '');
});

test('full-width artwork comes from the same advertiser', () => {
  const ad = (alt: string, linkUrl: string) => ({ alt, linkUrl });
  const wide = [ad('Yabby Dam Farms', LINKS.ydf), ad('On A Streak', LINKS.oas), ad('IRT', LINKS.irt), ad('Meadowlands & Entertainment', LINKS.meadowlands)];
  assert.equal(widePartner(ad('On A Streak', 'https://www.yabbydamfarms.com.au/stallions/onastreak'), wide), wide[1]);
  assert.equal(widePartner(ad('Meadowlands', LINKS.meadowlands), wide), wide[3]);
  assert.equal(widePartner(ad('NZB', LINKS.air), wide), null);
  assert.equal(widePartner(ad('NZB', LINKS.air)), null);
});
