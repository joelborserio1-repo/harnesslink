// The simple story page. A writer sees what a basic story needs (headline,
// web address, author, section, story, photo archive, tags, slider switch); everything else sits
// behind "More options" in the side panel (./NeededPanel). What the story still
// needs is coloured amber until it is there.
//
// The fields are regrouped here, not in the saved layout (src/admin-layouts.ts),
// and hidden with CSS, so they keep their values and nothing about how a story
// is saved changes. If a Strapi update moves things around, the page simply
// shows every field again.

const BASIC: [name: string, size: number][][] = [
  [['title', 12]],
  [['slug', 12]],
  [['authors', 6], ['primaryCategory', 6]],
  [['bodyHtml', 12]],
  [['archive', 12]],
  [['tags', 12]],
  [['mainSlider', 6], ['sliderUntil', 6]],
];

// Shorter words than the saved labels and help text (src/admin-layouts.ts).
const WORDS: Record<string, { label?: string; hint?: string }> = {
  slug: { label: 'Web address', hint: 'Made from the headline. If it says Unavailable, a number is added when you save. Never change it after publishing.' },
  authors: { label: 'Author', hint: '' },
  primaryCategory: { hint: 'The country the story is for, e.g. Australia.' },
  bodyHtml: { hint: '' },
  mainSlider: { hint: 'The big slider at the top of the home page.' },
  tags: { hint: 'Horses, drivers, trainers, tracks and races. Press Enter after each one.' },
  embed: { label: 'Video', hint: 'YouTube, Vimeo, Facebook, Instagram, TikTok or X. Embed code works too. It plays under the story.' },
};

// Our own boxes in place of Strapi's (registered in ./app).
const OWN_BOX: Record<string, string> = { tags: 'global::hl-tags', embed: 'global::hl-video' };
const ours = (f: any) => (f && (OWN_BOX[f.name] || WORDS[f.name]) ? { ...f, ...WORDS[f.name], ...(OWN_BOX[f.name] ? { attribute: { ...f.attribute, customField: OWN_BOX[f.name] } } : {}) } : f);

// The photo archive is not a field of its own: it borrows the archive lead photo's
// (legacyImage), which it can fill, so whoever may edit that sees it.
const archiveBox = (f: any) => f && { ...f, attribute: { ...f.attribute, customField: 'global::hl-archive' } };

/** Edit-view hook: the basic fields as the first box, the rest as the second. */
export function simpleLayout(args: any) {
  const panels: any[][][] = args?.layout?.layout ?? [];
  const fields = panels.flat(2);
  const find = (name: string) => (name === 'archive' ? archiveBox(fields.find((f) => f?.name === 'legacyImage')) : ours(fields.find((f) => f?.name === name)));
  if (!['title', 'bodyHtml', 'mainSlider', 'authors'].every(find)) return args; // not a story
  const names = new Set(BASIC.flat().map(([n]) => n));
  const basic = BASIC.map((row) => row.flatMap(([n, size]) => (find(n) ? [{ ...find(n), ...WORDS[n], size }] : []))).filter((r) => r.length);
  const rest = panels.flat(1).map((row) => row.filter((f) => !names.has(f.name)).map(ours)).filter((r) => r.length);
  return { ...args, layout: { ...args.layout, layout: [basic, rest] } };
}

// ---------- show or hide the rest ----------
const KEY = 'hl-more-options';
const EVENT = 'hl-more-options';

/** Each person's own choice, kept in their browser. Starts simple. */
export function moreOptions(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function setMoreOptions(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch { /* private window: lasts until the page is closed */ }
  document.body.toggleAttribute('data-hl-simple', !on);
  window.dispatchEvent(new CustomEvent(EVENT, { detail: on }));
}

export function onMoreOptions(fn: (on: boolean) => void) {
  const listen = (e: Event) => fn((e as CustomEvent).detail);
  window.addEventListener(EVENT, listen);
  return () => window.removeEventListener(EVENT, listen);
}

// ---------- what a story needs ----------
export type Need = 'title' | 'authors' | 'bodyHtml' | 'lead' | 'inline';

export function stillNeeded(v: Record<string, any>, authors: number): Need[] {
  const html = String(v.bodyHtml || '');
  const words = html.replace(/<figure[\s\S]*?<\/figure>/gi, ' ').replace(/<[^>]+>|&nbsp;/g, ' ').trim();
  const missing: [Need, boolean][] = [
    ['title', !String(v.title || '').trim()],
    ['authors', authors < 1],
    ['bodyHtml', !words],
    ['lead', !v.featuredImage?.url && !v.legacyImage?.url],
    ['inline', !/<img\b/i.test(html)],
  ];
  return missing.filter(([, no]) => no).map(([n]) => n);
}

/** Colours the fields a story still needs. */
export function markNeeded(needs: Need[]) {
  if (needs.length) document.body.setAttribute('data-hl-needs', needs.join(' '));
  else document.body.removeAttribute('data-hl-needs');
}

/** From the list to the field itself. */
export function focusNeed(n: Need) {
  const find: Record<Need, string> = {
    title: '[name="title"]',
    authors: '[name="authors"]',
    bodyHtml: '.ck-editor__editable',
    lead: '[data-hl-panel="lead"]',
    inline: '[data-hl-panel="photos"]',
  };
  const el = document.querySelector<HTMLElement>(find[n]);
  el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el?.focus({ preventScroll: true });
}

export const AMBER = { background: '#FFF6DF', border: '#E8A317', text: '#7A4B00' };

// Where Strapi 5 puts things: tab > form > box > rows > row > field.
const FORM = '[role="tabpanel"] > div';
const REST = `${FORM} > div:has([name="title"]):has([name="bodyHtml"], .ck-editor__editable) + div`;
const field = (need: Need, holds: string) => `body[data-hl-needs~="${need}"] ${FORM} > div > div > div > div:has(${holds})`;
const FIELDS = [field('title', '[name="title"]'), field('authors', '[name="authors"]'), field('bodyHtml', '.ck-editor__editable')].join(',');

export function setupSimpleStory() {
  const style = document.createElement('style');
  style.textContent =
    `body[data-hl-simple] ${REST}{display:none}` +
    `${FIELDS}{background:${AMBER.background};outline:1px solid ${AMBER.border};outline-offset:7px;box-shadow:0 0 0 7px ${AMBER.background};border-radius:1px}`;
  document.head.appendChild(style);
  document.body.toggleAttribute('data-hl-simple', !moreOptions());
}
