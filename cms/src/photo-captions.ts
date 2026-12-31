// Photos put in a story with the editor's own media library button arrive
// without their caption: that button only copies the picture. So when a story is
// saved or published, each photo without a caption gets the one typed on the
// photo itself. No imports, so the tests can load it.

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The file's "hash" in the media library: its name without the ending. */
export function photoHash(tag: string): string {
  const src = /\ssrc="([^"]+)"/i.exec(tag)?.[1] || '';
  return (src.split(/[?#]/)[0].split('/').pop() || '').replace(/\.[a-z0-9]+$/i, '');
}

// A photo on its own: in a figure, or alone in a paragraph. One in the middle of a sentence has no room for a caption.
const FIGURE = /<figure\b[^>]*>(?:(?!<\/figure>)[\s\S])*<\/figure>/gi;
const ALONE = /<p\b[^>]*>(?:\s|&nbsp;)*(<img\b[^>]*>)(?:\s|&nbsp;)*<\/p>/gi;

const bare = (html: string) => [
  ...[...html.matchAll(FIGURE)].map((m) => m[0]).filter((f) => /<img\b/i.test(f) && !/<figcaption\b/i.test(f)),
  ...[...html.matchAll(ALONE)].map((m) => m[1]),
];

/** The photos in a story that have no caption. */
export const withoutCaption = (html: string) => [...new Set(bare(html).map(photoHash).filter(Boolean))];

/** The story with those captions added. Captions already there are never changed. */
export function addCaptions(html: string, captions: Map<string, string>): string {
  // A description that is only the file's name ("IMG_1234.jpg") is no use to anyone: the caption is better.
  const described = (img: string, caption: string) => img.replace(/\salt="(?:[^"]*\.(?:jpe?g|png|webp|gif))?"/i, () => ` alt="${esc(caption)}"`);
  return html
    .replace(FIGURE, (figure) => {
      const caption = /<figcaption\b/i.test(figure) ? '' : captions.get(photoHash(figure));
      return caption ? described(figure, caption).replace(/<\/figure>$/i, () => `<figcaption>${esc(caption)}</figcaption></figure>`) : figure;
    })
    .replace(ALONE, (whole, img: string) => {
      const caption = captions.get(photoHash(img));
      return caption ? `<figure class="image">${described(img, caption)}<figcaption>${esc(caption)}</figcaption></figure>` : whole;
    });
}
