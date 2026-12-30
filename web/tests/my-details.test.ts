import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { forgetMe, fromGoogle, myDetails, rememberMe } from "../src/lib/my-details.ts";

const store = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) },
});
beforeEach(() => store.clear());

test("one name box is split into first and last", () => {
  rememberMe({ name: "Mary Van Der Berg", email: "mary@example.com" });
  assert.deepEqual(myDetails(), { firstName: "Mary", lastName: "Van Der Berg", email: "mary@example.com", insider: false });
});

test("a later form never loses what we knew, but a different person starts fresh", () => {
  rememberMe({ firstName: "Mary", lastName: "Berg", email: "mary@example.com", insider: true });
  rememberMe({ name: "Mary", email: "MARY@example.com" });
  assert.equal(myDetails()?.lastName, "Berg");
  assert.equal(myDetails()?.insider, true);
  rememberMe({ name: "Tom", email: "tom@example.com" });
  assert.deepEqual(myDetails(), { firstName: "Tom", lastName: "", email: "tom@example.com", insider: false });
});

test("forgets, and shrugs off damaged storage or no email", () => {
  rememberMe({ name: "Mary", email: "" });
  assert.equal(myDetails(), null);
  store.set("hl_my_details", "{oops");
  assert.equal(myDetails(), null);
  rememberMe({ name: "Mary", email: "mary@example.com" });
  forgetMe();
  assert.equal(myDetails(), null);
});

test("reads the name and email Google shares, accents included", () => {
  const body = Buffer.from(JSON.stringify({ given_name: "Zoë", family_name: "Müller", email: "zoe@example.com" })).toString("base64url");
  assert.deepEqual(fromGoogle(`h.${body}.s`), { firstName: "Zoë", lastName: "Müller", email: "zoe@example.com" });
  assert.equal(fromGoogle("nonsense"), null);
});
