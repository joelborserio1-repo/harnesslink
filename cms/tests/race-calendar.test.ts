// node --test tests/race-calendar.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matchCard, nameWords, sameName, withLastWinners } from '../src/race-calendar/match.ts';
import { ageSexOf, marginsOf, placegetters, sameHorse } from '../src/placings.ts';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('the newsroom and the website start from the same calendar', () => {
  assert.equal(read('../src/race-calendar/australia.json'), read('../../web/src/data/race-calendar/australia.json'));
});

test('every 2027 race has words to find it by', () => {
  const rows = JSON.parse(read('../src/race-calendar/australia.json')).filter((r: any) => r.date.startsWith('2027'));
  const none = [...new Set(rows.filter((r: any) => !nameWords(r.race).length).map((r: any) => r.race))];
  assert.deepEqual(none, ['Trotting Feature']); // no name to go by: typed in by the newsroom
});

// Real cards, November and December 2026.
let n = 0;
const card = (...races: [string, number, string?][]) => races.map(([name, stakes, gait = 'Pace']) => ({ id: ++n, no: n, name, stakes, gait }));
const names = (wanted: any[], c: any[]) => matchCard(wanted, c).map((r) => r?.name ?? null);
const row = (race: string, raceClass: string, stakes: number | null, grade = 'G1', gait = 'Pace') => ({ race, raceClass, stakes, grade, gait });

test('the cup, not its consolation or a race advertising it', () => {
  const c = card(['Tabtouch Scan My Bet Wa Pacing Cup Consolation Ffa Ms Pace', 31000], ['Tabtouch Wa Pacing Cup Ms Pace (group 1)', 450000], ['Tabtouch Wa Pacing Cup Friday 11th December Ms Pace', 21000]);
  assert.deepEqual(names([row('WA Pacing Cup', '3YO+', 450000)], c), ['Tabtouch Wa Pacing Cup Ms Pace (group 1)']);
  assert.deepEqual(names([row('WA Pacing Cup', '3YO+', 450000)], [c[0], c[2]]), [null]);
});

test('series finals by age, sex and gait', () => {
  const c = card(
    ['Woodlands Stud Breeders Crown (3yo Colts & Geldings) Final (group 2)', 75000],
    ['Hyland Racing Colours Breeders Crown (3yo Trotting Fillies) Final (group 1)', 60000, 'Trot'],
    ['Hygain Edge Breeders Crown (3yo Trotting Colts & Geldings) Final (group 1)', 60000, 'Trot'],
    ['Irt Breeders Crown (3yo Fillies) Final (group 2)', 75000],
  );
  const w = [row('Breeders Crown Final', '3YO Fillies', 75000, 'G3'), row('Breeders Crown Final 3YO', 'Trotting C & G', 50000, 'G2', 'Trot'), row('Breeders Crown Final', '3YO C & G', 75000, 'G3'), row('Breeders Crown Final 3YO', 'Trotting Fillies', 50000, 'G2', 'Trot')];
  assert.deepEqual(matchCard(w, c).map((r) => c.indexOf(r as any)), [3, 2, 0, 1]);
});

test('two calendar races, one race run: left for a person', () => {
  const c = card(['2026 Ladbrokes Sunshine Stars Yearling Sale Classic Final - 4yo Mixed Sex', 71400]);
  assert.deepEqual(names([row('Sunshine Stars Yearling Sale Classic Final', '4YO E & G', 50000), row('Sunshine Stars Yearling Sale Classic Final', '4YO Mares', 50000)], c), [null, null]);
});

test('divisions with one name go in running order; heats without an entry each stay blank', () => {
  const c = card(['Sky Racing Sprint - Miracle Mile Qualifier 1', 75000], ['Tab Sprint - Miracle Mile Qualifier 2', 75000]);
  const q = row('Sprint - Miracle Mile Qualifier', 'Open', 75000, 'G2');
  assert.deepEqual(matchCard([q, q], c).map((r) => c.indexOf(r as any)), [0, 1]);
  assert.deepEqual(names([q], c), [null]);
});

test('a name written another way needs the group and the money to agree', () => {
  const w = [row('Chris Garrard Memorial', '4YO & 5YO', 52000, 'G3')];
  assert.deepEqual(names(w, card(['The Cj Garrard Memorial 4 & 5yo (group 3)', 52000])), ['The Cj Garrard Memorial 4 & 5yo (group 3)']);
  assert.deepEqual(names(w, card(['Chris Brown Memorial', 52000], ['Garrard Pace', 9000])), [null]);
});

test('an ordinary race at the same track is not the feature', () => {
  assert.deepEqual(names([row('Steel City Cup', 'Open', 60000, 'Listed')], card(['Newcastle Carnival Of Cups 8 January Pace', 6936], ['Skyfall Standardbreds Happy 21st Melissa Pace', 6936])), [null]);
  assert.deepEqual(names([row('SA Trotters Derby', '3YO', 15000, 'Listed', 'Trot')], card(['2026 Aldebaran Park Trotters Cup (sky 2)', 11000, 'Trot'], ['2026 Minor Derby Free For All (sky 1)', 11000])), [null]);
});

test('last year on a race still to run, and our race pages by name', () => {
  const rows: any[] = [
    { race: 'A. G Hunter Cup (Grand Circuit)', raceClass: 'Open', gait: 'Pace', state: 'VIC', date: '2026-02-14', winner: 'Swayzee' },
    { race: 'A. G Hunter Cup (Grand Circuit)', raceClass: 'Open', gait: 'Pace', state: 'VIC', date: '2027-02-13' },
    { race: 'Cobbitty Classic - 2YO C&G', raceClass: '2YO C & G', gait: 'Pace', state: 'NSW', date: '2026-12-12', winner: 'A' },
    { race: 'Cobbitty Classic - 2YO Fillies', raceClass: '2YO Fillies', gait: 'Pace', state: 'NSW', date: '2026-12-12', winner: 'B' },
    { race: 'Cobbitty Classic', raceClass: '2YO Fillies', gait: 'Pace', state: 'NSW', date: '2027-12-11' },
    { race: 'WA Pacing Cup', raceClass: '3YO+', gait: 'Pace', state: 'WA', date: '2027-12-10' },
  ];
  withLastWinners(rows);
  assert.deepEqual(rows.map((r) => r.lastWinner ?? null), [null, 'Swayzee', null, null, 'B', null]);
  assert.ok(sameName(row('Cranbourne Pacing Cup', 'Open', 1), 'Cranbourne Gold Cup'));
  assert.ok(sameName(row('A. G Hunter Cup (Grand Circuit)', 'Open', 1), 'A G Hunter Cup'));
  assert.ok(!sameName(row('Cranbourne Trotters Cup', 'Open', 1, 'G1', 'Trot'), 'Cranbourne Gold Cup'));
  assert.ok(!sameName(row('Kilmore Pacing Cup', 'Open', 1), 'Cranbourne Gold Cup'));
});

test('age and sex as a race book has them', () => {
  assert.equal(ageSexOf({ sex: 'Mare', foal_date: '2021-10-25' }, '2026-12-26'), '4m'); // Captains Mistress
  assert.equal(ageSexOf({ sex: 'GELDING', foal_date: '2020-10-22' }, '2026-12-26'), '5g'); // Minos
  assert.equal(ageSexOf({ sex: 'Horse', foal_date: '2018-11-05' }, '2026-12-05'), '7h'); // Leap To Fame
  assert.equal(ageSexOf({ sex: 'Mare', foal_date: '2022-11-05' }, '2026-12-05'), '3f');
  assert.equal(ageSexOf({ sex: 'Horse', foal_date: '2022-11-05' }, '2026-12-05'), '3c');
  assert.equal(ageSexOf({ sex: 'Horse', foal_date: '2022-11-05' }, '2027-01-01'), '4h'); // a year older on 1 January
  assert.equal(ageSexOf({ sex: 'Gelding', foal_date: null }, '2026-10-30', 3), '3g'); // a 3yo race
  assert.equal(ageSexOf({ sex: 'Gelding', foal_date: null }, '2026-10-30'), '');
  assert.equal(ageSexOf({ sex: null, foal_date: '2021-10-25' }, '2026-12-26'), '');
});

const run = (horse_name: string, placing: string, margin_lengths: string | null, price: string | null = '5.00') => ({ horse_id: 1, horse_name, placing, margin_lengths, latest_prices: price ? [{ market_type: 'win', price }] : [] });

test('margins: to second, then second to third', () => {
  assert.equal(marginsOf({ entries: [run('A', '1', null), run('B', '2', '7.90'), run('C', '3', '24.40')] }), '7.9m x 16.5m');
  assert.equal(marginsOf({ entries: [run('A', '1', null), run('B', '2', null), run('C', '3', null)] }), '');
  assert.equal(marginsOf({ entries: [run('A', '1', null), run('B', '2', '2.00'), run('C', '2', '2.00')] }), '2m');
});

test("another race's runner in the feed is not a dead heat; a real one is", () => {
  const stray = placegetters({ entries: [run('Double Lou', '1', null), run('Forever Onthe Punt', '2', null, '3.90'), run('Wicked Confession', '2', '1.30', null), run('Heeza Malteeza', '3', null)] });
  assert.deepEqual(stray.map((p) => [p.horse, p.odds]), [['Double Lou', '$5.00'], ['Forever Onthe Punt', '$3.90'], ['Heeza Malteeza', '$5.00']]);
  assert.equal(placegetters({ entries: [run('A', '1', null), run('B', '2', '1'), run('C', '2', '1', '6.00')] })[1].odds, '$5.00 / $6.00');
});

test('a name the feed cuts short', () => {
  assert.ok(sameHorse('Jacks Ultimate Fury', 'Jacks Ultimate Fur'));
  assert.ok(sameHorse('Minstrel', 'Minstrel NZ'));
  assert.ok(!sameHorse('Double Lou Two', 'Double Lou'));
  assert.ok(!sameHorse('', ''));
});
