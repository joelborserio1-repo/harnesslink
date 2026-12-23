import { notFound, permanentRedirect } from "next/navigation";
import { ARCHIVE_PAGE } from "@/lib/api";

// WordPress's /page/N/ addresses on every story list. The bare list is page 1
// (/page/1/ is redirected there in next.config.ts); anything that isn't a page
// number is a 404.
export function pageNumber(n: string | undefined): number {
  if (n === undefined) return 1;
  if (!/^[1-9]\d{0,4}$/.test(n)) notFound();
  return Number(n);
}

export const pageCount = (total: number) => Math.max(1, Math.ceil(total / ARCHIVE_PAGE));

/** Past the last page goes to the start of the list: WordPress showed fewer
 * stories per page, so its lists ran to higher page numbers than ours. */
export function checkPage(page: number, total: number, base: string) {
  if (page > 1 && page > pageCount(total)) permanentRedirect(base);
}

export const pagePath = (base: string, page: number) => (page > 1 ? `${base}page/${page}/` : base);
export const pageTitle = (title: string, page: number) => (page > 1 ? `${title} - Page ${page}` : title);
