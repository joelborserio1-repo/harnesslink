import Icon, { type IconName } from "@/components/racing/icons";
import type { DirectoryType } from "@/lib/api";
import ListingForm from "./ListingForm";

// What a full listing gives you, and the form to ask for one. Every line here
// describes something the profile pages already do; keep it that way.
const INCLUDED: [IconName, string, string][] = [
  ["note", "Your own page", "Your story, location and what you offer, at an address you can share."],
  ["play", "Photos and video", "A gallery of your horses, property or products."],
  ["users", "Direct contact", "Phone, email and website on the page, so buyers and owners reach you without a middleman."],
  ["list", "Your Harnesslink coverage", "Stories that name you in the headline appear on your page."],
];

export default function GetListed({ types, current }: { types: DirectoryType[]; current: string }) {
  const stallion = current === "stallion";
  return (
    <section id="get-listed" aria-labelledby="listed" className="grid scroll-mt-20 gap-7 rounded-[14px] border border-line bg-white p-5 sm:p-7 lg:grid-cols-2 lg:gap-12">
      <div>
        <h2 id="listed" className="font-display text-[32px] font-bold uppercase leading-none text-navy">List with Harnesslink</h2>
        <p className="mt-2.5 max-w-[54ch] text-[16px] text-[#33415A]">For studs, stables, drivers, services and products. A full listing includes:</p>
        <ul className="mt-5 flex flex-col gap-4">
          {INCLUDED.map(([icon, title, text]) => (
            <li key={title} className="flex gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#EEF1F6] text-navy"><Icon name={icon} size={20} /></span>
              <span><b className="block text-[16.5px] text-navy">{title}</b><span className="text-[15.5px] text-[#33415A]">{text}{title === "Your own page" && stallion ? " Stallions also get service fee, race record and a three-generation pedigree." : ""}</span></span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="text-[18px] font-bold text-navy">Tell us what you&apos;d like to list</h3>
        <p className="mb-4 mt-1 text-[15.5px] text-[#33415A]">We&apos;ll come back to you with the options.</p>
        <ListingForm types={types} type={current} />
      </div>
    </section>
  );
}
