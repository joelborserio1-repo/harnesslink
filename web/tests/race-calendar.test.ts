import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

type Row = { date: string; race: string; track: string; state: string; gait: string; status: string; stakes: number | null; stakeNote: string; distance: number };
const rows: Row[] = JSON.parse(readFileSync(new URL("../src/data/race-calendar/australia.json", import.meta.url), "utf8"));
const y27 = rows.filter((r) => r.date.startsWith("2027"));

test("every 2027 Australian race is complete", () => {
  assert.equal(y27.length, 309);
  for (const r of y27) {
    assert.ok(!Number.isNaN(Date.parse(r.date)) && r.race && r.track, JSON.stringify(r));
    assert.match(r.state, /^(NSW|VIC|QLD|WA|SA|TAS)$/);
    assert.match(r.gait, /^(Pace|Trot)$/);
    assert.match(r.status, /^(G1|G2|G3|Listed|)$/);
    assert.ok(r.stakes || r.stakeNote === "TBC", r.race);
    assert.ok(r.distance >= 1200 && r.distance <= 3200, r.race);
  }
});

// Harness Racing Australia's Grand Circuit and Trotting Masters, updated 15 Oct 2026.
test("the Grand Circuit and Trotting Masters are right", () => {
  const want: [string, RegExp, string, number, number][] = [
    ["2027-02-13", /Hunter Cup/, "Melton", 250000, 2760],
    ["2027-03-13", /^Miracle Mile/, "Menangle", 1000000, 1609],
    ["2027-04-30", /^Fremantle Cup/, "Gloucester Park", 300000, 2936],
    ["2027-07-17", /^ID27 Pacing Championship Grand Final/, "Albion Park", 1000000, 2680],
    ["2027-10-16", /^Victoria Cup/, "Melton", 250000, 2240],
    ["2027-12-04", /Blacks A Fake/, "Albion Park", 250000, 2680],
    ["2027-12-10", /^WA Pacing Cup/, "Gloucester Park", 450000, 2536],
    ["2027-02-13", /^Great Southern Star Final/, "Melton", 250000, 1720],
    ["2027-03-13", /^Hammerhead Mile/, "Menangle", 125000, 1609],
    ["2027-07-17", /^ID27 Trotting Championship Grand Final/, "Albion Park", 500000, 2680],
    ["2027-10-16", /^Bill Collins Trotters Sprint/, "Melton", 60000, 1720],
  ];
  for (const [date, race, track, stakes, distance] of want) {
    const r = y27.filter((x) => x.date === date && race.test(x.race));
    assert.equal(r.length, 1, String(race));
    assert.deepEqual([r[0].track, r[0].stakes, r[0].distance, r[0].status], [track, stakes, distance, "G1"]);
  }
});
