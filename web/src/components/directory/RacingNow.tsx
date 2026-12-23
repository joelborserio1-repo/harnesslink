import Link from "@/components/HoverLink";
import { nameCase } from "@/components/racing/board";
import { getPerson, type RunLine } from "@/lib/harnesslink";
import { dayLabel, horseHref, ordinal, personHref, raceHref, todayIn } from "@/lib/racingLinks";

// A listed trainer's or driver's next runners and latest results, from the
// racing data. Renders nothing when there is no record or nothing recent.
export default async function RacingNow({ id, role }: { id: number; role: "trainer" | "driver" }) {
  const p = await getPerson(id).catch(() => null);
  if (!p) return null;
  const mine = p.runs.filter((r) => !r.scratched && (role === "driver" ? r.driver_id : r.trainer_id) === p.id);
  const today = todayIn("Pacific/Auckland");
  const next = mine.filter((r) => !r.placing && r.meeting_date >= today).sort((a, b) => a.meeting_date.localeCompare(b.meeting_date) || a.race_number - b.race_number).slice(0, 8);
  const last = mine.filter((r) => r.placing).sort((a, b) => b.meeting_date.localeCompare(a.meeting_date) || b.race_number - a.race_number).slice(0, 8);
  if (!next.length && !last.length) return null;
  const row = (r: RunLine, result: boolean) => (
    <li key={`${r.race_id}-${r.horse_id}`} className="flex min-h-[48px] items-center justify-between gap-3 py-2">
      <span className="min-w-0">
        <Link href={horseHref(r.horse_id)} className="text-[16px] font-semibold text-navy hover:text-blue">{nameCase(r.horse_name)}</Link>
        <Link href={raceHref(r.race_id)} className="block text-[14px] text-[#5B6B85] hover:text-navy">{dayLabel(r.meeting_date)} · {nameCase(r.venue)} R{r.race_number}</Link>
      </span>
      {result && <b className={`shrink-0 text-[15px] ${r.position === 1 ? "text-[#14532D]" : "text-[#33415A]"}`}>{r.position === 1 ? "Won" : r.position ? ordinal(r.position) : r.placing === "?" ? "–" : r.placing}</b>}
    </li>
  );
  return (
    <section aria-labelledby="racing" className="rounded-[14px] border border-line bg-white p-5 sm:p-6">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="racing" className="font-display text-[26px] font-bold uppercase leading-none text-navy">{role === "driver" ? "Drives" : "Runners"} and results</h2>
        <Link href={personHref(p.id)} className="text-[14.5px] font-semibold text-blue hover:underline">Full record</Link>
      </div>
      <div className="grid gap-x-10 gap-y-5 md:grid-cols-2">
        <div>
          <h3 className="text-[15px] font-semibold text-[#5B6B85]">Next up</h3>
          {next.length ? <ul className="divide-y divide-line">{next.map((r) => row(r, false))}</ul> : <p className="py-3 text-[15px] text-[#33415A]">Nothing entered at the moment.</p>}
        </div>
        {last.length > 0 && <div><h3 className="text-[15px] font-semibold text-[#5B6B85]">Latest results</h3><ul className="divide-y divide-line">{last.map((r) => row(r, true))}</ul></div>}
      </div>
    </section>
  );
}
