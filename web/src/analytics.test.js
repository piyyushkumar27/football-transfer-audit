import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  aggregateClubs,
  findTwins,
  januaryCandidates,
  watchlistCSV,
  money,
} from './analytics.js';
const audit = JSON.parse(readFileSync(new URL('../public/data/audit.json', import.meta.url)));
const twins = JSON.parse(readFileSync(new URL('../public/data/twins.json', import.meta.url)));
test('club aggregation reconciles to audited rows and retains unknown spend', () => {
  const clubs = aggregateClubs(audit.clubSeasons);
  assert.equal(clubs[0].club_name, 'Chelsea FC');
  assert.equal(clubs[0].spend, 2879550000);
  assert.equal(
    clubs.reduce((s, c) => s + c.movements, 0),
    3551,
  );
  assert.equal(
    clubs.reduce((s, c) => s + c.unknown, 0),
    313,
  );
  assert.equal(
    aggregateClubs([
      {
        club_id: 1,
        club_name: 'test',
        known_recorded_spend_eur: null,
        on_pitch_points: 1,
        movement_records: 0,
        unknown_fee_records: 0,
        zero_fee_records: 0,
      },
    ])[0].spend,
    null,
  );
  assert.equal(money(null), 'Unknown');
});
test('season filter includes exactly 20 clubs for every source season', () => {
  for (const season of new Set(audit.clubSeasons.map((r) => r.season)))
    assert.equal(
      aggregateClubs(audit.clubSeasons.filter((r) => r.season === season)).length,
      20,
    );
});
test('unscored transfer records do not acquire value-gap numbers', () => {
  assert.equal(audit.transfers.length, 384);
  assert.equal(audit.transfers.filter((r) => r.value_gap_score !== null).length, 116);
  for (const r of audit.transfers)
    if (r.score_status !== 'eligible_value_gap') assert.equal(r.value_gap_score, null);
});
test('browser twin calculation matches the Python Haaland neighbour', () => {
  const matches = findTwins(twins.profiles, 418560);
  assert.equal(matches.length, 5);
  assert.equal(matches[0].player_id, 371142);
  assert.ok(Math.abs(matches[0].similarity - 0.997677) < 0.000001);
  assert.ok(
    matches.every((r) => r.player_id !== 418560 && r.similarity >= -1 && r.similarity <= 1),
  );
  assert.deepEqual(findTwins(twins.profiles, -1), []);
});
test('January filters enforce proxy ceiling, age and case-insensitive name search', () => {
  const rows = januaryCandidates(audit.january, { budget: 10, maxAge: 25, search: 'a' });
  assert.ok(rows.length > 0);
  assert.ok(
    rows.every(
      (r) =>
        r.previous_value_eur <= 1e7 &&
        r.age_years <= 25 &&
        r.player_name.toLowerCase().includes('a'),
    ),
  );
  for (let i = 1; i < rows.length; i++)
    assert.ok(rows[i - 1].model_uplift_eur >= rows[i].model_uplift_eur);
  assert.deepEqual(januaryCandidates(audit.january, { search: 'not-a-real-name-123' }), []);
});
test('CSV export escapes quotes and neutralizes spreadsheet formulas in names', () => {
  const csv = watchlistCSV([
    {
      player_name: '=HYPERLINK("test")',
      previous_value_eur: 1,
      predicted_value_eur: 2,
      model_uplift_eur: 1,
      feature_date: '2025-01-01',
    },
  ]);
  assert.ok(csv.includes('"\'=HYPERLINK(""test"")"'));
  assert.ok(csv.includes('not an asking price'));
  assert.equal(csv.split('\r\n').length, 2);
});
