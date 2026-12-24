// Paragraphs that open with someone's words get the pull-quote look (navy bar,
// bold italic serif) without the writer formatting them. Only a class is added
// as the page is built: the stored story and its wording stay as written.

// Quotes inside these already have their own look.
const OWN_STYLE = /(<(blockquote|figure|table|ul|ol|aside)\b[\s\S]*?<\/\2>)/gi;
const LONG_ENOUGH = 5; // words

const plain = (html: string) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&(?:ldquo|#8220|#x201c);/gi, "“")
    .replace(/&(?:rdquo|#8221|#x201d);/gi, "”")
    .replace(/&(?:quot|#34);/gi, '"')
    .replace(/&(?:nbsp|#160);|\u00a0/gi, " ")
    .trim();

// “We had a great run,” said Hope. → yes
// “The Colonel” Harry Smith won again. → no: a nickname or title, not speech
export function opensWithQuote(paragraph: string): boolean {
  const text = plain(paragraph);
  if (!/^[“"]/.test(text)) return false;
  const close = text.slice(1).search(/[”"]/);
  if (close < 0) return true; // carries on in the next paragraph
  const said = text.slice(1, close + 1).trim();
  return /[,.?!…–—-]$/.test(said) || said.split(/\s+/).length >= LONG_ENOUGH;
}

export function styleQuotes(html: string | null): string | null {
  if (!html) return html;
  return html
    .split(OWN_STYLE)
    .map((part, i) => {
      if (i % 3 === 2) return ""; // the tag name captured by the split
      if (i % 3 === 1) return part;
      return part.replace(/<p\b([^>]*)>([\s\S]*?)<\/p>/gi, (all, attrs: string, inner: string) => {
        if (/<(?:img|iframe|video)\b/i.test(inner) || !opensWithQuote(inner)) return all;
        const withClass = /\bclass="/i.test(attrs) ? attrs.replace(/\bclass="/i, 'class="hl-quote ') : `${attrs} class="hl-quote"`;
        return `<p${withClass}>${inner}</p>`;
      });
    })
    .join("");
}
