// The reader's country: one filter shared by News, Fields and Results. The
// choice is in the address (?country=nz, so a view can be shared) and is
// remembered in a cookie so every section opens on it next time.
export const COUNTRY_COOKIE = "hl_country";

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

/** The country to show: the address first, then the remembered choice, then the fallback. */
export function pickCountry(list: CountryOption[], asked: string | undefined, remembered: string | undefined, fallback: CountryKey): CountryOption {
  return (
    list.find((c) => c.key === asked) ||
    list.find((c) => c.key === remembered) ||
    list.find((c) => c.key === fallback) ||
    list[0]
  );
}
