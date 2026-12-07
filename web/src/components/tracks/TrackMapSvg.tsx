// A track map drawn by the newsroom (Harnesslink track-guide artwork), shown
// exactly as designed. The drawing is an <svg> saved on the Track in the CMS;
// it scales to the column and keeps its own label layout.
const FONTS = "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Inter:wght@400;500;600&display=swap";

export default function TrackMapSvg({ svg, name }: { svg: string; name: string }) {
  // Fit the drawing to the column: drop its fixed size, keep its viewBox.
  const fitted = svg
    .replace(/^\s*<svg\b([^>]*?)\swidth="[^"]*"/, "<svg$1")
    .replace(/^\s*<svg\b([^>]*?)\sheight="[^"]*"/, "<svg$1")
    .replace(/^\s*<svg\b/, '<svg style="display:block;width:100%;height:auto"');
  return (
    <figure className="sheet overflow-hidden px-3 py-4 sm:px-6" aria-label={`${name} track map`}>
      <link rel="stylesheet" href={FONTS} precedence="default" />
      <div dangerouslySetInnerHTML={{ __html: fitted }} />
      <figcaption className="mt-2 text-[12px] text-muted">Start positions by race distance. Harnesslink track guide.</figcaption>
    </figure>
  );
}
