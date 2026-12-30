// Every page read from the CMS goes through here, so a busy CMS can never be
// buried by the website (30 Dec 2026: a scraper made pages slow, every visit
// asked again for the same menus and lists with no time limit, the CMS worked
// through a 15-minute queue nobody was waiting for, and the site was down).
//
//  - The same question is asked once, however many visitors want the answer.
//  - Answers are kept in memory. After `fresh` seconds the kept one is still
//    used while one new copy is fetched. If the CMS is slow or down, the kept
//    one goes on being used for up to a day.
//  - After 5 failures in a row nothing is asked for 5 seconds: pages use their
//    kept copy, or say "try again", without waiting.
//  - At most MAX_ACTIVE questions at a time, each with a time limit. When too
//    many are waiting, new ones fail at once instead of joining the queue.
//
// Plain node:http, not fetch: Next's own cache refreshes old answers behind the
// scenes with no time limit, once per visitor.
import http from "node:http";
import https from "node:https";

const MAX_ACTIVE = 16;
const MAX_WAITING = 150;
const TIMEOUT = 8_000;
const SERVE_OLD = 10 * 60_000; // older than this, wait for a new copy first
const KEEP = 24 * 60 * 60_000; // ...but fall back to one this old if none comes
const RETRY = 10_000; // after a failed refresh, leave that question alone this long
const MAX_BYTES = 200 * 1024 * 1024;

type Entry = { body: string; at: number; retryAt: number };
export type CmsAnswer = { status: number; body: string };
export type CmsOptions = { fresh?: number; timeout?: number; headers?: Record<string, string> };

type State = {
  saved: Map<string, Entry>;
  bytes: number;
  asking: Map<string, Promise<CmsAnswer>>;
  active: number;
  waiting: { start: () => void }[];
  failures: number; // in a row
  downUntil: number;
};
// One per server process: the proxy and the pages are separate bundles.
const holder = globalThis as unknown as { __hlCms?: State };
const state: State = (holder.__hlCms ??= { saved: new Map(), bytes: 0, asking: new Map(), active: 0, waiting: [], failures: 0, downUntil: 0 });

const agents = {
  "http:": new http.Agent({ keepAlive: true, maxFreeSockets: MAX_ACTIVE }),
  "https:": new https.Agent({ keepAlive: true, maxFreeSockets: MAX_ACTIVE }),
};

function request(url: string, headers: Record<string, string>, timeout: number): Promise<CmsAnswer> {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const secure = u.protocol === "https:";
    const req = (secure ? https : http).get(u, { headers: { Accept: "application/json", ...headers }, agent: agents[secure ? "https:" : "http:"] }, (res) => {
      const parts: Buffer[] = [];
      res.on("data", (d: Buffer) => parts.push(d));
      res.on("end", () => {
        clearTimeout(timer);
        resolve({ status: res.statusCode || 500, body: Buffer.concat(parts).toString("utf8") });
      });
      res.on("error", fail);
    });
    const fail = (e: Error) => {
      clearTimeout(timer);
      reject(e);
    };
    const timer = setTimeout(() => req.destroy(new Error(`CMS took over ${timeout} ms`)), timeout);
    req.on("error", fail);
  });
}

// A turn: at most MAX_ACTIVE at once. The time limit covers the wait too.
function turn(timeout: number): Promise<void> {
  if (state.active < MAX_ACTIVE) {
    state.active++;
    return Promise.resolve();
  }
  if (state.waiting.length >= MAX_WAITING) return Promise.reject(new Error("CMS busy"));
  return new Promise((resolve, reject) => {
    const mine = {
      start: () => {
        clearTimeout(timer);
        resolve();
      },
    };
    const timer = setTimeout(() => {
      const i = state.waiting.indexOf(mine);
      if (i >= 0) state.waiting.splice(i, 1);
      reject(new Error("CMS busy"));
    }, timeout);
    state.waiting.push(mine);
  });
}
function done() {
  const next = state.waiting.shift();
  if (next) next.start(); // the turn passes straight on
  else state.active--;
}

function forget(url: string) {
  const old = state.saved.get(url);
  if (!old) return;
  state.bytes -= old.body.length + url.length;
  state.saved.delete(url);
}
function save(url: string, body: string) {
  forget(url);
  state.saved.set(url, { body, at: Date.now(), retryAt: 0 });
  state.bytes += body.length + url.length;
  // Longest-unused first (a Map keeps order; reading an entry moves it to the end).
  for (const key of state.saved.keys()) {
    if (state.bytes <= MAX_BYTES) break;
    forget(key);
  }
}

function ask(url: string, headers: Record<string, string>, timeout: number): Promise<CmsAnswer> {
  const already = state.asking.get(url);
  if (already) return already;
  if (Date.now() < state.downUntil) return Promise.reject(new Error("CMS not answering"));
  const p = (async () => {
    const started = Date.now();
    await turn(timeout);
    try {
      const answer = await request(url, headers, Math.max(500, timeout - (Date.now() - started))).catch((e) => {
        if (++state.failures >= 5) state.downUntil = Date.now() + 5_000;
        throw e;
      });
      state.failures = 0;
      if (answer.status === 200) save(url, answer.body);
      return answer;
    } finally {
      done();
    }
  })().finally(() => state.asking.delete(url));
  state.asking.set(url, p);
  return p;
}

/** Read from the CMS. Throws when there is no answer and nothing saved. */
export async function cmsGet(url: string, { fresh = 60, timeout = TIMEOUT, headers = {} }: CmsOptions = {}): Promise<CmsAnswer> {
  const saved = state.saved.get(url);
  if (!saved) return ask(url, headers, timeout);
  state.saved.delete(url); // used now: move to the end of the line
  state.saved.set(url, saved);

  const now = Date.now();
  const age = now - saved.at;
  const kept: CmsAnswer = { status: 200, body: saved.body };
  if (age < fresh * 1000 || (now < saved.retryAt && age < KEEP)) return kept;

  const refresh = ask(url, headers, timeout).then((a) => {
    if (a.status >= 500 || a.status === 429) saved.retryAt = Date.now() + RETRY;
    return a;
  });
  if (age < Math.max(SERVE_OLD, fresh * 2000)) {
    refresh.catch(() => {
      saved.retryAt = Date.now() + RETRY;
    });
    return kept;
  }
  try {
    const a = await refresh;
    return (a.status >= 500 || a.status === 429) && age < KEEP ? kept : a;
  } catch (e) {
    saved.retryAt = Date.now() + RETRY;
    if (age < KEEP) return kept;
    throw e;
  }
}
