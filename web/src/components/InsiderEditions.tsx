import Link from "next/link";
import type { InsiderEditionSummary } from "@/lib/api";
import { formatDate } from "@/lib/format";

// Many emails went out with a stock preview line ("Check out this weeks
// edition of The Insider!"), which says nothing about the edition.
const stock = (s: string | null) => !s || /^check out this week/i.test(s.trim());

function Rows({ items }: { items: InsiderEditionSummary[] }) {
  return (
    <ol className="divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-white">
      {items.map((e) => {
        const [, month, day] = e.date.slice(0, 10).split("-").map(Number);
        return (
          <li key={e.slug}>
            <Link href={e.url} className="group flex items-center gap-4 px-4 py-3 hover:bg-[#F7F8FB] sm:px-5">
              <span aria-hidden className="flex h-[54px] w-[52px] shrink-0 flex-col items-center justify-center rounded-[10px] bg-[#EEF1F6] text-navy">
                <b className="font-display text-[24px] leading-none">{day}</b>
                <span className="text-[13px] font-semibold leading-tight">{new Date(Date.UTC(2000, month - 1, 1)).toLocaleDateString("en-AU", { month: "short", timeZone: "UTC" }).slice(0, 3)}</span>
              </span>
              <span className="min-w-0 flex-1">
                <b className="block text-[17px] leading-snug text-navy group-hover:underline">{formatDate(e.date)}</b>
                {!stock(e.summary) && <span className="block text-[15px] leading-snug text-[#33415A]">{e.summary}</span>}
              </span>
              <span className="hidden shrink-0 text-[14.5px] font-semibold text-blue sm:block">Read <span aria-hidden>→</span></span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

// Past editions of The Insider, newest first. The latest few (limit) as one
// list; the full archive grouped by month.
export default function InsiderEditions({ editions, limit }: { editions: InsiderEditionSummary[]; limit?: number }) {
  if (!editions.length) {
    return <p className="rounded-[14px] border border-line bg-white px-5 py-6 text-[16px] text-[#33415A]">No past editions yet. Subscribe and the next one lands in your inbox on Thursday.</p>;
  }
  if (limit) return <Rows items={editions.slice(0, limit)} />;

  const months = new Map<string, InsiderEditionSummary[]>();
  for (const e of editions) {
    const key = e.date.slice(0, 7);
    months.set(key, [...(months.get(key) || []), e]);
  }
  const monthName = (ym: string) =>
    new Date(`${ym}-01T00:00:00Z`).toLocaleDateString("en-AU", { month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <div className="grid gap-x-5 gap-y-7 lg:grid-cols-2 lg:items-start">
      {[...months.entries()].map(([ym, items]) => (
        <section key={ym}>
          <h3 className="mb-2.5 text-[17px] font-bold text-navy">{monthName(ym)}</h3>
          <Rows items={items} />
        </section>
      ))}
    </div>
  );
}
