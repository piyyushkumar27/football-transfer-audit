import React, { useEffect, useState, useRef } from 'react';
import { useInView } from 'framer-motion';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Cell,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
} from 'recharts';
import { money, shortClub, seasonLabel } from './analytics';
import ClubBadge from './ClubBadge';
import { useMotionPreferences } from './Motion';
const tip = {
  background: 'var(--v-paper)',
  border: '2px solid var(--v-ink)',
  borderRadius: 8,
  color: 'var(--v-ink)',
  fontSize: 12,
};
function useNarrow() {
  const [n, set] = useState(() => window.matchMedia('(max-width:580px)').matches);
  useEffect(() => {
    const m = window.matchMedia('(max-width:580px)');
    const update = () => set(m.matches);
    m.addEventListener('change', update);
    return () => m.removeEventListener('change', update);
  }, []);
  return n;
}
function ClubChartTick({ x, y, payload, club, vertical = false }) {
  if (!club) return null;
  const width = vertical ? 84 : 96;
  return (
    <foreignObject
      x={vertical ? x - width : x - width / 2}
      y={y - 12}
      width={width}
      height={24}
      aria-hidden="true"
    >
      <div xmlns="http://www.w3.org/1999/xhtml" className="club-chart-tick">
        <ClubBadge clubId={club.club_id} name={club.club_name} size={16} nameAdjacent />
        <span>{payload.value}</span>
      </div>
    </foreignObject>
  );
}
function SpendTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const club = payload[0].payload;
  return (
    <div className="club-chart-tooltip" style={tip}>
      <div className="club-chart-tooltip-name">
        <ClubBadge clubId={club.club_id} name={club.club_name} size={24} nameAdjacent />
        <strong>{club.club_name}</strong>
      </div>
      <span>{money(club.spend, 2)} · known fees</span>
    </div>
  );
}
export function SpendChart({ rows, selected }) {
  const { reduced, compact } = useMotionPreferences();
  const chartRef = useRef(null),
    seen = useInView(chartRef, { once: true, amount: 0.15 });
  const narrow = useNarrow();
  const tick = { fill: 'var(--v-body-ink)', fontSize: 10 };
  return (
    <div
      className="chart"
      ref={chartRef}
      role="img"
      aria-label="Bar chart comparing known incoming transfer fees. Exact values appear in the club ranking table below."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          key={String(seen)}
          layout={narrow ? 'vertical' : 'horizontal'}
          data={rows.slice(0, 7).map((r) => ({ ...r, label: shortClub(r.club_name) }))}
          margin={{ top: 18, right: 10, left: 0, bottom: 10 }}
        >
          <CartesianGrid
            vertical={narrow}
            horizontal={!narrow}
            stroke="#dcd7ce"
            strokeDasharray="3 5"
          />
          {narrow ? (
            <>
              <XAxis
                type="number"
                tickFormatter={(n) => money(n, 0)}
                tick={tick}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="label"
                tick={(props) => (
                  <ClubChartTick {...props} club={rows[props.index]} vertical />
                )}
                axisLine={false}
                tickLine={false}
                width={85}
              />
            </>
          ) : (
            <>
              <XAxis
                dataKey="label"
                tick={(props) => <ClubChartTick {...props} club={rows[props.index]} />}
                axisLine={false}
                tickLine={false}
                interval={0}
              />
              <YAxis
                tickFormatter={(n) => money(n, 0)}
                tick={tick}
                axisLine={false}
                tickLine={false}
                width={54}
              />
            </>
          )}
          <Tooltip content={<SpendTooltip />} cursor={{ fill: '#ffffff05' }} />
          <Bar
            dataKey="spend"
            radius={narrow ? [0, 3, 3, 0] : [4, 4, 0, 0]}
            maxBarSize={narrow ? 18 : 46}
            isAnimationActive={!reduced && seen}
            animationDuration={compact ? 350 : 800}
            animationEasing="ease-out"
          >
            {rows.slice(0, 7).map((r) => (
              <Cell
                key={r.club_id}
                fill={
                  String(r.club_id) === String(selected)
                    ? 'var(--v-orange)'
                    : 'var(--v-cobalt)'
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
export function TrendChart({ rows }) {
  const { reduced, compact } = useMotionPreferences();
  const chartRef = useRef(null),
    seen = useInView(chartRef, { once: true, amount: 0.15 });
  return (
    <div
      className="chart"
      ref={chartRef}
      role="img"
      aria-label="Annual spending bars and on-pitch points line for the selected club. Exact values in the season table."
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          key={String(seen)}
          data={[...rows].sort((a, b) => a.season - b.season)}
          margin={{ top: 15, right: 0, left: 0, bottom: 10 }}
        >
          <CartesianGrid stroke="#dcd7ce" vertical={false} />
          <XAxis
            dataKey="season"
            tickFormatter={(n) => String(n).slice(2)}
            tick={{ fill: 'var(--v-body-ink)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            yAxisId="spend"
            tickFormatter={(n) => money(n, 0)}
            tick={{ fill: 'var(--v-body-ink)', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            width={52}
          />
          <YAxis
            yAxisId="points"
            orientation="right"
            domain={[0, 114]}
            tick={{ fill: 'var(--v-body-ink)', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            width={28}
          />
          <Tooltip
            contentStyle={tip}
            labelFormatter={seasonLabel}
            formatter={(v, n) => [n === 'Recorded fees' ? money(v) : v, n]}
          />
          <Bar
            yAxisId="spend"
            dataKey="known_recorded_spend_eur"
            name="Recorded fees"
            fill="var(--v-cobalt)"
            radius={[3, 3, 0, 0]}
            isAnimationActive={!reduced && seen}
            animationDuration={compact ? 350 : 800}
            animationEasing="ease-out"
          />
          <Line
            yAxisId="points"
            dataKey="on_pitch_points"
            name="On-pitch points"
            stroke="var(--v-orange)"
            strokeWidth={2}
            strokeDasharray="6 3"
            dot={{ r: 3, fill: 'var(--v-orange)', stroke: 'var(--v-ink)', strokeWidth: 1 }}
            isAnimationActive={!reduced && seen}
            animationDuration={compact ? 350 : 800}
            animationEasing="ease-out"
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
export function TwinRadar({ player, twin }) {
  const { reduced, compact } = useMotionPreferences();
  const chartRef = useRef(null),
    seen = useInView(chartRef, { once: true, amount: 0.15 });
  const fields = [
    ['goals_per90', 'Goals'],
    ['assists_per90', 'Assists'],
    ['yellow_cards_per90', 'Yellows'],
    ['red_cards_per90', 'Reds'],
  ];
  // Bounded per-axis display only. Actual cosine uses population-standardized vectors.
  const data = fields.map(([key, label]) => {
    const max = Math.max(player[key], twin[key], 0.01);
    return { stat: label, player: (100 * player[key]) / max, twin: (100 * twin[key]) / max };
  });
  return (
    <div className="radar-figure">
      <div
        className="radar"
        ref={chartRef}
        role="img"
        aria-label="Pair-normalized per-90 radar. Exact rates in the adjacent table. Not the cosine calculation."
      >
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart key={String(seen)} data={data}>
            <PolarGrid stroke="#9aa8e2" strokeDasharray="3 4" />
            <PolarAngleAxis
              dataKey="stat"
              tick={{ fill: 'var(--v-body-ink)', fontSize: 11 }}
            />
            <Radar
              dataKey="player"
              stroke="var(--v-orange)"
              fill="var(--v-orange)"
              fillOpacity={0.15}
              isAnimationActive={!reduced && seen}
              animationDuration={compact ? 350 : 800}
              animationEasing="ease-out"
            />
            <Radar
              dataKey="twin"
              stroke="var(--v-cobalt)"
              strokeDasharray="6 3"
              fill="var(--v-cobalt)"
              fillOpacity={0.08}
              isAnimationActive={!reduced && seen}
              animationDuration={compact ? 350 : 800}
              animationEasing="ease-out"
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <div className="radar-series-key" aria-label="Chart series">
        <span>
          <i className="series-solid" />
          {player.player_name}
        </span>
        <span>
          <i className="series-dashed" />
          {twin.player_name}
        </span>
      </div>
    </div>
  );
}
