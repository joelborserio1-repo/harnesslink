"use client";

import { useEffect, type AnchorHTMLAttributes } from "react";

// Counts for a listing's report: one view per browser per day, and taps on its
// contact details. No cookies and nothing about the reader is stored.
const hit = (id: number, kind: string) => {
  fetch(`/track/listing/${id}/${kind}/`, { method: "POST", keepalive: true }).catch(() => {});
};

export function ListingView({ id }: { id: number }) {
  useEffect(() => {
    const key = `hl-listing-${id}`;
    const day = new Date().toISOString().slice(0, 10);
    try {
      if (localStorage.getItem(key) === day) return;
      localStorage.setItem(key, day);
    } catch {
      // Private browsing: count it.
    }
    hit(id, "view");
  }, [id]);
  return null;
}

export function TrackedLink({ listing, kind, ...a }: { listing: number; kind: "phone" | "email" | "website" | "booking" } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...a} onClick={() => hit(listing, kind)} />;
}
