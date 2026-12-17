export const BUDGET = 100_000_000;
export function gradeSquad(picks, candidates) {
  if (
    !Array.isArray(picks) ||
    picks.some((p) => !p || typeof p !== 'object') ||
    picks.length !== 3 ||
    new Set(picks.map((p) => p.id)).size !== 3
  )
    return { valid: false, reason: 'Choose three different players.' };
  const pool = new Map(candidates.map((p) => [p.player_id, p]));
  let cost = 0,
    value = 0;
  for (const p of picks) {
    if (
      !pool.has(p.id) ||
      !Number.isSafeInteger(p.offer) ||
      p.offer < 100000 ||
      p.offer > BUDGET
    )
      return { valid: false, reason: 'Each proposed fee must be €0.1M–€100M.' };
    cost += p.offer;
    value += pool.get(p.id).predicted_value_eur;
  }
  if (cost > BUDGET)
    return { valid: false, reason: 'Your proposed fees exceed the €100M budget.' };
  const score = (100 * (value - cost)) / Math.max(value, cost);
  const grade =
    score >= 25
      ? 'Genius'
      : score >= 10
        ? 'Smart business'
        : score >= -10
          ? 'Balanced'
          : score >= -30
            ? 'Risky'
            : 'Sacked';
  return { valid: true, cost, value, remaining: BUDGET - cost, score, grade };
}
export function parseSquad(raw, candidates) {
  try {
    if (!raw || raw.length > 1200) return [];
    const x = JSON.parse(raw);
    return gradeSquad(x, candidates).valid ? x : [];
  } catch {
    return [];
  }
}
export function emailDraft(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? `mailto:${encodeURIComponent(email).replace('%40', '@')}?subject=${encodeURIComponent('HERE WE GO! Piyush joins our team')}&body=${encodeURIComponent('Hi Piyush,\n\nI explored your Football Transfer Audit. Let’s talk about a data analyst opportunity.\n\n')}`
    : null;
}
export function seasonRace(rows, season) {
  return rows
    .filter((r) => r.season === Number(season))
    .sort(
      (a, b) =>
        (b.known_recorded_spend_eur ?? -1) - (a.known_recorded_spend_eur ?? -1) ||
        a.club_id - b.club_id,
    );
}
export function aboveModelTotal(rows) {
  return rows
    .filter((r) => r.score_status === 'eligible_value_gap')
    .reduce((s, r) => s + Math.max(0, r.transfer_fee - r.predicted_value_eur), 0);
}
