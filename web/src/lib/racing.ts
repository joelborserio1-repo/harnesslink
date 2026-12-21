import type { FlagCode } from "@/components/Flag";

// The "Racing" menu: AUS and NZ Fields and Results & Replays are our own pages
// (Harnesslink racing data); other countries link out to their racing authority.
export type RacingCountry = {
  label: string; // as shown in the menu (AUS, NZ, USA…)
  name: string; // full name, for calendar link text
  flag: FlagCode;
  fields: string;
  results: string;
  calendar?: string;
  // Where the WordPress site's menu sends Fields and Results & Replays. Used
  // until our own racing pages launch (RACING_PAGES=on); see lib/menu.ts.
  oldFields?: string;
  oldResults?: string;
};

export const RACING: RacingCountry[] = [
  {
    label: "AUS",
    name: "Australia",
    flag: "au",
    fields: "/fields/?country=au",
    results: "/results/?country=au",
    oldFields: "https://www.harness.org.au/racing/fields",
    oldResults: "https://www.harness.org.au/racing/results/?event=resultsIndex&search_type=daily",
    calendar: "/feature-race-calendar-au/",
  },
  {
    label: "NZ",
    name: "New Zealand",
    flag: "nz",
    fields: "/fields/?country=nz",
    results: "/results/?country=nz",
    oldFields: "https://infohorse.hrnz.co.nz/datahrs/fields/fields.htm",
    oldResults: "https://infohorse.hrnz.co.nz/datahrs/results/results.htm",
    calendar: "/feature-race-calendar-nz/",
  },
  {
    label: "USA",
    name: "United States",
    flag: "us",
    fields: "https://racing.ustrotting.com/",
    results: "https://racing.ustrotting.com/",
    calendar: "/united-states-race-calendar/",
  },
  {
    label: "CA",
    name: "Canada",
    flag: "ca",
    fields: "https://standardbredcanada.ca/racing?active_tab=entries",
    results: "https://standardbredcanada.ca/racing?active_tab=results",
    calendar: "/canada-race-calendar/",
  },
  {
    label: "Sweden",
    name: "Sweden",
    flag: "se",
    fields: "https://www.swedishhorseracing.com/races#/calendar",
    results: "https://www.swedishhorseracing.com/races#/calendar",
  },
  {
    label: "France",
    name: "France",
    flag: "fr",
    fields: "https://www.letrot.com/courses/aujourd-hui",
    results: "https://www.letrot.com/courses/hier",
  },
];

/** Our own Fields, Results and Scratchings pages are in the menu only once
 * RACING_PAGES=on. Until then the menu links out the way the WordPress site did. */
export const racingPagesLive = () => process.env.RACING_PAGES === "on";

/** The same switch for code that also runs in the browser (silks, Next to Go):
 * the server marks <html data-racing="on"> (app/layout.tsx) and the browser reads it. */
export const racingLive = () =>
  typeof document === "undefined" ? process.env.RACING_PAGES === "on" : document.documentElement.dataset.racing === "on";
