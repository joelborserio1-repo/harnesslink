// How X counts a post: every link is 23 characters, an emoji (however it is
// built) is 2, and so is any character outside the Latin and common
// punctuation ranges. Used by the newsroom screens and the server alike.
export const X_LIMIT = 280;
const LINK = 23;
export const X_CAPTION = X_LIMIT - LINK - 2; // room for a blank line and the story link

const EMOJI = /(?:\p{RI}\p{RI}|\p{Extended_Pictographic}(?:\uFE0F|\p{EMod})*(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{EMod})*)*)/gu;
const single = (c: number) => c <= 4351 || (c >= 8192 && c <= 8205) || (c >= 8208 && c <= 8223) || (c >= 8242 && c <= 8247);

export function xLength(text: string): number {
  const plain = text.normalize('NFC').replace(/https?:\/\/\S+/g, 'x'.repeat(LINK)).replace(EMOJI, 'xx');
  let n = 0;
  for (const ch of plain) n += single(ch.codePointAt(0)!) ? 1 : 2;
  return n;
}

const tidy = (s: string) => s.replace(/\n{3,}/g, '\n\n').trim();

// Last resort when a caption is still too long after a rewrite: drop whole
// parts, least important first, and never cut a sentence, name or figure.
export function fitX(caption: string, max = X_CAPTION): string {
  let text = tidy(caption);
  const fits = () => xLength(text) <= max;
  if (fits()) return text;
  // 1. "Read the full story 👇": the link follows anyway.
  text = tidy(text.split('\n').filter((l) => !/(read|watch)\b.*\bstory/i.test(l) || l.length > 60).join('\n'));
  // 2. Tags, from the front of the tag line, keeping @Harnesslink.
  while (!fits()) {
    const tag = (text.match(/@\w+/g) || []).find((t) => t.toLowerCase() !== '@harnesslink');
    if (!tag) break;
    text = tidy(text.replace(new RegExp(`${tag}\\b[ \\t]*`), ''));
  }
  // 3. Closing sentences of the text, keeping the hook and the tag line.
  while (!fits()) {
    const parts = text.split('\n\n');
    const i = parts.length - (/^@/.test(parts[parts.length - 1]) ? 2 : 1);
    if (i < 1) break;
    const sentences = parts[i].split(/(?<=[.!?]["”]?)\s+(?=[A-Z“"])/);
    if (sentences.length > 1) parts[i] = sentences.slice(0, -1).join(' ');
    else parts.splice(i, 1);
    text = tidy(parts.join('\n\n'));
  }
  return text;
}
