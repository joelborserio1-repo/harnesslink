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
    // A carnival spans its race nights, each one a sub-event.
    ...(event.format === "carnival" && event.carnival.rounds.length
      ? {
          startDate: event.carnival.firstStart ?? undefined,
          endDate: event.carnival.last ?? undefined,
          location: undefined,
          subEvent: event.carnival.rounds.map((r) => ({
            "@type": "SportsEvent",
            name: r.sponsor ? `${r.sponsor} ${r.raceName}` : r.raceName,
            startDate: r.date,
            sport: "Harness racing",
            location: { "@type": "Place", name: r.venue },
            url: r.link ? new URL(r.link, event.seo.canonical_url).toString() : undefined,
          })),
        }
      : {}),
  };
}
