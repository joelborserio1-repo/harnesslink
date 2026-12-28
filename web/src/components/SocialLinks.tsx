import { SOCIAL } from "@/lib/site";

// Bare social glyphs — no circles or boxes around them.
export default function SocialLinks({ className = "gap-4", size = 17, link = "" }: { className?: string; size?: number; link?: string }) {
  return (
    <ul className={`flex items-center ${className}`}>
      {SOCIAL.map((s) => (
        <li key={s.label}>
          <a href={s.href} aria-label={`Harnesslink on ${s.label}`} title={s.label} target="_blank" rel="noopener noreferrer" className={`block hover:text-white/75 ${link}`}>
            <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden>
              <path d={s.path} />
            </svg>
          </a>
        </li>
      ))}
    </ul>
  );
}
