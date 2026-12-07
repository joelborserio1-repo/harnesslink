import type { EventPage } from "@/lib/api";

// schema.org SportsEvent for an event page (root slug or nested address).
export function sportsEventJsonLd(event: EventPage) {
  return {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: event.title,
    description: event.seo.description ?? undefined,
    url: event.seo.canonical_url,
    startDate: event.start ?? undefined,
    sport: "Harness racing",
    location: event.facts.venue
      ? { "@type": "Place", name: event.facts.venue, address: event.facts.location ?? undefined }
      : undefined,
    image: event.hero?.src ?? event.logo?.src ?? undefined,
  };
}
