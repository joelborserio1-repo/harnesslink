import Link from "next/link";
import RememberCountry from "@/components/RememberCountry";
import type { CountryOption } from "@/lib/countryPref";

// The country filter at the top of News (and the non-AU/NZ racing pages): the
// same page, filtered. A soft segmented switch, the chosen country raised.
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
      <nav aria-label="Country" className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        {label && <span className={`shrink-0 text-[14px] ${dark ? "text-white/70" : "text-[#5B6B85]"}`}>{label}</span>}
        <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
          <div className={`flex w-max gap-0.5 rounded-[12px] p-1 ${dark ? "bg-white/10" : "bg-[#EEF1F6]"}`}>
            {options.map((c) => {
              const on = c.key === active;
              const tone = dark
                ? on ? "bg-white text-navy" : "text-white/80 hover:text-white"
                : on ? "bg-white text-navy shadow-[0_1px_3px_rgba(0,32,94,0.18)]" : "text-[#4A5670] hover:text-navy";
              return (
                <Link
                  key={c.key}
                  href={href(c.key)}
                  scroll={false}
                  aria-current={on ? "page" : undefined}
                  className={`flex h-10 items-center whitespace-nowrap rounded-[9px] px-4 text-[15px] font-semibold transition ${tone}`}
                >
                  {c.key === "all" ? "All" : c.name}
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
    </>
  );
}
