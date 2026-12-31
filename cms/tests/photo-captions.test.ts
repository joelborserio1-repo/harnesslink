// node --test tests/photo-captions.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addCaptions, photoHash, withoutCaption } from '../src/photo-captions.ts';

const U = 'https://harnesslink.com/cms/uploads/';
const captions = new Map([['A_1', 'Topaz "wins" (Race Images)'], ['B_2', 'Second']]);

test('a photo from the media library button gets its caption', () => {
  const html = `<p>Hi</p><figure class="image"><img style="x" src="${U}A_1.jpg" alt="IMG 1.jpg" srcset="${U}thumbnail_A_1.jpg 234w" width="1"></figure><p>End</p>`;
  assert.deepEqual(withoutCaption(html), ['A_1']);
  const out = addCaptions(html, captions);
  assert.match(out, /<figcaption>Topaz &quot;wins&quot; \(Race Images\)<\/figcaption><\/figure><p>End<\/p>$/);
  assert.match(out, /alt="Topaz &quot;wins&quot; \(Race Images\)"/);
  assert.equal(addCaptions(out, captions), out); // saving again changes nothing
});
test('a caption typed in the story is never changed', () => {
  const html = `<figure class="image"><img src="${U}A_1.jpg" alt="Kept"><figcaption>Mine</figcaption></figure>`;
  assert.deepEqual(withoutCaption(html), []);
  assert.equal(addCaptions(html, captions), html);
});
test('a photo alone in a paragraph becomes a captioned photo; one in a sentence is left', () => {
  assert.equal(addCaptions(`<p><img src="${U}B_2.jpg" alt="Good words">&nbsp;</p>`, captions), `<figure class="image"><img src="${U}B_2.jpg" alt="Good words"><figcaption>Second</figcaption></figure>`);
  const inline = `<p>Before <img src="${U}B_2.jpg" alt=""> after</p>`;
  assert.equal(addCaptions(inline, captions), inline);
});
test('each photo gets its own caption, unknown photos and videos are left', () => {
  const html = `<figure class="image"><img src="${U}B_2.jpg" alt="x"></figure><figure class="image"><img src="${U}C_3.jpg" alt="x"></figure><figure class="media"><oembed url="https://y"></oembed></figure>`;
  const out = addCaptions(html, captions);
  assert.equal(out.match(/<figcaption>/g)?.length, 1);
  assert.match(out, /B_2\.jpg" alt="x"><figcaption>Second/);
  assert.deepEqual(withoutCaption(html), ['B_2', 'C_3']);
});
test('dollar signs in a caption are kept', () => {
  assert.match(addCaptions(`<figure><img src="${U}A.jpg"></figure>`, new Map([['A', "Won the $1 mile $& $'"]])), /<figcaption>Won the \$1 mile \$&amp; \$'<\/figcaption>/);
});
test('file names', () => assert.equal(photoHash(`<img src="${U}My_Pic_0a1b.jpg?x=1">`), 'My_Pic_0a1b'));
