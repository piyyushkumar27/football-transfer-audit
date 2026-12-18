export const money = (n, d = 1) =>
  n == null
    ? 'Unknown'
    : new Intl.NumberFormat('en-GB', {
        style: 'currency',
        currency: 'EUR',
        notation: 'compact',
        maximumFractionDigits: d,
      }).format(n);
export const integer = (n) => new Intl.NumberFormat('en-GB').format(n ?? 0);
export const seasonLabel = (s) => `${s}/${String(Number(s) + 1).slice(-2)}`;
export const shortClub = (n) =>
  n
    .replace(/ Football Club| AFC| FC|AFC |FC /g, '')
    .replace('Manchester', 'Man.')
    .replace('Wolverhampton Wanderers', 'Wolves')
    .replace('Brighton & Hove Albion', 'Brighton')
    .replace('Tottenham Hotspur', 'Tottenham')
    .replace('Nottingham Forest', 'Nott’m Forest');
export function aggregateClubs(rows) {
  const m = new Map();
  for (const r of rows) {
    const c = m.get(r.club_id) || {
      club_id: r.club_id,
      club_name: r.club_name,
      spend: null,
      points: 0,
      movements: 0,
      unknown: 0,
      zero: 0,
      seasons: 0,
    };
    if (r.known_recorded_spend_eur != null)
      c.spend = (c.spend ?? 0) + r.known_recorded_spend_eur;
    c.points += r.on_pitch_points;
    c.movements += r.movement_records;
    c.unknown += r.unknown_fee_records;
    c.zero += r.zero_fee_records;
    c.seasons++;
    m.set(r.club_id, c);
  }
  return [...m.values()].sort((a, b) => (b.spend ?? -1) - (a.spend ?? -1));
}
export function findTwins(profiles, id, k = 5) {
  const cols = ['goals', 'assists', 'yellow_cards', 'red_cards'].map((x) => `z_${x}_per90`);
  const q = profiles.find((x) => String(x.player_id) === String(id));
  if (!q) return [];
  const vector = (p) => cols.map((c) => p[c]);
  const a = vector(q);
  const norm = (v) => Math.hypot(...v);
  const qa = norm(a);
  if (!qa) return [];
  return profiles
    .filter((p) => p.player_id !== q.player_id)
    .map((p) => {
      const b = vector(p);
      return {
        ...p,
        similarity: Math.max(
          -1,
          Math.min(1, a.reduce((s, x, i) => s + x * b[i], 0) / (qa * norm(b))),
        ),
      };
    })
    .filter((p) => Number.isFinite(p.similarity))
    .sort((a, b) => b.similarity - a.similarity || a.player_id - b.player_id)
    .slice(0, k);
}
export function januaryCandidates(
  rows,
  { budget = 30, minAge = 14, maxAge = 50, search = '' } = {},
) {
  return rows
    .filter(
      (r) =>
        r.previous_value_eur <= budget * 1e6 &&
        r.age_years >= minAge &&
        r.age_years <= maxAge &&
        r.player_name.toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) => b.model_uplift_eur - a.model_uplift_eur || a.player_id - b.player_id);
}

export function watchlistCSV(rows) {
  const fields = [
    'player_name',
    'previous_value_eur',
    'predicted_value_eur',
    'model_uplift_eur',
    'feature_date',
    'price_basis',
  ];
  const cell = (v) => {
    let s = String(v ?? '');
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  return [
    fields.map(cell).join(','),
    ...rows.map((r) =>
      fields
        .map((f) =>
          cell(f === 'price_basis' ? 'Earlier market estimate, not an asking price' : r[f]),
        )
        .join(','),
    ),
  ].join('\r\n');
}
