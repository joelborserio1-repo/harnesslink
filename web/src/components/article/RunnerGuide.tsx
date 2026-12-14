import { Silk } from "@/components/analysis/SpeedMap";
import { IconFact, Price, RaceHeader, Runner, dateLong, lines, localTime, money, paras, raceName, type KitFact } from "@/components/article/raceKit";
import Icon from "@/components/racing/icons";
import type { RunnerGuide as Guide, RunnerCard } from "@/lib/api";

// Runner guide under a story: the race, links to each runner, then a card per
// runner with its people, record, the case for and against, and our comment.
// Same look as the racing pages (components/article/raceKit.tsx). Edited in
// Strapi under the story's Runner guide; facts filled from the racing data.

const WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];

const anchor = (c: RunnerCard) =>
  c.horse
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-+)|(-+$)/g, "") || `runner-${c.no}`;

function barrierWords(b: string | null) {
  if (!b) return null;
  // RISE barriers: "Fr4" front row 4, "Sr1" second row 1; "Sr-" not yet drawn.
  const rise = b.match(/^(Fr|Sr)(\d+)$/i);
  if (rise) {
    const n = Number(rise[2]);
    return `${rise[1].toLowerCase() === "fr" ? "Barrier" : "Second row"} ${WORDS[n] || n}`;
  }
  if (/^(Fr|Sr)-$/i.test(b)) return null;
  const n = Number(b);
  return Number.isInteger(n) && WORDS[n] ? `Barrier ${WORDS[n]}` : `Barrier ${b}`;
}

function Silks({ c, size, alt }: { c: RunnerCard; size: number; alt: string }) {
  if (c.silksImage) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={c.silksImage} alt={alt} width={size} height={size} loading="lazy" className="object-contain" style={{ width: size, height: size }} />;
  }
  if (!c.silk && !c.colours) return null;
  return <Silk path={c.silk} colours={c.colours} alt={alt} size={size} />;
}

function Header({ guide }: { guide: Guide }) {
  const race = guide.race;
  const runners = race?.runners || guide.cards.length;
  const facts = [
    race?.distance && { icon: "ruler", title: "Distance", text: `${race.distance}m` },
    race?.stakes && { icon: "coins", title: "Prize money", text: money(race.stakes) },
    runners && { icon: "users", title: "Field", text: `${runners} runners` },
  ].filter(Boolean) as KitFact[];
  return (
    <>
      <RaceHeader
        kicker={[race?.venue, race?.no ? `Race ${race.no}` : null, dateLong(race?.date)].filter(Boolean).join(" · ")}
        time={localTime(race?.startTime, race?.timezone)}
        title={guide.heading || raceName(race?.name) || "Runner by runner"}
        intro={guide.intro}
        facts={facts}
      />
      <nav className="mt-4" aria-label="Jump to a runner">
        <p className="text-[14.5px] font-semibold text-muted">Jump to a runner</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {guide.cards.map((c, i) => (
            <li key={`${anchor(c)}-${i}`}>
              <a href={`#${anchor(c)}`} className="flex h-10 items-center gap-2 rounded-[10px] border border-line bg-white pl-2 pr-3 text-[14.5px] font-semibold text-navy hover:border-navy">
                <Silks c={c} size={20} alt="" />
                <Runner no={c.no} horse={c.horse} />
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

function Case({ icon, label, children }: { icon: "plus" | "minus"; label: string; children: string }) {
  const tone = icon === "plus" ? "bg-navy text-white" : "border-[1.5px] border-navy bg-white text-navy";
  return (
    <div className="flex gap-3">
      <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${tone}`}>
        <Icon name={icon} size={14} />
      </span>
      <div>
        <h4 className="text-[15px] font-bold leading-snug text-navy">{label}</h4>
        <p className="mt-0.5 text-[16px] leading-relaxed">{children}</p>
      </div>
    </div>
  );
}

function Card({ c }: { c: RunnerCard }) {
  const ageSex = c.ageSex ? c.ageSex.charAt(0).toUpperCase() + c.ageSex.slice(1) : null;
  const small = [ageSex, barrierWords(c.barrier)].filter(Boolean).join(" · ");
  const record = [
    ["Career", c.career],
    ["Last start", c.lastStart],
    ["Last 5", c.formFigures],
    ["This race", c.raceHistory],
  ].filter(([, v]) => v) as [string, string][];
  const comment = paras(c.comment);
  return (
    <article className="scroll-mt-[90px] overflow-hidden rounded-[14px] border border-line bg-white" id={anchor(c)}>
      <header className="flex items-center gap-3.5 p-4 sm:px-5">
        {(c.silksImage || c.silk || c.colours) && (
          <span className="grid h-[64px] w-[58px] shrink-0 place-items-center rounded-[10px] bg-[#F3F5F9]">
            <Silks c={c} size={44} alt={c.slotHolder ? `${c.slotHolder} slot silks` : `${c.horse} silks`} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[27px] font-bold uppercase leading-[1.05] text-navy">
            <Runner no={c.no} horse={c.horse} />
          </h3>
          {small && <p className="mt-1 text-[14.5px] text-muted">{small}</p>}
        </div>
        {c.odds && <Price label="TAB win">{c.odds}</Price>}
      </header>

      {(c.driver || c.trainer || c.slotHolder) && (
        <p className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line px-4 py-3 text-[15px] font-semibold text-[#33415A] sm:px-5">
          {c.driver && <IconFact icon="helmet" label="Driver">{c.driver}</IconFact>}
          {c.trainer && <IconFact icon="stable" label="Trainer">{c.trainer}</IconFact>}
          {c.slotHolder && <IconFact icon="flag" label="Slot">{c.slotHolder} slot</IconFact>}
        </p>
      )}

      {record.length > 0 && (
        <dl className="hl-facts border-t border-line bg-[#F7F9FC] px-4 py-3.5 sm:px-5">
          {record.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[13px] text-muted">{k}</dt>
              <dd className="mt-0.5 text-[15px] font-semibold leading-snug">{v}</dd>
            </div>
          ))}
        </dl>
      )}

      {c.lastFive.length > 0 && (
        <details className="hl-more border-t border-line px-4 sm:px-5">
          <summary>Last {c.lastFive.length === 1 ? "start" : `${c.lastFive.length} starts`}</summary>
          <ol className="pb-3">
            {c.lastFive.map((l, i) => (
              <li key={i} className="border-t border-line py-2 text-[14px] leading-snug text-[#33415A]">{l}</li>
            ))}
          </ol>
        </details>
      )}

      {(c.forCase || c.againstCase) && (
        <div className="space-y-4 border-t border-line px-4 py-4 sm:px-5">
          {c.forCase && <Case icon="plus" label="For">{c.forCase}</Case>}
          {c.againstCase && <Case icon="minus" label="Against">{c.againstCase}</Case>}
        </div>
      )}

      {comment.length > 0 && (
        <div className="border-t border-line bg-[#F7F9FC] px-4 py-4 sm:px-5">
          <h4 className="text-[15px] font-bold text-accent">HL comment</h4>
          <div className="mt-1 space-y-3 text-[16.5px] leading-relaxed">
            {comment.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}

export default function RunnerGuide({ guide }: { guide: Guide }) {
  const emg = paras(guide.emergencies);
  const notes = lines(guide.footnote);
  return (
    <section className="hl-kit mt-9" id="runner-guide" aria-label={`${guide.heading || guide.race?.name || "Race"} runner guide`}>
      <Header guide={guide} />
      <div className="mt-6 space-y-4">
        {guide.cards.map((c, i) => (
          <Card key={`${anchor(c)}-${i}`} c={c} />
        ))}
      </div>
      {emg.length > 0 && (
        <aside className="mt-4 rounded-[14px] border border-line bg-[#F7F9FC] p-4 sm:p-5">
          <h3 className="font-display text-[22px] font-bold uppercase leading-tight text-navy">Emergencies</h3>
          <div className="mt-1.5 space-y-3 text-[16px] leading-relaxed">
            {emg.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </aside>
      )}
      {notes.length > 0 && (
        <div className="mt-6 space-y-2 border-t border-line pt-4 text-[14.5px] leading-relaxed text-muted">
          {notes.map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </div>
      )}
    </section>
  );
}
