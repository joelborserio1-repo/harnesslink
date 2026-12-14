import type { Metadata } from "next";
import Link from "next/link";
import InsiderSignup from "@/components/InsiderSignup";
import Icon from "@/components/racing/icons";
import InsiderEditions from "@/components/InsiderEditions";
import { listInsiderEditions } from "@/lib/api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "The Insider — Free Weekly Harness Racing Briefing",
  description:
    "Sign up free for The Insider, Harnesslink's weekly briefing — form, features and the tips that matter, every Thursday. Browse past editions.",
  alternates: { canonical: "https://harnesslink.com/the-insider/" },
};

export default async function InsiderPage() {
  const editions = await listInsiderEditions();
  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <InsiderSignup intro="Harnesslink’s free weekly briefing: form, features and the tips that matter, landing in your inbox every Thursday." />
      <section className="wrap flex flex-col gap-4 py-8">
        <div className="flex items-end justify-between gap-4">
          <h2 className="flex items-center gap-2.5 font-display text-[28px] font-bold uppercase leading-none text-navy"><Icon name="calendar" size={24} />Past editions</h2>
          {editions.length > 6 && (
            <Link href="/the-insider/editions/" className="shrink-0 text-[14.5px] font-semibold text-blue hover:underline">
              All {editions.length} <span aria-hidden>→</span>
            </Link>
          )}
        </div>
        <InsiderEditions editions={editions} limit={6} />
      </section>
    </div>
  );
}
