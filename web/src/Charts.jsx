import React, { useEffect, useState } from 'react';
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
const tip = {
  background: '#191e19',
  border: '1px solid #394238',
  borderRadius: 8,
  color: '#fff',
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
export function SpendChart({ rows, selected }) {
  const narrow = useNarrow();
  const tick = { fill: '#a0a89f', fontSize: 10 };
  return (
    <div
      className="chart"
      role="img"
      aria-label="Bar chart comparing known incoming transfer fees. Exact values appear in the club ranking table below."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          layout={narrow ? 'vertical' : 'horizontal'}
          data={rows.slice(0, 7).map((r) => ({ ...r, label: shortClub(r.club_name) }))}
          margin={{ top: 18, right: 10, left: 0, bottom: 10 }}
        >
          <CartesianGrid
            vertical={narrow}
            horizontal={!narrow}
            stroke="#242b24"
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
                tick={tick}
                axisLine={false}
                tickLine={false}
                width={85}
              />
            </>
          ) : (
            <>
              <XAxis
                dataKey="label"
                tick={tick}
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
          <Tooltip
            contentStyle={tip}
            cursor={{ fill: '#ffffff05' }}
            formatter={(v) => [money(v, 2), 'Known fees']}
          />
          <Bar
            dataKey="spend"
            radius={narrow ? [0, 3, 3, 0] : [4, 4, 0, 0]}
            maxBarSize={narrow ? 18 : 46}
            isAnimationActive={false}
          >
            {rows.slice(0, 7).map((r, i) => (
              <Cell
                key={r.club_id}
                fill={
                  String(r.club_id) === String(selected)
                    ? '#b8ff36'
                    : i === 0
                      ? '#739a39'
                      : '#35462a'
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
  return (
    <div
      className="chart"
      role="img"
      aria-label="Annual spending bars and on-pitch points line for the selected club. Exact values in the season table."
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={[...rows].sort((a, b) => a.season - b.season)}
          margin={{ top: 15, right: 0, left: 0, bottom: 10 }}
        >
          <CartesianGrid stroke="#242b24" vertical={false} />
          <XAxis
            dataKey="season"
            tickFormatter={(n) => String(n).slice(2)}
            tick={{ fill: '#899485', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            yAxisId="spend"
            tickFormatter={(n) => money(n, 0)}
            tick={{ fill: '#899485', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            width={52}
          />
          <YAxis
            yAxisId="points"
            orientation="right"
            domain={[0, 114]}
            tick={{ fill: '#899485', fontSize: 10 }}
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
            fill="#394c2a"
            radius={[3, 3, 0, 0]}
            isAnimationActive={false}
          />
          <Line
            yAxisId="points"
            dataKey="on_pitch_points"
            name="On-pitch points"
            stroke="#b8ff36"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
export function TwinRadar({ player, twin }) {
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
    <div
      className="radar"
      role="img"
      aria-label="Pair-normalized per-90 radar. Exact rates in the adjacent table. Not the cosine calculation."
    >
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data}>
          <PolarGrid stroke="#35402f" />
          <PolarAngleAxis dataKey="stat" tick={{ fill: '#9ea995', fontSize: 11 }} />
          <Radar
            dataKey="player"
            stroke="#b8ff36"
            fill="#b8ff36"
            fillOpacity={0.15}
            isAnimationActive={false}
          />
          <Radar
            dataKey="twin"
            stroke="#b9c8ff"
            fill="#b9c8ff"
            fillOpacity={0.08}
            isAnimationActive={false}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
