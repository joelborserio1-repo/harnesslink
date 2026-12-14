import type { Metadata } from "next";
import InsiderSignup from "@/components/InsiderSignup";
import Icon from "@/components/racing/icons";
import InsiderEditions from "@/components/InsiderEditions";
import { listInsiderEditions } from "@/lib/api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Explore Editions — The Insider",
  description: "Past editions of The Insider, Harnesslink's weekly harness racing briefing.",
  alternates: { canonical: "https://harnesslink.com/the-insider/editions/" },
};

export default async function Page() {
  const editions = await listInsiderEditions();
  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <InsiderSignup heading="The Insider" kicker="All past editions" />
      <section className="wrap flex flex-col gap-5 py-8">
        <h2 className="flex items-center gap-2.5 font-display text-[28px] font-bold uppercase leading-none text-navy"><Icon name="calendar" size={24} />Past editions</h2>
        <InsiderEditions editions={editions} />
      </section>
    </div>
  );
}
