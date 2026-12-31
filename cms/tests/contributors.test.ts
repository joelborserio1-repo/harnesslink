// node --test tests/contributors.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contributorTitle } from '../src/contributors.ts';

const forwarded = (from: string) => `From: "News Harnesslink" <news@harnesslink.com>\n________\nFrom: ${from}\nSent: Thursday\nTo: News Harnesslink <news@harnesslink.com>`;

test("Trent's column keeps his title", () => {
  assert.equal(
    contributorTitle('FW: Australian Analyst – Harness Racing Best Bets 31st December to 2nd January "By Trent Orwin"', forwarded('Trent Orwin <tjoharness@hotmail.com>')),
    'Australian Analyst – Harness Racing Best Bets 31st December to 2nd January'
  );
});

test('everyone else, and stories that only mention him, are rated as before', () => {
  assert.equal(contributorTitle('FW: Overnight pace at Dayton', forwarded('Jay Wolf <jug@outlook.com>')), null);
  assert.equal(contributorTitle('FW: Best bets', `${forwarded('Jay Wolf <jug@outlook.com>')}\nFrom: Trent Orwin <tjoharness@hotmail.com>`), null);
});

test('no subject: Claude writes the title', () => {
  assert.equal(contributorTitle(undefined, forwarded('Trent Orwin <tjoharness@hotmail.com>')), null);
});
