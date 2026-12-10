// Line icons for the racing pages (24px grid, stroke = currentColor). Drawn
// here so the pages need no icon library.
import type { ReactNode } from "react";

const P: Record<string, ReactNode> = {
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  ruler: <><path d="M3 15 15 3l6 6L9 21z" /><path d="m7 11 2 2M10 8l2 2M13 5l2 2M11 15l-1-1M14 12l-1-1" /></>,
  car: <><path d="M5 16h14M3 16v-3l2-5h14l2 5v3" /><circle cx="7.5" cy="17.5" r="1.5" /><circle cx="16.5" cy="17.5" r="1.5" /></>,
  flag: <><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></>,
  trophy: <><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6" /></>,
  coins: <><ellipse cx="9" cy="7" rx="6" ry="3" /><path d="M3 7v4c0 1.7 2.7 3 6 3s6-1.3 6-3V7" /><path d="M9 17c0 1.7 2.7 3 6 3s6-1.3 6-3v-4c0-1.6-2.4-2.9-5.5-3" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></>,
  gauge: <><path d="M4 18a9 9 0 1 1 16 0" /><path d="m12 13 4-5" /><circle cx="12" cy="13" r="1.2" /></>,
  stopwatch: <><circle cx="12" cy="14" r="7" /><path d="M12 10v4M10 3h4M12 3v4M18.5 7.5 20 6" /></>,
  track: <><rect x="3" y="6" width="18" height="12" rx="6" /><rect x="7.5" y="10" width="9" height="4" rx="2" /></>,
  play: <><circle cx="12" cy="12" r="9" /><path d="m10 8.5 5.5 3.5-5.5 3.5z" fill="currentColor" stroke="none" /></>,
  pin: <><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  gate: <><path d="M4 20V5M20 20V5M4 9h16M8 9v11M12 9v11M16 9v11" /></>,
  helmet: <><path d="M4 15a8 8 0 0 1 16 0v1H4z" /><path d="M12 7v4M2 19h20" /></>,
  stable: <><path d="M3 10 12 4l9 6v10H3z" /><path d="M9 20v-6h6v6" /></>,
  bolt: <><path d="M13 3 5 14h6l-1 7 8-11h-6z" /></>,
  list: <><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></>,
  podium: <><path d="M3 20v-6h6v6M9 20V9h6v11M15 20v-8h6v8M2 20h20" /></>,
  scratch: <><circle cx="12" cy="12" r="9" /><path d="m8 8 8 8M16 8l-8 8" /></>,
  note: <><path d="M5 3h10l4 4v14H5z" /><path d="M15 3v4h4M8 12h8M8 16h6" /></>,
  arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
};

export type IconName = keyof typeof P;

export default function Icon({ name, size = 18, className = "", label }: { name: IconName; size?: number; className?: string; label?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      className={`shrink-0 ${className}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {P[name]}
    </svg>
  );
}

/** A small icon + text fact, e.g. distance or start type. */
export function Fact({ icon, children, title }: { icon: IconName; children: ReactNode; title?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap" title={title}>
      <Icon name={icon} size={16} className="text-[#5B6B85]" />
      {children}
    </span>
  );
}
