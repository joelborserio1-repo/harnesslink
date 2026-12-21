import { COUNTRIES, countryHref } from "@/lib/countries";
import { RACING, racingPagesLive } from "@/lib/racing";

// Header and footer menus, edited in Strapi under Navigation ("Main menu",
// "Footer menu"). If Strapi can't be reached the site falls back to the
// menus below, which match what Strapi was seeded with.
export type MenuItem = {
  title: string;
  href: string | null; // null = a heading that only opens its sub-menu
  external: boolean; // another site: opens in a new tab
  flag: string | null;
  items: MenuItem[];
  mega?: "tracks"; // shown as the Tracks mega menu (components/header/TracksMenu.tsx)
  feature?: boolean; // a feature race page: listed under Racing → Feature Races
};

const STRAPI_URL = (process.env.STRAPI_URL || "http://127.0.0.1:1337").replace(/\/$/, "");
// Full links to our own site (as editors may paste them) become site paths.
const OWN_HOSTS = /^https?:\/\/(www\.|staging\.)?harnesslink\.com(?=\/|$)/i;

type NavItem = {
  title: string;
  type: "INTERNAL" | "EXTERNAL" | "WRAPPER";
  path?: string | null;
  externalPath?: string | null;
  menuAttached?: boolean;
  related?: { slug?: string; path?: string; __contentType?: string } | null;
  additionalFields?: { flag?: string; feature?: string | boolean } | null;
  items?: NavItem[];
};

// Where an INTERNAL item (linked to a section, page, writer or story) lives.
function relatedHref(r: NonNullable<NavItem["related"]>): string | null {
  const type = (r.__contentType || "").toLowerCase();
  if (type.includes("category") && r.slug) return `/category/${r.slug}/`;
  if (type.includes("author") && r.slug) return `/writers/${r.slug}/`;
  if (type.includes("page") && r.path) return r.path.endsWith("/") ? r.path : `${r.path}/`;
  if (r.slug) return `/${r.slug}/`;
  return null;
}

// Menu items saved in Strapi before our own racing pages existed still point at
// HRA / HRNZ. Fields go to our pages; Results & Replays stay on HRA / HRNZ (as
// on the WordPress site) until our racing feed carries full results and replays.
const OWN_RACING: [RegExp, string][] = [
  [/^https?:\/\/(www\.)?harness\.org\.au\/racing\/fields/i, "/fields/?country=au"],
  [/^https?:\/\/infohorse\.hrnz\.co\.nz\/datahrs\/fields/i, "/fields/?country=nz"],
];

function toItem(n: NavItem): MenuItem {
  let href: string | null = null;
  if (n.type === "EXTERNAL") href = n.externalPath || n.path || null;
  else if (n.type === "INTERNAL") href = n.related ? relatedHref(n.related) : null;
  if (href && OWN_HOSTS.test(href)) href = href.replace(OWN_HOSTS, "") || "/";
  const own = href && racingPagesLive() ? OWN_RACING.find(([re]) => re.test(href!)) : undefined;
  if (own) href = own[1];
  return {
    title: n.title,
    href,
    external: !!href && /^https?:/i.test(href),
    flag: n.additionalFields?.flag || null,
    feature: n.additionalFields?.feature === true || n.additionalFields?.feature === "true",
    items: (n.items || []).filter((i) => i.menuAttached !== false).map(toItem),
  };
}

export async function getMenu(slug: "main-menu" | "footer-menu"): Promise<MenuItem[]> {
  try {
    const res = await fetch(`${STRAPI_URL}/api/navigation/render/${slug}?type=TREE`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(2000),
    });
    if (res.ok) {
      const data = (await res.json()) as NavItem[];
      if (Array.isArray(data) && data.length) return data.filter((i) => i.menuAttached !== false).map(toItem);
    }
  } catch {
    // fall back below
  }
  return slug === "main-menu" ? DEFAULT_MAIN : DEFAULT_FOOTER;
}

const link = (title: string, href: string, flag: string | null = null): MenuItem => ({
  title,
  href,
  external: /^https?:/i.test(href),
  flag,
  items: [],
});
const heading = (title: string, items: MenuItem[], flag: string | null = null): MenuItem => ({
  title,
  href: null,
  external: false,
  flag,
  items,
});

const DEFAULT_MAIN: MenuItem[] = [
  heading("News", COUNTRIES.map((c) => link(c.code, countryHref(c.slug), c.flag))),
  heading("Racing", [
    link("International Race Calendar", "/international-race-calendar/"),
    ...RACING.map((c) =>
      heading(
        c.label,
        [
          link("Fields", c.fields),
          link("Results & Replays", c.results),
          ...(c.calendar ? [link(`${c.name} Race Calendar`, c.calendar)] : []),
        ],
        c.flag
      )
    ),
  ]),
  link("Form Guide", "/form-guide/"),
  link("Directory", "/directory/"),
  link("Login", "/login/"),
];

const DEFAULT_FOOTER: MenuItem[] = [
  link("Subscribe", "/subscribe/"),
  link("Contact", "/contact-us/"),
  link("Directory", "/directory/"),
];

// The header bar: News · Racing (Bloodlines: Expats, Sires inside it) · Race Calendar · Directory · More (The Insider),
// then More for anything else in Strapi's "Main menu". No country menus: News,
// Fields, Results and Scratchings are single pages with the country as a filter
// on the page (lib/countryPref.ts). Racing opens Fields, Results, Scratchings,
// Tracks and Feature Races (11 Dec 2026; more to come). The form guide is not in
// the menu (its pages still work).
export function headerMenu(menu: MenuItem[]): MenuItem[] {
  const flat = (items: MenuItem[]): MenuItem[] => items.flatMap((i) => (i.items.length ? flat(i.items) : [i]));
  const racing = menu.find((i) => i.title.toLowerCase() === "racing");
  const racingLinks = racing ? flat(racing.items) : [];
  // Feature races: the feature races page plus each race page marked "feature" in Strapi's menu.
  // The race of the moment leads the list (now the Summer of Glory); the rest keep Strapi's order.
  const LEAD = /summer-of-glory/i;
  const features = racingLinks
    .filter((i) => (i.feature || /feature/i.test(i.title)) && !/calendar/i.test(i.title))
    .sort((a, b) => Number(LEAD.test(b.href ?? "")) - Number(LEAD.test(a.href ?? "")));
  // Only the international calendar; the country calendars are reached from it.
  const calendars = racingLinks.filter((i) => /international/i.test(i.title) && /calendar/i.test(i.title)).slice(0, 1);
  const directory = menu.find((i) => /directory/i.test(i.title) || i.href === "/directory/");
  const top: MenuItem[] = directory ? [{ ...directory, items: [] as MenuItem[] }] : [];
  // The Insider is kept off the bar, under More (Tracks is under Racing). Podcasts and Writers aren't in the menu.
  const extras: MenuItem[] = [link("The Insider", "/the-insider/")];
  const taken = new Set([...top.map((i) => i.href), "/tracks/"]);
  const skip = (i: MenuItem) =>
    ["news", "racing", "login"].includes(i.title.toLowerCase()) || ["/form-guide/", "/podcasts/", "/writers/"].includes(i.href ?? "") || /calendar/i.test(i.title) || taken.has(i.href);
  const seen = new Set<string>();
  const more = [...extras, ...menu.filter((i) => !skip(i))]
    .flatMap((i) => (i.items.length ? i.items : [i]))
    .filter((i) => i.href && !taken.has(i.href) && !seen.has(i.href) && (seen.add(i.href), true));
  // Feature Races sits under Racing as one link: the Australian Feature Races
  // page is the directory of the race pages. Without it, a group of the race pages.
  const hub = features.find((i) => /feature races/i.test(i.title) && !i.items.length) ?? racingLinks.find((i) => i.href === "/racing/australia/australian-feature-races/");
  const featureItem: MenuItem[] = hub
    ? [{ ...hub, title: "Feature Races", items: [] }]
    : features.length === 1
      ? [{ ...features[0], title: "Feature Races" }]
      : features.length > 1
        ? [heading("Feature Races", features)]
        : [];
  // Until our racing pages launch: Fields and Results & Replays per country,
  // linking where the WordPress site's menu did (HRA, HRNZ, USTA…).
  const racingDay = racingPagesLive()
    ? [link("Fields", "/fields/"), link("Results", "/results/"), link("Scratchings", "/scratchings/")]
    : [
        heading("Fields", RACING.map((c) => link(c.label, c.oldFields ?? c.fields, c.flag))),
        heading("Results & Replays", RACING.map((c) => link(c.label, c.oldResults ?? c.results, c.flag))),
      ];
  return [
    link("News", "/news/"),
    heading("Racing", [
      // Groups go last: a plain link after a group would read as part of it.
      ...(racingPagesLive() ? racingDay : []),
      link("Tracks", "/tracks/"),
      // One "Feature Races" group, by country (no US page yet; add it here when there is one).
      heading("Feature Races", [
        link("NZ", "/racing/new-zealand/new-zealand-feature-races/", "nz"),
        link("AU", featureItem[0]?.href ?? "/racing/australia/australian-feature-races/", "au"),
      ]),
      heading("Bloodlines", [link("Expats", "/racing/expats/"), link("Sires", "/racing/sires/")]),
      ...(racingPagesLive() ? [] : racingDay),
    ]),
    { ...(calendars[0] ?? link("", "/international-race-calendar/")), title: "Race Calendar", items: [] },
    ...top,
    ...(more.length ? [heading("More", more)] : []),
  ];
}
