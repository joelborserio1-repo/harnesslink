"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ListingType, MyListing } from "@/lib/listings";

// Create or change a directory listing. Free listings get the first card;
// the rest appears on a full listing.
const field = "mt-1 h-11 w-full min-w-0 rounded-[10px] border border-line bg-white px-3 text-[15.5px] font-normal text-ink outline-none placeholder:text-[#6B7892] focus:border-navy";
const area = `${field} h-auto py-2.5`;
const NAMES: Record<string, [string, string]> = {
  stallion: ["Stallion's name", "Stud"],
  trainer: ["Your name or stable name", "Stable"],
  driver: ["Your name", "Based at"],
};

function Field({ label, hint, wide, children }: { label: string; hint?: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`block text-[14.5px] font-semibold text-navy ${wide ? "sm:col-span-2" : ""}`}>
      {label}
      {hint && <span className="block text-[13.5px] font-normal text-[#5B6B85]">{hint}</span>}
      {children}
    </label>
  );
}
function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="rounded-[14px] border border-line bg-white p-5 sm:p-6">
      <h2 className="font-display text-[24px] font-bold uppercase leading-none text-navy">{title}</h2>
      {note && <p className="mt-1.5 text-[15px] text-[#33415A]">{note}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

type Hit = { kind: string; name: string; detail: string; href: string };

// Trainers and drivers can link their racing profile, so their runners and
// results show on the listing.
function RacingLink({ value, onChange }: { value: number | null; onChange: (id: number | null) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const find = async () => {
    if (q.trim().length < 3) return;
    setBusy(true);
    const d = await fetch(`/api/search-suggest/?q=${encodeURIComponent(q)}`).then((r) => r.json()).catch(() => null);
    setHits(((d?.items ?? []) as Hit[]).filter((h) => h.href.startsWith("/racing/people/")));
    setBusy(false);
  };
  if (value) {
    return (
      <p className="text-[15px] text-[#33415A] sm:col-span-2">
        Linked to <Link href={`/racing/people/${value}/`} className="font-semibold text-blue hover:underline">{name || "your racing profile"}</Link>.{" "}
        <button type="button" onClick={() => onChange(null)} className="font-semibold text-blue hover:underline">Remove</button>
      </p>
    );
  }
  return (
    <div className="sm:col-span-2">
      <div className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); find(); } }} placeholder="Your name as it appears in fields" aria-label="Your name as it appears in fields" className={field.replace("mt-1 ", "")} />
        <button type="button" onClick={find} disabled={busy} className="h-11 shrink-0 rounded-full border border-navy px-5 text-[15px] font-semibold text-navy hover:bg-[#F7F8FB]">{busy ? "Finding…" : "Find"}</button>
      </div>
      {hits && (
        <ul className="mt-2 divide-y divide-line rounded-[10px] border border-line">
          {hits.map((h) => (
            <li key={h.href}><button type="button" onClick={() => { setName(h.name); onChange(Number(h.href.split("/")[3])); }} className="flex w-full justify-between gap-3 px-3 py-2.5 text-left text-[15px] hover:bg-[#F7F8FB]"><b className="text-navy">{h.name}</b><span className="text-[#5B6B85]">{[h.kind, h.detail].filter(Boolean).join(" · ")}</span></button></li>
          ))}
          {hits.length === 0 && <li className="px-3 py-2.5 text-[15px] text-[#5B6B85]">Nobody by that name in our AU and NZ racing records.</li>}
        </ul>
      )}
    </div>
  );
}

export default function ListingEditor({ types, listing: initial, startType, email }: { types: ListingType[]; listing?: MyListing; startType?: string; email?: string }) {
  const router = useRouter();
  const [l, setListing] = useState(initial);
  const [type, setType] = useState(initial?.type ?? (types.some((t) => t.key === startType) ? startType! : ""));
  const [racingId, setRacingId] = useState(initial?.racingId ?? null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const full = l?.plan === "full";
  const [nameLabel, orgLabel] = NAMES[type] ?? ["Business name", types.find((t) => t.key === type)?.org_label ?? "What you offer"];
  const v = (k: keyof MyListing) => (l?.[k] as string) ?? "";

  async function call(url: string, init: RequestInit, label: string) {
    setBusy(label);
    setNote(null);
    const res = await fetch(url, init).catch(() => null);
    const d = await res?.json().catch(() => null);
    setBusy("");
    if (res?.status === 401) { router.push(`/login/?next=${encodeURIComponent(window.location.pathname)}`); return null; }
    if (!res?.ok) { setNote({ ok: false, text: d?.error?.message ?? "That didn't go through. Please try again." }); return null; }
    return d.listing as MyListing;
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body: Record<string, unknown> = { ...Object.fromEntries([...f].filter(([k]) => k !== "videos" && k !== "reportEmails")), type, racingId };
    if (l) body.reportEmails = f.has("reportEmails");
    if (full) body.videos = String(f.get("videos") ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
    const done = await call(l ? `/api/account/listings/${l.id}/` : "/api/account/listings/", { method: l ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, "save");
    if (!done) return;
    if (!l) return router.push(`/my-account/listings/${done.id}/?new=1`);
    setListing(done);
    setNote({ ok: true, text: done.status === "live" ? "Saved. Your page is up to date." : "Saved." });
    router.refresh();
  }

  async function addPhoto(file: File | undefined) {
    if (!file || !l) return;
    const body = new FormData();
    body.set("photo", file);
    const done = await call(`/api/account/listings/${l.id}/photo/`, { method: "POST", body }, "photo");
    if (done) { setListing(done); setNote({ ok: true, text: "Photo added." }); }
  }
  async function removePhoto(id: string) {
    const done = await call(`/api/account/listings/${l!.id}/photo/${id}/`, { method: "DELETE" }, "photo");
    if (done) { setListing(done); setNote({ ok: true, text: "Photo removed." }); }
  }

  return (
    <div className="flex flex-col gap-6">
      {l && (
        <section className="rounded-[14px] border border-line bg-white p-5 sm:p-6">
          <h2 className="font-display text-[24px] font-bold uppercase leading-none text-navy">{l.maxPhotos > 1 ? "Photos" : "Photo"}</h2>
          <p className="mt-1.5 text-[15px] text-[#33415A]">JPG, PNG or WebP, up to 10 MB. {l.maxPhotos > 1 ? `Up to ${l.maxPhotos}; the first is your main photo.` : "A new photo replaces the last one."} Only add photos you have the right to use.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {l.photos.map((p) => (
              <figure key={p.id} className="relative m-0 h-[110px] w-[160px] overflow-hidden rounded-[12px] border border-line bg-[#EEF1F6]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={p.main ? "Main photo" : "Photo"} className="h-full w-full object-cover" />
                <button type="button" disabled={!!busy} onClick={() => removePhoto(p.id)} className="absolute bottom-1.5 right-1.5 rounded-full bg-white px-2.5 py-1 text-[13px] font-semibold text-navy shadow">Remove</button>
              </figure>
            ))}
            {(l.photos.length < l.maxPhotos || l.maxPhotos === 1) && (
              <label className="grid h-[110px] w-[160px] cursor-pointer place-items-center rounded-[12px] border-2 border-dashed border-[#A9B4C8] text-[15px] font-semibold text-navy focus-within:border-navy hover:border-navy">
                {busy === "photo" ? "Adding…" : l.photos.length && l.maxPhotos === 1 ? "Replace photo" : "Add a photo"}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={!!busy} onChange={(e) => { addPhoto(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            )}
          </div>
        </section>
      )}

      <form onSubmit={save} className="flex flex-col gap-6">
        <Card title="The basics">
          <Field label="Category">
            <select value={type} onChange={(e) => setType(e.target.value)} required disabled={!!l} className={field}>
              <option value="" disabled>Choose a category</option>
              {types.map((t) => <option key={t.key} value={t.key}>{t.singular}</option>)}
            </select>
          </Field>
          <Field label={nameLabel}><input name="name" required maxLength={120} defaultValue={v("name")} className={field} /></Field>
          <Field label={orgLabel}><input name="studName" maxLength={160} defaultValue={v("studName")} className={field} /></Field>
          {type === "stallion" && (
            <Field label="Gait"><select name="gait" defaultValue={v("gait") || "Pacer"} className={field}><option>Pacer</option><option>Trotter</option></select></Field>
          )}
          <Field label="Town or suburb"><input name="suburb" maxLength={80} defaultValue={v("suburb")} className={field} /></Field>
          <Field label="State or region"><input name="region" maxLength={80} defaultValue={v("region")} className={field} /></Field>
          <Field label="Country"><input name="country" required maxLength={80} autoComplete="country-name" defaultValue={v("country")} className={field} /></Field>
          <Field label="About" hint="Two or three sentences on what you do." wide><textarea name="shortSummary" required rows={4} maxLength={600} defaultValue={v("shortSummary")} className={area} /></Field>
        </Card>

        {(type === "trainer" || type === "driver") && (
          <Card title="Your racing" note="Link your record and your next runners and latest results appear on your page by themselves.">
            <RacingLink value={racingId} onChange={setRacingId} />
          </Card>
        )}

        <Card title="Contact" note={full ? "Shown on your page. Enquiries are sent to this email." : "Enquiries are sent to this email. On a free listing your contact details stay private."}>
          <Field label="Email for enquiries"><input name="contactEmail" type="email" required maxLength={200} defaultValue={v("contactEmail") || email} className={field} /></Field>
          <Field label="Phone"><input name="phone" type="tel" maxLength={60} defaultValue={v("phone")} className={field} /></Field>
          <Field label="Website"><input name="website" maxLength={300} defaultValue={v("website")} className={field} /></Field>
          {full && <Field label="Address"><input name="address" maxLength={300} defaultValue={v("address")} className={field} /></Field>}
          {l && (
            <label className="flex items-center gap-2.5 text-[15px] text-ink sm:col-span-2"><input type="checkbox" name="reportEmails" defaultChecked={l.reportEmails} className="h-4 w-4" />Email me my views and enquiries each month</label>
          )}
        </Card>

        {full && (
          <Card title="Your full listing">
            <Field label="Headline" hint="One line under your name." wide><input name="tagline" maxLength={160} defaultValue={v("tagline")} className={field} /></Field>
            <Field label="Your story" hint="Leave a blank line between paragraphs." wide><textarea name="profileBio" rows={9} maxLength={6000} defaultValue={v("profileBio")} className={area} /></Field>
            {type === "stallion" && (
              <>
                <Field label="Service fee"><input name="serviceFee" maxLength={120} defaultValue={v("serviceFee")} className={field} /></Field>
                <Field label="Where he stands"><input name="statusNote" maxLength={160} defaultValue={v("statusNote")} className={field} /></Field>
                <Field label="Race record"><input name="raceRecord" maxLength={160} defaultValue={v("raceRecord")} className={field} /></Field>
                <Field label="Year foaled"><input name="yearOfBirth" maxLength={4} inputMode="numeric" defaultValue={v("yearOfBirth")} className={field} /></Field>
                <Field label="Colour"><input name="colour" maxLength={40} defaultValue={v("colour")} className={field} /></Field>
              </>
            )}
            <Field label="Booking link" hint="Adds a button to your page."><input name="bookingUrl" maxLength={300} defaultValue={v("bookingUrl")} className={field} /></Field>
            <Field label="Videos" hint="YouTube or Vimeo links, one per line, up to four." wide><textarea name="videos" rows={3} defaultValue={l?.videos.join("\n")} className={area} /></Field>
          </Card>
        )}

        <div className="flex flex-wrap items-center gap-4">
          <button disabled={!!busy} className="h-12 rounded-full bg-navy px-7 text-[16px] font-semibold text-white hover:bg-blue disabled:opacity-60">{busy === "save" ? "Saving…" : l ? "Save changes" : "Send for approval"}</button>
          {note && <p role={note.ok ? "status" : "alert"} className={`text-[15.5px] font-semibold ${note.ok ? "text-[#14532D]" : "text-red"}`}>{note.text}</p>}
        </div>
      </form>
    </div>
  );
}
