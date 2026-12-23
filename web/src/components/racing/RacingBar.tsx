import Link from "@/components/HoverLink";
import Icon from "@/components/racing/icons";
import { RACING_COUNTRIES } from "@/lib/countryPref";
import { dayHref, dayLabel, type DayView } from "@/lib/racingLinks";

// The top of /fields/, /results/ and /scratchings/: the day as the heading, a Fields/Results/Scratchings
// switch, the country, and a strip of calendar tiles for the racing days we
// hold (so a reader can't land on an empty day).
export default function RacingBar({
  country,
  view,
  date,
  days,
  today,
}: {
  country: string; // au | nz, or a country whose racing is on its official site
  view: DayView;
  date?: string;
  days?: string[]; // ascending; none for countries we don't carry
  today?: string;
}) {
  if (!days || !date) days = [];
  const i = date ? days.indexOf(date) : -1;
  const prev = i > 0 ? days[i - 1] : null;
  const next = i >= 0 && i < days.length - 1 ? days[i + 1] : null;
  const start = Math.max(0, Math.min(i - 4, days.length - 9));
  const strip = days.slice(start, start + 9);
  const c = RACING_COUNTRIES.find((x) => x.key === country);
  const main = RACING_COUNTRIES.filter((x) => x.racing);
  const others = RACING_COUNTRIES.filter((x) => !x.racing);
  const what = view === "fields" ? "fields" : view === "scratchings" ? "scratchings" : "results & replays";

  const seg = (on: boolean) =>
    `flex h-10 items-center gap-2 rounded-[9px] px-4 text-[15px] font-semibold transition ${on ? "bg-white text-navy shadow-[0_1px_3px_rgba(0,32,94,0.18)]" : "text-[#4A5670] hover:text-navy"}`;

  return (
    <div className="border-b border-line bg-white">
      <div className="wrap flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pt-5 pb-4">
        <div>
          <p className="flex items-center gap-1.5 text-[14px] font-semibold text-[#5B6B85]">
            <Icon name={view === "fields" ? "users" : view === "scratchings" ? "scratch" : "podium"} size={16} />
            {c?.name ?? "Racing"} {what}
          </p>
          <h1 className="mt-1 font-display text-[34px] font-bold uppercase leading-none text-navy sm:text-[42px]">
            {date ? (date === today ? `Today · ${dayLabel(date, { weekday: "long", day: "numeric", month: "long" })}` : dayLabel(date, { weekday: "long", day: "numeric", month: "long" })) : `${c?.name ?? ""} ${what}`}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <nav aria-label="View" className="flex rounded-[12px] bg-[#EEF1F6] p-1">
            <Link href={dayHref(country, "fields", date)} className={seg(view === "fields")} aria-current={view === "fields" ? "page" : undefined}><Icon name="users" size={17} />Fields</Link>
            <Link href={dayHref(country, "results", date)} className={seg(view === "results")} aria-current={view === "results" ? "page" : undefined}><Icon name="podium" size={17} />Results</Link>
            <Link href={dayHref(country, "scratchings", date)} className={seg(view === "scratchings")} aria-current={view === "scratchings" ? "page" : undefined}><Icon name="scratch" size={17} />Scratchings</Link>
          </nav>
          <nav aria-label="Country" className="flex items-center rounded-[12px] bg-[#EEF1F6] p-1">
            {main.map((x) => (
              <Link key={x.key} href={dayHref(x.key, view)} className={seg(x.key === country)} aria-current={x.key === country ? "page" : undefined}>{x.label}</Link>
            ))}
            <details className="relative">
              <summary className={`${seg(others.some((x) => x.key === country))} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
                <Icon name="pin" size={16} />{others.find((x) => x.key === country)?.label ?? "More"}
              </summary>
              <ul className="absolute right-0 z-30 mt-2 w-48 overflow-hidden rounded-[12px] border border-line bg-white py-1 shadow-lg">
                {others.map((x) => (
                  <li key={x.key}><Link href={dayHref(x.key, view)} className="block px-4 py-2.5 text-[15px] text-ink hover:bg-[#F4F6FA]">{x.name}</Link></li>
                ))}
              </ul>
            </details>
          </nav>
        </div>
      </div>

      {days.length > 0 && (
        <div className="wrap flex items-center gap-2 pb-4">
          <DayArrow href={prev && dayHref(country, view, prev)} label="Previous racing day" dir="prev" />
          <ol className="flex flex-1 gap-2 overflow-x-auto [scrollbar-width:none]">
            {strip.map((d) => {
              const on = d === date;
              return (
                <li key={d} className="min-w-[62px] flex-1">
                  <Link
                    href={dayHref(country, view, d)}
                    aria-current={on ? "date" : undefined}
                    className={`relative flex flex-col items-center rounded-[12px] border py-2 transition ${on ? "border-navy bg-navy text-white" : "border-line bg-[#FAFAF8] text-ink hover:border-navy"}`}
                  >
                    <span className={`text-[12px] font-semibold ${on ? "text-white/75" : "text-[#5B6B85]"}`}>{d === today ? "Today" : dayLabel(d, { weekday: "short" })}</span>
                    <span className="font-display text-[26px] font-bold leading-none tabular-nums">{dayLabel(d, { day: "numeric" })}</span>
                    <span className={`text-[11.5px] ${on ? "text-white/75" : "text-[#5B6B85]"}`}>{dayLabel(d, { month: "short" })}</span>
                    {d === today && !on && <span aria-hidden="true" className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#D9A53A]" />}
                  </Link>
                </li>
              );
            })}
          </ol>
          <DayArrow href={next && dayHref(country, view, next)} label="Next racing day" dir="next" />
        </div>
      )}
    </div>
  );
}

function DayArrow({ href, label, dir }: { href: string | null; label: string; dir: "prev" | "next" }) {
  const icon = (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <path d={dir === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
    </svg>
  );
  const box = "hidden h-11 w-11 shrink-0 place-items-center rounded-full border sm:grid";
  return href ? (
    <Link href={href} aria-label={label} className={`${box} border-line text-navy hover:border-navy`}>{icon}</Link>
  ) : (
    <span aria-hidden="true" className={`${box} border-line/60 text-[#C5CAD3]`}>{icon}</span>
  );
}
