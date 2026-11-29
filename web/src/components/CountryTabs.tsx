import Link from "next/link";
import RememberCountry from "@/components/RememberCountry";
import type { CountryOption } from "@/lib/countryPref";

// The country filter at the top of News, Fields and Results: the same page,
// filtered. "dark" sits on the navy racing bar.
export default function CountryTabs({
  options,
  active,
  href,
  dark = false,
}: {
  options: CountryOption[];
  active: string;
  href: (key: string) => string;
  dark?: boolean;
}) {
  return (
    <>
      <RememberCountry country={active} />
      <nav aria-label="Country" className={`flex flex-wrap gap-x-6 border-b ${dark ? "border-white/20" : "border-line"}`}>
        {options.map((c) => {
          const on = c.key === active;
          const tone = dark
            ? on ? "border-amber text-white" : "border-transparent text-white/70 hover:text-white"
            : on ? "border-navy text-navy" : "border-transparent text-muted hover:text-navy";
          return (
            <Link
              key={c.key}
              href={href(c.key)}
              scroll={false}
              aria-current={on ? "page" : undefined}
              className={`-mb-px border-b-[3px] py-2.5 text-[13px] font-bold uppercase tracking-[0.12em] ${tone}`}
            >
              {c.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
