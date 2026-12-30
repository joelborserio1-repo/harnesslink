"use client";

import { useEffect, useState } from "react";
import GoogleFill from "@/components/GoogleFill";
import { forgetMe, myDetails, rememberMe } from "@/lib/my-details";

// Reusable free-signup form (The Insider panel/page + the registration wall).
// POSTs first name, last name and email to /api/subscribe (the Mailchimp
// audience requires all three) and shows a success state. `onDone` lets
// the wall dismiss itself after a successful signup.
// The boxes start filled in when this browser remembers the reader, and carry
// the name + autocomplete a browser needs to offer its own saved details.
export default function SubscribeForm({
  dark = false,
  cta = "Subscribe free",
  source = "insider-form",
  google = false,
  onDone,
}: {
  dark?: boolean;
  cta?: string;
  source?: string;
  google?: boolean;
  onDone?: () => void;
}) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [filled, setFilled] = useState<"" | "remembered" | "google">("");

  useEffect(() => {
    const d = myDetails();
    if (!d) return;
    // Browser storage only exists after load, so this can't be computed during render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFirstName((v) => v || d.firstName);
    setLastName((v) => v || d.lastName);
    setEmail((v) => v || d.email);
    setFilled("remembered");
  }, []);

  function clear() {
    forgetMe();
    setFirstName("");
    setLastName("");
    setEmail("");
    setFilled("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("loading");
    try {
      const res = await fetch("/api/subscribe/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName, lastName, email, source }),
      });
      if (!res.ok) throw new Error();
      setState("done");
      rememberMe({ firstName, lastName, email, insider: true });
      window.dataLayer?.push({ event: "sign_up" });
      onDone?.();
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <p className={`text-sm font-semibold ${dark ? "text-white" : "text-navy"}`}>
        You&apos;re in — look out for The Insider on Thursday.
      </p>
    );
  }

  return (
    <form onSubmit={submit} method="post">
      {google && (
        <GoogleFill
          onDetails={(d) => {
            setFirstName(d.firstName);
            setLastName(d.lastName);
            setEmail(d.email);
            setFilled("google");
          }}
        />
      )}
      {filled && (
        <p role="status" className={`mb-2 text-[13px] ${dark ? "text-white/85" : "text-muted"}`}>
          {filled === "google" ? "Filled in from Google." : "We’ve filled this in for you."}{" "}
          <button type="button" onClick={clear} className="underline underline-offset-2">
            Not you?
          </button>
        </p>
      )}
      <div className={`mb-2 grid grid-cols-2 gap-2`}>
        {([
          ["First name", firstName, setFirstName, "given-name", "firstName"],
          ["Last name", lastName, setLastName, "family-name", "lastName"],
        ] as const).map(([label, value, set, auto, name]) => (
          <input
            key={label}
            type="text"
            name={name}
            required
            maxLength={60}
            autoComplete={auto}
            value={value}
            onChange={(e) => set(e.target.value)}
            placeholder={label}
            aria-label={label}
            className={`h-11 w-full min-w-0 rounded-[10px] border bg-white px-3 text-[15px] text-neutral-900 outline-none placeholder:text-neutral-500 ${dark ? "border-white/40" : "border-line focus:border-navy"}`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email address"
          aria-label="Email address"
          className={`h-11 min-w-[12rem] flex-1 rounded-[10px] border bg-white px-3 text-[15px] text-neutral-900 outline-none placeholder:text-neutral-500 ${dark ? "border-white/40" : "border-line focus:border-navy"}`}
        />
        <button
          type="submit"
          disabled={state === "loading"}
          className={`h-11 shrink-0 grow rounded-full px-5 text-[15px] font-semibold disabled:opacity-60 sm:grow-0 ${dark ? "bg-amber text-navy" : "bg-navy text-white hover:bg-blue"}`}
        >
          {state === "loading" ? "…" : cta}
        </button>
      </div>
      {state === "error" && (
        <p className={`mt-1.5 text-xs ${dark ? "text-amber" : "text-red"}`}>
          That didn&apos;t go through — check the address and try again.
        </p>
      )}
    </form>
  );
}
