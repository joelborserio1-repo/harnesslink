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
    <section className="sheet relative flex h-full flex-col overflow-hidden xl:h-[440px]">
      <div className="px-6 pt-6 sm:pl-[49px] sm:pr-[29px] sm:pt-7 xl:pl-9 xl:pt-6">
        <p className="panel-label">{cup.label}</p>
        <h2 className="font-headline mt-3 text-[30px] font-semibold leading-[1.15] text-[#070400] [text-wrap:balance] sm:text-[34px] xl:mt-2 xl:text-[28px]">
          {cup.heading}
        </h2>
        <p className="mt-2 text-[14px] leading-[1.45] text-[#5B6478] xl:hidden 2xl:block">{cup.blurb}</p>
        <Link href={cup.href} className="btn mt-5 self-start bg-navy-deep text-[14px] normal-case tracking-normal xl:mt-4">
          {cup.cta} <span aria-hidden>→</span>
        </Link>
      </div>

      <ul className="mt-5 border-t border-line px-6 sm:pl-[49px] sm:pr-[29px] xl:mt-4 xl:pl-9">
        {cup.rows.map((r) => (
          <li key={r.label} className="border-b border-line last:border-b-0">
            <Link href={r.href} className="group flex items-center gap-3 py-2.5 text-[15px] text-navy xl:py-[7px]">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-[#EEF1F6] text-navy"><Icon name={r.icon} size={16} /></span>
              <span className="hl-link">{r.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-auto flex items-center gap-2 bg-[#EEF1F6] px-6 py-3 text-[13px] text-[#33415A] sm:pl-[49px] xl:pl-9">
        <Icon name="users" size={16} />
        <span>{cup.foot}</span>
      </p>
    </section>
  );
}
