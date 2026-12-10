// The reader's country: one filter shared by News, Fields and Results. It
// opens on where the reader is (Australia → Australian, New Zealand → NZ);
// a country they pick (?country=nz, so a view can be shared) is remembered in
// a cookie and wins from then on.
export const COUNTRY_COOKIE = "hl_country_pick"; // renamed from hl_country, which stored any country shown, not only a chosen one

export type CountryKey = "all" | "au" | "nz" | "usa" | "ca" | "europe" | "uk-ire";

export type CountryOption = {
  key: CountryKey;
  label: string;
  name: string;
  news: string | null; // category slug for News (null = every story)
  racing: "au" | "nz" | null; // our own fields/results data
  official?: { name: string; fields: string; results: string }[]; // where fields/results are for countries we don't carry
};

export const COUNTRY_OPTIONS: CountryOption[] = [
  { key: "all", label: "All", name: "All countries", news: null, racing: null },
  { key: "au", label: "AUS", name: "Australia", news: "australia", racing: "au" },
  { key: "nz", label: "NZ", name: "New Zealand", news: "new-zealand", racing: "nz" },
  {
    key: "usa", label: "USA", name: "USA", news: "usa", racing: null,
    official: [{ name: "U.S. Trotting Association", fields: "https://racing.ustrotting.com/", results: "https://racing.ustrotting.com/" }],
  },
  {
    key: "ca", label: "Canada", name: "Canada", news: "canada", racing: null,
    official: [{ name: "Standardbred Canada", fields: "https://standardbredcanada.ca/racing?active_tab=entries", results: "https://standardbredcanada.ca/racing?active_tab=results" }],
  },
  {
    key: "europe", label: "Europe", name: "Europe", news: "europe", racing: null,
    official: [
      { name: "Sweden (Svensk Travsport)", fields: "https://www.swedishhorseracing.com/races#/calendar", results: "https://www.swedishhorseracing.com/races#/calendar" },
      { name: "France (LeTrot)", fields: "https://www.letrot.com/courses/aujourd-hui", results: "https://www.letrot.com/courses/hier" },
    ],
  },
  { key: "uk-ire", label: "UK / IRE", name: "UK & Ireland", news: "uk-ire", racing: null },
];

export const NEWS_COUNTRIES = COUNTRY_OPTIONS;
export const RACING_COUNTRIES = COUNTRY_OPTIONS.filter((c) => c.racing || c.official);

const EUROPE = new Set(["SE", "FR", "NO", "FI", "DK", "IT", "DE", "NL", "BE", "AT", "CH", "ES", "MT"]);

/** The option for a visitor's location (ISO country from Cloudflare's CF-IPCountry, via proxy.ts's x-hl-country). */
export function geoKey(iso: string | null | undefined): CountryKey | undefined {
  const c = (iso || "").toUpperCase();
  if (c === "AU") return "au";
  if (c === "NZ") return "nz";
  if (c === "US") return "usa";
  if (c === "CA") return "ca";
  if (c === "GB" || c === "IE") return "uk-ire";
  if (EUROPE.has(c)) return "europe";
  return undefined;
}

/** The country to show: the address first, then the reader's own earlier choice, then where they are, then the fallback. */
export function pickCountry(list: CountryOption[], asked: string | undefined, remembered: string | undefined, fallback: CountryKey, geo?: CountryKey): CountryOption {
  return (
    list.find((c) => c.key === asked) ||
    list.find((c) => c.key === remembered) ||
    list.find((c) => c.key === geo) ||
    list.find((c) => c.key === fallback) ||
    list[0]
  );
}
