import type { Metadata } from "next";
import RacingSection from "@/components/racing/RacingSection";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ country?: string; date?: string; m?: string }> };

export const metadata: Metadata = { title: "Harness racing results and replays" };

export default async function Page({ searchParams }: Props) {
  const { country, date, m } = await searchParams;
  return <RacingSection view="results" country={country} date={date} meeting={m} />;
}
