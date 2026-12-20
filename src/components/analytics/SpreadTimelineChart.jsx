import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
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
      <div className="text-slate-300 font-semibold mb-1">T+{label}m</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 py-0.5">
          <span style={{ color: entry.color }}>{entry.name}</span>
          <span className="text-slate-100 tabular-nums">{entry.value} ha</span>
        </div>
      ))}
    </div>
  );
}

export function SpreadTimelineChart({ data = [] }) {
  const hasBaseline = data.some((d) => d.baseline_burned_ha !== undefined);

  return (
    <Panel title="Fire Spread Timeline" subtitle="Burning vs cumulative burned area (10-min steps)">
      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
            <XAxis dataKey="minute" stroke={CHART_COLORS.axis} tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${v}m`} />
            <YAxis stroke={CHART_COLORS.axis} tick={{ fontSize: 11, fill: '#94a3b8' }} unit=" ha" />
            <Tooltip content={<TooltipBox />} />
            <Legend wrapperStyle={{ fontSize: '11px' }} />
            <Area type="monotone" dataKey="burned_ha" name="Burned (Actual)" stroke={CHART_COLORS.burned} fill="#57534e" fillOpacity={0.35} strokeWidth={2} />
            <Area type="monotone" dataKey="burning_ha" name="Burning Area" stroke={CHART_COLORS.fire} fill={CHART_COLORS.fire} fillOpacity={0.28} strokeWidth={2} />
            {hasBaseline && (
              <Line type="monotone" dataKey="baseline_burned_ha" name="Original Projection" stroke={CHART_COLORS.warning} strokeDasharray="5 4" strokeWidth={1.8} dot={false} />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
