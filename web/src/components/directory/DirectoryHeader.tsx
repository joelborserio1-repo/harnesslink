import type { ReactNode } from "react";
import Link from "next/link";
import Icon from "@/components/racing/icons";

export default function DirectoryHeader({ title, crumb, children }: { title: string; crumb?: boolean; children: ReactNode }) {
  return (
    <header className="border-b border-line bg-white">
      <div className="wrap flex flex-col gap-4 py-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-1.5 text-[14px] font-semibold text-[#5B6B85]">
            <Icon name="stable" size={16} />
            {crumb ? <Link href="/directory/" className="hover:text-navy hover:underline">Directory</Link> : "The industry"}
          </p>
          <h1 className="mt-1 font-display text-[36px] font-bold uppercase leading-none text-navy sm:text-[48px]">{title}</h1>
          <p className="mt-2 max-w-[64ch] text-[16px] text-[#33415A]">{children}</p>
        </div>
        <a href="#get-listed" className="inline-flex h-11 w-fit shrink-0 items-center rounded-full bg-navy px-6 text-[15px] font-semibold text-white hover:bg-blue">Get listed</a>
      </div>
    </header>
  );
}
