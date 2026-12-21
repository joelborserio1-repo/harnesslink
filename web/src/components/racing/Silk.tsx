import { silkSrc } from "@/lib/racingLinks";
import { racingLive } from "@/lib/racing";

// Racing colours. Images come through /api/silk/ (the Harnesslink key stays on the server).
export default function Silk({ path, size = 28, title }: { path: string | null | undefined; size?: number; title?: string | null }) {
  const h = Math.round(size * 1.18);
  if (!path || !racingLive()) {
    // No colours on file: a plain grey silk (cap and jacket) so every runner has one.
    return (
      <svg viewBox="0 0 50 59" width={size} height={h} role="img" aria-label="Colours not available" className="shrink-0">
        <path d="M14 13c0-6 5-10 11-10s11 4 11 10z" fill="#B7BDC7" stroke="#8C94A1" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M11 13h28" stroke="#8C94A1" strokeWidth="2" strokeLinecap="round" />
        <path d="M17 18h16l9 5 6 15-7 3-4-9v24H13V32l-4 9-7-3 6-15z" fill="#C9CED6" stroke="#8C94A1" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M20 18c1 3 3 4 5 4s4-1 5-4" fill="none" stroke="#8C94A1" strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={silkSrc(path)} alt={title ? `Colours: ${title}` : ""} title={title ?? undefined} width={size} height={h} loading="lazy" className="relative shrink-0 object-contain mix-blend-multiply before:absolute before:inset-0 before:bg-white before:bg-[url(/silk-none.svg)] before:bg-contain before:bg-center before:bg-no-repeat before:content-['']" style={{ width: size, height: h }} />
  );
}
