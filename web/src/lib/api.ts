// Server-side content client: everything comes from the Strapi CMS
// (STRAPI_URL). Fetches run in React Server Components, so no browser CORS is
// involved.
import { styleQuotes } from "@/lib/quotes";
import { captionInText } from "@/lib/storyPhotos";
import { canResize, resizeBodyImages, resizedSrcset } from "@/lib/img";
import type { RaceAnalysis } from "@/lib/analysis";
import type { RaceResults } from "@/lib/featureHub";
import { fromNewsroom, type Race } from "@/lib/raceCalendar";
import type { Track } from "@/components/analysis/TrackGuide";
import { blocksToHtml } from "@/lib/blocks";
import { cmsGet } from "@/lib/cms";
import { previewHeaders } from "@/lib/preview";

import { pollFrom, type PollData, type SPoll } from "@/lib/poll";

const STRAPI_URL = (process.env.STRAPI_URL || "http://127.0.0.1:1337").replace(/\/$/, "");
// Where browsers load Strapi-hosted media from (the CMS's public address).
const MEDIA_BASE = (process.env.STRAPI_PUBLIC_URL || STRAPI_URL).replace(/\/$/, "");
const STRAPI_TOKEN = process.env.STRAPI_TOKEN || "";
const REVALIDATE = 60; // pages regenerate at most once a minute
const SITE = "https://harnesslink.com";

export type Ref = { name: string; slug: string; url: string };

export type AuthorDetail = Ref & { bio: string | null; role_title: string | null };

export type Thumb = {
  src: string;
  srcset: string;
  sizes: string;
  width: number | null;
  height: number | null;
  alt: string;
  caption?: string | null;
  credit?: string | null;
} | null;

export type ArticleSummary = {
  id: number;
  slug: string;
  url: string;
  title: string;
  subtitle: string | null;
  excerpt: string | null;
  published_at: string | null;
  category: Ref | null;
  categories: Ref[];
  image: Thumb;
  author: Ref | null;
};

export type ArticleSeo = {
  title: string;
  description: string | null;
  canonical_url: string;
  robots: string;
  og_title: string | null;
  og_description: string | null;
  twitter_title: string | null;
  twitter_description: string | null;
  schema_type: string;
};

export type ArticleFull = ArticleSummary & {
  document_id: string; // Strapi's id — comments are filed against it
  embed_html: string | null; // video/social embed added in the editor (oEmbed)
  body_format: "legacy_html" | "tiptap_json";
  body_html: string | null;
  body_json: Record<string, unknown>;
  modified_at: string | null;
  authors: AuthorDetail[];
  categories: Ref[];
  tags: Ref[];
  featured_image: Thumb;
  gallery: NonNullable<Thumb>[]; // "Gallery" images in Strapi: shown with the lead photo as a carousel
  seo: ArticleSeo;
  related: ArticleSummary[];
  previous: { title: string; url: string } | null;
  next: { title: string; url: string } | null;
  race_analysis: RaceAnalysis | null; // Harness Analyst form guide (lib/analysis.ts)
  track: Track | null; // the meeting's track guide, when the newsroom has one
  runner_guide: RunnerGuide | null; // runner cards (components/article/RunnerGuide.tsx)
  race_map: RaceMapData | null; // race map (components/article/RaceMap.tsx)
  poll: PollData | null; // reader poll (components/article/ArticlePoll.tsx)
  legacy_wp_id: number | null;
  template: string | null; // the Story Builder template it was made from, if any
};

export type MapLane = "rail" | "outside" | "off";
export type MapRunner = {
  horse: string;
  no: number | null;
  lane: MapLane | null;
  position: number | null;
  settle: string | null;
  altLane: MapLane | null;
  altPosition: number | null;
  comment: string | null;
  speed: string | null; // barrier speed, for the barrier speed chart
  profile: string | null; // "6yo horse (Art Major – Imaginary Bet), rated R119"
  records: string | null; // one per line: Label | figure | small print
  ageSex: string | null;
  rating: string | null;
  form: string | null;
  career: string | null;
  bestMile: string | null;
  barrier: string | null;
  odds: string | null;
  driver: string | null;
  trainer: string | null;
  scratched: boolean;
  coat: string | null;
  silkMain: string | null;
  silkTrim: string | null;
  silk: string | null;
  colours: string | null;
};
export type RaceMapData = {
  heading: string | null;
  standfirst: string | null;
  expectedIntro: string | null;
  expectedAfter: string | null;
  interactive: boolean; // readers can move the horses (components/article/YourMap.tsx)
  speedAfter: string | null;
  showAlternative: boolean;
  altIntro: string | null;
  altAfter: string | null;
  footnote: string | null;
  race: (RunnerRace & { start?: string | null; className?: string | null }) | null;
  runners: MapRunner[];
};
type SMapRunner = Partial<Omit<MapRunner, "no">> & { saddlecloth?: number | null };
type SRaceMap = Partial<Omit<RaceMapData, "runners">> & { runners?: SMapRunner[] };

function raceMapFrom(m: SRaceMap | null | undefined): RaceMapData | null {
  const runners = (m?.runners || [])
    .filter((r) => r.horse?.trim())
    .map((r) => ({
      horse: r.horse!.trim(),
      no: r.saddlecloth ?? null,
      lane: r.lane ?? null,
      position: r.position ?? null,
      settle: r.settle || null,
      altLane: r.altLane ?? null,
      altPosition: r.altPosition ?? null,
      comment: r.comment || null,
      speed: r.speed || null,
      profile: r.profile || null,
      records: r.records || null,
      ageSex: r.ageSex || null,
      rating: r.rating || null,
      form: r.form || null,
      career: r.career || null,
      bestMile: r.bestMile || null,
      barrier: r.barrier || null,
      odds: r.odds || null,
      driver: r.driver || null,
      trainer: r.trainer || null,
      scratched: !!r.scratched,
      coat: r.coat || null,
      silkMain: r.silkMain || null,
      silkTrim: r.silkTrim || null,
      silk: r.silk || null,
      colours: r.colours || null,
    }));
  if (!runners.length) return null;
  return {
    heading: m?.heading || null,
    standfirst: m?.standfirst || null,
    expectedIntro: m?.expectedIntro || null,
    expectedAfter: m?.expectedAfter || null,
    interactive: !!m?.interactive,
    speedAfter: m?.speedAfter || null,
    showAlternative: !!m?.showAlternative,
    altIntro: m?.altIntro || null,
    altAfter: m?.altAfter || null,
    footnote: m?.footnote || null,
    race: m?.race && typeof m.race === "object" ? m.race : null,
    runners,
  };
}

export type RunnerCard = {
  horse: string;
  no: number | null;
  barrier: string | null;
  ageSex: string | null;
  odds: string | null;
  driver: string | null;
  trainer: string | null;
  slotHolder: string | null;
  career: string | null; // "72-16-13-7 $210,700"
  lastStart: string | null;
  formFigures: string | null; // last five starts, oldest first, e.g. "4x841"
  lastFive: string[]; // one form-guide line per start, newest first
  raceHistory: string | null; // this race in past years, e.g. "Won in 2024"
  silksImage: string | null; // uploaded silks, in place of TAB's
  silk: string | null; // TAB silks path
  colours: string | null;
  forCase: string | null;
  againstCase: string | null;
  comment: string | null;
};
export type RunnerRace = {
  venue?: string;
  date?: string;
  timezone?: string | null;
  no?: number;
  name?: string;
  distance?: number | null;
  stakes?: number | null;
  startTime?: string | null;
  runners?: number;
};
export type RunnerGuide = {
  heading: string | null;
  intro: string | null;
  emergencies: string | null;
  footnote: string | null;
  race: RunnerRace | null;
  cards: RunnerCard[];
};

type SRunnerCard = {
  horse?: string | null;
  saddlecloth?: number | null;
  barrier?: string | null;
  ageSex?: string | null;
  odds?: string | null;
  driver?: string | null;
  trainer?: string | null;
  slotHolder?: string | null;
  career?: string | null;
  lastStart?: string | null;
  formFigures?: string | null;
  lastFive?: string | null;
  raceHistory?: string | null;
  silksImage?: { url: string } | null;
  silk?: string | null;
  colours?: string | null;
  forCase?: string | null;
  againstCase?: string | null;
  comment?: string | null;
};
type SRunnerGuide = { heading?: string | null; intro?: string | null; emergencies?: string | null; footnote?: string | null; race?: RunnerRace | null; cards?: SRunnerCard[] };

function runnerGuideFrom(g: SRunnerGuide | null | undefined): RunnerGuide | null {
  const cards = (g?.cards || [])
    .filter((c) => c.horse?.trim())
    .map((c) => ({
      horse: c.horse!.trim(),
      no: c.saddlecloth ?? null,
      barrier: c.barrier || null,
      ageSex: c.ageSex || null,
      odds: c.odds || null,
      driver: c.driver || null,
      trainer: c.trainer || null,
      slotHolder: c.slotHolder || null,
      career: c.career || null,
      lastStart: c.lastStart || null,
      formFigures: c.formFigures?.trim() || null,
      lastFive: String(c.lastFive || "").split("\n").map((l) => l.trim()).filter(Boolean),
      raceHistory: c.raceHistory || null,
      silksImage: c.silksImage?.url ? media(c.silksImage.url) : null,
      silk: c.silk || null,
      colours: c.colours || null,
      forCase: c.forCase || null,
      againstCase: c.againstCase || null,
      comment: c.comment || null,
    }));
  return cards.length
    ? {
        heading: g?.heading || null,
        intro: g?.intro || null,
        emergencies: g?.emergencies || null,
        footnote: g?.footnote || null,
        race: g?.race && typeof g.race === "object" ? g.race : null,
        cards,
      }
    : null;
}

export type Category = { name: string; slug: string; kind: string; url: string };

export type StaticPage = {
  path: string;
  url: string;
  title: string;
  body_html: string | null;
  modified_at: string | null;
  seo: { title: string; description: string | null; canonical_url: string; robots: string };
};

export type AdCreative = {
  id: string; // the ad's Strapi documentId
  zone: string;
  size: string;
  image_url: string | null;
  width: number | null;
  height: number | null;
  wide?: { image_url: string; width: number; height: number }; // the advertiser's full-width artwork
  html: string | null;
  alt: string;
  click_url: string;
};


// ---- Strapi plumbing ----

type Scalar = string | number | boolean;
type Query = { [key: string]: Query | Array<Query | Scalar> | Scalar | undefined };

// Strapi's bracketed query syntax: { filters: { slug: { $eq: "x" } } } →
// filters[slug][$eq]=x
function encode(q: Query, prefix = ""): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) {
      v.forEach((item, i) =>
        typeof item === "object" ? out.push(...encode(item, `${key}[${i}]`)) : out.push(`${key}[${i}]=${encodeURIComponent(String(item))}`)
      );
    } else if (typeof v === "object") {
      out.push(...encode(v, key));
    } else {
      out.push(`${key}=${encodeURIComponent(String(v))}`);
    }
  }
  return out;
}

// One read. Drafts (cache: "no-store") are asked for afresh every time; all
// else goes through the gate in lib/cms.ts.
async function read(url: string, init?: RequestInit): Promise<{ status: number; json: () => unknown }> {
  if (init?.cache === "no-store") {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000), ...init });
    const body = await res.text();
    return { status: res.status, json: () => JSON.parse(body) };
  }
  const fresh = init?.next?.revalidate;
  const res = await cmsGet(url, {
    fresh: typeof fresh === "number" ? fresh : REVALIDATE,
    headers: init?.headers as Record<string, string> | undefined,
  });
  return { status: res.status, json: () => JSON.parse(res.body) };
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  // Fail-soft: never throw. `next build` succeeds without a running CMS, and
  // the site stays up (empty sections) if the CMS blips.
  try {
    const res = await read(url, init);
    if (res.status !== 200) return null;
    return res.json() as T;
  } catch {
    return null;
  }
}

async function strapi<T>(path: string, query: Query = {}, init?: RequestInit): Promise<T | null> {
  const qs = encode(query).join("&");
  const headers: Record<string, string> = STRAPI_TOKEN ? { Authorization: `Bearer ${STRAPI_TOKEN}` } : {};
  return fetchJson<T>(`${STRAPI_URL}/api${path}${qs ? `?${qs}` : ""}`, { headers, ...init });
}

// Looking up one page's own record. "The CMS answered: no such record" is null
// (a real 404). "The CMS did not answer" throws, so the visitor and Google get
// a temporary error (500, src/app/error.tsx) and never a false "not found".
async function lookup<T>(path: string, query: Query = {}, init?: RequestInit): Promise<T | null> {
  const qs = encode(query).join("&");
  const headers: Record<string, string> = STRAPI_TOKEN ? { Authorization: `Bearer ${STRAPI_TOKEN}` } : {};
  if (process.env.NEXT_PHASE === "phase-production-build") return null; // no CMS while building
  const res = await read(`${STRAPI_URL}/api${path}${qs ? `?${qs}` : ""}`, { headers, ...init });
  if (res.status === 200) return res.json() as T;
  if (res.status >= 500 || res.status === 429) throw new Error(`CMS unavailable (${res.status}) for ${path}`);
  return null;
}

type List<T> = { data: T[]; meta?: { pagination?: { total: number; page: number; pageSize: number } } };

// Raw Strapi shapes (only the fields we read).
type SMedia = {
  url: string;
  width?: number | null;
  height?: number | null;
  alternativeText?: string | null;
  caption?: string | null;
  formats?: Record<string, { url: string; width: number; height: number }> | null;
} | null;
type SLegacyImage = { url: string; width?: number | null; height?: number | null; alt?: string | null; caption?: string | null; credit?: string | null } | null;
type SRef = { name: string; slug: string };
type SAuthor = SRef & { bio?: string | null; roleTitle?: string | null };
type SSeo = {
  metaTitle?: string | null;
  metaDescription?: string | null;
  canonicalUrl?: string | null;
  robots?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  twitterTitle?: string | null;
  twitterDescription?: string | null;
  schemaType?: string | null;
} | null;
type SArticle = {
  id: number;
  documentId: string;
  title: string;
  slug: string;
  subtitle?: string | null;
  excerpt?: string | null;
  bodyFormat?: "blocks" | "legacy_html";
  body?: unknown;
  bodyHtml?: string | null;
  publishDate?: string | null;
  modifiedDate?: string | null;
  publishedAt?: string | null;
  updatedAt?: string | null;
  featuredImage?: SMedia;
  gallery?: SMedia[] | null;
  legacyImage?: SLegacyImage;
  primaryCategory?: SRef | null;
  categories?: SRef[];
  authors?: SAuthor[];
  tags?: SRef[];
  seo?: SSeo;
  embed?: string | { oembed?: { html?: string } } | null;
  syndicationUrl?: string | null;
  insiderOnly?: boolean | null;
  raceAnalysis?: RaceAnalysis | null;
  runnerGuide?: SRunnerGuide | null;
  raceMap?: SRaceMap | null;
  poll?: SPoll | null;
  legacyWpId?: number | string | null;
  importFlags?: { source?: string; template?: string } | null;
};

// The oEmbed field stores the provider's response as JSON; its `html` is the
// player (an iframe or the provider's blockquote + script).
function embedHtml(v: SArticle["embed"]): string | null {
  if (!v) return null;
  try {
    const data = typeof v === "string" ? JSON.parse(v) : v;
    return data?.oembed?.html || null;
  } catch {
    return null;
  }
}

const IMAGE_FIELDS = ["url", "width", "height", "alternativeText", "caption", "formats"];

const SUMMARY_FIELDS = ["title", "slug", "subtitle", "excerpt", "publishDate", "publishedAt"];
const SUMMARY_QUERY: Query = {
  fields: SUMMARY_FIELDS,
  populate: {
    featuredImage: { fields: IMAGE_FIELDS },
    legacyImage: { fields: ["url", "width", "height", "alt"] },
    primaryCategory: { fields: ["name", "slug"] },
    categories: { fields: ["name", "slug"] },
    authors: { fields: ["name", "slug"] },
  },
};

// WordPress-era photos, once copied to R2 (same paths), load from MEDIA_URL
// instead of harnesslink.com. Unset: they stay where they are.
const MEDIA_URL = (process.env.MEDIA_URL || "").replace(/\/$/, "");
const WP_UPLOADS = /https?:\/\/(?:www\.)?harnesslink\.com\/wp-content\/uploads\//g;
const legacyMedia = (s: string) => (MEDIA_URL ? s.replace(WP_UPLOADS, `${MEDIA_URL}/wp-content/uploads/`) : s);

const media = (url: string) => legacyMedia(url.startsWith("http") ? url : `${MEDIA_BASE}${url}`);

function thumbFrom(a: { featuredImage?: SMedia; legacyImage?: SLegacyImage; title: string }): Thumb {
  const m = a.featuredImage;
  if (m?.url) {
    const formats = Object.values(m.formats || {}).sort((x, y) => x.width - y.width);
    return {
      src: media(m.url),
      srcset: [...formats.map((f) => `${media(f.url)} ${f.width}w`), ...(m.width ? [`${media(m.url)} ${m.width}w`] : [])].join(", "),
      sizes: "(max-width: 768px) 100vw, 800px",
      width: m.width ?? null,
      height: m.height ?? null,
      alt: m.alternativeText || a.title,
      caption: m.caption ?? null,
      credit: null,
    };
  }
  const l = a.legacyImage;
  if (l?.url) {
    const src = legacyMedia(l.url);
    return {
      src,
      // Resized WebPs once photos are on R2 (lib/img.ts); src stays the
      // original for browsers without srcset and for sharing.
      srcset: canResize(src) ? resizedSrcset(src, l.width) : "",
      sizes: "(max-width: 768px) 100vw, 800px",
      width: l.width ?? null,
      height: l.height ?? null,
      alt: l.alt || "",
      caption: l.caption ?? null,
      credit: l.credit ?? null,
    };
  }
  return null;
}

const catRef = (c?: SRef | null): Ref | null => (c ? { name: c.name, slug: c.slug, url: `/category/${c.slug}/` } : null);
const authorRef = (a?: SRef | null): Ref | null => (a ? { name: a.name, slug: a.slug, url: `/writers/${a.slug}/` } : null);

function summary(a: SArticle): ArticleSummary {
  return {
    id: a.id,
    slug: a.slug,
    url: articlePath(a.slug),
    title: a.title,
    subtitle: a.subtitle ?? null,
    excerpt: a.excerpt ?? null,
    published_at: a.publishDate ?? a.publishedAt ?? null,
    category: catRef(a.primaryCategory),
    categories: (a.categories || []).map((c) => catRef(c)!),
    image: thumbFrom(a),
    author: authorRef((a.authors || [])[0]),
  };
}

const NEWEST: Query = { sort: ["publishDate:desc", "publishedAt:desc"] };

// The daily form guide's cards live at /form-guide/<venue>-<date>/ (stored as
// slug "form-guide-<venue>-<date>"), not at the root like every other story.
export const FORM_GUIDE_PREFIX = "form-guide-";
export const isFormGuide = (slug: string) => slug.startsWith(FORM_GUIDE_PREFIX);
export const articlePath = (slug: string) =>
  isFormGuide(slug) ? `/form-guide/${slug.slice(FORM_GUIDE_PREFIX.length)}/` : `/${slug}/`;
// Five to ten cards a day would bury the news, so story lists leave them out;
// they are listed on /form-guide/.
// Stories marked "Insider only" in the CMS open by link but are never listed.
const LISTED: Query = {
  $and: [{ $not: { slug: { $startsWith: FORM_GUIDE_PREFIX } } }, { $or: [{ insiderOnly: { $null: true } }, { insiderOnly: { $eq: false } }] }],
};

const articleData = (filters: Query | undefined, page: number, perPage: number) =>
  strapi<List<SArticle>>("/articles", {
    ...SUMMARY_QUERY,
    ...NEWEST,
    filters: filters ? { $and: [filters, LISTED] } : LISTED,
    pagination: { page, pageSize: perPage, withCount: false },
  });

async function articleRows(filters: Query | undefined, page: number, perPage: number): Promise<ArticleSummary[]> {
  return ((await articleData(filters, page, perPage))?.data || []).map(summary);
}

// Counting 65,000 stories costs far more than reading one page of them, so a
// list's total is asked for on its own and kept for ten minutes, shared by
// every page of the list. Lists that show no page numbers use articleRows.
async function articleList(filters: Query | undefined, page: number, perPage: number) {
  const [data, counted] = await Promise.all([
    articleData(filters, page, perPage),
    strapi<List<{ id: number }>>(
      "/articles",
      { fields: ["slug"], filters: filters ? { $and: [filters, LISTED] } : LISTED, pagination: { page: 1, pageSize: 1 } },
      { next: { revalidate: 600 } }
    ),
  ]);
  // No answer on page 2 or deeper: a temporary error. An empty list there would
  // look like "past the last page", which redirects for good (lib/paging.ts).
  if ((!data || !counted) && page > 1 && process.env.NEXT_PHASE !== "phase-production-build") throw new Error("CMS unavailable for a story list");
  const articles = (data?.data || []).map(summary);
  return { articles, total: counted?.meta?.pagination?.total ?? articles.length };
}

// ---- Articles ----

// The daily form guide's cards (CMS src/form-guide.ts), newest day first.
export type FormGuidePick = {
  no: number;
  horse: string;
  driver: string | null;
  silk: string | null;
  colours: string | null;
  win: number | null;
  comment?: string;
};
export type FormGuideBest = FormGuidePick & { race: number; raceId: number; startTime: string | null };
export type FormGuideRace = {
  id: number;
  no: number;
  name: string;
  distance: number | null;
  start: "mobile" | "standing" | null;
  gait: "trot" | "pace";
  startTime: string | null;
  starters: number;
  names: Record<string, string>;
  picks: FormGuidePick[];
};
export type FormGuideCard = {
  slug: string;
  path: string;
  title: string;
  meetingId: number;
  date: string;
  venue: string;
  country: string;
  timezone: string;
  trackCondition: string | null;
  firstRace: string | null;
  races: FormGuideRace[];
  hasTips: boolean;
  bestBet: FormGuideBest | null;
  bestValue: FormGuideBest | null;
};
export async function listFormGuide(): Promise<FormGuideCard[]> {
  return (await strapi<FormGuideCard[]>("/form-guide", {}, { next: { revalidate: 60 } })) || [];
}

export async function listArticles(page = 1, perPage = 12) {
  const { articles, total } = await articleList(undefined, page, perPage);
  return { articles, total, page };
}

const SLIDES = 4;

// The home page's lead slider. First, stories an editor is holding at the top
// ("Hold at the top until"), then the newest with "Show in main slider" on or
// the older "Slider" tag, as on the WordPress site.
export async function getSlider(): Promise<ArticleSummary[]> {
  // The latest "until" times, checked against the clock here: a time in the
  // question itself would make it a new question every minute, never saved.
  const [holds, on, tagged] = await Promise.all([
    strapi<List<SArticle & { sliderUntil?: string | null }>>("/articles", {
      ...SUMMARY_QUERY,
      fields: [...SUMMARY_FIELDS, "sliderUntil"],
      filters: { $and: [{ mainSlider: { $eq: true }, sliderUntil: { $notNull: true } }, LISTED] },
      sort: ["sliderUntil:desc"],
      pagination: { page: 1, pageSize: SLIDES, withCount: false },
    }),
    articleRows({ mainSlider: { $eq: true } }, 1, SLIDES),
    articleRows({ tags: { slug: { $eq: "slider" } } }, 1, SLIDES),
  ]);
  const byDate = (a: ArticleSummary, b: ArticleSummary) => (b.published_at ?? "").localeCompare(a.published_at ?? "");
  const held = (holds?.data || [])
    .filter((a) => a.sliderUntil && Date.parse(a.sliderUntil) > Date.now())
    .map(summary)
    .sort(byDate);
  const newest = [...on, ...tagged].sort(byDate);
  const slides = new Map<number, ArticleSummary>();
  for (const a of [...held, ...newest]) if (!slides.has(a.id)) slides.set(a.id, a);
  return [...slides.values()].slice(0, SLIDES);
}

// Stories published between two moments (the /2026/12/22/ date archives).
export async function listArticlesBetween(from: string, to: string, page = 1) {
  return articleList({ publishDate: { $gte: from, $lt: to } }, page, ARCHIVE_PAGE);
}

// The Story editor saves pasted videos as <oembed url="…">, which browsers
// ignore: YouTube and Vimeo become players, anything else a plain link.
function videoPlayer(url: string): string {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `<iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="Video" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`;
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return `<iframe src="https://player.vimeo.com/video/${vimeo[1]}" title="Video" allow="fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>`;
  return `<a href="${url}">${url}</a>`;
}

// Story HTML from the Story editor: photos point at the CMS's own /uploads/
// (the page needs the CMS's public address in front), videos need players.
function withMediaBase(html: string | null): string | null {
  if (!html) return html;
  return resizeBodyImages(legacyMedia(html))
    .replace(/((?:src|href|srcset)=["']|,\s*)\/uploads\//g, `$1${MEDIA_BASE}/uploads/`)
    .replace(/<oembed url="([^"]+)"><\/oembed>/g, (_, url: string) =>
      /^https?:\/\//.test(url) ? `<div class="article-embed">${videoPlayer(url.replace(/&amp;/g, "&"))}</div>` : ""
    );
}

// Draft (preview) reads go to the CMS's preview route with the shared secret
// and are never cached.
const draftInit = (draft: boolean): RequestInit | undefined =>
  draft ? { headers: previewHeaders(), cache: "no-store", next: undefined } : undefined;

export async function getArticle(slug: string, { draft = false } = {}): Promise<ArticleFull | null> {
  const data = await lookup<List<SArticle>>(draft ? "/preview/articles" : "/articles", {
    filters: { slug: { $eq: slug } },
    populate: {
      featuredImage: { fields: IMAGE_FIELDS },
      gallery: { fields: IMAGE_FIELDS },
      legacyImage: "*",
      primaryCategory: { fields: ["name", "slug"] },
      categories: { fields: ["name", "slug"] },
      authors: { fields: ["name", "slug", "bio", "roleTitle"] },
      tags: { fields: ["name", "slug"] },
      seo: "*",
      runnerGuide: { populate: { cards: { populate: { silksImage: { fields: ["url"] } } } } },
      raceMap: { populate: { runners: true } },
      poll: { populate: { options: true } },
    },
    pagination: { pageSize: 1 },
  }, draftInit(draft));
  const a = data?.data?.[0];
  if (!a) return null;

  const published = a.publishDate ?? a.publishedAt ?? null;
  const [related, previous, next] = await Promise.all([
    articleRows(
      {
        slug: { $ne: a.slug },
        ...(a.primaryCategory ? { primaryCategory: { slug: { $eq: a.primaryCategory.slug } } } : {}),
      },
      1,
      6
    ),
    published ? neighbour(a.slug, published, "older") : null,
    published ? neighbour(a.slug, published, "newer") : null,
  ]);

  const seo = a.seo || {};
  // Republished partner stories (HRV syndication) point search engines at the
  // original, so the partner keeps the ranking and we carry no duplicate.
  const canonical = seo.canonicalUrl || a.syndicationUrl || `${SITE}${articlePath(a.slug)}`;
  const written = styleQuotes(a.bodyFormat === "blocks" ? blocksToHtml(a.body, MEDIA_BASE) : withMediaBase(a.bodyHtml ?? null));
  const bodyHtml = a.legacyWpId ? captionInText(written, a.legacyImage) : written;

  return {
    ...summary(a),
    document_id: a.documentId,
    embed_html: embedHtml(a.embed),
    body_format: a.bodyFormat === "blocks" ? "tiptap_json" : "legacy_html",
    body_html: bodyHtml,
    body_json: {},
    modified_at: a.modifiedDate ?? a.updatedAt ?? published,
    authors: (a.authors || []).map((x) => ({
      name: x.name,
      slug: x.slug,
      url: `/writers/${x.slug}/`,
      bio: x.bio ?? null,
      role_title: x.roleTitle ?? null,
    })),
    tags: (a.tags || []).map((t) => ({ name: t.name, slug: t.slug, url: `/tag/${t.slug}/` })),
    featured_image: thumbFrom(a),
    gallery: (a.gallery || [])
      .map((m) => thumbFrom({ featuredImage: m, title: a.title }))
      .filter((t): t is NonNullable<Thumb> => !!t?.src),
    seo: {
      title: seo.metaTitle || `${a.title} - Harnesslink`,
      description: seo.metaDescription ?? a.excerpt ?? null,
      canonical_url: canonical,
      robots: a.insiderOnly ? "noindex,nofollow" : seo.robots || "index,follow",
      og_title: seo.ogTitle || seo.metaTitle || a.title,
      og_description: seo.ogDescription || seo.metaDescription || null,
      twitter_title: seo.twitterTitle ?? null,
      twitter_description: seo.twitterDescription ?? null,
      schema_type: seo.schemaType || "NewsArticle",
    },
    related,
    previous,
    next,
    race_analysis: a.raceAnalysis?.meeting?.races?.length ? a.raceAnalysis : null,
    track: a.raceAnalysis?.meeting?.venue ? await trackFor(a.raceAnalysis.meeting.venue) : null,
    runner_guide: runnerGuideFrom(a.runnerGuide),
    race_map: raceMapFrom(a.raceMap),
    poll: pollFrom(a.poll),
    legacy_wp_id: a.legacyWpId ? Number(a.legacyWpId) : null,
    template: a.importFlags?.source === "story-builder" ? a.importFlags.template || "story-builder" : null,
  };
}

// Track guide for a TAB venue name: a Track lists the names it goes by.
async function trackFor(venue: string): Promise<Track | null> {
  const data = await strapi<List<Track & { venueNames?: string }>>("/tracks", {
    filters: { venueNames: { $containsi: venue } },
    populate: { starts: true, records: true },
    pagination: { pageSize: 10 },
  });
  const v = venue.trim().toLowerCase();
  return (data?.data || []).find((t) => String(t.venueNames || "").split(",").some((n) => n.trim().toLowerCase() === v)) || null;
}

// ---- Tracks (public Tracks pages) ----

export type TrackEvent = { name: string; when?: string | null; note?: string | null; url?: string | null; tabUrl?: string | null; newsUrl?: string | null };
export type TrackPage = Track & {
  slug: string;
  metro?: boolean | null;
  priority?: number | null;
  tagline?: string | null;
  description?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  mainEvents?: TrackEvent[];
  notes?: string | null;
  venueNames?: string | null;
  status?: "metro" | "provincial" | "country" | null;
  tabCode?: string | null;
  abbreviation?: string | null;
  turnRadius?: number | null;
  mapSvg?: string | null; // the newsroom's own drawn track map (an <svg>), shown in place of the generated one
  straightBearing?: number | null; // compass bearing (0–359) the horses run down the home straight: for headwind/tailwind
};

// "Tabcorp Park Melton" → "Melton": sponsor names off the track's display name (slug unchanged).
const shortTrack = <T extends { name: string }>(t: T): T => ({ ...t, name: t.name.replace(/^Tabcorp Park\s+/i, "") });

// Every track, metro first in the newsroom's priority order, then the rest by name.
export async function listTracks(): Promise<TrackPage[]> {
  const data = await strapi<List<TrackPage>>("/tracks", {
    populate: { mainEvents: true },
    pagination: { pageSize: 200 },
  });
  return (data?.data || []).filter((t) => t.slug).map(shortTrack).sort((a, b) =>
    Number(!!b.metro) - Number(!!a.metro) ||
    (a.priority ?? 999) - (b.priority ?? 999) ||
    a.name.localeCompare(b.name)
  );
}

export async function getTrack(slug: string): Promise<TrackPage | null> {
  const data = await lookup<List<TrackPage>>("/tracks", {
    filters: { slug: { $eq: slug } },
    populate: { starts: true, records: true, mainEvents: true },
    pagination: { pageSize: 1 },
  });
  const t = data?.data?.[0];
  return t ? shortTrack(t) : null;
}

// The story published just before / after (the live site's Previous / Next).
async function neighbour(slug: string, published: string, direction: "older" | "newer") {
  const data = await strapi<List<SArticle>>("/articles", {
    fields: ["title", "slug"],
    filters: { $and: [{ slug: { $ne: slug }, publishDate: direction === "older" ? { $lt: published } : { $gt: published } }, LISTED] },
    sort: [direction === "older" ? "publishDate:desc" : "publishDate:asc"],
    pagination: { pageSize: 1 },
  });
  const n = data?.data?.[0];
  return n ? { title: n.title, url: articlePath(n.slug) } : null;
}

// ---- Sections, writers, tags ----

type SCategory = { name: string; slug: string; kind: string };

export async function listCategories(): Promise<Category[]> {
  const data = await strapi<List<SCategory>>("/categories", {
    fields: ["name", "slug", "kind"],
    sort: ["position:asc", "name:asc"],
    pagination: { pageSize: 100 },
  });
  return (data?.data || []).map((c) => ({ name: c.name, slug: c.slug, kind: c.kind, url: `/category/${c.slug}/` }));
}

// Stories per page on section, country, writer, tag, news and date archives.
export const ARCHIVE_PAGE = 24;

export async function getCategory(slug: string, page = 1) {
  const data = await lookup<List<SCategory>>("/categories", {
    fields: ["name", "slug", "kind"],
    filters: { slug: { $eq: slug } },
    pagination: { pageSize: 1 },
  });
  const c = data?.data?.[0];
  if (!c) return null;
  const { articles, total } = await articleList({ categories: { slug: { $eq: slug } } }, page, ARCHIVE_PAGE);
  return { category: { name: c.name, slug: c.slug, kind: c.kind, url: `/category/${c.slug}/` }, articles, total };
}

// Site search runs on Meilisearch (typo-tolerant, ranked, newest first among
// equals). Without MEILI_HOST it falls back to a plain title/excerpt match in
// Strapi. The key never reaches the browser: this runs on the server.
const MEILI_HOST = (process.env.MEILI_HOST || "").replace(/\/$/, "");
const MEILI_KEY = process.env.MEILI_SEARCH_KEY || process.env.MEILI_MASTER_KEY || "";

type MeiliHit = {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  excerpt: string;
  authors: string[];
  authorSlugs?: string[];
  category: string;
  categorySlug: string;
  image: string;
  publishDate: string | null;
};

function hitToSummary(h: MeiliHit): ArticleSummary {
  const category = h.categorySlug ? { name: h.category, slug: h.categorySlug, url: `/category/${h.categorySlug}/` } : null;
  const authorSlug = h.authorSlugs?.[0];
  const author = h.authors?.[0] && authorSlug ? { name: h.authors[0], slug: authorSlug, url: `/writers/${authorSlug}/` } : null;
  return {
    id: h.id,
    slug: h.slug,
    url: articlePath(h.slug),
    title: h.title,
    subtitle: h.subtitle || null,
    excerpt: h.excerpt || null,
    published_at: h.publishDate,
    category,
    categories: category ? [category] : [],
    image: { src: h.image ? media(h.image) : "", srcset: "", sizes: "", width: null, height: null, alt: h.title },
    author,
  };
}

export async function searchArticles(q: string, page = 1) {
  if (!q || q.trim().length < 2) return { query: q, articles: [] as ArticleSummary[], total: 0, page };
  const term = q.trim();
  const perPage = 20;

  if (MEILI_HOST) {
    try {
      const res = await fetch(`${MEILI_HOST}/indexes/articles/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${MEILI_KEY}` },
        body: JSON.stringify({ q: term, page, hitsPerPage: perPage }),
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) {
        const data = (await res.json()) as { hits: MeiliHit[]; totalHits: number };
        return { query: q, articles: data.hits.map(hitToSummary), total: data.totalHits, page };
      }
    } catch {
      // fall through to the database search
    }
  }

  const { articles, total } = await articleList(
    { $or: [{ title: { $containsi: term } }, { excerpt: { $containsi: term } }] },
    page,
    perPage
  );
  return { query: q, articles, total, page };
}

export async function getAuthor(slug: string, page = 1) {
  const data = await lookup<List<SAuthor>>("/authors", {
    fields: ["name", "slug", "bio", "roleTitle"],
    filters: { slug: { $eq: slug } },
    pagination: { pageSize: 1 },
  });
  const a = data?.data?.[0];
  if (!a) return null;
  const { articles, total } = await articleList({ authors: { slug: { $eq: slug } } }, page, ARCHIVE_PAGE);
  return {
    author: { name: a.name, slug: a.slug, bio: a.bio ?? null, role_title: a.roleTitle ?? null, url: `/writers/${a.slug}/` },
    articles,
    total,
    redirect_to: undefined as string | undefined,
  };
}

export async function getTag(slug: string, page = 1) {
  const data = await lookup<List<SRef>>("/tags", {
    fields: ["name", "slug"],
    filters: { slug: { $eq: slug } },
    pagination: { pageSize: 1 },
  });
  const t = data?.data?.[0];
  if (!t) return null;
  const { articles, total } = await articleList({ tags: { slug: { $eq: slug } } }, page, ARCHIVE_PAGE);
  return { tag: { name: t.name, slug: t.slug, url: `/tag/${t.slug}/` }, articles, total };
}

// ---- Static pages ----

type SPage = {
  title: string;
  path: string;
  bodyFormat?: "blocks" | "legacy_html";
  body?: unknown;
  bodyHtml?: string | null;
  modifiedDate?: string | null;
  updatedAt?: string | null;
  seo?: SSeo;
};

export async function getPage(path: string, { draft = false } = {}): Promise<StaticPage | null> {
  const clean = path.split("/").filter(Boolean).join("/");
  const data = await lookup<List<SPage>>(draft ? "/preview/pages" : "/pages", {
    filters: { path: { $eq: clean } },
    populate: { seo: "*" },
    pagination: { pageSize: 1 },
  }, draftInit(draft));
  const p = data?.data?.[0];
  if (!p) return null;
  const seo = p.seo || {};
  return {
    path: p.path,
    url: `/${p.path}/`,
    title: p.title,
    body_html: p.bodyFormat === "blocks" ? blocksToHtml(p.body, MEDIA_BASE) : withMediaBase(p.bodyHtml ?? null),
    modified_at: p.modifiedDate ?? p.updatedAt ?? null,
    seo: {
      title: seo.metaTitle || `${p.title} - Harnesslink`,
      description: seo.metaDescription ?? null,
      canonical_url: seo.canonicalUrl || `${SITE}/${p.path}/`,
      robots: seo.robots || "index,follow",
    },
  };
}

// Published pages under a path ("podcasts" → podcasts/…), newest first (by
// WordPress ID for migrated pages, then creation). Titles and paths only.
export async function listPagesUnder(prefix: string): Promise<{ title: string; url: string }[]> {
  const data = await strapi<List<{ title: string; path: string }>>("/pages", {
    filters: { path: { $startsWith: `${prefix}/` } },
    fields: ["title", "path"],
    sort: ["legacyWpId:desc", "createdAt:desc"],
    pagination: { pageSize: 100 },
  });
  return (data?.data ?? []).map((p) => ({ title: p.title, url: `/${p.path}/` }));
}

// ---- Sitemaps & feed (lean listings from the CMS) ----

export type SitemapArticle = { slug: string; title: string; publishDate: string | null; lastmod: string | null };

export async function sitemapArticles(page: number, perPage: number, since?: string) {
  return (
    (await strapi<{ total: number; articles: SitemapArticle[] }>(
      "/sitemap/articles",
      { page, perPage, ...(since ? { since } : {}) },
      { next: { revalidate: 300 } }
    )) ?? { total: 0, articles: [] }
  );
}

export async function sitemapArchives() {
  return (
    (await strapi<{ categories: string[]; countries: string[]; pages: string[]; writers: string[]; tags: string[] }>(
      "/sitemap/archives",
      {},
      { next: { revalidate: 300 } }
    )) ?? { categories: [], countries: [], pages: [], writers: [], tags: [] }
  );
}

// ---- Ads ----

// Zone → creatives for every booked zone (rails carry up to three). Fetched
// once per request (Next dedupes the fetch across all AdSlots on a page).
// Ads booked for the reader's country (two-letter code; empty = unknown, which
// only gets ads with no country ticked or "everywhere else").
export async function getAds(country = ""): Promise<Record<string, AdCreative[]>> {
  const data = await strapi<{ ads: Record<string, AdCreative[]> }>(
    "/ads/live",
    country ? { country } : {},
    { next: { revalidate: 60 } }
  );
  return data?.ads ?? {};
}

// ---- Directory (Strapi's public directory routes; contact details only on
// paid listings) ----

async function get<T>(path: string): Promise<T | null> {
  return strapi<T>(path.replace(/^\/api\/v1/, ""));
}


export type DirectoryType = {
  key: string;
  url: string;
  singular: string;
  plural: string;
  org_label: string;
  supports_gait?: boolean;
  count: number;
};

export type DirectoryListingSummary = {
  id: number;
  slug: string;
  name: string;
  directory_type: string;
  type_label: string;
  org_label: string;
  stud_name: string | null;
  country: string | null;
  region: string | null;
  gait: string | null;
  is_paying: boolean;
  is_featured: boolean;
  profile_image: string | null;
  summary?: string | null;
  photo?: Thumb; // a picture that names this listing, never another horse's
  status_note?: string | null;
  service_fee?: string | null;
  sire?: string | null;
  dam?: string | null;
  path: string;
};

export type DirectoryProgenyRow = {
  name: string;
  foaling_date: string | null;
  country: string | null;
  sex: string | null;
  dam: string | null;
  broodmare_sire: string | null;
  prizemoney: string | null;
  mile_rate: string | null;
  starts: number;
  wins: number;
};

export type DirectoryListingFull = DirectoryListingSummary & {
  racing_id?: number | null;
  reachable?: boolean;
  stud_master: string | null;
  suburb: string | null;
  industry: string | null;
  coverage: string | null;
  profile_bio: string | null;
  race_record: string | null;
  progeny_note: string | null;
  progeny: DirectoryProgenyRow[];
  tagline?: string | null;
  short_summary?: string | null;
  year_of_birth?: string | null;
  colour?: string | null;
  sex?: string | null;
  career_earnings?: string | null;
  hero_image?: string | null;
  booking?: { url: string; label: string } | null;
  pedigree?: Partial<Record<"sire" | "dam" | "ss" | "sd" | "ds" | "dd" | "sss" | "ssd" | "sds" | "sdd" | "dss" | "dsd" | "dds" | "ddd", string | null>> | null;
  crosses_intro?: string | null;
  crosses?: { title: string; description: string | null; examples: string | null }[];
  gallery?: { media_type: "image" | "video"; url: string; caption: string | null; description: string | null }[];
  related?: DirectoryListingSummary[];
  contact?: {
    phone?: string;
    email?: string;
    website?: string;
    stud_website?: string;
    address?: string;
    au?: string;
    nz?: string;
    us?: string;
    fr?: string;
    other?: string;
  };
};

export async function getDirectoryHub() {
  const data = await get<{ types: DirectoryType[]; total: number }>(`/api/v1/directory`);
  return data ?? { types: [], total: 0 };
}

type RawListing = Omit<DirectoryListingSummary, "photo"> & { photo?: string | null };

function listingPhoto(url: string | null | undefined, alt: string): Thumb {
  if (!url) return null;
  const src = media(url);
  return { src, srcset: canResize(src) ? resizedSrcset(src, null) : "", sizes: "", width: null, height: null, alt } as Thumb;
}
const listingCard = (l: RawListing): DirectoryListingSummary => ({ ...l, photo: listingPhoto(l.photo, l.name) });

export async function getDirectoryType(typeUrl: string, country?: string) {
  const q = country ? `?country=${encodeURIComponent(country)}` : "";
  const data = await get<{
    type: Omit<DirectoryType, "count">;
    countries: string[];
    listings: RawListing[];
  }>(`/api/v1/directory/${encodeURIComponent(typeUrl)}${q}`);
  return data && { ...data, listings: data.listings.map(listingCard) };
}

export async function getDirectoryListing(typeUrl: string, id: string): Promise<DirectoryListingFull | null> {
  const data = await get<{ listing: Omit<DirectoryListingFull, "photo" | "related"> & { photo?: string | null; related?: RawListing[] } }>(
    `/api/v1/directory/${encodeURIComponent(typeUrl)}/${encodeURIComponent(id)}`
  );
  const l = data?.listing;
  return l
    ? {
        ...l,
        photo: listingPhoto(l.photo, l.name),
        gallery: (l.gallery ?? []).map((g) => ({ ...g, url: media(g.url) })),
        related: (l.related ?? []).map(listingCard),
      }
    : null;
}

// Listings by name or business, for site search.
export async function searchDirectory(q: string): Promise<DirectoryListingSummary[]> {
  if (q.trim().length < 3) return [];
  const data = await get<{ listings: RawListing[] }>(`/api/v1/directory-search?q=${encodeURIComponent(q.trim())}`);
  return (data?.listings ?? []).map(listingCard);
}

// ---- Event pages (The Eureka and later big races; Strapi "Event page") ----

type SEventMedia = { url: string; width?: number | null; height?: number | null; alternativeText?: string | null } | null;
type SEventPage = {
  title: string;
  slug: string;
  path?: string | null; // a nested address, e.g. racing/australia/australian-feature-races/wa-pacing-cup
  format?: "single_race" | "carnival" | null;
  showRounds?: boolean;
  roundsHeading?: string | null;
  roundsNote?: string | null;
  rounds?: Array<{
    date: string; startTime?: string | null; venue: string; sponsor?: string | null; raceName: string; group?: string | null;
    prizeMoney?: string | null; distance?: string | null; qualifier?: boolean | null; isFinal?: boolean | null; leadIn?: boolean | null; note?: string | null;
    link?: string | null; image?: SEventMedia; winner?: string | null; winnerDriver?: string | null; winnerTrainer?: string | null;
    storyUrl?: string | null; replayUrl?: string | null;
  }>;
  showBonus?: boolean;
  bonusLabel?: string | null;
  bonusTitle?: string | null;
  bonusAmount?: string | null;
  bonusRules?: string | null;
  bonusImage?: SEventMedia;
  contendersNote?: string | null;
  contenders?: Array<{ horse: string; wins?: number | null; racesWon?: string | null; trainer?: string | null; driver?: string | null; status?: string | null }>;
  showInfoBlocks?: boolean;
  infoBlocks?: Array<{ heading: string; html?: string | null; image?: SEventMedia }>;
  subtitle?: string | null;
  logo?: SEventMedia;
  heroImage?: SEventMedia;
  eventStart?: string | null;
  timezone?: string | null;
  countdownFinishedText?: string | null;
  venue?: string | null;
  location?: string | null;
  prizeMoney?: string | null;
  distance?: string | null;
  slots?: string | null;
  eligibility?: string | null;
  organiserLabel?: string | null;
  organiserLogo?: SEventMedia;
  showNews?: boolean;
  newsCategory?: SRef | null;
  newsCount?: number | null;
  newsTags?: { name: string; slug: string }[] | null;
  showOdds?: boolean;
  oddsTitle?: string | null;
  showSocial?: boolean;
  socialTitle?: string | null;
  curatorFeedId?: string | null;
  xHandle?: string | null;
  hashtags?: string | null;
  showResults?: boolean;
  resultsSponsorLabel?: string | null;
  results?: Array<Record<string, string | null> & { winnerSilks?: SEventMedia; winnerPhoto?: SEventMedia }>;
  showAbout?: boolean;
  aboutHeading?: string | null;
  aboutSubheading?: string | null;
  aboutHtml?: string | null;
  aboutImage?: SEventMedia;
  showSlotHolders?: boolean;
  slotHoldersHeading?: string | null;
  slotHoldersNote?: string | null;
  slotHolders?: Array<{ name: string; silks?: SEventMedia; runner?: string | null; trainer?: string | null; driver?: string | null; status: string; website?: string | null }>;
  showAssociates?: boolean;
  associatesHeading?: string | null;
  associates?: Array<{ name: string; logo?: SEventMedia; url?: string | null }>;
  showRankings?: boolean;
  rankingsLabel?: string | null;
  rankingsTitle?: string | null;
  rankingsNote?: string | null;
  rankings?: Array<{ horse: string; note?: string | null }>;
  showTrack?: boolean;
  trackHeading?: string | null;
  trackSubheading?: string | null;
  trackHtml?: string | null;
  seo?: SSeo;
  updatedAt?: string | null;
};

export type EventImage = { src: string; width: number | null; height: number | null; alt: string } | null;
export type EventOdds = {
  source: "tab" | "backup";
  marketUrl: string | null;
  updatedAt?: string;
  updatedLabel?: string | null;
  runners: { runner: string; win: string; place: string }[];
};

// "2027-01-09" at "19:00" in Australia/Melbourne → an ISO instant.
function zonedIso(date: string, time: string, tz: string) {
  const [h, m] = (/^(\d{1,2}):(\d{2})/.exec(time) ?? [, "19", "00"]).slice(1).map(Number);
  const guess = Date.parse(`${date}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00Z`);
  // How far the zone is ahead of UTC at that moment (DST-aware).
  const local = new Date(guess).toLocaleString("en-US", { timeZone: tz, hourCycle: "h23" });
  const offset = Date.parse(`${local} UTC`) - guess;
  return new Date(guess - offset).toISOString();
}

const eventImage = (m: SEventMedia | undefined, alt = ""): EventImage =>
  m?.url ? { src: media(m.url), width: m.width ?? null, height: m.height ?? null, alt: m.alternativeText || alt } : null;

// An event page by its slug (/<slug>/) or, with byPath, by its nested address.
export async function getEventPage(key: string, { byPath = false } = {}) {
  if (byPath ? !/^[a-z0-9][a-z0-9/-]*$/.test(key) : !/^[a-z0-9][a-z0-9-]*$/.test(key)) return null;
  const img = { fields: ["url", "width", "height", "alternativeText"] };
  const data = await lookup<List<SEventPage>>("/event-pages", {
    filters: byPath ? { path: { $eq: key } } : { slug: { $eq: key } },
    populate: {
      logo: img,
      heroImage: img,
      organiserLogo: img,
      aboutImage: img,
      newsCategory: { fields: ["name", "slug"] },
      newsTags: { fields: ["name", "slug"] },
      rankings: "*",
      results: { populate: { winnerSilks: img, winnerPhoto: img } },
      slotHolders: { populate: { silks: img } },
      associates: { populate: { logo: img } },
      rounds: { populate: { image: img } },
      bonusImage: img,
      contenders: "*",
      infoBlocks: { populate: { image: img } },
      seo: "*",
    },
    pagination: { pageSize: 1 },
  });
  const e = data?.data?.[0];
  if (!e) return null;
  // News by tag when tags are set (Blacks A Fake), else by category (The Eureka).
  const tagSlugs = (e.newsTags || []).map((t) => t.slug);
  const news =
    e.showNews === false
      ? []
      : tagSlugs.length
        ? await articleRows({ tags: { slug: { $in: tagSlugs } } }, 1, e.newsCount || 6)
        : e.newsCategory
          ? await articleRows({ categories: { slug: { $eq: e.newsCategory.slug } } }, 1, e.newsCount || 6)
          : [];
  const seo = e.seo || {};
  // A carnival (Summer of Glory) is a run of race nights: its countdown is to
  // the next night still to run, and its dates span the first to the last.
  const carnival = e.format === "carnival";
  const tz = e.timezone || "Australia/Sydney";
  const rounds = [...(e.rounds || [])]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => ({
      date: r.date,
      startTime: r.startTime || null,
      venue: r.venue,
      sponsor: r.sponsor || null,
      raceName: r.raceName,
      group: r.group || null,
      prizeMoney: r.prizeMoney || null,
      distance: r.distance || null,
      qualifier: r.qualifier !== false && !r.isFinal,
      isFinal: !!r.isFinal,
      leadIn: !!r.leadIn, // a qualifier run before the carnival proper (the Victoria Cup)
      note: r.note || null,
      link: r.link || null,
      image: eventImage(r.image, r.raceName),
      winner: r.winner || null,
      winnerDriver: r.winnerDriver || null,
      winnerTrainer: r.winnerTrainer || null,
      storyUrl: r.storyUrl || null,
      replayUrl: r.replayUrl || null,
    }))
    // Qualifiers are numbered as legs in date order, the lead-in included.
    .map((r, _i, all) => ({ ...r, leg: r.qualifier ? all.filter((x) => x.qualifier && x.date <= r.date).length : null }));
  const nights = rounds.filter((r) => !r.leadIn);
  const todayThere = new Date().toLocaleDateString("en-CA", { timeZone: tz });
  const nextRound = nights.find((r) => r.date >= todayThere && !r.winner) ?? null;
  // The countdown aims at the next night's first race when a time is given, else 7pm local.
  const roundStart = (r: (typeof rounds)[number]) => zonedIso(r.date, r.startTime || "19:00", tz);
  const start = carnival ? (nextRound ? roundStart(nextRound) : null) : (e.eventStart ?? null);
  return {
    title: e.title,
    slug: e.slug,
    format: carnival ? ("carnival" as const) : ("single_race" as const),
    carnival: {
      rounds: nights,
      leadIns: rounds.filter((r) => r.leadIn),
      legs: rounds.filter((r) => r.qualifier),
      final: rounds.find((r) => r.isFinal) ?? null,
      show: carnival && e.showRounds !== false && nights.length > 0,
      heading: e.roundsHeading || "Race nights",
      note: e.roundsNote ?? null,
      first: nights[0]?.date ?? null,
      last: nights.at(-1)?.date ?? null,
      next: nextRound,
      firstStart: nights[0] ? roundStart(nights[0]) : null,
    },
    bonus: {
      show: !!e.showBonus && !!(e.bonusTitle || e.bonusRules),
      label: e.bonusLabel ?? null,
      title: e.bonusTitle || "Bonus",
      amount: e.bonusAmount ?? null,
      rules: e.bonusRules ?? null,
      image: eventImage(e.bonusImage, e.bonusTitle || ""),
      note: e.contendersNote ?? null,
      contenders: (e.contenders || [])
        .map((c) => ({ horse: c.horse, wins: c.wins ?? 0, racesWon: c.racesWon || null, trainer: c.trainer || null, driver: c.driver || null, status: (c.status || "alive") as "alive" | "out" | "won" }))
        .sort((a, b) => b.wins - a.wins),
    },
    extras: {
      show: e.showInfoBlocks !== false && !!e.infoBlocks?.length,
      rows: (e.infoBlocks || []).map((b, i) => ({
        id: `more-${i + 1}`,
        heading: b.heading,
        html: withMediaBase(b.html ?? null),
        image: eventImage(b.image, b.heading),
      })),
    },
    path: e.path || null,
    url: e.path ? `/${e.path}/` : `/${e.slug}/`,
    subtitle: e.subtitle ?? null,
    logo: eventImage(e.logo, e.title),
    hero: eventImage(e.heroImage),
    start,
    timezone: tz,
    finishedText: e.countdownFinishedText || `${e.title} is under way`,
    facts: {
      venue: e.venue ?? null,
      location: e.location ?? null,
      prizeMoney: e.prizeMoney ?? null,
      distance: e.distance ?? null,
      slots: e.slots ?? null,
      eligibility: e.eligibility ?? null,
    },
    organiser: e.organiserLogo ? { label: e.organiserLabel || "", logo: eventImage(e.organiserLogo, e.organiserLabel || "") } : null,
    news: {
      show: e.showNews !== false && news.length > 0,
      category: e.newsCategory ? catRef(e.newsCategory) : null,
      moreUrl: tagSlugs.length ? `/tag/${tagSlugs[0]}/` : e.newsCategory ? (catRef(e.newsCategory)?.url ?? null) : null,
      title: tagSlugs.length ? `Latest ${e.title} news` : "Latest news",
      articles: news,
    },
    rankings: {
      show: !!e.showRankings && !!e.rankings?.length,
      label: e.rankingsLabel ?? null,
      title: e.rankingsTitle || "Provisional rankings",
      note: e.rankingsNote ?? null,
      rows: (e.rankings || []).map((x) => ({ horse: x.horse, note: x.note || null })),
    },
    track: {
      show: !!e.showTrack && !!e.trackHtml,
      heading: e.trackHeading || "Track guide",
      subheading: e.trackSubheading ?? null,
      html: e.trackHtml ?? null,
    },
    odds: { show: e.showOdds !== false, title: e.oddsTitle || "Futures" },
    social: {
      show: e.showSocial !== false && !!(e.curatorFeedId || e.xHandle),
      title: e.socialTitle || `${e.title} social`,
      curatorFeedId: e.curatorFeedId && /^[a-f0-9-]{36}$/.test(e.curatorFeedId) ? e.curatorFeedId : null,
      xHandle: (e.xHandle || "").replace(/^@/, "") || null,
      hashtags: (e.hashtags || "").split(/[,\s]+/).map((h) => h.replace(/^#/, "")).filter(Boolean),
    },
    results: {
      show: e.showResults !== false && !!e.results?.length,
      sponsorLabel: e.resultsSponsorLabel ?? null,
      // A carnival lists one year's race-by-race results ("2026 results");
      // a single race lists its winners year by year.
      title: (() => {
        const years = new Set((e.results || []).map((r) => r.year));
        return (e.results || []).some((r) => r.race) && years.size === 1 ? `${[...years][0]} results` : "Previous winners";
      })(),
      rows: (e.results || []).map((r) => ({
        year: r.year || "",
        race: r.race || "",
        winner: r.winner || "",
        silks: eventImage(r.winnerSilks, `${r.winner} silks`),
        photo: eventImage(r.winnerPhoto, r.winner || ""),
        driver: r.driver || "",
        trainer: r.trainer || "",
        prizeMoney: r.prizeMoney || "",
        mileRate: r.mileRate || "",
        slotHolder: r.slotHolder || "",
        barrier: r.barrier || "",
        odds: r.odds || "",
        time: r.time || "",
        second: r.second || "",
        third: r.third || "",
        storyUrl: r.storyUrl || null,
        replayUrl: r.replayUrl || null,
      })),
    },
    about: {
      show: e.showAbout !== false && !!e.aboutHtml,
      heading: e.aboutHeading || `About ${e.title}`,
      subheading: e.aboutSubheading ?? null,
      html: withMediaBase(e.aboutHtml ?? null),
      image: eventImage(e.aboutImage, e.title),
    },
    slotHolders: {
      show: e.showSlotHolders !== false && !!e.slotHolders?.length,
      heading: e.slotHoldersHeading || "Slot holders",
      note: e.slotHoldersNote ?? null,
      rows: (e.slotHolders || []).map((s) => ({
        name: s.name,
        silks: eventImage(s.silks, `${s.name} silks`),
        runner: s.runner || null,
        trainer: s.trainer || null,
        driver: s.driver || null,
        status: s.status as "to_be_announced" | "reported" | "confirmed",
        website: s.website || null,
      })),
    },
    associates: {
      show: e.showAssociates !== false && !!e.associates?.length,
      heading: e.associatesHeading || "Official associates",
      rows: (e.associates || []).map((a) => ({ name: a.name, logo: eventImage(a.logo, a.name), url: a.url || null })),
    },
    seo: {
      title: seo.metaTitle || `${e.title}${e.subtitle ? ` – ${e.subtitle}` : ""} | Harnesslink`,
      description: seo.metaDescription || e.subtitle || null,
      canonical_url: seo.canonicalUrl || `${SITE}/${e.path || e.slug}/`,
      robots: seo.robots || "index,follow",
      og_title: seo.ogTitle ?? null,
      og_description: seo.ogDescription ?? null,
    },
    modified_at: e.updatedAt ?? null,
  };
}

export type EventPage = NonNullable<Awaited<ReturnType<typeof getEventPage>>>;

// The Australian race calendar with its results, from the newsroom. Null when it
// doesn't answer (or isn't loaded yet): the calendar then uses its built-in dates.
export async function getNewsroomRaces(): Promise<Race[] | null> {
  const data = await strapi<{ data: Record<string, unknown>[] }>("/feature-races/calendar");
  return data?.data?.length ? fromNewsroom(data.data) : null;
}

// Each single race page's winners, for the Feature Races pages. Empty if the CMS
// is busy: the page then shows without placings rather than failing.
export async function getRaceResults(): Promise<RaceResults> {
  const data = await lookup<List<SEventPage>>("/event-pages", {
    fields: ["slug", "path", "format"],
    populate: { results: { fields: ["year", "race", "winner", "second", "third", "mileRate", "storyUrl"] } },
    pagination: { pageSize: 100 },
  }).catch(() => null);
  return Object.fromEntries(
    (data?.data ?? [])
      .filter((e) => e.format !== "carnival")
      .map((e) => [
        e.path ? `/${e.path}/` : `/${e.slug}/`,
        (e.results || []).map((r) => ({
          year: r.year || "", winner: r.winner || "", second: r.second || "", third: r.third || "", mileRate: r.mileRate || "", storyUrl: r.storyUrl || null,
        })),
      ]),
  );
}

export async function getEventOdds(slug: string): Promise<EventOdds | null> {
  return strapi<EventOdds>(`/event-pages/${encodeURIComponent(slug)}/odds`, {}, { next: { revalidate: 300 } });
}

// ---- The Insider: past editions (copied from the Mailchimp archive) ----

export type InsiderEditionSummary = { slug: string; url: string; title: string; date: string; summary: string | null };
type SInsiderEdition = { slug: string; title: string; editionDate: string; summary?: string | null; html?: string; updatedAt?: string; seo?: SSeo };

const editionSummary = (e: SInsiderEdition): InsiderEditionSummary => ({
  slug: e.slug,
  url: `/edition/${e.slug}/`, // same address as the old WordPress editions
  title: e.title,
  date: e.editionDate,
  summary: e.summary ?? null,
});

export async function listInsiderEditions(): Promise<InsiderEditionSummary[]> {
  const data = await strapi<List<SInsiderEdition>>("/insider-editions", {
    fields: ["slug", "title", "editionDate", "summary"],
    sort: ["editionDate:desc"],
    pagination: { pageSize: 200 },
  });
  return (data?.data || []).map(editionSummary);
}

export async function getInsiderEdition(slug: string) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) return null;
  const data = await lookup<List<SInsiderEdition>>("/insider-editions", {
    fields: ["slug", "title", "editionDate", "summary", "html", "updatedAt"],
    filters: { slug: { $eq: slug } },
    populate: { seo: "*" },
    pagination: { pageSize: 1 },
  });
  const e = data?.data?.[0];
  if (!e) return null;
  const all = await listInsiderEditions();
  const i = all.findIndex((x) => x.slug === e.slug);
  return {
    ...editionSummary(e),
    html: e.html || "",
    seoTitle: e.seo?.metaTitle || null,
    seoDescription: e.seo?.metaDescription || null,
    newer: i > 0 ? all[i - 1] : null,
    older: i >= 0 && i < all.length - 1 ? all[i + 1] : null,
  };
}

export async function listEventPageSlugs(): Promise<string[]> {
  const data = await strapi<List<{ slug: string }>>("/event-pages", { fields: ["slug"], pagination: { pageSize: 100 } });
  return (data?.data || []).map((e) => e.slug);
}
