// node --test tests/plain-draft.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertEmail, failureOf, originalSender, PHOTOS_MISSING, plainBody, plainTitle, textToHtml } from '../src/plain-draft.ts';

const forward = '<hr><div><b>From:</b> Jo Smith &lt;jo@example.com&gt;<br>\n<b>Sent:</b> Monday<br>\n<b>To:</b> News<br>\n<b>Subject:</b> A win</div>';

test('forward lines and addresses go, the words stay in order', () => {
  assert.equal(plainBody(`<style>p{}</style><p>Please run</p>${forward}<div><p class="x">Won by <b>two</b> lengths</p><p>&nbsp;</p><p>Second</p></div>`), '<p>Please run</p>\n<p>Won by <strong>two</strong> lengths</p>\n<p>Second</p>');
});
test('forward lines sent as separate paragraphs go too', () => {
  assert.equal(plainBody('<p>From: Jo &lt;jo@example.com&gt;</p><p>Date: Monday</p><p>Subject: A win</p><p>Story</p>'), '<p>Story</p>');
});
test('a story that mentions "From:" is untouched', () => {
  assert.equal(plainBody('<p>From: the barrier he led</p><p>Next</p>'), '<p>From: the barrier he led</p>\n<p>Next</p>');
});
test('lists, headings, tables, links and photo places are kept; scripts are not', () => {
  assert.equal(
    plainBody('<h1>Big</h1><ul><li>One</li><li>Two</li></ul><table><tr><td>1</td><td>Horse</td></tr></table><p>[[PHOTO 2]]</p><p onclick="x()"><a href="https://aus01.safelinks.protection.outlook.com/?url=https%3A%2F%2Fexample.com%2Fa&amp;data=1">See</a> <a href="javascript:x()">bad</a><script>alert(1)</script></p>'),
    '<h2>Big</h2>\n<ul><li>One</li><li>Two</li></ul>\n<p>1 | Horse</p>\n<p>[[PHOTO 2]]</p>\n<p><a href="https://example.com/a">See</a> bad</p>'
  );
});
test('two line breaks make a new paragraph, and bold carries across it', () => {
  assert.equal(plainBody('<div><b>One<br><br>Two</b> end</div>'), '<p><strong>One</strong></p>\n<p><strong>Two</strong> end</p>');
});
test('plain text emails', () => {
  assert.equal(plainBody(textToHtml('From: Jo\nSent: Mon\nSubject: Hi\n\n1 < 2 & 3\nnext\n\nLast')), '<p>1 &lt; 2 &amp; 3<br>next</p>\n<p>Last</p>');
});
test('title and sender', () => {
  assert.equal(plainTitle('FW: Re: A win'), 'A win');
  assert.equal(plainTitle('FW: ', 'Jo'), 'Emailed story from Jo');
  assert.deepEqual(originalSender('From: News <news@harnesslink.com>\nFrom: "Jo Smith" <jo@example.com>'), { name: 'Jo Smith', team: false });
  assert.deepEqual(originalSender('From: Ben Astill <ben@harnesslink.com>'), { name: '', team: true });
});
test('failures and alerts', () => {
  assert.equal(failureOf('400 {"message":"Your credit balance is too low"}').kind, 'credit');
  assert.equal(failureOf('401 {"error":{"type":"authentication_error"}}').kind, 'key');
  assert.equal(failureOf('529 overloaded_error').kind, 'busy');
  assert.equal(failureOf('Story too long to format in one go').kind, 'other');
  const lost = alertEmail(failureOf('401 authentication_error'), 'A <b>win', null, 7);
  assert.match(lost.subject, /could not be saved/);
  assert.match(lost.html, /not in the newsroom/);
  assert.match(lost.html, /A &lt;b&gt;win/);
});
test('a story only missing a photo is not called unformatted', () => {
  const mail = alertEmail(PHOTOS_MISSING, 'A win', 'https://x/1', 7);
  assert.equal(mail.subject, 'Newsroom: "A win" is missing photos');
  assert.doesNotMatch(mail.html, /plain draft/);
});
