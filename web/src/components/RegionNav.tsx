import Link from "next/link";
import { COUNTRIES, countryHref } from "@/lib/countries";

// The country switcher on region landing pages: the racing pages' segmented control.
export default function RegionNav({ activeSlug }: { activeSlug?: string }) {
  return (
    <nav aria-label="Explore by country" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <div className="flex w-max gap-0.5 rounded-[12px] bg-[#EEF1F6] p-1">
        {COUNTRIES.map((c) => {
          const active = c.slug === activeSlug;
          return (
            <Link
              key={c.slug}
              href={countryHref(c.slug)}
              aria-current={active ? "page" : undefined}
              className={`flex h-10 items-center whitespace-nowrap rounded-[9px] px-4 text-[15px] font-semibold transition ${
                active ? "bg-white text-navy shadow-[0_1px_3px_rgba(0,32,94,0.18)]" : "text-[#4A5670] hover:text-navy"
              }`}
            >
              {c.name}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
