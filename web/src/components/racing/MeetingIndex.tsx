import Link from "next/link";
import { meetingHref, nameCase } from "@/components/racing/board";
import { horseHref, ordinal, personHref, type RacingView } from "@/lib/racingLinks";
import type { Meeting, RaceDetail } from "@/lib/harnesslink";

type Run = { race: number; horseId: number; horse: string; position: number | null };
type Person = { id: number | null; name: string; trained: number[]; driven: number[]; runs: Run[] };
type Horse = { id: number; name: string; races: number[]; runs: Run[] };

/** An index of available, non-scratched entries; counts are engagements, not career totals. */
export default function MeetingIndex({ meeting, details, view }: { meeting: Meeting; details: Map<number, RaceDetail>; view: RacingView }) {
  const horses = new Map<number, Horse>();
  const people = new Map<string, Person>();
  const seenRaces = meeting.races.filter((r) => details.has(r.id));
  for (const race of seenRaces) {
    for (const e of details.get(race.id)?.entries ?? []) {
      if (e.scratched) continue;
      const run: Run = { race: race.race_number, horseId: e.horse_id, horse: e.horse_name, position: e.position };
      const horse = horses.get(e.horse_id) ?? { id: e.horse_id, name: e.horse_name, races: [], runs: [] };
      horse.races.push(race.race_number); horse.runs.push(run); horses.set(e.horse_id, horse);
      for (const [role, id, name] of [["trainer", e.trainer_id, e.trainer_name], ["driver", e.driver_id, e.driver_name]] as const) {
        if (!name) continue;
        // Without an ID, keep roles separate rather than guessing that namesakes are the same person.
        const key = id ? `id:${id}` : `${role}:${name.trim().toLowerCase()}`;
        const person = people.get(key) ?? { id, name, trained: [], driven: [], runs: [] };
        (role === "trainer" ? person.trained : person.driven).push(race.race_number);
        if (!person.runs.some((x) => x.race === run.race && x.horseId === run.horseId)) person.runs.push(run);
        people.set(key, person);
      }
    }
  }
  if (!seenRaces.length || !horses.size) return null;
  const alphabetical = <T extends { name: string }>(items: T[]) => items.sort((a, b) => a.name.localeCompare(b.name));
  const peopleRows = alphabetical([...people.values()]);
  const trainers = peopleRows.filter((p) => p.trained.length);
  const drivers = peopleRows.filter((p) => p.driven.length);
  const refs = (races: number[]) => [...new Set(races)].sort((a,b)=>a-b).map((n, i) => <span key={n}>{i > 0 && ", "}<Link href={meetingHref(view, meeting.id, n)} className="text-blue hover:underline">R{n}</Link></span>);
  const count = (n: number, label: string) => `${n} ${label}${n === 1 ? "" : "s"}`;
  // On results, the horses themselves with where they finished, not just the race numbers.
  const results = view === "results";
  const place = (p: number | null) => (p ? ordinal(p) : "unplaced");
  const runList = (runs: Run[], withHorse: boolean) => (
    <ul className="mt-0.5 flex flex-col gap-0.5">
      {[...runs].sort((a, b) => a.race - b.race).map((x) => (
        <li key={`${x.race}-${x.horseId}`}>
          <Link href={meetingHref(view, meeting.id, x.race)} className="text-blue hover:underline">R{x.race}</Link>{" "}
          {withHorse && <Link href={horseHref(x.horseId)} className="font-semibold text-ink hover:text-blue hover:underline">{x.horse}</Link>}
          <span className={x.position && x.position <= 3 ? "font-bold text-[#1E7B45]" : "text-[#5B6B85]"}>{withHorse ? " · " : ""}{place(x.position)}</span>
        </li>
      ))}
    </ul>
  );
  const persons = (rows: Person[]) => <ul className="grid gap-x-5 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">{rows.map((p) => <li key={`${p.id ?? "name"}-${p.name}`} className="rounded-[10px] bg-[#F4F6FA] p-3 text-[13px] text-[#33415A]">
    <b className="block text-[14px] text-navy">{p.id ? <Link href={personHref(p.id)} className="hover:text-blue hover:underline">{nameCase(p.name)}</Link> : nameCase(p.name)}</b>
    <span>{p.trained.length > 0 && `${count(p.trained.length, "runner")} trained`}{p.trained.length > 0 && p.driven.length > 0 && " · "}{p.driven.length > 0 && `${count(p.driven.length, "drive")}`}</span>
    {results ? runList(p.runs, true) : <span className="block">{refs([...p.trained, ...p.driven])}</span>}
  </li>)}</ul>;
  return <section aria-label="Meeting indexes" className="rounded-[14px] border border-line bg-white p-4 sm:p-5">
    <h2 className="font-display text-[23px] font-bold uppercase text-navy">Meeting index</h2>
    <p className="mt-1 text-[12.5px] text-muted">{results ? "Every runner at this meeting and where it finished; scratchings excluded." : "Active entries at this meeting; scratchings excluded. Counts are engagements and can change."}{seenRaces.length < meeting.races.length && " Some race fields are unavailable, so this index is incomplete."}</p>
    <div className="mt-3 flex flex-col divide-y divide-line">
      <details className="py-3"><summary className="cursor-pointer font-bold text-navy">Horse index · {horses.size}</summary><ul className="mt-3 grid gap-x-5 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">{alphabetical([...horses.values()]).map((h)=><li key={h.id} className="rounded-[10px] bg-[#F4F6FA] p-3 text-[13px]"><Link href={horseHref(h.id)} className="font-bold text-navy hover:text-blue hover:underline">{h.name}</Link>{results ? runList(h.runs, false) : <span className="block text-[#33415A]">{refs(h.races)}</span>}</li>)}</ul></details>
      <details className="py-3"><summary className="cursor-pointer font-bold text-navy">Trainer index · {trainers.length}</summary><div className="mt-3">{persons(trainers)}</div></details>
      <details className="py-3"><summary className="cursor-pointer font-bold text-navy">Driver index · {drivers.length}</summary><div className="mt-3">{persons(drivers)}</div></details>
    </div>
  </section>;
}
