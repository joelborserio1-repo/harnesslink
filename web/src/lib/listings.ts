import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION, STRAPI_URL, clearSession, readerApi } from "@/lib/reader";

// A lister's own directory listings. The CMS checks who they are and what they
// may change (cms/src/api/directory-listing/controllers/owner.ts).

type Counts = { view: number; phone: number; email: number; website: number; booking: number; lead: number };
export type MyLead = { id: string; name: string; email: string; phone: string | null; message: string; at: string; answered: boolean };
export type MyListing = {
  id: string;
  publicId: number;
  name: string;
  type: string;
  typeLabel: string | null;
  orgLabel: string | null;
  plan: "free" | "full";
  status: "pending" | "live" | "hidden";
  path: string;
  gait: string | null;
  racingId: number | null;
  reportEmails: boolean;
  studName: string; suburb: string; region: string; country: string; shortSummary: string;
  tagline: string; profileBio: string; statusNote: string; serviceFee: string; raceRecord: string; yearOfBirth: string; colour: string;
  contactEmail: string; phone: string; website: string; address: string; bookingUrl: string;
  photos: { id: string; url: string; main: boolean }[];
  videos: string[];
  maxPhotos: number;
  stats?: { totals: Counts; byDay: (Counts & { day: string })[]; byCountry: { country: string; views: number }[] };
  leads?: MyLead[];
};
export type ListingType = { key: string; singular: string; org_label: string };

export async function myListings(): Promise<{ listings: MyListing[]; types: ListingType[] } | null> {
  const token = (await cookies()).get(SESSION)?.value;
  if (!token) return null;
  const { status, ok, data } = await readerApi("listings", { token });
  if (status === 401) return null;
  if (!ok) throw new Error("Listings are unavailable");
  return data;
}

// Passes a browser request on to the CMS with the reader's token.
export async function forward(path: string, init: { method: string; body?: BodyInit; json?: boolean }) {
  const token = (await cookies()).get(SESSION)?.value;
  if (!token) return NextResponse.json({ error: { message: "Please sign in again." } }, { status: 401 });
  const res = await fetch(`${STRAPI_URL}/api/readers/listings${path}`, {
    method: init.method,
    headers: { Authorization: `Bearer ${token}`, ...(init.json ? { "Content-Type": "application/json" } : {}) },
    body: init.body,
    cache: "no-store",
    signal: AbortSignal.timeout(60000),
  }).catch(() => null);
  if (!res) return NextResponse.json({ error: { message: "That didn't go through. Please try again." } }, { status: 502 });
  const out = NextResponse.json(await res.json().catch(() => ({})), { status: res.status });
  if (res.status === 401) clearSession(out);
  return out;
}
