import Link from "next/link";
import type { ReactNode } from "react";
import type { RunLine } from "@/lib/harnesslink";

// Building blocks for the horse, trainer and driver profiles, in the same
// look as the Fields and Results pages: navy header, off-white page, white
// cards, Barlow.

export const page = "font-['Barlow',sans-serif] bg-[#F7F6F2] min-h-[60vh]";
export const card = "rounded-[10px] border border-line bg-white";
export const cardTitle = "font-display text-[18px] font-bold uppercase tracking-[0.06em] text-navy";

export function ProfileHeader({
  crumbs, avatar, title, suffix, lines, tabs, aside, stats,
}: {
  crumbs: { label: string; href?: string }[];
  avatar: ReactNode;
  title: string;
  suffix?: string | null;
  lines: ReactNode[];
  tabs?: ReactNode;
  aside?: ReactNode;
  stats: { label: string; value: ReactNode }[];
}) {
  return (
    <header className="bg-navy text-white">
      <div className="wrap flex flex-col gap-5 py-5">
        <nav aria-label="Breadcrumb" className="flex flex-wrap gap-1.5 text-[13px] text-white/70">
          {crumbs.map((c, i) => (
            <span key={i} className="flex gap-1.5">
              {i > 0 && <span aria-hidden="true">›</span>}
              {c.href ? <Link href={c.href} className="text-white hover:underline">{c.label}</Link> : <span>{c.label}</span>}
            </span>
          ))}
        </nav>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            {avatar}
            <div className="min-w-0">
              <h1 className="font-display text-[38px] font-bold uppercase leading-none sm:text-[46px]">
                {title} {suffix && <span className="text-[18px] text-white/70">{suffix}</span>}
              </h1>
              {lines.filter(Boolean).map((l, i) => (
                <p key={i} className="mt-1 text-[14.5px] text-white/80">{l}</p>
              ))}
            </div>
          </div>
          {(tabs || aside) && <div className="flex flex-col items-end gap-3">{tabs}{aside}</div>}
        </div>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-[repeat(var(--n),minmax(0,1fr))]" style={{ ["--n" as string]: stats.length }}>
          {stats.map((s) => (
            <div key={s.label} className="rounded-[10px] bg-white/10 px-3.5 py-2.5">
              <dt className="text-[11.5px] font-semibold text-white/70">{s.label}</dt>
              <dd className="mt-0.5 font-display text-[22px] font-bold leading-tight tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </header>
  );
}

export const tabClass = (active: boolean) =>
  `flex h-9 items-center rounded-[8px] px-4 text-[14px] font-semibold ${active ? "bg-white text-navy" : "border border-white/40 text-white hover:bg-white/10"}`;

export function Initials({ name }: { name: string }) {
  const ini = name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return <span aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-white font-display text-[26px] font-bold text-navy">{ini}</span>;
}

export type Tally = { starts: number; wins: number; seconds: number; thirds: number; stakes: number };

export function tally(runs: RunLine[]): Tally {
  const ran = runs.filter((r) => r.placing && !r.scratched);
  const at = (n: number) => ran.filter((r) => r.position === n).length;
  return { starts: ran.length, wins: at(1), seconds: at(2), thirds: at(3), stakes: ran.reduce((s, r) => s + Number(r.stakes_won ?? 0), 0) };
}

export const pct = (n: number, d: number, dp = 1) => (d ? `${((n / d) * 100).toFixed(dp)}%` : "–");
export const record = (t: Pick<Tally, "starts" | "wins" | "seconds" | "thirds">) => `${t.starts}: ${t.wins}-${t.seconds}-${t.thirds}`;

const COLOURS = { wins: "#00205E", places: "#5B8DEF", other: "#D9DEE8" };

/** Win rate in the middle; wins, seconds+thirds and unplaced round the ring. */
export function WinRing({ title, t, footer }: { title: string; t: Tally; footer?: ReactNode }) {
  const placed = t.seconds + t.thirds;
  const other = Math.max(t.starts - t.wins - placed, 0);
  const parts = [
    { label: "1st", n: t.wins, colour: COLOURS.wins },
    { label: "2nd/3rd", n: placed, colour: COLOURS.places },
    { label: "Unplaced", n: other, colour: COLOURS.other },
  ];
  const r = 15.915;
  let offset = 25;
  return (
    <section className={`${card} flex flex-col gap-3 p-4`}>
      <h3 className={cardTitle}>{title}</h3>
      <div className="flex items-center gap-5">
        <svg viewBox="0 0 42 42" className="h-[120px] w-[120px] shrink-0" role="img" aria-label={`${title}: ${t.wins} wins from ${t.starts} starts`}>
          <circle cx="21" cy="21" r={r} fill="none" stroke="#EEF1F6" strokeWidth="6" />
          {t.starts > 0 &&
            parts.map((p) => {
              const share = (p.n / t.starts) * 100;
              const el = <circle key={p.label} cx="21" cy="21" r={r} fill="none" stroke={p.colour} strokeWidth="6" strokeDasharray={`${share} ${100 - share}`} strokeDashoffset={offset} />;
              offset -= share;
              return el;
            })}
          <text x="21" y="22" textAnchor="middle" style={{ fontSize: 7.5, fontWeight: 700, fill: "#00205E", fontFamily: "Barlow Condensed, sans-serif" }}>{pct(t.wins, t.starts)}</text>
          <text x="21" y="27.5" textAnchor="middle" style={{ fontSize: 3.2, fill: "#666b76" }}>win rate</text>
        </svg>
        <ul className="flex-1 space-y-1.5 text-[13.5px]">
          {parts.map((p) => (
            <li key={p.label} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: p.colour }} />{p.label}</span>
              <span className="font-semibold tabular-nums">{p.n}</span>
            </li>
          ))}
        </ul>
      </div>
      {footer && <div className="flex justify-between border-t border-line pt-2 text-[13px] text-[#33415A]">{footer}</div>}
    </section>
  );
}

/** A finishing position as a small block: wins green, placings tinted. */
export function Place({ position, placing }: { position: number | null; placing: string | null }) {
  const tone = position === 1 ? "bg-[#1E7B45] text-white" : position && position <= 3 ? "bg-[#E8ECF4] text-navy" : "bg-mist text-muted";
  return <span className={`inline-grid h-7 min-w-9 place-items-center rounded-[6px] px-1 text-[13px] font-bold tabular-nums ${tone}`}>{position ?? placing ?? "–"}</span>;
}

export const th = "px-3 py-2 text-left text-[11px] font-bold uppercase tracking-[0.1em] text-muted whitespace-nowrap";
export const td = "px-3 py-2.5 align-middle";

export function daysSince(date: string | undefined, today: string) {
  if (!date) return null;
  return Math.round((Date.parse(today) - Date.parse(date)) / 86_400_000);
}
