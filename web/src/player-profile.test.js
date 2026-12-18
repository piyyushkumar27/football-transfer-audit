import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPlayerProfile,
  classifyRecordedFee,
  profileDate,
  profileValue,
} from './player-profile.js';

test('recorded fee states keep zero separate from unknown and positive fees', () => {
  assert.equal(classifyRecordedFee(0), 'zero');
  assert.equal(classifyRecordedFee(null), 'unknown');
  assert.equal(classifyRecordedFee(undefined), 'unknown');
  assert.equal(classifyRecordedFee(Number.NaN), 'unknown');
  assert.equal(classifyRecordedFee(125000), 'positive');
});

test('profile construction matches by player ID, not name, and joins only matching source rows', () => {
  const data = {
    transfers: [
      {
        record_id: 'a',
        player_id: 5,
        player_name: 'Same Name',
        feature_date: '2025-03-01',
        transfer_fee: 0,
        value_gap_score: null,
      },
      {
        record_id: 'b',
        player_id: 6,
        player_name: 'Same Name',
        feature_date: '2025-01-01',
        transfer_fee: 100,
      },
    ],
    january: [
      {
        player_id: '5',
        player_name: 'Same Name',
        feature_date: '2025-01-01',
        previous_value_eur: 10,
        predicted_value_eur: 12,
        model_uplift_eur: 2,
      },
    ],
  };
  const profile = buildPlayerProfile(data, '5');
  assert.equal(profile.playerId, '5');
  assert.equal(profile.transfers.length, 1);
  assert.equal(profile.transfers[0].record_id, 'a');
  assert.deepEqual(profile.feeCounts, { positive: 0, zero: 1, unknown: 0 });
  assert.deepEqual(
    profile.valuationRows.map((row) => row.source),
    ['Calendar 2025 transfer audit', '1 January 2025 screening snapshot'],
  );
  assert.equal(buildPlayerProfile(data, 404), null);
  assert.equal(buildPlayerProfile(data, null), null);
  const twinOnly = buildPlayerProfile({ transfers: [], january: [] }, 11, {
    player_id: 11,
    player_name: 'Twin Only',
    goals_per90: 0.2,
  });
  assert.equal(twinOnly.name, 'Twin Only');
  assert.equal(twinOnly.twin.goals_per90, 0.2);
});

test('profile value/date labels use Not recorded for missing or invalid fields', () => {
  const format = (value) => `formatted:${value}`;
  assert.equal(profileValue(null, format), 'Not recorded');
  assert.equal(profileValue(Number.NaN, format), 'Not recorded');
  assert.equal(profileValue(12, format), 'formatted:12');
  assert.equal(profileDate(null), 'Not recorded');
  assert.equal(profileDate('2025-01-01T00:00:00.000'), '2025-01-01');
});
