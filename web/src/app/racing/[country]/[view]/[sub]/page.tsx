import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEventOdds, getEventPage } from "@/lib/api";
import EventView from "@/components/event/EventView";
import { sportsEventJsonLd } from "@/components/event/eventJsonLd";

// Race pages filed under a section, e.g. the WA Pacing Cup at
// /racing/australia/australian-feature-races/wa-pacing-cup/ (an event page
// whose "path" is that address).
export const revalidate = 60;

type Params = { params: Promise<{ country: string; view: string; sub: string }> };
const pathOf = async (params: Params["params"]) => {
  const { country, view, sub } = await params;
  return `racing/${country}/${view}/${sub}`;
};

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const event = await getEventPage(await pathOf(params), { byPath: true });
  if (!event) return {};
  return {
    title: { absolute: event.seo.title },
    description: event.seo.description ?? undefined,
    alternates: { canonical: event.seo.canonical_url },
  };
}

export default async function NestedEventPage({ params }: Params) {
  const event = await getEventPage(await pathOf(params), { byPath: true });
  if (!event) notFound();
  const odds = event.odds.show ? await getEventOdds(event.slug) : null;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(sportsEventJsonLd(event)) }} />
      <EventView event={event} odds={odds} />
    </>
  );
}
