// Every read from the racing data service goes through here, so one place can
// stop calling it when it stops answering (23 Dec 2026: it hung, and each page
// waited 8 seconds per call while hundreds of our calls kept it stuck).
//
// After 5 timeouts in 30 seconds we call it no more: pages use the data already
// saved, or leave the racing panel out, at once. One small request every 20
// seconds checks whether it is back.
const BASE = (process.env.HARNESSLINK_API_URL || "https://admin.harnesslink.com/api").replace(/\/$/, "");
const KEY = process.env.HARNESSLINK_API_KEY || "";
const DAY = 86_400;

let timeouts: number[] = [];
let down = false;
let nextCheck = 0;

const headers = (key: string) => ({ Authorization: `Bearer ${key}`, Accept: "application/json" });

function noteFailure() {
  const now = Date.now();
  timeouts = [...timeouts.filter((t) => now - t < 30_000), now];
  if (down || timeouts.length < 5) return;
  down = true;
  nextCheck = now + 5_000;
  console.warn("[racing] service not answering: using saved data");
}

function checkIfBack() {
  if (Date.now() < nextCheck) return;
  nextCheck = Date.now() + 20_000;
  fetch(`${BASE}/v1/racing/meetings?when=today&limit=1`, { headers: headers(KEY), cache: "no-store", signal: AbortSignal.timeout(8000) })
    .then((r) => {
      if (r.status >= 500) return;
      down = false;
      timeouts = [];
      console.warn("[racing] service answering again");
    })
    .catch(() => {});
}

/** Throws when there is no answer, like fetch. `revalidate: false` = never saved. */
export async function racingFetch(path: string, revalidate: number | false, timeout = 8000, key = KEY): Promise<Response> {
  if (down) checkIfBack();
  if (down && revalidate === false) throw new Error("racing service down");
  try {
    return await fetch(`${BASE}${path}`, {
      headers: headers(key),
      // While it is down: saved data up to a day old counts as fresh (Next would
      // otherwise refresh it behind the scenes with no time limit), and the
      // already-cancelled signal means anything not saved fails without a call.
      ...(revalidate === false ? { cache: "no-store" as const } : { next: { revalidate: down ? Math.max(DAY, revalidate) : revalidate } }),
      signal: down ? AbortSignal.abort() : AbortSignal.timeout(timeout),
    });
  } catch (e) {
    if (!down) noteFailure();
    throw e;
  }
}
