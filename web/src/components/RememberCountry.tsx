"use client";
import { useEffect } from "react";
import { COUNTRY_COOKIE } from "@/lib/countryPref";

// Remembers the country the reader is looking at, so News, Fields and Results
// open on it next time. A year, whole site.
export default function RememberCountry({ country }: { country: string }) {
  useEffect(() => {
    document.cookie = `${COUNTRY_COOKIE}=${encodeURIComponent(country)}; path=/; max-age=31536000; samesite=lax`;
  }, [country]);
  return null;
}
