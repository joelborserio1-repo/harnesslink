import { cookies, headers } from "next/headers";
import DayBoard from "@/components/racing/DayBoard";
import RacingBar from "@/components/racing/RacingBar";
import { COUNTRY_COOKIE, RACING_COUNTRIES, pickCountry } from "@/lib/countryPref";
import type { RacingView } from "@/lib/racingLinks";

// /fields/ and /results/: one page each, the country a filter on it. Australia
// and New Zealand come from our racing data; for the others the page points to
// the official source, without leaving the section.
export default async function RacingSection({ view, country, date, meeting }: { view: RacingView; country?: string; date?: string; meeting?: string }) {
  const remembered = (await cookies()).get(COUNTRY_COOKIE)?.value;
  const iso = (await headers()).get("x-hl-country");
  // Racing data is Australian and New Zealand: a New Zealand reader opens on NZ, everyone else on Australia.
  const c = pickCountry(RACING_COUNTRIES, country, remembered, "au", iso?.toUpperCase() === "NZ" ? "nz" : undefined);
  if (c.racing) return <DayBoard country={c.racing} view={view} asked={date} meeting={meeting} />;
  return (
    <>
      <RacingBar country={c.key} view={view} />
      <div className="wrap py-7">
        <div className="sheet px-6 py-8 sm:px-10">
          <h2 className="font-display text-[24px] font-bold uppercase text-navy">
            {c.name} {view === "fields" ? "fields" : "results"}
          </h2>
          <p className="mt-2 max-w-[60ch] text-[15px] text-[#474b54]">
            We don&apos;t carry {c.name} {view} yet. They&apos;re published by the official body:
          </p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {(c.official || []).map((o) => (
              <li key={o.name}>
                <a
                  href={view === "fields" ? o.fields : o.results}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-[4px] border border-line px-4 py-3 font-bold text-navy hover:border-navy"
                >
                  {o.name}
                  <span aria-hidden>↗</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
