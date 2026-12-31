// The backup for emailed stories (src/email-processor.ts): when the AI can't
// format an email (no credit, a rejected key, an outage), it still becomes a
// draft, with its own words and photos and nothing else changed. No imports, so
// the tests can load it.

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const textOf = (h: string) => h.replace(/<br>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;|\u00a0/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

type Block = { tag: 'p' | 'h2' | 'h3' | 'ul' | 'ol'; html: string };

const BLOCKS = /^(p|div|h[1-6]|li|ul|ol|table|tbody|thead|tr|blockquote|hr|section|article|header|footer|center|pre|dl|dt|dd|body|html)$/;
const INLINE: Record<string, string> = { b: 'strong', strong: 'strong', i: 'em', em: 'em', a: 'a' };

function safeLink(attrs: string): string | null {
  let href = (/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs) || []).slice(1).find(Boolean) || '';
  href = href.replace(/&amp;/g, '&').trim();
  // Outlook wraps every link in its own checker: use the real address.
  const wrapped = /^https:\/\/[^/]*safelinks\.protection\.outlook\.com\/.*?[?&]url=([^&]+)/i.exec(href);
  if (wrapped) {
    try {
      href = decodeURIComponent(wrapped[1]);
    } catch {
      return null;
    }
  }
  return /^https?:\/\//i.test(href) ? href : null;
}

/** The email's paragraphs, headings, lists, bold, italics and links. Everything else (fonts, scripts, layout) goes. */
function blocks(html: string): Block[] {
  const source = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(head|style|script|title|xml)\b[\s\S]*?<\/\1\s*>/gi, '');
  const out: Block[] = [];
  const open: { tag: string; start: string }[] = [];
  const lists: ('ul' | 'ol')[] = [];
  let tag: Block['tag'] = 'p';
  let html_ = '';
  let nextCell = false;

  const flush = () => {
    let h = html_ + [...open].reverse().map((o) => `</${o.tag}>`).join('');
    for (let before = ''; before !== h; ) {
      before = h;
      h = h.replace(/<(strong|em|a)\b[^>]*>(\s|<br>)*<\/\1>/g, ' ').replace(/^(\s|<br>)+|(\s|<br>)+$/g, '').replace(/<br>\s*(<\/(?:strong|em|a)>)$/, '$1').replace(/^(<(?:strong|em|a)\b[^>]*>)\s*<br>/, '$1').replace(/<\/strong>(\s*)<strong>|<\/em>(\s*)<em>/g, (_m, a, b) => a ?? b ?? '');
    }
    if (textOf(h)) out.push({ tag, html: h.replace(/ {2,}/g, ' ') });
    html_ = open.map((o) => o.start).join('');
    nextCell = false;
  };

  for (const m of source.matchAll(/<(\/?)([a-z][a-z0-9:]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|[^<]+|</gi)) {
    const name = m[2]?.toLowerCase();
    if (!name) {
      const text = m[0].replace(/&nbsp;|\u00a0/g, ' ').replace(/\s+/g, ' ').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      if (nextCell && text.trim() && textOf(html_)) html_ += ' | ';
      if (text.trim()) nextCell = false;
      html_ += text;
    } else if (BLOCKS.test(name)) {
      flush();
      if (name === 'ul' || name === 'ol') m[1] ? lists.pop() : lists.push(name);
      if (/^h[1-6]$/.test(name)) tag = m[1] ? 'p' : name === 'h1' || name === 'h2' ? 'h2' : 'h3';
      else if (name === 'li') tag = m[1] ? 'p' : lists[lists.length - 1] || 'ul';
    } else if (name === 'td' || name === 'th') {
      if (m[1]) nextCell = true;
    } else if (name === 'br') {
      // Two in a row is a new paragraph.
      if (/<br>\s*$/.test(html_)) flush();
      else html_ += '<br>';
    } else if (INLINE[name]) {
      const as = INLINE[name];
      if (m[1]) {
        const at = open.map((o) => o.tag).lastIndexOf(as);
        if (at < 0) continue;
        const inner = open.splice(at);
        html_ += [...inner].reverse().map((o) => `</${o.tag}>`).join('');
        for (const o of inner.slice(1)) {
          open.push(o);
          html_ += o.start;
        }
      } else if (!open.some((o) => o.tag === as)) {
        const href = as === 'a' ? safeLink(m[3] || '') : null;
        if (as === 'a' && !href) continue;
        const start = href ? `<a href="${esc(href)}">` : `<${as}>`;
        open.push({ tag: as, start });
        html_ += start;
      }
    }
  }
  flush();
  return out;
}

/** Takes out the "From: / Sent: / To: / Subject:" lines a forward adds, which also hold people's addresses. */
function withoutForwardLines(list: Block[]): Block[] {
  const out: Block[] = [];
  for (let i = 0; i < list.length; i++) {
    if (/^\W*From:/i.test(textOf(list[i].html))) {
      let lines: string[] = [];
      let end = -1;
      let left = '';
      for (let j = i; j < Math.min(list.length, i + 8) && end < 0; j++) {
        const parts = list[j].html.split('<br>');
        const at = parts.findIndex((p) => /^\W*Subject:/i.test(textOf(p)));
        lines = lines.concat((at < 0 ? parts : parts.slice(0, at)).map(textOf));
        if (at >= 0) {
          end = j;
          left = parts.slice(at + 1).join('<br>').replace(/^(\s|<\/?(strong|em)>)+/g, '');
        }
      }
      if (end >= 0 && lines.some((l) => /^\W*(Sent|Date):/i.test(l))) {
        if (textOf(left)) out.push({ tag: 'p', html: left });
        i = end;
        continue;
      }
    }
    if (/^[_\-=*\s]{5,}$/.test(textOf(list[i].html))) continue; // the line above a forward
    out.push(list[i]);
  }
  return out;
}

export const textToHtml = (text: string) =>
  text.replace(/\r/g, '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('\n');

/** An email's HTML as plain story HTML. */
export function plainBody(html: string): string {
  let out = '';
  let list = '';
  for (const b of withoutForwardLines(blocks(html))) {
    const isList = b.tag === 'ul' || b.tag === 'ol';
    if (list && list !== b.tag) {
      out += `</${list}>\n`;
      list = '';
    }
    if (isList && !list) {
      out += `<${b.tag}>`;
      list = b.tag;
    }
    out += isList ? `<li>${b.html}</li>` : `<${b.tag}>${b.html}</${b.tag}>\n`;
  }
  return (out + (list ? `</${list}>` : '')).trim();
}

/** The subject without "FW:", or a stand-in when there isn't one. */
export const plainTitle = (subject: string | undefined, sender = '') =>
  (subject || '').replace(/^\s*((fwd?|re)\s*:\s*)+/i, '').replace(/\s+/g, ' ').trim() || `Emailed story${sender ? ` from ${sender}` : ''}`;

/** Who first sent it: the first "From:" that isn't our own, or our team when there is none. */
export function originalSender(text: string): { name: string; team: boolean } {
  const from = [...text.matchAll(/^\W*From:\W*(.+)$/gim)].map((m) => m[1]).find((f) => !/@harnesslink\.com/i.test(f));
  if (!from) return { name: '', team: true };
  const name = from.replace(/<.*$/, '').replace(/["'*]/g, '').trim();
  return { name: name.includes('@') ? '' : name, team: false };
}

export type Failure = { kind: 'credit' | 'key' | 'busy' | 'photos' | 'other'; reason: string; fix: string };

/** The AI is off for every story, not just this one. */
export const isOutage = (f: Failure) => f.kind === 'credit' || f.kind === 'key' || f.kind === 'busy';

/** What went wrong, in words the newsroom can use. */
export function failureOf(message: string): Failure {
  if (/credit balance is too low/i.test(message))
    return { kind: 'credit', reason: 'the Anthropic credit has run out', fix: 'Top up the credit in the Anthropic Console. The next email is formatted as normal, with nothing to switch back on.' };
  if (/authentication_error|invalid x-api-key|permission_error|no AI key/i.test(message))
    return { kind: 'key', reason: 'the Anthropic key is missing or was rejected', fix: 'The key on the server needs replacing.' };
  if (/overloaded|rate_limit|api_error|connection error|timed? ?out|\b(429|5\d\d)\b/i.test(message))
    return { kind: 'busy', reason: 'the AI service could not be reached', fix: 'This normally clears by itself. The next email is tried as normal.' };
  return { kind: 'other', reason: `it could not be formatted (${message.replace(/\s+/g, ' ').slice(0, 160)})`, fix: 'Only this story is affected.' };
}

/** A story that was formatted as normal, but not every photo could be saved. */
export const PHOTOS_MISSING: Failure = { kind: 'photos', reason: 'one or more photos could not be saved', fix: 'Everything else is as normal. Add the missing photos from the original email.' };

/** The alert to the office. `link` is the draft, or null when even the plain draft could not be saved. */
export function alertEmail(f: Failure, title: string, link: string | null, id: number) {
  const outage = isOutage(f);
  const subject = !link
    ? `Newsroom: an emailed story could not be saved (${title})`
    : outage
      ? `Newsroom: emailed stories are coming in unformatted, because ${f.reason}`
      : f.kind === 'photos'
        ? `Newsroom: "${title}" is missing photos`
        : `Newsroom: "${title}" came in as a plain draft`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#222;max-width:600px">
<p style="font-family:Georgia,serif;font-size:22px;color:#00205E;margin:0 0 12px">Harnesslink</p>
<p><b>${esc(title)}</b> was emailed in, but ${esc(f.reason)}.</p>
${link ? `<p>${f.kind === 'photos' ? 'The story is in the newsroom:' : 'It is in the newsroom as a plain draft, with its own words and photos:'} <a href="${esc(link)}">open the draft</a>.</p>` : `<p><b>It is not in the newsroom.</b> The email is kept on the server as number ${id}. Please add the story by hand from the original email.</p>`}
<p>${esc(f.fix)}</p>
${link && outage ? '<p style="color:#777;font-size:13px">Until then every emailed story comes in this way. You get one of these emails every 12 hours, not one per story.</p>' : ''}</div>`;
  return { subject: subject.replace(/\s+/g, ' ').slice(0, 180), html };
}
