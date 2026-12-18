import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aggregateClubs } from './analytics.js';
import { buildSpendRace } from './spend-race.js';

const audit = JSON.parse(
  readFileSync(new URL('../public/data/audit.json', import.meta.url), 'utf8'),
);

test('14-season cumulative gross-spend race final frame exactly matches static chart aggregates', () => {
  const race = buildSpendRace(audit.clubSeasons);
  const staticTotals = aggregateClubs(audit.clubSeasons);
  assert.equal(race.seasons.length, 14);
  assert.deepEqual(
    race.seasons,
    [...race.seasons].sort((a, b) => a - b),
  );
  assert.equal(race.matchesStatic, true);
  assert.deepEqual(
    race.frames.at(-1).clubs.map(({ club_id, spend, movements, unknown, zero }) => ({
      club_id,
      spend,
      movements,
      unknown,
      zero,
    })),
    staticTotals.map(({ club_id, spend, movements, unknown, zero }) => ({
      club_id,
      spend,
      movements,
      unknown,
      zero,
    })),
  );
});

test('race keeps unknown and zero-fee records separate and labels the unknown denominator', () => {
  const race = buildSpendRace(audit.clubSeasons);
  const sample = race.frames.at(-1).clubs.find((club) => club.unknown > 0 && club.zero > 0);
  assert.ok(sample);
  assert.equal(sample.unknownShare, sample.unknown / sample.movements);
  assert.notEqual(sample.unknown, sample.zero);
  assert.ok(sample.movements >= sample.unknown + sample.zero);
});
