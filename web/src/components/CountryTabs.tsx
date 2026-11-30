import Link from "next/link";
import RememberCountry from "@/components/RememberCountry";
import type { CountryOption } from "@/lib/countryPref";

// The country filter at the top of News, Fields and Results: the same page,
// filtered. A labelled row of square buttons with full country names, the
// chosen one filled in, so it reads as a switch rather than a heading.
// "dark" sits on the navy racing bar.
export default function CountryTabs({
  options,
  active,
  href,
  dark = false,
  label = "Show",
}: {
  options: CountryOption[];
  active: string;
  href: (key: string) => string;
  dark?: boolean;
  label?: string;
}) {
  return (
    <>
      <RememberCountry country={active} />
      <nav aria-label="Country" className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <span className={`shrink-0 text-[12px] font-bold uppercase tracking-[0.14em] ${dark ? "text-white/70" : "text-muted"}`}>
          {label}
        </span>
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className={`flex w-max border ${dark ? "border-white/40" : "border-navy"}`}>
            {options.map((c, i) => {
              const on = c.key === active;
              const tone = dark
                ? on ? "bg-white text-navy" : "text-white hover:bg-white/10"
                : on ? "bg-navy text-white" : "bg-white text-navy hover:bg-navy/5";
              const divider = i ? (dark ? "border-l border-white/40" : "border-l border-navy") : "";
              return (
                <Link
                  key={c.key}
                  href={href(c.key)}
                  scroll={false}
                  aria-current={on ? "page" : undefined}
                  className={`whitespace-nowrap px-4 py-2.5 text-[14px] font-semibold ${divider} ${tone}`}
                >
                  {c.key === "all" ? "All countries" : c.name}
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
    </>
  );
}
