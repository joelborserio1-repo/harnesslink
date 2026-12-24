import { getRaceResults, type StaticPage } from "@/lib/api";
import { archivePastRaces } from "@/lib/featureHub";

// A migrated WordPress page (privacy policy, terms, …): title plus its body
// HTML, preserved verbatim and styled like article copy.
export default async function StaticPageView({ page }: { page: StaticPage }) {
  // A page laid out in its own HTML (feature race hubs copied from the live
  // site) opts out of the title and article column with data-hl-page="full".
  if (page.body_html && /data-hl-page="full"/.test(page.body_html)) {
    const results = await getRaceResults();
    return (
      <div className="wrap my-7">
        {/* hl-hub: the racing design over the page's own inline styles (globals.css).
            Races whose day has passed move from "Upcoming races" to the results,
            with the placings from the race's own page. */}
        <div className="hl-hub" dangerouslySetInnerHTML={{ __html: archivePastRaces(page.body_html, results) }} />
      </div>
    );
  }
  return (
    <div className="wrap my-7">
      <article className="sheet px-5 py-8 sm:px-10 sm:py-10">
        <div className="mx-auto max-w-[760px]">
          <h1 className="font-headline text-[34px] font-bold leading-[1.1] text-navy-deep [text-wrap:balance] sm:text-[44px]">
            {page.title}
          </h1>
          <div className="mt-5 border-t border-line pt-6">
            {page.body_html ? (
              <div className="prose-article" dangerouslySetInnerHTML={{ __html: page.body_html }} />
            ) : (
              <p className="text-neutral-500">(No content yet.)</p>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}
