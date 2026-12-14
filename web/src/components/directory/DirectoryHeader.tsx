import type { ReactNode } from "react";
import Link from "next/link";
import Icon from "@/components/racing/icons";
import type { DirectoryType } from "@/lib/api";

// The band at the top of the directory pages: title, the offer to people who
// want to be listed, and the categories.
export default function DirectoryHeader({ title, types, current, hub = false, children }: { title: string; types: DirectoryType[]; current: string; hub?: boolean; children: ReactNode }) {
  return (
    <header className="border-b border-line bg-white">
      <div className="wrap flex flex-col gap-6 py-6">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:items-center lg:gap-10">
          <div>
            <p className="flex items-center gap-1.5 text-[14px] font-semibold text-[#5B6B85]">
              <Icon name="stable" size={16} />
              {hub ? "The industry" : <Link href="/directory/" className="hover:text-navy hover:underline">Directory</Link>}
            </p>
            <h1 className="mt-1 font-display text-[36px] font-bold uppercase leading-none text-navy sm:text-[48px]">{title}</h1>
            <p className="mt-2 max-w-[60ch] text-[16px] text-[#33415A]">{children}</p>
          </div>
          <div className="flex flex-col gap-4 rounded-[14px] bg-navy p-5 text-white sm:flex-row sm:items-center sm:justify-between">
            <p>
              <b className="block font-display text-[24px] font-bold uppercase leading-none">List with Harnesslink</b>
              <span className="mt-1.5 block text-[15px] text-white/85">Put your stud, stable, service or product in front of harness racing people.</span>
            </p>
            <a href="#get-listed" className="inline-flex h-11 w-fit shrink-0 items-center rounded-full bg-amber px-6 text-[15px] font-bold text-navy hover:bg-white">Get listed</a>
          </div>
        </div>
        <nav aria-label="Directory categories" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:flex-wrap lg:overflow-visible lg:pb-0">
          {types.map((t) => (
            <Link
              key={t.key}
              href={`/directory/${t.url}/`}
              aria-current={t.key === current ? "page" : undefined}
              className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[14.5px] font-semibold ${t.key === current ? "border-navy bg-navy text-white" : "border-line text-navy hover:border-navy"}`}
            >
              {t.plural}{t.count > 0 && <span className={t.key === current ? "font-normal text-white/80" : "font-normal text-[#5B6B85]"}>{t.count}</span>}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
