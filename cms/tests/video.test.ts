// node --test tests/video.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playerFor, playerHtml } from '../src/video.ts';

const src = (s: string) => playerFor(s)?.src ?? null;

test('YouTube links of every kind', () => {
  const want = 'https://www.youtube-nocookie.com/embed/Q7yvztS1l7s';
  for (const l of ['https://www.youtube.com/watch?v=Q7yvztS1l7s', 'https://youtu.be/Q7yvztS1l7s?si=abc', 'https://m.youtube.com/watch?app=desktop&v=Q7yvztS1l7s', 'https://www.youtube.com/shorts/Q7yvztS1l7s', 'https://www.youtube.com/live/Q7yvztS1l7s', ' https://www.youtube.com/embed/Q7yvztS1l7s?feature=oembed ']) assert.equal(src(l), want, l);
  assert.equal(src('https://youtu.be/Q7yvztS1l7s?t=1m35s'), `${want}?start=95`);
  assert.equal(src('https://www.youtube.com/@harnesslink'), null);
});

test('other sites', () => {
  assert.equal(src('https://vimeo.com/123456789'), 'https://player.vimeo.com/video/123456789');
  assert.equal(src('https://www.facebook.com/HarnessLink/videos/1234567890/'), 'https://www.facebook.com/plugins/video.php?href=https%3A%2F%2Fwww.facebook.com%2FHarnessLink%2Fvideos%2F1234567890%2F&show_text=false');
  assert.equal(src('https://www.instagram.com/reel/AbC_12-x/?igsh=1'), 'https://www.instagram.com/reel/AbC_12-x/embed/');
  assert.equal(src('https://www.tiktok.com/@a/video/7234567890123456789'), 'https://www.tiktok.com/embed/v2/7234567890123456789');
});

test('embed code for replays, scripts dropped', () => {
  const p = playerFor('<iframe src="//replays.robertsstream.com/racereplays/echoplay/replay.php?d=2026-12-26&amp;r=11" onload="x()" width="800"></iframe><script>bad()</script>')!;
  assert.equal(p.src, 'https://replays.robertsstream.com/racereplays/echoplay/replay.php?d=2026-12-26&r=11');
  assert.ok(!/onload|script/.test(playerHtml(p)));
  assert.equal(playerFor(playerHtml(p))!.src, p.src); // reads back what it saved
});

test('not a player', () => {
  for (const s of ['', 'hello', 'javascript:alert(1)', '<iframe src="javascript:alert(1)"></iframe>', 'https://harnesslink.com/a-story/', 'https://x.com/Harnesslink/status/1']) assert.equal(src(s), null, s);
});
