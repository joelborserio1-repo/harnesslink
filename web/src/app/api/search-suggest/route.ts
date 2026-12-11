import { NextResponse } from "next/server";
import { searchRacing } from "@/lib/harnesslink";
import { horseHref, personHref } from "@/lib/racingLinks";

// Type-ahead for the header search: horses, drivers and trainers by name,
// from the racing API's search route (cached five minutes per query).
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const { horses, people } = await searchRacing(q);
  const role = (p: (typeof people)[number]) =>
    [p.as_driver?.starts ? "Driver" : null, p.as_trainer?.starts ? "Trainer" : null].filter(Boolean).join(" & ") || "Person";
  return NextResponse.json(
    {
      items: [
        ...horses.slice(0, 5).map((h) => ({
          kind: "Horse",
          name: h.name,
          detail: [h.sire && h.dam ? `${h.sire} x ${h.dam}` : null, `${h.starts} starts`].filter(Boolean).join(" · "),
          href: horseHref(h.id),
        })),
        ...people.slice(0, 5).map((p) => ({ kind: role(p), name: p.name, detail: p.locality ?? "", href: personHref(p.id) })),
      ],
    },
    { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } },
  );
}
