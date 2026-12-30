"use client";

import { useState } from "react";
import { rememberMe } from "@/lib/my-details";

// "Get listed" / "add details to this listing". Goes to Directory enquiries in
// the CMS admin. `listing` fixes the name when the form sits on a profile.
export default function ListingForm({
  types,
  type,
  listing,
}: {
  types?: { key: string; singular: string }[];
  type?: string; // the category key, preselected or fixed
  listing?: { id: number; name: string; path: string };
}) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const field = "h-11 w-full min-w-0 rounded-[10px] border border-line bg-white px-3 text-[15px] text-ink outline-none placeholder:text-[#6B7892] focus:border-navy";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setState("loading");
    try {
      const res = await fetch("/api/directory-enquiry/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...f,
          listing_type: f.listing_type || type || "",
          listing_id: listing?.id,
          message: [listing && `About the listing: ${listing.name} (${listing.path})`, f.message].filter(Boolean).join("\n\n"),
        }),
      });
      if (!res.ok) throw new Error();
      rememberMe({ name: f.name, email: f.email });
      setState("done");
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return <p role="status" className="rounded-[12px] bg-[#EEF6F0] px-4 py-3 text-[15px] font-semibold text-[#14532D]">Thanks, we have your details and will be in touch.</p>;
  }

  return (
    <form onSubmit={submit} className={`grid gap-2.5 ${listing ? "" : "sm:grid-cols-2"}`}>
      <input name="name" required maxLength={120} autoComplete="name" placeholder="Your name" aria-label="Your name" className={field} />
      <input name="email" type="email" required maxLength={200} autoComplete="email" placeholder="Email address" aria-label="Email address" className={field} />
      <input name="phone" type="tel" maxLength={60} autoComplete="tel" placeholder="Phone (optional)" aria-label="Phone (optional)" className={field} />
      {!listing && (
        <>
          <select name="listing_type" defaultValue={type ?? ""} required aria-label="Category" className={field}>
            <option value="" disabled>Category</option>
            {types?.map((t) => <option key={t.key} value={t.key}>{t.singular}</option>)}
          </select>
          <input name="stud_name" required maxLength={200} placeholder="Horse, stable or business name" aria-label="Horse, stable or business name" className={field} />
          <input name="country" maxLength={80} autoComplete="country-name" placeholder="State and country" aria-label="State and country" className={field} />
        </>
      )}
      <textarea
        name="message"
        rows={3}
        maxLength={4000}
        required={!!listing}
        placeholder={listing ? "What's your connection, and what should we change?" : "Anything we should know (optional)"}
        aria-label={listing ? "What should we add or change?" : "Anything we should know (optional)"}
        className={`${field} h-auto py-2.5 ${listing ? "" : "sm:col-span-2"}`}
      />
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className={`flex flex-wrap items-center gap-3 ${listing ? "" : "sm:col-span-2"}`}>
        <button disabled={state === "loading"} className="h-11 rounded-full bg-navy px-6 text-[15px] font-semibold text-white hover:bg-blue disabled:opacity-60">
          {state === "loading" ? "Sending…" : "Send"}
        </button>
        {state === "error" && <p role="alert" className="text-[14px] text-red">That didn&apos;t go through. Check your email address and try again.</p>}
      </div>
    </form>
  );
}
