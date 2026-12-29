// node --test tests/web-address.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addressFrom, followsHeadline, madeFrom, standIn } from '../src/web-address.ts';

test('address from a headline', () => {
  assert.equal(addressFrom("Track Records Tumble on Maitland's feature night"), 'track-records-tumble-on-maitlands-feature-night');
  assert.equal(addressFrom('Dunn’s “strong” book – 1:52.1 & Café'), 'dunns-strong-book-1-52-1-and-cafe');
  assert.equal(addressFrom('   '), '');
  assert.equal(addressFrom(null), '');
  const long = addressFrom('winning '.repeat(40));
  assert.ok(long.length <= 120 && long.endsWith('winning'));
});

test('stand-in addresses', () => {
  for (const s of ['article', 'article-1', 'article-23', '', null, undefined]) assert.equal(standIn(s), true);
  for (const s of ['article-of-faith', 'articles', 'my-article-2']) assert.equal(standIn(s), false);
});

test('an address made from its headline, numbered or cut at 80', () => {
  assert.equal(madeFrom('gore-preview', 'Gore preview'), true);
  assert.equal(madeFrom('gore-preview-2', 'Gore preview'), true);
  assert.equal(madeFrom('gore-preview-2026', 'Gore preview'), false);
  assert.equal(madeFrom('gore-preview-sunday', 'Gore preview'), false);
  const title = 'A very long headline about a horse that won a race at a track somewhere in the south of the country';
  assert.equal(madeFrom(addressFrom(title).slice(0, 80).replace(/-+$/, ''), title), true);
});

test('typed by hand stays', () => {
  assert.equal(followsHeadline('my-own-address', 'Gore preview'), false);
  assert.equal(followsHeadline('article-4', 'Gore preview'), true);
});
