import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MeetingPage from "@/components/racing/MeetingPage";
import { Suspense } from "react";
import { getMeeting, getRaces, shortVenue, type Meeting, type RaceDetail } from "@/lib/harnesslink";
import { dayLabel, todayIn } from "@/lib/racingLinks";
import { formBook } from "@/lib/runnerForm";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

async function load(id: string) {
  if (!/^\d+$/.test(id)) return null;
  const m = await getMeeting(Number(id));
  return m && { ...m, venue: shortVenue(m.venue), races: [...m.races].sort((a, b) => a.race_number - b.race_number) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = await load((await params).id);
  if (!m) return { title: "Meeting not found" };
  const day = dayLabel(m.meeting_date, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return {
    title: `${m.venue} harness fields, ${day}`,
    description: `Fields, barriers, trainers, drivers and odds for every race at ${m.venue} on ${day}.`,
    alternates: { canonical: `/fields/meeting/${m.id}/` },
  };
}

export default async function Page({ params }: Props) {
  const m = await load((await params).id);
  if (!m) notFound();
  const ids = m.races.map((r) => r.id);
  const details = await getRaces(ids);
  // The field shows at once; the form summaries (breeding, last 14 starts, last
  // start and stewards, drivers' and trainers' last 7 and 14 days, HL view)
  // stream in when ready: the first, uncached load of a meeting takes a while.
  return (
    <Suspense fallback={<MeetingPage m={m} view="fields" details={details} />}>
      <WithForm m={m} details={details} />
    </Suspense>
  );
}

async function WithForm({ m, details }: { m: Meeting; details: Map<number, RaceDetail> }) {
  const book = await formBook([...details.values()].flatMap((d) => d.entries), todayIn(m.timezone));
  return <MeetingPage m={m} view="fields" details={details} book={book} />;
}
