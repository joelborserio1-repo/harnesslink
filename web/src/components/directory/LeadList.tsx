"use client";

import { useState } from "react";
import type { MyLead } from "@/lib/listings";

const when = (iso: string) => new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

// Enquiries on a lister's dashboard: newest first, ticked off once answered.
export default function LeadList({ listingId, name, leads: initial }: { listingId: string; name: string; leads: MyLead[] }) {
  const [leads, setLeads] = useState(initial);
  const toggle = async (x: MyLead) => {
    const answered = !x.answered;
    const set = (v: boolean) => setLeads((all) => all.map((y) => (y.id === x.id ? { ...y, answered: v } : y)));
    set(answered);
    const res = await fetch(`/api/account/listings/${listingId}/leads/${x.id}/`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answered }) }).catch(() => null);
    if (!res?.ok) set(!answered);
  };
  return (
    <ul className="divide-y divide-line">
      {leads.map((x) => (
        <li key={x.id} className="py-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <b className="text-[16.5px] text-navy">{x.name}{!x.answered && <span className="ml-2 rounded-full bg-[#FBF3E0] px-2 py-0.5 text-[12.5px] text-[#6B4E00]">New</span>}</b>
            <span className="text-[14px] text-[#5B6B85]">{when(x.at)}</span>
          </div>
          <p className="mt-1 max-w-[75ch] whitespace-pre-line text-[15.5px] text-[#33415A]">{x.message}</p>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14.5px] font-semibold">
            <a href={`mailto:${x.email}?subject=${encodeURIComponent(`Your enquiry about ${name}`)}`} className="text-blue hover:underline">Reply to {x.email}</a>
            {x.phone && <a href={`tel:${x.phone.replace(/[^\d+]/g, "")}`} className="text-blue hover:underline">Call {x.phone}</a>}
            <button type="button" onClick={() => toggle(x)} className="text-[#5B6B85] hover:text-navy hover:underline">{x.answered ? "Mark as new" : "Mark as answered"}</button>
          </p>
        </li>
      ))}
    </ul>
  );
}
