import type { ReactNode } from "react";
import Link from "next/link";

export default function AccountShell({ crumbs, title, intro, action, children }: { crumbs: [string, string][]; title: string; intro?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <header className="border-b border-line bg-white">
        <div className="wrap flex flex-col gap-4 py-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[14px] font-semibold text-[#5B6B85]">
              {crumbs.map(([label, href], i) => (
                <span key={href} className="flex items-center gap-1.5">{i > 0 && <span aria-hidden="true">›</span>}<Link href={href} className="hover:text-navy hover:underline">{label}</Link></span>
              ))}
            </nav>
            <h1 className="mt-1 font-display text-[36px] font-bold uppercase leading-none text-navy sm:text-[48px]">{title}</h1>
            {intro && <p className="mt-2 max-w-[64ch] text-[16px] text-[#33415A]">{intro}</p>}
          </div>
          {action}
        </div>
      </header>
      <main className="wrap flex flex-col gap-6 py-7">{children}</main>
    </div>
  );
}
