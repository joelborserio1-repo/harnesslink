"use client";
import { useEffect } from "react";

// Tells the CMS about an address with no page, so it can be redirected. Sent
// from the browser, because Next builds the "not found" page along with every
// other page: logging it on the server recorded every visit to every page.
export default function MissedPath() {
  useEffect(() => {
    try {
      const body = JSON.stringify({ path: window.location.pathname, referer: document.referrer || null });
      navigator.sendBeacon("/api/missed-path/", new Blob([body], { type: "application/json" }));
    } catch {
      // never break the page over a log line
    }
  }, []);
  return null;
}
