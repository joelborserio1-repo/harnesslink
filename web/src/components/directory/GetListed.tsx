import Link from "next/link";
import type { DirectoryType } from "@/lib/api";
import ListingForm from "./ListingForm";

// Free and full listings side by side, then the form to ask about a full one.
// Every line describes something the site does today; keep it that way. No
// price is shown until one is set.
const ROWS: [string, boolean][] = [
  ["Your own page, with a photo, location and description", true],
  ["Enquiries from readers, sent to your email", true],
  ["See your page views and enquiries, and change your page any time", true],
  ["Trainers and drivers: your runners and results, updated for you", true],
  ["Phone, email and website shown on the page", false],
  ["Up to 12 photos, plus video", false],
  ["Your full story, and a booking button", false],
  ["Listed above the free listings", false],
];

function Plan({ title, text, has, children }: { title: string; text: string; has: (free: boolean) => boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-col rounded-[14px] border border-line bg-white p-5 sm:p-6">
      <h3 className="font-display text-[26px] font-bold uppercase leading-none text-navy">{title}</h3>
      <p className="mt-1.5 text-[15.5px] text-[#33415A]">{text}</p>
      <ul className="mb-5 mt-4 flex flex-col gap-2.5">
        {ROWS.filter(([, free]) => has(free)).map(([label]) => (
          <li key={label} className="flex gap-2.5 text-[15.5px] text-ink">
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-[3px] shrink-0 text-blue"><path d="m4 10.5 4 4 8-9" /></svg>
            {label}
          </li>
        ))}
      </ul>
      <div className="mt-auto">{children}</div>
    </div>
  );
}

export default function GetListed({ types, current }: { types: DirectoryType[]; current: string }) {
  return (
    <section id="get-listed" aria-labelledby="listed" className="scroll-mt-20">
      <h2 id="listed" className="font-display text-[32px] font-bold uppercase leading-none text-navy">List with Harnesslink</h2>
      <p className="mb-4 mt-2 max-w-[62ch] text-[16px] text-[#33415A]">For studs, stables, drivers, services and products. Start free, and move to a full listing when you want more from it.</p>
      <div className="grid gap-4 lg:grid-cols-[1fr_1fr_1.15fr]">
        <Plan title="Free" text="A page people can find and contact you through." has={(free) => free}>
          <Link href={`/my-account/listings/new/?type=${current}`} className="inline-flex h-11 items-center rounded-full bg-navy px-6 text-[15px] font-semibold text-white hover:bg-blue">Add a free listing</Link>
        </Plan>
        <Plan title="Full" text="Everything in the free listing, plus:" has={(free) => !free}>
          <p className="text-[15px] text-[#5B6B85]">Send us your details and we&apos;ll come back with the options.</p>
        </Plan>
        <div className="rounded-[14px] border border-line bg-white p-5 sm:p-6">
          <h3 className="mb-4 text-[18px] font-bold text-navy">Ask about a full listing</h3>
          <ListingForm types={types} type={current} />
        </div>
      </div>
    </section>
  );
}
