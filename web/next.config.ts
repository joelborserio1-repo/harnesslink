import type { NextConfig } from "next";

// NOTE: read at BUILD time — rewrites are compiled into the build output. The
// Docker image sets it via a build arg (see web/Dockerfile).
const STRAPI_URL = (process.env.STRAPI_URL || "http://127.0.0.1:1337").replace(/\/$/, "");

const nextConfig: NextConfig = {
  // WordPress permalinks are /%postname%/ — the trailing slash is part of the
  // URL we must preserve. This serves /slug/ canonically and 308s /slug -> /slug/.
  trailingSlash: true,

  // Self-contained server bundle for the Docker image (.next/standalone).
  output: "standalone",

  // Fixed 301s the live site already performs (or that fold a duplicate page
  // into its real URL). Data-driven redirects live in the Rails Redirect table.
  async redirects() {
    const moved = (source: string, destination: string) => ({ source, destination, statusCode: 301 as const });
    return [
      moved("/author/:slug", "/writers/:slug/"), // live: /author/x/ → /writers/x/
      moved("/author/:slug/page/:n", "/writers/:slug/page/:n/"),
      moved("/author/:slug/feed", "/writers/:slug/feed/"),
      // Story lists: page 1 is the list itself; the front page's older pages are the news list's.
      moved("/:list(category|country|tag|writers)/:slug/page/1", "/:list/:slug/"),
      moved("/page/1", "/"),
      moved("/news/page/1", "/news/"),
      moved("/page/:n(\\d+)", "/news/page/:n/"),
      // Other names WordPress gives the main feed.
      moved("/rss", "/feed/"),
      moved("/feed/:kind(atom|rss|rss2|rdf)", "/feed/"),
      moved("/comments/feed", "/feed/"),
      moved("/:list(category|country|tag|writers)/:slug/feed/:kind(atom|rss|rss2|rdf)", "/:list/:slug/feed/"),
      // Rank Math's part sitemaps → the new index, which lists everything they did.
      moved("/:kind(post|page|category|edition|podcast)-sitemap:n(\\d*).xml", "/sitemap.xml"),
      moved("/contact", "/contact-us/"), // live does the same
      moved("/subscribe-2", "/subscribe/"), // live does the same
      moved("/privacy-policy-2", "/privacy-policy/"), // live does the same
      moved("/directory-2", "/directory/"), // duplicate hub page on live
      // Leaky Paywall's account pages on live → the new sign-in pages.
      moved("/login-2", "/login/"),
      moved("/register-2", "/register/"),
      moved("/account", "/my-account/"),
      moved("/account-2", "/my-account/"),
      moved("/password-reset-2", "/password-reset/"),
    ];
  },

  // SEO XML is built by route handlers under /sitemaps/ and served at the
  // public paths the live site uses. Tracking and signup go to the CMS.
  async rewrites() {
    return [
      { source: "/sitemap.xml", destination: "/sitemaps/index" },
      // The address Google Search Console and the old robots.txt know.
      { source: "/sitemap_index.xml", destination: "/sitemaps/index" },
      { source: "/sitemap-articles-:page.xml", destination: "/sitemaps/articles/:page" },
      { source: "/news-sitemap.xml", destination: "/sitemaps/news" },
      { source: "/archives-sitemap.xml", destination: "/sitemaps/archives" },
      // /feed needs the trailing slash because trailingSlash:true is on.
      { source: "/feed/", destination: "/sitemaps/feed" },
      { source: "/:kind(category|country|tag|writers)/:slug/feed/", destination: "/sitemaps/feed/:kind/:slug" },
      { source: "/search/:q/feed/", destination: "/sitemaps/feed/search/:q" },
      { source: "/search/:q/feed/:format(rss2|atom)/", destination: "/sitemaps/feed/search/:q" },
      // Date archives: /2026/, /2026/12/, /2026/12/22/, each with /page/N/.
      { source: "/:y(\\d{4})/:rest*/", destination: "/archive/:y/:rest*" },
      // Ad click tracking — counts then redirects to the advertiser.
      { source: "/ad/:id/click", destination: `${STRAPI_URL}/api/ads/:id/click` },
      // Ad viewable-impression beacon. Callers use the trailing-slash form (trailingSlash is on).
      { source: "/ad/:id/impression", destination: `${STRAPI_URL}/api/ads/:id/impression` },
      // An address with no page, reported by the 404 page (components/MissedPath.tsx).
      { source: "/api/missed-path", destination: `${STRAPI_URL}/api/missed-paths/log` },
      // Free registration-wall / newsletter signup.
      { source: "/api/subscribe", destination: `${STRAPI_URL}/api/subscribers/signup` },
      // "Get listed" form on the directory pages.
      { source: "/api/contact", destination: `${STRAPI_URL}/api/contact/submit` },
      { source: "/api/directory-enquiry", destination: `${STRAPI_URL}/api/directory-enquiries/submit` },
      // Enquiries to a listed business, and the counts behind its report.
      { source: "/api/directory-lead", destination: `${STRAPI_URL}/api/directory-leads/submit` },
      { source: "/track/listing/:id/:kind", destination: `${STRAPI_URL}/api/directory-events/:id/:kind` },
      // Race analysis: latest prices and results (cms/src/race-analysis.ts).
      { source: "/api/race-analysis/live/:id", destination: `${STRAPI_URL}/api/race-analysis/live/:id` },
      // Article view beacon — browser POSTs here; proxied to the CMS counter.
      { source: "/track/view/:slug", destination: `${STRAPI_URL}/api/articles/:slug/view` },
    ];
  },
};

export default nextConfig;
