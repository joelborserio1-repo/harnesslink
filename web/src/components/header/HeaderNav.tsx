"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import MenuLink from "@/components/MenuLink";
import SocialLinks from "@/components/SocialLinks";
import type { MenuItem } from "@/lib/menu";
import { Chevron, useDropdown } from "@/components/NavDropdown";
import TracksMenu, { TracksMobileList, type TrackLink } from "@/components/header/TracksMenu";

// The header bar's menu: plain links, and dropdowns that open on hover, click
// or keyboard (useDropdown). Computers only; phones use MobileNav.

// Tighter between 1024 and 1280px so the whole bar (and the search/account icons) fits.
const ITEM = "font-ui flex h-16 items-center gap-1 whitespace-nowrap px-2 text-[13.5px] font-semibold uppercase tracking-[0.02em] text-white hover:text-white/75 xl:gap-1.5 xl:px-4 xl:text-[15px] xl:tracking-[0.04em]";
const SUB = "font-['Barlow',sans-serif] flex items-center gap-2.5 whitespace-nowrap px-5 py-2.5 text-[16.5px] font-medium text-white hover:bg-white/10";
const GROUP = "font-['Barlow',sans-serif] block px-5 pb-1 pt-3 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-amber";

// A dropdown entry: a link, or a group (e.g. Feature Races) shown as a small
// heading over its own links, indented. A link straight after a group gets the
// same divider, so it doesn't read as part of the group above. `flush` drops a
// group's divider where it starts a column.
function DropdownEntry({ child, onPick, link, group, afterGroup = false, flush = false }: { child: MenuItem; onPick: () => void; link: string; group: string; afterGroup?: boolean; flush?: boolean }) {
  if (!child.items.length) {
    const a = <MenuLink item={child} role="menuitem" onClick={onPick} className={link} />;
    return afterGroup ? <div className="mt-2 border-t border-white/15 pt-1">{a}</div> : a;
  }
  return (
    <div role="group" aria-label={child.title} className={flush ? "" : "mt-2 border-t border-white/15 pt-1"}>
      <span className={group}>{child.title}</span>
      <div>
        {child.items.map((g, k) => (
          <MenuLink key={`${g.title}-${k}`} item={g} role="menuitem" onClick={onPick} className={link} />
        ))}
      </div>
    </div>
  );
}

// Long groups (the country lists under Racing) sit side by side as columns, with
// everything else together after them, so the menu fits on the screen. A menu
// with no long groups stays a single list.
const LONG_GROUP = 4;
function splitColumns(items: MenuItem[]) {
  const long = items.filter((c) => c.items.length >= LONG_GROUP);
  return { long, rest: items.filter((c) => c.items.length < LONG_GROUP) };
}

function Dropdown({ item }: { item: MenuItem }) {
  const { open, setOpen, hoverOpen, toggle, ref } = useDropdown();
  const { long, rest } = splitColumns(item.items);
  const pick = () => setOpen(false);
  return (
    <div ref={ref} className="relative" onMouseEnter={hoverOpen} onMouseLeave={() => setOpen(false)}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={toggle} className={ITEM}>
        {item.title} <Chevron className={`opacity-80 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div role="menu" className="absolute left-0 top-full z-50 flex min-w-[210px] border-t-2 border-amber bg-navy py-2 shadow-[0_14px_28px_rgba(0,0,0,0.3)]">
          {long.map((child, i) => (
            <div key={`${child.title}-${i}`} className="min-w-[180px] border-r border-white/15 last:border-r-0">
              <DropdownEntry child={child} onPick={pick} link={SUB} group={GROUP} flush />
            </div>
          ))}
          {rest.length > 0 && (
            <div className="min-w-[180px] flex-1">
              {rest.map((child, i) => (
                <DropdownEntry key={`${child.title}-${i}`} child={child} onPick={pick} link={SUB} group={GROUP} flush={i === 0} afterGroup={i > 0 && rest[i - 1].items.length > 0} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function HeaderNav({ menu, tracks = [] }: { menu: MenuItem[]; tracks?: TrackLink[] }) {
  return (
    <nav aria-label="Primary" className="hidden lg:block">
      <ul className="flex items-center">
        {menu.map((item, i) => (
          <li key={`${item.title}-${i}`}>
            {item.mega === "tracks" && tracks.length ? <TracksMenu tracks={tracks} /> : item.items.length ? <Dropdown item={item} /> : <MenuLink item={item} className={ITEM} />}
          </li>
        ))}
      </ul>
    </nav>
  );
}

const M_LINK = "font-['Barlow',sans-serif] flex items-center gap-2.5 py-2 pl-3 text-[16.5px] text-white/90";
const M_GROUP = "font-['Barlow',sans-serif] block pb-1 pl-3 pt-3 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-amber";

// One opened heading on a phone. With long groups inside (Racing) the groups go
// two across; single links take the full width.
function MobileGroup({ items, onPick }: { items: MenuItem[]; onPick: () => void }) {
  const { long, rest } = splitColumns(items);
  if (!long.length)
    return (
      <div className="pb-2">
        {items.map((child, j) => (
          <DropdownEntry key={`${child.title}-${j}`} child={child} onPick={onPick} afterGroup={j > 0 && items[j - 1].items.length > 0} link={M_LINK} group={M_GROUP} />
        ))}
      </div>
    );
  return (
    <div className="grid grid-cols-2 gap-x-4 pb-2">
      {[...long, ...rest].map((child, j) => (
        <div key={`${child.title}-${j}`} className={child.items.length ? "" : "col-span-2"}>
          <DropdownEntry child={child} onPick={onPick} flush={j < 2} afterGroup={!child.items.length} link={M_LINK} group={M_GROUP} />
        </div>
      ))}
    </div>
  );
}

// Phones and narrow windows: a menu button that opens the whole menu under the
// bar, groups folding open one at a time.
export function MobileNav({ menu, signedIn, tracks = [] }: { menu: MenuItem[]; signedIn: boolean; tracks?: TrackLink[] }) {
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<number | null>(null);
  const close = () => {
    setOpen(false);
    setGroup(null);
  };
  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-label={open ? "Close menu" : "Menu"}
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className="grid h-10 w-10 place-items-center text-white"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-50 max-h-[calc(100vh-64px)] overflow-y-auto border-t border-white/15 bg-navy pb-4 shadow-[0_14px_28px_rgba(0,0,0,0.3)]">
          <ul className="wrap">
            <li className="flex items-center justify-between border-b border-white/10 py-2">
              <a href={signedIn ? "/my-account/" : "/login/"} className="font-ui py-2 text-[15px] font-semibold text-white">
                {signedIn ? "My account" : "Sign in / Register"}
              </a>
              <SocialLinks className="text-white sm:hidden" size={20} link="grid h-11 w-11 place-items-center" />
            </li>
            {menu.map((item, i) => (
              <li key={`${item.title}-${i}`} className="border-b border-white/10">
                {item.mega === "tracks" && tracks.length ? (
                  <>
                    <button
                      type="button"
                      aria-expanded={group === i}
                      onClick={() => setGroup(group === i ? null : i)}
                      className="font-ui flex w-full items-center justify-between py-3.5 text-[16px] font-semibold uppercase tracking-[0.04em] text-white"
                    >
                      {item.title} <Chevron className={`transition-transform ${group === i ? "rotate-180" : ""}`} />
                    </button>
                    {group === i && <TracksMobileList tracks={tracks} onPick={close} />}
                  </>
                ) : item.items.length ? (
                  <>
                    <button
                      type="button"
                      aria-expanded={group === i}
                      onClick={() => setGroup(group === i ? null : i)}
                      className="font-ui flex w-full items-center justify-between py-3.5 text-[16px] font-semibold uppercase tracking-[0.04em] text-white"
                    >
                      {item.title} <Chevron className={`transition-transform ${group === i ? "rotate-180" : ""}`} />
                    </button>
                    {group === i && (
                      <MobileGroup items={item.items} onPick={close} />
                    )}
                  </>
                ) : (
                  <MenuLink item={item} onClick={close} className="font-ui block py-3.5 text-[16px] font-semibold uppercase tracking-[0.04em] text-white" />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// Search: an icon that opens a search line across the bar.
type Suggestion = { kind: string; name: string; detail: string; href: string };

// The header search: stories on the search page, and as you type (three
// letters or more, after a short pause) horses, drivers and trainers by name.
export function HeaderSearch() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Suggestion[]>([]);
  const [active, setActive] = useState(-1);
  const router = useRouter();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 3) {
      setItems([]);
      return;
    }
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search-suggest/?q=${encodeURIComponent(term)}`, { signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : { items: [] }))
        .then((j: { items: Suggestion[] }) => {
          setItems(j.items);
          setActive(-1);
        })
        .catch(() => {});
    }, 300);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q]);

  const close = () => {
    setOpen(false);
    setItems([]);
    setQ("");
  };
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowDown" && items.length) {
      e.preventDefault();
      setActive((a) => (a + 1) % items.length);
    } else if (e.key === "ArrowUp" && items.length) {
      e.preventDefault();
      setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
    } else if (e.key === "Enter" && active >= 0 && items[active]) {
      e.preventDefault();
      router.push(items[active].href);
      close();
    }
  };

  return (
    <>
      <button type="button" aria-label="Search" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))} className="grid h-10 w-10 place-items-center text-white hover:text-white/75">
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-4.3-4.3" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-50 border-t border-white/15 bg-navy shadow-[0_14px_28px_rgba(0,0,0,0.3)]">
          <form
            action="/search/"
            className="wrap flex items-center gap-3 py-3"
            onSubmit={(e) => {
              // Navigate ourselves: closing the box first would remove the form before the browser submits it.
              e.preventDefault();
              if (!q.trim()) return;
              router.push(`/search/?q=${encodeURIComponent(q.trim())}`);
              close();
            }}
          >
            <input
              type="search"
              name="q"
              autoFocus
              autoComplete="off"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search stories, horses, drivers, trainers…"
              aria-label="Search Harnesslink"
              aria-controls="hl-suggest"
              aria-activedescendant={active >= 0 ? `hl-sug-${active}` : undefined}
              onKeyDown={onKey}
              className="h-11 w-full rounded-[10px] border border-white/30 bg-white/10 px-4 font-['Barlow',sans-serif] text-[17px] text-white placeholder:text-white/55 focus:border-white focus:outline-none"
            />
            <button className="h-11 shrink-0 rounded-full bg-amber px-5 font-['Barlow',sans-serif] text-[15px] font-semibold text-navy-deep">Search</button>
          </form>
          {q.trim().length >= 3 && (
            <div className="wrap pb-3">
              <ul id="hl-suggest" role="listbox" className="overflow-hidden rounded-[12px] bg-white font-['Barlow',sans-serif]">
                {items.map((it, n) => (
                  <li key={it.href} id={`hl-sug-${n}`} role="option" aria-selected={n === active} className="border-b border-line">
                    <a href={it.href} onClick={close} className={`flex items-baseline gap-3 px-4 py-2.5 ${n === active ? "bg-[#EEF1F6]" : "hover:bg-[#F7F8FB]"}`}>
                      <span className="w-[150px] shrink-0 whitespace-nowrap text-[12px] font-bold uppercase tracking-[0.06em] text-blue">{it.kind}</span>
                      <span className="min-w-0">
                        <b className="text-[16px] text-navy">{it.name}</b>
                        {it.detail && <span className="ml-2 text-[13.5px] text-[#5B6B85]">{it.detail}</span>}
                      </span>
                    </a>
                  </li>
                ))}
                <li>
                  <a href={`/search/?q=${encodeURIComponent(q.trim())}`} onClick={close} className="flex px-4 py-2.5 text-[15px] font-semibold text-blue hover:bg-[#F7F8FB]">
                    Search stories for &ldquo;{q.trim()}&rdquo; →
                  </a>
                </li>
              </ul>
            </div>
          )}
        </div>
      )}
    </>
  );
}
