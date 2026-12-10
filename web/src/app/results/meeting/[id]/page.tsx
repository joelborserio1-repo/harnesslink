import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MeetingPage from "@/components/racing/MeetingPage";
import { isResult } from "@/components/racing/board";
import { getMeeting, getRaces, shortVenue } from "@/lib/harnesslink";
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
    title: `${m.venue} harness results, ${day}`,
    description: `Results, placings, margins, dividends and replays for every race at ${m.venue} on ${day}.`,
    alternates: { canonical: `/results/meeting/${m.id}/` },
  };
}

export default async function Page({ params }: Props) {
  const m = await load((await params).id);
  if (!m) notFound();
  const ids = m.races.filter(isResult).map((r) => r.id);
  const details = await getRaces(ids, true);
  // Breeding for the placegetters.
  const podium = [...details.values()].flatMap((d) => d.entries.filter((e) => e.position && e.position <= 3));
  const book = await formBook(podium, todayIn(m.timezone), false);
  return <MeetingPage m={m} view="results" details={details} book={book} />;
}
