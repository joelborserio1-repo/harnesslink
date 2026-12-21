"use client";

import { useEffect, useState } from "react";

// Days / hours / mins / secs to the race. Renders zeros on the server and
// starts ticking once hydrated, so there's no clock mismatch between the two.
// `fit` sizes it to the banner it sits on (container units), for a countdown
// laid over a banner image.
export default function Countdown({ start, finishedText, fit = false }: { start: string; finishedText: string; fit?: boolean }) {
  const target = Date.parse(start);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);

  if (now !== null && now >= target) {
    return <p className={`font-headline font-semibold uppercase tracking-[0.06em] text-white ${fit ? "text-[max(14px,1.9cqw)]" : "text-[22px] sm:text-[28px]"}`}>{finishedText}</p>;
  }

  const left = now === null ? 0 : Math.max(0, target - now);
  const parts: [string, number][] = [
    ["days", Math.floor(left / 86_400_000)],
    ["hours", Math.floor(left / 3_600_000) % 24],
    ["mins", Math.floor(left / 60_000) % 60],
    ["secs", Math.floor(left / 1000) % 60],
  ];

  return (
    <div className={`flex ${fit ? "gap-[0.6cqw]" : "gap-2 sm:gap-3"}`} role="timer" aria-live="off" aria-label="Time remaining">
      {parts.map(([unit, n]) => (
        <span key={unit} className={`flex flex-col items-center border border-white/35 bg-[#00205E]/55 ${fit ? "w-[5.2cqw] py-[0.5cqw]" : "w-[62px] py-2 sm:w-[78px] sm:py-3"}`}>
          <b className={`font-headline font-semibold leading-none text-white tabular-nums ${fit ? "text-[2.3cqw]" : "text-[26px] sm:text-[34px]"}`}>
            {String(n).padStart(2, "0")}
          </b>
          <small className={`font-ui font-bold uppercase text-white/75 ${fit ? "mt-[0.3cqw] text-[max(8px,0.68cqw)] tracking-[0.12em]" : "mt-1.5 text-[10px] tracking-[0.16em]"}`}>{unit}</small>
        </span>
      ))}
    </div>
  );
}
