// node --test tests/race-map-template.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fillMapRunner, gateText, footnoteLines, mapDefaults } from '../src/runner-writer.ts';

const run = (d: string, place: number, venue = 'Melton', start_type = 'Mobile') => ({ meeting_date: d, position: place, venue, start_type, distance_m: 1720 });
const runs = [run('2026-12-18', 1), run('2026-12-11', 3), run('2026-12-04', 2, 'Bendigo'), run('2026-11-27', 5, 'Bendigo', 'Standing'), run('2026-11-20', 1), run('2026-11-13', 4), run('2026-11-06', 1), run('2026-10-30', 8), run('2026-10-23', 1, 'Bendigo'), run('2026-10-16', 2)];
const horse = { sex: 'mare', sire: 'Bettor’s Delight', dam: 'Example Dam (nz)', bestMile: '112.0', record: { starts: 10, wins: 4, seconds: 2, thirds: 1, stakes: '54321.40' }, runs };
const race = { venue: 'Melton', date: '2026-12-31', start: 'mobile' };

test('records come only from the racing data', () => {
  const r: Record<string, any> = {};
  fillMapRunner(r, horse, race);
  assert.equal(r.profile, 'Mare (Bettor’s Delight – Example Dam)');
  assert.equal(r.career, '10: 4-2-1');
  assert.equal(r.form, '15231'); // last five, oldest first
  assert.equal(r.bestMile, '1:52.0');
  assert.deepEqual(r.records.split('\n'), ['Overall | 10: 4-2-1 | $54,321', 'Melton | 7 starts | 3 wins, 2 placings', 'Mobile starts | 9 starts | 4 wins, 3 placings', 'Last start | Won | Melton, 18 Dec']);
});

test('what the analyst typed is kept, and thin history is left empty', () => {
  const typed: Record<string, any> = { records: 'Mine | 1', career: 'x' };
  fillMapRunner(typed, horse, race);
  assert.equal(typed.records, 'Mine | 1');
  assert.equal(typed.career, 'x');
  const thin: Record<string, any> = {};
  fillMapRunner(thin, { ...horse, runs: runs.slice(0, 2) }, race);
  assert.equal(thin.records, undefined);
  assert.equal(thin.career, undefined);
  const partial: Record<string, any> = {};
  fillMapRunner(partial, { ...horse, record: { ...horse.record, starts: 40 } }, race);
  assert.deepEqual(partial.records.split('\n').map((l: string) => l.split(' | ')[0]), ['Overall', 'Last start']);
  fillMapRunner({}, null, race);
});

test('gates: RISE and TAB', () => {
  assert.equal(gateText('Fr4'), '4');
  assert.equal(gateText('Sr1'), 'Sr1');
  assert.equal(gateText('7'), '7');
  assert.equal(gateText('3 (20m)'), '3 (20m)');
  for (const none of [null, 'Scr', 'Sr-', 'Fr-']) assert.equal(gateText(none), null);
});

test('footnote in the local time of the meeting', () => {
  const now = new Date('2026-12-30T02:00:00Z');
  const foot = (timezone: string, odds = true) => {
    const m: Record<string, any> = { interactive: true, runners: [{ odds: odds ? '$2.50' : null }] };
    mapDefaults(m, { timezone, startTime: '2027-01-02T08:18:00Z', date: '2027-01-02' });
    footnoteLines(m, timezone, now);
    footnoteLines(m, timezone, new Date('2026-12-31T02:00:00Z')); // a later save keeps the first date
    return m;
  };
  assert.equal(foot('Australia/Melbourne').footnote, 'TAB fixed win odds as at Wednesday 30 December. Odds are subject to change.\nRace time is AEDT.');
  assert.match(foot('Australia/Brisbane').footnote, /Race time is AEST\.$/);
  assert.match(foot('Australia/Perth').footnote, /Race time is AWST\.$/);
  assert.match(foot('Australia/Adelaide').footnote, /Race time is ACDT\.$/);
  assert.match(foot('Pacific/Auckland').footnote, /^NZ TAB fixed.*\nRace time is NZ time\.$/);
  assert.equal(foot('Australia/Melbourne', false).footnote, 'Race time is AEDT.');
  assert.match(foot('Australia/Melbourne').expectedIntro, /^The map starts/);
  const mine: Record<string, any> = { interactive: true, footnote: 'Mine', expectedIntro: 'Mine' };
  mapDefaults(mine, { timezone: null, date: '2027-01-02' });
  footnoteLines(mine, null, now);
  assert.deepEqual([mine.footnote, mine.expectedIntro], ['Mine', 'Mine']);
});

test('the speed line appears once speeds are rated, once', () => {
  const m = { footnote: 'Race time is AEDT.', runners: [{ speed: 'fast' }, { speed: null }] as any[] };
  footnoteLines(m);
  assert.equal(m.footnote, 'Race time is AEDT.');
  m.runners[1].speed = 'moderate';
  footnoteLines(m);
  footnoteLines(m);
  assert.equal(m.footnote, 'Race time is AEDT. Barrier speeds are Harnesslink ratings.');
});
