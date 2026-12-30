// node --test tests/*.test.ts
import { test, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { cmsGet } from "../src/lib/cms.ts";

// A stand-in CMS: counts questions and how many it has at once.
let mode: "ok" | "hang" | "500" = "ok";
let delay = 20;
let asked = 0, now = 0, most = 0;
const server = http.createServer((_req, res) => {
  asked++; now++; most = Math.max(most, now);
  res.on("close", () => now--);
  if (mode === "hang") return;
  const n = asked;
  setTimeout(() => { res.statusCode = mode === "500" ? 500 : 200; res.end(JSON.stringify({ n })); }, delay);
});
await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
const at = (p: string) => `http://127.0.0.1:${(server.address() as AddressInfo).port}${p}`;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
after(() => { server.closeAllConnections(); server.close(); });

test("500 visitors wanting the same thing ask once", async () => {
  asked = 0;
  await Promise.all(Array.from({ length: 500 }, () => cmsGet(at("/menu"))));
  assert.equal(asked, 1);
});

test("an old copy is used at once, and refreshed once", async () => {
  await cmsGet(at("/old"), { fresh: 0.05 });
  await wait(80); asked = 0; delay = 300;
  const t = Date.now();
  await Promise.all(Array.from({ length: 200 }, () => cmsGet(at("/old"), { fresh: 0.05 })));
  assert.ok(Date.now() - t < 150, "nobody waited");
  await wait(400); delay = 20;
  assert.equal(asked, 1);
});

test("a flood of different pages: never more than 16 at once, the rest refused fast", async () => {
  most = 0; delay = 100;
  const t = Date.now();
  const all = await Promise.allSettled(Array.from({ length: 1000 }, (_, i) => cmsGet(at(`/flood/${i}`), { timeout: 3000 })));
  assert.ok(most <= 16, `had ${most} at once`);
  assert.ok(all.filter((r) => r.status === "fulfilled").length >= 160);
  assert.ok(Date.now() - t < 3500);
  delay = 20;
});

test("CMS hangs: kept copies go on working, new pages fail at the time limit", async () => {
  await cmsGet(at("/kept"), { fresh: 0.05 });
  await wait(80); mode = "hang"; asked = 0;
  for (let i = 0; i < 50; i++) assert.equal((await cmsGet(at("/kept"), { fresh: 0.05, timeout: 200 })).status, 200);
  await assert.rejects(cmsGet(at("/new"), { timeout: 200 }), /took over/);
  await wait(300);
  for (let i = 0; i < 50; i++) await cmsGet(at("/kept"), { fresh: 0.05, timeout: 200 });
  assert.ok(asked <= 2, `left alone after a failure (asked ${asked})`);
  mode = "ok";
});

test("down: after five failures pages stop waiting", async () => {
  mode = "hang";
  await Promise.allSettled([1, 2, 3, 4, 5].map((i) => cmsGet(at(`/down/${i}`), { timeout: 100 })));
  await wait(50);
  const t = Date.now();
  await assert.rejects(cmsGet(at("/down/next")), /not answering/);
  assert.ok(Date.now() - t < 20);
  assert.equal((await cmsGet(at("/kept"), { fresh: 0.05 })).status, 200);
  mode = "ok";
});

test("it recovers by itself afterwards", async () => {
  await wait(5100);
  assert.equal((await cmsGet(at("/after"))).status, 200);
  const all = await Promise.all(Array.from({ length: 40 }, (_, i) => cmsGet(at(`/after/${i}`))));
  assert.ok(all.every((a) => a.status === 200));
});

test("errors are passed on, not kept", async () => {
  mode = "500";
  assert.equal((await cmsGet(at("/err"))).status, 500);
  mode = "ok";
  assert.equal((await cmsGet(at("/err"))).status, 200);
});
