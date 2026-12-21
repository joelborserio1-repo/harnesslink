import Link from "next/link";
import ArticleTile from "@/components/home/ArticleTile";
import Countdown from "@/components/event/Countdown";
import SocialFeed from "@/components/event/SocialFeed";
import type { EventImage, EventOdds, EventPage } from "@/lib/api";

// An event hub (The Eureka; the next big race is another "Event page" in the
// CMS). Layout follows the live WordPress page: countdown banner, section
// menu with the race facts, news beside the TAB market and social feed, then
// previous winners, about, slot holders and associates. Every block can be
// switched off in the CMS.

const SYDNEY = "Australia/Sydney";

function Img({ image, className, sizes }: { image: EventImage; className?: string; sizes?: string }) {
  if (!image) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image.src}
      alt={image.alt}
      width={image.width ?? undefined}
      height={image.height ?? undefined}
      sizes={sizes}
      loading="lazy"
      decoding="async"
      className={className}
    />
  );
}

function SectionHead({ id, title, aside }: { id: string; title: string; aside?: React.ReactNode }) {
  return (
    <div id={id} className="rule-head mb-5 flex scroll-mt-6 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className="panel-label">{title}</h2>
      {aside}
    </div>
  );
}

const raceDate = (iso: string, tz: string) =>
  new Date(iso).toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: tz });

const snapshotTime = (iso: string) =>
  new Date(iso)
    .toLocaleString("en-AU", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: SYDNEY, timeZoneName: "short" })
    .replace(/\b(am|pm)\b/i, (m) => m.toLowerCase());

const dayLabel = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

const dayMonth = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "UTC" });

// A carnival counts down to its next race night and says which one it is.
function Clock({ event, fit = false }: { event: EventPage; fit?: boolean }) {
  if (!event.start) return null;
  const next = event.format === "carnival" ? event.carnival.next : null;
  const label = next && (
    <p className={`font-ui font-bold uppercase text-white/85 ${fit ? "text-right text-[max(9px,0.8cqw)] leading-snug tracking-[0.14em]" : "text-[12px] tracking-[0.16em]"}`}>
      Next: {next.raceName}
      {fit ? <br /> : " · "}
      {next.venue} · {dayLabel(next.date)}
    </p>
  );
  // On a banner: label and clock side by side in one row along the bottom.
  return (
    <div className={`flex ${fit ? "items-center gap-[1.2cqw]" : "flex-col items-start gap-2 md:items-end"}`}>
      {label}
      <Countdown start={event.start} finishedText={event.finishedText} fit={fit} />
    </div>
  );
}

function Hero({ event }: { event: EventPage }) {
  // A banner with no logo already carries the race name and date (Blacks A
  // Fake): show it whole, uncropped, with the title for screen readers only.
  if (event.hero && !event.logo) {
    return (
      <section className="relative overflow-hidden bg-navy">
        <h1 className="sr-only">{event.title}</h1>
        {/* The banner, blurred, fills the band either side so its own colour
            runs edge to edge instead of sitting in a navy box. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={event.hero.src} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-125 object-cover blur-3xl" />
        <div className="wrap relative py-0">
          <div className="relative [container-type:inline-size]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={event.hero.src} alt={event.hero.alt || event.title} width={event.hero.width ?? undefined} height={event.hero.height ?? undefined} className="block h-auto w-full" />
            {/* The countdown sits in the banner's bottom-right corner on wider screens… */}
            {event.start && (
              <div className="absolute bottom-[3.5%] right-[2%] hidden md:block">
                <Clock event={event} fit />
              </div>
            )}
          </div>
        </div>
        {/* …and under it on phones, where the banner is too small to hold it. */}
        {event.start && (
          <div className="wrap relative flex justify-end py-3 md:hidden">
            <Clock event={event} />
          </div>
        )}
      </section>
    );
  }
  return (
    <section className="relative overflow-hidden bg-navy">
      {event.hero && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={event.hero.src} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover object-left" />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-[#00205E]/20 via-[#00205E]/10 to-[#00205E]/70" aria-hidden />
      <div className="wrap relative flex min-h-[220px] flex-col items-start justify-center gap-6 py-8 sm:min-h-[280px] md:flex-row md:items-center md:justify-between">
        <div className="max-w-[340px]">
          {event.logo ? (
            // Official logos are drawn for light backgrounds: give them one.
            <span className="inline-block bg-white/92 px-4 py-3">
              <Img image={event.logo} className="h-auto w-[190px] sm:w-[250px]" />
            </span>
          ) : (
            <h1 className="font-headline text-[40px] font-semibold text-white">{event.title}</h1>
          )}
          {event.logo && <h1 className="sr-only">{event.title}</h1>}
          {event.subtitle && <p className="font-ui mt-3 text-[12px] font-bold uppercase tracking-[0.18em] text-white/85">{event.subtitle}</p>}
        </div>
        <Clock event={event} />
      </div>
    </section>
  );
}

function NavBand({ event }: { event: EventPage }) {
  const c = event.carnival;
  const links = [
    c.show && ["schedule", "Race nights"],
    event.bonus.show && ["bonus", event.bonus.title],
    event.news.show && ["news", "News"],
    event.results.show && ["winners", event.results.title],
    event.about.show && ["about", "About"],
    event.slotHolders.show && ["slot-holders", "Slot holders"],
    event.associates.show && ["associates", "Associates"],
    event.track.show && ["track", "Track guide"],
    ...(event.extras.show ? event.extras.rows.map((b) => [b.id, b.heading]) : []),
  ].filter(Boolean) as [string, string][];
  const f = event.facts;
  const venues = new Set(c.rounds.map((r) => r.venue)).size;
  const facts = event.format === "carnival" ? [
    c.first && c.last && `${dayMonth(c.first)}${c.first.slice(0, 4) !== c.last.slice(0, 4) ? ` ${c.first.slice(0, 4)}` : ""} – ${dayMonth(c.last)} ${c.last.slice(0, 4)}`,
    c.rounds.length > 0 && `${c.rounds.length} race nights${venues > 1 ? ` at ${venues} tracks` : ""}`,
    f.location,
    f.prizeMoney,
    event.bonus.amount && `${event.bonus.amount} bonus`,
  ].filter(Boolean) as string[] : [
    f.venue && (f.location ? `${f.venue}, ${f.location}` : f.venue),
    event.start && raceDate(event.start, event.timezone),
    f.prizeMoney,
    f.distance,
    f.slots,
    f.eligibility,
  ].filter(Boolean) as string[];
  return (
    <div className="border-b border-line bg-white">
      <div className="wrap flex flex-col gap-3 py-3 lg:flex-row lg:items-center lg:justify-between">
        <nav aria-label={`${event.title} sections`} className="flex flex-wrap gap-x-6 gap-y-2">
          {links.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="font-ui text-[12px] font-bold uppercase tracking-[0.12em] text-navy hover:text-blue">
              {label}
            </a>
          ))}
        </nav>
        {facts.length > 0 && (
          <ul className="font-ui flex flex-wrap gap-x-2 gap-y-1 text-[12px] text-muted">
            {facts.map((t, i) => (
              <li key={t}>
                {i > 0 && <span className="mr-2 text-line" aria-hidden>·</span>}
                {t}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function OddsPanel({ title, odds }: { title: string; odds: EventOdds }) {
  return (
    <section className="sheet flex h-full flex-col" aria-labelledby="event-odds">
      <div className="flex items-center justify-between bg-navy px-4 py-3 text-white">
        <div>
          <p className="font-ui text-[10px] font-bold uppercase tracking-[0.18em] text-amber">Harnesslink</p>
          <h2 id="event-odds" className="font-headline text-[19px] font-semibold leading-tight">
            {title}
          </h2>
        </div>
        <span className="font-ui text-[11px] font-bold uppercase tracking-[0.14em] text-white/80">TAB</span>
      </div>
      <table className="w-full text-[13px]">
        <thead>
          <tr className="font-ui border-b border-line text-[10px] uppercase tracking-[0.12em] text-muted">
            <th className="px-4 py-2 text-left font-bold">Runner</th>
            <th className="px-2 py-2 text-right font-bold">Win</th>
            <th className="px-4 py-2 text-right font-bold">Place</th>
          </tr>
        </thead>
        <tbody>
          {odds.runners.map((r, i) => (
            <tr key={`${r.runner}-${i}`} className="border-b border-line last:border-0">
              <td className="px-4 py-2 font-semibold text-ink">
                {/* Runners entered with their TAB number ("2. Leap To Fame") show
                    that number; otherwise the market position. */}
                {/^\d+\.\s/.test(r.runner) ? (
                  <>
                    <span className="mr-2 inline-block w-5 text-right text-muted tabular-nums">{r.runner.split(".")[0]}</span>
                    {r.runner.replace(/^\d+\.\s*/, "")}
                  </>
                ) : (
                  <>
                    <span className="mr-2 inline-block w-5 text-right text-muted tabular-nums">{i + 1}</span>
                    {r.runner}
                  </>
                )}
              </td>
              <td className="px-2 py-2 text-right font-bold text-navy tabular-nums">{r.win}</td>
              <td className="px-4 py-2 text-right text-muted tabular-nums">{r.place}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-auto border-t border-line px-4 py-3 text-[11px] leading-snug text-muted">
        {odds.marketUrl && (
          <a href={odds.marketUrl} target="_blank" rel="noopener noreferrer sponsored" className="mb-2 block font-bold text-navy hover:text-blue">
            Full market at TAB →
          </a>
        )}
        <p>Odds are subject to change. Gamble responsibly. For free and confidential support, call Gambling Help on 1800 858 858.</p>
        {(odds.updatedAt || odds.updatedLabel) && (
          <p className="mt-1">Prices as at {odds.updatedAt ? snapshotTime(odds.updatedAt) : odds.updatedLabel}</p>
        )}
      </div>
    </section>
  );
}

function SocialPanel({ event }: { event: EventPage }) {
  const s = event.social;
  return (
    <section className="sheet flex min-h-0 flex-col lg:min-h-[320px] lg:flex-1" aria-labelledby="event-social">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" className="text-ink" aria-hidden>
          <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3zm-1.08 16.17h1.7L7.4 4.74H5.58l11.09 14.43z" />
        </svg>
        <h2 id="event-social" className="panel-label !text-[12px]">
          {s.title}
        </h2>
      </div>
      <div className="min-h-0 flex-1 px-3 py-3">
        {s.curatorFeedId ? (
          <SocialFeed feedId={s.curatorFeedId} />
        ) : (
          s.xHandle && (
            <a href={`https://x.com/${s.xHandle}`} target="_blank" rel="noopener noreferrer" className="font-bold text-navy hover:text-blue">
              Follow @{s.xHandle} on X →
            </a>
          )
        )}
      </div>
      {(s.xHandle || s.hashtags.length > 0) && (
        <p className="flex flex-wrap gap-x-3 gap-y-1 border-t border-line px-4 py-3 text-[11px] leading-relaxed text-muted">
          {s.xHandle && (
            <a href={`https://x.com/${s.xHandle}`} target="_blank" rel="noopener noreferrer" className="font-bold text-navy hover:text-blue">
              @{s.xHandle}
            </a>
          )}
          {s.hashtags.map((h) => (
            <a key={h} href={`https://x.com/hashtag/${encodeURIComponent(h)}`} target="_blank" rel="noopener noreferrer" className="break-all hover:text-blue">
              #{h}
            </a>
          ))}
        </p>
      )}
    </section>
  );
}

function Results({ event }: { event: EventPage }) {
  const allCols: [keyof EventPage["results"]["rows"][number], string][] = [
    ["driver", "Driver"],
    ["trainer", "Trainer"],
    ["prizeMoney", "Prize money"],
    ["slotHolder", "Slot holder"],
    ["barrier", "Barrier"],
    ["odds", "Odds"],
    ["time", "Time"],
    ["mileRate", "Mile rate"],
    ["second", "Second"],
    ["third", "Third"],
  ];
  // Only the columns this race fills (The Eureka has slot holders; Blacks A Fake has prize money and mile rates).
  const cols = allCols.filter(([key]) => event.results.rows.some((r) => String(r[key] ?? "").trim()));
  // A carnival's results are one year, race by race.
  const byRace = event.results.rows.some((r) => r.race);
  return (
    <section className="sheet px-5 py-6 sm:px-8">
      <SectionHead
        id="winners"
        title={event.results.title}
        aside={event.results.sponsorLabel && <span className="meta">{event.results.sponsorLabel}</span>}
      />
      <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
        <table className="w-full min-w-[860px] text-[13px]">
          <thead>
            <tr className="font-ui bg-navy text-left text-[10px] uppercase tracking-[0.12em] text-white">
              {byRace ? <th className="px-3 py-2.5 font-bold">Race</th> : <th className="px-3 py-2.5 font-bold">Year</th>}
              <th className="px-3 py-2.5 font-bold">Winner</th>
              {cols.map(([, label]) => (
                <th key={label} className="px-3 py-2.5 font-bold">
                  {label}
                </th>
              ))}
              <th className="px-3 py-2.5 font-bold">Coverage</th>
            </tr>
          </thead>
          <tbody>
            {event.results.rows.map((r) => (
              <tr key={`${r.year}-${r.race}`} className="border-b border-line align-middle">
                <td className="px-3 py-3 font-bold text-navy tabular-nums">{byRace ? r.race : r.year}</td>
                <td className="px-3 py-3">
                  <span className="flex items-center gap-3">
                    {r.silks && <Img image={r.silks} className="h-[46px] w-[62px] shrink-0 object-contain" />}
                    <strong className="text-ink">{r.winner}</strong>
                  </span>
                </td>
                {cols.map(([key]) => (
                  <td key={key} className="px-3 py-3 text-[#33363d]">
                    {String(r[key] ?? "") || "–"}
                  </td>
                ))}
                <td className="px-3 py-3">
                  <span className="flex gap-3 text-[12px] font-bold">
                    {r.storyUrl && (
                      <a href={r.storyUrl} className="text-navy hover:text-blue">
                        Story
                      </a>
                    )}
                    {r.replayUrl && r.replayUrl !== r.storyUrl && (
                      <a href={r.replayUrl} target="_blank" rel="noopener noreferrer" className="text-navy hover:text-blue">
                        Replay
                      </a>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function About({ event }: { event: EventPage }) {
  const laidOut = /^\s*<div class="hlpp-tas">/.test(event.about.html || "");
  const f = event.facts;
  const boxes = [
    ["Prize money", f.prizeMoney],
    ["Race distance", f.distance],
    ["Slot holders", f.slots],
    ["Eligibility", f.eligibility],
  ].filter(([, v]) => v) as [string, string][];
  return (
    <section className="sheet px-5 py-6 sm:px-8">
      <SectionHead id="about" title={event.about.heading} />
      {/* The icon layout brings its own columns and facts, so it takes the full width. */}
      {laidOut ? (
        <div dangerouslySetInnerHTML={{ __html: event.about.html || "" }} />
      ) : (
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:items-start">
        <div>
          {event.about.subheading && <p className="font-headline mb-4 text-[22px] font-semibold leading-snug text-navy">{event.about.subheading}</p>}
          <div className="text-[15px] leading-[1.7] text-[#33363d] [&_a]:text-navy [&_a]:underline [&_p]:mb-4 [&_p:last-child]:mb-0 [&_h3]:font-headline [&_h3]:mb-2 [&_h3]:mt-7 [&_h3:first-child]:mt-0 [&_h3]:text-[21px] [&_h3]:font-bold [&_h3]:text-navy [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:mb-1.5 [&_strong]:text-ink" dangerouslySetInnerHTML={{ __html: event.about.html || "" }} />
          {boxes.length > 0 && (
            <dl className="mt-6 grid grid-cols-2 border-l border-t border-line">
              {boxes.map(([label, value]) => (
                <div key={label} className="border-b border-r border-line px-4 py-3">
                  <dt className="meta">{label}</dt>
                  <dd className="mt-1 text-[15px] font-bold text-navy">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {event.about.image && <Img image={event.about.image} className="h-auto w-full" sizes="(max-width: 1024px) 100vw, 600px" />}
      </div>
      )}
    </section>
  );
}

const STATUS = { to_be_announced: "Runner to be announced", reported: "Runner reported", confirmed: "Confirmed runner" } as const;

function SlotHolders({ event }: { event: EventPage }) {
  return (
    <section className="sheet px-5 py-6 sm:px-8">
      <SectionHead id="slot-holders" title={event.slotHolders.heading} />
      {event.slotHolders.note && <p className="-mt-2 mb-5 text-[13px] text-muted">{event.slotHolders.note}</p>}
      <div className="grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-3 lg:grid-cols-5">
        {event.slotHolders.rows.map((s) => (
          <article key={s.name} className="flex flex-col bg-white">
            <div className="bg-[#efeeeb]">
              {s.silks ? <Img image={s.silks} className="aspect-[317/270] h-auto w-full object-contain" /> : <div className="aspect-[317/270]" />}
            </div>
            <div className="flex flex-1 flex-col px-3 py-3">
              <h3 className="font-headline text-[15px] font-bold leading-snug text-navy">
                {s.website ? (
                  <a href={s.website} target="_blank" rel="noopener noreferrer" className="hl-link">
                    {s.name}
                  </a>
                ) : (
                  s.name
                )}
              </h3>
              <p className={`meta mt-1.5 ${s.status === "confirmed" ? "!text-accent" : ""}`}>{STATUS[s.status] ?? STATUS.to_be_announced}</p>
              {s.runner && s.status !== "to_be_announced" && <p className="mt-1 text-[15px] font-bold text-ink">{s.runner}</p>}
              {(s.trainer || s.driver) && s.status !== "to_be_announced" && (
                <p className="mt-0.5 text-[12px] text-muted">
                  {[s.trainer && `Trainer: ${s.trainer}`, s.driver && `Driver: ${s.driver}`].filter(Boolean).join(" · ")}
                </p>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function RankingsPanel({ event }: { event: EventPage }) {
  const k = event.rankings;
  return (
    <section className="sheet" aria-labelledby="event-rankings">
      <div className="bg-navy px-4 py-3 text-white">
        {k.label && <p className="font-ui text-[10px] font-bold uppercase tracking-[0.18em] text-amber">{k.label}</p>}
        <h2 id="event-rankings" className="font-headline text-[19px] font-semibold leading-tight">
          {k.title}
        </h2>
      </div>
      <ol className="text-[13px]">
        {k.rows.map((r, i) => (
          <li key={`${r.horse}-${i}`} className="flex items-baseline gap-2 border-b border-line px-4 py-2 last:border-0">
            <span className="inline-block w-5 shrink-0 text-right text-muted tabular-nums">{i + 1}</span>
            <span className="font-semibold text-ink">{r.horse}</span>
            {r.note && <span className="ml-auto text-[12px] text-muted">{r.note}</span>}
          </li>
        ))}
      </ol>
      {k.note && <p className="border-t border-line px-4 py-3 text-[11px] leading-snug text-muted">{k.note}</p>}
    </section>
  );
}

// Track guide: the oval, start positions and track records, kept as HTML in
// the CMS (styles in globals.css under .hl-track).
function Track({ event }: { event: EventPage }) {
  return (
    <section className="sheet px-5 py-6 sm:px-8">
      <SectionHead id="track" title={event.track.heading} />
      {event.track.subheading && <p className="-mt-2 mb-5 text-[13px] text-muted">{event.track.subheading}</p>}
      <div className="hl-track" dangerouslySetInnerHTML={{ __html: event.track.html || "" }} />
    </section>
  );
}

const Star = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden className={className}>
    <path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
  </svg>
);

// The carnival's race nights in date order, each with its feature race; run
// nights show the winner, the next one is marked, qualifiers carry a star.
function Schedule({ event }: { event: EventPage }) {
  const c = event.carnival;
  const bonus = event.bonus.show;
  return (
    <section className="sheet px-5 py-6 sm:px-8">
      <SectionHead
        id="schedule"
        title={c.heading}
        aside={bonus && c.rounds.some((r) => r.qualifier) && (
          <span className="meta flex items-center gap-1.5"><Star className="text-amber" /> {event.bonus.title} qualifier</span>
        )}
      />
      {c.note && <p className="-mt-2 mb-5 text-[13px] text-muted">{c.note}</p>}
      <ol className="space-y-3">
        {c.rounds.map((r) => {
          const isNext = c.next === r;
          const d = new Date(`${r.date}T12:00:00Z`);
          const facts = [r.group, r.prizeMoney, r.distance].filter(Boolean).join(" · ");
          const name = r.link ? <Link href={r.link} className="hover:text-blue">{r.raceName}</Link> : r.raceName;
          return (
            <li key={`${r.date}-${r.raceName}`} className={`flex overflow-hidden rounded-[14px] border ${isNext ? "border-navy ring-1 ring-navy" : "border-line"} bg-white`}>
              <div className={`flex w-[92px] shrink-0 flex-col items-center justify-center px-2 py-3 text-center sm:w-[112px] ${r.isFinal ? "bg-amber text-navy" : "bg-navy text-white"}`}>
                <span className="font-ui text-[11px] font-bold uppercase tracking-[0.14em] opacity-85">{r.venue}</span>
                <span className="font-display text-[15px] font-bold uppercase leading-tight">
                  {d.toLocaleDateString("en-AU", { weekday: "short", timeZone: "UTC" })}
                </span>
                <span className="font-display text-[22px] font-bold uppercase leading-none">
                  {d.toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "UTC" })}
                </span>
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-4 py-3">
                {r.sponsor && <p className="font-ui text-[11px] font-bold uppercase tracking-[0.12em] text-muted">{r.sponsor}</p>}
                <h3 className="font-display text-[20px] font-bold uppercase leading-tight text-navy sm:text-[22px]">{name}</h3>
                {facts && <p className="text-[13px] text-[#33363d]">{facts}</p>}
                {r.note && <p className="text-[12px] text-muted">{r.note}</p>}
                {r.winner && (
                  <p className="mt-1 text-[13px]">
                    <span className="font-bold text-[#1E7B45]">Won by {r.winner}</span>
                    {(r.winnerDriver || r.winnerTrainer) && (
                      <span className="text-muted"> · {[r.winnerDriver && `d: ${r.winnerDriver}`, r.winnerTrainer && `t: ${r.winnerTrainer}`].filter(Boolean).join(", ")}</span>
                    )}
                    {r.storyUrl && <a href={r.storyUrl} className="ml-2 font-bold text-navy hover:text-blue">Story</a>}
                    {r.replayUrl && <a href={r.replayUrl} target="_blank" rel="noopener noreferrer" className="ml-2 font-bold text-navy hover:text-blue">Replay</a>}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-end justify-center gap-1.5 px-4 py-3 text-right">
                {isNext && <span className="rounded-full bg-navy px-2.5 py-1 font-ui text-[10px] font-bold uppercase tracking-[0.14em] text-white">Next</span>}
                {r.isFinal && <span className="rounded-full bg-amber px-2.5 py-1 font-ui text-[10px] font-bold uppercase tracking-[0.14em] text-navy">Final</span>}
                {bonus && r.qualifier && (
                  <span className="flex items-center gap-2">
                    {r.leg && <span className="font-ui text-[10px] font-bold uppercase tracking-[0.14em] text-muted">Leg {r.leg}</span>}
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-navy text-amber" title={`${event.bonus.title} qualifier`}>
                      <Star className="h-[18px] w-[18px]" />
                      <span className="sr-only">{event.bonus.title} qualifier</span>
                    </span>
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {/* With a bonus the lead-in shows as leg 1 in the Qualifying legs widget instead. */}
      {c.leadIns.length > 0 && !bonus && (
        <ul className="mt-4 space-y-1 border-t border-line pt-3 text-[13px] text-[#33363d]">
          {c.leadIns.map((r) => (
            <li key={`${r.date}-${r.raceName}`} className="flex flex-wrap items-center gap-x-2">
              {bonus && r.qualifier && <Star className="text-amber" />}
              <span className="font-bold text-navy">Lead-in qualifier:</span>
              <span>
                {[r.sponsor, r.raceName].filter(Boolean).join(" ")}, {r.venue}, {dayMonth(r.date)} {r.date.slice(0, 4)}
                {r.winner && <> · <b className="text-[#1E7B45]">won by {r.winner}</b></>}
              </span>
              {r.storyUrl && <a href={r.storyUrl} className="font-bold text-navy hover:text-blue">Story</a>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const squash = (t: string) => t.toLowerCase().replace(/[^a-z0-9$]/g, "");

// The carnival bonus: what it is, how to win it, and who is still alive.
function BonusPanel({ event }: { event: EventPage }) {
  const b = event.bonus;
  const needed = Number(/\b(\d+|two|three|four|five|six)\b(?= of the)/i.exec(b.rules || "")?.[1]
    ?.replace(/two/i, "2").replace(/three/i, "3").replace(/four/i, "4").replace(/five/i, "5").replace(/six/i, "6")) || 0;
  return (
    <section id="bonus" className="sheet scroll-mt-6" aria-labelledby="event-bonus">
      <div className="bg-navy px-4 py-4 text-white">
        {b.label && <p className="font-ui text-[10px] font-bold uppercase tracking-[0.18em] text-amber">{b.label}</p>}
        <h2 id="event-bonus" className="font-display text-[26px] font-bold uppercase leading-none">{b.title}</h2>
        {b.amount && !squash(b.title).includes(squash(b.amount)) && <p className="font-display mt-1 text-[40px] font-bold leading-none text-amber">{b.amount}</p>}
      </div>
      {b.rules && <p className="whitespace-pre-line border-b border-line px-4 py-3 text-[13px] leading-relaxed text-[#33363d]">{b.rules}</p>}
      {b.contenders.length > 0 && (
        <>
          <p className="font-ui px-4 pt-3 text-[10px] font-bold uppercase tracking-[0.14em] text-muted">Still in the hunt</p>
          <ol className="text-[13px]">
            {b.contenders.map((h) => (
              <li key={h.horse} className={`border-b border-line px-4 py-2.5 last:border-0 ${h.status === "out" ? "opacity-55" : ""}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold text-ink">{h.horse}</span>
                  <span className="flex shrink-0 items-center gap-0.5 text-amber" aria-label={`${h.wins} qualifying wins${needed ? ` of ${needed}` : ""}`}>
                    {Array.from({ length: Math.max(needed, h.wins) }, (_, i) => (
                      <Star key={i} className={i < h.wins ? "" : "text-line"} />
                    ))}
                  </span>
                </div>
                {(h.racesWon || h.trainer || h.driver) && (
                  <p className="mt-0.5 text-[12px] text-muted">
                    {[h.racesWon, h.trainer && `t: ${h.trainer}`, h.driver && `d: ${h.driver}`].filter(Boolean).join(" · ")}
                    {h.status === "won" && <b className="ml-1 text-[#1E7B45]">Bonus won</b>}
                    {h.status === "out" && <b className="ml-1">Out of the running</b>}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
      {b.image && <Img image={b.image} className="h-auto w-full border-t border-line" sizes="340px" />}
      {b.note && <p className="border-t border-line px-4 py-3 text-[11px] leading-snug text-muted">{b.note}</p>}
    </section>
  );
}

// Every qualifying leg in order, lead-in included: the winner once run, the
// next one marked, then the final.
function Legs({ event }: { event: EventPage }) {
  const c = event.carnival;
  const row = (r: (typeof c.legs)[number], badge: React.ReactNode, final = false) => (
    <li key={`${r.date}-${r.raceName}`} className="flex gap-3 border-b border-line px-4 py-2.5 last:border-0">
      {badge}
      <div className="min-w-0 text-[13px]">
        <p className="font-semibold leading-snug text-ink">{[r.sponsor, r.raceName].filter(Boolean).join(" ")}</p>
        <p className="text-[12px] text-muted">{r.venue} · {dayMonth(r.date)} {r.date.slice(0, 4)}</p>
        {r.winner ? (
          <p className="mt-0.5">
            <b className="text-[#1E7B45]">1st {r.winner}</b>
            {(r.winnerTrainer || r.winnerDriver) && (
              <span className="text-[12px] text-muted"> · {[r.winnerTrainer && `t: ${r.winnerTrainer}`, r.winnerDriver && `d: ${r.winnerDriver}`].filter(Boolean).join(", ")}</span>
            )}
            {r.storyUrl && <a href={r.storyUrl} className="ml-2 font-bold text-navy hover:text-blue">Story</a>}
          </p>
        ) : (
          c.next === r && <p className="mt-0.5 font-ui text-[10px] font-bold uppercase tracking-[0.14em] text-navy">Next</p>
        )}
        {final && !r.winner && <p className="mt-0.5 text-[12px] text-muted">Bonus decider</p>}
      </div>
    </li>
  );
  const disc = (text: React.ReactNode, cls: string) => (
    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full font-display text-[15px] font-bold ${cls}`}>{text}</span>
  );
  return (
    <section id="legs" className="sheet scroll-mt-6" aria-labelledby="event-legs">
      <div className="border-b border-line px-4 py-3">
        <h2 id="event-legs" className="font-display text-[20px] font-bold uppercase leading-none text-navy">Qualifying legs</h2>
        <p className="mt-1 text-[12px] text-muted">{c.legs.filter((r) => r.winner).length} of {c.legs.length} run</p>
      </div>
      <ol>
        {c.legs.map((r) => row(r, disc(r.leg, r.winner ? "bg-[#1E7B45] text-white" : "border border-line text-navy")))}
        {c.final && row(c.final, disc(<Star className="h-[16px] w-[16px]" />, "bg-amber text-navy"), true)}
      </ol>
    </section>
  );
}

// Extra titled sections a carnival needs (Regional Showdown, a driver's medal…).
function Extras({ event }: { event: EventPage }) {
  return (
    <>
      {event.extras.rows.map((b) => (
        <section key={b.id} className="sheet px-5 py-6 sm:px-8">
          <SectionHead id={b.id} title={b.heading} />
          <div className={`grid gap-8 ${b.image ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:items-start" : ""}`}>
            <div className="text-[15px] leading-[1.7] text-[#33363d] [&_a]:text-navy [&_a]:underline [&_p]:mb-4 [&_p:last-child]:mb-0 [&_h3]:font-headline [&_h3]:mb-2 [&_h3]:mt-7 [&_h3:first-child]:mt-0 [&_h3]:text-[21px] [&_h3]:font-bold [&_h3]:text-navy [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:mb-1.5 [&_strong]:text-ink" dangerouslySetInnerHTML={{ __html: b.html || "" }} />
            {b.image && <Img image={b.image} className="h-auto w-full" sizes="(max-width: 1024px) 100vw, 600px" />}
          </div>
        </section>
      ))}
    </>
  );
}

function Associates({ event }: { event: EventPage }) {
  return (
    <section className="sheet px-5 py-6 sm:px-8">
      <SectionHead id="associates" title={event.associates.heading} />
      <div className="grid grid-cols-1 gap-px border border-line bg-line sm:grid-cols-3">
        {event.associates.rows.map((a) => {
          const logo = a.logo ? <Img image={a.logo} className="mx-auto h-[90px] w-auto max-w-full object-contain" /> : <span className="font-bold text-navy">{a.name}</span>;
          return (
            <div key={a.name} className="grid place-items-center bg-white px-6 py-5">
              {a.url ? (
                <a href={a.url} target="_blank" rel="noopener noreferrer" aria-label={a.name}>
                  {logo}
                </a>
              ) : (
                logo
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function EventView({ event, odds }: { event: EventPage; odds: EventOdds | null }) {
  const showOdds = event.odds.show && !!odds?.runners.length;
  const aside = showOdds || event.rankings.show || event.social.show;
  // The bonus sits beside the race nights on a carnival, else beside the news.
  const bonusBySchedule = event.bonus.show && event.carnival.show;
  const bonusInAside = event.bonus.show && !bonusBySchedule;
  return (
    <>
      <Hero event={event} />
      <NavBand event={event} />
      <div className="wrap my-7 space-y-7">
        {event.carnival.show && (
          <div className={`grid gap-7 ${bonusBySchedule ? "lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start" : ""}`}>
            <Schedule event={event} />
            {bonusBySchedule && (
              <div className="space-y-7">
                <BonusPanel event={event} />
                {event.carnival.legs.length > 0 && <Legs event={event} />}
              </div>
            )}
          </div>
        )}
        {(event.news.show || aside || bonusInAside) && (
          <div className={`grid gap-7 ${aside || bonusInAside ? "lg:grid-cols-[minmax(0,1fr)_340px]" : ""}`}>
            {event.news.show && (
              <section className="sheet px-5 py-6 sm:px-8">
                <SectionHead
                  id="news"
                  title={event.news.title}
                  aside={
                    event.news.moreUrl && (
                      <Link href={event.news.moreUrl} className="font-ui text-[12px] font-bold uppercase tracking-[0.1em] text-navy hover:text-blue">
                        All news →
                      </Link>
                    )
                  }
                />
                <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
                  {event.news.articles.map((a) => (
                    <ArticleTile key={a.id} article={a} />
                  ))}
                </div>
              </section>
            )}
            {(aside || bonusInAside) && (
              // Beside the news on wide screens the column takes the news'
              // height: the odds sit at the top and the social feed fills
              // (and scrolls within) the rest, so neither side leaves a gap.
              <div className={`relative min-w-0 ${event.news.show ? "" : "lg:col-start-2"}`}>
                {/* With the social feed the column is pinned to the news' height and the
                    feed scrolls; without it the panels stretch to the bottom of the news. */}
                <aside className={`flex h-full flex-col gap-7 ${event.news.show && event.social.show ? "lg:absolute lg:inset-0" : ""}`}>
                  {bonusInAside && (
                    <div className="shrink-0">
                      <BonusPanel event={event} />
                    </div>
                  )}
                  {showOdds && (
                    <div className={event.social.show ? "shrink-0" : "flex-1"}>
                      <OddsPanel title={event.odds.title} odds={odds!} />
                    </div>
                  )}
                  {/* The TAB market replaces the rankings once it has prices. */}
                  {event.rankings.show && !showOdds && (
                    <div className="shrink-0">
                      <RankingsPanel event={event} />
                    </div>
                  )}
                  {event.social.show && <SocialPanel event={event} />}
                </aside>
              </div>
            )}
          </div>
        )}
        {event.results.show && <Results event={event} />}
        {event.about.show && <About event={event} />}
        {event.extras.show && <Extras event={event} />}
        {event.slotHolders.show && <SlotHolders event={event} />}
        {event.associates.show && <Associates event={event} />}
        {event.track.show && <Track event={event} />}
      </div>
    </>
  );
}
