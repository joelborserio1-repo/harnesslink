import Link from "next/link";
import Icon from "@/components/racing/icons";

// Left-hand panel of the homepage top row: the feature race of the moment
// (on the live site now: the WA Pacing Cup). One big link to the race's hub,
// then quick links into it. Swap CURRENT when the next feature comes round.

type Row = { label: string; href: string; icon: Parameters<typeof Icon>[0]["name"] };
type Cup = { label: string; heading: string; blurb: string; href: string; cta: string; rows: Row[]; foot: string };

const hub = "/racing/australia/australian-feature-races/wa-pacing-cup/";
export const CURRENT: Cup = {
  label: "WA Pacing Cup",
  heading: "Perth's Group 1 showpiece.",
  blurb: "Race week coverage, runners, race map, market moves and more.",
  href: hub,
  cta: "Explore the WA Pacing Cup",
  rows: [
    { label: "Latest Cup news", href: `${hub}#news`, icon: "list" },
    { label: "TAB market", href: `${hub}#event-odds`, icon: "coins" },
    { label: "Race map", href: "/wa-pacing-cup-race-map/", icon: "pin" },
    { label: "Runner guide", href: "/wa-pacing-cup-2026/", icon: "calendar" },
    { label: "Previous winners", href: `${hub}#winners`, icon: "trophy" },
  ],
  foot: "$450K · Gloucester Park · Fri 11 December",
};

export default function CupPanel({ cup = CURRENT }: { cup?: Cup }) {
  return (
    <section className="flex flex-col overflow-hidden rounded-[14px] border border-line bg-white">
      <div className="p-5 pb-4">
        <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[#5B6B85]">
          <Icon name="trophy" size={15} />
          {cup.label}
        </p>
        <h2 className="mt-1.5 font-display text-[26px] font-bold uppercase leading-[1.05] text-navy">{cup.heading.replace(/\.$/, "")}</h2>
        <p className="mt-2 text-[14.5px] leading-snug text-[#33415A]">{cup.blurb}</p>
        <Link href={cup.href} className="mt-4 flex h-11 items-center justify-center gap-1.5 rounded-full bg-navy px-5 text-[15px] font-semibold text-white hover:bg-blue">
          {cup.cta} <span aria-hidden>→</span>
        </Link>
      </div>
      <ul className="border-t border-line">
        {cup.rows.map((r) => (
          <li key={r.label} className="border-b border-line last:border-b-0">
            <Link href={r.href} className="group flex items-center gap-3 px-5 py-2.5 text-[15px] font-semibold text-navy hover:bg-[#F7F8FB]">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#EEF1F6] text-navy"><Icon name={r.icon} size={16} /></span>
              {r.label}
              <span aria-hidden className="ml-auto text-[#B8C0CC] group-hover:text-navy">›</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="flex items-center gap-2 bg-[#EEF1F6] px-5 py-3 text-[13px] font-semibold text-[#33415A]">
        <Icon name="calendar" size={15} />
        {cup.foot}
      </p>
    </section>
  );
}
