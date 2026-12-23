import Link from "@/components/HoverLink";
import { pageCount, pagePath } from "@/lib/paging";

// Newer / older links under a story list, at WordPress's /page/N/ addresses.
export default function Pager({ base, page, total }: { base: string; page: number; total: number }) {
  const pages = pageCount(total);
  if (pages < 2) return null;
  const box = "inline-flex min-h-11 items-center rounded-[10px] border border-line bg-white px-4 text-[15px] font-semibold text-navy hover:border-navy";
  return (
    <nav aria-label="Pages" className="mt-7 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
      <span>
        {page > 1 && (
          <Link href={pagePath(base, page - 1)} rel="prev" className={box}>
            Newer
          </Link>
        )}
      </span>
      <span className="text-[14px] text-[#5B6B85]">
        Page {page.toLocaleString("en-AU")} of {pages.toLocaleString("en-AU")}
      </span>
      <span className="text-right">
        {page < pages && (
          <Link href={pagePath(base, page + 1)} rel="next" className={box}>
            Older
          </Link>
        )}
      </span>
    </nav>
  );
}
