export function classifyRecordedFee(fee) {
  if (typeof fee !== 'number' || !Number.isFinite(fee)) return 'unknown';
  if (fee === 0) return 'zero';
  return fee > 0 ? 'positive' : 'unknown';
}

export function buildPlayerProfile(data, playerId, supplementalTwin = null) {
  if (playerId == null || !data) return null;
  const id = String(playerId);
  const transfers = (data.transfers ?? [])
    .filter((row) => row.player_id != null && String(row.player_id) === id)
    .slice()
    .sort((a, b) => String(a.feature_date ?? '').localeCompare(String(b.feature_date ?? '')));
  const january = (data.january ?? []).find(
    (row) => row.player_id != null && String(row.player_id) === id,
  );
  const twin =
    supplementalTwin?.player_id != null && String(supplementalTwin.player_id) === id
      ? supplementalTwin
      : null;
  if (!transfers.length && !january && !twin) return null;

  const name =
    transfers[0]?.player_name ?? january?.player_name ?? twin?.player_name ?? 'Unknown player';
  const valuationRows = [
    ...transfers.map((row) => ({
      id: `transfer-${row.record_id}`,
      source: 'Calendar 2025 transfer audit',
      referenceDate: row.feature_date,
      previousValueDate: row.previous_value_date,
      previousValueEur: row.previous_value_eur,
      estimatedValueEur: row.predicted_value_eur,
      modelUpliftEur: null,
      valueGapScore: row.value_gap_score,
      feeState: classifyRecordedFee(row.transfer_fee),
      feeEur: row.transfer_fee,
    })),
    ...(january
      ? [
          {
            id: `january-${january.player_id}`,
            source: '1 January 2025 screening snapshot',
            referenceDate: january.feature_date,
            previousValueDate: january.previous_value_date,
            previousValueEur: january.previous_value_eur,
            estimatedValueEur: january.predicted_value_eur,
            modelUpliftEur: january.model_uplift_eur,
            valueGapScore: null,
            feeState: null,
            feeEur: null,
          },
        ]
      : []),
  ];

  const feeCounts = transfers.reduce(
    (counts, row) => {
      counts[classifyRecordedFee(row.transfer_fee)] += 1;
      return counts;
    },
    { positive: 0, zero: 0, unknown: 0 },
  );

  return {
    playerId: id,
    name,
    transfers,
    january,
    twin,
    valuationRows,
    feeCounts,
  };
}

export function profileValue(value, format) {
  return typeof value === 'number' && Number.isFinite(value) ? format(value) : 'Not recorded';
}

export function profileDate(value) {
  return typeof value === 'string' && value.length >= 10 ? value.slice(0, 10) : 'Not recorded';
}
