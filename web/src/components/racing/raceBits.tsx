import Icon, { Fact } from "@/components/racing/icons";
import { winPrice, type Entry, type RaceDetail, type RaceSummary } from "@/lib/harnesslink";
import { money } from "@/lib/racingLinks";

// Pieces shared by the race-day timeline and the meeting pages.

/** One colour per meeting on a day, so a race can be matched to its track at a glance. */
const TRACK_COLOURS = ["#1D74D8", "#C2410C", "#0F766E", "#7C3AED", "#B91C1C", "#A16207", "#0E7490", "#BE185D", "#4D7C0F", "#475569"];
export const trackColour = (i: number) => TRACK_COLOURS[i % TRACK_COLOURS.length];

const GAIT: Record<string, string> = { pace: "Pace", pacers: "Pace", trot: "Trot", trotters: "Trot" };
const START: Record<string, string> = { mobile: "Mobile", ms: "Mobile", standing: "Standing", ss: "Standing" };

/** Distance, gait, start, class, prize and field size as icon facts. */
export function RaceFacts({ r, compact }: { r: RaceSummary; compact?: boolean }) {
  const gait = r.gait ? (GAIT[r.gait.toLowerCase()] ?? r.gait) : null;
  const start = r.start_type ? (START[r.start_type.toLowerCase()] ?? r.start_type) : null;
  return (
    <span className={`flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[13px] text-[#33415A] ${compact ? "" : "sm:text-[13.5px]"}`}>
      {r.distance_m && <Fact icon="ruler" title="Distance">{r.distance_m}m</Fact>}
      {start && <Fact icon={/stand/i.test(start) ? "flag" : "car"} title="Start">{start}</Fact>}
      {gait && <Fact icon="bolt" title="Gait">{gait}</Fact>}
      {r.class_short && !compact && <Fact icon="list" title="Class">{r.class_short}</Fact>}
      {r.stakes_total && Number(r.stakes_total) > 0 && <Fact icon="coins" title="Prizemoney">{money(r.stakes_total)}</Fact>}
      {r.starters && <Fact icon="users" title="Starters">{r.starters}</Fact>}
      {r.group_level ? <Fact icon="trophy" title="Group race"><b className="text-[#8A651A]">Group {r.group_level}</b></Fact> : null}
    </span>
  );
}

/** Last starts as dots, oldest to latest: green win, blue placing, grey otherwise. */
export function FormDots({ form, max = 6 }: { form: string | null; max?: number }) {
  if (!form) return <span className="text-[12px] text-muted">Form unavailable</span>;
  const marks = form.replace(/\s/g, "").slice(-max).split("");
  return (
    <span className="flex items-center gap-1" aria-label={`Recent form ${form}`} title={`Form ${form}`}>
      {marks.map((c, i) => (
        <span key={i} className={`grid h-5 w-5 place-items-center rounded-full text-[10.5px] font-bold ${c === "1" ? "bg-[#1E7B45] text-white" : c === "2" || c === "3" ? "bg-[#DCE7FB] text-[#1A4BB5]" : "bg-[#EEF0F3] text-[#7A8190]"}`}>
          {c}
        </span>
      ))}
    </span>
  );
}

export const priceOf = (e: Entry) => {
  const p = winPrice(e);
  return p ? `$${p.toFixed(2)}` : null;
};

export const favourite = (d: RaceDetail | undefined) =>
  d?.entries.filter((e) => !e.scratched && winPrice(e) !== null).sort((a, b) => winPrice(a)! - winPrice(b)!)[0];

export const winnerOf = (d: RaceDetail | undefined) => d?.entries.find((e) => e.position === 1);

/** True when a start time is still in the future. */
export const isAhead = (iso: string | null) => Boolean(iso && Date.parse(iso) > Date.now());

/** "in 37m", "in 2h 5m", "now". */
export function startsIn(iso: string | null): string | null {
  if (!iso) return null;
  const mins = Math.round((Date.parse(iso) - Date.now()) / 60_000);
  if (mins < -5) return null;
  if (mins <= 0) return "now";
  return mins < 60 ? `in ${mins}m` : `in ${Math.floor(mins / 60)}h ${mins % 60}m`;
}

export function ReplayMark() {
  return <Icon name="play" size={20} className="text-[#1A4BB5]" label="Replay available" />;
}
