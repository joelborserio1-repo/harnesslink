"use client";

import { useState } from "react";
import { rememberMe } from "@/lib/my-details";

// Emails the office (cms/src/api/contact). method="post" keeps what people
// type out of the address bar if they press Send before the page is ready.
const FAILED = "Your message didn’t send. Please email office@harnesslink.com instead.";
const field = "border border-black/15 px-3 py-2.5 font-normal text-neutral-900";
const label = "flex flex-col gap-1.5 text-sm font-semibold text-navy";

export default function ContactForm() {
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const sent = Object.fromEntries(new FormData(e.currentTarget));
    const body = JSON.stringify(sent);
    setState("loading");
    setError("");
    try {
      const res = await fetch("/api/contact/", { method: "POST", headers: { "Content-Type": "application/json" }, body });
      if (res.ok) {
        rememberMe({ name: sent.name, email: sent.email });
        return setState("done");
      }
      const d = await res.json().catch(() => null);
      setError(typeof d?.error === "string" ? d.error : FAILED);
    } catch {
      setError(FAILED);
    }
    setState("idle");
  }

  if (state === "done") {
    return (
      <p role="status" className="mt-6 rounded-[12px] bg-[#EEF6F0] px-4 py-3 text-[15px] font-semibold text-[#14532D]">
        Thanks, your message has been sent. We&apos;ll reply by email.
      </p>
    );
  }

  return (
    <form className="mt-6 flex flex-col gap-4" method="post" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>
          Name
          <input type="text" name="name" required maxLength={120} autoComplete="name" className={field} />
        </label>
        <label className={label}>
          Email
          <input type="email" name="email" required maxLength={200} autoComplete="email" className={field} />
        </label>
      </div>
      <label className={label}>
        Subject
        <input type="text" name="subject" maxLength={150} className={field} />
      </label>
      <label className={label}>
        Message
        <textarea name="message" required minLength={5} maxLength={5000} rows={6} className={field} />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={state === "loading"} className="self-start bg-navy px-6 py-3 font-bold text-white hover:bg-navy-deep disabled:opacity-60">
          {state === "loading" ? "Sending…" : "Send message"}
        </button>
        {error && <p role="alert" className="text-[14px] text-red">{error}</p>}
      </div>
    </form>
  );
}
