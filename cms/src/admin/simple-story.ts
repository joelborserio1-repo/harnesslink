// The simple story page. A writer sees what a basic story needs (headline,
// web address, author, section, story, slider switch); everything else sits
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
  [['mainSlider', 6], ['sliderUntil', 6]],
];

// Shorter words than the saved labels and help text (src/admin-layouts.ts).
const WORDS: Record<string, { label?: string; hint?: string }> = {
  slug: { label: 'Web address', hint: 'Press the round arrow to make it from the headline. Never change it after publishing.' },
  authors: { label: 'Author', hint: '' },
  primaryCategory: { hint: 'The country the story is for, e.g. Australia.' },
  bodyHtml: { hint: '' },
  mainSlider: { hint: 'The big slider at the top of the home page.' },
};

/** Edit-view hook: the basic fields as the first box, the rest as the second. */
export function simpleLayout(args: any) {
  const panels: any[][][] = args?.layout?.layout ?? [];
  const fields = panels.flat(2);
  const find = (name: string) => fields.find((f) => f?.name === name);
  if (!['title', 'bodyHtml', 'mainSlider', 'authors'].every(find)) return args; // not a story
  const names = new Set(BASIC.flat().map(([n]) => n));
  const basic = BASIC.map((row) => row.flatMap(([n, size]) => (find(n) ? [{ ...find(n), ...WORDS[n], size }] : []))).filter((r) => r.length);
  const rest = panels.flat(1).map((row) => row.filter((f) => !names.has(f.name))).filter((r) => r.length);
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
export type Need = 'title' | 'slug' | 'authors' | 'bodyHtml' | 'lead' | 'inline';

/** Strapi's stand-in address ("article", "article-3") until one is made from the headline. */
export const standInSlug = (slug?: string | null) => !slug || /^article(-\d+)?$/.test(slug);

export function stillNeeded(v: Record<string, any>, authors: number): Need[] {
  const html = String(v.bodyHtml || '');
  const words = html.replace(/<figure[\s\S]*?<\/figure>/gi, ' ').replace(/<[^>]+>|&nbsp;/g, ' ').trim();
  const missing: [Need, boolean][] = [
    ['title', !String(v.title || '').trim()],
    ['slug', standInSlug(v.slug)],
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
    slug: '[name="slug"]',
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
const FIELDS = [field('title', '[name="title"]'), field('slug', '[name="slug"]'), field('authors', '[name="authors"]'), field('bodyHtml', '.ck-editor__editable')].join(',');

export function setupSimpleStory() {
  const style = document.createElement('style');
  style.textContent =
    `body[data-hl-simple] ${REST}{display:none}` +
    `${FIELDS}{background:${AMBER.background};outline:1px solid ${AMBER.border};outline-offset:7px;box-shadow:0 0 0 7px ${AMBER.background};border-radius:1px}`;
  document.head.appendChild(style);
  document.body.toggleAttribute('data-hl-simple', !moreOptions());
}
