import { aggregateClubs } from './analytics.js';

export function buildSpendRace(rows) {
  const seasons = [...new Set(rows.map((row) => row.season))].sort((a, b) => a - b);
  const totals = new Map();
  const frames = seasons.map((season) => {
    for (const row of rows) {
      if (row.season !== season) continue;
      const current = totals.get(row.club_id) ?? {
        club_id: row.club_id,
        club_name: row.club_name,
        spend: null,
        movements: 0,
        unknown: 0,
        zero: 0,
        positive: 0,
      };
      if (row.known_recorded_spend_eur != null) {
        current.spend = (current.spend ?? 0) + row.known_recorded_spend_eur;
      }
      current.movements += row.movement_records;
      current.unknown += row.unknown_fee_records;
      current.zero += row.zero_fee_records;
      current.positive += row.positive_fee_records;
      totals.set(row.club_id, current);
    }
    const clubs = [...totals.values()]
      .map((club) => ({
        ...club,
        unknownShare: club.movements ? club.unknown / club.movements : null,
      }))
      .sort((a, b) => (b.spend ?? -1) - (a.spend ?? -1));
    return { season, clubs };
  });
  const final = frames.at(-1)?.clubs ?? [];
  const staticTotals = aggregateClubs(rows);
  const matchesStatic =
    final.length === staticTotals.length &&
    final.every((club, index) => {
      const expected = staticTotals[index];
      return (
        club.club_id === expected.club_id &&
        club.spend === expected.spend &&
        club.movements === expected.movements &&
        club.unknown === expected.unknown &&
        club.zero === expected.zero
      );
    });
  return { seasons, frames, matchesStatic };
}
