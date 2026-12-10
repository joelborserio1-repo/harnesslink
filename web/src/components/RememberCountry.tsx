"use client";
import { useEffect } from "react";
import { COUNTRY_COOKIE } from "@/lib/countryPref";

// Remembers the country the reader chose, so News, Fields and Results open on
// it next time. A year, whole site.
export default function RememberCountry({ country }: { country: string }) {
  useEffect(() => {
    // Only a country the reader picked (it's in the address); the default from their location isn't stored.
    if (!new URLSearchParams(window.location.search).has("country")) return;
    document.cookie = `${COUNTRY_COOKIE}=${encodeURIComponent(country)}; path=/; max-age=31536000; samesite=lax`;
  }, [country]);
  return null;
}
