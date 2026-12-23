// XML for the sitemaps and RSS feed, built from the CMS's lean listings. Same
// output as the Rails builder it replaces: a paginated index, 10,000 URLs per
// article sitemap, a Google News sitemap of the last 48 hours, and an archive
// sitemap of section, country, page and writer URLs (tag pages are noindex, so not listed), event pages (The
// Eureka) and The Insider's past editions (/edition/<slug>/, as on WordPress).
import { type ArticleSummary, articlePath, getAuthor, getCategory, getTag, isFormGuide, searchArticles, sitemapArchives, sitemapArticles, listArticles, listEventPageSlugs, listInsiderEditions, listTracks } from "@/lib/api";
import { isCountrySlug } from "@/lib/countries";

export const PER_PAGE = 10_000;
const NEWS_WINDOW_MS = 48 * 60 * 60 * 1000;
const NEWS_MAX = 1000;
const FEED_MAX = 50;
const SITE = (process.env.SITE_URL || "https://harnesslink.com").replace(/\/$/, "");

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const loc = (slug: string) => `${SITE}${articlePath(slug)}`;
const iso = (d: string | null) => (d ? new Date(d).toISOString() : null);

export function xmlResponse(body: string) {
  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}

export async function indexXml() {
  const { total } = await sitemapArticles(1, 1);
  // No stories means the CMS did not answer (e.g. just restarted). An error makes
  // Google try again later; a short list would tell it the stories are gone.
  if (!total) throw new Error("sitemap: the CMS returned no stories");
  const pages = Math.max(Math.ceil(total / PER_PAGE), 1);
  const entries = Array.from({ length: pages }, (_, i) => `<sitemap><loc>${SITE}/sitemap-articles-${i + 1}.xml</loc></sitemap>`);
  entries.push(`<sitemap><loc>${SITE}/news-sitemap.xml</loc></sitemap>`);
  entries.push(`<sitemap><loc>${SITE}/archives-sitemap.xml</loc></sitemap>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join("\n")}
</sitemapindex>
`;
}

export async function articlesXml(page: number) {
  const { articles } = await sitemapArticles(Math.max(page, 1), PER_PAGE);
  if (!articles.length) throw new Error(`sitemap: no stories for page ${page}`);
  const urls = articles.map((a) => {
    const lastmod = iso(a.lastmod);
    return `<url><loc>${loc(a.slug)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}<changefreq>weekly</changefreq></url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
}

export async function newsXml() {
  const since = new Date(Date.now() - NEWS_WINDOW_MS).toISOString();
  const { articles: all } = await sitemapArticles(1, NEWS_MAX, since);
  // Form guide cards are race-day reference pages, not news.
  const articles = all.filter((a) => !isFormGuide(a.slug));
  const urls = articles.map(
    (a) => `<url><loc>${loc(a.slug)}</loc>
<news:news>
<news:publication><news:name>Harnesslink</news:name><news:language>en</news:language></news:publication>
<news:publication_date>${iso(a.publishDate)}</news:publication_date>
<news:title>${esc(a.title)}</news:title>
</news:news></url>`
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls.join("\n")}
</urlset>
`;
}

export async function archivesXml() {
  const [a, events, editions, tracks] = await Promise.all([sitemapArchives(), listEventPageSlugs(), listInsiderEditions(), listTracks()]);
  const paths = [
    ...events.map((s) => `/${s}/`),
    "/the-insider/",
    "/the-insider/editions/",
    ...editions.map((e) => e.url),
    ...a.categories.map((s) => `/category/${s}/`),
    ...a.countries.map((s) => `/country/${s}/`),
    ...a.pages.map((p) => `/${p}/`),
    ...a.writers.map((s) => `/writers/${s}/`),
    "/directory/",
    "/form-guide/",
    "/tracks/",
    ...tracks.map((t) => `/tracks/${t.slug}/`),
  ];
  const urls = [...new Set(paths)].map((p) => `<url><loc>${SITE}${p}</loc><changefreq>daily</changefreq></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
}

export function feedResponse(body: string) {
  return new Response(body, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}

export async function feedXml() {
  const { articles } = await listArticles(1, FEED_MAX);
  return rss(articles, "Harnesslink", "/");
}

// WordPress also has a feed for each section, country, writer, tag and search.
// Null when there is no such list, so the address is a 404.
export async function archiveFeedXml(kind: string, slug: string): Promise<string | null> {
  if (kind === "category" || kind === "country") {
    if (kind === "country" && !isCountrySlug(slug)) return null;
    const d = await getCategory(slug);
    return d && rss(d.articles, `${d.category.name} - Harnesslink`, `/${kind}/${slug}/`);
  }
  if (kind === "writers") {
    const d = await getAuthor(slug);
    return d && rss(d.articles, `${d.author.name} - Harnesslink`, `/writers/${slug}/`);
  }
  if (kind === "tag") {
    const d = await getTag(slug);
    return d && rss(d.articles, `${d.tag.name} - Harnesslink`, `/tag/${slug}/`);
  }
  if (kind === "search") {
    const q = slug.replace(/\+/g, " ");
    const d = await searchArticles(q);
    return rss(d.articles, `${q} - Harnesslink`, `/search/?q=${encodeURIComponent(q)}`);
  }
  return null;
}

function rss(articles: ArticleSummary[], title: string, path: string) {
  const items = articles.map(
    (a) => `<item>
<title>${esc(a.title)}</title>
<link>${loc(a.slug)}</link>
<guid isPermaLink="true">${loc(a.slug)}</guid>
<pubDate>${a.published_at ? new Date(a.published_at).toUTCString() : ""}</pubDate>
${a.author ? `<dc:creator>${esc(a.author.name)}</dc:creator>` : ""}
${a.category ? `<category>${esc(a.category.name)}</category>` : ""}
<description>${esc(a.excerpt)}</description>
</item>`
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>${esc(title)}</title>
<link>${SITE}${esc(path)}</link>
<description>Harness racing's global news source.</description>
<language>en</language>
${items.join("\n")}
</channel>
</rss>
`;
}
