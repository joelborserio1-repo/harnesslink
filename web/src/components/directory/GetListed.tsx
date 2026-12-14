import Link from "next/link";
import Icon from "@/components/racing/icons";
import type { DirectoryType } from "@/lib/api";
import ListingForm from "./ListingForm";

// The foot of the directory pages: the other categories, and the form to be
// listed in one.
export default function GetListed({ types, current }: { types: DirectoryType[]; current?: string }) {
  const others = types.filter((t) => t.key !== current);
  return (
    <section id="get-listed" aria-labelledby="listed" className="grid scroll-mt-20 gap-6 rounded-[14px] border border-line bg-white p-5 sm:p-7 lg:grid-cols-2 lg:gap-10">
      <div>
        <h2 id="listed" className="flex items-center gap-2.5 font-display text-[28px] font-bold uppercase leading-none text-navy"><Icon name="note" size={24} />Get listed</h2>
        <p className="mt-3 max-w-[54ch] text-[16px] text-[#33415A]">
          Stand a stallion, train, drive or run a business that serves harness racing? Send your details and we&apos;ll add you to the directory.
        </p>
        <h3 className="mt-6 text-[15px] font-semibold text-navy">{current ? "Other categories" : "Categories"}</h3>
        <ul className="mt-2.5 flex flex-wrap gap-2">
          {others.map((t) => (
            <li key={t.key}>
              <Link href={`/directory/${t.url}/`} className="flex h-10 items-center gap-1.5 rounded-full border border-line px-4 text-[14.5px] font-semibold text-navy hover:border-navy">
                {t.plural}{t.count > 0 && <span className="font-normal text-[#5B6B85]">{t.count}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <ListingForm types={types} type={current} />
    </section>
  );
}
