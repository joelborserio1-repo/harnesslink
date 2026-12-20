"use client";

import { useEffect, useState } from "react";
import type { PollData } from "@/lib/poll";

type Results = { open: boolean; total: number; options: { key: string; votes: number; pct: number }[] };

const COND = "font-['Barlow_Condensed',sans-serif]";
const BODY = "font-['Barlow',sans-serif]";

// A reader poll at the top of a story (the story's Poll section in Strapi).
// Readers vote once per browser; results show after voting, or once it closes.
export default function ArticlePoll({ id, storageKey, poll }: { id: string; storageKey: string; poll: PollData }) {
  const [results, setResults] = useState<Results | null>(null);
  const [mine, setMine] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let voted: string | null = null;
    try {
      voted = localStorage.getItem(storageKey);
    } catch {
      /* storage blocked */
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage only exists after load
    if (voted) setMine(voted);
    if (voted || !poll.open) {
      fetch(`/api/poll/${id}/`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((r: Results | null) => r && setResults(r))
        .catch(() => {});
    }
  }, [id, storageKey, poll.open]);

  async function vote(key: string) {
    setBusy(true);
    setMessage("");
    const res = await fetch(`/api/poll/${id}/`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ choice: key }) }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (!res?.ok || !data?.options) {
      setMessage(data?.error?.message || "Sorry, your vote didn't go through. Please try again.");
      return;
    }
    try {
      localStorage.setItem(storageKey, key);
    } catch {
      /* storage blocked */
    }
    setMine(key);
    setResults(data);
  }

  const showing = !!results && (!!mine || !results.open || !poll.open);
  const lead = showing ? Math.max(...results!.options.map((o) => o.votes)) : 0;

  return (
    <section aria-label="Reader poll" className={`not-prose mb-8 rounded-[18px] bg-navy p-4 text-white sm:p-5 ${BODY}`}>
      {poll.kicker && <div className="mb-2 text-[12px] font-bold uppercase tracking-[0.14em] text-amber">{poll.kicker}</div>}
      <h2 className={`${COND} mb-4 text-[24px] font-extrabold uppercase leading-[1.05] text-white sm:text-[30px]`}>{poll.question}</h2>

      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {poll.options.map((o) => {
          const r = results?.options.find((x) => x.key === o.key);
          const isLead = showing && !!r && r.votes === lead && lead > 0;
          return (
            <div key={o.key} className={`flex flex-col overflow-hidden rounded-[14px] border-[3px] bg-white text-ink ${mine === o.key ? "border-amber" : "border-transparent"}`}>
              {o.photo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={o.photo} alt={o.label} className="block aspect-[3/2] w-full object-cover" style={o.photoPosition ? { objectPosition: o.photoPosition } : undefined} />
              )}
              <div className="flex flex-col gap-2 p-2.5 sm:p-3.5">
                <div className={`${COND} text-[18px] font-extrabold uppercase leading-none text-navy sm:text-[22px]`}>{o.label}</div>
                {o.line && <div className="text-[12px] font-medium leading-snug text-muted sm:text-[14px]">{o.line}</div>}
                {showing && r ? (
                  <div>
                    <div className="h-3 overflow-hidden rounded-full bg-[#e6eaf1]">
                      <div className={`h-full rounded-full transition-[width] duration-700 ${isLead ? "bg-amber" : "bg-[#9aa6ba]"}`} style={{ width: `${r.pct}%` }} />
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between">
                      <span className={`${COND} text-[22px] font-extrabold text-navy sm:text-[26px]`}>{r.pct}%</span>
                      <span className="text-[12px] text-muted sm:text-[13px]">
                        {r.votes.toLocaleString("en-AU")} {r.votes === 1 ? "vote" : "votes"}
                      </span>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy || !poll.open}
                    onClick={() => vote(o.key)}
                    aria-label={`Vote ${o.label}`}
                    className="w-full whitespace-nowrap rounded-full bg-amber px-4 py-3 text-[15px] font-bold uppercase tracking-[0.06em] text-navy hover:brightness-110 disabled:opacity-60"
                  >
                    Vote
                  </button>
                )}
              </div>
              {o.stats.length > 0 && (
                <dl className="grid flex-1 gap-2 border-t border-[#e6eaf1] bg-[#f7f8fb] p-2.5 sm:p-3.5">
                  {o.stats.map((s, i) => (
                    <div key={i}>
                      {s.label && <dt className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-muted sm:text-[11px]">{s.label}</dt>}
                      <dd className="text-[12.5px] font-semibold leading-snug text-navy sm:text-[14px]">{s.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          );
        })}
      </div>

      <p aria-live="polite" className="mt-3 min-h-[1.4em] text-[14px] text-white/80">
        {message ||
          (showing
            ? mine
              ? `Thanks for voting. ${results!.total.toLocaleString("en-AU")} ${results!.total === 1 ? "vote" : "votes"} so far.`
              : `Voting has closed. ${results!.total.toLocaleString("en-AU")} votes.`
            : "")}
      </p>

      {poll.headToHead.length > 0 && (
        <div className="mt-3 rounded-[14px] bg-navy-deep p-3.5 sm:p-4">
          {poll.headToHeadTitle && (
            <div className={`${COND} mb-2.5 text-[20px] font-extrabold uppercase leading-tight`}>
              {poll.headToHeadTitle}
              {poll.headToHeadResult && <span className="text-amber"> {poll.headToHeadResult}</span>}
            </div>
          )}
          <ol className="grid gap-2">
            {poll.headToHead.map((h, i) => (
              <li key={i} className="grid grid-cols-[28px_1fr] items-start gap-2.5 text-[13px] leading-snug text-white/85 sm:text-[14px]">
                <span className={`${COND} grid h-7 w-7 place-items-center rounded-lg bg-amber text-[15px] font-extrabold text-navy`}>{i + 1}</span>
                <span>
                  {h.race && <b className="font-bold text-white">{h.race}</b>}
                  {h.race ? ": " : ""}
                  {h.detail}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
