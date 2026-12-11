"use client";

import { useState } from "react";
import ArticleTile from "@/components/home/ArticleTile";
import type { ArticleSummary } from "@/lib/api";

const STEP = 6;

export default function InternationalGrid({ articles }: { articles: ArticleSummary[] }) {
  const [shown, setShown] = useState(STEP);
  const visible = articles.slice(0, shown);
  const hasMore = shown < articles.length;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((a) => (
          <ArticleTile key={a.id} article={a} card />
        ))}
      </div>
      {hasMore && (
        <div className="text-center">
          <button
            onClick={() => setShown((s) => s + STEP)}
            className="h-11 rounded-full border border-line bg-white px-6 text-[15px] font-semibold text-navy hover:border-navy"
          >
            Load more stories
          </button>
        </div>
      )}
    </>
  );
}
