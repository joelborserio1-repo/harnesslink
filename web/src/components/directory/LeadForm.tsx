"use client";

import { useState } from "react";
import { rememberMe } from "@/lib/my-details";

// "Send an enquiry" on a listing. The CMS keeps it and emails the business.
export default function LeadForm({ listing, placeholder, reachable }: { listing: { id: number; name: string }; placeholder: string; reachable: boolean }) {
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const [error, setError] = useState("");
  const field = "h-11 w-full min-w-0 rounded-[10px] border border-line bg-white px-3 text-[15px] text-ink outline-none placeholder:text-[#6B7892] focus:border-navy";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    setState("loading");
    setError("");
    const res = await fetch("/api/directory-lead/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...f, listing_id: listing.id }),
    }).catch(() => null);
    if (res?.ok) {
      rememberMe({ name: f.name, email: f.email });
      return setState("done");
    }
    const d = await res?.json().catch(() => null);
    setError(typeof d?.error === "string" ? d.error : "That didn't go through. Please try again.");
    setState("idle");
  }

  if (state === "done") {
    return <p role="status" className="rounded-[12px] bg-[#EEF6F0] px-4 py-3 text-[15px] font-semibold text-[#14532D]">{reachable ? "Sent. They'll reply to you directly." : "Sent. We'll pass it on."}</p>;
  }
  return (
    <form onSubmit={submit} className="grid gap-2.5">
      <input name="name" required maxLength={120} autoComplete="name" placeholder="Your name" aria-label="Your name" className={field} />
      <input name="email" type="email" required maxLength={200} autoComplete="email" placeholder="Email address" aria-label="Email address" className={field} />
      <input name="phone" type="tel" maxLength={60} autoComplete="tel" placeholder="Phone (optional)" aria-label="Phone (optional)" className={field} />
      <textarea name="message" rows={4} required minLength={5} maxLength={3000} placeholder={placeholder} aria-label="Your message" className={`${field} h-auto py-2.5`} />
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <button disabled={state === "loading"} className="h-11 rounded-full bg-navy px-6 text-[15px] font-semibold text-white hover:bg-blue disabled:opacity-60">{state === "loading" ? "Sending…" : "Send enquiry"}</button>
      {error && <p role="alert" className="text-[14px] text-red">{error}</p>}
    </form>
  );
}
