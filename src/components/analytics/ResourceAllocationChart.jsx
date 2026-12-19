import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART_COLORS } from '../../constants/theme';
import { Panel } from '../common/Panel';

function TooltipBox({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      className="rounded border px-3 py-2 text-xs font-mono"
      style={{ backgroundColor: CHART_COLORS.tooltipBg, borderColor: CHART_COLORS.tooltipBorder }}
    >
      <div className="text-slate-300 font-semibold mb-1">{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 py-0.5">
          <span style={{ color: entry.color }}>{entry.name}</span>
          <span className="text-slate-100 tabular-nums">
            {entry.value}
            {entry.dataKey === 'travel_distance_km' ? ' km' : '%'}
          </span>
        </div>
      ))}
    </div>
  );
}

export function ResourceAllocationChart({ data = [] }) {
  return (
    <Panel title="Fleet Utilization & Travel Distance" subtitle="Contract v1 resource analytics per asset type">
      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 8, right: 20, left: 20, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} horizontal={false} />
            <XAxis type="number" stroke={CHART_COLORS.axis} tick={{ fontSize: 11, fill: '#94a3b8' }} />
            <YAxis type="category" dataKey="type" stroke={CHART_COLORS.axis} tick={{ fontSize: 11, fill: '#cbd5e1' }} width={92} />
            <Tooltip content={<TooltipBox />} />
            <Legend wrapperStyle={{ fontSize: '11px' }} />
            <Bar dataKey="utilization_pct" name="Utilization (%)" fill={CHART_COLORS.info} radius={[0, 3, 3, 0]} barSize={12} />
            <Bar dataKey="travel_distance_km" name="Travel (km)" fill={CHART_COLORS.orange} radius={[0, 3, 3, 0]} barSize={12} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
