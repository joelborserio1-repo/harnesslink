// Reader polls: the Poll section of a story in Strapi (components/article/ArticlePoll.tsx).

export type PollChoice = {
  key: string;
  label: string;
  photo: string | null;
  photoPosition: string | null;
  line: string | null;
  stats: { label: string; value: string }[];
};
export type PollData = {
  kicker: string | null;
  question: string;
  open: boolean;
  options: PollChoice[];
  headToHeadTitle: string | null;
  headToHeadResult: string | null;
  headToHead: { race: string; detail: string }[];
};
export type SPoll = {
  kicker?: string | null;
  question?: string | null;
  open?: boolean | null;
  options?: { key?: string | null; label?: string | null; photo?: string | null; photoPosition?: string | null; line?: string | null; stats?: string | null }[] | null;
  headToHeadTitle?: string | null;
  headToHeadResult?: string | null;
  headToHead?: string | null;
};

const lines = (s: string | null | undefined) => (s || "").split("\n").map((l) => l.trim()).filter(Boolean);

export function pollFrom(p: SPoll | null | undefined): PollData | null {
  const options = (p?.options || [])
    .filter((o) => o.key?.trim() && o.label?.trim())
    .map((o) => ({
      key: o.key!.trim(),
      label: o.label!.trim(),
      photo: o.photo?.trim() || null,
      photoPosition: o.photoPosition?.trim() || null,
      line: o.line?.trim() || null,
      // "Label: value", one per line
      stats: lines(o.stats).map((l) => {
        const i = l.indexOf(":");
        return i > 0 ? { label: l.slice(0, i).trim(), value: l.slice(i + 1).trim() } : { label: "", value: l };
      }),
    }));
  if (!p?.question?.trim() || options.length < 2) return null;
  return {
    kicker: p.kicker?.trim() || null,
    question: p.question.trim(),
    open: p.open !== false,
    options,
    headToHeadTitle: p.headToHeadTitle?.trim() || null,
    headToHeadResult: p.headToHeadResult?.trim() || null,
    // "Race (place): detail", one per line; the part before the first ":" is bold
    headToHead: lines(p.headToHead).map((l) => {
      const i = l.indexOf(":");
      return i > 0 ? { race: l.slice(0, i).trim(), detail: l.slice(i + 1).trim() } : { race: "", detail: l };
    }),
  };
}

// WordPress poll stories carry the old poll's markup at the top of their body
// (the export keeps the HTML, not its script). When the story has a Poll in
// Strapi, that block is left out and the live poll shows instead. The story's
// stored HTML is unchanged.
export function withoutLegacyPoll(html: string): string {
  const k = html.indexOf('<div class="hlp-kicker">');
  if (k < 0) return html;
  const start = html.lastIndexOf("<div", k - 1);
  if (start < 0 || !/^<div\s*>/.test(html.slice(start, start + 6))) return html;
  const tag = /<(\/?)div\b[^>]*>/gi;
  tag.lastIndex = start;
  let depth = 0;
  for (let m = tag.exec(html); m; m = tag.exec(html)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return html.slice(0, start) + html.slice(tag.lastIndex);
  }
  return html;
}
