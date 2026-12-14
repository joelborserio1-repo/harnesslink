import type { ReactNode } from "react";
import Icon, { type IconName } from "@/components/racing/icons";

// Pieces shared by the race templates (race map, runner guide, Harness Analyst):
// the racing pages' look inside a story. One navy header, white rounded cards,
// Barlow Condensed capitals for names, icon facts. The silks are the only
// bright colour; numbers sit before the horse's name ("7. CHIEF KENNY").

export type KitFact = { icon: IconName; title: string; text: ReactNode };

export function RaceHeader({ kicker, time, title, intro, facts, as: Title = "h2", children }: { kicker?: string | null; time?: string | null; title: string; intro?: string | null; facts?: KitFact[]; as?: "h2" | "div"; children?: ReactNode }) {
  return (
    <header className="hl-kit overflow-hidden rounded-[14px] bg-navy p-5 text-white sm:p-6">
      {(kicker || time) && (
        <p className="flex items-start justify-between gap-4">
          <span className="text-[14.5px] font-semibold text-white/80">{kicker}</span>
          {time && <span className="font-display shrink-0 text-[24px] font-bold leading-none">{time}</span>}
        </p>
      )}
      <Title className="font-display mt-2 text-[32px] font-bold uppercase leading-[1.02] text-white [text-wrap:balance] sm:text-[42px]">{title}</Title>
      {intro && <p className="mt-2.5 max-w-[60ch] text-[16.5px] leading-relaxed text-white/80">{intro}</p>}
      {facts && facts.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[14.5px] font-semibold text-white/90">
          {facts.map((f) => (
            <li key={f.title} title={f.title} className="flex items-center gap-1.5">
              <Icon name={f.icon} size={16} className="text-white/60" />
              <span className="sr-only">{f.title}: </span>
              {f.text}
            </li>
          ))}
        </ul>
      )}
      {children}
    </header>
  );
}

/** A section heading as on the racing pages: icon and condensed capitals. */
export function KitHeading({ icon, children, className = "" }: { icon: IconName; children: ReactNode; className?: string }) {
  return (
    <h2 className={`hl-kit flex items-center gap-2.5 text-navy ${className}`}>
      <Icon name={icon} size={22} />
      <span className="font-display text-[26px] font-bold uppercase leading-tight">{children}</span>
    </h2>
  );
}

/** The horse's name with its number in front. */
export function Runner({ no, horse }: { no: number | null; horse: string }) {
  return (
    <>
      {no ? `${no}. ` : ""}
      {horse}
    </>
  );
}

export function Price({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <span className="shrink-0 rounded-[8px] bg-[#EEF1F6] px-2.5 py-1.5 text-center text-[16px] font-bold leading-none tabular-nums text-navy">
      {children}
      {label && <span className="mt-1 block text-[11px] font-semibold text-muted">{label}</span>}
    </span>
  );
}

/** Driver, trainer, gate: a small icon before each. */
export function IconFact({ icon, label, children }: { icon: IconName; label: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={label}>
      <Icon name={icon} size={17} className="text-[#5B6B85]" />
      <span className="sr-only">{label}: </span>
      {children}
    </span>
  );
}

// ---- wording and dates shared by the templates ----

/** TAB race names end in "Ms" (mobile start) or "Ss" (standing start); readers do not need it. */
export const raceName = (n?: string | null) => (n || "").replace(/\s+(Ms|Ss)$/i, "").trim();

export const paras = (s: string | null) =>
  (s || "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

export const lines = (s: string | null) =>
  (s || "")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

export function dateLong(d?: string | null) {
  if (!d) return null;
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).replace(",", "");
}

export function localTime(iso?: string | null, tz?: string | null) {
  if (!iso) return null;
  try {
    return new Date(iso)
      .toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: tz || "Australia/Sydney" })
      .replace(/\s/g, "")
      .toLowerCase();
  } catch {
    return null;
  }
}

export function money(n?: number | null) {
  if (!n) return null;
  return n >= 1_000_000 ? `$${Number((n / 1_000_000).toFixed(2))} million` : `$${n.toLocaleString("en-AU")}`;
}
