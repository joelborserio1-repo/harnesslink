import { Silk } from "@/components/analysis/SpeedMap";
import { IconFact, KitHeading, Price, RaceHeader, Runner, dateLong, lines, localTime, money, paras, raceName, type KitFact } from "@/components/article/raceKit";
import type { MapLane, MapRunner, RaceMapData } from "@/lib/api";
import { silkUrl } from "@/lib/analysis";
import { coatDefs, coatFor, posName, rigSvg } from "@/lib/race-map-art";
import BarrierSpeed from "@/components/article/BarrierSpeed";
import YourMap from "@/components/article/YourMap";
import { parseSilk, silkDataUrl } from "@/lib/silks";

// A Harnesslink race map under a story: navy race header, the expected map (each
// runner in its settling position, leader on the right), runner by runner, an
// optional alternative map, the field at a glance. Same look as the racing
// pages (components/article/raceKit.tsx). Edited in Strapi under the story's Race
// map; filled from TAB.

type Placed = { r: MapRunner; lane: "rail" | "outside"; pos: number };

function placements(runners: MapRunner[], alt: boolean): Placed[] {
  const out: Placed[] = [];
  const taken = new Set<string>();
  for (const r of runners) {
    if (r.scratched) continue;
    const lane: MapLane | null = alt ? r.altLane || r.lane : r.lane;
    const pos = alt ? (r.altLane ? r.altPosition : r.altPosition || r.position) : r.position;
    if ((lane !== "rail" && lane !== "outside") || !pos) continue;
    const k = `${lane}:${pos}`;
    if (taken.has(k)) continue; // two horses in one spot: the first keeps it
    taken.add(k);
    out.push({ r, lane, pos });
  }
  return out;
}

const settleOf = (r: MapRunner, p: Placed | undefined) => r.settle || (p ? posName(p.lane, p.pos) : null);
function dateShort(d?: string) {
  if (!d) return null;
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).replace(",", "");
}
function stakesShort(n?: number | null) {
  if (!n) return null;
  if (n >= 1_000_000) return `$${Number((n / 1_000_000).toFixed(2))}m`;
  if (n >= 1000) return `$${Math.round(n / 1000)}k`;
  return `$${n}`;
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function silksOf(r: MapRunner): [string, string] {
  const spec = parseSilk(r.colours);
  return [r.silkMain || spec?.body || "#1d6fd8", r.silkTrim || spec?.second || "#ffffff"];
}

// The horse, sulky and driver, with the name tag under it.
function horseHtml(r: MapRunner) {
  const spec = parseSilk(r.colours);
  const [s1, s2] = silksOf(r);
  const no = r.no || 0;
  const jacket = { sleeve: spec && spec.sleeves !== spec.body ? spec.sleeves : null, spotted: /spots|diamonds|check|stars/.test(spec?.pattern || "") };
  return (
    rigSvg(coatFor(r.horse, r.coat), s1, s2, ((no || 1) * 0.37) % 1, jacket) +
    `<span class="tag">${no ? `<span class="sc" aria-hidden="true"><span>${no}</span></span>` : ""}${tagSilk(r)}<span class="name">${esc(r.horse)}</span></span>`
  );
}

// The runner's TAB silks in its name tag; TAB drops the images a few days after
// a meeting, so the object falls back to silks drawn from TAB's colours.
function tagSilk(r: MapRunner) {
  const drawn = silkDataUrl(r.colours);
  const tab = silkUrl(r.silk);
  const img = drawn ? `<img class="tag-silk" src="${drawn}" alt="">` : "";
  if (tab) return `<object class="tag-silk" data="${esc(tab)}" type="image/png" aria-hidden="true">${img}</object>`;
  return img;
}

const BOARD = `<div class="board"><img class="mark" src="/racemap/mark.png" alt=""><img class="word" src="/racemap/word.png" alt="Harnesslink"></div>`;
const BOARDS = `${BOARD}<div class="board wide"><span class="tag-line">Race maps by <em>Harnesslink</em></span></div>${BOARD}`;
const HEADS = ["Lead", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th"];

// The blue header over a map: race, meeting, distance, field and stake.
function bandHtml(data: RaceMapData, label: string, count: number) {
  const race: NonNullable<RaceMapData["race"]> = data.race || {};
  const group = data.heading && !/\bgr(oup)?\s*\d/i.test(data.heading) ? race.name?.match(/\bgr(?:oup)?\s*([123])\b/i)?.[1] : null;
  const when = [race.venue, dateShort(race.date), localTime(race.startTime, race.timezone)].filter(Boolean).join(" | ");
  const meta = [
    race.distance ? `<div><b>${race.distance}m</b>${race.start ? `${race.start} start` : "distance"}</div>` : "",
    `<div><b>${race.runners || count}</b>runners</div>`,
    race.stakes ? `<div><b>${stakesShort(race.stakes)}</b>${esc(race.className || "stake")}</div>` : "",
  ].join("");
  return (
    `<header class="band"><img class="logo" src="/racemap/logo.jpg" alt="Harnesslink">` +
    `<div class="title"><h3><small>${esc(label)}${when ? ` | ${esc(when)}` : ""}</small><span class="race">${race.no ? `R${race.no} ` : ""}${esc(data.heading?.replace(/\s*race map$/i, "") || raceName(race.name))}${group ? ` (Gr${group})` : ""}</span></h3></div>` +
    `<div class="meta">${meta}</div></header>`
  );
}

function mapHtml(data: RaceMapData, label: string, placed: Placed[]) {
  const cols = Math.max(4, ...placed.map((p) => p.pos));
  const at = (lane: "rail" | "outside", c: number) => placed.find((p) => p.lane === lane && p.pos === c);
  const laneHtml = (lane: "rail" | "outside", text: string) => {
    let h = `<div class="lane"><span class="lane-label">${text}</span>`;
    for (let c = cols; c >= 1; c--) {
      const p = at(lane, c);
      const name = posName(lane, c);
      if (!p) {
        h += `<div class="slot"><span class="pos">${name}</span></div>`;
        continue;
      }
      const r = p.r;
      h +=
        `<div class="slot filled"><span class="pos">${name}</span><div class="horse" data-map-runner="${r.no || ""}" role="img" aria-label="${r.no || ""} ${esc(r.horse)}, ${esc(settleOf(r, p) || name)}">` +
        horseHtml(r) +
        `</div></div>`;
    }
    return h + `</div>`;
  };
  return (
    bandHtml(data, label, placed.length) +
    `<div class="track-wrap"><div class="track" style="--cols:${cols}">` +
    `<div class="infield" aria-hidden="true">${BOARDS}</div>` +
    `<div class="rail" aria-hidden="true"></div><div class="finish" aria-hidden="true"></div>` +
    `<div class="cols-head">${HEADS.slice(0, cols)
      .reverse()
      .map((t) => `<span>${t}</span>`)
      .join("")}</div>` +
    laneHtml("rail", "Rail line") +
    laneHtml("outside", "Outside line") +
    `</div></div>`
  );
}

// The track scene: horses, sulkies, rail, finish line and boards. Colours are in
// globals.css under "Race map".
function TheMap({ data, label, placed }: { data: RaceMapData; label: string; placed: Placed[] }) {
  return (
    <>
      <div className="rmap" dangerouslySetInnerHTML={{ __html: mapHtml(data, label, placed) }} />
      <p className="map-cap">Expected settling positions, leader on the right.</p>
    </>
  );
}

// The map readers can change (YourMap.tsx), leader on the left.
function TheirMap({ data, placed }: { data: RaceMapData; placed: Placed[] }) {
  const runners = placed.filter((p) => p.r.no).map((p) => ({ no: p.r.no!, horse: p.r.horse, art: horseHtml(p.r), start: { lane: p.lane, pos: p.pos } }));
  const cols = Math.min(10, Math.max(4, Math.min(runners.length, 8), ...placed.map((p) => p.pos)));
  const [lead, trail] = [1, 2].map((n) => placed.find((p) => p.lane === "rail" && p.pos === n)?.r.horse);
  return (
    <>
      <YourMap id={[data.race?.date, data.race?.venue, data.race?.no].filter(Boolean).join("-").replace(/[^A-Za-z0-9-]+/g, "") || "map"} runners={runners} cols={cols} band={bandHtml(data, "Your map", placed.length)} boards={BOARDS} />
      <p className="map-cap">{lead && trail ? `${lead} leads from ${trail}, with the lead on the left.` : "The lead is on the left."} Drag runners to build your own map; on a phone, swipe the track to see the whole field.</p>
    </>
  );
}

function Comment({ text }: { text: string | null }) {
  return (
    <>
      {paras(text).map((p, i) =>
        p.startsWith(">") ? (
          <blockquote key={i} className="mt-3 border-l-[3px] border-amber pl-3.5 text-[16.5px] leading-relaxed">
            {p.replace(/^>\s*/, "")}
          </blockquote>
        ) : (
          <p key={i} className="mt-3 text-[16.5px] leading-relaxed">
            {p}
          </p>
        )
      )}
    </>
  );
}

function Prose({ text, className = "" }: { text: string | null; className?: string }) {
  const ps = paras(text);
  if (!ps.length) return null;
  return (
    <div className={`max-w-[68ch] space-y-4 text-[17px] leading-relaxed ${className}`}>
      {ps.map((p, i) =>
        p.startsWith("## ") ? (
          <KitHeading key={i} icon="list" className="!mt-8">{p.slice(3)}</KitHeading>
        ) : (
          <p key={i}>{p}</p>
        )
      )}
    </div>
  );
}

// "Label | figure | small print", one record a line.
function Records({ text }: { text: string | null }) {
  const rows = lines(text).map((l) => l.split("|").map((x) => x.trim())).filter((x) => x[0] && x[1]);
  if (!rows.length) return null;
  return (
    <dl className="mt-3 grid grid-cols-2 gap-2">
      {rows.map(([label, figure, small]) => (
        <div key={label} className="rounded-[10px] bg-[#F3F5F9] px-3 py-2">
          <dt className="text-[13px] font-semibold text-muted">{label}</dt>
          <dd className="text-[16px] font-bold leading-tight tabular-nums text-navy">{figure}</dd>
          {small && <dd className="mt-0.5 text-[13.5px] leading-snug text-muted">{small}</dd>}
        </div>
      ))}
    </dl>
  );
}

function RunnerCard({ r, spot }: { r: MapRunner; spot: string | null }) {
  return (
    <li id={r.no ? `map-runner-${r.no}` : undefined} className={`scroll-mt-[90px] rounded-[14px] border border-line bg-white p-4 sm:p-5 ${r.scratched ? "opacity-60" : ""}`}>
      <div className="flex items-start gap-3.5">
        <span className="grid h-[58px] w-[52px] shrink-0 place-items-center rounded-[10px] bg-[#F3F5F9]">
          <Silk path={r.silk} colours={r.colours} alt="" size={38} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[24px] font-bold uppercase leading-[1.05] text-navy">
            <Runner no={r.no} horse={r.horse} />
          </h3>
          {spot && <p className="mt-1 text-[14.5px] font-semibold text-accent">{r.scratched ? "Scratched" : spot}</p>}
        </div>
        {r.odds && !r.scratched && <Price>{r.odds}</Price>}
      </div>
      {(r.barrier || r.driver || r.trainer) && (
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-line pt-3 text-[14.5px] text-[#33415A]">
          {r.driver && <IconFact icon="helmet" label="Driver">{r.driver}</IconFact>}
          {r.trainer && <IconFact icon="stable" label="Trainer">{r.trainer}</IconFact>}
          {r.barrier && <IconFact icon="gate" label="Gate">Gate {r.barrier}</IconFact>}
        </p>
      )}
      {r.profile && <p className="mt-2 text-[14.5px] text-muted">{r.profile}</p>}
      {!r.scratched && <Records text={r.records} />}
      {!r.scratched && <Comment text={r.comment} />}
    </li>
  );
}

export default function RaceMap({ data }: { data: RaceMapData }) {
  const race: NonNullable<RaceMapData["race"]> = data.race || {};
  const expected = placements(data.runners, false);
  const alternative = data.showAlternative ? placements(data.runners, true) : [];
  const where = (r: MapRunner) => expected.find((p) => p.r === r);
  // Runner by runner follows the order of the runners in the editor (drag to
  // reorder there); scratched runners go last.
  const order = [...data.runners].sort((a, b) => (a.scratched ? 1 : 0) - (b.scratched ? 1 : 0));
  const title = data.heading || (race.name ? raceName(race.name) : "Race map");
  const field = [...data.runners].filter((r) => !r.scratched).sort((a, b) => (Number(a.barrier) || a.no || 99) - (Number(b.barrier) || b.no || 99));
  const speeds = field.filter((r) => r.speed && r.no);
  const has = (k: "ageSex" | "rating" | "form" | "career" | "bestMile") => field.some((r) => r[k]);
  const extras = ([["ageSex", "Age"], ["rating", "Rating"], ["form", "Form"], ["career", "Career"], ["bestMile", "Best mile"]] as const).filter(([k]) => has(k));
  const gates = field.some((r) => r.barrier);
  const start = race.start ? `${race.start.charAt(0).toUpperCase()}${race.start.slice(1)}` : null;
  const runners = race.runners || field.length;
  const facts = [
    race.distance && { icon: "ruler", title: "Distance", text: `${race.distance}m` },
    start && { icon: /stand/i.test(start) ? "flag" : "car", title: "Start", text: start },
    runners && { icon: "users", title: "Field", text: `${runners} runners` },
    race.stakes && { icon: "coins", title: "Prize money", text: money(race.stakes) },
    race.className && { icon: "list", title: "Class", text: race.className },
  ].filter(Boolean) as KitFact[];

  return (
    <section className="hl-rmp hl-kit mt-9" id="race-map" aria-label={`${title} race map`}>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs dangerouslySetInnerHTML={{ __html: coatDefs() }} />
      </svg>
      <RaceHeader
        as="div"
        kicker={[race.venue, race.no ? `Race ${race.no}` : null, dateLong(race.date)].filter(Boolean).join(" · ")}
        time={localTime(race.startTime, race.timezone)}
        title={title}
        intro={data.standfirst}
        facts={facts}
      />

      <KitHeading icon="track" className="mt-9">{data.interactive ? "Your race map" : "The expected map"}</KitHeading>
      <Prose text={data.expectedIntro} className="mt-3" />
      {data.interactive ? <TheirMap data={data} placed={expected} /> : <TheMap data={data} label="Expected race map" placed={expected} />}
      <Prose text={data.expectedAfter} className="mt-6" />

      {speeds.length > 1 && (
        <>
          <BarrierSpeed
            kicker={[`${race.no ? `R${race.no} ` : ""}${title.replace(/\s*race map$/i, "")}`, race.start ? `${race.start} start` : null].filter(Boolean).join(" | ")}
            runners={speeds.map((r) => ({ no: r.no!, horse: r.horse, gate: r.barrier || String(r.no), speed: r.speed! }))}
          />
          <Prose text={data.speedAfter} className="mt-6" />
        </>
      )}

      <KitHeading icon="users" className="mt-10">Runner by runner</KitHeading>
      <ol className="hl-cards mt-4">
        {order.map((r, i) => (
          <RunnerCard key={`${r.no}-${i}`} r={r} spot={r.scratched ? "Scratched" : settleOf(r, where(r))} />
        ))}
      </ol>

      {alternative.length > 0 && (
        <>
          <KitHeading icon="track" className="mt-10">The alternative map</KitHeading>
          <Prose text={data.altIntro} className="mt-3" />
          <TheMap data={data} label="Alternative race map" placed={alternative} />
          <Prose text={data.altAfter} className="mt-6" />
        </>
      )}

      <KitHeading icon="list" className="mt-10">The field at a glance</KitHeading>
      <div className="hl-table mt-4">
        <table>
          <thead>
            <tr>
              <th>Horse</th>
              {gates && <th>Gate</th>}
              {extras.map(([k, t]) => (
                <th key={k}>{t}</th>
              ))}
              <th>Driver</th>
              <th>Trainer</th>
              <th>Expected settle</th>
              <th className="is-num">TAB fixed</th>
            </tr>
          </thead>
          <tbody>
            {field.map((r, i) => (
              <tr key={`${r.no}-${i}`}>
                <td>
                  <span className="flex items-center gap-2.5 font-bold text-navy">
                    <Silk path={r.silk} colours={r.colours} alt="" size={24} />
                    <Runner no={r.no} horse={r.horse} />
                  </span>
                </td>
                {gates && <td>{r.barrier || "–"}</td>}
                {extras.map(([k]) => (
                  <td key={k} className="whitespace-nowrap">{r[k] || "–"}</td>
                ))}
                <td>{r.driver || "–"}</td>
                <td>{r.trainer || "–"}</td>
                <td>{settleOf(r, where(r)) || "–"}</td>
                <td className="is-num font-bold text-navy">{r.odds || "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data.footnote && (
        <div className="mt-6 space-y-2 border-t border-line pt-4 text-[14.5px] leading-relaxed text-muted">
          {lines(data.footnote).map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </div>
      )}
    </section>
  );
}
