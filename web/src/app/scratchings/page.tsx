import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import RacingBar from "@/components/racing/RacingBar";
import ScratchingsBoard from "@/components/racing/ScratchingsBoard";
import { COUNTRY_COOKIE, RACING_COUNTRIES, pickCountry } from "@/lib/countryPref";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ country?: string; date?: string }> };

export const metadata: Metadata = {
  title: "Harness racing scratchings",
  description: "Today's harness racing scratchings in Australia and New Zealand, meeting by meeting and race by race.",
  alternates: { canonical: "/scratchings/" },
};

// Like /fields/ and /results/: the country a filter, Australia or New Zealand
// from our racing data (a New Zealand reader opens on NZ).
export default async function Page({ searchParams }: Props) {
  const { country, date } = await searchParams;
  const remembered = (await cookies()).get(COUNTRY_COOKIE)?.value;
  const iso = (await headers()).get("x-hl-country");
  const c = pickCountry(RACING_COUNTRIES, country, remembered, "au", iso?.toUpperCase() === "NZ" ? "nz" : undefined);
  if (c.racing) return <ScratchingsBoard country={c.racing} asked={date} />;
  return (
    <>
      <RacingBar country={c.key} view="scratchings" />
      <div className="wrap py-7">
        <div className="sheet px-6 py-8 sm:px-10">
          <h2 className="font-display text-[24px] font-bold uppercase text-navy">{c.name} scratchings</h2>
          <p className="mt-2 max-w-[60ch] text-[15px] text-[#474b54]">We carry scratchings for Australia and New Zealand. For {c.name}, see the official body&rsquo;s fields:</p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {(c.official || []).map((o) => (
              <li key={o.name}>
                <a href={o.fields} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-[4px] border border-line px-4 py-3 font-bold text-navy hover:border-navy">
                  {o.name}<span aria-hidden>↗</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
